"""
Generates reproducible V2.0 SHAP artifacts under models/v2/:
- shap_background.json: 35 stratified training rows (used for fast deterministic PermutationExplainer)
- global_shap.json: Global Mean |SHAP| feature importance for all 3 V2.0 models
"""

from __future__ import annotations

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import shap
from sklearn.model_selection import train_test_split

BASE_DIR = Path(__file__).resolve().parents[2]
DATA_PATH = BASE_DIR / "data" / "obesity_dataset.csv"
V2_MODELS_DIR = BASE_DIR / "models" / "v2"

FULL_COLS = [
    "Age", "Height", "Weight", "FCVC", "NCP", "CH2O", "FAF", "TUE",
    "Gender", "family_history_with_overweight", "FAVC", "CAEC", "SMOKE", "SCC", "CALC", "MTRANS",
]
LIFE_COLS = [c for c in FULL_COLS if c not in ("Height", "Weight")]
CAT_COLS = ["Gender", "family_history_with_overweight", "FAVC", "CAEC", "SMOKE", "SCC", "CALC", "MTRANS"]


def main() -> None:
    df = pd.read_csv(DATA_PATH).drop_duplicates().reset_index(drop=True)
    X = df.drop(columns=["NObeyesdad"])
    y = df["NObeyesdad"]
    X_train, X_test, y_train, _ = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)

    # 35-row stratified background sample from X_train ONLY (5 per class)
    _, X_bg, _, _ = train_test_split(X_train, y_train, test_size=35, random_state=42, stratify=y_train)
    X_bg = X_bg[FULL_COLS].reset_index(drop=True)
    (V2_MODELS_DIR / "shap_background.json").write_text(
        json.dumps(X_bg.to_dict(orient="records"), indent=2), encoding="utf-8"
    )

    full_pipe = joblib.load(V2_MODELS_DIR / "full_feature_model.pkl")
    life_pipe = joblib.load(V2_MODELS_DIR / "lifestyle_only_model.pkl")
    bmi_tree = joblib.load(V2_MODELS_DIR / "bmi_baseline_model.pkl")

    # 1. Full-feature GradientBoosting (PermutationExplainer on preprocessed X_bg / 40 holdout rows)
    pre_f = full_pipe.named_steps["preprocessor"]
    clf_f = full_pipe.named_steps["classifier"]
    bg_f = pre_f.transform(X_bg)
    ev_f = pre_f.transform(X_test[FULL_COLS].iloc[:40])
    if hasattr(bg_f, "toarray"):
        bg_f = bg_f.toarray()
    if hasattr(ev_f, "toarray"):
        ev_f = ev_f.toarray()
    enc_f = pre_f.get_feature_names_out()
    sv_f = shap.PermutationExplainer(clf_f.predict_proba, bg_f, seed=42)(ev_f, max_evals=64).values
    mean_f = np.mean(np.abs(sv_f), axis=(0, 2))
    imp_f: dict[str, float] = {c: 0.0 for c in FULL_COLS}
    for j, name in enumerate(enc_f):
        clean = name.replace("num__", "").replace("cat__", "")
        base = next((c for c in CAT_COLS if clean.startswith(c + "_")), clean)
        imp_f[base] += float(mean_f[j])

    # 2. Lifestyle-only RandomForest (TreeExplainer on all 418 holdout rows)
    pre_l = life_pipe.named_steps["preprocessor"]
    clf_l = life_pipe.named_steps["classifier"]
    ev_l = pre_l.transform(X_test[LIFE_COLS])
    if hasattr(ev_l, "toarray"):
        ev_l = ev_l.toarray()
    enc_l = pre_l.get_feature_names_out()
    sv_l = shap.TreeExplainer(clf_l).shap_values(ev_l)
    stacked_l = np.stack(sv_l, axis=-1) if isinstance(sv_l, list) else np.asarray(sv_l)
    mean_l = np.mean(np.abs(stacked_l), axis=(0, 2))
    imp_l: dict[str, float] = {c: 0.0 for c in LIFE_COLS}
    for j, name in enumerate(enc_l):
        clean = name.replace("num__", "").replace("cat__", "")
        base = next((c for c in CAT_COLS if clean.startswith(c + "_")), clean)
        imp_l[base] += float(mean_l[j])

    # 3. BMI-only DecisionTree (TreeExplainer on all 418 holdout rows)
    X_test_bmi = pd.DataFrame({"BMI": X_test["Weight"] / (X_test["Height"] ** 2)})
    sv_b = shap.TreeExplainer(bmi_tree).shap_values(X_test_bmi.values)
    stacked_b = np.stack(sv_b, axis=-1) if isinstance(sv_b, list) else np.asarray(sv_b)
    imp_b = {"BMI": float(np.mean(np.abs(stacked_b)))}

    def _format_ranked(d: dict[str, float]) -> list[dict]:
        return [
            {"feature": k, "mean_abs_shap": round(v, 5)}
            for k, v in sorted(d.items(), key=lambda x: x[1], reverse=True)
        ]

    payload = {
        "note": "SHAP values quantify statistical model feature attributions, NOT causal or clinical effects.",
        "models": {
            "full_feature": {
                "method": "PermutationExplainer (35-row stratified training background)",
                "feature_order": FULL_COLS,
                "ranked_importance": _format_ranked(imp_f),
            },
            "lifestyle_only": {
                "method": "TreeExplainer",
                "feature_order": LIFE_COLS,
                "ranked_importance": _format_ranked(imp_l),
            },
            "bmi_baseline": {
                "method": "TreeExplainer",
                "feature_order": ["BMI"],
                "ranked_importance": _format_ranked(imp_b),
            },
        },
    }
    (V2_MODELS_DIR / "global_shap.json").write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print("Saved shap_background.json and global_shap.json successfully.")


if __name__ == "__main__":
    main()
