import React, { useEffect } from 'react';
import { CalendarDays, Check, FolderGit2, Target, User, X } from 'lucide-react';
import type { SprintItem } from '../types';
import { StatusBadge } from './StatusBadge';

interface SprintDetailDrawerProps {
  sprint: SprintItem | null;
  onClose: () => void;
  onToggleTask: (sprintId: string, taskId: string, nextCompleted: boolean) => void;
}

const SPRINT_STATUS_BADGE: Record<
  SprintItem['status'],
  { tone: 'indigo' | 'healthy' | 'neutral'; label: string }
> = {
  active: { tone: 'indigo', label: 'Active' },
  completed: { tone: 'healthy', label: 'Completed' },
  upcoming: { tone: 'neutral', label: 'Planned' },
};

export const SprintDetailDrawer: React.FC<SprintDetailDrawerProps> = ({
  sprint,
  onClose,
  onToggleTask,
}) => {
  useEffect(() => {
    if (!sprint) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sprint, onClose]);

  if (!sprint) return null;

  const badge = SPRINT_STATUS_BADGE[sprint.status];
  const tasks = sprint.tasks ?? [];
  const totalPoints = Math.max(sprint.totalPoints, 0);
  const completedPoints = Math.max(sprint.completedPoints, 0);
  const progressPct =
    totalPoints > 0 ? Math.min(100, Math.round((completedPoints / totalPoints) * 100)) : 0;
  const completedCount = tasks.filter((t) => t.completed).length;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`${sprint.name} details`}
    >
      <div className="fixed inset-0" onClick={onClose} />
      <aside className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-[#232A3D] bg-[#131826] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#232A3D] px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-lg font-semibold text-white">{sprint.name}</h2>
              <StatusBadge tone={badge.tone} label={badge.label} />
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1 rounded border border-[#232A3D] bg-[#0B0E17] px-2 py-0.5 font-mono text-[11px] text-slate-300">
                <FolderGit2 className="h-3 w-3 text-[#818CF8]" />
                {sprint.repositoryName}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-400">
                <CalendarDays className="h-3 w-3 text-slate-500" />
                {sprint.displayRange}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                <User className="h-3 w-3 text-slate-500" />
                {sprint.owner}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sprint drawer"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-[#232A3D] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Goal */}
          <div className="rounded-lg border border-[#232A3D] bg-[#0B0E17] p-4">
            <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-500">
              <Target className="h-3.5 w-3.5 text-[#818CF8]" />
              Sprint goal
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-200">{sprint.goal}</p>
          </div>

          {/* Live Story Point Progress */}
          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-medium text-slate-400">Story point progress</span>
              <span className="font-mono text-xs text-white">
                {completedPoints} / {totalPoints} pt{' '}
                <span className="text-slate-500">({progressPct}%)</span>
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[#0B0E17] border border-[#232A3D]">
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  sprint.status === 'completed' ? 'bg-[#10B981]' : 'bg-[#6366F1]'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-500">
              {completedCount} of {tasks.length} tasks completed · {sprint.openTasks} remaining
            </p>
          </div>

          {/* Interactive Task Checklist */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Tasks</h3>
              <span className="font-mono text-[11px] text-slate-500">
                Click to toggle completion
              </span>
            </div>

            {tasks.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#232A3D] bg-[#0B0E17]/60 px-4 py-6 text-center text-xs text-slate-400">
                No tasks attached to this sprint yet.
              </div>
            ) : (
              <ul className="space-y-2">
                {tasks.map((task) => (
                  <li key={task.id}>
                    <button
                      type="button"
                      onClick={() => onToggleTask(sprint.id, task.id, !task.completed)}
                      className={`flex w-full items-start gap-3 rounded-lg border px-3.5 py-3 text-left transition-colors cursor-pointer ${
                        task.completed
                          ? 'border-[#10B981]/30 bg-[#10B981]/5 hover:border-[#10B981]/50'
                          : 'border-[#232A3D] bg-[#0B0E17] hover:border-[#6366F1]/50 hover:bg-[#0F131F]'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                          task.completed
                            ? 'border-[#10B981] bg-[#10B981] text-[#0B0E17]'
                            : 'border-[#334155] bg-[#131826]'
                        }`}
                      >
                        {task.completed && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                      <span
                        className={`flex-1 text-xs leading-relaxed ${
                          task.completed ? 'text-slate-400 line-through' : 'text-slate-200'
                        }`}
                      >
                        {task.title}
                      </span>
                      <span
                        className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                          task.completed
                            ? 'border-[#10B981]/30 bg-[#10B981]/10 text-[#6EE7B7]'
                            : 'border-[#232A3D] bg-[#131826] text-slate-400'
                        }`}
                      >
                        {task.points} pt
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
};
