import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  GitBranch,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { api } from '../lib/api';
import type { HealthStatus, RepositoriesResponse } from '../types';
import { ErrorBanner, LoadingSkeleton } from '../components/Feedback';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';
import { ToggleSwitch } from '../components/ToggleSwitch';

const HEALTH_BADGE: Record<HealthStatus, { tone: 'healthy' | 'degraded' | 'failed'; label: string }> = {
  healthy: { tone: 'healthy', label: 'Healthy' },
  degraded: { tone: 'degraded', label: 'Degraded' },
  failed: { tone: 'failed', label: 'Failed' },
};

export const RepositoriesView: React.FC = () => {
  const [data, setData] = useState<RepositoriesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [repoUrl, setRepoUrl] = useState('');
  const [defaultBranch, setDefaultBranch] = useState('main');
  const [hasDocs, setHasDocs] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.getRepositories());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load repositories.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const handleSyncAll = async () => {
    setSyncing(true);
    setError(null);
    try {
      const updated = await api.syncRepositories();
      setData(updated);
      showToast('All repositories and containers synced.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sync failed.');
    } finally {
      setSyncing(false);
    }
  };

  const handleAddRepo = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    if (!repoUrl.trim()) {
      setFormError('Enter an HTTP or SSH GitHub repository URL.');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await api.addRepository({
        url: repoUrl.trim(),
        hasDocs,
        defaultBranch: defaultBranch.trim() || 'main',
      });
      setData(updated);
      setRepoUrl('');
      setDefaultBranch('main');
      setHasDocs(true);
      setModalOpen(false);
      showToast(
        hasDocs
          ? 'Repository connected and queued for docs indexing.'
          : 'Repository connected (flagged as missing docs in RAG).',
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to add repository.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSkeleton label="Loading repositories & containers…" />;
  if (error && !data) {
    return <ErrorBanner message={error} onRetry={() => void load()} />;
  }
  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Repositories & containers
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {data.repositories.length} connected repositories · {data.containers.length} runtime containers
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleSyncAll()}
            disabled={syncing}
            className="inline-flex items-center gap-2 rounded-lg border border-[#232A3D] bg-[#131826] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-[#6366F1]/60 hover:text-white disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing…' : 'Sync all'}
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#6366F1] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#818CF8] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add repository
          </button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-3.5 py-2.5 text-xs text-[#6EE7B7]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}

      {/* Connected Repositories Table */}
      <section className="rounded-xl border border-[#232A3D] bg-[#131826]">
        <div className="flex items-center justify-between border-b border-[#232A3D] px-5 py-4">
          <h2 className="text-base font-semibold text-white">Connected repositories</h2>
          <span className="text-xs text-slate-400">
            Last sync: {new Date(data.lastGlobalSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#232A3D] text-xs font-medium text-slate-400">
                <th className="px-5 py-3">Repository</th>
                <th className="px-5 py-3">Remote URL</th>
                <th className="px-5 py-3">Branch</th>
                <th className="px-5 py-3">Docs</th>
                <th className="px-5 py-3 text-right">PRs / Issues</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Synced</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232A3D]">
              {data.repositories.map((repo) => {
                const badge = HEALTH_BADGE[repo.status];
                return (
                  <tr key={repo.id} className="hover:bg-[#0F131F]/60">
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-white">
                        {repo.owner}/{repo.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {repo.language} · {repo.containersCount}{' '}
                        {repo.containersCount === 1 ? 'container' : 'containers'}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="font-mono text-xs text-slate-300">{repo.url}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#232A3D] bg-[#0B0E17] px-2 py-0.5 font-mono text-xs text-slate-300">
                        <GitBranch className="h-3 w-3 text-slate-500" />
                        {repo.defaultBranch}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      {repo.hasDocs ? (
                        <StatusBadge tone="healthy" label="Indexed" />
                      ) : (
                        <StatusBadge tone="degraded" label="Missing docs" />
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-300">
                      {repo.openPrs} / {repo.openIssues}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge tone={badge.tone} label={badge.label} />
                    </td>
                    <td className="px-5 py-3.5 text-right text-xs text-slate-400 whitespace-nowrap">
                      {repo.lastSynced}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Branch Status with ahead/behind bars */}
      <section className="rounded-xl border border-[#232A3D] bg-[#131826] p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">Branch status</h2>
            <p className="text-xs text-slate-400">
              Active feature branches compared to default branch
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#10B981]" />
              Ahead
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
              Behind
            </span>
          </div>
        </div>

        <div className="divide-y divide-[#232A3D]">
          {data.branches.map((br) => {
            const total = Math.max(br.ahead + br.behind, 12);
            const behindPct = (br.behind / total) * 100;
            const aheadPct = (br.ahead / total) * 100;
            return (
              <div
                key={br.id}
                className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-medium text-white">
                      {br.branch}
                    </span>
                    <span className="text-xs text-slate-500">in {br.repo}</span>
                    {br.prNumber && (
                      <span className="rounded bg-[#6366F1]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#A5B4FC]">
                        #{br.prNumber}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {br.author} · updated {br.updatedAt}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <span className="w-12 text-right font-mono text-[11px] text-[#FBBF24]">
                      -{br.behind}
                    </span>
                    <div className="flex h-2 w-28 overflow-hidden rounded-full bg-[#0B0E17]">
                      <div className="flex w-1/2 justify-end border-r border-[#232A3D]">
                        <div
                          className="h-full rounded-l-full bg-[#F59E0B]"
                          style={{ width: `${Math.min(100, behindPct * 1.8)}%` }}
                        />
                      </div>
                      <div className="flex w-1/2 justify-start">
                        <div
                          className="h-full rounded-r-full bg-[#10B981]"
                          style={{ width: `${Math.min(100, aheadPct * 1.8)}%` }}
                        />
                      </div>
                    </div>
                    <span className="w-12 font-mono text-[11px] text-[#34D399]">
                      +{br.ahead}
                    </span>
                  </div>
                  <StatusBadge
                    tone={HEALTH_BADGE[br.ciStatus].tone}
                    label={HEALTH_BADGE[br.ciStatus].label}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4x2 Container Health Checks Grid */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Box className="h-4 w-4 text-[#818CF8]" />
          <h2 className="text-base font-semibold text-white">Container health checks</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {data.containers.map((ctr) => {
            const memPct = Math.round((ctr.memoryMb / Math.max(ctr.memoryLimitMb, 1)) * 100);
            const badge = HEALTH_BADGE[ctr.status];
            return (
              <div
                key={ctr.id}
                className="flex flex-col justify-between rounded-xl border border-[#232A3D] bg-[#131826] p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-mono text-sm font-medium text-white">
                        {ctr.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">{ctr.region}</p>
                    </div>
                    <StatusBadge tone={badge.tone} label={badge.label} />
                  </div>

                  {ctr.message && (
                    <div className="mt-3 flex items-start gap-1.5 rounded-lg border border-[#F59E0B]/25 bg-[#F59E0B]/10 p-2 text-[11px] text-[#FCD34D]">
                      <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                      <span>{ctr.message}</span>
                    </div>
                  )}
                </div>

                <div className="mt-4 space-y-2 border-t border-[#232A3D] pt-3">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">p95 latency</span>
                    <span
                      className={`font-mono ${
                        ctr.status === 'degraded' ? 'text-[#FBBF24]' : 'text-slate-200'
                      }`}
                    >
                      {ctr.latencyP95Ms} ms
                    </span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">CPU / Mem</span>
                    <span className="font-mono text-slate-200">
                      {ctr.cpuPct}% · {memPct}%
                    </span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Checked</span>
                    <span className="text-slate-400">{ctr.lastChecked}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Add Repository Modal */}
      <Modal
        open={modalOpen}
        title="Add GitHub repository"
        subtitle="Connect via HTTPS or SSH and configure automatic RAG documentation indexing."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={(e) => void handleAddRepo(e)} className="space-y-4">
          <div>
            <label htmlFor="repo-url" className="block text-xs font-medium text-slate-300">
              Repository URL (HTTP or SSH)
            </label>
            <input
              id="repo-url"
              type="text"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/org/repo.git or git@github.com:org/repo.git"
              className="mt-1.5 w-full rounded-lg border border-[#232A3D] bg-[#0B0E17] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-[#6366F1] focus:outline-none focus:ring-1 focus:ring-[#6366F1]"
            />
          </div>

          <div>
            <label htmlFor="repo-branch" className="block text-xs font-medium text-slate-300">
              Default branch
            </label>
            <input
              id="repo-branch"
              type="text"
              value={defaultBranch}
              onChange={(e) => setDefaultBranch(e.target.value)}
              placeholder="main"
              className="mt-1.5 w-full rounded-lg border border-[#232A3D] bg-[#0B0E17] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-[#6366F1] focus:outline-none focus:ring-1 focus:ring-[#6366F1]"
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-[#232A3D] bg-[#0B0E17] px-3.5 py-3">
            <div>
              <p className="text-xs font-medium text-slate-200">
                Repository includes documentation (/docs)
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                When off, RAG & vector docs shows an amber missing-docs warning badge.
              </p>
            </div>
            <ToggleSwitch
              checked={hasDocs}
              onChange={() => setHasDocs((v) => !v)}
              ariaLabel="Repository includes documentation"
            />
          </div>

          {formError && <p className="text-xs text-[#F87171]">{formError}</p>}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-[#232A3D] bg-transparent px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-[#0B0E17] hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#6366F1] px-4 py-2 text-xs font-medium text-white hover:bg-[#818CF8] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Connecting…' : 'Connect repository'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
