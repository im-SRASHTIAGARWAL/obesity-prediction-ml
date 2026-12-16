import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, GitCompare } from 'lucide-react';
import { apiClient } from '../services/apiClient';
import { useAssessment } from '../hooks/useAssessment';
import { V2ModelsResponse } from '../types/api';
import { AlertBanner, Badge, Card, LoadingSkeleton } from '../components/ui';

export const ComparisonPage: React.FC = () => {
  const { prediction } = useAssessment();
  const [modelsData, setModelsData] = useState<V2ModelsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiClient
      .getModels()
      .then((res) => {
        if (active) {
          setModelsData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to fetch model metrics.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const dataset = modelsData?.dataset_info;

  return (
    <div className="space-y-6">
      <AlertBanner variant="info" title="Evaluation Split & V1.0 Non-Comparability">
        V2.0 metrics below are measured on the deduplicated holdout split (
        {dataset?.deduplicated_rows?.toLocaleString() ?? '2,087'} unique rows:{' '}
        {dataset?.train_rows?.toLocaleString() ?? '1,669'} train /{' '}
        {dataset?.holdout_rows?.toLocaleString() ?? '418'} holdout;{' '}
        {dataset?.duplicates_removed ?? 24} exact duplicates removed before
        splitting). Because V1.0 was evaluated on a non-deduplicated split, V1.0
        and V2.0 accuracy numbers are not directly comparable.
      </AlertBanner>

      {loading && <LoadingSkeleton rows={5} />}
      {error && (
        <AlertBanner variant="error" title="Registry Error">
          {error}
        </AlertBanner>
      )}

      {!loading && !error && modelsData && (
        <>
          {/* Metrics Table */}
          <Card
            title="V2.0 Holdout Evaluation Metrics"
            subtitle="Loaded directly from /api/v2/models registry metadata"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-3 pr-4">Model</th>
                    <th className="py-3 px-4">Algorithm</th>
                    <th className="py-3 px-4">Features</th>
                    <th className="py-3 px-4">Accuracy</th>
                    <th className="py-3 px-4">Macro F1</th>
                    <th className="py-3 px-4">Raw Log Loss</th>
                    <th className="py-3 pl-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {modelsData.models.map((m) => (
                    <tr key={m.model_id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 pr-4 font-medium text-slate-900">
                        {m.display_name}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        {m.selected_model ?? '—'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-700">
                        {m.feature_count}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900">
                        {m.holdout_metrics.accuracy_percent !== undefined
                          ? `${m.holdout_metrics.accuracy_percent.toFixed(2)}%`
                          : '—'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-700">
                        {m.holdout_metrics.macro_f1 !== undefined
                          ? m.holdout_metrics.macro_f1.toFixed(4)
                          : '—'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-700">
                        {m.holdout_metrics.raw_log_loss !== undefined
                          ? m.holdout_metrics.raw_log_loss.toFixed(4)
                          : '—'}
                      </td>
                      <td className="py-3.5 pl-4">
                        <Badge variant={m.available ? 'emerald' : 'rose'}>
                          {m.available ? 'Ready' : 'Unavailable'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Feature Availability Matrix */}
          <Card
            title="Feature Scope & Limitations"
            subtitle="Exact input features passed to each pipeline"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {modelsData.models.map((m) => (
                <div
                  key={m.model_id}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-slate-900">
                      {m.display_name}
                    </span>
                    <Badge variant="neutral">{m.feature_count} inputs</Badge>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {m.feature_order.map((feat) => (
                      <span
                        key={feat}
                        className="rounded bg-white border border-slate-200 px-2 py-0.5 text-[11px] font-mono text-slate-700"
                      >
                        {feat}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}

      {/* Live Prediction Agreement */}
      <Card
        title="Current Session Model Agreement"
        subtitle="Reflects your latest Compare All prediction if executed"
        action={
          <Link
            to="/predict"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-800"
          >
            <Activity className="h-4 w-4" />
            Go to Prediction
          </Link>
        }
      >
        {prediction?.comparison ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <GitCompare className="h-4 w-4 text-teal-600" />
              <span className="text-sm font-medium text-slate-900">
                {prediction.comparison.comparison_note}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {Object.entries(
                prediction.comparison.predicted_classes_by_model
              ).map(([id, cls]) => (
                <div
                  key={id}
                  className="rounded-lg border border-slate-200 p-3 text-sm"
                >
                  <div className="text-xs text-slate-500">{id}</div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    {cls.replace(/_/g, ' ')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-600">
            Run a <strong>Compare All Models</strong> prediction on the
            Prediction page to inspect live agreement or disagreement across all
            three models for your input.
          </p>
        )}
      </Card>
    </div>
  );
};
