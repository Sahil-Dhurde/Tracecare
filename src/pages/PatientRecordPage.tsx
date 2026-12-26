import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  FileScan,
  FileText,
  FlaskConical,
  Pill,
  Plus,
  Printer,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  Stethoscope,
  BellRing,
  Mic,
  FileCheck2,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { PatientBanner } from '../components/PatientBanner';
import { CitationBadge } from '../components/CitationBadge';
import { StatusBadge } from '../components/StatusBadge';
import { TimelineDiffCard } from '../components/TimelineDiffCard';
import { PrintableCareSheetModal } from '../components/PrintableCareSheetModal';
import { OcrScannerModal } from '../components/OcrScannerModal';
import { maskEmail, maskPhoneNumber } from '../utils/security';
import { readUploadedFilePreview } from '../utils/filePreview';
import { Allergy, TimelineEvent } from '../types';

export const PatientRecordPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    patients,
    activePatient,
    currentRole,
    setActivePatientId,
    documents,
    timeline,
    openSourceViewer,
    uploadMockReport,
    addAllergy,
    removeAllergy,
    addMedication,
    updateMedicationStatus,
    securitySettings,
    updateSecuritySettings,
  } = useTraceCare();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canEditClinical = currentRole === 'doctor' || currentRole === 'admin';
  const isPatientScoped = currentRole === 'patient' && securitySettings.enforceStrictRBAC;

  const [eventFilter, setEventFilter] = useState<'all' | TimelineEvent['type']>('all');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadType, setUploadType] = useState<'Lab Report' | 'Uploaded Report' | 'Prescription'>('Lab Report');
  const [showUploadBox, setShowUploadBox] = useState(false);
  const [careSheetOpen, setCareSheetOpen] = useState(false);
  const [ocrOpen, setOcrOpen] = useState(false);

  const [showAddAllergy, setShowAddAllergy] = useState(false);
  const [algSubstance, setAlgSubstance] = useState('');
  const [algReaction, setAlgReaction] = useState('');
  const [algSeverity, setAlgSeverity] = useState<Allergy['severity']>('Moderate');

  const [showAddMed, setShowAddMed] = useState(false);
  const [medName, setMedName] = useState('');
  const [medDosage, setMedDosage] = useState('');
  const [medFreq, setMedFreq] = useState('Once daily');
  const [medRoute, setMedRoute] = useState('Oral');

  useEffect(() => {
    if (isPatientScoped) return;
    if (id && patients.some((p) => p.id === id) && id !== activePatient.id) {
      setActivePatientId(id);
    }
  }, [id, patients, activePatient.id, setActivePatientId, isPatientScoped]);

  const handleRealFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const preview = await readUploadedFilePreview(file);
    uploadMockReport(activePatient.id, file.name, uploadType, preview);
    e.target.value = '';
    setShowUploadBox(false);
  };

  const handleAddAllergy = (e: React.FormEvent) => {
    e.preventDefault();
    if (!algSubstance.trim()) return;
    addAllergy(activePatient.id, { substance: algSubstance, reaction: algReaction, severity: algSeverity });
    setAlgSubstance('');
    setAlgReaction('');
    setShowAddAllergy(false);
  };

  const handleAddMed = (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName.trim() || !medDosage.trim()) return;
    addMedication(activePatient.id, { name: medName, dosage: medDosage, frequency: medFreq, route: medRoute });
    setMedName('');
    setMedDosage('');
    setShowAddMed(false);
  };

  const patientDocs = documents.filter((d) => d.patientId === activePatient.id);
  const patientTimeline = timeline
    .filter((t) => t.patientId === activePatient.id)
    .filter((t) => eventFilter === 'all' || t.type === eventFilter);

  const eventIcon = (type: TimelineEvent['type']) => {
    switch (type) {
      case 'lab': return <FlaskConical className="h-4 w-4 text-teal-700" />;
      case 'prescription': return <Pill className="h-4 w-4 text-slate-700" />;
      case 'alert': return <AlertTriangle className="h-4 w-4 text-rose-600" />;
      case 'upload': return <FileText className="h-4 w-4 text-sky-700" />;
      case 'intake': return <Mic className="h-4 w-4 text-emerald-700" />;
      case 'reminder': return <BellRing className="h-4 w-4 text-amber-700" />;
      default: return <Stethoscope className="h-4 w-4 text-teal-700" />;
    }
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Patient Health Record
          </h1>
          <p className="text-sm text-slate-600">
            Longitudinal profile, allergies, medications, reports &amp; chronological health timeline
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setCareSheetOpen(true)} className="tc-btn-secondary">
            <Printer className="h-4 w-4 text-teal-600" />
            Care Sheet (PDF)
          </button>
          <button onClick={() => setOcrOpen(true)} className="tc-btn-secondary">
            <FileScan className="h-4 w-4 text-amber-600" />
            OCR Scan Report
          </button>
          <button onClick={() => setShowUploadBox((v) => !v)} className="tc-btn-secondary">
            <Upload className="h-4 w-4" />
            Upload Mock Report
          </button>
          <button onClick={() => navigate('/summary')} className="tc-btn-primary">
            <Sparkles className="h-4 w-4" />
            AI Clinical Summary
          </button>
        </div>
      </div>

      <PatientBanner />

      <TimelineDiffCard onOpenCareSheet={() => setCareSheetOpen(true)} />

      <PrintableCareSheetModal open={careSheetOpen} onClose={() => setCareSheetOpen(false)} />
      <OcrScannerModal open={ocrOpen} onClose={() => setOcrOpen(false)} />

      {showUploadBox && (
        <form onSubmit={handleUploadSubmit} className="tc-card p-4 bg-teal-50/40 border-teal-200 space-y-3">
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
                onChange={(e) => setUploadType(e.target.value as 'Lab Report' | 'Uploaded Report' | 'Prescription')}
                className="tc-input mt-1"
              >
                <option value="Lab Report">Lab Report</option>
                <option value="Prescription">Prescription</option>
                <option value="Uploaded Report">Uploaded Report</option>
              </select>
            </div>
            <div className="md:col-span-4 flex gap-2">
              <input ref={fileInputRef} type="file" className="hidden" onChange={handleRealFileUpload} />
              <button type="button" onClick={() => fileInputRef.current?.click()} className="tc-btn-secondary flex-1 text-xs">
                <Upload className="h-3.5 w-3.5" />
                Attach File
              </button>
              <button type="submit" className="tc-btn-primary flex-1 text-xs">Add Note</button>
              <button type="button" onClick={() => setShowUploadBox(false)} className="tc-btn-secondary text-xs">Cancel</button>
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            Attach a real `.txt`, `.csv`, `.json`, `.md`, PDF, or image — TraceCare reads text content directly into the Source Viewer.
          </p>
        </form>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left column: Profile, Allergies, Medications, Documents */}
        <div className="xl:col-span-5 space-y-5">
          {/* Demographics */}
          <div className="tc-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                Patient Profile
              </h2>
              <button
                onClick={() => updateSecuritySettings({ maskSensitiveContact: !securitySettings.maskSensitiveContact })}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700 hover:bg-teal-50"
              >
                {securitySettings.maskSensitiveContact ? 'Reveal Contact' : 'Mask Contact'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
              <div>
                <p className="text-[11px] text-slate-500">Primary Conditions</p>
                <p className="font-semibold text-slate-900">{activePatient.primaryConditions.join(', ')}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Next Scheduled Visit</p>
                <p className="font-semibold text-slate-900">{activePatient.nextVisitDate}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Contact</p>
                <p className="text-xs font-medium text-slate-700">
                  {maskPhoneNumber(activePatient.phone, securitySettings.maskSensitiveContact)}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {maskEmail(activePatient.email, securitySettings.maskSensitiveContact)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Emergency Contact</p>
                <p className="text-xs font-medium text-slate-700">
                  {maskPhoneNumber(activePatient.emergencyContact, securitySettings.maskSensitiveContact)}
                </p>
              </div>
              <div className="col-span-2">
                <p className="text-[11px] text-slate-500">Address</p>
                <p className="text-xs font-medium text-slate-700">{activePatient.address}</p>
              </div>
            </div>
          </div>

          {/* Allergies */}
          <div className="tc-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-rose-600" />
                Recorded Allergies
              </h2>
              <div className="flex items-center gap-2">
                <StatusBadge label={`${activePatient.allergies.length} Recorded`} tone={activePatient.allergies.length ? 'rose' : 'green'} />
                {canEditClinical && (
                  <button
                    type="button"
                    onClick={() => setShowAddAllergy((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-teal-300"
                  >
                    <Plus className="h-3 w-3" /> Add
                  </button>
                )}
              </div>
            </div>
            {showAddAllergy && canEditClinical && (
              <form onSubmit={handleAddAllergy} className="rounded-xl border border-rose-200 bg-rose-50/40 p-3 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input value={algSubstance} onChange={(e) => setAlgSubstance(e.target.value)} placeholder="Substance (e.g., Latex)" className="tc-input text-xs py-1.5" required />
                  <select value={algSeverity} onChange={(e) => setAlgSeverity(e.target.value as Allergy['severity'])} className="tc-input text-xs py-1.5">
                    <option value="Mild">Mild</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Severe">Severe</option>
                  </select>
                </div>
                <input value={algReaction} onChange={(e) => setAlgReaction(e.target.value)} placeholder="Reaction (e.g., Skin rash)" className="tc-input text-xs py-1.5" />
                <div className="flex justify-end gap-1.5">
                  <button type="button" onClick={() => setShowAddAllergy(false)} className="tc-btn-secondary py-1 px-2.5 text-[11px]">Cancel</button>
                  <button type="submit" className="tc-btn-primary py-1 px-2.5 text-[11px]">Save Allergy</button>
                </div>
              </form>
            )}
            {activePatient.allergies.length === 0 ? (
              <p className="text-sm text-slate-500">No known drug allergies recorded.</p>
            ) : (
              <div className="space-y-2.5">
                {activePatient.allergies.map((a) => (
                  <div key={a.id} className="rounded-lg border border-rose-200 bg-rose-50/50 p-3 flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-rose-900">{a.substance}</p>
                      <p className="text-xs text-rose-800">{a.reaction}</p>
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
                    </div>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge label={a.severity} tone={a.severity === 'Severe' ? 'rose' : 'amber'} />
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

          {/* Medications */}
          <div className="tc-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Pill className="h-4 w-4 text-teal-600" />
                Current Medications
              </h2>
              <div className="flex items-center gap-2">
                {canEditClinical && (
                  <button
                    type="button"
                    onClick={() => setShowAddMed((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-teal-700 hover:border-teal-300"
                  >
                    <Plus className="h-3 w-3" /> Add
                  </button>
                )}
                <button onClick={() => navigate('/safety')} className="text-xs font-semibold text-rose-700 hover:underline">
                  Conflicts →
                </button>
              </div>
            </div>
            {showAddMed && canEditClinical && (
              <form onSubmit={handleAddMed} className="rounded-xl border border-teal-200 bg-teal-50/40 p-3 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input value={medName} onChange={(e) => setMedName(e.target.value)} placeholder="Medication name" className="tc-input text-xs py-1.5" required />
                  <input value={medDosage} onChange={(e) => setMedDosage(e.target.value)} placeholder="Dosage (e.g., 5 mg)" className="tc-input text-xs py-1.5" required />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input value={medFreq} onChange={(e) => setMedFreq(e.target.value)} placeholder="Frequency" className="tc-input text-xs py-1.5" />
                  <select value={medRoute} onChange={(e) => setMedRoute(e.target.value)} className="tc-input text-xs py-1.5">
                    <option value="Oral">Oral</option>
                    <option value="Inhaled">Inhaled</option>
                    <option value="Topical">Topical</option>
                    <option value="Injection">Injection</option>
                  </select>
                </div>
                <div className="flex justify-end gap-1.5">
                  <button type="button" onClick={() => setShowAddMed(false)} className="tc-btn-secondary py-1 px-2.5 text-[11px]">Cancel</button>
                  <button type="submit" className="tc-btn-primary py-1 px-2.5 text-[11px]">Prescribe &amp; Sync Tracker</button>
                </div>
              </form>
            )}
            <div className="space-y-2.5">
              {activePatient.medications.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-lg border p-3 ${
                    m.status === 'Conflict'
                      ? 'border-amber-300 bg-amber-50/50'
                      : m.status === 'Discontinued'
                      ? 'border-slate-200 bg-slate-100/70 opacity-75'
                      : 'border-slate-200 bg-slate-50/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className={`text-sm font-bold text-slate-900 ${m.status === 'Discontinued' ? 'line-through' : ''}`}>{m.name}</p>
                      <p className="text-xs text-slate-700">{m.dosage} · {m.frequency}</p>
                    </div>
                    <StatusBadge
                      label={m.status}
                      tone={m.status === 'Conflict' ? 'amber' : m.status === 'Discontinued' ? 'slate' : 'green'}
                      dot
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500">Started {m.startedDate}</span>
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
                          className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:border-teal-300"
                        >
                          {m.status === 'Discontinued' ? 'Reactivate' : 'Discontinue'}
                        </button>
                      )}
                      <CitationBadge
                        citation={{
                          sourceId: m.sourceId,
                          label: m.citationLabel,
                          pageOrTime: 'p.1',
                          highlightSnippet: m.highlightSnippet ?? m.name,
                        }}
                        compact
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Previous Consultations */}
          <div className="tc-card p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Stethoscope className="h-4 w-4 text-teal-600" />
              Previous Consultations
            </h2>
            {activePatient.previousConsultations.length === 0 ? (
              <p className="text-xs text-slate-500">No previous consultations recorded.</p>
            ) : (
              <div className="space-y-2.5">
                {activePatient.previousConsultations.map((pc) => (
                  <div key={pc.id} className="rounded-lg border border-slate-200 bg-slate-50/50 p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">{pc.chiefComplaint}</span>
                      <span className="text-[11px] font-medium text-slate-500">{pc.date}</span>
                    </div>
                    <p className="text-[11px] text-teal-700 font-medium">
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

          {/* Source Documents & Uploaded Reports */}
          <div className="tc-card p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-teal-600" />
              Uploaded Reports &amp; Source Documents
            </h2>
            <div className="space-y-2">
              {patientDocs.map((d) => (
                <button
                  key={d.id}
                  onClick={() =>
                    openSourceViewer({
                      sourceId: d.id,
                      label: `[${d.type}, ${d.fullText[0]?.pageOrTime ?? 'p.1'}]`,
                      pageOrTime: d.fullText[0]?.pageOrTime ?? 'p.1',
                      highlightSnippet: d.fullText[0]?.highlightTokens?.[0] ?? '',
                    })
                  }
                  className="flex w-full items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-left hover:border-teal-300 hover:bg-teal-50/40 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">{d.title}</p>
                    <p className="text-[11px] text-slate-500">{d.facility} · {d.date}</p>
                  </div>
                  <StatusBadge label={d.type} tone={d.type === 'Transcript' ? 'teal' : 'slate'} />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right column: Chronological Health Timeline */}
        <div className="xl:col-span-7">
          <div className="tc-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-teal-600" />
                  Chronological Health Timeline
                </h2>
                <p className="text-xs text-slate-500">
                  Unified longitudinal memory across visits, labs, uploads, intakes &amp; safety flags
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'visit', 'lab', 'prescription', 'upload', 'alert', 'intake'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setEventFilter(f)}
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize transition-colors ${
                      eventFilter === f
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {patientTimeline.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
                No timeline events match this filter for {activePatient.name}.
              </div>
            ) : (
              <div className="relative pl-6 space-y-5 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                {patientTimeline.map((evt) => (
                  <div key={evt.id} className="relative">
                    <div className="absolute -left-6 top-1 flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white shadow-sm">
                      {eventIcon(evt.type)}
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card hover:border-teal-200 transition-colors">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">{evt.date}</span>
                          <span className="text-[11px] text-slate-400">{evt.time}</span>
                          <StatusBadge
                            label={evt.type.toUpperCase()}
                            tone={evt.type === 'alert' ? 'rose' : evt.type === 'lab' ? 'teal' : 'slate'}
                          />
                        </div>
                        <span className="text-[11px] font-medium text-slate-500">{evt.actor}</span>
                      </div>
                      <h3 className="mt-2 text-sm font-bold text-slate-900">{evt.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">{evt.summary}</p>
                      {evt.sourceId && evt.citationLabel && (
                        <div className="mt-2.5">
                          <CitationBadge
                            citation={{
                              sourceId: evt.sourceId,
                              label: evt.citationLabel,
                              pageOrTime: evt.citationLabel.includes('p.2') ? 'p.2' : 'p.1',
                              highlightSnippet: evt.highlightSnippet ?? evt.title,
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
