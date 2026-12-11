import type {
  AlertItem,
  AnomalyItem,
  AuthUser,
  BatchExpiryItem,
  DashboardData,
  DecisionBrief,
  DigitalTwinData,
  ExpirySummary,
  Facility,
  FacilityCreatePayload,
  ForecastItem,
  InventoryItem,
  LpOptimizerResponse,
  Medicine,
  OrchestrationResponse,
  ProcurementRecommendation,
  PurchaseOrder,
  RagAskResponse,
  RedistributionProposal,
  ReportsAnalyticsData,
  SettingsData,
  SimulationExecuteResponse,
  SimulationState,
  ThresholdSettings,
  TransferLogItem,
  UserContext,
  WhatIfResponse,
} from '../types';

export function getErrorMessage(err: unknown, fallback = 'An unexpected error occurred.'): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === 'string' && err) return err;
  return fallback;
}

export function normalizeApiBase(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(withScheme);
    if (!url.hostname.includes('.') && url.hostname !== 'localhost') {
      url.hostname = `${url.hostname}.onrender.com`;
    }
    return url.toString().replace(/\/+$/, '');
  } catch {
    return withScheme;
  }
}

const API_BASE = normalizeApiBase(import.meta.env.VITE_API_URL || '');

let activeToken: string | null =
  typeof window !== 'undefined' ? window.localStorage.getItem('medistock_token') : null;

export function setAuthToken(token: string | null) {
  activeToken = token;
  if (typeof window !== 'undefined') {
    if (token) window.localStorage.setItem('medistock_token', token);
    else window.localStorage.removeItem('medistock_token');
  }
}

export function getAuthToken(): string | null {
  return activeToken;
}

let activeUser: UserContext = {
  username: 'admin',
  role: 'Admin',
  facilityId: null,
};

export function setApiUserContext(user: UserContext) {
  activeUser = user;
}

export function getApiUserContext(): UserContext {
  return activeUser;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
    ...(options.headers as Record<string, string> | undefined),
  };

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const controller = new AbortController();
  const timeoutId = typeof window !== 'undefined' ? window.setTimeout(() => controller.abort(), 60000) : null;
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${normalizedPath}`, {
      ...options,
      headers,
      signal: options.signal ?? controller.signal,
    });
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Request timed out while waiting for the API server. Please retry.');
    }
    if (err instanceof TypeError) {
      throw new Error(
        'Unable to reach the MediStock API server (network or CORS error). Please verify the backend is awake and retry.'
      );
    }
    throw err;
  } finally {
    if (timeoutId !== null) window.clearTimeout(timeoutId);
  }

  if (!res.ok) {
    if (res.status === 401 && activeToken && !path.includes('/api/auth/login')) {
      setAuthToken(null);
    }
    let detail = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      if (err?.detail) detail = err.detail;
    } catch {
      // ignore non-json error body
    }
    throw new Error(detail);
  }
  return res.json();
}

export const api = {
  login: async (username: string, password: string) => {
    const res = await request<{ access_token: string; token_type: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setAuthToken(res.access_token);
    return res;
  },
  register: (payload: { username: string; full_name: string; email: string; password: string }) =>
    request<{ id: number; username: string; role: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMe: () => request<AuthUser>('/api/auth/me'),

  getDashboard: (facilityId?: number | null) =>
    request<DashboardData>(`/api/dashboard${facilityId ? `?facility_id=${facilityId}` : ''}`),

  getFacilities: (search?: string, region?: string) => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (region && region !== 'All') params.set('region', region);
    const qs = params.toString();
    return request<Facility[]>(`/api/facilities${qs ? `?${qs}` : ''}`);
  },
  createFacility: (payload: FacilityCreatePayload) =>
    request<Facility>('/api/facilities', { method: 'POST', body: JSON.stringify(payload) }),

  getMedicines: () => request<Medicine[]>('/api/medicines'),
  getInventory: (params: { facilityId?: number | null; category?: string; risk?: string; search?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.facilityId) qs.set('facility_id', String(params.facilityId));
    if (params.category && params.category !== 'All') qs.set('category', params.category);
    if (params.risk && params.risk !== 'All') qs.set('risk_level', params.risk);
    if (params.search) qs.set('search', params.search);
    const s = qs.toString();
    return request<InventoryItem[]>(`/api/inventory${s ? `?${s}` : ''}`);
  },
  updateInventory: (id: number, payload: { current_stock: number; safety_stock?: number; incoming_order_qty?: number }) =>
    request<InventoryItem>(`/api/inventory/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  getForecasts: (params: { facilityId?: number | null; risk?: string; search?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.facilityId) qs.set('facility_id', String(params.facilityId));
    if (params.risk && params.risk !== 'All') qs.set('risk_level', params.risk);
    if (params.search) qs.set('search', params.search);
    const s = qs.toString();
    return request<ForecastItem[]>(`/api/forecasts${s ? `?${s}` : ''}`);
  },
  getForecastDetail: (facilityId: number, medicineId: number) =>
    request<ForecastItem>(`/api/forecasts/${facilityId}/${medicineId}`),
  refreshForecasts: () => request<{ refreshed_count: number }>('/api/forecasts/refresh', { method: 'POST' }),

  getExpiry: (params: { facilityId?: number | null; status?: string; search?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.facilityId) qs.set('facility_id', String(params.facilityId));
    if (params.status && params.status !== 'All') qs.set('status_filter', params.status);
    if (params.search) qs.set('search', params.search);
    const s = qs.toString();
    return request<{ summary: ExpirySummary; items: BatchExpiryItem[] }>(`/api/expiry${s ? `?${s}` : ''}`);
  },
  toggleQuarantine: (batchId: number) =>
    request<{ id: number; batch_number: string; is_quarantined: boolean }>(`/api/expiry/${batchId}/quarantine`, {
      method: 'POST',
    }),

  getProposals: (statusFilter?: string) =>
    request<RedistributionProposal[]>(
      `/api/redistribution/proposals${statusFilter && statusFilter !== 'All' ? `?status_filter=${statusFilter}` : ''}`
    ),
  generateProposals: () => request<{ generated_count: number }>('/api/redistribution/generate', { method: 'POST' }),
  approveProposal: (id: number) =>
    request<RedistributionProposal>(`/api/redistribution/proposals/${id}/approve`, { method: 'POST' }),
  rejectProposal: (id: number, notes?: string) =>
    request<RedistributionProposal>(`/api/redistribution/proposals/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ notes }),
    }),
  getTransfers: () => request<TransferLogItem[]>('/api/redistribution/transfers'),

  getProcurementRecs: (facilityId?: number | null) =>
    request<ProcurementRecommendation[]>(
      `/api/procurement/recommendations${facilityId ? `?facility_id=${facilityId}` : ''}`
    ),
  getPurchaseOrders: () => request<PurchaseOrder[]>('/api/procurement/orders'),
  createPurchaseOrder: (payload: { facility_id: number; medicine_id: number; quantity: number; priority: string; notes?: string }) =>
    request<PurchaseOrder>('/api/procurement/orders', { method: 'POST', body: JSON.stringify(payload) }),

  getDecisionBriefs: () => request<DecisionBrief[]>('/api/ai/briefs'),
  askAI: (question: string) =>
    request<{ question: string; answer: string; supporting_facts: string[]; recommended_actions: string[]; engine: string }>(
      '/api/ai/ask',
      { method: 'POST', body: JSON.stringify({ question }) }
    ),

  getAlerts: (params: { severity?: string; alertType?: string; includeResolved?: boolean } = {}) => {
    const qs = new URLSearchParams();
    if (params.severity && params.severity !== 'All') qs.set('severity', params.severity);
    if (params.alertType && params.alertType !== 'All') qs.set('alert_type', params.alertType);
    if (params.includeResolved) qs.set('include_resolved', 'true');
    const s = qs.toString();
    return request<AlertItem[]>(`/api/alerts${s ? `?${s}` : ''}`);
  },
  resolveAlert: (id: number) => request<{ id: number; is_resolved: boolean }>(`/api/alerts/${id}/resolve`, { method: 'POST' }),

  getReports: (facilityId?: number | null) =>
    request<ReportsAnalyticsData>(`/api/reports/analytics${facilityId ? `?facility_id=${facilityId}` : ''}`),

  getSettings: () => request<SettingsData>('/api/settings'),
  updateThresholds: (payload: ThresholdSettings) =>
    request<SettingsData>('/api/settings/thresholds', { method: 'PUT', body: JSON.stringify(payload) }),

  getSimulationState: () => request<SimulationState>('/api/simulation/state'),
  executeSimulationTransfer: () => request<SimulationExecuteResponse>('/api/simulation/execute', { method: 'POST' }),
  resetSimulation: () =>
    request<SimulationState>('/api/simulation/reset', {
      method: 'POST',
      body: JSON.stringify({ confirm: 'RESET_SIMULATION' }),
    }),

  getAnomalies: (facilityId?: number | null) =>
    request<AnomalyItem[]>(`/api/anomalies${facilityId ? `?facility_id=${facilityId}` : ''}`),
  runLpOptimizer: () => request<LpOptimizerResponse>('/api/optimizer/solve'),
  orchestrateAgents: () => request<OrchestrationResponse>('/api/agents/orchestrate'),
  ragAsk: (question: string) =>
    request<RagAskResponse>('/api/ai/rag', { method: 'POST', body: JSON.stringify({ question }) }),
  getDigitalTwin: () => request<DigitalTwinData>('/api/digital-twin'),
  runWhatIf: (payload: {
    scenario_type: string;
    demand_increase_pct?: number;
    supplier_delay_days?: number;
    blocked_facility_id?: number;
  }) =>
    request<WhatIfResponse>('/api/what-if/run', { method: 'POST', body: JSON.stringify(payload) }),
};
