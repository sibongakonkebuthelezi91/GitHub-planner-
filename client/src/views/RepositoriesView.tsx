import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Box,
  CheckCircle2,
  ExternalLink,
  FilePlus2,
  FileText,
  GitBranch,
  GitCommitHorizontal,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Webhook,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import type {
  AgentRunStatus,
  HealthStatus,
  RepositoriesResponse,
  RepositoryDetailResponse,
  RepositoryItem,
} from '../types';
import { ErrorBanner, LoadingSkeleton } from '../components/Feedback';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';
import { ToggleSwitch } from '../components/ToggleSwitch';

const HEALTH_BADGE: Record<HealthStatus, { tone: 'healthy' | 'degraded' | 'failed'; label: string }> = {
  healthy: { tone: 'healthy', label: 'Healthy' },
  degraded: { tone: 'degraded', label: 'Degraded' },
  failed: { tone: 'failed', label: 'Failed' },
};

const AGENT_RUN_BADGE: Record<
  AgentRunStatus,
  { tone: 'healthy' | 'indigo' | 'degraded' | 'failed'; label: string }
> = {
  completed: { tone: 'healthy', label: 'Succeeded' },
  running: { tone: 'indigo', label: 'Running' },
  warning: { tone: 'degraded', label: 'Partial' },
  failed: { tone: 'failed', label: 'Failed' },
};

type RepoModalStep = 'create' | 'prompt-doc' | 'add-doc';

function formatDocTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getLatestCommitHint(
  repo: RepositoryItem,
  detail: RepositoryDetailResponse,
  branchList: RepositoriesResponse['branches'],
): string {
  const defaultBranchEntry = branchList.find(
    (b) => b.repo.toLowerCase() === repo.name.toLowerCase() && b.branch === repo.defaultBranch,
  );
  if (defaultBranchEntry) {
    return `${defaultBranchEntry.author} · ${defaultBranchEntry.updatedAt}`;
  }
  const latestPush = detail.deliveries.find((evt) => evt.event === 'github.push');
  if (latestPush) {
    return `Push delivery · ${latestPush.timestamp}`;
  }
  return `Last synced ${repo.lastSynced}`;
}

interface RepositoriesViewProps {
  onOpenSprints?: (repositoryId: string) => void;
}

export const RepositoriesView: React.FC<RepositoriesViewProps> = ({ onOpenSprints }) => {
  const [data, setData] = useState<RepositoriesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Add repository / Add document modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalStep, setModalStep] = useState<RepoModalStep>('create');
  const [targetRepo, setTargetRepo] = useState<RepositoryItem | null>(null);
  const [repoUrl, setRepoUrl] = useState('');
  const [defaultBranch, setDefaultBranch] = useState('main');
  const [hasDocs, setHasDocs] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Add doc fields (modal)
  const [docTitle, setDocTitle] = useState('');
  const [docContent, setDocContent] = useState('');
  const [docSubmitting, setDocSubmitting] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);

  // Repository detail drawer state
  const [selectedRepoId, setSelectedRepoId] = useState<string | null>(null);
  const [detail, setDetail] = useState<RepositoryDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  // Inline add doc inside drawer
  const [drawerDocOpen, setDrawerDocOpen] = useState(false);
  const [drawerDocTitle, setDrawerDocTitle] = useState('');
  const [drawerDocContent, setDrawerDocContent] = useState('');
  const [drawerDocSubmitting, setDrawerDocSubmitting] = useState(false);
  const [drawerDocError, setDrawerDocError] = useState<string | null>(null);

  // Generate sprints inside drawer
  const [generatingSprints, setGeneratingSprints] = useState(false);
  const [generatedSprintCount, setGeneratedSprintCount] = useState<number | null>(null);
  const [sprintGenError, setSprintGenError] = useState<string | null>(null);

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

  useEffect(() => {
    if (!selectedRepoId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedRepoId(null);
        setDrawerDocOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedRepoId]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const applyRepoUpdate = (updatedRepo: RepositoryItem) => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            repositories: prev.repositories.map((repo) =>
              repo.id === updatedRepo.id ? updatedRepo : repo,
            ),
          }
        : prev,
    );
  };

  const openCreateModal = () => {
    setModalStep('create');
    setTargetRepo(null);
    setRepoUrl('');
    setDefaultBranch('main');
    setHasDocs(true);
    setFormError(null);
    setDocTitle('');
    setDocContent('');
    setDocError(null);
    setModalOpen(true);
  };

  const openAddDocModal = (repo: RepositoryItem) => {
    setModalStep('add-doc');
    setTargetRepo(repo);
    setDocTitle('');
    setDocContent('');
    setDocError(null);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setModalStep('create');
    setTargetRepo(null);
    setFormError(null);
    setDocError(null);
  };

  const openRepositoryDetail = async (repoId: string) => {
    setSelectedRepoId(repoId);
    setDetail(null);
    setDetailLoading(true);
    setDetailError(null);
    setDrawerDocOpen(false);
    setDrawerDocTitle('');
    setDrawerDocContent('');
    setDrawerDocError(null);
    setGeneratedSprintCount(null);
    setSprintGenError(null);

    try {
      const response = await api.getRepositoryById(repoId);
      setDetail(response);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Unable to load repository details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const closeRepositoryDetail = () => {
    setSelectedRepoId(null);
    setDetail(null);
    setDetailError(null);
    setDrawerDocOpen(false);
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
      const response = await api.addRepository({
        url: repoUrl.trim(),
        hasDocs,
        defaultBranch: defaultBranch.trim() || 'main',
      });
      const { repository, ...rest } = response;
      setData(rest);
      setRepoUrl('');
      setDefaultBranch('main');
      setTargetRepo(repository);
      setDocTitle('');
      setDocContent('');
      setDocError(null);

      if (!hasDocs) {
        setModalStep('add-doc');
        showToast('Repository connected — attach documentation below or skip for later.');
      } else {
        setModalStep('prompt-doc');
        showToast('Repository connected and queued for docs indexing.');
      }
      setHasDocs(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to add repository.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitModalDoc = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!targetRepo) return;
    setDocError(null);

    if (!docTitle.trim()) {
      setDocError('Enter a document title.');
      return;
    }
    if (!docContent.trim()) {
      setDocError('Enter document content or markdown.');
      return;
    }

    setDocSubmitting(true);
    try {
      const { repository, doc } = await api.addRepositoryDoc(targetRepo.id, {
        title: docTitle.trim(),
        content: docContent.trim(),
      });
      applyRepoUpdate(repository);
      if (detail?.repository.id === repository.id) {
        setDetail((prev) =>
          prev
            ? {
                ...prev,
                repository,
                docs: [doc, ...prev.docs],
              }
            : prev,
        );
      }
      closeModal();
      showToast(`Documentation "${doc.title}" attached to ${repository.name}.`);
    } catch (err) {
      setDocError(err instanceof Error ? err.message : 'Failed to add document.');
    } finally {
      setDocSubmitting(false);
    }
  };

  const handleSubmitDrawerDoc = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!detail) return;
    setDrawerDocError(null);

    if (!drawerDocTitle.trim()) {
      setDrawerDocError('Enter a document title.');
      return;
    }
    if (!drawerDocContent.trim()) {
      setDrawerDocError('Enter document content or markdown.');
      return;
    }

    setDrawerDocSubmitting(true);
    try {
      const { repository, doc } = await api.addRepositoryDoc(detail.repository.id, {
        title: drawerDocTitle.trim(),
        content: drawerDocContent.trim(),
      });
      applyRepoUpdate(repository);
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              repository,
              docs: [doc, ...prev.docs],
            }
          : prev,
      );
      setDrawerDocTitle('');
      setDrawerDocContent('');
      setDrawerDocOpen(false);
      showToast(`Documentation "${doc.title}" attached to ${repository.name}.`);
    } catch (err) {
      setDrawerDocError(err instanceof Error ? err.message : 'Failed to add document.');
    } finally {
      setDrawerDocSubmitting(false);
    }
  };

  const handleGenerateRepoSprints = async () => {
    if (!detail || detail.docs.length === 0) return;
    setGeneratingSprints(true);
    setSprintGenError(null);
    setGeneratedSprintCount(null);

    try {
      const result = await api.generateSprints({ repositoryId: detail.repository.id });
      setGeneratedSprintCount(result.sprints.length);
      showToast(
        `Generated ${result.sprints.length} weekly sprint${result.sprints.length === 1 ? '' : 's'} for ${detail.repository.name}.`,
      );
    } catch (err) {
      setSprintGenError(err instanceof Error ? err.message : 'Failed to generate sprints.');
    } finally {
      setGeneratingSprints(false);
    }
  };

  if (loading) return <LoadingSkeleton label="Loading repositories & containers…" />;
  if (error && !data) {
    return <ErrorBanner message={error} onRetry={() => void load()} />;
  }
  if (!data) return null;

  const modalTitle =
    modalStep === 'create'
      ? 'Add GitHub repository'
      : modalStep === 'prompt-doc'
        ? 'Repository connected'
        : `Add documentation · ${targetRepo?.name ?? 'Repository'}`;

  const modalSubtitle =
    modalStep === 'create'
      ? 'Connect via HTTPS or SSH and configure automatic RAG documentation indexing.'
      : modalStep === 'prompt-doc'
        ? 'Attach a quick markdown guide or architecture note right away if you want.'
        : 'Attach markdown docs, architecture notes, or specs to clear the missing-docs warning.';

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
            onClick={openCreateModal}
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
          <div>
            <h2 className="text-base font-semibold text-white">Connected repositories</h2>
            <p className="text-xs text-slate-500">
              Click any repository to inspect attached docs and VoltAgent runs.
            </p>
          </div>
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
                const attachedCount = repo.docs?.length ?? 0;
                return (
                  <tr
                    key={repo.id}
                    tabIndex={0}
                    role="button"
                    onClick={() => void openRepositoryDetail(repo.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        void openRepositoryDetail(repo.id);
                      }
                    }}
                    className={`cursor-pointer transition-colors hover:bg-[#0F131F]/80 focus:bg-[#0F131F]/80 focus:outline-none ${
                      selectedRepoId === repo.id ? 'bg-[#6366F1]/10' : ''
                    }`}
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-white">
                        {repo.owner}/{repo.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {repo.language} · {repo.containersCount}{' '}
                        {repo.containersCount === 1 ? 'container' : 'containers'}
                        {attachedCount > 0 ? ` · ${attachedCount} doc${attachedCount === 1 ? '' : 's'}` : ''}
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
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge tone="degraded" label="Missing docs" />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openAddDocModal(repo);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2 py-0.5 text-[11px] font-medium text-[#FCD34D] transition-colors hover:bg-[#F59E0B]/20 cursor-pointer"
                          >
                            <FilePlus2 className="h-3 w-3" />
                            Add document
                          </button>
                        </div>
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

      {/* Add Repository / Add Documentation Modal */}
      <Modal
        open={modalOpen}
        title={modalTitle}
        subtitle={modalSubtitle}
        onClose={closeModal}
      >
        {modalStep === 'create' && (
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
                  When off, we&apos;ll prompt you to attach docs right after connecting.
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
                onClick={closeModal}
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
        )}

        {modalStep === 'prompt-doc' && targetRepo && (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 p-3 text-xs text-[#6EE7B7]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium text-white">
                  {targetRepo.owner}/{targetRepo.name} is now connected
                </p>
                <p className="mt-0.5 text-[#A7F3D0]/80">
                  Want to attach extra documentation (README, architecture notes, or sprint specs) for RAG indexing now?
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg border border-[#232A3D] bg-transparent px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-[#0B0E17] hover:text-white cursor-pointer"
              >
                Done
              </button>
              <button
                type="button"
                onClick={() => setModalStep('add-doc')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#6366F1] px-4 py-2 text-xs font-medium text-white hover:bg-[#818CF8] cursor-pointer"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                Add documentation now
              </button>
            </div>
          </div>
        )}

        {modalStep === 'add-doc' && targetRepo && (
          <form onSubmit={(e) => void handleSubmitModalDoc(e)} className="space-y-4">
            {!targetRepo.hasDocs && (
              <div className="flex items-start gap-2 rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 p-3 text-xs text-[#FCD34D]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  <strong className="font-medium">{targetRepo.name}</strong> is flagged as missing documentation. Add a doc now to index it and clear the warning.
                </span>
              </div>
            )}

            <div>
              <label htmlFor="modal-doc-title" className="block text-xs font-medium text-slate-300">
                Document title
              </label>
              <input
                id="modal-doc-title"
                type="text"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="e.g. Architecture Overview or API Spec"
                className="mt-1.5 w-full rounded-lg border border-[#232A3D] bg-[#0B0E17] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-[#6366F1] focus:outline-none focus:ring-1 focus:ring-[#6366F1]"
              />
            </div>

            <div>
              <label htmlFor="modal-doc-content" className="block text-xs font-medium text-slate-300">
                Content (Markdown supported)
              </label>
              <textarea
                id="modal-doc-content"
                rows={6}
                value={docContent}
                onChange={(e) => setDocContent(e.target.value)}
                placeholder="# Overview&#10;Key components, endpoints, and deployment notes…"
                className="mt-1.5 w-full rounded-lg border border-[#232A3D] bg-[#0B0E17] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-[#6366F1] focus:outline-none focus:ring-1 focus:ring-[#6366F1]"
              />
            </div>

            {docError && <p className="text-xs text-[#F87171]">{docError}</p>}

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg border border-[#232A3D] bg-transparent px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-[#0B0E17] hover:text-white cursor-pointer"
              >
                Skip for now
              </button>
              <button
                type="submit"
                disabled={docSubmitting}
                className="rounded-lg bg-[#6366F1] px-4 py-2 text-xs font-medium text-white hover:bg-[#818CF8] disabled:opacity-60 cursor-pointer"
              >
                {docSubmitting ? 'Saving…' : 'Attach document'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Repository Detail Drawer */}
      {selectedRepoId && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Repository details"
        >
          <div className="fixed inset-0" onClick={closeRepositoryDetail} />
          <aside className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-[#232A3D] bg-[#131826] shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#232A3D] px-6 py-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-lg font-semibold text-white">
                    {detail
                      ? `${detail.repository.owner}/${detail.repository.name}`
                      : 'Repository details'}
                  </h2>
                  {detail && (
                    <StatusBadge
                      tone={HEALTH_BADGE[detail.repository.status].tone}
                      label={HEALTH_BADGE[detail.repository.status].label}
                    />
                  )}
                </div>
                {detail && (
                  <p className="mt-1 flex items-center gap-1.5 truncate font-mono text-xs text-slate-400">
                    <ExternalLink className="h-3 w-3 shrink-0 text-slate-500" />
                    <span className="truncate">{detail.repository.url}</span>
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={closeRepositoryDetail}
                aria-label="Close drawer"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-[#232A3D] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {detailLoading && <LoadingSkeleton label="Loading repository details…" />}
              {detailError && !detailLoading && (
                <ErrorBanner
                  message={detailError}
                  onRetry={() => void openRepositoryDetail(selectedRepoId)}
                />
              )}

              {detail && !detailLoading && (
                <>
                  {/* Metadata Grid */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-lg border border-[#232A3D] bg-[#0B0E17] p-3">
                      <p className="text-[11px] text-slate-500">Default branch</p>
                      <p className="mt-1 flex items-center gap-1 font-mono text-xs font-medium text-white">
                        <GitBranch className="h-3 w-3 text-[#818CF8]" />
                        {detail.repository.defaultBranch}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#232A3D] bg-[#0B0E17] p-3">
                      <p className="text-[11px] text-slate-500">Open PRs / Issues</p>
                      <p className="mt-1 font-mono text-xs font-medium text-white">
                        {detail.repository.openPrs} / {detail.repository.openIssues}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#232A3D] bg-[#0B0E17] p-3">
                      <p className="text-[11px] text-slate-500">CI status</p>
                      <div className="mt-1">
                        <StatusBadge
                          tone={HEALTH_BADGE[detail.repository.status].tone}
                          label={HEALTH_BADGE[detail.repository.status].label}
                        />
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#232A3D] bg-[#0B0E17] p-3">
                      <p className="text-[11px] text-slate-500">Latest on {detail.repository.defaultBranch}</p>
                      <p className="mt-1 flex items-center gap-1 truncate text-xs text-slate-200">
                        <GitCommitHorizontal className="h-3 w-3 shrink-0 text-slate-500" />
                        <span className="truncate">
                          {getLatestCommitHint(detail.repository, detail, data.branches)}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Documentation Section */}
                  <section className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-[#818CF8]" />
                        <h3 className="text-sm font-semibold text-white">Documentation</h3>
                        {detail.repository.hasDocs ? (
                          <StatusBadge tone="healthy" label="Indexed" />
                        ) : (
                          <StatusBadge tone="degraded" label="Missing docs" />
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleGenerateRepoSprints()}
                          disabled={detail.docs.length === 0 || generatingSprints}
                          title={
                            detail.docs.length === 0
                              ? 'Attach documentation first to generate sprints'
                              : 'Generate weekly sprints from attached docs'
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#6366F1] px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#818CF8] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                        >
                          {generatingSprints ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" />
                          )}
                          {generatingSprints ? 'Generating…' : 'Generate sprints'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDrawerDocOpen((open) => !open);
                            setDrawerDocError(null);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#232A3D] bg-[#0B0E17] px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-[#6366F1]/60 hover:text-white cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          {drawerDocOpen ? 'Cancel' : 'Add document'}
                        </button>
                      </div>
                    </div>

                    {sprintGenError && (
                      <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
                        {sprintGenError}
                      </div>
                    )}

                    {generatedSprintCount !== null && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-2 text-xs text-[#6EE7B7]">
                        <span>
                          Generated {generatedSprintCount} weekly sprint
                          {generatedSprintCount === 1 ? '' : 's'} for {detail.repository.name}.
                        </span>
                        {onOpenSprints && (
                          <button
                            type="button"
                            onClick={() => {
                              const repoId = detail.repository.id;
                              closeRepositoryDetail();
                              onOpenSprints(repoId);
                            }}
                            className="font-medium text-white underline decoration-[#10B981]/60 underline-offset-2 hover:text-[#A7F3D0] cursor-pointer"
                          >
                            View in Sprint Calendar →
                          </button>
                        )}
                      </div>
                    )}

                    {drawerDocOpen && (
                      <form
                        onSubmit={(e) => void handleSubmitDrawerDoc(e)}
                        className="space-y-3 rounded-xl border border-[#6366F1]/40 bg-[#0B0E17] p-4"
                      >
                        <div>
                          <label
                            htmlFor="drawer-doc-title"
                            className="block text-xs font-medium text-slate-300"
                          >
                            Document title
                          </label>
                          <input
                            id="drawer-doc-title"
                            type="text"
                            value={drawerDocTitle}
                            onChange={(e) => setDrawerDocTitle(e.target.value)}
                            placeholder="e.g. Deployment Runbook"
                            className="mt-1 w-full rounded-lg border border-[#232A3D] bg-[#131826] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-[#6366F1] focus:outline-none focus:ring-1 focus:ring-[#6366F1]"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="drawer-doc-content"
                            className="block text-xs font-medium text-slate-300"
                          >
                            Content (Markdown supported)
                          </label>
                          <textarea
                            id="drawer-doc-content"
                            rows={4}
                            value={drawerDocContent}
                            onChange={(e) => setDrawerDocContent(e.target.value)}
                            placeholder="# Notes&#10;Describe architecture, setup steps, or constraints…"
                            className="mt-1 w-full rounded-lg border border-[#232A3D] bg-[#131826] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-[#6366F1] focus:outline-none focus:ring-1 focus:ring-[#6366F1]"
                          />
                        </div>
                        {drawerDocError && (
                          <p className="text-xs text-[#F87171]">{drawerDocError}</p>
                        )}
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setDrawerDocOpen(false)}
                            className="rounded-lg border border-[#232A3D] px-3 py-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={drawerDocSubmitting}
                            className="rounded-lg bg-[#6366F1] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#818CF8] disabled:opacity-60 cursor-pointer"
                          >
                            {drawerDocSubmitting ? 'Saving…' : 'Save document'}
                          </button>
                        </div>
                      </form>
                    )}

                    {detail.docs.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-[#232A3D] bg-[#0B0E17]/60 px-4 py-5 text-center text-xs text-slate-400">
                        {detail.repository.hasDocs
                          ? 'Repository /docs folder is indexed. Add custom notes or markdown documents above.'
                          : 'No documentation attached yet. Click "Add document" to index docs for this repository.'}
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {detail.docs.map((doc) => (
                          <div
                            key={doc.id}
                            className="rounded-xl border border-[#232A3D] bg-[#0B0E17] p-3.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-white">{doc.title}</p>
                              <span className="text-[11px] text-slate-500">
                                {formatDocTimestamp(doc.addedAt)}
                              </span>
                            </div>
                            <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-lg border border-[#232A3D]/80 bg-[#131826] p-2.5 font-mono text-[11px] leading-relaxed text-slate-300">
                              {doc.content}
                            </pre>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Agent Responses & Runs Section */}
                  <section className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Bot className="h-4 w-4 text-[#818CF8]" />
                        <h3 className="text-sm font-semibold text-white">
                          Agent responses & runs
                        </h3>
                      </div>
                      <span className="font-mono text-[11px] text-slate-400">
                        {detail.agentRuns.length}{' '}
                        {detail.agentRuns.length === 1 ? 'run' : 'runs'}
                      </span>
                    </div>

                    {detail.agentRuns.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-[#232A3D] bg-[#0B0E17]/60 px-4 py-6 text-center text-xs text-slate-400">
                        No agent runs yet — push a commit or redeliver a GitHub webhook to trigger Planner Agent.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {detail.agentRuns.map((run) => {
                          const badge = AGENT_RUN_BADGE[run.status];
                          return (
                            <article
                              key={run.id}
                              className="rounded-xl border border-[#232A3D] bg-[#0F131F] p-4"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  <p className="text-xs font-semibold text-white">
                                    {run.workflow}
                                  </p>
                                  <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                                    {run.agent} · {run.branch} · {run.id}
                                  </p>
                                </div>
                                <StatusBadge tone={badge.tone} label={badge.label} />
                              </div>

                              <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-lg border border-[#232A3D] bg-[#0B0E17] p-3 font-mono text-xs leading-relaxed text-slate-200">
                                {run.summary}
                              </pre>

                              <div className="mt-2.5 flex flex-wrap items-center gap-4 font-mono text-[11px] text-slate-400">
                                <span>Ran: {run.timestamp}</span>
                                <span>Duration: {run.duration}</span>
                                <span>Tokens: {run.tokensUsed}</span>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  {/* Recent Webhook Deliveries Summary */}
                  {detail.deliveries.length > 0 && (
                    <section className="space-y-2.5 border-t border-[#232A3D] pt-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Webhook className="h-4 w-4 text-slate-400" />
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                            Recent webhook deliveries
                          </h3>
                        </div>
                        <span className="font-mono text-[11px] text-slate-500">
                          {detail.deliveries.length}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {detail.deliveries.slice(0, 5).map((evt) => (
                          <div
                            key={evt.id}
                            className="flex items-center justify-between rounded-lg border border-[#232A3D] bg-[#0B0E17] px-3 py-2 text-xs"
                          >
                            <span className="font-mono text-slate-200">{evt.event}</span>
                            <div className="flex items-center gap-3 font-mono text-[11px]">
                              <span
                                className={
                                  evt.httpCode >= 400 ? 'text-[#F87171]' : 'text-[#34D399]'
                                }
                              >
                                {evt.httpCode}
                              </span>
                              <span className="text-slate-500">{evt.latencyMs} ms</span>
                              <span className="text-slate-400">{evt.timestamp}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
