# Obesity Prediction AI

An end-to-end **Machine Learning web application** that predicts an individual's obesity category across seven classes using personal, dietary, and physical activity features. Powered by a **Tuned Random Forest** pipeline (`scikit-learn 1.6.1`) trained on the UCI Obesity Dataset and served through a **FastAPI** backend with an interactive web UI.

> **Educational Disclaimer:** This application is an educational Machine Learning prediction tool, **not a medical diagnosis system**. Model class probabilities represent statistical pattern similarity from the training dataset and are not medically validated risk scores.

---

## Application Screenshots

> *Run the application locally and visit `http://127.0.0.1:8000` to explore all views:*
- **Home / Landing Page** — Healthcare-themed hero section, 3-step ML workflow, dataset summary, and model benchmark chart.
- **Health & Lifestyle Assessment Form** — 4-section interactive form (*Personal Details*, *Family History*, *Eating Habits*, *Physical Activity & Lifestyle*), parameter tooltips, sample profiles, and live BMI calculation.
- **Prediction Dashboard** — 7-class predicted category, application-level `Obese` / `Not Obese` grouping, separate BMI card with visual scale, 7-class `predict_proba()` distribution, and tailored educational insights.
- **Model & Dataset Insights** — Verified evaluation metrics, dataset class distribution, and top Random Forest feature importances.

---

## Features

- **Actual Trained ML Pipeline**: Integrates `models/obesity_random_forest.pkl` (`ColumnTransformer` + `RandomForestClassifier`, `n_estimators=200`, `random_state=42`) directly—no hardcoded or dummy predictions.
- **16 Validated Input Features**: Strict Pydantic schema validation preserving exact feature names, order, types, and categorical spellings.
- **Automatic BMI Calculation**: Computes Body Mass Index (`Weight / Height²`) live in the form and displays it separately on the dashboard.
- **7-Class + Application-Level Binary Grouping**: Outputs the original 7 obesity categories plus an application-level `Obese` / `Not Obese` grouping (`Obesity_Type_I`, `Obesity_Type_II`, `Obesity_Type_III` vs. the remaining 4 classes).
- **Full Probability Distribution**: Displays `predict_proba()` values across all seven classes with clear non-diagnostic labeling.
- **Educational Health Insights**: Generates lifestyle observations based on physical activity, vegetable intake, hydration, snacking, and commuting habits.

---

## Technology Stack

- **Machine Learning**: Python 3.10, `scikit-learn==1.6.1`, `pandas`, `numpy`, `joblib`, `ucimlrepo`
- **Backend API**: FastAPI, Uvicorn, Pydantic
- **Frontend**: HTML5, CSS3, Vanilla JavaScript (SPA served by FastAPI)

---

## Machine Learning Workflow

1. **Data Acquisition**: Loaded UCI Machine Learning Repository Dataset ID `544` (`2,111` records, `16` features, `7` target classes).
2. **Train/Test Split**: Stratified 80/20 split (`1,688` training / `423` testing, `random_state=42`).
3. **Preprocessing**: `ColumnTransformer` applying `OneHotEncoder(handle_unknown="ignore")` to the 8 categorical features and passing through the 8 numerical features.
4. **Model Selection & Tuning**: Compared Logistic Regression, KNN, Decision Tree, and Random Forest using 5-Fold Stratified Cross-Validation (Macro F1) and randomized/grid hyperparameter search.
5. **Serialization**: Saved the final tuned Random Forest pipeline (`models/obesity_random_forest.pkl`) via `joblib`.

---

## Dataset Information

- **Name**: *Estimation of Obesity Levels Based on Eating Habits and Physical Condition*
- **Source**: [UCI Machine Learning Repository (ID: 544)](https://archive.ics.uci.edu/dataset/544/)
- **Records**: 2,111 | **Input Features**: 16 | **Target Variable**: `NObeyesdad` (7 classes)

### All 16 Input Features

| # | Feature Name | Type | Description / Allowed Values |
|---|---|---|---|
| 1 | `Gender` | Categorical | `Male`, `Female` |
| 2 | `Age` | Numeric | Age in years |
| 3 | `Height` | Numeric | Height in meters |
| 4 | `Weight` | Numeric | Weight in kilograms |
| 5 | `family_history_with_overweight` | Categorical | `yes`, `no` |
| 6 | `FAVC` | Categorical | Frequent consumption of high-caloric food (`yes`, `no`) |
| 7 | `FCVC` | Numeric | Frequency of consumption of vegetables (scale `1–3`) |
| 8 | `NCP` | Numeric | Number of main meals (`1–4+`) |
| 9 | `CAEC` | Categorical | Consumption of food between meals (`no`, `Sometimes`, `Frequently`, `Always`) |
| 10 | `SMOKE` | Categorical | Smoking habit (`yes`, `no`) |
| 11 | `CH2O` | Numeric | Daily water consumption (scale `1–3`) |
| 12 | `SCC` | Categorical | Calories consumption monitoring (`yes`, `no`) |
| 13 | `FAF` | Numeric | Physical activity frequency (scale `0–3`) |
| 14 | `TUE` | Numeric | Time using technological devices (scale `0–2`) |
| 15 | `CALC` | Categorical | Alcohol consumption frequency (`no`, `Sometimes`, `Frequently`, `Always`) |
| 16 | `MTRANS` | Categorical | Primary transportation (`Public_Transportation`, `Automobile`, `Walking`, `Motorbike`, `Bike`) |

---

## Model Comparison & Verified Performance

Evaluated on the stratified 20% test split (`423` samples) in [notebooks/Obesity_Prediction.ipynb](notebooks/Obesity_Prediction.ipynb):

| Model | Test Accuracy | Notes |
|---|---|---|
| BMI-only Decision Tree | 96.22% | Exploratory experiment using only BMI |
| **Tuned Random Forest** | **94.09%** | **Primary production model (Macro F1: 0.9408, all 16 features)** |
| Baseline Random Forest | 93.62% | Default 100 trees |
| Tuned Decision Tree | 91.73% | Single tree classifier |
| Logistic Regression | 87.47% | Linear baseline |
| Tuned KNN (K=3) | 85.80% | Distance-based classifier |

---

## Project Architecture

```text
obesity-prediction-ml/
├── app/
│   ├── __init__.py
│   ├── main.py              # FastAPI app, endpoints (/api/health, /api/metadata, /api/predict), SPA serving
│   ├── schemas.py           # Pydantic request/response models for all 16 features
│   └── insights.py          # Educational health insights & BMI band helpers
├── static/
│   ├── index.html           # Application shell
│   ├── styles.css           # Responsive healthcare UI styling
│   └── app.js               # Multi-page SPA (Home, Assessment, Results Dashboard, Insights)
├── models/
│   ├── obesity_random_forest.pkl  # Saved Tuned Random Forest pipeline (scikit-learn 1.6.1)
│   └── model_metadata.json        # Verified metrics, class distribution & feature importances
├── scripts/
│   ├── refresh_metadata.py  # Regenerates model_metadata.json from the saved model
│   ├── verify_backend.py    # Backend & model inference verification
│   └── verify_http.py       # End-to-end HTTP server verification
├── data/
│   └── README.md            # Dataset documentation (UCI ID 544)
├── notebooks/
│   └── Obesity_Prediction.ipynb # Original EDA, training, tuning & evaluation notebook
├── requirements.txt         # Notebook dependencies
├── requirements-app.txt     # Web application runtime dependencies (scikit-learn==1.6.1)
├── Procfile                 # Deployment start command
└── .gitignore
```

---

## Installation & Running Locally

1. **Clone the repository**
   ```bash
   git clone https://github.com/im-SRASHTIAGARWAL/obesity-prediction-ml.git
   cd obesity-prediction-ml
   ```

2. **Create a virtual environment & install dependencies**
   ```bash
   python -m venv .venv
   # Windows:
   .venv\Scripts\activate
   # macOS/Linux:
   source .venv/bin/activate

   pip install -r requirements-app.txt
   ```

3. **Run the application**
   ```bash
   uvicorn app.main:app --host 127.0.0.1 --port 8000
   ```

4. **Open in your browser**
   Visit `http://127.0.0.1:8000`.

> **Deployment Note:** If deploying to a PaaS platform (e.g., Render, Railway, Heroku), set the build/install command to `pip install -r requirements-app.txt` (instead of `requirements.txt`, which is for the Jupyter notebook) and use the `Procfile` start command: `uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}`.

---

## Disclaimer

This project is intended solely for **educational and informational purposes**. It is not a medical device and must not be used for clinical diagnosis or treatment decisions.
