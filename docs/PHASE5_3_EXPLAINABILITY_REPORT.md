# ObesitySense AI V2.0 — Phase 5.3 Implementation Report (Explainable AI & What-If Simulator)

**Branch:** `feature/obesitysense-v2`  
**Status:** Complete & Verified (V1.0 Untouched)

---

## 1. SHAP Explainability Architecture
- **Service**: `app/v2/services/explainability.py`
- **Artifacts**: `models/v2/shap_background.json` (35 stratified training rows) and `models/v2/global_shap.json` generated reproducibly via `experiments/v2/generate_global_shap.py`.
- **Model-Specific Explainers**:
  - `lifestyle_only` (`RandomForestClassifier`): `shap.TreeExplainer` on preprocessed matrix, summed back to exact `LIFESTYLE_FEATURE_ORDER` (14 features).
  - `bmi_baseline` (`DecisionTreeClassifier`): `shap.TreeExplainer` on `["BMI"]`.
  - `full_feature` (`GradientBoostingClassifier`, multiclass): `shap.PermutationExplainer` with `seed=42`, `max_evals=64` on the 35-row stratified training background, summed back to exact `FULL_FEATURE_ORDER` (16 features).
- **Dimension Validation**: `_validate_and_extract_class_shap()` checks feature count, class count, and predicted class index before returning values.

## 2. New Endpoints
- `GET /api/v2/explain/global`: Returns global Mean |SHAP| rankings for all three models (`404` if artifact missing).
- `POST /api/v2/explain`: Computes local SHAP contributions for the requested `model_id` and `predicted_class`, with human-readable labels, direction (`increases_score`, `decreases_score`, `neutral`), and non-causal limitations.
- `POST /api/v2/simulate`: Preserves `baseline`, applies only explicitly supplied `modified_fields` (rejecting unknown keys or invalid values with `422`), reuses `run_v2_predict`, and returns per-model class and score deltas separately.

## 3. Responsible AI & Non-Causal Framing
- SHAP explanations explicitly state they reflect statistical model attributions, **not** causal effects.
- What-If simulations explicitly state they are model sensitivity explorations, **not** medical, dietary, or exercise advice.

## 4. Test Verification
- `tests/test_v2_foundation.py` + `tests/test_v2_predict.py` + `tests/test_v2_explain_simulate.py` all passed (`31` total tests, `0` failures, `0` skipped), including V1.0 regression checks.
