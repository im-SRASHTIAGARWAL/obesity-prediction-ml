"""
ObesitySense AI V2.0 — Phase 2 Controlled ML Experiments

Strictly isolated from V1.0 artifacts:
- Reads data/obesity_dataset.csv (read-only)
- Deduplicates exact duplicate rows BEFORE splitting
- Uses a fresh stratified 80/20 train/holdout split
- Performs 5-fold Stratified CV on X_train ONLY for model selection
- Evaluates on untouched holdout: Accuracy, Macro F1, Per-Class Precision/Recall,
  Confusion Matrix, Multiclass Brier Score, and Log Loss (raw vs Sigmoid-calibrated)
- Saves all V2.0 outputs under models/v2/
"""

from __future__ import annotations

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import (
    ExtraTreesClassifier,
    GradientBoostingClassifier,
    RandomForestClassifier,
)
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    log_loss,
)
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.tree import DecisionTreeClassifier

BASE_DIR = Path(__file__).resolve().parents[2]
DATA_PATH = BASE_DIR / "data" / "obesity_dataset.csv"
V2_MODELS_DIR = BASE_DIR / "models" / "v2"

ALL_CAT_COLS = [
    "Gender",
    "family_history_with_overweight",
    "FAVC",
    "CAEC",
    "SMOKE",
    "SCC",
    "CALC",
    "MTRANS",
]
ALL_NUM_COLS = ["Age", "Height", "Weight", "FCVC", "NCP", "CH2O", "FAF", "TUE"]
LIFESTYLE_NUM_COLS = ["Age", "FCVC", "NCP", "CH2O", "FAF", "TUE"]


def multiclass_brier_score(y_true: pd.Series, y_prob: np.ndarray, classes: np.ndarray) -> float:
    """Compute multiclass Brier score: mean over samples of sum_k (p_ik - y_ik)^2."""
    class_to_idx = {c: i for i, c in enumerate(classes)}
    y_onehot = np.zeros_like(y_prob, dtype=float)
    for row_idx, label in enumerate(y_true):
        y_onehot[row_idx, class_to_idx[label]] = 1.0
    return float(np.mean(np.sum((y_prob - y_onehot) ** 2, axis=1)))


def make_preprocessor(num_cols: list[str], cat_cols: list[str], scale_num: bool) -> ColumnTransformer:
    num_transformer = StandardScaler() if scale_num else "passthrough"
    return ColumnTransformer(
        transformers=[
            ("num", num_transformer, num_cols),
            ("cat", OneHotEncoder(handle_unknown="ignore"), cat_cols),
        ]
    )


def evaluate_track(
    track_name: str,
    X_train: pd.DataFrame,
    X_test: pd.DataFrame,
    y_train: pd.Series,
    y_test: pd.Series,
    num_cols: list[str],
    cat_cols: list[str],
    cv: StratifiedKFold,
) -> tuple[Pipeline, dict]:
    candidates = {
        "LogisticRegression": Pipeline(
            [
                ("preprocessor", make_preprocessor(num_cols, cat_cols, scale_num=True)),
                ("classifier", LogisticRegression(max_iter=2000, random_state=42)),
            ]
        ),
        "RandomForest": Pipeline(
            [
                ("preprocessor", make_preprocessor(num_cols, cat_cols, scale_num=False)),
                ("classifier", RandomForestClassifier(n_estimators=200, random_state=42, n_jobs=-1)),
            ]
        ),
        "ExtraTrees": Pipeline(
            [
                ("preprocessor", make_preprocessor(num_cols, cat_cols, scale_num=False)),
                ("classifier", ExtraTreesClassifier(n_estimators=200, random_state=42, n_jobs=-1)),
            ]
        ),
        "GradientBoosting": Pipeline(
            [
                ("preprocessor", make_preprocessor(num_cols, cat_cols, scale_num=False)),
                ("classifier", GradientBoostingClassifier(random_state=42)),
            ]
        ),
    }

    cv_results = []
    best_name = None
    best_cv_mean = -1.0
    best_pipe = None

    print(f"\n=== {track_name} (Training-Only 5-Fold Stratified CV) ===")
    for name, pipe in candidates.items():
        scores = cross_val_score(pipe, X_train, y_train, cv=cv, scoring="f1_macro", n_jobs=-1)
        mean_f1 = float(scores.mean())
        std_f1 = float(scores.std())
        cv_results.append(
            {
                "model": name,
                "cv_macro_f1_mean": round(mean_f1, 4),
                "cv_macro_f1_std": round(std_f1, 4),
                "cv_fold_scores": [round(float(s), 4) for s in scores],
            }
        )
        print(f"  {name:20s} | CV Macro F1: {mean_f1:.4f} ± {std_f1:.4f}")
        if mean_f1 > best_cv_mean:
            best_cv_mean = mean_f1
            best_name = name
            best_pipe = pipe

    # Fit selected model on full X_train, evaluate once on untouched holdout
    best_pipe.fit(X_train, y_train)
    y_pred = best_pipe.predict(X_test)
    y_prob_raw = best_pipe.predict_proba(X_test)
    classes = best_pipe.classes_

    acc = float(accuracy_score(y_test, y_pred))
    mf1 = float(f1_score(y_test, y_pred, average="macro"))
    raw_logloss = float(log_loss(y_test, y_prob_raw, labels=classes))
    raw_brier = multiclass_brier_score(y_test, y_prob_raw, classes)
    report = classification_report(y_test, y_pred, output_dict=True)
    cm = confusion_matrix(y_test, y_pred, labels=classes).tolist()

    # Calibration comparison (fit on X_train ONLY via internal 5-fold CV)
    cal_pipe = CalibratedClassifierCV(estimator=best_pipe, method="sigmoid", cv=5)
    cal_pipe.fit(X_train, y_train)
    y_prob_cal = cal_pipe.predict_proba(X_test)
    cal_acc = float(accuracy_score(y_test, cal_pipe.predict(X_test)))
    cal_logloss = float(log_loss(y_test, y_prob_cal, labels=cal_pipe.classes_))
    cal_brier = multiclass_brier_score(y_test, y_prob_cal, cal_pipe.classes_)

    print(
        f"  -> Selected: {best_name} | Holdout Acc={acc*100:.2f}% | Macro F1={mf1:.4f} | "
        f"Raw LogLoss={raw_logloss:.4f} (Cal={cal_logloss:.4f}) | Raw Brier={raw_brier:.4f} (Cal={cal_brier:.4f})"
    )

    summary = {
        "track": track_name,
        "selected_model": best_name,
        "cv_comparison": cv_results,
        "holdout": {
            "accuracy_percent": round(acc * 100, 2),
            "macro_f1": round(mf1, 4),
            "raw_log_loss": round(raw_logloss, 4),
            "raw_brier_score": round(raw_brier, 4),
            "calibrated_sigmoid_accuracy_percent": round(cal_acc * 100, 2),
            "calibrated_sigmoid_log_loss": round(cal_logloss, 4),
            "calibrated_sigmoid_brier_score": round(cal_brier, 4),
            "classes": classes.tolist(),
            "confusion_matrix": cm,
            "classification_report": report,
        },
    }
    return best_pipe, summary


def main() -> None:
    raw_df = pd.read_csv(DATA_PATH)
    raw_rows = len(raw_df)
    dup_count = int(raw_df.duplicated().sum())
    dedup_df = raw_df.drop_duplicates().reset_index(drop=True)
    dedup_rows = len(dedup_df)

    print(f"Raw rows: {raw_rows} | Exact duplicates removed: {dup_count} | Deduplicated rows: {dedup_rows}")

    X = dedup_df.drop(columns=["NObeyesdad"])
    y = dedup_df["NObeyesdad"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )
    print(f"Stratified 80/20 split -> Train: {len(X_train)} | Untouched Holdout: {len(X_test)}")

    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)

    # Track 1: Full-feature (16 features)
    full_model, full_summary = evaluate_track(
        "Full-Feature (16 features)",
        X_train[ALL_NUM_COLS + ALL_CAT_COLS],
        X_test[ALL_NUM_COLS + ALL_CAT_COLS],
        y_train,
        y_test,
        ALL_NUM_COLS,
        ALL_CAT_COLS,
        cv,
    )

    # Track 2: Lifestyle-only (14 features, excluding Height & Weight)
    life_model, life_summary = evaluate_track(
        "Lifestyle-Only (14 features, no Height/Weight)",
        X_train[LIFESTYLE_NUM_COLS + ALL_CAT_COLS],
        X_test[LIFESTYLE_NUM_COLS + ALL_CAT_COLS],
        y_train,
        y_test,
        LIFESTYLE_NUM_COLS,
        ALL_CAT_COLS,
        cv,
    )

    # Track 3: BMI-only diagnostic baseline
    X_train_bmi = pd.DataFrame({"BMI": X_train["Weight"] / (X_train["Height"] ** 2)})
    X_test_bmi = pd.DataFrame({"BMI": X_test["Weight"] / (X_test["Height"] ** 2)})
    bmi_tree = DecisionTreeClassifier(max_depth=6, random_state=42)
    bmi_cv = cross_val_score(bmi_tree, X_train_bmi, y_train, cv=cv, scoring="f1_macro", n_jobs=-1)
    bmi_tree.fit(X_train_bmi, y_train)
    bmi_pred = bmi_tree.predict(X_test_bmi)
    bmi_prob = bmi_tree.predict_proba(X_test_bmi)
    bmi_acc = float(accuracy_score(y_test, bmi_pred))
    bmi_f1 = float(f1_score(y_test, bmi_pred, average="macro"))
    bmi_logloss = float(log_loss(y_test, bmi_prob, labels=bmi_tree.classes_))
    bmi_brier = multiclass_brier_score(y_test, bmi_prob, bmi_tree.classes_)

    print(
        f"\n=== BMI-Only Diagnostic Baseline ===\n"
        f"  CV Macro F1: {bmi_cv.mean():.4f} ± {bmi_cv.std():.4f} | "
        f"Holdout Acc={bmi_acc*100:.2f}% | Macro F1={bmi_f1:.4f} | "
        f"LogLoss={bmi_logloss:.4f} | Brier={bmi_brier:.4f}"
    )

    bmi_summary = {
        "track": "BMI-Only Diagnostic Baseline (1 feature)",
        "selected_model": "DecisionTree(max_depth=6)",
        "cv_macro_f1_mean": round(float(bmi_cv.mean()), 4),
        "cv_macro_f1_std": round(float(bmi_cv.std()), 4),
        "holdout": {
            "accuracy_percent": round(bmi_acc * 100, 2),
            "macro_f1": round(bmi_f1, 4),
            "raw_log_loss": round(bmi_logloss, 4),
            "raw_brier_score": round(bmi_brier, 4),
            "classes": bmi_tree.classes_.tolist(),
            "confusion_matrix": confusion_matrix(y_test, bmi_pred, labels=bmi_tree.classes_).tolist(),
            "classification_report": classification_report(y_test, bmi_pred, output_dict=True),
        },
    }

    V2_MODELS_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(full_model, V2_MODELS_DIR / "full_feature_model.pkl")
    joblib.dump(life_model, V2_MODELS_DIR / "lifestyle_only_model.pkl")
    joblib.dump(bmi_tree, V2_MODELS_DIR / "bmi_baseline_model.pkl")

    output_metrics = {
        "dataset": {
            "raw_rows": raw_rows,
            "duplicates_removed": dup_count,
            "deduplicated_rows": dedup_rows,
            "train_rows": int(len(X_train)),
            "holdout_rows": int(len(X_test)),
            "split_strategy": "Stratified 80/20 after exact deduplication (random_state=42)",
        },
        "tracks": {
            "full_feature": full_summary,
            "lifestyle_only": life_summary,
            "bmi_baseline": bmi_summary,
        },
    }
    with open(V2_MODELS_DIR / "experiment_metrics.json", "w", encoding="utf-8") as f:
        json.dump(output_metrics, f, indent=2)

    print(f"\nSaved all V2.0 models and metrics to {V2_MODELS_DIR}")


if __name__ == "__main__":
    main()
