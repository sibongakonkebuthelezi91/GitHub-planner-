import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export const LoadingSkeleton: React.FC<{ label?: string }> = ({
  label = 'Loading workspace data…',
}) => (
  <div className="space-y-4">
    <div className="flex items-center gap-2 text-sm text-slate-400">
      <RefreshCw className="h-4 w-4 animate-spin text-[#6366F1]" />
      <span>{label}</span>
    </div>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[0, 1, 2, 3].map((idx) => (
        <div
          key={idx}
          className="h-28 animate-pulse rounded-xl border border-[#232A3D] bg-[#131826]"
        />
      ))}
    </div>
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div className="h-72 animate-pulse rounded-xl border border-[#232A3D] bg-[#131826] lg:col-span-2" />
      <div className="h-72 animate-pulse rounded-xl border border-[#232A3D] bg-[#131826]" />
    </div>
  </div>
);

export const ErrorBanner: React.FC<{ message: string; onRetry?: () => void }> = ({
  message,
  onRetry,
}) => (
  <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-4 sm:flex-row sm:items-center">
    <div className="flex items-center gap-2.5 text-sm text-[#FCA5A5]">
      <AlertTriangle className="h-4 w-4 shrink-0 text-[#EF4444]" />
      <span>{message}</span>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="rounded-lg border border-[#EF4444]/40 bg-[#0B0E17]/60 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#EF4444]/20 cursor-pointer"
      >
        Retry
      </button>
    )}
  </div>
);
