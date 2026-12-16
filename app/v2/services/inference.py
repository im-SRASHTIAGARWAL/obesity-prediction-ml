from __future__ import annotations

import pandas as pd

from app.insights import CATEGORY_LABELS, OBESE_CLASSES as OBESE_GROUP_SET, get_bmi_reference_band
from app.v2.core.exceptions import ModelNotAvailableError
from app.v2.core.feature_definitions import (
    BMI_FEATURE_ORDER,
    FULL_FEATURE_ORDER,
    LIFESTYLE_FEATURE_ORDER,
    OBESITY_CLASSES,
)
from app.v2.core.model_registry import V2ModelRegistry
from app.v2.schemas import (
    V2ClassScore,
    V2ComparisonSummary,
    V2PredictRequest,
    V2PredictResponse,
    V2SingleModelPrediction,
)

MODEL_ORDER = ("full_feature", "lifestyle_only", "bmi_baseline")


def _build_feature_df(model_id: str, raw_features: dict, bmi: float) -> pd.DataFrame:
    if model_id == "full_feature":
        cols = list(FULL_FEATURE_ORDER)
        row = {c: raw_features[c] for c in cols}
        return pd.DataFrame([row], columns=cols)
    if model_id == "lifestyle_only":
        cols = list(LIFESTYLE_FEATURE_ORDER)
        row = {c: raw_features[c] for c in cols}
        return pd.DataFrame([row], columns=cols)
    if model_id == "bmi_baseline":
        cols = list(BMI_FEATURE_ORDER)
        return pd.DataFrame([{"BMI": bmi}], columns=cols)
    raise ValueError(f"Unsupported model_id: {model_id}")


def run_single_model_prediction(
    reg: V2ModelRegistry, model_id: str, raw_features: dict, bmi: float
) -> V2SingleModelPrediction:
    entry = reg.models.get(model_id)
    display_name = entry.spec.display_name if entry else model_id
    algorithm = entry.metadata.get("selected_model") if entry else None

    try:
        estimator = reg.get_model(model_id)
    except ModelNotAvailableError:
        return V2SingleModelPrediction(
            model_id=model_id,
            display_name=display_name,
            algorithm=algorithm,
            status="unavailable",
            error=f"Model '{model_id}' is currently unavailable.",
        )

    try:
        df = _build_feature_df(model_id, raw_features, bmi)
        pred_cls = str(estimator.predict(df)[0])
        probs = estimator.predict_proba(df)[0]
        classes = [str(c) for c in estimator.classes_]
        prob_map = {cls: round(float(p), 4) for cls, p in zip(classes, probs)}

        # Preserve exact training class ordering (OBESITY_CLASSES)
        class_scores = [
            V2ClassScore(
                category=cls,
                label=CATEGORY_LABELS.get(cls, cls),
                score=prob_map.get(cls, 0.0),
                is_obese_group=cls in OBESE_GROUP_SET,
            )
            for cls in OBESITY_CLASSES
        ]

        return V2SingleModelPrediction(
            model_id=model_id,
            display_name=display_name,
            algorithm=algorithm,
            status="ok",
            predicted_class=pred_cls,
            predicted_label=CATEGORY_LABELS.get(pred_cls, pred_cls),
            binary_grouping="Obese" if pred_cls in OBESE_GROUP_SET else "Not Obese",
            top_class_score=prob_map.get(pred_cls, 0.0),
            is_uncalibrated=True,
            class_scores=class_scores,
        )
    except Exception:  # noqa: BLE001 — return safe error without leaking internals
        return V2SingleModelPrediction(
            model_id=model_id,
            display_name=display_name,
            algorithm=algorithm,
            status="error",
            error=f"Inference failed for model '{model_id}'.",
        )


def run_v2_predict(reg: V2ModelRegistry, req: V2PredictRequest) -> V2PredictResponse:
    raw = req.features.model_dump()
    bmi = round(raw["Weight"] / (raw["Height"] ** 2), 2)
    bmi_band = get_bmi_reference_band(bmi)

    target_ids = list(MODEL_ORDER) if req.model_mode == "compare_all" else [req.model_mode]
    predictions = [run_single_model_prediction(reg, mid, raw, bmi) for mid in target_ids]

    comparison = None
    if req.model_mode == "compare_all":
        ok_preds = [p for p in predictions if p.status == "ok" and p.predicted_class is not None]
        unavailable = [p.model_id for p in predictions if p.status != "ok"]
        pred_map = {p.model_id: p.predicted_class for p in ok_preds if p.predicted_class}
        unique_classes = set(pred_map.values())
        agree = len(unique_classes) == 1 and len(ok_preds) > 0
        comparison = V2ComparisonSummary(
            all_available_agree=agree,
            available_model_count=len(ok_preds),
            unavailable_models=unavailable,
            predicted_classes_by_model=pred_map,
            comparison_note=(
                "All available models predicted the same category."
                if agree
                else "Models produced different predictions across feature subsets (full 16 features vs. 14 lifestyle-only vs. BMI-only). Differences reflect feature availability, not medical superiority."
            ),
        )

    return V2PredictResponse(
        model_mode=req.model_mode,
        bmi=bmi,
        bmi_reference_band=bmi_band,
        predictions=predictions,
        comparison=comparison,
        disclaimer=(
            "Educational ML Prediction Tool: Outputs are statistical pattern classifications from "
            "the UCI Obesity dataset and are NOT medical diagnoses. Raw scores are uncalibrated "
            "and do not represent clinically validated risk probabilities."
        ),
    )
