# ObesitySense AI V2.0 — Post-Deployment Smoke-Test Checklist

Run these checks immediately after deploying `feature/obesitysense-v2` to Render (backend) and Netlify (frontend).

---

## 1. Backend Liveness, Readiness & Model Registry (Render)
1. **V2 Liveness & Readiness**:
   ```bash
   curl -sS https://<render-url>/api/v2/health
   curl -i -sS https://<render-url>/api/v2/ready
   ```
   Verify `/api/v2/ready` returns `HTTP 200` with `status == "ok"`, all three `models_available` entries `true`, `metadata_loaded == true`, and `database_available == true`.
2. **V2 Models**:
   ```bash
   curl -sS https://<render-url>/api/v2/models
   ```
   Verify `full_feature`, `lifestyle_only`, and `bmi_baseline` return `available: true` and holdout metrics.
3. **V1.0 Regression**:
   ```bash
   curl -sS https://<render-url>/api/health
   ```
   Verify `status == "ok"` and `model_loaded == true`.

## 2. CORS & Consent Enforcement
4. **CORS Preflight**: Confirm browser requests from `https://<netlify-url>` succeed without CORS errors, and unauthorized origins are blocked.
5. **Server-Side Consent Bypass Check**:
   ```bash
   curl -i -X POST https://<render-url>/api/v2/history \
     -H "Content-Type: application/json" \
     -d '{"consent_accepted":false,"save_to_history":true,"model_mode":"full_feature","predicted_class":"Normal_Weight","predicted_label":"Normal Weight","binary_grouping":"Not Obese","top_class_score":0.9,"bmi":21.4,"predictions":[]}'
   ```
   Verify HTTP `400 Bad Request` is returned.

## 3. Frontend & End-to-End Flow (Netlify)
6. Open `https://<netlify-url>/` → header badge displays `API OK · 3/3 Models` and 0 console errors.
7. Navigate to `/predict` → run `Compare All 3 Models` → confirm results render and `"Save Anonymized Result to History"` stays disabled until the consent checkbox is checked.
8. Check consent, save record → navigate to `/history` → verify saved record appears → delete it → confirm empty state persists across page reload (verifying `/var/data/obesitysense_history.db` persistence).
9. Refresh browser directly on nested routes (`/predict`, `/explain`, `/simulator`, `/comparison`, `/history`, `/about`) → verify Netlify SPA fallback (`200` → `index.html`) serves the React app with no 404s.
10. Verify `/explain` (Local & Global SHAP) and `/simulator` (What-If) return HTTP `200`.
