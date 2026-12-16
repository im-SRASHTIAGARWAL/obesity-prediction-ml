export type ModelId = 'full_feature' | 'lifestyle_only' | 'bmi_baseline';
export type ModelMode = ModelId | 'compare_all';

export interface V2HealthResponse {
  status: 'ok' | 'degraded' | 'unavailable';
  app_env: string;
  models_available: Record<string, boolean>;
  metadata_loaded: boolean;
  metadata_error: string | null;
  database_available?: boolean;
}

export interface V2ModelInfo {
  model_id: ModelId;
  display_name: string;
  filename: string;
  available: boolean;
  error: string | null;
  feature_count: number;
  feature_order: string[];
  expected_classes: string[];
  selected_model: string | null;
  holdout_metrics: {
    accuracy_percent?: number;
    macro_f1?: number;
    raw_log_loss?: number;
    raw_brier_score?: number;
    calibrated_sigmoid_log_loss?: number;
    calibrated_sigmoid_brier_score?: number;
  };
}

export interface V2ModelsResponse {
  models_dir_name: string;
  dataset_info: {
    raw_rows?: number;
    duplicates_removed?: number;
    deduplicated_rows?: number;
    train_rows?: number;
    holdout_rows?: number;
    split_strategy?: string;
  };
  metadata_error: string | null;
  models: V2ModelInfo[];
}

export interface V2FeaturesInput {
  Gender: 'Male' | 'Female';
  Age: number;
  Height: number;
  Weight: number;
  family_history_with_overweight: 'yes' | 'no';
  FAVC: 'yes' | 'no';
  FCVC: number;
  NCP: number;
  CAEC: 'no' | 'Sometimes' | 'Frequently' | 'Always';
  SMOKE: 'yes' | 'no';
  CH2O: number;
  SCC: 'yes' | 'no';
  FAF: number;
  TUE: number;
  CALC: 'no' | 'Sometimes' | 'Frequently' | 'Always';
  MTRANS: 'Public_Transportation' | 'Automobile' | 'Walking' | 'Motorbike' | 'Bike';
}

export interface V2ClassScore {
  category: string;
  label: string;
  score: number;
  is_obese_group: boolean;
}

export interface V2SingleModelPrediction {
  model_id: ModelId;
  display_name: string;
  algorithm: string | null;
  status: 'ok' | 'unavailable' | 'error';
  error: string | null;
  predicted_class: string | null;
  predicted_label: string | null;
  binary_grouping: 'Obese' | 'Not Obese' | null;
  top_class_score: number | null;
  is_uncalibrated: boolean;
  score_note: string;
  class_scores: V2ClassScore[];
}

export interface V2ComparisonSummary {
  all_available_agree: boolean;
  available_model_count: number;
  unavailable_models: string[];
  predicted_classes_by_model: Record<string, string>;
  comparison_note: string;
}

export interface V2PredictResponse {
  model_mode: ModelMode;
  bmi: number;
  bmi_reference_band: string;
  predictions: V2SingleModelPrediction[];
  comparison: V2ComparisonSummary | null;
  saved_record_id?: string | null;
  disclaimer: string;
}

export interface V2FeatureContribution {
  feature: string;
  label: string;
  value: string;
  shap_value: number;
  direction: 'increases_score' | 'decreases_score' | 'neutral';
}

export interface V2ExplainResponse {
  model_id: ModelId;
  display_name: string;
  explanation_method: string;
  predicted_class: string;
  predicted_label: string;
  top_class_score: number;
  feature_order: string[];
  contributions: V2FeatureContribution[];
  limitations: string;
}

export interface V2GlobalShapModel {
  method: string;
  feature_order: string[];
  ranked_importance: Array<{ feature: string; mean_abs_shap: number }>;
}

export interface V2GlobalShapResponse {
  note: string;
  models: Record<ModelId, V2GlobalShapModel>;
}

export interface V2ChangedField {
  field: string;
  label: string;
  original_value: unknown;
  modified_value: unknown;
}

export interface V2ModelSimulationDiff {
  model_id: ModelId;
  display_name: string;
  status: 'ok' | 'unavailable' | 'error';
  error: string | null;
  baseline_class: string | null;
  simulated_class: string | null;
  class_changed: boolean | null;
  baseline_top_score: number | null;
  simulated_top_score: number | null;
  class_score_deltas: Record<string, number>;
}

export interface V2SimulateResponse {
  model_mode: ModelMode;
  changed_fields: V2ChangedField[];
  baseline_bmi: number;
  simulated_bmi: number;
  baseline_predictions: V2SingleModelPrediction[];
  simulated_predictions: V2SingleModelPrediction[];
  model_diffs: V2ModelSimulationDiff[];
  simulation_disclaimer: string;
}

export interface V2HistoryModelSummary {
  model_id: string;
  display_name: string;
  predicted_class: string | null;
  predicted_label: string | null;
  binary_grouping: 'Obese' | 'Not Obese' | null;
  top_class_score: number | null;
}

export interface V2HistorySaveRequest {
  consent_accepted: boolean;
  save_to_history: boolean;
  model_mode: ModelMode;
  predicted_class: string;
  predicted_label: string;
  binary_grouping: 'Obese' | 'Not Obese';
  top_class_score: number | null;
  bmi: number;
  explanation_summary?: string | null;
  predictions: V2HistoryModelSummary[];
}

export interface V2HistoryRecord {
  id: string;
  created_at: string;
  model_mode: string;
  predicted_class: string;
  predicted_label: string;
  binary_grouping: string;
  top_class_score: number | null;
  bmi: number;
  consent_accepted: boolean;
  explanation_summary: string | null;
  predictions: V2HistoryModelSummary[];
}

export interface V2HistoryListResponse {
  total_count: number;
  retention_days: number;
  privacy_note: string;
  records: V2HistoryRecord[];
}

export interface V2HistoryDeleteResponse {
  deleted: boolean;
  id: string;
}

export interface V2HistoryClearResponse {
  deleted_count: number;
}
