from __future__ import annotations

from datetime import datetime, timedelta, timezone
import json
import sqlite3
from fastapi.testclient import TestClient
import pytest

from app.main import app
from app.v2.services.history import HistoryStorageError, HistoryStore
from app.v2 import router as v2_router_module

client = TestClient(app)

SAMPLE_FEATURES = {
    "Gender": "Female",
    "Age": 23,
    "Height": 1.66,
    "Weight": 59,
    "family_history_with_overweight": "no",
    "FAVC": "no",
    "FCVC": 3.0,
    "NCP": 3.0,
    "CAEC": "Sometimes",
    "SMOKE": "no",
    "CH2O": 2.5,
    "SCC": "yes",
    "FAF": 2.5,
    "TUE": 0.5,
    "CALC": "no",
    "MTRANS": "Walking",
}


@pytest.fixture()
def isolated_history_store(tmp_path, monkeypatch):
    db_file = tmp_path / "test_history.db"
    store = HistoryStore(db_path=db_file, retention_days=30, max_records=50)
    store.init_schema()
    monkeypatch.setattr(v2_router_module, "history_store", store)
    return store


def test_history_save_rejects_missing_or_false_consent(isolated_history_store):
    payload = {
        "consent_accepted": False,
        "save_to_history": True,
        "model_mode": "full_feature",
        "predicted_class": "Normal_Weight",
        "predicted_label": "Normal Weight",
        "binary_grouping": "Not Obese",
        "top_class_score": 0.95,
        "bmi": 21.41,
        "predictions": [],
    }
    resp = client.post("/api/v2/history", json=payload)
    assert resp.status_code == 400
    assert "consent" in resp.json()["detail"].lower()

    # Ensure nothing was persisted
    list_resp = client.get("/api/v2/history")
    assert list_resp.status_code == 200
    assert list_resp.json()["total_count"] == 0


def test_predict_consent_bypass_rejected_and_default_not_saved(isolated_history_store):
    # Default predict should NOT save
    resp_default = client.post(
        "/api/v2/predict",
        json={"model_mode": "full_feature", "features": SAMPLE_FEATURES},
    )
    assert resp_default.status_code == 200
    assert resp_default.json()["saved_record_id"] is None
    assert client.get("/api/v2/history").json()["total_count"] == 0

    # Attempt save_to_history=true without consent_accepted=true -> 400
    resp_bypass = client.post(
        "/api/v2/predict",
        json={
            "model_mode": "full_feature",
            "features": SAMPLE_FEATURES,
            "save_to_history": True,
            "consent_accepted": False,
        },
    )
    assert resp_bypass.status_code == 400
    assert client.get("/api/v2/history").json()["total_count"] == 0


def test_predict_with_consent_saves_and_deletes_cleanly(isolated_history_store):
    resp = client.post(
        "/api/v2/predict",
        json={
            "model_mode": "compare_all",
            "features": SAMPLE_FEATURES,
            "save_to_history": True,
            "consent_accepted": True,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    record_id = body["saved_record_id"]
    assert record_id is not None

    # List history
    hist = client.get("/api/v2/history").json()
    assert hist["total_count"] == 1
    rec = hist["records"][0]
    assert rec["id"] == record_id
    assert rec["consent_accepted"] is True
    assert rec["model_mode"] == "compare_all"
    assert len(rec["predictions"]) == 3

    # Delete single record
    del_resp = client.delete(f"/api/v2/history/{record_id}")
    assert del_resp.status_code == 200
    assert del_resp.json() == {"deleted": True, "id": record_id}
    assert client.get("/api/v2/history").json()["total_count"] == 0

    # Deleting unknown ID returns 404
    missing_resp = client.delete(f"/api/v2/history/{record_id}")
    assert missing_resp.status_code == 404


def test_history_post_save_and_clear_all(isolated_history_store):
    for label in ("Normal Weight", "Overweight Level I"):
        resp = client.post(
            "/api/v2/history",
            json={
                "consent_accepted": True,
                "save_to_history": True,
                "model_mode": "lifestyle_only",
                "predicted_class": label.replace(" ", "_"),
                "predicted_label": label,
                "binary_grouping": "Not Obese",
                "top_class_score": 0.72,
                "bmi": 22.5,
                "explanation_summary": "Age (+0.12), FAF (-0.08)",
                "predictions": [
                    {
                        "model_id": "lifestyle_only",
                        "display_name": "Lifestyle-Only Model",
                        "predicted_class": label.replace(" ", "_"),
                        "predicted_label": label,
                        "binary_grouping": "Not Obese",
                        "top_class_score": 0.72,
                    }
                ],
            },
        )
        assert resp.status_code == 201

    assert client.get("/api/v2/history").json()["total_count"] == 2
    clear_resp = client.delete("/api/v2/history")
    assert clear_resp.status_code == 200
    assert clear_resp.json()["deleted_count"] == 2
    assert client.get("/api/v2/history").json()["total_count"] == 0


def test_retention_policy_prunes_expired_records(tmp_path):
    db_file = tmp_path / "retention.db"
    store = HistoryStore(db_path=db_file, retention_days=7, max_records=10)
    store.init_schema()

    old_ts = (datetime.now(timezone.utc) - timedelta(days=10)).isoformat()
    with sqlite3.connect(str(db_file)) as conn:
        conn.execute(
            """
            INSERT INTO assessment_history (
                id, created_at, model_mode, predicted_class,
                predicted_label, binary_grouping, top_class_score,
                bmi, consent_accepted, explanation_summary, predictions_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
            """,
            (
                "expired-id",
                old_ts,
                "bmi_baseline",
                "Normal_Weight",
                "Normal Weight",
                "Not Obese",
                0.99,
                21.4,
                None,
                json.dumps([]),
            ),
        )

    records = store.list_records()
    assert records == []


def test_database_failure_handled_safely(monkeypatch):
    class BrokenStore:
        retention_days = 30

        def is_healthy(self):
            return False

        def list_records(self):
            raise HistoryStorageError("History storage is temporarily unavailable.")

        def save_record(self, **kwargs):
            raise HistoryStorageError("History storage is temporarily unavailable.")

        def delete_record(self, record_id):
            raise HistoryStorageError("History storage is temporarily unavailable.")

        def clear_all(self):
            raise HistoryStorageError("History storage is temporarily unavailable.")

    monkeypatch.setattr(v2_router_module, "history_store", BrokenStore())

    health = client.get("/api/v2/health")
    assert health.status_code == 200
    assert health.json()["database_available"] is False

    ready = client.get("/api/v2/ready")
    assert ready.status_code == 503
    assert ready.json()["database_available"] is False
    assert ready.json()["status"] in ("degraded", "unavailable")

    for call in (
        lambda: client.get("/api/v2/history"),
        lambda: client.delete("/api/v2/history/abc"),
        lambda: client.delete("/api/v2/history"),
    ):
        resp = call()
        assert resp.status_code == 503
        assert "temporarily unavailable" in resp.json()["detail"].lower()
        assert "sqlite" not in resp.json()["detail"].lower()


def test_ready_endpoint_returns_200_when_models_and_db_healthy(isolated_history_store):
    ready = client.get("/api/v2/ready")
    assert ready.status_code == 200
    body = ready.json()
    assert body["status"] == "ok"
    assert body["database_available"] is True
    assert all(body["models_available"].values())


def test_ready_endpoint_returns_503_when_model_unavailable(isolated_history_store, monkeypatch):
    monkeypatch.setattr(
        v2_router_module.registry,
        "availability_summary",
        lambda: {"full_feature": True, "lifestyle_only": False, "bmi_baseline": True},
    )
    ready = client.get("/api/v2/ready")
    assert ready.status_code == 503
    body = ready.json()
    assert body["status"] == "degraded"
    assert body["database_available"] is True
    assert body["models_available"]["lifestyle_only"] is False


def test_whitespace_obesitysense_db_path_falls_back_to_database_url(monkeypatch):
    from app.v2.core.config import V2Settings

    monkeypatch.setenv("OBESITYSENSE_DB_PATH", "   ")
    monkeypatch.setenv("DATABASE_URL", "sqlite:///./data/v2_history.db")
    cfg = V2Settings.from_env()
    assert cfg.obesitysense_db_path is None
