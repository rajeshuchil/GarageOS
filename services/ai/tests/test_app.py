import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.config import Settings
from app.main import create_app


def test_health_reports_running():
    response = TestClient(create_app()).get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "garageos-ai"}


def test_unknown_address_returns_standard_error():
    response = TestClient(create_app()).get("/nothing-here")
    assert response.status_code == 404
    assert response.json()["success"] is False


def test_unexpected_error_hides_details():
    app = create_app()

    @app.get("/crash")
    def crash():
        raise RuntimeError("secret internal detail")

    response = TestClient(app, raise_server_exceptions=False).get("/crash")
    assert response.status_code == 500
    assert response.json()["error"]["code"] == "INTERNAL_ERROR"
    assert "secret internal detail" not in response.text


def test_invalid_log_level_is_rejected(monkeypatch):
    monkeypatch.setenv("AI_LOG_LEVEL", "LOUD")
    with pytest.raises(ValidationError):
        Settings()
