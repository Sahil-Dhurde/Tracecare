import {
  Appointment,
  FollowUpReminder,
  MedicationConflict,
  PatientRecord,
  SoapNote,
} from '../types';
import { calculateRefillEstimate } from './adherence';

export type UrgencyLevel = 'Critical' | 'High' | 'Standard' | 'Routine';

export interface UrgencyAssessment {
  score: number;
  level: UrgencyLevel;
  tone: 'rose' | 'amber' | 'teal' | 'green';
  reasons: string[];
}

export function computePatientUrgency(
  patient: PatientRecord | undefined,
  conflicts: MedicationConflict[],
  reminders: FollowUpReminder[],
  soapNotes: Record<string, SoapNote>,
  appointment?: Appointment
): UrgencyAssessment {
  if (!patient) {
    return { score: 15, level: 'Routine', tone: 'green', reasons: ['Scheduled visit'] };
  }

  let score = 0;
  const reasons: string[] = [];

  // 1. Unresolved medication safety conflicts
  const openConflicts = conflicts.filter(
    (c) => c.patientId === patient.id && c.status === 'Needs Doctor Verification'
  );
  if (openConflicts.length > 0) {
    score += Math.min(52, openConflicts.length * 36);
    reasons.push(
      `${openConflicts.length} unresolved conflict${openConflicts.length > 1 ? 's' : ''}`
    );
  }

  // 2. Missed / skipped doses & snoozed doses
  const skippedCount = patient.adherenceChecklist.filter((d) => d.status === 'Skipped').length;
  const snoozedCount = patient.adherenceChecklist.filter((d) => d.status === 'Snoozed').length;
  if (skippedCount > 0) {
    score += Math.min(24, skippedCount * 14);
    reasons.push(`${skippedCount} missed dose${skippedCount > 1 ? 's' : ''}`);
  } else if (snoozedCount > 0) {
    score += 7;
    reasons.push(`${snoozedCount} snoozed dose${snoozedCount > 1 ? 's' : ''}`);
  }

  // 3. Low pill stock / critical run-out <= 3 days
  const criticalStock = patient.adherenceChecklist.some(
    (d) => typeof d.pillsRemaining === 'number' && calculateRefillEstimate(d).daysRemaining <= 3
  );
  if (criticalStock) {
    score += 12;
    reasons.push('Low med stock (≤3d)');
  }

  // 4. Overdue / pending lab or follow-up reminders
  const pendingLabs = reminders.filter(
    (r) =>
      r.patientId === patient.id &&
      r.category === 'Laboratory Test' &&
      r.deliveryStatus !== 'Delivered (Simulated)'
  );
  const pendingOther = reminders.filter(
    (r) =>
      r.patientId === patient.id &&
      r.category !== 'Laboratory Test' &&
      !r.patientConfirmed &&
      r.deliveryStatus !== 'Delivered (Simulated)'
  );
  if (pendingLabs.length > 0) {
    score += Math.min(18, pendingLabs.length * 10);
    reasons.push(`${pendingLabs.length} overdue lab${pendingLabs.length > 1 ? 's' : ''}`);
  } else if (pendingOther.length > 0) {
    score += 6;
    reasons.push('Unconfirmed follow-up');
  }

  // 5. Pending SOAP note sign-off
  const noteStatus = soapNotes[patient.id]?.status;
  if (noteStatus === 'Pending Review' || noteStatus === 'Draft') {
    score += 8;
    reasons.push('SOAP pending sign-off');
  }

  // 6. Baseline clinical risk level
  if (patient.riskLevel === 'Elevated') {
    score += 14;
    reasons.push('Elevated clinical risk');
  } else if (patient.riskLevel === 'Moderate') {
    score += 6;
  }

  // 7. Severe allergies
  if (patient.allergies.some((a) => a.severity === 'Severe')) {
    score += 4;
  }

  if (appointment?.status === 'Completed') {
    score = Math.max(5, Math.round(score * 0.35));
    reasons.unshift('Visit completed');
  }

  const finalScore = Math.min(100, Math.max(5, score));

  if (reasons.length === 0) {
    reasons.push('Routine preventive check');
  }

  let level: UrgencyLevel = 'Routine';
  let tone: UrgencyAssessment['tone'] = 'green';
  if (finalScore >= 70) {
    level = 'Critical';
    tone = 'rose';
  } else if (finalScore >= 45) {
    level = 'High';
    tone = 'amber';
  } else if (finalScore >= 25) {
    level = 'Standard';
    tone = 'teal';
  }

  return { score: finalScore, level, tone, reasons: reasons.slice(0, 3) };
}
