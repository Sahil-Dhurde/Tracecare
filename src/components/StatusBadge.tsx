import React from 'react';

interface StatusBadgeProps {
  label: string;
  tone?: 'teal' | 'green' | 'amber' | 'rose' | 'slate' | 'navy';
  dot?: boolean;
  size?: 'sm' | 'md';
}

const TONE_MAP: Record<NonNullable<StatusBadgeProps['tone']>, string> = {
  teal: 'bg-teal-50 text-teal-800 border-teal-200',
  green: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  rose: 'bg-rose-50 text-rose-800 border-rose-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
  navy: 'bg-navy-900 text-white border-navy-900',
};

const DOT_MAP: Record<NonNullable<StatusBadgeProps['tone']>, string> = {
  teal: 'bg-teal-600',
  green: 'bg-emerald-600',
  amber: 'bg-amber-600',
  rose: 'bg-rose-600',
  slate: 'bg-slate-500',
  navy: 'bg-teal-300',
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  label,
  tone = 'slate',
  dot = false,
  size = 'md',
}) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap ${
      size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs'
    } ${TONE_MAP[tone]}`}
  >
    {dot && <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${DOT_MAP[tone]}`} aria-hidden="true" />}
    {label}
  </span>
);
