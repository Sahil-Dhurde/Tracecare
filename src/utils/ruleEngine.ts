/**
 * Deterministic SQL-style Medication Safety & Allergy Rule Engine.
 * Simulates server-side SQL dose-conflict & cross-allergy checks against a patient's
 * structured record (never recommends automatic dosing — flags for MD verification only).
 */
import { MedicationConflict, PatientRecord } from '../types';

export interface RuleCheckFinding {
  ruleId: string;
  ruleName: string;
  sqlPreview: string;
  severity: 'High' | 'Moderate' | 'Info';
  status: 'FLAGGED' | 'PASS';
  detail: string;
}

const ALLERGY_CLASS_MAP: Array<{ allergyKey: string; drugs: string[]; label: string }> = [
  { allergyKey: 'penicillin', drugs: ['amoxicillin', 'ampicillin', 'augmentin', 'piperacillin', 'penicillin'], label: 'Beta-Lactam / Penicillin Cross-Reactivity' },
  { allergyKey: 'sulfa', drugs: ['sulfamethoxazole', 'cotrimoxazole', 'sulfasalazine', 'sulfa'], label: 'Sulfonamide Class Alert' },
  { allergyKey: 'sulfonamides', drugs: ['sulfamethoxazole', 'cotrimoxazole', 'sulfasalazine', 'sulfa'], label: 'Sulfonamide Class Alert' },
  { allergyKey: 'ibuprofen', drugs: ['ibuprofen', 'diclofenac', 'naproxen', 'ketorolac', 'nsaid'], label: 'NSAID Gastric Sensitivity Alert' },
  { allergyKey: 'nsaid', drugs: ['ibuprofen', 'diclofenac', 'naproxen', 'ketorolac', 'nsaid'], label: 'NSAID Gastric Sensitivity Alert' },
  { allergyKey: 'aspirin', drugs: ['aspirin', 'ecosprin', 'ibuprofen'], label: 'Salicylate / Antiplatelet Caution' },
];

export function evaluateSqlSafetyRules(
  patient: PatientRecord,
  existingConflicts: MedicationConflict[],
  extraMeds: Array<{ name: string; dosage: string }> = []
): RuleCheckFinding[] {
  const findings: RuleCheckFinding[] = [];
  const allMeds = [
    ...patient.medications.map((m) => ({ name: m.name, dosage: m.dosage, status: m.status })),
    ...extraMeds.map((m) => ({ name: m.name, dosage: m.dosage, status: 'OCR Candidate' })),
  ];

  // Rule 1: Cross-Document Dose Discrepancies
  const openDocConflicts = existingConflicts.filter(
    (c) => c.patientId === patient.id && c.status === 'Needs Doctor Verification'
  );
  findings.push({
    ruleId: 'SQL-R01',
    ruleName: 'Cross-Document Dose Discrepancy',
    sqlPreview: `SELECT med_name, strength FROM rx_docs WHERE patient_id='${patient.mrn}' GROUP BY med_name HAVING COUNT(DISTINCT strength) > 1`,
    severity: openDocConflicts.length > 0 ? 'High' : 'Info',
    status: openDocConflicts.length > 0 ? 'FLAGGED' : 'PASS',
    detail:
      openDocConflicts.length > 0
        ? `${openDocConflicts.length} unresolved strength mismatch(es): ${openDocConflicts.map((c) => c.medicationName).join(', ')}. Physician review required.`
        : 'All active prescriptions show consistent strengths across indexed documents.',
  });

  // Rule 2: Allergy ↔ Active / OCR Medication Cross-Check
  const allergyHits: string[] = [];
  for (const alg of patient.allergies) {
    const sub = alg.substance.toLowerCase();
    for (const rule of ALLERGY_CLASS_MAP) {
      if (!sub.includes(rule.allergyKey)) continue;
      for (const med of allMeds) {
        const mLow = med.name.toLowerCase();
        if (rule.drugs.some((d) => mLow.includes(d))) {
          allergyHits.push(`${med.name} (${med.status}) vs ${alg.substance} allergy`);
        }
      }
    }
  }
  findings.push({
    ruleId: 'SQL-R02',
    ruleName: 'Allergy Cross-Reactivity Guard',
    sqlPreview: `SELECT m.name, a.substance FROM meds m JOIN allergies a ON class_match(m.name, a.substance) WHERE m.patient_id='${patient.mrn}'`,
    severity: allergyHits.length > 0 ? 'High' : 'Info',
    status: allergyHits.length > 0 ? 'FLAGGED' : 'PASS',
    detail:
      allergyHits.length > 0
        ? `Potential allergy conflict detected: ${Array.from(new Set(allergyHits)).join('; ')}. Do not dispense without MD override.`
        : 'No allergy class collisions detected across current or scanned medications.',
  });

  // Rule 3: Duplicate Active Ingredient Check
  const counts = new Map<string, number>();
  for (const m of allMeds) {
    const key = m.name.toLowerCase().trim();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const dupes = Array.from(counts.entries())
    .filter(([, n]) => n > 1)
    .map(([name]) => name);
  findings.push({
    ruleId: 'SQL-R03',
    ruleName: 'Duplicate Therapy Detection',
    sqlPreview: `SELECT LOWER(name), COUNT(*) FROM active_meds WHERE patient_id='${patient.mrn}' GROUP BY 1 HAVING COUNT(*) > 1`,
    severity: dupes.length > 0 ? 'Moderate' : 'Info',
    status: dupes.length > 0 ? 'FLAGGED' : 'PASS',
    detail:
      dupes.length > 0
        ? `Multiple entries found for: ${dupes.join(', ')}. Verify single intended dose.`
        : 'Zero duplicate therapy entries found in active medication list.',
  });

  // Rule 4: Antiplatelet + NSAID Interaction Check
  const hasAspirin = allMeds.some((m) => m.name.toLowerCase().includes('aspirin'));
  const hasNsaid = allMeds.some((m) => /ibuprofen|diclofenac|naproxen/.test(m.name.toLowerCase()));
  findings.push({
    ruleId: 'SQL-R04',
    ruleName: 'GI Bleed / NSAID + Antiplatelet Rule',
    sqlPreview: `SELECT * FROM interactions WHERE pair=('aspirin','nsaid') AND patient_id='${patient.mrn}'`,
    severity: hasAspirin && hasNsaid ? 'High' : 'Info',
    status: hasAspirin && hasNsaid ? 'FLAGGED' : 'PASS',
    detail:
      hasAspirin && hasNsaid
        ? 'Concurrent Aspirin + NSAID detected — elevated gastric bleeding risk. Confirm clinically.'
        : 'No Aspirin + NSAID interaction active in current regimen.',
  });

  return findings;
}
