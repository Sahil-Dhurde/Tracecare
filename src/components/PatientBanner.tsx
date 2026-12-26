import React from 'react';
import { CheckCircle2, ShieldAlert, Calendar, UserCheck } from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { StatusBadge } from './StatusBadge';
import { TiltCard } from './TiltCard';

export const PatientBanner: React.FC<{ actions?: React.ReactNode }> = ({ actions }) => {
  const { activePatient, conflicts, consents } = useTraceCare();
  const openConflicts = conflicts.filter(
    (c) => c.patientId === activePatient.id && c.status === 'Needs Doctor Verification'
  ).length;
  const consent = consents[activePatient.id];

  return (
    <TiltCard
      intensity={2.4}
      lift={4}
      className="tc-card px-5 py-3.5 flex flex-wrap items-center justify-between gap-4"
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-sm font-bold text-white tc-avatar-3d">
          {activePatient.avatarInitials}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-slate-900 truncate">{activePatient.name}</h2>
            <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
              {activePatient.mrn}
            </span>
            <span className="text-xs text-slate-600">
              {activePatient.age}y · {activePatient.sex} · Blood {activePatient.bloodGroup}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1">
              <UserCheck className="h-3.5 w-3.5 text-teal-600" />
              {activePatient.primaryPhysician}
            </span>
            <span className="text-slate-300">|</span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              Last: {activePatient.lastVisitDate}
            </span>
            {activePatient.allergies.length > 0 && (
              <>
                <span className="text-slate-300">|</span>
                <span className="inline-flex items-center gap-1 font-medium text-rose-700">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Allergy: {activePatient.allergies.map((a) => a.substance).join(', ')}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge
          label={consent?.recordingConsent ? 'Consent: Active' : 'Consent: Off'}
          tone={consent?.recordingConsent ? 'green' : 'amber'}
          dot
        />
        {openConflicts > 0 && (
          <StatusBadge
            label={`${openConflicts} Conflict${openConflicts > 1 ? 's' : ''} Pending`}
            tone="rose"
            dot
          />
        )}
        {actions}
        {openConflicts === 0 && conflicts.some((c) => c.patientId === activePatient.id) && (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-3 w-3" /> Conflicts Reviewed
          </span>
        )}
      </div>
    </TiltCard>
  );
};
