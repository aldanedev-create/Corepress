"""Deterministic SEO scoring.

Rules are explicit and testable: no LLM, no network call. Each rule adjusts a
starting score of 100 and may add an issue plus a suggestion.
"""

from __future__ import annotations

import re
from html.parser import HTMLParser
from typing import Dict, List, Tuple

from .schemas import SeoIssue, SeoResponse


class _TextExtractor(HTMLParser):
    """Collects visible text and counts headings without a regex-only approach."""

    def __init__(self) -> None:
        super().__init__()
        self._chunks: List[str] = []
        self.headings = 0
        self.images = 0
        self.images_without_alt = 0
        self.links = 0
        self._in_script = False

    def handle_starttag(self, tag: str, attrs: List[Tuple[str, str | None]]) -> None:
        if tag in {"script", "style"}:
            self._in_script = True
        if tag in {"h2", "h3"}:
            self.headings += 1
        if tag == "img":
            self.images += 1
            attributes = dict(attrs)
            if not attributes.get("alt"):
                self.images_without_alt += 1
        if tag == "a":
            self.links += 1

    def handle_endtag(self, tag: str) -> None:
        if tag in {"script", "style"}:
            self._in_script = False

    def handle_data(self, data: str) -> None:
        if not self._in_script:
            self._chunks.append(data)

    @property
    def text(self) -> str:
        return re.sub(r"\s+", " ", " ".join(self._chunks)).strip()


def _extract(content: str) -> _TextExtractor:
    parser = _TextExtractor()
    parser.feed(content)
    parser.close()
    return parser


def _grade(score: int) -> str:
    if score >= 90:
        return "A"
    if score >= 75:
        return "B"
    if score >= 60:
        return "C"
    if score >= 40:
        return "D"
    return "F"


def analyze(title: str, content: str, keywords: List[str] | None = None,
            seo_description: str | None = None) -> SeoResponse:
    keywords = [keyword.strip().lower() for keyword in (keywords or []) if keyword.strip()]
    parsed = _extract(content)
    text = parsed.text
    words = [word for word in text.split(" ") if word]
    word_count = len(words)

    issues: List[SeoIssue] = []
    suggestions: List[str] = []
    score = 100

    title_length = len(title.strip())
    if title_length < 30:
        score -= 10
        issues.append(
            SeoIssue(type="title", message="Title is shorter than 30 characters", severity="warning")
        )
        suggestions.append("Aim for a 50-60 character title so search results do not truncate it.")
    elif title_length > 60:
        score -= 8
        issues.append(
            SeoIssue(type="title", message="Title is longer than 60 characters", severity="warning")
        )
        suggestions.append("Shorten the title to 60 characters or fewer.")

    description_length = len((seo_description or "").strip())
    if description_length == 0:
        score -= 20
        issues.append(
            SeoIssue(type="description", message="Missing meta description", severity="error")
        )
        suggestions.append("Write a 120-160 character meta description.")
    elif description_length < 70:
        score -= 8
        issues.append(
            SeoIssue(
                type="description",
                message="Meta description is shorter than 70 characters",
                severity="warning",
            )
        )
    elif description_length > 160:
        score -= 8
        issues.append(
            SeoIssue(
                type="description",
                message="Meta description exceeds 160 characters",
                severity="warning",
            )
        )

    if word_count < 300:
        score -= 15
        issues.append(
            SeoIssue(type="content", message="Content is under 300 words", severity="warning")
        )
        suggestions.append("Longer, structured articles rank better. Aim for 800+ words on pillar pages.")

    if parsed.headings == 0:
        score -= 10
        issues.append(
            SeoIssue(type="structure", message="No H2/H3 headings found", severity="warning")
        )
        suggestions.append("Break the article into sections with H2 and H3 headings.")

    keyword_density = 0.0
    if keywords and word_count:
        lowered = text.lower()
        hits = sum(lowered.count(keyword) for keyword in keywords)
        keyword_density = round((hits / word_count) * 100, 2)
        if hits == 0:
            score -= 15
            issues.append(
                SeoIssue(
                    type="keywords",
                    message="None of the target keywords appear in the content",
                    severity="error",
                )
            )
            suggestions.append("Mention the target keyword in the first paragraph and in a heading.")
        elif keyword_density > 4:
            score -= 10
            issues.append(
                SeoIssue(
                    type="keywords",
                    message="Keyword density looks like stuffing",
                    severity="warning",
                )
            )
            suggestions.append("Reduce keyword repetition; write for readers first.")

    if parsed.images == 0:
        score -= 5
        issues.append(SeoIssue(type="media", message="No images in the content", severity="info"))
    elif parsed.images_without_alt:
        score -= 5
        issues.append(
            SeoIssue(
                type="accessibility",
                message=f"{parsed.images_without_alt} image(s) missing alt text",
                severity="warning",
            )
        )
        suggestions.append("Add descriptive alt text to every image.")

    if parsed.links == 0:
        score -= 3
        issues.append(
            SeoIssue(type="links", message="No internal or external links", severity="info")
        )

    clamped = max(0, min(100, score))

    metrics: Dict[str, float | int | bool] = {
        "titleLength": title_length,
        "descriptionLength": description_length,
        "wordCount": word_count,
        "headings": parsed.headings,
        "images": parsed.images,
        "links": parsed.links,
        "keywordDensity": keyword_density,
        "hasFeaturedImage": parsed.images > 0,
    }

    return SeoResponse(
        score=clamped,
        grade=_grade(clamped),  # type: ignore[arg-type]
        issues=issues,
        suggestions=suggestions,
        metrics=metrics,
    )
