import {
  AppointmentReport,
  AppointmentReportFactor,
  AppointmentUrgency,
  DoctorCategory,
  DoctorProfile,
  MedicationConflict,
  PatientRecord,
  ScannedMedicalReport,
  SourceDocument,
} from '../types';
import { categorizeWithGemini, triageWithGemini } from './apiClient';

export const DOCTOR_CATEGORIES: DoctorCategory[] = [
  'Allopathy',
  'Homeopathy',
  'Ayurvedic',
  'Naturopathy',
  'Physiotherapy',
];

export interface DoctorCategorizationResult {
  recommendedCategory: DoctorCategory;
  secondaryCategories: DoctorCategory[];
  rankedDoctors: Array<{
    doctor: DoctorProfile;
    score: number;
    matchReason: string;
  }>;
  detectedSymptoms: string[];
  reasoning: string;
  aiEngine: 'Gemini API' | 'Local Clinical Rules (Fallback)';
  aiModel?: string;
  fallbackNote?: string;
}

const CATEGORY_HINTS: Record<DoctorCategory, RegExp> = {
  Allopathy:
    /allopath|alopath|english medicine|modern medicine|mbbs|diabetes|sugar|bp|blood pressure|hypertension|insulin|metformin|chest pain|heart|cardiac|ecg|fever|infection|antibiotic|asthma|thyroid|anemia|blood test|एलोपैथी|शुगर|बुखार|छातीत|मधुमेह/i,
  Homeopathy:
    /homeopath|homoeopath|homeo|sweet pills|gentle medicine|migraine|sinus|eczema|skin rash|allergy|sneezing|hair fall|acne|pcos|insomnia|होम्योपैथी|होमिओपॅथी|एलर्जी/i,
  Ayurvedic:
    /ayurved|aurved|ayur|herbal|prakriti|panchakarma|dosha|vata|pitta|kapha|acidity|gas|bloating|constipation|digestion|indigestion|arthritis|joint pain|knee pain|immunity|detox|आयुर्वेद|आयुर्वेदिक|अपचन|सांधेदुखी/i,
  Naturopathy:
    /naturopath|yoga|pranayama|diet plan|nutrition|lifestyle|hydrotherapy|holistic|burnout|energy|weight loss|obesity|sleep coach/i,
  Physiotherapy:
    /physio|rehab|exercise therapy|back pain|lower back|neck pain|frozen shoulder|shoulder pain|sprain|strain|muscle|posture|sciatica|fracture|stiffness|कमर दर्द|पाठदुखी/i,
};

const RED_FLAG_RE =
  /chest pain|chest tightness|shortness of breath|breathless|breathing difficulty|unconscious|faint|seizure|stroke|slurred speech|severe bleeding|high fever|103|104|anaphylaxis|swelling face|swelling throat|numbness|confusion|blurred vision|vomiting blood|black stool|double dose|overdose|सीने में दर्द|सांस लेने में|छातीत दुखणे|चक्कर|बेशुद्ध/i;

function isValidCategory(val: string | undefined): val is DoctorCategory {
  return Boolean(val && DOCTOR_CATEGORIES.includes(val as DoctorCategory));
}

function nowTimeLabel(): string {
  const d = new Date();
  const hh = d.getHours();
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ampm = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${d.toISOString().slice(0, 10)} ${String(h12).padStart(2, '0')}:${mm} ${ampm}`;
}

function extractSimpleSymptoms(text: string): string[] {
  const dict = [
    'fever', 'cough', 'cold', 'headache', 'migraine', 'fatigue', 'tired', 'dizziness',
    'tingling', 'numbness', 'chest pain', 'chest tightness', 'breathlessness', 'asthma',
    'wheeze', 'acidity', 'gas', 'bloating', 'stomach pain', 'nausea', 'constipation',
    'joint pain', 'knee pain', 'back pain', 'neck pain', 'shoulder pain', 'skin rash',
    'itching', 'allergy', 'hair fall', 'insomnia', 'stress', 'anxiety', 'diabetes',
    'sugar', 'blood pressure', 'thyroid', 'weight', 'बुखार', 'खांसी', 'सिरदर्द', 'थकान',
    'झुनझुनी', 'चक्कर', 'थकवा', 'मुंग्या', 'ताप', 'डोकेदुखी',
  ];
  const q = text.toLowerCase();
  const hits = dict.filter((d) => q.includes(d));
  return hits.slice(0, 5);
}

export function categorizeDoctorsLocal(
  userInput: string,
  doctors: DoctorProfile[],
  fallbackNote?: string
): DoctorCategorizationResult {
  const q = userInput.trim().toLowerCase();
  const categoryScores: Record<DoctorCategory, number> = {
    Allopathy: 0,
    Homeopathy: 0,
    Ayurvedic: 0,
    Naturopathy: 0,
    Physiotherapy: 0,
  };

  for (const cat of DOCTOR_CATEGORIES) {
    if (CATEGORY_HINTS[cat].test(q)) categoryScores[cat] += 35;
  }

  // Strongly prioritize acute red flags toward Allopathy
  const hasRedFlag = RED_FLAG_RE.test(q);
  if (hasRedFlag) categoryScores.Allopathy += 40;

  const scoredDoctors = doctors.map((doctor) => {
    let score = categoryScores[doctor.category] ?? 0;
    const matchedKeywords: string[] = [];

    for (const kw of doctor.keywords) {
      if (kw && q.includes(kw.toLowerCase())) {
        score += 18;
        matchedKeywords.push(kw);
      }
    }
    if (q.includes(doctor.category.toLowerCase())) {
      score += 40;
    }
    if (q.includes('aurvedik') && doctor.category === 'Ayurvedic') {
      score += 40;
    }
    if (q.includes('alopath') && doctor.category === 'Allopathy') {
      score += 40;
    }
    if (q.includes(doctor.name.toLowerCase())) {
      score += 50;
    }

    const matchReason = matchedKeywords.length
      ? `Matches: ${matchedKeywords.slice(0, 3).join(', ')}`
      : score > 0
      ? `Recommended ${doctor.category} care`
      : doctor.specialization;

    return { doctor, score, matchReason };
  });

  scoredDoctors.sort((a, b) => b.score - a.score);

  const sortedCategories = [...DOCTOR_CATEGORIES].sort((a, b) => {
    const bestA = Math.max(0, ...scoredDoctors.filter((s) => s.doctor.category === a).map((s) => s.score));
    const bestB = Math.max(0, ...scoredDoctors.filter((s) => s.doctor.category === b).map((s) => s.score));
    return bestB - bestA;
  });

  const recommendedCategory: DoctorCategory =
    q.length === 0 ? 'Allopathy' : sortedCategories[0];
  const secondaryCategories = sortedCategories.slice(1, 3).filter((cat) =>
    scoredDoctors.some((s) => s.doctor.category === cat && s.score > 0)
  );

  const detectedSymptoms = extractSimpleSymptoms(userInput);

  const reasoning = hasRedFlag
    ? 'Acute or high-priority symptoms detected — routing first to Allopathy for prompt clinical evaluation.'
    : q.length === 0
    ? 'Describe your symptoms or preferred medicine system (Allopathy, Homeopathy, Ayurvedic, etc.) to get tailored matches.'
    : `Categorized under ${recommendedCategory} based on your description${
        detectedSymptoms.length ? ` (${detectedSymptoms.join(', ')})` : ''
      }. You can switch categories anytime below.`;

  return {
    recommendedCategory,
    secondaryCategories,
    rankedDoctors: scoredDoctors,
    detectedSymptoms,
    reasoning,
    aiEngine: 'Local Clinical Rules (Fallback)',
    fallbackNote,
  };
}

export async function categorizeDoctorsWithAI(
  userInput: string,
  language: string,
  doctors: DoctorProfile[]
): Promise<DoctorCategorizationResult> {
  const clean = userInput.trim();
  if (!clean) {
    return categorizeDoctorsLocal('', doctors);
  }

  const remote = await categorizeWithGemini({
    user_input: clean,
    language,
    doctors: doctors.map((d) => ({
      id: d.id,
      name: d.name,
      category: d.category,
      specialization: d.specialization,
      keywords: d.keywords,
    })),
  });

  if (remote?.used_gemini && remote.result) {
    const res = remote.result;
    const recCat: DoctorCategory = isValidCategory(res.recommended_category)
      ? res.recommended_category
      : 'Allopathy';
    const secCats = (res.secondary_categories || []).filter(isValidCategory);
    const idOrder = new Map<string, number>();
    (res.matched_doctor_ids || []).forEach((id, idx) => idOrder.set(id, idx));

    const ranked = [...doctors]
      .map((doctor) => {
        const idx = idOrder.get(doctor.id);
        const isRecCat = doctor.category === recCat;
        const score =
          idx !== undefined
            ? Math.max(40, 100 - idx * 12)
            : isRecCat
            ? 55
            : secCats.includes(doctor.category)
            ? 30
            : 10;
        const matchReason =
          idx === 0
            ? `Top Gemini AI match · ${doctor.category}`
            : idx !== undefined
            ? `Gemini AI match #${idx + 1} · ${doctor.category}`
            : isRecCat
            ? `${doctor.category} specialist`
            : doctor.specialization;
        return { doctor, score, matchReason };
      })
      .sort((a, b) => b.score - a.score);

    return {
      recommendedCategory: recCat,
      secondaryCategories: secCats,
      rankedDoctors: ranked,
      detectedSymptoms: res.detected_symptoms || [],
      reasoning: res.reasoning || `Recommended ${recCat} specialists for your concern.`,
      aiEngine: 'Gemini API',
      aiModel: remote.model,
    };
  }

  const note = remote?.reason || 'Backend offline or GEMINI_API_KEY not configured — using local routing rules.';
  return categorizeDoctorsLocal(clean, doctors, note);
}

export interface AnalyzeAppointmentInput {
  patient: PatientRecord;
  doctor: DoctorProfile;
  symptomDescription: string;
  duration: string;
  inputMethod: 'Voice (Live)' | 'Voice (Simulated)' | 'Text';
  conflicts: MedicationConflict[];
  documents: SourceDocument[];
  scannedReports: ScannedMedicalReport[];
  uploadedFileName?: string;
  uploadedFileExcerpt?: string;
}

function collectCitations(
  patient: PatientRecord,
  conflicts: MedicationConflict[],
  documents: SourceDocument[]
): AppointmentReportFactor[] {
  const factors: AppointmentReportFactor[] = [];

  const openConflicts = conflicts.filter(
    (c) => c.patientId === patient.id && c.status === 'Needs Doctor Verification'
  );
  for (const c of openConflicts.slice(0, 2)) {
    factors.push({
      label: 'Active Medication Conflict',
      detail: `${c.medicationName}: ${c.summary}`,
      citation: c.sourceA?.citation,
    });
  }

  if (patient.primaryConditions.length > 0) {
    const firstFact = patient.summaryFacts.find((f) => f.category === 'history' || f.category === 'overview');
    factors.push({
      label: 'Documented Condition(s)',
      detail: patient.primaryConditions.join(', '),
      citation: firstFact?.citation,
    });
  }

  if (patient.allergies.length > 0) {
    const a = patient.allergies[0];
    factors.push({
      label: 'Allergy Alert',
      detail: patient.allergies.map((al) => `${al.substance} (${al.severity})`).join(', '),
      citation: a.sourceId
        ? {
            sourceId: a.sourceId,
            label: a.citationLabel,
            pageOrTime: 'p.1',
            highlightSnippet: a.highlightSnippet ?? a.substance,
          }
        : undefined,
    });
  }

  const latestM = patient.measurements.filter((m) => !m.isForecast).slice(-1)[0];
  if (latestM) {
    factors.push({
      label: 'Latest Vitals Snapshot',
      detail: `HbA1c ${latestM.hba1c}%, Fasting Glucose ${latestM.fastingGlucose} mg/dL, BP ${latestM.systolicBp}/${latestM.diastolicBp} mmHg`,
    });
  }

  const recentDoc = documents.find((d) => d.patientId === patient.id);
  if (recentDoc && factors.length < 4) {
    factors.push({
      label: 'Recent Record',
      detail: `${recentDoc.title} (${recentDoc.date})`,
      citation: {
        sourceId: recentDoc.id,
        label: `[${recentDoc.type}, p.1]`,
        pageOrTime: 'p.1',
        highlightSnippet: recentDoc.fullText[0]?.highlightTokens?.[0] ?? recentDoc.title,
      },
    });
  }

  return factors;
}

export function analyzeAppointmentLocal(input: AnalyzeAppointmentInput): AppointmentReport {
  const { patient, doctor, symptomDescription, duration, inputMethod, conflicts, documents } = input;
  const q = symptomDescription.toLowerCase();
  const dur = (duration || 'Not specified').trim();
  const uploadedText = (input.uploadedFileExcerpt || '').toLowerCase();
  const combined = `${q} ${uploadedText}`;

  const openConflicts = conflicts.filter(
    (c) => c.patientId === patient.id && c.status === 'Needs Doctor Verification'
  );
  const severeAllergies = patient.allergies.filter((a) => a.severity === 'Severe');
  const latestM = patient.measurements.filter((m) => !m.isForecast).slice(-1)[0];

  const urgencyReasons: string[] = [];
  let isUrgent = false;

  if (RED_FLAG_RE.test(combined)) {
    isUrgent = true;
    urgencyReasons.push('Red-flag symptom language detected in patient description or uploaded note');
  }
  if (openConflicts.length > 0) {
    isUrgent = true;
    urgencyReasons.push(
      `${openConflicts.length} unresolved medication conflict(s) on file (${openConflicts
        .map((c) => c.medicationName)
        .join(', ')})`
    );
  }
  if (
    /pain|rash|swelling|hives|reaction|medicine|dose|tablet|antibiotic/.test(combined) &&
    severeAllergies.length > 0
  ) {
    isUrgent = true;
    urgencyReasons.push(`Patient has documented severe allergy (${severeAllergies.map((a) => a.substance).join(', ')})`);
  }
  if (latestM && (latestM.fastingGlucose >= 180 || latestM.systolicBp >= 150 || latestM.hba1c >= 8.5)) {
    isUrgent = true;
    urgencyReasons.push(
      `Elevated recent baseline reading (BP ${latestM.systolicBp}/${latestM.diastolicBp}, HbA1c ${latestM.hba1c}%)`
    );
  }
  if (/tingl|numb|burning feet|dizzy|lightheaded/.test(combined) && patient.primaryConditions.some((c) => /diabet/i.test(c))) {
    isUrgent = true;
    urgencyReasons.push('Neuropathic / dizziness symptoms reported in patient with Type 2 Diabetes');
  }

  if (!isUrgent) {
    urgencyReasons.push(`No acute red-flag symptoms flagged for "${dur}" duration`);
    urgencyReasons.push('Suitable for scheduled same-day evaluation and care plan review');
  }

  const treatmentNeeded: AppointmentUrgency = isUrgent ? 'Urgent' : 'Today';

  // Build grounded predicted cause
  let predictedCause = '';
  let causeConfidence: AppointmentReport['causeConfidence'] = 'Preliminary';

  const condStr = patient.primaryConditions.join(' and ');
  if (openConflicts.length > 0 && /tingl|fatigue|sugar|metformin|dose|glucose|dizzy|stomach|tightness|ibuprofen/.test(combined)) {
    predictedCause = `Likely related to ${condStr || 'ongoing chronic therapy'} compounded by the active ${openConflicts[0].medicationName} discrepancy (${openConflicts[0].summary}).`;
    causeConfidence = 'High';
  } else if (/tingl|numb|fatigue/.test(q) && /diabet/i.test(condStr)) {
    predictedCause = `Possible glycemic fluctuation or early diabetic neuropathy/metabolic fatigue linked to documented ${condStr}.`;
    causeConfidence = 'High';
  } else if (/cough|wheeze|breath|asthma/.test(q)) {
    predictedCause = `Airway irritation or seasonal flare-up; correlate with respiratory history (${condStr || 'no prior lung diagnosis recorded'}).`;
    causeConfidence = 'Moderate';
  } else if (/headache|dizzy|bp|pressure|lightheaded/.test(q)) {
    predictedCause = `Possible blood pressure variation, dehydration, or tension/migraine pattern given history of ${condStr || 'recent stress/travel'}.`;
    causeConfidence = 'Moderate';
  } else if (/acidity|gas|bloating|stomach|indigestion|constipation/.test(q)) {
    predictedCause = `Gastrointestinal sensitivity or medication-related gastric irritation; check timing against active prescriptions (${patient.medications.map((m) => m.name).slice(0, 3).join(', ') || 'none'}).`;
    causeConfidence = 'Moderate';
  } else if (/joint|knee|back|neck|shoulder|pain|stiffness/.test(q)) {
    predictedCause = `Musculoskeletal strain, inflammatory stiffness, or posture-related pain persisting for ${dur}. Check safe analgesic options against allergies.`;
    causeConfidence = 'Preliminary';
  } else if (condStr) {
    predictedCause = `Symptoms over ${dur} may represent progression or flare-up connected to documented ${condStr}; clinical exam required to distinguish from a new intercurrent issue.`;
    causeConfidence = 'Preliminary';
  } else {
    predictedCause = `New acute/subacute complaint reported over ${dur}; requires direct examination by ${doctor.name} (${doctor.category}).`;
    causeConfidence = 'Preliminary';
  }

  const factors = collectCitations(patient, conflicts, documents);
  if (input.uploadedFileName) {
    factors.unshift({
      label: 'Uploaded Previous Appointment Details',
      detail: `${input.uploadedFileName}${input.uploadedFileExcerpt ? ` — ${input.uploadedFileExcerpt.slice(0, 140)}…` : ''}`,
    });
  }

  const recommendedQuestions = [
    `Have these symptoms worsened steadily or come and gone over ${dur}?`,
    patient.medications.length
      ? `Have you skipped or changed doses of ${patient.medications.map((m) => m.name).slice(0, 2).join(' / ')} recently?`
      : 'Have you taken any over-the-counter or herbal remedies before today?',
    isUrgent
      ? 'Any sudden worsening, shortness of breath, fainting, or chest discomfort right now?'
      : 'What triggers seem to make the issue better or worse?',
  ];

  return {
    id: `rep-${Date.now()}`,
    generatedAt: nowTimeLabel(),
    aiEngine: 'Local Clinical Rules (Fallback)',
    symptomDescription: symptomDescription.trim(),
    inputMethod,
    duration: dur,
    uploadedFileName: input.uploadedFileName,
    uploadedFileExcerpt: input.uploadedFileExcerpt,
    predictedCause,
    causeConfidence,
    treatmentNeeded,
    urgencyReasons,
    matchedHistoryFactors: factors,
    recommendedQuestions,
    categoryMatched: doctor.category,
    clinicalSummaryNote: `${
      treatmentNeeded === 'Urgent' ? 'URGENT same-day priority' : 'Standard same-day'
    } ${doctor.category} visit for ${patient.name} (${dur} duration). Prepared from existing chart${
      input.uploadedFileName ? ' + uploaded previous appointment report' : ''
    }.`,
    aiDisclaimer:
      'AI-assisted pre-visit report grounded in recorded patient history. Final clinical diagnosis and prescription decisions must be made by the physician.',
  };
}

export async function analyzeAppointmentWithAI(
  input: AnalyzeAppointmentInput
): Promise<AppointmentReport> {
  const { patient, doctor, symptomDescription, duration, conflicts, documents, scannedReports } = input;
  const openConflicts = conflicts.filter(
    (c) => c.patientId === patient.id && c.status === 'Needs Doctor Verification'
  );
  const latestM = patient.measurements.filter((m) => !m.isForecast).slice(-1)[0];

  const payload = {
    patient_id: patient.id,
    patient_name: patient.name,
    age: patient.age,
    sex: patient.sex,
    conditions: patient.primaryConditions,
    allergies: patient.allergies.map((a) => `${a.substance} (${a.severity}: ${a.reaction})`),
    medications: patient.medications.map((m) => `${m.name} ${m.dosage} — ${m.frequency} [${m.status}]`),
    conflicts: openConflicts.map((c) => `${c.medicationName} (${c.severity}): ${c.summary}`),
    latest_vitals: latestM
      ? `HbA1c ${latestM.hba1c}%, Fasting Glucose ${latestM.fastingGlucose} mg/dL, BP ${latestM.systolicBp}/${latestM.diastolicBp} mmHg, Weight ${latestM.weightKg} kg`
      : undefined,
    previous_consultations: [
      ...patient.previousConsultations.map((c) => `${c.date} (${c.clinician}): ${c.chiefComplaint} — ${c.summary}`),
      ...scannedReports
        .filter((r) => r.patientId === patient.id)
        .slice(0, 2)
        .map((r) => `Scanned Report ${r.fileName}: ${r.summaryLines.join('; ')}`),
    ],
    symptom_description: symptomDescription.trim(),
    duration: duration.trim() || 'Not specified',
    doctor_category: doctor.category,
    doctor_name: doctor.name,
    uploaded_file_name: input.uploadedFileName,
    uploaded_file_excerpt: input.uploadedFileExcerpt,
  };

  const remote = await triageWithGemini(payload);

  if (remote?.used_gemini && remote.result) {
    const r = remote.result;
    const localCitations = collectCitations(patient, conflicts, documents);
    const mergedFactors: AppointmentReportFactor[] = (r.matched_history_factors || []).map((f) => {
      const matchingCit = localCitations.find(
        (lc) =>
          lc.label.toLowerCase().includes(f.label.toLowerCase().split(' ')[0]) ||
          (lc.citation && f.detail.toLowerCase().includes(lc.citation.highlightSnippet.toLowerCase().slice(0, 12)))
      );
      return {
        label: f.label,
        detail: f.detail,
        citation: matchingCit?.citation,
      };
    });

    return {
      id: `rep-${Date.now()}`,
      generatedAt: nowTimeLabel(),
      aiEngine: 'Gemini API',
      aiModel: remote.model,
      symptomDescription: symptomDescription.trim(),
      inputMethod: input.inputMethod,
      duration: duration.trim() || 'Not specified',
      uploadedFileName: input.uploadedFileName,
      uploadedFileExcerpt: input.uploadedFileExcerpt,
      predictedCause: r.predicted_cause,
      causeConfidence: r.cause_confidence,
      treatmentNeeded: r.treatment_needed,
      urgencyReasons: r.urgency_reasons,
      matchedHistoryFactors: mergedFactors.length ? mergedFactors : localCitations,
      recommendedQuestions: r.recommended_questions,
      categoryMatched: doctor.category,
      clinicalSummaryNote: r.clinical_summary_note,
      aiDisclaimer:
        'Generated by Gemini AI from recorded patient history. Final clinical diagnosis and prescription decisions must be made by the physician.',
    };
  }

  return analyzeAppointmentLocal(input);
}
