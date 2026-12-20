# ObesitySense AI V2.0 — Environment Variables Reference

This reference distinguishes **verified existing variables** (present in commit `4a29650`) from **proposed/newly added deployment variables** (prepared on `feature/obesitysense-v2`). Never commit real secrets or `.env` files, and never place secrets in `VITE_*` variables.

---

## 1. Backend Environment Variables (`app/v2/core/config.py`)

| Variable | Status | Accepted Format | Verified Default | Production Recommendation | Purpose |
|---|---|---|---|---|---|
| `APP_ENV` | Existing (`4a29650`) | String (`development`, `production`, `test`) | `development` | `production` | Environment label returned by `GET /api/v2/health` |
| `DEBUG` | Existing (`4a29650`) | Boolean string (`1`, `true`, `yes`, `false`) | `false` | `false` | Debug flag |
| `V2_MODELS_DIR` | Existing (`4a29650`) | Directory path | `<repo_root>/models/v2` | *(leave unset)* | Optional override for V2.0 `.pkl` and JSON artifacts |
| `DATABASE_URL` | Existing (`4a29650`) | SQLite URL (`sqlite:///...`) | `sqlite:///./data/v2_history.db` | *(overridden by `OBESITYSENSE_DB_PATH`)* | Local development SQLite URL |
| `OBESITYSENSE_DB_PATH` | **Proposed Addition** | Filesystem path | `None` (falls back to `DATABASE_URL`) | `/var/data/obesitysense_history.db` | Direct SQLite file path on Render Persistent Disk |
| `HISTORY_RETENTION_DAYS` | Existing (`4a29650`) | Positive integer (`>= 1`) | `30` | `30` | Days before records are pruned on read/write |
| `HISTORY_MAX_RECORDS` | Existing (`4a29650`) | Positive integer (`>= 1`) | `100` | `100` | Maximum anonymized records retained in SQLite |
| `CORS_ORIGINS` | Existing (`4a29650`) | Comma-separated origins | `*` | `https://<your-netlify-site>.netlify.app` | Exact allowed frontend origin(s) for `CORSMiddleware` |

> **Note on `CORS_ORIGINS`**: When `CORS_ORIGINS` is `*`, `app/main.py` sets `allow_credentials=False`. In production, always set `CORS_ORIGINS` to your exact HTTPS Netlify origin(s) without trailing slashes (no wildcard `*`).

---

## 2. Frontend Environment Variables (`frontend/src/services/apiClient.ts`)

| Variable | Status | Accepted Format | Verified Default | Production Recommendation | Purpose |
|---|---|---|---|---|---|
| `VITE_API_BASE_URL` | Existing (`4a29650`, trailing-slash trim added) | HTTPS origin URL | `""` (empty; uses Vite `/api` proxy in local dev) | `https://<your-render-service>.onrender.com` | Base URL prepended to `/api/v2/*` fetch calls |

> **Security Rule**: All `VITE_*` variables are embedded into the public browser bundle at build time (`npm run build`). Never store API keys, tokens, or secrets in `VITE_*` variables.
