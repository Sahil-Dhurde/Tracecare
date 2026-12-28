import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BellRing,
  Calendar,
  FileCheck2,
  FileScan,
  FileText,
  FlaskConical,
  LayoutGrid,
  Mic,
  Pill,
  Plus,
  Printer,
  Search,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { CitationBadge } from '../components/CitationBadge';
import { StatusBadge } from '../components/StatusBadge';
import { PrintableCareSheetModal } from '../components/PrintableCareSheetModal';
import { OcrScannerModal } from '../components/OcrScannerModal';
import { PrescribeMedicineForm } from '../components/PrescribeMedicineForm';
import { maskEmail, maskPhoneNumber } from '../utils/security';
import { readUploadedFilePreview } from '../utils/filePreview';
import { Allergy, SourceDocument, TimelineEvent } from '../types';

type RecordTab = 'overview' | 'medications' | 'reports' | 'timeline' | 'profile';

interface PatientRecordPageProps {
  directoryMode?: boolean;
}

export const PatientRecordPage: React.FC<PatientRecordPageProps> = ({
  directoryMode = false,
}) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    patients,
    activePatient,
    currentRole,
    setActivePatientId,
    documents,
    timeline,
    conflicts,
    appointments,
    openSourceViewer,
    uploadMockReport,
    addAllergy,
    removeAllergy,
    updateMedicationStatus,
    securitySettings,
    updateSecuritySettings,
  } = useTraceCare();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canEditClinical = currentRole === 'doctor' || currentRole === 'admin';
  const isPatientScoped = currentRole === 'patient' && securitySettings.enforceStrictRBAC;

  const [dirSearch, setDirSearch] = useState('');
  const [activeTab, setActiveTab] = useState<RecordTab>('overview');
  const [eventFilter, setEventFilter] = useState<'all' | TimelineEvent['type']>('all');
  const [docTypeFilter, setDocTypeFilter] = useState<'all' | SourceDocument['type']>('all');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadType, setUploadType] = useState<'Lab Report' | 'Uploaded Report' | 'Prescription'>('Lab Report');
  const [showUploadBox, setShowUploadBox] = useState(false);
  const [careSheetOpen, setCareSheetOpen] = useState(false);
  const [ocrOpen, setOcrOpen] = useState(false);

  const [showAddAllergy, setShowAddAllergy] = useState(false);
  const [algSubstance, setAlgSubstance] = useState('');
  const [algReaction, setAlgReaction] = useState('');
  const [algSeverity, setAlgSeverity] = useState<Allergy['severity']>('Moderate');
  const [showPrescribeForm, setShowPrescribeForm] = useState(false);

  useEffect(() => {
    if (directoryMode || isPatientScoped) return;
    if (id && patients.some((p) => p.id === id) && id !== activePatient.id) {
      setActivePatientId(id);
    }
  }, [id, patients, activePatient.id, setActivePatientId, isPatientScoped, directoryMode]);

  const filteredDirectoryPatients = useMemo(() => {
    const q = dirSearch.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.mrn.toLowerCase().includes(q) ||
        p.primaryConditions.some((c) => c.toLowerCase().includes(q)) ||
        p.allergies.some((a) => a.substance.toLowerCase().includes(q))
    );
  }, [patients, dirSearch]);

  // ── Directory View (Doctors & Admins visiting /records) ──
  if (directoryMode && !isPatientScoped) {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Patient Health Records
            </h1>
            <p className="text-sm text-slate-600">
              Select any patient card below to inspect their complete longitudinal health record, vitals, reports &amp; prescriptions
            </p>
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
            <input
              value={dirSearch}
              onChange={(e) => setDirSearch(e.target.value)}
              placeholder="Search name, MRN, condition, allergy..."
              className="tc-input pl-10"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredDirectoryPatients.map((p) => {
            const latest = p.measurements.filter((m) => !m.isForecast).slice(-1)[0];
            const openConflictCount = conflicts.filter(
              (c) => c.patientId === p.id && c.status === 'Needs Doctor Verification'
            ).length;
            const docCount = documents.filter((d) => d.patientId === p.id).length;
            const nextApt = appointments
              .filter((a) => a.patientId === p.id && a.status !== 'Completed')
              .sort((a, b) => a.date.localeCompare(b.date))[0];

            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setActivePatientId(p.id);
                  navigate(`/patients/${p.id}`);
                }}
                className="tc-card p-5 text-left flex flex-col justify-between gap-4 hover:border-teal-400 hover:-translate-y-0.5 hover:shadow-lg transition-all group"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-navy-900 text-sm font-bold text-white tc-icon-3d group-hover:bg-teal-600 transition-colors">
                        {p.avatarInitials}
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-base font-extrabold text-slate-900 truncate">
                          {p.name}
                        </h2>
                        <p className="text-xs text-slate-500">
                          {p.mrn} · {p.age}y {p.sex} · Blood {p.bloodGroup}
                        </p>
                      </div>
                    </div>
                    <StatusBadge
                      label={p.riskLevel}
                      tone={
                        p.riskLevel === 'Elevated'
                          ? 'rose'
                          : p.riskLevel === 'Moderate'
                          ? 'amber'
                          : 'green'
                      }
                      dot
                    />
                  </div>

                  <p className="text-xs font-medium text-slate-700 leading-relaxed line-clamp-2">
                    {p.primaryConditions.join(' · ')}
                  </p>

                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 border border-slate-100 p-2.5 text-center">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-500">HbA1c</p>
                      <p className="text-sm font-extrabold text-slate-900">
                        {latest ? `${latest.hba1c}%` : '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-500">BP</p>
                      <p className="text-sm font-extrabold text-slate-900">
                        {latest ? `${latest.systolicBp}/${latest.diastolicBp}` : '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-500">Reports</p>
                      <p className="text-sm font-extrabold text-slate-900">{docCount}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {openConflictCount > 0 && (
                      <StatusBadge
                        label={`${openConflictCount} Safety Conflict${openConflictCount > 1 ? 's' : ''}`}
                        tone="rose"
                      />
                    )}
                    {p.allergies.length > 0 && (
                      <StatusBadge
                        label={`${p.allergies.length} Allerg${p.allergies.length > 1 ? 'ies' : 'y'}`}
                        tone="amber"
                      />
                    )}
                    <StatusBadge label={`${p.medications.length} Meds`} tone="slate" />
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                  <span className="text-slate-500 truncate">
                    {nextApt ? `Next: ${nextApt.date} · ${nextApt.time}` : `Last visit: ${p.lastVisitDate}`}
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-teal-700 group-hover:translate-x-0.5 transition-transform">
                    Open Record
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // ── Individual Structured Tabbed Patient Record ──
  const handleRealFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const preview = await readUploadedFilePreview(file);
    uploadMockReport(activePatient.id, file.name, uploadType, preview);
    e.target.value = '';
    setShowUploadBox(false);
  };

  const handleUploadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadTitle.trim()) return;
    uploadMockReport(
      activePatient.id,
      uploadTitle.trim(),
      uploadType,
      `Key finding: ${uploadType} uploaded for ${activePatient.name}. Ready for physician review.`
    );
    setUploadTitle('');
    setShowUploadBox(false);
  };

  const handleAddAllergy = (e: React.FormEvent) => {
    e.preventDefault();
    if (!algSubstance.trim()) return;
    addAllergy(activePatient.id, {
      substance: algSubstance,
      reaction: algReaction,
      severity: algSeverity,
    });
    setAlgSubstance('');
    setAlgReaction('');
    setShowAddAllergy(false);
  };

  const patientDocs = documents
    .filter((d) => d.patientId === activePatient.id)
    .filter((d) => docTypeFilter === 'all' || d.type === docTypeFilter);

  const patientTimeline = timeline
    .filter((t) => t.patientId === activePatient.id)
    .filter((t) => eventFilter === 'all' || t.type === eventFilter);

  const openConflicts = conflicts.filter(
    (c) =>
      c.patientId === activePatient.id &&
      c.status === 'Needs Doctor Verification'
  );

  const vitalSeries = activePatient.measurements.filter((m) => !m.isForecast);
  const latestVitals = vitalSeries.slice(-1)[0];

  const eventIcon = (type: TimelineEvent['type']) => {
    switch (type) {
      case 'lab':
        return <FlaskConical className="h-4 w-4 text-teal-700" />;
      case 'prescription':
        return <Pill className="h-4 w-4 text-slate-700" />;
      case 'alert':
        return <AlertTriangle className="h-4 w-4 text-rose-600" />;
      case 'upload':
        return <FileText className="h-4 w-4 text-teal-700" />;
      case 'intake':
        return <Mic className="h-4 w-4 text-emerald-700" />;
      case 'reminder':
        return <BellRing className="h-4 w-4 text-amber-700" />;
      default:
        return <Stethoscope className="h-4 w-4 text-teal-700" />;
    }
  };

  const tabs: Array<{
    id: RecordTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutGrid },
    {
      id: 'medications',
      label: 'Medications & Rx',
      icon: Pill,
      badge: activePatient.medications.length,
    },
    {
      id: 'reports',
      label: 'Reports & Uploads',
      icon: FileCheck2,
      badge: documents.filter((d) => d.patientId === activePatient.id).length,
    },
    {
      id: 'timeline',
      label: 'Timeline & Visits',
      icon: Calendar,
      badge: timeline.filter((t) => t.patientId === activePatient.id).length,
    },
    {
      id: 'profile',
      label: 'Profile & Allergies',
      icon: UserRound,
      badge: activePatient.allergies.length || undefined,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Top breadcrumb / back to directory */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {!isPatientScoped && (
            <button
              type="button"
              onClick={() => navigate('/records')}
              className="tc-btn-secondary text-xs py-1.5"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Patients
            </button>
          )}
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
              Patient Health Record
            </h1>
            <p className="text-xs text-slate-500">
              Structured longitudinal chart · vitals, prescriptions, reports &amp; history
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setCareSheetOpen(true)}
            className="tc-btn-secondary text-xs"
          >
            <Printer className="h-3.5 w-3.5 text-teal-600" />
            Care Sheet (PDF)
          </button>
          <button
            onClick={() => setOcrOpen(true)}
            className="tc-btn-secondary text-xs"
          >
            <FileScan className="h-3.5 w-3.5 text-amber-600" />
            OCR Scan
          </button>
          <button
            onClick={() => {
              setActiveTab('reports');
              setShowUploadBox((v) => !v);
            }}
            className="tc-btn-secondary text-xs"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload Report
          </button>
          <button
            onClick={() => navigate('/summary')}
            className="tc-btn-primary text-xs"
          >
            <Sparkles className="h-3.5 w-3.5" />
            AI Clinical Summary
          </button>
        </div>
      </div>

      {/* Patient Hero Header + Key Vitals Strip */}
      <div className="tc-card overflow-hidden">
        <div className="p-5 flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-teal-50/60 via-white to-white">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-navy-900 text-lg font-extrabold text-white tc-icon-3d">
              {activePatient.avatarInitials}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
                  {activePatient.name}
                </h2>
                <StatusBadge label={activePatient.mrn} tone="teal" />
                <StatusBadge
                  label={`${activePatient.riskLevel} Risk`}
                  tone={
                    activePatient.riskLevel === 'Elevated'
                      ? 'rose'
                      : activePatient.riskLevel === 'Moderate'
                      ? 'amber'
                      : 'green'
                  }
                  dot
                />
              </div>
              <p className="text-xs text-slate-600">
                {activePatient.age} years · {activePatient.sex} · Blood Group{' '}
                <strong>{activePatient.bloodGroup}</strong> · Primary Doctor:{' '}
                <strong>{activePatient.primaryPhysician}</strong>
              </p>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {activePatient.primaryConditions.map((c) => (
                  <span
                    key={c}
                    className="rounded-md bg-white border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700"
                  >
                    {c}
                  </span>
                ))}
                {activePatient.allergies.map((a) => (
                  <span
                    key={a.id}
                    className="rounded-md bg-rose-50 border border-rose-200 px-2 py-0.5 text-[11px] font-bold text-rose-800"
                  >
                    Allergy: {a.substance}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full lg:w-auto">
            <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
              <p className="text-[10px] font-bold uppercase text-slate-500">HbA1c</p>
              <p className="text-lg font-extrabold text-slate-900">
                {latestVitals ? `${latestVitals.hba1c}%` : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
              <p className="text-[10px] font-bold uppercase text-slate-500">Fasting Glucose</p>
              <p className="text-lg font-extrabold text-slate-900">
                {latestVitals ? latestVitals.fastingGlucose : '—'}
                <span className="text-[10px] font-medium text-slate-500 ml-0.5">mg/dL</span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
              <p className="text-[10px] font-bold uppercase text-slate-500">Blood Pressure</p>
              <p className="text-lg font-extrabold text-slate-900">
                {latestVitals ? `${latestVitals.systolicBp}/${latestVitals.diastolicBp}` : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
              <p className="text-[10px] font-bold uppercase text-slate-500">Weight</p>
              <p className="text-lg font-extrabold text-slate-900">
                {latestVitals ? `${latestVitals.weightKg} kg` : '—'}
              </p>
            </div>
          </div>
        </div>

        {/* Clean Tab Bar */}
        <div className="border-t border-slate-100 px-4 py-2 bg-slate-50/70 flex flex-wrap gap-1.5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
                  active
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
                {tab.badge !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      active
                        ? 'bg-white/25 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Upload Box (when toggled) */}
      {showUploadBox && (
        <form
          onSubmit={handleUploadSubmit}
          className="tc-card p-4 bg-teal-50/40 border-teal-200 space-y-3 tc-fade-up"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-5">
              <label className="text-xs font-semibold text-slate-700">Report Title</label>
              <input
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="e.g., Urine Microalbumin Lab Result (Dec 2026)"
                className="tc-input mt-1"
                required
              />
            </div>
            <div className="md:col-span-3">
              <label className="text-xs font-semibold text-slate-700">Document Type</label>
              <select
                value={uploadType}
                onChange={(e) =>
                  setUploadType(e.target.value as 'Lab Report' | 'Uploaded Report' | 'Prescription')
                }
                className="tc-input mt-1"
              >
                <option value="Lab Report">Lab Report</option>
                <option value="Prescription">Prescription</option>
                <option value="Uploaded Report">Uploaded Report</option>
              </select>
            </div>
            <div className="md:col-span-4 flex gap-2">
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={handleRealFileUpload}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="tc-btn-secondary flex-1 text-xs"
              >
                <Upload className="h-3.5 w-3.5" />
                Attach File
              </button>
              <button type="submit" className="tc-btn-primary flex-1 text-xs">
                Save
              </button>
              <button
                type="button"
                onClick={() => setShowUploadBox(false)}
                className="tc-btn-secondary text-xs"
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-5 tc-fade-up">
          {openConflicts.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3.5">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-rose-900">
                    {openConflicts.length} Open Medication Conflict{openConflicts.length > 1 ? 's' : ''}
                  </p>
                  <p className="text-xs text-rose-800">{openConflicts[0].summary}</p>
                </div>
              </div>
              {canEditClinical && (
                <button
                  onClick={() => navigate('/safety')}
                  className="tc-btn-danger py-1.5 text-xs"
                >
                  Review Safety
                </button>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Vitals Trend Chart */}
            <div className="xl:col-span-7 tc-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Glucose &amp; HbA1c Trend
                  </h3>
                  <p className="text-xs text-slate-500">
                    Recorded historical lab measurements
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/progress')}
                  className="text-xs font-bold text-teal-700 hover:underline"
                >
                  Full Progress →
                </button>
              </div>
              {vitalSeries.length < 2 ? (
                <p className="text-xs text-slate-500 py-10 text-center">
                  More readings needed to render trend chart.
                </p>
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={vitalSeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                      <defs>
                        <linearGradient id="tcGlucGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0F6D64" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#0F6D64" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#DCE4E2" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#4D6366' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#4D6366' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: 12, borderColor: '#C0CECB', fontSize: 12 }} />
                      <Area
                        type="monotone"
                        dataKey="fastingGlucose"
                        name="Fasting Glucose (mg/dL)"
                        stroke="#0F6D64"
                        strokeWidth={2.5}
                        fill="url(#tcGlucGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Cited Key Facts */}
            <div className="xl:col-span-5 tc-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-teal-600" />
                  Key Health Highlights
                </h3>
                <button
                  onClick={() => navigate('/summary')}
                  className="text-xs font-bold text-teal-700 hover:underline"
                >
                  AI Summary →
                </button>
              </div>
              {activePatient.summaryFacts.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No AI summary facts generated yet for this patient.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {activePatient.summaryFacts.slice(0, 4).map((fact) => (
                    <div
                      key={fact.id}
                      className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 space-y-1.5"
                    >
                      <p>{fact.text}</p>
                      <CitationBadge citation={fact.citation} compact />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Quick Preview of Active Meds + Last Consultation */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="tc-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Pill className="h-4 w-4 text-teal-600" />
                  Active Medications
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('medications')}
                  className="text-xs font-bold text-teal-700 hover:underline"
                >
                  Manage All →
                </button>
              </div>
              <div className="space-y-2">
                {activePatient.medications.slice(0, 3).map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">
                        {m.name} {m.dosage}
                      </p>
                      <p className="text-slate-500">{m.frequency}</p>
                    </div>
                    <StatusBadge
                      label={m.status}
                      tone={m.status === 'Conflict' ? 'amber' : m.status === 'Discontinued' ? 'slate' : 'green'}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="tc-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Stethoscope className="h-4 w-4 text-teal-600" />
                  Latest Consultation
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('timeline')}
                  className="text-xs font-bold text-teal-700 hover:underline"
                >
                  Full History →
                </button>
              </div>
              {activePatient.previousConsultations[0] ? (
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">
                      {activePatient.previousConsultations[0].chiefComplaint}
                    </span>
                    <span className="text-slate-500">
                      {activePatient.previousConsultations[0].date}
                    </span>
                  </div>
                  <p className="font-medium text-teal-700">
                    {activePatient.previousConsultations[0].clinician} ·{' '}
                    {activePatient.previousConsultations[0].department}
                  </p>
                  <p className="text-slate-600 leading-relaxed">
                    {activePatient.previousConsultations[0].summary}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-500">No previous consultations recorded.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MEDICATIONS & PRESCRIPTIONS */}
      {activeTab === 'medications' && (
        <div className="space-y-4 tc-fade-up">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Medications &amp; Daily Dose Schedule
              </h3>
              <p className="text-xs text-slate-500">
                Prescribed medicines with start/end dates and daily times automatically sync to the patient’s Medicine Tracker
              </p>
            </div>
            {canEditClinical && (
              <button
                type="button"
                onClick={() => setShowPrescribeForm((v) => !v)}
                className="tc-btn-primary text-xs"
              >
                <Plus className="h-4 w-4" />
                {showPrescribeForm ? 'Hide Form' : 'Prescribe Medicine'}
              </button>
            )}
          </div>

          {showPrescribeForm && canEditClinical && (
            <PrescribeMedicineForm
              patientId={activePatient.id}
              patientName={activePatient.name}
              onSaved={() => setShowPrescribeForm(false)}
            />
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {activePatient.medications.map((m) => (
              <div
                key={m.id}
                className={`tc-card p-4 space-y-2.5 ${
                  m.status === 'Conflict'
                    ? 'border-amber-300 bg-amber-50/40'
                    : m.status === 'Discontinued'
                    ? 'opacity-70 bg-slate-50'
                    : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p
                      className={`text-sm font-extrabold text-slate-900 ${
                        m.status === 'Discontinued' ? 'line-through' : ''
                      }`}
                    >
                      {m.name} {m.dosage}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">{m.frequency}</p>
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
                  />
                </div>

                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                    Route: {m.route}
                  </span>
                  <span className="rounded-md bg-teal-50 border border-teal-100 px-2 py-0.5 font-semibold text-teal-800">
                    {m.startedDate}
                    {m.endDate ? ` → ${m.endDate}` : ' (Ongoing)'}
                  </span>
                  {m.mealTiming && (
                    <span className="rounded-md bg-amber-50 border border-amber-100 px-2 py-0.5 font-semibold text-amber-800">
                      {m.mealTiming}
                    </span>
                  )}
                </div>

                {m.instructions && (
                  <p className="text-xs text-slate-600 bg-slate-50 rounded-lg px-2.5 py-1.5">
                    {m.instructions}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                  <span>Prescribed by {m.prescriber}</span>
                  <div className="flex items-center gap-1.5">
                    {canEditClinical && m.status !== 'Conflict' && (
                      <button
                        type="button"
                        onClick={() =>
                          updateMedicationStatus(
                            activePatient.id,
                            m.id,
                            m.status === 'Discontinued' ? 'Active' : 'Discontinued'
                          )
                        }
                        className="rounded border border-slate-200 bg-white px-2 py-0.5 font-semibold text-slate-600 hover:border-teal-300"
                      >
                        {m.status === 'Discontinued' ? 'Reactivate' : 'Discontinue'}
                      </button>
                    )}
                    {m.sourceId && (
                      <CitationBadge
                        citation={{
                          sourceId: m.sourceId,
                          label: m.citationLabel,
                          pageOrTime: 'p.1',
                          highlightSnippet: m.highlightSnippet ?? m.name,
                        }}
                        compact
                      />
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: REPORTS & UPLOADS */}
      {activeTab === 'reports' && (
        <div className="space-y-4 tc-fade-up">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'Lab Report', 'Discharge Summary', 'Prescription', 'Visit Note', 'Uploaded Report', 'Transcript'] as const).map(
                (t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setDocTypeFilter(t)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                      docTypeFilter === t
                        ? 'bg-navy-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {t === 'all' ? 'All Documents' : t}
                  </button>
                )
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowUploadBox((v) => !v)}
              className="tc-btn-primary text-xs"
            >
              <Upload className="h-3.5 w-3.5" />
              Add Report
            </button>
          </div>

          {patientDocs.length === 0 ? (
            <div className="tc-card p-10 text-center text-sm text-slate-500">
              No reports match this category for {activePatient.name}.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {patientDocs.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() =>
                    openSourceViewer({
                      sourceId: d.id,
                      label: `[${d.type}, ${d.fullText[0]?.pageOrTime ?? 'p.1'}]`,
                      pageOrTime: d.fullText[0]?.pageOrTime ?? 'p.1',
                      highlightSnippet: d.fullText[0]?.highlightTokens?.[0] ?? '',
                    })
                  }
                  className="tc-card p-4 text-left space-y-2.5 hover:border-teal-400 hover:-translate-y-0.5 hover:shadow-md transition-all"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 border border-teal-100">
                      <FileText className="h-4 w-4" />
                    </span>
                    <StatusBadge label={d.type} tone={d.type === 'Transcript' ? 'teal' : 'slate'} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900 line-clamp-2">{d.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {d.facility} · {d.date}
                    </p>
                  </div>
                  {d.fullText[0]?.content && (
                    <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                      {d.fullText[0].content}
                    </p>
                  )}
                  <p className="text-[11px] font-bold text-teal-700 pt-1">
                    Open in Evidence Viewer →
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: TIMELINE & CONSULTATIONS */}
      {activeTab === 'timeline' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 tc-fade-up">
          <div className="xl:col-span-7 tc-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Calendar className="h-4 w-4 text-teal-600" />
                Chronological Health Timeline
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'visit', 'lab', 'prescription', 'upload', 'alert', 'intake'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setEventFilter(f)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize transition-colors ${
                      eventFilter === f
                        ? 'bg-navy-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {patientTimeline.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                No timeline events match this filter.
              </p>
            ) : (
              <div className="relative pl-6 space-y-4 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                {patientTimeline.map((evt) => (
                  <div key={evt.id} className="relative">
                    <div className="absolute -left-6 top-1 flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white shadow-sm">
                      {eventIcon(evt.type)}
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold text-slate-900">{evt.title}</p>
                        <span className="text-[11px] text-slate-500">
                          {evt.date} · {evt.time}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{evt.summary}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-[10px] font-semibold text-slate-500">
                          {evt.actor}
                        </span>
                        {evt.sourceId && evt.citationLabel && (
                          <CitationBadge
                            citation={{
                              sourceId: evt.sourceId,
                              label: evt.citationLabel,
                              pageOrTime: 'p.1',
                              highlightSnippet: evt.highlightSnippet ?? '',
                            }}
                            compact
                          />
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="xl:col-span-5 tc-card p-5 space-y-3 h-fit">
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Stethoscope className="h-4 w-4 text-teal-600" />
              Previous Consultations
            </h3>
            {activePatient.previousConsultations.length === 0 ? (
              <p className="text-xs text-slate-500">No previous consultations recorded.</p>
            ) : (
              <div className="space-y-3">
                {activePatient.previousConsultations.map((pc) => (
                  <div
                    key={pc.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">
                        {pc.chiefComplaint}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500">{pc.date}</span>
                    </div>
                    <p className="text-[11px] text-teal-700 font-semibold">
                      {pc.clinician} · {pc.department}
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed">{pc.summary}</p>
                    <CitationBadge
                      citation={{
                        sourceId: pc.sourceId,
                        label: pc.citationLabel,
                        pageOrTime: pc.citationLabel.includes('p.2') ? 'p.2' : 'p.1',
                        highlightSnippet: pc.highlightSnippet,
                      }}
                      compact
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: PROFILE & ALLERGIES */}
      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 tc-fade-up">
          <div className="tc-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-slate-900">
                Demographics &amp; Contact
              </h3>
              <button
                onClick={() =>
                  updateSecuritySettings({
                    maskSensitiveContact: !securitySettings.maskSensitiveContact,
                  })
                }
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-teal-700 hover:bg-teal-50"
              >
                {securitySettings.maskSensitiveContact ? 'Reveal Contact' : 'Mask Contact'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-[11px] text-slate-500">Full Name</p>
                <p className="font-bold text-slate-900">{activePatient.name}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">MRN</p>
                <p className="font-bold text-slate-900">{activePatient.mrn}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Phone</p>
                <p className="text-xs font-semibold text-slate-800">
                  {maskPhoneNumber(activePatient.phone, securitySettings.maskSensitiveContact)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Email</p>
                <p className="text-xs font-semibold text-slate-800">
                  {maskEmail(activePatient.email, securitySettings.maskSensitiveContact)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Emergency Contact</p>
                <p className="text-xs font-semibold text-slate-800">
                  {maskPhoneNumber(activePatient.emergencyContact, securitySettings.maskSensitiveContact)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Next Visit</p>
                <p className="text-xs font-semibold text-slate-800">{activePatient.nextVisitDate}</p>
              </div>
              <div className="col-span-2">
                <p className="text-[11px] text-slate-500">Address</p>
                <p className="text-xs font-semibold text-slate-800">{activePatient.address}</p>
              </div>
            </div>
          </div>

          <div className="tc-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-rose-600" />
                Recorded Allergies
              </h3>
              {canEditClinical && (
                <button
                  type="button"
                  onClick={() => setShowAddAllergy((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-teal-300"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Allergy
                </button>
              )}
            </div>

            {showAddAllergy && canEditClinical && (
              <form
                onSubmit={handleAddAllergy}
                className="rounded-xl border border-rose-200 bg-rose-50/40 p-3 space-y-2"
              >
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={algSubstance}
                    onChange={(e) => setAlgSubstance(e.target.value)}
                    placeholder="Substance (e.g., Latex)"
                    className="tc-input text-xs py-1.5"
                    required
                  />
                  <select
                    value={algSeverity}
                    onChange={(e) => setAlgSeverity(e.target.value as Allergy['severity'])}
                    className="tc-input text-xs py-1.5"
                  >
                    <option value="Mild">Mild</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Severe">Severe</option>
                  </select>
                </div>
                <input
                  value={algReaction}
                  onChange={(e) => setAlgReaction(e.target.value)}
                  placeholder="Reaction (e.g., Skin rash)"
                  className="tc-input text-xs py-1.5"
                />
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowAddAllergy(false)}
                    className="tc-btn-secondary py-1 px-2.5 text-[11px]"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="tc-btn-primary py-1 px-2.5 text-[11px]">
                    Save Allergy
                  </button>
                </div>
              </form>
            )}

            {activePatient.allergies.length === 0 ? (
              <p className="text-sm text-slate-500">No known drug allergies recorded.</p>
            ) : (
              <div className="space-y-2.5">
                {activePatient.allergies.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl border border-rose-200 bg-rose-50/50 p-3 flex items-start justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm font-bold text-rose-900">{a.substance}</p>
                      <p className="text-xs text-rose-800">{a.reaction}</p>
                      {a.sourceId && (
                        <div className="mt-1.5">
                          <CitationBadge
                            citation={{
                              sourceId: a.sourceId,
                              label: a.citationLabel,
                              pageOrTime: 'p.1',
                              highlightSnippet: a.highlightSnippet ?? a.substance,
                            }}
                            compact
                          />
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge
                        label={a.severity}
                        tone={a.severity === 'Severe' ? 'rose' : 'amber'}
                      />
                      {canEditClinical && (
                        <button
                          type="button"
                          onClick={() => removeAllergy(activePatient.id, a.id)}
                          className="rounded p-1 text-rose-400 hover:bg-rose-100 hover:text-rose-700"
                          title="Remove allergy"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <PrintableCareSheetModal open={careSheetOpen} onClose={() => setCareSheetOpen(false)} />
      <OcrScannerModal open={ocrOpen} onClose={() => setOcrOpen(false)} />
    </div>
  );
};
