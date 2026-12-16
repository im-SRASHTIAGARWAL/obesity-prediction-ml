# ObesitySense AI V2.0 — Privacy, Safety & Responsible AI Design

## 1. Non-Clinical & Responsible AI Guardrails
- **Not a Medical Diagnosis**: Every API response and UI screen displays a persistent educational disclaimer.
- **Probability Framing**: Model outputs are labeled **"Top Predicted Class Probability"** (statistical pattern similarity), never "clinical confidence" or "medically validated risk percentage".
- **Non-Causal Explainability & What-Ifs**:
  - SHAP values are explicitly labeled as *statistical model attributions, not causal effects*.
  - What-If simulator outputs are labeled as *hypothetical model sensitivity checks, not guaranteed health outcomes*.
- **Separated Wellness Guidance**: General educational tips (`app/v2/services/wellness.py`) are decoupled from ML predictions so lifestyle education never masquerades as ML-prescribed treatment.

## 2. Privacy-Conscious Assessment History
- **Opt-In Consent**: `save_to_history` defaults to `false`. Saving to the database requires `consent_accepted: true`; otherwise the API returns `400 Bad Request`.
- **Zero PII Collection**: The schema intentionally omits names, emails, phone numbers, account logins, and IP addresses.
- **Data Minimization & Retention**:
  - Stores only timestamp, `model_mode`, anonymized input snapshot, BMI, and top predicted class.
  - Users can inspect, export, or delete individual/all history records at any time (`DELETE /api/v2/history`).
  - Local SQLite file (`data/v2_history.db`) remains gitignored under `data/`.
