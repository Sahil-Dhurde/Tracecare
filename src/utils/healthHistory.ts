import {
  Appointment,
  CitationRef,
  ComparableHistoryReport,
  HistoryChatAnswer,
  HistoryMetricPoint,
  HistoryTimelineCategory,
  HistoryTimelineEntry,
  MedicationConflict,
  PatientRecord,
  ReportComparisonRow,
  SixMonthHealthSummary,
  SoapNote,
  SourceDocument,
  TimelineEvent,
} from '../types';

export const HEALTH_HISTORY_SUGGESTED_QUESTIONS = [
  'What changed in my health during the last 6 months?',
  'Show me my previous medical reports.',
  'Compare my previous and latest blood test reports.',
  'What medical appointments did I attend?',
  'What allergies are recorded in my medical history?',
  'Show my recorded health history in chronological order.',
  'What important information should I discuss with my doctor?',
  'What is my MRI brain or CT scan result?',
];

export interface HealthHistoryDataBundle {
  patient: PatientRecord;
  documents: SourceDocument[];
  appointments: Appointment[];
  timelineEvents: TimelineEvent[];
  soapNote?: SoapNote;
  conflicts: MedicationConflict[];
}

function parseNumeric(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/,/g, '').trim();
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return undefined;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : undefined;
}

function normalizeKey(name: string): string {
  const n = name.toLowerCase().trim();
  if (n.includes('hba1c') || n.includes('a1c')) return 'hba1c';
  if (n.includes('fasting') && (n.includes('glucose') || n.includes('sugar'))) return 'fasting_glucose';
  if (n.includes('capillary') && n.includes('glucose')) return 'capillary_glucose';
  if (n.includes('ldl')) return 'ldl';
  if (n.includes('hdl')) return 'hdl';
  if (n.includes('triglyceride')) return 'triglycerides';
  if (n.includes('creatinine')) return 'creatinine';
  if (n.includes('egfr')) return 'egfr';
  if (n.includes('sodium')) return 'sodium';
  if (n.includes('potassium')) return 'potassium';
  if (n.includes('hemoglobin') || n.includes('haemoglobin')) return 'hemoglobin';
  if (n.includes('ferritin')) return 'ferritin';
  if (n.includes('tsh')) return 'tsh';
  if (n.includes('systolic')) return 'systolic_bp';
  if (n.includes('diastolic')) return 'diastolic_bp';
  if (n === 'bp' || n.includes('blood pressure')) return 'bp';
  if (n.includes('weight')) return 'weight';
  if (n.includes('peak flow')) return 'peak_flow';
  return n.replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

function evaluateMetricFlag(
  numericValue: number | undefined,
  referenceRange: string | undefined
): HistoryMetricPoint['flag'] {
  if (numericValue === undefined || !referenceRange) return 'Unstated';
  const r = referenceRange.trim();

  const between = r.match(/(-?\d[\d,]*(?:\.\d+)?)\s*(?:-|–|—|to)\s*(-?\d[\d,]*(?:\.\d+)?)/i);
  if (between) {
    const low = parseNumeric(between[1]);
    const high = parseNumeric(between[2]);
    if (low !== undefined && high !== undefined && low <= high) {
      if (numericValue < low) return 'Low';
      if (numericValue > high) return 'High';
      return 'Normal';
    }
  }

  const upper = r.match(/^(?:<|<=|≤|target\s*<|up\s*to)\s*(-?\d[\d,]*(?:\.\d+)?)/i);
  if (upper) {
    const high = parseNumeric(upper[1]);
    if (high !== undefined) {
      const inclusive = /<=|≤|up\s*to/i.test(r);
      return (inclusive ? numericValue > high : numericValue >= high) ? 'High' : 'Normal';
    }
  }

  const lower = r.match(/^(?:>|>=|≥)\s*(-?\d[\d,]*(?:\.\d+)?)/i);
  if (lower) {
    const low = parseNumeric(lower[1]);
    if (low !== undefined) {
      const inclusive = />=|≥/.test(r);
      return (inclusive ? numericValue < low : numericValue <= low) ? 'Low' : 'Normal';
    }
  }

  return 'Unstated';
}

function makeDocCitation(doc: SourceDocument, pageOrTime = 'p.1', snippet = ''): CitationRef {
  return {
    sourceId: doc.id,
    label: `[${doc.type}, ${pageOrTime}]`,
    pageOrTime,
    highlightSnippet: snippet || doc.fullText[0]?.highlightTokens?.[0] || doc.title,
  };
}

function formatDateReadable(iso: string): string {
  if (!iso) return 'Date not recorded';
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function toTimestamp(dateStr: string): number {
  const t = new Date(`${dateStr.slice(0, 10)}T00:00:00`).getTime();
  return Number.isNaN(t) ? 0 : t;
}

/**
 * Extracts explicitly written metrics from a SourceDocument without inventing
 * missing values or missing reference ranges.
 */
function extractMetricsFromDocument(doc: SourceDocument): HistoryMetricPoint[] {
  const combined = doc.fullText.map((s) => s.content).join('\n');
  const metrics: HistoryMetricPoint[] = [];
  const seen = new Set<string>();

  const pushMetric = (
    testName: string,
    value: string,
    unit: string | undefined,
    referenceRange: string | undefined,
    snippet: string
  ) => {
    const key = normalizeKey(testName);
    if (seen.has(key)) return;
    seen.add(key);
    const num = parseNumeric(value);
    metrics.push({
      key,
      testName,
      value,
      numericValue: num,
      unit,
      referenceRange,
      flag: evaluateMetricFlag(num, referenceRange),
      highlightSnippet: snippet,
    });
  };

  // Explicit regex patterns grounded to real document text formats
  const patterns: Array<{
    regex: RegExp;
    name: string;
    unit?: string;
    ref?: (m: RegExpMatchArray) => string | undefined;
  }> = [
    {
      regex: /HbA1c(?:\s*\([^)]+\))?\s*[:=]?\s*(\d+(?:\.\d+)?)\s*%(?:\s*\(Reference:\s*(<[\d.]+%?)[^)]*\))?/i,
      name: 'HbA1c',
      unit: '%',
      ref: (m) => m[2],
    },
    {
      regex: /Fasting Plasma Glucose\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(mg\/dL)/i,
      name: 'Fasting Blood Glucose',
      unit: 'mg/dL',
    },
    {
      regex: /Capillary glucose on arrival\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(mg\/dL)/i,
      name: 'Capillary Glucose (ER Arrival)',
      unit: 'mg/dL',
    },
    {
      regex: /LDL(?:\s*Cholesterol)?\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(mg\/dL)(?:\s*\(target\s*(<[\d.]+)[^)]*\))?/i,
      name: 'LDL Cholesterol',
      unit: 'mg/dL',
      ref: (m) => m[3],
    },
    {
      regex: /HDL(?:\s*Cholesterol)?\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(mg\/dL)/i,
      name: 'HDL Cholesterol',
      unit: 'mg/dL',
    },
    {
      regex: /Triglycerides\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(mg\/dL)/i,
      name: 'Triglycerides',
      unit: 'mg/dL',
    },
    {
      regex: /(?:Serum\s+)?Creatinine\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(mg\/dL)/i,
      name: 'Serum Creatinine',
      unit: 'mg/dL',
    },
    {
      regex: /eGFR\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(mL\/min\/1\.73m2)/i,
      name: 'eGFR',
      unit: 'mL/min/1.73m2',
    },
    {
      regex: /Sodium\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(mEq\/L)/i,
      name: 'Sodium',
      unit: 'mEq/L',
    },
    {
      regex: /Potassium\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(mEq\/L)/i,
      name: 'Potassium',
      unit: 'mEq/L',
    },
    {
      regex: /TSH\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(mIU\/L|uIU\/mL)/i,
      name: 'TSH',
      ref: () => undefined,
    },
    {
      regex: /Hemoglobin\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(g\/dL)/i,
      name: 'Hemoglobin',
      unit: 'g/dL',
    },
    {
      regex: /ferritin\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(ng\/mL)/i,
      name: 'Ferritin',
      unit: 'ng/mL',
    },
    {
      regex: /Peak flow\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(L\/min)/i,
      name: 'Peak Flow',
      unit: 'L/min',
    },
    {
      regex: /Weight\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(kg)/i,
      name: 'Weight',
      unit: 'kg',
    },
  ];

  for (const p of patterns) {
    const match = combined.match(p.regex);
    if (match?.[1]) {
      const unit = p.unit ?? match[2];
      const refVal = p.ref ? p.ref(match) : undefined;
      pushMetric(p.name, match[1], unit, refVal, match[0].slice(0, 80));
    }
  }

  // Blood pressure ("BP 138/88 mmHg" or "average 138/86 mmHg")
  const bpMatch = combined.match(/(?:BP|average)\s+(\d{2,3})\/(\d{2,3})\s*mmHg/i);
  if (bpMatch?.[1] && bpMatch?.[2]) {
    pushMetric('Systolic BP', bpMatch[1], 'mmHg', undefined, bpMatch[0]);
    pushMetric('Diastolic BP', bpMatch[2], 'mmHg', undefined, bpMatch[0]);
  }

  // Also parse generic tabular lines from uploaded text/CSV reports (e.g. "Hemoglobin 11.2 g/dL 12.0 - 15.5")
  const lineRegex =
    /^([A-Za-z][A-Za-z0-9\s()\-/]{2,36}?)[\s:]+(-?\d[\d,]*(?:\.\d+)?)\s+([/%a-zA-Zµ][a-zA-Z0-9µ/^.]{0,12})(?:\s+(?:Ref(?:erence)?\.?:?\s*)?\(?((?:<=?|>=?|≤|≥)\s*-?\d[\d,]*(?:\.\d+)?|-?\d[\d,]*(?:\.\d+)?\s*(?:-|–|—|to)\s*-?\d[\d,]*(?:\.\d+)?)\)?)?$/i;
  for (const line of combined.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const m = trimmed.match(lineRegex);
    if (!m) continue;
    pushMetric(m[1].trim(), m[2].trim(), m[3].trim(), m[4]?.trim(), trimmed);
  }

  return metrics;
}

/**
 * Returns real, patient-scoped comparable reports & measurement snapshots sorted chronologically.
 * Strictly excludes forecast points (`isForecast: true`).
 */
export function extractComparableReports(
  patient: PatientRecord,
  documents: SourceDocument[]
): ComparableHistoryReport[] {
  const reports: ComparableHistoryReport[] = [];

  const patientDocs = documents.filter(
    (d): d is SourceDocument & { type: 'Lab Report' | 'Visit Note' | 'Discharge Summary' | 'Uploaded Report' } =>
      d.patientId === patient.id &&
      (d.type === 'Lab Report' ||
        d.type === 'Visit Note' ||
        d.type === 'Discharge Summary' ||
        d.type === 'Uploaded Report')
  );

  for (const doc of patientDocs) {
    const metrics = extractMetricsFromDocument(doc);
    if (metrics.length > 0) {
      reports.push({
        id: `rep-doc-${doc.id}`,
        sourceId: doc.id,
        title: doc.title,
        date: doc.date,
        kind: doc.type,
        facility: doc.facility,
        metrics,
      });
    }
  }

  // Real recorded measurement snapshots (never forecast points!)
  const actualMeasurements = patient.measurements.filter((m) => !m.isForecast);
  for (const m of actualMeasurements) {
    const snapshotMetrics: HistoryMetricPoint[] = [
      {
        key: 'hba1c',
        testName: 'HbA1c',
        value: String(m.hba1c),
        numericValue: m.hba1c,
        unit: '%',
        referenceRange: undefined,
        flag: 'Unstated',
      },
      {
        key: 'fasting_glucose',
        testName: 'Fasting Blood Glucose',
        value: String(m.fastingGlucose),
        numericValue: m.fastingGlucose,
        unit: 'mg/dL',
        referenceRange: undefined,
        flag: 'Unstated',
      },
      {
        key: 'systolic_bp',
        testName: 'Systolic BP',
        value: String(m.systolicBp),
        numericValue: m.systolicBp,
        unit: 'mmHg',
        referenceRange: undefined,
        flag: 'Unstated',
      },
      {
        key: 'diastolic_bp',
        testName: 'Diastolic BP',
        value: String(m.diastolicBp),
        numericValue: m.diastolicBp,
        unit: 'mmHg',
        referenceRange: undefined,
        flag: 'Unstated',
      },
      {
        key: 'weight',
        testName: 'Weight',
        value: String(m.weightKg),
        numericValue: m.weightKg,
        unit: 'kg',
        referenceRange: undefined,
        flag: 'Unstated',
      },
    ];

    // If a document already exists for the exact same date & has overlapping keys, enrich ranges only when document states them
    const matchingDoc = patientDocs.find((d) => d.date === m.date);
    if (matchingDoc) {
      const docMetrics = extractMetricsFromDocument(matchingDoc);
      for (const sm of snapshotMetrics) {
        const dm = docMetrics.find((x) => x.key === sm.key && x.unit === sm.unit);
        if (dm?.referenceRange) {
          sm.referenceRange = dm.referenceRange;
          sm.flag = evaluateMetricFlag(sm.numericValue, sm.referenceRange);
        }
      }
    }

    reports.push({
      id: `rep-meas-${patient.id}-${m.date}`,
      sourceId: matchingDoc?.id,
      title: `Recorded Vitals & Labs — ${m.label} (${formatDateReadable(m.date)})`,
      date: m.date,
      kind: 'Measurement Snapshot',
      facility: matchingDoc?.facility ?? 'Patient Measurement Log',
      metrics: snapshotMetrics,
    });
  }

  return reports.sort((a, b) => toTimestamp(a.date) - toTimestamp(b.date));
}

/**
 * Compares two real reports neutrally. Never claims improvement or deterioration,
 * never subtracts incompatible units, and never invents missing values or ranges.
 */
export function compareReports(
  earlier: ComparableHistoryReport,
  later: ComparableHistoryReport
): ReportComparisonRow[] {
  const keys = new Map<string, { name: string; prev?: HistoryMetricPoint; next?: HistoryMetricPoint }>();

  for (const m of earlier.metrics) {
    keys.set(m.key, { name: m.testName, prev: m });
  }
  for (const m of later.metrics) {
    const existing = keys.get(m.key);
    if (existing) {
      existing.next = m;
    } else {
      keys.set(m.key, { name: m.testName, next: m });
    }
  }

  const rows: ReportComparisonRow[] = [];
  keys.forEach((entry, key) => {
    const prev = entry.prev;
    const next = entry.next;

    const unitA = prev?.unit?.trim().toLowerCase();
    const unitB = next?.unit?.trim().toLowerCase();
    const unitMismatch = Boolean(prev && next && unitA && unitB && unitA !== unitB);

    const rangeA = prev?.referenceRange?.trim().toLowerCase();
    const rangeB = next?.referenceRange?.trim().toLowerCase();
    const rangeDiffers = Boolean(rangeA && rangeB && rangeA !== rangeB);

    let numericDifference: number | undefined;
    let note: string | undefined;

    if (!prev) {
      note = 'Not present in earlier report';
    } else if (!next) {
      note = 'Not present in latest report';
    } else if (unitMismatch) {
      note = `Units differ (${prev.unit} vs ${next.unit}) — numerical difference skipped`;
    } else if (prev.numericValue !== undefined && next.numericValue !== undefined) {
      numericDifference = Number((next.numericValue - prev.numericValue).toFixed(2));
      if (rangeDiffers) {
        note = 'Reference ranges differ between reports';
      }
    } else {
      note = 'Non-numeric or missing value';
    }

    rows.push({
      key,
      testName: entry.name,
      previousValue: prev?.value,
      latestValue: next?.value,
      previousUnit: prev?.unit,
      latestUnit: next?.unit,
      previousRange: prev?.referenceRange,
      latestRange: next?.referenceRange,
      previousFlag: prev?.flag,
      latestFlag: next?.flag,
      numericDifference,
      unitMismatch,
      rangeDiffers,
      note,
    });
  });

  return rows;
}

/**
 * Builds a unified chronological timeline for the selected patient only.
 */
export function buildUnifiedTimeline(
  bundle: HealthHistoryDataBundle
): HistoryTimelineEntry[] {
  const { patient, documents, appointments, timelineEvents, soapNote, conflicts } = bundle;
  const entries: HistoryTimelineEntry[] = [];

  // 1. Appointments (strictly scoped to patient.id)
  appointments
    .filter((a) => a.patientId === patient.id)
    .forEach((a) => {
      entries.push({
        id: `ht-apt-${a.id}`,
        date: a.date,
        time: a.time,
        category: 'appointment',
        title: `${a.type} (${a.status})`,
        detail: `${a.reason} · ${a.clinician} (${a.room})`,
        actor: a.clinician,
      });
    });

  // 2. Medical reports & documents
  documents
    .filter((d) => d.patientId === patient.id)
    .forEach((d) => {
      const cat: HistoryTimelineCategory =
        d.type === 'Visit Note' || d.type === 'Transcript' ? 'consultation' : 'report';
      entries.push({
        id: `ht-doc-${d.id}`,
        date: d.date,
        category: cat,
        title: d.title,
        detail: `${d.type} · ${d.facility} (${d.pages} page${d.pages === 1 ? '' : 's'})`,
        actor: d.author,
        citation: makeDocCitation(d, d.fullText[0]?.pageOrTime ?? 'p.1'),
        sourceTitle: d.title,
      });
    });

  // 3. Recorded allergies
  patient.allergies.forEach((alg) => {
    entries.push({
      id: `ht-alg-${alg.id}`,
      date: alg.recordedDate,
      category: 'allergy',
      title: `Allergy Recorded: ${alg.substance} (${alg.severity})`,
      detail: `Reaction: ${alg.reaction}`,
      citation: alg.sourceId
        ? {
            sourceId: alg.sourceId,
            label: alg.citationLabel,
            pageOrTime: 'p.1',
            highlightSnippet: alg.highlightSnippet ?? alg.substance,
          }
        : undefined,
      sourceTitle: alg.citationLabel,
    });
  });

  // 4. Medication records
  patient.medications.forEach((med) => {
    entries.push({
      id: `ht-med-${med.id}`,
      date: med.startedDate,
      category: 'medication',
      title: `Medication: ${med.name} ${med.dosage} (${med.status})`,
      detail: `${med.frequency} · ${med.route} · Prescribed by ${med.prescriber}`,
      actor: med.prescriber,
      citation: med.sourceId
        ? {
            sourceId: med.sourceId,
            label: med.citationLabel,
            pageOrTime: 'p.1',
            highlightSnippet: med.highlightSnippet ?? med.name,
          }
        : undefined,
      sourceTitle: med.citationLabel,
    });
  });

  // 5. SOAP Note (consultation note)
  if (soapNote && soapNote.patientId === patient.id && soapNote.status !== 'Not Generated') {
    entries.push({
      id: `ht-soap-${soapNote.id}`,
      date: soapNote.visitDate,
      category: 'consultation',
      title: `SOAP Clinical Note (${soapNote.status})`,
      detail: soapNote.subjective.slice(0, 150) + (soapNote.subjective.length > 150 ? '…' : ''),
      actor: soapNote.approvedBy ?? 'Attending Physician',
      citation: soapNote.citations[0],
      sourceTitle: soapNote.citations[0]?.label,
    });
  }

  // 6. Important health events & safety alerts from patient timeline
  timelineEvents
    .filter((t) => t.patientId === patient.id && (t.type === 'alert' || t.type === 'intake' || t.type === 'reminder'))
    .forEach((t) => {
      entries.push({
        id: `ht-evt-${t.id}`,
        date: t.date,
        time: t.time,
        category: 'event',
        title: t.title,
        detail: t.summary,
        actor: t.actor,
        citation: t.sourceId
          ? {
              sourceId: t.sourceId,
              label: t.citationLabel ?? '[Record Event]',
              pageOrTime: 'p.1',
              highlightSnippet: t.highlightSnippet ?? t.title,
            }
          : undefined,
        sourceTitle: t.citationLabel,
      });
    });

  // 7. Cross-document medication conflicts
  conflicts
    .filter((c) => c.patientId === patient.id)
    .forEach((c) => {
      entries.push({
        id: `ht-cnf-${c.id}`,
        date: c.sourceB.date || c.sourceA.date,
        category: 'event',
        title: `Medication Discrepancy Flagged: ${c.medicationName}`,
        detail: `${c.summary} · Status: ${c.status}`,
        citation: c.sourceB.citation,
        sourceTitle: c.sourceB.documentTitle,
      });
    });

  return entries.sort((a, b) => toTimestamp(b.date) - toTimestamp(a.date));
}

/**
 * Generates a structured 6-month summary strictly from available records.
 * Clearly highlights missing historical data and never assumes missing = healthy.
 */
export function generateSixMonthSummary(
  bundle: HealthHistoryDataBundle,
  referenceDateIso = '2026-12-25'
): SixMonthHealthSummary {
  const { patient, documents, appointments, soapNote, conflicts } = bundle;
  const endTs = toTimestamp(referenceDateIso) || Date.now();
  const startDate = new Date(endTs);
  startDate.setMonth(startDate.getMonth() - 6);
  const windowStart = startDate.toISOString().split('T')[0];
  const windowEnd = referenceDateIso.slice(0, 10);
  const startTs = toTimestamp(windowStart);

  const inWindow = (dateStr: string) => {
    const t = toTimestamp(dateStr);
    return t >= startTs && t <= endTs;
  };

  const patientDocs = documents
    .filter((d) => d.patientId === patient.id && inWindow(d.date))
    .sort((a, b) => toTimestamp(a.date) - toTimestamp(b.date));

  const patientApts = appointments
    .filter((a) => a.patientId === patient.id && inWindow(a.date))
    .sort((a, b) => toTimestamp(a.date) - toTimestamp(b.date));

  const actualMeasurements = patient.measurements
    .filter((m) => !m.isForecast && inWindow(m.date))
    .sort((a, b) => toTimestamp(a.date) - toTimestamp(b.date));

  const patientConflicts = conflicts.filter((c) => c.patientId === patient.id);

  const sections: SixMonthHealthSummary['sections'] = [];

  // Conditions
  sections.push({
    title: 'Recorded Conditions',
    items:
      patient.primaryConditions.length > 0
        ? patient.primaryConditions.map((c) => ({
            text: c,
            citation: patient.summaryFacts[0]?.citation,
          }))
        : [{ text: 'No primary conditions recorded in the profile.' }],
  });

  // Lab Reports & Documents
  sections.push({
    title: 'Reports & Clinical Documents (Last 6 Months)',
    items:
      patientDocs.length > 0
        ? patientDocs.map((d) => ({
            text: `${d.title} (${d.type} · ${d.facility})`,
            date: formatDateReadable(d.date),
            citation: makeDocCitation(d, d.fullText[0]?.pageOrTime ?? 'p.1'),
          }))
        : [],
  });

  // Appointments
  sections.push({
    title: 'Appointments in This Window',
    items: patientApts.map((a) => ({
      text: `${a.type} — ${a.status} with ${a.clinician}`,
      date: formatDateReadable(a.date),
    })),
  });

  // Allergies
  sections.push({
    title: 'Recorded Allergies',
    items: patient.allergies.map((alg) => ({
      text: `${alg.substance} (${alg.severity}) — ${alg.reaction}`,
      date: formatDateReadable(alg.recordedDate),
      citation: alg.sourceId
        ? {
            sourceId: alg.sourceId,
            label: alg.citationLabel,
            pageOrTime: 'p.1',
            highlightSnippet: alg.highlightSnippet ?? alg.substance,
          }
        : undefined,
    })),
  });

  // Medications
  sections.push({
    title: 'Documented Medications',
    items: patient.medications.map((m) => ({
      text: `${m.name} ${m.dosage} — ${m.frequency} (Status: ${m.status})`,
      date: formatDateReadable(m.startedDate),
      citation: m.sourceId
        ? {
            sourceId: m.sourceId,
            label: m.citationLabel,
            pageOrTime: 'p.1',
            highlightSnippet: m.highlightSnippet ?? m.name,
          }
        : undefined,
    })),
  });

  // Comparable numerical changes (strictly neutral!)
  const comparableChanges: SixMonthHealthSummary['comparableChanges'] = [];
  if (actualMeasurements.length >= 2) {
    const first = actualMeasurements[0];
    const last = actualMeasurements[actualMeasurements.length - 1];
    const fmtDelta = (d: number, unit: string) =>
      `${d > 0 ? '+' : ''}${d}${unit}`;

    comparableChanges.push(
      {
        label: 'HbA1c',
        earlierLabel: first.label,
        earlierValue: `${first.hba1c}%`,
        latestLabel: last.label,
        latestValue: `${last.hba1c}%`,
        deltaText: fmtDelta(Number((last.hba1c - first.hba1c).toFixed(1)), '%'),
      },
      {
        label: 'Fasting Blood Glucose',
        earlierLabel: first.label,
        earlierValue: `${first.fastingGlucose} mg/dL`,
        latestLabel: last.label,
        latestValue: `${last.fastingGlucose} mg/dL`,
        deltaText: fmtDelta(last.fastingGlucose - first.fastingGlucose, ' mg/dL'),
      },
      {
        label: 'Systolic / Diastolic BP',
        earlierLabel: first.label,
        earlierValue: `${first.systolicBp}/${first.diastolicBp} mmHg`,
        latestLabel: last.label,
        latestValue: `${last.systolicBp}/${last.diastolicBp} mmHg`,
        deltaText: `${fmtDelta(last.systolicBp - first.systolicBp, '')} / ${fmtDelta(
          last.diastolicBp - first.diastolicBp,
          ' mmHg'
        )}`,
      },
      {
        label: 'Weight',
        earlierLabel: first.label,
        earlierValue: `${first.weightKg} kg`,
        latestLabel: last.label,
        latestValue: `${last.weightKg} kg`,
        deltaText: fmtDelta(Number((last.weightKg - first.weightKg).toFixed(1)), ' kg'),
      }
    );
  }

  // Honest missing-information checklist
  const missingInformation: string[] = [];
  if (!patientDocs.some((d) => d.type === 'Lab Report')) {
    missingInformation.push(
      'No standalone Lab Report document is recorded in the last 6 months.'
    );
  }
  if (actualMeasurements.length < 2) {
    missingInformation.push(
      actualMeasurements.length === 1
        ? 'Only 1 measurement snapshot exists in this 6-month window — trends cannot be calculated.'
        : 'No comparable vitals or lab measurement snapshots were found in this 6-month window.'
    );
  }
  if (patientApts.length === 0) {
    missingInformation.push('No appointments are recorded in the last 6 months.');
  }
  if (patient.allergies.length === 0) {
    missingInformation.push(
      'No allergies are listed — confirm allergy status directly with your doctor.'
    );
  }
  if (!soapNote || soapNote.status === 'Not Generated') {
    missingInformation.push('No signed SOAP consultation note is available for the latest visit.');
  }
  if (
    patientDocs.some((d) =>
      d.fullText.some((s) => /NOT included/i.test(s.content))
    )
  ) {
    missingInformation.push(
      'A lab report explicitly notes that Urine microalbumin/creatinine ratio was NOT included and remains pending.'
    );
  }
  if (patientConflicts.some((c) => c.status === 'Needs Doctor Verification')) {
    missingInformation.push(
      'One or more cross-document medication discrepancies are still awaiting doctor verification.'
    );
  }
  missingInformation.push(
    'Missing records do NOT mean everything was normal or healthy — they simply were not found in TraceCare.'
  );

  const sources = patientDocs.map((d) => ({
    title: d.title,
    date: formatDateReadable(d.date),
    type: d.type,
    citation: makeDocCitation(d, d.fullText[0]?.pageOrTime ?? 'p.1'),
  }));

  return {
    generatedAt: new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    }),
    windowStart,
    windowEnd,
    windowLabel: `${formatDateReadable(windowStart)} – ${formatDateReadable(windowEnd)}`,
    recordCount: patientDocs.length + patientApts.length + actualMeasurements.length,
    sections,
    comparableChanges,
    missingInformation,
    sources,
  };
}

type HistoryChatIntent =
  | 'greeting'
  | 'how_are_you'
  | 'thanks'
  | 'farewell'
  | 'acknowledgement'
  | 'capabilities'
  | 'medical_advice_guard'
  | 'unavailable_test'
  | 'six_month_summary'
  | 'compare_reports'
  | 'latest_report'
  | 'list_reports'
  | 'appointments'
  | 'allergies'
  | 'chronological_history'
  | 'discuss_doctor'
  | 'medications'
  | 'vitals_history'
  | 'conditions'
  | 'unclear'
  | 'unknown_health';

function normalizeUserText(input: string): { normalized: string; tokens: string[] } {
  const normalized = input
    .toLowerCase()
    .replace(/what's|whats/g, 'what is')
    .replace(/i'm|im\b/g, 'i am')
    .replace(/i've|ive\b/g, 'i have')
    .replace(/don't|dont/g, 'do not')
    .replace(/didn't|didnt/g, 'did not')
    .replace(/can't|cant/g, 'cannot')
    .replace(/couldn't|couldnt/g, 'could not')
    .replace(/haven't|havent/g, 'have not')
    .replace(/what're/g, 'what are')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const tokens = normalized
    .split(' ')
    .map((t) => t.trim())
    .filter(Boolean);

  return { normalized, tokens };
}

/** Lightweight Levenshtein distance for common spelling mistakes */
function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

function tokenMatchesWord(token: string, target: string): boolean {
  if (token === target) return true;
  if (token.length < 4 || target.length < 4) return false;
  const maxDist = target.length >= 8 ? 2 : 1;
  if (Math.abs(token.length - target.length) > maxDist) return false;
  return editDistance(token, target) <= maxDist;
}

function hasAnyFuzzy(tokens: string[], words: string[]): boolean {
  return tokens.some((t) => words.some((w) => tokenMatchesWord(t, w)));
}

function countFuzzyHits(tokens: string[], words: string[]): number {
  let hits = 0;
  for (const t of tokens) {
    if (words.some((w) => tokenMatchesWord(t, w))) hits++;
  }
  return hits;
}

function detectHistoryIntent(question: string): {
  intent: HistoryChatIntent;
  normalized: string;
  tokens: string[];
  hasHealthContext: boolean;
} {
  const { normalized, tokens } = normalizeUserText(question);

  if (!normalized) {
    return { intent: 'unclear', normalized, tokens, hasHealthContext: false };
  }

  // Exact/phrase conversational checks (friendly, natural small talk)
  const greetingWords = ['hi', 'hii', 'hiii', 'hello', 'helo', 'hey', 'heyy', 'namaste', 'hola', 'greetings', 'yo'];
  const greetingPhrase = /\b(good\s*(morning|afternoon|evening|day)|gud\s*(mrng|morning|evening|afternoon)|gm\b)/i.test(normalized);
  const isHowAreYou = /\bhow\s+(are|r)\s+(you|u)\b|\bhow\s+is\s+it\s+going\b|\bwhats\s+up\b/i.test(normalized);

  const thanksPhrase =
    /\b(thank\s*you|thanks|thanku|thnx|thx|tysm|appreciate\s+it|many\s+thanks)\b/i.test(normalized) ||
    hasAnyFuzzy(tokens, ['thanks', 'thank', 'thankful']);

  const farewellPhrase =
    /\b(bye|goodbye|good\s*night|see\s*you|take\s*care|catch\s*you\s*later|cya)\b/i.test(normalized);

  const ackOnly =
    tokens.length <= 3 &&
    /^(ok|okay|k|cool|nice|great|awesome|fine|got it|alright|sure|sounds good|understood|perfect|yes|yeah|yep|yup|no|nope|oh ok|ah ok)$/i.test(
      normalized
    );

  const capabilitiesPhrase =
    /\b(what\s+can\s+(you|u)\s+do|who\s+are\s+(you|u)|what\s+are\s+(you|u)|how\s+(do|does)\s+this\s+work|are\s+(you|u)\s+(a\s+)?(real\s+)?ai|what\s+questions?\s+can\s+i\s+ask|your\s+capabilities|features|introduce\s+yourself)\b/i.test(
      normalized
    ) || (tokens.length <= 2 && tokens.some((t) => ['help', 'menu', 'guide', 'options'].includes(t)));

  // Check if the message also contains health-related intent
  const healthScores: Record<string, number> = {
    unavailable_test: 0,
    medical_advice_guard: 0,
    compare_reports: 0,
    latest_report: 0,
    six_month_summary: 0,
    list_reports: 0,
    appointments: 0,
    allergies: 0,
    medications: 0,
    vitals_history: 0,
    discuss_doctor: 0,
    chronological_history: 0,
    conditions: 0,
  };

  // Unavailable specialized tests/imaging
  if (
    /\b(mri|ct\s*scan|cat\s*scan|x[\s-]*ray|xray|ultrasound|sonography|biopsy|colonoscopy|endoscopy|mammogram|pet\s*scan|eeg|echo\s*report|echocardiogram|genetic|dna\s*test|covid|corona|rtpcr|rt[\s-]*pcr)\b/i.test(
      normalized
    )
  ) {
    healthScores.unavailable_test += 10;
  }

  // Diagnosis / prescribing / changing dose guardrail (safety always wins)
  if (
    /\b(diagnose|diagnosis\s+me|do\s+i\s+have|could\s+i\s+have|am\s+i\s+sick|prescribe|what\s+(medicine|medication|drug|pill|tablet)\s+should\s+i\s+take|which\s+(medicine|tablet)\s+is\s+best|should\s+i\s+(stop|start|skip|double|increase|decrease|change|take)|can\s+i\s+(stop|double|skip|change)\s+(my\s+|taking\s+)?|cure\s+my|treat\s+my|home\s+remedy)\b/i.test(
      normalized
    )
  ) {
    healthScores.medical_advice_guard += 14;
  }

  // Compare reports
  healthScores.compare_reports +=
    countFuzzyHits(tokens, ['compare', 'comparison', 'difference', 'differ', 'versus', 'latest', 'previous', 'older', 'newer']) * 2;
  if (/\b(vs|side\s*by\s*side|compare|compair|comapre|diff\s+between|different\s+from|before\s+and\s+after|old\s+vs\s+new|blood\s*test.*compar|compar.*report|last\s+and\s+this)\b/i.test(normalized)) {
    healthScores.compare_reports += 6;
  }
  if (
    hasAnyFuzzy(tokens, ['report', 'reports', 'test', 'tests', 'blood', 'panel']) &&
    hasAnyFuzzy(tokens, ['compare', 'difference', 'versus', 'vs', 'between'])
  ) {
    healthScores.compare_reports += 5;
  }

  // Latest single report summary ("What happened in my latest report?")
  if (
    /\b(latest|most\s+recent|newest|last)\s+(medical\s+|lab\s+|blood\s+|test\s+)?(report|test|result|document|lab|note|discharge)\b/i.test(
      normalized
    ) &&
    healthScores.compare_reports < 5
  ) {
    healthScores.latest_report += 10;
  }
  if (
    /\b(what\s+happened\s+in|summarize|summarise|read|explain|contents?\s+of|details?\s+of)\b/i.test(
      normalized
    ) &&
    /\b(latest|recent|last|newest)\b/i.test(normalized)
  ) {
    healthScores.latest_report += 5;
  }

  // 6-month / recent changes summary
  healthScores.six_month_summary +=
    countFuzzyHits(tokens, ['summary', 'summarize', 'overview', 'changed', 'change', 'changes', 'recent', 'recently', 'lately', 'update', 'months', 'half', 'progress', 'happened']) * 2;
  if (/\b(6\s*months?|six\s*months?|half[\s-]*year|past\s+few\s+months|last\s+few\s+months|what\s+changed|anything\s+new|give\s+me\s+a?\s*summary|overall\s+health)\b/i.test(normalized)) {
    healthScores.six_month_summary += 7;
  }

  // List previous reports / documents
  healthScores.list_reports +=
    countFuzzyHits(tokens, ['report', 'reports', 'document', 'documents', 'records', 'record', 'paper', 'papers', 'uploaded', 'lab', 'labs', 'pdf', 'result', 'results']) * 2;
  if (/\b(show|list|view|see|find|all|past|previous|old|available|my)\b/i.test(normalized) && hasAnyFuzzy(tokens, ['report', 'reports', 'document', 'documents', 'record', 'records', 'lab', 'labs', 'pdf', 'papers', 'results'])) {
    healthScores.list_reports += 4;
  }
  // Don't let list_reports override compare_reports when comparison is explicitly requested
  if (healthScores.compare_reports >= 6) {
    healthScores.list_reports = Math.max(0, healthScores.list_reports - 3);
  }

  // Appointments / visits
  healthScores.appointments +=
    countFuzzyHits(tokens, ['appointment', 'appointments', 'visit', 'visits', 'visited', 'attend', 'attended', 'schedule', 'scheduled', 'checkup', 'checkups', 'clinic', 'consultation', 'consultations', 'seen']) * 3;
  if (/\b(when\s+did\s+i\s+(see|go|visit)|next\s+visit|last\s+visit|did\s+i\s+attend|missed\s+any)\b/i.test(normalized)) {
    healthScores.appointments += 5;
  }

  // Allergies
  healthScores.allergies +=
    countFuzzyHits(tokens, ['allergy', 'allergies', 'allergic', 'reaction', 'reactions', 'sensitive', 'sensitivity', 'intolerance', 'rash', 'hives', 'penicillin', 'sulfa', 'sulfonamides', 'nsaid', 'ibuprofen']) * 6;
  if (/\b(what\s+can\s+i\s+not\s+take|cannot\s+take|bad\s+reaction)\b/i.test(normalized)) {
    healthScores.allergies += 5;
  }

  // Medications & conflicts
  healthScores.medications +=
    countFuzzyHits(tokens, ['medication', 'medications', 'medicine', 'medicines', 'meds', 'tablet', 'tablets', 'pill', 'pills', 'drug', 'drugs', 'dose', 'dosage', 'prescription', 'prescriptions', 'conflict', 'conflicts', 'discrepancy', 'discrepancies', 'mismatch', 'metformin', 'telmisartan', 'atorvastatin', 'aspirin', 'amlodipine', 'levothyroxine', 'rosuvastatin', 'budesonide']) * 3;
  if (/\b(what\s+am\s+i\s+taking|on\s+file|current\s+rx|double\s+dose)\b/i.test(normalized)) {
    healthScores.medications += 4;
  }

  // Vitals / lab trends
  healthScores.vitals_history +=
    countFuzzyHits(tokens, ['glucose', 'sugar', 'hba1c', 'a1c', 'pressure', 'systolic', 'diastolic', 'weight', 'vitals', 'vital', 'readings', 'trend', 'trends', 'level', 'levels', 'cholesterol', 'creatinine', 'tsh', 'hemoglobin']) * 3;
  if (/\bbp\b|\bblood\s*pressure\b|\bblood\s*sugar\b|\bfasting\b/i.test(normalized)) {
    healthScores.vitals_history += 5;
  }

  // Discuss with doctor
  healthScores.discuss_doctor +=
    countFuzzyHits(tokens, ['discuss', 'prepare', 'mention', 'questions', 'bring', 'important', 'topics', 'talk', 'review']) * 2;
  if (/\b(discuss\s+with|ask\s+(my\s+)?(doc|doctr|doctor)|talk\s+to\s+(my\s+)?(doc|doctr|doctor)|prepare\s+for|what\s+should\s+i\s+(ask|say|mention|bring|tell|discuss))\b/i.test(normalized)) {
    healthScores.discuss_doctor += 11;
  }

  // Chronological timeline / full history
  healthScores.chronological_history +=
    countFuzzyHits(tokens, ['chronological', 'timeline', 'history', 'order', 'sequence', 'everything', 'journey', 'earliest']) * 2;
  if (/\b(in\s+order|chronological|start\s+to\s+now|full\s+history|entire\s+history|all\s+my\s+history|recorded\s+history|show\s+my\s+timeline)\b/i.test(normalized)) {
    healthScores.chronological_history += 7;
  }

  // Conditions / diagnoses on file
  healthScores.conditions +=
    countFuzzyHits(tokens, ['condition', 'conditions', 'disease', 'diseases', 'illness', 'problem', 'problems', 'diagnosed', 'diabetes', 'hypertension', 'asthma', 'thyroid', 'anemia', 'cholesterol']) * 3;
  if (/\b(what\s+conditions|on\s+my\s+chart|medical\s+issues|health\s+issues|my\s+diagnosis)\b/i.test(normalized)) {
    healthScores.conditions += 5;
  }

  // Pick highest scoring health intent
  let bestIntent: string = '';
  let bestScore = 0;
  for (const [k, score] of Object.entries(healthScores)) {
    if (score > bestScore) {
      bestScore = score;
      bestIntent = k;
    }
  }

  const hasHealthContext = bestScore >= 3;

  // Conversational intents first when message is purely social / short greeting
  if (isHowAreYou && !hasHealthContext) {
    return { intent: 'how_are_you', normalized, tokens, hasHealthContext: false };
  }
  if (capabilitiesPhrase && bestScore < 6) {
    return { intent: 'capabilities', normalized, tokens, hasHealthContext };
  }
  if (farewellPhrase && !hasHealthContext) {
    return { intent: 'farewell', normalized, tokens, hasHealthContext: false };
  }
  if (thanksPhrase && !hasHealthContext) {
    return { intent: 'thanks', normalized, tokens, hasHealthContext: false };
  }
  if ((greetingPhrase || hasAnyFuzzy(tokens, greetingWords)) && !hasHealthContext && tokens.length <= 6) {
    return { intent: 'greeting', normalized, tokens, hasHealthContext: false };
  }
  if (ackOnly && !hasHealthContext) {
    return { intent: 'acknowledgement', normalized, tokens, hasHealthContext: false };
  }

  // Strong health intent match
  if (hasHealthContext && bestIntent) {
    return {
      intent: bestIntent as HistoryChatIntent,
      normalized,
      tokens,
      hasHealthContext: true,
    };
  }

  // Even if user started with "Hi, ..." plus a light health cue, check greeting
  if ((greetingPhrase || hasAnyFuzzy(tokens, greetingWords)) && tokens.length <= 3) {
    return { intent: 'greeting', normalized, tokens, hasHealthContext: false };
  }

  // Detect very short, vague, or unclear inputs so we politely ask to clarify
  const vowels = /[aeiouy]/i.test(normalized);
  const looksLikeGibberish =
    !vowels || (tokens.length === 1 && tokens[0].length <= 2) || /^(asdf|qwer|test|abc|xyz|123|blah|hmm|huh|meh|idk|yo|eh)$/i.test(normalized);
  const isVague =
    tokens.length <= 2 ||
    /\b(tell\s+me\s+(more|something)|what\s+about|show\s+me|anything|something|details|info|information|check\s+this|explain)\b/i.test(
      normalized
    );

  if (looksLikeGibberish || isVague) {
    return { intent: 'unclear', normalized, tokens, hasHealthContext: false };
  }

  return { intent: 'unknown_health', normalized, tokens, hasHealthContext: false };
}

/**
 * Local Conversational Prototype Engine (NO external AI API connected).
 * Understands greetings, thanks, capabilities, natural health questions, and common typos.
 * Strictly grounded in the selected patient's authorized TraceCare records.
 */
export function answerHealthHistoryQuestion(
  question: string,
  bundle: HealthHistoryDataBundle,
  sixMonthSummary: SixMonthHealthSummary,
  comparableReports: ComparableHistoryReport[],
  recentMessages: HistoryChatAnswer[] = []
): HistoryChatAnswer {
  const { patient, documents, appointments, conflicts, soapNote } = bundle;
  const patientDocs = documents
    .filter((d) => d.patientId === patient.id)
    .sort((a, b) => toTimestamp(b.date) - toTimestamp(a.date));
  const patientApts = appointments
    .filter((a) => a.patientId === patient.id)
    .sort((a, b) => toTimestamp(b.date) - toTimestamp(a.date));
  const patientConflicts = conflicts.filter((c) => c.patientId === patient.id);
  const actualMeas = patient.measurements
    .filter((m) => !m.isForecast)
    .sort((a, b) => toTimestamp(a.date) - toTimestamp(b.date));
  const timestamp = new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const makeId = () => `hh-a-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const { intent, normalized } = detectHistoryIntent(question);

  // Context-aware multi-turn follow-up handler using the previous assistant message
  const lastBot = [...recentMessages].reverse().find((m) => m.sender === 'assistant');
  const prevIntent = lastBot?.relatedQuestion
    ? detectHistoryIntent(lastBot.relatedQuestion).intent
    : undefined;

  const isDateFollowUp =
    normalized.split(' ').length <= 7 &&
    /\b(when\s+was|what\s+date|which\s+date|dates?\??$|when\??$|how\s+old\s+(is|are)\s+(it|they|those))\b/i.test(
      normalized
    );
  const isSourceFollowUp =
    normalized.split(' ').length <= 7 &&
    /\b(which\s+source|what\s+source|show\s+(me\s+)?the?\s*sources?|proof|where\s+did\s+(that|this|it)\s+come\s+from|citations?)\b/i.test(
      normalized
    );
  const isMissingFollowUp =
    normalized.split(' ').length <= 7 &&
    /\b(what\s+is\s+missing|anything\s+missing|whats\s+missing|missing\s+info|what\s+else\s+is\s+missing|gaps?)\b/i.test(
      normalized
    );
  const isCompareFollowUp =
    normalized.split(' ').length <= 6 &&
    /\b(compare\s+them|compare\s+those|compare\s+these|what\s+changed\s+between\s+them|how\s+do\s+they\s+compare)\b/i.test(
      normalized
    );
  const isMoreFollowUp =
    (intent === 'unclear' || normalized.split(' ').length <= 5) &&
    /\b(tell\s+me\s+more|more\s+details?|elaborate|explain\s+more|go\s+on|more\s+info|anything\s+else|and\s+more)\b/i.test(
      normalized
    );

  if (lastBot) {
    if (isSourceFollowUp) {
      const prevSources = lastBot.sources ?? [];
      if (prevSources.length === 0) {
        return {
          id: makeId(),
          sender: 'assistant',
          timestamp,
          relatedQuestion: lastBot.relatedQuestion ?? question,
          insufficientEvidence: true,
          text: 'The previous message did not cite a specific source document.',
          missingInfo: [
            'Ask about a specific report, allergy, medication, or 6-month summary to view linked source records.',
          ],
        };
      }
      return {
        id: makeId(),
        sender: 'assistant',
        timestamp,
        relatedQuestion: lastBot.relatedQuestion ?? question,
        text: `Here are the ${prevSources.length} source record(s) linked to the previous answer:`,
        recordedFacts: prevSources.map((s) => ({
          text: s.title,
          date: s.date,
          citation: s.citation,
        })),
        sources: prevSources,
      };
    }

    if (isDateFollowUp && lastBot.recordedFacts?.length) {
      const dated = lastBot.recordedFacts.filter((f) => Boolean(f.date));
      if (dated.length > 0) {
        return {
          id: makeId(),
          sender: 'assistant',
          timestamp,
          relatedQuestion: lastBot.relatedQuestion ?? question,
          text: `Here are the actual recorded dates from the previous answer for ${patient.name}:`,
          recordedFacts: dated,
          sources: lastBot.sources,
        };
      }
    }

    if (isMissingFollowUp) {
      const gaps = Array.from(
        new Set([...(lastBot.missingInfo ?? []), ...sixMonthSummary.missingInformation])
      );
      return {
        id: makeId(),
        sender: 'assistant',
        timestamp,
        relatedQuestion: lastBot.relatedQuestion ?? question,
        text: `Here is the missing or incomplete information found in ${patient.name}’s available records:`,
        missingInfo: gaps,
      };
    }

    if (isCompareFollowUp && (prevIntent === 'list_reports' || prevIntent === 'latest_report' || comparableReports.length >= 2)) {
      if (comparableReports.length < 2) {
        return {
          id: makeId(),
          sender: 'assistant',
          timestamp,
          relatedQuestion: question,
          insufficientEvidence: true,
          text: "I couldn't compare reports because fewer than 2 dated reports or snapshots are available.",
          missingInfo: ['At least two dated reports are needed for a comparison.'],
        };
      }
      const latest = comparableReports[comparableReports.length - 1];
      const earlier =
        [...comparableReports]
          .slice(0, -1)
          .reverse()
          .find((r) => r.date !== latest.date) ??
        comparableReports[comparableReports.length - 2];
      const rows = compareReports(earlier, latest);
      return {
        id: makeId(),
        sender: 'assistant',
        timestamp,
        relatedQuestion: 'Compare my reports',
        text: `Comparing "${earlier.title}" (${formatDateReadable(earlier.date)}) with "${latest.title}" (${formatDateReadable(latest.date)}):`,
        recordedFacts: rows.map((r) => ({
          text: `${r.testName}: ${r.previousValue ?? 'Not listed'}${
            r.previousUnit ? ` ${r.previousUnit}` : ''
          } → ${r.latestValue ?? 'Not listed'}${
            r.latestUnit ? ` ${r.latestUnit}` : ''
          }${
            r.numericDifference !== undefined
              ? ` (numeric difference: ${r.numericDifference > 0 ? '+' : ''}${r.numericDifference})`
              : r.note
              ? ` (${r.note})`
              : ''
          }`,
        })),
        educationalNote:
          'Numerical differences alone do not indicate medical improvement or deterioration. Please consult a qualified doctor.',
        sources: [earlier, latest].map((r) => ({
          title: r.title,
          date: formatDateReadable(r.date),
          detail: `${r.metrics.length} recorded metric(s)`,
          citation: r.sourceId
            ? { sourceId: r.sourceId, label: '[Report]', pageOrTime: 'p.1', highlightSnippet: r.metrics[0]?.highlightSnippet ?? r.title }
            : undefined,
        })),
      };
    }

    if (isMoreFollowUp && prevIntent) {
      if (prevIntent === 'allergies' && patient.allergies.length > 0) {
        return {
          id: makeId(),
          sender: 'assistant',
          timestamp,
          relatedQuestion: lastBot.relatedQuestion,
          text: `Here are the complete allergy details recorded for ${patient.name}:`,
          recordedFacts: patient.allergies.map((a) => ({
            text: `${a.substance} — Severity: ${a.severity} | Reaction: ${a.reaction} | Recorded: ${formatDateReadable(a.recordedDate)}`,
            date: formatDateReadable(a.recordedDate),
            citation: a.sourceId
              ? { sourceId: a.sourceId, label: a.citationLabel, pageOrTime: 'p.1', highlightSnippet: a.highlightSnippet ?? a.substance }
              : undefined,
          })),
        };
      }
      if (prevIntent === 'medications' && patient.medications.length > 0) {
        return {
          id: makeId(),
          sender: 'assistant',
          timestamp,
          relatedQuestion: lastBot.relatedQuestion,
          text: `Here are the full medication details on file for ${patient.name}:`,
          recordedFacts: patient.medications.map((m) => ({
            text: `${m.name} ${m.dosage} — ${m.frequency} (${m.route}) · Status: ${m.status} · Prescriber: ${m.prescriber}`,
            date: formatDateReadable(m.startedDate),
            citation: m.sourceId
              ? { sourceId: m.sourceId, label: m.citationLabel, pageOrTime: 'p.1', highlightSnippet: m.highlightSnippet ?? m.name }
              : undefined,
          })),
          educationalNote: 'Do not change or stop any medication without speaking with your doctor.',
        };
      }
      if (prevIntent === 'vitals_history' && actualMeas.length >= 2) {
        const first = actualMeas[0];
        const last = actualMeas[actualMeas.length - 1];
        return {
          id: makeId(),
          sender: 'assistant',
          timestamp,
          relatedQuestion: lastBot.relatedQuestion,
          text: `Here is the earliest-to-latest breakdown across ${actualMeas.length} recorded snapshots for ${patient.name}:`,
          recordedFacts: [
            { text: `Earliest (${formatDateReadable(first.date)}): HbA1c ${first.hba1c}%, Fasting Glucose ${first.fastingGlucose} mg/dL, BP ${first.systolicBp}/${first.diastolicBp} mmHg, Weight ${first.weightKg} kg.` },
            { text: `Latest (${formatDateReadable(last.date)}): HbA1c ${last.hba1c}%, Fasting Glucose ${last.fastingGlucose} mg/dL, BP ${last.systolicBp}/${last.diastolicBp} mmHg, Weight ${last.weightKg} kg.` },
          ],
          educationalNote: 'Numerical changes are shown neutrally without claiming medical improvement or worsening.',
        };
      }
      if (prevIntent === 'list_reports' || prevIntent === 'latest_report') {
        const latestDoc = patientDocs.find(
          (d) =>
            d.type === 'Lab Report' ||
            d.type === 'Discharge Summary' ||
            d.type === 'Visit Note' ||
            d.type === 'Uploaded Report'
        );
        if (latestDoc) {
          return {
            id: makeId(),
            sender: 'assistant',
            timestamp,
            relatedQuestion: lastBot.relatedQuestion,
            text: `Key text from the latest report "${latestDoc.title}" (${formatDateReadable(latestDoc.date)}):`,
            recordedFacts: latestDoc.fullText.map((sec) => ({
              text: `${sec.heading}: ${sec.content.slice(0, 220)}${sec.content.length > 220 ? '…' : ''}`,
              date: formatDateReadable(latestDoc.date),
              citation: makeDocCitation(latestDoc, sec.pageOrTime, sec.highlightTokens?.[0]),
            })),
          };
        }
      }
    }
  }

  // 1. Greetings
  if (intent === 'greeting') {
    const timeGreeting = /\bafternoon\b/i.test(normalized)
      ? 'Good afternoon'
      : /\bevening\b/i.test(normalized)
      ? 'Good evening'
      : /\bmorning\b/i.test(normalized)
      ? 'Good morning'
      : 'Hello';

    return {
      id: makeId(),
      sender: 'assistant',
      timestamp,
      relatedQuestion: question,
      text: `${timeGreeting}! I’m the TraceCare Health History Assistant (local conversational prototype). I’m here to help you explore ${patient.name}’s recorded medical history clearly and safely.`,
      educationalNote: `You can ask me in your own words about previous medical reports (${patientDocs.length} on file), 6-month changes, blood test comparisons, appointments, allergies, medications, or what to discuss with your doctor.`,
    };
  }

  // 2. How are you
  if (intent === 'how_are_you') {
    return {
      id: makeId(),
      sender: 'assistant',
      timestamp,
      relatedQuestion: question,
      text: `I’m doing well, thank you for asking! I’m ready to help you review ${patient.name}’s available medical records whenever you’d like.`,
      educationalNote:
        'How can I assist you today? For example, you can ask what changed over the last 6 months, check recorded allergies, or compare two reports.',
    };
  }

  // 3. Thanks
  if (intent === 'thanks') {
    return {
      id: makeId(),
      sender: 'assistant',
      timestamp,
      relatedQuestion: question,
      text: `You’re very welcome! I’m glad that helped. Let me know if you’d like to check another part of ${patient.name}’s recorded health history or prepare a summary to share with your doctor.`,
    };
  }

  // 4. Farewell
  if (intent === 'farewell') {
    return {
      id: makeId(),
      sender: 'assistant',
      timestamp,
      relatedQuestion: question,
      text: `Take care! Remember, this assistant is informational only — always follow up with your doctor for medical advice or prescription decisions. I’ll be here whenever you want to review your records again.`,
    };
  }

  // 5. Simple conversational acknowledgements
  if (intent === 'acknowledgement') {
    return {
      id: makeId(),
      sender: 'assistant',
      timestamp,
      relatedQuestion: question,
      text: `Sounds good! Feel free to ask another question about ${patient.name}’s medical reports, timeline, allergies, medications, or upcoming visit whenever you’re ready.`,
    };
  }

  // 6. Capabilities / Help / "Are you real AI?"
  if (intent === 'capabilities') {
    return {
      id: makeId(),
      sender: 'assistant',
      timestamp,
      relatedQuestion: question,
      text: `I’m a local conversational prototype built inside TraceCare (not an external LLM or live cloud AI). Everything runs privately in your browser using only ${patient.name}’s authorized sample/local records.`,
      recordedFacts: [
        { text: 'Summarize recorded changes from the last 6 months (and flag missing records).' },
        { text: 'List previous medical reports, visit notes, and discharge summaries with View Record links.' },
        { text: 'Compare two dated reports or snapshots neutrally (never claiming better/worse medically).' },
        { text: 'Show appointments, recorded allergies, medications, discrepancies, and vital measurement logs.' },
        { text: 'Organize your recorded health history in chronological order or list topics to discuss with your doctor.' },
      ],
      educationalNote:
        'For safety, I never invent missing data, diagnose diseases, or recommend medicines — and I will tell you honestly whenever a record is unavailable.',
    };
  }

  // 7. Medical advice / diagnosis / dose change guardrail
  if (intent === 'medical_advice_guard') {
    return {
      id: makeId(),
      sender: 'assistant',
      timestamp,
      relatedQuestion: question,
      text: `I can’t diagnose conditions, prescribe medicines, or recommend changing your current dose. Please speak directly with a qualified doctor for medical advice.`,
      educationalNote: `I can, however, show you what is currently recorded in ${patient.name}’s file (such as recorded medications, allergies, or discrepancies) so you can review them with your doctor.`,
    };
  }

  // 8. Explicit unavailable specialized tests/imaging
  if (intent === 'unavailable_test') {
    return {
      id: makeId(),
      sender: 'assistant',
      timestamp,
      relatedQuestion: question,
      insufficientEvidence: true,
      text: "I couldn't find this information in your available medical records.",
      missingInfo: [
        `No matching imaging or specialized test document was found for "${question}" in ${patient.name}’s authorized records.`,
        'Missing records do not confirm whether a test was normal or never performed — please ask your clinic if you have external copies.',
      ],
    };
  }

  // 9. Six-month summary / recent changes
  if (intent === 'six_month_summary') {
    const facts = [
      {
        text: `In the window ${sixMonthSummary.windowLabel}, ${patientDocs.length} document(s), ${patientApts.length} appointment(s), and ${actualMeas.length} recorded measurement snapshot(s) were found for ${patient.name}.`,
      },
      ...sixMonthSummary.comparableChanges.map((c) => ({
        text: `${c.label}: recorded as ${c.earlierValue} (${c.earlierLabel}) and ${c.latestValue} (${c.latestLabel}) — numerical difference: ${c.deltaText}.`,
      })),
    ];

    if (patientConflicts.length > 0) {
      facts.push({
        text: `${patientConflicts.length} medication discrepancy note(s) are recorded across documents (${patientConflicts.map((c) => c.medicationName).join(', ')}).`,
      });
    }

    return {
      id: makeId(),
      sender: 'assistant',
      timestamp,
      relatedQuestion: question,
      text:
        sixMonthSummary.comparableChanges.length > 0
          ? `Here is what is recorded for ${patient.name} during the last 6 months (${sixMonthSummary.windowLabel}). Numerical differences are shown neutrally without claiming improvement or deterioration.`
          : `There are limited comparable records for ${patient.name} during ${sixMonthSummary.windowLabel}. Here is what I found:`,
      recordedFacts: facts,
      educationalNote:
        'A doctor must interpret whether numerical changes are clinically meaningful for your age, medications, and overall health.',
      missingInfo: sixMonthSummary.missingInformation,
      sources: sixMonthSummary.sources,
    };
  }

  // 10. Compare previous & latest reports
  if (intent === 'compare_reports') {
    if (comparableReports.length < 2) {
      return {
        id: makeId(),
        sender: 'assistant',
        timestamp,
        relatedQuestion: question,
        insufficientEvidence: true,
        text:
          comparableReports.length === 1
            ? `Only 1 comparable report or snapshot was found (${comparableReports[0].title}, dated ${formatDateReadable(comparableReports[0].date)}). At least two reports are needed to compare values.`
            : "I couldn't find this information in your available medical records.",
        missingInfo: [
          'At least two dated reports with comparable tests are required for a side-by-side comparison.',
        ],
        sources: comparableReports.map((r) => ({
          title: r.title,
          date: formatDateReadable(r.date),
          citation: r.sourceId
            ? { sourceId: r.sourceId, label: '[Source]', pageOrTime: 'p.1', highlightSnippet: r.title }
            : undefined,
        })),
      };
    }

    const latest = comparableReports[comparableReports.length - 1];
    // Prefer an earlier report from a DIFFERENT date when possible
    const earlier =
      [...comparableReports]
        .slice(0, -1)
        .reverse()
        .find((r) => r.date !== latest.date) ??
      comparableReports[comparableReports.length - 2];
    const rows = compareReports(earlier, latest);

    return {
      id: makeId(),
      sender: 'assistant',
      timestamp,
      relatedQuestion: question,
      text: `Comparing "${earlier.title}" (${formatDateReadable(earlier.date)}) with "${latest.title}" (${formatDateReadable(latest.date)}):`,
      recordedFacts: rows.slice(0, 6).map((r) => ({
        text: `${r.testName}: ${r.previousValue ?? 'Not listed'}${
          r.previousUnit ? ` ${r.previousUnit}` : ''
        } → ${r.latestValue ?? 'Not listed'}${
          r.latestUnit ? ` ${r.latestUnit}` : ''
        }${
          r.numericDifference !== undefined
            ? ` (numeric difference: ${r.numericDifference > 0 ? '+' : ''}${r.numericDifference})`
            : r.note
            ? ` (${r.note})`
            : ''
        }`,
      })),
      educationalNote:
        'Scroll to the Medical Report Comparison section to inspect units, printed reference ranges, and out-of-range highlights. Numerical differences alone do not indicate medical improvement or deterioration.',
      sources: [earlier, latest].map((r) => ({
        title: r.title,
        date: formatDateReadable(r.date),
        detail: `${r.metrics.length} recorded metric(s)`,
        citation: r.sourceId
          ? { sourceId: r.sourceId, label: '[Report]', pageOrTime: 'p.1', highlightSnippet: r.metrics[0]?.highlightSnippet ?? r.title }
          : undefined,
      })),
    };
  }

  // 10b. Latest report summary ("What happened in my latest report?")
  if (intent === 'latest_report') {
    const latestDoc = patientDocs.find(
      (d) =>
        d.type === 'Lab Report' ||
        d.type === 'Discharge Summary' ||
        d.type === 'Visit Note' ||
        d.type === 'Uploaded Report'
    );
    if (!latestDoc) {
      return {
        id: makeId(),
        sender: 'assistant',
        timestamp,
        relatedQuestion: question,
        insufficientEvidence: true,
        text: "I couldn't find this information in your available medical records.",
        missingInfo: ['No medical report document is currently available for this patient.'],
      };
    }

    const latestComparable =
      comparableReports.find(
        (r) => r.sourceId === latestDoc.id && r.kind !== 'Measurement Snapshot'
      ) ??
      [...comparableReports]
        .reverse()
        .find((r) => r.sourceId === latestDoc.id);

    const facts =
      latestComparable && latestComparable.metrics.length > 0
        ? latestComparable.metrics.map((m) => ({
            text: `${m.testName}: ${m.value}${m.unit ? ` ${m.unit}` : ''}${
              m.referenceRange ? ` (report range: ${m.referenceRange})` : ' (reference range not listed)'
            }${m.flag === 'High' || m.flag === 'Low' ? ` — ${m.flag === 'High' ? 'Above' : 'Below'} printed range` : ''}`,
            date: formatDateReadable(latestDoc.date),
            citation: makeDocCitation(latestDoc, latestDoc.fullText[0]?.pageOrTime ?? 'p.1', m.highlightSnippet),
          }))
        : latestDoc.fullText.map((sec) => ({
            text: `${sec.heading}: ${sec.content.slice(0, 220)}${sec.content.length > 220 ? '…' : ''}`,
            date: formatDateReadable(latestDoc.date),
            citation: makeDocCitation(latestDoc, sec.pageOrTime, sec.highlightTokens?.[0]),
          }));

    return {
      id: makeId(),
      sender: 'assistant',
      timestamp,
      relatedQuestion: question,
      text: `Your latest available report is "${latestDoc.title}" dated ${formatDateReadable(latestDoc.date)} (${latestDoc.facility}). Here is what is recorded in it:`,
      recordedFacts: facts,
      educationalNote:
        'These are exact recorded entries from that document — a qualified doctor should interpret what they mean for your care.',
      sources: [
        {
          title: latestDoc.title,
          date: formatDateReadable(latestDoc.date),
          detail: latestDoc.type,
          citation: makeDocCitation(latestDoc, latestDoc.fullText[0]?.pageOrTime ?? 'p.1'),
        },
      ],
    };
  }

  // 11. List previous reports
  if (intent === 'list_reports') {
    if (patientDocs.length === 0) {
      return {
        id: makeId(),
        sender: 'assistant',
        timestamp,
        relatedQuestion: question,
        insufficientEvidence: true,
        text: "I couldn't find this information in your available medical records.",
        missingInfo: ['No medical reports or documents are currently stored for this patient.'],
      };
    }

    return {
      id: makeId(),
      sender: 'assistant',
      timestamp,
      relatedQuestion: question,
      text: `Your latest recorded document is dated ${formatDateReadable(patientDocs[0].date)}. Here are the ${patientDocs.length} document(s) found for ${patient.name}:`,
      recordedFacts: patientDocs.map((d) => ({
        text: `${d.title} — ${d.type} (${d.facility})`,
        date: formatDateReadable(d.date),
        citation: makeDocCitation(d, d.fullText[0]?.pageOrTime ?? 'p.1'),
      })),
      sources: patientDocs.map((d) => ({
        title: d.title,
        date: formatDateReadable(d.date),
        detail: d.type,
        citation: makeDocCitation(d, d.fullText[0]?.pageOrTime ?? 'p.1'),
      })),
    };
  }

  // 12. Appointments / visits
  if (intent === 'appointments') {
    if (patientApts.length === 0 && patient.previousConsultations.length === 0) {
      return {
        id: makeId(),
        sender: 'assistant',
        timestamp,
        relatedQuestion: question,
        insufficientEvidence: true,
        text: "I couldn't find this information in your available medical records.",
        missingInfo: ['No appointments or previous consultations are recorded for this patient.'],
      };
    }

    const facts = [
      ...patientApts.map((a) => ({
        text: `${a.type} with ${a.clinician} — Status: ${a.status} (${a.reason})`,
        date: formatDateReadable(a.date),
      })),
      ...patient.previousConsultations.map((pc) => ({
        text: `Previous Consultation: ${pc.chiefComplaint} (${pc.clinician}, ${pc.department})`,
        date: formatDateReadable(pc.date),
        citation: {
          sourceId: pc.sourceId,
          label: pc.citationLabel,
          pageOrTime: 'p.1',
          highlightSnippet: pc.highlightSnippet,
        },
      })),
    ];

    return {
      id: makeId(),
      sender: 'assistant',
      timestamp,
      relatedQuestion: question,
      text: `Found ${patientApts.length} appointment record(s) and ${patient.previousConsultations.length} prior consultation summary(ies) for ${patient.name}:`,
      recordedFacts: facts,
      sources: patient.previousConsultations.map((pc) => ({
        title: `${pc.chiefComplaint} — ${pc.clinician}`,
        date: formatDateReadable(pc.date),
        citation: {
          sourceId: pc.sourceId,
          label: pc.citationLabel,
          pageOrTime: 'p.1',
          highlightSnippet: pc.highlightSnippet,
        },
      })),
    };
  }

  // 13. Allergies
  if (intent === 'allergies') {
    if (patient.allergies.length === 0) {
      return {
        id: makeId(),
        sender: 'assistant',
        timestamp,
        relatedQuestion: question,
        text: `No allergies are currently recorded in ${patient.name}’s available medical history.`,
        missingInfo: [
          'An empty allergy list does not guarantee there are no allergies — please confirm your full allergy history with your doctor.',
        ],
      };
    }
    return {
      id: makeId(),
      sender: 'assistant',
      timestamp,
      relatedQuestion: question,
      text: `Found ${patient.allergies.length} recorded allergy/sensitivity entry(ies) for ${patient.name}:`,
      recordedFacts: patient.allergies.map((a) => ({
        text: `${a.substance} (${a.severity} severity) — Recorded reaction: ${a.reaction}`,
        date: formatDateReadable(a.recordedDate),
        citation: a.sourceId
          ? {
              sourceId: a.sourceId,
              label: a.citationLabel,
              pageOrTime: 'p.1',
              highlightSnippet: a.highlightSnippet ?? a.substance,
            }
          : undefined,
      })),
      educationalNote:
        'Always mention known allergies and drug sensitivities before starting any new medicine, including over-the-counter pain relievers.',
      sources: patient.allergies
        .filter((a) => a.sourceId)
        .map((a) => ({
          title: `${a.substance} Allergy Entry`,
          date: formatDateReadable(a.recordedDate),
          citation: {
            sourceId: a.sourceId,
            label: a.citationLabel,
            pageOrTime: 'p.1',
            highlightSnippet: a.highlightSnippet ?? a.substance,
          },
        })),
    };
  }

  // 14. Chronological health history
  if (intent === 'chronological_history') {
    const timeline = buildUnifiedTimeline(bundle);
    if (timeline.length === 0) {
      return {
        id: makeId(),
        sender: 'assistant',
        timestamp,
        relatedQuestion: question,
        insufficientEvidence: true,
        text: "I couldn't find this information in your available medical records.",
      };
    }
    const ordered = [...timeline].reverse().slice(0, 8);
    return {
      id: makeId(),
      sender: 'assistant',
      timestamp,
      relatedQuestion: question,
      text: `Here is ${patient.name}’s earliest-to-latest recorded history (${timeline.length} total entries; showing ${ordered.length}). You can also filter the Interactive Health Timeline below by date and category.`,
      recordedFacts: ordered.map((e) => ({
        text: `[${e.category.toUpperCase()}] ${e.title} — ${e.detail}`,
        date: formatDateReadable(e.date),
        citation: e.citation,
      })),
    };
  }

  // 15. Topics to discuss with doctor
  if (intent === 'discuss_doctor') {
    const points: Array<{ text: string; date?: string; citation?: CitationRef }> = [];

    const openConflicts = patientConflicts.filter(
      (c) => c.status === 'Needs Doctor Verification'
    );
    openConflicts.forEach((c) => {
      points.push({
        text: `Verify documented discrepancy for ${c.medicationName}: "${c.sourceA.entryText}" vs "${c.sourceB.entryText}".`,
        citation: c.sourceB.citation,
      });
    });

    if (patient.allergies.length > 0) {
      points.push({
        text: `Re-confirm recorded allergies: ${patient.allergies.map((a) => a.substance).join(', ')}.`,
      });
    }

    if (soapNote && soapNote.status !== 'Approved' && soapNote.status !== 'Not Generated') {
      points.push({
        text: `A SOAP note draft (${soapNote.status}) is pending clinician review.`,
      });
    }

    if (sixMonthSummary.missingInformation.length > 0) {
      sixMonthSummary.missingInformation
        .filter((m) => !m.includes('do NOT mean'))
        .slice(0, 3)
        .forEach((m) => points.push({ text: `Clarify missing record: ${m}` }));
    }

    if (patient.medications.length > 0) {
      points.push({
        text: `Confirm your exact current medicine list and timings (${patient.medications.length} medication entry(ies) on file).`,
      });
    }

    return {
      id: makeId(),
      sender: 'assistant',
      timestamp,
      relatedQuestion: question,
      text: `Here are recorded topics from ${patient.name}’s file that may be useful to discuss with the doctor. TraceCare does not recommend treatments or dose changes.`,
      recordedFacts: points,
      educationalNote:
        'Bringing any outside paper prescriptions, lab printouts, or pill strips helps your doctor verify missing or conflicting records.',
    };
  }

  // 16. Medications & discrepancies
  if (intent === 'medications') {
    if (patient.medications.length === 0 && patientConflicts.length === 0) {
      return {
        id: makeId(),
        sender: 'assistant',
        timestamp,
        relatedQuestion: question,
        insufficientEvidence: true,
        text: "I couldn't find this information in your available medical records.",
        missingInfo: ['No medication entries are currently recorded for this patient.'],
      };
    }
    return {
      id: makeId(),
      sender: 'assistant',
      timestamp,
      relatedQuestion: question,
      text: `Here are the recorded medication entries for ${patient.name}. Please never start, stop, or change any dose without your doctor's approval.`,
      recordedFacts: [
        ...patient.medications.map((m) => ({
          text: `${m.name} ${m.dosage} — ${m.frequency} (${m.status})`,
          date: formatDateReadable(m.startedDate),
          citation: m.sourceId
            ? {
                sourceId: m.sourceId,
                label: m.citationLabel,
                pageOrTime: 'p.1',
                highlightSnippet: m.highlightSnippet ?? m.name,
              }
            : undefined,
        })),
        ...patientConflicts.map((c) => ({
          text: `Recorded discrepancy: ${c.medicationName} — ${c.summary} (Status: ${c.status})`,
          citation: c.sourceB.citation,
        })),
      ],
    };
  }

  // 17. Recorded vitals / labs history
  if (intent === 'vitals_history') {
    if (actualMeas.length === 0) {
      return {
        id: makeId(),
        sender: 'assistant',
        timestamp,
        relatedQuestion: question,
        insufficientEvidence: true,
        text: "I couldn't find this information in your available medical records.",
      };
    }
    const latest = actualMeas[actualMeas.length - 1];
    return {
      id: makeId(),
      sender: 'assistant',
      timestamp,
      relatedQuestion: question,
      text: `Found ${actualMeas.length} recorded measurement snapshot(s) for ${patient.name}. Latest recorded date: ${formatDateReadable(latest.date)}.`,
      recordedFacts: actualMeas.map((m) => ({
        text: `HbA1c: ${m.hba1c}% · Fasting Glucose: ${m.fastingGlucose} mg/dL · BP: ${m.systolicBp}/${m.diastolicBp} mmHg · Weight: ${m.weightKg} kg`,
        date: formatDateReadable(m.date),
      })),
      educationalNote:
        'Only your doctor can interpret how these measurements relate to your personal health targets. Projected/forecast values are excluded from your factual history.',
    };
  }

  // 18. Recorded conditions
  if (intent === 'conditions') {
    if (patient.primaryConditions.length === 0) {
      return {
        id: makeId(),
        sender: 'assistant',
        timestamp,
        relatedQuestion: question,
        insufficientEvidence: true,
        text: "I couldn't find this information in your available medical records.",
        missingInfo: ['No primary conditions are currently listed in this profile.'],
      };
    }
    return {
      id: makeId(),
      sender: 'assistant',
      timestamp,
      relatedQuestion: question,
      text: `Here are the primary conditions recorded in ${patient.name}’s TraceCare profile:`,
      recordedFacts: patient.primaryConditions.map((c) => ({
        text: c,
        citation: patient.summaryFacts[0]?.citation,
      })),
      educationalNote:
        'This list only repeats conditions already entered in the record. A doctor must confirm or update any diagnosis.',
    };
  }

  // 19. Unclear / vague input — politely ask to clarify
  if (intent === 'unclear') {
    return {
      id: makeId(),
      sender: 'assistant',
      timestamp,
      relatedQuestion: question,
      text: `I’m not quite sure what you’d like to check yet. Could you please tell me a bit more?`,
      educationalNote: `For example, you can ask about ${patient.name}’s previous medical reports, 6-month changes, blood test comparisons, appointments, allergies, medications, or what to discuss with your doctor.`,
    };
  }

  // 20. Unknown health question — honest refusal with helpful nudge
  return {
    id: makeId(),
    sender: 'assistant',
    timestamp,
    relatedQuestion: question,
    insufficientEvidence: true,
    text: "I couldn't find this information in your available medical records.",
    missingInfo: [
      `I couldn't match "${question}" to any documented entry in ${patient.name}’s authorized records.`,
      'Try phrasing it differently, or ask about previous reports, 6-month changes, report comparisons, appointments, allergies, medications, vitals, or topics to discuss with your doctor.',
    ],
  };
}

export { formatDateReadable, toTimestamp };
