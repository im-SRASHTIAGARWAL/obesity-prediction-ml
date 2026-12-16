import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { apiClient, ApiError } from '../services/apiClient';
import { useAssessment } from '../hooks/useAssessment';
import { ModelId, V2GlobalShapResponse } from '../types/api';
import { MODEL_MODE_DETAILS, validateFeatures } from '../utils/features';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingSkeleton,
} from '../components/ui';
import { ShapWaterfallChart } from '../components/ShapWaterfallChart';

const EXPLAIN_MODELS: ModelId[] = [
  'full_feature',
  'lifestyle_only',
  'bmi_baseline',
];

export const ExplainabilityPage: React.FC = () => {
  const {
    features,
    explainModelId,
    setExplainModelId,
    explanation,
    setExplanation,
  } = useAssessment();

  const [globalData, setGlobalData] = useState<V2GlobalShapResponse | null>(null);
  const [globalLoading, setGlobalLoading] = useState(true);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const [localLoading, setLocalLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiClient
      .getGlobalShap()
      .then((res) => {
        if (active) {
          setGlobalData(res);
          setGlobalError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setGlobalError(
            err instanceof Error
              ? err.message
              : 'Failed to load global SHAP importance.'
          );
        }
      })
      .finally(() => {
        if (active) setGlobalLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleModelChange = (id: ModelId) => {
    setExplainModelId(id);
    setExplanation(null);
    setLocalError(null);
  };

  const handleComputeLocal = async () => {
    if (localLoading) return;
    const validationErrors = validateFeatures(features);
    if (Object.keys(validationErrors).length > 0) {
      setLocalError(
        'Current assessment inputs contain validation errors. Please fix them in the Prediction page first.'
      );
      return;
    }

    setLocalLoading(true);
    setLocalError(null);
    try {
      const res = await apiClient.explain(explainModelId, features);
      setExplanation(res);
    } catch (err) {
      if (err instanceof ApiError) {
        setLocalError(`Explanation failed (${err.status}): ${err.message}`);
      } else {
        setLocalError(
          err instanceof Error
            ? err.message
            : 'Unable to compute local SHAP explanation.'
        );
      }
    } finally {
      setLocalLoading(false);
    }
  };

  const activeGlobalModel = globalData?.models?.[explainModelId];
  const maxMeanAbs = activeGlobalModel?.ranked_importance?.length
    ? Math.max(...activeGlobalModel.ranked_importance.map((r) => r.mean_abs_shap), 0.0001)
    : 1;

  return (
    <div className="space-y-6">
      {/* Model Selector */}
      <Card
        title="Select Model for SHAP Explainability"
        subtitle="Explanations are computed strictly per model without mixing feature attributions"
      >
        <div className="flex flex-wrap gap-3">
          {EXPLAIN_MODELS.map((id) => {
            const active = explainModelId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleModelChange(id)}
                aria-pressed={active}
                className={`rounded-lg px-4 py-2 text-sm font-medium border transition-colors focus:outline-none focus:ring-2 focus:ring-teal-500 ${
                  active
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {MODEL_MODE_DETAILS[id].title}
              </button>
            );
          })}
        </div>
      </Card>

      {/* What SHAP Can and Cannot Tell You */}
      <AlertBanner variant="info" title="What SHAP Can and Cannot Tell You">
        SHAP values measure how much each feature shifted a specific model&apos;s
        output score relative to its training baseline. They reveal{' '}
        <strong>statistical associations learned by the model</strong>, not
        causal medical mechanisms or clinical risk factors.
      </AlertBanner>

      {/* Section A: Local Prediction Explanation */}
      <Card
        title="Local Prediction Explanation (Current Input)"
        subtitle={`Explains the predicted class for ${MODEL_MODE_DETAILS[explainModelId].title}`}
        action={
          <Button
            type="button"
            onClick={handleComputeLocal}
            loading={localLoading}
          >
            <Sparkles className="h-4 w-4" />
            Explain Current Prediction
          </Button>
        }
      >
        {localError && (
          <div className="mb-4">
            <AlertBanner variant="error" title="Local Explanation Error">
              {localError}
            </AlertBanner>
          </div>
        )}

        {localLoading && <LoadingSkeleton rows={5} />}

        {!localLoading && !explanation && (
          <EmptyState
            icon={<Sparkles className="h-6 w-6" />}
            title="No local SHAP explanation computed yet"
            description="Click 'Explain Current Prediction' to compute feature contributions for your active assessment input."
          />
        )}

        {!localLoading && explanation && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-lg bg-teal-50 border border-teal-200 p-3.5">
                <div className="text-xs text-teal-800">Explained Class</div>
                <div className="text-base font-bold text-slate-900 mt-0.5">
                  {explanation.predicted_label}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5">
                <div className="text-xs text-slate-500">Top Class Score</div>
                <div className="text-base font-bold text-slate-900 mt-0.5">
                  {(explanation.top_class_score * 100).toFixed(1)}%
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5">
                <div className="text-xs text-slate-500">Explanation Method</div>
                <div className="text-sm font-semibold text-slate-900 mt-0.5">
                  {explanation.explanation_method}
                </div>
              </div>
            </div>

            <ShapWaterfallChart contributions={explanation.contributions} />

            <p className="text-xs text-slate-500 border-t border-slate-100 pt-3">
              {explanation.limitations}
            </p>
          </div>
        )}
      </Card>

      {/* Section B: Global Feature Importance */}
      <Card
        title="Global Feature Importance (Model-Wide)"
        subtitle="Mean absolute SHAP values across the training background"
        action={
          activeGlobalModel ? (
            <Badge variant="neutral">{activeGlobalModel.method}</Badge>
          ) : undefined
        }
      >
        {globalLoading && <LoadingSkeleton rows={4} />}
        {globalError && (
          <AlertBanner variant="error" title="Global SHAP Error">
            {globalError}
          </AlertBanner>
        )}

        {!globalLoading && !globalError && activeGlobalModel && (
          <div className="space-y-3">
            {activeGlobalModel.ranked_importance.map((item, idx) => {
              const widthPct = Math.max(
                4,
                Math.min(100, (item.mean_abs_shap / maxMeanAbs) * 100)
              );
              return (
                <div key={item.feature} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">
                      {idx + 1}. {item.feature}
                    </span>
                    <span className="font-mono text-slate-600">
                      {item.mean_abs_shap.toFixed(4)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-teal-600"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
            {globalData?.note && (
              <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                {globalData.note}
              </p>
            )}
          </div>
        )}
      </Card>
    </div>
  );
};
