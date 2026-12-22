import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Diamond,
  FolderGit2,
  GanttChart,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { api } from '../lib/api';
import type { RepositoryItem, SprintItem, SprintsResponse } from '../types';
import { ErrorBanner, LoadingSkeleton } from '../components/Feedback';
import { SprintDetailDrawer } from '../components/SprintDetailDrawer';
import { StatusBadge } from '../components/StatusBadge';

type CalendarTab = 'month' | 'timeline' | 'board';
type BoardGrouping = 'sprint' | 'status';

const DAY_MS = 24 * 60 * 60 * 1000;
const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];
const FULL_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function parseIsoDate(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function toIsoDate(ms: number): string {
  const d = new Date(ms);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatAxisLabel(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCDate()} ${SHORT_MONTHS[d.getUTCMonth()]}`;
}

function formatHeaderDate(iso: string): string {
  const d = new Date(parseIsoDate(iso));
  return `${d.getUTCDate()} ${SHORT_MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function buildAxisTicks(startIso: string, endIso: string): Array<{ label: string; ms: number }> {
  const startMs = parseIsoDate(startIso);
  const endMs = parseIsoDate(endIso);
  const spanDays = Math.max(1, Math.round((endMs - startMs) / DAY_MS));
  const stepCount = spanDays <= 14 ? Math.min(spanDays, 7) : 5;
  const ticks: Array<{ label: string; ms: number }> = [];

  for (let i = 0; i <= stepCount; i++) {
    const ms = i === stepCount ? endMs : startMs + Math.round((spanDays * i) / stepCount) * DAY_MS;
    ticks.push({ label: formatAxisLabel(ms), ms });
  }
  return ticks;
}

function buildMonthWeeks(year: number, monthIndex: number): Array<Array<{ iso: string; day: number; inMonth: boolean }>> {
  const firstOfMonth = Date.UTC(year, monthIndex, 1);
  const firstDayOfWeek = new Date(firstOfMonth).getUTCDay(); // 0=Sun..6=Sat
  const mondayOffset = (firstDayOfWeek + 6) % 7; // 0=Mon..6=Sun
  const gridStartMs = firstOfMonth - mondayOffset * DAY_MS;

  const weeks: Array<Array<{ iso: string; day: number; inMonth: boolean }>> = [];
  for (let w = 0; w < 6; w++) {
    const week: Array<{ iso: string; day: number; inMonth: boolean }> = [];
    for (let d = 0; d < 7; d++) {
      const ms = gridStartMs + (w * 7 + d) * DAY_MS;
      const date = new Date(ms);
      week.push({
        iso: toIsoDate(ms),
        day: date.getUTCDate(),
        inMonth: date.getUTCMonth() === monthIndex && date.getUTCFullYear() === year,
      });
    }
    // Trim trailing completely-next-month row
    if (w === 5 && week.every((cell) => !cell.inMonth)) break;
    weeks.push(week);
  }
  return weeks;
}

function recomputeSprintStats(sprint: SprintItem): SprintItem {
  const tasks = sprint.tasks ?? [];
  if (tasks.length === 0) return sprint;
  const totalPoints = tasks.reduce((sum, t) => sum + t.points, 0);
  const completedPoints = tasks
    .filter((t) => t.completed)
    .reduce((sum, t) => sum + t.points, 0);
  const openTasks = tasks.filter((t) => !t.completed).length;

  let status = sprint.status;
  if (openTasks === 0) {
    status = 'completed';
  } else if (status === 'completed') {
    status = 'active';
  }

  return {
    ...sprint,
    totalPoints,
    completedPoints,
    openTasks,
    status,
  };
}

function getSprintBarClass(status: SprintItem['status']): string {
  if (status === 'active') {
    return 'border-[#6366F1]/80 bg-[#6366F1]/18 text-white hover:bg-[#6366F1]/25';
  }
  if (status === 'completed') {
    return 'border-[#10B981]/50 bg-[#10B981]/12 text-[#A7F3D0] hover:bg-[#10B981]/18';
  }
  return 'border-[#2E3852] bg-[#161C2C] text-slate-200 hover:border-[#475569]';
}

function getStatusBadgeProps(status: SprintItem['status']): {
  tone: 'indigo' | 'healthy' | 'neutral';
  label: string;
} {
  if (status === 'active') return { tone: 'indigo', label: 'Active' };
  if (status === 'completed') return { tone: 'healthy', label: 'Completed' };
  return { tone: 'neutral', label: 'Planned' };
}

interface SprintCalendarViewProps {
  initialRepositoryId?: string;
  onRepositoryFilterChange?: (repositoryId: string) => void;
  onOpenRepositories?: () => void;
}

export const SprintCalendarView: React.FC<SprintCalendarViewProps> = ({
  initialRepositoryId = 'all',
  onRepositoryFilterChange,
  onOpenRepositories,
}) => {
  const [activeTab, setActiveTab] = useState<CalendarTab>('month');
  const [boardGrouping, setBoardGrouping] = useState<BoardGrouping>('sprint');
  const [selectedRepoId, setSelectedRepoId] = useState<string>(initialRepositoryId);
  const [repositories, setRepositories] = useState<RepositoryItem[]>([]);
  const [data, setData] = useState<SprintsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [filtering, setFiltering] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Month cursor (year, 0-based month)
  const [monthCursor, setMonthCursor] = useState<{ year: number; month: number }>({
    year: 2026,
    month: 11, // Dec 2026 (matches seeded todayDate)
  });

  // Expandable timeline rows & detail drawer
  const [expandedSprintIds, setExpandedSprintIds] = useState<Record<string, boolean>>({});
  const [selectedSprintId, setSelectedSprintId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedRepoId(initialRepositoryId);
  }, [initialRepositoryId]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3800);
  };

  const syncMonthToSprints = useCallback((res: SprintsResponse) => {
    const anchorIso = res.sprints[0]?.startDate ?? res.todayDate;
    const [y, m] = anchorIso.split('-').map(Number);
    if (y && m) {
      setMonthCursor({ year: y, month: m - 1 });
    }
  }, []);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [reposRes, sprintsRes] = await Promise.all([
        api.getRepositories(),
        api.getSprints(initialRepositoryId),
      ]);
      setRepositories(reposRes.repositories);
      setData(sprintsRes);
      syncMonthToSprints(sprintsRes);
      // Expand first sprint by default in Timeline view for immediate task visibility
      if (sprintsRes.sprints[0]) {
        setExpandedSprintIds({ [sprintsRes.sprints[0].id]: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load sprint calendar.');
    } finally {
      setLoading(false);
    }
  }, [initialRepositoryId, syncMonthToSprints]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const handleFilterChange = async (nextRepoId: string) => {
    setSelectedRepoId(nextRepoId);
    onRepositoryFilterChange?.(nextRepoId);
    setActionError(null);
    setSelectedSprintId(null);
    setFiltering(true);
    try {
      const updated = await api.getSprints(nextRepoId);
      setData(updated);
      syncMonthToSprints(updated);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to filter sprints.');
    } finally {
      setFiltering(false);
    }
  };

  const selectedRepo = useMemo(
    () =>
      selectedRepoId !== 'all'
        ? repositories.find((r) => r.id === selectedRepoId) ?? null
        : null,
    [repositories, selectedRepoId],
  );

  const selectedRepoHasDocs = (selectedRepo?.docs?.length ?? 0) > 0;
  const canGenerate = Boolean(selectedRepo && selectedRepoHasDocs && !generating);

  const handleGenerateSprints = async () => {
    if (!selectedRepo || !selectedRepoHasDocs) return;
    setGenerating(true);
    setActionError(null);
    try {
      const result = await api.generateSprints({ repositoryId: selectedRepo.id });
      const refreshed = await api.getSprints(selectedRepo.id);
      setData(refreshed);
      syncMonthToSprints(refreshed);
      if (refreshed.sprints[0]) {
        setExpandedSprintIds((prev) => ({ ...prev, [refreshed.sprints[0].id]: true }));
      }
      showToast(
        `Generated ${result.sprints.length} weekly sprint${result.sprints.length === 1 ? '' : 's'} for ${selectedRepo.name}.`,
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to generate sprints.');
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleTask = async (sprintId: string, taskId: string, nextCompleted: boolean) => {
    if (!data) return;
    const previousSprints = data.sprints;
    setActionError(null);

    // Optimistic update across all 3 views + drawer immediately
    setData((prev) => {
      if (!prev) return prev;
      const sprints = prev.sprints.map((sprint) => {
        if (sprint.id !== sprintId) return sprint;
        const nextTasks = (sprint.tasks ?? []).map((task) =>
          task.id === taskId ? { ...task, completed: nextCompleted } : task,
        );
        return recomputeSprintStats({ ...sprint, tasks: nextTasks });
      });
      return { ...prev, sprints };
    });

    try {
      const { sprint: persistedSprint } = await api.toggleSprintTask(
        sprintId,
        taskId,
        nextCompleted,
      );
      setData((prev) =>
        prev
          ? {
              ...prev,
              sprints: prev.sprints.map((s) => (s.id === persistedSprint.id ? persistedSprint : s)),
            }
          : prev,
      );
    } catch (err) {
      // Roll back optimistic state on error
      setData((prev) => (prev ? { ...prev, sprints: previousSprints } : prev));
      setActionError(
        err instanceof Error ? err.message : 'Could not update task completion.',
      );
    }
  };

  const toggleExpandedSprint = (sprintId: string) => {
    setExpandedSprintIds((prev) => ({
      ...prev,
      [sprintId]: !prev[sprintId],
    }));
  };

  const shiftMonth = (delta: number) => {
    setMonthCursor((prev) => {
      const d = new Date(Date.UTC(prev.year, prev.month + delta, 1));
      return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
    });
  };

  const jumpToToday = () => {
    if (!data) return;
    const [y, m] = data.todayDate.split('-').map(Number);
    if (y && m) {
      setMonthCursor({ year: y, month: m - 1 });
    }
  };

  const selectedSprint = useMemo(
    () => (selectedSprintId && data ? data.sprints.find((s) => s.id === selectedSprintId) ?? null : null),
    [selectedSprintId, data],
  );

  if (loading) return <LoadingSkeleton label="Loading sprint calendar…" />;
  if (error || !data) {
    return (
      <ErrorBanner
        message={error ?? 'No sprint data available.'}
        onRetry={() => void loadInitial()}
      />
    );
  }

  const isAllProjects = selectedRepoId === 'all';
  const totalPoints = data.sprints.reduce((sum, s) => sum + s.totalPoints, 0);
  const completedPoints = data.sprints.reduce((sum, s) => sum + s.completedPoints, 0);
  const completionPct =
    totalPoints > 0 ? Math.round((completedPoints / totalPoints) * 100) : 0;

  // Timeline calculations
  const startMs = parseIsoDate(data.windowStart);
  const endMs = parseIsoDate(data.windowEnd);
  const totalDays = Math.max(1, (endMs - startMs) / DAY_MS + 1);
  const pctAtMs = (ms: number, offsetEnd = 0) =>
    Math.min(100, Math.max(0, (((ms - startMs) / DAY_MS + offsetEnd) / totalDays) * 100));
  const pctAt = (iso: string, offsetEnd = 0) => pctAtMs(parseIsoDate(iso), offsetEnd);
  const axisTicks = buildAxisTicks(data.windowStart, data.windowEnd);
  const todayMs = parseIsoDate(data.todayDate);
  const showTodayMarker = todayMs >= startMs && todayMs <= endMs;
  const todayPct = pctAtMs(todayMs, 0.5);

  // Month grid calculations
  const monthWeeks = buildMonthWeeks(monthCursor.year, monthCursor.month);

  const renderEmptyState = () => (
    <div className="rounded-xl border border-dashed border-[#232A3D] bg-[#131826] px-6 py-14 text-center">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-[#232A3D] bg-[#0B0E17] text-[#818CF8]">
        <CalendarDays className="h-5 w-5" />
      </div>
      <h3 className="mt-4 text-sm font-semibold text-white">
        {selectedRepo ? `No sprints scheduled for ${selectedRepo.name} yet` : 'No sprints found'}
      </h3>
      <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-400">
        {selectedRepo
          ? selectedRepoHasDocs
            ? 'Use the attached repository documentation to automatically plan 2–4 sequential weekly sprints.'
            : 'Attach a README, spec, or architecture note in Repositories to unlock AI sprint generation.'
          : 'Select a project with attached documentation to generate weekly sprints.'}
      </p>
      <div className="mt-5 flex justify-center gap-2.5">
        {selectedRepo && selectedRepoHasDocs ? (
          <button
            type="button"
            onClick={() => void handleGenerateSprints()}
            disabled={generating}
            className="inline-flex items-center gap-2 rounded-lg bg-[#6366F1] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#818CF8] disabled:opacity-60 cursor-pointer"
          >
            {generating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {generating ? 'Generating sprints...' : 'Generate sprints'}
          </button>
        ) : onOpenRepositories ? (
          <button
            type="button"
            onClick={onOpenRepositories}
            className="inline-flex items-center gap-2 rounded-lg border border-[#232A3D] bg-[#0B0E17] px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-[#6366F1]/60 hover:text-white cursor-pointer"
          >
            Add documentation in Repositories
          </button>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Header & Controls Bar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Sprint calendar
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            <span className="font-mono text-slate-300">{formatHeaderDate(data.windowStart)}</span>
            {' – '}
            <span className="font-mono text-slate-300">{formatHeaderDate(data.windowEnd)}</span>
            <span className="mx-2 text-slate-600">·</span>
            <span className="font-mono text-slate-300">
              {completedPoints}/{totalPoints} pt
            </span>{' '}
            <span className="text-slate-500">({completionPct}%)</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-2 rounded-lg border border-[#232A3D] bg-[#131826] px-3 py-1.5 text-xs text-slate-400">
            <FolderGit2 className="h-3.5 w-3.5 text-[#818CF8]" />
            <span>Project</span>
            <select
              aria-label="Filter sprints by project"
              value={selectedRepoId}
              onChange={(e) => void handleFilterChange(e.target.value)}
              className="bg-transparent font-medium text-white focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-[#131826] text-white">
                All projects
              </option>
              {repositories.map((repo) => (
                <option key={repo.id} value={repo.id} className="bg-[#131826] text-white">
                  {repo.owner}/{repo.name}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => void handleGenerateSprints()}
            disabled={!canGenerate}
            title={
              !selectedRepo
                ? 'Select a project with attached documentation to generate sprints'
                : !selectedRepoHasDocs
                  ? 'Attach documentation to this repository first'
                  : 'Generate weekly sprints from attached documentation'
            }
            className="inline-flex items-center gap-2 rounded-lg bg-[#6366F1] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#818CF8] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            {generating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {generating ? 'Generating sprints...' : 'Generate sprints'}
          </button>
        </div>
      </div>

      {/* Missing-docs inline notice */}
      {selectedRepo && !selectedRepoHasDocs && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-4 py-2.5 text-xs text-[#FCD34D]">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              <strong className="font-medium">{selectedRepo.name}</strong> has no attached documentation yet.
            </span>
          </div>
          {onOpenRepositories && (
            <button
              type="button"
              onClick={onOpenRepositories}
              className="font-medium text-white underline decoration-[#F59E0B]/60 underline-offset-2 hover:text-[#FDE68A] cursor-pointer"
            >
              Add documentation in Repositories →
            </button>
          )}
        </div>
      )}

      {toast && (
        <div className="flex items-center gap-2 rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-3.5 py-2.5 text-xs text-[#6EE7B7]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {actionError && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-2.5 text-xs text-[#FCA5A5]">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-slate-300 underline hover:text-white cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 3-Tab View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#232A3D] pb-3">
        <div
          role="tablist"
          aria-label="Sprint calendar views"
          className="inline-flex rounded-lg border border-[#232A3D] bg-[#0B0E17] p-1"
        >
          {(
            [
              { key: 'month', label: 'Month Calendar', icon: CalendarDays },
              { key: 'timeline', label: 'Timeline Roadmap', icon: GanttChart },
              { key: 'board', label: 'Sprint Board', icon: Columns3 },
            ] as const
          ).map(({ key, label, icon: Icon }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveTab(key)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#131826] text-white border border-[#2E3852]'
                    : 'text-slate-400 border border-transparent hover:text-slate-200'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#818CF8]' : 'text-slate-500'}`} />
                {label}
              </button>
            );
          })}
        </div>

        {/* Contextual sub-controls per tab */}
        {activeTab === 'month' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={jumpToToday}
              className="rounded-lg border border-[#232A3D] bg-[#131826] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-[#6366F1]/50 hover:text-white cursor-pointer"
            >
              Today
            </button>
            <div className="inline-flex items-center rounded-lg border border-[#232A3D] bg-[#131826]">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[128px] px-2 text-center text-xs font-semibold text-white">
                {FULL_MONTHS[monthCursor.month]} {monthCursor.year}
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {activeTab === 'board' && data.sprints.length > 0 && (
          <div className="inline-flex items-center rounded-lg border border-[#232A3D] bg-[#0B0E17] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setBoardGrouping('sprint')}
              className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                boardGrouping === 'sprint'
                  ? 'bg-[#131826] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              By sprint
            </button>
            <button
              type="button"
              onClick={() => setBoardGrouping('status')}
              className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                boardGrouping === 'status'
                  ? 'bg-[#131826] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              By status
            </button>
          </div>
        )}

        {activeTab === 'timeline' && (
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm border border-[#6366F1]/80 bg-[#6366F1]/25" />
              Active
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm border border-[#10B981]/50 bg-[#10B981]/15" />
              Completed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Diamond className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
              Milestone
            </span>
          </div>
        )}
      </div>

      {/* Main Content Area */}
      <div className={`transition-opacity ${filtering ? 'opacity-60' : 'opacity-100'}`}>
        {data.sprints.length === 0 ? (
          renderEmptyState()
        ) : activeTab === 'month' ? (
          /* ===================== TAB 1: MONTH CALENDAR ===================== */
          <section className="overflow-hidden rounded-xl border border-[#232A3D] bg-[#131826]">
            {/* Weekday headers */}
            <div className="grid grid-cols-7 border-b border-[#232A3D] bg-[#0F131F]">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="border-r border-[#232A3D] px-3 py-2 text-[11px] font-medium uppercase tracking-wider text-slate-500 last:border-r-0"
                >
                  {day}
                </div>
              ))}
            </div>

            {/* Week rows with spanning sprint banners */}
            <div className="divide-y divide-[#232A3D]">
              {monthWeeks.map((week, weekIdx) => {
                const weekStartIso = week[0].iso;
                const weekEndIso = week[6].iso;

                const weekSprints = data.sprints
                  .filter((s) => s.startDate <= weekEndIso && s.endDate >= weekStartIso)
                  .map((sprint) => {
                    const startCol = Math.max(
                      0,
                      Math.round((parseIsoDate(sprint.startDate) - parseIsoDate(weekStartIso)) / DAY_MS),
                    );
                    const endCol = Math.min(
                      6,
                      Math.round((parseIsoDate(sprint.endDate) - parseIsoDate(weekStartIso)) / DAY_MS),
                    );
                    return {
                      sprint,
                      startCol: startCol + 1, // 1-indexed CSS grid col
                      span: Math.max(1, endCol - startCol + 1),
                      isStart: sprint.startDate >= weekStartIso,
                      isEnd: sprint.endDate <= weekEndIso,
                    };
                  });

                return (
                  <div key={`week-${weekIdx}`} className="relative min-h-[122px] bg-[#0B0E17]">
                    {/* Day cell backgrounds & numbers */}
                    <div className="grid grid-cols-7">
                      {week.map((cell) => {
                        const isToday = cell.iso === data.todayDate;
                        const dayMilestones = data.milestones.filter((ms) => ms.date === cell.iso);
                        return (
                          <div
                            key={cell.iso}
                            className={`min-h-[122px] border-r border-[#232A3D]/80 p-2 last:border-r-0 ${
                              isToday
                                ? 'bg-[#6366F1]/[0.07] ring-1 ring-inset ring-[#6366F1]/50'
                                : cell.inMonth
                                  ? 'bg-[#0B0E17]'
                                  : 'bg-[#090B12]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className={`font-mono text-xs ${
                                  isToday
                                    ? 'font-semibold text-[#A5B4FC]'
                                    : cell.inMonth
                                      ? 'text-slate-300'
                                      : 'text-slate-600'
                                }`}
                              >
                                {cell.day}
                              </span>
                              {isToday && (
                                <span className="rounded bg-[#6366F1] px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wide text-white">
                                  Today
                                </span>
                              )}
                            </div>

                            {dayMilestones.length > 0 && (
                              <div className="mt-1 space-y-1">
                                {dayMilestones.map((ms) => (
                                  <div
                                    key={ms.id}
                                    className="flex items-center gap-1 truncate rounded border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#FCD34D]"
                                    title={ms.description}
                                  >
                                    <span className="h-1.5 w-1.5 shrink-0 rotate-45 bg-[#F59E0B]" />
                                    <span className="truncate">{ms.label}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Spanning sprint banner overlay */}
                    {weekSprints.length > 0 && (
                      <div className="pointer-events-none absolute inset-x-0 top-9 z-10 space-y-1 px-1">
                        {weekSprints.map(({ sprint, startCol, span, isStart, isEnd }) => {
                          const pct =
                            sprint.totalPoints > 0
                              ? Math.round((sprint.completedPoints / sprint.totalPoints) * 100)
                              : 0;
                          return (
                            <div key={`${weekIdx}-${sprint.id}`} className="grid grid-cols-7">
                              <button
                                type="button"
                                onClick={() => setSelectedSprintId(sprint.id)}
                                style={{ gridColumn: `${startCol} / span ${span}` }}
                                className={`pointer-events-auto flex items-center justify-between gap-2 overflow-hidden border px-2 py-1 text-left transition-colors cursor-pointer ${
                                  isStart ? 'rounded-l-md' : 'rounded-l-none border-l-0'
                                } ${
                                  isEnd ? 'rounded-r-md' : 'rounded-r-none border-r-0'
                                } ${getSprintBarClass(sprint.status)}`}
                              >
                                <div className="flex min-w-0 items-center gap-1.5">
                                  <span className="truncate text-[11px] font-semibold">
                                    {sprint.name}
                                  </span>
                                  {isAllProjects && span >= 2 && (
                                    <span className="shrink-0 rounded border border-[#232A3D] bg-[#0B0E17]/80 px-1 py-0.5 font-mono text-[9px] text-slate-300">
                                      {sprint.repositoryName}
                                    </span>
                                  )}
                                </div>
                                {span >= 2 && (
                                  <span className="shrink-0 font-mono text-[10px] opacity-80">
                                    {sprint.completedPoints}/{sprint.totalPoints}pt · {pct}%
                                  </span>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ) : activeTab === 'timeline' ? (
          /* ===================== TAB 2: TIMELINE ROADMAP ===================== */
          <section className="rounded-xl border border-[#232A3D] bg-[#131826] p-5">
            <div className="overflow-x-auto pb-2">
              <div className="min-w-[880px] pr-4 pl-1">
                {/* Date axis */}
                <div className="mb-2 flex items-end gap-3">
                  <div className="w-56 shrink-0 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Sprint & tasks
                  </div>
                  <div className="relative h-6 flex-1">
                    {axisTicks.map((tick, index) => {
                      const left = pctAtMs(tick.ms);
                      const isLast = index === axisTicks.length - 1;
                      const isFirst = index === 0;
                      return (
                        <span
                          key={`${tick.label}-${index}`}
                          style={{ left: `${left}%` }}
                          className={`absolute top-0 whitespace-nowrap font-mono text-[11px] text-slate-400 ${
                            isLast
                              ? '-translate-x-full'
                              : isFirst
                                ? 'translate-x-0'
                                : '-translate-x-1/2'
                          }`}
                        >
                          {tick.label}
                        </span>
                      );
                    })}
                  </div>
                </div>

                {/* Milestones strip */}
                {data.milestones.length > 0 && (
                  <div className="mb-3 flex items-center gap-3">
                    <div className="w-56 shrink-0" />
                    <div className="relative h-14 flex-1">
                      {data.milestones.map((ms) => {
                        const left = pctAt(ms.date, 0.5);
                        const nearRight = left > 82;
                        const topClass = ms.lane === 0 ? 'top-0' : 'top-7';
                        return (
                          <div
                            key={ms.id}
                            style={{ left: `${left}%` }}
                            className={`absolute ${topClass} z-20`}
                          >
                            <div
                              className={`flex items-center gap-1.5 whitespace-nowrap rounded border border-[#F59E0B]/35 bg-[#0B0E17] px-2 py-0.5 text-[10px] font-medium text-[#FCD34D] ${
                                nearRight ? '-translate-x-[calc(100%-8px)]' : '-translate-x-1/2'
                              }`}
                            >
                              <span className="h-1.5 w-1.5 shrink-0 rotate-45 bg-[#F59E0B]" />
                              {ms.label} · {ms.displayDate}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Sprint bars + expandable task rows */}
                <div className="divide-y divide-[#232A3D] rounded-xl border border-[#232A3D] bg-[#0B0E17]">
                  {data.sprints.map((sprint) => {
                    const left = pctAt(sprint.startDate);
                    const right = pctAt(sprint.endDate, 1);
                    const width = Math.max(right - left, 8);
                    const progressPct =
                      sprint.totalPoints > 0
                        ? Math.round((sprint.completedPoints / sprint.totalPoints) * 100)
                        : 0;
                    const expanded = Boolean(expandedSprintIds[sprint.id]);
                    const tasks = sprint.tasks ?? [];
                    const badge = getStatusBadgeProps(sprint.status);

                    return (
                      <div key={sprint.id}>
                        {/* Sprint row */}
                        <div className="flex items-center gap-3 px-3 py-3 hover:bg-[#0F131F]/60">
                          <div className="flex w-52 shrink-0 items-center gap-2">
                            <button
                              type="button"
                              onClick={() => toggleExpandedSprint(sprint.id)}
                              aria-label={expanded ? `Collapse ${sprint.name}` : `Expand ${sprint.name}`}
                              className="rounded p-1 text-slate-400 hover:bg-[#232A3D] hover:text-white cursor-pointer"
                            >
                              {expanded ? (
                                <ChevronDown className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedSprintId(sprint.id)}
                              className="min-w-0 flex-1 text-left cursor-pointer"
                            >
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-xs font-semibold text-white hover:text-[#A5B4FC]">
                                  {sprint.name}
                                </span>
                              </div>
                              <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] text-slate-500">
                                {isAllProjects && (
                                  <span className="truncate text-slate-400">
                                    {sprint.repositoryName} ·
                                  </span>
                                )}
                                <span className="shrink-0">{tasks.length} tasks</span>
                              </div>
                            </button>
                          </div>

                          <div className="relative h-12 flex-1">
                            {/* Grid lines */}
                            {axisTicks.map((tick, index) => (
                              <div
                                key={`tg-${sprint.id}-${index}`}
                                style={{ left: `${pctAtMs(tick.ms)}%` }}
                                className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[#232A3D]/80"
                              />
                            ))}

                            {/* Vertical Today marker */}
                            {showTodayMarker && (
                              <div
                                style={{ left: `${todayPct}%` }}
                                className="pointer-events-none absolute inset-y-0 z-20 border-l-2 border-[#6366F1]"
                              />
                            )}

                            {/* Clickable Sprint Bar */}
                            <button
                              type="button"
                              onClick={() => setSelectedSprintId(sprint.id)}
                              style={{ left: `${left}%`, width: `${width}%` }}
                              className={`absolute inset-y-0.5 z-10 flex flex-col justify-center overflow-hidden rounded-lg border px-2.5 text-left transition-colors cursor-pointer ${getSprintBarClass(
                                sprint.status,
                              )}`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate text-[11px] font-semibold">
                                  {sprint.displayRange}
                                </span>
                                {width > 12 && (
                                  <span className="shrink-0 font-mono text-[10px] opacity-85">
                                    {sprint.completedPoints}/{sprint.totalPoints}pt
                                  </span>
                                )}
                              </div>
                              <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[#0B0E17]/80">
                                <div
                                  className={`h-full rounded-full transition-all duration-200 ${
                                    sprint.status === 'completed'
                                      ? 'bg-[#10B981]'
                                      : sprint.status === 'active'
                                        ? 'bg-[#818CF8]'
                                        : 'bg-slate-500'
                                  }`}
                                  style={{ width: `${progressPct}%` }}
                                />
                              </div>
                            </button>
                          </div>
                        </div>

                        {/* Expanded inline task rows */}
                        {expanded && (
                          <div className="border-t border-[#232A3D]/70 bg-[#090C14] px-3 py-2">
                            {tasks.length === 0 ? (
                              <p className="pl-9 py-1.5 text-xs text-slate-500">
                                No tasks defined for this sprint.
                              </p>
                            ) : (
                              <div className="space-y-1 pl-8">
                                {tasks.map((task) => (
                                  <div
                                    key={task.id}
                                    className="flex items-center justify-between gap-3 rounded-md border border-transparent px-2 py-1.5 transition-colors hover:border-[#232A3D] hover:bg-[#131826]"
                                  >
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleToggleTask(sprint.id, task.id, !task.completed)
                                      }
                                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                                    >
                                      <span
                                        className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border transition-colors ${
                                          task.completed
                                            ? 'border-[#10B981] bg-[#10B981] text-[#0B0E17]'
                                            : 'border-[#334155] bg-[#0B0E17]'
                                        }`}
                                      >
                                        {task.completed && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                                      </span>
                                      <span
                                        className={`truncate text-xs ${
                                          task.completed
                                            ? 'text-slate-500 line-through'
                                            : 'text-slate-300'
                                        }`}
                                      >
                                        {task.title}
                                      </span>
                                    </button>
                                    <div className="flex shrink-0 items-center gap-2">
                                      <span className="rounded border border-[#232A3D] bg-[#0B0E17] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                                        {task.points} pt
                                      </span>
                                      <StatusBadge tone={badge.tone} label={task.completed ? 'Done' : badge.label} />
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        ) : boardGrouping === 'sprint' ? (
          /* ===================== TAB 3A: SPRINT BOARD (BY SPRINT) ===================== */
          <section className="flex gap-4 overflow-x-auto pb-2">
            {data.sprints.map((sprint) => {
              const badge = getStatusBadgeProps(sprint.status);
              const tasks = sprint.tasks ?? [];
              const progressPct =
                sprint.totalPoints > 0
                  ? Math.round((sprint.completedPoints / sprint.totalPoints) * 100)
                  : 0;

              return (
                <div
                  key={sprint.id}
                  className="flex w-80 shrink-0 flex-col rounded-xl border border-[#232A3D] bg-[#131826]"
                >
                  {/* Column Header */}
                  <button
                    type="button"
                    onClick={() => setSelectedSprintId(sprint.id)}
                    className="border-b border-[#232A3D] p-4 text-left transition-colors hover:bg-[#0F131F] cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-white">
                          {sprint.name}
                        </h3>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                          {sprint.displayRange}
                        </p>
                      </div>
                      <StatusBadge tone={badge.tone} label={badge.label} />
                    </div>

                    {isAllProjects && (
                      <span className="mt-2 inline-block rounded border border-[#232A3D] bg-[#0B0E17] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                        {sprint.repositoryName}
                      </span>
                    )}

                    <div className="mt-3 flex items-center justify-between font-mono text-[11px]">
                      <span className="text-slate-400">{tasks.length} tasks</span>
                      <span className="text-white">
                        {sprint.completedPoints} / {sprint.totalPoints} pt
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#0B0E17]">
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${
                          sprint.status === 'completed' ? 'bg-[#10B981]' : 'bg-[#6366F1]'
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </button>

                  {/* Task Cards */}
                  <div className="flex-1 space-y-2.5 p-3">
                    {tasks.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-[#232A3D] p-4 text-center text-xs text-slate-500">
                        No tasks in this sprint.
                      </div>
                    ) : (
                      tasks.map((task) => (
                        <div
                          key={task.id}
                          className={`rounded-lg border p-3 transition-colors ${
                            task.completed
                              ? 'border-[#10B981]/25 bg-[#0B0E17]/70'
                              : 'border-[#232A3D] bg-[#0B0E17] hover:border-[#475569]'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <button
                              type="button"
                              aria-label={task.completed ? `Mark "${task.title}" incomplete` : `Mark "${task.title}" complete`}
                              onClick={() =>
                                void handleToggleTask(sprint.id, task.id, !task.completed)
                              }
                              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors cursor-pointer ${
                                task.completed
                                  ? 'border-[#10B981] bg-[#10B981] text-[#0B0E17]'
                                  : 'border-[#334155] bg-[#131826] hover:border-[#6366F1]'
                              }`}
                            >
                              {task.completed && <Check className="h-3 w-3 stroke-[3]" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedSprintId(sprint.id)}
                              className={`flex-1 text-left text-xs leading-relaxed cursor-pointer ${
                                task.completed ? 'text-slate-500 line-through' : 'text-slate-200'
                              }`}
                            >
                              {task.title}
                            </button>
                          </div>
                          <div className="mt-2.5 flex items-center justify-between pl-6">
                            <span className="font-mono text-[10px] text-slate-500">
                              {task.completed ? 'Completed' : 'Open'}
                            </span>
                            <span className="rounded border border-[#232A3D] bg-[#131826] px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                              {task.points} pt
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </section>
        ) : (
          /* ===================== TAB 3B: SPRINT BOARD (BY STATUS) ===================== */
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {(
              [
                {
                  key: 'upcoming',
                  label: 'Planned',
                  tone: 'neutral' as const,
                  items: data.sprints.flatMap((sprint) =>
                    (sprint.tasks ?? [])
                      .filter((t) => !t.completed && sprint.status === 'upcoming')
                      .map((task) => ({ sprint, task })),
                  ),
                },
                {
                  key: 'active',
                  label: 'In Progress',
                  tone: 'indigo' as const,
                  items: data.sprints.flatMap((sprint) =>
                    (sprint.tasks ?? [])
                      .filter((t) => !t.completed && sprint.status === 'active')
                      .map((task) => ({ sprint, task })),
                  ),
                },
                {
                  key: 'completed',
                  label: 'Completed',
                  tone: 'healthy' as const,
                  items: data.sprints.flatMap((sprint) =>
                    (sprint.tasks ?? [])
                      .filter((t) => t.completed)
                      .map((task) => ({ sprint, task })),
                  ),
                },
              ]
            ).map((col) => {
              const colPoints = col.items.reduce((sum, item) => sum + item.task.points, 0);
              return (
                <div
                  key={col.key}
                  className="flex flex-col rounded-xl border border-[#232A3D] bg-[#131826]"
                >
                  <div className="flex items-center justify-between border-b border-[#232A3D] px-4 py-3">
                    <div className="flex items-center gap-2">
                      <StatusBadge tone={col.tone} label={col.label} />
                      <span className="font-mono text-xs text-slate-500">
                        {col.items.length}
                      </span>
                    </div>
                    <span className="font-mono text-xs font-medium text-white">
                      {colPoints} pt
                    </span>
                  </div>

                  <div className="space-y-2.5 p-3">
                    {col.items.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-[#232A3D] px-4 py-6 text-center text-xs text-slate-500">
                        No tasks in {col.label.toLowerCase()}.
                      </div>
                    ) : (
                      col.items.map(({ sprint, task }) => (
                        <div
                          key={`${sprint.id}-${task.id}`}
                          className="rounded-lg border border-[#232A3D] bg-[#0B0E17] p-3 hover:border-[#475569]"
                        >
                          <div className="flex items-start gap-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                void handleToggleTask(sprint.id, task.id, !task.completed)
                              }
                              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors cursor-pointer ${
                                task.completed
                                  ? 'border-[#10B981] bg-[#10B981] text-[#0B0E17]'
                                  : 'border-[#334155] bg-[#131826] hover:border-[#6366F1]'
                              }`}
                            >
                              {task.completed && <Check className="h-3 w-3 stroke-[3]" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedSprintId(sprint.id)}
                              className={`flex-1 text-left text-xs leading-relaxed cursor-pointer ${
                                task.completed ? 'text-slate-500 line-through' : 'text-slate-200'
                              }`}
                            >
                              {task.title}
                            </button>
                          </div>
                          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 pl-6">
                            <span className="truncate font-mono text-[10px] text-slate-500">
                              {sprint.name}
                              {isAllProjects ? ` · ${sprint.repositoryName}` : ''}
                            </span>
                            <span className="shrink-0 rounded border border-[#232A3D] bg-[#131826] px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                              {task.points} pt
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </section>
        )}
      </div>

      {/* Sprint Detail Drawer */}
      <SprintDetailDrawer
        sprint={selectedSprint}
        onClose={() => setSelectedSprintId(null)}
        onToggleTask={(sprintId, taskId, nextCompleted) =>
          void handleToggleTask(sprintId, taskId, nextCompleted)
        }
      />
    </div>
  );
};
