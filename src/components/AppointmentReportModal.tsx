import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarClock,
  Clock,
  ExternalLink,
  FileHeart,
  FileText,
  Mic,
  Printer,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  UserRound,
  X,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { Appointment } from '../types';
import { StatusBadge } from './StatusBadge';
import { CitationBadge } from './CitationBadge';

interface AppointmentReportModalProps {
  appointment: Appointment | null;
  onClose: () => void;
  showDoctorActions?: boolean;
}

export const AppointmentReportModal: React.FC<AppointmentReportModalProps> = ({
  appointment,
  onClose,
  showDoctorActions = true,
}) => {
  const {
    patients,
    conflicts,
    setActivePatientId,
    openSourceViewer,
    updateAppointmentStatus,
    currentRole,
  } = useTraceCare();
  const navigate = useNavigate();

  useEffect(() => {
    if (!appointment) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [appointment, onClose]);

  if (!appointment) return null;

  const patient = patients.find((p) => p.id === appointment.patientId);
  const report = appointment.report;
  const openConflicts = conflicts.filter(
    (c) => c.patientId === appointment.patientId && c.status === 'Needs Doctor Verification'
  );
  const latestVitals = patient?.measurements.filter((m) => !m.isForecast).slice(-1)[0];
  const urgency = report?.treatmentNeeded ?? appointment.urgency ?? 'Today';
  const isUrgent = urgency === 'Urgent';

  const handleOpenChart = () => {
    setActivePatientId(appointment.patientId);
    onClose();
    navigate(`/patients/${appointment.patientId}`);
  };

  const handleStartConsult = () => {
    setActivePatientId(appointment.patientId);
    if (appointment.status === 'Scheduled' || appointment.status === 'Checked In') {
      updateAppointmentStatus(appointment.id, 'In Consultation');
    }
    onClose();
    navigate('/consultation');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pre-visit AI appointment report"
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/55 p-3 sm:p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl tc-fade-up"
      >
        {/* Header */}
        <div
          className={`sticky top-0 z-10 flex flex-wrap items-start justify-between gap-3 border-b px-6 py-4 backdrop-blur ${
            isUrgent
              ? 'border-rose-200 bg-rose-50/95'
              : 'border-slate-200 bg-white/95'
          }`}
        >
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-700">
                <FileText className="h-3.5 w-3.5" />
                Pre-Visit Appointment Report
              </span>
              <StatusBadge
                label={isUrgent ? 'URGENT' : 'TODAY'}
                tone={isUrgent ? 'rose' : 'teal'}
                dot
              />
              {appointment.doctorCategory && (
                <StatusBadge label={appointment.doctorCategory} tone="slate" />
              )}
            </div>
            <h2 className="text-xl font-extrabold text-slate-900">
              {appointment.patientName}{' '}
              <span className="text-sm font-medium text-slate-500">
                ({appointment.patientMrn})
              </span>
            </h2>
            <p className="text-xs text-slate-600 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <CalendarClock className="h-3.5 w-3.5 text-teal-600" />
                {appointment.date} · {appointment.time}
              </span>
              <span className="inline-flex items-center gap-1">
                <Stethoscope className="h-3.5 w-3.5 text-teal-600" />
                {appointment.clinician} ({appointment.room})
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
            aria-label="Close report"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Patient Snapshot */}
          {patient && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Demographics
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {patient.age}y {patient.sex} · {patient.bloodGroup}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Duration
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {report?.duration ?? appointment.duration ?? 'Not specified'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Latest BP / HbA1c
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {latestVitals
                    ? `${latestVitals.systolicBp}/${latestVitals.diastolicBp} · ${latestVitals.hba1c}%`
                    : '—'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Active Alerts
                </p>
                <p
                  className={`mt-1 text-sm font-bold ${
                    openConflicts.length > 0 || patient.allergies.length > 0
                      ? 'text-rose-700'
                      : 'text-emerald-700'
                  }`}
                >
                  {openConflicts.length} conflicts · {patient.allergies.length} allergies
                </p>
              </div>
            </div>
          )}

          {!report ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center space-y-2">
              <UserRound className="mx-auto h-7 w-7 text-slate-500" />
              <p className="text-sm font-bold text-slate-800">
                No AI pre-visit intake report attached to this appointment.
              </p>
              <p className="text-xs text-slate-500">
                Booked reason: <strong>{appointment.reason}</strong>
              </p>
            </div>
          ) : (
            <>
              {/* What is Happening & Duration */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <Mic className="h-4 w-4 text-teal-600" />
                    Patient’s Reported Issue &amp; Duration
                  </h3>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge label={report.inputMethod} tone="slate" />
                    <StatusBadge label={`Duration: ${report.duration}`} tone="amber" />
                  </div>
                </div>
                <p className="text-sm leading-relaxed text-slate-800 bg-slate-50 rounded-xl p-3 border border-slate-100">
                  “{report.symptomDescription}”
                </p>
              </div>

              {/* AI Predicted Cause & Urgency */}
              <div
                className={`rounded-2xl border p-4 space-y-3 ${
                  isUrgent
                    ? 'border-rose-200 bg-rose-50/70'
                    : 'border-teal-200 bg-teal-50/60'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <Sparkles className={`h-4 w-4 ${isUrgent ? 'text-rose-600' : 'text-teal-600'}`} />
                    AI Predicted Cause (From Old Records)
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge
                      label={
                        report.aiEngine === 'Gemini API'
                          ? `Gemini (${report.aiModel ?? 'gemini-helium'})`
                          : 'Local Fallback Rules'
                      }
                      tone={report.aiEngine === 'Gemini API' ? 'green' : 'slate'}
                    />
                    <StatusBadge
                      label={`Confidence: ${report.causeConfidence}`}
                      tone={report.causeConfidence === 'High' ? 'teal' : 'amber'}
                    />
                  </div>
                </div>
                <p className="text-sm font-medium leading-relaxed text-slate-900">
                  {report.predictedCause}
                </p>

                <div className="rounded-xl bg-white/85 border border-slate-200/80 p-3 space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                    <AlertTriangle
                      className={`h-3.5 w-3.5 ${isUrgent ? 'text-rose-600' : 'text-teal-600'}`}
                    />
                    Treatment Needed: {isUrgent ? 'URGENT (Priority Review Today)' : 'TODAY (Standard Same-Day Slot)'}
                  </p>
                  <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1">
                    {report.urgencyReasons.map((reason, i) => (
                      <li key={i}>{reason}</li>
                    ))}
                  </ul>
                </div>

                {report.clinicalSummaryNote && (
                  <p className="text-xs text-slate-700">
                    <strong>Doctor Handoff:</strong> {report.clinicalSummaryNote}
                  </p>
                )}
              </div>

              {/* Evidence from Previous Data */}
              {report.matchedHistoryFactors.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-teal-600" />
                    Supporting Evidence From Old Records
                  </h3>
                  <div className="space-y-2">
                    {report.matchedHistoryFactors.map((factor, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">{factor.label}</span>
                          {factor.citation && <CitationBadge citation={factor.citation} compact />}
                        </div>
                        <p className="text-slate-600 leading-relaxed">{factor.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Uploaded Previous Appointment Details */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <FileText className="h-4 w-4 text-teal-600" />
                    Uploaded Last Appointment Details
                  </h3>
                  {(report.uploadedDocumentId || appointment.uploadedDocumentId) && (
                    <button
                      type="button"
                      onClick={() =>
                        openSourceViewer({
                          sourceId: (report.uploadedDocumentId || appointment.uploadedDocumentId)!,
                          label: '[Uploaded Report, p.1]',
                          pageOrTime: 'p.1',
                          highlightSnippet: report.uploadedFileName ?? '',
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-700 hover:bg-teal-100"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Open Document
                    </button>
                  )}
                </div>
                {report.uploadedFileName ? (
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 space-y-1">
                    <p className="text-xs font-bold text-slate-900">{report.uploadedFileName}</p>
                    {report.uploadedFileExcerpt && (
                      <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed">
                        {report.uploadedFileExcerpt}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    No previous appointment file was uploaded for this booking (optional).
                  </p>
                )}
              </div>

              {/* Allergies, Medications & Recommended Questions */}
              {patient && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                      Allergies &amp; Active Medications
                    </h3>
                    {patient.allergies.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {patient.allergies.map((a) => (
                          <StatusBadge
                            key={a.id}
                            label={`Allergy: ${a.substance} (${a.severity})`}
                            tone={a.severity === 'Severe' ? 'rose' : 'amber'}
                          />
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">No known allergies documented.</p>
                    )}
                    <ul className="space-y-1 pt-1 text-xs text-slate-700">
                      {patient.medications.map((m) => (
                        <li key={m.id} className="flex items-center justify-between gap-2">
                          <span className="font-medium">{m.name} {m.dosage}</span>
                          <StatusBadge
                            label={m.status}
                            tone={m.status === 'Conflict' ? 'rose' : 'slate'}
                          />
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                      Suggested Questions for Doctor
                    </h3>
                    <ul className="list-disc pl-4 space-y-1.5 text-xs text-slate-700 leading-relaxed">
                      {report.recommendedQuestions.map((qText, idx) => (
                        <li key={idx}>{qText}</li>
                      ))}
                    </ul>
                    <p className="pt-1 text-[10px] text-slate-500">
                      <Clock className="inline h-3 w-3 mr-1" />
                      Report generated {report.generatedAt}
                    </p>
                  </div>
                </div>
              )}

              <p className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-900">
                {report.aiDisclaimer}
              </p>
            </>
          )}

          {/* Footer actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="tc-btn-secondary text-xs"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Report
            </button>
            <div className="flex flex-wrap items-center gap-2">
              {showDoctorActions && currentRole !== 'patient' && (
                <>
                  <button
                    type="button"
                    onClick={handleOpenChart}
                    className="tc-btn-secondary text-xs"
                  >
                    <FileHeart className="h-3.5 w-3.5 text-teal-600" />
                    Open Full Chart
                  </button>
                  <button
                    type="button"
                    onClick={handleStartConsult}
                    className="tc-btn-primary text-xs"
                  >
                    <Stethoscope className="h-3.5 w-3.5" />
                    Start Consultation
                  </button>
                </>
              )}
              <button type="button" onClick={onClose} className="tc-btn-secondary text-xs">
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
