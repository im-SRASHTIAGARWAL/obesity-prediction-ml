# ObesitySense AI V2.0 — Model Card

## 1. Model Purpose
ObesitySense AI V2.0 provides experimental Machine Learning models trained to classify individuals into seven weight/obesity categories (`NObeyesdad`) for **educational ML demonstration, interpretability research, and lifestyle sensitivity exploration**.

## 2. Dataset Details
- **Source**: UCI Machine Learning Repository — *Estimation of Obesity Levels Based on Eating Habits and Physical Condition* (Dataset ID: `544`, Palechor & de la Hoz Manotas, 2019).
- **Size**: `2,111` raw records → **`2,087`** deduplicated records (`24` exact duplicates removed before splitting).
- **Target Classes (7)**: `Insufficient_Weight`, `Normal_Weight`, `Overweight_Level_I`, `Overweight_Level_II`, `Obesity_Type_I`, `Obesity_Type_II`, `Obesity_Type_III`.
- **Composition Note**: ~77% of the original UCI dataset was synthetically generated via SMOTE; ~23% was collected directly via survey.

## 3. Features Used
- **Full-Feature Model (`16` features)**: `Gender`, `Age`, `Height`, `Weight`, `family_history_with_overweight`, `FAVC`, `FCVC`, `NCP`, `CAEC`, `SMOKE`, `CH2O`, `SCC`, `FAF`, `TUE`, `CALC`, `MTRANS`.
- **Lifestyle-Only Model (`14` features)**: All features above **excluding `Height` and `Weight`**.
- **BMI-Only Diagnostic Baseline (`1` feature)**: `BMI = Weight / Height²`.

## 4. Training Methodology
- Stratified 80/20 split (`1,669` train / `418` untouched holdout, `random_state=42`) after deduplication.
- Model selection performed exclusively via 5-fold Stratified Cross-Validation (Macro F1) on the training set.
- Post-hoc Sigmoid probability calibration evaluated via `CalibratedClassifierCV(cv=5)` on the training set only.

## 5. Evaluation Results (Untouched `418`-Row Holdout)
| Model Track | Algorithm | Holdout Accuracy | Macro F1 | Raw Log Loss | Raw Brier |
|---|---|---|---|---|---|
| **Full-Feature (16)** | `GradientBoostingClassifier` | **97.37%** | **0.9728** | **0.1155** | **0.0425** |
| **Lifestyle-Only (14)** | `RandomForestClassifier` | **84.69%** | **0.8434** | 0.5989 *(Cal: 0.4992)* | 0.2494 *(Cal: 0.2262)* |
| **BMI-Only Baseline (1)** | `DecisionTreeClassifier(max_depth=6)` | **94.26%** | **0.9424** | 0.8623 | 0.0980 |

## 6. Explainability Findings
- In the Full-Feature model, `Weight` and `Height` carry the largest SHAP attributions (`0.1932` and `0.0513`), reflecting the direct WHO-BMI relationship underlying `NObeyesdad`.
- In the Lifestyle-Only model, `Gender`, `FCVC`, `family_history_with_overweight`, `Age`, `CALC`, and `CAEC` are the top contributors.
- Feature attributions describe statistical model behavior, **not** causal effects.

## 7. Known Limitations
- **BMI Coupling**: Including `Height` and `Weight` acts as a strong anthropometric proxy for `NObeyesdad`.
- **Synthetic Data**: Heavy SMOTE representation in the UCI dataset limits generalization to arbitrary clinical populations.
- **Non-Causal What-Ifs**: Changing input values in a simulator shows how the model's statistical output changes, not guaranteed biological outcomes.

## 8. Intended & Prohibited Uses
- **Intended**: Educational ML study, portfolio demonstration, and feature-ablation / explainability research.
- **Prohibited**: Clinical diagnosis, medical treatment decisions, insurance/employment underwriting, or automated health-risk scoring.

## 9. Non-Clinical Disclaimer
**ObesitySense AI is an educational Machine Learning tool, NOT a medical diagnosis system.** Model probabilities are statistical pattern scores, not medically validated risk percentages.
