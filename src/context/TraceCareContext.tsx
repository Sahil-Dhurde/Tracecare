import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEMO_USERS,
  SEED_APPOINTMENTS,
  SEED_AUDIT_LOGS,
  SEED_CONFLICTS,
  SEED_CONSENTS,
  SEED_DELIVERY_LOGS,
  SEED_DOCTORS,
  SEED_PATIENTS,
  SEED_REMINDERS,
  SEED_SOAP_NOTES,
  SEED_SOURCE_DOCUMENTS,
  SEED_TIMELINE,
} from '../data/seedData';
import { SIMULATED_CONSULTATION_TRANSCRIPT } from '../data/transcripts';
import { SEED_SCANNED_REPORTS } from '../data/seedScannedReports';
import {
  AdherenceDose,
  Allergy,
  Appointment,
  AppointmentReport,
  AppointmentUrgency,
  AuditLogEntry,
  AuthCredential,
  AuthResult,
  CitationRef,
  ClinicDeliveryChannel,
  ClinicVisitInsightReport,
  ConsentState,
  DeliveryLog,
  DoctorCategory,
  DoctorProfile,
  DoseTimeOfDay,
  FollowUpReminder,
  LanguageCode,
  LoginHistoryEntry,
  MealTiming,
  Medication,
  MedicationConflict,
  MedicationDoseSlot,
  PatientRecord,
  ScannedMedicalReport,
  ScannedReportReviewStatus,
  SecuritySettings,
  SessionInfo,
  SharedHistorySummary,
  SoapNote,
  SourceDocument,
  TimelineEvent,
  TranscriptLine,
  UserProfile,
  UserRole,
} from '../types';
import {
  formatCurrentTimestamp,
  generateOtpCode,
  generateSalt,
  generateSessionToken,
  getDeviceLabel,
  hashPasswordPbkdf2,
  hashPasswordSha256,
  LOCKOUT_DURATION_MS,
  MAX_FAILED_ATTEMPTS,
  seedPasswordDigest,
  SESSION_TIMEOUT_DEFAULT_MIN,
  timingSafeEqual,
} from '../utils/security';
import { buildClinicReportHash } from '../utils/visitInsights';

const STORAGE_KEY = 'tracecare_workspace_v5';

function buildSeedCredentials(): AuthCredential[] {
  return [
    {
      userId: 'usr-doc-1',
      email: 'doctor@tracecare.demo',
      role: 'doctor',
      salt: 'tc_salt_doc_01',
      passwordHash: seedPasswordDigest('Doctor@123', 'tc_salt_doc_01'),
      hashAlgo: 'seed',
      twoFactorEnabled: true,
      failedAttempts: 0,
      lockedUntil: null,
      lastPasswordChangeAt: '2026-11-12',
    },
    {
      userId: 'usr-pat-1',
      email: 'patient@tracecare.demo',
      role: 'patient',
      salt: 'tc_salt_pat_01',
      passwordHash: seedPasswordDigest('Patient@123', 'tc_salt_pat_01'),
      hashAlgo: 'seed',
      twoFactorEnabled: false,
      failedAttempts: 0,
      lockedUntil: null,
      lastPasswordChangeAt: '2026-11-28',
    },
    {
      userId: 'usr-adm-1',
      email: 'admin@tracecare.demo',
      role: 'admin',
      salt: 'tc_salt_adm_01',
      passwordHash: seedPasswordDigest('Admin@123', 'tc_salt_adm_01'),
      hashAlgo: 'seed',
      twoFactorEnabled: true,
      failedAttempts: 0,
      lockedUntil: null,
      lastPasswordChangeAt: '2026-12-01',
    },
  ];
}

interface PersistedState {
  currentRole: UserRole | null;
  activeSession: SessionInfo | null;
  isSessionLocked: boolean;
  credentials: AuthCredential[];
  securitySettings: SecuritySettings;
  activePatientId: string;
  language: LanguageCode;
  users: UserProfile[];
  doctors: DoctorProfile[];
  patients: PatientRecord[];
  documents: SourceDocument[];
  appointments: Appointment[];
  timeline: TimelineEvent[];
  transcript: TranscriptLine[];
  soapNotes: Record<string, SoapNote>;
  conflicts: MedicationConflict[];
  reminders: FollowUpReminder[];
  deliveryLogs: DeliveryLog[];
  consents: Record<string, ConsentState>;
  auditLogs: AuditLogEntry[];
  loginHistory: LoginHistoryEntry[];
  summaryGeneratedAt: Record<string, string>;
  confirmedAppointmentIds: string[];
  sharedHistorySummaries: SharedHistorySummary[];
  scannedReports: ScannedMedicalReport[];
  clinicVisitRecordings: ClinicVisitInsightReport[];
}

function nowLabel(): string {
  const d = new Date();
  const hh = d.getHours();
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ampm = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `2026-12-20 ${String(h12).padStart(2, '0')}:${mm} ${ampm}`;
}

function buildInitialState(): PersistedState {
  return {
    currentRole: null,
    activeSession: null,
    isSessionLocked: false,
    credentials: buildSeedCredentials(),
    securitySettings: {
      idleTimeoutMinutes: SESSION_TIMEOUT_DEFAULT_MIN,
      require2FA: true,
      enforceStrictRBAC: true,
      maskSensitiveContact: true,
    },
    activePatientId: 'pat-aarav',
    language: 'en',
    users: DEMO_USERS,
    doctors: SEED_DOCTORS,
    patients: SEED_PATIENTS,
    documents: SEED_SOURCE_DOCUMENTS,
    appointments: SEED_APPOINTMENTS,
    timeline: SEED_TIMELINE,
    transcript: SIMULATED_CONSULTATION_TRANSCRIPT,
    soapNotes: SEED_SOAP_NOTES,
    conflicts: SEED_CONFLICTS,
    reminders: SEED_REMINDERS,
    deliveryLogs: SEED_DELIVERY_LOGS,
    consents: SEED_CONSENTS,
    auditLogs: SEED_AUDIT_LOGS,
    loginHistory: [
      {
        id: 'lh-1',
        userId: 'usr-doc-1',
        email: 'doctor@tracecare.demo',
        role: 'doctor',
        deviceLabel: 'Chrome · Windows',
        timestamp: '2026-12-20 08:55 AM',
        method: 'Password + 2FA',
        status: 'Success',
      },
      {
        id: 'lh-2',
        userId: 'usr-adm-1',
        email: 'admin@tracecare.demo',
        role: 'admin',
        deviceLabel: 'Edge · Windows',
        timestamp: '2026-12-19 04:05 PM',
        method: 'Password + 2FA',
        status: 'Success',
      },
    ],
    summaryGeneratedAt: { 'pat-aarav': '2026-12-20 10:40 AM', 'pat-meera': '2026-11-18 11:25 AM' },
    confirmedAppointmentIds: [],
    sharedHistorySummaries: [],
    scannedReports: SEED_SCANNED_REPORTS,
    clinicVisitRecordings: [],
  };
}

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildInitialState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const initial = buildInitialState();
    const seedAptMap = new Map(SEED_APPOINTMENTS.map((a) => [a.id, a]));
    const mergedAppointments = (parsed.appointments ?? initial.appointments).map((apt) => {
      const seed = seedAptMap.get(apt.id);
      if (!seed) return apt;
      return {
        ...seed,
        ...apt,
        doctorId: apt.doctorId ?? seed.doctorId,
        doctorCategory: apt.doctorCategory ?? seed.doctorCategory,
        urgency: apt.urgency ?? seed.urgency,
        duration: apt.duration ?? seed.duration,
        inputMethod: apt.inputMethod ?? seed.inputMethod,
        report: apt.report ?? seed.report,
      };
    });
    return {
      ...initial,
      ...parsed,
      doctors: parsed.doctors && parsed.doctors.length > 0 ? parsed.doctors : initial.doctors,
      appointments: mergedAppointments,
    };
  } catch {
    return buildInitialState();
  }
}

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'warning';
}

interface TraceCareContextValue extends PersistedState {
  activePatient: PatientRecord;
  currentUser: UserProfile;
  sourceViewerCitation: CitationRef | null;
  toast: ToastState | null;
  openSourceViewer: (citation: CitationRef) => void;
  closeSourceViewer: () => void;
  showToast: (message: string, tone?: ToastState['tone']) => void;
  loginAsRole: (role: UserRole) => void;
  logout: () => void;
  setActivePatientId: (id: string) => void;
  setLanguage: (lang: LanguageCode) => void;
  resetDemoData: () => void;
  addAuditLog: (action: string, module: string, details: string, severity?: AuditLogEntry['severity'], patientId?: string) => void;
  toggleConsent: (patientId: string, key: 'recordingConsent' | 'aiSummaryConsent' | 'reminderConsent' | 'crossDocSafetyConsent') => void;
  purgeAudioBufferLog: (patientId: string, durationLabel: string) => void;
  sendForecastReportToDoctor: (patientId: string) => void;
  simulateReminderBounce: (reminderId: string) => void;
  retryReminderDispatch: (reminderId: string) => void;
  toggleTranscriptBookmark: (lineId: string) => void;
  appendLiveTranscriptLine: (speaker: 'Doctor' | 'Patient', text: string, lang: LanguageCode, tag?: TranscriptLine['tag']) => void;
  saveTranscriptToRecord: (patientId: string, durationLabel: string) => void;
  markSummaryGenerated: (patientId: string) => void;
  saveSoapNote: (note: SoapNote, actionLabel?: string, severity?: AuditLogEntry['severity']) => void;
  verifyConflict: (conflictId: string, status: MedicationConflict['status'], note: string) => void;
  toggleAdherenceDose: (patientId: string, checklistId: string) => void;
  setAdherenceDoseStatus: (patientId: string, checklistId: string, status: 'Pending' | 'Taken' | 'Skipped' | 'Snoozed') => void;
  snoozeDoseWithTimer: (patientId: string, checklistId: string, minutes: number) => void;
  updateDoseStockAndPack: (patientId: string, checklistId: string, patch: { pillsRemaining?: number; stripSize?: number; stripPriceInr?: number; dosesPerDay?: number }) => void;
  sendCaregiverCheckIn: (patientId: string, note: string) => void;
  addAdherenceDose: (patientId: string, dose: Omit<AdherenceDose, 'id' | 'taken'>) => void;
  removeAdherenceDose: (patientId: string, checklistId: string) => void;
  requestRefillReminder: (patientId: string, medicineLabel: string) => void;
  submitPatientIntake: (patientId: string, intake: { chiefComplaint: string; symptoms: string; duration: string; feeling: string; method: 'Voice (Live)' | 'Voice (Simulated)' | 'Form' }) => void;
  addAllergy: (patientId: string, input: { substance: string; reaction: string; severity: Allergy['severity'] }) => void;
  removeAllergy: (patientId: string, allergyId: string) => void;
  addMedication: (
    patientId: string,
    input: {
      name: string;
      dosage: string;
      frequency: string;
      route: string;
      startDate?: string;
      endDate?: string;
      doseSlots?: MedicationDoseSlot[];
      mealTiming?: MealTiming;
      instructions?: string;
      appointmentId?: string;
    }
  ) => void;
  updateMedicationStatus: (patientId: string, medId: string, status: Medication['status']) => void;
  uploadMockReport: (patientId: string, title: string, reportType: SourceDocument['type'], summaryText: string) => void;
  confirmAppointmentByPatient: (appointmentId: string) => void;
  updateAppointmentStatus: (appointmentId: string, status: Appointment['status']) => void;
  doctorApproveReminder: (reminderId: string) => void;
  patientConfirmReminder: (reminderId: string) => void;
  dispatchSimulatedReminder: (reminderId: string) => void;
  createDraftReminder: (rem: Omit<FollowUpReminder, 'id' | 'doctorApproved' | 'patientConfirmed' | 'deliveryStatus' | 'lastActionNote'>) => void;
  addMeasurement: (patientId: string, m: { hba1c: number; fastingGlucose: number; systolicBp: number; diastolicBp: number; weightKg: number }) => void;
  toggleUserStatus: (userId: string) => void;
  addPatient: (input: { name: string; age: number; sex: 'Male' | 'Female'; bloodGroup: string; phone: string; primaryCondition: string; allergy?: string }) => string;
  bookAppointment: (input: {
    patientId: string;
    date: string;
    time: string;
    type: string;
    clinician: string;
    room: string;
    reason: string;
    doctorId?: string;
    doctorCategory?: DoctorCategory;
    duration?: string;
    inputMethod?: 'Voice (Live)' | 'Voice (Simulated)' | 'Text';
    urgency?: AppointmentUrgency;
    report?: AppointmentReport;
    uploadedFile?: {
      name: string;
      excerpt: string;
    };
  }) => Appointment;
  attachAppointmentReport: (appointmentId: string, report: AppointmentReport) => void;
  authenticateCredentials: (email: string, password: string) => Promise<AuthResult>;
  completeTwoFactorLogin: (userId: string) => void;
  registerAccount: (input: { name: string; email: string; password: string; role: UserRole }) => Promise<{ ok: boolean; error?: string }>;
  requestPasswordResetOtp: (email: string) => { ok: boolean; otpCode?: string; email?: string; error?: string };
  completePasswordReset: (email: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  updateSecuritySettings: (patch: Partial<SecuritySettings>) => void;
  toggleUserTwoFactor: (userId: string) => void;
  clearAccountLockout: (userId: string) => void;
  lockSession: (reason?: string) => void;
  unlockSession: (password: string) => Promise<{ ok: boolean; error?: string }>;
  touchSessionActivity: () => void;
  shareHistorySummary: (summary: Omit<SharedHistorySummary, 'id' | 'status' | 'createdAt'>) => SharedHistorySummary;
  markSharedSummaryReviewed: (summaryId: string) => void;
  addScannedReport: (report: Omit<ScannedMedicalReport, 'id' | 'sourceDocumentId'>) => ScannedMedicalReport;
  reviewScannedReport: (reportId: string, reviewStatus: ScannedReportReviewStatus, doctorNotes: string) => void;
  deleteScannedReport: (reportId: string) => void;
  saveClinicVisitRecording: (
    report: Omit<ClinicVisitInsightReport, 'id'> & { id?: string }
  ) => ClinicVisitInsightReport;
  approveClinicVisitReport: (reportId: string, doctorNotes?: string) => ClinicVisitInsightReport | null;
  sendClinicVisitPdfToPatient: (
    reportId: string,
    channel: ClinicDeliveryChannel,
    recipientContact?: string
  ) => boolean;
  deleteClinicVisitRecording: (reportId: string) => void;
}

const TraceCareContext = createContext<TraceCareContextValue | null>(null);

export const TraceCareProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(() => loadState());
  const [sourceViewerCitation, setSourceViewerCitation] = useState<CitationRef | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota failures in prototype
    }
  }, [state]);

  const showToast = (message: string, tone: ToastState['tone'] = 'success') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 3400);
  };

  const activePatient = useMemo(
    () => state.patients.find((p) => p.id === state.activePatientId) ?? state.patients[0],
    [state.patients, state.activePatientId]
  );

  const currentUser = useMemo(() => {
    if (state.activeSession) {
      const byId = state.users.find((u) => u.id === state.activeSession?.userId);
      if (byId) return byId;
    }
    const role = state.currentRole ?? 'doctor';
    return state.users.find((u) => u.role === role) ?? state.users[0];
  }, [state.users, state.currentRole, state.activeSession]);

  const makeAuditEntry = (
    current: PersistedState,
    action: string,
    module: string,
    details: string,
    severity: AuditLogEntry['severity'] = 'info',
    patientId?: string,
    actorOverride?: { name: string; role: UserRole | 'System' }
  ): AuditLogEntry => {
    const targetPatient = current.patients.find((p) => p.id === (patientId ?? current.activePatientId)) ?? current.patients[0];
    const actorUser =
      (current.activeSession && current.users.find((u) => u.id === current.activeSession?.userId)) ||
      current.users.find((u) => u.role === (current.currentRole ?? 'doctor')) ||
      current.users[0];
    return {
      id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: nowLabel(),
      actor: actorOverride?.name ?? actorUser.name,
      role: actorOverride?.role ?? (current.currentRole ?? 'doctor'),
      patientId: targetPatient.id,
      patientName: targetPatient.name,
      action,
      module,
      details,
      severity,
    };
  };

  const addAuditLog = (
    action: string,
    module: string,
    details: string,
    severity: AuditLogEntry['severity'] = 'info',
    patientId?: string
  ) => {
    setState((prev) => ({
      ...prev,
      auditLogs: [makeAuditEntry(prev, action, module, details, severity, patientId), ...prev.auditLogs],
    }));
  };

  const createSessionForUser = (user: UserProfile, mfaVerified: boolean): SessionInfo => {
    const now = Date.now();
    return {
      token: generateSessionToken(),
      userId: user.id,
      role: user.role,
      startedAt: now,
      lastActivityAt: now,
      expiresAt: now + state.securitySettings.idleTimeoutMinutes * 60_000,
      deviceLabel: getDeviceLabel(),
      mfaVerified,
    };
  };

  const loginAsRole = (role: UserRole) => {
    setState((prev) => {
      const roleUser = prev.users.find((u) => u.role === role) ?? prev.users[0];
      const now = Date.now();
      const session: SessionInfo = {
        token: generateSessionToken(),
        userId: roleUser.id,
        role,
        startedAt: now,
        lastActivityAt: now,
        expiresAt: now + prev.securitySettings.idleTimeoutMinutes * 60_000,
        deviceLabel: getDeviceLabel(),
        mfaVerified: false,
      };
      const entry: AuditLogEntry = {
        id: `aud-${Date.now()}`,
        timestamp: nowLabel(),
        actor: roleUser.name,
        role,
        patientId: prev.activePatientId,
        patientName: (prev.patients.find((p) => p.id === prev.activePatientId) ?? prev.patients[0]).name,
        action: 'Role Session Switched',
        module: 'Security & Auth',
        details: `Switched active workspace role to ${role.toUpperCase()} (${roleUser.name}).`,
        severity: 'info',
      };
      return {
        ...prev,
        currentRole: role,
        activeSession: session,
        isSessionLocked: false,
        auditLogs: [entry, ...prev.auditLogs],
      };
    });
    showToast(`Signed in as ${role === 'doctor' ? 'Dr. Ananya Deshmukh' : role === 'patient' ? 'Aarav Mehta' : 'Rohan Kulkarni'}`, 'info');
  };

  const logout = () => {
    setState((prev) => {
      const actorUser = prev.users.find((u) => u.id === prev.activeSession?.userId) ?? prev.users.find((u) => u.role === prev.currentRole) ?? prev.users[0];
      const entry: AuditLogEntry = {
        id: `aud-${Date.now()}`,
        timestamp: nowLabel(),
        actor: actorUser.name,
        role: prev.currentRole ?? 'doctor',
        patientId: prev.activePatientId,
        patientName: (prev.patients.find((p) => p.id === prev.activePatientId) ?? prev.patients[0]).name,
        action: 'Session Signed Out & Revoked',
        module: 'Security & Auth',
        details: 'Active session token cleared from browser storage.',
        severity: 'info',
      };
      return {
        ...prev,
        currentRole: null,
        activeSession: null,
        isSessionLocked: false,
        auditLogs: [entry, ...prev.auditLogs],
      };
    });
    setSourceViewerCitation(null);
  };

  const setActivePatientId = (id: string) => {
    setState((prev) => ({ ...prev, activePatientId: id }));
  };

  const setLanguage = (lang: LanguageCode) => {
    setState((prev) => ({ ...prev, language: lang }));
  };

  const resetDemoData = () => {
    const fresh = buildInitialState();
    const keepRole = state.currentRole ?? 'doctor';
    const keepUser = fresh.users.find((u) => u.role === keepRole) ?? fresh.users[0];
    const now = Date.now();
    fresh.currentRole = keepRole;
    fresh.activeSession = state.currentRole
      ? {
          token: generateSessionToken(),
          userId: keepUser.id,
          role: keepRole,
          startedAt: now,
          lastActivityAt: now,
          expiresAt: now + fresh.securitySettings.idleTimeoutMinutes * 60_000,
          deviceLabel: getDeviceLabel(),
          mfaVerified: Boolean(state.activeSession?.mfaVerified),
        }
      : null;
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem('tracecare_medminds_demo_v3');
    } catch {
      // ignore
    }
    setState(fresh);
    setSourceViewerCitation(null);
    showToast('Workspace data reset to initial state.', 'info');
  };

  const openSourceViewer = (citation: CitationRef) => {
    setSourceViewerCitation(citation);
    addAuditLog('Source Citation Inspected', 'Evidence Viewer', `Opened ${citation.label} — "${citation.highlightSnippet.slice(0, 60)}"`, 'info');
  };

  const closeSourceViewer = () => setSourceViewerCitation(null);

  const toggleConsent = (
    patientId: string,
    key: 'recordingConsent' | 'aiSummaryConsent' | 'reminderConsent' | 'crossDocSafetyConsent'
  ) => {
    setState((prev) => {
      const existing = prev.consents[patientId] ?? {
        patientId,
        patientName: (prev.patients.find((p) => p.id === patientId) ?? prev.patients[0]).name,
        recordingConsent: false,
        aiSummaryConsent: true,
        reminderConsent: true,
        crossDocSafetyConsent: true,
        updatedAt: nowLabel(),
        method: 'Digital Portal Opt-In (Demo)',
      };
      const newVal = !existing[key];
      const updated: ConsentState = {
        ...existing,
        [key]: newVal,
        updatedAt: nowLabel(),
      };
      const labels: Record<typeof key, string> = {
        recordingConsent: 'Consultation Recording Consent',
        aiSummaryConsent: 'AI Summary Consent',
        reminderConsent: 'Follow-Up Reminder Consent',
        crossDocSafetyConsent: 'Cross-Document Safety Consent',
      };
      const audit = makeAuditEntry(
        prev,
        `${labels[key]} ${newVal ? 'Enabled' : 'Revoked'}`,
        'Consent Management',
        `Updated for ${updated.patientName} at ${updated.updatedAt}.`,
        newVal ? 'success' : 'warning',
        patientId
      );
      return {
        ...prev,
        consents: { ...prev.consents, [patientId]: updated },
        auditLogs: [audit, ...prev.auditLogs],
      };
    });
    showToast('Consent preference saved & logged to audit trail.', 'success');
  };

  const toggleTranscriptBookmark = (lineId: string) => {
    setState((prev) => ({
      ...prev,
      transcript: prev.transcript.map((l) => (l.id === lineId ? { ...l, bookmarked: !l.bookmarked } : l)),
    }));
  };

  const appendLiveTranscriptLine = (
    speaker: 'Doctor' | 'Patient',
    text: string,
    lang: LanguageCode,
    tag?: TranscriptLine['tag']
  ) => {
    const clean = text.trim();
    if (!clean) return;
    const d = new Date();
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    setState((prev) => {
      const doctorName = prev.users.find((u) => u.role === 'doctor')?.name ?? 'Dr. Ananya Deshmukh';
      const patientName = prev.patients.find((p) => p.id === prev.activePatientId)?.name ?? 'Patient';
      const newLine: TranscriptLine = {
        id: `tr-live-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp: `${mm}:${ss}`,
        speaker,
        speakerName: speaker === 'Doctor' ? doctorName : patientName,
        text: {
          en: lang === 'en' ? clean : clean,
          hi: lang === 'hi' ? clean : clean,
          mr: lang === 'mr' ? clean : clean,
        },
        tag,
      };
      return {
        ...prev,
        transcript: [...prev.transcript, newLine],
        auditLogs: [
          makeAuditEntry(
            prev,
            'Live Voice Utterance Captured',
            'Consultation Memory',
            `${speaker} (${lang.toUpperCase()}): "${clean.slice(0, 80)}${clean.length > 80 ? '…' : ''}"`,
            'info'
          ),
          ...prev.auditLogs,
        ],
      };
    });
  };

  const saveTranscriptToRecord = (patientId: string, durationLabel: string) => {
    const ts = nowLabel();
    setState((prev) => {
      const evt: TimelineEvent = {
        id: `tl-tr-${Date.now()}`,
        patientId,
        date: '2026-12-20',
        time: ts.split(' ').slice(1).join(' '),
        type: 'visit',
        title: `Simulated Consultation Memory Saved (${durationLabel})`,
        summary: 'Consent-verified simulated doctor–patient transcript attached to patient record.',
        actor: 'TraceCare Simulated Scribe',
        sourceId: patientId === 'pat-aarav' ? 'doc-transcript-today' : undefined,
        citationLabel: patientId === 'pat-aarav' ? '[Transcript, 02:15]' : undefined,
        highlightSnippet: patientId === 'pat-aarav' ? 'review both documents directly before making any medication decision' : undefined,
      };
      return {
        ...prev,
        timeline: [evt, ...prev.timeline],
        auditLogs: [
          makeAuditEntry(prev, 'Simulated Transcript Saved', 'Consultation Memory', `Saved simulated transcript (${durationLabel}) to patient timeline.`, 'success', patientId),
          ...prev.auditLogs,
        ],
      };
    });
    showToast(`Simulated transcript (${durationLabel}) saved to timeline.`, 'success');
  };

  const markSummaryGenerated = (patientId: string) => {
    const ts = nowLabel();
    setState((prev) => ({
      ...prev,
      summaryGeneratedAt: { ...prev.summaryGeneratedAt, [patientId]: ts },
      auditLogs: [
        makeAuditEntry(prev, 'AI Clinical Summary Generated', 'AI Clinical Summary', `Simulated cited summary synthesized with verified source anchors at ${ts}.`, 'success', patientId),
        ...prev.auditLogs,
      ],
    }));
    showToast('Simulated cited clinical summary generated.', 'success');
  };

  const saveSoapNote = (note: SoapNote, actionLabel?: string, severity: AuditLogEntry['severity'] = 'info') => {
    const ts = nowLabel();
    setState((prev) => {
      const actorUser = prev.users.find((u) => u.role === (prev.currentRole ?? 'doctor')) ?? prev.users[0];
      const prevNote = prev.soapNotes[note.patientId];
      const historyEntry = {
        version: note.version,
        status: note.status,
        timestamp: ts,
        actor: note.status === 'Approved' ? note.approvedBy ?? actorUser.name : actorUser.name,
        note:
          note.status === 'Rejected' && note.rejectionReason
            ? `Rejected: ${note.rejectionReason}`
            : actionLabel ?? `Updated (${note.status})`,
      };
      const updatedNote: SoapNote = {
        ...note,
        history: [historyEntry, ...(prevNote?.history ?? note.history ?? [])],
      };

      const updatedTimeline = [...prev.timeline];
      let updatedAppointments = prev.appointments;
      if (note.status === 'Approved') {
        updatedTimeline.unshift({
          id: `tl-${Date.now()}`,
          patientId: note.patientId,
          date: '2026-12-20',
          time: ts.split(' ').slice(1).join(' '),
          type: 'visit',
          title: 'SOAP Clinical Note Approved & Signed',
          summary: `Signed by ${updatedNote.approvedBy ?? 'Dr. Ananya Deshmukh'} (v${updatedNote.version}). Care instructions unlocked for patient portal.`,
          actor: updatedNote.approvedBy ?? 'Dr. Ananya Deshmukh',
          sourceId: note.citations[0]?.sourceId,
          citationLabel: note.citations[0]?.label,
          highlightSnippet: note.citations[0]?.highlightSnippet,
        });
        updatedAppointments = prev.appointments.map((a) =>
          a.patientId === note.patientId && a.date === '2026-12-20' && a.status === 'In Consultation'
            ? { ...a, status: 'Completed' }
            : a
        );
      }

      return {
        ...prev,
        soapNotes: { ...prev.soapNotes, [note.patientId]: updatedNote },
        timeline: updatedTimeline,
        appointments: updatedAppointments,
        auditLogs: actionLabel
          ? [makeAuditEntry(prev, actionLabel, 'SOAP Notes', `Status: ${note.status} · Version v${note.version}`, severity, note.patientId), ...prev.auditLogs]
          : prev.auditLogs,
      };
    });
    if (actionLabel) {
      showToast(`${actionLabel} (${note.status})`, severity === 'warning' ? 'warning' : 'success');
    }
  };

  const verifyConflict = (conflictId: string, status: MedicationConflict['status'], note: string) => {
    const ts = nowLabel();
    setState((prev) => {
      const target = prev.conflicts.find((c) => c.id === conflictId);
      const updatedConflicts = prev.conflicts.map((c) =>
        c.id === conflictId
          ? {
              ...c,
              status,
              verifiedBy: 'Dr. Ananya Deshmukh',
              verifiedAt: ts,
              verificationNote: note,
            }
          : c
      );

      // Sync medication status in patient record so badges stay consistent
      const updatedPatients = target
        ? prev.patients.map((p) => {
            if (p.id !== target.patientId) return p;
            const medNamePrefix = target.medicationName.split(' ')[0].toLowerCase();
            return {
              ...p,
              medications: p.medications.map((m) =>
                m.name.toLowerCase().includes(medNamePrefix)
                  ? {
                      ...m,
                      status: (status === 'Needs Doctor Verification' ? 'Conflict' : 'Verified') as
                        | 'Conflict'
                        | 'Verified',
                    }
                  : m
              ),
            };
          })
        : prev.patients;

      const updatedTimeline = target
        ? [
            {
              id: `tl-cnf-${Date.now()}`,
              patientId: target.patientId,
              date: '2026-12-20',
              time: ts.split(' ').slice(1).join(' '),
              type: 'alert' as const,
              title: `Safety Conflict Reviewed: ${target.medicationName}`,
              summary: `Outcome: ${status}. Physician note: ${note}`,
              actor: 'Dr. Ananya Deshmukh',
              sourceId: target.sourceA.citation.sourceId,
              citationLabel: target.sourceA.citation.label,
              highlightSnippet: target.sourceA.citation.highlightSnippet,
            },
            ...prev.timeline,
          ]
        : prev.timeline;

      const audit = makeAuditEntry(
        prev,
        `Medication Conflict Verified: ${target?.medicationName ?? ''}`,
        'Safety & Conflicts',
        `Resolution: ${status}. Physician note: ${note}`,
        'success',
        target?.patientId
      );
      return {
        ...prev,
        patients: updatedPatients,
        conflicts: updatedConflicts,
        timeline: updatedTimeline,
        auditLogs: [audit, ...prev.auditLogs],
      };
    });
    showToast('Physician verification saved, medication badge updated & logged.', 'success');
  };

  const setAdherenceDoseStatus = (
    patientId: string,
    checklistId: string,
    status: 'Pending' | 'Taken' | 'Skipped' | 'Snoozed'
  ) => {
    const timeOnly = nowLabel().split(' ').slice(1).join(' ');
    setState((prev) => {
      let targetLabel = '';
      const patients = prev.patients.map((p) => {
        if (p.id !== patientId) return p;
        const checklist = p.adherenceChecklist.map((item) => {
          if (item.id !== checklistId) return item;
          targetLabel = item.label;
          const wasTaken = Boolean(item.taken || item.status === 'Taken');
          const willBeTaken = status === 'Taken';
          let nextStock = item.pillsRemaining;
          if (typeof nextStock === 'number') {
            if (!wasTaken && willBeTaken) nextStock = Math.max(0, nextStock - 1);
            else if (wasTaken && !willBeTaken) nextStock = nextStock + 1;
          }
          return {
            ...item,
            taken: willBeTaken,
            status,
            takenAt: willBeTaken ? `Taken ${timeOnly}` : status === 'Snoozed' ? `Snoozed ${timeOnly}` : undefined,
            pillsRemaining: nextStock,
            snoozeUntil: status === 'Snoozed' ? item.snoozeUntil ?? null : null,
            snoozeMinutes: status === 'Snoozed' ? item.snoozeMinutes : undefined,
          };
        });
        const takenCount = checklist.filter((i) => i.taken || i.status === 'Taken').length;
        const pct = checklist.length > 0 ? Math.round((takenCount / checklist.length) * 100) : 0;
        const adherenceSeries = p.adherenceSeries.map((pt, idx) =>
          idx === p.adherenceSeries.length - 1
            ? { ...pt, percent: pct, taken: takenCount, scheduled: checklist.length }
            : pt
        );
        return { ...p, adherenceChecklist: checklist, adherenceSeries };
      });
      return {
        ...prev,
        patients,
        auditLogs: [
          makeAuditEntry(
            prev,
            `Dose Marked ${status}`,
            'Medicine Tracker',
            `${targetLabel || checklistId} updated to ${status} at ${timeOnly}.`,
            status === 'Taken' ? 'success' : status === 'Skipped' ? 'warning' : 'info',
            patientId
          ),
          ...prev.auditLogs,
        ],
      };
    });
    showToast(
      status === 'Taken'
        ? 'Dose marked taken & pill count updated.'
        : status === 'Snoozed'
        ? 'Dose snoozed for later today.'
        : status === 'Skipped'
        ? 'Dose logged as skipped.'
        : 'Dose reset to pending.',
      status === 'Skipped' ? 'warning' : 'success'
    );
  };

  const toggleAdherenceDose = (patientId: string, checklistId: string) => {
    const patient = state.patients.find((p) => p.id === patientId);
    const target = patient?.adherenceChecklist.find((i) => i.id === checklistId);
    const isTaken = Boolean(target?.taken || target?.status === 'Taken');
    setAdherenceDoseStatus(patientId, checklistId, isTaken ? 'Pending' : 'Taken');
  };

  const snoozeDoseWithTimer = (patientId: string, checklistId: string, minutes: number) => {
    const ms = minutes < 1 ? Math.round(minutes * 60_000) : minutes * 60_000;
    const until = Date.now() + ms;
    const labelTime = minutes < 1 ? `${Math.round(minutes * 60)}s demo` : `${minutes} min`;
    setState((prev) => {
      let doseName = '';
      const patients = prev.patients.map((p) => {
        if (p.id !== patientId) return p;
        return {
          ...p,
          adherenceChecklist: p.adherenceChecklist.map((item) => {
            if (item.id !== checklistId) return item;
            doseName = item.label;
            return {
              ...item,
              taken: false,
              status: 'Snoozed' as const,
              takenAt: `Snoozed (${labelTime})`,
              snoozeUntil: until,
              snoozeMinutes: minutes,
            };
          }),
        };
      });
      return {
        ...prev,
        patients,
        auditLogs: [
          makeAuditEntry(
            prev,
            'Smart Snooze Armed',
            'Medicine Tracker',
            `Reminder for ${doseName || checklistId} snoozed for ${labelTime}.`,
            'info',
            patientId
          ),
          ...prev.auditLogs,
        ],
      };
    });
    showToast(`Smart reminder snoozed for ${labelTime}.`, 'info');
  };

  const updateDoseStockAndPack = (
    patientId: string,
    checklistId: string,
    patch: { pillsRemaining?: number; stripSize?: number; stripPriceInr?: number; dosesPerDay?: number }
  ) => {
    setState((prev) => ({
      ...prev,
      patients: prev.patients.map((p) =>
        p.id !== patientId
          ? p
          : {
              ...p,
              adherenceChecklist: p.adherenceChecklist.map((item) =>
                item.id !== checklistId ? item : { ...item, ...patch }
              ),
            }
      ),
      auditLogs: [
        makeAuditEntry(
          prev,
          'Pharmacy Pack Updated',
          'Medicine Tracker',
          `Updated supply/strip pricing for dose ${checklistId}.`,
          'info',
          patientId
        ),
        ...prev.auditLogs,
      ],
    }));
    showToast('Refill pack & cost estimate updated.', 'success');
  };

  const sendCaregiverCheckIn = (patientId: string, note: string) => {
    const clean = note.trim();
    if (!clean) return;
    const ts = nowLabel();
    setState((prev) => {
      const target = prev.patients.find((p) => p.id === patientId);
      const evt: TimelineEvent = {
        id: `tl-cg-${Date.now()}`,
        patientId,
        date: '2026-12-20',
        time: ts.split(' ').slice(1).join(' '),
        type: 'reminder',
        title: 'Caregiver Family Check-In Logged',
        summary: clean,
        actor: target?.emergencyContact.split('—')[0].trim() || 'Family Caregiver',
      };
      return {
        ...prev,
        timeline: [evt, ...prev.timeline],
        auditLogs: [
          makeAuditEntry(
            prev,
            'Caregiver Check-In Shared',
            'Caregiver Sync',
            clean,
            'success',
            patientId
          ),
          ...prev.auditLogs,
        ],
      };
    });
    showToast('Caregiver check-in logged to patient timeline.', 'success');
  };

  const addAdherenceDose = (patientId: string, dose: Omit<AdherenceDose, 'id' | 'taken'>) => {
    setState((prev) => {
      const patients = prev.patients.map((p) => {
        if (p.id !== patientId) return p;
        const newItem: AdherenceDose = {
          ...dose,
          id: `adh-${Date.now()}`,
          taken: false,
          status: 'Pending',
        };
        const checklist = [...p.adherenceChecklist, newItem];
        const takenCount = checklist.filter((i) => i.taken || i.status === 'Taken').length;
        const pct = checklist.length > 0 ? Math.round((takenCount / checklist.length) * 100) : 0;
        const adherenceSeries = p.adherenceSeries.map((pt, idx) =>
          idx === p.adherenceSeries.length - 1
            ? { ...pt, percent: pct, taken: takenCount, scheduled: checklist.length }
            : pt
        );
        return { ...p, adherenceChecklist: checklist, adherenceSeries };
      });
      return {
        ...prev,
        patients,
        auditLogs: [
          makeAuditEntry(
            prev,
            'Medicine Schedule Added',
            'Medicine Tracker',
            `Added "${dose.label}" (${dose.schedule}).`,
            'success',
            patientId
          ),
          ...prev.auditLogs,
        ],
      };
    });
    showToast(`Added "${dose.label}" to daily medicine tracker.`, 'success');
  };

  const removeAdherenceDose = (patientId: string, checklistId: string) => {
    setState((prev) => {
      const patients = prev.patients.map((p) => {
        if (p.id !== patientId) return p;
        const checklist = p.adherenceChecklist.filter((i) => i.id !== checklistId);
        const takenCount = checklist.filter((i) => i.taken || i.status === 'Taken').length;
        const pct = checklist.length > 0 ? Math.round((takenCount / checklist.length) * 100) : 0;
        const adherenceSeries = p.adherenceSeries.map((pt, idx) =>
          idx === p.adherenceSeries.length - 1
            ? { ...pt, percent: pct, taken: takenCount, scheduled: checklist.length }
            : pt
        );
        return { ...p, adherenceChecklist: checklist, adherenceSeries };
      });
      return {
        ...prev,
        patients,
        auditLogs: [
          makeAuditEntry(
            prev,
            'Medicine Schedule Removed',
            'Medicine Tracker',
            `Removed scheduled dose ${checklistId}.`,
            'info',
            patientId
          ),
          ...prev.auditLogs,
        ],
      };
    });
    showToast('Removed dose from daily schedule.', 'info');
  };

  const requestRefillReminder = (patientId: string, medicineLabel: string) => {
    const ts = nowLabel();
    const patient = state.patients.find((p) => p.id === patientId);
    const patientName = patient?.name ?? activePatient.name;
    const newRem: FollowUpReminder = {
      id: `rem-refill-${Date.now()}`,
      patientId,
      patientName,
      category: 'Prescription Renewal',
      title: `Refill Request: ${medicineLabel}`,
      scheduledFor: '2026-12-23 · 10:00 AM',
      channel: 'Simulated In-App',
      doctorApproved: false,
      patientConfirmed: true,
      patientConfirmedAt: ts,
      deliveryStatus: 'Awaiting Approvals',
      lastActionNote: 'Low-stock refill requested from Patient Portal Medicine Tracker — awaiting doctor sign-off.',
    };
    setState((prev) => ({
      ...prev,
      reminders: [newRem, ...prev.reminders],
      auditLogs: [
        makeAuditEntry(
          prev,
          'Prescription Refill Requested',
          'Medicine Tracker',
          `Patient requested renewal reminder for ${medicineLabel}.`,
          'warning',
          patientId
        ),
        ...prev.auditLogs,
      ],
    }));
    showToast(`Refill request sent for ${medicineLabel} (pending doctor approval).`, 'success');
  };

  const submitPatientIntake = (
    patientId: string,
    intake: { chiefComplaint: string; symptoms: string; duration: string; feeling: string; method: 'Voice (Live)' | 'Voice (Simulated)' | 'Form' }
  ) => {
    const ts = nowLabel();
    setState((prev) => {
      const patients = prev.patients.map((p) =>
        p.id === patientId
          ? {
              ...p,
              intakeSubmissions: [{ id: `int-${Date.now()}`, date: ts, ...intake }, ...p.intakeSubmissions],
            }
          : p
      );
      const timelineEvent: TimelineEvent = {
        id: `tl-${Date.now()}`,
        patientId,
        date: '2026-12-20',
        time: ts.split(' ').slice(1).join(' '),
        type: 'intake',
        title: `${intake.method} Intake Submitted`,
        summary: `${intake.chiefComplaint} (${intake.duration}).`,
        actor: 'Patient Portal',
      };
      return {
        ...prev,
        patients,
        timeline: [timelineEvent, ...prev.timeline],
        auditLogs: [
          makeAuditEntry(prev, 'Patient Pre-Visit Intake Saved', 'Patient Portal', `Chief complaint: ${intake.chiefComplaint}`, 'success', patientId),
          ...prev.auditLogs,
        ],
      };
    });
    showToast('Pre-visit intake added to patient timeline.', 'success');
  };

  const uploadMockReport = (patientId: string, title: string, reportType: SourceDocument['type'], summaryText: string) => {
    const docId = `doc-upl-${Date.now()}`;
    const ts = nowLabel();
    const newDoc: SourceDocument = {
      id: docId,
      patientId,
      title,
      type: reportType,
      date: '2026-12-20',
      author: 'Uploaded via TraceCare Portal (Demo)',
      facility: 'External Diagnostic Upload',
      pages: 1,
      verified: false,
      fullText: [
        {
          pageOrTime: 'p.1',
          heading: 'Uploaded Document Preview (Simulated)',
          content: summaryText,
          highlightTokens: ['Key finding'],
        },
      ],
    };
    const newEvent: TimelineEvent = {
      id: `tl-${Date.now()}`,
      patientId,
      date: '2026-12-20',
      time: ts.split(' ').slice(1).join(' '),
      type: 'upload',
      title: `Report Uploaded: ${title}`,
      summary: summaryText.slice(0, 120),
      actor: 'Patient Portal Upload',
      sourceId: docId,
      citationLabel: '[Upload, p.1]',
      highlightSnippet: 'Key finding',
    };
    setState((prev) => ({
      ...prev,
      documents: [newDoc, ...prev.documents],
      timeline: [newEvent, ...prev.timeline],
      auditLogs: [
        makeAuditEntry(prev, 'Mock Report Uploaded', 'Patient Health Record', `Uploaded "${title}" (${reportType})`, 'info', patientId),
        ...prev.auditLogs,
      ],
    }));
    showToast(`Uploaded "${title}" to patient record.`, 'success');
  };

  const confirmAppointmentByPatient = (appointmentId: string) => {
    setState((prev) => ({
      ...prev,
      confirmedAppointmentIds: prev.confirmedAppointmentIds.includes(appointmentId)
        ? prev.confirmedAppointmentIds
        : [...prev.confirmedAppointmentIds, appointmentId],
      auditLogs: [
        makeAuditEntry(prev, 'Appointment Confirmed by Patient', 'Patient Portal', `Appointment ${appointmentId} marked confirmed.`),
        ...prev.auditLogs,
      ],
    }));
    showToast('Appointment attendance confirmed.', 'success');
  };

  const updateAppointmentStatus = (appointmentId: string, status: Appointment['status']) => {
    setState((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) => (a.id === appointmentId ? { ...a, status } : a)),
      auditLogs: [
        makeAuditEntry(prev, 'Appointment Status Updated', 'Admin Queue', `Appointment ${appointmentId} moved to "${status}".`),
        ...prev.auditLogs,
      ],
    }));
    showToast(`Appointment status updated to ${status}.`, 'info');
  };

  const doctorApproveReminder = (reminderId: string) => {
    const ts = nowLabel();
    setState((prev) => {
      const reminders = prev.reminders.map((r) => {
        if (r.id !== reminderId) return r;
        const ready = r.patientConfirmed;
        return {
          ...r,
          doctorApproved: true,
          doctorApprovedAt: ts,
          deliveryStatus: (ready ? 'Ready to Queue' : 'Awaiting Approvals') as FollowUpReminder['deliveryStatus'],
          lastActionNote: ready
            ? 'Doctor approved & patient confirmed — ready to queue simulated reminder.'
            : 'Approved by Dr. Deshmukh — awaiting patient confirmation.',
        };
      });
      return {
        ...prev,
        reminders,
        auditLogs: [
          makeAuditEntry(prev, 'Reminder Approved by Doctor', 'Follow-Up Reminders', `Reminder ${reminderId} approved by clinician.`, 'success'),
          ...prev.auditLogs,
        ],
      };
    });
    showToast('Doctor approval recorded for reminder.', 'success');
  };

  const patientConfirmReminder = (reminderId: string) => {
    const ts = nowLabel();
    setState((prev) => {
      const reminders = prev.reminders.map((r) => {
        if (r.id !== reminderId) return r;
        const ready = r.doctorApproved;
        return {
          ...r,
          patientConfirmed: true,
          patientConfirmedAt: ts,
          deliveryStatus: (ready ? 'Ready to Queue' : 'Awaiting Approvals') as FollowUpReminder['deliveryStatus'],
          lastActionNote: ready
            ? 'Dual gates satisfied — ready for simulated dispatch.'
            : 'Confirmed by patient — awaiting doctor approval.',
        };
      });
      return {
        ...prev,
        reminders,
        auditLogs: [
          makeAuditEntry(prev, 'Reminder Confirmed by Patient', 'Patient Portal', `Reminder ${reminderId} confirmed by patient.`, 'success'),
          ...prev.auditLogs,
        ],
      };
    });
    showToast('Patient confirmation recorded.', 'success');
  };

  const dispatchSimulatedReminder = (reminderId: string) => {
    const ts = nowLabel();
    const targetCheck = state.reminders.find((r) => r.id === reminderId);
    if (!targetCheck) return;
    if (!targetCheck.doctorApproved || !targetCheck.patientConfirmed) {
      showToast('Both doctor approval and patient confirmation are required first.', 'warning');
      return;
    }
    if (state.consents[targetCheck.patientId]?.reminderConsent === false) {
      showToast('Reminder consent is currently paused for this patient.', 'warning');
      return;
    }

    setState((prev) => {
      const target = prev.reminders.find((r) => r.id === reminderId);
      if (!target) return prev;
      const reminders = prev.reminders.map((r) =>
        r.id === reminderId
          ? {
              ...r,
              deliveryStatus: 'Delivered (Simulated)' as const,
              lastActionNote: `Simulated ${r.channel} delivery logged at ${ts} (no external message sent).`,
            }
          : r
      );
      const newLog: DeliveryLog = {
        id: `dlv-${Date.now()}`,
        reminderId: target.id,
        patientName: target.patientName,
        category: target.category,
        channel: target.channel,
        messagePreview: `${target.title} — scheduled ${target.scheduledFor} (Simulated prototype delivery).`,
        sentAt: ts,
        status: 'Delivered (Simulated)',
      };
      return {
        ...prev,
        reminders,
        deliveryLogs: [newLog, ...prev.deliveryLogs],
        auditLogs: [
          makeAuditEntry(prev, 'Simulated Reminder Dispatched', 'Follow-Up Reminders', `Logged mock ${target.channel} delivery for "${target.title}".`, 'success', target.patientId),
          ...prev.auditLogs,
        ],
      };
    });
    showToast('Simulated delivery logged (no real SMS/email sent).', 'success');
  };

  const simulateReminderBounce = (reminderId: string) => {
    const ts = nowLabel();
    setState((prev) => {
      const target = prev.reminders.find((r) => r.id === reminderId);
      if (!target) return prev;
      const nextRetry = (target.retryCount ?? 0) + 1;
      const reminders = prev.reminders.map((r) =>
        r.id === reminderId
          ? {
              ...r,
              deliveryStatus: 'Failed — Retry Needed' as const,
              retryCount: nextRetry,
              lastActionNote: `Simulated transient gateway bounce at ${ts} (attempt ${nextRetry}) — queued for safe retry.`,
            }
          : r
      );
      return {
        ...prev,
        reminders,
        auditLogs: [
          makeAuditEntry(
            prev,
            'Reminder Bounce Simulated',
            'Follow-Up Reminders',
            `Transient delivery failure simulated for "${target.title}" (retry queued).`,
            'warning',
            target.patientId
          ),
          ...prev.auditLogs,
        ],
      };
    });
    showToast('Simulated delivery failure — Retry queued safely.', 'warning');
  };

  const retryReminderDispatch = (reminderId: string) => {
    const ts = nowLabel();
    setState((prev) => {
      const target = prev.reminders.find((r) => r.id === reminderId);
      if (!target) return prev;
      const attempt = (target.retryCount ?? 1) + 1;
      const reminders = prev.reminders.map((r) =>
        r.id === reminderId
          ? {
              ...r,
              deliveryStatus: 'Delivered (Simulated)' as const,
              retryCount: attempt,
              lastActionNote: `Retry #${attempt} succeeded at ${ts} via ${r.channel} (simulated — no external message sent).`,
            }
          : r
      );
      const newLog: DeliveryLog = {
        id: `dlv-retry-${Date.now()}`,
        reminderId: target.id,
        patientName: target.patientName,
        category: target.category,
        channel: target.channel,
        messagePreview: `[RETRY #${attempt}] ${target.title} — scheduled ${target.scheduledFor} (Simulated).`,
        sentAt: ts,
        status: 'Delivered (Simulated)',
      };
      return {
        ...prev,
        reminders,
        deliveryLogs: [newLog, ...prev.deliveryLogs],
        auditLogs: [
          makeAuditEntry(
            prev,
            'Reminder Retry Succeeded',
            'Follow-Up Reminders',
            `Retry attempt #${attempt} delivered "${target.title}" (simulated).`,
            'success',
            target.patientId
          ),
          ...prev.auditLogs,
        ],
      };
    });
    showToast('Reminder retry succeeded & logged.', 'success');
  };

  const purgeAudioBufferLog = (patientId: string, durationLabel: string) => {
    setState((prev) => ({
      ...prev,
      auditLogs: [
        makeAuditEntry(
          prev,
          'Raw Audio Purged (DPDP)',
          'Consultation Memory',
          `Temporary audio buffer (${durationLabel}) deleted immediately after text extraction — 0 audio files retained.`,
          'success',
          patientId
        ),
        ...prev.auditLogs,
      ],
    }));
    showToast('DPDP privacy: raw audio buffer deleted after transcription.', 'success');
  };

  const sendForecastReportToDoctor = (patientId: string) => {
    const ts = nowLabel();
    setState((prev) => {
      const target = prev.patients.find((p) => p.id === patientId);
      const evt: TimelineEvent = {
        id: `tl-fc-${Date.now()}`,
        patientId,
        date: '2026-12-20',
        time: ts.split(' ').slice(1).join(' '),
        type: 'lab',
        title: 'Predicted vs Actual Health Forecast Sent to Doctor',
        summary: 'Illustrative non-clinical adherence & glucose trajectory report shared for physician review (not validated for dosing).',
        actor: 'TraceCare Progress Engine',
      };
      return {
        ...prev,
        timeline: [evt, ...prev.timeline],
        auditLogs: [
          makeAuditEntry(
            prev,
            'Forecast Report Shared with MD',
            'Health Progress',
            `Illustrative predicted-vs-actual summary attached for ${target?.primaryPhysician ?? 'attending doctor'}.`,
            'info',
            patientId
          ),
          ...prev.auditLogs,
        ],
      };
    });
    showToast('Illustrative forecast report sent to doctor timeline.', 'success');
  };

  const createDraftReminder = (
    rem: Omit<FollowUpReminder, 'id' | 'doctorApproved' | 'patientConfirmed' | 'deliveryStatus' | 'lastActionNote'>
  ) => {
    const newRem: FollowUpReminder = {
      ...rem,
      id: `rem-${Date.now()}`,
      doctorApproved: false,
      patientConfirmed: false,
      deliveryStatus: 'Awaiting Approvals',
      lastActionNote: 'Created as draft — requires both doctor approval and patient confirmation.',
    };
    setState((prev) => ({
      ...prev,
      reminders: [newRem, ...prev.reminders],
      auditLogs: [
        makeAuditEntry(prev, 'Draft Reminder Created', 'Follow-Up Reminders', `Created "${rem.title}" (${rem.category}).`, 'info', rem.patientId),
        ...prev.auditLogs,
      ],
    }));
    showToast('Draft reminder created — awaiting dual approval.', 'info');
  };

  const addMeasurement = (
    patientId: string,
    m: { hba1c: number; fastingGlucose: number; systolicBp: number; diastolicBp: number; weightKg: number }
  ) => {
    setState((prev) => {
      const patients = prev.patients.map((p) => {
        if (p.id !== patientId) return p;
        const actuals = p.measurements.filter((x) => !x.isForecast);
        const forecasts = p.measurements.filter((x) => x.isForecast);
        const newPoint = {
          date: '2026-12-20',
          label: 'Dec 20',
          ...m,
        };
        return { ...p, measurements: [...actuals, newPoint, ...forecasts] };
      });
      return {
        ...prev,
        patients,
        auditLogs: [
          makeAuditEntry(prev, 'Health Measurement Logged', 'Health Progress', `HbA1c ${m.hba1c}%, Glucose ${m.fastingGlucose} mg/dL, BP ${m.systolicBp}/${m.diastolicBp}.`, 'info', patientId),
          ...prev.auditLogs,
        ],
      };
    });
    showToast('Synthetic measurement added to progress chart.', 'success');
  };

  const toggleUserStatus = (userId: string) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === userId ? { ...u, status: u.status === 'Active' ? 'Inactive' : 'Active' } : u
      ),
      auditLogs: [
        makeAuditEntry(prev, 'User Status Toggled', 'Admin Console', `Updated access status for staff user ${userId}.`, 'warning'),
        ...prev.auditLogs,
      ],
    }));
    showToast('Staff access status updated.', 'info');
  };

  const addPatient = (input: {
    name: string;
    age: number;
    sex: 'Male' | 'Female';
    bloodGroup: string;
    phone: string;
    primaryCondition: string;
    allergy?: string;
  }): string => {
    const newId = `pat-${Date.now()}`;
    const mrn = `TC-2026-${Math.floor(1200 + Math.random() * 799)}`;
    const initials = input.name
      .trim()
      .split(/\s+/)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('')
      .slice(0, 2) || 'PT';
    const docId = `doc-init-${Date.now()}`;

    const newDoc: SourceDocument = {
      id: docId,
      patientId: newId,
      title: `Baseline Intake Summary — ${input.name}`,
      type: 'Visit Note',
      date: '2026-12-20',
      author: 'Dr. Ananya Deshmukh, MD',
      facility: 'TraceCare Multispecialty Clinic',
      pages: 1,
      verified: true,
      fullText: [
        {
          pageOrTime: 'p.1',
          heading: 'Initial Registration & Baseline Note',
          content: `${input.age}-year-old ${input.sex.toLowerCase()} newly registered in TraceCare. Primary presenting condition: ${input.primaryCondition}. Blood group: ${input.bloodGroup}. ${input.allergy ? `Recorded allergy: ${input.allergy}.` : 'No known drug allergies reported at intake.'}`,
          highlightTokens: [input.primaryCondition, ...(input.allergy ? [input.allergy] : [])],
        },
      ],
    };

    const newPatient: PatientRecord = {
      id: newId,
      mrn,
      name: input.name.trim(),
      age: input.age,
      sex: input.sex,
      bloodGroup: input.bloodGroup,
      phone: input.phone.trim() || '+91 98230 09999',
      email: `${input.name.trim().toLowerCase().replace(/\s+/g, '.')}@tracecare.demo`,
      address: 'Pune, Maharashtra',
      emergencyContact: 'Pending front-desk verification',
      primaryPhysician: 'Dr. Ananya Deshmukh',
      primaryConditions: [input.primaryCondition.trim()],
      lastVisitDate: '2026-12-20',
      nextVisitDate: '2027-01-20',
      avatarInitials: initials,
      riskLevel: 'Low',
      allergies: input.allergy?.trim()
        ? [
            {
              id: `alg-${Date.now()}`,
              substance: input.allergy.trim(),
              reaction: 'Patient-reported at intake',
              severity: 'Moderate',
              recordedDate: '2026-12-20',
              sourceId: docId,
              citationLabel: '[Intake Note, p.1]',
              highlightSnippet: input.allergy.trim(),
            },
          ]
        : [],
      medications: [],
      previousConsultations: [],
      measurements: [
        {
          date: '2026-12-20',
          label: 'Dec 20',
          hba1c: 5.6,
          fastingGlucose: 98,
          systolicBp: 122,
          diastolicBp: 78,
          weightKg: 70.0,
        },
      ],
      adherenceSeries: [
        { day: 'Mon', percent: 100, taken: 1, scheduled: 1 },
        { day: 'Tue', percent: 100, taken: 1, scheduled: 1 },
        { day: 'Wed', percent: 100, taken: 1, scheduled: 1 },
        { day: 'Thu', percent: 100, taken: 1, scheduled: 1 },
        { day: 'Fri', percent: 100, taken: 1, scheduled: 1 },
        { day: 'Sat', percent: 100, taken: 1, scheduled: 1 },
        { day: 'Sun', percent: 100, taken: 1, scheduled: 1 },
      ],
      adherenceChecklist: [],
      summaryFacts: [
        {
          id: `sf-${Date.now()}`,
          category: 'overview',
          text: `${input.age}-year-old ${input.sex.toLowerCase()} newly registered for ${input.primaryCondition}.`,
          citation: {
            sourceId: docId,
            label: '[Intake Note, p.1]',
            pageOrTime: 'p.1',
            highlightSnippet: input.primaryCondition,
          },
        },
      ],
      careInstructions: [],
      intakeSubmissions: [],
    };

    const newEvent: TimelineEvent = {
      id: `tl-${Date.now()}`,
      patientId: newId,
      date: '2026-12-20',
      time: nowLabel().split(' ').slice(1).join(' '),
      type: 'intake',
      title: 'New Patient Profile Created',
      summary: `Registered ${input.name} (${mrn}) for ${input.primaryCondition}.`,
      actor: 'TraceCare Front Desk',
      sourceId: docId,
      citationLabel: '[Intake Note, p.1]',
      highlightSnippet: input.primaryCondition,
    };

    setState((prev) => ({
      ...prev,
      patients: [newPatient, ...prev.patients],
      documents: [newDoc, ...prev.documents],
      timeline: [newEvent, ...prev.timeline],
      activePatientId: newId,
      consents: {
        ...prev.consents,
        [newId]: {
          patientId: newId,
          patientName: newPatient.name,
          recordingConsent: false,
          aiSummaryConsent: true,
          reminderConsent: true,
          crossDocSafetyConsent: true,
          updatedAt: nowLabel(),
          method: 'Front Desk Registration',
        },
      },
      auditLogs: [
        makeAuditEntry(prev, 'New Patient Registered', 'Doctor Dashboard', `Registered ${newPatient.name} (${mrn}).`, 'success', newId),
        ...prev.auditLogs,
      ],
    }));
    showToast(`Registered ${input.name} (${mrn}) and switched chart.`, 'success');
    return newId;
  };

  const bookAppointment = (input: {
    patientId: string;
    date: string;
    time: string;
    type: string;
    clinician: string;
    room: string;
    reason: string;
    doctorId?: string;
    doctorCategory?: DoctorCategory;
    duration?: string;
    inputMethod?: 'Voice (Live)' | 'Voice (Simulated)' | 'Text';
    urgency?: AppointmentUrgency;
    report?: AppointmentReport;
    uploadedFile?: {
      name: string;
      excerpt: string;
    };
  }): Appointment => {
    const aptId = `apt-${Date.now()}`;
    const docId = input.uploadedFile ? `doc-prev-${Date.now()}` : undefined;
    const matchedDoc = state.doctors.find(
      (d) => d.id === input.doctorId || d.name === input.clinician
    );
    const patientRef = state.patients.find((p) => p.id === input.patientId) ?? state.patients[0];
    const resolvedReport: AppointmentReport | undefined = input.report
      ? {
          ...input.report,
          uploadedDocumentId: docId ?? input.report.uploadedDocumentId,
        }
      : undefined;

    const newApt: Appointment = {
      id: aptId,
      patientId: patientRef.id,
      patientName: patientRef.name,
      patientMrn: patientRef.mrn,
      date: input.date,
      time: input.time,
      type: input.type,
      clinician: input.clinician,
      doctorId: input.doctorId ?? matchedDoc?.id,
      doctorCategory: input.doctorCategory ?? matchedDoc?.category,
      room: input.room,
      status: 'Scheduled',
      reason: input.reason || input.type,
      duration: input.duration,
      inputMethod: input.inputMethod,
      urgency: input.urgency ?? resolvedReport?.treatmentNeeded,
      uploadedDocumentId: docId,
      report: resolvedReport,
    };

    setState((prev) => {
      const patient = prev.patients.find((p) => p.id === input.patientId) ?? prev.patients[0];
      const nextDocuments = [...prev.documents];
      if (input.uploadedFile && docId) {
        nextDocuments.unshift({
          id: docId,
          patientId: patient.id,
          title: `Previous Appointment Details — ${input.uploadedFile.name}`,
          type: 'Uploaded Report',
          date: input.date,
          author: patient.name,
          facility: 'Patient Pre-Visit Upload',
          pages: 1,
          verified: false,
          fullText: [
            {
              pageOrTime: 'p.1',
              heading: `Uploaded for ${input.clinician} (${newApt.doctorCategory ?? 'Consultation'})`,
              content: input.uploadedFile.excerpt,
              highlightTokens: [input.uploadedFile.name],
            },
          ],
        });
      }

      const nextTimeline = [...prev.timeline];
      if (resolvedReport) {
        const ts = nowLabel();
        nextTimeline.unshift({
          id: `tl-apt-${Date.now()}`,
          patientId: patient.id,
          date: input.date,
          time: input.time,
          type: 'visit',
          title: `Booked ${newApt.doctorCategory ?? ''} Appointment (${resolvedReport.treatmentNeeded})`,
          summary: `${input.clinician} · Issue: ${resolvedReport.symptomDescription.slice(0, 110)} · AI Cause: ${resolvedReport.predictedCause.slice(0, 120)}`,
          actor: patient.name,
          sourceId: docId,
          citationLabel: docId ? '[Uploaded Report, p.1]' : undefined,
          highlightSnippet: input.uploadedFile?.name,
        });
        void ts;
      }

      return {
        ...prev,
        appointments: [newApt, ...prev.appointments],
        documents: nextDocuments,
        timeline: nextTimeline,
        auditLogs: [
          makeAuditEntry(
            prev,
            resolvedReport ? `Appointment Booked (${resolvedReport.treatmentNeeded})` : 'Appointment Booked',
            'Scheduling',
            `${patient.name} booked ${input.clinician} (${newApt.doctorCategory ?? 'General'}) on ${input.date} at ${input.time}.`,
            resolvedReport?.treatmentNeeded === 'Urgent' ? 'warning' : 'success',
            patient.id
          ),
          ...prev.auditLogs,
        ],
      };
    });
    showToast(
      `Appointment booked with ${input.clinician} on ${input.date} at ${input.time}.`,
      'success'
    );
    return newApt;
  };

  const attachAppointmentReport = (appointmentId: string, report: AppointmentReport) => {
    setState((prev) => {
      const target = prev.appointments.find((a) => a.id === appointmentId);
      if (!target) return prev;
      return {
        ...prev,
        appointments: prev.appointments.map((a) =>
          a.id === appointmentId
            ? {
                ...a,
                urgency: report.treatmentNeeded,
                duration: report.duration || a.duration,
                inputMethod: report.inputMethod || a.inputMethod,
                report,
              }
            : a
        ),
        auditLogs: [
          makeAuditEntry(
            prev,
            `AI Report Generated (${report.treatmentNeeded})`,
            'Doctor Dashboard',
            `${report.aiEngine} generated summary for ${target.patientName} (${target.date} ${target.time}).`,
            report.treatmentNeeded === 'Urgent' ? 'warning' : 'success',
            target.patientId
          ),
          ...prev.auditLogs,
        ],
      };
    });
    showToast(
      `AI summary report saved (${report.aiEngine === 'Gemini API' ? `Gemini · ${report.aiModel ?? 'gemini-helium'}` : 'Local Fallback'}).`,
      'success'
    );
  };

  const verifyPasswordMatches = async (cred: AuthCredential, plain: string): Promise<boolean> => {
    if (cred.hashAlgo === 'seed') {
      return timingSafeEqual(seedPasswordDigest(plain, cred.salt), cred.passwordHash);
    }
    if (cred.hashAlgo === 'PBKDF2') {
      const derived = await hashPasswordPbkdf2(plain, cred.salt);
      return timingSafeEqual(derived.hash, cred.passwordHash);
    }
    const sha = await hashPasswordSha256(plain, cred.salt);
    return timingSafeEqual(sha, cred.passwordHash);
  };

  const makeLoginEntry = (
    userId: string,
    email: string,
    role: UserRole,
    method: LoginHistoryEntry['method'],
    status: LoginHistoryEntry['status']
  ): LoginHistoryEntry => ({
    id: `lh-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    userId,
    email,
    role,
    deviceLabel: getDeviceLabel(),
    timestamp: formatCurrentTimestamp(),
    method,
    status,
  });

  const authenticateCredentials = async (email: string, password: string): Promise<AuthResult> => {
    const normalized = email.trim().toLowerCase();
    const cred = state.credentials.find((c) => c.email.toLowerCase() === normalized);
    if (!cred) {
      setState((prev) => ({
        ...prev,
        loginHistory: [makeLoginEntry('unknown', normalized, 'patient', 'Password', 'Failed'), ...prev.loginHistory].slice(0, 30),
        auditLogs: [
          makeAuditEntry(prev, 'Failed Login Attempt', 'Security & Auth', `Unknown account email attempted: ${normalized}`, 'warning', undefined, { name: 'Auth Gateway', role: 'System' }),
          ...prev.auditLogs,
        ],
      }));
      return { ok: false, error: 'Invalid email or password.' };
    }

    const user = state.users.find((u) => u.id === cred.userId) ?? state.users[0];
    if (user.status === 'Inactive') {
      setState((prev) => ({
        ...prev,
        loginHistory: [makeLoginEntry(user.id, cred.email, user.role, 'Password', 'Failed'), ...prev.loginHistory].slice(0, 30),
        auditLogs: [
          makeAuditEntry(prev, 'Blocked Inactive Account Login', 'Security & Auth', `Deactivated account attempted sign-in: ${cred.email}.`, 'warning', undefined, { name: user.name, role: user.role }),
          ...prev.auditLogs,
        ],
      }));
      return { ok: false, error: 'This account has been deactivated by an administrator.' };
    }

    const now = Date.now();
    if (cred.lockedUntil && cred.lockedUntil > now) {
      const secs = Math.ceil((cred.lockedUntil - now) / 1000);
      setState((prev) => ({
        ...prev,
        loginHistory: [makeLoginEntry(user.id, cred.email, user.role, 'Password', 'Locked'), ...prev.loginHistory].slice(0, 30),
        auditLogs: [
          makeAuditEntry(prev, 'Blocked Locked Account Login', 'Security & Auth', `Attempted sign-in for locked account ${cred.email}.`, 'warning', undefined, { name: user.name, role: user.role }),
          ...prev.auditLogs,
        ],
      }));
      return {
        ok: false,
        lockedUntil: cred.lockedUntil,
        error: `Account temporarily locked due to repeated failed attempts. Retry in ${secs}s.`,
      };
    }

    const matches = await verifyPasswordMatches(cred, password);
    if (!matches) {
      const nextFails = (cred.lockedUntil && cred.lockedUntil <= now ? 0 : cred.failedAttempts) + 1;
      const shouldLock = nextFails >= MAX_FAILED_ATTEMPTS;
      const lockedUntil = shouldLock ? now + LOCKOUT_DURATION_MS : null;
      setState((prev) => ({
        ...prev,
        loginHistory: [
          makeLoginEntry(user.id, cred.email, user.role, 'Password', shouldLock ? 'Locked' : 'Failed'),
          ...prev.loginHistory,
        ].slice(0, 30),
        credentials: prev.credentials.map((c) =>
          c.userId === cred.userId ? { ...c, failedAttempts: nextFails, lockedUntil } : c
        ),
        auditLogs: [
          makeAuditEntry(
            prev,
            shouldLock ? 'Account Locked (Brute-Force Shield)' : 'Failed Login Attempt',
            'Security & Auth',
            shouldLock
              ? `${cred.email} locked for 60s after ${MAX_FAILED_ATTEMPTS} consecutive failed password attempts.`
              : `Invalid password for ${cred.email} (attempt ${nextFails}/${MAX_FAILED_ATTEMPTS}).`,
            'warning',
            undefined,
            { name: user.name, role: user.role }
          ),
          ...prev.auditLogs,
        ],
      }));
      return {
        ok: false,
        lockedUntil,
        remainingAttempts: Math.max(MAX_FAILED_ATTEMPTS - nextFails, 0),
        error: shouldLock
          ? `Too many failed attempts. Account locked for 60 seconds.`
          : `Invalid password. ${MAX_FAILED_ATTEMPTS - nextFails} attempt(s) remaining before lockout.`,
      };
    }

    // Password OK — transparently upgrade legacy seed/SHA-256 digests to PBKDF2-SHA256 (100k iterations)
    let upgradedSalt = cred.salt;
    let upgradedHash = cred.passwordHash;
    let upgradedAlgo = cred.hashAlgo;
    if (cred.hashAlgo !== 'PBKDF2') {
      upgradedSalt = generateSalt(16);
      const derived = await hashPasswordPbkdf2(password, upgradedSalt);
      upgradedHash = derived.hash;
      upgradedAlgo = derived.algo;
    }

    if (state.securitySettings.require2FA && cred.twoFactorEnabled) {
      const otpCode = generateOtpCode();
      setState((prev) => ({
        ...prev,
        credentials: prev.credentials.map((c) =>
          c.userId === cred.userId
            ? { ...c, salt: upgradedSalt, failedAttempts: 0, lockedUntil: null, passwordHash: upgradedHash, hashAlgo: upgradedAlgo }
            : c
        ),
        auditLogs: [
          makeAuditEntry(prev, '2FA Challenge Issued', 'Security & Auth', `6-digit OTP challenge generated for ${cred.email}. Hash: ${upgradedAlgo}.`, 'info', undefined, { name: user.name, role: user.role }),
          ...prev.auditLogs,
        ],
      }));
      return { ok: true, role: user.role, requires2FA: true, pendingUserId: user.id, otpCode };
    }

    const session = createSessionForUser(user, false);
    const ts = formatCurrentTimestamp();
    setState((prev) => ({
      ...prev,
      currentRole: user.role,
      activeSession: session,
      isSessionLocked: false,
      loginHistory: [makeLoginEntry(user.id, cred.email, user.role, 'Password', 'Success'), ...prev.loginHistory].slice(0, 30),
      credentials: prev.credentials.map((c) =>
        c.userId === cred.userId
          ? { ...c, salt: upgradedSalt, failedAttempts: 0, lockedUntil: null, lastLoginAt: ts, passwordHash: upgradedHash, hashAlgo: upgradedAlgo }
          : c
      ),
      auditLogs: [
        makeAuditEntry(prev, 'Authenticated Sign-In', 'Security & Auth', `${user.name} (${user.role.toUpperCase()}) signed in (${upgradedAlgo}).`, 'success', undefined, { name: user.name, role: user.role }),
        ...prev.auditLogs,
      ],
    }));
    showToast(`Welcome back, ${user.name}.`, 'success');
    return { ok: true, role: user.role, requires2FA: false };
  };

  const completeTwoFactorLogin = (userId: string) => {
    setState((prev) => {
      const user = prev.users.find((u) => u.id === userId) ?? prev.users[0];
      const now = Date.now();
      const ts = formatCurrentTimestamp();
      const session: SessionInfo = {
        token: generateSessionToken(),
        userId: user.id,
        role: user.role,
        startedAt: now,
        lastActivityAt: now,
        expiresAt: now + prev.securitySettings.idleTimeoutMinutes * 60_000,
        deviceLabel: getDeviceLabel(),
        mfaVerified: true,
      };
      return {
        ...prev,
        currentRole: user.role,
        activeSession: session,
        isSessionLocked: false,
        loginHistory: [makeLoginEntry(user.id, user.email, user.role, 'Password + 2FA', 'Success'), ...prev.loginHistory].slice(0, 30),
        credentials: prev.credentials.map((c) =>
          c.userId === user.id ? { ...c, lastLoginAt: ts } : c
        ),
        auditLogs: [
          makeAuditEntry(prev, '2FA Verified & Sign-In Complete', 'Security & Auth', `${user.name} passed 6-digit OTP verification (PBKDF2).`, 'success', undefined, { name: user.name, role: user.role }),
          ...prev.auditLogs,
        ],
      };
    });
    showToast('Two-factor authentication verified.', 'success');
  };

  const registerAccount = async (input: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
  }): Promise<{ ok: boolean; error?: string }> => {
    const email = input.email.trim().toLowerCase();
    if (state.credentials.some((c) => c.email.toLowerCase() === email)) {
      return { ok: false, error: 'An account with this email already exists.' };
    }
    const salt = generateSalt(16);
    const derived = await hashPasswordPbkdf2(input.password, salt);
    const userId = `usr-${Date.now()}`;
    const initials = input.name
      .trim()
      .split(/\s+/)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('')
      .slice(0, 2) || 'TC';
    const newUser: UserProfile = {
      id: userId,
      name: input.name.trim(),
      role: input.role,
      title: input.role === 'doctor' ? 'Attending Physician' : input.role === 'admin' ? 'Clinic Administrator' : 'Registered Patient',
      email,
      department: input.role === 'doctor' ? 'Internal Medicine' : input.role === 'admin' ? 'Operations & Security' : 'Patient Portal',
      avatarInitials: initials,
      status: 'Active',
    };
    const ts = formatCurrentTimestamp();
    const newCred: AuthCredential = {
      userId,
      email,
      role: input.role,
      salt,
      passwordHash: derived.hash,
      hashAlgo: derived.algo,
      twoFactorEnabled: input.role !== 'patient',
      failedAttempts: 0,
      lockedUntil: null,
      lastLoginAt: ts,
      lastPasswordChangeAt: ts.split(' ')[0],
    };
    const now = Date.now();
    const session: SessionInfo = {
      token: generateSessionToken(),
      userId,
      role: input.role,
      startedAt: now,
      lastActivityAt: now,
      expiresAt: now + state.securitySettings.idleTimeoutMinutes * 60_000,
      deviceLabel: getDeviceLabel(),
      mfaVerified: false,
    };

    setState((prev) => ({
      ...prev,
      users: [newUser, ...prev.users],
      credentials: [newCred, ...prev.credentials],
      loginHistory: [makeLoginEntry(userId, email, input.role, 'Registration', 'Success'), ...prev.loginHistory].slice(0, 30),
      currentRole: input.role,
      activeSession: session,
      isSessionLocked: false,
      auditLogs: [
        makeAuditEntry(prev, 'New Account Registered', 'Security & Auth', `Registered ${newUser.name} (${input.role}) with salted ${derived.algo} key derivation.`, 'success', undefined, { name: newUser.name, role: input.role }),
        ...prev.auditLogs,
      ],
    }));
    showToast(`Account created for ${newUser.name}.`, 'success');
    return { ok: true };
  };

  const requestPasswordResetOtp = (email: string): { ok: boolean; otpCode?: string; email?: string; error?: string } => {
    const normalized = email.trim().toLowerCase();
    const cred = state.credentials.find((c) => c.email.toLowerCase() === normalized);
    if (!cred) {
      return { ok: false, error: 'No account found with that email address.' };
    }
    const otpCode = generateOtpCode();
    setState((prev) => ({
      ...prev,
      auditLogs: [
        makeAuditEntry(prev, 'Password Reset OTP Issued', 'Security & Auth', `Recovery OTP generated for ${cred.email}.`, 'info', undefined, { name: cred.email, role: cred.role }),
        ...prev.auditLogs,
      ],
    }));
    return { ok: true, otpCode, email: cred.email };
  };

  const completePasswordReset = async (email: string, newPassword: string): Promise<{ ok: boolean; error?: string }> => {
    const normalized = email.trim().toLowerCase();
    const cred = state.credentials.find((c) => c.email.toLowerCase() === normalized);
    if (!cred) return { ok: false, error: 'Account not found.' };
    const newSalt = generateSalt(16);
    const derived = await hashPasswordPbkdf2(newPassword, newSalt);
    const ts = formatCurrentTimestamp();
    setState((prev) => ({
      ...prev,
      loginHistory: [makeLoginEntry(cred.userId, cred.email, cred.role, 'Password Reset', 'Success'), ...prev.loginHistory].slice(0, 30),
      credentials: prev.credentials.map((c) =>
        c.userId === cred.userId
          ? {
              ...c,
              salt: newSalt,
              passwordHash: derived.hash,
              hashAlgo: derived.algo,
              failedAttempts: 0,
              lockedUntil: null,
              lastPasswordChangeAt: ts.split(' ')[0],
            }
          : c
      ),
      auditLogs: [
        makeAuditEntry(prev, 'Password Reset Completed', 'Security & Auth', `${cred.email} reset password and cleared lockout (${derived.algo}).`, 'success', undefined, { name: cred.email, role: cred.role }),
        ...prev.auditLogs,
      ],
    }));
    showToast('Password reset successfully. Sign in with your new password.', 'success');
    return { ok: true };
  };

  const changePassword = async (currentPassword: string, newPassword: string): Promise<{ ok: boolean; error?: string }> => {
    const userId = state.activeSession?.userId ?? currentUser.id;
    const cred = state.credentials.find((c) => c.userId === userId);
    if (!cred) return { ok: false, error: 'Credential record not found for current user.' };
    const matches = await verifyPasswordMatches(cred, currentPassword);
    if (!matches) {
      addAuditLog('Password Change Denied', 'Security Center', `Incorrect current password entered for ${cred.email}.`, 'warning');
      return { ok: false, error: 'Current password is incorrect.' };
    }
    const newSalt = generateSalt(16);
    const derived = await hashPasswordPbkdf2(newPassword, newSalt);
    const ts = formatCurrentTimestamp();
    setState((prev) => ({
      ...prev,
      credentials: prev.credentials.map((c) =>
        c.userId === userId
          ? { ...c, salt: newSalt, passwordHash: derived.hash, hashAlgo: derived.algo, lastPasswordChangeAt: ts.split(' ')[0] }
          : c
      ),
      auditLogs: [
        makeAuditEntry(prev, 'Password Changed', 'Security Center', `Rotated password for ${cred.email} with fresh 16-byte salt (${derived.algo}).`, 'success'),
        ...prev.auditLogs,
      ],
    }));
    showToast(`Password rotated and derived with ${derived.algo}.`, 'success');
    return { ok: true };
  };

  const addAllergy = (patientId: string, input: { substance: string; reaction: string; severity: Allergy['severity'] }) => {
    const ts = formatCurrentTimestamp();
    setState((prev) => {
      const targetDoc = prev.documents.find((d) => d.patientId === patientId);
      const newAllergy: Allergy = {
        id: `alg-${Date.now()}`,
        substance: input.substance.trim(),
        reaction: input.reaction.trim() || 'Patient-reported sensitivity',
        severity: input.severity,
        recordedDate: ts.split(' ')[0],
        sourceId: targetDoc?.id ?? '',
        citationLabel: targetDoc ? `[${targetDoc.type}, p.1]` : '[Chart Entry]',
        highlightSnippet: input.substance.trim(),
      };
      const patients = prev.patients.map((p) =>
        p.id === patientId ? { ...p, allergies: [newAllergy, ...p.allergies] } : p
      );
      const evt: TimelineEvent = {
        id: `tl-alg-${Date.now()}`,
        patientId,
        date: ts.split(' ')[0],
        time: ts.split(' ').slice(1).join(' '),
        type: 'alert',
        title: `Allergy Added: ${newAllergy.substance} (${newAllergy.severity})`,
        summary: newAllergy.reaction,
        actor: prev.users.find((u) => u.id === prev.activeSession?.userId)?.name ?? 'Attending Physician',
      };
      return {
        ...prev,
        patients,
        timeline: [evt, ...prev.timeline],
        auditLogs: [
          makeAuditEntry(prev, 'Allergy Recorded', 'Patient Health Record', `Added ${newAllergy.substance} (${newAllergy.severity}).`, 'warning', patientId),
          ...prev.auditLogs,
        ],
      };
    });
    showToast(`Recorded allergy: ${input.substance}.`, 'success');
  };

  const removeAllergy = (patientId: string, allergyId: string) => {
    setState((prev) => ({
      ...prev,
      patients: prev.patients.map((p) =>
        p.id === patientId ? { ...p, allergies: p.allergies.filter((a) => a.id !== allergyId) } : p
      ),
      auditLogs: [
        makeAuditEntry(prev, 'Allergy Removed', 'Patient Health Record', `Removed allergy entry ${allergyId}.`, 'warning', patientId),
        ...prev.auditLogs,
      ],
    }));
    showToast('Allergy entry removed.', 'info');
  };

  const addMedication = (
    patientId: string,
    input: {
      name: string;
      dosage: string;
      frequency: string;
      route: string;
      startDate?: string;
      endDate?: string;
      doseSlots?: MedicationDoseSlot[];
      mealTiming?: MealTiming;
      instructions?: string;
      appointmentId?: string;
    }
  ) => {
    const ts = formatCurrentTimestamp();
    const todayIso = ts.split(' ')[0];
    const startDate = input.startDate || todayIso;
    const endDate = input.endDate || undefined;
    const slots: MedicationDoseSlot[] =
      input.doseSlots && input.doseSlots.length > 0
        ? input.doseSlots
        : [{ timeOfDay: 'Morning' as DoseTimeOfDay, exactTime: '08:00 AM' }];
    const computedFreq =
      input.frequency.trim() ||
      `${slots.length}× daily (${slots.map((s) => `${s.timeOfDay} ${s.exactTime}`).join(', ')})`;

    setState((prev) => {
      const targetDoc =
        prev.documents.find((d) => d.patientId === patientId && d.type === 'Prescription') ??
        prev.documents.find((d) => d.patientId === patientId);
      const prescriber =
        prev.users.find((u) => u.id === prev.activeSession?.userId)?.name ?? 'Dr. Ananya Deshmukh';
      const medId = `med-${Date.now()}`;
      const newMed: Medication = {
        id: medId,
        name: input.name.trim(),
        dosage: input.dosage.trim(),
        frequency: computedFreq,
        route: input.route || 'Oral',
        status: 'Active',
        startedDate: startDate,
        endDate,
        prescriber,
        sourceId: targetDoc?.id ?? '',
        citationLabel: '[Prescription Order]',
        highlightSnippet: input.name.trim(),
        doseSlots: slots,
        dosesPerDay: slots.length,
        mealTiming: input.mealTiming,
        instructions: input.instructions?.trim() || undefined,
        appointmentId: input.appointmentId,
      };

      const totalDays =
        endDate && startDate
          ? Math.max(
              1,
              Math.round(
                (new Date(endDate).getTime() - new Date(startDate).getTime()) / 86_400_000
              ) + 1
            )
          : 30;
      const estimatedPills = Math.max(10, totalDays * slots.length);

      const newDoseEntries: AdherenceDose[] = slots.map((slot, idx) => ({
        id: `adh-${Date.now()}-${idx}`,
        medicationId: medId,
        label: `${newMed.name} ${newMed.dosage}`,
        schedule: `${slot.timeOfDay} · ${slot.exactTime}`,
        timeOfDay: slot.timeOfDay,
        exactTime: slot.exactTime,
        mealTiming: input.mealTiming ?? 'After Meal',
        startDate,
        endDate,
        prescribedBy: prescriber,
        taken: false,
        status: 'Pending',
        pillsRemaining: estimatedPills,
        refillThreshold: Math.max(4, slots.length * 3),
        dosesPerDay: slots.length,
        dosageNote:
          input.instructions?.trim() ||
          `${newMed.route} · Prescribed ${startDate}${endDate ? ` to ${endDate}` : ''}`,
      }));

      const patients = prev.patients.map((p) =>
        p.id === patientId
          ? {
              ...p,
              medications: [newMed, ...p.medications],
              adherenceChecklist: [...newDoseEntries, ...p.adherenceChecklist],
            }
          : p
      );

      const evt: TimelineEvent = {
        id: `tl-med-${Date.now()}`,
        patientId,
        date: startDate,
        time: slots.map((s) => s.exactTime).join(', '),
        type: 'prescription',
        title: `Prescribed: ${newMed.name} ${newMed.dosage} (${slots.length}×/day)`,
        summary: `${slots.map((s) => `${s.timeOfDay} ${s.exactTime}`).join(' · ')}${
          input.mealTiming ? ` · ${input.mealTiming}` : ''
        }${endDate ? ` · Until ${endDate}` : ''}${
          input.instructions ? ` — ${input.instructions}` : ''
        } (by ${prescriber}).`,
        actor: prescriber,
      };
      return {
        ...prev,
        patients,
        timeline: [evt, ...prev.timeline],
        auditLogs: [
          makeAuditEntry(
            prev,
            'Medication Prescribed & Synced',
            'Doctor Prescription',
            `${newMed.name} ${newMed.dosage} (${slots.length} daily slot(s), ${startDate}${
              endDate ? `–${endDate}` : ''
            }) synced to patient tracker.`,
            'success',
            patientId
          ),
          ...prev.auditLogs,
        ],
      };
    });
    showToast(
      `Prescribed ${input.name} ${input.dosage} (${slots.length} daily dose${
        slots.length > 1 ? 's' : ''
      }) and synced to patient tracker.`,
      'success'
    );
  };

  const updateMedicationStatus = (patientId: string, medId: string, status: Medication['status']) => {
    setState((prev) => ({
      ...prev,
      patients: prev.patients.map((p) =>
        p.id === patientId
          ? { ...p, medications: p.medications.map((m) => (m.id === medId ? { ...m, status } : m)) }
          : p
      ),
      auditLogs: [
        makeAuditEntry(prev, 'Medication Status Updated', 'Patient Health Record', `Updated medication ${medId} to ${status}.`, 'info', patientId),
        ...prev.auditLogs,
      ],
    }));
    showToast(`Medication marked ${status}.`, 'info');
  };

  const updateSecuritySettings = (patch: Partial<SecuritySettings>) => {
    setState((prev) => {
      const nextSettings = { ...prev.securitySettings, ...patch };
      const now = Date.now();
      const updatedSession = prev.activeSession
        ? { ...prev.activeSession, expiresAt: now + nextSettings.idleTimeoutMinutes * 60_000 }
        : null;
      return {
        ...prev,
        securitySettings: nextSettings,
        activeSession: updatedSession,
        auditLogs: [
          makeAuditEntry(prev, 'Security Policy Updated', 'Security Center', `Updated settings: ${Object.keys(patch).join(', ')}.`, 'info'),
          ...prev.auditLogs,
        ],
      };
    });
    showToast('Security policy updated & logged.', 'success');
  };

  const toggleUserTwoFactor = (userId: string) => {
    setState((prev) => {
      const target = prev.credentials.find((c) => c.userId === userId);
      const nextVal = target ? !target.twoFactorEnabled : true;
      return {
        ...prev,
        credentials: prev.credentials.map((c) =>
          c.userId === userId ? { ...c, twoFactorEnabled: nextVal } : c
        ),
        auditLogs: [
          makeAuditEntry(prev, `2FA ${nextVal ? 'Enabled' : 'Disabled'}`, 'Security Center', `Updated 2FA requirement for ${target?.email ?? userId}.`, nextVal ? 'success' : 'warning'),
          ...prev.auditLogs,
        ],
      };
    });
    showToast('Two-factor authentication setting saved.', 'info');
  };

  const clearAccountLockout = (userId: string) => {
    setState((prev) => {
      const target = prev.credentials.find((c) => c.userId === userId);
      return {
        ...prev,
        credentials: prev.credentials.map((c) =>
          c.userId === userId ? { ...c, failedAttempts: 0, lockedUntil: null } : c
        ),
        auditLogs: [
          makeAuditEntry(prev, 'Account Lockout Cleared', 'Security Center', `Cleared brute-force lockout for ${target?.email ?? userId}.`, 'success'),
          ...prev.auditLogs,
        ],
      };
    });
    showToast('Account lockout cleared.', 'success');
  };

  const lockSession = (reason = 'Manual lock') => {
    setState((prev) => ({
      ...prev,
      isSessionLocked: true,
      auditLogs: [
        makeAuditEntry(prev, 'Session Screen Locked', 'Security & Auth', `Workspace locked (${reason}).`, 'info'),
        ...prev.auditLogs,
      ],
    }));
  };

  const unlockSession = async (password: string): Promise<{ ok: boolean; error?: string }> => {
    const userId = state.activeSession?.userId ?? currentUser.id;
    const cred = state.credentials.find((c) => c.userId === userId);
    if (!cred) {
      setState((prev) => ({ ...prev, isSessionLocked: false }));
      return { ok: true };
    }
    const matches = await verifyPasswordMatches(cred, password);
    if (!matches) {
      addAuditLog('Session Unlock Failed', 'Security & Auth', `Invalid unlock password for ${cred.email}.`, 'warning');
      return { ok: false, error: 'Incorrect password. Try again or sign out.' };
    }
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      isSessionLocked: false,
      activeSession: prev.activeSession
        ? { ...prev.activeSession, lastActivityAt: now, expiresAt: now + prev.securitySettings.idleTimeoutMinutes * 60_000 }
        : null,
      auditLogs: [
        makeAuditEntry(prev, 'Session Unlocked', 'Security & Auth', `${cred.email} resumed active session.`, 'success'),
        ...prev.auditLogs,
      ],
    }));
    showToast('Session unlocked.', 'success');
    return { ok: true };
  };

  const touchSessionActivity = () => {
    const now = Date.now();
    setState((prev) => {
      if (!prev.activeSession || prev.isSessionLocked) return prev;
      if (now - prev.activeSession.lastActivityAt < 15_000) return prev;
      return {
        ...prev,
        activeSession: {
          ...prev.activeSession,
          lastActivityAt: now,
          expiresAt: now + prev.securitySettings.idleTimeoutMinutes * 60_000,
        },
      };
    });
  };

  const shareHistorySummary = (
    input: Omit<SharedHistorySummary, 'id' | 'status' | 'createdAt'>
  ): SharedHistorySummary => {
    const ts = formatCurrentTimestamp();
    const saved: SharedHistorySummary = {
      ...input,
      id: `shs-${Date.now()}`,
      createdAt: ts,
      status: 'Pending Doctor Review',
    };
    setState((prev) => {
      const evt: TimelineEvent = {
        id: `tl-shs-${Date.now()}`,
        patientId: saved.patientId,
        date: ts.split(' ')[0],
        time: ts.split(' ').slice(1).join(' '),
        type: 'intake',
        title: 'Patient Shared Health History Summary for Doctor Review',
        summary: `Question: "${saved.patientQuestion.slice(0, 100)}" (${saved.sourcesUsed.length} source(s) linked, explicit consent recorded).`,
        actor: saved.createdBy,
      };
      return {
        ...prev,
        sharedHistorySummaries: [saved, ...(prev.sharedHistorySummaries ?? [])],
        timeline: [evt, ...prev.timeline],
        auditLogs: [
          makeAuditEntry(
            prev,
            'Health History Summary Shared (Consented)',
            'Ask My Health History',
            `Consented summary shared for ${saved.patientName} — awaiting doctor review.`,
            'success',
            saved.patientId
          ),
          ...prev.auditLogs,
        ],
      };
    });
    showToast('Summary saved for doctor review with your consent.', 'success');
    return saved;
  };

  const markSharedSummaryReviewed = (summaryId: string) => {
    const ts = formatCurrentTimestamp();
    setState((prev) => {
      const target = (prev.sharedHistorySummaries ?? []).find((s) => s.id === summaryId);
      if (!target) return prev;
      const reviewer =
        prev.users.find((u) => u.id === prev.activeSession?.userId)?.name ??
        prev.users.find((u) => u.role === 'doctor')?.name ??
        'Attending Physician';
      return {
        ...prev,
        sharedHistorySummaries: (prev.sharedHistorySummaries ?? []).map((s) =>
          s.id === summaryId
            ? { ...s, status: 'Reviewed', reviewedBy: reviewer, reviewedAt: ts }
            : s
        ),
        auditLogs: [
          makeAuditEntry(
            prev,
            'Shared Health History Summary Reviewed',
            'Ask My Health History',
            `Reviewed by ${reviewer} for ${target.patientName}.`,
            'success',
            target.patientId
          ),
          ...prev.auditLogs,
        ],
      };
    });
    showToast('Marked shared summary as reviewed.', 'success');
  };

  const addScannedReport = (
    report: Omit<ScannedMedicalReport, 'id' | 'sourceDocumentId'>
  ): ScannedMedicalReport => {
    const reportId = `scan-${Date.now()}`;
    const docId = `doc-scan-${Date.now()}`;
    const ts = formatCurrentTimestamp();
    const saved: ScannedMedicalReport = {
      ...report,
      id: reportId,
      sourceDocumentId: docId,
    };

    const flaggedTokens = saved.items
      .filter((i) => i.flag === 'High' || i.flag === 'Low')
      .map((i) => i.testName)
      .slice(0, 8);

    const newDoc: SourceDocument = {
      id: docId,
      patientId: saved.patientId,
      title: `Scanned Report: ${saved.fileName}`,
      type: 'Lab Report',
      date: saved.reportDate || ts.split(' ')[0],
      author: `${saved.uploadedBy} (${saved.extractionMethod})`,
      facility: saved.labName || 'Uploaded Medical Report (Local Browser Scan)',
      pages: saved.pagesProcessed || 1,
      verified: false,
      fullText: [
        {
          pageOrTime: 'p.1',
          heading: 'Extracted Medical Report Text (Local Processing)',
          content: saved.rawText || 'No readable text extracted from this file.',
          highlightTokens: flaggedTokens.length > 0 ? flaggedTokens : undefined,
        },
      ],
    };

    const outOfRangeCount = saved.items.filter((i) => i.flag === 'High' || i.flag === 'Low').length;
    const newEvent: TimelineEvent = {
      id: `tl-scan-${Date.now()}`,
      patientId: saved.patientId,
      date: ts.split(' ')[0],
      time: ts.split(' ').slice(1).join(' '),
      type: 'upload',
      title: `Medical Report Scanned: ${saved.fileName}`,
      summary:
        saved.items.length > 0
          ? `${saved.items.length} test entries extracted (${outOfRangeCount} outside report range) via ${saved.extractionMethod}.`
          : `Extraction status: ${saved.extractionStatus}. Manual review recommended.`,
      actor: saved.uploadedBy,
      sourceId: docId,
      citationLabel: '[Scanned Report, p.1]',
      highlightSnippet: flaggedTokens[0] ?? saved.items[0]?.testName,
    };

    setState((prev) => ({
      ...prev,
      scannedReports: [saved, ...(prev.scannedReports ?? [])],
      documents: [newDoc, ...prev.documents],
      timeline: [newEvent, ...prev.timeline],
      auditLogs: [
        makeAuditEntry(
          prev,
          'Medical Report Scanned',
          'Medical Report Scanner',
          `Scanned "${saved.fileName}" (${saved.fileType}) via ${saved.extractionMethod} — ${saved.items.length} entries, status: ${saved.extractionStatus}.`,
          outOfRangeCount > 0 ? 'warning' : 'success',
          saved.patientId
        ),
        ...prev.auditLogs,
      ],
    }));

    showToast(
      saved.extractionStatus === 'failed'
        ? 'Report saved, but text extraction was unsuccessful.'
        : `Scanned "${saved.fileName}" and added to report history.`,
      saved.extractionStatus === 'failed' ? 'warning' : 'success'
    );
    return saved;
  };

  const reviewScannedReport = (
    reportId: string,
    reviewStatus: ScannedReportReviewStatus,
    doctorNotes: string
  ) => {
    const ts = formatCurrentTimestamp();
    setState((prev) => {
      const target = (prev.scannedReports ?? []).find((r) => r.id === reportId);
      if (!target) return prev;
      const reviewerName =
        prev.users.find((u) => u.id === prev.activeSession?.userId)?.name ??
        prev.users.find((u) => u.role === 'doctor')?.name ??
        'Attending Physician';

      const updatedReports = (prev.scannedReports ?? []).map((r) =>
        r.id === reportId
          ? {
              ...r,
              reviewStatus,
              reviewedBy: reviewerName,
              reviewedAt: ts,
              doctorNotes: doctorNotes.trim(),
            }
          : r
      );

      const evt: TimelineEvent = {
        id: `tl-scan-rev-${Date.now()}`,
        patientId: target.patientId,
        date: ts.split(' ')[0],
        time: ts.split(' ').slice(1).join(' '),
        type: 'lab',
        title: `Scanned Report ${reviewStatus}: ${target.fileName}`,
        summary: doctorNotes.trim() || `Reviewed by ${reviewerName}.`,
        actor: reviewerName,
        sourceId: target.sourceDocumentId,
        citationLabel: target.sourceDocumentId ? '[Scanned Report, p.1]' : undefined,
      };

      return {
        ...prev,
        scannedReports: updatedReports,
        timeline: [evt, ...prev.timeline],
        auditLogs: [
          makeAuditEntry(
            prev,
            `Scanned Report ${reviewStatus}`,
            'Medical Report Scanner',
            `"${target.fileName}" marked ${reviewStatus} by ${reviewerName}.`,
            reviewStatus === 'Needs Follow-Up' ? 'warning' : 'success',
            target.patientId
          ),
          ...prev.auditLogs,
        ],
      };
    });
    showToast(`Doctor review saved (${reviewStatus}).`, 'success');
  };

  const deleteScannedReport = (reportId: string) => {
    setState((prev) => {
      const target = (prev.scannedReports ?? []).find((r) => r.id === reportId);
      if (!target) return prev;
      return {
        ...prev,
        scannedReports: (prev.scannedReports ?? []).filter((r) => r.id !== reportId),
        auditLogs: [
          makeAuditEntry(
            prev,
            'Scanned Report Deleted',
            'Medical Report Scanner',
            `Removed "${target.fileName}" from scanner history.`,
            'warning',
            target.patientId
          ),
          ...prev.auditLogs,
        ],
      };
    });
    showToast('Removed report from scanner history.', 'info');
  };

  const saveClinicVisitRecording = (
    input: Omit<ClinicVisitInsightReport, 'id'> & { id?: string }
  ): ClinicVisitInsightReport => {
    const id = input.id ?? `cvr-${Date.now()}`;
    const isUpdate = Boolean(input.id);
    const saved: ClinicVisitInsightReport = {
      ...input,
      id,
      verificationHash:
        input.status === 'Approved' || input.status === 'Sent to Patient'
          ? input.verificationHash ?? buildClinicReportHash({ ...input, id })
          : undefined,
    };

    setState((prev) => {
      const existingList = prev.clinicVisitRecordings ?? [];
      const exists = existingList.some((r) => r.id === id);
      const nextList = exists
        ? existingList.map((r) => (r.id === id ? saved : r))
        : [saved, ...existingList];

      return {
        ...prev,
        clinicVisitRecordings: nextList,
        auditLogs: [
          makeAuditEntry(
            prev,
            isUpdate ? 'Clinic Visit Insights Updated' : 'Clinic Visit Recording Saved',
            'Clinic Recording',
            `${saved.title} (${saved.durationLabel}, ${saved.transcript.length} turns) — Status: ${saved.status}.`,
            'info',
            saved.patientId
          ),
          ...prev.auditLogs,
        ],
      };
    });

    showToast(
      isUpdate ? 'Clinic visit insight edits saved.' : 'Insights generated — ready for doctor review.',
      'success'
    );
    return saved;
  };

  const approveClinicVisitReport = (
    reportId: string,
    doctorNotes?: string
  ): ClinicVisitInsightReport | null => {
    const ts = formatCurrentTimestamp();
    let approvedOut: ClinicVisitInsightReport | null = null;

    setState((prev) => {
      const list = prev.clinicVisitRecordings ?? [];
      const target = list.find((r) => r.id === reportId);
      if (!target) return prev;
      const reviewerName =
        prev.users.find((u) => u.id === prev.activeSession?.userId)?.name ??
        prev.users.find((u) => u.role === 'doctor')?.name ??
        'Dr. Ananya Deshmukh';

      const draftApproved: ClinicVisitInsightReport = {
        ...target,
        doctorNotes: doctorNotes !== undefined ? doctorNotes : target.doctorNotes,
        status: 'Approved',
        reviewedBy: reviewerName,
        reviewedAt: ts,
      };
      const verificationHash = buildClinicReportHash(draftApproved);
      const finalReport: ClinicVisitInsightReport = {
        ...draftApproved,
        verificationHash,
      };
      approvedOut = finalReport;

      return {
        ...prev,
        clinicVisitRecordings: list.map((r) => (r.id === reportId ? finalReport : r)),
        auditLogs: [
          makeAuditEntry(
            prev,
            'Clinic Visit Insights Approved by Doctor',
            'Clinic Recording',
            `"${finalReport.title}" approved by ${reviewerName} (hash ${verificationHash}). Ready to send as PDF.`,
            'success',
            finalReport.patientId
          ),
          ...prev.auditLogs,
        ],
      };
    });

    if (approvedOut) {
      showToast('Insights approved & signed. You can now send the PDF to the patient.', 'success');
    }
    return approvedOut;
  };

  const sendClinicVisitPdfToPatient = (
    reportId: string,
    channel: ClinicDeliveryChannel,
    recipientContact?: string
  ): boolean => {
    const ts = formatCurrentTimestamp();
    let sentOk = false;

    setState((prev) => {
      const list = prev.clinicVisitRecordings ?? [];
      const target = list.find((r) => r.id === reportId);
      if (!target) return prev;
      if (target.status !== 'Approved' && target.status !== 'Sent to Patient') {
        return prev;
      }

      const senderName =
        prev.users.find((u) => u.id === prev.activeSession?.userId)?.name ??
        prev.users.find((u) => u.role === 'doctor')?.name ??
        'Dr. Ananya Deshmukh';
      const patient = prev.patients.find((p) => p.id === target.patientId);
      const contact =
        recipientContact?.trim() ||
        (channel === 'Simulated Email'
          ? patient?.email ?? 'patient@tracecare.demo'
          : channel === 'Simulated SMS Notification'
          ? patient?.phone ?? '+91 —'
          : `${target.patientName} · TraceCare Portal`);

      const docId = target.sourceDocumentId ?? `doc-cvr-${target.id}`;
      const hash = target.verificationHash ?? buildClinicReportHash(target);
      const updatedReport: ClinicVisitInsightReport = {
        ...target,
        status: 'Sent to Patient',
        sentAt: ts,
        sentBy: senderName,
        deliveryChannel: channel,
        recipientContact: contact,
        verificationHash: hash,
        sourceDocumentId: docId,
      };

      const newDoc: SourceDocument = {
        id: docId,
        patientId: target.patientId,
        title: `Doctor-Approved Visit Insights PDF: ${target.visitDate}`,
        type: 'Visit Note',
        date: target.visitDate,
        author: `${senderName} (Verified from Clinic Recording)`,
        facility: 'TraceCare Multispecialty Clinic',
        pages: 1,
        verified: true,
        fullText: [
          {
            pageOrTime: 'p.1',
            heading: target.title,
            content: [
              `Executive Summary: ${target.executiveSummary}`,
              `In Simple Words: ${target.patientFriendlySummary}`,
              `Key Symptoms: ${target.symptomsAndConcerns.join(' | ')}`,
              `Medications Discussed: ${target.medicationsDiscussed.join(' | ')}`,
              `Safety & Allergy Alerts: ${target.safetyAndAllergyAlerts.join(' | ')}`,
              `Action Plan: ${target.actionPlan.join(' | ')}`,
              `Follow-Up Tests: ${target.followUpTests.join(' | ') || 'None specified'}`,
              `Lifestyle Guidance: ${target.lifestyleGuidance.join(' | ')}`,
              target.doctorNotes ? `Doctor Notes: ${target.doctorNotes}` : '',
              `Verification Hash: ${hash}`,
            ]
              .filter(Boolean)
              .join('\n\n'),
          },
        ],
      };

      const evt: TimelineEvent = {
        id: `tl-cvr-sent-${Date.now()}`,
        patientId: target.patientId,
        date: ts.split(' ')[0],
        time: ts.split(' ').slice(1).join(' '),
        type: 'visit',
        title: 'Clinic Visit Insights PDF Sent to Patient',
        summary: `Approved by ${target.reviewedBy ?? senderName} and delivered via ${channel} (${contact}). Hash: ${hash}.`,
        actor: senderName,
        sourceId: docId,
        citationLabel: '[Visit Insights PDF, p.1]',
        highlightSnippet: target.actionPlan[0]?.slice(0, 60),
      };

      const nextDocs = [
        newDoc,
        ...prev.documents.filter((d) => d.id !== docId),
      ];

      sentOk = true;
      return {
        ...prev,
        clinicVisitRecordings: list.map((r) => (r.id === reportId ? updatedReport : r)),
        documents: nextDocs,
        timeline: [evt, ...prev.timeline],
        auditLogs: [
          makeAuditEntry(
            prev,
            'Visit Insights PDF Sent to Patient',
            'Clinic Recording',
            `Delivered "${target.title}" via ${channel} to ${contact} (hash ${hash}).`,
            'success',
            target.patientId
          ),
          ...prev.auditLogs,
        ],
      };
    });

    if (!sentOk) {
      showToast('Please approve the insights before sending the PDF to the patient.', 'warning');
      return false;
    }

    showToast(`PDF insights sent to patient via ${channel}.`, 'success');
    return true;
  };

  const deleteClinicVisitRecording = (reportId: string) => {
    setState((prev) => {
      const list = prev.clinicVisitRecordings ?? [];
      const target = list.find((r) => r.id === reportId);
      if (!target) return prev;
      return {
        ...prev,
        clinicVisitRecordings: list.filter((r) => r.id !== reportId),
        auditLogs: [
          makeAuditEntry(
            prev,
            'Clinic Recording Deleted',
            'Clinic Recording',
            `Removed "${target.title}" (${target.status}).`,
            'warning',
            target.patientId
          ),
          ...prev.auditLogs,
        ],
      };
    });
    showToast('Recording removed from history.', 'info');
  };

  return (
    <TraceCareContext.Provider
      value={{
        ...state,
        activePatient,
        currentUser,
        sourceViewerCitation,
        toast,
        openSourceViewer,
        closeSourceViewer,
        showToast,
        loginAsRole,
        logout,
        setActivePatientId,
        setLanguage,
        resetDemoData,
        addAuditLog,
        toggleConsent,
        purgeAudioBufferLog,
        sendForecastReportToDoctor,
        simulateReminderBounce,
        retryReminderDispatch,
        toggleTranscriptBookmark,
        appendLiveTranscriptLine,
        saveTranscriptToRecord,
        markSummaryGenerated,
        saveSoapNote,
        verifyConflict,
        toggleAdherenceDose,
        setAdherenceDoseStatus,
        snoozeDoseWithTimer,
        updateDoseStockAndPack,
        sendCaregiverCheckIn,
        addAdherenceDose,
        removeAdherenceDose,
        requestRefillReminder,
        submitPatientIntake,
        addAllergy,
        removeAllergy,
        addMedication,
        updateMedicationStatus,
        uploadMockReport,
        confirmAppointmentByPatient,
        updateAppointmentStatus,
        doctorApproveReminder,
        patientConfirmReminder,
        dispatchSimulatedReminder,
        createDraftReminder,
        addMeasurement,
        toggleUserStatus,
        addPatient,
        bookAppointment,
        attachAppointmentReport,
        authenticateCredentials,
        completeTwoFactorLogin,
        registerAccount,
        requestPasswordResetOtp,
        completePasswordReset,
        changePassword,
        updateSecuritySettings,
        toggleUserTwoFactor,
        clearAccountLockout,
        lockSession,
        unlockSession,
        touchSessionActivity,
        shareHistorySummary,
        markSharedSummaryReviewed,
        addScannedReport,
        reviewScannedReport,
        deleteScannedReport,
        saveClinicVisitRecording,
        approveClinicVisitReport,
        sendClinicVisitPdfToPatient,
        deleteClinicVisitRecording,
      }}
    >
      {children}
    </TraceCareContext.Provider>
  );
};

export function useTraceCare() {
  const ctx = useContext(TraceCareContext);
  if (!ctx) throw new Error('useTraceCare must be used within TraceCareProvider');
  return ctx;
}
