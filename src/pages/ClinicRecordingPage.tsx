import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  FileText,
  History,
  Lock,
  Mail,
  MessageSquare,
  Mic,
  Pause,
  Play,
  Plus,
  Printer,
  Radio,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import {
  ClinicDeliveryChannel,
  ClinicTranscriptEntry,
  ClinicVisitInsightReport,
  LanguageCode,
} from '../types';
import { PatientBanner } from '../components/PatientBanner';
import { StatusBadge } from '../components/StatusBadge';
import { ClinicVisitPdfModal } from '../components/ClinicVisitPdfModal';
import {
  createSpeechRecognition,
  friendlySpeechError,
  inferTranscriptTag,
  isSpeechRecognitionSupported,
  SpeechRecognitionLike,
  startMicLevelMonitor,
} from '../utils/speech';
import { fetchBackendHealth, transcribeAudioBackend } from '../utils/apiClient';
import {
  buildSampleClinicTranscript,
  generateClinicVisitInsights,
} from '../utils/visitInsights';
import { downloadClinicVisitPdf } from '../utils/pdfExport';

type PageView = 'record' | 'review' | 'history';

const LEVEL_BARS = 24;

function formatTimer(sec: number): string {
  const mm = String(Math.floor(sec / 60)).padStart(2, '0');
  const ss = String(sec % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function getTodayDateString(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function statusTone(
  status: ClinicVisitInsightReport['status']
): 'slate' | 'amber' | 'green' | 'teal' {
  if (status === 'Sent to Patient') return 'green';
  if (status === 'Approved') return 'teal';
  if (status === 'Pending Doctor Review') return 'amber';
  return 'slate';
}

export const ClinicRecordingPage: React.FC = () => {
  const {
    activePatient,
    patients,
    appointments,
    consents,
    toggleConsent,
    currentUser,
    clinicVisitRecordings,
    saveClinicVisitRecording,
    approveClinicVisitReport,
    sendClinicVisitPdfToPatient,
    deleteClinicVisitRecording,
    addAuditLog,
    purgeAudioBufferLog,
    showToast,
  } = useTraceCare();

  const consent = consents[activePatient.id];
  const hasConsent = Boolean(consent?.recordingConsent);

  const [view, setView] = useState<PageView>('record');

  // Recorder state
  const [lang, setLang] = useState<LanguageCode>('en');
  const [activeSpeaker, setActiveSpeaker] = useState<'Doctor' | 'Patient'>('Patient');
  const [recState, setRecState] = useState<'idle' | 'recording' | 'paused'>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [transcript, setTranscript] = useState<ClinicTranscriptEntry[]>([]);
  const [interimText, setInterimText] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [levels, setLevels] = useState<number[]>(Array.from({ length: LEVEL_BARS }, () => 0.14));
  const [manualText, setManualText] = useState('');
  const [recordingSource, setRecordingSource] =
    useState<ClinicVisitInsightReport['recordingSource']>('Live Mic (Local)');
  const [autoPurgeAudio, setAutoPurgeAudio] = useState(true);
  const [backendOnline, setBackendOnline] = useState(false);
  const [generating, setGenerating] = useState(false);

  // Review state
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ClinicVisitInsightReport | null>(null);
  const [historyScope, setHistoryScope] = useState<'active' | 'all'>('active');
  const [showChecks, setShowChecks] = useState(false);

  // Modals
  const [pdfOpen, setPdfOpen] = useState(false);
  const [sendModalOpen, setSendModalOpen] = useState(false);
  const [deliveryChannel, setDeliveryChannel] =
    useState<ClinicDeliveryChannel>('In-App Patient Portal');
  const [recipientContact, setRecipientContact] = useState('');

  // Refs
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const stopMeterRef = useRef<(() => void) | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const activeSpeakerRef = useRef(activeSpeaker);
  const elapsedRef = useRef(elapsedSec);
  const langRef = useRef(lang);

  const speechSupported = isSpeechRecognitionSupported();

  useEffect(() => {
    activeSpeakerRef.current = activeSpeaker;
  }, [activeSpeaker]);

  useEffect(() => {
    elapsedRef.current = elapsedSec;
  }, [elapsedSec]);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    let mounted = true;
    fetchBackendHealth()
      .then((h) => {
        if (mounted) setBackendOnline(Boolean(h));
      })
      .catch(() => {
        if (mounted) setBackendOnline(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (recState !== 'recording') return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [recState]);

  const stopAllMicResources = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }
    if (stopMeterRef.current) {
      stopMeterRef.current();
      stopMeterRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    setInterimText('');
    setLevels(Array.from({ length: LEVEL_BARS }, () => 0.14));
  };

  useEffect(() => {
    return () => {
      stopAllMicResources();
    };
  }, []);

  useEffect(() => {
    if (!hasConsent && recState === 'recording') {
      stopAllMicResources();
      setRecState('paused');
      showToast('Recording paused — consent turned off.', 'warning');
    }
  }, [hasConsent, recState]);

  const allRecordings = clinicVisitRecordings ?? [];
  const visibleRecordings = useMemo(() => {
    if (historyScope === 'active') {
      return allRecordings.filter((r) => r.patientId === activePatient.id);
    }
    return allRecordings;
  }, [allRecordings, historyScope, activePatient.id]);

  useEffect(() => {
    if (!selectedReportId) return;
    const latest = allRecordings.find((r) => r.id === selectedReportId);
    if (latest) {
      setDraft(latest);
    }
  }, [allRecordings, selectedReportId]);

  const todayCheckedIn = useMemo(() => {
    return appointments.filter(
      (a) =>
        a.patientId === activePatient.id &&
        (a.status === 'Checked In' || a.status === 'In Consultation' || a.status === 'Scheduled')
    )[0];
  }, [appointments, activePatient.id]);

  const startLiveRecording = async () => {
    if (!hasConsent) {
      showToast('Enable recording consent first.', 'warning');
      return;
    }
    setVoiceError('');
    setRecordingSource('Live Mic (Local)');

    if (!speechSupported) {
      setVoiceError('Live mic needs Chrome or Edge. You can also click "Load Sample" or type notes below.');
      return;
    }

    try {
      const rec = createSpeechRecognition(lang);
      if (!rec) return;

      if (recState === 'idle') setElapsedSec(0);
      setRecState('recording');

      startMicLevelMonitor(LEVEL_BARS, (next) => setLevels(next)).then((stopFn) => {
        if (!stopFn) return;
        if (!recognitionRef.current) stopFn();
        else stopMeterRef.current = stopFn;
      });

      if (backendOnline && typeof MediaRecorder !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
        navigator.mediaDevices
          .getUserMedia({ audio: true })
          .then((stream) => {
            audioChunksRef.current = [];
            const mr = new MediaRecorder(stream);
            mr.ondataavailable = (ev) => {
              if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
            };
            mr.onstop = () => {
              stream.getTracks().forEach((t) => t.stop());
            };
            mr.start();
            mediaRecorderRef.current = mr;
          })
          .catch(() => {
            mediaRecorderRef.current = null;
          });
      }

      rec.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const phrase = event.results[i][0].transcript;
          if (event.results[i].isFinal) finalChunk += phrase;
          else interimChunk += phrase;
        }
        setInterimText(interimChunk);
        if (finalChunk.trim()) {
          const clean = finalChunk.trim();
          const sp = activeSpeakerRef.current;
          setTranscript((prev) => [
            ...prev,
            {
              id: `cr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              timestamp: formatTimer(elapsedRef.current),
              speaker: sp,
              speakerName: sp === 'Doctor' ? currentUser.name : activePatient.name,
              text: clean,
              language: langRef.current,
              tag: inferTranscriptTag(clean),
            },
          ]);
        }
      };

      rec.onerror = (evt) => {
        setVoiceError(friendlySpeechError(evt.error));
        stopAllMicResources();
        setRecState('paused');
      };

      rec.onend = () => {
        stopAllMicResources();
        setRecState((curr) => (curr === 'recording' ? 'paused' : curr));
      };

      recognitionRef.current = rec;
      rec.start();
      addAuditLog(
        'Clinic Visit Recording Started',
        'Clinic Recording',
        `Started live consultation recording for ${activePatient.name} (${lang.toUpperCase()}).`,
        'info',
        activePatient.id
      );
    } catch {
      setVoiceError('Could not access microphone. Check browser permissions or load a sample visit.');
      stopAllMicResources();
      setRecState('idle');
    }
  };

  const handlePause = () => {
    stopAllMicResources();
    setRecState('paused');
  };

  const handleLoadSampleVisit = () => {
    if (!hasConsent) {
      showToast('Enable recording consent first.', 'warning');
      return;
    }
    stopAllMicResources();
    setVoiceError('');
    setTranscript(buildSampleClinicTranscript(activePatient, currentUser.name, lang));
    setElapsedSec(184);
    setRecordingSource('Sample Visit');
    setRecState('paused');
    showToast(`Sample visit loaded for ${activePatient.name}.`, 'info');
  };

  const handleAddManualLine = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = manualText.trim();
    if (!clean) return;
    setTranscript((prev) => [
      ...prev,
      {
        id: `cr-man-${Date.now()}`,
        timestamp: formatTimer(elapsedSec),
        speaker: activeSpeaker,
        speakerName: activeSpeaker === 'Doctor' ? currentUser.name : activePatient.name,
        text: clean,
        language: lang,
        tag: inferTranscriptTag(clean),
      },
    ]);
    if (transcript.length === 0 && recState === 'idle') {
      setRecordingSource('Manual Notes');
    }
    setManualText('');
  };

  const handleStopAndGenerateInsights = async () => {
    if (transcript.length === 0 && audioChunksRef.current.length === 0) {
      showToast('Record speech, load a sample, or add notes first.', 'warning');
      return;
    }

    const recordedDuration = formatTimer(Math.max(elapsedSec, transcript.length * 18));
    stopAllMicResources();
    setRecState('idle');
    setGenerating(true);

    let effectiveTranscript = [...transcript];
    let effectiveSource = recordingSource;

    if (backendOnline && audioChunksRef.current.length > 0 && effectiveTranscript.length === 0) {
      try {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const res = await transcribeAudioBackend(activePatient.id, lang, audioBlob);
        effectiveTranscript = res.turns.map((t, idx) => ({
          id: `cr-wh-${Date.now()}-${idx}`,
          timestamp: t.timestamp,
          speaker: t.speaker,
          speakerName: t.speaker === 'Doctor' ? currentUser.name : activePatient.name,
          text: t.text,
          language: lang,
          tag: inferTranscriptTag(t.text),
        }));
        setTranscript(effectiveTranscript);
        effectiveSource = 'Backend Whisper (DPDP)';
      } catch {
        // Fallback to local transcript
      } finally {
        audioChunksRef.current = [];
      }
    }

    if (effectiveTranscript.length === 0) {
      setGenerating(false);
      showToast('No speech captured. Try again, add a note, or load a sample.', 'warning');
      return;
    }

    const built = generateClinicVisitInsights({
      patientId: activePatient.id,
      patientName: activePatient.name,
      patientMrn: activePatient.mrn,
      transcript: effectiveTranscript,
      durationLabel: recordedDuration,
      language: lang,
      recordingSource: effectiveSource,
      consentConfirmed: hasConsent,
      audioPurged: autoPurgeAudio,
      visitDate: getTodayDateString(),
    });

    if (autoPurgeAudio) {
      purgeAudioBufferLog(activePatient.id, recordedDuration);
    }

    const saved = saveClinicVisitRecording(built);
    setSelectedReportId(saved.id);
    setDraft(saved);
    setGenerating(false);
    setView('review');
  };

  const handleResetSession = () => {
    stopAllMicResources();
    setRecState('idle');
    setElapsedSec(0);
    setTranscript([]);
    setInterimText('');
    setVoiceError('');
    audioChunksRef.current = [];
  };

  // Draft editing helpers
  type ListField =
    | 'symptomsAndConcerns'
    | 'medicationsDiscussed'
    | 'safetyAndAllergyAlerts'
    | 'actionPlan'
    | 'followUpTests'
    | 'lifestyleGuidance';

  const updateListField = (field: ListField, index: number, value: string) => {
    if (!draft) return;
    const next = [...draft[field]];
    next[index] = value;
    setDraft({ ...draft, [field]: next });
  };

  const addListFieldItem = (field: ListField) => {
    if (!draft) return;
    setDraft({ ...draft, [field]: [...draft[field], ''] });
  };

  const removeListFieldItem = (field: ListField, index: number) => {
    if (!draft) return;
    setDraft({ ...draft, [field]: draft[field].filter((_, i) => i !== index) });
  };

  const cleanDraftLists = (d: ClinicVisitInsightReport): ClinicVisitInsightReport => ({
    ...d,
    symptomsAndConcerns: d.symptomsAndConcerns.map((s) => s.trim()).filter(Boolean),
    medicationsDiscussed: d.medicationsDiscussed.map((s) => s.trim()).filter(Boolean),
    safetyAndAllergyAlerts: d.safetyAndAllergyAlerts.map((s) => s.trim()).filter(Boolean),
    actionPlan: d.actionPlan.map((s) => s.trim()).filter(Boolean),
    followUpTests: d.followUpTests.map((s) => s.trim()).filter(Boolean),
    lifestyleGuidance: d.lifestyleGuidance.map((s) => s.trim()).filter(Boolean),
  });

  const handleSaveDraft = (nextStatus?: ClinicVisitInsightReport['status']) => {
    if (!draft) return;
    const saved = saveClinicVisitRecording(
      cleanDraftLists({
        ...draft,
        status: nextStatus ?? (draft.status === 'Sent to Patient' ? 'Approved' : draft.status),
      })
    );
    setDraft(saved);
    setSelectedReportId(saved.id);
  };

  const handleApproveAndSign = () => {
    if (!draft) return;
    const cleaned = cleanDraftLists(draft);
    const saved = saveClinicVisitRecording({ ...cleaned, status: 'Pending Doctor Review' });
    const approved = approveClinicVisitReport(saved.id, cleaned.doctorNotes);
    if (approved) {
      setDraft(approved);
      setSelectedReportId(approved.id);
    }
  };

  const openSendModal = () => {
    if (!draft) return;
    if (draft.status !== 'Approved' && draft.status !== 'Sent to Patient') {
      showToast('Approve & sign before sending to the patient.', 'warning');
      return;
    }
    const targetPatient = patients.find((p) => p.id === draft.patientId) ?? activePatient;
    setDeliveryChannel('In-App Patient Portal');
    setRecipientContact(`${targetPatient.name} · Patient Portal`);
    setSendModalOpen(true);
  };

  const handleChannelSelect = (channel: ClinicDeliveryChannel) => {
    setDeliveryChannel(channel);
    if (!draft) return;
    const targetPatient = patients.find((p) => p.id === draft.patientId) ?? activePatient;
    if (channel === 'Simulated Email') setRecipientContact(targetPatient.email);
    else if (channel === 'Simulated SMS Notification') setRecipientContact(targetPatient.phone);
    else setRecipientContact(`${targetPatient.name} · Patient Portal`);
  };

  const handleConfirmSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const ok = sendClinicVisitPdfToPatient(draft.id, deliveryChannel, recipientContact);
    if (ok) {
      setSendModalOpen(false);
    }
  };

  const activePatientForModal = draft
    ? patients.find((p) => p.id === draft.patientId) ?? activePatient
    : activePatient;

  const isApprovedOrSent = draft?.status === 'Approved' || draft?.status === 'Sent to Patient';

  const pendingReviewCount = allRecordings.filter(
    (r) => r.status === 'Pending Doctor Review' || r.status === 'Draft'
  ).length;

  const editableSections: Array<{
    key: ListField;
    title: string;
    cardTone: string;
    placeholder: string;
  }> = [
    {
      key: 'symptomsAndConcerns',
      title: 'Symptoms & Concerns',
      cardTone: 'border-slate-200',
      placeholder: 'Enter symptom or concern...',
    },
    {
      key: 'medicationsDiscussed',
      title: 'Medications Discussed',
      cardTone: 'border-slate-200',
      placeholder: 'Enter medicine and dose note...',
    },
    {
      key: 'safetyAndAllergyAlerts',
      title: 'Allergy & Safety Alerts',
      cardTone: 'border-rose-200 bg-rose-50/35',
      placeholder: 'Enter allergy or dose warning...',
    },
    {
      key: 'actionPlan',
      title: 'Action Plan & Next Steps',
      cardTone: 'border-emerald-200 bg-emerald-50/30',
      placeholder: 'Enter next step for patient...',
    },
    {
      key: 'followUpTests',
      title: 'Follow-Up Tests',
      cardTone: 'border-slate-200',
      placeholder: 'Enter lab or imaging test...',
    },
    {
      key: 'lifestyleGuidance',
      title: 'Home Care & Lifestyle',
      cardTone: 'border-slate-200',
      placeholder: 'Enter diet, rest, or activity advice...',
    },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-8">
      {/* Clean Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-600 text-white tc-icon-3d">
            <Radio className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Clinic Recording
            </h1>
            <p className="text-sm sm:text-base text-slate-600">
              Record visit, review key insights, and send PDF to patient.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {todayCheckedIn && (
            <StatusBadge
              label={`${todayCheckedIn.status} · ${todayCheckedIn.time}`}
              tone={todayCheckedIn.status === 'In Consultation' ? 'teal' : 'green'}
              dot
            />
          )}
        </div>
      </div>

      <PatientBanner />

      {/* Clean 3-Step Tab Bar */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-white/90 p-1.5 shadow-sm">
        {(
          [
            {
              id: 'record' as const,
              label: '1. Record Visit',
              icon: Mic,
              badge: recState === 'recording' ? 'LIVE' : undefined,
              badgeClass: 'bg-rose-500 text-white',
            },
            {
              id: 'review' as const,
              label: '2. Review Insights',
              icon: FileText,
              badge: draft
                ? draft.status === 'Sent to Patient'
                  ? 'SENT'
                  : draft.status === 'Approved'
                  ? 'READY'
                  : 'REVIEW'
                : undefined,
              badgeClass:
                draft?.status === 'Sent to Patient'
                  ? 'bg-emerald-100 text-emerald-800'
                  : draft?.status === 'Approved'
                  ? 'bg-teal-100 text-teal-800'
                  : 'bg-amber-100 text-amber-800',
            },
            {
              id: 'history' as const,
              label: '3. Saved PDFs',
              icon: History,
              badge: allRecordings.length > 0 ? String(allRecordings.length) : undefined,
              badgeClass:
                pendingReviewCount > 0
                  ? 'bg-amber-400 text-amber-950'
                  : 'bg-slate-200 text-slate-700',
            },
          ]
        ).map((tab) => {
          const Icon = tab.icon;
          const active = view === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setView(tab.id)}
              className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm sm:text-base font-bold transition-all ${
                active
                  ? 'bg-teal-600 text-white shadow-md'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
              <span className="truncate">{tab.label}</span>
              {tab.badge && (
                <span
                  className={`hidden sm:inline-flex rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                    active ? 'bg-white/25 text-white' : tab.badgeClass
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ────────────────── VIEW 1: RECORD VISIT ────────────────── */}
      {view === 'record' && (
        <div className="space-y-6">
          {/* Consent Switch Bar */}
          <div
            className={`rounded-2xl border-2 px-5 py-4 flex flex-wrap items-center justify-between gap-4 transition-colors ${
              hasConsent
                ? 'border-emerald-200 bg-emerald-50/75'
                : 'border-amber-300 bg-amber-50/85'
            }`}
          >
            <div className="flex items-center gap-3">
              <ShieldCheck
                className={`h-6 w-6 shrink-0 ${
                  hasConsent ? 'text-emerald-600' : 'text-amber-600'
                }`}
              />
              <div>
                <p className="text-base font-bold text-slate-900">
                  {hasConsent
                    ? 'Patient recording consent is ON'
                    : 'Turn ON patient consent to start'}
                </p>
                <p className="text-sm text-slate-600">
                  {autoPurgeAudio
                    ? 'Audio is deleted automatically after transcription.'
                    : 'Auto-delete audio is currently off.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setAutoPurgeAudio((v) => !v)}
                className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                  autoPurgeAudio
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {autoPurgeAudio ? 'Auto-Delete ON' : 'Auto-Delete OFF'}
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={hasConsent}
                onClick={() => toggleConsent(activePatient.id, 'recordingConsent')}
                className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors ${
                  hasConsent ? 'bg-emerald-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${
                    hasConsent ? 'translate-x-7' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Spacious Recorder Deck */}
          <div className="rounded-3xl tc-navy-card p-6 sm:p-8 text-white space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div
                  className={`flex h-14 w-14 items-center justify-center rounded-2xl ${
                    recState === 'recording'
                      ? 'bg-rose-500 animate-pulse shadow-[0_0_28px_rgba(244,63,94,0.7)]'
                      : 'bg-teal-500'
                  }`}
                >
                  <Radio className="h-7 w-7 text-white" />
                </div>
                <div>
                  <p className="font-mono text-4xl sm:text-5xl font-bold tracking-wider leading-none">
                    {formatTimer(elapsedSec)}
                  </p>
                  <p className="text-sm text-teal-100/90 mt-1.5">
                    {recState === 'recording'
                      ? `Listening to ${activeSpeaker}`
                      : recState === 'paused'
                      ? `Paused · ${transcript.length} lines captured`
                      : hasConsent
                      ? 'Ready to record'
                      : 'Waiting for consent'}
                  </p>
                </div>
              </div>

              {/* Speaker & Language Controls */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex rounded-xl bg-white/10 p-1 text-sm font-semibold">
                  {(['Doctor', 'Patient'] as const).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setActiveSpeaker(sp)}
                      className={`rounded-lg px-4 py-2 transition-all ${
                        activeSpeaker === sp
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-teal-50/85 hover:text-white'
                      }`}
                    >
                      {sp}
                    </button>
                  ))}
                </div>

                <div className="flex rounded-xl bg-white/10 p-1 text-sm font-semibold">
                  {(['en', 'hi', 'mr'] as LanguageCode[]).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => {
                        if (recState === 'recording') handlePause();
                        setLang(code);
                      }}
                      className={`rounded-lg px-3 py-2 transition-all ${
                        lang === code
                          ? 'bg-teal-500 text-white'
                          : 'text-teal-50/80 hover:text-white'
                      }`}
                    >
                      {code.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Waveform */}
            <div className="flex h-16 items-center justify-center gap-1.5 rounded-2xl bg-black/20 px-6">
              {levels.map((lvl, idx) => (
                <span
                  key={idx}
                  style={{ height: `${Math.round(lvl * 100)}%` }}
                  className={`w-2 rounded-full transition-all duration-75 ${
                    recState === 'recording'
                      ? 'bg-teal-300 shadow-[0_0_10px_rgba(136,201,193,0.7)]'
                      : recState === 'paused'
                      ? 'bg-amber-300/75'
                      : 'bg-white/25'
                  }`}
                />
              ))}
            </div>

            {interimText && (
              <p className="rounded-xl bg-white/10 px-4 py-3 text-base italic text-teal-50">
                “{interimText}…”
              </p>
            )}

            {/* Big Readable Buttons */}
            <div className="flex flex-wrap items-center gap-3">
              {recState !== 'recording' ? (
                <button
                  type="button"
                  onClick={startLiveRecording}
                  disabled={!hasConsent}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-6 py-3.5 text-base font-bold text-white shadow-lg hover:bg-teal-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  {hasConsent ? <Play className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
                  {recState === 'paused' ? 'Resume Recording' : 'Start Recording'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePause}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-6 py-3.5 text-base font-bold text-amber-950 shadow-lg hover:bg-amber-300 transition-colors"
                >
                  <Pause className="h-5 w-5" />
                  Pause
                </button>
              )}

              <button
                type="button"
                onClick={handleStopAndGenerateInsights}
                disabled={generating || (transcript.length === 0 && audioChunksRef.current.length === 0)}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3.5 text-base font-bold text-navy-900 shadow-lg hover:bg-teal-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {generating ? (
                  <Sparkles className="h-5 w-5 animate-spin text-teal-600" />
                ) : (
                  <Square className="h-4 w-4 text-rose-600" />
                )}
                {generating ? 'Generating...' : 'Generate Insights'}
              </button>

              <button
                type="button"
                onClick={handleLoadSampleVisit}
                disabled={!hasConsent}
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3.5 text-sm font-semibold text-white hover:bg-white/20 disabled:opacity-40 transition-colors"
              >
                <Sparkles className="h-4 w-4 text-teal-300" />
                Load Sample
              </button>

              {transcript.length > 0 && (
                <button
                  type="button"
                  onClick={handleResetSession}
                  className="ml-auto inline-flex items-center gap-1.5 rounded-xl px-4 py-3 text-sm font-semibold text-teal-100 hover:bg-white/10 hover:text-white"
                >
                  <RotateCcw className="h-4 w-4" />
                  Clear
                </button>
              )}
            </div>
          </div>

          {voiceError && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3.5 flex items-center gap-3 text-sm text-amber-900">
              <AlertCircle className="h-5 w-5 text-amber-600 shrink-0" />
              <span>{voiceError}</span>
            </div>
          )}

          {/* Larger Quick Note Input */}
          <div className="tc-card p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Add a Note Manually</h2>
            <form onSubmit={handleAddManualLine} className="flex flex-col sm:flex-row gap-3">
              <input
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                placeholder={`Type what the ${activeSpeaker.toLowerCase()} said...`}
                className="tc-input flex-1 py-3.5 px-4 text-base"
              />
              <button type="submit" className="tc-btn-secondary py-3.5 px-5 text-sm sm:text-base whitespace-nowrap">
                <Plus className="h-4 w-4" />
                Add as {activeSpeaker}
              </button>
            </form>
          </div>

          {/* Spacious Live Transcript */}
          {transcript.length > 0 && (
            <div className="tc-card p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-slate-900">
                  Recorded Conversation ({transcript.length})
                </h2>
                <span className="text-xs font-semibold text-slate-500">{recordingSource}</span>
              </div>
              <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                {transcript.map((line) => (
                  <div
                    key={line.id}
                    className={`rounded-2xl border p-4 sm:p-5 space-y-2 ${
                      line.speaker === 'Doctor'
                        ? 'border-slate-200 bg-slate-50'
                        : 'border-teal-200 bg-teal-50/50'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-xs font-bold text-slate-500 bg-white border border-slate-200 rounded-md px-2 py-0.5">
                        {line.timestamp}
                      </span>
                      <span className="text-sm font-bold text-slate-900">{line.speakerName}</span>
                      {line.tag && (
                        <StatusBadge
                          label={line.tag}
                          tone={
                            line.tag === 'Safety'
                              ? 'rose'
                              : line.tag === 'Allergy'
                              ? 'amber'
                              : line.tag === 'Plan'
                              ? 'green'
                              : 'teal'
                          }
                        />
                      )}
                    </div>
                    <p className="text-base leading-relaxed text-slate-800">{line.text}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ────────────────── VIEW 2: REVIEW & EDIT INSIGHTS ────────────────── */}
      {view === 'review' && (
        <div className="space-y-6">
          {!draft ? (
            <div className="tc-card p-12 text-center space-y-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <FileText className="h-7 w-7" />
              </div>
              <h2 className="text-xl font-bold text-slate-900">No Insights to Review Yet</h2>
              <p className="text-base text-slate-500 max-w-md mx-auto">
                Record a visit or load a sample in Step 1, then click <strong>Generate Insights</strong>.
              </p>
              <button
                type="button"
                onClick={() => setView('record')}
                className="tc-btn-primary py-3 px-6 text-base"
              >
                <Mic className="h-5 w-5" />
                Go to Record Visit
              </button>
            </div>
          ) : (
            <>
              {/* Review Status & Quick Actions Card */}
              <div className="tc-card p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-xl font-extrabold text-slate-900">
                        Review Visit Insights
                      </h2>
                      <StatusBadge label={draft.status} tone={statusTone(draft.status)} dot />
                    </div>
                    <p className="text-sm text-slate-500">
                      {draft.patientName} ({draft.patientMrn}) · {draft.visitDate} · {draft.durationLabel}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setPdfOpen(true)}
                      className="tc-btn-secondary py-2.5 px-4 text-sm"
                    >
                      <Printer className="h-4 w-4 text-teal-600" />
                      Preview PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const fn = downloadClinicVisitPdf(draft, activePatientForModal, currentUser.name);
                        showToast(`Downloaded ${fn}`, 'success');
                      }}
                      className="tc-btn-secondary py-2.5 px-4 text-sm"
                    >
                      <Download className="h-4 w-4 text-teal-600" />
                      Download PDF
                    </button>
                  </div>
                </div>

                {/* Single Clean Status Banner */}
                {draft.status === 'Sent to Patient' ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-center gap-2.5 text-sm font-medium text-emerald-900">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                    <span>
                      Sent to patient on {draft.sentAt} via <strong>{draft.deliveryChannel}</strong>.
                    </span>
                  </div>
                ) : draft.status === 'Approved' ? (
                  <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 flex items-center gap-2.5 text-sm font-medium text-teal-900">
                    <UserCheck className="h-5 w-5 text-teal-700 shrink-0" />
                    <span>
                      Approved by {draft.reviewedBy}. Ready to send PDF to the patient.
                    </span>
                  </div>
                ) : (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-center gap-2.5 text-sm font-medium text-amber-900">
                    <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
                    <span>Edit any field below, then approve &amp; sign before sending.</span>
                  </div>
                )}
              </div>

              {/* Spacious Summary Fields */}
              <div className="tc-card p-6 space-y-5">
                <div className="space-y-2">
                  <label className="text-sm sm:text-base font-bold text-slate-900">
                    Report Title
                  </label>
                  <input
                    value={draft.title}
                    onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                    className="tc-input py-3.5 px-4 text-base font-semibold"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm sm:text-base font-bold text-slate-900">
                    Visit Summary
                  </label>
                  <textarea
                    rows={4}
                    value={draft.executiveSummary}
                    onChange={(e) => setDraft({ ...draft, executiveSummary: e.target.value })}
                    className="tc-input py-3.5 px-4 text-base leading-relaxed min-h-[120px]"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm sm:text-base font-bold text-teal-800">
                    Simple Summary for Patient (PDF)
                  </label>
                  <textarea
                    rows={4}
                    value={draft.patientFriendlySummary}
                    onChange={(e) =>
                      setDraft({ ...draft, patientFriendlySummary: e.target.value })
                    }
                    className="tc-input py-3.5 px-4 text-base leading-relaxed min-h-[120px] border-teal-200 bg-teal-50/35"
                  />
                </div>
              </div>

              {/* Spacious Single-Column Insight Section Cards */}
              <div className="space-y-4">
                {editableSections.map((sec) => (
                  <div
                    key={sec.key}
                    className={`tc-card p-5 sm:p-6 space-y-3.5 border ${sec.cardTone}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-base sm:text-lg font-bold text-slate-900">
                        {sec.title}
                      </h3>
                      <button
                        type="button"
                        onClick={() => addListFieldItem(sec.key)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 px-3.5 py-2 text-sm font-semibold text-teal-700 shadow-sm hover:bg-teal-50"
                      >
                        <Plus className="h-4 w-4" />
                        Add
                      </button>
                    </div>

                    {draft[sec.key].length === 0 ? (
                      <p className="text-sm italic text-slate-400">
                        Nothing added yet. Click Add to include a point.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {draft[sec.key].map((item, idx) => (
                          <div key={idx} className="flex items-start gap-2.5">
                            <textarea
                              rows={2}
                              value={item}
                              placeholder={sec.placeholder}
                              onChange={(e) => updateListField(sec.key, idx, e.target.value)}
                              className="tc-input flex-1 py-3 px-4 text-[15px] leading-relaxed min-h-[68px]"
                            />
                            <button
                              type="button"
                              onClick={() => removeListFieldItem(sec.key, idx)}
                              className="mt-2 rounded-xl p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              title="Remove item"
                              aria-label="Remove item"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Doctor Notes */}
              <div className="tc-card p-6 space-y-2.5">
                <label className="text-base sm:text-lg font-bold text-slate-900">
                  Doctor&apos;s Final Notes
                </label>
                <textarea
                  rows={3}
                  value={draft.doctorNotes}
                  onChange={(e) => setDraft({ ...draft, doctorNotes: e.target.value })}
                  placeholder="Optional personal note or warning signs to include on the PDF..."
                  className="tc-input py-3.5 px-4 text-base leading-relaxed min-h-[100px]"
                />
              </div>

              {/* Collapsible Checks (keeps page calm) */}
              {draft.missingInfoToVerify.length > 0 && (
                <div className="tc-card overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowChecks((v) => !v)}
                    className="w-full flex items-center justify-between px-6 py-4 text-left text-sm sm:text-base font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <span>Items to Double-Check ({draft.missingInfoToVerify.length})</span>
                    <ChevronDown
                      className={`h-5 w-5 text-slate-400 transition-transform ${
                        showChecks ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {showChecks && (
                    <ul className="border-t border-slate-100 px-8 py-4 space-y-2 list-disc text-sm text-slate-600">
                      {draft.missingInfoToVerify.map((m, i) => (
                        <li key={i} className="leading-relaxed">
                          {m}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* Primary Bottom Action Bar */}
              <div className="tc-card p-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleSaveDraft()}
                    className="tc-btn-secondary py-3 px-5 text-sm sm:text-base"
                  >
                    <Save className="h-4 w-4" />
                    Save Draft
                  </button>
                  {isApprovedOrSent && (
                    <button
                      type="button"
                      onClick={() => handleSaveDraft('Draft')}
                      className="tc-btn-secondary py-3 px-4 text-sm"
                    >
                      Reopen
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleApproveAndSign}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-600 px-5 py-3 text-sm sm:text-base font-bold text-white shadow-[0_3px_0_#135B49,0_10px_20px_-6px_rgba(24,143,113,0.45)] hover:-translate-y-0.5 transition-all"
                  >
                    <CheckCircle2 className="h-5 w-5" />
                    {isApprovedOrSent ? 'Update Approval' : 'Approve & Sign'}
                  </button>

                  <button
                    type="button"
                    onClick={openSendModal}
                    disabled={!isApprovedOrSent}
                    className="tc-btn-primary py-3 px-6 text-sm sm:text-base disabled:opacity-45"
                  >
                    <Send className="h-4 w-4" />
                    {draft.status === 'Sent to Patient' ? 'Resend PDF' : 'Send PDF to Patient'}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ────────────────── VIEW 3: SAVED PDFS / HISTORY ────────────────── */}
      {view === 'history' && (
        <div className="tc-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Clock className="h-5 w-5 text-teal-600" />
              Saved Visit Recordings ({visibleRecordings.length})
            </h2>
            <div className="flex rounded-xl border border-slate-200 bg-slate-100 p-1 text-sm font-semibold">
              <button
                type="button"
                onClick={() => setHistoryScope('active')}
                className={`rounded-lg px-3.5 py-1.5 ${
                  historyScope === 'active'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                This Patient
              </button>
              <button
                type="button"
                onClick={() => setHistoryScope('all')}
                className={`rounded-lg px-3.5 py-1.5 ${
                  historyScope === 'all'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                All Patients
              </button>
            </div>
          </div>

          {visibleRecordings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-10 text-center space-y-2">
              <p className="text-base font-bold text-slate-700">No recordings saved yet</p>
              <p className="text-sm text-slate-500">
                Completed visits and sent PDFs will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleRecordings.map((rec) => {
                const patientObj = patients.find((p) => p.id === rec.patientId) ?? activePatient;
                return (
                  <div
                    key={rec.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-wrap items-center justify-between gap-4 hover:border-teal-300 transition-all"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <p className="text-base font-bold text-slate-900 truncate">{rec.title}</p>
                        <StatusBadge label={rec.status} tone={statusTone(rec.status)} dot />
                      </div>
                      <p className="text-sm text-slate-500">
                        {rec.patientName} · {rec.visitDate} · {rec.durationLabel}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedReportId(rec.id);
                          setDraft(rec);
                          setView('review');
                        }}
                        className="tc-btn-primary py-2 px-4 text-sm"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const fn = downloadClinicVisitPdf(rec, patientObj, currentUser.name);
                          showToast(`Downloaded ${fn}`, 'success');
                        }}
                        className="tc-btn-secondary py-2 px-3.5 text-sm"
                        title="Download PDF"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          deleteClinicVisitRecording(rec.id);
                          if (draft?.id === rec.id) {
                            setDraft(null);
                            setSelectedReportId(null);
                          }
                        }}
                        className="rounded-xl p-2.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete recording"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* PDF Preview Modal */}
      <ClinicVisitPdfModal
        open={pdfOpen}
        onClose={() => setPdfOpen(false)}
        report={draft}
        patient={activePatientForModal}
        showSendAction
        onSendToPatient={() => {
          setPdfOpen(false);
          openSendModal();
        }}
      />

      {/* Send PDF Modal */}
      {sendModalOpen && draft && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[3px]"
          onClick={() => setSendModalOpen(false)}
        >
          <form
            onSubmit={handleConfirmSend}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 shadow-2xl space-y-5 tc-modal-3d"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <Send className="h-5 w-5 text-teal-600" />
                  Send PDF to {draft.patientName}
                </h3>
                <p className="text-sm text-slate-500 mt-0.5">Choose how to deliver the approved report.</p>
              </div>
              <button
                type="button"
                onClick={() => setSendModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              {(
                [
                  { id: 'In-App Patient Portal' as const, label: 'Patient Portal', icon: CheckCircle2 },
                  { id: 'Simulated Email' as const, label: 'Email (Simulated + Portal)', icon: Mail },
                  { id: 'Simulated SMS Notification' as const, label: 'SMS Link (Simulated + Portal)', icon: MessageSquare },
                ]
              ).map((ch) => {
                const Icon = ch.icon;
                const active = deliveryChannel === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => handleChannelSelect(ch.id)}
                    className={`w-full rounded-xl border p-4 text-left flex items-center gap-3 text-sm sm:text-base font-semibold transition-all ${
                      active
                        ? 'border-teal-500 bg-teal-50/75 text-teal-900 shadow-sm'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className={`h-5 w-5 shrink-0 ${active ? 'text-teal-700' : 'text-slate-400'}`} />
                    {ch.label}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-bold text-slate-700">Recipient</label>
              <input
                value={recipientContact}
                onChange={(e) => setRecipientContact(e.target.value)}
                required
                className="tc-input py-3 px-4 text-base"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setSendModalOpen(false)}
                className="tc-btn-secondary py-2.5 px-4 text-sm"
              >
                Cancel
              </button>
              <button type="submit" className="tc-btn-primary py-2.5 px-5 text-sm sm:text-base">
                <Send className="h-4 w-4" />
                Send PDF
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
