import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  FileSearch,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { PatientBanner } from '../components/PatientBanner';
import { CitationBadge } from '../components/CitationBadge';
import { StatusBadge } from '../components/StatusBadge';
import { MedicationConflict } from '../types';
import { evaluateSqlSafetyRules } from '../utils/ruleEngine';

export const SafetyConflictsPage: React.FC = () => {
  const { activePatient, conflicts, verifyConflict, setActivePatientId } = useTraceCare();
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [choiceById, setChoiceById] = useState<Record<string, MedicationConflict['status']>>({});
  const [scope, setScope] = useState<'patient' | 'all'>('patient');

  const patientConflicts =
    scope === 'all' ? conflicts : conflicts.filter((c) => c.patientId === activePatient.id);
  const sqlFindings = evaluateSqlSafetyRules(activePatient, conflicts);
  const sqlFlaggedCount = sqlFindings.filter((f) => f.status === 'FLAGGED').length;

  const handleSubmit = (conflictId: string) => {
    const selectedStatus = choiceById[conflictId] ?? 'Verified — Reconciliation Pending';
    const noteText =
      notesById[conflictId]?.trim() ||
      'Source documents reviewed directly by physician; reconciliation plan discussed with patient.';
    verifyConflict(conflictId, selectedStatus, noteText);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Safety &amp; Conflict Detection
          </h1>
          <p className="text-sm text-slate-600">
            Cross-document medication discrepancy alerts requiring explicit doctor verification
          </p>
        </div>
        <div className="flex items-center rounded-lg border border-slate-200 bg-white p-1">
          <button
            onClick={() => setScope('patient')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              scope === 'patient' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Active Patient
          </button>
          <button
            onClick={() => setScope('all')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              scope === 'all' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            All Clinic Conflicts ({conflicts.length})
          </button>
        </div>
      </div>

      <PatientBanner />

      {/* Explicit non-prescribing guardrail */}
      <div className="rounded-xl border border-amber-300 bg-amber-50 px-5 py-3.5 flex items-start gap-3">
        <ShieldAlert className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
        <p className="text-xs leading-relaxed text-amber-950">
          <strong>Clinical Safety Rule:</strong> TraceCare detects conflicting medication entries across documents and highlights side-by-side excerpts. It <strong>NEVER</strong> automatically recommends or calculates a dose change. All reconciliation decisions belong solely to the physician.
        </p>
      </div>

      {/* Live SQL-Style Dose & Allergy Rule Engine Panel */}
      <div className="tc-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Database className="h-4 w-4 text-teal-600" />
              Deterministic SQL Safety Rule Engine — {activePatient.name}
            </h2>
            <p className="text-xs text-slate-500">
              Cross-checks dose strengths, allergy classes, duplicate therapy &amp; NSAID interactions (rule-based, zero AI guessing)
            </p>
          </div>
          <StatusBadge
            label={sqlFlaggedCount > 0 ? `${sqlFlaggedCount} Rule(s) Flagged` : 'All 4 Rules Passed'}
            tone={sqlFlaggedCount > 0 ? 'rose' : 'green'}
            dot
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {sqlFindings.map((rule) => (
            <div
              key={rule.ruleId}
              className={`rounded-xl border p-3.5 space-y-1.5 ${
                rule.status === 'FLAGGED'
                  ? 'border-rose-200 bg-rose-50/55'
                  : 'border-emerald-200 bg-emerald-50/45'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900">
                  {rule.ruleId} · {rule.ruleName}
                </span>
                <StatusBadge label={rule.status} tone={rule.status === 'FLAGGED' ? 'rose' : 'green'} />
              </div>
              <p className="text-[11px] text-slate-700 leading-relaxed">{rule.detail}</p>
              <pre className="rounded-lg bg-navy-900 px-2.5 py-1.5 text-[9.5px] font-mono text-teal-200 overflow-x-auto">
                {rule.sqlPreview}
              </pre>
            </div>
          ))}
        </div>
      </div>

      {patientConflicts.length === 0 ? (
        <div className="tc-card p-10 text-center space-y-2">
          <ShieldCheck className="h-8 w-8 text-emerald-600 mx-auto" />
          <p className="text-base font-bold text-slate-900">No cross-document conflicts flagged for {activePatient.name}</p>
          <p className="text-sm text-slate-600">Select flagship patient <strong>Aarav Mehta</strong> in the top bar to demonstrate the Metformin &amp; Atorvastatin conflict comparison.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {patientConflicts.map((conflict) => {
            const isVerified = conflict.status !== 'Needs Doctor Verification';
            return (
              <div
                key={conflict.id}
                className={`tc-card overflow-hidden border-2 ${
                  isVerified
                    ? 'border-emerald-200'
                    : conflict.severity === 'High'
                    ? 'border-rose-300'
                    : 'border-amber-300'
                }`}
              >
                <div
                  className={`flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b ${
                    isVerified
                      ? 'bg-emerald-50 border-emerald-200'
                      : conflict.severity === 'High'
                      ? 'bg-rose-50 border-rose-200'
                      : 'bg-amber-50 border-amber-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {isVerified ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    ) : (
                      <AlertTriangle className={`h-5 w-5 ${conflict.severity === 'High' ? 'text-rose-600' : 'text-amber-600'}`} />
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-bold text-slate-900">
                          {conflict.medicationName}
                        </h2>
                        {scope === 'all' && (
                          <button
                            onClick={() => setActivePatientId(conflict.patientId)}
                            className="rounded bg-white/80 border border-slate-300 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:border-teal-400"
                          >
                            {conflict.patientName}
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-slate-700">{conflict.summary}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge
                      label={`${conflict.severity} Severity`}
                      tone={conflict.severity === 'High' ? 'rose' : 'amber'}
                    />
                    <StatusBadge
                      label={conflict.status}
                      tone={isVerified ? 'green' : 'rose'}
                      dot
                    />
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  {/* Side-by-side comparison */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Source A · {conflict.sourceA.date}
                        </span>
                        <CitationBadge citation={conflict.sourceA.citation} compact />
                      </div>
                      <p className="text-sm font-bold text-slate-900">{conflict.sourceA.documentTitle}</p>
                      <div className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-sm font-bold text-teal-900">
                        {conflict.sourceA.entryText}
                      </div>
                      <p className="text-xs italic text-slate-600 leading-relaxed">
                        “{conflict.sourceA.contextExcerpt}”
                      </p>
                    </div>

                    <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
                          Source B · {conflict.sourceB.date}
                        </span>
                        <CitationBadge citation={conflict.sourceB.citation} compact />
                      </div>
                      <p className="text-sm font-bold text-slate-900">{conflict.sourceB.documentTitle}</p>
                      <div className="rounded-lg border border-rose-300 bg-rose-100/80 px-3 py-2 text-sm font-bold text-rose-900">
                        {conflict.sourceB.entryText}
                      </div>
                      <p className="text-xs italic text-slate-600 leading-relaxed">
                        “{conflict.sourceB.contextExcerpt}”
                      </p>
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 flex items-center gap-2 text-xs text-slate-700">
                    <FileSearch className="h-4 w-4 text-teal-600 shrink-0" />
                    <span>{conflict.clinicalRiskNote}</span>
                  </div>

                  {/* Verification form */}
                  {isVerified ? (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs text-emerald-950 space-y-1">
                      <p className="font-bold">
                        Verified by {conflict.verifiedBy} · {conflict.verifiedAt}
                      </p>
                      <p>Outcome: <strong>{conflict.status}</strong></p>
                      <p>Physician Note: {conflict.verificationNote}</p>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        Physician Verification Action (Required)
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                        <div className="md:col-span-4">
                          <label className="text-[11px] font-semibold text-slate-600">Verification Status</label>
                          <select
                            value={choiceById[conflict.id] ?? 'Verified — Reconciliation Pending'}
                            onChange={(e) =>
                              setChoiceById((prev) => ({
                                ...prev,
                                [conflict.id]: e.target.value as MedicationConflict['status'],
                              }))
                            }
                            className="tc-input mt-1 text-xs"
                          >
                            <option value="Verified — Reconciliation Pending">Verified — Reconciliation Pending</option>
                            <option value="Clinic Record Confirmed">Clinic Record Confirmed</option>
                            <option value="Flagged for Pharmacist Callback">Flagged for Pharmacist Callback</option>
                            <option value="Dismissed">Dismissed with Note</option>
                          </select>
                        </div>
                        <div className="md:col-span-6">
                          <label className="text-[11px] font-semibold text-slate-600">Verification Note (Logged to Audit Trail)</label>
                          <input
                            value={notesById[conflict.id] ?? ''}
                            onChange={(e) =>
                              setNotesById((prev) => ({ ...prev, [conflict.id]: e.target.value }))
                            }
                            placeholder="Document clinical review reasoning..."
                            className="tc-input mt-1 text-xs"
                          />
                        </div>
                        <div className="md:col-span-2 flex items-end">
                          <button
                            onClick={() => handleSubmit(conflict.id)}
                            className="tc-btn-primary w-full py-2 text-xs"
                          >
                            Verify &amp; Log
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
