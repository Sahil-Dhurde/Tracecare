import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  FileHeart,
  FileText,
  Filter,
  GitCompareArrows,
  Info,
  Loader2,
  Lock,
  MessageSquareText,
  Pill,
  Send,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTraceCare } from '../context/TraceCareContext';
import { StatusBadge } from '../components/StatusBadge';
import {
  HistoryChatAnswer,
  HistoryTimelineCategory,
  SixMonthHealthSummary,
} from '../types';
import {
  answerHealthHistoryQuestion,
  buildUnifiedTimeline,
  compareReports,
  extractComparableReports,
  formatDateReadable,
  generateSixMonthSummary,
  HEALTH_HISTORY_SUGGESTED_QUESTIONS,
  toTimestamp,
} from '../utils/healthHistory';

type DateRangePreset = '6m' | '12m' | 'all' | 'custom';
type ChartMetricTab = 'glucose' | 'bp' | 'hba1c' | 'weight';

const CATEGORY_LABELS: Record<HistoryTimelineCategory | 'all', string> = {
  all: 'All Categories',
  appointment: 'Appointments',
  report: 'Medical Reports',
  allergy: 'Allergies',
  medication: 'Medications',
  consultation: 'Consultation Notes',
  event: 'Health Events',
};

const CATEGORY_TONE: Record<
  HistoryTimelineCategory,
  'teal' | 'green' | 'amber' | 'rose' | 'slate' | 'navy'
> = {
  appointment: 'teal',
  report: 'navy',
  allergy: 'rose',
  medication: 'green',
  consultation: 'slate',
  event: 'amber',
};

export const AskHealthHistoryPage: React.FC = () => {
  const {
    patients,
    activePatient,
    activePatientId,
    setActivePatientId,
    documents,
    appointments,
    timeline,
    soapNotes,
    conflicts,
    currentRole,
    currentUser,
    securitySettings,
    sharedHistorySummaries,
    shareHistorySummary,
    markSharedSummaryReviewed,
    openSourceViewer,
    addAuditLog,
  } = useTraceCare();

  const isPatientScoped = currentRole === 'patient' && securitySettings.enforceStrictRBAC;
  const isClinician = currentRole === 'doctor' || currentRole === 'admin';

  // Scoped patient bundle (strictly activePatient only!)
  const bundle = useMemo(
    () => ({
      patient: activePatient,
      documents,
      appointments,
      timelineEvents: timeline,
      soapNote: soapNotes[activePatient.id],
      conflicts,
    }),
    [activePatient, documents, appointments, timeline, soapNotes, conflicts]
  );

  // Derived real data
  const comparableReports = useMemo(
    () => extractComparableReports(activePatient, documents),
    [activePatient, documents]
  );

  const unifiedTimeline = useMemo(() => buildUnifiedTimeline(bundle), [bundle]);

  const actualMeasurements = useMemo(
    () =>
      activePatient.measurements
        .filter((m) => !m.isForecast)
        .sort((a, b) => toTimestamp(a.date) - toTimestamp(b.date)),
    [activePatient.measurements]
  );

  // 6-Month Summary State
  const [sixMonthSummary, setSixMonthSummary] = useState<SixMonthHealthSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);

  // Report Comparison State
  const [earlierReportId, setEarlierReportId] = useState<string>('');
  const [latestReportId, setLatestReportId] = useState<string>('');

  // Timeline Filters
  const [timelineCategory, setTimelineCategory] = useState<HistoryTimelineCategory | 'all'>('all');
  const [datePreset, setDatePreset] = useState<DateRangePreset>('6m');
  const [customFrom, setCustomFrom] = useState('2026-06-01');
  const [customTo, setCustomTo] = useState('2026-12-31');

  // Visual Analytics Tab
  const [chartTab, setChartTab] = useState<ChartMetricTab>('glucose');

  // Chat State
  const [messages, setMessages] = useState<HistoryChatAnswer[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatThinking, setChatThinking] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const chatTimerRef = useRef<number | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Doctor Share Summary Modal State
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareQuestion, setShareQuestion] = useState('');
  const [shareNote, setShareNote] = useState('');
  const [shareConsent, setShareConsent] = useState(false);

  // Reset scoped state cleanly whenever activePatient changes
  useEffect(() => {
    if (chatTimerRef.current) {
      window.clearTimeout(chatTimerRef.current);
      chatTimerRef.current = null;
    }
    setMessages([]);
    setChatInput('');
    setChatThinking(false);
    setChatError(null);
    setSixMonthSummary(null);
    setShareModalOpen(false);
    setShareConsent(false);
    setShareNote('');
    setTimelineCategory('all');
    setDatePreset('6m');
    if (comparableReports.length >= 2) {
      setEarlierReportId(comparableReports[comparableReports.length - 2].id);
      setLatestReportId(comparableReports[comparableReports.length - 1].id);
    } else if (comparableReports.length === 1) {
      setEarlierReportId(comparableReports[0].id);
      setLatestReportId(comparableReports[0].id);
    } else {
      setEarlierReportId('');
      setLatestReportId('');
    }
  }, [activePatient.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    return () => {
      if (chatTimerRef.current) window.clearTimeout(chatTimerRef.current);
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, chatThinking]);

  const computedSummary = useMemo(
    () => generateSixMonthSummary(bundle, '2026-12-25'),
    [bundle]
  );

  const handleGenerateSixMonthSummary = () => {
    setSummaryLoading(true);
    window.setTimeout(() => {
      setSixMonthSummary(computedSummary);
      setSummaryLoading(false);
      addAuditLog(
        '6-Month Health Summary Generated',
        'Ask My Health History',
        `Window ${computedSummary.windowLabel} — ${computedSummary.recordCount} record(s).`,
        'info',
        activePatient.id
      );
    }, 450);
  };

  // Report Comparison Resolution
  const earlierReport = comparableReports.find((r) => r.id === earlierReportId);
  const latestReport = comparableReports.find((r) => r.id === latestReportId);
  const comparisonRows = useMemo(() => {
    if (!earlierReport || !latestReport || earlierReport.id === latestReport.id) return [];
    return compareReports(earlierReport, latestReport);
  }, [earlierReport, latestReport]);

  // Filtered Timeline
  const filteredTimeline = useMemo(() => {
    const refEndTs = toTimestamp('2026-12-25');
    return unifiedTimeline.filter((item) => {
      if (timelineCategory !== 'all' && item.category !== timelineCategory) return false;
      const itemTs = toTimestamp(item.date);
      if (datePreset === '6m') {
        const start = new Date(refEndTs);
        start.setMonth(start.getMonth() - 6);
        return itemTs >= start.getTime() && itemTs <= refEndTs;
      }
      if (datePreset === '12m') {
        const start = new Date(refEndTs);
        start.setMonth(start.getMonth() - 12);
        return itemTs >= start.getTime() && itemTs <= refEndTs;
      }
      if (datePreset === 'custom') {
        const fromTs = customFrom ? toTimestamp(customFrom) : -Infinity;
        const toTs = customTo ? toTimestamp(customTo) : Infinity;
        return itemTs >= fromTs && itemTs <= toTs;
      }
      return true;
    });
  }, [unifiedTimeline, timelineCategory, datePreset, customFrom, customTo]);

  // Ask question handler
  const submitQuestion = (rawQ: string) => {
    const trimmed = rawQ.trim();
    if (!trimmed) {
      setChatError('Please enter a question about your recorded health history.');
      return;
    }
    if (chatThinking) return;
    setChatError(null);

    const userMsg: HistoryChatAnswer = {
      id: `hh-u-${Date.now()}`,
      sender: 'user',
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    setChatThinking(true);

    chatTimerRef.current = window.setTimeout(() => {
      try {
        const answer = answerHealthHistoryQuestion(
          trimmed,
          bundle,
          computedSummary,
          comparableReports,
          messages
        );
        setMessages((prev) => [...prev, answer]);
        addAuditLog(
          answer.insufficientEvidence
            ? 'Health History Q&A: Not Found'
            : 'Health History Q&A: Grounded Answer',
          'Ask My Health History',
          `Query: "${trimmed.slice(0, 80)}"`,
          answer.insufficientEvidence ? 'warning' : 'info',
          activePatient.id
        );
      } catch {
        setChatError('Something went wrong while analyzing the local records. Please try again.');
      } finally {
        setChatThinking(false);
        chatTimerRef.current = null;
      }
    }, 550);
  };

  // Share Summary with Doctor
  const lastAssistantMsg = [...messages].reverse().find((m) => m.sender === 'assistant');
  const openShareModal = (questionOverride?: string) => {
    setShareQuestion(
      questionOverride ||
        lastAssistantMsg?.relatedQuestion ||
        '6-Month Health History Review'
    );
    setShareConsent(false);
    setShareNote('');
    setShareModalOpen(true);
  };

  const handleConfirmShare = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shareConsent) return;
    const activeSummary = sixMonthSummary ?? computedSummary;
    const relevantRecords =
      lastAssistantMsg?.recordedFacts?.map((f) => f.text) ??
      activeSummary.sections
        .flatMap((s) => s.items.map((i) => `${s.title}: ${i.text}`))
        .slice(0, 6);
    const recordedChanges = activeSummary.comparableChanges.map(
      (c) => `${c.label}: ${c.earlierValue} (${c.earlierLabel}) → ${c.latestValue} (${c.latestLabel}) [${c.deltaText}]`
    );
    const missingInfo = Array.from(
      new Set([
        ...(lastAssistantMsg?.missingInfo ?? []),
        ...activeSummary.missingInformation,
      ])
    ).slice(0, 6);
    const sourcesUsed = activeSummary.sources.map((s) => ({
      title: s.title,
      date: s.date,
      citation: s.citation,
    }));

    shareHistorySummary({
      patientId: activePatient.id,
      patientName: activePatient.name,
      createdBy: currentUser.name,
      consentConfirmed: true,
      patientQuestion: shareQuestion.trim() || '6-Month Health History Review',
      relevantRecords,
      recordedChanges,
      missingInformation: missingInfo,
      sourcesUsed,
      patientNote: shareNote.trim() || undefined,
    });
    setShareModalOpen(false);
  };

  const patientSharedSummaries = (sharedHistorySummaries ?? []).filter(
    (s) => s.patientId === activePatient.id
  );

  const hasEnoughChartData = actualMeasurements.length >= 2;
  const chartData = actualMeasurements.map((m) => ({
    label: m.label,
    hba1c: m.hba1c,
    fastingGlucose: m.fastingGlucose,
    systolicBp: m.systolicBp,
    diastolicBp: m.diastolicBp,
    weightKg: m.weightKg,
  }));

  const flagBadgeTone = (
    flag?: 'Low' | 'High' | 'Normal' | 'Unstated'
  ): 'rose' | 'amber' | 'green' | 'slate' => {
    if (flag === 'High') return 'rose';
    if (flag === 'Low') return 'amber';
    if (flag === 'Normal') return 'green';
    return 'slate';
  };

  return (
    <div className="space-y-6">
      {/* 1. Page Heading */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-600 text-white tc-icon-3d">
            <MessageSquareText className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                Ask My Health History
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                <Lock className="h-3 w-3" />
                Local Conversational Prototype · Source-Grounded
              </span>
            </div>
            <p className="text-sm text-slate-600 mt-0.5">
              Ask natural-language questions about recorded medical history, compare dated reports, explore your timeline, and share a consented summary with your doctor.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleGenerateSixMonthSummary}
            disabled={summaryLoading}
            className="tc-btn-primary text-xs"
          >
            {summaryLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            Generate My 6-Month Health Summary
          </button>
          <button
            type="button"
            onClick={() => openShareModal()}
            className="tc-btn-secondary text-xs"
          >
            <Share2 className="h-3.5 w-3.5 text-teal-600" />
            Share Summary with Doctor
          </button>
        </div>
      </div>

      {/* 2. Patient Selector respecting Role Permissions + Safety Disclaimer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-5 tc-card p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="hh-patient-select"
              className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5"
            >
              <FileHeart className="h-3.5 w-3.5 text-teal-600" />
              Selected Patient Record
            </label>
            <StatusBadge
              label={isPatientScoped ? 'Patient Scoped' : `${currentRole?.toUpperCase()} Access`}
              tone={isPatientScoped ? 'green' : 'teal'}
              dot
            />
          </div>
          <select
            id="hh-patient-select"
            value={activePatientId}
            onChange={(e) => setActivePatientId(e.target.value)}
            disabled={isPatientScoped}
            className="tc-input text-sm font-semibold disabled:opacity-75"
          >
            {(isPatientScoped
              ? patients.filter((p) => p.id === activePatientId)
              : patients
            ).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.mrn}) · {p.age}y {p.sex}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-slate-500">
            {isPatientScoped
              ? 'Access restricted to your own authorized medical records.'
              : 'Switching patients immediately isolates all summaries, charts, comparisons, and chat answers.'}
          </p>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-amber-200/90 bg-amber-50/75 p-4 flex items-start gap-3 text-xs text-amber-950">
          <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1 leading-relaxed">
            <p className="font-bold">Informational Prototype Disclaimer</p>
            <p>
              This feature uses a <strong>local conversational prototype</strong> over TraceCare’s saved records — not a connected external AI model, and no patient data leaves your browser. It is <strong>not a substitute for a doctor’s assessment</strong>, does not diagnose or prescribe, and does not claim numerical changes are medically better or worse. Missing records do <strong>not</strong> mean everything was healthy.
            </p>
          </div>
        </div>
      </div>

      {/* 3. Six-Month Health Summary Card */}
      <div className="tc-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-teal-600" />
              6-Month Health Summary
            </h2>
            <p className="text-xs text-slate-500">
              {sixMonthSummary
                ? `Showing recorded data for ${sixMonthSummary.windowLabel} · Generated at ${sixMonthSummary.generatedAt}`
                : `Window: ${computedSummary.windowLabel} — Click to generate a structured summary strictly from recorded data.`}
            </p>
          </div>
          {sixMonthSummary && (
            <StatusBadge
              label={`${sixMonthSummary.recordCount} record(s) found`}
              tone={sixMonthSummary.recordCount > 0 ? 'teal' : 'amber'}
              dot
            />
          )}
        </div>

        {summaryLoading ? (
          <div className="py-10 text-center space-y-2">
            <Loader2 className="h-6 w-6 animate-spin text-teal-600 mx-auto" />
            <p className="text-xs font-medium text-slate-600">
              Gathering authorized records for {activePatient.name}...
            </p>
          </div>
        ) : !sixMonthSummary ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center space-y-3">
            <p className="text-xs text-slate-600 max-w-lg mx-auto leading-relaxed">
              Generate a dated summary of available lab reports, appointments, conditions, allergies, medications, comparable measurement changes, and <strong>missing information</strong>.
            </p>
            <button
              type="button"
              onClick={handleGenerateSixMonthSummary}
              className="tc-btn-primary text-xs"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Generate My 6-Month Health Summary
            </button>
          </div>
        ) : (
          <div className="space-y-4 tc-fade-up">
            {/* Neutral numeric deltas strip */}
            {sixMonthSummary.comparableChanges.length > 0 && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {sixMonthSummary.comparableChanges.map((chg) => (
                  <div
                    key={chg.label}
                    className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-1"
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      {chg.label}
                    </p>
                    <p className="text-sm font-extrabold text-slate-900 font-mono">
                      {chg.earlierValue} → {chg.latestValue}
                    </p>
                    <p className="text-[11px] font-semibold text-teal-700">
                      Δ {chg.deltaText} <span className="font-normal text-slate-500">({chg.earlierLabel} to {chg.latestLabel})</span>
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Organized record sections */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {sixMonthSummary.sections.map((sec) => (
                <div
                  key={sec.title}
                  className="rounded-xl border border-slate-200 bg-white p-4 space-y-2"
                >
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                    {sec.title}
                  </h3>
                  {sec.items.length === 0 ? (
                    <p className="text-xs italic text-slate-500">
                      No entries recorded in this 6-month window.
                    </p>
                  ) : (
                    <ul className="space-y-2 text-xs text-slate-700">
                      {sec.items.map((item, idx) => (
                        <li key={idx} className="flex flex-wrap items-start justify-between gap-2 leading-relaxed">
                          <span>
                            • {item.text}
                            {item.date && (
                              <span className="ml-1.5 text-[11px] text-slate-500">({item.date})</span>
                            )}
                          </span>
                          {item.citation && (
                            <button
                              type="button"
                              onClick={() => openSourceViewer(item.citation!)}
                              className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800 hover:bg-teal-100 shrink-0"
                            >
                              <Eye className="h-2.5 w-2.5" />
                              Source
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>

            {/* Missing Information Warning */}
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 space-y-1.5 text-xs text-amber-950">
              <h3 className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-amber-700" />
                Missing or Incomplete Historical Information
              </h3>
              <ul className="list-disc pl-5 space-y-1 leading-relaxed">
                {sixMonthSummary.missingInformation.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* 4. Conversational AI Chat (Main) + Visual Health Analytics */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* AI Chat */}
        <div className="xl:col-span-7 tc-card flex flex-col h-[590px] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/85 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-teal-600" />
              <span className="text-sm font-extrabold text-slate-900">
                History Assistant — {activePatient.name}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
                Local Prototype (No External AI)
              </span>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setChatError(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-200/70 hover:text-slate-800"
                >
                  <Trash2 className="h-3 w-3" />
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.length === 0 ? (
              <div className="space-y-4 py-2">
                <div className="text-center space-y-1.5">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 border border-teal-200/70">
                    <MessageSquareText className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Ask about {activePatient.name}’s health history
                  </h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Ask in your own words below. Every medical fact cites its source record, and unavailable data is clearly marked. Optional suggestions:
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {HEALTH_HISTORY_SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => submitQuestion(q)}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-left text-xs font-medium text-slate-700 hover:border-teal-300 hover:bg-teal-50/70 hover:text-teal-900 transition-colors"
                    >
                      {q}
                      {q.includes('MRI') && (
                        <span className="block mt-1 text-[10px] font-semibold text-amber-700">
                          (Tests missing-record refusal)
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) =>
                msg.sender === 'user' ? (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-teal-600 px-4 py-2.5 text-xs text-white shadow-sm">
                      <p className="leading-relaxed">{msg.text}</p>
                      <p className="mt-1 text-[10px] text-teal-100 text-right">{msg.timestamp}</p>
                    </div>
                  </div>
                ) : (
                  <div key={msg.id} className="flex justify-start">
                    <div
                      className={`max-w-[92%] rounded-2xl rounded-tl-sm border p-4 space-y-3 text-xs ${
                        msg.insufficientEvidence
                          ? 'border-amber-200 bg-amber-50/80 text-amber-950'
                          : 'border-slate-200 bg-white text-slate-800 shadow-sm'
                      }`}
                    >
                      <p className="font-semibold leading-relaxed">{msg.text}</p>

                      {msg.recordedFacts && msg.recordedFacts.length > 0 && (
                        <div className="space-y-1.5 rounded-xl border border-slate-100 bg-slate-50/80 p-3">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            Recorded Facts
                          </p>
                          <ul className="space-y-1.5">
                            {msg.recordedFacts.map((f, i) => (
                              <li key={i} className="flex flex-wrap items-start justify-between gap-2 leading-relaxed">
                                <span>
                                  • {f.text}
                                  {f.date && (
                                    <span className="ml-1.5 text-[10px] text-slate-500">
                                      ({f.date})
                                    </span>
                                  )}
                                </span>
                                {f.citation && (
                                  <button
                                    type="button"
                                    onClick={() => openSourceViewer(f.citation!)}
                                    className="inline-flex items-center gap-1 rounded border border-teal-200 bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800 hover:bg-teal-100 shrink-0"
                                  >
                                    <Eye className="h-2.5 w-2.5" />
                                    View Record
                                  </button>
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {msg.educationalNote && (
                        <div className="rounded-xl border border-teal-100 bg-teal-50/60 p-2.5 flex items-start gap-2 text-[11px] text-teal-900">
                          <Info className="h-3.5 w-3.5 text-teal-700 shrink-0 mt-0.5" />
                          <span>
                            <strong>General Information:</strong> {msg.educationalNote}
                          </span>
                        </div>
                      )}

                      {msg.missingInfo && msg.missingInfo.length > 0 && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900 space-y-1">
                          <p className="font-bold">Missing / Unavailable Information:</p>
                          <ul className="list-disc pl-4 space-y-0.5">
                            {msg.missingInfo.map((mi, i) => (
                              <li key={i}>{mi}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {msg.sources && msg.sources.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-1">
                            Sources:
                          </span>
                          {msg.sources.map((src, idx) =>
                            src.citation ? (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => openSourceViewer(src.citation!)}
                                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
                              >
                                <FileText className="h-2.5 w-2.5 text-teal-600" />
                                {src.title} {src.date ? `(${src.date})` : ''}
                              </button>
                            ) : (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] text-slate-600"
                              >
                                {src.title}
                              </span>
                            )
                          )}
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-1 text-[10px] text-slate-500">
                        <span>{msg.timestamp}</span>
                        <button
                          type="button"
                          onClick={() => openShareModal(msg.relatedQuestion)}
                          className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline"
                        >
                          <Share2 className="h-3 w-3" />
                          Share with Doctor
                        </button>
                      </div>
                    </div>
                  </div>
                )
              )
            )}

            {chatThinking && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
                Searching authorized records for {activePatient.name}...
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitQuestion(chatInput);
            }}
            className="border-t border-slate-200 bg-slate-50/70 p-3.5 space-y-2"
          >
            {chatError && (
              <p className="text-[11px] font-medium text-rose-600 px-1">{chatError}</p>
            )}
            <div className="flex items-center gap-2">
              <input
                value={chatInput}
                onChange={(e) => {
                  setChatInput(e.target.value);
                  if (chatError) setChatError(null);
                }}
                placeholder="Type your question..."
                className="tc-input text-xs flex-1"
                disabled={chatThinking}
              />
              <button
                type="submit"
                disabled={chatThinking}
                className="tc-btn-primary text-xs px-3.5 py-2 shrink-0"
              >
                <Send className="h-3.5 w-3.5" />
                Ask
              </button>
            </div>
          </form>
        </div>

        {/* Visual Health Analytics */}
        <div className="xl:col-span-5 tc-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-teal-600" />
                Visual Health Analytics
              </h2>
              <p className="text-[11px] text-slate-500">
                Recorded values only — projected/forecast points are excluded.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'glucose', label: 'Glucose' },
                { id: 'bp', label: 'Blood Pressure' },
                { id: 'hba1c', label: 'HbA1c' },
                { id: 'weight', label: 'Weight' },
              ] as Array<{ id: ChartMetricTab; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setChartTab(t.id)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-all ${
                  chartTab === t.id
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-teal-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {!hasEnoughChartData ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center space-y-2">
              <TrendingUp className="h-6 w-6 text-slate-500 mx-auto" />
              <p className="text-xs font-bold text-slate-700">
                Insufficient Historical Data for Charts
              </p>
              <p className="text-[11px] text-slate-500 max-w-xs mx-auto leading-relaxed">
                At least 2 recorded measurements are required to display a trend chart. TraceCare never generates fake values or fills missing dates.
              </p>
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DCE4E2" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#4D6366' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#4D6366' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      borderColor: '#C0CECB',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  {chartTab === 'glucose' && (
                    <Line
                      type="monotone"
                      dataKey="fastingGlucose"
                      name="Fasting Glucose (mg/dL)"
                      stroke="#0F6D64"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                  )}
                  {chartTab === 'bp' && (
                    <>
                      <Line
                        type="monotone"
                        dataKey="systolicBp"
                        name="Systolic BP (mmHg)"
                        stroke="#BE2A44"
                        strokeWidth={2.5}
                        dot={{ r: 4 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="diastolicBp"
                        name="Diastolic BP (mmHg)"
                        stroke="#16794C"
                        strokeWidth={2.5}
                        dot={{ r: 4 }}
                      />
                    </>
                  )}
                  {chartTab === 'hba1c' && (
                    <Line
                      type="monotone"
                      dataKey="hba1c"
                      name="HbA1c (%)"
                      stroke="#B8710B"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                  )}
                  {chartTab === 'weight' && (
                    <Line
                      type="monotone"
                      dataKey="weightKg"
                      name="Weight (kg)"
                      stroke="#16794C"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          <p className="text-[11px] text-slate-500 border-t border-slate-100 pt-2.5">
            Displayed points come strictly from {activePatient.name}’s recorded measurements ({actualMeasurements.length} snapshot{actualMeasurements.length === 1 ? '' : 's'}). A doctor should interpret trends alongside clinical context.
          </p>
        </div>
      </div>

      {/* 5. Medical Report Comparison */}
      <div className="tc-card overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50/70 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <GitCompareArrows className="h-4 w-4 text-teal-600" />
              Medical Report Comparison
            </h2>
            <p className="text-xs text-slate-500">
              Neutral side-by-side comparison showing dates, values, units, and printed reference ranges. Does not claim improvement or deterioration.
            </p>
          </div>
        </div>

        {comparableReports.length < 2 ? (
          <div className="p-8 text-center space-y-2">
            <GitCompareArrows className="h-6 w-6 text-slate-500 mx-auto" />
            <p className="text-xs font-bold text-slate-700">
              {comparableReports.length === 1
                ? 'Only one comparable report is available for this patient.'
                : 'No comparable medical reports available yet.'}
            </p>
            <p className="text-[11px] text-slate-500 max-w-md mx-auto">
              At least two dated reports or measurement snapshots are required to compare values. Missing reports are never fabricated.
            </p>
          </div>
        ) : (
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Earlier Report
                </label>
                <select
                  value={earlierReportId}
                  onChange={(e) => setEarlierReportId(e.target.value)}
                  className="tc-input mt-1 text-xs font-semibold"
                >
                  {comparableReports.map((r) => (
                    <option key={r.id} value={r.id}>
                      {formatDateReadable(r.date)} — {r.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Latest / Second Report
                </label>
                <select
                  value={latestReportId}
                  onChange={(e) => setLatestReportId(e.target.value)}
                  className="tc-input mt-1 text-xs font-semibold"
                >
                  {comparableReports.map((r) => (
                    <option key={r.id} value={r.id}>
                      {formatDateReadable(r.date)} — {r.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {earlierReport && latestReport && earlierReport.id === latestReport.id ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                Please choose two <strong>different</strong> reports to compare.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs min-w-[700px]">
                  <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Test Name</th>
                      <th className="px-3 py-2.5">
                        Previous ({earlierReport ? formatDateReadable(earlierReport.date) : '—'})
                      </th>
                      <th className="px-3 py-2.5">
                        Latest ({latestReport ? formatDateReadable(latestReport.date) : '—'})
                      </th>
                      <th className="px-3 py-2.5">Unit</th>
                      <th className="px-3 py-2.5">Reference Range (Report)</th>
                      <th className="px-3 py-2.5">Numeric Difference</th>
                      <th className="px-4 py-2.5">Range Check / Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {comparisonRows.map((row) => {
                      const outOfRange =
                        row.previousFlag === 'High' ||
                        row.previousFlag === 'Low' ||
                        row.latestFlag === 'High' ||
                        row.latestFlag === 'Low';
                      return (
                        <tr
                          key={row.key}
                          className={outOfRange ? 'bg-rose-50/45' : 'bg-white'}
                        >
                          <td className="px-4 py-3 font-bold text-slate-900">{row.testName}</td>
                          <td className="px-3 py-3 font-mono font-semibold text-slate-800">
                            {row.previousValue ?? <span className="italic text-slate-500 font-sans font-normal">Missing</span>}
                          </td>
                          <td className="px-3 py-3 font-mono font-semibold text-slate-900">
                            {row.latestValue ?? <span className="italic text-slate-500 font-sans font-normal">Missing</span>}
                          </td>
                          <td className="px-3 py-3 text-slate-600">
                            {row.unitMismatch
                              ? `${row.previousUnit} vs ${row.latestUnit}`
                              : row.latestUnit ?? row.previousUnit ?? '—'}
                          </td>
                          <td className="px-3 py-3 text-slate-600">
                            {row.latestRange ?? row.previousRange ?? (
                              <span className="italic text-slate-500">Not stated</span>
                            )}
                          </td>
                          <td className="px-3 py-3 font-mono font-bold text-slate-800">
                            {row.numericDifference !== undefined
                              ? `${row.numericDifference > 0 ? '+' : ''}${row.numericDifference}`
                              : '—'}
                          </td>
                          <td className="px-4 py-3 space-y-1">
                            {(row.latestFlag && row.latestFlag !== 'Unstated') ? (
                              <StatusBadge
                                label={
                                  row.latestFlag === 'High'
                                    ? 'Above Range'
                                    : row.latestFlag === 'Low'
                                    ? 'Below Range'
                                    : 'Within Range'
                                }
                                tone={flagBadgeTone(row.latestFlag)}
                                dot
                              />
                            ) : (
                              <StatusBadge label="No Range Stated" tone="slate" />
                            )}
                            {row.note && (
                              <p className="text-[10px] text-amber-800">{row.note}</p>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 6. Interactive Chronological Health Timeline */}
      <div className="tc-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Calendar className="h-4 w-4 text-teal-600" />
              Interactive Health Timeline
            </h2>
            <p className="text-xs text-slate-500">
              Chronological view of appointments, reports, allergies, medications, consultation notes, and events.
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-600">
            Showing {filteredTimeline.length} of {unifiedTimeline.length} record(s)
          </span>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/75 p-3">
          <Filter className="h-4 w-4 text-teal-600 shrink-0" />
          <div className="flex flex-wrap gap-1.5 flex-1">
            {(Object.keys(CATEGORY_LABELS) as Array<HistoryTimelineCategory | 'all'>).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setTimelineCategory(cat)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-all ${
                  timelineCategory === cat
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-teal-300'
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>
          <select
            value={datePreset}
            onChange={(e) => setDatePreset(e.target.value as DateRangePreset)}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
          >
            <option value="6m">Last 6 Months</option>
            <option value="12m">Last 12 Months</option>
            <option value="all">All Time</option>
            <option value="custom">Custom Range</option>
          </select>
        </div>

        {datePreset === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="flex items-center gap-2 text-slate-600 font-semibold">
              From:
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="tc-input py-1 text-xs w-auto"
              />
            </label>
            <label className="flex items-center gap-2 text-slate-600 font-semibold">
              To:
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="tc-input py-1 text-xs w-auto"
              />
            </label>
          </div>
        )}

        {filteredTimeline.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center text-xs text-slate-500">
            No recorded events match this category and date range. Try selecting <strong>All Time</strong> or another category.
          </div>
        ) : (
          <div className="relative pl-6 space-y-3 before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 max-h-[520px] overflow-y-auto pr-1">
            {filteredTimeline.map((entry) => (
              <div
                key={entry.id}
                className="relative rounded-xl border border-slate-200 bg-white p-3.5 hover:border-teal-300 transition-colors"
              >
                <span className="absolute -left-[22px] top-4 h-3 w-3 rounded-full bg-teal-600 ring-4 ring-white" />
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        label={CATEGORY_LABELS[entry.category]}
                        tone={CATEGORY_TONE[entry.category]}
                      />
                      <span className="text-[11px] font-semibold text-slate-500">
                        {formatDateReadable(entry.date)}
                        {entry.time ? ` · ${entry.time}` : ''}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">{entry.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{entry.detail}</p>
                  </div>
                  {entry.citation && (
                    <button
                      type="button"
                      onClick={() => openSourceViewer(entry.citation!)}
                      className="tc-btn-secondary py-1 px-2.5 text-[11px] shrink-0"
                    >
                      <Eye className="h-3 w-3 text-teal-600" />
                      View Source
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 7. Doctor Review Summaries List */}
      <div className="tc-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Stethoscope className="h-4 w-4 text-teal-600" />
              Shared Doctor Review Summaries
            </h2>
            <p className="text-xs text-slate-500">
              Summaries appear here only after explicit patient review and consent. Nothing is auto-sent.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openShareModal()}
            className="tc-btn-secondary text-xs"
          >
            <Share2 className="h-3.5 w-3.5 text-teal-600" />
            New Doctor Summary
          </button>
        </div>

        {patientSharedSummaries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
            No consented health history summaries have been shared for {activePatient.name} yet.
          </div>
        ) : (
          <div className="space-y-3">
            {patientSharedSummaries.map((s) => (
              <div
                key={s.id}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-2 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900">“{s.patientQuestion}”</p>
                    <p className="text-[11px] text-slate-500">
                      Shared by {s.createdBy} on {s.createdAt} · Consent Verified · {s.sourcesUsed.length} source(s)
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge
                      label={s.status}
                      tone={s.status === 'Reviewed' ? 'green' : 'amber'}
                      dot
                    />
                    {isClinician && s.status !== 'Reviewed' && (
                      <button
                        type="button"
                        onClick={() => markSharedSummaryReviewed(s.id)}
                        className="tc-btn-primary py-1 px-2.5 text-[11px]"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Mark Reviewed
                      </button>
                    )}
                  </div>
                </div>
                {s.patientNote && (
                  <p className="text-slate-700 bg-white rounded-lg border border-slate-200 px-3 py-2">
                    <strong>Patient Note:</strong> {s.patientNote}
                  </p>
                )}
                {s.reviewedBy && (
                  <p className="text-[11px] text-emerald-800 font-semibold">
                    Reviewed by {s.reviewedBy} · {s.reviewedAt}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Doctor Share Consent Modal */}
      {shareModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-[2px]"
          onClick={() => setShareModalOpen(false)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-label="Review and consent before sharing"
            onSubmit={handleConfirmShare}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-popover tc-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-4">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-teal-600" />
                  Review &amp; Consent Before Sharing
                </h2>
                <p className="text-xs text-slate-500">
                  For {activePatient.name} — nothing is shared until you confirm below.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close share modal"
                onClick={() => setShareModalOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700">Patient Question / Topic</label>
                <input
                  value={shareQuestion}
                  onChange={(e) => setShareQuestion(e.target.value)}
                  className="tc-input mt-1 text-xs"
                  required
                />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
                <p className="font-bold text-slate-800">What will be included:</p>
                <p className="text-slate-600">
                  • <strong>{(sixMonthSummary ?? computedSummary).sources.length}</strong> source document link(s)
                </p>
                <p className="text-slate-600">
                  • <strong>{(sixMonthSummary ?? computedSummary).comparableChanges.length}</strong> recorded numerical comparison(s) (neutral wording)
                </p>
                <p className="text-slate-600">
                  • Missing historical information flags so your doctor knows what is incomplete
                </p>
              </div>

              <div>
                <label className="font-bold text-slate-700">Optional Note for Your Doctor</label>
                <textarea
                  rows={2}
                  value={shareNote}
                  onChange={(e) => setShareNote(e.target.value)}
                  placeholder="Anything else you want to mention during your visit..."
                  className="tc-input mt-1 text-xs resize-none"
                />
              </div>

              <label className="flex items-start gap-2.5 rounded-xl border border-teal-200 bg-teal-50/70 p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shareConsent}
                  onChange={(e) => setShareConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600"
                />
                <span className="leading-relaxed text-slate-800">
                  I have reviewed this summary for <strong>{activePatient.name}</strong> and give explicit consent to save it for doctor review inside TraceCare.
                </span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShareModalOpen(false)}
                  className="tc-btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!shareConsent}
                  className="tc-btn-primary text-xs"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Consent &amp; Save for Doctor Review
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
