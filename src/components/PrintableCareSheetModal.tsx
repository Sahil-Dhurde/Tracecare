import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { PatientRecord } from '../types';
import { buildCareSheetHash, generateVerificationMatrix } from '../utils/qrCode';

interface PrintableCareSheetModalProps {
  open: boolean;
  onClose: () => void;
  /** Optional explicit patient override to prevent wrong-patient printing (fixes P0 F1). */
  patient?: PatientRecord | null;
}

export const PrintableCareSheetModal: React.FC<PrintableCareSheetModalProps> = ({
  open,
  onClose,
  patient: patientProp,
}) => {
  const { activePatient: contextPatient, soapNotes, conflicts, currentUser, addAuditLog, showToast } = useTraceCare();
  const activePatient = patientProp ?? contextPatient;
  const [copied, setCopied] = useState(false);
  const [qrZoomed, setQrZoomed] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (qrZoomed) setQrZoomed(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, qrZoomed, onClose]);

  const soap = soapNotes[activePatient.id];
  const isApproved = soap?.status === 'Approved';
  const openConflicts = conflicts.filter(
    (c) => c.patientId === activePatient.id && c.status === 'Needs Doctor Verification'
  );

  const verificationPayload = useMemo(() => {
    const medSig = activePatient.medications.map((m) => `${m.name}:${m.dosage}:${m.status}`).join('|');
    return `TRACECARE|${activePatient.mrn}|${activePatient.name}|${soap?.status ?? 'Draft'}|v${soap?.version ?? 1}|${medSig}`;
  }, [activePatient.mrn, activePatient.name, activePatient.medications, soap?.status, soap?.version]);

  const verificationHash = useMemo(
    () => buildCareSheetHash(verificationPayload),
    [verificationPayload]
  );

  const qrTextPayload = useMemo(() => {
    const safeName = activePatient.name.slice(0, 26);
    const status = isApproved ? 'Approved' : soap?.status ?? 'Draft';
    return [
      'TraceCare Care Sheet',
      `Pt: ${safeName} (${activePatient.mrn})`,
      `Status: ${status}`,
      `Next: ${activePatient.nextVisitDate}`,
      `Hash: ${verificationHash}`,
    ].join('\n');
  }, [activePatient.name, activePatient.mrn, activePatient.nextVisitDate, isApproved, soap?.status, verificationHash]);

  const qrMatrix = useMemo(
    () => generateVerificationMatrix(qrTextPayload),
    [qrTextPayload]
  );
  const quietZone = 4;
  const qrSvgSize = qrMatrix.length + quietZone * 2;

  if (!open) return null;

  const latestVitals = activePatient.measurements.filter((m) => !m.isForecast).slice(-1)[0];

  const handlePrint = () => {
    addAuditLog(
      'Printable Care Sheet Exported',
      'Care Sheet / PDF',
      `Prepared printable prescription & care sheet (hash ${verificationHash}).`,
      'success',
      activePatient.id
    );
    window.print();
  };

  const handleCopyHash = async () => {
    try {
      await navigator.clipboard.writeText(verificationHash);
      setCopied(true);
      showToast('Verification hash copied to clipboard.', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Copy unavailable — select the hash text manually.', 'info');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Printable Prescription and Care Sheet Preview"
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-3 sm:p-6 backdrop-blur-[1px] overflow-y-auto tc-print-overlay"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-popover my-auto tc-modal-3d tc-printable-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Action Bar (hidden on print) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3 no-print">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Printer className="h-4 w-4 text-teal-600" />
            Printable Prescription &amp; Care Sheet Preview
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleCopyHash} className="tc-btn-secondary py-1.5 text-xs">
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Hash Copied' : 'Copy Hash'}
            </button>
            <button onClick={handlePrint} className="tc-btn-primary py-1.5 text-xs">
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
            <button
              onClick={onClose}
              className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-700"
              aria-label="Close care sheet preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Branded Clinic Letterhead Body */}
        <div className="p-6 sm:p-8 space-y-6 bg-white text-slate-900">
          {/* Header Letterhead */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-navy-900 pb-5">
            <div className="flex items-start gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-600 text-white tc-icon-3d">
                <Activity className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold tracking-tight text-navy-900">
                  TraceCare Multispecialty Clinic
                </h2>
                <p className="text-xs font-semibold text-teal-700">
                  Department of Internal Medicine · Clinical AI Workspace
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Baner Road, Pune, Maharashtra · “The AI remembers. The doctor decides.”
                </p>
              </div>
            </div>

            {/* Scannable ISO/IEC 18004 Verification QR Code */}
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <button
                type="button"
                onClick={() => setQrZoomed(true)}
                title="Click to enlarge QR code for easier scanning"
                className="rounded-lg bg-white p-1 border border-slate-200 shrink-0 hover:ring-2 hover:ring-teal-500 transition-all cursor-zoom-in"
              >
                <svg
                  width={96}
                  height={96}
                  viewBox={`0 0 ${qrSvgSize} ${qrSvgSize}`}
                  shapeRendering="crispEdges"
                  role="img"
                  aria-label={`Scannable QR code for ${activePatient.name} care sheet verification`}
                >
                  <rect width={qrSvgSize} height={qrSvgSize} fill="#FFFFFF" />
                  {qrMatrix.map((row, r) =>
                    row.map((on, c) =>
                      on ? (
                        <rect
                          key={`${r}-${c}`}
                          x={c + quietZone}
                          y={r + quietZone}
                          width={1}
                          height={1}
                          fill="#000000"
                        />
                      ) : null
                    )
                  )}
                </svg>
              </button>
              <div className="space-y-0.5 text-left">
                <p className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-teal-700">
                  <ShieldCheck className="h-3 w-3" /> Scannable Verification QR
                </p>
                <p className="font-mono text-[10px] font-bold text-slate-800 break-all max-w-[138px]">
                  {verificationHash}
                </p>
                <p className="text-[10px] text-slate-500">
                  {isApproved ? 'Doctor Signed' : 'Draft Preview'} · v{soap?.version ?? 1}
                </p>
                <p className="text-[9px] text-teal-700 font-medium no-print">
                  Click QR to enlarge
                </p>
              </div>
            </div>
          </div>

          {/* Patient Metadata Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-xs">
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-500">Patient Name</p>
              <p className="font-bold text-slate-900 mt-0.5">{activePatient.name}</p>
              <p className="text-[11px] text-slate-500">{activePatient.age}y · {activePatient.sex} · Blood {activePatient.bloodGroup}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-500">Medical Record #</p>
              <p className="font-mono font-bold text-slate-900 mt-0.5">{activePatient.mrn}</p>
              <p className="text-[11px] text-slate-500">Attending: {activePatient.primaryPhysician}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-500">Latest Vitals</p>
              <p className="font-bold text-slate-900 mt-0.5">
                {latestVitals ? `BP ${latestVitals.systolicBp}/${latestVitals.diastolicBp} · HbA1c ${latestVitals.hba1c}%` : 'Pending entry'}
              </p>
              <p className="text-[11px] text-slate-500">{latestVitals ? `Fasting ${latestVitals.fastingGlucose} mg/dL` : ''}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-500">Follow-Up Date</p>
              <p className="font-bold text-teal-800 mt-0.5">{activePatient.nextVisitDate}</p>
              <p className="text-[11px] text-slate-500">Issued: Dec 20, 2026</p>
            </div>
          </div>

          {/* Allergies & Safety Alert Banner */}
          <div className="flex flex-wrap gap-3">
            <div className="flex-1 min-w-[240px] rounded-xl border border-rose-200 bg-rose-50/75 px-4 py-2.5 text-xs">
              <span className="font-bold uppercase tracking-wider text-rose-800 text-[10px] block mb-0.5">
                Documented Allergies
              </span>
              <p className="font-semibold text-rose-950">
                {activePatient.allergies.length > 0
                  ? activePatient.allergies.map((a) => `${a.substance} (${a.severity})`).join(' · ')
                  : 'No Known Drug Allergies (NKDA)'}
              </p>
            </div>
            {openConflicts.length > 0 && (
              <div className="flex-1 min-w-[240px] rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold uppercase tracking-wider text-amber-900 text-[10px] block">
                    Pending Verification ({openConflicts.length})
                  </span>
                  <p className="text-amber-900">
                    {openConflicts.map((c) => c.medicationName).join(', ')} — verify before changing dose.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Rx Medication Schedule */}
          <div className="space-y-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-navy-900">
              Rx · Current Medication Schedule
            </h3>
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="px-4 py-2">Medicine</th>
                    <th className="px-3 py-2">Dosage</th>
                    <th className="px-3 py-2">Frequency &amp; Route</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activePatient.medications.map((med) => (
                    <tr key={med.id}>
                      <td className="px-4 py-2.5 font-bold text-slate-900">{med.name}</td>
                      <td className="px-3 py-2.5 text-slate-700">{med.dosage}</td>
                      <td className="px-3 py-2.5 text-slate-600">{med.frequency} · {med.route}</td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${med.status === 'Conflict'
                            ? 'bg-rose-100 text-rose-800'
                            : med.status === 'Verified'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-teal-100 text-teal-800'
                            }`}
                        >
                          {med.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Approved SOAP Plan & Care Instructions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-navy-900">
                  Clinical Assessment &amp; Plan
                </h3>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${isApproved ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}
                >
                  {isApproved && <CheckCircle2 className="h-3 w-3" />}
                  {isApproved ? 'Doctor Approved' : soap?.status ?? 'Draft'}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-slate-700 whitespace-pre-line">
                {soap?.plan || 'Complete scheduled follow-up review and medication verification before adjusting therapy.'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-navy-900">
                Patient Care Instructions
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-700">
                {activePatient.careInstructions.map((ci) => (
                  <li key={ci.id} className="leading-relaxed">
                    <strong className="text-slate-900">• {ci.title}:</strong> {ci.detail}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Footer Signature Block */}
          <div className="flex flex-wrap items-end justify-between gap-4 border-t border-slate-200 pt-5 text-xs">
            <div className="space-y-0.5 text-[11px] text-slate-500 max-w-md">
              <p>
                <strong>Verification Notice:</strong> Synthetic care sheet preview generated in TraceCare.
                Confirm medication entries directly with the signing clinician before dispensing or dose changes.
              </p>
            </div>
            <div className="text-right min-w-[200px]">
              <div className="font-serif italic text-lg text-navy-900 leading-none mb-1">
                {soap?.approvedBy ?? currentUser.name}
              </div>
              <div className="border-t border-slate-300 pt-1">
                <p className="font-bold text-slate-900">{soap?.approvedBy ?? activePatient.primaryPhysician}</p>
                <p className="text-[10px] text-slate-500">
                  {isApproved ? `Signed ${soap?.approvedAt ?? 'Dec 20, 2026'}` : 'Pending Final Signature'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {qrZoomed && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-navy-950/70 p-4 backdrop-blur-sm no-print"
          onClick={(e) => {
            e.stopPropagation();
            setQrZoomed(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Scan Care Sheet QR"
            className="rounded-xl bg-white p-6 shadow-popover text-center space-y-4 max-w-sm w-full max-h-[90vh] overflow-y-auto tc-modal-3d"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-navy-900">Scan Care Sheet QR</span>
              <button
                type="button"
                aria-label="Close QR preview"
                onClick={() => setQrZoomed(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex justify-center rounded-2xl border border-slate-200 bg-white p-3">
              <svg
                width={260}
                height={260}
                viewBox={`0 0 ${qrSvgSize} ${qrSvgSize}`}
                shapeRendering="crispEdges"
              >
                <rect width={qrSvgSize} height={qrSvgSize} fill="#FFFFFF" />
                {qrMatrix.map((row, r) =>
                  row.map((on, c) =>
                    on ? (
                      <rect
                        key={`z-${r}-${c}`}
                        x={c + quietZone}
                        y={r + quietZone}
                        width={1}
                        height={1}
                        fill="#000000"
                      />
                    ) : null
                  )
                )}
              </svg>
            </div>
            <pre className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-left text-[11px] font-mono text-slate-700 whitespace-pre-wrap">
              {qrTextPayload}
            </pre>
            <p className="text-[11px] text-slate-500">
              Scan with iPhone Camera, Android Camera, or Google Lens
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
