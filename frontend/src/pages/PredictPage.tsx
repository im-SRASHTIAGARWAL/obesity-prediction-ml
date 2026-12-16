import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, AlertTriangle, CheckCircle2, History, Sparkles, SlidersHorizontal } from 'lucide-react';
import { apiClient, ApiError } from '../services/apiClient';
import { useAssessment } from '../hooks/useAssessment';
import { ModelMode } from '../types/api';
import {
  DEFAULT_FEATURES,
  MODEL_MODE_DETAILS,
  SAMPLE_PROFILES,
  computeBmi,
  validateFeatures,
} from '../utils/features';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingSkeleton,
} from '../components/ui';
import { FeatureForm } from '../components/FeatureForm';
import { ProbabilityBarChart } from '../components/ProbabilityBarChart';

const MODE_OPTIONS: ModelMode[] = [
  'full_feature',
  'lifestyle_only',
  'bmi_baseline',
  'compare_all',
];

export const PredictPage: React.FC = () => {
  const {
    features,
    setFeatures,
    updateFeature,
    modelMode,
    setModelMode,
    prediction,
    setPrediction,
    setExplainModelId,
  } = useAssessment();

  const [errors, setErrors] = useState<Partial<Record<keyof typeof features, string>>>({});
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [consentChecked, setConsentChecked] = useState(false);
  const [savingHistory, setSavingHistory] = useState(false);
  const [savedRecordId, setSavedRecordId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const modeInfo = MODEL_MODE_DETAILS[modelMode];
  const liveBmi = computeBmi(features.Height, features.Weight);

  const handleModeChange = (mode: ModelMode) => {
    setModelMode(mode);
    setPrediction(null);
    if (mode !== 'compare_all') {
      setExplainModelId(mode);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    const validationErrors = validateFeatures(features);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      setApiError('Please fix the highlighted input validation errors before predicting.');
      return;
    }

    setLoading(true);
    setApiError(null);
    setSavedRecordId(null);
    setSaveError(null);
    try {
      const result = await apiClient.predict(modelMode, features);
      setPrediction(result);
    } catch (err) {
      if (err instanceof ApiError) {
        setApiError(`Request failed (${err.status}): ${err.message}`);
      } else {
        setApiError(
          err instanceof Error ? err.message : 'Unable to reach prediction service.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSaveToHistory = async () => {
    if (!prediction || !consentChecked || savingHistory || savedRecordId) return;
    const primary = prediction.predictions.find((p) => p.status === 'ok');
    if (!primary) return;

    setSavingHistory(true);
    setSaveError(null);
    try {
      const saved = await apiClient.saveHistory({
        consent_accepted: true,
        save_to_history: true,
        model_mode: prediction.model_mode,
        predicted_class: primary.predicted_class ?? 'Unknown',
        predicted_label: primary.predicted_label ?? 'Unknown',
        binary_grouping: primary.binary_grouping ?? 'Not Obese',
        top_class_score: primary.top_class_score,
        bmi: prediction.bmi,
        predictions: prediction.predictions
          .filter((p) => p.status === 'ok')
          .map((p) => ({
            model_id: p.model_id,
            display_name: p.display_name,
            predicted_class: p.predicted_class,
            predicted_label: p.predicted_label,
            binary_grouping: p.binary_grouping,
            top_class_score: p.top_class_score,
          })),
      });
      setSavedRecordId(saved.id);
    } catch (err) {
      setSaveError(
        err instanceof ApiError
          ? `Save failed (${err.status}): ${err.message}`
          : 'Unable to save prediction to history.'
      );
    } finally {
      setSavingHistory(false);
    }
  };

  const handleReset = () => {
    setFeatures(DEFAULT_FEATURES);
    setErrors({});
    setApiError(null);
    setPrediction(null);
    setConsentChecked(false);
    setSavedRecordId(null);
    setSaveError(null);
  };

  return (
    <div className="space-y-6">
      {/* Model Mode Selector */}
      <Card
        title="1. Select Prediction Mode"
        subtitle="Choose an individual pipeline or compare all three models simultaneously"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {MODE_OPTIONS.map((mode) => {
            const info = MODEL_MODE_DETAILS[mode];
            const active = modelMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => handleModeChange(mode)}
                aria-pressed={active}
                className={`text-left rounded-xl p-3.5 border transition-all focus:outline-none focus:ring-2 focus:ring-teal-500 ${
                  active
                    ? 'border-teal-600 bg-teal-50/70 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {info.title}
                  </span>
                  {active && <Badge variant="teal">Selected</Badge>}
                </div>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  {info.subtitle}
                </p>
              </button>
            );
          })}
        </div>

        <div className="mt-4">
          <AlertBanner variant="info" title={`Active Mode: ${modeInfo.title}`}>
            {modeInfo.excludedNote}
          </AlertBanner>
        </div>
      </Card>

      {/* Sample Profiles + Live BMI */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2" title="Quick Sample Profiles">
          <div className="flex flex-wrap gap-2">
            {SAMPLE_PROFILES.map((sample) => (
              <Button
                key={sample.name}
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setFeatures(sample.data);
                  setErrors({});
                  setApiError(null);
                }}
              >
                {sample.name}
              </Button>
            ))}
            <Button type="button" variant="ghost" size="sm" onClick={handleReset}>
              Reset Defaults
            </Button>
          </div>
        </Card>

        <Card title="Calculated BMI (Separate Metric)">
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900">
              {liveBmi !== null ? liveBmi.toFixed(2) : '—'}
            </span>
            <span className="text-xs text-slate-500">kg/m²</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Derived strictly from Height and Weight for reference.
          </p>
        </Card>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        <FeatureForm
          features={features}
          onChange={updateFeature}
          errors={errors}
          modelMode={modelMode}
        />

        {apiError && (
          <AlertBanner variant="error" title="Prediction Error">
            {apiError}
          </AlertBanner>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <p className="text-xs text-slate-600">
            Educational ML prediction only — not a medical diagnosis.
          </p>
          <Button type="submit" loading={loading} size="lg">
            <Activity className="h-4 w-4" />
            Run {modeInfo.title} Prediction
          </Button>
        </div>
      </form>

      {/* Results */}
      <section aria-live="polite" className="space-y-5">
        {loading && <LoadingSkeleton rows={5} />}

        {!loading && !prediction && (
          <EmptyState
            icon={<Activity className="h-6 w-6" />}
            title="No prediction generated yet"
            description="Complete the 16-feature assessment above and click Run Prediction to inspect model classifications and class score distributions."
          />
        )}

        {!loading && prediction && (
          <div className="space-y-5">
            {/* Compare-All Agreement Summary */}
            {prediction.comparison && (
              <Card
                title="Multi-Model Agreement Summary"
                subtitle={prediction.comparison.comparison_note}
                action={
                  <Badge
                    variant={
                      prediction.comparison.all_available_agree
                        ? 'emerald'
                        : 'amber'
                    }
                  >
                    {prediction.comparison.all_available_agree
                      ? 'Models Agree'
                      : 'Models Diverge'}
                  </Badge>
                }
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {Object.entries(
                    prediction.comparison.predicted_classes_by_model
                  ).map(([modelKey, cls]) => (
                    <div
                      key={modelKey}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3"
                    >
                      <div className="text-xs text-slate-500 uppercase tracking-wide">
                        {modelKey.replace('_', ' ')}
                      </div>
                      <div className="text-sm font-semibold text-slate-900 mt-0.5">
                        {cls.replace(/_/g, ' ')}
                      </div>
                    </div>
                  ))}
                </div>
                {prediction.comparison.unavailable_models.length > 0 && (
                  <p className="text-xs text-amber-700 mt-3">
                    Unavailable models:{' '}
                    {prediction.comparison.unavailable_models.join(', ')}
                  </p>
                )}
              </Card>
            )}

            {/* BMI Reference Card (kept separate from ML output) */}
            <Card title="Anthropometric BMI Reference">
              <div className="flex flex-wrap items-center gap-4">
                <div>
                  <span className="text-xs text-slate-500 block">Computed BMI</span>
                  <span className="text-2xl font-bold text-slate-900">
                    {prediction.bmi.toFixed(2)} kg/m²
                  </span>
                </div>
                <Badge variant="neutral">{prediction.bmi_reference_band}</Badge>
              </div>
            </Card>

            {/* Per-Model Prediction Cards */}
            <div className="grid grid-cols-1 gap-5">
              {prediction.predictions.map((item) => (
                <Card
                  key={item.model_id}
                  title={item.display_name}
                  subtitle={`${item.algorithm ?? 'Model'} · ID: ${item.model_id}`}
                  action={
                    item.status === 'ok' ? (
                      <Badge variant="emerald">
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                        Status: OK
                      </Badge>
                    ) : (
                      <Badge variant="rose">
                        <AlertTriangle className="h-3.5 w-3.5 mr-1" />
                        {item.status}
                      </Badge>
                    )
                  }
                >
                  {item.status !== 'ok' ? (
                    <AlertBanner variant="error" title="Model Unavailable">
                      {item.error ?? 'This model could not produce a prediction.'}
                    </AlertBanner>
                  ) : (
                    <div className="space-y-5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="rounded-xl bg-teal-50/70 border border-teal-200 p-4">
                          <div className="text-xs font-medium text-teal-800">
                            Predicted 7-Class Category
                          </div>
                          <div className="text-lg font-bold text-slate-900 mt-1">
                            {item.predicted_label ?? item.predicted_class}
                          </div>
                        </div>

                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                          <div className="text-xs font-medium text-slate-600">
                            Application Binary Grouping
                          </div>
                          <div className="text-lg font-bold text-slate-900 mt-1">
                            {item.binary_grouping}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Derived from 7-class output
                          </div>
                        </div>

                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                          <div className="text-xs font-medium text-slate-600">
                            Top Predicted Class Score
                          </div>
                          <div className="text-lg font-bold text-slate-900 mt-1">
                            {item.top_class_score !== null
                              ? `${(item.top_class_score * 100).toFixed(1)}%`
                              : 'N/A'}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {item.is_uncalibrated
                              ? 'Uncalibrated model score'
                              : 'Calibrated score'}
                          </div>
                        </div>
                      </div>

                      {item.class_scores.length > 0 && (
                        <div>
                          <h4 className="text-sm font-semibold text-slate-800 mb-3">
                            Seven-Class Score Distribution
                          </h4>
                          <ProbabilityBarChart
                            scores={item.class_scores}
                            predictedClass={item.predicted_class}
                          />
                        </div>
                      )}

                      <p className="text-xs text-slate-500 border-t border-slate-100 pt-3">
                        {item.score_note}
                      </p>
                    </div>
                  )}
                </Card>
              ))}
            </div>

            <AlertBanner variant="warning" title="Model Output Disclaimer">
              {prediction.disclaimer}
            </AlertBanner>

            {/* Opt-In Consent History Save Card */}
            <Card
              title="Optional: Save Anonymized Result to History"
              subtitle="Off by default — persisted only with your explicit consent"
            >
              <div className="space-y-3">
                <label className="flex items-start gap-3 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentChecked}
                    onChange={(e) => setConsentChecked(e.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  <span>
                    I explicitly consent to saving this anonymized prediction
                    summary (model mode, predicted class, BMI, and timestamp).
                    No name, email, or personal identifier is stored.
                  </span>
                </label>

                {saveError && (
                  <AlertBanner variant="error" title="History Save Error">
                    {saveError}
                  </AlertBanner>
                )}

                {savedRecordId ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-900">
                    <span>
                      Saved to History (ID:{' '}
                      <code className="font-mono text-xs">{savedRecordId}</code>)
                    </span>
                    <Link
                      to="/history"
                      className="font-semibold text-teal-700 hover:text-teal-800 underline"
                    >
                      View History
                    </Link>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={!consentChecked}
                    loading={savingHistory}
                    onClick={() => void handleSaveToHistory()}
                  >
                    <History className="h-4 w-4" />
                    Save Anonymized Result to History
                  </Button>
                )}
              </div>
            </Card>

            <div className="flex flex-wrap gap-3">
              <Link
                to="/explain"
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 text-sm font-medium transition-colors"
              >
                <Sparkles className="h-4 w-4 text-teal-300" />
                Explain This Input with SHAP
              </Link>
              <Link
                to="/simulator"
                className="inline-flex items-center gap-2 rounded-lg bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 px-4 py-2 text-sm font-medium transition-colors"
              >
                <SlidersHorizontal className="h-4 w-4 text-teal-600" />
                Explore in What-If Simulator
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
