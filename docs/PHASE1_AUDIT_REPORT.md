# ObesitySense AI — Phase 1: ML Pipeline Audit Report

**Branch:** `feature/obesitysense-v2`  
**V1.0 Baseline Tag:** `v1.0-original` (`80a2b98`)  
**Scope:** Read-only audit of V1.0 notebook, serialized model, metadata, and backend integration.

---

## 1. Existing Pipeline Architecture
- **VERIFIED**: Inference flow is `static/app.js` → `POST /api/predict` (`app/main.py`) → `PredictionRequest` (`app/schemas.py`) → 1-row `pandas.DataFrame` ordered by `FEATURE_ORDER` → `models/obesity_random_forest.pkl` (`predict()` + `predict_proba()`) → `app/insights.py` → `PredictionResponse`.
- **VERIFIED**: `models/obesity_random_forest.pkl` is loaded once at startup (`load_artifacts()`).

## 2. Dataset & Feature Audit
- **VERIFIED**: UCI Machine Learning Repository Dataset ID `544` (*Estimation of Obesity Levels Based on Eating Habits and Physical Condition*), `2,111` rows × `17` columns (`16` features + target `NObeyesdad`).
- **VERIFIED**: `0` missing values; `24` exact duplicate rows in the raw dataset.
- **VERIFIED**: 8 numerical features (`Age`, `Height`, `Weight`, `FCVC`, `NCP`, `CH2O`, `FAF`, `TUE`) and 8 categorical features (`Gender`, `family_history_with_overweight`, `FAVC`, `CAEC`, `SMOKE`, `SCC`, `CALC`, `MTRANS`).
- **VERIFIED**: 7 target classes (`Insufficient_Weight`: 272, `Normal_Weight`: 287, `Overweight_Level_I`: 290, `Overweight_Level_II`: 290, `Obesity_Type_I`: 351, `Obesity_Type_II`: 297, `Obesity_Type_III`: 324).

## 3. Saved Model Configuration (`models/obesity_random_forest.pkl`)
- **VERIFIED**: `sklearn.pipeline.Pipeline` with:
  - `preprocessor`: `ColumnTransformer([('cat', OneHotEncoder(handle_unknown='ignore'), categorical_cols), ('num', 'passthrough', numerical_cols)])`
  - `classifier`: `RandomForestClassifier(n_estimators=200, max_depth=None, min_samples_leaf=1, min_samples_split=2, random_state=42, n_jobs=1)`
- **VERIFIED**: Requires `scikit-learn==1.6.1` (`requirements-app.txt`); `1.7.2` fails with `AttributeError: '_RemainderColsList'`.
- **VERIFIED**: `models/model_metadata.json` matches the saved `.pkl`.

## 4. Metric Verification
- **VERIFIED**: Evaluated on the `423`-row stratified 20% test split (`random_state=42`):
  - **Test Accuracy**: `94.09%` (`0.940898`)
  - **Test Macro F1**: `0.9408` (`0.940819`)
- **VERIFIED**: Tuning (`GridSearchCV`, `cv=5`, `scoring="f1_macro"`) was restricted to `X_train, y_train` (`1,688` rows).

## 5. Potential Leakage & Limitations
- **POTENTIAL ISSUE (BMI / Height-Weight Target Coupling)**: `Weight` (`27.46%`) and `Height` (`8.25%`) contribute `35.71%` of Random Forest importance, and the notebook's `BMI-only Decision Tree` achieves `96.22%` accuracy. `NObeyesdad` labels align closely with WHO BMI ranges.
- **POTENTIAL ISSUE (Duplicate Rows)**: `24` duplicate rows exist prior to `train_test_split`, creating minor train/test overlap risk.
- **POTENTIAL ISSUE (Uncalibrated Probabilities)**: Raw Random Forest vote proportions are not probability-calibrated.

## 6. Reproducibility Issues
- **NOT VERIFIED (`rf_random` Cell Missing)**: Cell 83 of `notebooks/Obesity_Prediction.ipynb` references `rf_random.best_estimator_` (`94.09%`), which produced `models/obesity_random_forest.pkl`, but the cell defining `rf_random` is absent from the saved notebook.
- **POTENTIAL ISSUE (`scripts/build_model.py`)**: Uses `rf_grid` (`93.85%` + `StandardScaler`) and would overwrite V1.0 `.pkl` if executed.
