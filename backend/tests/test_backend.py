import base64
import json
import os
import sys
import time

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import emailcheck  # noqa: E402
import notify  # noqa: E402
import reports  # noqa: E402
from flask_app import create_app  # noqa: E402

KEY = bytes.fromhex("11" * 32)
CASES = json.load(
    open(os.path.join(os.path.dirname(__file__), "..", "..", "shared", "email-cases.json"), encoding="utf-8")
)


def payload(**overrides):
    app = {
        "v": 1,
        "kid": "k1",
        "product": "flipcopy",
        "version": "0.3.0",
        "build": "6d52773",
        "os": "Windows 11 26300",
        "host": "Ableton Live 12.1",
        "kind": "panic",
        "type": "index out of bounds",
        "message": "the len is 3 but the index is 7",
        "location": "convert/src/collate.rs:212:17",
        "frames": ["freally_flipcopy.dll+0x1a2b3c"],
        "crash_id": "3f2c9a1e-0000-4000-8000-000000000001",
        "time": int(time.time()),
    }
    app.update(overrides)
    return base64.urlsafe_b64encode(json.dumps(app).encode()).decode().rstrip("=")


def body(p=None, s=None, **user):
    p = p or payload()
    return {"p": p, "s": s or reports.sign(KEY, p), "user": user}


@pytest.fixture()
def sent():
    return []


@pytest.fixture()
def client(tmp_path, sent):
    config = {
        "keys": {"flipcopy": {"k1": KEY.hex()}},
        "admin_token": "owner-token",
        "allowed_origins": ["https://freallyproducts.com", "https://mikesruthless12.github.io"],
        "data_dir": str(tmp_path),
        "salt": "salt",
    }

    def send(store, cfg):
        for product in reports.PRODUCTS:
            for row in store.unnotified(product):
                sent.append(row)
                store.mark_notified(product, row["id"])

    return create_app(config, send=send).test_client()


ADMIN = {"Authorization": "Bearer owner-token"}


def test_a_report_whose_time_is_not_a_number_is_refused(client):
    """S-2 (Gemini, 2026-12-01): Python's json reads NaN and Infinity, and NaN
    compares false both ways, so a signed "time": NaN slipped past the replay
    window and stored non-standard JSON."""
    for bad in ("NaN", "Infinity", "-Infinity"):
        p = payload(time=float(bad))
        r = client.post("/api/report", json=body(p=p))
        assert r.status_code == 400, bad


def test_an_oversized_request_is_refused_before_it_is_read(client):
    """S-1 (Gemini, 2026-12-01): the body's size is capped before Flask reads
    and parses it; a report is at most 8 KiB of payload, so a multi-hundred-MB
    body used to be buffered and JSON-parsed first."""
    big = b'{"x": "' + b"a" * (2 * 1024 * 1024) + b'"}'
    r = client.post("/api/report", data=big, content_type="application/json")
    assert r.status_code == 413


def test_a_signed_report_is_stored_and_listed(client, sent):
    r = client.post("/api/report", json=body(what="it froze", email=" me@example.com "))
    assert r.status_code == 201
    assert r.get_json()["ref"] == "flipcopy-1"
    rows = client.get("/api/admin/reports/flipcopy", headers=ADMIN).get_json()["reports"]
    assert len(rows) == 1
    assert rows[0]["location"] == "convert/src/collate.rs:212:17"
    assert rows[0]["what"] == "it froze"
    assert rows[0]["email"] == "me@example.com"
    assert len(sent) == 1


def test_the_report_carries_cors_for_the_docs_site(client):
    r = client.post("/api/report", json=body(), headers={"Origin": "https://freallyproducts.com"})
    assert r.headers["Access-Control-Allow-Origin"] == "https://freallyproducts.com"
    old = client.post("/api/report", json=body(), headers={"Origin": "https://mikesruthless12.github.io"})
    assert old.headers["Access-Control-Allow-Origin"] == "https://mikesruthless12.github.io"
    # ⚠ Any other site gets the docs site's origin back, which its browser refuses.
    other = client.post("/api/report", json=body(), headers={"Origin": "https://evil.example"})
    assert other.headers["Access-Control-Allow-Origin"] == "https://freallyproducts.com"
    pre = client.options("/api/report")
    assert pre.status_code == 204
    assert "POST" in pre.headers["Access-Control-Allow-Methods"]


def test_an_edited_line_number_is_refused(client):
    # ⛔ The owner's rule: the person may add words, never change the app's facts.
    p = payload()
    s = reports.sign(KEY, p)
    edited = payload(location="convert/src/collate.rs:213:17")
    r = client.post("/api/report", json={"p": edited, "s": s})
    assert r.status_code == 403
    assert client.get("/api/admin/reports/flipcopy", headers=ADMIN).get_json()["reports"] == []


@pytest.mark.parametrize(
    "field,value",
    [("kind", "error"), ("type", "other"), ("message", "x"), ("version", "9.9.9"), ("host", "y")],
)
def test_every_app_fact_is_signed(client, field, value):
    good = payload()
    r = client.post("/api/report", json={"p": payload(**{field: value}), "s": reports.sign(KEY, good)})
    assert r.status_code == 403


def test_a_wrong_or_short_signature_is_refused(client):
    p = payload()
    s = reports.sign(KEY, p)
    assert client.post("/api/report", json={"p": p, "s": s[:-4] + "0000"}).status_code == 403
    assert client.post("/api/report", json={"p": p, "s": s[-4:]}).status_code == 403
    assert client.post("/api/report", json={"p": p}).status_code == 403


def test_a_report_signed_with_another_key_is_refused(client):
    p = payload()
    assert client.post("/api/report", json={"p": p, "s": reports.sign(b"other", p)}).status_code == 403


def test_unknown_product_kind_or_key_is_refused(client):
    for overrides in ({"product": "nope"}, {"kind": "nope"}, {"kid": "k9"}):
        p = payload(**overrides)
        r = client.post("/api/report", json={"p": p, "s": reports.sign(KEY, p)})
        assert r.status_code in (400, 403), overrides


def test_a_stale_or_future_report_is_refused(client):
    for when in (int(time.time()) - reports.MAX_AGE - 10, int(time.time()) + reports.MAX_FUTURE + 10):
        p = payload(time=when)
        assert client.post("/api/report", json=body(p)).status_code == 400


def test_the_same_crash_twice_is_stored_once(client, sent):
    first = client.post("/api/report", json=body())
    again = client.post("/api/report", json=body())
    assert first.status_code == 201 and again.status_code == 200
    assert again.get_json()["new"] is False
    assert len(client.get("/api/admin/reports/flipcopy", headers=ADMIN).get_json()["reports"]) == 1
    assert len(sent) == 1


def test_a_malformed_email_is_refused(client):
    assert client.post("/api/report", json=body(email="not an address")).status_code == 400


def test_oversized_text_is_refused(client):
    r = client.post("/api/report", json=body(what="x" * (reports.MAX_TEXT + 1)))
    assert r.status_code == 400


def test_a_flood_from_one_sender_is_throttled(client):
    for i in range(reports.RATE_PER_HOUR):
        p = payload(crash_id=f"id-{i}")
        assert client.post("/api/report", json=body(p)).status_code == 201
    p = payload(crash_id="one-too-many")
    assert client.post("/api/report", json=body(p)).status_code == 429


def test_the_admin_routes_need_the_token(client):
    assert client.get("/api/admin/reports/flipcopy").status_code == 401
    assert client.get("/api/admin/reports/flipcopy", headers={"Authorization": "Bearer no"}).status_code == 401
    assert client.delete("/api/admin/reports/flipcopy/1").status_code == 401


def test_a_triaged_report_is_deleted(client):
    client.post("/api/report", json=body())
    assert client.delete("/api/admin/reports/flipcopy/1", headers=ADMIN).status_code == 200
    assert client.get("/api/admin/reports/flipcopy", headers=ADMIN).get_json()["reports"] == []
    assert client.delete("/api/admin/reports/flipcopy/1", headers=ADMIN).status_code == 404


def test_each_product_has_its_own_database(tmp_path):
    store = reports.Store(str(tmp_path))
    with store.connect("unloop"):
        pass
    with store.connect("flipcopy"):
        pass
    assert sorted(os.listdir(tmp_path)) == ["flipcopy.db", "unloop.db"]


@pytest.mark.parametrize("address", CASES["valid"])
def test_valid_addresses(address):
    assert emailcheck.is_valid(address), address


@pytest.mark.parametrize("address", CASES["invalid"])
def test_invalid_addresses(address):
    assert not emailcheck.is_valid(address), address


def test_address_lengths():
    assert not emailcheck.is_valid("a" * 65 + "@example.com")
    assert not emailcheck.is_valid("a@" + "b" * 250 + ".com")


@pytest.mark.parametrize("address,suggestion", list(CASES["hints"].items()))
def test_typo_hints(address, suggestion):
    assert emailcheck.hint(address) == suggestion


class FakeSmtp:
    def __init__(self, fail=False):
        self.fail = fail
        self.messages = []

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def login(self, user, password):
        if self.fail:
            raise OSError("no network")

    def send_message(self, message):
        self.messages.append(message)


def test_the_owner_gets_a_copy_and_a_failed_send_keeps_the_report(tmp_path):
    store = reports.Store(str(tmp_path))
    checked = reports.check(body(what="it froze"), {"flipcopy": {"k1": KEY}})
    store.add(checked)
    config = {"gmail_app_password": "x" * 16, "notify_to": "owner@example.com"}

    assert notify.send_pending(store, config, connect=lambda: FakeSmtp(fail=True)) == 0
    assert len(store.unnotified("flipcopy")) == 1

    smtp = FakeSmtp()
    assert notify.send_pending(store, config, connect=lambda: smtp) == 1
    assert store.unnotified("flipcopy") == []
    mail = smtp.messages[0]
    assert mail["To"] == "owner@example.com"
    assert "convert/src/collate.rs:212:17" in mail.get_content()
    assert "it froze" in mail.get_content()


def test_no_password_means_no_mail(tmp_path):
    store = reports.Store(str(tmp_path))
    store.add(reports.check(body(), {"flipcopy": {"k1": KEY}}))
    assert notify.send_pending(store, {"notify_to": "owner@example.com"}) == 0


def test_every_product_the_server_takes_is_mailed(tmp_path):
    """B-1 (Gemini, 2026-12-01): six of the ten products' reports were stored
    but never mailed: the notifier walked its own four-name list."""
    assert set(notify.PRODUCT_NAMES) == set(reports.PRODUCTS)
    store = reports.Store(str(tmp_path))
    store.add(reports.check(body(payload(product="takelight")), {"takelight": {"k1": KEY}}))
    config = {"gmail_app_password": "x" * 16, "notify_to": "owner@example.com"}
    smtp = FakeSmtp()
    assert notify.send_pending(store, config, connect=lambda: smtp) == 1
    assert "Freally Takelight" in smtp.messages[0]["Subject"]


def test_a_line_break_in_a_report_reaches_no_header(tmp_path):
    """B-2 (Gemini, 2026-12-01): a line break in the version, error type or
    message went into the Subject, EmailMessage refused it with a
    ValueError nothing caught, and every later report and admin listing
    failed with it."""
    store = reports.Store(str(tmp_path))
    store.add(
        reports.check(
            body(payload(type="Panic\r\nBcc: someone@example.com", version="1.0\n2")),
            {"flipcopy": {"k1": KEY}},
        )
    )
    config = {"gmail_app_password": "x" * 16, "notify_to": "owner@example.com"}
    smtp = FakeSmtp()
    assert notify.send_pending(store, config, connect=lambda: smtp) == 1
    subject = smtp.messages[0]["Subject"]
    assert "\n" not in subject and "\r" not in subject
    assert smtp.messages[0]["Bcc"] is None
