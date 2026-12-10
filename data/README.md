# Obesity Level Prediction using Machine Learning

An end-to-end machine learning classification project that predicts obesity levels using demographic, lifestyle, dietary, and physical activity features.

## Project Overview

The objective is to build and compare multiple supervised machine learning classification models to predict one of seven obesity categories.

## Dataset

- Source: UCI Machine Learning Repository
- Dataset: Estimation of Obesity Levels Based on Eating Habits and Physical Condition
- Records: 2,111
- Input features: 16
- Target classes: 7

## Models Implemented

- Logistic Regression
- K-Nearest Neighbors (KNN)
- Decision Tree
- Random Forest
- Hyperparameter tuning using GridSearchCV

## Additional Experiments

- Exploratory Data Analysis
- Feature Importance Analysis
- Permutation Feature Importance
- Feature Ablation Study
- BMI Feature Engineering
- BMI-only Decision Tree experiment
- 5-Fold Stratified Cross-Validation

## Tech Stack

Python, Pandas, NumPy, Matplotlib, Seaborn, Scikit-learn, Google Colab.

## Repository Structure

- `notebooks/` — Complete analysis and model development
- `data/` — Dataset source and instructions
- `models/` — Saved model information
- `images/` — Visualizations
- `src/` — Prediction script

## How to Run

1. Clone this repository.
2. Install dependencies using `pip install -r requirements.txt`.
3. Open `notebooks/obesity_prediction.ipynb` in Jupyter or Google Colab.
4. Execute the notebook cells sequentially.

## Important Note

BMI is derived from height and weight and is strongly related to obesity categories. The BMI-only experiment is exploratory and its high performance should not be interpreted as proof of independent real-world predictive ability.

This project is intended for educational purposes and is not a medical diagnostic tool.

## Author

Srashti Agarwal

GitHub: https://github.com/im-SRASHTIAGARWAL
