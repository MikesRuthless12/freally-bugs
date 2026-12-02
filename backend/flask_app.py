"""The Freally bug-report backend (Flask), as PythonAnywhere runs it.

Public:   POST /api/report               — a report from a product's docs site
          GET  /api/health               — is it up
Owner:    GET    /api/admin/reports/<product>
          DELETE /api/admin/reports/<product>/<id>
          (Authorization: Bearer <admin token>; no CORS — only the owner's
          dashboard, from the owner's machine, calls these.)

The config is a JSON file outside the code (FREALLY_BUGS_CONFIG, default
~/freally-bugs-config.json), never committed:
  { "keys": {"flipcopy": {"k1": "<hex>"}, ...}, "admin_token": "...",
    "allowed_origins": ["https://freallyproducts.com", ...], "data_dir": "...",
    "salt": "...", "gmail_app_password": "...", "notify_to": "..." }
"""

import hashlib
import hmac
import json
import os

from flask import Flask, jsonify, request

import notify
import reports


def load_config(path=None):
    path = path or os.environ.get(
        "FREALLY_BUGS_CONFIG", os.path.expanduser("~/freally-bugs-config.json")
    )
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


def create_app(config, send=notify.send_pending):
    app = Flask(__name__)
    # A report's payload is at most 8 KiB (reports.MAX_PAYLOAD); anything
    # far bigger is refused with 413 before Flask buffers and parses it.
    app.config["MAX_CONTENT_LENGTH"] = 64 * 1024
    store = reports.Store(config["data_dir"])
    keys = {
        product: {kid: bytes.fromhex(secret) for kid, secret in kids.items()}
        for product, kids in config["keys"].items()
    }
    # The docs sites' addresses: the custom domain, and the github.io one it replaced.
    origins = config.get("allowed_origins") or [
        config.get("allowed_origin", "https://freallyproducts.com")
    ]

    def cors(response):
        asked = request.headers.get("Origin", "")
        response.headers["Access-Control-Allow-Origin"] = asked if asked in origins else origins[0]
        response.headers["Access-Control-Allow-Methods"] = "POST, OPTIONS"
        response.headers["Access-Control-Allow-Headers"] = "Content-Type"
        response.headers["Access-Control-Max-Age"] = "86400"
        response.headers["Vary"] = "Origin"
        return response

    def sender():
        """Who sent this request, salted and hashed: the address is never stored."""
        address = request.headers.get("X-Real-IP") or request.remote_addr or "?"
        return hashlib.sha256((config["salt"] + address).encode()).hexdigest()

    def owner():
        given = request.headers.get("Authorization", "")
        expected = "Bearer " + config["admin_token"]
        return hmac.compare_digest(given.encode(), expected.encode())

    @app.get("/api/health")
    def health():
        return jsonify(ok=True)

    @app.route("/api/report", methods=["OPTIONS"])
    def preflight():
        return cors(app.make_response(("", 204)))

    @app.post("/api/report")
    def report():
        try:
            body = request.get_json(silent=True)
            checked = reports.check(body, keys)
            store.throttle(checked["product"], sender())
            report_id, created = store.add(checked)
        except reports.Refused as refused:
            return cors(jsonify(ok=False, reason=refused.reason)), refused.status
        if created:
            send(store, config)
        return cors(jsonify(ok=True, ref=f"{checked['product']}-{report_id}", new=created)), (
            201 if created else 200
        )

    @app.get("/api/admin/reports/<product>")
    def list_reports(product):
        if not owner():
            return jsonify(ok=False), 401
        try:
            rows = store.list(product)
        except reports.Refused as refused:
            return jsonify(ok=False, reason=refused.reason), refused.status
        # ⚠ A good moment to retry any copy Gmail did not take earlier.
        send(store, config)
        return jsonify(ok=True, reports=rows)

    @app.delete("/api/admin/reports/<product>/<int:report_id>")
    def delete_report(product, report_id):
        if not owner():
            return jsonify(ok=False), 401
        try:
            gone = store.delete(product, report_id)
        except reports.Refused as refused:
            return jsonify(ok=False, reason=refused.reason), refused.status
        return jsonify(ok=gone), (200 if gone else 404)

    return app


# PythonAnywhere's WSGI file imports `application` from here.
if os.environ.get("FREALLY_BUGS_CONFIG") or os.path.exists(
    os.path.expanduser("~/freally-bugs-config.json")
):
    application = create_app(load_config())
