import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Download,
  FileSearch,
  History,
  Loader2,
  Pill,
  Printer,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { PatientBanner } from '../components/PatientBanner';
import { CitationBadge } from '../components/CitationBadge';
import { StatusBadge } from '../components/StatusBadge';
import { JourneyStepper } from '../components/JourneyStepper';

export const AiSummaryPage: React.FC = () => {
  const { activePatient, summaryGeneratedAt, markSummaryGenerated, consents, toggleConsent } = useTraceCare();
  const [generating, setGenerating] = useState(false);
  const [genStep, setGenStep] = useState(0);
  const [exportOpen, setExportOpen] = useState(false);
  const navigate = useNavigate();
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    clearTimers();
    setGenerating(false);
    setGenStep(0);
    return () => clearTimers();
  }, [activePatient.id]);

  const summaryConsentOn = consents[activePatient.id]?.aiSummaryConsent !== false;

  const facts = activePatient.summaryFacts;
  const overviewFacts = facts.filter((f) => f.category === 'overview');
  const historyFacts = facts.filter((f) => f.category === 'history');
  const changeFacts = facts.filter((f) => f.category === 'change');
  const medFacts = facts.filter((f) => f.category === 'medication');
  const followUpFacts = facts.filter((f) => f.category === 'followup');

  const steps = [
    'Reading patient longitudinal timeline...',
    'Linking clickable source citations...',
    'Checking medication reconciliation cues...',
    'Draft clinical summary ready for physician review.',
  ];

  const handleGenerate = () => {
    clearTimers();
    const targetPatientId = activePatient.id;
    setGenerating(true);
    setGenStep(0);
    timersRef.current = [
      window.setTimeout(() => setGenStep(1), 500),
      window.setTimeout(() => setGenStep(2), 1050),
      window.setTimeout(() => setGenStep(3), 1550),
      window.setTimeout(() => {
        markSummaryGenerated(targetPatientId);
        setGenerating(false);
        timersRef.current = [];
      }, 1850),
    ];
  };

  const handleDownloadTxt = () => {
    const lines = [
      `TRACECARE — AI CLINICAL SUMMARY (SYNTHETIC PROTOTYPE DRAFT)`,
      `Patient: ${activePatient.name} (${activePatient.mrn})`,
      `Generated: ${summaryGeneratedAt[activePatient.id] ?? 'Just now'}`,
      `Notice: AI-generated draft from synthetic data. Not a confirmed diagnosis.`,
      '',
      ...facts.map((f) => `[${f.category.toUpperCase()}] ${f.text} ${f.citation.label}`),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TraceCare-Summary-${activePatient.mrn}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            AI Clinical Summary
          </h1>
          <p className="text-sm text-slate-600">
            Evidence-backed patient overview — click any citation badge to inspect highlighted source proof
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setExportOpen(true)} className="tc-btn-secondary">
            <Printer className="h-4 w-4" />
            Export / Preview
          </button>
          <button onClick={handleGenerate} disabled={generating || !summaryConsentOn} className="tc-btn-primary">
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {generating ? 'Synthesizing...' : 'Generate Summary'}
          </button>
        </div>
      </div>

      <JourneyStepper />
      <PatientBanner
        actions={
          <StatusBadge
            label={`Generated: ${summaryGeneratedAt[activePatient.id] ?? 'Ready'}`}
            tone="teal"
          />
        }
      />

      {!summaryConsentOn && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
          <span>
            <strong>AI Summary Consent Paused:</strong> {activePatient.name} has paused AI summary synthesis. Re-enable consent to synthesize a new draft.
          </span>
          <button
            onClick={() => toggleConsent(activePatient.id, 'aiSummaryConsent')}
            className="rounded-lg border border-amber-400 bg-white px-3 py-1 font-semibold text-amber-900 hover:bg-amber-100"
          >
            Re-enable Consent (Demo)
          </button>
        </div>
      )}

      {/* Simulated generation status strip */}
      {generating && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-5 py-3.5 flex items-center gap-3">
          <Loader2 className="h-5 w-5 animate-spin text-teal-600 shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-bold text-teal-900">Simulated AI Synthesis in Progress</p>
            <p className="text-xs text-teal-800">{steps[genStep]}</p>
          </div>
          <span className="text-xs font-semibold text-teal-700">{Math.round(((genStep + 1) / steps.length) * 100)}%</span>
        </div>
      )}

      {/* Trust & disclaimer strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-teal-600 shrink-0" />
          <span>
            <strong className="text-slate-900">
              {facts.length > 0 ? `${facts.filter((f) => f.citation?.sourceId).length}/${facts.length} Statements Cited (100% Proof):` : '100% Citation Coverage:'}
            </strong>{' '}
            Every line links to its exact source page or transcript timestamp. Draft only — never a confirmed diagnosis.
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded bg-amber-50 border border-amber-200 px-2 py-0.5 font-semibold text-amber-800">
          <FileSearch className="h-3.5 w-3.5" />
          Click any badge to inspect evidence
        </span>
      </div>

      {facts.length === 0 ? (
        <div className="tc-card p-10 text-center space-y-2">
          <p className="text-base font-bold text-slate-900">Limited synthetic summary available for {activePatient.name}</p>
          <p className="text-sm text-slate-600">Switch to flagship patient <strong>Aarav Mehta</strong> in the top bar for the full multi-document cited clinical summary.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left 7 cols */}
          <div className="xl:col-span-7 space-y-5">
            {/* Overview */}
            <section className="tc-card p-5 space-y-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-teal-600" />
                Patient Overview
              </h2>
              <div className="space-y-2.5">
                {overviewFacts.map((fact) => (
                  <div key={fact.id} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-sm leading-relaxed text-slate-800">
                    {fact.text}{' '}
                    <CitationBadge citation={fact.citation} />
                  </div>
                ))}
              </div>
            </section>

            {/* Changes Since Last Visit */}
            <section className="tc-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <ArrowDownRight className="h-4 w-4 text-emerald-600" />
                  Changes Since Last Visit
                </h2>
                <StatusBadge label="Delta View" tone="teal" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {changeFacts.map((fact) => (
                  <div
                    key={fact.id}
                    className={`rounded-xl border p-3.5 space-y-2 ${
                      fact.trend === 'improved'
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : fact.trend === 'new'
                        ? 'border-amber-200 bg-amber-50/40'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                        {fact.label ?? 'Change'}
                      </span>
                      <StatusBadge
                        label={fact.trend === 'improved' ? 'Improved' : fact.trend === 'new' ? 'New Symptom' : 'Updated'}
                        tone={fact.trend === 'improved' ? 'green' : 'amber'}
                      />
                    </div>
                    {fact.previousValue && fact.currentValue && (
                      <div className="text-xs text-slate-700 font-medium">
                        <span className="line-through text-slate-500">{fact.previousValue}</span>
                        <span className="mx-1.5 text-slate-500">→</span>
                        <span className="font-bold text-slate-900">{fact.currentValue}</span>
                      </div>
                    )}
                    <p className="text-xs leading-relaxed text-slate-700">{fact.text}</p>
                    <CitationBadge citation={fact.citation} compact />
                  </div>
                ))}
              </div>
            </section>

            {/* Significant Medical History */}
            <section className="tc-card p-5 space-y-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <History className="h-4 w-4 text-slate-600" />
                Significant Medical History
              </h2>
              <div className="space-y-2.5">
                {historyFacts.map((fact) => (
                  <div key={fact.id} className="flex items-start gap-2.5 rounded-lg border border-slate-100 bg-white p-3">
                    <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0 mt-0.5" />
                    <div className="text-sm leading-relaxed text-slate-800">
                      {fact.text}{' '}
                      <CitationBadge citation={fact.citation} />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right 5 cols */}
          <div className="xl:col-span-5 space-y-5">
            {/* Current Medications */}
            <section className="tc-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Pill className="h-4 w-4 text-teal-600" />
                  Current Medications
                </h2>
                <button
                  onClick={() => navigate('/safety')}
                  className="text-xs font-semibold text-rose-700 hover:underline"
                >
                  Open Safety View →
                </button>
              </div>
              <div className="space-y-2.5">
                {medFacts.map((fact) => {
                  const isConflict = fact.text.includes('CONFLICT');
                  return (
                    <div
                      key={fact.id}
                      className={`rounded-xl border p-3.5 text-sm leading-relaxed ${
                        isConflict
                          ? 'border-rose-200 bg-rose-50/70 text-rose-950'
                          : fact.trend === 'worsened'
                          ? 'border-amber-200 bg-amber-50/50 text-slate-800'
                          : 'border-slate-200 bg-slate-50/60 text-slate-800'
                      }`}
                    >
                      {isConflict && (
                        <div className="mb-1.5 inline-flex items-center gap-1 rounded bg-rose-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                          <AlertTriangle className="h-3 w-3" /> Cross-Document Conflict
                        </div>
                      )}
                      <div>
                        {fact.text}{' '}
                        <CitationBadge citation={fact.citation} compact />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Pending Follow-Ups */}
            <section className="tc-card p-5 space-y-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-amber-600" />
                Pending Follow-Ups
              </h2>
              <div className="space-y-2.5">
                {followUpFacts.map((fact) => (
                  <div key={fact.id} className="rounded-lg border border-slate-200 bg-white p-3 text-sm leading-relaxed text-slate-800">
                    {fact.text}{' '}
                    <CitationBadge citation={fact.citation} compact />
                  </div>
                ))}
              </div>
              <button
                onClick={() => navigate('/soap')}
                className="tc-btn-primary w-full mt-2"
              >
                Proceed to SOAP Note Draft &amp; Approval
                <ArrowRight className="h-4 w-4" />
              </button>
            </section>
          </div>
        </div>
      )}

      {/* Export / Preview Modal */}
      {exportOpen && (
        <div role="dialog" aria-modal="true" aria-label="Export Clinical Summary Preview" className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/55 p-4" onClick={() => setExportOpen(false)}>
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-xl bg-white shadow-popover border border-slate-200" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 no-print">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Export Clinical Summary Preview</h2>
                <p className="text-xs text-slate-500">Synthetic presentation draft — requires physician verification</p>
              </div>
              <button type="button" aria-label="Close export preview" onClick={() => setExportOpen(false)} className="inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-slate-100">
                <X className="h-5 w-5 text-slate-600" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-4 text-sm">
              <div className="border-b border-slate-200 pb-3 flex justify-between items-start">
                <div>
                  <p className="text-base font-extrabold text-slate-900">TraceCare Clinical Summary</p>
                  <p className="text-xs text-slate-500">Patient: {activePatient.name} · MRN: {activePatient.mrn}</p>
                </div>
                <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                  SYNTHETIC DRAFT
                </span>
              </div>
              {facts.map((f) => (
                <p key={f.id} className="leading-relaxed text-slate-800">
                  <strong className="uppercase text-[11px] text-teal-700 mr-1.5">[{f.category}]</strong>
                  {f.text}{' '}
                  <span className="font-mono text-xs text-slate-500">{f.citation.label}</span>
                </p>
              ))}
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3 no-print">
              <button onClick={() => window.print()} className="tc-btn-secondary">
                <Printer className="h-4 w-4" />
                Print Preview
              </button>
              <button onClick={handleDownloadTxt} className="tc-btn-primary">
                <Download className="h-4 w-4" />
                Download .TXT
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
