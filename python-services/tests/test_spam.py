from fastapi.testclient import TestClient

from app.main import app
from app.spam_detector import check

client = TestClient(app)

CLEAN = (
    "Thanks for the write-up. The part about pooling connections in a serverless "
    "environment was the piece I kept getting wrong in my own project."
)

SPAMMY = (
    "BUY NOW!!! Best crypto giveaway, click here to make money fast. "
    "https://spam.example/1 https://spam.example/2 https://spam.example/3 "
    "https://spam.example/4 Call +1 555 123 4567 now, 100% free, act now!"
)


def test_clean_text_is_not_spam():
    response = client.post("/spam/check", json={"content": CLEAN})
    body = response.json()

    assert response.status_code == 200
    assert body["isSpam"] is False
    assert body["score"] < 30
    assert body["reasons"] == []


def test_obvious_spam_is_flagged_with_reasons():
    response = client.post("/spam/check", json={"content": SPAMMY})
    body = response.json()

    assert body["isSpam"] is True
    assert body["score"] >= 30
    assert len(body["reasons"]) >= 2


def test_link_flood_scores_points():
    result = check("Look " + " ".join(f"https://x.example/{i}" for i in range(6)))
    assert result.score >= 25
    assert any("links" in reason for reason in result.reasons)


def test_short_submission_is_penalised():
    result = check("Hi")
    assert result.score >= 10
    assert any("short" in reason for reason in result.reasons)


def test_staff_impersonation_is_flagged():
    result = check(CLEAN, author="Admin Support")
    assert any("impersonates" in reason for reason in result.reasons)


def test_score_is_capped_at_100():
    result = check(SPAMMY * 5)
    assert 70 <= result.score <= 100
    assert result.isSpam is True


def test_threshold_is_configurable():
    mild = "Great post!! See https://a.example https://b.example https://c.example"
    strict = check(mild, threshold=5)
    lenient = check(mild, threshold=95)

    assert strict.score == lenient.score
    assert strict.isSpam is True
    assert lenient.isSpam is False


def test_rejects_empty_content():
    response = client.post("/spam/check", json={"content": ""})
    assert response.status_code == 422
