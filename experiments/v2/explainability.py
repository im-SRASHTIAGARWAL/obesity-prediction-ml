"""
ObesitySense AI V2.0 — Phase 3: SHAP Explainability & BMI Decision Tree Rules

Generates under experiments/v2/outputs/:
- shap_full_global_importance.png
- shap_lifestyle_global_importance.png
- shap_comparison_top_features.png
- shap_explainability_summary.json (global + local explanations)
- bmi_decision_tree.png
- bmi_tree_rules.txt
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
import shap
from sklearn.model_selection import train_test_split
from sklearn.tree import export_text, plot_tree

BASE_DIR = Path(__file__).resolve().parents[2]
DATA_PATH = BASE_DIR / "data" / "obesity_dataset.csv"
V2_MODELS_DIR = BASE_DIR / "models" / "v2"
OUT_DIR = BASE_DIR / "experiments" / "v2" / "outputs"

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


def group_encoded_shap(
    shap_vals_2d: np.ndarray, encoded_names: np.ndarray, cat_cols: list[str]
) -> dict[str, np.ndarray]:
    """Sum encoded one-hot SHAP columns back to original feature names."""
    grouped: dict[str, np.ndarray] = {}
    for j, raw_name in enumerate(encoded_names):
        clean = raw_name.replace("num__", "").replace("cat__", "")
        base = next((c for c in cat_cols if clean.startswith(c + "_")), clean)
        if base not in grouped:
            grouped[base] = np.zeros(shap_vals_2d.shape[0], dtype=float)
        grouped[base] += shap_vals_2d[:, j]
    return grouped


def compute_rf_tree_shap(pipe, X_eval: pd.DataFrame, cat_cols: list[str]) -> tuple[dict[str, float], list[dict]]:
    pre = pipe.named_steps["preprocessor"]
    clf = pipe.named_steps["classifier"]
    X_enc = pre.transform(X_eval)
    if hasattr(X_enc, "toarray"):
        X_enc = X_enc.toarray()
    enc_names = pre.get_feature_names_out()

    explainer = shap.TreeExplainer(clf)
    shap_values = explainer.shap_values(X_enc)

    # shap_values may be (n_samples, n_features, n_classes) or list of (n_samples, n_features)
    preds = pipe.predict(X_eval)
    classes = list(pipe.classes_)

    if isinstance(shap_values, list):
        # list of n_classes arrays of shape (n_samples, n_features)
        stacked = np.stack(shap_values, axis=-1)
    else:
        stacked = np.asarray(shap_values)

    # Mean |SHAP| across all classes & samples per original feature
    mean_abs_per_enc = np.mean(np.abs(stacked), axis=(0, 2))
    global_imp: dict[str, float] = {}
    for j, raw_name in enumerate(enc_names):
        clean = raw_name.replace("num__", "").replace("cat__", "")
        base = next((c for c in cat_cols if clean.startswith(c + "_")), clean)
        global_imp[base] = global_imp.get(base, 0.0) + float(mean_abs_per_enc[j])

    # Local explanations for first 3 holdout samples (for predicted class)
    local_exps = []
    for i in range(min(3, len(X_eval))):
        pred_cls = preds[i]
        cls_idx = classes.index(pred_cls)
        row_shap = stacked[i : i + 1, :, cls_idx]
        grouped = group_encoded_shap(row_shap, enc_names, cat_cols)
        contribs = sorted(
            [{"feature": k, "value": str(X_eval.iloc[i][k]), "shap_value": round(float(v[0]), 4)} for k, v in grouped.items()],
            key=lambda x: abs(x["shap_value"]),
            reverse=True,
        )[:6]
        local_exps.append({"sample_index": int(i), "predicted_class": pred_cls, "top_contributions": contribs})

    return global_imp, local_exps


def compute_gb_permutation_shap(
    pipe, X_bg: pd.DataFrame, X_eval: pd.DataFrame, cat_cols: list[str]
) -> tuple[dict[str, float], list[dict]]:
    """Model-agnostic SHAP PermutationExplainer on preprocessed matrix for multiclass GradientBoosting."""
    pre = pipe.named_steps["preprocessor"]
    clf = pipe.named_steps["classifier"]
    X_bg_enc = pre.transform(X_bg)
    X_eval_enc = pre.transform(X_eval)
    if hasattr(X_bg_enc, "toarray"):
        X_bg_enc = X_bg_enc.toarray()
    if hasattr(X_eval_enc, "toarray"):
        X_eval_enc = X_eval_enc.toarray()
    enc_names = pre.get_feature_names_out()

    explainer = shap.PermutationExplainer(clf.predict_proba, X_bg_enc)
    sv = explainer(X_eval_enc, max_evals=100)
    vals = sv.values  # (n_samples, n_encoded_features, n_classes)

    mean_abs_per_enc = np.mean(np.abs(vals), axis=(0, 2))
    global_imp: dict[str, float] = {}
    for j, raw_name in enumerate(enc_names):
        clean = raw_name.replace("num__", "").replace("cat__", "")
        base = next((c for c in cat_cols if clean.startswith(c + "_")), clean)
        global_imp[base] = global_imp.get(base, 0.0) + float(mean_abs_per_enc[j])

    preds = pipe.predict(X_eval)
    classes = list(pipe.classes_)
    local_exps = []
    for i in range(min(3, len(X_eval))):
        pred_cls = preds[i]
        cls_idx = classes.index(pred_cls)
        row_shap = vals[i : i + 1, :, cls_idx]
        grouped = group_encoded_shap(row_shap, enc_names, cat_cols)
        contribs = sorted(
            [{"feature": k, "value": str(X_eval.iloc[i][k]), "shap_value": round(float(v[0]), 4)} for k, v in grouped.items()],
            key=lambda x: abs(x["shap_value"]),
            reverse=True,
        )[:6]
        local_exps.append({"sample_index": int(i), "predicted_class": pred_cls, "top_contributions": contribs})

    return global_imp, local_exps


def save_bar_plot(imp_dict: dict[str, float], title: str, out_path: Path, color: str) -> None:
    items = sorted(imp_dict.items(), key=lambda x: x[1])
    labels = [k for k, _ in items]
    vals = [v for _, v in items]

    plt.figure(figsize=(9, 6))
    plt.barh(labels, vals, color=color)
    plt.xlabel("Mean |SHAP| Value (Average Impact on Predicted Class Probability)")
    plt.title(title)
    plt.tight_layout()
    plt.savefig(out_path, dpi=150, bbox_inches="tight")
    plt.close()


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    df = pd.read_csv(DATA_PATH).drop_duplicates().reset_index(drop=True)
    X = df.drop(columns=["NObeyesdad"])
    y = df["NObeyesdad"]
    X_train, X_test, _, _ = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)

    full_pipe = joblib.load(V2_MODELS_DIR / "full_feature_model.pkl")
    life_pipe = joblib.load(V2_MODELS_DIR / "lifestyle_only_model.pkl")
    bmi_tree = joblib.load(V2_MODELS_DIR / "bmi_baseline_model.pkl")

    full_cols = ALL_NUM_COLS + ALL_CAT_COLS
    life_cols = LIFESTYLE_NUM_COLS + ALL_CAT_COLS

    # 1. SHAP for Lifestyle-Only RandomForest (TreeExplainer on all 418 holdout rows)
    print("Computing TreeExplainer SHAP for Lifestyle-Only RandomForest...")
    life_global, life_local = compute_rf_tree_shap(life_pipe, X_test[life_cols], ALL_CAT_COLS)
    save_bar_plot(
        life_global,
        "Lifestyle-Only RandomForest — Global SHAP Importance",
        OUT_DIR / "shap_lifestyle_global_importance.png",
        "#0d9488",
    )

    # 2. SHAP for Full-Feature GradientBoosting (PermutationExplainer on 40-row stratified background & 60 holdout rows)
    print("Computing PermutationExplainer SHAP for Full-Feature GradientBoosting...")
    X_bg = X_train[full_cols].sample(n=40, random_state=42)
    X_eval_full = X_test[full_cols].iloc[:60]
    full_global, full_local = compute_gb_permutation_shap(full_pipe, X_bg, X_eval_full, ALL_CAT_COLS)
    save_bar_plot(
        full_global,
        "Full-Feature GradientBoosting — Global SHAP Importance",
        OUT_DIR / "shap_full_global_importance.png",
        "#0284c7",
    )

    # 3. Side-by-side comparison plot of Top Features (normalized share %)
    full_tot = sum(full_global.values()) or 1.0
    life_tot = sum(life_global.values()) or 1.0
    shared_feats = sorted(
        list(set(full_global.keys()) | set(life_global.keys())),
        key=lambda f: max(full_global.get(f, 0) / full_tot, life_global.get(f, 0) / life_tot),
    )
    y_pos = np.arange(len(shared_feats))
    plt.figure(figsize=(10, 7))
    plt.barh(y_pos - 0.2, [full_global.get(f, 0) / full_tot * 100 for f in shared_feats], height=0.38, label="Full-Feature GB", color="#0284c7")
    plt.barh(y_pos + 0.2, [life_global.get(f, 0) / life_tot * 100 for f in shared_feats], height=0.38, label="Lifestyle-Only RF", color="#0d9488")
    plt.yticks(y_pos, shared_feats)
    plt.xlabel("Normalized Mean |SHAP| Share (%)")
    plt.title("Feature Contribution Comparison: Full-Feature vs Lifestyle-Only")
    plt.legend()
    plt.tight_layout()
    plt.savefig(OUT_DIR / "shap_comparison_top_features.png", dpi=150, bbox_inches="tight")
    plt.close()

    # 4. BMI-Only Decision Tree visualization & rules
    plt.figure(figsize=(20, 10))
    plot_tree(
        bmi_tree,
        feature_names=["BMI"],
        class_names=bmi_tree.classes_,
        filled=True,
        rounded=True,
        max_depth=3,
        fontsize=9,
    )
    plt.title("BMI-Only Decision Tree (Top 3 Levels)")
    plt.tight_layout()
    plt.savefig(OUT_DIR / "bmi_decision_tree.png", dpi=150, bbox_inches="tight")
    plt.close()

    rules_txt = export_text(bmi_tree, feature_names=["BMI"])
    (OUT_DIR / "bmi_tree_rules.txt").write_text(rules_txt, encoding="utf-8")

    summary = {
        "note": "SHAP feature contributions reflect statistical model attributions, NOT causal effects.",
        "full_feature_global_shap": {
            k: round(v, 5) for k, v in sorted(full_global.items(), key=lambda x: x[1], reverse=True)
        },
        "lifestyle_only_global_shap": {
            k: round(v, 5) for k, v in sorted(life_global.items(), key=lambda x: x[1], reverse=True)
        },
        "full_feature_local_examples": full_local,
        "lifestyle_only_local_examples": life_local,
    }
    (OUT_DIR / "shap_explainability_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print("Explainability outputs saved to", OUT_DIR)


if __name__ == "__main__":
    main()
