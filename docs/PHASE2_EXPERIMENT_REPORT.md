# ObesitySense AI — Phase 2: Controlled ML Experiment Report

**Branch:** `feature/obesitysense-v2`  
**Pipeline Script:** `experiments/v2/run_experiments.py`  
**Saved Artifacts:** `models/v2/full_feature_model.pkl`, `models/v2/lifestyle_only_model.pkl`, `models/v2/bmi_baseline_model.pkl`, `models/v2/experiment_metrics.json`

---

## 1. Dataset Deduplication & Split Protocol
- **Raw Dataset (`data/obesity_dataset.csv`)**: `2,111` rows
- **Exact Duplicates Removed (before splitting)**: `24` rows
- **Deduplicated Dataset Size**: **`2,087` rows**
- **Split Strategy**: Fresh stratified 80/20 split (`random_state=42`):
  - **Training Set**: `1,669` rows (used exclusively for 5-fold Stratified CV, model selection, and calibration fitting)
  - **Untouched Holdout Set**: `418` rows (evaluated once after selection)

---

## 2. Training-Only 5-Fold Stratified CV Comparison (Macro F1)

### Track A — Full-Feature (All 16 Features)
| Model | CV Macro F1 (Mean ± Std) | Selected |
|---|---|---|
| LogisticRegression | `0.8630 ± 0.0260` | |
| RandomForest | `0.9352 ± 0.0088` | |
| ExtraTrees | `0.8992 ± 0.0111` | |
| **GradientBoosting** | **`0.9508 ± 0.0130`** | **Yes** |

### Track B — Lifestyle-Only (14 Features, Excluding `Height` & `Weight`)
| Model | CV Macro F1 (Mean ± Std) | Selected |
|---|---|---|
| LogisticRegression | `0.5761 ± 0.0297` | |
| **RandomForest** | **`0.8400 ± 0.0148`** | **Yes** |
| ExtraTrees | `0.8164 ± 0.0095` | |
| GradientBoosting | `0.7995 ± 0.0167` | |

### Track C — BMI-Only Diagnostic Baseline (1 Feature: `BMI = Weight / Height²`)
- `DecisionTreeClassifier(max_depth=6)`: CV Macro F1 **`0.9489 ± 0.0099`**

---

## 3. Untouched Holdout Evaluation (`418` Rows)

| Track | Selected Model | Holdout Accuracy | Holdout Macro F1 | Raw Log Loss | Raw Brier Score | Sigmoid-Calibrated Log Loss | Sigmoid-Calibrated Brier |
|---|---|---|---|---|---|---|---|
| **Full-Feature (16)** | `GradientBoosting` | **97.37%** | **0.9728** | **0.1155** | **0.0425** | 0.1944 | 0.0789 |
| **Lifestyle-Only (14)** | `RandomForest` | **84.69%** | **0.8434** | 0.5989 | 0.2494 | **0.4992** | **0.2262** |
| **BMI-Only Baseline (1)** | `DecisionTree(max_depth=6)` | **94.26%** | **0.9424** | 0.8623 | 0.0980 | N/A | N/A |

### Per-Class Holdout Metrics — Full-Feature `GradientBoosting`
- `Insufficient_Weight` (`53`): Precision `1.000`, Recall `1.000`, F1 `1.000`
- `Normal_Weight` (`57`): Precision `0.947`, Recall `0.947`, F1 `0.947`
- `Overweight_Level_I` (`55`): Precision `0.929`, Recall `0.945`, F1 `0.937`
- `Overweight_Level_II` (`58`): Precision `0.965`, Recall `0.948`, F1 `0.957`
- `Obesity_Type_I` (`70`): Precision `1.000`, Recall `0.986`, F1 `0.993`
- `Obesity_Type_II` (`60`): Precision `0.968`, Recall `1.000`, F1 `0.984`
- `Obesity_Type_III` (`65`): Precision `1.000`, Recall `0.985`, F1 `0.992`

---

## 4. Key Scientific Takeaways
1. **Deduplication & Holdout Integrity**: Removing the `24` duplicate rows prior to splitting eliminates train/test overlap. On the deduplicated holdout, `GradientBoosting` (16 features) achieves **97.37%** accuracy (`0.9728` Macro F1).
2. **Controlled Ablation (Anthropometric vs. Lifestyle)**: Excluding `Height` and `Weight` drops holdout accuracy from **97.37% → 84.69%** (`-12.68%`), demonstrating that lifestyle habits alone carry substantial—but incomplete—predictive signal.
3. **Probability Calibration**:
   - Full-feature `GradientBoosting` already achieves low raw Log Loss (`0.1155`) and Brier Score (`0.0425`); post-hoc Sigmoid calibration slightly degrades it (`0.1944`).
   - Lifestyle-only `RandomForest` benefits from Sigmoid calibration, improving Log Loss from `0.5989 → 0.4992` and Brier Score from `0.2494 → 0.2262` (and accuracy from `84.69% → 85.65%`).
   - `BMI-Only DecisionTree` exhibits high Log Loss (`0.8623`) due to overconfident leaf probabilities.
4. **Non-Causal Disclaimer**: These models capture statistical associations in the UCI dataset; What-If lifestyle simulations are exploratory and not causal or medical predictions.
