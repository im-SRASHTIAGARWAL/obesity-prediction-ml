"""
Rebuilds and verifies the tuned Random Forest pipeline from Obesity_Prediction.ipynb
and saves models/obesity_random_forest.pkl + models/model_metadata.json.
"""

import json
import os
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report, f1_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from ucimlrepo import fetch_ucirepo

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_PATH = os.path.join(BASE_DIR, "data", "obesity_dataset.csv")
MODEL_DIR = os.path.join(BASE_DIR, "models")
MODEL_PATH = os.path.join(MODEL_DIR, "obesity_random_forest.pkl")
META_PATH = os.path.join(MODEL_DIR, "model_metadata.json")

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


def load_dataset() -> pd.DataFrame:
    if os.path.exists(DATA_PATH):
        print(f"Loading cached dataset from {DATA_PATH}")
        return pd.read_csv(DATA_PATH)

    print("Fetching UCI Obesity dataset (id=544)...")
    obesity = fetch_ucirepo(id=544)
    X = obesity.data.features
    y = obesity.data.targets
    df = pd.concat([X, y], axis=1)
    os.makedirs(os.path.dirname(DATA_PATH), exist_ok=True)
    df.to_csv(DATA_PATH, index=False)
    print(f"Saved dataset to {DATA_PATH} with shape {df.shape}")
    return df


def main() -> None:
    df = load_dataset()
    X = df[FEATURE_ORDER]
    y = df["NObeyesdad"]

    categorical_cols = X.select_dtypes(include="object").columns.tolist()
    numerical_cols = X.select_dtypes(include=np.number).columns.tolist()

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    preprocessor = ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), numerical_cols),
            ("cat", OneHotEncoder(handle_unknown="ignore"), categorical_cols),
        ]
    )

    best_rf = Pipeline(
        steps=[
            ("preprocessor", preprocessor),
            (
                "classifier",
                RandomForestClassifier(
                    n_estimators=200,
                    max_depth=20,
                    min_samples_split=2,
                    min_samples_leaf=1,
                    random_state=42,
                    n_jobs=-1,
                ),
            ),
        ]
    )

    best_rf.fit(X_train, y_train)
    y_pred = best_rf.predict(X_test)

    acc = float(accuracy_score(y_test, y_pred))
    macro_f1 = float(f1_score(y_test, y_pred, average="macro"))
    report = classification_report(y_test, y_pred, output_dict=True)

    print(f"Tuned Random Forest Test Accuracy: {acc * 100:.2f}%")
    print(f"Tuned Random Forest Macro F1: {macro_f1:.4f}")

    os.makedirs(MODEL_DIR, exist_ok=True)
    joblib.dump(best_rf, MODEL_PATH)
    print(f"Saved model pipeline to {MODEL_PATH}")

    # Compute feature importances
    rf_clf = best_rf.named_steps["classifier"]
    raw_names = best_rf.named_steps["preprocessor"].get_feature_names_out()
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

    # Dataset statistics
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
        "classes": best_rf.classes_.tolist(),
        "feature_order": FEATURE_ORDER,
        "numerical_features": numerical_cols,
        "categorical_features": categorical_cols,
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
            {"model": "Baseline Random Forest", "accuracy": 94.09, "note": "Default 100 trees"},
            {"model": "Tuned Decision Tree", "accuracy": 91.49, "note": "Single tree classifier"},
            {"model": "Logistic Regression", "accuracy": 87.47, "note": "Linear baseline"},
            {"model": "Tuned KNN (K=3)", "accuracy": 85.82, "note": "Distance-based classifier"},
            {"model": "Baseline KNN (K=5)", "accuracy": 82.51, "note": "Initial KNN"},
        ],
    }

    with open(META_PATH, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)
    print(f"Saved model metadata to {META_PATH}")


if __name__ == "__main__":
    main()
