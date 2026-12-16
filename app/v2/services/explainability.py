from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import shap

from app.insights import CATEGORY_LABELS
from app.v2.core.exceptions import ModelNotAvailableError
from app.v2.core.feature_definitions import (
    BMI_FEATURE_ORDER,
    FULL_FEATURE_ORDER,
    LIFESTYLE_FEATURE_ORDER,
)
from app.v2.core.model_registry import V2ModelRegistry
from app.v2.schemas import (
    V2ExplainRequest,
    V2ExplainResponse,
    V2FeatureContribution,
)

FEATURE_LABELS: dict[str, str] = {
    "Gender": "Gender",
    "Age": "Age (years)",
    "Height": "Height (m)",
    "Weight": "Weight (kg)",
    "family_history_with_overweight": "Family History of Overweight",
    "FAVC": "Frequent High-Calorie Food (FAVC)",
    "FCVC": "Vegetable Intake Frequency (FCVC)",
    "NCP": "Number of Main Meals (NCP)",
    "CAEC": "Snacking Between Meals (CAEC)",
    "SMOKE": "Smoking Habit (SMOKE)",
    "CH2O": "Daily Water Intake (CH2O)",
    "SCC": "Calorie Monitoring (SCC)",
    "FAF": "Physical Activity Frequency (FAF)",
    "TUE": "Technology Use Time (TUE)",
    "CALC": "Alcohol Consumption (CALC)",
    "MTRANS": "Primary Transportation (MTRANS)",
    "BMI": "Body Mass Index (BMI)",
}

CAT_COLS = (
    "Gender",
    "family_history_with_overweight",
    "FAVC",
    "CAEC",
    "SMOKE",
    "SCC",
    "CALC",
    "MTRANS",
)


class ExplainabilityError(Exception):
    """Raised when SHAP artifact or computation validation fails."""


def get_global_shap_report(models_dir: Path) -> dict[str, Any]:
    path = models_dir / "global_shap.json"
    if not path.exists():
        raise FileNotFoundError("Global SHAP artifact is not available.")
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict) or "models" not in data:
        raise ExplainabilityError("Invalid global SHAP artifact format.")
    return data


def _load_background_df(models_dir: Path) -> pd.DataFrame:
    bg_path = models_dir / "shap_background.json"
    if not bg_path.exists():
        raise ExplainabilityError("SHAP background dataset artifact is missing.")
    rows = json.loads(bg_path.read_text(encoding="utf-8"))
    return pd.DataFrame(rows, columns=list(FULL_FEATURE_ORDER))


def _validate_and_extract_class_shap(
    shap_arr: Any, n_features: int, n_classes: int, class_idx: int
) -> np.ndarray:
    """Validate multiclass SHAP dimensions and extract 1D feature vector for class_idx."""
    if isinstance(shap_arr, list):
        if len(shap_arr) != n_classes:
            raise ExplainabilityError(f"Expected {n_classes} SHAP class arrays, got {len(shap_arr)}.")
        vec = np.asarray(shap_arr[class_idx], dtype=float).reshape(-1)
    else:
        arr = np.asarray(shap_arr, dtype=float)
        if arr.ndim == 3:
            if arr.shape[1] != n_features or arr.shape[2] != n_classes:
                raise ExplainabilityError(
                    f"SHAP 3D shape mismatch: got {arr.shape}, expected (*, {n_features}, {n_classes})."
                )
            vec = arr[0, :, class_idx]
        else:
            raise ExplainabilityError(f"Unexpected SHAP array ndim={arr.ndim}.")

    if vec.shape != (n_features,):
        raise ExplainabilityError(f"SHAP vector length mismatch: {vec.shape} != ({n_features},).")
    return vec


def explain_local_prediction(reg: V2ModelRegistry, req: V2ExplainRequest) -> V2ExplainResponse:
    model_id = req.model_id
    entry = reg.models.get(model_id)
    display_name = entry.spec.display_name if entry else model_id

    estimator = reg.get_model(model_id)  # Raises ModelNotAvailableError if missing/invalid

    raw = req.features.model_dump()
    bmi = round(raw["Weight"] / (raw["Height"] ** 2), 2)

    if model_id == "full_feature":
        feature_order = list(FULL_FEATURE_ORDER)
        df = pd.DataFrame([{c: raw[c] for c in feature_order}], columns=feature_order)
    elif model_id == "lifestyle_only":
        feature_order = list(LIFESTYLE_FEATURE_ORDER)
        df = pd.DataFrame([{c: raw[c] for c in feature_order}], columns=feature_order)
    else:
        feature_order = list(BMI_FEATURE_ORDER)
        df = pd.DataFrame([{"BMI": bmi}], columns=feature_order)

    pred_cls = str(estimator.predict(df)[0])
    probs = estimator.predict_proba(df)[0]
    classes = [str(c) for c in estimator.classes_]
    if pred_cls not in classes:
        raise ExplainabilityError("Predicted class not found in estimator classes_.")
    cls_idx = classes.index(pred_cls)
    top_score = round(float(probs[cls_idx]), 4)

    if model_id == "bmi_baseline":
        explainer = shap.TreeExplainer(estimator)
        sv = explainer.shap_values(df.values)
        vec = _validate_and_extract_class_shap(sv, n_features=1, n_classes=len(classes), class_idx=cls_idx)
        grouped = {"BMI": float(vec[0])}
        method = "SHAP TreeExplainer (DecisionTree)"
    elif model_id == "lifestyle_only":
        pre = estimator.named_steps["preprocessor"]
        clf = estimator.named_steps["classifier"]
        X_enc = pre.transform(df)
        if hasattr(X_enc, "toarray"):
            X_enc = X_enc.toarray()
        enc_names = [str(n) for n in pre.get_feature_names_out()]
        explainer = shap.TreeExplainer(clf)
        sv = explainer.shap_values(X_enc)
        vec = _validate_and_extract_class_shap(
            sv, n_features=len(enc_names), n_classes=len(classes), class_idx=cls_idx
        )
        grouped = {c: 0.0 for c in feature_order}
        for val, enc_name in zip(vec, enc_names):
            clean = enc_name.replace("num__", "").replace("cat__", "")
            base = next((c for c in CAT_COLS if clean.startswith(c + "_")), clean)
            grouped[base] += float(val)
        method = "SHAP TreeExplainer (RandomForest)"
    else:
        # full_feature multiclass GradientBoosting -> PermutationExplainer on precomputed training background
        bg_df = _load_background_df(reg.models_dir)
        pre = estimator.named_steps["preprocessor"]
        clf = estimator.named_steps["classifier"]
        bg_enc = pre.transform(bg_df)
        X_enc = pre.transform(df)
        if hasattr(bg_enc, "toarray"):
            bg_enc = bg_enc.toarray()
        if hasattr(X_enc, "toarray"):
            X_enc = X_enc.toarray()
        enc_names = [str(n) for n in pre.get_feature_names_out()]
        explainer = shap.PermutationExplainer(clf.predict_proba, bg_enc, seed=42)
        sv = explainer(X_enc, max_evals=64).values
        vec = _validate_and_extract_class_shap(
            sv, n_features=len(enc_names), n_classes=len(classes), class_idx=cls_idx
        )
        grouped = {c: 0.0 for c in feature_order}
        for val, enc_name in zip(vec, enc_names):
            clean = enc_name.replace("num__", "").replace("cat__", "")
            base = next((c for c in CAT_COLS if clean.startswith(c + "_")), clean)
            grouped[base] += float(val)
        method = "SHAP PermutationExplainer (GradientBoosting, 35-row stratified background)"

    contributions: list[V2FeatureContribution] = []
    for feat in feature_order:
        val_shap = round(float(grouped[feat]), 4)
        direction = (
            "increases_score"
            if val_shap > 0.001
            else ("decreases_score" if val_shap < -0.001 else "neutral")
        )
        raw_val = bmi if feat == "BMI" else raw[feat]
        contributions.append(
            V2FeatureContribution(
                feature=feat,
                label=FEATURE_LABELS.get(feat, feat),
                value=str(raw_val),
                shap_value=val_shap,
                direction=direction,
            )
        )

    contributions.sort(key=lambda x: abs(x.shap_value), reverse=True)

    return V2ExplainResponse(
        model_id=model_id,
        display_name=display_name,
        explanation_method=method,
        predicted_class=pred_cls,
        predicted_label=CATEGORY_LABELS.get(pred_cls, pred_cls),
        top_class_score=top_score,
        feature_order=feature_order,
        contributions=contributions,
        limitations=(
            "Educational Model Explanation Only: SHAP values quantify statistical feature attributions "
            "for this specific model's output—they do NOT prove causation or provide medical guidance."
        ),
    )
