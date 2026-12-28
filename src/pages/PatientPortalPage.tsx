import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  BellRing,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileScan,
  FileText,
  Languages,
  Mic,
  Moon,
  Pill,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Square,
  Sun,
  Sunrise,
  Sunset,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { PORTAL_I18N } from '../data/i18n';
import { AdherenceDose, ClinicVisitInsightReport, LanguageCode } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { OcrScannerModal } from '../components/OcrScannerModal';
import { ClinicVisitPdfModal } from '../components/ClinicVisitPdfModal';
import { downloadClinicVisitPdf } from '../utils/pdfExport';
import {
  createSpeechRecognition,
  extractDurationHint,
  friendlySpeechError,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  speakText,
  SpeechRecognitionLike,
  startMicLevelMonitor,
  stopSpeaking,
} from '../utils/speech';
import { readUploadedFilePreview } from '../utils/filePreview';

type PortalTab = 'overview' | 'intake' | 'consent' | 'memories' | 'reports' | 'adherence';
type VoiceTarget = 'chiefComplaint' | 'symptoms' | 'feeling';
type TimeSlot = 'Morning' | 'Afternoon' | 'Evening' | 'Night';
type MealTiming = 'Before Meal' | 'After Meal' | 'With Food' | 'Empty Stomach';

const EMPTY_LEVELS = Array.from({ length: 18 }, () => 0.14);

const VOICE_PRESETS: Record<LanguageCode, Array<{ label: string; complaint: string; symptoms: string; duration: string; feeling: string }>> = {
  en: [
    {
      label: 'Toe Tingling & Fatigue',
      complaint: 'Mild tingling in toes at night & occasional morning fatigue',
      symptoms: 'Slightly confused about Metformin tablet strength after discharge',
      duration: '5 days',
      feeling: 'Stable overall, sleeping fairly well',
    },
    {
      label: 'Headache & Dizziness',
      complaint: 'Afternoon tension headache with brief lightheadedness',
      symptoms: 'Dry mouth after long travel; missed evening water intake',
      duration: '2 days',
      feeling: 'Tired but able to walk normally',
    },
  ],
  hi: [
    {
      label: 'पैर में झुनझुनी व थकान',
      complaint: 'रात में पैर की उंगलियों में हल्की झुनझुनी और सुबह थकान',
      symptoms: 'पिछले महीने हल्के चक्कर आए थे; मेटफॉर्मिन खुराक पर स्पष्टता चाहिए',
      duration: '5 दिन',
      feeling: 'कुल मिलाकर स्थिर महसूस कर रहा हूँ',
    },
    {
      label: 'सिरदर्द और चक्कर',
      complaint: 'दोपहर में हल्का सिरदर्द और चक्कर जैसा लगना',
      symptoms: 'यात्रा के बाद मुँह सूखना और हल्की कमजोरी',
      duration: '2 दिन',
      feeling: 'सामान्य से थोड़ा थका हुआ',
    },
  ],
  mr: [
    {
      label: 'पायात मुंग्या व थकवा',
      complaint: 'रात्री पायाच्या बोटांमध्ये सौम्य मुंग्या आणि सकाळी थकवा',
      symptoms: 'गेल्या महिन्यात हलकी चक्कर; मेटफॉर्मिन डोसबाबत स्पष्टता हवी',
      duration: '5 दिवस',
      feeling: 'एकूणच बरे वाटत आहे',
    },
    {
      label: 'डोकेदुखी आणि चक्कर',
      complaint: 'दुपारी सौम्य डोकेदुखी आणि थोडी चक्कर येणे',
      symptoms: 'प्रवासानंतर तोंड कोरडे पडणे व हलका थकवा',
      duration: '2 दिवस',
      feeling: 'सामान्यपेक्षा थोडे थकल्यासारखे',
    },
  ],
};

function inferSlot(schedule: string, explicit?: TimeSlot): TimeSlot {
  if (explicit) return explicit;
  const q = schedule.toLowerCase();
  if (q.includes('night') || q.includes('bed')) return 'Night';
  if (q.includes('even') || q.includes('dinner') || q.includes('pm')) return 'Evening';
  if (q.includes('noon') || q.includes('lunch') || q.includes('after')) return 'Afternoon';
  return 'Morning';
}

export const PatientPortalPage: React.FC = () => {
  const {
    activePatient,
    language,
    setLanguage,
    appointments,
    confirmedAppointmentIds,
    confirmAppointmentByPatient,
    soapNotes,
    reminders,
    patientConfirmReminder,
    consents,
    toggleConsent,
    timeline,
    documents,
    openSourceViewer,
    uploadMockReport,
    submitPatientIntake,
    setAdherenceDoseStatus,
    addAdherenceDose,
    removeAdherenceDose,
    requestRefillReminder,
    clinicVisitRecordings,
    showToast,
  } = useTraceCare();

  const t = PORTAL_I18N[language];
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<PortalTab>('overview');
  const [memoryQuery, setMemoryQuery] = useState('');
  const [elderMode, setElderMode] = useState(false);
  const [ocrOpen, setOcrOpen] = useState(false);
  const [viewingVisitPdf, setViewingVisitPdf] = useState<ClinicVisitInsightReport | null>(null);

  const sentVisitPdfs = useMemo(
    () =>
      (clinicVisitRecordings ?? []).filter(
        (r) => r.patientId === activePatient.id && r.status === 'Sent to Patient'
      ),
    [clinicVisitRecordings, activePatient.id]
  );

  // Enhanced Voice Intake State
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceTarget, setVoiceTarget] = useState<VoiceTarget>('chiefComplaint');
  const [interimText, setInterimText] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [micLevels, setMicLevels] = useState<number[]>(EMPTY_LEVELS);
  const [liveVoiceUsed, setLiveVoiceUsed] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingTag, setSpeakingTag] = useState<string | null>(null);

  const [chiefComplaint, setChiefComplaint] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [duration, setDuration] = useState('');
  const [feeling, setFeeling] = useState('');

  // Medicine Tracker State
  const [doseFilter, setDoseFilter] = useState<'All' | 'Pending' | 'Taken' | 'Skipped' | 'Snoozed'>('All');
  const [showAddDose, setShowAddDose] = useState(false);
  const [newMedLabel, setNewMedLabel] = useState('');
  const [newMedTime, setNewMedTime] = useState('08:00 AM');
  const [newMedSlot, setNewMedSlot] = useState<TimeSlot>('Morning');
  const [newMedMeal, setNewMedMeal] = useState<MealTiming>('After Meal');
  const [newMedStock, setNewMedStock] = useState('20');
  const [newMedNote, setNewMedNote] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const stopMeterRef = useRef<(() => void) | null>(null);
  const speechAvailable = isSpeechRecognitionSupported();
  const ttsAvailable = isSpeechSynthesisSupported();

  const stopVoiceCapture = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (stopMeterRef.current) {
      stopMeterRef.current();
      stopMeterRef.current = null;
    }
    setVoiceActive(false);
    setInterimText('');
    setMicLevels(EMPTY_LEVELS);
  };

  useEffect(() => {
    return () => {
      stopVoiceCapture();
      stopSpeaking();
    };
  }, []);

  const handleSpeak = (text: string, tag: string) => {
    if (isSpeaking && speakingTag === tag) {
      stopSpeaking();
      setIsSpeaking(false);
      setSpeakingTag(null);
      return;
    }
    setIsSpeaking(true);
    setSpeakingTag(tag);
    const ok = speakText(text, language, () => {
      setIsSpeaking(false);
      setSpeakingTag(null);
    });
    if (!ok) {
      setIsSpeaking(false);
      setSpeakingTag(null);
    }
  };

  const handleAppendSpoken = (snippet: string, target: VoiceTarget) => {
    const clean = snippet.trim();
    if (!clean) return;
    if (target === 'chiefComplaint') {
      setChiefComplaint((prev) => (prev ? `${prev} ${clean}` : clean));
    } else if (target === 'symptoms') {
      setSymptoms((prev) => (prev ? `${prev} ${clean}` : clean));
    } else {
      setFeeling((prev) => (prev ? `${prev} ${clean}` : clean));
    }
    const hint = extractDurationHint(clean);
    if (hint && !duration.trim()) setDuration(hint);
  };

  const handleToggleVoiceCapture = async () => {
    setVoiceError('');
    if (voiceActive) {
      stopVoiceCapture();
      return;
    }

    if (!speechAvailable) {
      setVoiceError('Live speech recognition is not supported in this browser (try Chrome or Edge). Use the quick-fill voice presets below.');
      return;
    }

    try {
      const rec = createSpeechRecognition(language);
      if (!rec) return;
      setVoiceActive(true);
      setLiveVoiceUsed(true);

      // Start live Web Audio waveform meter alongside speech recognition
      startMicLevelMonitor(EMPTY_LEVELS.length, (levels) => setMicLevels(levels)).then((stopFn) => {
        if (!stopFn) return;
        if (!recognitionRef.current) stopFn();
        else stopMeterRef.current = stopFn;
      });

      rec.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const phrase = event.results[i][0].transcript;
          if (event.results[i].isFinal) finalChunk += phrase;
          else interimChunk += phrase;
        }
        setInterimText(interimChunk);
        if (finalChunk.trim()) handleAppendSpoken(finalChunk, voiceTarget);
      };
      rec.onerror = (evt) => {
        setVoiceError(friendlySpeechError(evt.error));
        stopVoiceCapture();
      };
      rec.onend = () => {
        stopVoiceCapture();
      };
      recognitionRef.current = rec;
      rec.start();
    } catch {
      setVoiceError('Could not start microphone capture. Check browser permissions or use the presets below.');
      stopVoiceCapture();
    }
  };

  const applyPreset = (p: (typeof VOICE_PRESETS)['en'][number]) => {
    setChiefComplaint(p.complaint);
    setSymptoms(p.symptoms);
    setDuration(p.duration);
    setFeeling(p.feeling);
    setLiveVoiceUsed(false);
    setVoiceError('');
  };

  const handleIntakeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chiefComplaint.trim()) return;
    stopVoiceCapture();
    submitPatientIntake(activePatient.id, {
      chiefComplaint: chiefComplaint.trim(),
      symptoms: symptoms.trim(),
      duration: duration.trim() || 'Not specified',
      feeling: feeling.trim() || 'Stable',
      method: liveVoiceUsed ? 'Voice (Live)' : 'Voice (Simulated)',
    });
    setChiefComplaint('');
    setSymptoms('');
    setDuration('');
    setFeeling('');
    setLiveVoiceUsed(false);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const previewText = await readUploadedFilePreview(file);
    uploadMockReport(activePatient.id, file.name, 'Uploaded Report', previewText);
    e.target.value = '';
  };

  const handleAddDoseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMedLabel.trim()) return;
    addAdherenceDose(activePatient.id, {
      label: newMedLabel.trim(),
      schedule: `${newMedSlot} · ${newMedTime}`,
      timeOfDay: newMedSlot,
      mealTiming: newMedMeal,
      pillsRemaining: Math.max(0, Number(newMedStock) || 0),
      refillThreshold: 7,
      dosageNote: newMedNote.trim() || 'Follow prescribed label instructions',
    });
    setNewMedLabel('');
    setNewMedNote('');
    setShowAddDose(false);
  };

  const soapApproved = soapNotes[activePatient.id]?.status === 'Approved';
  const myAppointments = appointments.filter((a) => a.patientId === activePatient.id);
  const myReminders = reminders.filter((r) => r.patientId === activePatient.id);
  const consent = consents[activePatient.id];
  const myDocs = documents.filter((d) => d.patientId === activePatient.id);

  // Medicine Tracker Metrics
  const checklist = activePatient.adherenceChecklist;
  const takenCount = checklist.filter((i) => i.taken || i.status === 'Taken').length;
  const skippedCount = checklist.filter((i) => i.status === 'Skipped').length;
  const snoozedCount = checklist.filter((i) => i.status === 'Snoozed').length;
  const pendingCount = checklist.length - takenCount - skippedCount - snoozedCount;
  const adherencePct = checklist.length ? Math.round((takenCount / checklist.length) * 100) : 0;
  const lowStockItems = checklist.filter(
    (i) => typeof i.pillsRemaining === 'number' && i.pillsRemaining <= (i.refillThreshold ?? 7)
  );
  const weeklyAvg = activePatient.adherenceSeries.length
    ? Math.round(
        activePatient.adherenceSeries.reduce((s, d) => s + d.percent, 0) /
          activePatient.adherenceSeries.length
      )
    : 0;
  const streakDays = useMemo(() => {
    let count = 0;
    for (let i = activePatient.adherenceSeries.length - 1; i >= 0; i--) {
      if (activePatient.adherenceSeries[i].percent >= 75) count++;
      else break;
    }
    return count;
  }, [activePatient.adherenceSeries]);

  const filteredChecklist = checklist.filter((item) => {
    const effStatus = item.status ?? (item.taken ? 'Taken' : 'Pending');
    return doseFilter === 'All' || effStatus === doseFilter;
  });

  const groupedSlots: Array<{ slot: TimeSlot; icon: React.FC<{ className?: string }>; tint: string; items: AdherenceDose[] }> = (
    [
      { slot: 'Morning', icon: Sunrise, tint: 'text-amber-600 bg-amber-50 border-amber-200' },
      { slot: 'Afternoon', icon: Sun, tint: 'text-teal-700 bg-teal-50 border-teal-200' },
      { slot: 'Evening', icon: Sunset, tint: 'text-rose-600 bg-rose-50 border-rose-200' },
      { slot: 'Night', icon: Moon, tint: 'text-navy-800 bg-slate-100 border-slate-200' },
    ] as const
  )
    .map((g) => ({
      ...g,
      items: filteredChecklist.filter((i) => inferSlot(i.schedule, i.timeOfDay) === g.slot),
    }))
    .filter((g) => g.items.length > 0);

  // SVG Adherence Ring math
  const ringR = 46;
  const ringCirc = 2 * Math.PI * ringR;
  const ringOffset = ringCirc - (adherencePct / 100) * ringCirc;

  const filteredMemories = useMemo(() => {
    const list = timeline.filter((evt) => evt.patientId === activePatient.id);
    if (!memoryQuery.trim()) return list;
    const q = memoryQuery.toLowerCase();
    return list.filter(
      (evt) =>
        evt.title.toLowerCase().includes(q) ||
        evt.summary.toLowerCase().includes(q) ||
        evt.type.toLowerCase().includes(q)
    );
  }, [timeline, activePatient.id, memoryQuery]);

  const readScheduleAloud = () => {
    const lines = checklist.map((i) => {
      const st = i.status ?? (i.taken ? 'Taken' : 'Pending');
      return `${i.label}, ${i.schedule}, ${st}.`;
    });
    const text =
      lines.length > 0
        ? `Today's medicine schedule for ${activePatient.name}. ${takenCount} of ${checklist.length} doses taken. ${lines.join(' ')}`
        : 'No medicines scheduled today.';
    handleSpeak(text, 'schedule');
  };

  const tabs: Array<{ id: PortalTab; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'overview', label: t.tabs.overview, icon: Calendar },
    { id: 'intake', label: t.tabs.intake, icon: Mic },
    { id: 'consent', label: t.tabs.consent, icon: ShieldCheck },
    { id: 'memories', label: t.tabs.memories, icon: Search },
    { id: 'reports', label: t.tabs.reports, icon: Upload },
    { id: 'adherence', label: t.tabs.adherence, icon: Pill },
  ];

  const langOptions: Array<{ code: LanguageCode; label: string }> = [
    { code: 'en', label: 'English' },
    { code: 'hi', label: 'हिन्दी' },
    { code: 'mr', label: 'मराठी' },
  ];

  return (
    <div className="space-y-5">
      {/* Header with multilingual switcher */}
      <div className="tc-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-600 text-sm font-bold text-white tc-icon-3d">
            {activePatient.avatarInitials}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
                {t.portalTitle}
              </h1>
              <StatusBadge label={activePatient.mrn} tone="teal" />
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              {t.welcome}, <strong>{activePatient.name}</strong> · {t.portalSubtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setElderMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all ${
              elderMode
                ? 'border-emerald-500 bg-emerald-600 text-white shadow-sm'
                : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300'
            }`}
            title="Switch to high-contrast voice-first layout for elders"
          >
            <Volume2 className="h-4 w-4" />
            {elderMode ? 'Elder Voice Mode: ON' : 'Elder Voice Mode'}
          </button>

          <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50/80 p-1.5">
          <Languages className="h-4 w-4 text-teal-700 ml-1" />
          <span className="hidden sm:inline text-xs font-semibold text-teal-900 mr-1">
            {t.languageLabel}:
          </span>
          {langOptions.map((opt) => (
            <button
              key={opt.code}
              onClick={() => {
                stopVoiceCapture();
                stopSpeaking();
                setIsSpeaking(false);
                setLanguage(opt.code);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                language === opt.code
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'text-teal-900 hover:bg-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        </div>
      </div>

      {/* Voice-First Elder-Friendly Quick Bar */}
      {elderMode && (
        <div className="tc-navy-card rounded-2xl p-5 text-white space-y-3 tc-fade-up">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                Voice-First Mode · {language === 'mr' ? 'मराठी' : language === 'hi' ? 'हिन्दी' : 'English'}
              </p>
              <h2 className="text-lg sm:text-xl font-extrabold">
                {language === 'mr'
                  ? 'बोलून सांगा — टायपिंगची गरज नाही'
                  : language === 'hi'
                  ? 'बोलकर बताएं — टाइपिंग की ज़रूरत नहीं'
                  : 'Speak Easily — No Typing Needed'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setElderMode(false)}
              className="rounded-xl border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20"
            >
              Standard View
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('intake')}
              className="rounded-2xl bg-white px-4 py-4 text-left text-navy-900 shadow-lg hover:bg-teal-50 transition-all flex items-center gap-3"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white">
                <Mic className="h-6 w-6" />
              </span>
              <span>
                <span className="block text-base font-extrabold">
                  {language === 'mr' ? 'आवाजात तक्रार सांगा' : language === 'hi' ? 'लक्षण बोलकर बताएं' : 'Speak Symptoms'}
                </span>
                <span className="text-xs text-slate-500">One-tap voice intake</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('adherence');
                readScheduleAloud();
              }}
              className="rounded-2xl bg-white px-4 py-4 text-left text-navy-900 shadow-lg hover:bg-emerald-50 transition-all flex items-center gap-3"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <Volume2 className="h-6 w-6" />
              </span>
              <span>
                <span className="block text-base font-extrabold">
                  {language === 'mr' ? 'औषधांचे वेळापत्रक ऐका' : language === 'hi' ? 'दवाइयों का समय सुनें' : 'Hear Today’s Pills'}
                </span>
                <span className="text-xs text-slate-500">Read aloud in your language</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setOcrOpen(true)}
              className="rounded-2xl bg-white px-4 py-4 text-left text-navy-900 shadow-lg hover:bg-amber-50 transition-all flex items-center gap-3"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
                <FileScan className="h-6 w-6" />
              </span>
              <span>
                <span className="block text-base font-extrabold">
                  {language === 'mr' ? 'जुना रिपोर्ट स्कॅन करा' : language === 'hi' ? 'पुरानी रिपोर्ट स्कैन करें' : 'Scan Old Report'}
                </span>
                <span className="text-xs text-slate-500">OCR reads printed/written slips</span>
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                isActive
                  ? 'border-teal-700 bg-teal-700 text-white shadow-sm'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300 hover:bg-teal-50/60'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
              {tab.id === 'adherence' && lowStockItems.length > 0 && (
                <span className="ml-0.5 rounded-full bg-amber-400 px-1.5 py-0 text-[10px] font-bold text-amber-950">
                  {lowStockItems.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Overview & Care Plan */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7 space-y-5">
            <div className="tc-card p-5 space-y-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Calendar className="h-4 w-4 text-teal-600" />
                {t.upcomingAppointments}
              </h2>
              <div className="space-y-2.5">
                {myAppointments.length === 0 ? (
                  <p className="text-xs text-slate-500">{t.noAppointments}</p>
                ) : (
                  myAppointments.map((apt) => {
                    const confirmed = confirmedAppointmentIds.includes(apt.id);
                    return (
                      <div
                        key={apt.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                      >
                        <div>
                          <p className="text-sm font-bold text-slate-900">{apt.type}</p>
                          <p className="text-xs text-slate-600">
                            {apt.date} · {apt.time} · {apt.clinician} ({apt.room})
                          </p>
                        </div>
                        {confirmed ? (
                          <StatusBadge label={t.confirmed} tone="green" dot />
                        ) : (
                          <button
                            onClick={() => confirmAppointmentByPatient(apt.id)}
                            className="tc-btn-primary py-1.5 text-xs"
                          >
                            {t.confirmAppointment}
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Care Instructions with Read Aloud TTS */}
            <div className="tc-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="h-4 w-4 text-teal-600" />
                  {t.careInstructionsTitle}
                </h2>
                <div className="flex items-center gap-2">
                  {ttsAvailable && activePatient.careInstructions.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        handleSpeak(
                          activePatient.careInstructions.map((c) => `${c.title}. ${c.detail}`).join(' '),
                          'care'
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100"
                    >
                      {isSpeaking && speakingTag === 'care' ? (
                        <>
                          <VolumeX className="h-3.5 w-3.5" /> Stop
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5" /> Listen
                        </>
                      )}
                    </button>
                  )}
                  <StatusBadge
                    label={soapApproved ? t.careApprovedBadge : t.carePendingBadge}
                    tone={soapApproved ? 'green' : 'amber'}
                    dot
                  />
                </div>
              </div>
              <div className="space-y-2.5">
                {activePatient.careInstructions.map((ci) => {
                  const unlocked = !ci.requiresSoapApproval || soapApproved;
                  return (
                    <div
                      key={ci.id}
                      className={`rounded-xl border p-3.5 ${
                        unlocked ? 'border-emerald-200 bg-emerald-50/50' : 'border-amber-200 bg-amber-50/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-slate-900">{ci.title}</p>
                        <StatusBadge
                          label={unlocked ? t.careApprovedBadge : t.carePendingBadge}
                          tone={unlocked ? 'green' : 'amber'}
                        />
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-700">{ci.detail}</p>
                      <p className="mt-1.5 text-[11px] text-slate-500">
                        {ci.approvedBy} · {unlocked && ci.requiresSoapApproval ? 'Approved Today' : ci.approvedAt}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right column: Reminders + quick adherence */}
          <div className="xl:col-span-5 space-y-5">
            <div className="tc-card p-5 space-y-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <BellRing className="h-4 w-4 text-amber-600" />
                {t.remindersTitle}
              </h2>
              <div className="space-y-2.5">
                {consent && !consent.reminderConsent && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    {t.reminderConsentOff}
                  </div>
                )}
                {myReminders.map((r) => (
                  <div key={r.id} className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-900">{r.title}</p>
                        <p className="text-[11px] text-slate-500">{r.category} · {r.scheduledFor}</p>
                      </div>
                      <StatusBadge
                        label={r.doctorApproved ? t.careApprovedBadge : t.awaitingDoctor}
                        tone={r.doctorApproved ? 'green' : 'amber'}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-slate-500">{r.channel}</span>
                      {r.patientConfirmed ? (
                        <StatusBadge label={t.reminderConfirmed} tone="teal" dot />
                      ) : (
                        <button
                          onClick={() => patientConfirmReminder(r.id)}
                          className="tc-btn-secondary py-1 text-xs border-teal-300 text-teal-800 hover:bg-teal-50"
                        >
                          {t.confirmReminder}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="tc-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">{t.todayProgress}</h3>
                <span className="text-xl font-extrabold text-teal-700">{adherencePct}%</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-teal-500 transition-all duration-500"
                  style={{ width: `${adherencePct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>{takenCount} of {checklist.length} doses taken</span>
                <button
                  onClick={() => setActiveTab('adherence')}
                  className="font-semibold text-teal-700 hover:underline"
                >
                  {t.viewTracker} →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: UPGRADED VOICE-BASED INTAKE */}
      {activeTab === 'intake' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleIntakeSubmit} className="lg:col-span-7 tc-card p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <Mic className="h-5 w-5 text-teal-600" />
                  Smart Voice Intake
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Live microphone dictation ({language === 'en' ? 'en-IN' : language === 'hi' ? 'hi-IN' : 'mr-IN'}) with real-time waveform, auto-duration detection &amp; read-back.
                </p>
              </div>
              <StatusBadge
                label={speechAvailable ? 'Live Mic Ready' : 'Preset Mode'}
                tone={speechAvailable ? 'green' : 'amber'}
                dot
              />
            </div>

            {/* Upgraded Voice Studio Deck */}
            <div className="rounded-2xl tc-navy-card p-5 text-white space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleToggleVoiceCapture}
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl text-white transition-all tc-icon-3d ${
                      voiceActive
                        ? 'bg-rose-600 animate-pulse shadow-[0_0_24px_rgba(196,83,91,0.65)]'
                        : 'bg-teal-500 hover:bg-teal-400'
                    }`}
                    title={voiceActive ? 'Stop listening' : 'Start live voice dictation'}
                  >
                    {voiceActive ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                  </button>
                  <div>
                    <p className="text-sm font-bold">
                      {voiceActive ? 'Listening live...' : 'Tap mic to start speaking'}
                    </p>
                    <p className="text-[11px] text-teal-100/80">
                      Dictating into: <strong className="text-white">{voiceTarget === 'chiefComplaint' ? t.chiefComplaint : voiceTarget === 'symptoms' ? t.symptoms : t.feeling}</strong>
                    </p>
                  </div>
                </div>

                {/* Target Field Selector */}
                <div className="flex rounded-xl bg-white/10 p-1 text-[11px] font-semibold">
                  {(
                    [
                      { id: 'chiefComplaint', label: 'Complaint' },
                      { id: 'symptoms', label: 'Symptoms' },
                      { id: 'feeling', label: 'Feeling' },
                    ] as const
                  ).map((tgt) => (
                    <button
                      key={tgt.id}
                      type="button"
                      onClick={() => setVoiceTarget(tgt.id)}
                      className={`rounded-lg px-2.5 py-1 transition-all ${
                        voiceTarget === tgt.id
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-teal-50/80 hover:text-white'
                      }`}
                    >
                      {tgt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Audio Level Bars */}
              <div className="flex h-12 items-center justify-center gap-1.5 rounded-xl bg-black/20 px-4">
                {micLevels.map((lvl, idx) => (
                  <span
                    key={idx}
                    style={{ height: `${Math.round(lvl * 100)}%` }}
                    className={`w-1.5 rounded-full transition-all duration-75 ${
                      voiceActive ? 'bg-teal-300 shadow-[0_0_8px_rgba(136,201,193,0.7)]' : 'bg-white/25'
                    }`}
                  />
                ))}
              </div>

              {/* Live Interim Preview */}
              {interimText && (
                <div className="rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-xs italic text-teal-50">
                  “{interimText}...”
                </div>
              )}

              {/* Voice Controls Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-teal-300" />
                  <span className="text-[11px] text-teal-100/80 mr-1">Quick fill:</span>
                  {VOICE_PRESETS[language].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => applyPreset(preset)}
                      className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-white/20 transition-colors"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {ttsAvailable && (chiefComplaint || symptoms) && (
                  <button
                    type="button"
                    onClick={() =>
                      handleSpeak(
                        `${t.chiefComplaint}: ${chiefComplaint}. ${symptoms ? `${t.symptoms}: ${symptoms}.` : ''} ${duration ? `${t.duration}: ${duration}.` : ''}`,
                        'intake'
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 border border-white/25 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/25"
                  >
                    {isSpeaking && speakingTag === 'intake' ? (
                      <>
                        <VolumeX className="h-3.5 w-3.5" /> Stop
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" /> Read Back
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {voiceError && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                <span>{voiceError}</span>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-700">{t.chiefComplaint}</label>
                <input
                  value={chiefComplaint}
                  onChange={(e) => setChiefComplaint(e.target.value)}
                  placeholder="Speak or type your main concern..."
                  className="tc-input mt-1"
                  required
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">{t.symptoms}</label>
                <textarea
                  value={symptoms}
                  onChange={(e) => setSymptoms(e.target.value)}
                  rows={2}
                  placeholder="Any additional symptoms, triggers, or medicine questions..."
                  className="tc-input mt-1"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700">{t.duration}</label>
                  <input value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="Auto-detected or e.g. 5 days" className="tc-input mt-1" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">{t.feeling}</label>
                  <input value={feeling} onChange={(e) => setFeeling(e.target.value)} placeholder="Overall comfort & sleep" className="tc-input mt-1" />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button type="submit" className="tc-btn-primary">
                <CheckCircle2 className="h-4 w-4" />
                {t.submitIntake}
              </button>
              <button
                type="button"
                onClick={() => {
                  setChiefComplaint('');
                  setSymptoms('');
                  setDuration('');
                  setFeeling('');
                }}
                className="tc-btn-secondary text-xs"
              >
                Clear
              </button>
            </div>
          </form>

          <div className="lg:col-span-5 tc-card p-5 space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
              {t.intakeHistoryTitle}
            </h3>
            {activePatient.intakeSubmissions.length === 0 ? (
              <p className="text-xs text-slate-500">{t.noIntakeYet}</p>
            ) : (
              <div className="space-y-2.5">
                {activePatient.intakeSubmissions.map((item) => (
                  <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{item.date}</span>
                      <div className="flex items-center gap-1.5">
                        {ttsAvailable && (
                          <button
                            type="button"
                            onClick={() => handleSpeak(`${item.chiefComplaint}. ${item.symptoms}`, item.id)}
                            className="rounded-md p-1 text-teal-700 hover:bg-teal-100"
                            title="Play aloud"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <StatusBadge label={item.method} tone={item.method === 'Voice (Live)' ? 'green' : 'teal'} />
                      </div>
                    </div>
                    <p className="font-semibold text-slate-800">{item.chiefComplaint}</p>
                    <p className="text-slate-600">{item.symptoms}</p>
                    <p className="text-slate-500">Duration: {item.duration} · {item.feeling}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Consent Management */}
      {activeTab === 'consent' && consent && (
        <div className="tc-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">{t.consentTitle}</h2>
              <p className="text-xs text-slate-600">{t.consentDesc}</p>
            </div>
            <span className="text-xs text-slate-500">{t.consentUpdated}: {consent.updatedAt}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(
              [
                { key: 'recordingConsent', title: t.consentItems.recording, desc: t.consentItems.recordingDesc },
                { key: 'aiSummaryConsent', title: t.consentItems.summary, desc: t.consentItems.summaryDesc },
                { key: 'reminderConsent', title: t.consentItems.reminders, desc: t.consentItems.remindersDesc },
                { key: 'crossDocSafetyConsent', title: t.consentItems.safety, desc: t.consentItems.safetyDesc },
              ] as const
            ).map((item) => {
              const on = consent[item.key];
              return (
                <div
                  key={item.key}
                  className={`rounded-xl border p-4 flex items-start justify-between gap-4 ${
                    on ? 'border-emerald-200 bg-emerald-50/50' : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">{item.title}</p>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    onClick={() => toggleConsent(activePatient.id, item.key)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                      on ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        on ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: Searchable Health Memories */}
      {activeTab === 'memories' && (
        <div className="tc-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900">{t.memoriesTitle}</h2>
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
              <input
                value={memoryQuery}
                onChange={(e) => setMemoryQuery(e.target.value)}
                placeholder={t.memoriesSearch}
                className="tc-input pl-9"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredMemories.length === 0 ? (
              <p className="text-xs text-slate-500 col-span-2">{t.noMemories}</p>
            ) : (
              filteredMemories.map((evt) => (
                <div key={evt.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700">{evt.date} · {evt.time}</span>
                    <StatusBadge label={evt.type} tone={evt.type === 'alert' ? 'rose' : 'teal'} />
                  </div>
                  <p className="text-sm font-bold text-slate-900">{evt.title}</p>
                  <p className="text-xs text-slate-600">{evt.summary}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 5: Upload Reports */}
      {activeTab === 'reports' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 tc-card p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">{t.uploadTitle}</h2>
            <p className="text-xs text-slate-600">{t.uploadDesc}</p>
            <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileChange} />
            <div className="rounded-2xl border-2 border-dashed border-teal-200 bg-teal-50/40 p-6 text-center space-y-3">
              <Upload className="h-8 w-8 text-teal-600 mx-auto" />
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="tc-btn-primary"
                >
                  {t.uploadButton}
                </button>
                <button
                  type="button"
                  onClick={() => setOcrOpen(true)}
                  className="tc-btn-secondary border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 text-xs"
                >
                  <FileScan className="h-3.5 w-3.5 text-amber-700" />
                  Open Smart OCR + VLM Scanner
                </button>
                <button
                  onClick={() =>
                    uploadMockReport(
                      activePatient.id,
                      'Urine Microalbumin Panel (Sample Upload)',
                      'Lab Report',
                      'Key finding: Urine microalbumin/creatinine ratio 24 mg/g (Normal <30 mg/g). Uploaded from Patient Portal.'
                    )
                  }
                  className="tc-btn-secondary text-xs"
                >
                  {t.uploadDemoSample}
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 tc-card p-6 space-y-4">
            {sentVisitPdfs.length > 0 && (
              <div className="space-y-2.5 pb-4 border-b border-slate-200">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-teal-600" />
                  Doctor-Approved Visit Insights PDFs ({sentVisitPdfs.length})
                </h3>
                <div className="space-y-2">
                  {sentVisitPdfs.map((rec) => (
                    <div
                      key={rec.id}
                      className="rounded-xl border border-teal-200 bg-teal-50/50 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{rec.title}</p>
                        <p className="text-[11px] text-slate-600">
                          Approved by {rec.reviewedBy ?? activePatient.primaryPhysician} · Sent {rec.sentAt} · {rec.deliveryChannel}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setViewingVisitPdf(rec)}
                          className="tc-btn-secondary py-1.5 px-3 text-xs"
                        >
                          Preview PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const fn = downloadClinicVisitPdf(
                              rec,
                              activePatient,
                              rec.reviewedBy ?? activePatient.primaryPhysician
                            );
                            showToast(`Downloaded ${fn}`, 'success');
                          }}
                          className="tc-btn-primary py-1.5 px-3 text-xs"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <h3 className="text-base font-bold text-slate-900">{t.yourDocuments} ({myDocs.length})</h3>
            <div className="space-y-2.5">
              {myDocs.map((d) => (
                <button
                  key={d.id}
                  onClick={() =>
                    openSourceViewer({
                      sourceId: d.id,
                      label: `[${d.type}, p.1]`,
                      pageOrTime: d.fullText[0]?.pageOrTime ?? 'p.1',
                      highlightSnippet: d.fullText[0]?.highlightTokens?.[0] ?? '',
                    })
                  }
                  className="w-full flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 text-left hover:border-teal-300 hover:bg-teal-50/40 transition-colors"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">{d.title}</p>
                    <p className="text-xs text-slate-500">{d.date} · {d.facility}</p>
                  </div>
                  <StatusBadge label={d.type} tone="slate" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: UPGRADED MEDICINE TRACKER */}
      {activeTab === 'adherence' && (
        <div className="space-y-5">
          {/* Quick launch banner to the full Adherence & Caregiver Hub */}
          <div className="tc-navy-card rounded-2xl px-5 py-3.5 text-white flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-sm font-bold">Want Smart Snooze Alerts, Caregiver Sync, Refill Cost &amp; 28-Day Heatmap?</p>
              <p className="text-xs text-teal-100/90">Open the dedicated Medicine &amp; Adherence Hub — synced live with this schedule.</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/adherence')}
              className="rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-navy-900 shadow-md hover:bg-teal-50 transition-all"
            >
              Open Full Hub →
            </button>
          </div>

          {/* Summary Banner with SVG Progress Ring */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-7 tc-card p-6 flex flex-wrap items-center justify-between gap-6">
              <div className="flex items-center gap-5">
                <div className="relative h-28 w-28 shrink-0">
                  <svg className="h-28 w-28 -rotate-90" viewBox="0 0 112 112">
                    <circle cx="56" cy="56" r={ringR} stroke="#EBF1F0" strokeWidth="10" fill="none" />
                    <circle
                      cx="56"
                      cy="56"
                      r={ringR}
                      stroke={adherencePct >= 75 ? '#16794C' : adherencePct >= 40 ? '#0F6D64' : '#B8710B'}
                      strokeWidth="10"
                      strokeLinecap="round"
                      fill="none"
                      strokeDasharray={ringCirc}
                      strokeDashoffset={ringOffset}
                      className="transition-all duration-500"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-extrabold text-slate-900">{adherencePct}%</span>
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Today</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <h2 className="text-lg font-extrabold text-slate-900">{t.adherenceTitle}</h2>
                  <p className="text-xs text-slate-600 max-w-sm">
                    Track doses by time of day, monitor remaining pill stock, snooze reminders, or listen to your schedule aloud.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <StatusBadge label={`${takenCount} Taken`} tone="green" dot />
                    <StatusBadge label={`${pendingCount} Pending`} tone="teal" dot />
                    {snoozedCount > 0 && <StatusBadge label={`${snoozedCount} Snoozed`} tone="amber" dot />}
                    {skippedCount > 0 && <StatusBadge label={`${skippedCount} Skipped`} tone="rose" dot />}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-center w-full sm:w-auto">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Streak</p>
                  <p className="text-xl font-extrabold text-emerald-900">{streakDays}d</p>
                </div>
                <div className="rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">7-Day Avg</p>
                  <p className="text-xl font-extrabold text-teal-900">{weeklyAvg}%</p>
                </div>
              </div>
            </div>

            {/* 7-Day Mini Adherence Chart */}
            <div className="xl:col-span-5 tc-card p-5 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Weekly Adherence Trend</h3>
                <div className="flex items-center gap-1.5">
                  {ttsAvailable && (
                    <button
                      type="button"
                      onClick={readScheduleAloud}
                      className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100"
                    >
                      {isSpeaking && speakingTag === 'schedule' ? (
                        <>
                          <VolumeX className="h-3.5 w-3.5" /> Stop
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5" /> Read Aloud
                        </>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowAddDose((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-500"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Dose
                  </button>
                </div>
              </div>
              <div className="h-32 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={activePatient.adherenceSeries} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DCE4E2" vertical={false} />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#4D6366' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#4D6366' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: 10, borderColor: '#C0CECB', fontSize: 12 }} />
                    <Bar dataKey="percent" name="Adherence %" fill="#0F6D64" radius={[6, 6, 0, 0]} maxBarSize={26} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Low-Stock Refill Alert */}
          {lowStockItems.length > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/90 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-amber-900">
                    Low Medicine Stock Detected ({lowStockItems.length} schedule{lowStockItems.length > 1 ? 's' : ''})
                  </p>
                  <p className="text-xs text-amber-800">
                    {lowStockItems[0].label} has only <strong>{lowStockItems[0].pillsRemaining} tablet(s)</strong> left. Request a prescription renewal before running out.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => requestRefillReminder(activePatient.id, lowStockItems[0].label)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-amber-500"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Request Refill
              </button>
            </div>
          )}

          {/* Add Custom Dose Form */}
          {showAddDose && (
            <form onSubmit={handleAddDoseSubmit} className="tc-card p-5 border-teal-200 bg-teal-50/40 space-y-3 tc-fade-up">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Add Medicine to Daily Schedule</h3>
                <button type="button" aria-label="Close add medicine form" onClick={() => setShowAddDose(false)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-white">
                  <X className="h-4 w-4 text-slate-600" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                <div className="lg:col-span-2">
                  <label className="text-[11px] font-semibold text-slate-700">Medicine &amp; Strength</label>
                  <input value={newMedLabel} onChange={(e) => setNewMedLabel(e.target.value)} placeholder="e.g., Vitamin D3 1000 IU" className="tc-input mt-1 text-xs" required />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-700">Time of Day</label>
                  <select value={newMedSlot} onChange={(e) => setNewMedSlot(e.target.value as TimeSlot)} className="tc-input mt-1 text-xs">
                    <option value="Morning">Morning</option>
                    <option value="Afternoon">Afternoon</option>
                    <option value="Evening">Evening</option>
                    <option value="Night">Night</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-700">Clock Time</label>
                  <input value={newMedTime} onChange={(e) => setNewMedTime(e.target.value)} className="tc-input mt-1 text-xs" />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-700">Meal Timing</label>
                  <select value={newMedMeal} onChange={(e) => setNewMedMeal(e.target.value as MealTiming)} className="tc-input mt-1 text-xs">
                    <option value="Before Meal">Before Meal</option>
                    <option value="After Meal">After Meal</option>
                    <option value="With Food">With Food</option>
                    <option value="Empty Stomach">Empty Stomach</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-700">Pills in Stock</label>
                  <input value={newMedStock} onChange={(e) => setNewMedStock(e.target.value)} type="number" min={0} className="tc-input mt-1 text-xs" />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <input
                  value={newMedNote}
                  onChange={(e) => setNewMedNote(e.target.value)}
                  placeholder="Optional note (e.g., take with warm water)"
                  className="tc-input text-xs flex-1 min-w-[200px]"
                />
                <button type="submit" className="tc-btn-primary py-2 text-xs">
                  Save to Schedule
                </button>
              </div>
            </form>
          )}

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(['All', 'Pending', 'Taken', 'Snoozed', 'Skipped'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setDoseFilter(f)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    doseFilter === f
                      ? 'bg-teal-700 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            <span className="text-xs text-slate-500">
              Showing {filteredChecklist.length} of {checklist.length} scheduled doses
            </span>
          </div>

          {/* Time-of-Day Grouped Cards */}
          {groupedSlots.length === 0 ? (
            <div className="tc-card p-8 text-center text-sm text-slate-500">
              No scheduled doses match the “{doseFilter}” filter.
            </div>
          ) : (
            <div className="space-y-4">
              {groupedSlots.map(({ slot, icon: SlotIcon, tint, items }) => (
                <div key={slot} className="space-y-2.5">
                  <div className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold ${tint}`}>
                    <SlotIcon className="h-3.5 w-3.5" />
                    {slot} ({items.length})
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {items.map((item) => {
                      const effStatus = item.status ?? (item.taken ? 'Taken' : 'Pending');
                      const lowStock =
                        typeof item.pillsRemaining === 'number' &&
                        item.pillsRemaining <= (item.refillThreshold ?? 7);
                      const stockPct =
                        typeof item.pillsRemaining === 'number'
                          ? Math.min(100, Math.round((item.pillsRemaining / 30) * 100))
                          : 0;

                      return (
                        <div
                          key={item.id}
                          className={`tc-card p-4 space-y-3 border ${
                            effStatus === 'Taken'
                              ? 'border-emerald-200 bg-emerald-50/40'
                              : effStatus === 'Skipped'
                              ? 'border-rose-200 bg-rose-50/40'
                              : effStatus === 'Snoozed'
                              ? 'border-amber-200 bg-amber-50/40'
                              : 'border-slate-200'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-sm font-bold text-slate-900">{item.label}</p>
                                {item.mealTiming && (
                                  <span className="rounded-md bg-white border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                    {item.mealTiming}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {item.schedule}
                                {item.takenAt && <span className="text-emerald-700 font-medium">· {item.takenAt}</span>}
                              </p>
                              {item.dosageNote && (
                                <p className="text-[11px] text-slate-600 mt-1">{item.dosageNote}</p>
                              )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <StatusBadge
                                label={effStatus}
                                tone={
                                  effStatus === 'Taken'
                                    ? 'green'
                                    : effStatus === 'Skipped'
                                    ? 'rose'
                                    : effStatus === 'Snoozed'
                                    ? 'amber'
                                    : 'slate'
                                }
                                dot
                              />
                              <button
                                type="button"
                                onClick={() => removeAdherenceDose(activePatient.id, item.id)}
                                className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                                title="Remove dose"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Pill Stock Bar */}
                          {typeof item.pillsRemaining === 'number' && (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className={lowStock ? 'font-bold text-amber-800' : 'text-slate-500'}>
                                  {item.pillsRemaining} tablet(s) remaining{lowStock ? ' — Low Stock' : ''}
                                </span>
                                {lowStock && (
                                  <button
                                    type="button"
                                    onClick={() => requestRefillReminder(activePatient.id, item.label)}
                                    className="font-semibold text-amber-800 underline hover:text-amber-950"
                                  >
                                    Request Refill
                                  </button>
                                )}
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${lowStock ? 'bg-amber-500' : 'bg-teal-500'}`}
                                  style={{ width: `${stockPct}%` }}
                                />
                              </div>
                            </div>
                          )}

                          {/* Action Buttons */}
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            {effStatus !== 'Taken' ? (
                              <button
                                type="button"
                                onClick={() => setAdherenceDoseStatus(activePatient.id, item.id, 'Taken')}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors"
                              >
                                <Check className="h-3.5 w-3.5" /> {t.markTaken}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setAdherenceDoseStatus(activePatient.id, item.id, 'Pending')}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                              >
                                <RotateCcw className="h-3 w-3" /> Undo
                              </button>
                            )}
                            {effStatus !== 'Snoozed' && effStatus !== 'Taken' && (
                              <button
                                type="button"
                                onClick={() => setAdherenceDoseStatus(activePatient.id, item.id, 'Snoozed')}
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                              >
                                <Clock className="h-3 w-3" /> Snooze
                              </button>
                            )}
                            {effStatus !== 'Skipped' && effStatus !== 'Taken' && (
                              <button
                                type="button"
                                onClick={() => setAdherenceDoseStatus(activePatient.id, item.id, 'Skipped')}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
                              >
                                <X className="h-3 w-3" /> Skip
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <OcrScannerModal open={ocrOpen} onClose={() => setOcrOpen(false)} />
      <ClinicVisitPdfModal
        open={Boolean(viewingVisitPdf)}
        onClose={() => setViewingVisitPdf(null)}
        report={viewingVisitPdf}
        patient={activePatient}
      />
    </div>
  );
};
