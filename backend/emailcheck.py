"""The reporter's email address: checked as typed, never mailed.

The owner, 2026-10-01: "verify what they entered, not have an email sent
back". So an address is accepted when it is well formed, and that is all
this proves; nothing here sends anything or looks anything up.

The same rules run on the report page (site-kit/report.js), and both are
held to shared/email-cases.json, so the page never accepts an address the
backend then refuses.
"""

import re

# ASCII only: an internationalised domain arrives as punycode (xn--...).
_LOCAL = re.compile(r"^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*$")
_LABEL = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$")
_TLD = re.compile(r"^(?:[A-Za-z]{2,63}|xn--[A-Za-z0-9-]{1,59})$")

# The domains people mistype most, for the page's "did you mean" hint.
COMMON_DOMAINS = (
    "gmail.com",
    "yahoo.com",
    "hotmail.com",
    "outlook.com",
    "icloud.com",
    "aol.com",
    "live.com",
    "msn.com",
    "proton.me",
    "protonmail.com",
    "gmx.de",
    "web.de",
    "yandex.ru",
    "mail.ru",
    "qq.com",
    "163.com",
    "naver.com",
)


def clean(address):
    """The address as it will be stored: trimmed."""
    return address.strip()


def is_valid(address):
    """Whether `address` is a well-formed email address (after trimming)."""
    address = clean(address)
    if not address or len(address) > 254 or address.count("@") != 1:
        return False
    local, domain = address.split("@")
    if not local or len(local) > 64 or not _LOCAL.match(local):
        return False
    labels = domain.split(".")
    if len(labels) < 2 or not all(_LABEL.match(label) for label in labels):
        return False
    return bool(_TLD.match(labels[-1]))


def _distance(a, b):
    """Levenshtein distance, small strings only."""
    previous = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        current = [i]
        for j, cb in enumerate(b, 1):
            current.append(min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (ca != cb)))
        previous = current
    return previous[-1]


def hint(address):
    """A likely correction for a mistyped common domain, or None."""
    address = clean(address)
    if address.count("@") != 1:
        return None
    local, domain = address.split("@")
    domain = domain.lower()
    if domain in COMMON_DOMAINS:
        return None
    best = min(COMMON_DOMAINS, key=lambda d: _distance(domain, d))
    return f"{local}@{best}" if _distance(domain, best) <= 2 else None
