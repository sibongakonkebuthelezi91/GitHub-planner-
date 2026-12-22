import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  Box,
  CheckCircle2,
  Database,
  RefreshCw,
  Timer,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../lib/api';
import type { AgentRunStatus, DashboardResponse, HealthStatus } from '../types';
import { ErrorBanner, LoadingSkeleton } from '../components/Feedback';
import { StatusBadge } from '../components/StatusBadge';

const HEALTH_LABEL: Record<HealthStatus, string> = {
  healthy: 'Healthy',
  degraded: 'Degraded',
  failed: 'Failed',
};

const RUN_BADGE: Record<AgentRunStatus, { tone: 'healthy' | 'indigo' | 'degraded' | 'failed'; label: string }> = {
  completed: { tone: 'healthy', label: 'Completed' },
  running: { tone: 'indigo', label: 'Running' },
  warning: { tone: 'degraded', label: 'Warning' },
  failed: { tone: 'failed', label: 'Failed' },
};

export const DashboardView: React.FC = () => {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const response = await api.getDashboard();
      setData(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingSkeleton label="Loading Sprint 14 overview…" />;
  if (error || !data) {
    return <ErrorBanner message={error ?? 'No data returned.'} onRetry={() => void load()} />;
  }

  const { kpis } = data;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            {data.greeting}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Active telemetry for {kpis.sprintName} · {kpis.sprintDates}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load(true)}
          disabled={refreshing}
          className="inline-flex items-center justify-center gap-2 self-start rounded-lg border border-[#232A3D] bg-[#131826] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-[#6366F1]/60 hover:text-white disabled:opacity-60 sm:self-auto cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh telemetry
        </button>
      </div>

      {/* 4 KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[#232A3D] bg-[#131826] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Current sprint</span>
            <span className="rounded-lg bg-[#6366F1]/15 p-1.5 text-[#818CF8]">
              <Timer className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-white">
            {kpis.sprintName}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Day {kpis.sprintDay} of {kpis.sprintTotalDays} · {kpis.sprintDates}
          </p>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#0B0E17]">
            <div
              className="h-full rounded-full bg-[#6366F1]"
              style={{ width: `${(kpis.sprintDay / kpis.sprintTotalDays) * 100}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-[#232A3D] bg-[#131826] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Open tasks</span>
            <span className="rounded-lg bg-[#10B981]/10 p-1.5 text-[#10B981]">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-white">
            {kpis.openTasks}
          </p>
          <p className="mt-1 text-xs text-[#34D399]">{kpis.tasksDeltaLabel}</p>
        </div>

        <div className="rounded-xl border border-[#232A3D] bg-[#131826] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Container health</span>
            <span className="rounded-lg bg-[#F59E0B]/10 p-1.5 text-[#F59E0B]">
              <Box className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-white">
            {kpis.healthyContainers} of {kpis.totalContainers}
          </p>
          <p className="mt-1 truncate font-mono text-[11px] text-[#FBBF24]">
            {kpis.degradedContainerNote}
          </p>
        </div>

        <div className="rounded-xl border border-[#232A3D] bg-[#131826] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Docs indexed</span>
            <span className="rounded-lg bg-[#6366F1]/15 p-1.5 text-[#818CF8]">
              <Database className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-white">
            {kpis.docsIndexed.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-400">{kpis.docsDeltaLabel}</p>
        </div>
      </section>

      {/* Burndown Chart + 8-Item Container Status */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="rounded-xl border border-[#232A3D] bg-[#131826] p-5 xl:col-span-2">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">Sprint 14 burndown</h2>
              <p className="text-xs text-slate-400">
                Remaining story points · Days 1–10 ideal vs. actual
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-300">
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-4 border-t-2 border-dashed border-slate-500" />
                Ideal
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-4 rounded-full bg-[#6366F1]" />
                Actual
              </span>
            </div>
          </div>

          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.burndown} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#232A3D" vertical={false} />
                <XAxis
                  dataKey="day"
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 12 }}
                  axisLine={{ stroke: '#232A3D' }}
                  tickLine={false}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  domain={[0, 90]}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F131F',
                    border: '1px solid #232A3D',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#f8fafc',
                  }}
                  itemStyle={{ color: '#e2e8f0' }}
                  labelStyle={{ color: '#94a3b8', marginBottom: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="ideal"
                  name="Ideal remaining"
                  stroke="#64748B"
                  strokeWidth={2}
                  strokeDasharray="6 6"
                  dot={false}
                  activeDot={{ r: 4, fill: '#94a3b8' }}
                />
                <Line
                  type="monotone"
                  dataKey="actual"
                  name="Actual remaining"
                  stroke="#6366F1"
                  strokeWidth={2.5}
                  connectNulls={false}
                  dot={{ r: 4, fill: '#6366F1', stroke: '#0B0E17', strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: '#818CF8', stroke: '#0B0E17', strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Container Status List (8 items) */}
        <div className="flex flex-col rounded-xl border border-[#232A3D] bg-[#131826] p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#818CF8]" />
              <h2 className="text-base font-semibold text-white">Container status</h2>
            </div>
            <span className="font-mono text-xs text-slate-400">
              {kpis.healthyContainers}/{kpis.totalContainers} ok
            </span>
          </div>

          <ul className="divide-y divide-[#232A3D]">
            {data.containers.map((container) => (
              <li
                key={container.id}
                className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        container.status === 'healthy'
                          ? 'bg-[#10B981]'
                          : container.status === 'degraded'
                            ? 'bg-[#F59E0B]'
                            : 'bg-[#EF4444]'
                      }`}
                    />
                    <span className="truncate font-mono text-xs font-medium text-slate-100">
                      {container.name}
                    </span>
                  </div>
                  <p className="mt-0.5 pl-4 text-[11px] text-slate-500">
                    {HEALTH_LABEL[container.status]} · {container.uptime} uptime
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <span
                    className={`font-mono text-xs font-medium ${
                      container.status === 'degraded'
                        ? 'text-[#FBBF24]'
                        : container.status === 'failed'
                          ? 'text-[#F87171]'
                          : 'text-slate-300'
                    }`}
                  >
                    {container.latencyP95Ms} ms p95
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Recent Agent Runs Table */}
      <section className="rounded-xl border border-[#232A3D] bg-[#131826]">
        <div className="flex items-center justify-between border-b border-[#232A3D] px-5 py-4">
          <div className="flex items-center gap-2">
            <Bot className="h-4 w-4 text-[#818CF8]" />
            <h2 className="text-base font-semibold text-white">Recent agent runs</h2>
          </div>
          <span className="text-xs text-slate-400">
            Last {data.agentRuns.length} executions
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#232A3D] text-xs font-medium text-slate-400">
                <th className="px-5 py-3">Agent</th>
                <th className="px-5 py-3">Workflow</th>
                <th className="px-5 py-3">Branch</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Duration</th>
                <th className="px-5 py-3 text-right">Tokens</th>
                <th className="px-5 py-3 text-right">Ran</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232A3D]">
              {data.agentRuns.map((run) => {
                const badge = RUN_BADGE[run.status];
                return (
                  <tr
                    key={run.id}
                    className="transition-colors hover:bg-[#0F131F]/60"
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-100">{run.agent}</div>
                      <div className="font-mono text-[11px] text-slate-500">{run.id}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="text-slate-200">{run.workflow}</div>
                      <div className="mt-0.5 text-xs text-slate-500">{run.summary}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-block rounded-md border border-[#232A3D] bg-[#0B0E17] px-2 py-0.5 font-mono text-xs text-slate-300">
                        {run.repo}:{run.branch}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge tone={badge.tone} label={badge.label} />
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-300">
                      {run.duration}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-400">
                      {run.tokensUsed}
                    </td>
                    <td className="px-5 py-3.5 text-right text-xs text-slate-400 whitespace-nowrap">
                      {run.timestamp}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
