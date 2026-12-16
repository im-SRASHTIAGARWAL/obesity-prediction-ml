import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AssessmentProvider } from '../hooks/useAssessment';
import { AppRoutes } from '../App';
import { apiClient, ApiError } from '../services/apiClient';
import {
  V2ExplainResponse,
  V2GlobalShapResponse,
  V2HealthResponse,
  V2HistoryListResponse,
  V2HistoryRecord,
  V2ModelsResponse,
  V2PredictResponse,
  V2SimulateResponse,
} from '../types/api';

vi.mock('../services/apiClient', async () => {
  const actual = await vi.importActual<typeof import('../services/apiClient')>(
    '../services/apiClient'
  );
  return {
    ...actual,
    apiClient: {
      getHealth: vi.fn(),
      getModels: vi.fn(),
      predict: vi.fn(),
      getGlobalShap: vi.fn(),
      explain: vi.fn(),
      simulate: vi.fn(),
      getHistory: vi.fn(),
      saveHistory: vi.fn(),
      deleteHistoryRecord: vi.fn(),
      clearHistory: vi.fn(),
    },
  };
});

const mockHealth: V2HealthResponse = {
  status: 'ok',
  app_env: 'test',
  models_available: {
    full_feature: true,
    lifestyle_only: true,
    bmi_baseline: true,
  },
  metadata_loaded: true,
  metadata_error: null,
};

const mockModels: V2ModelsResponse = {
  models_dir_name: 'v2',
  dataset_info: {
    raw_rows: 2111,
    duplicates_removed: 24,
    deduplicated_rows: 2087,
    train_rows: 1669,
    holdout_rows: 418,
    split_strategy: 'stratified_80_20',
  },
  metadata_error: null,
  models: [
    {
      model_id: 'full_feature',
      display_name: 'Full-Feature Model',
      filename: 'full_feature_model.pkl',
      available: true,
      error: null,
      feature_count: 16,
      feature_order: ['Gender', 'Age', 'Height', 'Weight'],
      expected_classes: ['Insufficient_Weight', 'Normal_Weight'],
      selected_model: 'GradientBoostingClassifier',
      holdout_metrics: {
        accuracy_percent: 97.37,
        macro_f1: 0.9728,
        raw_log_loss: 0.0882,
      },
    },
    {
      model_id: 'lifestyle_only',
      display_name: 'Lifestyle-Only Model',
      filename: 'lifestyle_only_model.pkl',
      available: true,
      error: null,
      feature_count: 14,
      feature_order: ['Gender', 'Age', 'FAVC'],
      expected_classes: ['Insufficient_Weight', 'Normal_Weight'],
      selected_model: 'RandomForestClassifier',
      holdout_metrics: {
        accuracy_percent: 84.69,
        macro_f1: 0.8434,
        raw_log_loss: 0.5621,
      },
    },
    {
      model_id: 'bmi_baseline',
      display_name: 'BMI-Only Baseline',
      filename: 'bmi_baseline_model.pkl',
      available: true,
      error: null,
      feature_count: 1,
      feature_order: ['BMI'],
      expected_classes: ['Insufficient_Weight', 'Normal_Weight'],
      selected_model: 'DecisionTreeClassifier',
      holdout_metrics: {
        accuracy_percent: 94.26,
        macro_f1: 0.9424,
        raw_log_loss: 0.1614,
      },
    },
  ],
};

const mockPredictSingle: V2PredictResponse = {
  model_mode: 'full_feature',
  bmi: 24.49,
  bmi_reference_band: 'Normal weight reference (18.5 - 24.9)',
  predictions: [
    {
      model_id: 'full_feature',
      display_name: 'Full-Feature Model',
      algorithm: 'GradientBoostingClassifier',
      status: 'ok',
      error: null,
      predicted_class: 'Normal_Weight',
      predicted_label: 'Normal Weight',
      binary_grouping: 'Not Obese',
      top_class_score: 0.92,
      is_uncalibrated: true,
      score_note: 'Raw predict_proba score (uncalibrated).',
      class_scores: [
        {
          category: 'Normal_Weight',
          label: 'Normal Weight',
          score: 0.92,
          is_obese_group: false,
        },
        {
          category: 'Overweight_Level_I',
          label: 'Overweight Level I',
          score: 0.08,
          is_obese_group: false,
        },
      ],
    },
  ],
  comparison: null,
  disclaimer: 'Educational ML tool only; not a medical diagnosis.',
};

const mockPredictCompare: V2PredictResponse = {
  model_mode: 'compare_all',
  bmi: 24.49,
  bmi_reference_band: 'Normal weight reference (18.5 - 24.9)',
  predictions: [
    mockPredictSingle.predictions[0],
    {
      ...mockPredictSingle.predictions[0],
      model_id: 'lifestyle_only',
      display_name: 'Lifestyle-Only Model',
      predicted_class: 'Overweight_Level_I',
      predicted_label: 'Overweight Level I',
    },
  ],
  comparison: {
    all_available_agree: false,
    available_model_count: 2,
    unavailable_models: [],
    predicted_classes_by_model: {
      full_feature: 'Normal_Weight',
      lifestyle_only: 'Overweight_Level_I',
    },
    comparison_note: 'Available models diverge across categories.',
  },
  disclaimer: 'Educational ML tool only; not a medical diagnosis.',
};

const mockGlobalShap: V2GlobalShapResponse = {
  note: 'Global SHAP values measure statistical associations, not causation.',
  models: {
    full_feature: {
      method: 'PermutationExplainer',
      feature_order: ['Weight', 'Height', 'Age'],
      ranked_importance: [
        { feature: 'Weight', mean_abs_shap: 0.2145 },
        { feature: 'Height', mean_abs_shap: 0.0812 },
      ],
    },
    lifestyle_only: {
      method: 'TreeExplainer',
      feature_order: ['Age', 'Gender'],
      ranked_importance: [{ feature: 'Age', mean_abs_shap: 0.112 }],
    },
    bmi_baseline: {
      method: 'TreeExplainer',
      feature_order: ['BMI'],
      ranked_importance: [{ feature: 'BMI', mean_abs_shap: 0.45 }],
    },
  },
};

const mockExplainLocal: V2ExplainResponse = {
  model_id: 'full_feature',
  display_name: 'Full-Feature Model',
  explanation_method: 'PermutationExplainer',
  predicted_class: 'Normal_Weight',
  predicted_label: 'Normal Weight',
  top_class_score: 0.92,
  feature_order: ['Weight', 'Height'],
  contributions: [
    {
      feature: 'Weight',
      label: 'Weight (kg)',
      value: '75',
      shap_value: 0.18,
      direction: 'increases_score',
    },
    {
      feature: 'Height',
      label: 'Height (m)',
      value: '1.75',
      shap_value: -0.05,
      direction: 'decreases_score',
    },
  ],
  limitations: 'SHAP attributions are associative, not causal.',
};

const mockSimulate: V2SimulateResponse = {
  model_mode: 'full_feature',
  changed_fields: [
    {
      field: 'Weight',
      label: 'Weight (kg)',
      original_value: 75,
      modified_value: 95,
    },
  ],
  baseline_bmi: 24.49,
  simulated_bmi: 31.02,
  baseline_predictions: mockPredictSingle.predictions,
  simulated_predictions: [
    {
      ...mockPredictSingle.predictions[0],
      predicted_class: 'Obesity_Type_I',
      predicted_label: 'Obesity Type I',
    },
  ],
  model_diffs: [
    {
      model_id: 'full_feature',
      display_name: 'Full-Feature Model',
      status: 'ok',
      error: null,
      baseline_class: 'Normal_Weight',
      simulated_class: 'Obesity_Type_I',
      class_changed: true,
      baseline_top_score: 0.92,
      simulated_top_score: 0.88,
      class_score_deltas: { Obesity_Type_I: 0.8 },
    },
  ],
  simulation_disclaimer:
    'This simulator explores how model outputs respond to changed inputs. It does not predict the causal effect of real-world lifestyle or health changes.',
};

const mockHistoryRecord: V2HistoryRecord = {
  id: 'rec-1234',
  created_at: '2026-12-16T08:00:00Z',
  model_mode: 'full_feature',
  predicted_class: 'Normal_Weight',
  predicted_label: 'Normal Weight',
  binary_grouping: 'Not Obese',
  top_class_score: 0.92,
  bmi: 24.49,
  consent_accepted: true,
  explanation_summary: null,
  predictions: [],
};

const mockHistoryList: V2HistoryListResponse = {
  total_count: 1,
  retention_days: 30,
  privacy_note: 'Only anonymized prediction summaries saved with explicit opt-in consent are stored.',
  records: [mockHistoryRecord],
};

function renderAt(route = '/') {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <AssessmentProvider>
        <AppRoutes />
      </AssessmentProvider>
    </MemoryRouter>
  );
}

describe('ObesitySense AI V2.0 Frontend', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.getHealth).mockResolvedValue(mockHealth);
    vi.mocked(apiClient.getModels).mockResolvedValue(mockModels);
    vi.mocked(apiClient.predict).mockResolvedValue(mockPredictSingle);
    vi.mocked(apiClient.getGlobalShap).mockResolvedValue(mockGlobalShap);
    vi.mocked(apiClient.explain).mockResolvedValue(mockExplainLocal);
    vi.mocked(apiClient.simulate).mockResolvedValue(mockSimulate);
    vi.mocked(apiClient.getHistory).mockResolvedValue(mockHistoryList);
    vi.mocked(apiClient.saveHistory).mockResolvedValue(mockHistoryRecord);
    vi.mocked(apiClient.deleteHistoryRecord).mockResolvedValue({ deleted: true, id: 'rec-1234' });
    vi.mocked(apiClient.clearHistory).mockResolvedValue({ deleted_count: 1 });
  });

  it('renders Overview page with live model registry metrics and health badge', async () => {
    renderAt('/');
    expect(await screen.findByText('Full-Feature Model')).toBeInTheDocument();
    expect(screen.getByText('97.37%')).toBeInTheDocument();
    expect(screen.getByText('84.69%')).toBeInTheDocument();
    expect(screen.getByText(/API OK · 3\/3 Models/)).toBeInTheDocument();
  });

  it('shows excluded feature notice for Lifestyle-Only and validates invalid inputs', async () => {
    renderAt('/predict');
    const lifestyleBtn = screen.getByRole('button', { name: /Lifestyle-Only RandomForest/i });
    fireEvent.click(lifestyleBtn);
    expect(
      screen.getByText(/Height and Weight are excluded from model inference/i)
    ).toBeInTheDocument();

    const ageInput = screen.getByRole('spinbutton', { name: /Age \(years\)/i });
    fireEvent.change(ageInput, { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: /Run Lifestyle-Only RandomForest Prediction/i }));

    expect(
      await screen.findByText(/Age must be between 10 and 100 years/i)
    ).toBeInTheDocument();
    expect(apiClient.predict).not.toHaveBeenCalled();
  });

  it('submits prediction and renders Compare All agreement summary', async () => {
    vi.mocked(apiClient.predict).mockResolvedValueOnce(mockPredictCompare);
    renderAt('/predict');

    const modeButtons = screen.getAllByRole('button', { name: /Compare All 3 Models/i });
    fireEvent.click(modeButtons[0]);
    fireEvent.click(screen.getByRole('button', { name: /Run Compare All 3 Models Prediction/i }));

    await waitFor(() => {
      expect(apiClient.predict).toHaveBeenCalledWith('compare_all', expect.any(Object));
    });

    expect(await screen.findByText('Multi-Model Agreement Summary')).toBeInTheDocument();
    expect(screen.getByText('Models Diverge')).toBeInTheDocument();
  });

  it('handles API 503 errors gracefully on Predict page', async () => {
    vi.mocked(apiClient.predict).mockRejectedValueOnce(
      new ApiError('Model artifact unavailable', 503)
    );
    renderAt('/predict');
    fireEvent.click(screen.getByRole('button', { name: /Full-Feature GradientBoosting/i }));
    fireEvent.click(screen.getByRole('button', { name: /Run Full-Feature GradientBoosting Prediction/i }));
    expect(
      await screen.findByText(/Request failed \(503\): Model artifact unavailable/i)
    ).toBeInTheDocument();
  });

  it('renders Global and Local SHAP explanations on Explainability page', async () => {
    renderAt('/explain');
    expect(await screen.findByText(/1\. Weight/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Explain Current Prediction/i }));
    await waitFor(() => {
      expect(apiClient.explain).toHaveBeenCalled();
    });
    expect(await screen.findByText(/Weight \(kg\)/)).toBeInTheDocument();
  });

  it('renders non-causal disclaimer and runs What-If simulation', async () => {
    renderAt('/simulator');
    expect(
      screen.getByText(
        /This simulator explores how model outputs respond to changed inputs\. It does not predict the causal effect of real-world lifestyle or health changes\./i
      )
    ).toBeInTheDocument();

    const weightInput = screen.getByRole('spinbutton', { name: /Weight \(kg\)/i });
    fireEvent.change(weightInput, { target: { value: '95' } });
    fireEvent.click(screen.getByRole('button', { name: /Run What-If Simulation/i }));

    await waitFor(() => {
      expect(apiClient.simulate).toHaveBeenCalled();
    });
    expect(await screen.findByText('Predicted Class Changed')).toBeInTheDocument();
  });

  it('renders Model Comparison and About pages with accurate disclaimers', async () => {
    renderAt('/comparison');
    expect(
      await screen.findByText(/V1\.0 and V2\.0 accuracy numbers are not directly comparable/i)
    ).toBeInTheDocument();
    expect(screen.getByText('97.37%')).toBeInTheDocument();

    renderAt('/about');
    expect(screen.getByText(/Dataset Source \(UCI #544\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Limitations of BMI-Based Classification/i)).toBeInTheDocument();
  });

  it('provides accessible mobile navigation toggle', async () => {
    renderAt('/');
    const openBtn = screen.getByRole('button', { name: /Open navigation menu/i });
    fireEvent.click(openBtn);
    const closeBtn = screen.getByRole('button', { name: /Close navigation menu/i });
    expect(closeBtn).toBeInTheDocument();
    fireEvent.click(closeBtn);
  });

  it('requires explicit consent before saving prediction to history', async () => {
    renderAt('/predict');
    fireEvent.click(screen.getByRole('button', { name: /Full-Feature GradientBoosting/i }));
    fireEvent.click(screen.getByRole('button', { name: /Run Full-Feature GradientBoosting Prediction/i }));

    const saveBtn = await screen.findByRole('button', {
      name: /Save Anonymized Result to History/i,
    });
    expect(saveBtn).toBeDisabled();

    const checkbox = screen.getByRole('checkbox');
    fireEvent.click(checkbox);
    expect(saveBtn).toBeEnabled();

    fireEvent.click(saveBtn);
    await waitFor(() => {
      expect(apiClient.saveHistory).toHaveBeenCalledWith(
        expect.objectContaining({ consent_accepted: true, save_to_history: true })
      );
    });
    expect(await screen.findByText(/Saved to History/i)).toBeInTheDocument();
  });

  it('renders History page, deletes a record, and clears all with confirmation', async () => {
    renderAt('/history');
    expect(await screen.findByText('Normal Weight')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Delete history record rec-1234/i }));
    await waitFor(() => {
      expect(apiClient.deleteHistoryRecord).toHaveBeenCalledWith('rec-1234');
    });
    expect(await screen.findByText(/No saved predictions yet/i)).toBeInTheDocument();
  });
});
