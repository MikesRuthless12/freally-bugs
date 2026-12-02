"""A copy of every report, emailed to the owner (owner, 2026-10-01).

Sent from freallyproducts@gmail.com through Gmail's SMTP server — the one
mail server a free PythonAnywhere account may reach — with a Gmail app
password. ⛔ Never to the person who filed the report: their address is only
checked as typed (emailcheck.py), never mailed.

⚠ Best-effort by design. The report is stored before anything is sent, so a
mail failure loses nothing: the row stays `notified = 0` and the next request
tries again.
"""

import smtplib
from email.message import EmailMessage

# Every product the server takes (reports.PRODUCTS; a test holds the two
# together). Four of ten were here, so six products' reports were stored and
# never mailed (Gemini's review, B-1).
PRODUCT_NAMES = {
    "flipcopy": "Freally Flipcopy",
    "midi-master": "Freally MIDI Master",
    "wavelyne": "Freally Wavelyne",
    "unloop": "Freally Unloop",
    "sourcerer": "Freally Sourcerer",
    "teleprompt": "Freally Teleprompt",
    "file-manager": "Freally File Manager",
    "capture": "Freally Capture",
    "handscore": "Freally Handscore",
    "takelight": "Freally Takelight",
}


def one_line(value):
    """A report's text as one header line: a line break in a header made
    EmailMessage raise, uncaught, and every later report and admin listing
    failed with it (Gemini's review, B-2)."""
    return " ".join(str(value).split())


def message(product, report, sender, to):
    """The email for one stored report."""
    app = report["app"]
    name = PRODUCT_NAMES.get(product, product)
    mail = EmailMessage()
    mail["From"] = sender
    mail["To"] = to
    mail["Subject"] = one_line(
        f"[{name} {app.get('version', '?')}] {app.get('kind', '?')}: "
        f"{one_line(app.get('type') or app.get('message') or '')[:80]}"
    )
    lines = [
        f"{name} — report #{report['id']}",
        "",
        "From the app (signed):",
        f"  kind:     {app.get('kind', '')}",
        f"  error:    {app.get('type', '')}",
        f"  message:  {app.get('message', '')}",
        f"  location: {app.get('location', '')}",
        f"  version:  {app.get('version', '')} (build {app.get('build', '')})",
        f"  system:   {app.get('os', '')}",
        f"  host:     {app.get('host', '')}",
        f"  crash id: {app.get('crash_id', '')}",
    ]
    frames = app.get("frames") or []
    if frames:
        lines += ["  frames:"] + [f"    {frame}" for frame in frames]
    lines += [
        "",
        "From the person:",
        f"  what happened: {report.get('what') or '(nothing written)'}",
        f"  steps:         {report.get('steps') or '(nothing written)'}",
        f"  email:         {report.get('email') or '(none given)'}",
        "",
        "Triage it in the dashboard; it leaves the server once triaged.",
    ]
    mail.set_content("\n".join(lines))
    return mail


def send_pending(store, config, connect=None):
    """Emails every stored report not yet emailed; returns how many went."""
    password = config.get("gmail_app_password")
    to = config.get("notify_to")
    sender = config.get("sender", "freallyproducts@gmail.com")
    if not password or not to:
        return 0
    pending = [(product, row) for product in PRODUCT_NAMES for row in store.unnotified(product)]
    if not pending:
        return 0
    connect = connect or (lambda: smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=20))
    sent = 0
    try:
        with connect() as smtp:
            smtp.login(sender, password)
            for product, row in pending:
                smtp.send_message(message(product, row, sender, to))
                store.mark_notified(product, row["id"])
                sent += 1
    except (OSError, smtplib.SMTPException):
        # ⚠ Kept for the next try; the report itself is already safe.
        pass
    return sent
