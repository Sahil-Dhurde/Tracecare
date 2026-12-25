import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CalendarPlus,
  ClipboardList,
  Clock,
  FileHeart,
  Flame,
  Mic,
  Printer,
  Search,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { JourneyStepper } from '../components/JourneyStepper';
import { StatusBadge } from '../components/StatusBadge';
import { CitationBadge } from '../components/CitationBadge';
import { TiltCard } from '../components/TiltCard';
import { TimelineDiffCard } from '../components/TimelineDiffCard';
import { PrintableCareSheetModal } from '../components/PrintableCareSheetModal';
import { computePatientUrgency } from '../utils/riskScore';

export const DoctorDashboard: React.FC = () => {
  const {
    appointments,
    patients,
    activePatient,
    setActivePatientId,
    soapNotes,
    conflicts,
    reminders,
    auditLogs,
    consents,
    addPatient,
    bookAppointment,
  } = useTraceCare();
  const [searchQuery, setSearchQuery] = useState('');
  const [queueSort, setQueueSort] = useState<'urgency' | 'time'>('urgency');
  const [careSheetOpen, setCareSheetOpen] = useState(false);
  const [showNewPatient, setShowNewPatient] = useState(false);
  const [showBookApt, setShowBookApt] = useState(false);
  const navigate = useNavigate();

  // New Patient Form
  const [pName, setPName] = useState('');
  const [pAge, setPAge] = useState('42');
  const [pSex, setPSex] = useState<'Male' | 'Female'>('Female');
  const [pBlood, setPBlood] = useState('O+');
  const [pPhone, setPPhone] = useState('+91 98230 ');
  const [pCond, setPCond] = useState('');
  const [pAllergy, setPAllergy] = useState('');

  // New Appointment Form
  const [aptPatientId, setAptPatientId] = useState(activePatient.id);
  const [aptDate, setAptDate] = useState('2026-12-20');
  const [aptTime, setAptTime] = useState('03:30 PM');
  const [aptType, setAptType] = useState('Follow-Up Consultation');
  const [aptClinician, setAptClinician] = useState('Dr. Ananya Deshmukh');
  const [aptRoom, setAptRoom] = useState('Room 302');
  const [aptReason, setAptReason] = useState('');

  const todayAppointments = appointments.filter((a) => a.date === '2026-12-20');
  const prioritizedQueue = useMemo(() => {
    const withRisk = todayAppointments.map((apt) => {
      const patient = patients.find((p) => p.id === apt.patientId);
      const urgency = computePatientUrgency(patient, conflicts, reminders, soapNotes, apt);
      return { apt, urgency };
    });
    if (queueSort === 'urgency') {
      return [...withRisk].sort((a, b) => b.urgency.score - a.urgency.score);
    }
    return withRisk;
  }, [todayAppointments, patients, conflicts, reminders, soapNotes, queueSort]);
  const pendingNotesCount = Object.values(soapNotes).filter(
    (s) => s.status === 'Pending Review' || s.status === 'Draft'
  ).length;
  const openConflicts = conflicts.filter((c) => c.status === 'Needs Doctor Verification');

  const queueChartData = useMemo(() => {
    const counts = {
      'In Consult': todayAppointments.filter((a) => a.status === 'In Consultation').length,
      'Checked In': todayAppointments.filter((a) => a.status === 'Checked In').length,
      Scheduled: todayAppointments.filter((a) => a.status === 'Scheduled').length,
      Completed: todayAppointments.filter((a) => a.status === 'Completed').length,
    };
    return [
      { name: 'In Consult', value: counts['In Consult'], color: '#4457D4' },
      { name: 'Checked In', value: counts['Checked In'], color: '#188F71' },
      { name: 'Scheduled', value: counts.Scheduled, color: '#8F97B8' },
      { name: 'Completed', value: counts.Completed, color: '#1A2145' },
    ];
  }, [todayAppointments]);

  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.mrn.toLowerCase().includes(q) ||
        p.primaryConditions.some((c) => c.toLowerCase().includes(q))
    );
  }, [patients, searchQuery]);

  const statusTone = (status: string): 'teal' | 'green' | 'amber' | 'slate' => {
    if (status === 'In Consultation') return 'teal';
    if (status === 'Checked In' || status === 'Completed') return 'green';
    if (status === 'Pending Review') return 'amber';
    return 'slate';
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
    bookAppointment({
      patientId: aptPatientId,
      date: aptDate,
      time: aptTime,
      type: aptType,
      clinician: aptClinician,
      room: aptRoom,
      reason: aptReason || aptType,
    });
    setAptReason('');
    setShowBookApt(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Doctor Dashboard
          </h1>
          <p className="text-sm text-slate-600">
            Sunday, December 20, 2026 · Dr. Ananya Deshmukh · Internal Medicine Clinic
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setAptPatientId(activePatient.id);
              setShowBookApt(true);
            }}
            className="tc-btn-secondary"
          >
            <CalendarPlus className="h-4 w-4 text-teal-600" />
            Book Visit
          </button>
          <button onClick={() => setShowNewPatient(true)} className="tc-btn-secondary">
            <UserPlus className="h-4 w-4 text-slate-700" />
            New Patient
          </button>
          <button onClick={() => navigate('/consultation')} className="tc-btn-secondary">
            <Mic className="h-4 w-4 text-teal-600" />
            Consultation
          </button>
          <button onClick={() => setCareSheetOpen(true)} className="tc-btn-secondary">
            <Printer className="h-4 w-4 text-teal-600" />
            Care Sheet (PDF)
          </button>
          <button onClick={() => navigate('/summary')} className="tc-btn-primary">
            <Sparkles className="h-4 w-4" />
            Cited Summary
          </button>
        </div>
      </div>

      <JourneyStepper />

      {/* Safety Alert Callout */}
      {openConflicts.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50/95 px-5 py-3.5 shadow-[0_8px_24px_-12px_rgba(225,29,72,0.28)]">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white tc-icon-3d">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-rose-900">
                {openConflicts.length} Medication Discrepancies Pending Verification
              </p>
              <p className="text-xs text-rose-800">
                Cross-document entries flagged across clinic prescriptions and external notes. Physician review required.
              </p>
            </div>
          </div>
          <button onClick={() => navigate('/safety')} className="tc-btn-danger py-1.5 text-xs">
            Review Conflicts
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 3D Tilt KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <TiltCard
          intensity={9}
          className="tc-card tc-card-interactive p-5 cursor-pointer"
          onClick={() => {
            setAptPatientId(activePatient.id);
            setShowBookApt(true);
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Today’s Appointments
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white tc-icon-3d">
              <CalendarClock className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{todayAppointments.length}</p>
          <p className="mt-1 text-xs text-teal-700 font-medium">Click to schedule new visit</p>
        </TiltCard>

        <TiltCard
          intensity={9}
          className="tc-card tc-card-interactive p-5 cursor-pointer"
          onClick={() => navigate('/soap')}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Pending Clinical Notes
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-white tc-icon-3d">
              <ClipboardList className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{pendingNotesCount}</p>
          <p className="mt-1 text-xs text-amber-700 font-medium">Awaiting doctor sign-off</p>
        </TiltCard>

        <TiltCard
          intensity={9}
          className="tc-card tc-card-interactive p-5 cursor-pointer"
          onClick={() => navigate('/safety')}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Safety Conflicts Open
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-600 text-white tc-icon-3d">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{openConflicts.length}</p>
          <p className="mt-1 text-xs text-rose-700 font-medium">Manual verification required</p>
        </TiltCard>

        <TiltCard
          intensity={9}
          className="tc-card tc-card-interactive p-5 cursor-pointer"
          onClick={() => setShowNewPatient(true)}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Active Patients
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white tc-icon-3d">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{patients.length}</p>
          <p className="mt-1 text-xs text-slate-600 font-medium">Click to register new patient</p>
        </TiltCard>
      </div>

      {/* Main 12-col balanced grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 space-y-5">
          <div className="tc-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 bg-gradient-to-r from-white via-white to-teal-50/50">
              <div>
                <h2 className="text-base font-bold text-slate-900">Today’s Appointment Queue</h2>
                <p className="text-xs text-slate-500">Prioritized by clinical urgency or clock time — click any row to switch patient</p>
              </div>
              <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100/90 p-1">
                <button
                  type="button"
                  onClick={() => setQueueSort('urgency')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all ${
                    queueSort === 'urgency'
                      ? 'bg-teal-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  <Flame className="h-3 w-3" />
                  Urgency
                </button>
                <button
                  type="button"
                  onClick={() => setQueueSort('time')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all ${
                    queueSort === 'time'
                      ? 'bg-navy-800 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  <Clock className="h-3 w-3" />
                  Time
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-2.5">Time</th>
                    <th className="px-4 py-2.5">Patient</th>
                    <th className="px-4 py-2.5">Priority &amp; Risk</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-5 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {prioritizedQueue.map(({ apt, urgency }) => {
                    const isSelected = apt.patientId === activePatient.id;
                    return (
                      <tr
                        key={apt.id}
                        onClick={() => setActivePatientId(apt.patientId)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-teal-50/60' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-5 py-3 font-semibold text-slate-900 whitespace-nowrap">
                          {apt.time}
                          <div className="text-[11px] font-normal text-slate-500">{apt.room}</div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-semibold text-slate-900">{apt.patientName}</div>
                          <div className="text-[11px] text-slate-500">{apt.patientMrn}</div>
                        </td>
                        <td className="px-4 py-3 min-w-[180px]">
                          <div className="flex items-center gap-2">
                            <StatusBadge label={`${urgency.level} · ${urgency.score}`} tone={urgency.tone} dot />
                          </div>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {urgency.reasons.slice(0, 2).map((r) => (
                              <span key={r} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                {r}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <StatusBadge label={apt.status} tone={statusTone(apt.status)} dot />
                        </td>
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setActivePatientId(apt.patientId);
                              navigate(`/patients/${apt.patientId}`);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-teal-700 shadow-sm hover:border-teal-300 hover:bg-teal-50"
                          >
                            Open Chart
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Patient Directory Search */}
          <div className="tc-card p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900">Patient Directory</h2>
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name, MRN, or condition..."
                  className="tc-input pl-9 py-1.5"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredPatients.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    setActivePatientId(p.id);
                    navigate(`/patients/${p.id}`);
                  }}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all hover:-translate-y-0.5 hover:shadow-md ${
                    p.id === activePatient.id
                      ? 'border-teal-400 bg-teal-50/50 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-xs font-bold text-white tc-icon-3d">
                    {p.avatarInitials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-slate-900 truncate">{p.name}</p>
                      <span className="text-[11px] font-medium text-slate-500">
                        {p.age}
                        {p.sex[0]}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">{p.mrn}</p>
                    <p className="mt-1 text-xs text-slate-700 truncate">
                      {p.primaryConditions.join(' · ')}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right column */}
        <div className="xl:col-span-5 space-y-5">
          <TiltCard intensity={4} className="tc-card p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-sm font-bold text-white tc-icon-3d">
                  {activePatient.avatarInitials}
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                    Active Patient Overview
                  </p>
                  <h2 className="text-lg font-bold text-slate-900">{activePatient.name}</h2>
                  <p className="text-xs text-slate-500">
                    {activePatient.mrn} · {activePatient.age}y {activePatient.sex} · Blood {activePatient.bloodGroup}
                  </p>
                </div>
              </div>
              <StatusBadge
                label={consents[activePatient.id]?.recordingConsent ? 'Consent On' : 'Consent Off'}
                tone={consents[activePatient.id]?.recordingConsent ? 'green' : 'amber'}
                dot
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-2.5">
                <p className="text-[11px] text-slate-500">Latest HbA1c</p>
                <p className="text-base font-extrabold text-slate-900">
                  {activePatient.measurements.filter((m) => !m.isForecast).slice(-1)[0]?.hba1c ?? '—'}%
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-2.5">
                <p className="text-[11px] text-slate-500">Blood Pressure</p>
                <p className="text-base font-extrabold text-slate-900">
                  {activePatient.measurements.filter((m) => !m.isForecast).slice(-1)[0]?.systolicBp ?? '—'}/
                  {activePatient.measurements.filter((m) => !m.isForecast).slice(-1)[0]?.diastolicBp ?? '—'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-2.5">
                <p className="text-[11px] text-slate-500">Medications</p>
                <p className="text-base font-extrabold text-slate-900">{activePatient.medications.length}</p>
              </div>
            </div>

            {activePatient.summaryFacts.slice(0, 2).length > 0 && (
              <div className="space-y-2 rounded-xl border border-teal-100 bg-teal-50/50 p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-teal-800">
                  Key Cited Context
                </p>
                {activePatient.summaryFacts.slice(0, 2).map((fact) => (
                  <div key={fact.id} className="text-xs leading-relaxed text-slate-700">
                    {fact.text} <CitationBadge citation={fact.citation} compact />
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button onClick={() => navigate(`/patients/${activePatient.id}`)} className="tc-btn-secondary py-2 text-xs">
                <FileHeart className="h-3.5 w-3.5 text-slate-500" />
                Full Record
              </button>
              <button onClick={() => navigate('/soap')} className="tc-btn-primary py-2 text-xs">
                <ClipboardList className="h-3.5 w-3.5" />
                Review SOAP
              </button>
            </div>
          </TiltCard>

          <div className="tc-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Today’s Queue Breakdown</h2>
              <StatusBadge label={`${todayAppointments.length} Visits`} tone="teal" />
            </div>
            <div className="h-36 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={queueChartData} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E0E4F1" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#606891' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#606891' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 10, borderColor: '#C5CBE0', fontSize: 12 }} />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={36}>
                    {queueChartData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="tc-card p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Activity className="h-4 w-4 text-teal-600" />
                Recent Activity
              </h2>
              <button onClick={() => navigate('/admin')} className="text-xs font-semibold text-teal-700 hover:underline">
                Audit Log →
              </button>
            </div>
            <div className="space-y-3">
              {auditLogs.slice(0, 5).map((log) => (
                <div key={log.id} className="flex items-start gap-3 border-b border-slate-100 pb-3 last:border-0 last:pb-0">
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      log.severity === 'warning'
                        ? 'bg-amber-500'
                        : log.severity === 'success'
                        ? 'bg-emerald-500'
                        : 'bg-teal-500'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900 truncate">{log.action}</p>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 whitespace-nowrap">
                        <Clock className="h-3 w-3" />
                        {log.timestamp.split(' ').slice(1).join(' ')}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">{log.details}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Since Last Visit — Timeline Diff */}
      <TimelineDiffCard onOpenCareSheet={() => setCareSheetOpen(true)} compact />

      <PrintableCareSheetModal open={careSheetOpen} onClose={() => setCareSheetOpen(false)} />

      {/* New Patient Modal */}
      {showNewPatient && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          onClick={() => setShowNewPatient(false)}
        >
          <form
            onSubmit={handleAddPatient}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4 tc-fade-up"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-teal-600" />
                Register New Patient
              </h3>
              <button type="button" onClick={() => setShowNewPatient(false)} className="rounded-lg p-1 hover:bg-slate-100">
                <X className="h-4 w-4 text-slate-500" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-700">Full Name</label>
                <input value={pName} onChange={(e) => setPName(e.target.value)} placeholder="e.g., Kavya Sharma" className="tc-input mt-1" required />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Age</label>
                <input value={pAge} onChange={(e) => setPAge(e.target.value)} type="number" min={1} max={120} className="tc-input mt-1" required />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Sex</label>
                <select value={pSex} onChange={(e) => setPSex(e.target.value as 'Male' | 'Female')} className="tc-input mt-1">
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Blood Group</label>
                <select value={pBlood} onChange={(e) => setPBlood(e.target.value)} className="tc-input mt-1">
                  {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Phone</label>
                <input value={pPhone} onChange={(e) => setPPhone(e.target.value)} className="tc-input mt-1" />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-700">Primary Condition</label>
                <input value={pCond} onChange={(e) => setPCond(e.target.value)} placeholder="e.g., Mild Hypertension" className="tc-input mt-1" required />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-700">Known Allergy (optional)</label>
                <input value={pAllergy} onChange={(e) => setPAllergy(e.target.value)} placeholder="e.g., Aspirin" className="tc-input mt-1" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowNewPatient(false)} className="tc-btn-secondary">Cancel</button>
              <button type="submit" className="tc-btn-primary">Create Patient Record</button>
            </div>
          </form>
        </div>
      )}

      {/* Book Appointment Modal */}
      {showBookApt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          onClick={() => setShowBookApt(false)}
        >
          <form
            onSubmit={handleBookApt}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4 tc-fade-up"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <CalendarPlus className="h-5 w-5 text-teal-600" />
                Book New Appointment
              </h3>
              <button type="button" onClick={() => setShowBookApt(false)} className="rounded-lg p-1 hover:bg-slate-100">
                <X className="h-4 w-4 text-slate-500" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-700">Patient</label>
                <select value={aptPatientId} onChange={(e) => setAptPatientId(e.target.value)} className="tc-input mt-1">
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.mrn})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Date</label>
                <input value={aptDate} onChange={(e) => setAptDate(e.target.value)} type="date" className="tc-input mt-1" required />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Time</label>
                <input value={aptTime} onChange={(e) => setAptTime(e.target.value)} placeholder="03:30 PM" className="tc-input mt-1" required />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Clinician</label>
                <select value={aptClinician} onChange={(e) => setAptClinician(e.target.value)} className="tc-input mt-1">
                  <option>Dr. Ananya Deshmukh</option>
                  <option>Dr. Siddharth Rao</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Room</label>
                <input value={aptRoom} onChange={(e) => setAptRoom(e.target.value)} className="tc-input mt-1" />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-700">Visit Type</label>
                <input value={aptType} onChange={(e) => setAptType(e.target.value)} className="tc-input mt-1" required />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-700">Reason / Chief Complaint</label>
                <input value={aptReason} onChange={(e) => setAptReason(e.target.value)} placeholder="e.g., Follow-up lab review" className="tc-input mt-1" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowBookApt(false)} className="tc-btn-secondary">Cancel</button>
              <button type="submit" className="tc-btn-primary">Confirm Booking</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
