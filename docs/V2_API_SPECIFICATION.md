# ObesitySense AI V2.0 — API Specification (`/api/v2`)

All V1.0 endpoints (`/api/health`, `/api/metadata`, `/api/predict`) remain unchanged. V2.0 endpoints are mounted under `/api/v2`.

---

## 1. Endpoints Overview

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/v2/health` | V2.0 model registry & database health check |
| `GET` | `/api/v2/models` | Metadata, CV scores, holdout metrics, and calibration stats from `experiment_metrics.json` |
| `POST` | `/api/v2/predict` | Single-model or multi-model prediction + local SHAP contributions + wellness tips |
| `POST` | `/api/v2/simulate` | What-If scenario comparison (baseline vs modified lifestyle/weight inputs) |
| `GET` | `/api/v2/history` | List saved anonymized assessments (opt-in only) |
| `DELETE` | `/api/v2/history/{id}` | Delete a single saved assessment |
| `DELETE` | `/api/v2/history` | Clear all saved assessments |

---

## 2. Example Schemas

### `POST /api/v2/predict` — Request
```json
{
  "model_mode": "compare_all",
  "save_to_history": false,
  "consent_accepted": false,
  "features": {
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
    "MTRANS": "Walking"
  }
}
```
- `model_mode`: `"full_feature" | "lifestyle_only" | "bmi_baseline" | "compare_all"`
- Categorical & numeric bounds match `PredictionRequest` in `app/schemas.py`.

### `POST /api/v2/predict` — Response (`200 OK`)
```json
{
  "bmi": 21.41,
  "bmi_reference_band": "Normal range (18.5 – 24.9)",
  "predictions": [
    {
      "model_mode": "full_feature",
      "algorithm": "GradientBoosting",
      "predicted_class": "Normal_Weight",
      "binary_grouping": "Not Obese",
      "top_class_probability": 0.9812,
      "probability_note": "Statistical model class probability, not a medically validated risk score.",
      "probabilities": [
        { "category": "Normal_Weight", "probability": 0.9812 }
      ],
      "local_shap_contributions": [
        { "feature": "Weight", "value": "59.0", "shap_value": 0.412 }
      ],
      "explainability_note": "SHAP values reflect statistical model attribution, not causation."
    }
  ],
  "wellness_guidance": [
    {
      "category": "Physical Activity",
      "title": "Active Routine",
      "status": "positive",
      "message": "Regular weekly physical activity supports general metabolic health."
    }
  ],
  "saved_record_id": null,
  "disclaimer": "Educational ML Prediction Tool: Not a medical diagnosis."
}
```

### `POST /api/v2/simulate` — Request & Response
- **Request**: `{ "model_mode": "lifestyle_only", "baseline": { ...16 features... }, "modified": { ...16 features... } }`
- **Response**: Returns `baseline_prediction`, `modified_prediction`, `probability_deltas` per class, and `simulation_disclaimer` (`"Exploratory model sensitivity simulation only—not a causal or medical forecast."`).

### Error Handling
- `422 Unprocessable Entity`: Invalid feature type, out-of-range value, or misspelled category (standard FastAPI/Pydantic validation detail).
- `400 Bad Request`: `save_to_history=true` without `consent_accepted=true`.
- `404 Not Found`: Unknown `history/{id}`.
- `503 Service Unavailable`: Required V2.0 `.pkl` artifact not loaded.
