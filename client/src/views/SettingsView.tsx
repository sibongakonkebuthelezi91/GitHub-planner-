import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  Trash2,
  Webhook,
} from 'lucide-react';
import { api } from '../lib/api';
import type { EnvScope, SettingsResponse } from '../types';
import { ErrorBanner, LoadingSkeleton } from '../components/Feedback';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';
import { ToggleSwitch } from '../components/ToggleSwitch';

function maskValue(value: string): string {
  if (value.length <= 6) return '••••••••';
  return `${'•'.repeat(16)}${value.slice(-4)}`;
}

export const SettingsView: React.FC = () => {
  const [data, setData] = useState<SettingsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  // Webhook add modal
  const [webhookModalOpen, setWebhookModalOpen] = useState(false);
  const [whName, setWhName] = useState('');
  const [whUrl, setWhUrl] = useState('');
  const [whEvents, setWhEvents] = useState('push, pr.merged, container.degraded');

  // Env var add modal
  const [envModalOpen, setEnvModalOpen] = useState(false);
  const [envKey, setEnvKey] = useState('');
  const [envValue, setEnvValue] = useState('');
  const [envScope, setEnvScope] = useState<EnvScope>('Project');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.getSettings());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleToggleIntegration = async (id: string) => {
    if (!data) return;
    try {
      const { integration } = await api.toggleIntegration(id);
      setData({
        ...data,
        integrations: data.integrations.map((i) => (i.id === id ? integration : i)),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to toggle integration.');
    }
  };

  const handleAddWebhook = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!data || !whUrl.trim()) return;
    try {
      const events = whEvents
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const result = await api.createWebhook({
        name: whName.trim() || 'Custom Endpoint',
        url: whUrl.trim(),
        events,
      });
      setData({
        ...data,
        webhookEndpoints: result.endpoints,
      });
      setWhName('');
      setWhUrl('');
      setWebhookModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create webhook endpoint.');
    }
  };

  const handleToggleWebhook = async (id: string) => {
    if (!data) return;
    try {
      const { endpoint } = await api.toggleWebhookEndpoint(id);
      setData({
        ...data,
        webhookEndpoints: data.webhookEndpoints.map((w) => (w.id === id ? endpoint : w)),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to toggle webhook.');
    }
  };

  const handleDeleteWebhook = async (id: string) => {
    if (!data) return;
    try {
      await api.deleteWebhook(id);
      setData({
        ...data,
        webhookEndpoints: data.webhookEndpoints.filter((w) => w.id !== id),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete webhook.');
    }
  };

  const handleTogglePause = async () => {
    if (!data) return;
    try {
      const { notifications } = await api.updateNotifications({
        paused: !data.notifications.paused,
      });
      setData({ ...data, notifications });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update notifications.');
    }
  };

  const handleToggleChannel = async (
    preferenceId: string,
    channel: 'email' | 'slack' | 'inApp',
    currentValue: boolean,
  ) => {
    if (!data) return;
    try {
      const { notifications } = await api.updateNotifications({
        preferenceId,
        channel,
        value: !currentValue,
      });
      setData({ ...data, notifications });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update preference.');
    }
  };

  const handleAddEnv = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!data || !envKey.trim() || !envValue.trim()) return;
    try {
      const { variable } = await api.addEnvVar({
        key: envKey.trim(),
        value: envValue.trim(),
        scope: envScope,
      });
      setData({
        ...data,
        envVars: [variable, ...data.envVars],
      });
      setEnvKey('');
      setEnvValue('');
      setEnvScope('Project');
      setEnvModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add environment variable.');
    }
  };

  const handleDeleteEnv = async (id: string) => {
    if (!data) return;
    try {
      await api.deleteEnvVar(id);
      setData({
        ...data,
        envVars: data.envVars.filter((v) => v.id !== id),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete environment variable.');
    }
  };

  if (loading) return <LoadingSkeleton label="Loading workspace settings…" />;
  if (error && !data) {
    return <ErrorBanner message={error} onRetry={() => void load()} />;
  }
  if (!data) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Settings</h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage integrations, outbound webhook endpoints, notifications, and environment secrets
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}

      {/* 2x2 Integrations Grid */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-white">Integrations</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {data.integrations.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-xl border border-[#232A3D] bg-[#131826] p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-white">{item.name}</h3>
                      <StatusBadge
                        tone={item.connected ? 'healthy' : 'neutral'}
                        label={item.connected ? 'Connected' : 'Disconnected'}
                      />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">{item.category}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleToggleIntegration(item.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      item.connected
                        ? 'border border-[#232A3D] bg-[#0B0E17] text-slate-300 hover:border-[#EF4444]/40 hover:text-[#F87171]'
                        : 'bg-[#6366F1] text-white hover:bg-[#818CF8]'
                    }`}
                  >
                    {item.connected ? 'Disconnect' : 'Connect'}
                  </button>
                </div>
                <p className="mt-3 text-xs text-slate-400">{item.description}</p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-[#232A3D] pt-3 text-[11px] text-slate-400">
                <span className="font-mono">{item.accountLabel}</span>
                <span>Synced: {item.lastSynced}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Webhook Endpoints List (Add / Toggle / Delete) */}
      <section className="rounded-xl border border-[#232A3D] bg-[#131826]">
        <div className="flex flex-col gap-3 border-b border-[#232A3D] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Webhook className="h-4 w-4 text-[#818CF8]" />
            <h2 className="text-base font-semibold text-white">Webhook endpoints</h2>
          </div>
          <button
            type="button"
            onClick={() => setWebhookModalOpen(true)}
            className="inline-flex items-center gap-1.5 self-start rounded-lg bg-[#6366F1] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#818CF8] sm:self-auto cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add endpoint
          </button>
        </div>

        <div className="divide-y divide-[#232A3D]">
          {data.webhookEndpoints.map((ep) => (
            <div
              key={ep.id}
              className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-white">{ep.name}</span>
                  {ep.lastStatus !== null && (
                    <span
                      className={`font-mono text-[11px] font-semibold ${
                        ep.lastStatus >= 400 ? 'text-[#F87171]' : 'text-[#34D399]'
                      }`}
                    >
                      HTTP {ep.lastStatus}
                    </span>
                  )}
                  <span className="font-mono text-[11px] text-slate-500">{ep.secretHint}</span>
                </div>
                <p className="mt-1 truncate font-mono text-xs text-slate-400">{ep.url}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {ep.events.map((ev) => (
                    <span
                      key={ev}
                      className="rounded border border-[#232A3D] bg-[#0B0E17] px-1.5 py-0.5 font-mono text-[10px] text-slate-300"
                    >
                      {ev}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-3">
                <span className="text-[11px] text-slate-500">{ep.lastTriggered}</span>
                <ToggleSwitch
                  checked={ep.active}
                  onChange={() => void handleToggleWebhook(ep.id)}
                  ariaLabel={`Toggle ${ep.name}`}
                />
                <button
                  type="button"
                  onClick={() => void handleDeleteWebhook(ep.id)}
                  aria-label={`Delete ${ep.name}`}
                  className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-[#EF4444]/15 hover:text-[#F87171] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Notifications Matrix */}
      <section className="rounded-xl border border-[#232A3D] bg-[#131826]">
        <div className="flex flex-col gap-3 border-b border-[#232A3D] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#818CF8]" />
            <div>
              <h2 className="text-base font-semibold text-white">Notifications</h2>
              <p className="text-xs text-slate-400">
                Choose delivery channels per event category
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-lg border border-[#232A3D] bg-[#0B0E17] px-3 py-2">
            <span className="text-xs font-medium text-slate-300">
              Pause all notifications
            </span>
            <ToggleSwitch
              checked={data.notifications.paused}
              onChange={() => void handleTogglePause()}
              ariaLabel="Pause all notifications"
            />
          </div>
        </div>

        <div className={`overflow-x-auto ${data.notifications.paused ? 'opacity-50' : ''}`}>
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#232A3D] text-xs font-medium text-slate-400">
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3 text-center">Email</th>
                <th className="px-5 py-3 text-center">Slack</th>
                <th className="px-5 py-3 text-center">In-app</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232A3D]">
              {data.notifications.preferences.map((pref) => (
                <tr key={pref.id} className="hover:bg-[#0F131F]/60">
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-white">{pref.event}</div>
                    <div className="text-xs text-slate-400">{pref.description}</div>
                  </td>
                  {(['email', 'slack', 'inApp'] as const).map((channel) => (
                    <td key={channel} className="px-5 py-3.5 text-center">
                      <input
                        type="checkbox"
                        checked={pref[channel]}
                        disabled={data.notifications.paused}
                        onChange={() =>
                          void handleToggleChannel(pref.id, channel, pref[channel])
                        }
                        aria-label={`${pref.event} via ${channel}`}
                        className="h-4 w-4 rounded border-[#232A3D] bg-[#0B0E17] accent-[#6366F1] cursor-pointer disabled:cursor-not-allowed"
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Environment Variables Table */}
      <section className="rounded-xl border border-[#232A3D] bg-[#131826]">
        <div className="flex flex-col gap-3 border-b border-[#232A3D] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#818CF8]" />
            <h2 className="text-base font-semibold text-white">Environment variables</h2>
          </div>
          <button
            type="button"
            onClick={() => setEnvModalOpen(true)}
            className="inline-flex items-center gap-1.5 self-start rounded-lg bg-[#6366F1] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#818CF8] sm:self-auto cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add variable
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#232A3D] text-xs font-medium text-slate-400">
                <th className="px-5 py-3">Key</th>
                <th className="px-5 py-3">Value</th>
                <th className="px-5 py-3">Scope</th>
                <th className="px-5 py-3 text-right">Updated</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232A3D]">
              {data.envVars.map((env) => {
                const revealed = Boolean(revealedIds[env.id]);
                return (
                  <tr key={env.id} className="hover:bg-[#0F131F]/60">
                    <td className="px-5 py-3.5 font-mono text-xs font-medium text-white">
                      {env.key}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-300">
                      <span className="break-all">
                        {revealed ? env.value : maskValue(env.value)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge
                        tone={env.scope === 'Global' ? 'indigo' : 'neutral'}
                        label={env.scope}
                        dot={false}
                      />
                    </td>
                    <td className="px-5 py-3.5 text-right text-xs text-slate-400 whitespace-nowrap">
                      {env.updatedAt}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedIds((prev) => ({
                              ...prev,
                              [env.id]: !prev[env.id],
                            }))
                          }
                          aria-label={revealed ? `Hide ${env.key}` : `Show ${env.key}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-[#232A3D] hover:text-white cursor-pointer"
                        >
                          {revealed ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteEnv(env.id)}
                          aria-label={`Delete ${env.key}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-[#EF4444]/15 hover:text-[#F87171] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add Webhook Endpoint Modal */}
      <Modal
        open={webhookModalOpen}
        title="Add webhook endpoint"
        subtitle="Receive signed JSON payloads for repository and container events."
        onClose={() => setWebhookModalOpen(false)}
      >
        <form onSubmit={(e) => void handleAddWebhook(e)} className="space-y-4">
          <div>
            <label htmlFor="wh-name" className="block text-xs font-medium text-slate-300">
              Endpoint name
            </label>
            <input
              id="wh-name"
              type="text"
              value={whName}
              onChange={(e) => setWhName(e.target.value)}
              placeholder="PagerDuty Incident Bridge"
              className="mt-1.5 w-full rounded-lg border border-[#232A3D] bg-[#0B0E17] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-[#6366F1] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="wh-url" className="block text-xs font-medium text-slate-300">
              Target URL
            </label>
            <input
              id="wh-url"
              type="url"
              required
              value={whUrl}
              onChange={(e) => setWhUrl(e.target.value)}
              placeholder="https://example.com/webhooks/planner"
              className="mt-1.5 w-full rounded-lg border border-[#232A3D] bg-[#0B0E17] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-[#6366F1] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="wh-events" className="block text-xs font-medium text-slate-300">
              Events (comma-separated)
            </label>
            <input
              id="wh-events"
              type="text"
              value={whEvents}
              onChange={(e) => setWhEvents(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#232A3D] bg-[#0B0E17] px-3 py-2 font-mono text-xs text-white focus:border-[#6366F1] focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setWebhookModalOpen(false)}
              className="rounded-lg border border-[#232A3D] px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#6366F1] px-4 py-2 text-xs font-medium text-white hover:bg-[#818CF8] cursor-pointer"
            >
              Create endpoint
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Environment Variable Modal */}
      <Modal
        open={envModalOpen}
        title="Add environment variable"
        subtitle="Encrypted at rest and masked by default in workspace settings."
        onClose={() => setEnvModalOpen(false)}
      >
        <form onSubmit={(e) => void handleAddEnv(e)} className="space-y-4">
          <div>
            <label htmlFor="env-key" className="block text-xs font-medium text-slate-300">
              Key
            </label>
            <input
              id="env-key"
              type="text"
              required
              value={envKey}
              onChange={(e) => setEnvKey(e.target.value)}
              placeholder="PINECONE_API_KEY"
              className="mt-1.5 w-full rounded-lg border border-[#232A3D] bg-[#0B0E17] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-[#6366F1] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="env-value" className="block text-xs font-medium text-slate-300">
              Value
            </label>
            <input
              id="env-value"
              type="text"
              required
              value={envValue}
              onChange={(e) => setEnvValue(e.target.value)}
              placeholder="Enter secret value"
              className="mt-1.5 w-full rounded-lg border border-[#232A3D] bg-[#0B0E17] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-[#6366F1] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="env-scope" className="block text-xs font-medium text-slate-300">
              Scope
            </label>
            <select
              id="env-scope"
              value={envScope}
              onChange={(e) => setEnvScope(e.target.value as EnvScope)}
              className="mt-1.5 w-full rounded-lg border border-[#232A3D] bg-[#0B0E17] px-3 py-2 text-xs text-white focus:border-[#6366F1] focus:outline-none"
            >
              <option value="Global">Global</option>
              <option value="Project">Project</option>
            </select>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setEnvModalOpen(false)}
              className="rounded-lg border border-[#232A3D] px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#6366F1] px-4 py-2 text-xs font-medium text-white hover:bg-[#818CF8] cursor-pointer"
            >
              Save variable
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
