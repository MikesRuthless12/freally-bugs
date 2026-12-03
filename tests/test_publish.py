"""publish.py's report pages (the owner, 2026-12-03: reports with no server).

    .venv\\Scripts\\python -m pytest tests -q
"""

import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))

import publish  # noqa: E402


def template():
    with open(os.path.join(publish.KIT, "report.html"), encoding="utf-8") as handle:
        return handle.read()


def test_a_report_page_names_where_its_issues_go():
    """A public app's issues go to its own repository; a private app's to the fleet's public inbox."""
    page = publish.report_page(template(), "teleprompt", publish.SITES["teleprompt"])
    assert 'data-issues="MikesRuthless12/freally-teleprompt"' in page
    assert 'data-product-name="Freally Teleprompt"' in page
    page = publish.report_page(template(), "wavelyne", publish.SITES["wavelyne"])
    assert 'data-issues="MikesRuthless12/freally-bugs"' in page
    assert "{{" not in page


def test_a_report_page_talks_to_no_server():
    """Nothing is sent from the page: no server to keep alive, renew or pay for."""
    page = publish.report_page(template(), "flipcopy", publish.SITES["flipcopy"])
    assert "pythonanywhere" not in page.lower()
    assert "connect-src 'none'" in page
    assert "/report-kit/report-compose.js" in page


def test_the_report_kit_carries_the_composer():
    assert "report-compose.js" in publish.REPORT_KIT
    assert "emailcheck.js" not in publish.REPORT_KIT
