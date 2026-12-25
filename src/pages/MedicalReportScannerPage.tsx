import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  FileImage,
  FileScan,
  FileText,
  FlaskConical,
  Info,
  Loader2,
  Lock,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Trash2,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { PatientBanner } from '../components/PatientBanner';
import { StatusBadge } from '../components/StatusBadge';
import {
  ScannedLabFlag,
  ScannedMedicalReport,
  ScannedReportReviewStatus,
} from '../types';
import {
  buildGroundedReportSummary,
  parseMedicalReportText,
  scanMedicalReportFile,
  ScanProgressUpdate,
  validateReportFile,
} from '../utils/reportScanner';
import { formatCurrentTimestamp } from '../utils/security';

type TableFilter = 'All' | 'Flagged' | 'Normal' | 'Unverified';

const SAMPLE_DEMO_TEXT = [
  'Sunrise Diagnostic Centre (Sample Demo)',
  'Report Date: 2026-12-22',
  'Hemoglobin   11.4 g/dL   12.0 - 15.5',
  'WBC Count   7800 /uL   4000 - 11000',
  'Fasting Blood Glucose   138 mg/dL   70 - 100',
  'HbA1c   6.9 %   < 5.7',
  'Total Cholesterol   214 mg/dL   <= 200',
  'HDL Cholesterol   48 mg/dL   > 40',
  'Creatinine   0.9 mg/dL   0.7 - 1.3',
  'TSH   4.9 uIU/mL   0.4 - 4.2',
  'Vitamin B12   310 pg/mL',
].join('\n');

export const MedicalReportScannerPage: React.FC = () => {
  const {
    activePatient,
    currentRole,
    currentUser,
    securitySettings,
    scannedReports,
    addScannedReport,
    reviewScannedReport,
    deleteScannedReport,
    openSourceViewer,
  } = useTraceCare();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isClinician = currentRole === 'doctor' || currentRole === 'admin';
  const isPatientScoped = currentRole === 'patient' && securitySettings.enforceStrictRBAC;

  const [dragActive, setDragActive] = useState(false);
  const [consentChecked, setConsentChecked] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState<ScanProgressUpdate>({ stage: '', percent: 0 });
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [historyScope, setHistoryScope] = useState<'active' | 'all'>(
    isPatientScoped ? 'active' : 'all'
  );
  const [selectedReportId, setSelectedReportId] = useState<string | null>(() => {
    const forActive = (scannedReports ?? []).find((r) => r.patientId === activePatient.id);
    return forActive?.id ?? (scannedReports ?? [])[0]?.id ?? null;
  });

  const [tableFilter, setTableFilter] = useState<TableFilter>('All');
  const [showRawText, setShowRawText] = useState(false);
  const [reviewDraftStatus, setReviewDraftStatus] =
    useState<ScannedReportReviewStatus>('Reviewed & Verified');
  const [reviewDraftNotes, setReviewDraftNotes] = useState('');

  const allReports = scannedReports ?? [];

  const visibleHistory = useMemo(() => {
    if (isPatientScoped || historyScope === 'active') {
      return allReports.filter((r) => r.patientId === activePatient.id);
    }
    return allReports;
  }, [allReports, isPatientScoped, historyScope, activePatient.id]);

  const selectedReport: ScannedMedicalReport | null = useMemo(() => {
    if (selectedReportId) {
      const found = visibleHistory.find((r) => r.id === selectedReportId);
      if (found) return found;
    }
    return visibleHistory[0] ?? null;
  }, [visibleHistory, selectedReportId]);

  useEffect(() => {
    if (!selectedReport) return;
    setReviewDraftStatus(selectedReport.reviewStatus);
    setReviewDraftNotes(selectedReport.doctorNotes ?? '');
  }, [selectedReport?.id, selectedReport?.reviewStatus, selectedReport?.doctorNotes]);

  const selectReport = (report: ScannedMedicalReport) => {
    setSelectedReportId(report.id);
    setTableFilter('All');
    setShowRawText(false);
    setReviewDraftStatus(report.reviewStatus);
    setReviewDraftNotes(report.doctorNotes ?? '');
  };

  const handleProcessFile = async (file: File) => {
    setUploadError(null);
    if (!consentChecked) {
      setUploadError(
        'Please confirm local browser processing consent before scanning a medical report.'
      );
      return;
    }

    const validation = validateReportFile(file);
    if (!validation.ok) {
      setUploadError(validation.error ?? 'Unsupported file.');
      return;
    }

    setProcessing(true);
    setProgress({ stage: 'Preparing local scanner...', percent: 5 });

    try {
      const result = await scanMedicalReportFile(file, (update) => setProgress(update));
      const saved = addScannedReport({
        patientId: activePatient.id,
        patientName: activePatient.name,
        fileName: file.name,
        fileType: result.fileType,
        fileSizeKb: Math.max(1, Math.round(file.size / 1024)),
        extractionMethod: result.extractionMethod,
        extractionStatus: result.extractionStatus,
        extractionNote: result.extractionNote,
        uploadedAt: formatCurrentTimestamp(),
        uploadedBy: currentUser.name,
        reportDate: result.reportDate,
        labName: result.labName,
        pagesProcessed: result.pagesProcessed,
        ocrConfidence: result.ocrConfidence,
        rawText: result.rawText,
        items: result.items,
        summaryLines: result.summaryLines,
        reviewStatus: 'Pending Doctor Review',
        isSampleDemo: false,
      });
      selectReport(saved);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not extract text from this file. It may be corrupted, encrypted, or unreadable.';
      setUploadError(
        `Extraction failed: ${msg} Please check the file quality or try a clearer PDF, JPG, or PNG.`
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleProcessFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (processing) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleProcessFile(file);
    }
  };

  const handleRunSampleScan = () => {
    setUploadError(null);
    const { items, reportDate, labName } = parseMedicalReportText(SAMPLE_DEMO_TEXT);
    const summaryLines = buildGroundedReportSummary(items, 'partial', {
      labName,
      reportDate,
      extractionNote:
        'Sample demo: Vitamin B12 has no reference range printed in the sample text, so it is left blank and marked Unverified.',
    });
    const saved = addScannedReport({
      patientId: activePatient.id,
      patientName: activePatient.name,
      fileName: `SAMPLE_Lab_Report_${activePatient.name.replace(/\s+/g, '_')}.pdf`,
      fileType: 'PDF',
      fileSizeKb: 146,
      extractionMethod: 'Sample Demo Data',
      extractionStatus: 'partial',
      extractionNote:
        'Sample demo report: Vitamin B12 has no printed reference range, so it is marked Unverified rather than guessed.',
      uploadedAt: formatCurrentTimestamp(),
      uploadedBy: `${currentUser.name} (Sample Demo)`,
      reportDate,
      labName,
      pagesProcessed: 1,
      rawText: SAMPLE_DEMO_TEXT,
      items,
      summaryLines,
      reviewStatus: 'Pending Doctor Review',
      isSampleDemo: true,
    });
    selectReport(saved);
  };

  const handleSaveDoctorReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReport) return;
    reviewScannedReport(selectedReport.id, reviewDraftStatus, reviewDraftNotes);
  };

  const filteredItems = useMemo(() => {
    if (!selectedReport) return [];
    if (tableFilter === 'Flagged') {
      return selectedReport.items.filter((i) => i.flag === 'High' || i.flag === 'Low');
    }
    if (tableFilter === 'Normal') {
      return selectedReport.items.filter((i) => i.flag === 'Normal');
    }
    if (tableFilter === 'Unverified') {
      return selectedReport.items.filter((i) => i.flag === 'Unverified');
    }
    return selectedReport.items;
  }, [selectedReport, tableFilter]);

  const flagTone = (flag: ScannedLabFlag): 'rose' | 'amber' | 'green' | 'slate' => {
    if (flag === 'High') return 'rose';
    if (flag === 'Low') return 'amber';
    if (flag === 'Normal') return 'green';
    return 'slate';
  };

  const flagLabel = (flag: ScannedLabFlag): string => {
    if (flag === 'High') return 'Above Range';
    if (flag === 'Low') return 'Below Range';
    if (flag === 'Normal') return 'Within Range';
    return 'No Range in Report';
  };

  const reviewTone = (
    status: ScannedReportReviewStatus
  ): 'green' | 'amber' | 'rose' => {
    if (status === 'Reviewed & Verified') return 'green';
    if (status === 'Needs Follow-Up') return 'rose';
    return 'amber';
  };

  const totalPendingReview = visibleHistory.filter(
    (r) => r.reviewStatus === 'Pending Doctor Review'
  ).length;
  const activeFlaggedCount = selectedReport
    ? selectedReport.items.filter((i) => i.flag === 'High' || i.flag === 'Low').length
    : 0;
  const activeNormalCount = selectedReport
    ? selectedReport.items.filter((i) => i.flag === 'Normal').length
    : 0;
  const activeUnverifiedCount = selectedReport
    ? selectedReport.items.filter((i) => i.flag === 'Unverified').length
    : 0;

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-600 text-white tc-icon-3d">
            <ScanLine className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                AI Medical Report Scanner
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                <Lock className="h-3 w-3" />
                Local Browser Scan
              </span>
            </div>
            <p className="text-sm text-slate-600 mt-0.5">
              Upload PDF, JPG, or PNG lab reports to extract test values, highlight out-of-range results, and explain terms in simple English.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleRunSampleScan}
          disabled={processing}
          className="tc-btn-secondary text-xs"
        >
          <Sparkles className="h-3.5 w-3.5 text-teal-600" />
          Try Sample Demo Report
        </button>
      </div>

      <PatientBanner />

      {/* Privacy & Clinical Safety Notice */}
      <div className="rounded-2xl border border-teal-200/80 bg-teal-50/70 px-4 py-3 flex flex-wrap items-start gap-3 text-xs text-slate-700">
        <ShieldCheck className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
        <p className="flex-1 min-w-[240px] leading-relaxed">
          <strong className="text-slate-900">Privacy &amp; Safety First:</strong> Reports are processed{' '}
          <strong>locally in your browser</strong> using PDF.js and Tesseract.js OCR — nothing is sent to any external AI service.
          Missing values or reference ranges are never invented. TraceCare{' '}
          <strong>does not diagnose diseases or recommend medicines</strong>; reference ranges vary between laboratories and a qualified doctor must interpret all results.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="tc-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Reports in History
          </p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{visibleHistory.length}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {isPatientScoped || historyScope === 'active' ? activePatient.name : 'All patients'}
          </p>
        </div>
        <div className="tc-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Tests Extracted
          </p>
          <p className="mt-1 text-2xl font-extrabold text-teal-700">
            {selectedReport ? selectedReport.items.length : 0}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">From selected report</p>
        </div>
        <div className="tc-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Outside Report Range
          </p>
          <p
            className={`mt-1 text-2xl font-extrabold ${
              activeFlaggedCount > 0 ? 'text-rose-600' : 'text-emerald-600'
            }`}
          >
            {activeFlaggedCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Needs doctor interpretation</p>
        </div>
        <div className="tc-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Pending Doctor Review
          </p>
          <p className="mt-1 text-2xl font-extrabold text-amber-600">{totalPendingReview}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Awaiting clinician check</p>
        </div>
      </div>

      {/* Main Responsive Grid: Upload + Active Results (left/main) | Report History (right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8 space-y-5 min-w-0">
          {/* Drag & Drop Upload Card */}
          <div className="tc-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <UploadCloud className="h-4 w-4 text-teal-600" />
                Upload Medical Report
              </h2>
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5">PDF</span>
                <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5">JPG</span>
                <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5">PNG</span>
                <span className="text-slate-400 font-medium normal-case">· max 15 MB</span>
              </div>
            </div>

            <div
              onDragEnter={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!processing) setDragActive(true);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!processing) setDragActive(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDragActive(false);
              }}
              onDrop={handleDrop}
              onClick={() => !processing && fileInputRef.current?.click()}
              className={`group rounded-2xl border-2 border-dashed p-7 text-center transition-all cursor-pointer ${
                processing
                  ? 'border-teal-300 bg-teal-50/40 cursor-wait'
                  : dragActive
                  ? 'border-teal-600 bg-teal-50/80 scale-[1.005]'
                  : 'border-slate-300 bg-slate-50/60 hover:border-teal-400 hover:bg-teal-50/30'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                className="hidden"
                onChange={handleFileInput}
                disabled={processing}
              />

              {processing ? (
                <div className="max-w-md mx-auto space-y-3 py-2">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-600 text-white tc-icon-3d">
                    <Loader2 className="h-6 w-6 animate-spin" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">{progress.stage || 'Scanning report...'}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Running locally in your browser — larger scanned images may take a few seconds.
                    </p>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-teal-500 to-teal-700 transition-all duration-300"
                      style={{ width: `${Math.max(4, Math.min(100, progress.percent))}%` }}
                    />
                  </div>
                  <p className="font-mono text-xs font-bold text-teal-700">{progress.percent}%</p>
                </div>
              ) : (
                <div className="space-y-2.5 py-2">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white border border-slate-200 text-teal-600 shadow-sm group-hover:scale-105 transition-transform">
                    <FileScan className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      Drag &amp; drop your lab report here, or{' '}
                      <span className="text-teal-700 underline underline-offset-2">browse files</span>
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      PDF reports use PDF.js text extraction (with OCR fallback for scanned PDFs). JPG &amp; PNG photos use Tesseract.js OCR.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Consent Toggle */}
            <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              />
              <span>
                I confirm I have permission to scan this report for{' '}
                <strong className="text-slate-900">{activePatient.name}</strong> locally in this browser.
                No file leaves this device or is sent to an external AI API.
              </span>
            </label>

            {/* Upload / Processing Error State */}
            {uploadError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-start justify-between gap-3 text-xs text-rose-800">
                <div className="flex items-start gap-2.5">
                  <XCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">{uploadError}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setUploadError(null)}
                  className="text-rose-700 font-semibold hover:underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>

          {/* Selected Report Results or Empty State */}
          {!selectedReport ? (
            <div className="tc-card p-10 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <FileText className="h-6 w-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">No Report Selected Yet</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                Upload a PDF, JPG, or PNG medical report above, or click{' '}
                <strong>Try Sample Demo Report</strong> to see how extracted test results, plain-English explanations, and doctor review work.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Report Meta Header Card */}
              <div className="tc-card p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white tc-icon-3d ${
                        selectedReport.fileType === 'PDF' ? 'bg-teal-600' : 'bg-slate-800'
                      }`}
                    >
                      {selectedReport.fileType === 'PDF' ? (
                        <FileText className="h-5 w-5" />
                      ) : (
                        <FileImage className="h-5 w-5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-extrabold text-slate-900 break-all">
                          {selectedReport.fileName}
                        </h2>
                        {selectedReport.isSampleDemo && (
                          <StatusBadge label="Sample Demo" tone="navy" />
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {selectedReport.patientName} · {selectedReport.fileType} · {selectedReport.fileSizeKb} KB ·{' '}
                        {selectedReport.extractionMethod}
                        {typeof selectedReport.ocrConfidence === 'number'
                          ? ` · OCR ${selectedReport.ocrConfidence}%`
                          : ''}
                        {selectedReport.reportDate ? ` · Report Date: ${selectedReport.reportDate}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      label={selectedReport.reviewStatus}
                      tone={reviewTone(selectedReport.reviewStatus)}
                      dot
                    />
                    {selectedReport.sourceDocumentId && (
                      <button
                        type="button"
                        onClick={() =>
                          openSourceViewer({
                            sourceId: selectedReport.sourceDocumentId!,
                            label: `[Scanned Report, p.1]`,
                            pageOrTime: 'p.1',
                            highlightSnippet:
                              selectedReport.items.find(
                                (i) => i.flag === 'High' || i.flag === 'Low'
                              )?.testName ?? selectedReport.items[0]?.testName ?? '',
                          })
                        }
                        className="tc-btn-secondary py-1.5 px-3 text-xs"
                      >
                        <Eye className="h-3.5 w-3.5 text-teal-600" />
                        Source Viewer
                      </button>
                    )}
                  </div>
                </div>

                {/* Incomplete / Failed Extraction Warning */}
                {selectedReport.extractionStatus !== 'complete' && (
                  <div
                    className={`rounded-xl border px-4 py-3 flex items-start gap-2.5 text-xs ${
                      selectedReport.extractionStatus === 'failed'
                        ? 'border-rose-200 bg-rose-50 text-rose-900'
                        : 'border-amber-200 bg-amber-50 text-amber-900'
                    }`}
                  >
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <div className="leading-relaxed">
                      <strong className="font-bold">
                        {selectedReport.extractionStatus === 'failed'
                          ? 'Text Extraction Unsuccessful:'
                          : 'Incomplete or Partial Extraction:'}
                      </strong>{' '}
                      {selectedReport.extractionNote ||
                        'Some report details could not be reliably separated. Please double-check the raw text and original document.'}
                    </div>
                  </div>
                )}

                {/* Simple Grounded Report Summary */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/75 p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                      <Info className="h-3.5 w-3.5 text-teal-600" />
                      Simple Report Summary (Extracted Facts Only)
                    </h3>
                    <span className="text-[10px] font-semibold text-slate-500">
                      No Diagnosis · No Medicine Advice
                    </span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed list-disc pl-4">
                    {selectedReport.summaryLines.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Extracted Lab Results Table */}
              <div className="tc-card overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                      <FlaskConical className="h-4 w-4 text-teal-600" />
                      Extracted Test Results
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Values outside the reference range printed on the report are highlighted automatically.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'All', label: `All (${selectedReport.items.length})` },
                        { id: 'Flagged', label: `Outside (${activeFlaggedCount})` },
                        { id: 'Normal', label: `Within (${activeNormalCount})` },
                        { id: 'Unverified', label: `No Range (${activeUnverifiedCount})` },
                      ] as Array<{ id: TableFilter; label: string }>
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setTableFilter(f.id)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all border ${
                          tableFilter === f.id
                            ? 'bg-teal-600 text-white border-teal-600 shadow-sm'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-teal-300'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {selectedReport.items.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500 space-y-1.5">
                    <p className="font-semibold text-slate-700">
                      No structured test rows were detected in this file.
                    </p>
                    <p>
                      TraceCare does not invent missing test values or reference ranges. Open the Raw Extracted Text panel below to inspect what was read.
                    </p>
                  </div>
                ) : filteredItems.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    No test entries match the selected filter.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs min-w-[680px]">
                      <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                        <tr>
                          <th className="px-5 py-2.5">Test Name</th>
                          <th className="px-3 py-2.5">Value</th>
                          <th className="px-3 py-2.5">Reference Range (Report)</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="px-5 py-2.5">Simple English Meaning</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredItems.map((item) => {
                          const rowHighlight =
                            item.flag === 'High'
                              ? 'bg-rose-50/55'
                              : item.flag === 'Low'
                              ? 'bg-amber-50/55'
                              : 'bg-white';
                          return (
                            <tr key={item.id} className={`${rowHighlight} transition-colors`}>
                              <td className="px-5 py-3 font-bold text-slate-900 align-top">
                                {item.testName}
                              </td>
                              <td className="px-3 py-3 align-top whitespace-nowrap">
                                <span
                                  className={`font-mono font-extrabold text-sm ${
                                    item.flag === 'High'
                                      ? 'text-rose-700'
                                      : item.flag === 'Low'
                                      ? 'text-amber-800'
                                      : 'text-slate-900'
                                  }`}
                                >
                                  {item.value}
                                </span>
                                {item.unit && (
                                  <span className="ml-1 text-[11px] text-slate-500">{item.unit}</span>
                                )}
                              </td>
                              <td className="px-3 py-3 align-top whitespace-nowrap text-slate-700 font-medium">
                                {item.referenceRange ?? (
                                  <span className="italic text-slate-400">Not listed in report</span>
                                )}
                              </td>
                              <td className="px-3 py-3 align-top whitespace-nowrap">
                                <StatusBadge
                                  label={flagLabel(item.flag)}
                                  tone={flagTone(item.flag)}
                                  dot
                                />
                              </td>
                              <td className="px-5 py-3 align-top text-slate-600 leading-relaxed max-w-xs">
                                {item.simpleExplanation ? (
                                  <span className="flex items-start gap-1.5">
                                    <BookOpen className="h-3.5 w-3.5 text-teal-600 shrink-0 mt-0.5" />
                                    <span>{item.simpleExplanation}</span>
                                  </span>
                                ) : (
                                  <span className="italic text-slate-400">
                                    Ask your doctor to explain this specific test in plain language.
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-2.5 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Reference ranges vary across labs and individuals. Always verify values against the original report.
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowRawText((v) => !v)}
                    className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline"
                  >
                    {showRawText ? 'Hide Raw Extracted Text' : 'View Raw Extracted Text'}
                    {showRawText ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                {showRawText && (
                  <div className="border-t border-slate-200 bg-slate-950 p-4">
                    <pre className="max-h-64 overflow-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-slate-200">
                      {selectedReport.rawText || '(No text extracted)'}
                    </pre>
                  </div>
                )}
              </div>

              {/* Doctor Review Section */}
              <div className="tc-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Stethoscope className="h-4 w-4 text-teal-600" />
                    Doctor Review &amp; Verification
                  </h3>
                  <StatusBadge
                    label={selectedReport.reviewStatus}
                    tone={reviewTone(selectedReport.reviewStatus)}
                    dot
                  />
                </div>

                {selectedReport.reviewedBy && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-xs text-slate-700 space-y-1">
                    <p className="font-semibold text-emerald-900 flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      Last reviewed by {selectedReport.reviewedBy} · {selectedReport.reviewedAt}
                    </p>
                    {selectedReport.doctorNotes && (
                      <p className="text-slate-700 leading-relaxed pl-5">
                        “{selectedReport.doctorNotes}”
                      </p>
                    )}
                  </div>
                )}

                {isClinician ? (
                  <form onSubmit={handleSaveDoctorReview} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-1">
                        <label className="text-xs font-semibold text-slate-700">Review Outcome</label>
                        <select
                          value={reviewDraftStatus}
                          onChange={(e) =>
                            setReviewDraftStatus(e.target.value as ScannedReportReviewStatus)
                          }
                          className="tc-input mt-1 text-xs"
                        >
                          <option value="Pending Doctor Review">Pending Doctor Review</option>
                          <option value="Reviewed & Verified">Reviewed &amp; Verified</option>
                          <option value="Needs Follow-Up">Needs Follow-Up</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="text-xs font-semibold text-slate-700">
                          Doctor Interpretation Notes
                        </label>
                        <textarea
                          rows={2}
                          value={reviewDraftNotes}
                          onChange={(e) => setReviewDraftNotes(e.target.value)}
                          placeholder="Document verification notes after checking the original report..."
                          className="tc-input mt-1 text-xs resize-none"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-3 pt-1">
                      <span className="text-[11px] text-slate-500">
                        Saves review status to the patient timeline &amp; audit log.
                      </span>
                      <button type="submit" className="tc-btn-primary text-xs py-2">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Save Doctor Review
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 flex items-start gap-2.5">
                    <Clock className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      {selectedReport.reviewStatus === 'Pending Doctor Review'
                        ? 'This scanned report is waiting for your doctor to review and verify the extracted values. Do not change medicines based on automated readings alone.'
                        : 'You are viewing the doctor’s latest review note in read-only mode. Please contact your clinic if you have questions.'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar: Report History */}
        <div className="xl:col-span-4 space-y-4">
          <div className="tc-card overflow-hidden">
            <div className="border-b border-slate-200 bg-slate-50/70 px-4 py-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-slate-900">Report History</h2>
                <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                  {visibleHistory.length}
                </span>
              </div>
              {!isPatientScoped && (
                <div className="flex items-center rounded-xl border border-slate-200 bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => setHistoryScope('all')}
                    className={`flex-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-all ${
                      historyScope === 'all'
                        ? 'bg-teal-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    All Patients
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryScope('active')}
                    className={`flex-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-all ${
                      historyScope === 'active'
                        ? 'bg-teal-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Active Patient
                  </button>
                </div>
              )}
            </div>

            <div className="divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
              {visibleHistory.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No scanned reports found yet for this view.
                </div>
              ) : (
                visibleHistory.map((rep) => {
                  const isSelected = selectedReport?.id === rep.id;
                  const outCount = rep.items.filter(
                    (i) => i.flag === 'High' || i.flag === 'Low'
                  ).length;
                  return (
                    <div
                      key={rep.id}
                      onClick={() => selectReport(rep)}
                      className={`p-4 cursor-pointer transition-all space-y-2 ${
                        isSelected
                          ? 'bg-teal-50/75 border-l-4 border-l-teal-600'
                          : 'bg-white hover:bg-slate-50 border-l-4 border-l-transparent'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {rep.fileName}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                            {rep.patientName} · {rep.uploadedAt}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteScannedReport(rep.id);
                          }}
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors shrink-0"
                          title="Remove from history"
                          aria-label={`Delete ${rep.fileName}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge
                          label={rep.reviewStatus === 'Reviewed & Verified' ? 'Verified' : rep.reviewStatus === 'Needs Follow-Up' ? 'Follow-Up' : 'Pending'}
                          tone={reviewTone(rep.reviewStatus)}
                        />
                        <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {rep.fileType} · {rep.items.length} tests
                        </span>
                        {outCount > 0 && (
                          <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                            {outCount} outside range
                          </span>
                        )}
                        {rep.isSampleDemo && (
                          <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white">
                            Sample
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Simple Legend Card */}
          <div className="tc-card p-4 space-y-2.5 text-xs">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              How Values Are Flagged
            </h3>
            <div className="space-y-1.5 text-[11px] text-slate-600">
              <div className="flex items-center justify-between gap-2">
                <StatusBadge label="Above Range" tone="rose" dot />
                <span>Higher than printed lab limit</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <StatusBadge label="Below Range" tone="amber" dot />
                <span>Lower than printed lab limit</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <StatusBadge label="Within Range" tone="green" dot />
                <span>Inside printed lab range</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <StatusBadge label="No Range in Report" tone="slate" dot />
                <span>Not printed — never guessed</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
