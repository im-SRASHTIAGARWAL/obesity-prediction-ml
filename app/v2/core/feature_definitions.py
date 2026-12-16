from __future__ import annotations

from dataclasses import dataclass

OBESITY_CLASSES: tuple[str, ...] = (
    "Insufficient_Weight",
    "Normal_Weight",
    "Obesity_Type_I",
    "Obesity_Type_II",
    "Obesity_Type_III",
    "Overweight_Level_I",
    "Overweight_Level_II",
)

FULL_FEATURE_ORDER: tuple[str, ...] = (
    "Age",
    "Height",
    "Weight",
    "FCVC",
    "NCP",
    "CH2O",
    "FAF",
    "TUE",
    "Gender",
    "family_history_with_overweight",
    "FAVC",
    "CAEC",
    "SMOKE",
    "SCC",
    "CALC",
    "MTRANS",
)

LIFESTYLE_FEATURE_ORDER: tuple[str, ...] = (
    "Age",
    "FCVC",
    "NCP",
    "CH2O",
    "FAF",
    "TUE",
    "Gender",
    "family_history_with_overweight",
    "FAVC",
    "CAEC",
    "SMOKE",
    "SCC",
    "CALC",
    "MTRANS",
)

BMI_FEATURE_ORDER: tuple[str, ...] = ("BMI",)


@dataclass(frozen=True)
class ModelSpec:
    model_id: str
    filename: str
    metrics_key: str
    display_name: str
    feature_order: tuple[str, ...]
    expected_classes: tuple[str, ...] = OBESITY_CLASSES


V2_MODEL_SPECS: dict[str, ModelSpec] = {
    "full_feature": ModelSpec(
        model_id="full_feature",
        filename="full_feature_model.pkl",
        metrics_key="full_feature",
        display_name="Full-Feature GradientBoosting (16 features)",
        feature_order=FULL_FEATURE_ORDER,
    ),
    "lifestyle_only": ModelSpec(
        model_id="lifestyle_only",
        filename="lifestyle_only_model.pkl",
        metrics_key="lifestyle_only",
        display_name="Lifestyle-Only RandomForest (14 features)",
        feature_order=LIFESTYLE_FEATURE_ORDER,
    ),
    "bmi_baseline": ModelSpec(
        model_id="bmi_baseline",
        filename="bmi_baseline_model.pkl",
        metrics_key="bmi_baseline",
        display_name="BMI-Only DecisionTree Baseline (1 feature)",
        feature_order=BMI_FEATURE_ORDER,
    ),
}
