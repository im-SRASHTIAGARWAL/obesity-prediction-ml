"""
Generates models/model_metadata.json from the existing saved model
models/obesity_random_forest.pkl without retraining or modifying it.
"""

import json
import os
import joblib
import pandas as pd
from sklearn.metrics import accuracy_score, classification_report, f1_score
from sklearn.model_selection import train_test_split

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_PATH = os.path.join(BASE_DIR, "data", "obesity_dataset.csv")
MODEL_PATH = os.path.join(BASE_DIR, "models", "obesity_random_forest.pkl")
META_PATH = os.path.join(BASE_DIR, "models", "model_metadata.json")

FEATURE_ORDER = [
    "Gender",
    "Age",
    "Height",
    "Weight",
    "family_history_with_overweight",
    "FAVC",
    "FCVC",
    "NCP",
    "CAEC",
    "SMOKE",
    "CH2O",
    "SCC",
    "FAF",
    "TUE",
    "CALC",
    "MTRANS",
]


def main() -> None:
    model = joblib.load(MODEL_PATH)
    df = pd.read_csv(DATA_PATH)
    X = df[FEATURE_ORDER]
    y = df["NObeyesdad"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )
    y_pred = model.predict(X_test)
    acc = float(accuracy_score(y_test, y_pred))
    macro_f1 = float(f1_score(y_test, y_pred, average="macro"))
    report = classification_report(y_test, y_pred, output_dict=True)

    rf_clf = model.named_steps["classifier"]
    raw_names = model.named_steps["preprocessor"].get_feature_names_out()
    importances = rf_clf.feature_importances_
    top_features = sorted(
        [
            {
                "feature": name.replace("num__", "").replace("cat__", ""),
                "importance": round(float(imp), 4),
            }
            for name, imp in zip(raw_names, importances)
        ],
        key=lambda x: x["importance"],
        reverse=True,
    )[:12]

    class_counts = df["NObeyesdad"].value_counts().to_dict()
    bmi_series = df["Weight"] / (df["Height"] ** 2)
    df_bmi = df.assign(BMI=bmi_series)
    bmi_by_cat = (
        df_bmi.groupby("NObeyesdad")["BMI"]
        .agg(["count", "min", "mean", "max"])
        .round(2)
        .to_dict(orient="index")
    )

    metadata = {
        "primary_model": "Tuned Random Forest",
        "accuracy_percent": round(acc * 100, 2),
        "macro_f1": round(macro_f1, 4),
        "classes": model.classes_.tolist(),
        "feature_order": FEATURE_ORDER,
        "numerical_features": ["Age", "Height", "Weight", "FCVC", "NCP", "CH2O", "FAF", "TUE"],
        "categorical_features": [
            "Gender",
            "family_history_with_overweight",
            "FAVC",
            "CAEC",
            "SMOKE",
            "SCC",
            "CALC",
            "MTRANS",
        ],
        "dataset": {
            "name": "Estimation of Obesity Levels Based on Eating Habits and Physical Condition",
            "source": "UCI Machine Learning Repository (ID: 544)",
            "total_records": int(len(df)),
            "train_records": int(len(X_train)),
            "test_records": int(len(X_test)),
            "num_features": len(FEATURE_ORDER),
            "num_classes": int(df["NObeyesdad"].nunique()),
            "class_distribution": {k: int(v) for k, v in class_counts.items()},
            "bmi_by_category": bmi_by_cat,
        },
        "top_feature_importances": top_features,
        "classification_report": report,
        "notebook_model_comparison": [
            {"model": "BMI-only Decision Tree", "accuracy": 96.22, "note": "Exploratory experiment using only BMI"},
            {"model": "Tuned Random Forest", "accuracy": round(acc * 100, 2), "note": "Primary production model (all 16 features)"},
            {"model": "Baseline Random Forest", "accuracy": 93.62, "note": "Default 100 trees"},
            {"model": "Tuned Decision Tree", "accuracy": 91.73, "note": "Single tree classifier"},
            {"model": "Logistic Regression", "accuracy": 87.47, "note": "Linear baseline"},
            {"model": "Tuned KNN (K=3)", "accuracy": 85.80, "note": "Distance-based classifier"},
        ],
    }

    with open(META_PATH, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)
    print(f"Refreshed metadata: accuracy={metadata['accuracy_percent']}%, macro_f1={metadata['macro_f1']}")


if __name__ == "__main__":
    main()
