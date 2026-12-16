import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, History, ShieldCheck, Trash2 } from 'lucide-react';
import { apiClient, ApiError } from '../services/apiClient';
import { V2HistoryListResponse } from '../types/api';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingSkeleton,
  Modal,
} from '../components/ui';

export const HistoryPage: React.FC = () => {
  const [data, setData] = useState<V2HistoryListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getHistory();
      setData(res);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(`Could not load history (${err.status}): ${err.message}`);
      } else {
        setError(
          err instanceof Error ? err.message : 'Unable to load assessment history.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const handleDeleteOne = async (id: string) => {
    if (deletingId) return;
    setDeletingId(id);
    setError(null);
    try {
      await apiClient.deleteHistoryRecord(id);
      setData((prev) =>
        prev
          ? {
              ...prev,
              total_count: Math.max(0, prev.total_count - 1),
              records: prev.records.filter((r) => r.id !== id),
            }
          : prev
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? `Delete failed (${err.status}): ${err.message}`
          : 'Unable to delete history record.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleClearAll = async () => {
    if (clearing) return;
    setClearing(true);
    setError(null);
    try {
      await apiClient.clearHistory();
      setData((prev) =>
        prev
          ? {
              ...prev,
              total_count: 0,
              records: [],
            }
          : prev
      );
      setClearModalOpen(false);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? `Clear failed (${err.status}): ${err.message}`
          : 'Unable to clear history.'
      );
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="space-y-6">
      <AlertBanner variant="info" title="Consent-Based Anonymized History">
        <div className="flex items-start gap-2">
          <ShieldCheck className="h-4 w-4 mt-0.5 shrink-0" />
          <span>
            {data?.privacy_note ??
              'Only predictions saved with explicit opt-in consent are stored. No names, emails, IP addresses, or personal identifiers are collected.'}{' '}
            {data?.retention_days
              ? `Records are automatically pruned after ${data.retention_days} days.`
              : ''}
          </span>
        </div>
      </AlertBanner>

      {error && (
        <AlertBanner variant="error" title="History Error">
          {error}
        </AlertBanner>
      )}

      <Card
        title="Saved Assessment Records"
        subtitle={
          data
            ? `${data.total_count} record${data.total_count === 1 ? '' : 's'} stored`
            : 'Loading saved records…'
        }
        action={
          data && data.records.length > 0 ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setClearModalOpen(true)}
            >
              <Trash2 className="h-4 w-4 text-rose-600" />
              Clear All History
            </Button>
          ) : undefined
        }
      >
        {loading && <LoadingSkeleton rows={4} />}

        {!loading && data && data.records.length === 0 && (
          <EmptyState
            icon={<History className="h-6 w-6" />}
            title="No saved predictions yet"
            description="Predictions are never saved automatically. Run a prediction and explicitly opt in to save an anonymized summary here."
            action={
              <Link
                to="/predict"
                className="inline-flex items-center gap-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 text-sm font-semibold"
              >
                <Activity className="h-4 w-4" />
                Go to Prediction Workspace
              </Link>
            }
          />
        )}

        {!loading && data && data.records.length > 0 && (
          <div className="space-y-4">
            {data.records.map((rec) => (
              <div
                key={rec.id}
                className="rounded-xl border border-slate-200 p-4 bg-slate-50/60 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">
                        {rec.predicted_label}
                      </span>
                      <Badge
                        variant={
                          rec.binary_grouping === 'Obese' ? 'amber' : 'emerald'
                        }
                      >
                        {rec.binary_grouping}
                      </Badge>
                      <Badge variant="neutral">{rec.model_mode}</Badge>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      Saved {new Date(rec.created_at).toLocaleString()} · BMI{' '}
                      {rec.bmi.toFixed(2)} kg/m²
                      {rec.top_class_score !== null
                        ? ` · Top Score ${(rec.top_class_score * 100).toFixed(1)}%`
                        : ''}
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={deletingId === rec.id}
                    onClick={() => void handleDeleteOne(rec.id)}
                    aria-label={`Delete history record ${rec.id}`}
                  >
                    <Trash2 className="h-4 w-4 text-rose-600" />
                    {deletingId === rec.id ? 'Deleting…' : 'Delete'}
                  </Button>
                </div>

                {rec.explanation_summary && (
                  <p className="text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-3 py-2">
                    <strong>Explanation summary:</strong>{' '}
                    {rec.explanation_summary}
                  </p>
                )}

                {rec.predictions.length > 1 && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {rec.predictions.map((p) => (
                      <div
                        key={p.model_id}
                        className="rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs"
                      >
                        <div className="text-slate-500">{p.display_name}</div>
                        <div className="font-semibold text-slate-800 mt-0.5">
                          {p.predicted_label ?? p.predicted_class ?? '—'}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={clearModalOpen}
        title="Clear All Saved History?"
        onClose={() => setClearModalOpen(false)}
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            This will permanently delete all {data?.total_count ?? 0} saved
            anonymized assessment records from local storage. This action
            cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setClearModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              loading={clearing}
              onClick={() => void handleClearAll()}
            >
              Confirm Clear All
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
