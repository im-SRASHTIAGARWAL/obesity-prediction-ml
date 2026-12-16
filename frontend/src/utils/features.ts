import type { ModelMode, V2FeaturesInput } from '../types/api';

export const DEFAULT_FEATURES: V2FeaturesInput = {
  Gender: 'Female',
  Age: 23,
  Height: 1.66,
  Weight: 59,
  family_history_with_overweight: 'no',
  FAVC: 'no',
  FCVC: 3.0,
  NCP: 3.0,
  CAEC: 'Sometimes',
  SMOKE: 'no',
  CH2O: 2.5,
  SCC: 'yes',
  FAF: 2.5,
  TUE: 0.5,
  CALC: 'no',
  MTRANS: 'Walking',
};

export const SAMPLE_PROFILES: Array<{ name: string; desc: string; data: V2FeaturesInput }> = [
  {
    name: 'Active Balanced',
    desc: 'Regular exercise, high vegetable & water intake',
    data: DEFAULT_FEATURES,
  },
  {
    name: 'Sedentary Desk',
    desc: 'Low physical activity, frequent high-calorie food',
    data: {
      Gender: 'Male',
      Age: 29,
      Height: 1.75,
      Weight: 98,
      family_history_with_overweight: 'yes',
      FAVC: 'yes',
      FCVC: 1.5,
      NCP: 3.0,
      CAEC: 'Frequently',
      SMOKE: 'no',
      CH2O: 1.5,
      SCC: 'no',
      FAF: 0.2,
      TUE: 1.8,
      CALC: 'Sometimes',
      MTRANS: 'Automobile',
    },
  },
  {
    name: 'Borderline Overweight',
    desc: 'Moderate habits, BMI near 26.5',
    data: {
      Gender: 'Female',
      Age: 26,
      Height: 1.64,
      Weight: 71.5,
      family_history_with_overweight: 'yes',
      FAVC: 'yes',
      FCVC: 2.0,
      NCP: 3.0,
      CAEC: 'Sometimes',
      SMOKE: 'no',
      CH2O: 2.0,
      SCC: 'no',
      FAF: 1.0,
      TUE: 1.0,
      CALC: 'Sometimes',
      MTRANS: 'Public_Transportation',
    },
  },
];

export const MODEL_MODE_DETAILS: Record<
  ModelMode,
  { title: string; subtitle: string; excludedNote: string }
> = {
  compare_all: {
    title: 'Compare All 3 Models',
    subtitle: 'Runs Full-Feature (16), Lifestyle-Only (14), and BMI-Only (1) side by side.',
    excludedNote:
      'All 16 inputs are collected. Lifestyle-Only excludes Height and Weight; BMI-Only uses only BMI = Weight / Height².',
  },
  full_feature: {
    title: 'Full-Feature GradientBoosting',
    subtitle: 'Uses all 16 biometric, dietary, and lifestyle features.',
    excludedNote: 'No features excluded (uses all 16 features).',
  },
  lifestyle_only: {
    title: 'Lifestyle-Only RandomForest',
    subtitle: 'Uses 14 eating, activity, and demographic features.',
    excludedNote: 'Height and Weight are excluded from model inference (BMI is still computed separately for reference).',
  },
  bmi_baseline: {
    title: 'BMI-Only DecisionTree Baseline',
    subtitle: 'Diagnostic baseline using only BMI = Weight / Height².',
    excludedNote: 'All 14 lifestyle and demographic features are excluded; only Height and Weight (via BMI) are used.',
  },
};

export const FEATURE_TOOLTIPS: Record<keyof V2FeaturesInput, string> = {
  Gender: 'Biological sex recorded in the UCI dataset (Male or Female).',
  Age: 'Age in years (valid range: 10–100).',
  Height: 'Height in meters (valid range: 1.00–2.50 m). Excluded by Lifestyle-Only model.',
  Weight: 'Weight in kilograms (valid range: 20–300 kg). Excluded by Lifestyle-Only model.',
  family_history_with_overweight: 'Whether a close family member has experienced overweight.',
  FAVC: 'Frequent consumption of high-caloric food (yes/no).',
  FCVC: 'Frequency of vegetable consumption on dataset scale 1 (Never) to 3 (Always).',
  NCP: 'Number of main meals per day (1–6).',
  CAEC: 'Consumption of food between meals (no, Sometimes, Frequently, Always).',
  SMOKE: 'Whether the individual smokes tobacco (yes/no).',
  CH2O: 'Daily water consumption on dataset scale 1 (<1L) to 3 (>2L).',
  SCC: 'Whether daily calorie consumption is monitored (yes/no).',
  FAF: 'Physical activity frequency on dataset scale 0 (None) to 3 (4–5+ days/week).',
  TUE: 'Time using technological devices on dataset scale 0 (0–2h) to 2 (5h+).',
  CALC: 'Alcohol consumption frequency (no, Sometimes, Frequently, Always).',
  MTRANS: 'Primary mode of daily transportation.',
};

export function validateFeatures(f: V2FeaturesInput): Record<string, string> {
  const errs: Record<string, string> = {};
  if (!Number.isFinite(f.Age) || f.Age < 10 || f.Age > 100) errs.Age = 'Age must be between 10 and 100 years.';
  if (!Number.isFinite(f.Height) || f.Height < 1.0 || f.Height > 2.5) errs.Height = 'Height must be between 1.00 and 2.50 m.';
  if (!Number.isFinite(f.Weight) || f.Weight < 20 || f.Weight > 300) errs.Weight = 'Weight must be between 20 and 300 kg.';
  if (!Number.isFinite(f.FCVC) || f.FCVC < 1 || f.FCVC > 3) errs.FCVC = 'FCVC must be between 1 and 3.';
  if (!Number.isFinite(f.NCP) || f.NCP < 1 || f.NCP > 6) errs.NCP = 'NCP must be between 1 and 6.';
  if (!Number.isFinite(f.CH2O) || f.CH2O < 1 || f.CH2O > 3) errs.CH2O = 'CH2O must be between 1 and 3.';
  if (!Number.isFinite(f.FAF) || f.FAF < 0 || f.FAF > 3) errs.FAF = 'FAF must be between 0 and 3.';
  if (!Number.isFinite(f.TUE) || f.TUE < 0 || f.TUE > 2) errs.TUE = 'TUE must be between 0 and 2.';
  return errs;
}

export function computeBmi(height: number, weight: number): number | null {
  if (!Number.isFinite(height) || !Number.isFinite(weight) || height <= 0 || weight <= 0) return null;
  return Number((weight / (height * height)).toFixed(2));
}
