import React, { useMemo, useRef, useState } from 'react';
import {
  BellRing,
  Calendar,
  CheckCircle2,
  FileText,
  Languages,
  Mic,
  Pill,
  Search,
  ShieldCheck,
  Square,
  Upload,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { PORTAL_I18N } from '../data/i18n';
import { LanguageCode } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { createSpeechRecognition, isSpeechRecognitionSupported, SpeechRecognitionLike } from '../utils/speech';
import { readUploadedFilePreview } from '../utils/filePreview';

type PortalTab = 'overview' | 'intake' | 'consent' | 'memories' | 'reports' | 'adherence';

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
    toggleAdherenceDose,
  } = useTraceCare();

  const t = PORTAL_I18N[language];
  const [activeTab, setActiveTab] = useState<PortalTab>('overview');
  const [memoryQuery, setMemoryQuery] = useState('');
  const [simVoiceActive, setSimVoiceActive] = useState(false);

  const [chiefComplaint, setChiefComplaint] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [duration, setDuration] = useState('');
  const [feeling, setFeeling] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const [liveVoiceUsed, setLiveVoiceUsed] = useState(false);
  const speechAvailable = isSpeechRecognitionSupported();

  const soapApproved = soapNotes[activePatient.id]?.status === 'Approved';
  const myAppointments = appointments.filter((a) => a.patientId === activePatient.id);
  const myReminders = reminders.filter((r) => r.patientId === activePatient.id);
  const consent = consents[activePatient.id];
  const myDocs = documents.filter((d) => d.patientId === activePatient.id);

  const adherencePct = useMemo(() => {
    const items = activePatient.adherenceChecklist;
    if (!items.length) return 0;
    return Math.round((items.filter((i) => i.taken).length / items.length) * 100);
  }, [activePatient.adherenceChecklist]);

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

  const handleToggleVoiceCapture = () => {
    if (!simVoiceActive) {
      if (speechAvailable) {
        try {
          const rec = createSpeechRecognition(language);
          if (rec) {
            setSimVoiceActive(true);
            setLiveVoiceUsed(true);
            rec.onresult = (event) => {
              let transcriptText = '';
              for (let i = event.resultIndex; i < event.results.length; i++) {
                transcriptText += event.results[i][0].transcript;
              }
              if (transcriptText.trim()) {
                setChiefComplaint((prev) => (prev ? `${prev} ${transcriptText.trim()}` : transcriptText.trim()));
              }
            };
            rec.onerror = () => {
              setSimVoiceActive(false);
              recognitionRef.current = null;
            };
            rec.onend = () => {
              setSimVoiceActive(false);
              recognitionRef.current = null;
            };
            recognitionRef.current = rec;
            rec.start();
            return;
          }
        } catch {
          // fallback cleanly
        }
      }
      setLiveVoiceUsed(false);
      setSimVoiceActive(true);
    } else {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
        setSimVoiceActive(false);
        return;
      }
      setSimVoiceActive(false);
      if (language === 'hi') {
        setChiefComplaint('रात में पैर की उंगलियों में हल्की झुनझुनी और सुबह थकान');
        setSymptoms('पिछले महीने हल्के चक्कर आए थे; मेटफॉर्मिन खुराक पर स्पष्टता चाहिए');
        setDuration('5 दिन');
        setFeeling('कुल मिलाकर स्थिर महसूस कर रहा हूँ');
      } else if (language === 'mr') {
        setChiefComplaint('रात्री पायाच्या बोटांमध्ये सौम्य मुंग्या आणि सकाळी थकवा');
        setSymptoms('गेल्या महिन्यात हलकी चक्कर; मेटफॉर्मिन डोसबाबत स्पष्टता हवी');
        setDuration('5 दिवस');
        setFeeling('एकूणच बरे वाटत आहे');
      } else {
        setChiefComplaint('Mild tingling in toes at night & occasional morning fatigue');
        setSymptoms('Had dizziness during dehydration last month; confused about Metformin tablet strength');
        setDuration('5 days');
        setFeeling('Stable overall, hoping to confirm prescriptions today');
      }
    }
  };

  const handleIntakeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chiefComplaint.trim()) return;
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
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-600 text-sm font-bold text-white">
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

        <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50/70 p-1.5">
          <Languages className="h-4 w-4 text-teal-700 ml-1" />
          <span className="hidden sm:inline text-xs font-semibold text-teal-900 mr-1">
            {t.languageLabel}:
          </span>
          {langOptions.map((opt) => (
            <button
              key={opt.code}
              onClick={() => setLanguage(opt.code)}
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

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                isActive
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300 hover:bg-teal-50/40'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Overview & Care Plan */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7 space-y-5">
            {/* Appointments */}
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
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5"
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

            {/* Care Instructions */}
            <div className="tc-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="h-4 w-4 text-teal-600" />
                  {t.careInstructionsTitle}
                </h2>
                <StatusBadge
                  label={soapApproved ? t.careApprovedBadge : t.carePendingBadge}
                  tone={soapApproved ? 'green' : 'amber'}
                  dot
                />
              </div>
              <div className="space-y-2.5">
                {activePatient.careInstructions.map((ci) => {
                  const unlocked = !ci.requiresSoapApproval || soapApproved;
                  return (
                    <div
                      key={ci.id}
                      className={`rounded-xl border p-3.5 ${
                        unlocked ? 'border-emerald-200 bg-emerald-50/40' : 'border-amber-200 bg-amber-50/40'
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
                <span className="text-lg font-extrabold text-teal-700">{adherencePct}%</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-teal-600 transition-all"
                  style={{ width: `${adherencePct}%` }}
                />
              </div>
              <button
                onClick={() => setActiveTab('adherence')}
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                {t.tabs.adherence} →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Voice-Based Intake */}
      {activeTab === 'intake' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleIntakeSubmit} className="lg:col-span-7 tc-card p-6 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">{t.voiceIntakeTitle}</h2>
              <p className="text-xs text-slate-600 mt-1">{t.voiceIntakeDesc}</p>
            </div>

            <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className={`flex h-10 w-10 items-center justify-center rounded-full ${simVoiceActive ? 'bg-rose-600 animate-pulse text-white' : 'bg-teal-600 text-white'}`}>
                  <Mic className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    {simVoiceActive ? t.voiceCapturing : t.voiceReady}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    {t.languageLabel}: {language === 'en' ? 'English' : language === 'hi' ? 'हिन्दी' : 'मराठी'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleToggleVoiceCapture}
                className={simVoiceActive ? 'tc-btn-danger py-1.5 text-xs' : 'tc-btn-primary py-1.5 text-xs'}
              >
                {simVoiceActive ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                {simVoiceActive ? t.stopVoiceSim : t.startVoiceSim}
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-700">{t.chiefComplaint}</label>
                <input
                  value={chiefComplaint}
                  onChange={(e) => setChiefComplaint(e.target.value)}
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
                  className="tc-input mt-1"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700">{t.duration}</label>
                  <input value={duration} onChange={(e) => setDuration(e.target.value)} className="tc-input mt-1" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">{t.feeling}</label>
                  <input value={feeling} onChange={(e) => setFeeling(e.target.value)} className="tc-input mt-1" />
                </div>
              </div>
            </div>

            <button type="submit" className="tc-btn-primary">
              <CheckCircle2 className="h-4 w-4" />
              {t.submitIntake}
            </button>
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
                  <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{item.date}</span>
                      <StatusBadge label={item.method} tone="teal" />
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
                    on ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200 bg-slate-50'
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
                      on ? 'bg-emerald-600' : 'bg-slate-300'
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
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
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
                <div key={evt.id} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-1.5">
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
            <div className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center space-y-3">
              <Upload className="h-8 w-8 text-teal-600 mx-auto" />
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="tc-btn-primary"
                >
                  {t.uploadButton}
                </button>
                <button
                  onClick={() =>
                    uploadMockReport(
                      activePatient.id,
                      'Urine Microalbumin Panel (Sample Upload)',
                      'Lab Report',
                      'Key finding: Urine microalbumin/creatinine ratio 24 mg/g (Normal <30 mg/g). Synthetic sample report uploaded from Patient Portal.'
                    )
                  }
                  className="tc-btn-secondary text-xs"
                >
                  {t.uploadDemoSample}
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 tc-card p-6 space-y-3">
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
                  className="w-full flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 text-left hover:border-teal-300 hover:bg-teal-50/40"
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

      {/* TAB 6: Medicine Adherence */}
      {activeTab === 'adherence' && (
        <div className="tc-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">{t.adherenceTitle}</h2>
              <p className="text-xs text-slate-600">{t.adherenceDesc}</p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{t.todayProgress}</p>
              <p className="text-2xl font-extrabold text-teal-700">{adherencePct}%</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {activePatient.adherenceChecklist.map((item) => (
              <div
                key={item.id}
                className={`rounded-xl border p-4 flex items-center justify-between gap-3 transition-colors ${
                  item.taken ? 'border-emerald-200 bg-emerald-50/50' : 'border-slate-200 bg-white'
                }`}
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">{item.label}</p>
                  <p className="text-xs text-slate-500">{item.schedule}</p>
                </div>
                <button
                  onClick={() => toggleAdherenceDose(activePatient.id, item.id)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                    item.taken
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'border border-slate-300 bg-white text-slate-700 hover:bg-teal-50 hover:border-teal-300'
                  }`}
                >
                  {item.taken ? `✓ ${t.takenLabel}` : t.markTaken}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
