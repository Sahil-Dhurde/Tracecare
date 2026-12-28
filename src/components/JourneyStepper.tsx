import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Check, ChevronRight } from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';

const STEPS = [
  { key: 'intake', label: 'Intake', path: '/portal' },
  { key: 'consent', label: 'Consent', path: '/consultation' },
  { key: 'transcript', label: 'Transcript', path: '/consultation' },
  { key: 'summary', label: 'Cited Summary', path: '/summary' },
  { key: 'soap', label: 'SOAP Draft', path: '/soap' },
  { key: 'approve', label: 'Doctor Approval', path: '/soap' },
  { key: 'reminders', label: 'Reminders', path: '/reminders' },
];

export const JourneyStepper: React.FC = () => {
  const { activePatient, consents, soapNotes, reminders, documents, summaryGeneratedAt } = useTraceCare();
  const location = useLocation();
  const consent = consents[activePatient.id];
  const soap = soapNotes[activePatient.id];
  const patReminders = reminders.filter((r) => r.patientId === activePatient.id);
  const hasTranscript = documents.some((d) => d.patientId === activePatient.id && d.type === 'Transcript');

  const doneMap: Record<string, boolean> = {
    intake: activePatient.intakeSubmissions.length > 0,
    consent: Boolean(consent?.recordingConsent),
    transcript: hasTranscript,
    summary: Boolean(summaryGeneratedAt[activePatient.id]),
    soap: soap ? soap.status !== 'Not Generated' : false,
    approve: soap?.status === 'Approved',
    reminders: patReminders.some(
      (r) =>
        r.deliveryStatus === 'Delivered (Simulated)' ||
        (r.doctorApproved && r.patientConfirmed)
    ),
  };

  return (
    <nav aria-label="Clinical workflow progress" className="tc-card px-4 py-2.5 overflow-x-auto">
      <div className="flex flex-wrap items-center gap-y-2 gap-x-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mr-2 shrink-0">
          Workflow
        </span>
        {STEPS.map((step, i) => {
          const done = doneMap[step.key];
          const active = location.pathname === step.path;
          return (
            <React.Fragment key={step.key}>
              <Link
                to={step.path}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors border ${
                  done
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                    : active
                    ? 'bg-teal-50 text-teal-800 border-teal-300'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                    done
                      ? 'bg-emerald-700 text-white'
                      : active
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-500 text-white'
                  }`}
                >
                  {done ? <Check className="h-2.5 w-2.5" /> : i + 1}
                </span>
                {step.label}
              </Link>
              {i < STEPS.length - 1 && (
                <ChevronRight className="h-3.5 w-3.5 text-slate-500 shrink-0 hidden sm:inline" aria-hidden="true" />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </nav>
  );
};
