import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  GitCompare,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { apiClient } from '../services/apiClient';
import { V2ModelsResponse } from '../types/api';
import { AlertBanner, Badge, Card, LoadingSkeleton } from '../components/ui';

export const OverviewPage: React.FC = () => {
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
            err instanceof Error
              ? err.message
              : 'Unable to load model registry metadata.'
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
    <div className="space-y-8">
      {/* Hero / Introduction */}
      <section className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-teal-950 text-white p-6 sm:p-10 shadow-sm border border-slate-800">
        <div className="max-w-3xl space-y-4">
          <Badge variant="teal">ObesitySense AI · Version 2.0</Badge>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Multi-Model Obesity Classification &amp; Explainable ML Analytics
          </h2>
          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
            ObesitySense AI V2.0 evaluates seven-class obesity categories from UCI
            Dataset #544 using three complementary, leakage-audited pipelines: a{' '}
            <strong className="text-white">Full-Feature</strong> model (all 16
            inputs), a <strong className="text-white">Lifestyle-Only</strong>{' '}
            model (excluding Height and Weight), and a{' '}
            <strong className="text-white">BMI-Only</strong> baseline.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to="/predict"
              className="inline-flex items-center gap-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-semibold px-4 py-2.5 text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-teal-300"
            >
              <Activity className="h-4 w-4" />
              Open Prediction Workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/explain"
              className="inline-flex items-center gap-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-medium px-4 py-2.5 text-sm border border-slate-700 transition-colors focus:outline-none focus:ring-2 focus:ring-teal-400"
            >
              <Sparkles className="h-4 w-4 text-teal-300" />
              Explore SHAP Explainability
            </Link>
            <Link
              to="/simulator"
              className="inline-flex items-center gap-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-medium px-4 py-2.5 text-sm border border-slate-700 transition-colors focus:outline-none focus:ring-2 focus:ring-teal-400"
            >
              <SlidersHorizontal className="h-4 w-4 text-teal-300" />
              Run What-If Simulator
            </Link>
          </div>
        </div>
      </section>

      {/* Responsible Use Disclaimer */}
      <AlertBanner variant="warning" title="Educational & Analytical Use Only">
        <div className="flex items-start gap-2">
          <ShieldAlert className="h-4 w-4 mt-0.5 shrink-0" />
          <span>
            ObesitySense AI is an educational machine learning demonstration. Model
            outputs and class scores are uncalibrated statistical estimates, not
            clinical diagnoses or medically validated risk probabilities.
          </span>
        </div>
      </AlertBanner>

      {/* Three-Model Overview */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">
              Three-Model Evaluation Architecture
            </h3>
            <p className="text-sm text-slate-600">
              Live holdout metrics loaded from the V2.0 model registry
              {dataset?.deduplicated_rows
                ? ` (${dataset.deduplicated_rows.toLocaleString()} deduplicated records · ${
                    dataset.train_rows?.toLocaleString() ?? '—'
                  } train / ${
                    dataset.holdout_rows?.toLocaleString() ?? '—'
                  } holdout)`
                : ''}
              .
            </p>
          </div>
          <Link
            to="/comparison"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-800"
          >
            <GitCompare className="h-4 w-4" />
            Full Model Comparison
          </Link>
        </div>

        {loading && <LoadingSkeleton rows={4} />}
        {error && (
          <AlertBanner variant="error" title="Could not fetch V2 model registry">
            {error}
          </AlertBanner>
        )}

        {!loading && !error && modelsData && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {modelsData.models.map((m) => (
              <Card
                key={m.model_id}
                title={m.display_name}
                subtitle={m.selected_model ?? 'Classifier'}
                action={
                  <Badge variant={m.available ? 'emerald' : 'rose'}>
                    {m.available ? 'Available' : 'Unavailable'}
                  </Badge>
                }
              >
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                      <div className="text-xs text-slate-500">Holdout Accuracy</div>
                      <div className="text-xl font-bold text-slate-900 mt-0.5">
                        {m.holdout_metrics.accuracy_percent !== undefined
                          ? `${m.holdout_metrics.accuracy_percent.toFixed(2)}%`
                          : 'N/A'}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                      <div className="text-xs text-slate-500">Macro F1</div>
                      <div className="text-xl font-bold text-slate-900 mt-0.5">
                        {m.holdout_metrics.macro_f1 !== undefined
                          ? m.holdout_metrics.macro_f1.toFixed(4)
                          : 'N/A'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-600 pt-1 border-t border-slate-100">
                    <span>Input Features</span>
                    <span className="font-semibold text-slate-800">
                      {m.feature_count}
                    </span>
                  </div>
                  {m.error && (
                    <p className="text-xs text-rose-600">{m.error}</p>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Explainable AI & Workflow Highlights */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card
          title="Why Three Separate Models?"
          subtitle="Controlled feature-ablation design"
        >
          <p className="text-sm text-slate-600 leading-relaxed">
            In UCI Dataset #544, target categories correlate strongly with
            anthropometric BMI (Height &amp; Weight). Separating{' '}
            <strong>Lifestyle-Only</strong> from <strong>Full-Feature</strong>{' '}
            and <strong>BMI-Only</strong> lets you inspect how much predictive
            signal comes from diet, physical activity, and family history alone
            versus body measurements.
          </p>
        </Card>

        <Card
          title="Explainable AI (SHAP) & Sensitivity"
          subtitle="Transparent local & global attributions"
        >
          <p className="text-sm text-slate-600 leading-relaxed">
            Every prediction can be inspected with model-specific SHAP feature
            contributions on the Explainability page, or tested under controlled
            input changes in the What-If Simulator. Feature attributions explain
            statistical model behavior — not causal health mechanisms.
          </p>
        </Card>
      </section>
    </div>
  );
};
