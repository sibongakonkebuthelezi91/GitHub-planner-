import React, { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Diamond, Flag, Target } from 'lucide-react';
import { api } from '../lib/api';
import type { SprintsResponse } from '../types';
import { ErrorBanner, LoadingSkeleton } from '../components/Feedback';
import { StatusBadge } from '../components/StatusBadge';

const DAY_MS = 24 * 60 * 60 * 1000;

function parseIsoDate(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

const SPRINT_BAR_STYLES: Record<string, string> = {
  active: 'bg-[#6366F1]/25 border-[#6366F1] text-white shadow-sm shadow-[#6366F1]/20',
  upcoming: 'bg-[#131826] border-[#2E3852] text-slate-200',
  completed: 'bg-[#10B981]/15 border-[#10B981]/50 text-[#6EE7B7]',
};

const SUMMARY_ACCENTS: Record<'indigo' | 'emerald' | 'amber', string> = {
  indigo: 'text-[#818CF8] bg-[#6366F1]/15',
  emerald: 'text-[#34D399] bg-[#10B981]/10',
  amber: 'text-[#FBBF24] bg-[#F59E0B]/10',
};

const AXIS_TICKS = [
  { label: '14 Dec', date: '2026-12-14' },
  { label: '28 Dec', date: '2026-12-28' },
  { label: '11 Jan', date: '2027-01-11' },
  { label: '25 Jan', date: '2027-01-25' },
  { label: '8 Feb', date: '2027-02-08' },
  { label: '14 Feb', date: '2027-02-14' },
];

export const SprintCalendarView: React.FC = () => {
  const [data, setData] = useState<SprintsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.getSprints());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load sprint calendar.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingSkeleton label="Loading Sprint 14–18 timeline…" />;
  if (error || !data) {
    return <ErrorBanner message={error ?? 'No sprint data available.'} onRetry={() => void load()} />;
  }

  const startMs = parseIsoDate(data.windowStart);
  const endMs = parseIsoDate(data.windowEnd);
  // Add 1 day so end date spans cleanly through the end of 14 Feb
  const totalDays = Math.max(1, (endMs - startMs) / DAY_MS + 1);

  const pctAt = (iso: string, offsetEnd = 0) => {
    const days = (parseIsoDate(iso) - startMs) / DAY_MS + offsetEnd;
    return Math.min(100, Math.max(0, (days / totalDays) * 100));
  };

  const todayPct = pctAt(data.todayDate, 0.5);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Sprint calendar
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Horizontal roadmap from <span className="font-mono text-slate-300">14 Dec 2026</span> to{' '}
            <span className="font-mono text-slate-300">14 Feb 2027</span>
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-[#6366F1] bg-[#6366F1]/30" />
            Active sprint
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Diamond className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
            Milestone
          </span>
        </div>
      </div>

      {/* Horizontal Timeline Card (scrolls horizontally on narrow screens, zero clipping on Sprint 18) */}
      <section className="rounded-xl border border-[#232A3D] bg-[#131826] p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">
            14 Dec 2026 – 14 Feb 2027 release window
          </h2>
          <span className="rounded-full border border-[#6366F1]/35 bg-[#6366F1]/15 px-2.5 py-0.5 font-mono text-xs text-[#A5B4FC]">
            {data.todayLabel}
          </span>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="min-w-[860px] pr-6 pl-2">
            {/* Axis date labels */}
            <div className="relative mb-2 h-6">
              {AXIS_TICKS.map((tick, index) => {
                const left = pctAt(tick.date);
                const isLast = index === AXIS_TICKS.length - 1;
                const isFirst = index === 0;
                return (
                  <span
                    key={tick.date}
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

            {/* Staggered Milestones Track (above Sprint bars so labels never collide) */}
            <div className="relative mb-3 h-20">
              {data.milestones.map((ms) => {
                const left = pctAt(ms.date, 0.5);
                const nearRight = left > 82;
                const topClass = ms.lane === 0 ? 'top-0' : 'top-9';
                return (
                  <div
                    key={ms.id}
                    style={{ left: `${left}%` }}
                    className={`absolute ${topClass} z-20 flex flex-col items-center`}
                  >
                    <div
                      className={`flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#F59E0B]/35 bg-[#0F131F] px-2 py-1 text-[11px] font-medium text-[#FCD34D] shadow-md ${
                        nearRight
                          ? '-translate-x-[calc(100%-8px)]'
                          : '-translate-x-1/2'
                      }`}
                    >
                      <span className="h-2 w-2 rotate-45 bg-[#F59E0B] shrink-0" />
                      <span>
                        {ms.label} <span className="text-[#F59E0B]/80">· {ms.displayDate}</span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Main Sprint Bars Track */}
            <div className="relative rounded-xl border border-[#232A3D] bg-[#0B0E17] px-0 py-6">
              {/* Vertical grid ticks */}
              {AXIS_TICKS.map((tick) => (
                <div
                  key={`grid-${tick.date}`}
                  style={{ left: `${pctAt(tick.date)}%` }}
                  className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[#232A3D]"
                />
              ))}

              {/* Vertical connector lines for milestones */}
              {data.milestones.map((ms) => (
                <div
                  key={`line-${ms.id}`}
                  style={{ left: `${pctAt(ms.date, 0.5)}%` }}
                  className="pointer-events-none absolute inset-y-0 border-l border-dotted border-[#F59E0B]/40"
                >
                  <span className="absolute -top-1.5 -left-[5px] h-2.5 w-2.5 rotate-45 border border-[#0B0E17] bg-[#F59E0B]" />
                </div>
              ))}

              {/* Today · 20 Dec marker */}
              <div
                style={{ left: `${todayPct}%` }}
                className="pointer-events-none absolute inset-y-0 z-30 border-l-2 border-[#6366F1]"
              >
                <span className="absolute -top-3 left-0 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#6366F1] px-2 py-0.5 font-mono text-[10px] font-semibold text-white shadow">
                  {data.todayLabel}
                </span>
              </div>

              {/* Sprint 14–18 bars stacked gently in rows to keep labels crisp and unclipped */}
              <div className="relative z-10 space-y-3">
                {data.sprints.map((sprint) => {
                  const left = pctAt(sprint.startDate);
                  const right = pctAt(sprint.endDate, 1);
                  const width = Math.max(right - left, 9);
                  const progressPct = Math.round(
                    (sprint.completedPoints / Math.max(sprint.totalPoints, 1)) * 100,
                  );

                  return (
                    <div key={sprint.id} className="relative h-12 w-full">
                      <div
                        style={{
                          left: `${left}%`,
                          width: `${width}%`,
                        }}
                        className={`absolute inset-y-0 flex flex-col justify-center overflow-hidden rounded-lg border px-2.5 ${SPRINT_BAR_STYLES[sprint.status]}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-semibold">
                            {sprint.name}
                          </span>
                          {width > 12 && (
                            <span className="shrink-0 font-mono text-[10px] opacity-80">
                              {sprint.displayRange}
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="h-1 flex-1 overflow-hidden rounded-full bg-[#0B0E17]/80">
                            <div
                              className={`h-full rounded-full ${
                                sprint.status === 'active' ? 'bg-[#818CF8]' : 'bg-slate-500'
                              }`}
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                          {width > 12 && (
                            <span className="shrink-0 font-mono text-[10px] opacity-80">
                              {sprint.completedPoints}/{sprint.totalPoints}pt
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3 Summary Cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {data.summaryCards.map((card, index) => {
          const Icon = index === 0 ? Target : index === 1 ? CalendarDays : Flag;
          return (
            <div
              key={card.id}
              className="rounded-xl border border-[#232A3D] bg-[#131826] p-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">{card.label}</span>
                <span className={`rounded-lg p-1.5 ${SUMMARY_ACCENTS[card.accent]}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-xl font-semibold tracking-tight text-white">
                {card.value}
              </p>
              <p className="mt-1 text-xs text-slate-400">{card.detail}</p>
            </div>
          );
        })}
      </section>

      {/* Sprint Breakdown Table */}
      <section className="rounded-xl border border-[#232A3D] bg-[#131826]">
        <div className="border-b border-[#232A3D] px-5 py-4">
          <h2 className="text-base font-semibold text-white">Sprint schedule</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#232A3D] text-xs font-medium text-slate-400">
                <th className="px-5 py-3">Sprint</th>
                <th className="px-5 py-3">Window</th>
                <th className="px-5 py-3">Goal</th>
                <th className="px-5 py-3">Owner</th>
                <th className="px-5 py-3 text-right">Points</th>
                <th className="px-5 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232A3D]">
              {data.sprints.map((sprint) => (
                <tr key={sprint.id} className="hover:bg-[#0F131F]/60">
                  <td className="px-5 py-3 font-medium text-white">{sprint.name}</td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-300 whitespace-nowrap">
                    {sprint.displayRange}
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-400">{sprint.goal}</td>
                  <td className="px-5 py-3 text-xs text-slate-300 whitespace-nowrap">
                    {sprint.owner}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-xs text-slate-300">
                    {sprint.completedPoints} / {sprint.totalPoints}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <StatusBadge
                      tone={sprint.status === 'active' ? 'indigo' : 'neutral'}
                      label={sprint.status === 'active' ? 'Active' : 'Planned'}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
