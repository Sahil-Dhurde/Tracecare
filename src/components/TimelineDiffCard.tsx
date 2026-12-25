import React from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  GitCompareArrows,
  Minus,
  Pill,
  Printer,
  Stethoscope,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { StatusBadge } from './StatusBadge';
import { TiltCard } from './TiltCard';

interface TimelineDiffCardProps {
  onOpenCareSheet?: () => void;
  compact?: boolean;
}

export const TimelineDiffCard: React.FC<TimelineDiffCardProps> = ({
  onOpenCareSheet,
  compact = false,
}) => {
  const { activePatient, conflicts } = useTraceCare();

  const actual = activePatient.measurements.filter((m) => !m.isForecast);
  const prev = actual.length >= 2 ? actual[actual.length - 2] : actual[0];
  const curr = actual[actual.length - 1];

  const openConflicts = conflicts.filter(
    (c) => c.patientId === activePatient.id && c.status === 'Needs Doctor Verification'
  );
  const conflictMeds = activePatient.medications.filter((m) => m.status === 'Conflict');
  const latestIntake = activePatient.intakeSubmissions[0];
  const lastConsult = activePatient.previousConsultations[0];

  const deltas =
    prev && curr
      ? [
          {
            label: 'HbA1c',
            prev: `${prev.hba1c}%`,
            curr: `${curr.hba1c}%`,
            diff: Number((curr.hba1c - prev.hba1c).toFixed(1)),
            unit: '%',
            lowerIsBetter: true,
          },
          {
            label: 'Fasting Glucose',
            prev: `${prev.fastingGlucose}`,
            curr: `${curr.fastingGlucose}`,
            diff: curr.fastingGlucose - prev.fastingGlucose,
            unit: ' mg/dL',
            lowerIsBetter: true,
          },
          {
            label: 'Blood Pressure',
            prev: `${prev.systolicBp}/${prev.diastolicBp}`,
            curr: `${curr.systolicBp}/${curr.diastolicBp}`,
            diff: curr.systolicBp - prev.systolicBp,
            unit: ' sys',
            lowerIsBetter: true,
          },
          {
            label: 'Weight',
            prev: `${prev.weightKg} kg`,
            curr: `${curr.weightKg} kg`,
            diff: Number((curr.weightKg - prev.weightKg).toFixed(1)),
            unit: ' kg',
            lowerIsBetter: true,
          },
        ]
      : [];

  return (
    <div className="tc-card overflow-hidden">
      {/* Subtle Gradient Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-gradient-to-r from-teal-50/90 via-white to-slate-50 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-600 text-white tc-icon-3d">
            <GitCompareArrows className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
              Since Last Visit — Patient Timeline Diff
            </h2>
            <p className="text-[11px] text-slate-500">
              {prev && curr
                ? `Comparing ${prev.label} → ${curr.label}`
                : 'Longitudinal comparison of symptoms, labs & medications'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge
            label={openConflicts.length > 0 ? `${openConflicts.length} Open Conflict` : 'No Conflicts'}
            tone={openConflicts.length > 0 ? 'rose' : 'green'}
            dot
          />
          {onOpenCareSheet && (
            <button
              type="button"
              onClick={onOpenCareSheet}
              className="tc-btn-secondary py-1.5 text-xs"
            >
              <Printer className="h-3.5 w-3.5 text-teal-600" />
              Care Sheet
            </button>
          )}
        </div>
      </div>

      {/* Lab & Vitals Deltas Strip */}
      {deltas.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-5 py-4 border-b border-slate-100 bg-slate-50/40">
          {deltas.map((d) => {
            const improved = d.diff < 0 && d.lowerIsBetter;
            const rose = d.diff > 0;
            return (
              <TiltCard
                key={d.label}
                intensity={7}
                lift={6}
                className="rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 space-y-1 shadow-[0_6px_16px_-8px_rgba(35,45,114,0.18)]"
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {d.label}
                </p>
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <span className="line-through decoration-slate-300">{d.prev}</span>
                  <ArrowRight className="h-3 w-3 text-slate-300" />
                  <span className="text-sm font-extrabold text-slate-900">{d.curr}</span>
                </div>
                <span
                  className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    d.diff === 0
                      ? 'bg-slate-100 text-slate-600'
                      : improved
                      ? 'bg-emerald-50 text-emerald-700'
                      : rose
                      ? 'bg-rose-50 text-rose-700'
                      : 'bg-teal-50 text-teal-700'
                  }`}
                >
                  {d.diff > 0 ? (
                    <ArrowUpRight className="h-3 w-3" />
                  ) : d.diff < 0 ? (
                    <ArrowDownRight className="h-3 w-3" />
                  ) : (
                    <Minus className="h-3 w-3" />
                  )}
                  {d.diff === 0 ? 'Unchanged' : `${d.diff > 0 ? '+' : ''}${d.diff}${d.unit}`}
                </span>
              </TiltCard>
            );
          })}
        </div>
      )}

      {/* Side-by-Side Comparison: Previous Visit vs Today */}
      <div className={`grid grid-cols-1 ${compact ? 'md:grid-cols-2' : 'lg:grid-cols-2'} divide-y lg:divide-y-0 lg:divide-x divide-slate-200`}>
        {/* Previous Visit */}
        <div className="p-5 space-y-3 bg-slate-50/35">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500">
              <Stethoscope className="h-3.5 w-3.5" />
              Previous Visit ({lastConsult?.date ?? activePatient.lastVisitDate})
            </span>
            <StatusBadge label="Baseline" tone="slate" />
          </div>
          <div className="space-y-2 text-xs text-slate-700 leading-relaxed">
            <p>
              <strong className="text-slate-900">Chief Complaint:</strong>{' '}
              {lastConsult?.chiefComplaint ?? 'Routine follow-up review'}
            </p>
            <p>
              <strong className="text-slate-900">Summary:</strong>{' '}
              {lastConsult?.summary ?? 'No prior visit note archived.'}
            </p>
            <div className="pt-1 flex flex-wrap gap-1.5">
              {activePatient.medications.slice(0, 3).map((m) => (
                <span
                  key={m.id}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-600"
                >
                  <Pill className="h-3 w-3 text-slate-400" />
                  {m.name}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Today / Current Visit */}
        <div className="p-5 space-y-3 bg-white">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-teal-700">
              <Stethoscope className="h-3.5 w-3.5" />
              Today / Active Status (Dec 20, 2026)
            </span>
            <StatusBadge label="Current" tone="teal" dot />
          </div>
          <div className="space-y-2 text-xs text-slate-700 leading-relaxed">
            <p>
              <strong className="text-slate-900">New Symptoms / Intake:</strong>{' '}
              {latestIntake
                ? `${latestIntake.chiefComplaint}${latestIntake.duration ? ` (${latestIntake.duration})` : ''}`
                : 'No new patient intake submitted today.'}
            </p>
            {conflictMeds.length > 0 ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50/75 px-3 py-2 text-[11px] text-rose-900 flex items-start gap-2">
                <AlertTriangle className="h-3.5 w-3.5 text-rose-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Med Edits / Discrepancy:</strong>{' '}
                  {conflictMeds.map((m) => `${m.name} (${m.dosage})`).join(' · ')}
                </span>
              </div>
            ) : (
              <p className="text-emerald-700 font-medium text-[11px]">
                No medication discrepancies detected between documents.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
