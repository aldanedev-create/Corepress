from fastapi.testclient import TestClient

from app.main import app
from app.seo_checker import analyze

client = TestClient(app)

GOOD_HTML = """
<h2>Why schema matters</h2>
<p>{body}</p>
<p><img src="https://example.com/a.png" alt="A diagram of the schema" /></p>
<p><a href="/blog">Read more</a></p>
"""


def _long_body(words: int = 350, keyword: str = "postgres") -> str:
    sentence = f"Using {keyword} for content storage keeps relationships honest. "
    return sentence * (words // 8)


def test_well_formed_article_scores_well():
    payload = {
        "title": "Postgres for a CMS: schemas, slugs and indexes",
        "content": GOOD_HTML.format(body=_long_body()),
        "keywords": ["postgres"],
        "seoDescription": "A" * 120,
    }
    response = client.post("/seo/analyze", json=payload)
    assert response.status_code == 200

    body = response.json()
    assert body["score"] >= 80
    assert body["grade"] in {"A", "B"}
    assert body["metrics"]["wordCount"] > 300
    assert body["metrics"]["headings"] == 1


def test_thin_content_is_flagged():
    response = client.post(
        "/seo/analyze",
        json={"title": "Short", "content": "<p>Too short.</p>"},
    )
    body = response.json()

    assert body["score"] < 70
    messages = " ".join(issue["message"] for issue in body["issues"])
    assert "under 300 words" in messages
    assert "Missing meta description" in messages
    assert body["grade"] in {"C", "D", "F"}


def test_missing_keyword_is_an_error():
    report = analyze(
        title="A perfectly reasonable title for testing",
        content=GOOD_HTML.format(body=_long_body()),
        keywords=["kubernetes"],
        seo_description="B" * 130,
    )
    assert any(issue.type == "keywords" and issue.severity == "error" for issue in report.issues)


def test_keyword_stuffing_is_penalised():
    stuffed = "postgres " * 400
    report = analyze(
        title="A perfectly reasonable title for testing",
        content=f"<h2>Postgres</h2><p>{stuffed}</p>",
        keywords=["postgres"],
        seo_description="C" * 130,
    )
    assert any("stuffing" in issue.message for issue in report.issues)


def test_script_tags_are_ignored_when_counting_words():
    report = analyze(
        title="A perfectly reasonable title for testing",
        content="<p>Hello world.</p><script>var x = '" + "word " * 500 + "';</script>",
        keywords=[],
        seo_description="D" * 130,
    )
    assert report.metrics["wordCount"] < 50


def test_rejects_empty_payload():
    response = client.post("/seo/analyze", json={"title": "", "content": ""})
    assert response.status_code == 422
