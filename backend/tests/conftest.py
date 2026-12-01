import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


@pytest.fixture
def settings() -> Settings:
    return Settings(env="test")


@pytest.fixture
def app(settings: Settings):
    return create_app(settings)


@pytest.fixture
def client(app) -> TestClient:
    # raise_server_exceptions=False: assert on the 500 response the browser would get.
    with TestClient(app, raise_server_exceptions=False) as test_client:
        yield test_client
