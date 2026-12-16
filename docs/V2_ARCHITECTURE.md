# ObesitySense AI V2.0 — System Architecture

## 1. System Architecture Diagram

```mermaid
flowchart LR
    UI["React + TypeScript + Tailwind SPA"] -->|HTTPS / JSON| API["FastAPI Modular Backend (/api/v2/*)"]
    V1UI["V1.0 Static SPA (Preserved)"] -->|HTTPS / JSON| V1API["V1.0 Routes (/api/*)"]

    subgraph Backend["FastAPI Application"]
        V1API --> V1M["V1.0 RF Pickle (94.09%)"]
        API --> REG["V2 Model Registry (Lazy/Startup Loader)"]
        API --> EXP["SHAP Explainer Service"]
        API --> SIM["What-If Simulator Service"]
        API --> WEL["Educational Wellness Service"]
        API --> HIST["Consent-Gated History Service"]
    end

    REG --> M1["models/v2/full_feature_model.pkl (GB)"]
    REG --> M2["models/v2/lifestyle_only_model.pkl (RF)"]
    REG --> M3["models/v2/bmi_baseline_model.pkl (DT)"]
    REG --> META["models/v2/experiment_metrics.json"]
    HIST --> DB[("SQLite (Local) / PostgreSQL (Multi-User)")]
```

---

## 2. Frontend Page Hierarchy (React + TypeScript + Tailwind)
1. **`/` — Overview & Model Modes**: Explains V2.0 multi-model approach, V1.0 vs V2.0 transparency, and quick launch.
2. **`/assess` — Interactive Assessment**: 4-section form with model selector (`full_feature`, `lifestyle_only`, `bmi_baseline`, or `compare_all`), tooltips, and opt-in consent toggle for saving history.
3. **`/results` — Explainable Prediction Dashboard**:
   - 7-class prediction + application-level `Obese`/`Not Obese` grouping
   - 7-class probability distribution chart (labeled as statistical model probabilities)
   - Local SHAP feature contribution waterfall/bar chart
   - Separate BMI card & separated Educational Wellness cards
4. **`/simulator` — What-If Lifestyle Explorer**: Side-by-side baseline vs modified profile probability comparison with non-causal disclaimer.
5. **`/insights` — Model Card, Error Analysis & Benchmarks**: Live view of `experiment_metrics.json`, confusion matrices, and SHAP global importance.
6. **`/history` — Privacy-Conscious History**: View, compare, export, or delete locally saved opt-in assessments.

---

## 3. Backend Module Hierarchy (`app/v2/`)
```text
app/
├── main.py                  # Existing V1.0 app (mounts v2_router under /api/v2)
└── v2/
    ├── __init__.py
    ├── router.py            # FastAPI APIRouter (/api/v2/*)
    ├── schemas.py           # Strict Pydantic v2 request/response contracts
    ├── core/
    │   ├── model_registry.py # Loads & caches V2.0 .pkl artifacts + metrics
    │   └── database.py       # SQLAlchemy session (SQLite default, PostgreSQL via DATABASE_URL)
    └── services/
        ├── inference.py     # Feature ordering, multi-model predict + predict_proba
        ├── explainability.py # Fast TreeExplainer (RF/DT) & background PermutationExplainer (GB)
        ├── simulator.py     # Baseline vs modified scenario diffing
        ├── wellness.py      # Decoupled educational lifestyle guidance
        └── history.py       # Consent-gated CRUD (anonymized records)
```

---

## 4. Model Integration & SHAP Inference Strategy
- **Exact Feature Ordering**:
  - `full_feature_model.pkl`: `["Age", "Height", "Weight", "FCVC", "NCP", "CH2O", "FAF", "TUE", "Gender", "family_history_with_overweight", "FAVC", "CAEC", "SMOKE", "SCC", "CALC", "MTRANS"]`
  - `lifestyle_only_model.pkl`: same 14 features excluding `Height` and `Weight`
  - `bmi_baseline_model.pkl`: `["BMI"]`
- **SHAP Compatibility at Inference Time**:
  - `lifestyle_only_model.pkl` (`RandomForestClassifier`): Uses `shap.TreeExplainer` directly (~15–30 ms per request).
  - `full_feature_model.pkl` (`GradientBoostingClassifier`, multiclass): `shap.TreeExplainer` does not support multiclass `GradientBoostingClassifier` in `shap 0.49.1`. Use a precomputed background matrix (`40` stratified training samples saved at startup) with `shap.PermutationExplainer(..., max_evals=64)` or cached tree-surrogate/perturbation fallback so single-row inference stays < 350 ms.

---

## 5. Database, Docker & CI/CD Evaluation
- **Database**: **SQLite** (`data/v2_history.db`) is ideal for local single-user prototypes (zero setup). For multi-user cloud deployment (e.g., Render), configure `DATABASE_URL` to **PostgreSQL** via SQLAlchemy so history persists across ephemeral container restarts.
- **Docker & CI/CD (Later Deployment Phase)**: Multi-stage `Dockerfile` (Node build for React `dist/` + Python `3.10.11` slim runtime with `requirements-app.txt`) and GitHub Actions CI running `pytest` + `tsc --noEmit` + `vite build` on PRs to `main`.
