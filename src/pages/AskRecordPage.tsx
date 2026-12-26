import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Database,
  Loader2,
  MessageSquareText,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { PatientBanner } from '../components/PatientBanner';
import { CitationBadge } from '../components/CitationBadge';
import { ChatMessage, CitationRef } from '../types';
import { RagRetrievalTrace, retrievePatientScopedChunks } from '../utils/ragRetriever';

const SUGGESTED_QUESTIONS = [
  'Are there any medication conflicts found across documents?',
  'How have lab results or vitals changed recently?',
  'What allergies are confirmed for this patient?',
  'What medications is this patient currently taking?',
  'What is the patient’s MRI lumbar spine result?',
];

export const AskRecordPage: React.FC = () => {
  const { activePatient, documents, conflicts, addAuditLog } = useTraceCare();
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [ragTrace, setRagTrace] = useState<RagRetrievalTrace | null>(null);

  const buildWelcome = (): ChatMessage => ({
    id: `msg-welcome-${activePatient.id}`,
    sender: 'assistant',
    timestamp: 'Ready',
    text: `I am TraceCare’s grounded record assistant (simulated prototype) for ${activePatient.name} (${activePatient.mrn}). Ask about documented conditions, medications, allergies, labs, or conflicts. If evidence is missing, I explicitly report insufficient evidence instead of guessing.`,
  });

  const [messages, setMessages] = useState<ChatMessage[]>([buildWelcome()]);
  const replyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (replyTimerRef.current) {
      window.clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }
    setMessages([buildWelcome()]);
    setInput('');
    setThinking(false);
    setRagTrace(null);
    return () => {
      if (replyTimerRef.current) window.clearTimeout(replyTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePatient.id]);

  const resolveAnswer = (query: string): { text: string; citations?: CitationRef[]; insufficientEvidence?: boolean } => {
    const q = query.toLowerCase();
    const patientConflicts = conflicts.filter((c) => c.patientId === activePatient.id);

    if (q.includes('conflict') || q.includes('metformin') || q.includes('discrepanc') || q.includes('ibuprofen') || q.includes('nsaid')) {
      if (patientConflicts.length === 0) {
        return {
          text: `No cross-document medication conflicts are currently flagged for ${activePatient.name}. Active medications remain consistent across the documented clinic record.`,
          citations: activePatient.medications.slice(0, 1).map((m) => ({
            sourceId: m.sourceId,
            label: m.citationLabel,
            pageOrTime: 'p.1',
            highlightSnippet: m.highlightSnippet ?? m.name,
          })),
        };
      }
      const descriptions = patientConflicts
        .map((c) => `${c.medicationName} (${c.severity} severity): ${c.summary} Status: ${c.status}.`)
        .join(' ');
      const cites: CitationRef[] = patientConflicts.flatMap((c) => [c.sourceA.citation, c.sourceB.citation]).slice(0, 3);
      return {
        text: `Yes — ${patientConflicts.length} conflict(s) flagged for ${activePatient.name}. ${descriptions} TraceCare does NOT recommend a dose change; physician verification is required.`,
        citations: cites,
      };
    }

    if (q.includes('hba1c') || q.includes('sugar') || q.includes('glucose') || q.includes('vital') || q.includes('lab') || q.includes('chang') || q.includes('6 month')) {
      const actuals = activePatient.measurements.filter((m) => !m.isForecast);
      const first = actuals[0];
      const latest = actuals[actuals.length - 1];
      if (!latest) {
        return {
          insufficientEvidence: true,
          text: `Insufficient Evidence in Record: No laboratory or vital trend records are available for ${activePatient.name}.`,
        };
      }
      const changeFacts = activePatient.summaryFacts.filter((f) => f.category === 'change');
      const cites = changeFacts.length
        ? changeFacts.map((f) => f.citation)
        : activePatient.summaryFacts.slice(0, 1).map((f) => f.citation);
      return {
        text:
          first && first !== latest
            ? `Between ${first.label} and ${latest.label}, ${activePatient.name}’s HbA1c moved from ${first.hba1c}% to ${latest.hba1c}%, fasting glucose from ${first.fastingGlucose} to ${latest.fastingGlucose} mg/dL, and BP from ${first.systolicBp}/${first.diastolicBp} to ${latest.systolicBp}/${latest.diastolicBp} mmHg.`
            : `Latest recorded values (${latest.label}): HbA1c ${latest.hba1c}%, fasting glucose ${latest.fastingGlucose} mg/dL, BP ${latest.systolicBp}/${latest.diastolicBp} mmHg, weight ${latest.weightKg} kg.`,
        citations: cites.slice(0, 2),
      };
    }

    if (q.includes('allerg')) {
      if (activePatient.allergies.length === 0) {
        return {
          text: `No known drug allergies are documented in ${activePatient.name}’s synthetic clinic record.`,
          citations: activePatient.summaryFacts.slice(0, 1).map((f) => f.citation),
        };
      }
      return {
        text: `${activePatient.name} has ${activePatient.allergies.length} documented drug allergy/sensitivity entry(ies): ${activePatient.allergies
          .map((a) => `${a.substance} (${a.severity} — ${a.reaction})`)
          .join('; ')}.`,
        citations: activePatient.allergies.map((a) => ({
          sourceId: a.sourceId,
          label: a.citationLabel,
          pageOrTime: 'p.1',
          highlightSnippet: a.highlightSnippet ?? a.substance,
        })),
      };
    }

    if (q.includes('med') || q.includes('drug') || q.includes('tablet') || q.includes('inhaler') || q.includes('taking')) {
      return {
        text: `Current documented medications for ${activePatient.name}: ${activePatient.medications
          .map((m) => `${m.name} ${m.dosage} (${m.frequency}, status: ${m.status})`)
          .join('; ')}.`,
        citations: activePatient.medications.slice(0, 3).map((m) => ({
          sourceId: m.sourceId,
          label: m.citationLabel,
          pageOrTime: 'p.1',
          highlightSnippet: m.highlightSnippet ?? m.name,
        })),
      };
    }

    if (q.includes('symptom') || q.includes('tingling') || q.includes('today')) {
      if (activePatient.id === 'pat-aarav') {
        return {
          text: 'During today’s simulated consultation, Aarav Mehta reported occasional morning fatigue and mild tingling in his toes at night. He also recalled dizziness and dry mouth during his November dehydration episode.',
          citations: [
            { sourceId: 'doc-transcript-today', label: '[Transcript, 00:42]', pageOrTime: '00:42', highlightSnippet: 'occasional morning fatigue and mild tingling in my toes at night' },
          ],
        };
      }
      const latestConsult = activePatient.previousConsultations[0];
      if (latestConsult) {
        return {
          text: `Most recent documented consultation (${latestConsult.date}) chief complaint: ${latestConsult.chiefComplaint}. Summary: ${latestConsult.summary}`,
          citations: [{ sourceId: latestConsult.sourceId, label: latestConsult.citationLabel, pageOrTime: 'p.1', highlightSnippet: latestConsult.highlightSnippet }],
        };
      }
    }

    if (q.includes('blood pressure') || q.includes('bp')) {
      const latest = activePatient.measurements.filter((m) => !m.isForecast).slice(-1)[0];
      if (latest) {
        return {
          text: `Latest documented resting blood pressure for ${activePatient.name} (${latest.label}) is ${latest.systolicBp}/${latest.diastolicBp} mmHg.`,
          citations: activePatient.summaryFacts.slice(0, 1).map((f) => f.citation),
        };
      }
    }

    return {
      insufficientEvidence: true,
      text: `Insufficient Evidence in Record: I could not find any documented source matching "${query}" in ${activePatient.name}’s synthetic health record. TraceCare refuses to speculate or generate ungrounded clinical answers.`,
    };
  };

  const sendQuestion = (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || thinking) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      timestamp: 'Just now',
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setThinking(true);

    replyTimerRef.current = window.setTimeout(() => {
      const trace = retrievePatientScopedChunks(trimmed, activePatient.id, activePatient.mrn, documents, 3);
      setRagTrace(trace);
      const answer = resolveAnswer(trimmed);
      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        sender: 'assistant',
        timestamp: 'Just now',
        text: answer.text,
        citations: answer.citations,
        insufficientEvidence: answer.insufficientEvidence,
      };
      setMessages((prev) => [...prev, botMsg]);
      setThinking(false);
      replyTimerRef.current = null;
      addAuditLog(
        answer.insufficientEvidence ? 'Ask Record: Insufficient Evidence' : 'Ask Record: Grounded Answer',
        'Ask Patient Record',
        `Query: "${trimmed.slice(0, 80)}"`,
        answer.insufficientEvidence ? 'warning' : 'info'
      );
    }, 650);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
          Ask Patient Record
        </h1>
        <p className="text-sm text-slate-600">
          Source-grounded Q&amp;A prototype dynamically scoped to the active patient with insufficient-evidence guardrails
        </p>
      </div>

      <PatientBanner />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-4 space-y-4">
          <div className="tc-card p-5 space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-teal-600" />
              Suggested Demo Queries
            </h2>
            <div className="space-y-2">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  onClick={() => sendQuestion(q)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 hover:border-teal-300 hover:bg-teal-50/70 hover:text-teal-900 transition-colors"
                >
                  {q}
                  {q.includes('MRI') && (
                    <span className="mt-1 block text-[10px] font-semibold text-amber-700">
                      (Tests insufficient-evidence refusal)
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="tc-card p-4 bg-slate-50/80 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <ShieldCheck className="h-4 w-4 text-teal-600" />
              Grounding Policy (Simulated)
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              Switch the Active Patient in the top bar anytime — answers and citations dynamically re-scope to that patient’s synthetic documents. Missing data triggers an amber refusal card.
            </p>
          </div>

          {/* Patient-Scoped ID-Filtered RAG Trace */}
          <div className="tc-card p-4 space-y-2.5 border-teal-200/80">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-teal-800">
                <Database className="h-3.5 w-3.5 text-teal-600" />
                ID-Filtered RAG Trace (pgvector sim)
              </span>
              <span className="rounded bg-teal-50 border border-teal-200 px-1.5 py-0.5 text-[10px] font-bold text-teal-800">
                {activePatient.mrn}
              </span>
            </div>
            {ragTrace ? (
              <div className="space-y-2 text-[11px]">
                <pre className="rounded-lg bg-navy-900 p-2 text-[9.5px] font-mono text-emerald-200 overflow-x-auto whitespace-pre-wrap">
                  {ragTrace.sqlFilter}
                </pre>
                <p className="text-slate-600">
                  Searched <strong>{ragTrace.scopedDocCount}</strong> of {ragTrace.totalCorpusDocs} total clinic docs (strictly isolated to active patient ID).
                </p>
                {ragTrace.chunks.length === 0 ? (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-amber-900">
                    0 matching chunks above threshold — insufficient evidence guardrail triggered.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {ragTrace.chunks.map((ch, idx) => (
                      <div key={idx} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 truncate">{ch.docTitle}</span>
                          <span className="font-mono text-[10px] font-bold text-teal-700 shrink-0">{ch.score}%</span>
                        </div>
                        <CitationBadge citation={ch.citation} compact />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-[11px] text-slate-500">
                Ask any question to inspect the live patient-scoped retrieval filter and cosine-match chunk scores.
              </p>
            )}
          </div>
        </div>

        <div className="xl:col-span-8">
          <div className="tc-card flex h-[580px] flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
              <div className="flex items-center gap-2">
                <MessageSquareText className="h-4 w-4 text-teal-600" />
                <span className="text-sm font-bold text-slate-900">Record Chat — {activePatient.name}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (replyTimerRef.current) {
                      window.clearTimeout(replyTimerRef.current);
                      replyTimerRef.current = null;
                    }
                    setThinking(false);
                    setMessages([buildWelcome()]);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:border-rose-200 hover:text-rose-700"
                  title="Clear conversation"
                >
                  <Trash2 className="h-3 w-3" />
                  Clear
                </button>
                <span className="rounded bg-teal-50 border border-teal-200 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                  Grounded QA
                </span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      m.sender === 'user'
                        ? 'bg-slate-900 text-white rounded-br-sm'
                        : m.insufficientEvidence
                        ? 'border border-amber-300 bg-amber-50 text-amber-950 rounded-bl-sm'
                        : 'border border-slate-200 bg-slate-50 text-slate-800 rounded-bl-sm'
                    }`}
                  >
                    {m.insufficientEvidence && (
                      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-amber-800 uppercase tracking-wide">
                        <AlertCircle className="h-4 w-4" />
                        Insufficient Evidence Guardrail
                      </div>
                    )}
                    <p>{m.text}</p>
                    {m.citations && m.citations.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {m.citations.map((c, idx) => (
                          <CitationBadge key={idx} citation={c} compact />
                        ))}
                      </div>
                    )}
                    <p className="mt-1.5 text-[10px] text-slate-400">{m.timestamp}</p>
                  </div>
                </div>
              ))}

              {thinking && (
                <div className="flex justify-start">
                  <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-medium text-slate-600">
                    <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
                    Searching synthetic documents &amp; verifying citations...
                  </div>
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendQuestion(input);
              }}
              className="flex items-center gap-2 border-t border-slate-200 bg-white p-3.5"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={`Ask about ${activePatient.name}'s synthetic record...`}
                className="tc-input flex-1"
              />
              <button type="submit" disabled={!input.trim() || thinking} className="tc-btn-primary">
                <Send className="h-4 w-4" />
                Ask
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
