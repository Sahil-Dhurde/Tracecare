import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEMO_USERS,
  SEED_APPOINTMENTS,
  SEED_AUDIT_LOGS,
  SEED_CONFLICTS,
  SEED_CONSENTS,
  SEED_DELIVERY_LOGS,
  SEED_PATIENTS,
  SEED_REMINDERS,
  SEED_SOAP_NOTES,
  SEED_SOURCE_DOCUMENTS,
  SEED_TIMELINE,
} from '../data/seedData';
import { SIMULATED_CONSULTATION_TRANSCRIPT } from '../data/transcripts';
import {
  Appointment,
  AuditLogEntry,
  CitationRef,
  ConsentState,
  DeliveryLog,
  FollowUpReminder,
  LanguageCode,
  MedicationConflict,
  PatientRecord,
  SoapNote,
  SourceDocument,
  TimelineEvent,
  TranscriptLine,
  UserProfile,
  UserRole,
} from '../types';

const STORAGE_KEY = 'tracecare_medminds_demo_v2';

interface PersistedState {
  currentRole: UserRole | null;
  activePatientId: string;
  language: LanguageCode;
  users: UserProfile[];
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
  summaryGeneratedAt: Record<string, string>;
  confirmedAppointmentIds: string[];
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
    activePatientId: 'pat-aarav',
    language: 'en',
    users: DEMO_USERS,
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
    summaryGeneratedAt: { 'pat-aarav': '2026-12-20 10:40 AM', 'pat-meera': '2026-11-18 11:25 AM' },
    confirmedAppointmentIds: [],
  };
}

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildInitialState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const initial = buildInitialState();
    return {
      ...initial,
      ...parsed,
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
  toggleTranscriptBookmark: (lineId: string) => void;
  saveTranscriptToRecord: (patientId: string, durationLabel: string) => void;
  markSummaryGenerated: (patientId: string) => void;
  saveSoapNote: (note: SoapNote, actionLabel?: string, severity?: AuditLogEntry['severity']) => void;
  verifyConflict: (conflictId: string, status: MedicationConflict['status'], note: string) => void;
  toggleAdherenceDose: (patientId: string, checklistId: string) => void;
  submitPatientIntake: (patientId: string, intake: { chiefComplaint: string; symptoms: string; duration: string; feeling: string; method: 'Voice (Simulated)' | 'Form' }) => void;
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
  bookAppointment: (input: { patientId: string; date: string; time: string; type: string; clinician: string; room: string; reason: string }) => void;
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
    const role = state.currentRole ?? 'doctor';
    return state.users.find((u) => u.role === role) ?? state.users[0];
  }, [state.users, state.currentRole]);

  const makeAuditEntry = (
    current: PersistedState,
    action: string,
    module: string,
    details: string,
    severity: AuditLogEntry['severity'] = 'info',
    patientId?: string
  ): AuditLogEntry => {
    const targetPatient = current.patients.find((p) => p.id === (patientId ?? current.activePatientId)) ?? current.patients[0];
    const actorUser = current.users.find((u) => u.role === (current.currentRole ?? 'doctor')) ?? current.users[0];
    return {
      id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: nowLabel(),
      actor: actorUser.name,
      role: current.currentRole ?? 'doctor',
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

  const loginAsRole = (role: UserRole) => {
    setState((prev) => {
      const next = { ...prev, currentRole: role };
      const roleUser = prev.users.find((u) => u.role === role) ?? prev.users[0];
      const entry: AuditLogEntry = {
        id: `aud-${Date.now()}`,
        timestamp: nowLabel(),
        actor: roleUser.name,
        role,
        patientId: prev.activePatientId,
        patientName: (prev.patients.find((p) => p.id === prev.activePatientId) ?? prev.patients[0]).name,
        action: 'Demo Session Sign-In',
        module: 'Authentication',
        details: `Signed in as ${role.toUpperCase()} (${roleUser.name}) in synthetic demo mode.`,
        severity: 'info',
      };
      return { ...next, auditLogs: [entry, ...prev.auditLogs] };
    });
    showToast(`Signed in as ${role === 'doctor' ? 'Dr. Ananya Deshmukh' : role === 'patient' ? 'Aarav Mehta' : 'Rohan Kulkarni'}`, 'info');
  };

  const logout = () => {
    setState((prev) => ({ ...prev, currentRole: null }));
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
    fresh.currentRole = state.currentRole ?? 'doctor';
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setState(fresh);
    setSourceViewerCitation(null);
    showToast('Demo data reset to clean TechFiesta 2027 presentation state.', 'info');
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

  const toggleAdherenceDose = (patientId: string, checklistId: string) => {
    setState((prev) => {
      const patients = prev.patients.map((p) => {
        if (p.id !== patientId) return p;
        const checklist = p.adherenceChecklist.map((item) =>
          item.id === checklistId ? { ...item, taken: !item.taken } : item
        );
        const takenCount = checklist.filter((i) => i.taken).length;
        const pct = checklist.length > 0 ? Math.round((takenCount / checklist.length) * 100) : 0;
        const adherenceSeries = p.adherenceSeries.map((pt, idx) =>
          idx === p.adherenceSeries.length - 1 ? { ...pt, percent: pct, taken: takenCount, scheduled: checklist.length } : pt
        );
        return { ...p, adherenceChecklist: checklist, adherenceSeries };
      });
      return { ...prev, patients };
    });
  };

  const submitPatientIntake = (
    patientId: string,
    intake: { chiefComplaint: string; symptoms: string; duration: string; feeling: string; method: 'Voice (Simulated)' | 'Form' }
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
  }) => {
    setState((prev) => {
      const patient = prev.patients.find((p) => p.id === input.patientId) ?? prev.patients[0];
      const newApt: Appointment = {
        id: `apt-${Date.now()}`,
        patientId: patient.id,
        patientName: patient.name,
        patientMrn: patient.mrn,
        date: input.date,
        time: input.time,
        type: input.type,
        clinician: input.clinician,
        room: input.room,
        status: 'Scheduled',
        reason: input.reason || input.type,
      };
      return {
        ...prev,
        appointments: [newApt, ...prev.appointments],
        auditLogs: [
          makeAuditEntry(prev, 'Appointment Booked', 'Scheduling', `${patient.name} on ${input.date} at ${input.time} (${input.clinician}).`, 'success', patient.id),
          ...prev.auditLogs,
        ],
      };
    });
    showToast(`Appointment scheduled for ${input.date} at ${input.time}.`, 'success');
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
        toggleTranscriptBookmark,
        saveTranscriptToRecord,
        markSummaryGenerated,
        saveSoapNote,
        verifyConflict,
        toggleAdherenceDose,
        submitPatientIntake,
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
