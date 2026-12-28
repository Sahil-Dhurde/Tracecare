import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  Languages,
  Loader2,
  Mic,
  Sparkles,
  Square,
  Stethoscope,
  Upload,
  X,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import {
  Appointment,
  AppointmentReport,
  DoctorCategory,
  DoctorProfile,
  LanguageCode,
} from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { CitationBadge } from '../components/CitationBadge';
import { AppointmentReportModal } from '../components/AppointmentReportModal';
import {
  analyzeAppointmentWithAI,
  categorizeDoctorsLocal,
  categorizeDoctorsWithAI,
  DOCTOR_CATEGORIES,
  DoctorCategorizationResult,
} from '../utils/appointmentTriage';
import {
  createSpeechRecognition,
  extractDurationHint,
  friendlySpeechError,
  isSpeechRecognitionSupported,
  SpeechRecognitionLike,
  startMicLevelMonitor,
} from '../utils/speech';
import { readUploadedFilePreview } from '../utils/filePreview';
import { BackendHealth, fetchBackendHealth } from '../utils/apiClient';

const EMPTY_LEVELS = Array.from({ length: 16 }, () => 0.14);

const QUICK_INPUTS: Array<{ label: string; text: string; duration: string }> = [
  {
    label: 'Diabetes / Toe Tingling (Allopathy)',
    text: 'Mild tingling in my toes at night and morning fatigue; need allopathy doctor to verify my Metformin dose after discharge.',
    duration: '5 days',
  },
  {
    label: 'Acidity & Joint Pain (Ayurvedic)',
    text: 'Looking for an Ayurvedic doctor for recurring acidity, bloating after meals, and mild knee stiffness.',
    duration: '3 weeks',
  },
  {
    label: 'Sinus Allergy & Migraine (Homeopathy)',
    text: 'Want homeopathy consultation for recurring morning sneezing, sinus headache, and mild skin allergy.',
    duration: '2 months',
  },
  {
    label: 'Lower Back Pain (Physiotherapy)',
    text: 'Persistent lower back pain and neck stiffness after long desk hours, looking for physiotherapy.',
    duration: '10 days',
  },
];

const CATEGORY_BADGE_COLORS: Record<DoctorCategory, string> = {
  Allopathy: 'bg-teal-50 text-teal-800 border-teal-200',
  Homeopathy: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Ayurvedic: 'bg-amber-50 text-amber-800 border-amber-200',
  Naturopathy: 'bg-lime-50 text-lime-800 border-lime-200',
  Physiotherapy: 'bg-slate-100 text-slate-800 border-slate-300',
};

type VoiceField = 'search' | 'complaint';

export const AppointmentBookingPage: React.FC = () => {
  const {
    activePatient,
    doctors,
    appointments,
    conflicts,
    documents,
    scannedReports,
    language,
    setLanguage,
    bookAppointment,
  } = useTraceCare();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [apiHealth, setApiHealth] = useState<BackendHealth | null>(null);

  // Step 1: Voice / text input
  const [searchInput, setSearchInput] = useState('');
  const [searchInputMethod, setSearchInputMethod] = useState<'Voice (Live)' | 'Text'>('Text');
  const [isCategorizing, setIsCategorizing] = useState(false);
  const [catResult, setCatResult] = useState<DoctorCategorizationResult>(() =>
    categorizeDoctorsLocal('', doctors)
  );
  const [categoryFilter, setCategoryFilter] = useState<DoctorCategory | 'All'>('All');

  // Step 3: Booking details
  const [selectedDoctor, setSelectedDoctor] = useState<DoctorProfile | null>(null);
  const [selectedDate, setSelectedDate] = useState('2026-12-20');
  const [selectedSlot, setSelectedSlot] = useState('');
  const [complaint, setComplaint] = useState('');
  const [complaintMethod, setComplaintMethod] = useState<'Voice (Live)' | 'Text'>('Text');
  const [duration, setDuration] = useState('');
  const [uploadedFile, setUploadedFile] = useState<{ name: string; excerpt: string } | null>(null);

  // Step 4: AI Triage & generated report preview
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [reportPreview, setReportPreview] = useState<AppointmentReport | null>(null);
  const [bookedAptModal, setBookedAptModal] = useState<Appointment | null>(null);

  // Voice capture
  const [voiceActiveField, setVoiceActiveField] = useState<VoiceField | null>(null);
  const [interimText, setInterimText] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [micLevels, setMicLevels] = useState<number[]>(EMPTY_LEVELS);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const stopMeterRef = useRef<(() => void) | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const speechAvailable = isSpeechRecognitionSupported();

  useEffect(() => {
    let active = true;
    fetchBackendHealth()
      .then((res) => {
        if (active) setApiHealth(res);
      })
      .catch(() => {
        if (active) setApiHealth(null);
      });
    return () => {
      active = false;
    };
  }, []);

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
    setVoiceActiveField(null);
    setInterimText('');
    setMicLevels(EMPTY_LEVELS);
  };

  useEffect(() => {
    return () => stopVoiceCapture();
  }, []);

  const startOrStopVoice = (field: VoiceField) => {
    setVoiceError('');
    if (voiceActiveField === field) {
      stopVoiceCapture();
      return;
    }
    stopVoiceCapture();

    if (!speechAvailable) {
      setVoiceError(
        'Live voice input is not supported in this browser (try Chrome or Edge). You can type or pick a quick example.'
      );
      return;
    }

    try {
      const rec = createSpeechRecognition(language);
      if (!rec) return;
      setVoiceActiveField(field);
      if (field === 'search') setSearchInputMethod('Voice (Live)');
      else setComplaintMethod('Voice (Live)');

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
        if (finalChunk.trim()) {
          const clean = finalChunk.trim();
          if (field === 'search') {
            setSearchInput((prev) => (prev ? `${prev} ${clean}` : clean));
          } else {
            setComplaint((prev) => (prev ? `${prev} ${clean}` : clean));
          }
          const hint = extractDurationHint(clean);
          if (hint && !duration.trim()) setDuration(hint);
        }
      };
      rec.onerror = (evt) => {
        setVoiceError(friendlySpeechError(evt.error));
        stopVoiceCapture();
      };
      rec.onend = () => stopVoiceCapture();
      recognitionRef.current = rec;
      rec.start();
    } catch {
      setVoiceError('Could not start microphone capture. Check permissions or type below.');
      stopVoiceCapture();
    }
  };

  const handleFindDoctors = async (overrideText?: string, overrideDuration?: string) => {
    stopVoiceCapture();
    const query = (overrideText ?? searchInput).trim();
    if (!query) return;
    if (overrideText) {
      setSearchInput(overrideText);
      setSearchInputMethod('Text');
    }
    if (overrideDuration && !duration.trim()) setDuration(overrideDuration);

    setIsCategorizing(true);
    try {
      const result = await categorizeDoctorsWithAI(query, language, doctors);
      setCatResult(result);
      setCategoryFilter(result.recommendedCategory);
      if (!complaint.trim() || overrideText) {
        setComplaint(query);
        setComplaintMethod(overrideText ? 'Text' : searchInputMethod);
      }
      const hint = extractDurationHint(query);
      if (hint && !duration.trim() && !overrideDuration) setDuration(hint);
      setStep(2);
    } finally {
      setIsCategorizing(false);
    }
  };

  const displayedDoctors = useMemo(() => {
    if (categoryFilter === 'All') return catResult.rankedDoctors;
    return catResult.rankedDoctors.filter((entry) => entry.doctor.category === categoryFilter);
  }, [catResult, categoryFilter]);

  const bookedSlotsForSelected = useMemo(() => {
    if (!selectedDoctor) return new Set<string>();
    return new Set(
      appointments
        .filter(
          (a) =>
            (a.doctorId === selectedDoctor.id || a.clinician === selectedDoctor.name) &&
            a.date === selectedDate &&
            a.status !== 'Completed'
        )
        .map((a) => a.time)
    );
  }, [appointments, selectedDoctor, selectedDate]);

  const handleSelectDoctor = (doc: DoctorProfile) => {
    setSelectedDoctor(doc);
    const taken = new Set(
      appointments
        .filter(
          (a) =>
            (a.doctorId === doc.id || a.clinician === doc.name) &&
            a.date === selectedDate &&
            a.status !== 'Completed'
        )
        .map((a) => a.time)
    );
    const firstFree = doc.timeSlots.find((s) => !taken.has(s)) ?? doc.timeSlots[0] ?? '';
    setSelectedSlot(firstFree);
    if (!complaint.trim() && searchInput.trim()) {
      setComplaint(searchInput.trim());
      setComplaintMethod(searchInputMethod);
    }
    setReportPreview(null);
    setStep(3);
  };

  const handleUploadChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const excerpt = await readUploadedFilePreview(file);
    setUploadedFile({ name: file.name, excerpt });
    e.target.value = '';
  };

  const handleAnalyzeBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    stopVoiceCapture();
    if (!selectedDoctor || !selectedSlot || !complaint.trim()) return;
    setIsAnalyzing(true);
    try {
      const report = await analyzeAppointmentWithAI({
        patient: activePatient,
        doctor: selectedDoctor,
        symptomDescription: complaint.trim(),
        duration: duration.trim() || 'Not specified',
        inputMethod: complaintMethod,
        conflicts,
        documents,
        scannedReports,
        uploadedFileName: uploadedFile?.name,
        uploadedFileExcerpt: uploadedFile?.excerpt,
      });
      setReportPreview(report);
      setStep(4);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleConfirmBooking = () => {
    if (!selectedDoctor || !selectedSlot || !reportPreview) return;
    const booked = bookAppointment({
      patientId: activePatient.id,
      date: selectedDate,
      time: selectedSlot,
      type: `${selectedDoctor.category} Consultation`,
      clinician: selectedDoctor.name,
      doctorId: selectedDoctor.id,
      doctorCategory: selectedDoctor.category,
      room: selectedDoctor.room,
      reason: reportPreview.symptomDescription.slice(0, 120),
      duration: reportPreview.duration,
      inputMethod: reportPreview.inputMethod,
      urgency: reportPreview.treatmentNeeded,
      report: reportPreview,
      uploadedFile: uploadedFile ?? undefined,
    });
    setBookedAptModal(booked);
    // Reset flow for next booking
    setStep(1);
    setSearchInput('');
    setComplaint('');
    setDuration('');
    setUploadedFile(null);
    setSelectedDoctor(null);
    setReportPreview(null);
  };

  const myAppointments = useMemo(
    () =>
      appointments
        .filter((a) => a.patientId === activePatient.id)
        .sort((a, b) => (a.date === b.date ? a.time.localeCompare(b.time) : b.date.localeCompare(a.date))),
    [appointments, activePatient.id]
  );

  const langOptions: Array<{ code: LanguageCode; label: string }> = [
    { code: 'en', label: 'English' },
    { code: 'hi', label: 'हिन्दी' },
    { code: 'mr', label: 'मराठी' },
  ];

  const stepsMeta = [
    { id: 1, title: 'Describe Issue' },
    { id: 2, title: 'Choose Doctor' },
    { id: 3, title: 'Details & Slot' },
    { id: 4, title: 'AI Report & Book' },
  ] as const;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="tc-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-600 text-white tc-icon-3d">
            <CalendarCheck className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
                Book Doctor Appointment
              </h1>
              <StatusBadge
                label={
                  apiHealth?.gemini_configured
                    ? `Gemini Live · ${apiHealth.gemini_model ?? 'gemini-helium'}`
                    : 'Gemini Ready (Local Fallback)'
                }
                tone={apiHealth?.gemini_configured ? 'green' : 'teal'}
                dot
              />
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              Speak or type for <strong>{activePatient.name}</strong> ({activePatient.mrn}) · Categorized across Allopathy, Homeopathy, Ayurvedic, Naturopathy &amp; Physiotherapy
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/80 p-1">
          <Languages className="h-4 w-4 text-teal-700 ml-1.5" />
          {langOptions.map((opt) => (
            <button
              key={opt.code}
              type="button"
              onClick={() => {
                stopVoiceCapture();
                setLanguage(opt.code);
              }}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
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

      {/* Step Indicator */}
      <div className="tc-card px-4 py-3 overflow-x-auto">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          {stepsMeta.map((s, idx) => {
            const done = step > s.id;
            const active = step === s.id;
            return (
              <React.Fragment key={s.id}>
                <button
                  type="button"
                  disabled={s.id > step && !(s.id === 2 && catResult.rankedDoctors.length > 0)}
                  onClick={() => {
                    if (s.id === 1) setStep(1);
                    else if (s.id === 2) setStep(2);
                    else if (s.id === 3 && selectedDoctor) setStep(3);
                    else if (s.id === 4 && reportPreview) setStep(4);
                  }}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all disabled:opacity-50 ${
                    active
                      ? 'border-teal-600 bg-teal-600 text-white shadow-sm'
                      : done
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                      active
                        ? 'bg-white text-teal-700'
                        : done
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-300 text-white'
                    }`}
                  >
                    {done ? <Check className="h-2.5 w-2.5" /> : s.id}
                  </span>
                  {s.title}
                </button>
                {idx < stepsMeta.length - 1 && (
                  <div className="h-px flex-1 min-w-[20px] bg-slate-200" />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* STEP 1: Voice / Text Input */}
      {step === 1 && (
        <div className="tc-card p-6 space-y-5 tc-fade-up">
          <div className="space-y-1">
            <h2 className="text-lg font-extrabold text-slate-900">
              1. Tell us what you need (Voice or Type)
            </h2>
            <p className="text-xs text-slate-600">
              Describe your symptoms or preferred medicine system (e.g., <strong>Allopathy</strong>, <strong>Homeopathy</strong>, <strong>Ayurvedic</strong>). Gemini AI will categorize your input and show matching available doctors.
            </p>
          </div>

          <div className="space-y-3">
            <div className="relative">
              <textarea
                rows={4}
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setSearchInputMethod('Text');
                }}
                placeholder="e.g., I have mild tingling in my toes at night and need an Allopathy doctor... OR looking for an Ayurvedic doctor for acidity and knee pain..."
                className="tc-input pr-14 text-sm leading-relaxed"
              />
              <button
                type="button"
                onClick={() => startOrStopVoice('search')}
                title={voiceActiveField === 'search' ? 'Stop listening' : 'Speak using microphone'}
                className={`absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-xl transition-all ${
                  voiceActiveField === 'search'
                    ? 'bg-rose-600 text-white shadow-lg animate-pulse'
                    : 'bg-teal-600 text-white hover:bg-teal-700 tc-icon-3d'
                }`}
              >
                {voiceActiveField === 'search' ? (
                  <Square className="h-4 w-4" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </button>
            </div>

            {voiceActiveField === 'search' && (
              <div className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5">
                <div className="flex items-end gap-0.5 h-6">
                  {micLevels.map((lv, i) => (
                    <span
                      key={i}
                      className="w-1 rounded-full bg-rose-600 transition-all duration-75"
                      style={{ height: `${Math.round(lv * 100)}%` }}
                    />
                  ))}
                </div>
                <span className="text-xs font-semibold text-rose-800 truncate">
                  {interimText || `Listening in ${language.toUpperCase()}... speak now`}
                </span>
              </div>
            )}

            {voiceError && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                {voiceError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {QUICK_INPUTS.map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => handleFindDoctors(q.text, q.duration)}
                    className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-700 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800 transition-all"
                  >
                    {q.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={!searchInput.trim() || isCategorizing}
                onClick={() => handleFindDoctors()}
                className="tc-btn-primary text-xs px-5 py-2.5 disabled:opacity-50"
              >
                {isCategorizing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Categorizing...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Find Matching Doctors
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Direct browse by category */}
          <div className="border-t border-slate-100 pt-4 space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Or browse directly by doctor category
            </p>
            <div className="flex flex-wrap gap-2">
              {DOCTOR_CATEGORIES.map((cat) => {
                const count = doctors.filter((d) => d.category === cat).length;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCatResult(categorizeDoctorsLocal(cat, doctors));
                      setCategoryFilter(cat);
                      setStep(2);
                    }}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition-all hover:-translate-y-0.5 hover:shadow-sm ${CATEGORY_BADGE_COLORS[cat]}`}
                  >
                    {cat} ({count})
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: Categorized Doctors List */}
      {step === 2 && (
        <div className="space-y-4 tc-fade-up">
          <div className="tc-card p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-700">
                    <Sparkles className="h-3.5 w-3.5" />
                    Recommended Category: {catResult.recommendedCategory}
                  </span>
                  <StatusBadge
                    label={
                      catResult.aiEngine === 'Gemini API'
                        ? `Gemini AI (${catResult.aiModel ?? 'gemini-helium'})`
                        : 'Local Routing Fallback'
                    }
                    tone={catResult.aiEngine === 'Gemini API' ? 'green' : 'slate'}
                  />
                </div>
                <p className="text-xs text-slate-600">{catResult.reasoning}</p>
                {catResult.fallbackNote && (
                  <p className="text-[11px] text-amber-700">
                    Note: {catResult.fallbackNote}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="tc-btn-secondary text-xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Edit Input
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCategoryFilter('All')}
                className={`rounded-full border px-3 py-1 text-xs font-bold transition-all ${
                  categoryFilter === 'All'
                    ? 'border-slate-900 bg-navy-900 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                All Doctors ({doctors.length})
              </button>
              {DOCTOR_CATEGORIES.map((cat) => {
                const count = doctors.filter((d) => d.category === cat).length;
                const isRec = cat === catResult.recommendedCategory;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`rounded-full border px-3 py-1 text-xs font-bold transition-all ${
                      categoryFilter === cat
                        ? 'border-teal-600 bg-teal-600 text-white shadow-sm'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300'
                    }`}
                  >
                    {cat} ({count}){isRec ? ' ★' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {displayedDoctors.map(({ doctor, matchReason }) => (
              <div
                key={doctor.id}
                className="tc-card p-5 flex flex-col justify-between gap-4 hover:border-teal-300 transition-all"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-navy-900 text-sm font-bold text-white tc-icon-3d">
                        {doctor.avatarInitials}
                      </div>
                      <div>
                        <h3 className="text-base font-extrabold text-slate-900">{doctor.name}</h3>
                        <p className="text-xs text-slate-600">{doctor.specialization}</p>
                        <p className="text-[11px] text-slate-500">{doctor.qualifications} · {doctor.experienceYears} yrs</p>
                      </div>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${CATEGORY_BADGE_COLORS[doctor.category]}`}
                    >
                      {doctor.category}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">{doctor.bio}</p>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge label={matchReason} tone="teal" />
                    <StatusBadge label={`₹${doctor.consultationFeeInr}`} tone="slate" />
                    <StatusBadge label={doctor.room} tone="slate" />
                  </div>

                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Available Time Slots ({selectedDate})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {doctor.timeSlots.slice(0, 5).map((slot) => {
                        const taken = appointments.some(
                          (a) =>
                            (a.doctorId === doctor.id || a.clinician === doctor.name) &&
                            a.date === selectedDate &&
                            a.time === slot &&
                            a.status !== 'Completed'
                        );
                        return (
                          <span
                            key={slot}
                            className={`rounded-lg border px-2 py-0.5 text-[11px] font-medium ${
                              taken
                                ? 'border-slate-100 bg-slate-100 text-slate-500 line-through'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            }`}
                          >
                            {slot}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectDoctor(doctor)}
                  className="tc-btn-primary w-full text-xs justify-center"
                >
                  <Stethoscope className="h-3.5 w-3.5" />
                  Book Appointment with {doctor.name.split(' ')[1] ?? doctor.name}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STEP 3: Booking Details & Slot Selection */}
      {step === 3 && selectedDoctor && (
        <form onSubmit={handleAnalyzeBooking} className="tc-card p-6 space-y-5 tc-fade-up">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-navy-900 text-sm font-bold text-white">
                {selectedDoctor.avatarInitials}
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  3. Book with {selectedDoctor.name}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedDoctor.category} · {selectedDoctor.specialization} · {selectedDoctor.room}
                </p>
              </div>
            </div>
            <button type="button" onClick={() => setStep(2)} className="tc-btn-secondary text-xs">
              <ArrowLeft className="h-3.5 w-3.5" />
              Change Doctor
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-teal-600" />
                Appointment Date
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="tc-input mt-1.5"
                required
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-teal-600" />
                Duration of Issue
              </label>
              <input
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="e.g., 5 days, 2 weeks, 3 months"
                className="tc-input mt-1.5"
                required
              />
            </div>
          </div>

          {/* Available Time Slots */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700">
              Select Available Time Slot
            </label>
            <div className="flex flex-wrap gap-2">
              {selectedDoctor.timeSlots.map((slot) => {
                const isBooked = bookedSlotsForSelected.has(slot);
                const isSelected = selectedSlot === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    disabled={isBooked}
                    onClick={() => setSelectedSlot(slot)}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition-all ${
                      isBooked
                        ? 'border-slate-200 bg-slate-100 text-slate-500 line-through cursor-not-allowed'
                        : isSelected
                        ? 'border-teal-600 bg-teal-600 text-white shadow-sm'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300 hover:bg-teal-50'
                    }`}
                  >
                    {slot} {isBooked ? '(Booked)' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          {/* What is happening (Voice or Text) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-700">
                What is happening right now? (Voice or Text)
              </label>
              <StatusBadge label={complaintMethod} tone="slate" />
            </div>
            <div className="relative">
              <textarea
                rows={4}
                required
                value={complaint}
                onChange={(e) => {
                  setComplaint(e.target.value);
                  setComplaintMethod('Text');
                }}
                placeholder="Describe your symptoms, severity, medicines tried, or changes since your last visit..."
                className="tc-input pr-14 text-sm leading-relaxed"
              />
              <button
                type="button"
                onClick={() => startOrStopVoice('complaint')}
                className={`absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-xl transition-all ${
                  voiceActiveField === 'complaint'
                    ? 'bg-rose-600 text-white shadow-lg animate-pulse'
                    : 'bg-teal-600 text-white hover:bg-teal-700'
                }`}
              >
                {voiceActiveField === 'complaint' ? (
                  <Square className="h-4 w-4" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </button>
            </div>
            {voiceActiveField === 'complaint' && (
              <div className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2">
                <div className="flex items-end gap-0.5 h-5">
                  {micLevels.map((lv, i) => (
                    <span
                      key={i}
                      className="w-1 rounded-full bg-rose-600 transition-all duration-75"
                      style={{ height: `${Math.round(lv * 100)}%` }}
                    />
                  ))}
                </div>
                <span className="text-xs font-semibold text-rose-800 truncate">
                  {interimText || `Listening in ${language.toUpperCase()}...`}
                </span>
              </div>
            )}
          </div>

          {/* Optional upload of last appointment details */}
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-slate-800">
                  Upload Last Appointment Details{' '}
                  <span className="font-normal text-slate-500">(Optional)</span>
                </p>
                <p className="text-[11px] text-slate-500">
                  Prescription, discharge note, or lab summary (.txt, .csv, .pdf, .png, .jpg)
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.csv,.json,.md,.pdf,.png,.jpg,.jpeg"
                onChange={handleUploadChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="tc-btn-secondary text-xs"
              >
                <Upload className="h-3.5 w-3.5 text-teal-600" />
                Choose File
              </button>
            </div>
            {uploadedFile && (
              <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5" />
                    {uploadedFile.name}
                  </p>
                  <p className="text-[11px] text-emerald-800 line-clamp-2">
                    {uploadedFile.excerpt}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Remove uploaded file"
                  onClick={() => setUploadedFile(null)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-emerald-700 hover:bg-emerald-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <button type="button" onClick={() => setStep(2)} className="tc-btn-secondary text-xs">
              Back
            </button>
            <button
              type="submit"
              disabled={!selectedSlot || !complaint.trim() || isAnalyzing}
              className="tc-btn-primary text-xs px-5 py-2.5 disabled:opacity-50"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing with Gemini AI...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Generate AI Cause &amp; Urgency
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* STEP 4: AI Categorization Preview & Confirm */}
      {step === 4 && selectedDoctor && reportPreview && (
        <div className="tc-card p-6 space-y-5 tc-fade-up">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold text-slate-900">
                  4. AI Pre-Visit Assessment &amp; Confirmation
                </h2>
                <StatusBadge
                  label={
                    reportPreview.aiEngine === 'Gemini API'
                      ? `Gemini (${reportPreview.aiModel ?? 'gemini-helium'})`
                      : 'Local Fallback Rules'
                  }
                  tone={reportPreview.aiEngine === 'Gemini API' ? 'green' : 'slate'}
                />
              </div>
              <p className="text-xs text-slate-600">
                This exact report will be attached to <strong>{selectedDoctor.name}</strong>’s appointment queue when you confirm.
              </p>
            </div>
            <StatusBadge
              label={
                reportPreview.treatmentNeeded === 'Urgent'
                  ? 'Treatment Needed: URGENT'
                  : 'Treatment Needed: TODAY'
              }
              tone={reportPreview.treatmentNeeded === 'Urgent' ? 'rose' : 'teal'}
              dot
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Booking Summary
              </p>
              <p className="text-sm font-extrabold text-slate-900">{selectedDoctor.name}</p>
              <p className="text-xs text-slate-600">
                {selectedDoctor.category} · {selectedDoctor.specialization}
              </p>
              <p className="text-xs font-semibold text-teal-800">
                {selectedDate} · {selectedSlot} · {selectedDoctor.room}
              </p>
              <p className="text-xs text-slate-700 pt-1">
                <strong>Issue:</strong> {reportPreview.symptomDescription}
              </p>
              <p className="text-xs text-slate-700">
                <strong>Duration:</strong> {reportPreview.duration}
              </p>
              {reportPreview.uploadedFileName && (
                <p className="text-xs text-emerald-700 font-medium">
                  Attached: {reportPreview.uploadedFileName}
                </p>
              )}
            </div>

            <div
              className={`rounded-2xl border p-4 space-y-2.5 ${
                reportPreview.treatmentNeeded === 'Urgent'
                  ? 'border-rose-200 bg-rose-50/80'
                  : 'border-teal-200 bg-teal-50/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                  Predicted Cause (Previous Data)
                </p>
                <StatusBadge
                  label={`${reportPreview.causeConfidence} Confidence`}
                  tone={reportPreview.causeConfidence === 'High' ? 'teal' : 'amber'}
                />
              </div>
              <p className="text-sm font-semibold leading-relaxed text-slate-900">
                {reportPreview.predictedCause}
              </p>
              <div className="pt-1 space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1">
                  <AlertTriangle
                    className={`h-3.5 w-3.5 ${
                      reportPreview.treatmentNeeded === 'Urgent' ? 'text-rose-600' : 'text-teal-600'
                    }`}
                  />
                  Why {reportPreview.treatmentNeeded}:
                </p>
                <ul className="list-disc pl-4 text-xs text-slate-700 space-y-0.5">
                  {reportPreview.urgencyReasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {reportPreview.matchedHistoryFactors.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Old Record Evidence Included in Doctor’s Report
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {reportPreview.matchedHistoryFactors.map((f, i) => (
                  <div key={i} className="rounded-xl border border-slate-200 bg-white p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{f.label}</span>
                      {f.citation && <CitationBadge citation={f.citation} compact />}
                    </div>
                    <p className="text-slate-600">{f.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-900">
            {reportPreview.aiDisclaimer}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button type="button" onClick={() => setStep(3)} className="tc-btn-secondary text-xs">
              <ArrowLeft className="h-3.5 w-3.5" />
              Edit Details
            </button>
            <button type="button" onClick={handleConfirmBooking} className="tc-btn-primary text-xs px-6 py-2.5">
              <CheckCircle2 className="h-4 w-4" />
              Confirm &amp; Book Appointment
            </button>
          </div>
        </div>
      )}

      {/* My Booked Appointments */}
      <div className="tc-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5 bg-slate-50/70">
          <div>
            <h2 className="text-base font-bold text-slate-900">My Appointments</h2>
            <p className="text-xs text-slate-500">
              Click any appointment to view its generated pre-visit AI report
            </p>
          </div>
          <StatusBadge label={`${myAppointments.length} Total`} tone="teal" />
        </div>
        {myAppointments.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-500">No appointments booked yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {myAppointments.map((apt) => (
              <button
                key={apt.id}
                type="button"
                onClick={() => setBookedAptModal(apt)}
                className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-teal-50/40 transition-colors"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">{apt.clinician}</span>
                    {apt.doctorCategory && (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${CATEGORY_BADGE_COLORS[apt.doctorCategory]}`}
                      >
                        {apt.doctorCategory}
                      </span>
                    )}
                    {(apt.urgency || apt.report?.treatmentNeeded) && (
                      <StatusBadge
                        label={(apt.urgency || apt.report?.treatmentNeeded)!}
                        tone={(apt.urgency || apt.report?.treatmentNeeded) === 'Urgent' ? 'rose' : 'teal'}
                        dot
                      />
                    )}
                  </div>
                  <p className="text-xs text-slate-600 truncate max-w-xl">
                    {apt.date} · {apt.time} · {apt.room} — {apt.reason}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge label={apt.status} tone={apt.status === 'Completed' ? 'green' : 'slate'} />
                  <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-teal-700">
                    <FileText className="h-3 w-3" />
                    Report
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <AppointmentReportModal
        appointment={bookedAptModal}
        onClose={() => setBookedAptModal(null)}
        showDoctorActions={false}
      />
    </div>
  );
};
