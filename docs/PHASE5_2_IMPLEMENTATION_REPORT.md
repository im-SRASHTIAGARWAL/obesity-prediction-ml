# ObesitySense AI V2.0 — Phase 5.2 Implementation Report

**Branch:** `feature/obesitysense-v2`  
**Endpoint Implemented:** `POST /api/v2/predict`  
**Status:** Complete & Verified (V1.0 Untouched)

---

## 1. API Implementation Details
- **Router**: `app/v2/router.py` (`v2_router`, prefix `/api/v2`)
- **Inference Service**: `app/v2/services/inference.py` (`run_v2_predict`, `run_single_model_prediction`)
- **Schemas**: `app/v2/schemas.py` (`V2FeaturesInput`, `V2PredictRequest`, `V2PredictResponse`, `V2SingleModelPrediction`, `V2ClassScore`, `V2ComparisonSummary`)
- **Supported `model_mode` values**: `full_feature`, `lifestyle_only`, `bmi_baseline`, `compare_all`.

## 2. Model-Specific Feature Mapping
- **`full_feature`**: Uses all 16 features in exact `FULL_FEATURE_ORDER`.
- **`lifestyle_only`**: Uses 14 features in exact `LIFESTYLE_FEATURE_ORDER` (strictly excludes `Height` and `Weight`).
- **`bmi_baseline`**: Computes `BMI = round(Weight / (Height ** 2), 2)` and passes `["BMI"]` (`BMI_FEATURE_ORDER`).

## 3. Validation Rules (`V2FeaturesInput`)
- Categorical fields enforced via `Literal`: `Gender` (`Male`, `Female`), `family_history_with_overweight` (`yes`, `no`), `FAVC` (`yes`, `no`), `CAEC` (`no`, `Sometimes`, `Frequently`, `Always`), `SMOKE` (`yes`, `no`), `SCC` (`yes`, `no`), `CALC` (`no`, `Sometimes`, `Frequently`, `Always`), `MTRANS` (`Public_Transportation`, `Automobile`, `Walking`, `Motorbike`, `Bike`).
- Numerical bounds: `Age` (`10–100`), `Height` (`1.0–2.5`), `Weight` (`20.0–300.0`), `FCVC` (`1.0–3.0`), `NCP` (`1.0–6.0`), `CH2O` (`1.0–3.0`), `FAF` (`0.0–3.0`), `TUE` (`0.0–2.0`).

## 4. Error-Handling Behavior
- `422 Unprocessable Entity`: Missing required fields, invalid categorical values, out-of-range numbers, or unsupported `model_mode`.
- `503 Service Unavailable`: Requested single model is unavailable, or all models in `compare_all` are unavailable.
- `500 Internal Server Error`: Safe generic message on inference exceptions (never exposes stack traces or local file paths).

## 5. Example Request & Response (`POST /api/v2/predict`)
```json
{
  "model_mode": "compare_all",
  "features": {
    "Gender": "Female", "Age": 23, "Height": 1.66, "Weight": 59,
    "family_history_with_overweight": "no", "FAVC": "no", "FCVC": 3.0,
    "NCP": 3.0, "CAEC": "Sometimes", "SMOKE": "no", "CH2O": 2.5,
    "SCC": "yes", "FAF": 2.5, "TUE": 0.5, "CALC": "no", "MTRANS": "Walking"
  }
}
```
Response includes `bmi`, `bmi_reference_band`, `predictions[]` (each with `predicted_class`, `predicted_label`, `binary_grouping`, `top_class_score`, `is_uncalibrated: true`, `score_note`, and `class_scores` in exact `OBESITY_CLASSES` order), `comparison`, and non-medical `disclaimer`.

## 6. Test Results & Known Limitations
- **Pytest**: `tests/test_v2_foundation.py` + `tests/test_v2_predict.py` → **20 passed** (including mocked inference exception safety, spy feature-order verification, partial unavailability, boundary checks, and V1.0 regression).
- **Known Limitations**: SHAP local explanations, What-If simulation, and opt-in history are deferred to Phase 5.3; raw `predict_proba()` scores are uncalibrated.
- **V1.0 Confirmation**: `/api/health`, `/api/metadata`, `/api/predict`, `models/obesity_random_forest.pkl`, and `static/` remain completely unchanged.
