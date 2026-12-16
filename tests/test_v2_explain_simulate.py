import os
import sys
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi.testclient import TestClient
import numpy as np
import pytest

from app.main import app
from app.v2 import router as v2_router_module
from app.v2.core.feature_definitions import (
    BMI_FEATURE_ORDER,
    FULL_FEATURE_ORDER,
    LIFESTYLE_FEATURE_ORDER,
)
from app.v2.core.model_registry import V2ModelRegistry
from app.v2.services.explainability import _validate_and_extract_class_shap

client = TestClient(app)

VALID_FEATURES = {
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


def test_global_shap_endpoint_and_artifacts():
    resp = client.get("/api/v2/explain/global")
    assert resp.status_code == 200
    data = resp.json()
    assert "not causal" in data["note"].lower()
    assert set(data["models"].keys()) == {"full_feature", "lifestyle_only", "bmi_baseline"}
    assert data["models"]["full_feature"]["feature_order"] == list(FULL_FEATURE_ORDER)
    assert data["models"]["lifestyle_only"]["feature_order"] == list(LIFESTYLE_FEATURE_ORDER)
    assert data["models"]["bmi_baseline"]["feature_order"] == list(BMI_FEATURE_ORDER)


@pytest.mark.parametrize(
    "model_id,expected_order",
    [
        ("full_feature", list(FULL_FEATURE_ORDER)),
        ("lifestyle_only", list(LIFESTYLE_FEATURE_ORDER)),
        ("bmi_baseline", list(BMI_FEATURE_ORDER)),
    ],
)
def test_local_shap_explain_each_model(model_id: str, expected_order: list[str]):
    resp = client.post("/api/v2/explain", json={"model_id": model_id, "features": VALID_FEATURES})
    assert resp.status_code == 200
    body = resp.json()
    assert body["model_id"] == model_id
    assert body["feature_order"] == expected_order
    assert {c["feature"] for c in body["contributions"]} == set(expected_order)
    assert "do not prove causation" in body["limitations"].lower()


def test_local_shap_consistent_on_identical_inputs():
    r1 = client.post("/api/v2/explain", json={"model_id": "lifestyle_only", "features": VALID_FEATURES}).json()
    r2 = client.post("/api/v2/explain", json={"model_id": "lifestyle_only", "features": VALID_FEATURES}).json()
    assert r1["predicted_class"] == r2["predicted_class"]
    assert r1["contributions"] == r2["contributions"]


def test_shap_dimension_validation_rejects_mismatch():
    from app.v2.services.explainability import ExplainabilityError

    bad_arr = np.zeros((1, 5, 7))
    with pytest.raises(ExplainabilityError):
        _validate_and_extract_class_shap(bad_arr, n_features=16, n_classes=7, class_idx=0)


def test_explain_invalid_input_and_missing_artifacts(monkeypatch, tmp_path: Path):
    r_bad = client.post("/api/v2/explain", json={"model_id": "full_feature", "features": {**VALID_FEATURES, "Age": 5}})
    assert r_bad.status_code == 422

    empty_reg = V2ModelRegistry(models_dir=tmp_path)
    empty_reg.load_all()
    monkeypatch.setattr(v2_router_module, "registry", empty_reg)

    r_global = client.get("/api/v2/explain/global")
    assert r_global.status_code == 404

    r_unavail = client.post("/api/v2/explain", json={"model_id": "lifestyle_only", "features": VALID_FEATURES})
    assert r_unavail.status_code == 503


def test_explain_shap_computation_failure_safe_error(monkeypatch):
    def boom(*args, **kwargs):
        raise RuntimeError("internal/secret/path/shap_crash")

    monkeypatch.setattr(v2_router_module, "explain_local_prediction", boom)
    resp = client.post("/api/v2/explain", json={"model_id": "lifestyle_only", "features": VALID_FEATURES})
    assert resp.status_code == 500
    assert "secret" not in resp.json()["detail"]


def test_what_if_no_change_reproduces_original():
    resp = client.post(
        "/api/v2/simulate",
        json={"model_mode": "compare_all", "baseline": VALID_FEATURES, "modified_fields": {}},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["changed_fields"] == []
    assert body["baseline_bmi"] == body["simulated_bmi"]
    for diff in body["model_diffs"]:
        assert diff["class_changed"] is False
        assert all(abs(v) < 1e-9 for v in diff["class_score_deltas"].values())


def test_what_if_modification_and_compare_all_separation():
    resp = client.post(
        "/api/v2/simulate",
        json={
            "model_mode": "compare_all",
            "baseline": VALID_FEATURES,
            "modified_fields": {"Weight": 105.0, "FAF": 0.0},
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert len(body["changed_fields"]) == 2
    assert body["simulated_bmi"] > body["baseline_bmi"]
    assert len(body["model_diffs"]) == 3
    assert "does not claim causal" in body["simulation_disclaimer"].lower()


def test_what_if_invalid_modification_rejected():
    # Out-of-range Weight
    r1 = client.post(
        "/api/v2/simulate",
        json={"model_mode": "full_feature", "baseline": VALID_FEATURES, "modified_fields": {"Weight": 500}},
    )
    assert r1.status_code == 422

    # Unknown field
    r2 = client.post(
        "/api/v2/simulate",
        json={"model_mode": "full_feature", "baseline": VALID_FEATURES, "modified_fields": {"UnknownCol": 1}},
    )
    assert r2.status_code == 422
