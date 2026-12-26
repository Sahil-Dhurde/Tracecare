/**
 * TraceCare Client-Side Layout + VLM Fallback OCR Engine (Prototype / Zero-Backend).
 * Reads real text-based files directly via FileReader and provides realistic scanned
 * prescription / discharge / lab presets with per-line confidence scores so reviewers
 * can verify low-confidence flagging and VLM fallback correction before saving.
 */

export interface OcrLine {
  id: string;
  text: string;
  confidence: number; // 0..100
  flagged: boolean;
  vlmFixed?: boolean;
  vlmSuggestion?: string;
  category?: 'medication' | 'lab' | 'allergy' | 'meta';
}

export interface OcrResult {
  fileName: string;
  reportType: 'Lab Report' | 'Prescription' | 'Discharge Summary' | 'Uploaded Report';
  engineLabel: string;
  pages: number;
  vlmApplied: boolean;
  lines: OcrLine[];
  extractedMeds: Array<{ name: string; dosage: string }>;
  extractedLabs: Array<{ label: string; value: string }>;
  isRealTextFile: boolean;
}

export interface OcrPreset {
  id: string;
  label: string;
  badge: string;
  reportType: OcrResult['reportType'];
  fileName: string;
  rawLines: Array<{
    text: string;
    confidence: number;
    vlmSuggestion?: string;
    category?: OcrLine['category'];
  }>;
}

export const OCR_SAMPLE_PRESETS: OcrPreset[] = [
  {
    id: 'preset-discharge',
    label: 'City Care Discharge Scan (Faded PDF)',
    badge: 'Low-Confidence Dose',
    reportType: 'Discharge Summary',
    fileName: 'CityCare-Discharge-Scan-Nov2026.pdf',
    rawLines: [
      { text: 'City Care Emergency & Acute Unit — Discharge Summary', confidence: 98, category: 'meta' },
      { text: 'Admission Date: 04 Nov 2026 | Capillary Glucose: 242 mg/dL', confidence: 94, category: 'lab' },
      { text: 'Tab. Metf0rmin 1000 mg — 1 tab twice daily (smudged ink)', confidence: 64, vlmSuggestion: 'Tab. Metformin 1000 mg — 1 tablet twice daily after meals', category: 'medication' },
      { text: 'Tab. Atorvastatin 20 mg HS suggested for reassessment', confidence: 76, vlmSuggestion: 'Tab. Atorvastatin 20 mg at bedtime (reassess with PCP)', category: 'medication' },
      { text: 'Allergy note: Penicilin / Sulfa — verify with patient', confidence: 71, vlmSuggestion: 'Allergy: Penicillin (Severe), Sulfonamides (Moderate)', category: 'allergy' },
    ],
  },
  {
    id: 'preset-handwritten',
    label: 'Handwritten Clinic Prescription',
    badge: 'VLM Recommended',
    reportType: 'Prescription',
    fileName: 'Handwritten-Rx-Dec2026.jpg',
    rawLines: [
      { text: 'Rx — Dr. M. Kulkarni (External Walk-In)', confidence: 92, category: 'meta' },
      { text: 'Cap. Am0xici1lin 500 mg TID x 5 days (cursive)', confidence: 58, vlmSuggestion: 'Cap. Amoxicillin 500 mg three times daily × 5 days', category: 'medication' },
      { text: 'Tab. Ibupr0fen 400 mg PRN after meals', confidence: 62, vlmSuggestion: 'Tab. Ibuprofen 400 mg PRN after food for knee pain', category: 'medication' },
      { text: 'Review after 1 week if fever/pain persists', confidence: 88, category: 'meta' },
    ],
  },
  {
    id: 'preset-lab',
    label: 'Bilingual Lab Report Scan (EN/HI)',
    badge: 'Mixed Script',
    reportType: 'Lab Report',
    fileName: 'Apex-Diagnostics-HbA1c-Dec2026.png',
    rawLines: [
      { text: 'Apex Diagnostics Lab — Biochemistry Panel (Dec 2026)', confidence: 97, category: 'meta' },
      { text: 'HbA1c (Glycated Hemoglobin): 7.3 % [Ref: 4.0–5.6%]', confidence: 95, category: 'lab' },
      { text: 'Fasting Blood Glucose: 134 mg/dL', confidence: 93, category: 'lab' },
      { text: 'टीप: युरीन मायक्रोअल्ब्युमिन तपासणी प्रलंबित (pending)', confidence: 68, vlmSuggestion: 'Note: Urine microalbumin/creatinine ratio test pending', category: 'lab' },
      { text: 'Lipid LDL Cholesterol: 108 mg/dL (Borderline High)', confidence: 91, category: 'lab' },
    ],
  },
];

function extractMedsFromLines(lines: OcrLine[]): Array<{ name: string; dosage: string }> {
  const medRegex = /\b(Metformin|Amoxicillin|Ibuprofen|Atorvastatin|Telmisartan|Aspirin|Amlodipine|Levothyroxine|Rosuvastatin|Diclofenac|Paracetamol|Budesonide)\b[^,\n]*?(\d+\s*(?:mg|mcg|IU|ml))/gi;
  const found: Array<{ name: string; dosage: string }> = [];
  const seen = new Set<string>();
  for (const line of lines) {
    let m: RegExpExecArray | null;
    while ((m = medRegex.exec(line.text)) !== null) {
      const key = `${m[1].toLowerCase()}-${m[2].toLowerCase().replace(/\s+/g, '')}`;
      if (!seen.has(key)) {
        seen.add(key);
        found.push({ name: m[1], dosage: m[2] });
      }
    }
  }
  return found;
}

function extractLabsFromLines(lines: OcrLine[]): Array<{ label: string; value: string }> {
  const results: Array<{ label: string; value: string }> = [];
  for (const line of lines) {
    const hba1c = line.text.match(/HbA1c[^0-9]{0,28}(\d+(?:\.\d+)?\s*%)/i);
    if (hba1c) results.push({ label: 'HbA1c', value: hba1c[1] });
    const gluc = line.text.match(/(?:Fasting|Capillary)[^0-9]{0,24}(\d+\s*mg\/dL)/i);
    if (gluc) results.push({ label: 'Glucose', value: gluc[1] });
    const ldl = line.text.match(/LDL[^0-9]{0,24}(\d+\s*mg\/dL)/i);
    if (ldl) results.push({ label: 'LDL', value: ldl[1] });
    const bp = line.text.match(/BP[^0-9]{0,10}(\d{2,3}\/\d{2,3})/i);
    if (bp) results.push({ label: 'BP', value: `${bp[1]} mmHg` });
  }
  return results;
}

function classifyLine(text: string): OcrLine['category'] {
  const q = text.toLowerCase();
  if (/allerg|penicil|sulfa|rash|hives|nsaid/.test(q)) return 'allergy';
  if (/tab\.|cap\.|mg\b|mcg\b|metformin|amoxicil|ibuprofen|atorvastatin|telmisartan|aspirin/.test(q)) return 'medication';
  if (/hba1c|glucose|ldl|bp\b|hemoglobin|tsh|mg\/dl|microalbumin/.test(q)) return 'lab';
  return 'meta';
}

export function buildOcrResultFromPreset(preset: OcrPreset): OcrResult {
  const lines: OcrLine[] = preset.rawLines.map((l, idx) => ({
    id: `ocr-${preset.id}-${idx}`,
    text: l.text,
    confidence: l.confidence,
    flagged: l.confidence < 80,
    vlmSuggestion: l.vlmSuggestion,
    category: l.category ?? classifyLine(l.text),
  }));
  return {
    fileName: preset.fileName,
    reportType: preset.reportType,
    engineLabel: 'Layout OCR Pass (Simulated Scan Pipeline)',
    pages: 1,
    vlmApplied: false,
    lines,
    extractedMeds: extractMedsFromLines(lines),
    extractedLabs: extractLabsFromLines(lines),
    isRealTextFile: false,
  };
}

export async function runOcrOnFile(file: File): Promise<OcrResult> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const isText =
    file.type.startsWith('text/') ||
    ['txt', 'csv', 'json', 'md', 'log'].includes(ext);

  if (isText) {
    const raw = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsText(file);
    });

    const splitLines = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 12);

    const lines: OcrLine[] = (splitLines.length ? splitLines : [`Uploaded text file "${file.name}" (empty)`]).map(
      (txt, idx) => {
        const hasAmbiguousChars = /[^\x20-\x7E]|\?{2,}|0[a-zA-Z]|\bl\d/.test(txt);
        const confidence = hasAmbiguousChars ? 72 : 95;
        return {
          id: `ocr-file-${Date.now()}-${idx}`,
          text: txt,
          confidence,
          flagged: confidence < 80,
          category: classifyLine(txt),
        };
      }
    );

    return {
      fileName: file.name,
      reportType: /rx|prescrip/i.test(file.name) ? 'Prescription' : /lab|hba1c|cbc/i.test(file.name) ? 'Lab Report' : 'Uploaded Report',
      engineLabel: 'Direct Text Parser + Clinical Entity Extractor',
      pages: 1,
      vlmApplied: false,
      lines,
      extractedMeds: extractMedsFromLines(lines),
      extractedLabs: extractLabsFromLines(lines),
      isRealTextFile: true,
    };
  }

  // Binary PDF / image — use smart preset matched by filename hint
  const lower = file.name.toLowerCase();
  const matchedPreset =
    lower.includes('rx') || lower.includes('prescrip') || lower.includes('hand')
      ? OCR_SAMPLE_PRESETS[1]
      : lower.includes('lab') || lower.includes('hba1c') || lower.includes('report')
      ? OCR_SAMPLE_PRESETS[2]
      : OCR_SAMPLE_PRESETS[0];

  const base = buildOcrResultFromPreset(matchedPreset);
  return {
    ...base,
    fileName: file.name,
    engineLabel: 'Layout OCR Preview (Binary Scan — Demo Fallback)',
  };
}

export function applyVlmFallback(result: OcrResult): OcrResult {
  const updatedLines = result.lines.map((line) => {
    if (!line.flagged) return line;
    return {
      ...line,
      text: line.vlmSuggestion ?? line.text,
      confidence: Math.min(97, Math.max(89, line.confidence + 24)),
      flagged: false,
      vlmFixed: true,
    };
  });
  return {
    ...result,
    engineLabel: 'Layout OCR + VLM Fallback Verified (Simulated)',
    vlmApplied: true,
    lines: updatedLines,
    extractedMeds: extractMedsFromLines(updatedLines),
    extractedLabs: extractLabsFromLines(updatedLines),
  };
}
