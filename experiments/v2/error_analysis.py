"""
ObesitySense AI V2.0 — Phase 3: Holdout Error Analysis

Generates under experiments/v2/outputs/:
- cm_full_feature.png
- cm_lifestyle_only.png
- cm_bmi_baseline.png
- error_analysis_summary.json
"""

from __future__ import annotations

import json
from pathlib import Path

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.metrics import ConfusionMatrixDisplay, accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import train_test_split

BASE_DIR = Path(__file__).resolve().parents[2]
DATA_PATH = BASE_DIR / "data" / "obesity_dataset.csv"
V2_MODELS_DIR = BASE_DIR / "models" / "v2"
OUT_DIR = BASE_DIR / "experiments" / "v2" / "outputs"

ALL_CAT_COLS = ["Gender", "family_history_with_overweight", "FAVC", "CAEC", "SMOKE", "SCC", "CALC", "MTRANS"]
ALL_NUM_COLS = ["Age", "Height", "Weight", "FCVC", "NCP", "CH2O", "FAF", "TUE"]
LIFESTYLE_NUM_COLS = ["Age", "FCVC", "NCP", "CH2O", "FAF", "TUE"]


def save_cm(y_true, y_pred, classes, title: str, out_path: Path) -> list[list[int]]:
    cm = confusion_matrix(y_true, y_pred, labels=classes)
    fig, ax = plt.subplots(figsize=(9, 7))
    disp = ConfusionMatrixDisplay(confusion_matrix=cm, display_labels=classes)
    disp.plot(ax=ax, cmap="Blues", xticks_rotation=45, colorbar=False)
    ax.set_title(title)
    plt.tight_layout()
    plt.savefig(out_path, dpi=150, bbox_inches="tight")
    plt.close(fig)
    return cm.tolist()


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    df = pd.read_csv(DATA_PATH).drop_duplicates().reset_index(drop=True)
    X = df.drop(columns=["NObeyesdad"])
    y = df["NObeyesdad"]
    _, X_test, _, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)
    X_test = X_test.reset_index(drop=True)
    y_test = y_test.reset_index(drop=True)

    full_pipe = joblib.load(V2_MODELS_DIR / "full_feature_model.pkl")
    life_pipe = joblib.load(V2_MODELS_DIR / "lifestyle_only_model.pkl")
    bmi_tree = joblib.load(V2_MODELS_DIR / "bmi_baseline_model.pkl")

    full_pred = full_pipe.predict(X_test[ALL_NUM_COLS + ALL_CAT_COLS])
    life_pred = life_pipe.predict(X_test[LIFESTYLE_NUM_COLS + ALL_CAT_COLS])
    X_test_bmi = pd.DataFrame({"BMI": X_test["Weight"] / (X_test["Height"] ** 2)})
    bmi_pred = bmi_tree.predict(X_test_bmi)

    classes = full_pipe.classes_
    save_cm(y_test, full_pred, classes, "Full-Feature GradientBoosting — Holdout Confusion Matrix", OUT_DIR / "cm_full_feature.png")
    save_cm(y_test, life_pred, classes, "Lifestyle-Only RandomForest — Holdout Confusion Matrix", OUT_DIR / "cm_lifestyle_only.png")
    save_cm(y_test, bmi_pred, classes, "BMI-Only DecisionTree — Holdout Confusion Matrix", OUT_DIR / "cm_bmi_baseline.png")

    full_err = y_test != full_pred
    life_err = y_test != life_pred
    bmi_err = y_test != bmi_pred

    both_wrong = int((full_err & life_err).sum())
    only_life_wrong = int((~full_err & life_err).sum())
    only_full_wrong = int((full_err & ~life_err).sum())

    misclassified_samples = []
    for idx in np.where(full_err)[0][:10]:
        bmi_val = round(float(X_test.loc[idx, "Weight"] / (X_test.loc[idx, "Height"] ** 2)), 2)
        misclassified_samples.append(
            {
                "holdout_row": int(idx),
                "actual": str(y_test.loc[idx]),
                "full_feature_pred": str(full_pred[idx]),
                "lifestyle_only_pred": str(life_pred[idx]),
                "bmi": bmi_val,
                "age": float(X_test.loc[idx, "Age"]),
            }
        )

    # Top confusion pairs for lifestyle-only model
    life_pairs: dict[str, int] = {}
    for idx in np.where(life_err)[0]:
        pair = f"{y_test.loc[idx]} -> {life_pred[idx]}"
        life_pairs[pair] = life_pairs.get(pair, 0) + 1
    top_life_confusions = sorted(life_pairs.items(), key=lambda x: x[1], reverse=True)[:8]

    summary = {
        "holdout_count": int(len(y_test)),
        "error_counts": {
            "full_feature_errors": int(full_err.sum()),
            "lifestyle_only_errors": int(life_err.sum()),
            "bmi_baseline_errors": int(bmi_err.sum()),
        },
        "full_vs_lifestyle_comparison": {
            "both_wrong": both_wrong,
            "full_correct_lifestyle_wrong": only_life_wrong,
            "full_wrong_lifestyle_correct": only_full_wrong,
        },
        "top_lifestyle_confusion_pairs": [{"pair": k, "count": v} for k, v in top_life_confusions],
        "full_feature_misclassified_samples": misclassified_samples,
        "reports": {
            "full_feature": classification_report(y_test, full_pred, output_dict=True),
            "lifestyle_only": classification_report(y_test, life_pred, output_dict=True),
            "bmi_baseline": classification_report(y_test, bmi_pred, output_dict=True),
        },
    }
    (OUT_DIR / "error_analysis_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(
        f"Error Analysis Complete | Full errors={int(full_err.sum())}/{len(y_test)}, "
        f"Lifestyle errors={int(life_err.sum())}/{len(y_test)}, BMI errors={int(bmi_err.sum())}/{len(y_test)}"
    )


if __name__ == "__main__":
    main()
