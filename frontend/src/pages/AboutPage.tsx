import React from 'react';
import { AlertBanner, Badge, Card } from '../components/ui';

const CATEGORIES = [
  { name: 'Insufficient Weight', group: 'Not Obese' },
  { name: 'Normal Weight', group: 'Not Obese' },
  { name: 'Overweight Level I', group: 'Not Obese' },
  { name: 'Overweight Level II', group: 'Not Obese' },
  { name: 'Obesity Type I', group: 'Obese' },
  { name: 'Obesity Type II', group: 'Obese' },
  { name: 'Obesity Type III', group: 'Obese' },
];

export const AboutPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <AlertBanner variant="warning" title="Educational & Non-Clinical Disclaimer">
        ObesitySense AI V2.0 is an academic and educational machine learning
        platform. It is not a medical device, does not provide clinical
        diagnoses, and should not be used to make healthcare or treatment
        decisions.
      </AlertBanner>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card
          title="Dataset Source (UCI #544)"
          subtitle="Estimation of Obesity Levels Based on Eating Habits and Physical Condition"
        >
          <p className="text-sm text-slate-600 leading-relaxed">
            The underlying dataset originates from the UCI Machine Learning
            Repository (Dataset ID 544), containing 2,111 raw records across 16
            input attributes and 7 target categories. Prior to V2.0 model
            training, 24 exact duplicate rows were removed, leaving 2,087 unique
            records split into 1,669 training and 418 holdout samples using a
            stratified 80/20 split. Note that portions of the original UCI dataset
            were synthetically augmented via SMOTE by the dataset authors.
          </p>
        </Card>

        <Card
          title="Seven Classification Categories"
          subtitle="Target variable: NObeyesdad"
        >
          <div className="space-y-2">
            {CATEGORIES.map((c) => (
              <div
                key={c.name}
                className="flex items-center justify-between text-sm py-1 border-b border-slate-100 last:border-0"
              >
                <span className="font-medium text-slate-800">{c.name}</span>
                <Badge
                  variant={c.group === 'Obese' ? 'amber' : 'neutral'}
                >
                  {c.group}
                </Badge>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-500 mt-3">
            The binary Obese / Not Obese label is an application-level grouping of
            the 7-class output, not a separately trained binary classifier.
          </p>
        </Card>

        <Card
          title="Three-Model V2.0 Architecture"
          subtitle="Independent scikit-learn pipelines"
        >
          <ul className="text-sm text-slate-600 space-y-2 list-disc pl-5">
            <li>
              <strong>Full-Feature Pipeline:</strong> GradientBoostingClassifier
              using all 16 demographic, dietary, lifestyle, and anthropometric
              features.
            </li>
            <li>
              <strong>Lifestyle-Only Pipeline:</strong> RandomForestClassifier
              using 14 features (Height and Weight excluded) to isolate
              behavioral and family-history signal.
            </li>
            <li>
              <strong>BMI-Only Baseline:</strong> DecisionTreeClassifier using
              only computed BMI (Weight / Height²).
            </li>
          </ul>
        </Card>

        <Card
          title="Explainable AI Methodology"
          subtitle="Model-specific SHAP attributions"
        >
          <p className="text-sm text-slate-600 leading-relaxed">
            Global and local explanations are computed using SHAP
            (PermutationExplainer on the multiclass Full-Feature model and
            TreeExplainer on the Lifestyle-Only and BMI-Only tree models).
            SHAP attributions quantify how each input shifts a model&apos;s
            predicted class score relative to its training background; they
            reflect statistical correlations in the dataset, not causal health
            effects.
          </p>
        </Card>

        <Card
          title="Limitations of BMI-Based Classification"
          subtitle="Why context matters"
        >
          <p className="text-sm text-slate-600 leading-relaxed">
            Body Mass Index (BMI) is a simple weight-to-height ratio that does
            not distinguish lean muscle mass from adipose tissue, nor does it
            account for fat distribution, age-related body composition changes,
            or clinical biomarkers. Furthermore, because the dataset labels
            strongly align with BMI thresholds, models with Height and Weight
            show high accuracy partly due to this mathematical relationship.
          </p>
        </Card>

        <Card
          title="Privacy & Data Handling Principles"
          subtitle="Stateless V2.0 inference"
        >
          <p className="text-sm text-slate-600 leading-relaxed">
            Assessment inputs entered in this workspace remain in React
            in-memory state during your session and are sent to the FastAPI
            backend solely for synchronous prediction, SHAP explanation, or
            What-If simulation. No personal health inputs are persisted to
            localStorage or external databases in this release.
          </p>
        </Card>
      </div>
    </div>
  );
};
