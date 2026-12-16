# ObesitySense AI V2.0 — Phase 4 Design Report & Roadmap

**Branch:** `feature/obesitysense-v2`  
**Related Specs:** `V2_PRODUCT_REQUIREMENTS.md`, `V2_ARCHITECTURE.md`, `V2_API_SPECIFICATION.md`, `V2_PRIVACY_AND_SAFETY.md`

---

## 1. Executive Summary
Phase 4 defines the complete V2.0 full-stack architecture integrating all three Phase 2/3 V2.0 models (`full_feature_model.pkl`, `lifestyle_only_model.pkl`, `bmi_baseline_model.pkl`) alongside SHAP local explainability, a What-If simulator, separated educational wellness guidance, and opt-in PII-free history—without altering any V1.0 files or behavior.

## 2. Testing Strategy
1. **ML & Inference Unit Tests (`pytest`)**: Verify exact 16/14/1 feature ordering, probability sums (`~1.0`), SHAP output shape, and consistency with `models/v2/experiment_metrics.json`.
2. **API Integration Tests (`FastAPI TestClient`)**: Test `/api/v2/health`, `/api/v2/models`, `/api/v2/predict` (all 4 `model_mode`s), `/api/v2/simulate`, consent enforcement (`400` when `save_to_history=true` and `consent_accepted=false`), history CRUD, and `422` validation rejections.
3. **Frontend & E2E Tests**: TypeScript typecheck (`tsc --noEmit`), Vite production build, and live browser verification (navigation, multi-model comparison, What-If deltas, history delete, zero console errors, responsive mobile/desktop).

## 3. Incremental Phase 5 Implementation Roadmap
- **Step 5.1 — Backend Core & Registry**: Implement `app/v2/schemas.py`, `app/v2/core/model_registry.py`, and `app/v2/core/database.py` (SQLite + `DATABASE_URL` support).
- **Step 5.2 — Inference, SHAP, Simulator & Wellness Services**: Implement `app/v2/services/` and mount `/api/v2` in `app/main.py` (preserving all V1.0 `/api/*` routes).
- **Step 5.3 — Backend Pytest Suite**: Write and pass all V2.0 API and ML unit/integration tests.
- **Step 5.4 — Frontend V2.0**: Scaffold React + TypeScript + Tailwind UI (or progressive SPA upgrade) covering all 6 pages, then run E2E browser verification.
- **Step 5.5 — Deployment & Release**: Update `README.md` / `render.yaml` / Docker & CI workflow once approved, before merging `feature/obesitysense-v2` to `main`.
