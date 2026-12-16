import os
import shutil
import sys
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi.testclient import TestClient
import joblib
import numpy as np
import pytest
from sklearn.dummy import DummyClassifier

from app.main import app
from app.v2.core.exceptions import ModelNotAvailableError
from app.v2.core.feature_definitions import (
    BMI_FEATURE_ORDER,
    FULL_FEATURE_ORDER,
    LIFESTYLE_FEATURE_ORDER,
    OBESITY_CLASSES,
)
from app.v2.core.model_registry import V2ModelRegistry

client = TestClient(app)


def test_v2_registry_loads_all_three_models():
    reg = V2ModelRegistry()
    reg.load_all()
    avail = reg.availability_summary()
    assert avail == {"full_feature": True, "lifestyle_only": True, "bmi_baseline": True}
    assert reg.metadata_error is None

    full = reg.get_model("full_feature")
    life = reg.get_model("lifestyle_only")
    bmi = reg.get_model("bmi_baseline")

    assert tuple(full.feature_names_in_) == FULL_FEATURE_ORDER
    assert tuple(life.feature_names_in_) == LIFESTYLE_FEATURE_ORDER
    assert tuple(bmi.feature_names_in_) == BMI_FEATURE_ORDER
    assert tuple(full.classes_) == OBESITY_CLASSES
    assert tuple(life.classes_) == OBESITY_CLASSES
    assert tuple(bmi.classes_) == OBESITY_CLASSES


def test_v2_registry_missing_model_files(tmp_path: Path):
    reg = V2ModelRegistry(models_dir=tmp_path)
    reg.load_all()
    assert reg.availability_summary() == {
        "full_feature": False,
        "lifestyle_only": False,
        "bmi_baseline": False,
    }
    assert "Metadata file not found" in (reg.metadata_error or "")
    with pytest.raises(ModelNotAvailableError):
        reg.get_model("full_feature")


def test_v2_registry_invalid_metadata(tmp_path: Path):
    (tmp_path / "experiment_metrics.json").write_text("{bad json", encoding="utf-8")
    reg = V2ModelRegistry(models_dir=tmp_path)
    reg.load_all()
    assert reg.metadata_error is not None and "Invalid metadata JSON" in reg.metadata_error

    (tmp_path / "experiment_metrics.json").write_text('{"wrong_key": 1}', encoding="utf-8")
    reg.load_all()
    assert reg.metadata_error is not None and "tracks" in reg.metadata_error


def test_v2_registry_independent_failure_no_substitution(tmp_path: Path):
    src_dir = Path(__file__).resolve().parents[1] / "models" / "v2"
    shutil.copy(src_dir / "experiment_metrics.json", tmp_path / "experiment_metrics.json")
    shutil.copy(src_dir / "full_feature_model.pkl", tmp_path / "full_feature_model.pkl")
    shutil.copy(src_dir / "lifestyle_only_model.pkl", tmp_path / "lifestyle_only_model.pkl")
    # Corrupt only bmi_baseline_model.pkl
    (tmp_path / "bmi_baseline_model.pkl").write_bytes(b"corrupted pickle bytes")

    reg = V2ModelRegistry(models_dir=tmp_path)
    reg.load_all()

    assert reg.models["full_feature"].available is True
    assert reg.models["lifestyle_only"].available is True
    assert reg.models["bmi_baseline"].available is False
    assert reg.models["bmi_baseline"].error is not None

    with pytest.raises(ModelNotAvailableError):
        reg.get_model("bmi_baseline")


def test_v2_registry_rejects_feature_or_class_mismatch(tmp_path: Path):
    # Create a dummy model with wrong classes/features
    X_dummy = np.array([[1.0], [2.0]])
    y_dummy = np.array(["ClassA", "ClassB"])
    clf = DummyClassifier(strategy="most_frequent").fit(X_dummy, y_dummy)
    joblib.dump(clf, tmp_path / "bmi_baseline_model.pkl")

    reg = V2ModelRegistry(models_dir=tmp_path)
    reg.load_all()
    assert reg.models["bmi_baseline"].available is False
    assert "mismatch" in (reg.models["bmi_baseline"].error or "").lower()


def test_v2_health_endpoint():
    resp = client.get("/api/v2/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["models_available"] == {
        "full_feature": True,
        "lifestyle_only": True,
        "bmi_baseline": True,
    }
    assert data["metadata_loaded"] is True


def test_v2_models_endpoint():
    resp = client.get("/api/v2/models")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["models"]) == 3
    ids = [m["model_id"] for m in data["models"]]
    assert ids == ["full_feature", "lifestyle_only", "bmi_baseline"]
    for m in data["models"]:
        assert m["available"] is True
        assert m["holdout_metrics"]["accuracy_percent"] > 80.0


def test_v1_regression_endpoints():
    h = client.get("/api/health")
    assert h.status_code == 200
    assert h.json()["status"] == "ok"

    m = client.get("/api/metadata")
    assert m.status_code == 200
    assert m.json()["accuracy_percent"] == 94.09

    payload = {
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
    p = client.post("/api/predict", json=payload)
    assert p.status_code == 200
    body = p.json()
    assert body["predicted_class"] == "Normal_Weight"
    assert body["binary_classification"] == "Not Obese"
    assert len(body["probabilities"]) == 7
