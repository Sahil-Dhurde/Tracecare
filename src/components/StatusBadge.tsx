import React from 'react';

interface StatusBadgeProps {
  label: string;
  tone?: 'teal' | 'green' | 'amber' | 'rose' | 'slate' | 'navy';
  dot?: boolean;
}

const TONE_MAP: Record<NonNullable<StatusBadgeProps['tone']>, string> = {
  teal: 'bg-teal-50 text-teal-800 border-teal-200',
  green: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  rose: 'bg-rose-50 text-rose-800 border-rose-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
  navy: 'bg-slate-900 text-white border-slate-900',
};

const DOT_MAP: Record<NonNullable<StatusBadgeProps['tone']>, string> = {
  teal: 'bg-teal-500',
  green: 'bg-emerald-500',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
  slate: 'bg-slate-400',
  navy: 'bg-teal-400',
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ label, tone = 'slate', dot = false }) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${TONE_MAP[tone]}`}
  >
    {dot && <span className={`h-1.5 w-1.5 rounded-full ${DOT_MAP[tone]}`} />}
    {label}
  </span>
);
