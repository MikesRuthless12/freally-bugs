"""Writes a fixed bug into a product's CHANGELOG.md, under [Unreleased] → Fixed.

Keep a Changelog layout: `## [Unreleased]` at the top of the releases, with
`### Fixed` inside it. Either is made when it is missing; nothing else in the
file moves.
"""

import re


def add_fixed(text, line):
    """`text` with `- line` added to [Unreleased] → Fixed."""
    entry = f"- {line.strip()}"
    newline = "\r\n" if "\r\n" in text else "\n"
    lines = text.replace("\r\n", "\n").split("\n")

    def is_release(row):
        return re.match(r"^## \[", row) is not None

    unreleased = next(
        (i for i, row in enumerate(lines) if re.match(r"^## \[Unreleased\]", row, re.I)), None
    )
    if unreleased is None:
        first = next((i for i, row in enumerate(lines) if is_release(row)), len(lines))
        lines[first:first] = ["## [Unreleased]", "", "### Fixed", "", entry, ""]
        return newline.join(lines)

    end = next(
        (i for i in range(unreleased + 1, len(lines)) if is_release(lines[i])), len(lines)
    )
    fixed = next(
        (i for i in range(unreleased + 1, end) if re.match(r"^### Fixed\b", lines[i], re.I)), None
    )
    if fixed is None:
        # After the section's last non-blank line.
        at = end
        while at > unreleased + 1 and not lines[at - 1].strip():
            at -= 1
        lines[at:at] = ["", "### Fixed", "", entry]
        return newline.join(lines)

    # After the last item of Fixed (before the next ### or ##).
    stop = next(
        (i for i in range(fixed + 1, end) if lines[i].startswith("### ")), end
    )
    at = stop
    while at > fixed + 1 and not lines[at - 1].strip():
        at -= 1
    if at == fixed + 1:
        lines[at:at] = ["", entry]
    else:
        lines[at:at] = [entry]
    return newline.join(lines)
