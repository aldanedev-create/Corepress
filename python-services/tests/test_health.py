from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_reports_ok_and_endpoints():
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert "/seo/analyze" in body["endpoints"]


def test_root_describes_the_service():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["service"] == "corepress-python-services"
