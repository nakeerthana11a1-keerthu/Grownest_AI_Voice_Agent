import type {
  AgentSettings,
  AnalyticsOverview,
  AudioSampleMetadata,
  CallDirection,
  CallRecord,
  ChannelType,
  CustomerDocument,
  ExtractedCallState,
  Language,
  QualificationResult,
  QualificationRule,
  ScenarioDefinition,
  ScenarioRunResult,
  SystemStatus,
  TranscriptTurn,
  TurnEventType,
} from '../types';

const API_BASE = import.meta.env.VITE_API_URL || '';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      msg = body.detail || body.message || msg;
    } catch {
      // ignore json parse failure
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getSystemStatus: () => request<SystemStatus>('/api/system/status'),
  getAnalytics: () => request<AnalyticsOverview>('/api/analytics/overview'),

  // Settings
  getSettings: () => request<AgentSettings>('/api/settings'),
  updateSettings: (payload: Partial<AgentSettings>) =>
    request<AgentSettings>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  resetSettings: () => request<AgentSettings>('/api/settings/reset', { method: 'POST' }),

  // Customers
  listCustomers: (params?: { search?: string; status?: string; language?: string }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.status && params.status !== 'all') qs.set('status', params.status);
    if (params?.language && params.language !== 'all') qs.set('language', params.language);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return request<CustomerDocument[]>(`/api/customers${query}`);
  },
  createCustomer: (payload: Partial<CustomerDocument>) =>
    request<CustomerDocument>('/api/customers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCustomer: (id: string, payload: Partial<CustomerDocument>) =>
    request<CustomerDocument>(`/api/customers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteCustomer: (id: string) =>
    request<{ deleted: boolean }>(`/api/customers/${id}`, { method: 'DELETE' }),
  getCustomerCalls: (id: string) => request<CallRecord[]>(`/api/customers/${id}/calls`),

  // Calls
  listCalls: (params?: { status?: string; outcome?: string; language?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.status && params.status !== 'all') qs.set('status', params.status);
    if (params?.outcome && params.outcome !== 'all') qs.set('outcome', params.outcome);
    if (params?.language && params.language !== 'all') qs.set('language', params.language);
    if (params?.search) qs.set('search', params.search);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return request<CallRecord[]>(`/api/calls${query}`);
  },
  getCall: (id: string) => request<CallRecord>(`/api/calls/${id}`),
  deleteCall: (id: string) => request<{ deleted: boolean }>(`/api/calls/${id}`, { method: 'DELETE' }),

  // Voice Agent
  startCall: (payload: {
    customer_id?: string | null;
    customer_phone?: string | null;
    language: Language;
    call_direction?: CallDirection;
    channel?: ChannelType;
    audio_consent_permitted: boolean;
    scenario_id?: string | null;
  }) =>
    request<{ call: CallRecord; greeting_turn: TranscriptTurn }>('/api/agent/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  sendTurn: (payload: {
    call_id: string;
    user_text: string;
    event_type: TurnEventType;
    requested_language?: Language | null;
    simulate_api_error?: boolean;
  }) =>
    request<{ call: CallRecord; agent_turn: TranscriptTurn; call_ended: boolean }>('/api/agent/turn', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  endCall: (payload: { call_id: string; duration_seconds?: number; reason?: string }) =>
    request<{ call: CallRecord }>('/api/agent/end', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Permitted Audio Upload
  uploadAudioSample: async (formData: FormData): Promise<AudioSampleMetadata> => {
    const res = await fetch(`${API_BASE}/api/audio/upload`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.detail || `Audio upload failed (${res.status})`);
    }
    return res.json();
  },

  // Qualification Rules
  listRules: () => request<QualificationRule[]>('/api/rules'),
  createRule: (payload: Partial<QualificationRule>) =>
    request<QualificationRule>('/api/rules', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateRule: (id: string, payload: Partial<QualificationRule>) =>
    request<QualificationRule>(`/api/rules/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteRule: (id: string) => request<{ deleted: boolean }>(`/api/rules/${id}`, { method: 'DELETE' }),
  evaluateLead: (state: Partial<ExtractedCallState>) =>
    request<QualificationResult>('/api/rules/evaluate', {
      method: 'POST',
      body: JSON.stringify(state),
    }),

  // Scenarios
  listScenarios: () => request<ScenarioDefinition[]>('/api/scenarios'),
  runScenario: (id: string) =>
    request<ScenarioRunResult>(`/api/scenarios/${id}/run`, { method: 'POST' }),
  runAllScenarios: () => request<ScenarioRunResult[]>('/api/scenarios/run-all', { method: 'POST' }),
};

export function formatCurrencyINR(amount?: number | null): string {
  if (amount === null || amount === undefined) return '—';
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '0s';
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}
