import {
  ClinicTranscriptEntry,
  ClinicVisitInsightReport,
  LanguageCode,
  PatientRecord,
} from '../types';
import { buildCareSheetHash } from './qrCode';
import { inferTranscriptTag } from './speech';

function cleanLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function uniqueStrings(items: string[], max = 12): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const val = cleanLine(raw);
    if (!val) continue;
    const key = val.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(val);
    if (out.length >= max) break;
  }
  return out;
}

export function buildClinicReportHash(
  report: Pick<
    ClinicVisitInsightReport,
    'id' | 'patientMrn' | 'visitDate' | 'status' | 'executiveSummary' | 'actionPlan' | 'reviewedBy'
  >
): string {
  const sig = [
    'TRACECARE_VISIT',
    report.id,
    report.patientMrn,
    report.visitDate,
    report.status,
    report.reviewedBy ?? 'PENDING',
    report.executiveSummary.slice(0, 120),
    report.actionPlan.join('|').slice(0, 120),
  ].join('|');
  return buildCareSheetHash(sig);
}

/**
 * Optional demo transcript helper used ONLY when the user explicitly clicks "Load Sample".
 * Never used inside generateClinicVisitInsights.
 */
export function buildSampleClinicTranscript(
  patient: PatientRecord,
  doctorName: string,
  lang: LanguageCode = 'en'
): ClinicTranscriptEntry[] {
  const nowId = Date.now();
  const primaryCond = patient.primaryConditions[0] ?? 'routine follow-up';
  const topMed = patient.medications[0];
  const topAllergy = patient.allergies[0];

  if (lang === 'hi') {
    return [
      {
        id: `cr-sample-${nowId}-1`,
        timestamp: '00:08',
        speaker: 'Doctor',
        speakerName: doctorName,
        language: 'hi',
        tag: 'Symptom',
        text: `नमस्ते ${patient.name}, रिकॉर्डिंग की सहमति प्राप्त हो गई है। ${primaryCond} के संदर्भ में पिछली विज़िट के बाद से आप कैसा महसूस कर रहे हैं?`,
      },
      {
        id: `cr-sample-${nowId}-2`,
        timestamp: '00:34',
        speaker: 'Patient',
        speakerName: patient.name,
        language: 'hi',
        tag: 'Symptom',
        text: 'पिछले एक सप्ताह से सुबह हल्की थकान और कभी-कभी पैरों में हल्की झुनझुनी महसूस हो रही है। नींद सामान्य है।',
      },
      {
        id: `cr-sample-${nowId}-3`,
        timestamp: '01:05',
        speaker: 'Patient',
        speakerName: patient.name,
        language: 'hi',
        tag: 'Medication',
        text: topMed
          ? `मैं ${topMed.name} (${topMed.dosage}) ले रहा हूँ, लेकिन मुझे इसकी सही खुराक और खाने के समय को लेकर पुष्टि चाहिए।`
          : 'मैं अपनी वर्तमान दवाइयाँ नियमित ले रहा हूँ, लेकिन सही समय की पुष्टि चाहता हूँ।',
      },
      {
        id: `cr-sample-${nowId}-4`,
        timestamp: '02:02',
        speaker: 'Doctor',
        speakerName: doctorName,
        language: 'hi',
        tag: 'Plan',
        text: 'अगले कदम: रोज़ 30 मिनट हल्की सैर, संतुलित आहार, और 2 सप्ताह में फॉलो-अप जांच कराएँ।',
      },
    ];
  }

  if (lang === 'mr') {
    return [
      {
        id: `cr-sample-${nowId}-1`,
        timestamp: '00:08',
        speaker: 'Doctor',
        speakerName: doctorName,
        language: 'mr',
        tag: 'Symptom',
        text: `नमस्कार ${patient.name}, रेकॉर्डिंगची संमती नोंदवली आहे. ${primaryCond} संदर्भात मागील भेटीनंतर तुम्हाला कसे वाटत आहे?`,
      },
      {
        id: `cr-sample-${nowId}-2`,
        timestamp: '00:36',
        speaker: 'Patient',
        speakerName: patient.name,
        language: 'mr',
        tag: 'Symptom',
        text: 'गेल्या आठवड्यापासून सकाळी थोडा थकवा जाणवतो आणि रात्री पायाच्या बोटांना हलक्या मुंग्या येतात.',
      },
      {
        id: `cr-sample-${nowId}-3`,
        timestamp: '01:12',
        speaker: 'Patient',
        speakerName: patient.name,
        language: 'mr',
        tag: 'Medication',
        text: topMed
          ? `मी ${topMed.name} ${topMed.dosage} घेत आहे, पण डोस आणि जेवणानंतरची वेळ याबाबत खात्री करायची आहे.`
          : 'मी सध्याची औषधे वेळेवर घेत आहे, पण वेळापत्रकाची खात्री करायची आहे.',
      },
      {
        id: `cr-sample-${nowId}-4`,
        timestamp: '02:10',
        speaker: 'Doctor',
        speakerName: doctorName,
        language: 'mr',
        tag: 'Plan',
        text: 'पुढील योजना: दररोज 30 मिनिटे चालणे, पाणी भरपूर पिणे आणि 2 आठवड्यांनंतर तपासणीसाठी पुन्हा येणे.',
      },
    ];
  }

  return [
    {
      id: `cr-sample-${nowId}-1`,
      timestamp: '00:08',
      speaker: 'Doctor',
      speakerName: doctorName,
      language: 'en',
      tag: 'Symptom',
      text: `Good morning ${patient.name}. Recording consent is confirmed. How have you been feeling since your last visit?`,
    },
    {
      id: `cr-sample-${nowId}-2`,
      timestamp: '00:34',
      speaker: 'Patient',
      speakerName: patient.name,
      language: 'en',
      tag: 'Symptom',
      text: 'I have had mild fatigue in the mornings and occasional tingling in my toes at night for the past 5 days. No fever.',
    },
    {
      id: `cr-sample-${nowId}-3`,
      timestamp: '01:18',
      speaker: 'Patient',
      speakerName: patient.name,
      language: 'en',
      tag: 'Medication',
      text: topMed
        ? `I take ${topMed.name} ${topMed.dosage} and wanted to confirm the right timing with meals.`
        : 'I want to confirm the exact timing of my prescribed tablets with meals.',
    },
    ...(topAllergy
      ? [
          {
            id: `cr-sample-${nowId}-4`,
            timestamp: '01:48',
            speaker: 'Doctor' as const,
            speakerName: doctorName,
            language: 'en' as const,
            tag: 'Allergy' as const,
            text: `Noted that you mentioned an allergy to ${topAllergy.substance}. We will avoid that medication.`,
          },
        ]
      : []),
    {
      id: `cr-sample-${nowId}-5`,
      timestamp: '02:30',
      speaker: 'Doctor',
      speakerName: doctorName,
      language: 'en',
      tag: 'Plan',
      text: 'Please walk for 30 minutes daily, stay well hydrated, get a follow-up blood test next week, and return in 2 weeks for review.',
    },
  ];
}

export interface GenerateInsightsInput {
  patientId: string;
  patientName: string;
  patientMrn: string;
  transcript: ClinicTranscriptEntry[];
  durationLabel: string;
  language: LanguageCode;
  recordingSource: ClinicVisitInsightReport['recordingSource'];
  consentConfirmed: boolean;
  audioPurged: boolean;
  visitDate: string;
}

const SYMPTOM_REGEX =
  /\b(fatigue|tired|tiredness|tingl\w*|numb\w*|pain|ache|headache|fever|cough|cold|sore throat|dizzy|dizziness|nausea|vomit\w*|rash|itch\w*|swelling|breathless\w*|shortness of breath|weakness|weak|chest pain|stomach|acidity|backache|joint|sleep|insomnia|anxiety|stress|bleeding|burn\w*)\b|थकान|झुनझुनी|मुंग्या|थकवा|चक्कर|सिरदर्द|डोकेदुखी|ताप|बुखार|खांसी|खोकला|दर्द|दुखणे|सुजन/i;

const MEDICATION_REGEX =
  /\b(\d+\s*(?:mg|mcg|ml|g|iu|units?)|tablet|tablets|tab\.?|capsule|cap\.?|syrup|pill|pills|dose|dosage|medicine|medication|meds|prescription|prescribe|rx|drop|drops|cream|ointment|inhaler|insulin|injection|antibiotic|painkiller|twice daily|once daily|after meals?|before meals?|morning|night|empty stomach|\w*(?:formin|sartan|statin|pril|olol|cillin|mycin|prazole|gliptin|dipine|profen|mol))\b|गोली|दवा|दवाई|औषध|डोस|खुराक|जेवणानंतर|खाने के बाद/i;

const SAFETY_ALLERGY_REGEX =
  /\b(allerg\w*|conflict\w*|discrepanc\w*|confus\w*|mismatch|wrong dose|double dose|overdose|avoid|side effect\w*|adverse|reaction|rash|hives|swelling|anaphylaxis|stop taking|do not take|don't take|caution|warning|urgent|emergency|red flag)\b|एलर्जी|खाज|सावधान|धोका|बदल|द्विधा|रिएक्शन|सुरक्षा/i;

const ACTION_PLAN_REGEX =
  /\b(order|schedule|book|follow[- ]?up|review|return|come back|visit again|recheck|continue|start|stop|switch|change|reduce|increase|adjust|monitor|track|check|confirm|verify|consult|refer|advised?|recommend\w*|plan|take|avoid|rest|send)\b|पुढील|फॉलो|तपासणी|जांच|सल्ला|सलाह|घ्या|लेना|यावे|आना|बंद|सुरू/i;

const TEST_REGEX =
  /\b(hba1c|glucose|sugar test|blood test|blood work|blood count|cbc|lipid|cholesterol|b12|vitamin|thyroid|tsh|creatinine|kidney|liver|lft|rft|urine|ecg|ekg|echo|x-?ray|mri|ct scan|ultrasound|scan|biopsy|lab|labs|panel|culture|report|bp check)\b|जांच|तपासणी|चाचणी|रिपोर्ट|रक्त/i;

const LIFESTYLE_REGEX =
  /\b(walk\w*|exercise|yoga|diet|food|meal\w*|sugar|salt|oil|sodium|protein|fiber|fruit\w*|vegetable\w*|water|hydrat\w*|sleep|rest|stress|smok\w*|alcohol|weight|stretch\w*|physio\w*|steam|gargle|sunlight)\b|सैर|आहार|पाणी|चालणे|पानी|व्यायाम|झोप|नींद|वजन|तेल|मीठ|नमक/i;

function stripLeadingGreeting(text: string): string {
  return cleanLine(text);
}

/**
 * Generates insights STRICTLY from the recorded transcript entries.
 * Does NOT pull any allergies, medications, vitals, conditions, conflicts,
 * or dates from patient chart / seed / dummy data.
 */
export function generateClinicVisitInsights(
  input: GenerateInsightsInput
): Omit<ClinicVisitInsightReport, 'id'> {
  const {
    patientId,
    patientName,
    patientMrn,
    transcript,
    durationLabel,
    language,
    recordingSource,
    consentConfirmed,
    audioPurged,
    visitDate,
  } = input;

  const symptoms: string[] = [];
  const medications: string[] = [];
  const safetyAlerts: string[] = [];
  const actionPlan: string[] = [];
  const followUpTests: string[] = [];
  const lifestyleGuidance: string[] = [];

  for (const turn of transcript) {
    const raw = stripLeadingGreeting(turn.text);
    if (!raw) continue;
    const tag = turn.tag ?? inferTranscriptTag(raw);
    const stamp = `[${turn.timestamp}]`;

    // Skip trivial pure greetings when extracting clinical bullets
    const isGreetingOnly =
      /^(hello|hi|hey|good morning|good afternoon|good evening|namaste|namaskar|thanks|thank you|okay|ok|yes|no|sure|alright)[.!,\s]*$/i.test(
        raw
      );
    if (isGreetingOnly) continue;

    if (tag === 'Symptom' || SYMPTOM_REGEX.test(raw)) {
      // Prefer patient symptom reports, or doctor restating a symptom
      if (turn.speaker === 'Patient' || SYMPTOM_REGEX.test(raw)) {
        symptoms.push(`${stamp} ${turn.speaker}: ${raw}`);
      }
    }

    if (tag === 'Medication' || MEDICATION_REGEX.test(raw)) {
      medications.push(`${stamp} ${turn.speaker}: ${raw}`);
    }

    if (tag === 'Safety' || tag === 'Allergy' || SAFETY_ALLERGY_REGEX.test(raw)) {
      safetyAlerts.push(`${stamp} ${turn.speaker}: ${raw}`);
    }

    if (turn.speaker === 'Doctor' && (tag === 'Plan' || ACTION_PLAN_REGEX.test(raw))) {
      actionPlan.push(`${stamp} ${raw}`);
    }

    if (TEST_REGEX.test(raw)) {
      followUpTests.push(`${stamp} ${turn.speaker}: ${raw}`);
    }

    if (LIFESTYLE_REGEX.test(raw)) {
      lifestyleGuidance.push(`${stamp} ${turn.speaker}: ${raw}`);
    }
  }

  const cleanSymptoms = uniqueStrings(symptoms);
  const cleanMeds = uniqueStrings(medications);
  const cleanSafety = uniqueStrings(safetyAlerts);
  const cleanPlan = uniqueStrings(actionPlan);
  const cleanTests = uniqueStrings(followUpTests);
  const cleanLifestyle = uniqueStrings(lifestyleGuidance);

  const doctorTurns = transcript.filter((t) => t.speaker === 'Doctor').length;
  const patientTurns = transcript.filter((t) => t.speaker === 'Patient').length;

  // Concise executive summary strictly summarizing what was actually captured
  const summaryParts: string[] = [
    `Recorded ${transcript.length} turn(s) (${durationLabel}: ${doctorTurns} Doctor, ${patientTurns} Patient).`,
  ];
  if (cleanSymptoms.length > 0) {
    summaryParts.push(`${cleanSymptoms.length} symptom/concern note(s) mentioned.`);
  }
  if (cleanMeds.length > 0) {
    summaryParts.push(`${cleanMeds.length} medication/dose mention(s) captured.`);
  }
  if (cleanSafety.length > 0) {
    summaryParts.push(`${cleanSafety.length} allergy/safety point(s) flagged from the conversation.`);
  }
  if (cleanPlan.length > 0) {
    summaryParts.push(`${cleanPlan.length} action plan point(s) stated by the doctor.`);
  }
  if (cleanTests.length > 0) {
    summaryParts.push(`${cleanTests.length} test/monitoring mention(s) noted.`);
  }
  if (cleanLifestyle.length > 0) {
    summaryParts.push(`${cleanLifestyle.length} lifestyle/home-care point(s) discussed.`);
  }
  if (
    cleanSymptoms.length === 0 &&
    cleanMeds.length === 0 &&
    cleanSafety.length === 0 &&
    cleanPlan.length === 0 &&
    cleanTests.length === 0 &&
    cleanLifestyle.length === 0
  ) {
    summaryParts.push(
      'No specific clinical categories were automatically detected. Review the recorded lines and add details below if needed.'
    );
  }
  const executiveSummary = summaryParts.join(' ');

  // Patient-friendly summary strictly built from recorded statements
  const patientSummaryParts: string[] = [`Summary from your clinic conversation on ${visitDate}:`];
  if (cleanSymptoms.length > 0) {
    patientSummaryParts.push(
      `What you shared: ${cleanSymptoms
        .slice(0, 2)
        .map((s) => s.replace(/^\[\d{2}:\d{2}\]\s*(Doctor|Patient):\s*/i, ''))
        .join(' ')}`
    );
  }
  if (cleanPlan.length > 0) {
    patientSummaryParts.push(
      `Next steps discussed: ${cleanPlan
        .slice(0, 2)
        .map((s) => s.replace(/^\[\d{2}:\d{2}\]\s*/i, ''))
        .join(' ')}`
    );
  }
  if (cleanLifestyle.length > 0 && cleanPlan.length === 0) {
    patientSummaryParts.push(
      `Care advice discussed: ${cleanLifestyle
        .slice(0, 2)
        .map((s) => s.replace(/^\[\d{2}:\d{2}\]\s*(Doctor|Patient):\s*/i, ''))
        .join(' ')}`
    );
  }
  if (cleanSymptoms.length === 0 && cleanPlan.length === 0 && cleanLifestyle.length === 0) {
    const firstTurn = transcript.find((t) => cleanLine(t.text).length > 0);
    if (firstTurn) {
      patientSummaryParts.push(`"${cleanLine(firstTurn.text)}"`);
    }
  }
  const patientFriendlySummary = patientSummaryParts.join(' ');

  // List only categories NOT mentioned in the recording (no dummy data references)
  const missingInfo: string[] = [];
  if (cleanSymptoms.length === 0) missingInfo.push('No symptoms were mentioned in the recording.');
  if (cleanMeds.length === 0) missingInfo.push('No medications or doses were mentioned in the recording.');
  if (cleanSafety.length === 0) missingInfo.push('No allergies or safety warnings were mentioned in the recording.');
  if (cleanPlan.length === 0) missingInfo.push('No clear doctor action plan was stated in the recording.');
  if (cleanTests.length === 0) missingInfo.push('No lab or diagnostic tests were mentioned in the recording.');
  if (cleanLifestyle.length === 0) missingInfo.push('No home-care or lifestyle advice was mentioned in the recording.');

  const now = new Date();
  const hh = now.getHours();
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ampm = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  const recordedAt = `${visitDate} ${String(h12).padStart(2, '0')}:${mm} ${ampm}`;

  return {
    patientId,
    patientName,
    patientMrn,
    visitDate,
    recordedAt,
    durationLabel,
    language,
    recordingSource,
    consentConfirmed,
    audioPurged,
    title: `Clinic Visit Summary (${visitDate})`,
    executiveSummary,
    symptomsAndConcerns: cleanSymptoms,
    medicationsDiscussed: cleanMeds,
    safetyAndAllergyAlerts: cleanSafety,
    actionPlan: cleanPlan,
    followUpTests: cleanTests,
    lifestyleGuidance: cleanLifestyle,
    missingInfoToVerify: missingInfo,
    patientFriendlySummary,
    doctorNotes: '',
    transcript,
    status: 'Pending Doctor Review',
  };
}
