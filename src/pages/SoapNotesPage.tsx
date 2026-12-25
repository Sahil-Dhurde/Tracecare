import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Printer,
  Save,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { PatientBanner } from '../components/PatientBanner';
import { CitationBadge } from '../components/CitationBadge';
import { StatusBadge } from '../components/StatusBadge';
import { JourneyStepper } from '../components/JourneyStepper';
import { PrintableCareSheetModal } from '../components/PrintableCareSheetModal';
import { SoapNote } from '../types';

function currentTimestampLabel(): string {
  const d = new Date();
  const hh = d.getHours();
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ampm = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `2026-12-20 ${String(h12).padStart(2, '0')}:${mm} ${ampm}`;
}

export const SoapNotesPage: React.FC = () => {
  const { activePatient, currentUser, soapNotes, saveSoapNote } = useTraceCare();
  const navigate = useNavigate();
  const genTimerRef = useRef<number | null>(null);

  const existing: SoapNote = soapNotes[activePatient.id] ?? {
    id: `soap-${activePatient.id}`,
    patientId: activePatient.id,
    patientName: activePatient.name,
    visitDate: '2026-12-20',
    status: 'Not Generated',
    version: 0,
    subjective: '',
    objective: '',
    assessment: '',
    plan: '',
    citations: [],
  };

  const [draft, setDraft] = useState<SoapNote>(existing);
  const [generating, setGenerating] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [careSheetOpen, setCareSheetOpen] = useState(false);

  useEffect(() => {
    if (genTimerRef.current) {
      window.clearTimeout(genTimerRef.current);
      genTimerRef.current = null;
      setGenerating(false);
    }
    setDraft(existing);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePatient.id, soapNotes[activePatient.id]?.status, soapNotes[activePatient.id]?.version]);

  useEffect(() => {
    return () => {
      if (genTimerRef.current) window.clearTimeout(genTimerRef.current);
    };
  }, []);

  const handleGenerate = () => {
    if (genTimerRef.current) window.clearTimeout(genTimerRef.current);
    setGenerating(true);
    const targetPatient = activePatient;
    genTimerRef.current = window.setTimeout(() => {
      const latest = targetPatient.measurements.filter((m) => !m.isForecast).slice(-1)[0];
      const patConflicts = targetPatient.medications.filter((m) => m.status === 'Conflict');
      const cites = targetPatient.summaryFacts.slice(0, 4).map((f) => f.citation);
      const generated: SoapNote = {
        ...draft,
        patientId: targetPatient.id,
        patientName: targetPatient.name,
        status: 'Pending Review',
        version: (draft.version || 0) + 1,
        generatedAt: currentTimestampLabel(),
        subjective:
          targetPatient.id === 'pat-aarav'
            ? `Patient (${targetPatient.name}) presents for quarterly T2DM/HTN review. Reports occasional morning fatigue and mild nocturnal toe tingling [Transcript, 00:42]. Notes discrepancy between Oct clinic Rx (Metformin 500 mg BID) and Nov discharge summary (1000 mg BID) [Transcript, 01:49]. Confirms Penicillin & Sulfa allergies [Transcript, 02:51].`
            : `${targetPatient.name} (${targetPatient.age}${targetPatient.sex[0]}) presents for follow-up of ${targetPatient.primaryConditions.join(', ')}. ${
                targetPatient.previousConsultations[0]?.chiefComplaint ?? 'Routine clinical review.'
              }`,
        objective: latest
          ? `Latest vitals/labs (${latest.label}): BP ${latest.systolicBp}/${latest.diastolicBp} mmHg, HbA1c ${latest.hba1c}%, Fasting Glucose ${latest.fastingGlucose} mg/dL, Weight ${latest.weightKg} kg.`
          : 'Recent vitals pending in-room entry.',
        assessment: `1. ${targetPatient.primaryConditions.join(' / ')} — Draft working assessment only; NOT a confirmed diagnosis.\n2. ${
          patConflicts.length > 0
            ? `Medication discrepancy flagged (${patConflicts.map((m) => m.name).join(', ')}) — requires explicit physician verification.`
            : 'No conflicting medication entries currently flagged.'
        }\n3. Allergies: ${targetPatient.allergies.length ? targetPatient.allergies.map((a) => a.substance).join(', ') : 'No known drug allergies.'}`,
        plan: `1. Review source documents and confirm active medication regimen.\n2. Complete scheduled follow-up testing and clinical exam.\n3. Dispatch patient reminders ONLY after physician sign-off and simulated patient confirmation.`,
        citations: cites,
      };
      setDraft(generated);
      saveSoapNote(generated, 'Simulated SOAP Draft Generated', 'info');
      setGenerating(false);
      genTimerRef.current = null;
    }, 950);
  };

  const handleApprove = () => {
    const approved: SoapNote = {
      ...draft,
      status: 'Approved',
      approvedBy: currentUser.name,
      approvedAt: currentTimestampLabel(),
      rejectionReason: undefined,
    };
    setDraft(approved);
    saveSoapNote(approved, 'SOAP Note Approved & Signed', 'success');
  };

  const handleReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectReason.trim()) return;
    const rejected: SoapNote = {
      ...draft,
      status: 'Rejected',
      rejectionReason: rejectReason.trim(),
    };
    setDraft(rejected);
    saveSoapNote(rejected, 'SOAP Draft Rejected by Physician', 'warning');
    setRejectReason('');
    setRejectOpen(false);
  };

  const statusTone =
    draft.status === 'Approved'
      ? 'green'
      : draft.status === 'Rejected'
      ? 'rose'
      : draft.status === 'Pending Review' || draft.status === 'Draft'
      ? 'amber'
      : 'slate';

  const sections: Array<{ key: 'subjective' | 'objective' | 'assessment' | 'plan'; letter: string; title: string; subtitle: string }> = [
    { key: 'subjective', letter: 'S', title: 'Subjective', subtitle: 'Symptoms, patient-reported history & medication statements' },
    { key: 'objective', letter: 'O', title: 'Objective', subtitle: 'Vitals, exam findings & laboratory values' },
    { key: 'assessment', letter: 'A', title: 'Assessment (Draft Only — Not Confirmed Diagnosis)', subtitle: 'Working clinical framing for physician edit & judgment' },
    { key: 'plan', letter: 'P', title: 'Plan', subtitle: 'Verification steps, follow-up tests & care instructions' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            SOAP Notes &amp; Doctor Approval
          </h1>
          <p className="text-sm text-slate-600">
            Edit, verify, approve or reject AI-drafted structured documentation from Consultation Memory
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={handleGenerate} disabled={generating} className="tc-btn-secondary">
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4 text-teal-600" />}
            {draft.status === 'Not Generated' ? 'Generate SOAP Draft' : 'Regenerate Draft'}
          </button>
          <button
            onClick={() => saveSoapNote({ ...draft, status: draft.status === 'Approved' ? 'Approved' : 'Draft' }, 'SOAP Edits Saved', 'info')}
            className="tc-btn-secondary"
          >
            <Save className="h-4 w-4" />
            Save Edits
          </button>
          <button onClick={() => setRejectOpen(true)} className="tc-btn-secondary border-rose-200 text-rose-700 hover:bg-rose-50">
            <XCircle className="h-4 w-4" />
            Reject
          </button>
          <button onClick={() => setCareSheetOpen(true)} className="tc-btn-secondary">
            <Printer className="h-4 w-4 text-teal-600" />
            Care Sheet (PDF)
          </button>
          <button
            onClick={handleApprove}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-[0_3px_0_#135B49,0_10px_20px_-6px_rgba(24,143,113,0.45)] transition-all hover:-translate-y-0.5 hover:from-emerald-400 hover:to-emerald-600 active:translate-y-0.5"
          >
            <CheckCircle2 className="h-4 w-4" />
            Approve &amp; Sign
          </button>
        </div>
      </div>

      <PrintableCareSheetModal open={careSheetOpen} onClose={() => setCareSheetOpen(false)} />

      <JourneyStepper />
      <PatientBanner
        actions={
          <StatusBadge label={`SOAP: ${draft.status} (v${draft.version || 1})`} tone={statusTone} dot />
        }
      />

      {/* Non-diagnostic safety banner */}
      <div className="rounded-xl border border-amber-300 bg-amber-50 px-5 py-3 flex items-start gap-3">
        <ShieldAlert className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="text-xs text-amber-950 leading-relaxed">
          <strong className="uppercase tracking-wide">Doctor-in-the-Loop Requirement:</strong> AI-generated SOAP sections are assistive drafts built from synthetic consultation transcripts. They are <strong>never</strong> presented as a confirmed diagnosis and remain unlocked until approved by the attending physician.
        </div>
      </div>

      {draft.status === 'Approved' && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-emerald-900">
            <ClipboardCheck className="h-5 w-5 text-emerald-600" />
            <span>
              <strong>Signed &amp; Approved</strong> by {draft.approvedBy ?? 'Dr. Ananya Deshmukh'} at {draft.approvedAt ?? 'just now'}. Care instructions are now unlocked in the Patient Portal.
            </span>
          </div>
          <button onClick={() => navigate('/reminders')} className="tc-btn-primary py-1.5 text-xs">
            Manage Follow-Up Reminders
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {draft.status === 'Rejected' && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-3.5 flex items-center gap-2.5 text-sm text-rose-900">
          <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0" />
          <span>
            <strong>Draft Rejected:</strong> {draft.rejectionReason ?? 'Returned for manual physician documentation.'}
          </span>
        </div>
      )}

      {/* Citations strip */}
      {draft.citations && draft.citations.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <span className="font-semibold text-slate-700">Linked Evidence Citations:</span>
          {draft.citations.map((c, i) => (
            <CitationBadge key={i} citation={c} compact />
          ))}
        </div>
      )}

      {/* Editable SOAP Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {sections.map((sec) => (
          <div key={sec.key} className="tc-card p-5 space-y-2.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-sm font-extrabold text-teal-400">
                {sec.letter}
              </span>
              <div>
                <h2 className="text-sm font-bold text-slate-900">{sec.title}</h2>
                <p className="text-[11px] text-slate-500">{sec.subtitle}</p>
              </div>
            </div>
            <textarea
              value={draft[sec.key]}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  [sec.key]: e.target.value,
                  status: prev.status === 'Approved' ? 'Pending Review' : prev.status,
                }))
              }
              rows={5}
              className="tc-input leading-relaxed text-sm resize-y"
              placeholder={`Enter or generate ${sec.title} notes...`}
            />
          </div>
        ))}
      </div>

      {/* Revision / Approval History */}
      {existing.history && existing.history.length > 0 && (
        <div className="tc-card p-5 space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            SOAP Revision &amp; Sign-Off History
          </h2>
          <div className="space-y-2">
            {existing.history.map((h, i) => (
              <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-slate-700">v{h.version}</span>
                  <StatusBadge
                    label={h.status}
                    tone={h.status === 'Approved' ? 'green' : h.status === 'Rejected' ? 'rose' : 'amber'}
                  />
                  <span className="font-medium text-slate-800">{h.note}</span>
                </div>
                <span className="text-slate-500">
                  {h.actor} · {h.timestamp}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Rejection Modal */}
      {rejectOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setRejectOpen(false)}>
          <form onSubmit={handleReject} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-slate-900">Reject SOAP Draft</h3>
            <p className="text-xs text-slate-600">Provide a reason for rejecting this draft. This action will be recorded in the Admin Audit Log.</p>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g., Missing monofilament exam findings; requires re-dictation."
              rows={3}
              className="tc-input"
              required
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRejectOpen(false)} className="tc-btn-secondary">Cancel</button>
              <button type="submit" className="tc-btn-danger">Confirm Rejection</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
