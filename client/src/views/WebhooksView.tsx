import React, { useCallback, useEffect, useState } from 'react';
import { BellRing, Plug, Webhook } from 'lucide-react';
import { api } from '../lib/api';
import type { WebhooksResponse } from '../types';
import { ErrorBanner, LoadingSkeleton } from '../components/Feedback';
import { StatusBadge } from '../components/StatusBadge';
import { ToggleSwitch } from '../components/ToggleSwitch';

type EventFilter = 'all' | 'delivered' | 'failed';

export const WebhooksView: React.FC = () => {
  const [data, setData] = useState<WebhooksResponse | null>(null);
  const [filter, setFilter] = useState<EventFilter>('all');
  const [loading, setLoading] = useState(true);
  const [filtering, setFiltering] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (nextFilter: EventFilter, isFilterSwitch = false) => {
    if (isFilterSwitch) setFiltering(true);
    else setLoading(true);
    setError(null);
    try {
      const response = await api.getWebhooks(nextFilter);
      setData(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load webhooks.');
    } finally {
      setLoading(false);
      setFiltering(false);
    }
  }, []);

  useEffect(() => {
    void load('all');
  }, [load]);

  const handleFilterChange = (next: EventFilter) => {
    setFilter(next);
    void load(next, true);
  };

  const handleToggleRule = async (id: string) => {
    if (!data) return;
    try {
      const { rule } = await api.toggleAlertRule(id);
      setData({
        ...data,
        alertRules: data.alertRules.map((item) =>
          item.id === id ? { ...item, enabled: rule.enabled } : item,
        ),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update alert rule.');
    }
  };

  const handleToggleIntegration = async (id: string) => {
    if (!data) return;
    try {
      const { integration } = await api.toggleIntegration(id);
      setData({
        ...data,
        integrations: data.integrations.map((item) =>
          item.id === id ? integration : item,
        ),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update integration.');
    }
  };

  if (loading) return <LoadingSkeleton label="Loading webhooks & alert rules…" />;
  if (error && !data) {
    return <ErrorBanner message={error} onRetry={() => void load(filter)} />;
  }
  if (!data) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Webhooks & integrations
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Alert routing rules, connected provider quick toggles, and live delivery log
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void load(filter)} />}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Alert Rules */}
        <section className="rounded-xl border border-[#232A3D] bg-[#131826] p-5 xl:col-span-2">
          <div className="mb-4 flex items-center gap-2">
            <BellRing className="h-4 w-4 text-[#818CF8]" />
            <h2 className="text-base font-semibold text-white">Alert rules</h2>
          </div>

          <div className="divide-y divide-[#232A3D]">
            {data.alertRules.map((rule) => (
              <div
                key={rule.id}
                className="flex items-start justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-white">{rule.name}</span>
                    <span className="rounded border border-[#232A3D] bg-[#0B0E17] px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                      {rule.threshold}
                    </span>
                    <span className="text-[11px] text-slate-500">via {rule.channel}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{rule.description}</p>
                </div>
                <ToggleSwitch
                  checked={rule.enabled}
                  onChange={() => void handleToggleRule(rule.id)}
                  ariaLabel={`Toggle ${rule.name}`}
                />
              </div>
            ))}
          </div>
        </section>

        {/* Integrations Quick Toggles */}
        <section className="rounded-xl border border-[#232A3D] bg-[#131826] p-5">
          <div className="mb-4 flex items-center gap-2">
            <Plug className="h-4 w-4 text-[#818CF8]" />
            <h2 className="text-base font-semibold text-white">Integrations</h2>
          </div>

          <div className="divide-y divide-[#232A3D]">
            {data.integrations.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white">{item.name}</p>
                  <p className="truncate font-mono text-[11px] text-slate-400">
                    {item.connected ? item.accountLabel : 'Disconnected'}
                  </p>
                </div>
                <ToggleSwitch
                  checked={item.connected}
                  onChange={() => void handleToggleIntegration(item.id)}
                  ariaLabel={`Toggle ${item.name} integration`}
                />
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Event Log Table with API-backed All / Delivered / Failed Filters */}
      <section className="rounded-xl border border-[#232A3D] bg-[#131826]">
        <div className="flex flex-col gap-3 border-b border-[#232A3D] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Webhook className="h-4 w-4 text-[#818CF8]" />
            <h2 className="text-base font-semibold text-white">Event log</h2>
          </div>

          <div className="inline-flex rounded-lg border border-[#232A3D] bg-[#0B0E17] p-1">
            {(['all', 'delivered', 'failed'] as const).map((tab) => {
              const active = filter === tab;
              const label =
                tab === 'all' ? 'All' : tab === 'delivered' ? 'Delivered' : 'Failed';
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => handleFilterChange(tab)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#6366F1] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {label}{' '}
                  <span className="ml-1 font-mono text-[10px] opacity-80">
                    {data.counts[tab]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className={`overflow-x-auto transition-opacity ${filtering ? 'opacity-60' : 'opacity-100'}`}>
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#232A3D] text-xs font-medium text-slate-400">
                <th className="px-5 py-3">Event</th>
                <th className="px-5 py-3">Endpoint</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">HTTP</th>
                <th className="px-5 py-3 text-right">Latency</th>
                <th className="px-5 py-3 text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232A3D]">
              {data.events.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-400">
                    No webhook deliveries match this filter.
                  </td>
                </tr>
              ) : (
                data.events.map((evt) => (
                  <tr key={evt.id} className="hover:bg-[#0F131F]/60">
                    <td className="px-5 py-3.5">
                      <div className="font-mono text-xs font-medium text-white">
                        {evt.event}
                      </div>
                      <div className="mt-0.5 truncate font-mono text-[11px] text-slate-500 max-w-xs">
                        {evt.payloadPreview}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="text-xs text-slate-200">{evt.endpoint}</div>
                      <div className="font-mono text-[11px] text-slate-500">{evt.repo}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge
                        tone={evt.status === 'delivered' ? 'healthy' : 'failed'}
                        label={evt.status === 'delivered' ? 'Delivered' : 'Failed'}
                      />
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`font-mono text-xs font-semibold ${
                          evt.httpCode >= 400 ? 'text-[#F87171]' : 'text-[#34D399]'
                        }`}
                      >
                        {evt.httpCode}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-300">
                      {evt.latencyMs} ms
                    </td>
                    <td className="px-5 py-3.5 text-right text-xs text-slate-400 whitespace-nowrap">
                      {evt.timestamp}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
