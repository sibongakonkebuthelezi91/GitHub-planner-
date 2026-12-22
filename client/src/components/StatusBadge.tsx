import React from 'react';

type BadgeTone = 'healthy' | 'degraded' | 'failed' | 'indigo' | 'neutral';

interface StatusBadgeProps {
  tone: BadgeTone;
  label: string;
  dot?: boolean;
  className?: string;
}

const TONE_STYLES: Record<BadgeTone, { wrapper: string; dot: string }> = {
  healthy: {
    wrapper: 'bg-[#10B981]/10 text-[#34D399] border-[#10B981]/25',
    dot: 'bg-[#10B981]',
  },
  degraded: {
    wrapper: 'bg-[#F59E0B]/10 text-[#FBBF24] border-[#F59E0B]/25',
    dot: 'bg-[#F59E0B]',
  },
  failed: {
    wrapper: 'bg-[#EF4444]/10 text-[#F87171] border-[#EF4444]/25',
    dot: 'bg-[#EF4444]',
  },
  indigo: {
    wrapper: 'bg-[#6366F1]/15 text-[#A5B4FC] border-[#6366F1]/30',
    dot: 'bg-[#818CF8]',
  },
  neutral: {
    wrapper: 'bg-slate-800/70 text-slate-300 border-[#232A3D]',
    dot: 'bg-slate-400',
  },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  tone,
  label,
  dot = true,
  className = '',
}) => {
  const styles = TONE_STYLES[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${styles.wrapper} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${styles.dot}`} />}
      {label}
    </span>
  );
};
