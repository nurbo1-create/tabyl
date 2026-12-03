from fastapi.testclient import TestClient

from app import __version__
from app.core.config import Settings
from app.main import create_app
from app.services.storage import InMemoryStore


def test_health_ok(client: TestClient) -> None:
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "version": __version__}


def test_health_exposes_no_config(client: TestClient) -> None:
    body = client.get("/health").json()

    assert set(body) == {"status", "version"}


def test_health_is_outside_api_prefix(client: TestClient) -> None:
    assert client.get("/api/v1/health").status_code == 404


def test_docs_and_openapi_available_in_dev(client: TestClient) -> None:
    assert client.get("/docs").status_code == 200

    schema = client.get("/openapi.json").json()
    assert schema["info"]["title"] == "Tabyl API"
    assert "/health" in schema["paths"]


def test_docs_hidden_in_production() -> None:
    with TestClient(create_app(Settings(env="production"), store=InMemoryStore())) as prod:
        assert prod.get("/docs").status_code == 404
        assert prod.get("/openapi.json").status_code == 404
        assert prod.get("/health").status_code == 200
