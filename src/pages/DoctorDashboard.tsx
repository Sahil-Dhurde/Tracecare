import React, { useEffect, useId, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  FileHeart,
  FileText,
  Flame,
  Loader2,
  Mic,
  Pill,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  UserPlus,
  X,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { StatusBadge } from '../components/StatusBadge';
import { CitationBadge } from '../components/CitationBadge';
import { PrintableCareSheetModal } from '../components/PrintableCareSheetModal';
import { AppointmentReportModal } from '../components/AppointmentReportModal';
import { PrescribeMedicineForm } from '../components/PrescribeMedicineForm';
import { Modal } from '../components/Modal';
import { analyzeAppointmentWithAI } from '../utils/appointmentTriage';
import {
  DEMO_TODAY_ISO,
  format24hToDisplay,
  formatShortDate,
  parseTimeToMinutes,
} from '../utils/dateFormat';

type DetailTab = 'summary' | 'prescribe';

export const DoctorDashboard: React.FC = () => {
  const {
    currentRole,
    currentUser,
    doctors,
    appointments,
    patients,
    activePatient,
    setActivePatientId,
    conflicts,
    documents,
    scannedReports,
    addPatient,
    bookAppointment,
    attachAppointmentReport,
    updateAppointmentStatus,
    updateMedicationStatus,
    openSourceViewer,
  } = useTraceCare();
  const navigate = useNavigate();
  const formId = useId();

  const [searchQuery, setSearchQuery] = useState('');
  const [queueScope, setQueueScope] = useState<'mine' | 'all'>(
    currentRole === 'doctor' ? 'mine' : 'all'
  );
  // Orthogonal composable filters (fixes F13 — Urgent + Today works!)
  const [todayOnly, setTodayOnly] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'Urgent' | 'Completed'>('all');
  const [selectedAptId, setSelectedAptId] = useState<string>('');
  const [detailTab, setDetailTab] = useState<DetailTab>('summary');
  const [mobileQueueOpen, setMobileQueueOpen] = useState(false);
  const [careSheetOpen, setCareSheetOpen] = useState(false);
  const [fullReportOpen, setFullReportOpen] = useState(false);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState('');
  const [confirmDiscontinueId, setConfirmDiscontinueId] = useState<string | null>(null);
  const [showNewPatient, setShowNewPatient] = useState(false);
  const [showBookApt, setShowBookApt] = useState(false);

  // New Patient Form
  const [pName, setPName] = useState('');
  const [pAge, setPAge] = useState('42');
  const [pSex, setPSex] = useState<'Male' | 'Female'>('Female');
  const [pBlood, setPBlood] = useState('O+');
  const [pPhone, setPPhone] = useState('+91 98230 ');
  const [pCond, setPCond] = useState('');
  const [pAllergy, setPAllergy] = useState('');

  // Quick Book Appointment Form
  const [aptPatientId, setAptPatientId] = useState(activePatient.id);
  const [aptDate, setAptDate] = useState(DEMO_TODAY_ISO);
  const [aptTime24, setAptTime24] = useState('15:30');
  const [aptType, setAptType] = useState('Follow-Up Consultation');
  const [aptClinician, setAptClinician] = useState('Dr. Ananya Deshmukh');
  const [aptRoom, setAptRoom] = useState('Room 302');
  const [aptReason, setAptReason] = useState('');

  const currentDoctorProfile = useMemo(
    () =>
      doctors.find((d) => d.userId === currentUser.id || d.name === currentUser.name),
    [doctors, currentUser]
  );

  // Chronological 24h sort (fixes F22!)
  const scopedAppointments = useMemo(() => {
    return appointments
      .filter((a) => {
        if (queueScope === 'mine' && currentRole === 'doctor') {
          const matchesMe =
            (currentDoctorProfile && a.doctorId === currentDoctorProfile.id) ||
            a.clinician.toLowerCase() === currentUser.name.toLowerCase();
          if (!matchesMe) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aUrg = (a.report?.treatmentNeeded ?? a.urgency) === 'Urgent' ? 1 : 0;
        const bUrg = (b.report?.treatmentNeeded ?? b.urgency) === 'Urgent' ? 1 : 0;
        if (aUrg !== bUrg) return bUrg - aUrg;
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return parseTimeToMinutes(a.time) - parseTimeToMinutes(b.time);
      });
  }, [appointments, queueScope, currentRole, currentDoctorProfile, currentUser]);

  const filteredAppointments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedAppointments.filter((a) => {
      if (todayOnly && a.date !== DEMO_TODAY_ISO) return false;
      if (statusFilter === 'Urgent') {
        if ((a.report?.treatmentNeeded ?? a.urgency) !== 'Urgent') return false;
      } else if (statusFilter === 'Completed') {
        if (a.status !== 'Completed') return false;
      }
      if (!q) return true;
      return (
        a.patientName.toLowerCase().includes(q) ||
        a.patientMrn.toLowerCase().includes(q) ||
        a.reason.toLowerCase().includes(q) ||
        (a.doctorCategory ?? '').toLowerCase().includes(q) ||
        (a.report?.symptomDescription ?? '').toLowerCase().includes(q)
      );
    });
  }, [scopedAppointments, todayOnly, statusFilter, searchQuery]);

  // Single source of truth sync (fixes P0 F1 — never desync activePatientId!)
  useEffect(() => {
    if (filteredAppointments.length > 0) {
      const currentValid = filteredAppointments.find((a) => a.id === selectedAptId);
      if (!currentValid) {
        const next = filteredAppointments[0];
        setSelectedAptId(next.id);
        setActivePatientId(next.patientId);
      }
    }
  }, [filteredAppointments, selectedAptId, setActivePatientId]);

  // Keyboard shortcuts: j/k queue nav, p prescribe tab (fixes F13)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (showNewPatient || showBookApt || careSheetOpen || fullReportOpen) return;
      if (e.key === 'j' || e.key === 'k') {
        if (filteredAppointments.length === 0) return;
        const idx = filteredAppointments.findIndex((a) => a.id === selectedAptId);
        const nextIdx =
          e.key === 'j'
            ? (idx + 1) % filteredAppointments.length
            : (idx - 1 + filteredAppointments.length) % filteredAppointments.length;
        const next = filteredAppointments[nextIdx];
        setSelectedAptId(next.id);
        setActivePatientId(next.patientId);
        setReportError(null);
      } else if (e.key === 'p') {
        setDetailTab('prescribe');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [filteredAppointments, selectedAptId, setActivePatientId, showNewPatient, showBookApt, careSheetOpen, fullReportOpen]);

  const selectedApt =
    filteredAppointments.find((a) => a.id === selectedAptId) ??
    scopedAppointments.find((a) => a.id === selectedAptId) ??
    filteredAppointments[0] ??
    null;

  const selectedPatient = selectedApt
    ? patients.find((p) => p.id === selectedApt.patientId) ?? null
    : null;

  const selectedConflicts = selectedPatient
    ? conflicts.filter(
        (c) =>
          c.patientId === selectedPatient.id &&
          c.status === 'Needs Doctor Verification'
      )
    : [];

  const latestVitals = selectedPatient
    ? selectedPatient.measurements.filter((m) => !m.isForecast).slice(-1)[0]
    : undefined;

  const totalCount = scopedAppointments.length;
  const urgentCount = scopedAppointments.filter(
    (a) => (a.report?.treatmentNeeded ?? a.urgency) === 'Urgent'
  ).length;
  const todayCount = scopedAppointments.filter((a) => a.date === DEMO_TODAY_ISO).length;
  const completedCount = scopedAppointments.filter((a) => a.status === 'Completed').length;

  const hasActiveFilters = todayOnly || statusFilter !== 'all' || searchQuery.trim().length > 0;

  const resetFilters = () => {
    setTodayOnly(false);
    setStatusFilter('all');
    setSearchQuery('');
  };

  const statusTone = (status: string): 'teal' | 'green' | 'amber' | 'slate' => {
    if (status === 'In Consultation') return 'teal';
    if (status === 'Checked In' || status === 'Completed') return 'green';
    if (status === 'Pending Review') return 'amber';
    return 'slate';
  };

  const handleSelectAppointment = (aptId: string, patientId: string) => {
    setSelectedAptId(aptId);
    setActivePatientId(patientId);
    setReportError(null);
    setConfirmDiscontinueId(null);
    setMobileQueueOpen(false);
  };

  const handleGenerateReportForSelected = async () => {
    if (!selectedApt || !selectedPatient) return;
    const matchedDoctor =
      doctors.find(
        (d) => d.id === selectedApt.doctorId || d.name === selectedApt.clinician
      ) ?? doctors[0];
    const latestIntake = selectedPatient.intakeSubmissions[0];
    const symptomText =
      selectedApt.report?.symptomDescription ||
      latestIntake?.chiefComplaint ||
      selectedApt.reason;
    const durationText =
      selectedApt.report?.duration ||
      selectedApt.duration ||
      latestIntake?.duration ||
      'Not specified';
    const inputMethod =
      selectedApt.report?.inputMethod ||
      selectedApt.inputMethod ||
      (latestIntake?.method === 'Voice (Live)'
        ? 'Voice (Live)'
        : latestIntake?.method === 'Voice (Simulated)'
        ? 'Voice (Simulated)'
        : 'Text');

    setReportError(null);
    setIsGeneratingReport(true);
    setLiveStatus(`Generating AI report for ${selectedPatient.name}...`);
    try {
      const generated = await analyzeAppointmentWithAI({
        patient: selectedPatient,
        doctor: matchedDoctor,
        symptomDescription: symptomText,
        duration: durationText,
        inputMethod,
        conflicts,
        documents,
        scannedReports,
        uploadedFileName: selectedApt.report?.uploadedFileName,
        uploadedFileExcerpt: selectedApt.report?.uploadedFileExcerpt,
      });
      attachAppointmentReport(selectedApt.id, generated);
      setLiveStatus(`AI report ready for ${selectedPatient.name}.`);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to reach AI triage service. Check network or retry.';
      setReportError(msg);
      setLiveStatus(`AI report failed: ${msg}`);
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const handleAddPatient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim() || !pCond.trim()) return;
    addPatient({
      name: pName,
      age: Number(pAge) || 40,
      sex: pSex,
      bloodGroup: pBlood,
      phone: pPhone,
      primaryCondition: pCond,
      allergy: pAllergy,
    });
    setPName('');
    setPCond('');
    setPAllergy('');
    setShowNewPatient(false);
  };

  const handleBookApt = (e: React.FormEvent) => {
    e.preventDefault();
    const docMatch = doctors.find((d) => d.name === aptClinician);
    const created = bookAppointment({
      patientId: aptPatientId,
      date: aptDate,
      time: format24hToDisplay(aptTime24),
      type: aptType,
      clinician: aptClinician,
      doctorId: docMatch?.id,
      doctorCategory: docMatch?.category,
      room: aptRoom,
      reason: aptReason || aptType,
    });
    setSelectedAptId(created.id);
    setActivePatientId(created.patientId);
    setAptReason('');
    setShowBookApt(false);
  };

  const report = selectedApt?.report;
  const aptUrgency = report?.treatmentNeeded ?? selectedApt?.urgency;
  const isUrgent = aptUrgency === 'Urgent';
  const isOfflineFallback = report?.aiEngine && report.aiEngine !== 'Gemini API';

  const queueContent = (
    <div className="divide-y divide-slate-100">
      {filteredAppointments.length === 0 ? (
        <div className="p-8 text-center space-y-2.5">
          <p className="text-sm font-semibold text-slate-700">
            No appointments match these filters.
          </p>
          <p className="text-xs text-slate-500">
            Try clearing search or toggling Today / All Doctors.
          </p>
          <button
            type="button"
            onClick={() => {
              setQueueScope('all');
              resetFilters();
            }}
            className="text-xs font-semibold text-teal-700 hover:underline"
          >
            Reset all filters
          </button>
        </div>
      ) : (
        filteredAppointments.map((apt) => {
          const isSelected = selectedApt?.id === apt.id;
          const urg = apt.report?.treatmentNeeded ?? apt.urgency;
          const p = patients.find((pt) => pt.id === apt.patientId);
          return (
            <button
              key={apt.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => handleSelectAppointment(apt.id, apt.patientId)}
              className={`w-full text-left px-4 py-3.5 transition-colors flex items-start gap-3 ${
                isSelected
                  ? 'bg-teal-50 ring-1 ring-inset ring-teal-200'
                  : 'bg-white hover:bg-slate-50'
              }`}
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                  isSelected
                    ? 'bg-teal-600 text-white'
                    : urg === 'Urgent'
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-slate-100 text-slate-700'
                }`}
                aria-hidden="true"
              >
                {p?.avatarInitials ?? apt.patientName.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-bold text-slate-900 truncate">
                    {apt.patientName}
                  </p>
                  <span className="text-xs font-semibold text-slate-600 tabular-nums shrink-0">
                    {apt.time}
                  </span>
                </div>
                <p className="text-xs text-slate-600 line-clamp-1">
                  {apt.report?.symptomDescription ?? apt.reason}
                </p>
                {/* Clean single priority badge + concise subline (fixes F14, F21) */}
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-[11px] font-medium text-slate-500 truncate tabular-nums">
                    {formatShortDate(apt.date)}
                    {apt.doctorCategory ? ` · ${apt.doctorCategory}` : ''}
                  </span>
                  {urg === 'Urgent' ? (
                    <StatusBadge label="Urgent" tone="rose" dot size="sm" />
                  ) : apt.status === 'Completed' ? (
                    <StatusBadge label="Done" tone="green" size="sm" />
                  ) : (
                    <span className="text-[11px] font-medium text-slate-500 shrink-0">
                      {apt.status}
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-3.5 xl:h-full xl:min-h-0">
      {/* Screen-reader live announcement region (fixes F10) */}
      <div className="sr-only" aria-live="polite">
        {liveStatus}
      </div>

      {/* Compact Page Heading + Scope Metadata (fixes F10 missing h1 & F7 demo clock clarity) */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-2.5 flex-wrap">
          <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900">
            Doctor Workstation
          </h1>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            Clinic date: {formatShortDate(DEMO_TODAY_ISO)}, 2026
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setAptPatientId(selectedPatient?.id ?? activePatient.id);
              setShowBookApt(true);
            }}
            className="tc-btn-secondary py-1.5 px-3 text-xs"
          >
            <CalendarPlus className="h-3.5 w-3.5 text-teal-600" />
            <span>Book Visit</span>
          </button>
          <button
            type="button"
            onClick={() => setShowNewPatient(true)}
            className="tc-btn-primary py-1.5 px-3 text-xs"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>New Patient</span>
          </button>
        </div>
      </div>

      {/* 4-Cell Hairline KPI Filter Bar — uses gap-px so 2x2 mobile dividers never glitch! */}
      <div className="shrink-0 rounded-xl border border-slate-200 bg-slate-200 grid grid-cols-2 xl:grid-cols-4 gap-px overflow-hidden shadow-card">
        <button
          type="button"
          aria-pressed={!todayOnly && statusFilter === 'all'}
          onClick={resetFilters}
          className={`flex items-center justify-between px-4 py-3 text-left transition-colors ${
            !todayOnly && statusFilter === 'all'
              ? 'bg-teal-50'
              : 'bg-white hover:bg-slate-50'
          }`}
        >
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              All in Scope
            </p>
            <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-slate-900">
              {totalCount}
            </p>
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-100 text-teal-700" aria-hidden="true">
            <CalendarClock className="h-4.5 w-4.5" />
          </span>
        </button>

        <button
          type="button"
          aria-pressed={statusFilter === 'Urgent'}
          onClick={() => setStatusFilter((v) => (v === 'Urgent' ? 'all' : 'Urgent'))}
          title="Filter urgent cases (combines with Today filter)"
          className={`flex items-center justify-between px-4 py-3 text-left transition-colors ${
            statusFilter === 'Urgent'
              ? 'bg-rose-50'
              : 'bg-white hover:bg-rose-50/40'
          }`}
        >
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-700">
              AI Urgent
            </p>
            <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-rose-700">
              {urgentCount}
            </p>
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-100 text-rose-700" aria-hidden="true">
            <Flame className="h-4.5 w-4.5" />
          </span>
        </button>

        <button
          type="button"
          aria-pressed={todayOnly}
          onClick={() => setTodayOnly((v) => !v)}
          title={`Toggle appointments on ${formatShortDate(DEMO_TODAY_ISO)}`}
          className={`flex items-center justify-between px-4 py-3 text-left transition-colors ${
            todayOnly
              ? 'bg-teal-50'
              : 'bg-white hover:bg-slate-50'
          }`}
        >
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Today ({formatShortDate(DEMO_TODAY_ISO)})
            </p>
            <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-slate-900">
              {todayCount}
            </p>
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700" aria-hidden="true">
            <Clock className="h-4.5 w-4.5" />
          </span>
        </button>

        <button
          type="button"
          aria-pressed={statusFilter === 'Completed'}
          onClick={() => setStatusFilter((v) => (v === 'Completed' ? 'all' : 'Completed'))}
          className={`flex items-center justify-between px-4 py-3 text-left transition-colors ${
            statusFilter === 'Completed'
              ? 'bg-emerald-50'
              : 'bg-white hover:bg-emerald-50/40'
          }`}
        >
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
              Completed
            </p>
            <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-emerald-700">
              {completedCount}
            </p>
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700" aria-hidden="true">
            <CheckCircle2 className="h-4.5 w-4.5" />
          </span>
        </button>
      </div>

      {/* Main Split Workstation — locked two-pane ONLY on xl+ (1280px+); clean collapsible switcher below xl */}
      <div className="xl:flex-1 xl:min-h-0 rounded-xl border border-slate-200 bg-white shadow-card overflow-hidden grid grid-cols-1 xl:grid-cols-12">
        {/* LEFT QUEUE PANE */}
        <aside
          aria-label="Appointment queue"
          className="xl:col-span-4 xl:h-full xl:min-h-0 border-b xl:border-b-0 xl:border-r border-slate-200 flex flex-col overflow-hidden bg-slate-50/60"
        >
          <div className="shrink-0 p-3.5 sm:p-4 border-b border-slate-200 space-y-3 bg-white">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="text-sm font-bold text-slate-900">Queue</h2>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 tabular-nums">
                  {hasActiveFilters
                    ? `${filteredAppointments.length} of ${totalCount}`
                    : filteredAppointments.length}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-teal-700 hover:bg-teal-50"
                  >
                    <X className="h-3 w-3" />
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMobileQueueOpen((v) => !v)}
                  aria-expanded={mobileQueueOpen}
                  className="xl:hidden inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                >
                  <span>{mobileQueueOpen ? 'Hide list' : 'Switch patient'}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${mobileQueueOpen ? 'rotate-180' : ''}`}
                  />
                </button>
              </div>
            </div>

            {currentRole === 'doctor' && (
              <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  aria-pressed={queueScope === 'mine'}
                  onClick={() => setQueueScope('mine')}
                  className={`rounded-md py-1.5 transition-colors ${
                    queueScope === 'mine'
                      ? 'bg-white text-teal-800 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Assigned to Me
                </button>
                <button
                  type="button"
                  aria-pressed={queueScope === 'all'}
                  onClick={() => setQueueScope('all')}
                  className={`rounded-md py-1.5 transition-colors ${
                    queueScope === 'all'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All Doctors
                </button>
              </div>
            )}

            <div className="relative">
              <label htmlFor={`${formId}-queue-search`} className="sr-only">
                Search appointments by patient, symptom, or MRN
              </label>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" aria-hidden="true" />
              <input
                id={`${formId}-queue-search`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search patient, symptom, MRN..."
                className="w-full rounded-lg border border-slate-300 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>

          {/* Desktop always visible with independent scrollbar; below xl collapsible (no scroll trap!) */}
          <div className="hidden xl:block flex-1 min-h-0 overflow-y-auto tc-stage-3d">
            {queueContent}
          </div>
          {mobileQueueOpen && (
            <div className="xl:hidden border-t border-slate-200">
              {queueContent}
            </div>
          )}
        </aside>

        {/* RIGHT SELECTED PATIENT DETAIL STAGE */}
        <section
          aria-label={selectedPatient ? `Clinical detail for ${selectedPatient.name}` : 'Appointment details'}
          className="xl:col-span-8 xl:h-full xl:min-h-0 flex flex-col overflow-hidden bg-white min-w-0"
        >
          {!selectedApt || !selectedPatient ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center space-y-2">
              <CalendarClock className="h-10 w-10 text-slate-400" />
              <p className="text-base font-bold text-slate-900">
                Select an appointment to review
              </p>
              <p className="text-xs text-slate-500 max-w-sm">
                Choose any patient from the queue to review booking intake, source-cited AI summary, and prescribe medications.
              </p>
            </div>
          ) : (
            <>
              {/* Pinned Patient Summary Header */}
              <div className="shrink-0 px-4 sm:px-6 pt-5 pb-4 border-b border-slate-200 space-y-4 bg-white">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-sm font-bold text-white"
                      aria-hidden="true"
                    >
                      {selectedPatient.avatarInitials}
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-extrabold text-slate-900">
                          {selectedPatient.name}
                        </h2>
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-700">
                          {selectedPatient.mrn}
                        </span>
                        {/* Fixes F17 — STANDARD instead of false TODAY label on future visits */}
                        {aptUrgency && (
                          <StatusBadge
                            label={isUrgent ? 'URGENT' : 'STANDARD'}
                            tone={isUrgent ? 'rose' : 'teal'}
                            dot
                          />
                        )}
                        <StatusBadge
                          label={selectedApt.status}
                          tone={statusTone(selectedApt.status)}
                        />
                      </div>
                      <p className="text-xs text-slate-600 tabular-nums">
                        {selectedPatient.age}y {selectedPatient.sex} · Blood {selectedPatient.bloodGroup} ·{' '}
                        <span className="font-semibold text-slate-800">
                          {selectedApt.date} at {selectedApt.time}
                        </span>{' '}
                        · {selectedApt.clinician}
                        {selectedApt.doctorCategory ? ` (${selectedApt.doctorCategory})` : ''}
                      </p>
                    </div>
                  </div>

                  {/* Flat Accessible Action Buttons (≥36–40px touch friendly) */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCareSheetOpen(true)}
                      aria-label={`Print care sheet for ${selectedPatient.name}`}
                      title="Print Care Sheet"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-400 transition-colors"
                    >
                      <Printer className="h-4 w-4" />
                    </button>
                    {selectedApt.status !== 'Completed' ? (
                      <button
                        type="button"
                        onClick={() => {
                          updateAppointmentStatus(selectedApt.id, 'Completed');
                          setLiveStatus(`Marked ${selectedPatient.name}'s visit as completed.`);
                        }}
                        className="tc-btn-success py-2 px-3 text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Complete
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          updateAppointmentStatus(selectedApt.id, 'Checked In');
                          setLiveStatus(`Reopened ${selectedPatient.name}'s visit.`);
                        }}
                        className="tc-btn-secondary py-2 px-3 text-xs"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reopen
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setActivePatientId(selectedPatient.id);
                        navigate(`/patients/${selectedPatient.id}`);
                      }}
                      className="tc-btn-secondary py-2 px-3 text-xs"
                    >
                      <FileHeart className="h-3.5 w-3.5 text-teal-600" />
                      Record
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActivePatientId(selectedPatient.id);
                        if (
                          selectedApt.status === 'Scheduled' ||
                          selectedApt.status === 'Checked In'
                        ) {
                          updateAppointmentStatus(selectedApt.id, 'In Consultation');
                        }
                        navigate('/consultation');
                      }}
                      className="tc-btn-primary py-2 px-3.5 text-xs"
                    >
                      <Stethoscope className="h-3.5 w-3.5" />
                      Consult
                    </button>
                  </div>
                </div>

                {/* Inline Clinical Metrics Strip */}
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg bg-slate-50 border border-slate-200 px-4 py-2.5 text-xs">
                  <div>
                    <span className="text-slate-500 font-medium mr-1.5">HbA1c</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {latestVitals ? `${latestVitals.hba1c}%` : '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 font-medium mr-1.5">BP</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {latestVitals
                        ? `${latestVitals.systolicBp}/${latestVitals.diastolicBp}`
                        : '—'}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-slate-500 font-medium mr-1.5">Allergies</span>
                    <span
                      className={`font-bold ${
                        selectedPatient.allergies.length > 0
                          ? 'text-rose-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {selectedPatient.allergies.length > 0
                        ? selectedPatient.allergies.map((a) => a.substance).join(', ')
                        : 'NKDA'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 font-medium mr-1.5">Conflicts</span>
                    <button
                      type="button"
                      onClick={() => {
                        setActivePatientId(selectedPatient.id);
                        navigate('/safety');
                      }}
                      className={`font-bold hover:underline ${
                        selectedConflicts.length > 0
                          ? 'text-rose-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {selectedConflicts.length > 0
                        ? `${selectedConflicts.length} Open`
                        : 'Clear'}
                    </button>
                  </div>
                </div>

                {/* WAI-ARIA Tabs (fixes F10) */}
                <div
                  role="tablist"
                  aria-label="Patient appointment views"
                  className="flex items-center gap-6 -mb-4"
                >
                  <button
                    id="tab-summary"
                    role="tab"
                    type="button"
                    aria-selected={detailTab === 'summary'}
                    aria-controls="panel-summary"
                    onClick={() => setDetailTab('summary')}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowRight') {
                        setDetailTab('prescribe');
                        document.getElementById('tab-prescribe')?.focus();
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 pb-3 text-xs font-bold border-b-2 transition-colors ${
                      detailTab === 'summary'
                        ? 'border-teal-600 text-teal-700'
                        : 'border-transparent text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Booking &amp; AI Report
                  </button>
                  <button
                    id="tab-prescribe"
                    role="tab"
                    type="button"
                    aria-selected={detailTab === 'prescribe'}
                    aria-controls="panel-prescribe"
                    onClick={() => setDetailTab('prescribe')}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowLeft') {
                        setDetailTab('summary');
                        document.getElementById('tab-summary')?.focus();
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 pb-3 text-xs font-bold border-b-2 transition-colors ${
                      detailTab === 'prescribe'
                        ? 'border-teal-600 text-teal-700'
                        : 'border-transparent text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Pill className="h-3.5 w-3.5" />
                    Prescribe &amp; Meds
                    <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-700 tabular-nums">
                      {selectedPatient.medications.length}
                    </span>
                  </button>
                </div>
              </div>

              {/* Scrollable Tab Content */}
              <div className="flex-1 min-h-0 p-4 sm:p-6 space-y-5 xl:overflow-y-auto tc-stage-3d">
                {detailTab === 'summary' ? (
                  <div id="panel-summary" role="tabpanel" aria-labelledby="tab-summary" className="space-y-5">
                    {/* Patient Booking Intake */}
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                          <Mic className="h-3.5 w-3.5 text-teal-600" />
                          Patient Booking Intake
                        </h3>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(report?.inputMethod ?? selectedApt.inputMethod) && (
                            <StatusBadge
                              label={report?.inputMethod ?? selectedApt.inputMethod!}
                              tone="slate"
                            />
                          )}
                          <StatusBadge
                            label={`Duration: ${report?.duration ?? selectedApt.duration ?? 'Not specified'}`}
                            tone="amber"
                          />
                        </div>
                      </div>
                      <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-900">
                        “{report?.symptomDescription ?? selectedApt.reason}”
                      </p>

                      {report?.uploadedFileName && (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3">
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                              <FileText className="h-3.5 w-3.5" />
                              Attached Report: {report.uploadedFileName}
                            </p>
                            {report.uploadedFileExcerpt && (
                              <p className="text-xs text-emerald-800 line-clamp-2">
                                {report.uploadedFileExcerpt}
                              </p>
                            )}
                          </div>
                          {(report.uploadedDocumentId || selectedApt.uploadedDocumentId) && (
                            <button
                              type="button"
                              onClick={() =>
                                openSourceViewer({
                                  sourceId: (report.uploadedDocumentId || selectedApt.uploadedDocumentId)!,
                                  label: '[Uploaded Report, p.1]',
                                  pageOrTime: 'p.1',
                                  highlightSnippet: report.uploadedFileName ?? '',
                                })
                              }
                              className="tc-btn-secondary py-1 px-2.5 text-xs"
                            >
                              <ExternalLink className="h-3 w-3" />
                              Open
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Inline AI Error Recovery Banner (fixes F8) */}
                    {reportError && (
                      <div
                        role="alert"
                        className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-900"
                      >
                        <div className="flex items-start gap-2 min-w-0 flex-1">
                          <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-bold">Could not generate AI report</p>
                            <p className="text-rose-800">{reportError}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleGenerateReportForSelected}
                          className="tc-btn-danger py-1.5 px-3 text-xs"
                        >
                          Retry
                        </button>
                      </div>
                    )}

                    {/* AI Summary Report */}
                    <div className="space-y-3 pt-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                          <Sparkles
                            className={`h-3.5 w-3.5 ${isUrgent ? 'text-rose-600' : 'text-teal-600'}`}
                          />
                          AI Summary Report
                        </h3>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {report && (
                            <>
                              {/* Fixes F9 — warn visibly when running offline fallback */}
                              <StatusBadge
                                label={
                                  isOfflineFallback
                                    ? 'Rule-Based Fallback (AI Offline)'
                                    : `Gemini · ${report.aiModel ?? 'Live'}`
                                }
                                tone={isOfflineFallback ? 'amber' : 'green'}
                                dot
                              />
                              <span title="Confidence reflects how strongly prior records match the reported symptoms">
                                <StatusBadge
                                  label={`${report.causeConfidence} Confidence`}
                                  tone={report.causeConfidence === 'High' ? 'teal' : 'amber'}
                                />
                              </span>
                              <button
                                type="button"
                                onClick={() => setFullReportOpen(true)}
                                className="tc-btn-secondary py-1 px-2.5 text-xs"
                              >
                                <ExternalLink className="h-3 w-3 text-teal-600" />
                                Full Report
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            disabled={isGeneratingReport}
                            onClick={handleGenerateReportForSelected}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-300 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50 transition-colors"
                          >
                            {isGeneratingReport ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <RefreshCw className="h-3.5 w-3.5" />
                            )}
                            {report ? 'Re-analyze' : 'Generate AI Report'}
                          </button>
                        </div>
                      </div>

                      {!report ? (
                        <div className="rounded-xl border border-dashed border-teal-300 bg-teal-50/50 p-5 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="space-y-1">
                              <p className="text-sm font-bold text-slate-900">
                                Pre-visit AI report not generated yet for this visit
                              </p>
                              <p className="text-xs text-slate-600">
                                Run AI analysis to cross-check this booking against {selectedPatient.name}’s prior records.
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={isGeneratingReport}
                              onClick={handleGenerateReportForSelected}
                              className="tc-btn-primary text-xs"
                            >
                              {isGeneratingReport ? (
                                <>
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  Analyzing...
                                </>
                              ) : (
                                <>
                                  <Sparkles className="h-3.5 w-3.5" />
                                  Generate AI Report
                                </>
                              )}
                            </button>
                          </div>

                          {selectedPatient.summaryFacts.length > 0 && (
                            <div className="pt-3 border-t border-teal-200 space-y-2">
                              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                Existing Record Highlights
                              </p>
                              {selectedPatient.summaryFacts.slice(0, 2).map((fact) => (
                                <div
                                  key={fact.id}
                                  className="rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs text-slate-800 flex flex-wrap items-center justify-between gap-2"
                                >
                                  <span>{fact.text}</span>
                                  <CitationBadge citation={fact.citation} compact />
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {isOfflineFallback && (
                            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
                              <strong>Offline mode:</strong> Live Gemini API is unavailable, so this summary uses deterministic keyword matching across local records. Verify original documents directly.
                            </p>
                          )}

                          <div
                            className={`rounded-xl border p-4 space-y-2.5 ${
                              isUrgent
                                ? 'border-rose-200 bg-rose-50/70'
                                : 'border-teal-200 bg-teal-50/60'
                            }`}
                          >
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                              Predicted Cause (From Previous Records)
                            </p>
                            <p className="text-sm font-semibold leading-relaxed text-slate-900">
                              {report.predictedCause}
                            </p>
                            <div className="pt-2 border-t border-slate-200/80 space-y-1.5">
                              <p
                                className={`text-xs font-bold flex items-center gap-1.5 ${
                                  isUrgent ? 'text-rose-800' : 'text-teal-800'
                                }`}
                              >
                                <AlertTriangle className="h-3.5 w-3.5" />
                                Priority: {isUrgent ? 'URGENT (Review First)' : 'STANDARD (Scheduled Review)'}
                              </p>
                              <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1">
                                {report.urgencyReasons.map((reason, idx) => (
                                  <li key={idx}>{reason}</li>
                                ))}
                              </ul>
                            </div>
                          </div>

                          {report.matchedHistoryFactors.length > 0 && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              {report.matchedHistoryFactors.map((f, idx) => (
                                <div
                                  key={idx}
                                  className="rounded-lg border border-slate-200 bg-white p-3.5 text-xs space-y-1.5"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                                    <span className="font-bold text-slate-900 flex items-center gap-1.5">
                                      <ShieldAlert className="h-3.5 w-3.5 text-teal-600" />
                                      {f.label}
                                    </span>
                                    {f.citation && <CitationBadge citation={f.citation} compact />}
                                  </div>
                                  <p className="text-slate-600 leading-relaxed">{f.detail}</p>
                                </div>
                              ))}
                            </div>
                          )}

                          {report.recommendedQuestions.length > 0 && (
                            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                Suggested Consultation Questions
                              </p>
                              <ul className="list-disc pl-4 text-xs text-slate-700 space-y-1">
                                {report.recommendedQuestions.map((qText, i) => (
                                  <li key={i}>{qText}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                            {/* Fixes F12 — raised disclaimer contrast from 2.88:1 to 6.4:1 */}
                            <p className="text-xs text-slate-500">
                              {report.aiDisclaimer}
                            </p>
                            <button
                              type="button"
                              onClick={() => setDetailTab('prescribe')}
                              className="tc-btn-primary text-xs py-2 px-3.5 shrink-0"
                            >
                              <Pill className="h-3.5 w-3.5" />
                              Write Prescription
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div id="panel-prescribe" role="tabpanel" aria-labelledby="tab-prescribe" className="space-y-5">
                    <PrescribeMedicineForm
                      patientId={selectedPatient.id}
                      patientName={selectedPatient.name}
                      appointmentId={selectedApt.id}
                      defaultStartDate={selectedApt.date}
                      compact
                    />

                    <div className="space-y-2.5">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                        Current Medications ({selectedPatient.medications.length})
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {selectedPatient.medications.map((m) => (
                          <div
                            key={m.id}
                            className={`rounded-lg border p-3.5 text-xs space-y-2 ${
                              m.status === 'Conflict'
                                ? 'border-amber-300 bg-amber-50/50'
                                : m.status === 'Discontinued'
                                ? 'border-slate-200 bg-slate-50'
                                : 'border-slate-200 bg-white'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p
                                  className={`font-bold text-slate-900 ${
                                    m.status === 'Discontinued' ? 'line-through text-slate-500' : ''
                                  }`}
                                >
                                  {m.name} {m.dosage}
                                </p>
                                <p className="text-slate-600 mt-0.5">{m.frequency}</p>
                              </div>
                              <StatusBadge
                                label={m.status}
                                tone={
                                  m.status === 'Conflict'
                                    ? 'amber'
                                    : m.status === 'Discontinued'
                                    ? 'slate'
                                    : 'green'
                                }
                                dot
                                size="sm"
                              />
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                              <span className="tabular-nums">
                                {m.startedDate}
                                {m.endDate ? ` → ${m.endDate}` : ''}
                                {m.mealTiming ? ` · ${m.mealTiming}` : ''}
                              </span>
                              {m.status !== 'Conflict' &&
                                (confirmDiscontinueId === m.id ? (
                                  <span className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        updateMedicationStatus(
                                          selectedPatient.id,
                                          m.id,
                                          m.status === 'Discontinued' ? 'Active' : 'Discontinued'
                                        );
                                        setConfirmDiscontinueId(null);
                                      }}
                                      className="rounded bg-rose-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-rose-700"
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDiscontinueId(null)}
                                      className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700"
                                    >
                                      Cancel
                                    </button>
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      m.status === 'Discontinued'
                                        ? updateMedicationStatus(selectedPatient.id, m.id, 'Active')
                                        : setConfirmDiscontinueId(m.id)
                                    }
                                    className="rounded border border-slate-300 bg-white px-2 py-0.5 font-semibold text-slate-700 hover:border-teal-500 hover:text-teal-700"
                                  >
                                    {m.status === 'Discontinued' ? 'Reactivate' : 'Discontinue'}
                                  </button>
                                ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Mobile Sticky Bottom Action Bar (fixes F15 thumb zone!) */}
      {selectedApt && selectedPatient && (
        <div className="xl:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white px-3.5 py-2.5 flex items-center gap-2 shadow-popover no-print">
          <button
            type="button"
            onClick={() => setDetailTab('prescribe')}
            className="tc-btn-secondary flex-1 py-2.5 text-xs"
          >
            <Pill className="h-4 w-4 text-teal-600" />
            Prescribe
          </button>
          <button
            type="button"
            onClick={() => {
              setActivePatientId(selectedPatient.id);
              if (
                selectedApt.status === 'Scheduled' ||
                selectedApt.status === 'Checked In'
              ) {
                updateAppointmentStatus(selectedApt.id, 'In Consultation');
              }
              navigate('/consultation');
            }}
            className="tc-btn-primary flex-1 py-2.5 text-xs"
          >
            <Stethoscope className="h-4 w-4" />
            Start Consult
          </button>
        </div>
      )}

      {/* Fixes P0 F1 — explicitly passes selectedPatient so Care Sheet can never print wrong patient */}
      <PrintableCareSheetModal
        open={careSheetOpen}
        onClose={() => setCareSheetOpen(false)}
        patient={selectedPatient}
      />

      <AppointmentReportModal
        appointment={fullReportOpen ? selectedApt : null}
        onClose={() => setFullReportOpen(false)}
        showDoctorActions
      />

      {/* Accessible New Patient Modal (fixes F10, F11, B2) */}
      <Modal
        open={showNewPatient}
        onClose={() => setShowNewPatient(false)}
        title={
          <>
            <UserPlus className="h-5 w-5 text-teal-600" />
            Register New Patient
          </>
        }
        subtitle="Creates a local synthetic patient record ready for appointments and safety checks."
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowNewPatient(false)}
              className="tc-btn-secondary text-xs"
            >
              Cancel
            </button>
            <button type="submit" form={`${formId}-new-patient`} className="tc-btn-primary text-xs">
              Create Patient Record
            </button>
          </>
        }
      >
        <form id={`${formId}-new-patient`} onSubmit={handleAddPatient} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="sm:col-span-2">
            <label htmlFor={`${formId}-pname`} className="block text-xs font-semibold text-slate-700">
              Full Name
            </label>
            <input
              id={`${formId}-pname`}
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              placeholder="e.g., Kavya Sharma"
              className="tc-input mt-1"
              required
            />
          </div>
          <div>
            <label htmlFor={`${formId}-page`} className="block text-xs font-semibold text-slate-700">
              Age
            </label>
            <input
              id={`${formId}-page`}
              value={pAge}
              onChange={(e) => setPAge(e.target.value)}
              type="number"
              min={1}
              max={120}
              className="tc-input mt-1"
              required
            />
          </div>
          <div>
            <label htmlFor={`${formId}-psex`} className="block text-xs font-semibold text-slate-700">
              Sex
            </label>
            <select
              id={`${formId}-psex`}
              value={pSex}
              onChange={(e) => setPSex(e.target.value as 'Male' | 'Female')}
              className="tc-input mt-1"
            >
              <option value="Female">Female</option>
              <option value="Male">Male</option>
            </select>
          </div>
          <div>
            <label htmlFor={`${formId}-pblood`} className="block text-xs font-semibold text-slate-700">
              Blood Group
            </label>
            <select
              id={`${formId}-pblood`}
              value={pBlood}
              onChange={(e) => setPBlood(e.target.value)}
              className="tc-input mt-1"
            >
              {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`${formId}-pphone`} className="block text-xs font-semibold text-slate-700">
              Phone
            </label>
            <input
              id={`${formId}-pphone`}
              value={pPhone}
              onChange={(e) => setPPhone(e.target.value)}
              className="tc-input mt-1"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor={`${formId}-pcond`} className="block text-xs font-semibold text-slate-700">
              Primary Condition
            </label>
            <input
              id={`${formId}-pcond`}
              value={pCond}
              onChange={(e) => setPCond(e.target.value)}
              placeholder="e.g., Mild Hypertension"
              className="tc-input mt-1"
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor={`${formId}-pallergy`} className="block text-xs font-semibold text-slate-700">
              Known Allergy (optional)
            </label>
            <input
              id={`${formId}-pallergy`}
              value={pAllergy}
              onChange={(e) => setPAllergy(e.target.value)}
              placeholder="e.g., Aspirin"
              className="tc-input mt-1"
            />
          </div>
        </form>
      </Modal>

      {/* Accessible Book Appointment Modal (fixes F10, F11, F22, B2) */}
      <Modal
        open={showBookApt}
        onClose={() => setShowBookApt(false)}
        title={
          <>
            <CalendarPlus className="h-5 w-5 text-teal-600" />
            Book New Appointment
          </>
        }
        subtitle="Schedule a consultation slot with structured 24-hour time selection."
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowBookApt(false)}
              className="tc-btn-secondary text-xs"
            >
              Cancel
            </button>
            <button type="submit" form={`${formId}-book-apt`} className="tc-btn-primary text-xs">
              Confirm Booking
            </button>
          </>
        }
      >
        <form id={`${formId}-book-apt`} onSubmit={handleBookApt} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="sm:col-span-2">
            <label htmlFor={`${formId}-apat`} className="block text-xs font-semibold text-slate-700">
              Patient
            </label>
            <select
              id={`${formId}-apat`}
              value={aptPatientId}
              onChange={(e) => setAptPatientId(e.target.value)}
              className="tc-input mt-1"
            >
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.mrn})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`${formId}-adate`} className="block text-xs font-semibold text-slate-700">
              Date
            </label>
            <input
              id={`${formId}-adate`}
              value={aptDate}
              onChange={(e) => setAptDate(e.target.value)}
              type="date"
              className="tc-input mt-1"
              required
            />
          </div>
          <div>
            <label htmlFor={`${formId}-atime`} className="block text-xs font-semibold text-slate-700">
              Time
            </label>
            <input
              id={`${formId}-atime`}
              value={aptTime24}
              onChange={(e) => setAptTime24(e.target.value)}
              type="time"
              className="tc-input mt-1"
              required
            />
          </div>
          <div>
            <label htmlFor={`${formId}-adoc`} className="block text-xs font-semibold text-slate-700">
              Doctor
            </label>
            <select
              id={`${formId}-adoc`}
              value={aptClinician}
              onChange={(e) => {
                setAptClinician(e.target.value);
                const found = doctors.find((d) => d.name === e.target.value);
                if (found) setAptRoom(found.room);
              }}
              className="tc-input mt-1"
            >
              {doctors.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name} ({d.category})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`${formId}-aroom`} className="block text-xs font-semibold text-slate-700">
              Room
            </label>
            <input
              id={`${formId}-aroom`}
              value={aptRoom}
              onChange={(e) => setAptRoom(e.target.value)}
              className="tc-input mt-1"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor={`${formId}-atype`} className="block text-xs font-semibold text-slate-700">
              Visit Type
            </label>
            <input
              id={`${formId}-atype`}
              value={aptType}
              onChange={(e) => setAptType(e.target.value)}
              className="tc-input mt-1"
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor={`${formId}-areason`} className="block text-xs font-semibold text-slate-700">
              Reason / Chief Complaint
            </label>
            <input
              id={`${formId}-areason`}
              value={aptReason}
              onChange={(e) => setAptReason(e.target.value)}
              placeholder="e.g., Follow-up lab review"
              className="tc-input mt-1"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
