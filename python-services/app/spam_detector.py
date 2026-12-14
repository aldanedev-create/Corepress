"""Heuristic spam scoring for submitted content.

Deliberately simple and explainable: every point added is reported as a reason,
so an editor can see why a comment or post was flagged. No ML model, no API.
"""

from __future__ import annotations

import os
import re
from typing import List, Tuple

from .schemas import SpamResponse

DEFAULT_THRESHOLD = int(os.getenv("SPAM_THRESHOLD", "30"))

SPAM_PHRASES = (
    "buy now",
    "click here",
    "limited time offer",
    "work from home",
    "make money fast",
    "100% free",
    "no credit card",
    "act now",
    "risk free",
    "guaranteed income",
    "viagra",
    "casino",
    "crypto giveaway",
)

URL_PATTERN = re.compile(r"https?://[^\s<>\"]+", re.IGNORECASE)
EMAIL_PATTERN = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")
PHONE_PATTERN = re.compile(r"(?:\+?\d[\d\s().-]{8,}\d)")
HTML_LINK_PATTERN = re.compile(r"<a\s[^>]*href=", re.IGNORECASE)
CAPS_WORD_PATTERN = re.compile(r"\b[A-Z]{4,}\b")


def _score(content: str, author: str | None, email: str | None) -> Tuple[int, List[str]]:
    score = 0
    reasons: List[str] = []
    lowered = content.lower()

    links = URL_PATTERN.findall(content) + HTML_LINK_PATTERN.findall(content)
    if len(links) > 3:
        score += 25
        reasons.append(f"{len(links)} links in a single submission")
    elif len(links) == 3:
        score += 10
        reasons.append("Several links in a single submission")

    matched = [phrase for phrase in SPAM_PHRASES if phrase in lowered]
    if matched:
        score += min(30, 10 * len(matched))
        reasons.append(f"Contains spam phrases: {', '.join(matched[:3])}")

    words = content.split()
    if words:
        caps = CAPS_WORD_PATTERN.findall(content)
        if len(caps) >= 3 and len(caps) / max(len(words), 1) > 0.05:
            score += 10
            reasons.append("Excessive use of ALL CAPS")

        letters = [character for character in content if character.isalpha()]
        if letters:
            upper_ratio = sum(1 for character in letters if character.isupper()) / len(letters)
            if upper_ratio > 0.5 and len(letters) > 40:
                score += 10
                reasons.append("More than half the text is upper case")

        if len(words) < 4:
            score += 10
            reasons.append("Very short submission")

    if content.count("!") >= 5:
        score += 5
        reasons.append("Excessive exclamation marks")

    if PHONE_PATTERN.search(content):
        score += 10
        reasons.append("Contains a phone number")

    if email and EMAIL_PATTERN.search(content) and email.lower() not in content.lower():
        score += 5
        reasons.append("Contains an email address different from the author's")

    if author and any(token in author.lower() for token in ("admin", "moderator", "support")):
        score += 10
        reasons.append("Author name impersonates staff")

    return min(score, 100), reasons


def check(content: str, author: str | None = None, email: str | None = None,
          threshold: int | None = None) -> SpamResponse:
    score, reasons = _score(content, author, email)
    limit = DEFAULT_THRESHOLD if threshold is None else threshold
    return SpamResponse(isSpam=score >= limit, score=score, reasons=reasons)
