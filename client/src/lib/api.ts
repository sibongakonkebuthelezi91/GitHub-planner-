import type {
  DashboardResponse,
  EnvScope,
  EnvVariable,
  IntegrationItem,
  NotificationSettings,
  RagResponse,
  RepositoriesResponse,
  SettingsResponse,
  SprintsResponse,
  WebhookEndpoint,
  WebhooksResponse,
} from '../types';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      // keep default status message
    }
    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

export const api = {
  getDashboard: () => request<DashboardResponse>('/api/dashboard'),

  getSprints: () => request<SprintsResponse>('/api/sprints'),

  getRepositories: () => request<RepositoriesResponse>('/api/repositories'),

  addRepository: (payload: { url: string; hasDocs: boolean; defaultBranch?: string }) =>
    request<RepositoriesResponse>('/api/repositories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  syncRepositories: () =>
    request<RepositoriesResponse>('/api/repositories/sync', {
      method: 'POST',
    }),

  getRag: () => request<RagResponse>('/api/rag'),

  reindexRag: () =>
    request<RagResponse>('/api/rag/reindex', {
      method: 'POST',
    }),

  reconnectRagSource: (id: string) =>
    request<RagResponse>(`/api/rag/sources/${encodeURIComponent(id)}/reconnect`, {
      method: 'POST',
    }),

  getWebhooks: (filter: 'all' | 'delivered' | 'failed' = 'all') =>
    request<WebhooksResponse>(`/api/webhooks?filter=${filter}`),

  createWebhook: (payload: { name: string; url: string; events: string[] }) =>
    request<{ endpoint: WebhookEndpoint } & WebhooksResponse>('/api/webhooks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  toggleWebhookEndpoint: (id: string, active?: boolean) =>
    request<{ endpoint: WebhookEndpoint }>(`/api/webhooks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ active }),
    }),

  deleteWebhook: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/api/webhooks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  toggleAlertRule: (id: string, enabled?: boolean) =>
    request<{ rule: { id: string; enabled: boolean } }>(
      `/api/webhooks/rules/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ enabled }),
      },
    ),

  getSettings: () => request<SettingsResponse>('/api/settings'),

  toggleIntegration: (id: string, connected?: boolean) =>
    request<{ integration: IntegrationItem }>(
      `/api/settings/integrations/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ connected }),
      },
    ),

  updateNotifications: (payload: {
    paused?: boolean;
    preferenceId?: string;
    channel?: 'email' | 'slack' | 'inApp';
    value?: boolean;
  }) =>
    request<{ notifications: NotificationSettings }>('/api/settings/notifications', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  addEnvVar: (payload: { key: string; value: string; scope: EnvScope }) =>
    request<{ variable: EnvVariable }>('/api/settings/env', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteEnvVar: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/api/settings/env/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};
