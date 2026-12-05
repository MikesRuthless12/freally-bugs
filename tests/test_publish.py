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
    page = publish.report_page(template(), "capture", publish.SITES["capture"])
    assert "pythonanywhere" not in page.lower()
    assert "connect-src 'none'" in page
    assert "/report-kit/report-compose.js" in page


def test_the_report_kit_carries_the_composer():
    assert "report-compose.js" in publish.REPORT_KIT


# ── the retired sites (the owner, 2026-12-05: only Freally OS, Teleprompt,
# Sourcerer, File Manager, Capture and Wavelyne on freallyproducts.com) ─────


def _family_page():
    """A footer and a family strip as the site kit writes them, Flipcopy's entries included."""
    def li(slug, name, here=""):
        return f'<li><a href="https://freallyproducts.com/freally-{slug}/"{here}>{name}</a></li>'

    def item(slug, name, tab=""):
        return (
            f'<a {tab}class="marquee__item" href="https://freallyproducts.com/freally-{slug}/">'
            f'<img src="kit/family/{slug}.png" alt="" width="30" height="30" loading="lazy" />{name}</a>'
        )

    footer = li("midi-master", "Freally MIDI Master") + li("flipcopy", "Freally Flipcopy") + li(
        "wavelyne", "Freally Wavelyne", ' aria-current="true"'
    )
    strip = item("flipcopy", "Freally Flipcopy") + item("capture", "Freally Capture")
    hidden = item("flipcopy", "Freally Flipcopy", 'tabindex="-1" ') + item("capture", "Freally Capture", 'tabindex="-1" ')
    return f'<ul class="footer__family">{footer}</ul><div>{strip}</div><div aria-hidden="true">{hidden}</div>'


def test_the_six_are_published_and_the_five_are_not():
    assert set(publish.SITES) == {"wavelyne", "teleprompt", "sourcerer", "file-manager", "capture", "os"}
    assert set(publish.RETIRED) == {"midi-master", "flipcopy", "unloop", "handscore", "takelight"}
    assert not set(publish.SITES) & set(publish.RETIRED)


def test_drop_retired_takes_their_family_entries_out(tmp_path, monkeypatch):
    page = tmp_path / "freally-wavelyne" / "index.html"
    page.parent.mkdir()
    page.write_text(_family_page(), encoding="utf-8")
    publish.drop_retired(str(tmp_path))
    kept = page.read_text(encoding="utf-8")
    assert "flipcopy" not in kept and "midi-master" not in kept
    assert 'href="https://freallyproducts.com/freally-wavelyne/" aria-current="true">Freally Wavelyne' in kept
    assert kept.count("freally-capture/") == 2


def test_drop_retired_refuses_any_other_link_to_a_retired_site(tmp_path, monkeypatch):
    page = tmp_path / "freally-capture" / "features.html"
    page.parent.mkdir()
    page.write_text('<p>Pairs with <a href="../freally-unloop/">Unloop</a>.</p>', encoding="utf-8")
    calls = []
    monkeypatch.setattr(publish, "git", lambda *a, **k: calls.append(a))
    try:
        publish.drop_retired(str(tmp_path))
    except SystemExit as stop:
        assert "retired site" in str(stop) and "features.html" in str(stop)
    else:
        raise AssertionError("a link to a retired site was published")
    assert ("checkout", "-q", "--", ".") in calls  # the half-built tree is put back
