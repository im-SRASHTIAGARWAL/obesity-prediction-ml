from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


class V2HealthResponse(BaseModel):
    status: Literal["ok", "degraded", "unavailable"]
    app_env: str
    models_available: dict[str, bool]
    metadata_loaded: bool
    metadata_error: Optional[str] = None
    database_available: bool = True


class V2ModelInfo(BaseModel):
    model_id: str
    display_name: str
    filename: str
    available: bool
    error: Optional[str] = None
    feature_count: int
    feature_order: list[str]
    expected_classes: list[str]
    selected_model: Optional[str] = None
    holdout_metrics: dict[str, Any] = {}


class V2ModelsResponse(BaseModel):
    models_dir_name: str
    dataset_info: dict[str, Any] = {}
    metadata_error: Optional[str] = None
    models: list[V2ModelInfo]


class V2FeaturesInput(BaseModel):
    Gender: Literal["Male", "Female"]
    Age: float = Field(..., ge=10, le=100, description="Age in years")
    Height: float = Field(..., ge=1.0, le=2.5, description="Height in meters")
    Weight: float = Field(..., ge=20.0, le=300.0, description="Weight in kilograms")
    family_history_with_overweight: Literal["yes", "no"]
    FAVC: Literal["yes", "no"]
    FCVC: float = Field(..., ge=1.0, le=3.0, description="Vegetable consumption frequency (1-3)")
    NCP: float = Field(..., ge=1.0, le=6.0, description="Number of main meals per day")
    CAEC: Literal["no", "Sometimes", "Frequently", "Always"]
    SMOKE: Literal["yes", "no"]
    CH2O: float = Field(..., ge=1.0, le=3.0, description="Daily water consumption (1-3)")
    SCC: Literal["yes", "no"]
    FAF: float = Field(..., ge=0.0, le=3.0, description="Physical activity frequency (0-3)")
    TUE: float = Field(..., ge=0.0, le=2.0, description="Technology use time (0-2)")
    CALC: Literal["no", "Sometimes", "Frequently", "Always"]
    MTRANS: Literal[
        "Public_Transportation",
        "Automobile",
        "Walking",
        "Motorbike",
        "Bike",
    ]


class V2PredictRequest(BaseModel):
    model_mode: Literal["full_feature", "lifestyle_only", "bmi_baseline", "compare_all"] = "compare_all"
    features: V2FeaturesInput
    save_to_history: bool = False
    consent_accepted: bool = False


class V2ClassScore(BaseModel):
    category: str
    label: str
    score: float
    is_obese_group: bool


class V2SingleModelPrediction(BaseModel):
    model_id: str
    display_name: str
    algorithm: Optional[str] = None
    status: Literal["ok", "unavailable", "error"]
    error: Optional[str] = None
    predicted_class: Optional[str] = None
    predicted_label: Optional[str] = None
    binary_grouping: Optional[Literal["Obese", "Not Obese"]] = None
    top_class_score: Optional[float] = None
    is_uncalibrated: bool = True
    score_note: str = (
        "Raw uncalibrated model output from predict_proba(); "
        "not a clinically meaningful probability or medical risk score."
    )
    class_scores: list[V2ClassScore] = []


class V2ComparisonSummary(BaseModel):
    all_available_agree: bool
    available_model_count: int
    unavailable_models: list[str]
    predicted_classes_by_model: dict[str, str]
    comparison_note: str


class V2PredictResponse(BaseModel):
    model_mode: Literal["full_feature", "lifestyle_only", "bmi_baseline", "compare_all"]
    bmi: float
    bmi_reference_band: str
    predictions: list[V2SingleModelPrediction]
    comparison: Optional[V2ComparisonSummary] = None
    saved_record_id: Optional[str] = None
    disclaimer: str


# --- Phase 5.3: Explainability & What-If Schemas ---

class V2ExplainRequest(BaseModel):
    model_id: Literal["full_feature", "lifestyle_only", "bmi_baseline"] = "full_feature"
    features: V2FeaturesInput


class V2FeatureContribution(BaseModel):
    feature: str
    label: str
    value: str
    shap_value: float
    direction: Literal["increases_score", "decreases_score", "neutral"]


class V2ExplainResponse(BaseModel):
    model_id: str
    display_name: str
    explanation_method: str
    predicted_class: str
    predicted_label: str
    top_class_score: float
    feature_order: list[str]
    contributions: list[V2FeatureContribution]
    limitations: str


class V2SimulateRequest(BaseModel):
    model_mode: Literal["full_feature", "lifestyle_only", "bmi_baseline", "compare_all"] = "compare_all"
    baseline: V2FeaturesInput
    modified_fields: dict[str, Any] = Field(default_factory=dict)


class V2ChangedField(BaseModel):
    field: str
    label: str
    original_value: Any
    modified_value: Any


class V2ModelSimulationDiff(BaseModel):
    model_id: str
    display_name: str
    status: Literal["ok", "unavailable", "error"]
    error: Optional[str] = None
    baseline_class: Optional[str] = None
    simulated_class: Optional[str] = None
    class_changed: Optional[bool] = None
    baseline_top_score: Optional[float] = None
    simulated_top_score: Optional[float] = None
    class_score_deltas: dict[str, float] = {}


class V2SimulateResponse(BaseModel):
    model_mode: Literal["full_feature", "lifestyle_only", "bmi_baseline", "compare_all"]
    changed_fields: list[V2ChangedField]
    baseline_bmi: float
    simulated_bmi: float
    baseline_predictions: list[V2SingleModelPrediction]
    simulated_predictions: list[V2SingleModelPrediction]
    model_diffs: list[V2ModelSimulationDiff]
    simulation_disclaimer: str


# --- Phase 5.5: Consent-Based History Schemas ---

class V2HistoryModelSummary(BaseModel):
    model_id: str
    display_name: str
    predicted_class: Optional[str] = None
    predicted_label: Optional[str] = None
    binary_grouping: Optional[Literal["Obese", "Not Obese"]] = None
    top_class_score: Optional[float] = None


class V2HistorySaveRequest(BaseModel):
    consent_accepted: bool = False
    save_to_history: bool = True
    model_mode: Literal["full_feature", "lifestyle_only", "bmi_baseline", "compare_all"]
    predicted_class: str = Field(..., min_length=1, max_length=64)
    predicted_label: str = Field(..., min_length=1, max_length=80)
    binary_grouping: Literal["Obese", "Not Obese"]
    top_class_score: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    bmi: float = Field(..., gt=0.0, lt=200.0)
    explanation_summary: Optional[str] = Field(default=None, max_length=500)
    predictions: list[V2HistoryModelSummary] = Field(default_factory=list)


class V2HistoryRecord(BaseModel):
    id: str
    created_at: str
    model_mode: str
    predicted_class: str
    predicted_label: str
    binary_grouping: str
    top_class_score: Optional[float] = None
    bmi: float
    consent_accepted: bool
    explanation_summary: Optional[str] = None
    predictions: list[V2HistoryModelSummary] = []


class V2HistoryListResponse(BaseModel):
    total_count: int
    retention_days: int
    privacy_note: str
    records: list[V2HistoryRecord]


class V2HistoryDeleteResponse(BaseModel):
    deleted: bool
    id: str


class V2HistoryClearResponse(BaseModel):
    deleted_count: int
