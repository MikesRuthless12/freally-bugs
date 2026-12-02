import json
import os
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import changelog  # noqa: E402
from dashboard import Triage  # noqa: E402


def test_fixed_goes_under_an_existing_unreleased_fixed():
    text = "# Changelog\n\n## [Unreleased]\n\n### Fixed\n\n- an old fix\n\n## [0.3.0] — 2026-10-01\n\n- released\n"
    out = changelog.add_fixed(text, "the crash on drop is gone")
    assert "- an old fix\n- the crash on drop is gone\n\n## [0.3.0]" in out
    assert out.count("### Fixed") == 1


def test_fixed_is_made_inside_unreleased_when_missing():
    text = "# Changelog\n\n## [Unreleased]\n\n### Added\n\n- a thing\n\n## [0.3.0] — 2026-10-01\n"
    out = changelog.add_fixed(text, "fixed it")
    assert out.index("### Added") < out.index("### Fixed") < out.index("## [0.3.0]")
    assert "### Fixed\n\n- fixed it\n\n## [0.3.0]" in out


def test_unreleased_is_made_above_the_first_release_when_missing():
    text = "# Changelog\n\nIntro.\n\n## [0.3.0] — 2026-10-01\n\n- released\n"
    out = changelog.add_fixed(text, "fixed it")
    assert out.index("## [Unreleased]") < out.index("### Fixed") < out.index("## [0.3.0]")
    assert out.startswith("# Changelog\n\nIntro.\n\n## [Unreleased]")


def test_a_fixed_section_before_another_subsection_stays_in_order():
    text = "## [Unreleased]\n\n### Fixed\n\n- one\n\n### Security\n\n- s\n"
    out = changelog.add_fixed(text, "two")
    assert "- one\n- two\n\n### Security" in out


def test_windows_line_endings_are_kept():
    text = "## [Unreleased]\r\n\r\n### Fixed\r\n\r\n- one\r\n"
    out = changelog.add_fixed(text, "two")
    assert "\r\n- two" in out and "\n- two" not in out.replace("\r\n", "")


class FakeServer:
    def __init__(self):
        self.deleted = []

    def reports(self, product):
        return []

    def delete(self, product, report_id):
        self.deleted.append((product, report_id))


REPORT = {
    "id": 7,
    "crash_id": "c-1",
    "received": 1759300000,
    "app": {"kind": "panic", "type": "boom", "location": "a.rs:1:1", "version": "0.3.0"},
    "what": "it froze",
    "steps": "",
    "email": "me@example.com",
}


@pytest.fixture()
def triage(tmp_path):
    log = tmp_path / "CHANGELOG.md"
    log.write_text("# Changelog\n\n## [0.3.0] — 2026-10-01\n", encoding="utf-8")
    server = FakeServer()
    t = Triage(str(tmp_path / "triage.db"), server, changelogs={p: str(log) for p in ("flipcopy", "midi-master", "wavelyne", "unloop")})
    return t, server, log


def test_fixed_keeps_it_writes_the_changelog_and_deletes_it_from_the_server(triage):
    t, server, log = triage
    t.triage("flipcopy", REPORT, "fixed", line="Dropping a 17-bar loop no longer crashes.")
    assert server.deleted == [("flipcopy", 7)]
    assert "- Dropping a 17-bar loop no longer crashes." in log.read_text(encoding="utf-8")
    done = t.done()
    assert done[0]["status"] == "fixed" and done[0]["email"] == "me@example.com"


def test_investigating_is_deleted_from_the_server_and_fixed_later(triage):
    t, server, log = triage
    t.triage("unloop", REPORT, "investigating")
    assert server.deleted == [("unloop", 7)]
    assert "Unreleased" not in log.read_text(encoding="utf-8")
    t.mark_fixed(t.done()[0]["id"], "Found and fixed.")
    assert t.done()[0]["status"] == "fixed"
    assert "- Found and fixed." in log.read_text(encoding="utf-8")


def test_fixed_without_a_line_is_refused_and_nothing_is_deleted(triage):
    t, server, _ = triage
    with pytest.raises(ValueError):
        t.triage("flipcopy", REPORT, "fixed", line="  ")
    assert server.deleted == []
    assert t.done() == []


def test_unknown_status_or_product_is_refused(triage):
    t, server, _ = triage
    for product, status in (("nope", "spam"), ("flipcopy", "nope")):
        with pytest.raises(ValueError):
            t.triage(product, REPORT, status)
    assert server.deleted == []


def test_the_server_is_only_touched_after_the_report_is_kept_here(triage, tmp_path):
    t, server, _ = triage

    class Failing(FakeServer):
        def delete(self, product, report_id):
            raise OSError("offline")

    t.server = Failing()
    with pytest.raises(OSError):
        t.triage("wavelyne", REPORT, "spam")
    # ⚠ Kept here even though the server could not be reached: nothing is lost,
    # and the next triage of the same report will delete it.
    assert json.loads(json.dumps(t.done()))[0]["status"] == "spam"


def test_every_product_the_backend_takes_has_a_dashboard_tab_and_a_changelog():
    sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "backend"))
    import reports
    from dashboard import PRODUCTS

    assert set(PRODUCTS) == set(reports.PRODUCTS)
    for product in ("sourcerer", "teleprompt", "file-manager", "capture"):
        assert product in PRODUCTS, product


def test_a_fixed_report_starts_a_changelog_for_a_product_that_has_none(tmp_path):
    missing = tmp_path / "CHANGELOG.md"
    t = Triage(str(tmp_path / "triage.db"), FakeServer(), changelogs={"file-manager": str(missing)})
    t.triage("file-manager", REPORT, "fixed", line="Copying an empty folder no longer fails.")
    text = missing.read_text(encoding="utf-8")
    assert text.startswith("# Changelog")
    assert "## [Unreleased]" in text and "### Fixed" in text
    assert "- Copying an empty folder no longer fails." in text


HERE = os.path.join(os.path.dirname(__file__), "..")


def test_the_contact_link_cannot_carry_mail_headers():
    """S-3 (Gemini, 2026-12-01): an address may hold ?, & and =, so an unencoded
    mailto: let a reporter add recipients, a subject or a body."""
    ui = open(os.path.join(HERE, "ui.html"), encoding="utf-8").read()
    assert "'mailto:' + encodeURIComponent(report.email)" in ui
    assert "'mailto:' + report.email" not in ui


def test_no_dashboard_page_sends_its_address_onward():
    """S-7 (Gemini, 2026-12-01): the page's address carries the run's key, so
    no response lets a browser pass it on as a Referer."""
    src = open(os.path.join(HERE, "dashboard.py"), encoding="utf-8").read()
    assert 'self.send_header("Referrer-Policy", "no-referrer")' in src
