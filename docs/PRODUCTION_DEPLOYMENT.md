# ObesitySense AI V2.0 — Production Deployment Guide

- **Deployment Branch**: `feature/obesitysense-v2` (baseline V1.0 preserved on `main`, `backup/obesitysense-v1`, and `v1.0-original` at `80a2b98`)
- **Backend Host**: Render (FastAPI)
- **Frontend Host**: Netlify (React + Vite)
- **Database**: SQLite on Render Persistent Disk (`/var/data/obesitysense_history.db`)

---

## 1. Verified Backend & Runtime Details
- **FastAPI Entrypoint**: `app/main.py` exporting `app = FastAPI(...)`, mounting `v2_router` under `/api/v2`.
- **V2 Endpoints**:
  - `GET /api/v2/health` (liveness + model & database status summary; HTTP 200 when FastAPI is running)
  - `GET /api/v2/ready` (readiness probe; HTTP 200 only when all 3 models and SQLite DB are available, HTTP 503 otherwise)
  - `GET /api/v2/models` (3-model metadata & holdout metrics)
  - `POST /api/v2/predict` (`full_feature`, `lifestyle_only`, `bmi_baseline`, `compare_all`, optional opt-in save)
  - `GET /api/v2/explain/global` (global mean `|SHAP|`)
  - `POST /api/v2/explain` (local SHAP contributions)
  - `POST /api/v2/simulate` (What-If model sensitivity)
  - `GET /api/v2/history`, `POST /api/v2/history`, `DELETE /api/v2/history/{record_id}`, `DELETE /api/v2/history`
- **V1.0 Endpoints (Preserved)**: `GET /api/health`, `GET /api/metadata`, `POST /api/predict`, and static `/` (`static/`).
- **Verified Runtime & Dependencies (`requirements-app.txt`)**:
  - Python `3.10.11`
  - `scikit-learn==1.6.1` (exact pin matching `models/v2/*.pkl` and `models/obesity_random_forest.pkl`)
  - `fastapi>=0.115.0` (`0.162.5` verified), `uvicorn[standard]>=0.30.0`, `pydantic>=2.9.0` (`2.14.4` verified), `pandas>=2.2.0`, `numpy>=1.26.0`, `joblib>=1.4.0`, `shap>=0.45.0` (`0.49.1` verified).

---

## 2. Render Backend Configuration
Use either `render.yaml` (proposed Blueprint in repo root) or configure manually in Render:
- **Repository**: `im-SRASHTIAGARWAL/obesity-prediction-ml`
- **Branch**: `feature/obesitysense-v2`
- **Root Directory**: `.`
- **Build Command**:
  ```bash
  pip install -r requirements-app.txt
  ```
- **Start Command**:
  ```bash
  uvicorn app.main:app --host 0.0.0.0 --port $PORT
  ```
- **Health Check Path**: `/api/v2/ready` (readiness probe; `/api/v2/health` remains available for liveness checks)
- **Instances**: `1` (single-instance required for SQLite file locking)

### Persistent SQLite Storage (`/var/data`)
1. Attach a Render **Persistent Disk** mounted at `/var/data` (1 GB minimum).
2. Set `OBESITYSENSE_DB_PATH=/var/data/obesitysense_history.db`.
3. `HistoryStore` (`app/v2/services/history.py`) automatically creates `/var/data` if needed, initializes `assessment_history` with `CHECK (consent_accepted = 1)`, uses parameterized SQL, and prunes records older than `HISTORY_RETENTION_DAYS` (`30`) or exceeding `HISTORY_MAX_RECORDS` (`100`).
4. Local development remains unchanged (`sqlite:///./data/v2_history.db`), and the database is never exposed via `StaticFiles`.

### SQLite Backup & Restore Procedures (Render Shell)
- **Backup** (safe online SQLite backup):
  ```bash
  python -c "import sqlite3; src=sqlite3.connect('/var/data/obesitysense_history.db'); dst=sqlite3.connect('/var/data/backup_history.db'); src.backup(dst); dst.close(); src.close()"
  ```
- **Restore**:
  1. Stop or pause incoming writes, verify integrity (`PRAGMA integrity_check;`), then replace `/var/data/obesitysense_history.db` from `/var/data/backup_history.db` using `sqlite3.Connection.backup()`.

---

## 3. Netlify Frontend Configuration
Configured via `netlify.toml` (build settings) and `frontend/public/_redirects` (canonical SPA fallback `/* /index.html 200`, copied to `frontend/dist/_redirects` during `npm run build`):
- **Production Branch**: `feature/obesitysense-v2`
- **Base Directory**: `frontend`
- **Build Command**: `npm run build`
- **Publish Directory**: `dist`
- **Environment Variable**: `VITE_API_BASE_URL=https://<your-render-service>.onrender.com`

---

## 4. Security & Reliability Checklist
- Exact HTTPS `CORS_ORIGINS` allowlist on Render (no `*` in production).
- No `localhost` URLs in production `VITE_API_BASE_URL` or `CORS_ORIGINS`.
- `.env`, `data/*.db`, `*.sqlite*`, `data/obesity_dataset.csv`, `frontend/node_modules/`, `frontend/dist/`, and `frontend/tsconfig.tsbuildinfo` remain gitignored.
- No user assessment inputs are logged in `app/`.
- Server-side consent enforcement (`HTTP 400` without `consent_accepted=true`) remains intact.
