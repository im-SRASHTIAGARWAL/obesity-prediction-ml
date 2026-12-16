# ObesitySense AI V2.0 — Product Requirements Document (PRD)

**Branch:** `feature/obesitysense-v2`  
**Status:** Design Specification (Pending Approval)  
**Baseline:** V1.0 preserved at `v1.0-original`

---

## 1. Product Vision
Upgrade **ObesitySense AI** from a single-model V1.0 prediction app into a transparent, multi-model, explainable ML health & lifestyle exploration platform—while preserving V1.0 production stability and strict non-clinical disclaimers.

## 2. Core V2.0 Capabilities

### 2.1 Multi-Model Prediction Modes
Users can run predictions across all three V2.0 models (or compare them side-by-side):
1. **Full-Feature Model (`GradientBoosting`, 16 features)** — Highest holdout accuracy (`97.37%`), includes `Height` & `Weight`.
2. **Lifestyle-Only Model (`RandomForest`, 14 features)** — Excludes `Height` & `Weight` (`84.69%` holdout accuracy) to isolate eating, hydration, activity, and demographic patterns.
3. **BMI-Only Diagnostic Baseline (`DecisionTree(max_depth=6)`, 1 feature)** — Shows how a single anthropometric ratio (`94.26%` holdout accuracy) compares against multivariate models.

### 2.2 Explainable Prediction Responses
- Global SHAP importance reference + **per-prediction local SHAP feature contributions** (showing which inputs pushed the predicted class probability up or down).
- Explicit non-causal note: feature contributions reflect statistical model attributions, **not** biological causation.

### 2.3 Interactive What-If Lifestyle Simulator
- Allows users to adjust modifiable inputs (`FAF`, `FCVC`, `CH2O`, `TUE`, `FAVC`, `CAEC`, `CALC`, `MTRANS`, `Weight`) relative to a baseline profile and observe shifts in predicted class probabilities across all 7 classes.
- Clearly labeled as an **exploratory model sensitivity simulation**, not a causal or medical prediction.

### 2.4 Separated Educational Wellness Module
- Rule-based, general educational guidance (hydration, vegetable variety, physical activity, screen-time breaks) decoupled from ML inference (`app/v2/services/wellness.py`).
- Never framed as medical diagnosis, prescription, or personalized clinical treatment.

### 2.5 Privacy-Conscious Assessment History
- Opt-in only (explicit consent checkbox required before saving).
- Stores anonymized assessment snapshots (no name, email, IP, or PII) in SQLite (local prototype) with one-click delete/export.

## 3. Non-Functional Requirements
- **V1.0 Isolation**: Existing `/api/health`, `/api/metadata`, `/api/predict`, and `models/obesity_random_forest.pkl` remain untouched.
- **Dependency Pinning**: Maintain `scikit-learn==1.6.1` compatibility across V1.0 and V2.0 artifacts.
- **Accessibility & Responsiveness**: WCAG AA contrast, keyboard navigation, mobile-first layout.
