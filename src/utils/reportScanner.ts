import {
  ExtractedLabItem,
  ScannedLabFlag,
  ScannedReportExtractionStatus,
} from '../types';

export const MAX_REPORT_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

export interface ScanProgressUpdate {
  stage: string;
  percent: number;
}

export interface ScanExtractionResult {
  fileType: 'PDF' | 'JPG' | 'PNG';
  extractionMethod:
    | 'PDF.js Text Layer'
    | 'PDF.js + Tesseract OCR'
    | 'Tesseract.js OCR';
  extractionStatus: ScannedReportExtractionStatus;
  extractionNote?: string;
  pagesProcessed: number;
  ocrConfidence?: number;
  rawText: string;
  reportDate?: string;
  labName?: string;
  items: ExtractedLabItem[];
  summaryLines: string[];
}

export function validateReportFile(file: File): {
  ok: boolean;
  fileType?: 'PDF' | 'JPG' | 'PNG';
  error?: string;
} {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const mime = file.type.toLowerCase();

  let fileType: 'PDF' | 'JPG' | 'PNG' | undefined;
  if (mime === 'application/pdf' || ext === 'pdf') {
    fileType = 'PDF';
  } else if (mime === 'image/jpeg' || mime === 'image/jpg' || ext === 'jpg' || ext === 'jpeg') {
    fileType = 'JPG';
  } else if (mime === 'image/png' || ext === 'png') {
    fileType = 'PNG';
  }

  if (!fileType) {
    return {
      ok: false,
      error: `Unsupported file format ("${file.name}"). Please upload a PDF, JPG, or PNG medical report.`,
    };
  }

  if (file.size === 0) {
    return {
      ok: false,
      error: 'The selected file is empty (0 bytes). Please choose a valid report file.',
    };
  }

  if (file.size > MAX_REPORT_FILE_BYTES) {
    return {
      ok: false,
      error: `File is too large (${Math.round(file.size / (1024 * 1024))} MB). Please keep uploads under 15 MB.`,
    };
  }

  return { ok: true, fileType };
}

/**
 * Simple-English educational explanations for common medical lab terms.
 * Never diagnoses a condition or recommends any medicine.
 */
const SIMPLE_TERM_DICTIONARY: Array<{ match: RegExp; explanation: string }> = [
  {
    match: /\bhba1c|glycated\s*h(a)?emoglobin|a1c\b/i,
    explanation:
      'Shows your average blood sugar level over the past 2 to 3 months (not just today).',
  },
  {
    match: /\bfasting\s*(blood\s*)?(glucose|sugar)|fbs|fpg\b/i,
    explanation:
      'Measures the amount of sugar in your blood after not eating for 8 to 12 hours.',
  },
  {
    match: /\bpost[\s-]*(prandial|meal)\s*(blood\s*)?(glucose|sugar)|ppbs|ppg\b/i,
    explanation:
      'Measures blood sugar taken about 2 hours after starting a meal.',
  },
  {
    match: /\brandom\s*(blood\s*)?(glucose|sugar)|rbs\b/i,
    explanation:
      'Measures your blood sugar level at any time of the day, regardless of meals.',
  },
  {
    match: /\b(blood\s*)?(glucose|sugar)\b/i,
    explanation:
      'Measures the main sugar in your blood that gives your body energy.',
  },
  {
    match: /\bh(a)?emoglobin|\bhb\b/i,
    explanation:
      'A protein in red blood cells that carries oxygen from your lungs to the rest of your body.',
  },
  {
    match: /\brbc|red\s*blood\s*cell/i,
    explanation:
      'Counts red blood cells, which carry oxygen throughout your body.',
  },
  {
    match: /\bwbc|white\s*blood\s*cell|total\s*leu[ck]ocyte|\btlc\b/i,
    explanation:
      'Counts white blood cells, which help your body defend itself against germs and inflammation.',
  },
  {
    match: /\bplatelet|\bplt\b/i,
    explanation:
      'Counts tiny cell fragments that help your blood clot and stop bleeding after a cut.',
  },
  {
    match: /\bhematocrit|haematocrit|\bpcv\b/i,
    explanation:
      'Shows the percentage of your blood made up of red blood cells.',
  },
  {
    match: /\bmcv\b/i,
    explanation: 'Measures the average size of your red blood cells.',
  },
  {
    match: /\bmch\b(?!c)/i,
    explanation: 'Measures the average amount of oxygen-carrying hemoglobin in one red blood cell.',
  },
  {
    match: /\bmchc\b/i,
    explanation: 'Measures how tightly packed hemoglobin is inside your red blood cells.',
  },
  {
    match: /\besr\b|erythrocyte\s*sedimentation/i,
    explanation:
      'A general blood test that can signal whether inflammation may be present somewhere in the body.',
  },
  {
    match: /\bcrp\b|c[\s-]*reactive\s*protein/i,
    explanation:
      'A protein made by the liver that often rises when there is inflammation in the body.',
  },
  {
    match: /\btotal\s*cholesterol\b/i,
    explanation:
      'Adds up the main types of cholesterol (a waxy fat-like substance) in your blood.',
  },
  {
    match: /\bldl\b/i,
    explanation:
      'Often called "less-helpful" cholesterol; high amounts over time can build up in blood vessels.',
  },
  {
    match: /\bhdl\b/i,
    explanation:
      'Often called "helpful" cholesterol; it helps carry extra cholesterol away from your blood vessels.',
  },
  {
    match: /\btriglyceride/i,
    explanation:
      'A type of fat in the blood that stores unused calories for energy.',
  },
  {
    match: /\bvldl\b/i,
    explanation: 'A type of blood fat particle that mainly carries triglycerides.',
  },
  {
    match: /\bcreatinine\b/i,
    explanation:
      'A normal waste product filtered by your kidneys; doctors look at it to check kidney function.',
  },
  {
    match: /\begfr\b/i,
    explanation:
      'An estimate of how well your kidneys filter waste out of your blood each minute.',
  },
  {
    match: /\bblood\s*urea|\bbun\b|\burea\b/i,
    explanation:
      'A waste product from protein breakdown that is cleared by your kidneys.',
  },
  {
    match: /\buric\s*acid\b/i,
    explanation:
      'A natural waste chemical made when the body breaks down certain foods; usually cleared by the kidneys.',
  },
  {
    match: /\bsodium\b|\bna\+?\b/i,
    explanation:
      'A mineral (electrolyte) that helps balance water levels and supports nerves and muscles.',
  },
  {
    match: /\bpotassium\b|\bk\+?\b/i,
    explanation:
      'A mineral (electrolyte) that helps keep your heartbeat, muscles, and nerves working steadily.',
  },
  {
    match: /\bchloride\b/i,
    explanation:
      'An electrolyte that helps balance fluids and acid levels in the body.',
  },
  {
    match: /\bcalcium\b/i,
    explanation:
      'A mineral needed for strong bones, teeth, muscle movement, and nerve signals.',
  },
  {
    match: /\balt\b|\bsgpt\b/i,
    explanation:
      'An enzyme mostly found in the liver; doctors check it to monitor liver health.',
  },
  {
    match: /\bast\b|\bsgot\b/i,
    explanation:
      'An enzyme found in the liver and muscles; reviewed alongside other liver tests.',
  },
  {
    match: /\balp\b|alkaline\s*phosphatase/i,
    explanation:
      'An enzyme linked to the liver and bones.',
  },
  {
    match: /\bbilirubin\b/i,
    explanation:
      'A yellowish substance made when old red blood cells break down; processed by the liver.',
  },
  {
    match: /\balbumin\b/i,
    explanation:
      'An important protein made by the liver that helps keep fluid balanced in your blood.',
  },
  {
    match: /\btotal\s*protein\b/i,
    explanation:
      'Measures the overall amount of proteins in your blood, mainly albumin and globulin.',
  },
  {
    match: /\btsh\b|thyroid\s*stimulating/i,
    explanation:
      'A hormone signal from the brain that tells your thyroid gland how actively to work.',
  },
  {
    match: /\bfree\s*t3|\bt3\b/i,
    explanation:
      'A thyroid hormone that helps control how fast your body uses energy.',
  },
  {
    match: /\bfree\s*t4|\bt4\b/i,
    explanation:
      'The main hormone made by the thyroid gland to regulate metabolism and energy.',
  },
  {
    match: /\bvitamin\s*d|25[\s-]*oh\s*vit/i,
    explanation:
      'A nutrient (helped by sunlight) that supports bone strength, muscles, and immunity.',
  },
  {
    match: /\bvitamin\s*b12|\bb12\b/i,
    explanation:
      'A vitamin that helps keep your nerves healthy and supports red blood cell production.',
  },
  {
    match: /\bferritin\b/i,
    explanation:
      'Shows how much iron your body has stored in reserve.',
  },
  {
    match: /\biron\b/i,
    explanation:
      'A mineral your body uses to make hemoglobin and carry oxygen in the blood.',
  },
  {
    match: /\bmicroalbumin|urine\s*albumin|urine\s*protein/i,
    explanation:
      'Checks for tiny amounts of protein in urine, which helps doctors monitor kidney health.',
  },
  {
    match: /\burine\s*glucose|urine\s*sugar/i,
    explanation:
      'Checks whether extra sugar is showing up in the urine.',
  },
  {
    match: /\bsystolic|diastolic|blood\s*pressure|\bbp\b/i,
    explanation:
      'Measures the force of blood pressing against your blood vessel walls.',
  },
];

export function explainMedicalTerm(testName: string): string | undefined {
  for (const entry of SIMPLE_TERM_DICTIONARY) {
    if (entry.match.test(testName)) {
      return entry.explanation;
    }
  }
  return undefined;
}

const NOISE_LINE_REGEX =
  /^(page\s+\d+|patient\s*(name|id)|name\s*:|age\s*[/:]|sex\s*:|gender\s*:|ref(erred)?\.?\s*by|collected|received|reported\s*(on|at|date)|sample\s*(type|id|date)|lab\s*(no|id)|mrn|uhid|address|phone|mobile|tel\b|email|www\.|http|end\s*of\s*report|signature|pathologist|technician|note\s*:|disclaimer|comment|test\s*name|investigation|parameter\s+result|reference\s*(range|interval)|biological\s*ref|normal\s*range)/i;

const KNOWN_UNIT_REGEX =
  /^(%|mg\/d[lL]|g\/d[lL]|g\/[lL]|mmol\/[lL]|µmol\/[lL]|umol\/[lL]|ng\/m[lL]|pg\/m[lL]|µg\/d[lL]|ug\/d[lL]|IU\/[lL]|U\/[lL]|mIU\/[lL]|uIU\/m[lL]|µIU\/m[lL]|mEq\/[lL]|\/cmm|\/µL|\/uL|\/mm3|x10\^?\d\/[lL]|cells\/cmm|mill\/cmm|lakhs?\/cmm|mm\/hr|mmHg|fL|pg|sec|seconds|mg\/24h|mg\/g|mL\/min\/1\.73m2|mL\/min)$/i;

function parseNumberSafe(str: string): number | undefined {
  const cleaned = str.replace(/,/g, '').trim();
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return undefined;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : undefined;
}

function normalizeTestName(raw: string): string {
  return raw
    .replace(/^[\s•\-*·\d.)]+/, (m) => (m.includes(')') || m.includes('•') || m.includes('*') ? '' : m))
    .replace(/[:\-–—|]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function evaluateFlagFromRange(
  valueStr: string,
  numericVal: number | undefined,
  rangeStr: string | undefined
): ScannedLabFlag {
  if (!rangeStr || !rangeStr.trim()) return 'Unverified';
  const r = rangeStr.trim();

  // Qualitative match (e.g. Negative / Negative)
  if (numericVal === undefined) {
    const vLow = valueStr.toLowerCase();
    const rLow = r.toLowerCase();
    if (
      (rLow === 'negative' || rLow === 'absent' || rLow === 'nil' || rLow === 'normal') &&
      (vLow === 'negative' || vLow === 'absent' || vLow === 'nil' || vLow === 'normal')
    ) {
      return 'Normal';
    }
    if (
      (rLow === 'negative' || rLow === 'absent' || rLow === 'nil') &&
      (vLow === 'positive' || vLow === 'present' || vLow === 'reactive' || vLow === 'detected')
    ) {
      return 'High';
    }
    return 'Unverified';
  }

  // Range: "low - high" / "low–high" / "low to high"
  const betweenMatch = r.match(/(-?\d[\d,]*(?:\.\d+)?)\s*(?:-|–|—|to)\s*(-?\d[\d,]*(?:\.\d+)?)/i);
  if (betweenMatch) {
    const low = parseNumberSafe(betweenMatch[1]);
    const high = parseNumberSafe(betweenMatch[2]);
    if (low !== undefined && high !== undefined && low <= high) {
      if (numericVal < low) return 'Low';
      if (numericVal > high) return 'High';
      return 'Normal';
    }
  }

  // Upper bound: "< 200", "<= 5.7", "≤ 100", "up to 40"
  const upperMatch = r.match(/^(?:<|<=|≤|up\s*to|less\s*than|below)\s*(-?\d[\d,]*(?:\.\d+)?)/i);
  if (upperMatch) {
    const high = parseNumberSafe(upperMatch[1]);
    if (high !== undefined) {
      const inclusive = /<=|≤|up\s*to/i.test(r);
      if (inclusive ? numericVal > high : numericVal >= high) return 'High';
      return 'Normal';
    }
  }

  // Lower bound: "> 40", ">= 60", "≥ 40"
  const lowerMatch = r.match(/^(?:>|>=|≥|greater\s*than|above)\s*(-?\d[\d,]*(?:\.\d+)?)/i);
  if (lowerMatch) {
    const low = parseNumberSafe(lowerMatch[1]);
    if (low !== undefined) {
      const inclusive = />=|≥/.test(r);
      if (inclusive ? numericVal < low : numericVal <= low) return 'Low';
      return 'Normal';
    }
  }

  return 'Unverified';
}

function extractReportMeta(rawText: string): { reportDate?: string; labName?: string } {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let labName: string | undefined;
  for (const line of lines.slice(0, 6)) {
    if (/(diagnostic|laborator|hospital|clinic|pathology|medical\s*cent|health\s*lab|scan)/i.test(line)) {
      if (line.length <= 72) {
        labName = line;
        break;
      }
    }
  }

  let reportDate: string | undefined;
  const datePatterns = [
    /(?:report(?:ed)?\s*date|date\s*of\s*report|collected(?:\s*on)?|date)\s*[:\-]?\s*(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}|\d{4}[\/\-.]\d{1,2}[\/\-.]\d{1,2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4})/i,
    /\b(\d{4}-\d{2}-\d{2})\b/,
  ];
  for (const p of datePatterns) {
    const m = rawText.match(p);
    if (m?.[1]) {
      reportDate = m[1].trim();
      break;
    }
  }

  return { reportDate, labName };
}

function cleanUnitCandidate(token?: string): string | undefined {
  if (!token) return undefined;
  const t = token.trim().replace(/^[(\[]|[)\]]$/g, '');
  if (!t || t.length > 20) return undefined;
  if (KNOWN_UNIT_REGEX.test(t)) return t;
  if (/^[a-zA-Zµ%/][a-zA-Z0-9µ/^.%]*$/.test(t) && t.includes('/')) return t;
  return undefined;
}

function parseSingleLine(line: string, index: number): ExtractedLabItem | null {
  const cleaned = line.replace(/\t+/g, '  ').replace(/\s{2,}/g, '  ').trim();
  if (cleaned.length < 5 || cleaned.length > 160) return null;
  if (NOISE_LINE_REGEX.test(cleaned)) return null;

  // Strip trailing H / L / * / High / Low flags labs sometimes print after range
  const sanitized = cleaned
    .replace(/\s+\b(high|low|normal|critical|abnormal|[HL])\b\s*\*?$/i, '')
    .replace(/\s*\*$/, '')
    .trim();

  // Pattern 1: Test Name + Value + optional Unit + explicit Reference Range
  // Enforces clear separation between value, unit, and range so numbers never split mid-token.
  const rangeRowRegex =
    /^([A-Za-z][A-Za-z0-9\s()\/\-.,%]*?[A-Za-z0-9)%])(?:[\s]*[:|=][\s]*|\s+)(-?\d[\d,]*(?:\.\d+)?|\b(?:Negative|Positive|Reactive|Non-Reactive|Absent|Present|Nil|Trace)\b)(?:\s+([/%a-zA-Zµ][a-zA-Z0-9µ/^.]{0,14})|\s*(%))?\s+(?:\(([^)]{2,36})\)|(?:Ref(?:erence)?\.?(?:\s*Range)?\s*[:\-]?\s*)?((?:<=?|>=?|≤|≥|up\s*to)\s*-?\d[\d,]*(?:\.\d+)?|-?\d[\d,]*(?:\.\d+)?\s*(?:-|–|—|to)\s*-?\d[\d,]*(?:\.\d+)?|\b(?:Negative|Absent|Nil|Non-Reactive)\b))(?:\s+[A-Za-z/%µ][A-Za-z0-9µ/^.]*)?$/i;

  const m1 = sanitized.match(rangeRowRegex);
  if (m1) {
    const testName = normalizeTestName(m1[1]);
    const value = m1[2].trim();
    const unitCandidate = m1[3] || m1[4];
    const unitRaw = cleanUnitCandidate(unitCandidate);
    const refRaw = (m1[5] || m1[6] || '').trim();

    if (
      testName.length >= 2 &&
      !NOISE_LINE_REGEX.test(testName) &&
      !/^\d+$/.test(testName) &&
      !/^(date|time|age|page|id|no|ref|phone)$/i.test(testName) &&
      !(m1[3] && !unitRaw && !m1[5]) // if a bare word sat between value and range and wasn't a unit, skip false positives
    ) {
      const hasValidRange =
        /(?:-|–|—|\bto\b|<=?|>=?|≤|≥|up\s*to|\bnegative\b|\babsent\b|\bnil\b|\bnon-reactive\b)/i.test(
          refRaw
        );
      const referenceRange = hasValidRange ? refRaw : undefined;
      const numericValue = parseNumberSafe(value);
      const flag = evaluateFlagFromRange(value, numericValue, referenceRange);
      return {
        id: `lab-${Date.now()}-${index}`,
        testName,
        value,
        numericValue,
        unit: unitRaw,
        referenceRange,
        flag,
        simpleExplanation: explainMedicalTerm(testName),
        rawLine: line.trim(),
      };
    }
  }

  // Pattern 2: Test Name + Numeric Value + Unit (no reference range present in report)
  // Do NOT invent a reference range! Mark flag as 'Unverified'.
  const noRangeRowRegex =
    /^([A-Za-z][A-Za-z0-9\s()\/\-.,]*?[A-Za-z0-9)%])(?:[\s]*[:|=][\s]*|\s+)(-?\d[\d,]*(?:\.\d+)?)\s*(%|mg\/d[lL]|g\/d[lL]|g\/[lL]|mmol\/[lL]|µmol\/[lL]|umol\/[lL]|ng\/m[lL]|pg\/m[lL]|µg\/d[lL]|ug\/d[lL]|IU\/[lL]|U\/[lL]|mIU\/[lL]|uIU\/m[lL]|µIU\/m[lL]|mEq\/[lL]|\/cmm|\/µL|\/uL|\/mm3|cells\/cmm|mm\/hr|mmHg|fL|pg|mL\/min)$/i;

  const m2 = sanitized.match(noRangeRowRegex);
  if (m2) {
    const testName = normalizeTestName(m2[1]);
    const value = m2[2].trim();
    const unit = m2[3].trim();
    if (testName.length >= 2 && !NOISE_LINE_REGEX.test(testName)) {
      return {
        id: `lab-${Date.now()}-${index}`,
        testName,
        value,
        numericValue: parseNumberSafe(value),
        unit,
        referenceRange: undefined,
        flag: 'Unverified',
        simpleExplanation: explainMedicalTerm(testName),
        rawLine: line.trim(),
      };
    }
  }

  return null;
}

export function parseMedicalReportText(rawText: string): {
  items: ExtractedLabItem[];
  reportDate?: string;
  labName?: string;
} {
  const { reportDate, labName } = extractReportMeta(rawText);
  const lines = rawText.split(/\r?\n/);
  const items: ExtractedLabItem[] = [];
  const seenKeys = new Set<string>();

  lines.forEach((line, idx) => {
    const parsed = parseSingleLine(line, idx);
    if (!parsed) return;
    const dedupeKey = `${parsed.testName.toLowerCase()}::${parsed.value}`;
    if (seenKeys.has(dedupeKey)) return;
    seenKeys.add(dedupeKey);
    items.push(parsed);
  });

  return { items, reportDate, labName };
}

/**
 * Generates a plain-English summary strictly from extracted data.
 * Never diagnoses diseases or recommends medicines.
 */
export function buildGroundedReportSummary(
  items: ExtractedLabItem[],
  extractionStatus: ScannedReportExtractionStatus,
  meta?: { labName?: string; reportDate?: string; extractionNote?: string }
): string[] {
  const summary: string[] = [];

  if (extractionStatus === 'failed' || items.length === 0) {
    summary.push(
      'Structured test values could not be reliably identified from this file.'
    );
    if (meta?.extractionNote) summary.push(meta.extractionNote);
    summary.push(
      'No values or reference ranges were invented. Please review the raw extracted text or upload a clearer PDF/image, and ask your doctor to review the original document.'
    );
    return summary;
  }

  const originBits = [
    meta?.labName ? `source: ${meta.labName}` : null,
    meta?.reportDate ? `report date: ${meta.reportDate}` : null,
  ].filter(Boolean);

  summary.push(
    `Extracted ${items.length} structured test entr${items.length === 1 ? 'y' : 'ies'} from the uploaded report${
      originBits.length ? ` (${originBits.join(', ')})` : ''
    }.`
  );

  const highItems = items.filter((i) => i.flag === 'High');
  const lowItems = items.filter((i) => i.flag === 'Low');
  const normalItems = items.filter((i) => i.flag === 'Normal');
  const unverifiedItems = items.filter((i) => i.flag === 'Unverified');

  if (normalItems.length > 0) {
    summary.push(
      `${normalItems.length} value${normalItems.length === 1 ? ' is' : 's are'} within the reference range printed on this report.`
    );
  }

  if (highItems.length > 0) {
    const names = highItems
      .slice(0, 5)
      .map(
        (i) =>
          `${i.testName} (${i.value}${i.unit ? ` ${i.unit}` : ''}${
            i.referenceRange ? `, report range: ${i.referenceRange}` : ''
          })`
      )
      .join('; ');
    summary.push(
      `${highItems.length} value${highItems.length === 1 ? ' appears' : ' appear'} above the printed reference range: ${names}.`
    );
  }

  if (lowItems.length > 0) {
    const names = lowItems
      .slice(0, 5)
      .map(
        (i) =>
          `${i.testName} (${i.value}${i.unit ? ` ${i.unit}` : ''}${
            i.referenceRange ? `, report range: ${i.referenceRange}` : ''
          })`
      )
      .join('; ');
    summary.push(
      `${lowItems.length} value${lowItems.length === 1 ? ' appears' : ' appear'} below the printed reference range: ${names}.`
    );
  }

  if (unverifiedItems.length > 0) {
    summary.push(
      `${unverifiedItems.length} entr${
        unverifiedItems.length === 1 ? 'y does' : 'ies do'
      } not include a clear reference range in the extracted text and could not be automatically compared.`
    );
  }

  summary.push(
    'Reference ranges can vary between laboratories, age groups, and test methods. This summary only repeats extracted values — it does not diagnose conditions or recommend medicines. Please have your doctor interpret these results.'
  );

  return summary;
}

async function runOcrOnCanvasOrFile(
  source: HTMLCanvasElement | File,
  onProgress?: (pct: number, stage: string) => void,
  rangeStart = 10,
  rangeEnd = 90
): Promise<{ text: string; confidence?: number }> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        const mapped = Math.round(rangeStart + m.progress * (rangeEnd - rangeStart));
        onProgress?.(mapped, 'Running OCR text recognition...');
      } else if (m.status) {
        onProgress?.(rangeStart, `Preparing OCR (${m.status})...`);
      }
    },
  });

  try {
    const result = await worker.recognize(source);
    return {
      text: (result.data?.text ?? '').trim(),
      confidence:
        typeof result.data?.confidence === 'number'
          ? Math.round(result.data.confidence)
          : undefined,
    };
  } finally {
    await worker.terminate();
  }
}

interface PdfTextItemLike {
  str?: string;
  transform?: number[];
}

function groupPdfItemsIntoLines(items: PdfTextItemLike[]): string {
  const rows: Array<{ y: number; cells: Array<{ x: number; text: string }> }> = [];

  for (const item of items) {
    const text = (item.str ?? '').trim();
    if (!text) continue;
    const x = item.transform?.[4] ?? 0;
    const y = Math.round(item.transform?.[5] ?? 0);

    let row = rows.find((r) => Math.abs(r.y - y) <= 4);
    if (!row) {
      row = { y, cells: [] };
      rows.push(row);
    }
    row.cells.push({ x, text });
  }

  rows.sort((a, b) => b.y - a.y);

  return rows
    .map((row) => {
      row.cells.sort((a, b) => a.x - b.x);
      return row.cells.map((c) => c.text).join('  ');
    })
    .join('\n');
}

async function extractFromPdf(
  file: File,
  onProgress?: (update: ScanProgressUpdate) => void
): Promise<ScanExtractionResult> {
  onProgress?.({ stage: 'Loading PDF reader (PDF.js)...', percent: 12 });

  const pdfjs = await import('pdfjs-dist');
  const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: buffer });
  const pdf = await loadingTask.promise;

  const maxTextPages = Math.min(pdf.numPages, 10);
  const pageTexts: string[] = [];

  for (let p = 1; p <= maxTextPages; p++) {
    onProgress?.({
      stage: `Extracting text from PDF page ${p} of ${maxTextPages}...`,
      percent: Math.round(15 + (p / maxTextPages) * 40),
    });
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const linesText = groupPdfItemsIntoLines(content.items as PdfTextItemLike[]);
    if (linesText.trim()) pageTexts.push(linesText.trim());
  }

  let rawText = pageTexts.join('\n\n').trim();
  let extractionMethod: ScanExtractionResult['extractionMethod'] = 'PDF.js Text Layer';
  let ocrConfidence: number | undefined;
  let extractionNote: string | undefined;

  // Fallback to OCR if PDF looks scanned/image-only (minimal embedded text)
  if (rawText.replace(/\s+/g, '').length < 40) {
    onProgress?.({
      stage: 'Low embedded text detected — running OCR on PDF pages...',
      percent: 58,
    });
    const ocrPages = Math.min(pdf.numPages, 3);
    const ocrChunks: string[] = [];
    const confs: number[] = [];

    for (let p = 1; p <= ocrPages; p++) {
      const page = await pdf.getPage(p);
      const viewport = page.getViewport({ scale: 1.8 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;

      await page.render({ canvasContext: ctx, viewport }).promise;
      const start = Math.round(58 + ((p - 1) / ocrPages) * 32);
      const end = Math.round(58 + (p / ocrPages) * 32);
      const res = await runOcrOnCanvasOrFile(
        canvas,
        (pct, stg) => onProgress?.({ stage: `Page ${p}/${ocrPages}: ${stg}`, percent: pct }),
        start,
        end
      );
      if (res.text) ocrChunks.push(res.text);
      if (typeof res.confidence === 'number') confs.push(res.confidence);
    }

    if (ocrChunks.length > 0) {
      rawText = ocrChunks.join('\n\n').trim();
      extractionMethod = 'PDF.js + Tesseract OCR';
      ocrConfidence = confs.length
        ? Math.round(confs.reduce((a, b) => a + b, 0) / confs.length)
        : undefined;
      if (pdf.numPages > ocrPages) {
        extractionNote = `This PDF appeared scanned; OCR processed the first ${ocrPages} of ${pdf.numPages} pages locally in your browser.`;
      }
    }
  }

  onProgress?.({ stage: 'Identifying lab tests, values & reference ranges...', percent: 94 });
  const { items, reportDate, labName } = parseMedicalReportText(rawText);

  let extractionStatus: ScannedReportExtractionStatus = 'complete';
  if (!rawText || rawText.length < 15) {
    extractionStatus = 'failed';
    extractionNote =
      'Very little readable text was found in this PDF. It may be blank, password-protected, heavily blurred, or handwritten.';
  } else if (items.length === 0) {
    extractionStatus = 'partial';
    extractionNote =
      'Text was extracted from the PDF, but structured test/value rows could not be automatically separated. Inspect the Raw Extracted Text below.';
  } else if (pdf.numPages > maxTextPages) {
    extractionStatus = 'partial';
    extractionNote = `Processed the first ${maxTextPages} of ${pdf.numPages} pages.`;
  }

  const summaryLines = buildGroundedReportSummary(items, extractionStatus, {
    labName,
    reportDate,
    extractionNote,
  });

  onProgress?.({ stage: 'Scan complete', percent: 100 });
  return {
    fileType: 'PDF',
    extractionMethod,
    extractionStatus,
    extractionNote,
    pagesProcessed: Math.min(pdf.numPages, maxTextPages),
    ocrConfidence,
    rawText,
    reportDate,
    labName,
    items,
    summaryLines,
  };
}

async function extractFromImage(
  file: File,
  fileType: 'JPG' | 'PNG',
  onProgress?: (update: ScanProgressUpdate) => void
): Promise<ScanExtractionResult> {
  onProgress?.({ stage: 'Loading Tesseract.js OCR engine...', percent: 8 });
  const { text, confidence } = await runOcrOnCanvasOrFile(
    file,
    (pct, stage) => onProgress?.({ stage, percent: pct }),
    12,
    90
  );

  onProgress?.({ stage: 'Identifying lab tests, values & reference ranges...', percent: 94 });
  const { items, reportDate, labName } = parseMedicalReportText(text);

  let extractionStatus: ScannedReportExtractionStatus = 'complete';
  let extractionNote: string | undefined;

  if (!text || text.length < 15) {
    extractionStatus = 'failed';
    extractionNote =
      'OCR could not read clear text from this image. Try a sharper, well-lit, straight photo with higher contrast.';
  } else if (items.length === 0) {
    extractionStatus = 'partial';
    extractionNote =
      'Text was read via OCR, but structured test/value rows were not confidently matched. Please check the Raw Extracted Text panel.';
  } else if (typeof confidence === 'number' && confidence < 65) {
    extractionStatus = 'partial';
    extractionNote = `OCR confidence is moderate/low (${confidence}%). Please verify every number against the original image.`;
  }

  const summaryLines = buildGroundedReportSummary(items, extractionStatus, {
    labName,
    reportDate,
    extractionNote,
  });

  onProgress?.({ stage: 'Scan complete', percent: 100 });
  return {
    fileType,
    extractionMethod: 'Tesseract.js OCR',
    extractionStatus,
    extractionNote,
    pagesProcessed: 1,
    ocrConfidence: confidence,
    rawText: text,
    reportDate,
    labName,
    items,
    summaryLines,
  };
}

export async function scanMedicalReportFile(
  file: File,
  onProgress?: (update: ScanProgressUpdate) => void
): Promise<ScanExtractionResult> {
  const validation = validateReportFile(file);
  if (!validation.ok || !validation.fileType) {
    throw new Error(validation.error ?? 'Invalid report file.');
  }

  if (validation.fileType === 'PDF') {
    return extractFromPdf(file, onProgress);
  }
  return extractFromImage(file, validation.fileType, onProgress);
}
