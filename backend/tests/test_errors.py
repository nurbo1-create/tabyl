"""The error format the frontend relies on: always {"detail": ...}, never a stack trace."""

from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from pydantic import BaseModel, Field

from app.core.errors import INTERNAL_ERROR_DETAIL


class _Payload(BaseModel):
    title: str = Field(min_length=3)
    password: str


def _add_probe_routes(app: FastAPI) -> None:
    @app.get("/api/v1/_probe/conflict")
    def conflict() -> None:
        raise HTTPException(status_code=409, detail="Email already registered")

    @app.post("/api/v1/_probe/validate")
    def validate(payload: _Payload) -> dict:
        return {"ok": True}

    @app.get("/api/v1/_probe/crash")
    def crash() -> None:
        raise RuntimeError("secret internal state /var/lib/tabyl")


def test_unknown_route_returns_json_404(client: TestClient) -> None:
    response = client.get("/api/v1/does-not-exist")

    assert response.status_code == 404
    assert response.json() == {"detail": "Not Found"}


def test_wrong_method_returns_json_405(client: TestClient) -> None:
    response = client.post("/health")

    assert response.status_code == 405
    assert response.json() == {"detail": "Method Not Allowed"}


def test_http_exception_keeps_string_detail(app: FastAPI, client: TestClient) -> None:
    _add_probe_routes(app)

    response = client.get("/api/v1/_probe/conflict")

    assert response.status_code == 409
    assert response.json() == {"detail": "Email already registered"}


def test_validation_error_is_list_without_user_input(app: FastAPI, client: TestClient) -> None:
    _add_probe_routes(app)

    response = client.post("/api/v1/_probe/validate", json={"title": "ab", "password": 123})

    assert response.status_code == 422
    detail = response.json()["detail"]
    assert isinstance(detail, list) and detail
    assert all(set(item) == {"loc", "msg", "type"} for item in detail)
    assert "123" not in response.text  # submitted values are not echoed back


def test_unexpected_error_is_generic_500(app: FastAPI, client: TestClient) -> None:
    _add_probe_routes(app)

    response = client.get("/api/v1/_probe/crash")

    assert response.status_code == 500
    assert response.json() == {"detail": INTERNAL_ERROR_DETAIL}
    assert "Traceback" not in response.text
    assert "/var/lib/tabyl" not in response.text
