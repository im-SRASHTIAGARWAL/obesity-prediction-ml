# ObesitySense AI V2.0 — Final Pre-Commit Release Audit

**Branch Audited**: `feature/obesitysense-v2`  
**Audit Date**: 2026-12-16  
**Scope**: Read-only pre-commit verification of Git state, secrets/privacy, technical contracts, model artifacts, and complete backend/frontend test suites. No commits, pushes, merges, tags, or deployments were performed.

---

## 1. Git Audit & V1.0 Preservation Evidence
- **Current Branch**: `feature/obesitysense-v2`
- **Backup & Baseline References**:
  - `backup/obesitysense-v1` → `80a2b98`
  - `v1.0-original` (annotated tag) → `80a2b98`
  - `main` → `80a2b98`
- **Modified Tracked Files (`git diff --stat`)**:
  - `.gitignore` (`+10/-1`) — ignores `.env`, `data/obesity_dataset.csv`, `data/*.db`, `*.sqlite`, `*.sqlite3`, `frontend/node_modules/`, `frontend/dist/`, while keeping `!.env.example`
  - `README.md` (`+50`) — adds V2.0 architecture, API, environment, database initialization, and test instructions
  - `app/main.py` (`+7/-2`) — mounts `v2_router` and reads configurable `CORS_ORIGINS` from `v2_settings`
  - `requirements-app.txt` (`+1`) — includes `shap`
- **Untracked Directories/Files**:
  - `.env.example`
  - `app/v2/` (`core/`, `services/`, `router.py`, `schemas.py`)
  - `docs/` (Phase 1–5.5 reports, architecture, API spec, privacy, model card, and this audit)
  - `experiments/v2/` (training, explainability, error analysis scripts & plots)
  - `frontend/` (React 18 + TypeScript + Vite + Tailwind CSS app & Vitest suite)
  - `models/v2/` (`full_feature_model.pkl`, `lifestyle_only_model.pkl`, `bmi_baseline_model.pkl`, `experiment_metrics.json`, `global_shap.json`, `shap_background.json`)
  - `tests/` (`test_v2_foundation.py`, `test_v2_predict.py`, `test_v2_explain_simulate.py`, `test_v2_history_privacy.py`)
- **V1.0 Isolation**: `static/`, `models/obesity_random_forest.pkl`, `models/model_metadata.json`, `notebooks/Obesity_Prediction.ipynb`, and V1.0 `/api/*` routes are completely unmodified.
- **Staging Note**: `frontend/tsconfig.tsbuildinfo` is currently untracked in `frontend/`; consider excluding `*.tsbuildinfo` in `.gitignore` or omitting it when staging commits.

---

## 2. Secret, Privacy & Consent Audit
- **Secret Scan**: Scanned all `.py`, `.ts`, `.tsx`, and `.env.example` files under `app/`, `frontend/src/`, `tests/`, and `.env.example` for token/key/password patterns (`ghp_`, `sk-...`, `BEGIN PRIVATE KEY`, `AWS_SECRET`, `PASSWORD=`, `API_KEY=`). **0 matches found.**
- **Ignore Verification (`git check-ignore -v`)**:
  - `.env` → ignored (`.gitignore:9`)
  - `data/v2_history.db` → ignored (`.gitignore:24`)
  - `data/obesity_dataset.csv` → ignored (`.gitignore:23`)
  - `frontend/node_modules/` → ignored (`.gitignore:29`)
  - `frontend/dist/` → ignored (`.gitignore:30`)
- **`.env.example`**: Contains placeholders/defaults only (`APP_ENV=development`, `DEBUG=false`, `DATABASE_URL=sqlite:///./data/v2_history.db`, `HISTORY_RETENTION_DAYS=30`, `HISTORY_MAX_RECORDS=100`).
- **Consent & Database Controls**:
  - `POST /api/v2/history` and `POST /api/v2/predict` (`save_to_history=true`) reject requests without `consent_accepted=true` with HTTP `400`.
  - SQLite `assessment_history` enforces `consent_accepted INTEGER NOT NULL CHECK (consent_accepted = 1)`.
  - Deletion (`DELETE /api/v2/history/{id}` and `DELETE /api/v2/history`) and retention pruning (`HISTORY_RETENTION_DAYS`, `HISTORY_MAX_RECORDS`) are verified by unit/integration tests.
- **Logging Hygiene**: Searched `app/` for `logging`, `logger`, and `print(` calls — **0 matches**, confirming no sensitive user inputs are logged.

---

## 3. Technical & Model Evaluation Audit
- **V2.0 Model Artifacts (`models/v2/`)**:
  - `full_feature_model.pkl` (`906,756` bytes) — `GradientBoostingClassifier` (16 features), `97.37%` holdout accuracy, `0.9728` macro F1
  - `lifestyle_only_model.pkl` (`18,024,314` bytes) — `RandomForestClassifier` (14 features, Height & Weight excluded), `84.69%` holdout accuracy, `0.8434` macro F1
  - `bmi_baseline_model.pkl` (`12,001` bytes) — `DecisionTreeClassifier` (1 feature: `BMI`), `94.26%` holdout accuracy, `0.9424` macro F1
  - `experiment_metrics.json`, `global_shap.json`, `shap_background.json` present and valid.
- **Caveats**:
  - V2.0 metrics are evaluated on a deduplicated `2,087`-row stratified split (`1,669` train / `418` holdout) and are not directly comparable to V1.0's non-deduplicated split.
  - Raw `predict_proba()` scores are explicitly labeled uncalibrated statistical scores, not clinical probabilities.
  - SHAP attributions and What-If simulations reflect statistical model behavior, not causal health mechanisms.
- **API & Frontend Alignment**: All V2.0 endpoints (`/api/v2/health`, `/api/v2/models`, `/api/v2/predict`, `/api/v2/explain/global`, `/api/v2/explain`, `/api/v2/simulate`, `/api/v2/history`) match `frontend/src/services/apiClient.ts` and `frontend/src/types/api.ts`, and `app/main.py` configures `CORSMiddleware` from `CORS_ORIGINS`.

---

## 4. Final Test Verification Results

| Check | Command | Exit Code | Result |
|---|---|---|---|
| Backend Pytest Suite | `.\.venv\Scripts\python.exe -m pytest tests\ -v` | `0` | **37 passed, 0 failed, 0 skipped** (25.77s) |
| Frontend TypeScript | `npm run typecheck` (`tsc --noEmit`) | `0` | **Passed** (0 errors) |
| Frontend Vitest Suite | `npm test` (`vitest run`) | `0` | **10 passed, 0 failed, 0 skipped** (10.79s) |
| Frontend Production Build | `npm run build` (`tsc -b && vite build`) | `0` | **Passed** (`dist/index.html` `0.48 kB`, CSS `23.59 kB`, JS `260.62 kB`) |

---

## 5. Setup Instructions Summary
1. **Backend**: Activate `.venv`, install `pip install -r requirements-app.txt`, optionally copy `.env.example` to `.env`, and start `uvicorn app.main:app --host 127.0.0.1 --port 8000`.
2. **Database**: Initializes automatically on first history/health call or via `python -c "from app.v2.services.history import history_store; history_store.init_schema()"`.
3. **Frontend**: In `frontend/`, run `npm install` then `npm run dev` (dev) or `npm run build` (production bundle in `frontend/dist/`).

---

## 6. Known Limitations & Remaining Risks
- **CPU Latency for Full-Feature Local SHAP**: `POST /api/v2/explain` on `full_feature` (`GradientBoostingClassifier` via `PermutationExplainer`) takes ~20s on CPU per request.
- **Shared Local History Scope**: Without user accounts/authentication (omitted intentionally to avoid PII), `/api/v2/history` stores anonymized records at the application-instance level.
- **Remote Connectivity**: During this offline/sandboxed audit, `git ls-remote origin` could not resolve `github.com`, though local `backup/obesitysense-v1`, `v1.0-original`, and `main` are verified at `80a2b98`.
- **Untracked Build Cache**: `frontend/tsconfig.tsbuildinfo` is untracked; exclude it before committing.
