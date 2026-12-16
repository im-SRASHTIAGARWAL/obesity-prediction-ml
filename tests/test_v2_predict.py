import copy
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi.testclient import TestClient
import pytest

from app.main import app
from app.v2 import router as v2_router_module
from app.v2.core.feature_definitions import OBESITY_CLASSES
from app.v2.core.model_registry import V2ModelRegistry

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


@pytest.mark.parametrize("mode", ["full_feature", "lifestyle_only", "bmi_baseline"])
def test_v2_predict_each_model_mode(mode: str):
    resp = client.post("/api/v2/predict", json={"model_mode": mode, "features": VALID_FEATURES})
    assert resp.status_code == 200
    body = resp.json()
    assert body["model_mode"] == mode
    assert body["bmi"] == 21.41
    assert len(body["predictions"]) == 1
    pred = body["predictions"][0]
    assert pred["model_id"] == mode
    assert pred["status"] == "ok"
    assert pred["is_uncalibrated"] is True
    assert pred["predicted_class"] in OBESITY_CLASSES
    assert [c["category"] for c in pred["class_scores"]] == list(OBESITY_CLASSES)
    assert abs(sum(c["score"] for c in pred["class_scores"]) - 1.0) <= 0.01
    assert "NOT medical diagnoses" in body["disclaimer"]


def test_v2_predict_compare_all_mode():
    resp = client.post("/api/v2/predict", json={"model_mode": "compare_all", "features": VALID_FEATURES})
    assert resp.status_code == 200
    body = resp.json()
    assert len(body["predictions"]) == 3
    assert [p["model_id"] for p in body["predictions"]] == [
        "full_feature",
        "lifestyle_only",
        "bmi_baseline",
    ]
    comp = body["comparison"]
    assert comp is not None
    assert comp["available_model_count"] == 3
    assert comp["unavailable_models"] == []
    assert isinstance(comp["all_available_agree"], bool)


def test_v2_predict_missing_required_field():
    incomplete = copy.deepcopy(VALID_FEATURES)
    del incomplete["Weight"]
    resp = client.post("/api/v2/predict", json={"model_mode": "full_feature", "features": incomplete})
    assert resp.status_code == 422


def test_v2_predict_invalid_categorical_value():
    bad = {**VALID_FEATURES, "MTRANS": "Helicopter"}
    resp = client.post("/api/v2/predict", json={"model_mode": "full_feature", "features": bad})
    assert resp.status_code == 422


def test_v2_predict_unsupported_model_mode():
    resp = client.post("/api/v2/predict", json={"model_mode": "xgboost_magic", "features": VALID_FEATURES})
    assert resp.status_code == 422


def test_v2_predict_numerical_boundaries():
    # Exact lower boundaries
    min_feats = {**VALID_FEATURES, "Age": 10, "Height": 1.0, "Weight": 20.0, "FCVC": 1.0, "NCP": 1.0, "CH2O": 1.0, "FAF": 0.0, "TUE": 0.0}
    r_min = client.post("/api/v2/predict", json={"model_mode": "full_feature", "features": min_feats})
    assert r_min.status_code == 200

    # Exact upper boundaries
    max_feats = {**VALID_FEATURES, "Age": 100, "Height": 2.5, "Weight": 300.0, "FCVC": 3.0, "NCP": 6.0, "CH2O": 3.0, "FAF": 3.0, "TUE": 2.0}
    r_max = client.post("/api/v2/predict", json={"model_mode": "full_feature", "features": max_feats})
    assert r_max.status_code == 200

    # Out of bounds
    for bad_field, bad_val in [("Age", 9), ("Age", 101), ("Height", 0.9), ("Weight", 301), ("FAF", 3.5), ("TUE", 2.1)]:
        bad = {**VALID_FEATURES, bad_field: bad_val}
        r_bad = client.post("/api/v2/predict", json={"model_mode": "full_feature", "features": bad})
        assert r_bad.status_code == 422, f"Expected 422 for {bad_field}={bad_val}"


def test_v2_predict_unavailable_model_handling(monkeypatch, tmp_path):
    # Registry with missing models
    empty_reg = V2ModelRegistry(models_dir=tmp_path)
    empty_reg.load_all()
    monkeypatch.setattr(v2_router_module, "registry", empty_reg)

    r_single = client.post("/api/v2/predict", json={"model_mode": "full_feature", "features": VALID_FEATURES})
    assert r_single.status_code == 503
    detail = r_single.json()["detail"]
    assert "unavailable" in detail.lower()
    assert str(tmp_path) not in detail  # Never leak local paths

    r_all = client.post("/api/v2/predict", json={"model_mode": "compare_all", "features": VALID_FEATURES})
    assert r_all.status_code == 503


def test_v2_compare_all_partial_availability(monkeypatch, tmp_path):
    # Copy only full_feature and experiment_metrics; omit lifestyle_only and bmi_baseline
    import shutil
    from pathlib import Path

    src = Path(__file__).resolve().parents[1] / "models" / "v2"
    shutil.copy(src / "full_feature_model.pkl", tmp_path / "full_feature_model.pkl")
    shutil.copy(src / "experiment_metrics.json", tmp_path / "experiment_metrics.json")

    partial_reg = V2ModelRegistry(models_dir=tmp_path)
    partial_reg.load_all()
    monkeypatch.setattr(v2_router_module, "registry", partial_reg)

    resp = client.post("/api/v2/predict", json={"model_mode": "compare_all", "features": VALID_FEATURES})
    assert resp.status_code == 200
    body = resp.json()
    assert body["comparison"]["available_model_count"] == 1
    assert set(body["comparison"]["unavailable_models"]) == {"lifestyle_only", "bmi_baseline"}


def test_v2_predict_inference_exception_safe_error(monkeypatch):
    class BrokenEstimator:
        classes_ = OBESITY_CLASSES

        def predict(self, df):
            raise RuntimeError("C:\\secret\\local\\path\\boom")

        def predict_proba(self, df):
            raise RuntimeError("C:\\secret\\local\\path\\boom")

    class BrokenRegistry(V2ModelRegistry):
        def get_model(self, model_id: str):
            return BrokenEstimator()

    broken_reg = BrokenRegistry()
    broken_reg.load_all()
    monkeypatch.setattr(v2_router_module, "registry", broken_reg)

    resp = client.post("/api/v2/predict", json={"model_mode": "full_feature", "features": VALID_FEATURES})
    assert resp.status_code == 500
    detail = resp.json()["detail"]
    assert "Inference failed" in detail
    assert "secret" not in detail and "boom" not in detail


def test_v2_predict_exact_feature_ordering_passed_to_model(monkeypatch):
    from app.v2.core.feature_definitions import (
        BMI_FEATURE_ORDER,
        FULL_FEATURE_ORDER,
        LIFESTYLE_FEATURE_ORDER,
    )

    seen_columns = {}

    class SpyEstimator:
        classes_ = OBESITY_CLASSES

        def __init__(self, model_id: str):
            self.model_id = model_id

        def predict(self, df):
            seen_columns[self.model_id] = tuple(df.columns)
            return ["Normal_Weight"]

        def predict_proba(self, df):
            return [[0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0]]

    class SpyRegistry(V2ModelRegistry):
        def get_model(self, model_id: str):
            return SpyEstimator(model_id)

    spy_reg = SpyRegistry()
    spy_reg.load_all()
    monkeypatch.setattr(v2_router_module, "registry", spy_reg)

    resp = client.post("/api/v2/predict", json={"model_mode": "compare_all", "features": VALID_FEATURES})
    assert resp.status_code == 200
    assert seen_columns["full_feature"] == FULL_FEATURE_ORDER
    assert seen_columns["lifestyle_only"] == LIFESTYLE_FEATURE_ORDER
    assert seen_columns["bmi_baseline"] == BMI_FEATURE_ORDER
