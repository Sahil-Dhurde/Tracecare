import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileScan,
  Loader2,
  ShieldAlert,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import {
  applyVlmFallback,
  buildOcrResultFromPreset,
  OCR_SAMPLE_PRESETS,
  OcrResult,
  runOcrOnFile,
} from '../utils/ocrEngine';
import { evaluateSqlSafetyRules } from '../utils/ruleEngine';
import { StatusBadge } from './StatusBadge';

interface OcrScannerModalProps {
  open: boolean;
  onClose: () => void;
}

export const OcrScannerModal: React.FC<OcrScannerModalProps> = ({ open, onClose }) => {
  const { activePatient, conflicts, uploadMockReport, addAuditLog, showToast } = useTraceCare();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [processing, setProcessing] = useState(false);
  const [ocrResult, setOcrResult] = useState<OcrResult | null>(null);
  const [editedTextById, setEditedTextById] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const flaggedCount = ocrResult ? ocrResult.lines.filter((l) => l.flagged).length : 0;

  const previewRuleHits = ocrResult
    ? evaluateSqlSafetyRules(activePatient, conflicts, ocrResult.extractedMeds).filter(
        (r) => r.status === 'FLAGGED'
      )
    : [];

  const handleRunPreset = (presetId: string) => {
    const preset = OCR_SAMPLE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setProcessing(true);
    setEditedTextById({});
    window.setTimeout(() => {
      setOcrResult(buildOcrResultFromPreset(preset));
      setProcessing(false);
    }, 650);
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessing(true);
    setEditedTextById({});
    const parsed = await runOcrOnFile(file);
    window.setTimeout(() => {
      setOcrResult(parsed);
      setProcessing(false);
    }, 550);
    e.target.value = '';
  };

  const handleRunVlmFallback = () => {
    if (!ocrResult) return;
    setProcessing(true);
    window.setTimeout(() => {
      const enhanced = applyVlmFallback(ocrResult);
      setOcrResult(enhanced);
      setEditedTextById({});
      setProcessing(false);
      addAuditLog(
        'VLM OCR Fallback Applied',
        'Smart Report OCR',
        `Re-evaluated low-confidence scan lines for ${ocrResult.fileName}.`,
        'success',
        activePatient.id
      );
      showToast('VLM fallback resolved low-confidence spans for clinician review.', 'success');
    }, 600);
  };

  const handleSaveToRecord = () => {
    if (!ocrResult) return;
    const summaryText = ocrResult.lines
      .map((l) => {
        const val = editedTextById[l.id] ?? l.text;
        return `${l.flagged ? '[LOW-CONF] ' : ''}${val} (${l.confidence}%)`;
      })
      .join('\n');

    uploadMockReport(
      activePatient.id,
      `${ocrResult.fileName}${ocrResult.vlmApplied ? ' [VLM Verified]' : ' [OCR]'}`,
      ocrResult.reportType,
      `Key finding: Extracted via ${ocrResult.engineLabel}.\n\n${summaryText}`
    );
    showToast('OCR report saved to timeline & indexed for cited search.', 'success');
    setOcrResult(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-3 sm:p-6 backdrop-blur-[3px] overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-[0_32px_90px_-20px_rgba(24,29,54,0.55)] overflow-hidden my-auto tc-modal-3d"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-gradient-to-r from-navy-900 via-navy-800 to-teal-700 px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 border border-white/25">
              <FileScan className="h-5 w-5 text-teal-200" />
            </div>
            <div>
              <h2 className="text-base font-extrabold">Smart Report OCR + VLM Fallback</h2>
              <p className="text-[11px] text-teal-100">
                Layout scan parsing, low-confidence flagging &amp; SQL safety check for {activePatient.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close OCR scanner"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/80 hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Upload / Sample Selection */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5">
              <input
                ref={fileRef}
                type="file"
                accept=".txt,.csv,.json,.md,.pdf,image/*"
                className="hidden"
                onChange={handleFilePick}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-full h-full min-h-[104px] rounded-2xl border-2 border-dashed border-teal-300 bg-teal-50/50 p-4 flex flex-col items-center justify-center gap-2 text-center hover:bg-teal-50 transition-colors"
              >
                <Upload className="h-6 w-6 text-teal-600" />
                <span className="text-xs font-bold text-slate-900">Upload Scan / Lab File</span>
                <span className="text-[10px] text-slate-500">
                  Real text/CSV/MD parsed live · Image/PDF preview
                </span>
              </button>
            </div>

            <div className="md:col-span-7 space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Or test a realistic scanned sample (Demo Presets)
              </p>
              <div className="space-y-1.5">
                {OCR_SAMPLE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleRunPreset(preset.id)}
                    className="w-full flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left hover:border-teal-300 hover:bg-teal-50/60 transition-colors"
                  >
                    <span className="text-xs font-semibold text-slate-800">{preset.label}</span>
                    <StatusBadge label={preset.badge} tone={preset.id === 'preset-handwritten' ? 'rose' : 'amber'} />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {processing && (
            <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-4 flex items-center justify-center gap-2.5 text-xs font-semibold text-teal-900">
              <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
              Running layout OCR pass &amp; confidence scoring...
            </div>
          )}

          {!processing && ocrResult && (
            <div className="space-y-4 tc-fade-up">
              {/* Status Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
                <div>
                  <p className="font-bold text-slate-900">{ocrResult.fileName}</p>
                  <p className="text-[11px] text-slate-500">{ocrResult.engineLabel}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge
                    label={flaggedCount > 0 ? `${flaggedCount} Low-Confidence` : 'All Clear'}
                    tone={flaggedCount > 0 ? 'amber' : 'green'}
                    dot
                  />
                  {flaggedCount > 0 && (
                    <button
                      type="button"
                      onClick={handleRunVlmFallback}
                      className="tc-btn-primary py-1.5 px-3 text-xs"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Run VLM Fallback
                    </button>
                  )}
                </div>
              </div>

              {/* Extracted Lines with Confidence Scoring & Inline Edit */}
              <div className="space-y-2">
                {ocrResult.lines.map((line) => (
                  <div
                    key={line.id}
                    className={`rounded-xl border p-3 space-y-1.5 ${
                      line.flagged
                        ? 'border-amber-300 bg-amber-50/75'
                        : line.vlmFixed
                        ? 'border-emerald-200 bg-emerald-50/50'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {line.flagged && <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />}
                        {line.vlmFixed && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          {line.category ?? 'text'}
                        </span>
                        {line.flagged && (
                          <span className="rounded bg-amber-200/80 px-1.5 py-0.5 text-[10px] font-bold text-amber-950">
                            Low Confidence — Verify
                          </span>
                        )}
                        {line.vlmFixed && (
                          <span className="rounded bg-emerald-200/80 px-1.5 py-0.5 text-[10px] font-bold text-emerald-950">
                            VLM Recovered
                          </span>
                        )}
                      </div>
                      <span
                        className={`font-mono text-[11px] font-bold ${
                          line.confidence < 80 ? 'text-amber-800' : 'text-emerald-700'
                        }`}
                      >
                        {line.confidence}% conf.
                      </span>
                    </div>
                    <input
                      value={editedTextById[line.id] ?? line.text}
                      onChange={(e) =>
                        setEditedTextById((prev) => ({ ...prev, [line.id]: e.target.value }))
                      }
                      className="tc-input py-1.5 text-xs bg-white/95"
                    />
                  </div>
                ))}
              </div>

              {/* Extracted Entities */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Detected Medications ({ocrResult.extractedMeds.length})
                  </p>
                  {ocrResult.extractedMeds.length === 0 ? (
                    <p className="text-xs text-slate-500">None detected yet</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {ocrResult.extractedMeds.map((m, i) => (
                        <StatusBadge key={i} label={`${m.name} ${m.dosage}`} tone="teal" />
                      ))}
                    </div>
                  )}
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Detected Lab Values ({ocrResult.extractedLabs.length})
                  </p>
                  {ocrResult.extractedLabs.length === 0 ? (
                    <p className="text-xs text-slate-500">None detected yet</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {ocrResult.extractedLabs.map((lab, i) => (
                        <StatusBadge key={i} label={`${lab.label}: ${lab.value}`} tone="green" />
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Live SQL Safety Cross-Check Preview */}
              {previewRuleHits.length > 0 && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-950 space-y-1">
                  <p className="font-bold flex items-center gap-1.5">
                    <ShieldAlert className="h-4 w-4 text-rose-600" />
                    SQL Rule Engine Flagged {previewRuleHits.length} Safety Warning(s) on This Scan
                  </p>
                  {previewRuleHits.map((h) => (
                    <p key={h.ruleId} className="text-[11px]">
                      <strong>{h.ruleId} ({h.ruleName}):</strong> {h.detail}
                    </p>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
                <p className="text-[11px] text-slate-500">
                  Explicitly simulated binary OCR + VLM fallback; real text files are parsed client-side.
                </p>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={onClose} className="tc-btn-secondary text-xs py-1.5">
                    Cancel
                  </button>
                  <button type="button" onClick={handleSaveToRecord} className="tc-btn-primary text-xs py-1.5">
                    Save Verified OCR to Record
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
