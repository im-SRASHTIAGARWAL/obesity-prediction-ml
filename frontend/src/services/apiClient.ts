import type {
  ModelId,
  ModelMode,
  V2ExplainResponse,
  V2FeaturesInput,
  V2GlobalShapResponse,
  V2HealthResponse,
  V2HistoryClearResponse,
  V2HistoryDeleteResponse,
  V2HistoryListResponse,
  V2HistoryRecord,
  V2HistorySaveRequest,
  V2ModelsResponse,
  V2PredictResponse,
  V2SimulateResponse,
} from '../types/api';

const BASE_URL = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '').replace(/\/+$/, '');

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let resp: Response;
  try {
    resp = await fetch(`${BASE_URL}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
      ...init,
    });
  } catch {
    throw new ApiError(
      'Unable to reach the ObesitySense V2 backend. Verify the FastAPI server is running.',
      0
    );
  }

  if (!resp.ok) {
    let msg = `Request failed with HTTP ${resp.status}.`;
    try {
      const errBody = await resp.json();
      if (typeof errBody?.detail === 'string') {
        msg = errBody.detail;
      } else if (Array.isArray(errBody?.detail) && errBody.detail.length > 0) {
        msg = errBody.detail
          .map((d: { loc?: string[]; msg?: string }) => `${d.loc?.slice(-1)[0] ?? 'field'}: ${d.msg}`)
          .join('; ');
      }
    } catch {
      // ignore JSON parse failure on error body
    }
    throw new ApiError(msg, resp.status);
  }

  return (await resp.json()) as T;
}

export const apiClient = {
  getHealth: () => requestJson<V2HealthResponse>('/api/v2/health'),
  getModels: () => requestJson<V2ModelsResponse>('/api/v2/models'),
  predict: (model_mode: ModelMode, features: V2FeaturesInput) =>
    requestJson<V2PredictResponse>('/api/v2/predict', {
      method: 'POST',
      body: JSON.stringify({ model_mode, features }),
    }),
  getGlobalShap: () => requestJson<V2GlobalShapResponse>('/api/v2/explain/global'),
  explain: (model_id: ModelId, features: V2FeaturesInput) =>
    requestJson<V2ExplainResponse>('/api/v2/explain', {
      method: 'POST',
      body: JSON.stringify({ model_id, features }),
    }),
  simulate: (
    model_mode: ModelMode,
    baseline: V2FeaturesInput,
    modified_fields: Partial<V2FeaturesInput>
  ) =>
    requestJson<V2SimulateResponse>('/api/v2/simulate', {
      method: 'POST',
      body: JSON.stringify({ model_mode, baseline, modified_fields }),
    }),
  getHistory: () => requestJson<V2HistoryListResponse>('/api/v2/history'),
  saveHistory: (payload: V2HistorySaveRequest) =>
    requestJson<V2HistoryRecord>('/api/v2/history', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteHistoryRecord: (id: string) =>
    requestJson<V2HistoryDeleteResponse>(`/api/v2/history/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  clearHistory: () =>
    requestJson<V2HistoryClearResponse>('/api/v2/history', {
      method: 'DELETE',
    }),
};
