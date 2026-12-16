# ObesitySense AI — Phase 3: Explainable AI & Error Analysis Report

**Branch:** `feature/obesitysense-v2`  
**Scripts:** `experiments/v2/explainability.py`, `experiments/v2/error_analysis.py`  
**Outputs:** `experiments/v2/outputs/`

---

## 1. Part A — Validation Gate Summary
- **VERIFIED**: Deduplicated dataset contains `2,087` rows (`24` exact duplicates removed prior to splitting); stratified 80/20 split yields `1,669` train and `418` untouched holdout rows.
- **VERIFIED**: All three V2.0 `.pkl` models (`full_feature_model.pkl`, `lifestyle_only_model.pkl`, `bmi_baseline_model.pkl`) reproduce exact holdout metrics matching `models/v2/experiment_metrics.json` and `docs/PHASE2_EXPERIMENT_REPORT.md`.
- **VERIFIED**: `CalibratedClassifierCV` and 5-fold CV selection were fit strictly on `X_train`.

---

## 2. Part B — SHAP Explainability Findings

> **Important Note:** SHAP values quantify how much each feature contributed to the model's statistical prediction—they do **not** represent causal effects or clinical mechanisms.

### Global Feature Importance Comparison (Mean |SHAP|)
| Rank | Full-Feature `GradientBoosting` | Mean \|SHAP\| | Lifestyle-Only `RandomForest` | Mean \|SHAP\| |
|---|---|---|---|---|
| 1 | `Weight` | `0.19323` | `Gender` | `0.04702` |
| 2 | `Height` | `0.05125` | `FCVC` (Vegetables) | `0.03963` |
| 3 | `Gender` | `0.04334` | `family_history_with_overweight` | `0.03798` |
| 4 | `Age` | `0.01123` | `Age` | `0.03598` |
| 5 | `CH2O` (Water) | `0.00919` | `CALC` (Alcohol) | `0.02911` |
| 6 | `FCVC` (Vegetables) | `0.00870` | `CAEC` (Snacking) | `0.02530` |

- **Key Contrast**: In the Full-Feature model, `Weight` (`0.19323`) and `Height` (`0.05125`) dominate model attributions, whereas removing them forces the Lifestyle-Only model to rely on `Gender`, `FCVC`, `family_history_with_overweight`, `Age`, `CALC`, and `CAEC`.

### Local Prediction Explanations (Holdout Examples)
- **Sample 1 (`Obesity_Type_I`)**:
  - *Full-Feature*: Driven strongly by `Weight=109.0` (`+0.5263`), `Height=1.77` (`+0.1684`), and `FAF=2.0` (`+0.1169`), partially offset by `CH2O=1.0` (`-0.1662`).
  - *Lifestyle-Only*: Driven by `Gender=Male` (`+0.1052`), `Age=30.0` (`+0.0801`), `MTRANS=Automobile` (`+0.0728`), and `family_history_with_overweight=yes` (`+0.0368`).
- **Sample 2 (`Obesity_Type_III`)**:
  - *Full-Feature*: Driven by `Weight=128.11` (`+0.4860`) and `Gender=Female` (`+0.3095`).
  - *Lifestyle-Only*: Driven by `FCVC=3.0` (`+0.2478`), `Gender=Female` (`+0.2002`), `CALC=Sometimes` (`+0.0869`), and `family_history_with_overweight=yes` (`+0.0722`).

### BMI-Only Decision Tree Rules
- Top splits in `experiments/v2/outputs/bmi_tree_rules.txt` mirror standard WHO BMI thresholds (`BMI <= 18.48` → `Insufficient_Weight`, `18.48 < BMI <= 24.92` → primarily `Normal_Weight`, `24.92 < BMI <= 29.89` → `Overweight_Level_I` / `Overweight_Level_II`, `BMI > 29.89` → `Obesity_Type_I` / `II` / `III`), confirming why BMI alone yields `94.26%` holdout accuracy.

### Generated Plots (`experiments/v2/outputs/`)
- `shap_full_global_importance.png`
- `shap_lifestyle_global_importance.png`
- `shap_comparison_top_features.png`
- `bmi_decision_tree.png`

---

## 3. Part C — Holdout Error Analysis (`418` Rows)

- **Error Counts**:
  - Full-Feature `GradientBoosting`: **`11 / 418`** (`97.37%` accuracy)
  - BMI-Only `DecisionTree`: **`24 / 418`** (`94.26%` accuracy)
  - Lifestyle-Only `RandomForest`: **`64 / 418`** (`84.69%` accuracy)
- **Full-Feature vs. Lifestyle-Only Head-to-Head**:
  - Both wrong: **`8`**
  - Full-Feature correct & Lifestyle-Only wrong: **`56`**
  - Full-Feature wrong & Lifestyle-Only correct: **`3`**
- **Where Errors Occur**:
  - Full-Feature errors occur almost exclusively between adjacent boundary classes (e.g., `Normal_Weight` ↔ `Overweight_Level_I` / `Overweight_Level_II` around BMI `24.1–26.3`).
  - Lifestyle-Only errors concentrate in adjacent middle classes (`Normal_Weight` ↔ `Overweight_Level_II`: 6, `Overweight_Level_I` ↔ `Normal_Weight`: 5, `Normal_Weight` ↔ `Overweight_Level_I`: 5), because eating/activity habits alone cannot always separate borderline weight classes without anthropometric measurements.
- **Confusion Matrix Plots**: `cm_full_feature.png`, `cm_lifestyle_only.png`, `cm_bmi_baseline.png`.
