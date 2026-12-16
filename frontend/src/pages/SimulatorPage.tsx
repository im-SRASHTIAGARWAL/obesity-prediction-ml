import React, { useState } from 'react';
import { ArrowRight, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { apiClient, ApiError } from '../services/apiClient';
import { useAssessment } from '../hooks/useAssessment';
import { ModelMode, V2FeaturesInput } from '../types/api';
import { MODEL_MODE_DETAILS, computeBmi, validateFeatures } from '../utils/features';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingSkeleton,
} from '../components/ui';
import { FeatureForm } from '../components/FeatureForm';

const SIM_MODES: ModelMode[] = [
  'full_feature',
  'lifestyle_only',
  'bmi_baseline',
  'compare_all',
];

export const SimulatorPage: React.FC = () => {
  const {
    features: baselineFeatures,
    modelMode,
    setModelMode,
    simulation,
    setSimulation,
  } = useAssessment();

  const [simFeatures, setSimFeatures] = useState<V2FeaturesInput>(baselineFeatures);
  const [errors, setErrors] = useState<Partial<Record<keyof V2FeaturesInput, string>>>({});
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const handleUpdateSim = <K extends keyof V2FeaturesInput>(
    key: K,
    value: V2FeaturesInput[K]
  ) => {
    setSimFeatures((prev) => ({ ...prev, [key]: value }));
    setSimulation(null);
  };

  const getModifiedFields = (): Partial<V2FeaturesInput> => {
    const diff: Partial<V2FeaturesInput> = {};
    (Object.keys(baselineFeatures) as Array<keyof V2FeaturesInput>).forEach(
      (key) => {
        if (simFeatures[key] !== baselineFeatures[key]) {
          (diff as Record<string, unknown>)[key] = simFeatures[key];
        }
      }
    );
    return diff;
  };

  const handleResetToBaseline = () => {
    setSimFeatures(baselineFeatures);
    setErrors({});
    setApiError(null);
    setSimulation(null);
  };

  const handleRunSimulation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    const validationErrors = validateFeatures(simFeatures);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      setApiError('Please fix invalid simulated feature values before running.');
      return;
    }

    setLoading(true);
    setApiError(null);
    try {
      const modified = getModifiedFields();
      const res = await apiClient.simulate(modelMode, baselineFeatures, modified);
      setSimulation(res);
    } catch (err) {
      if (err instanceof ApiError) {
        setApiError(`Simulation failed (${err.status}): ${err.message}`);
      } else {
        setApiError(
          err instanceof Error ? err.message : 'Unable to run What-If simulation.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const modifiedEntries = getModifiedFields();
  const modifiedCount = Object.keys(modifiedEntries).length;
  const baselineBmi = computeBmi(baselineFeatures.Height, baselineFeatures.Weight);
  const simBmi = computeBmi(simFeatures.Height, simFeatures.Weight);

  return (
    <div className="space-y-6">
      {/* Required Non-Causal Disclaimer */}
      <AlertBanner variant="warning" title="Model Sensitivity Exploration Only">
        This simulator explores how model outputs respond to changed inputs. It
        does not predict the causal effect of real-world lifestyle or health
        changes.
      </AlertBanner>

      {/* Model Selector & Baseline Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card
          className="lg:col-span-2"
          title="Simulation Model Mode"
          subtitle="Select which model(s) evaluate the baseline vs. modified inputs"
        >
          <div className="flex flex-wrap gap-2">
            {SIM_MODES.map((mode) => {
              const active = modelMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setModelMode(mode);
                    setSimulation(null);
                  }}
                  aria-pressed={active}
                  className={`rounded-lg px-3.5 py-2 text-sm font-medium border transition-colors focus:outline-none focus:ring-2 focus:ring-teal-500 ${
                    active
                      ? 'bg-teal-600 text-white border-teal-600'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {MODEL_MODE_DETAILS[mode].title}
                </button>
              );
            })}
          </div>
        </Card>

        <Card title="Baseline vs. Simulated Summary">
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Modified Inputs</span>
              <Badge variant={modifiedCount > 0 ? 'teal' : 'neutral'}>
                {modifiedCount} changed
              </Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Baseline BMI</span>
              <span className="font-mono font-medium">
                {baselineBmi !== null ? `${baselineBmi.toFixed(2)} kg/m²` : '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Simulated BMI</span>
              <span className="font-mono font-medium">
                {simBmi !== null ? `${simBmi.toFixed(2)} kg/m²` : '—'}
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Editable Controls */}
      <form onSubmit={handleRunSimulation} noValidate className="space-y-6">
        <FeatureForm
          features={simFeatures}
          onChange={handleUpdateSim}
          errors={errors}
          modelMode={modelMode}
        />

        {apiError && (
          <AlertBanner variant="error" title="Simulation Error">
            {apiError}
          </AlertBanner>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <Button
            type="button"
            variant="secondary"
            onClick={handleResetToBaseline}
          >
            <RotateCcw className="h-4 w-4" />
            Reset to Baseline Inputs
          </Button>
          <Button type="submit" loading={loading} size="lg">
            <SlidersHorizontal className="h-4 w-4" />
            Run What-If Simulation
          </Button>
        </div>
      </form>

      {/* Simulation Output */}
      <section aria-live="polite" className="space-y-5">
        {loading && <LoadingSkeleton rows={4} />}

        {!loading && !simulation && (
          <EmptyState
            icon={<SlidersHorizontal className="h-6 w-6" />}
            title="No simulation run yet"
            description="Adjust any feature above and click Run What-If Simulation to compare baseline and modified model predictions."
          />
        )}

        {!loading && simulation && (
          <div className="space-y-5">
            {/* Changed Features Summary */}
            <Card
              title="Changed Features"
              subtitle={`${simulation.changed_fields.length} feature(s) modified from baseline`}
            >
              {simulation.changed_fields.length === 0 ? (
                <p className="text-sm text-slate-600">
                  No features were modified; simulated outputs match the baseline
                  prediction.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {simulation.changed_fields.map((cf) => (
                    <div
                      key={cf.field}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm"
                    >
                      <div className="font-medium text-slate-800">{cf.label}</div>
                      <div className="flex items-center gap-2 mt-1 text-xs font-mono text-slate-600">
                        <span>{String(cf.original_value)}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-teal-600" />
                        <span className="font-semibold text-teal-700">
                          {String(cf.modified_value)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Per-Model Diffs */}
            <Card
              title="Model Prediction Comparison (Original vs. Simulated)"
              subtitle={`Baseline BMI: ${simulation.baseline_bmi.toFixed(
                2
              )} kg/m² → Simulated BMI: ${simulation.simulated_bmi.toFixed(2)} kg/m²`}
            >
              <div className="space-y-4">
                {simulation.model_diffs.map((diff) => (
                  <div
                    key={diff.model_id}
                    className="rounded-xl border border-slate-200 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-slate-900">
                          {diff.display_name}
                        </div>
                        <div className="text-xs text-slate-500">
                          Model ID: {diff.model_id}
                        </div>
                      </div>
                      {diff.status !== 'ok' ? (
                        <Badge variant="rose">{diff.status}</Badge>
                      ) : diff.class_changed ? (
                        <Badge variant="amber">Predicted Class Changed</Badge>
                      ) : (
                        <Badge variant="neutral">Class Unchanged</Badge>
                      )}
                    </div>

                    {diff.status !== 'ok' ? (
                      <p className="text-xs text-rose-600">
                        {diff.error ?? 'Model unavailable for simulation.'}
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                        <div className="rounded-lg bg-slate-50 p-3">
                          <div className="text-xs text-slate-500">Original Class</div>
                          <div className="font-semibold text-slate-900 mt-0.5">
                            {diff.baseline_class?.replace(/_/g, ' ') ?? '—'}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            Top score:{' '}
                            {diff.baseline_top_score !== null
                              ? `${(diff.baseline_top_score * 100).toFixed(1)}%`
                              : '—'}
                          </div>
                        </div>

                        <div className="rounded-lg bg-teal-50/70 border border-teal-200 p-3">
                          <div className="text-xs text-teal-800">Simulated Class</div>
                          <div className="font-semibold text-slate-900 mt-0.5">
                            {diff.simulated_class?.replace(/_/g, ' ') ?? '—'}
                          </div>
                          <div className="text-xs text-teal-700 mt-0.5">
                            Top score:{' '}
                            {diff.simulated_top_score !== null
                              ? `${(diff.simulated_top_score * 100).toFixed(1)}%`
                              : '—'}
                          </div>
                        </div>

                        <div className="rounded-lg bg-slate-50 p-3">
                          <div className="text-xs text-slate-500">
                            Top Score Delta
                          </div>
                          <div className="font-mono font-semibold text-slate-900 mt-0.5">
                            {diff.baseline_top_score !== null &&
                            diff.simulated_top_score !== null
                              ? `${
                                  diff.simulated_top_score -
                                    diff.baseline_top_score >=
                                  0
                                    ? '+'
                                    : ''
                                }${(
                                  (diff.simulated_top_score -
                                    diff.baseline_top_score) *
                                  100
                                ).toFixed(1)} pts`
                              : '—'}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}
      </section>
    </div>
  );
};
