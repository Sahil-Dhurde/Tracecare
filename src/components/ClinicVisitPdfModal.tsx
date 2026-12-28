import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  HeartHandshake,
  Pill,
  Printer,
  Send,
  ShieldCheck,
  Stethoscope,
  X,
} from 'lucide-react';
import { ClinicVisitInsightReport, PatientRecord } from '../types';
import { useTraceCare } from '../context/TraceCareContext';
import { generateVerificationMatrix } from '../utils/qrCode';
import { downloadClinicVisitPdf } from '../utils/pdfExport';
import { buildClinicReportHash } from '../utils/visitInsights';

interface ClinicVisitPdfModalProps {
  open: boolean;
  onClose: () => void;
  report: ClinicVisitInsightReport | null;
  patient?: PatientRecord;
  onSendToPatient?: () => void;
  showSendAction?: boolean;
}

export const ClinicVisitPdfModal: React.FC<ClinicVisitPdfModalProps> = ({
  open,
  onClose,
  report,
  patient,
  onSendToPatient,
  showSendAction = false,
}) => {
  const { currentUser, addAuditLog, showToast } = useTraceCare();
  const [copied, setCopied] = useState(false);
  const [qrZoomed, setQrZoomed] = useState(false);

  const verificationHash = useMemo(() => {
    if (!report) return '';
    return report.verificationHash ?? buildClinicReportHash(report);
  }, [report]);

  const qrTextPayload = useMemo(() => {
    if (!report) return '';
    const safeName = report.patientName.slice(0, 24);
    return [
      'TraceCare Visit PDF',
      `Pt: ${safeName} (${report.patientMrn})`,
      `Date: ${report.visitDate}`,
      `Status: ${report.status}`,
      `Hash: ${verificationHash}`,
    ].join('\n');
  }, [report, verificationHash]);

  const qrMatrix = useMemo(() => {
    if (!qrTextPayload) return [];
    return generateVerificationMatrix(qrTextPayload);
  }, [qrTextPayload]);

  if (!open || !report) return null;

  const isApproved = report.status === 'Approved' || report.status === 'Sent to Patient';
  const quietZone = 4;
  const qrSvgSize = qrMatrix.length + quietZone * 2;
  const signerName = report.reviewedBy ?? currentUser.name;

  const handlePrint = () => {
    addAuditLog(
      'Clinic Visit PDF Printed',
      'Clinic Recording',
      `Opened print / save-as-PDF dialog for "${report.title}" (hash ${verificationHash}).`,
      'success',
      report.patientId
    );
    window.print();
  };

  const handleDownloadPdf = () => {
    const fileName = downloadClinicVisitPdf(
      { ...report, verificationHash },
      patient,
      signerName
    );
    addAuditLog(
      'Clinic Visit PDF Downloaded',
      'Clinic Recording',
      `Downloaded ${fileName} (hash ${verificationHash}).`,
      'success',
      report.patientId
    );
    showToast(`Downloaded ${fileName}`, 'success');
  };

  const handleCopyHash = async () => {
    try {
      await navigator.clipboard.writeText(verificationHash);
      setCopied(true);
      showToast('Verification hash copied.', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Copy unavailable — select hash text manually.', 'info');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-6 backdrop-blur-[3px] overflow-y-auto tc-print-overlay"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-2xl border border-slate-200 bg-white shadow-[0_32px_90px_-20px_rgba(24,29,54,0.55)] overflow-hidden my-auto tc-modal-3d tc-printable-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Action Bar (hidden when printing) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 bg-slate-50 px-5 py-3 no-print">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Stethoscope className="h-4 w-4 text-teal-600" />
            Clinic Visit Insights PDF Preview
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                isApproved
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {report.status}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={handleCopyHash} className="tc-btn-secondary py-1.5 px-3 text-xs">
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Hash'}
            </button>
            <button onClick={handleDownloadPdf} className="tc-btn-secondary py-1.5 px-3 text-xs">
              <Download className="h-3.5 w-3.5 text-teal-600" />
              Download PDF
            </button>
            <button onClick={handlePrint} className="tc-btn-primary py-1.5 px-3 text-xs">
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
            {showSendAction && onSendToPatient && (
              <button
                onClick={onSendToPatient}
                disabled={!isApproved}
                title={!isApproved ? 'Doctor approval required before sending' : 'Send PDF to patient'}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-500 disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Send className="h-3.5 w-3.5" />
                {report.status === 'Sent to Patient' ? 'Resend' : 'Send to Patient'}
              </button>
            )}
            <button
              onClick={onClose}
              className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
              aria-label="Close PDF preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Branded PDF Sheet Body */}
        <div className="p-7 sm:p-9 space-y-6 bg-white text-slate-900">
          {/* Clinic Letterhead + QR */}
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
                  Clinic Visit Insights Report · Patient Summary PDF
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Baner Road, Pune, Maharashtra · “The AI remembers. The doctor decides.”
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <button
                type="button"
                onClick={() => setQrZoomed(true)}
                title="Enlarge verification QR code"
                className="rounded-lg bg-white p-1 border border-slate-200 shrink-0 hover:ring-2 hover:ring-teal-500 cursor-zoom-in"
              >
                <svg
                  width={84}
                  height={84}
                  viewBox={`0 0 ${qrSvgSize} ${qrSvgSize}`}
                  shapeRendering="crispEdges"
                  role="img"
                  aria-label="Verification QR code"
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
                  <ShieldCheck className="h-3 w-3" /> Verified QR
                </p>
                <p className="font-mono text-[10px] font-bold text-slate-800 break-all max-w-[132px]">
                  {verificationHash}
                </p>
                <p className="text-[10px] text-slate-500">
                  {isApproved ? 'Doctor Approved' : 'Draft Preview'}
                </p>
              </div>
            </div>
          </div>

          {!isApproved && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 flex items-center gap-2 text-xs font-semibold text-amber-900">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
              DRAFT PREVIEW — Not yet approved by the attending doctor. Approve before sending to patient.
            </div>
          )}

          {/* Metadata Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-xs">
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-400">Patient</p>
              <p className="font-bold text-slate-900 mt-0.5">{report.patientName}</p>
              <p className="text-[11px] text-slate-500">
                {patient ? `${patient.age}y · ${patient.sex} · ${patient.bloodGroup}` : report.patientMrn}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-400">MRN &amp; Visit</p>
              <p className="font-mono font-bold text-slate-900 mt-0.5">{report.patientMrn}</p>
              <p className="text-[11px] text-slate-500">{report.visitDate}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-400">Recording Details</p>
              <p className="font-bold text-slate-900 mt-0.5">{report.durationLabel}</p>
              <p className="text-[11px] text-slate-500">{report.transcript.length} turns · {report.audioPurged ? 'Audio purged' : 'Local'}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-400">Document Status</p>
              <p className={`font-bold mt-0.5 ${isApproved ? 'text-emerald-700' : 'text-amber-700'}`}>
                {report.status}
              </p>
              <p className="text-[11px] text-slate-500">
                {report.sentAt ? `Sent ${report.sentAt}` : report.reviewedAt ? `Signed ${report.reviewedAt}` : 'Pending review'}
              </p>
            </div>
          </div>

          {/* Title & Executive Summary */}
          <div className="space-y-2">
            <h3 className="text-xl font-extrabold text-navy-900">{report.title}</h3>
            <p className="text-sm leading-relaxed text-slate-700">{report.executiveSummary}</p>
          </div>

          {/* Patient-Friendly Box */}
          <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-5 space-y-2">
            <p className="text-xs font-extrabold uppercase tracking-wider text-teal-900 flex items-center gap-1.5">
              <HeartHandshake className="h-4 w-4 text-teal-700" />
              In Simple Words
            </p>
            <p className="text-sm leading-relaxed text-slate-800">{report.patientFriendlySummary}</p>
          </div>

          {/* Two-Column Insights Grid (only sections with recorded content) */}
          {(report.symptomsAndConcerns.length > 0 || report.medicationsDiscussed.length > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {report.symptomsAndConcerns.length > 0 && (
                <div className="rounded-xl border border-slate-200 p-5 space-y-2.5">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-navy-900">
                    Symptoms &amp; Concerns
                  </h4>
                  <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
                    {report.symptomsAndConcerns.map((item, idx) => (
                      <li key={idx} className="leading-relaxed">{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {report.medicationsDiscussed.length > 0 && (
                <div className="rounded-xl border border-slate-200 p-5 space-y-2.5">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-navy-900 flex items-center gap-1.5">
                    <Pill className="h-4 w-4 text-teal-600" />
                    Medications Discussed
                  </h4>
                  <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
                    {report.medicationsDiscussed.map((item, idx) => (
                      <li key={idx} className="leading-relaxed">{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Safety & Allergy Alerts */}
          {report.safetyAndAllergyAlerts.length > 0 && (
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-5 space-y-2.5">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-rose-900 flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-rose-600" />
                Allergy &amp; Safety Alerts
              </h4>
              <ul className="space-y-1.5 text-sm text-rose-950 list-disc pl-5">
                {report.safetyAndAllergyAlerts.map((item, idx) => (
                  <li key={idx} className="leading-relaxed">{item}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Action Plan & Follow-up Tests (only sections with recorded content) */}
          {(report.actionPlan.length > 0 ||
            report.followUpTests.length > 0 ||
            report.lifestyleGuidance.length > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {report.actionPlan.length > 0 && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/45 p-5 space-y-2.5">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900 flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Action Plan
                  </h4>
                  <ul className="space-y-2 text-sm text-slate-800 list-disc pl-5">
                    {report.actionPlan.map((item, idx) => (
                      <li key={idx} className="leading-relaxed">{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {(report.followUpTests.length > 0 || report.lifestyleGuidance.length > 0) && (
                <div className="rounded-xl border border-slate-200 p-5 space-y-2.5">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-navy-900">
                    Tests &amp; Home Care
                  </h4>
                  <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
                    {report.followUpTests.map((item, idx) => (
                      <li key={`t-${idx}`} className="leading-relaxed">
                        <strong>Test:</strong> {item}
                      </li>
                    ))}
                    {report.lifestyleGuidance.map((item, idx) => (
                      <li key={`l-${idx}`} className="leading-relaxed">{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {report.doctorNotes.trim() && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-1.5">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                Doctor&apos;s Notes
              </h4>
              <p className="text-sm leading-relaxed text-slate-800 whitespace-pre-line">{report.doctorNotes}</p>
            </div>
          )}

          {/* Footer Signature */}
          <div className="flex flex-wrap items-end justify-between gap-4 border-t border-slate-200 pt-5 text-xs">
            <p className="text-[11px] text-slate-500 max-w-md leading-relaxed">
              <strong>Disclaimer &amp; Privacy:</strong> Generated from a consent-verified clinic recording with DPDP raw-audio purging enabled.
              Always confirm dosing with your doctor and seek urgent care if symptoms worsen unexpectedly.
            </p>
            <div className="text-right min-w-[200px]">
              <div className="font-serif italic text-lg text-navy-900 leading-none mb-1">
                {signerName}
              </div>
              <div className="border-t border-slate-300 pt-1">
                <p className="font-bold text-slate-900">{signerName}</p>
                <p className="text-[10px] text-slate-500">
                  {isApproved ? `Verified ${report.reviewedAt ?? ''}` : 'Pending Physician Sign-Off'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {qrZoomed && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm no-print"
          onClick={(e) => {
            e.stopPropagation();
            setQrZoomed(false);
          }}
        >
          <div
            className="rounded-3xl bg-white p-6 shadow-2xl text-center space-y-4 max-w-sm w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold text-navy-900">Scan Visit PDF QR</span>
              <button
                type="button"
                onClick={() => setQrZoomed(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex justify-center rounded-2xl border border-slate-200 bg-white p-3">
              <svg width={240} height={240} viewBox={`0 0 ${qrSvgSize} ${qrSvgSize}`} shapeRendering="crispEdges">
                <rect width={qrSvgSize} height={qrSvgSize} fill="#FFFFFF" />
                {qrMatrix.map((row, r) =>
                  row.map((on, c) =>
                    on ? <rect key={`z-${r}-${c}`} x={c + quietZone} y={r + quietZone} width={1} height={1} fill="#000000" /> : null
                  )
                )}
              </svg>
            </div>
            <pre className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-left text-[11px] font-mono text-slate-700 whitespace-pre-wrap">
              {qrTextPayload}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
