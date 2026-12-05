"""fixes/harvest.py: every repo's bug fixes, from its history, in docs/bug-fixes.md.

The owner, 2026-12-03: "i need all my repos/apps bug fixes to be somewhere and how
i fixed them, like the cause and everything as a part of my changelogs".

    .venv\\Scripts\\python -m pytest tests -q
"""

import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "fixes"))

import harvest  # noqa: E402


def test_a_fix_is_told_by_its_subject_or_its_trailer():
    fixes = [
        ("Bug reports: the account name scrubbed where it ends a path too (Gemini's review, S-38, in part)", ""),
        ("A job started with no clash rule asks before replacing, never skips silently (owner's bug, 2026-12-02)", ""),
        ("Verify: a job's bar never goes back while it verifies (the app leg's copy.verify-progress red)", ""),
        ("Fix the meter's peak hold", ""),
        ("Settings: the skip-words box re-syncs during render (fixes a lint error from 36cb0b1)", ""),
        ("The intro waits for its window", "Some words.\n\nBug-fix: the intro played behind the app\n"),
        ("Export: no crash on an empty clip", ""),
    ]
    for subject, body in fixes:
        assert harvest.is_fix(subject, body), subject
    others = [
        ("Roadmap: the night ticked: the whole app leg green, the four reds it found fixed", ""),
        ("Site kit 75861b2a6fdb: Gemini's kit findings fixed, the site rebuilt", ""),
        ("Merge branch 'fix/x' into main", ""),
        ("Publish the docs sites", ""),
        ("Handoff: the bugs fixed today", ""),
        ("Docs: TASK-DOCS1; the one-job fixes proven on the release app", ""),
        ("Add the plot kit's waveform layers", ""),
    ]
    for subject, body in others:
        assert not harvest.is_fix(subject, body), subject


def test_an_entry_keeps_the_story_and_drops_the_bookkeeping():
    body = (
        "without_home wrote the account name only between two separators, so it stayed\n"
        "where it ended a path.\n\n"
        "It now goes wherever it is a whole path component.\n\n"
        "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\n"
    )
    text = harvest.entry("575f1b7", "2026-12-02", "Bug reports: the name scrubbed (S-38) [skip ci]", body)
    assert text.startswith("### Bug reports: the name scrubbed (S-38)\n")
    assert "[skip ci]" not in text
    assert "Co-Authored-By" not in text
    assert "`575f1b7`, 2026-12-02" in text
    assert "so it stayed\nwhere it ended a path." in text
    assert "whole path component" in text


def test_a_long_story_is_cut_at_a_paragraph_and_says_where_the_rest_is():
    body = "\n\n".join(f"Paragraph {i}: " + "word " * 60 for i in range(12))
    text = harvest.entry("abc1234", "2026-12-01", "Fix x", body)
    assert len(text) < harvest.STORY + 400
    assert "Paragraph 0" in text
    assert "Paragraph 11" not in text
    assert text.rstrip().endswith("(the rest: `git show abc1234`)")


def test_a_former_roster_name_is_taken_out_and_an_ordinary_phrase_is_not(tmp_path):
    """No real or stage name in any doc (the owner, 2026-12-01). Old commits may name
    one; the private list (never in a repository) takes them out. Made-up names here."""
    mapping = tmp_path / "mapping.json"
    mapping.write_text(
        '{"models": ['
        '{"old_name": "Zed Quorra", "old_id": "zed-quorra", "aliases": ["Mo-Lix"]},'
        '{"old_name": "The Clack", "old_id": "the-clack", "aliases": ["No Limmit"]}'
        "]}",
        encoding="utf-8",
    )
    names = harvest.load_names(str(mapping))
    text = (
        "Zed Quorra and Mo-Lix apart; `zed-quorra` passed; "
        "the clack, no limmit, a the-clack length and a quorra stay."
    )
    out = harvest.redact(text, names)
    assert "Quorra" not in out and "Mo-Lix" not in out and "zed-quorra" not in out
    assert out.count(harvest.TAKEN_OUT) == 3
    # an id is a name only as code (`id`); in prose it is a word (Teleprompt's "too-short FFT")
    assert "the clack, no limmit, a the-clack length and a quorra stay." in out


def git(cwd, *args, env=None):
    subprocess.run(["git", *args], cwd=cwd, check=True, capture_output=True, env=env)


def test_a_repo_gets_its_fixes_newest_first_and_nothing_else(tmp_path):
    repo = tmp_path / "Freally Sample"
    repo.mkdir()
    git(repo, "init", "-q", "-b", "main")
    git(repo, "config", "user.name", "T")
    git(repo, "config", "user.email", "t@example.com")
    for i, (subject, body, day) in enumerate(
        [
            ("Add the first feature", "", "2026-11-01T10:00:00"),
            ("Fix the crash on start", "It read a file that was not there.\n\nNow it asks first.", "2026-11-02T10:00:00"),
            ("Roadmap: two bugs fixed", "", "2026-11-03T10:00:00"),
            ("Export: the last bar no longer drops (owner's bug, 2026-11-04)", "The loop ended one bar early.", "2026-11-04T10:00:00"),
        ]
    ):
        (repo / f"f{i}.txt").write_text(str(i), encoding="utf-8")
        git(repo, "add", ".")
        env = {**os.environ, "GIT_AUTHOR_DATE": day, "GIT_COMMITTER_DATE": day}
        git(repo, "commit", "-q", "-m", subject + ("\n\n" + body if body else ""), env=env)

    path, count = harvest.harvest(str(repo))
    assert count == 2
    assert path == str(repo / "docs" / "bug-fixes.md")
    text = (repo / "docs" / "bug-fixes.md").read_text(encoding="utf-8")
    assert text.startswith("# Bug fixes: Freally Sample\n")
    assert text.index("the last bar no longer drops") < text.index("Fix the crash on start")
    assert "It read a file that was not there." in text
    assert "first feature" not in text and "Roadmap" not in text
    # the same history writes the same file
    harvest.harvest(str(repo))
    assert (repo / "docs" / "bug-fixes.md").read_text(encoding="utf-8") == text


def make_repo(path, commits):
    """A git repository at `path` with `commits`: (subject, body, ISO date)."""
    path.mkdir()
    git(path, "init", "-q", "-b", "main")
    git(path, "config", "user.name", "T")
    git(path, "config", "user.email", "t@example.com")
    for i, (subject, body, day) in enumerate(commits):
        (path / f"f{i}.txt").write_text(str(i), encoding="utf-8")
        git(path, "add", ".")
        env = {**os.environ, "GIT_AUTHOR_DATE": day, "GIT_COMMITTER_DATE": day}
        git(path, "commit", "-q", "-m", subject + ("\n\n" + body if body else ""), env=env)
    return path


def test_a_product_lists_its_stock_plugins_fixes_from_their_own_histories(tmp_path):
    """The owner, 2026-12-04: MIDI Master and Takelight become Wavelyne's stock plugins,
    and Wavelyne's page carries their bug fixes, past and to come. Their past fixes stay
    in their own (private) histories, so Wavelyne's file gathers them, each marked."""
    host = make_repo(
        tmp_path / "Freally Host",
        [
            ("Fix the mixer's meter", "It held the peak forever.", "2026-11-02T10:00:00"),
            ("Add a feature", "", "2026-11-05T10:00:00"),
        ],
    )
    plugin = make_repo(
        tmp_path / "Freally Plugin",
        [
            ("Export: no crash on an empty clip", "An empty clip had no first note.", "2026-11-03T10:00:00"),
            ("Roadmap: a fix ticked", "", "2026-11-04T10:00:00"),
        ],
    )
    path, count = harvest.harvest(str(host), extra=[("Freally Plugin", str(plugin))])
    assert count == 2
    text = open(path, encoding="utf-8").read()
    assert text.startswith("# Bug fixes: Freally Host\n")
    assert "Freally Plugin" in text.split("## ")[0], "the head names the plugins it carries"
    # newest first across both histories, the plugin's own marked with its name
    assert text.index("### Freally Plugin: Export: no crash on an empty clip") < text.index(
        "### Fix the mixer's meter"
    )
    assert "An empty clip had no first note." in text
    assert "in Freally Plugin's history, 2026-11-03" in text
    assert "a fix ticked" not in text
    # the same histories write the same file
    harvest.harvest(str(host), extra=[("Freally Plugin", str(plugin))])
    assert open(path, encoding="utf-8").read() == text


def test_the_carried_products_are_listed_as_a_sentence():
    assert harvest.listed(["A"]) == "A"
    assert harvest.listed(["A", "B"]) == "A and B"
    assert harvest.listed(["A", "B", "C", "D"]) == "A, B, C and D"

