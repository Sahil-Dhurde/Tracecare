export type UserRole = 'doctor' | 'patient' | 'admin';

export type LanguageCode = 'en' | 'hi' | 'mr';

export interface UserProfile {
  id: string;
  name: string;
  role: UserRole;
  title: string;
  email: string;
  department: string;
  avatarInitials: string;
  status: 'Active' | 'Inactive';
}

export interface Allergy {
  id: string;
  substance: string;
  reaction: string;
  severity: 'Severe' | 'Moderate' | 'Mild';
  recordedDate: string;
  sourceId: string;
  citationLabel: string;
  highlightSnippet?: string;
}

export type DoseTimeOfDay = 'Morning' | 'Afternoon' | 'Evening' | 'Night';
export type MealTiming = 'Before Meal' | 'After Meal' | 'With Food' | 'Empty Stomach';

export interface MedicationDoseSlot {
  timeOfDay: DoseTimeOfDay;
  exactTime: string;
}

export interface Medication {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  route: string;
  status: 'Active' | 'Conflict' | 'Verified' | 'Discontinued';
  startedDate: string;
  endDate?: string;
  prescriber: string;
  sourceId: string;
  citationLabel: string;
  highlightSnippet?: string;
  adherenceTakenToday?: boolean;
  doseSlots?: MedicationDoseSlot[];
  dosesPerDay?: number;
  mealTiming?: MealTiming;
  instructions?: string;
  appointmentId?: string;
}

export interface SourceDocument {
  id: string;
  patientId: string;
  title: string;
  type: 'Visit Note' | 'Lab Report' | 'Discharge Summary' | 'Prescription' | 'Transcript' | 'Uploaded Report';
  date: string;
  author: string;
  facility: string;
  pages: number;
  verified: boolean;
  fullText: Array<{
    pageOrTime: string;
    heading: string;
    content: string;
    highlightTokens?: string[];
  }>;
}

export interface CitationRef {
  sourceId: string;
  label: string;
  pageOrTime: string;
  highlightSnippet: string;
}

export interface ClinicalFactItem {
  id: string;
  category: 'overview' | 'history' | 'change' | 'medication' | 'followup';
  label?: string;
  text: string;
  trend?: 'improved' | 'worsened' | 'stable' | 'new';
  previousValue?: string;
  currentValue?: string;
  citation: CitationRef;
}

export interface TimelineEvent {
  id: string;
  patientId: string;
  date: string;
  time: string;
  type: 'visit' | 'lab' | 'prescription' | 'upload' | 'alert' | 'reminder' | 'intake';
  title: string;
  summary: string;
  actor: string;
  sourceId?: string;
  citationLabel?: string;
  highlightSnippet?: string;
}

export interface PreviousConsultation {
  id: string;
  patientId: string;
  date: string;
  clinician: string;
  department: string;
  chiefComplaint: string;
  summary: string;
  sourceId: string;
  citationLabel: string;
  highlightSnippet: string;
}

export type DoctorCategory =
  | 'Allopathy'
  | 'Homeopathy'
  | 'Ayurvedic'
  | 'Naturopathy'
  | 'Physiotherapy';

export interface DoctorProfile {
  id: string;
  userId?: string;
  name: string;
  category: DoctorCategory;
  specialization: string;
  qualifications: string;
  experienceYears: number;
  languages: string[];
  room: string;
  department: string;
  avatarInitials: string;
  bio: string;
  consultationFeeInr: number;
  availableDays: string[];
  timeSlots: string[];
  keywords: string[];
}

export type AppointmentUrgency = 'Urgent' | 'Today';

export interface AppointmentReportFactor {
  label: string;
  detail: string;
  citation?: CitationRef;
}

export interface AppointmentReport {
  id: string;
  generatedAt: string;
  aiEngine: 'Gemini API' | 'Local Clinical Rules (Fallback)';
  aiModel?: string;
  symptomDescription: string;
  inputMethod: 'Voice (Live)' | 'Voice (Simulated)' | 'Text';
  duration: string;
  uploadedFileName?: string;
  uploadedFileExcerpt?: string;
  uploadedDocumentId?: string;
  predictedCause: string;
  causeConfidence: 'High' | 'Moderate' | 'Preliminary';
  treatmentNeeded: AppointmentUrgency;
  urgencyReasons: string[];
  matchedHistoryFactors: AppointmentReportFactor[];
  recommendedQuestions: string[];
  categoryMatched: DoctorCategory;
  clinicalSummaryNote: string;
  aiDisclaimer: string;
}

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  patientMrn: string;
  date: string;
  time: string;
  type: string;
  clinician: string;
  doctorId?: string;
  doctorCategory?: DoctorCategory;
  room: string;
  status: 'Checked In' | 'In Consultation' | 'Scheduled' | 'Completed' | 'Pending Review';
  reason: string;
  duration?: string;
  inputMethod?: 'Voice (Live)' | 'Voice (Simulated)' | 'Text';
  urgency?: AppointmentUrgency;
  uploadedDocumentId?: string;
  report?: AppointmentReport;
}

export interface HealthMeasurement {
  date: string;
  label: string;
  hba1c: number;
  fastingGlucose: number;
  systolicBp: number;
  diastolicBp: number;
  weightKg: number;
  isForecast?: boolean;
  forecastGlucose?: number;
  forecastLower?: number;
  forecastUpper?: number;
}

export interface AdherenceDose {
  id: string;
  label: string;
  schedule: string;
  taken: boolean;
  status?: 'Pending' | 'Taken' | 'Skipped' | 'Snoozed';
  timeOfDay?: DoseTimeOfDay;
  exactTime?: string;
  mealTiming?: MealTiming;
  startDate?: string;
  endDate?: string;
  prescribedBy?: string;
  medicationId?: string;
  takenAt?: string;
  pillsRemaining?: number;
  refillThreshold?: number;
  dosageNote?: string;
  stripSize?: number;
  stripPriceInr?: number;
  dosesPerDay?: number;
  snoozeUntil?: number | null;
  snoozeMinutes?: number;
}

export interface AdherenceDayRecord {
  date: string;
  dayLabel: string;
  status: 'taken' | 'partial' | 'snoozed' | 'skipped' | 'none';
  taken: number;
  scheduled: number;
  percent: number;
}

export interface PatientRecord {
  id: string;
  mrn: string;
  name: string;
  age: number;
  sex: 'Male' | 'Female';
  bloodGroup: string;
  phone: string;
  email: string;
  address: string;
  emergencyContact: string;
  primaryPhysician: string;
  primaryConditions: string[];
  lastVisitDate: string;
  nextVisitDate: string;
  avatarInitials: string;
  riskLevel: 'Moderate' | 'Low' | 'Elevated';
  allergies: Allergy[];
  medications: Medication[];
  previousConsultations: PreviousConsultation[];
  measurements: HealthMeasurement[];
  adherenceSeries: Array<{ day: string; percent: number; taken: number; scheduled: number }>;
  adherenceChecklist: AdherenceDose[];
  summaryFacts: ClinicalFactItem[];
  careInstructions: Array<{
    id: string;
    title: string;
    detail: string;
    approvedBy: string;
    approvedAt: string;
    requiresSoapApproval?: boolean;
  }>;
  intakeSubmissions: Array<{
    id: string;
    date: string;
    chiefComplaint: string;
    symptoms: string;
    duration: string;
    feeling: string;
    method: 'Voice (Live)' | 'Voice (Simulated)' | 'Form';
  }>;
}

export interface TranscriptLine {
  id: string;
  timestamp: string;
  speaker: 'Doctor' | 'Patient';
  speakerName: string;
  text: Record<LanguageCode, string>;
  tag?: 'Symptom' | 'Medication' | 'Allergy' | 'Plan' | 'Safety';
  bookmarked?: boolean;
}

export interface SoapHistoryEntry {
  version: number;
  status: SoapNote['status'];
  timestamp: string;
  actor: string;
  note: string;
}

export interface SoapNote {
  id: string;
  patientId: string;
  patientName: string;
  visitDate: string;
  status: 'Not Generated' | 'Draft' | 'Pending Review' | 'Approved' | 'Rejected';
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
  citations: CitationRef[];
  generatedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectionReason?: string;
  version: number;
  history?: SoapHistoryEntry[];
}

export interface MedicationConflict {
  id: string;
  patientId: string;
  patientName: string;
  medicationName: string;
  severity: 'High' | 'Moderate';
  summary: string;
  sourceA: {
    documentTitle: string;
    date: string;
    entryText: string;
    contextExcerpt: string;
    citation: CitationRef;
  };
  sourceB: {
    documentTitle: string;
    date: string;
    entryText: string;
    contextExcerpt: string;
    citation: CitationRef;
  };
  clinicalRiskNote: string;
  status:
    | 'Needs Doctor Verification'
    | 'Verified — Reconciliation Pending'
    | 'Clinic Record Confirmed'
    | 'Flagged for Pharmacist Callback'
    | 'Dismissed';
  verifiedBy?: string;
  verifiedAt?: string;
  verificationNote?: string;
}

export interface FollowUpReminder {
  id: string;
  patientId: string;
  patientName: string;
  category: 'Appointment' | 'Laboratory Test' | 'Medicine Schedule' | 'Prescription Renewal';
  title: string;
  scheduledFor: string;
  channel: 'Simulated SMS' | 'Simulated In-App' | 'Simulated Email';
  doctorApproved: boolean;
  doctorApprovedAt?: string;
  patientConfirmed: boolean;
  patientConfirmedAt?: string;
  deliveryStatus:
    | 'Awaiting Approvals'
    | 'Ready to Queue'
    | 'Queued (Simulated)'
    | 'Failed — Retry Needed'
    | 'Delivered (Simulated)';
  retryCount?: number;
  lastActionNote: string;
}

export interface DeliveryLog {
  id: string;
  reminderId: string;
  patientName: string;
  category: FollowUpReminder['category'];
  channel: FollowUpReminder['channel'];
  messagePreview: string;
  sentAt: string;
  status: 'Delivered (Simulated)' | 'Queued (Simulated)';
}

export interface ConsentState {
  patientId: string;
  patientName: string;
  recordingConsent: boolean;
  aiSummaryConsent: boolean;
  reminderConsent: boolean;
  crossDocSafetyConsent: boolean;
  autoDeleteAudioAfterTranscribe?: boolean;
  updatedAt: string;
  method: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  role: UserRole | 'System';
  patientId: string;
  patientName: string;
  action: string;
  module: string;
  details: string;
  severity: 'info' | 'warning' | 'success';
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  citations?: CitationRef[];
  insufficientEvidence?: boolean;
}

export interface AuthCredential {
  userId: string;
  email: string;
  role: UserRole;
  salt: string;
  passwordHash: string;
  hashAlgo: 'PBKDF2' | 'SHA-256' | 'seed' | 'fallback';
  twoFactorEnabled: boolean;
  failedAttempts: number;
  lockedUntil: number | null;
  lastLoginAt?: string;
  lastPasswordChangeAt: string;
}

export interface LoginHistoryEntry {
  id: string;
  userId: string;
  email: string;
  role: UserRole;
  deviceLabel: string;
  timestamp: string;
  method: 'Password' | 'Password + 2FA' | 'Password Reset' | 'Registration';
  status: 'Success' | 'Failed' | 'Locked' | 'Revoked';
}

export interface SessionInfo {
  token: string;
  userId: string;
  role: UserRole;
  startedAt: number;
  expiresAt: number;
  lastActivityAt: number;
  deviceLabel: string;
  mfaVerified: boolean;
}

export interface SecuritySettings {
  idleTimeoutMinutes: 5 | 15 | 30;
  require2FA: boolean;
  enforceStrictRBAC: boolean;
  maskSensitiveContact: boolean;
}

export interface AuthResult {
  ok: boolean;
  role?: UserRole;
  requires2FA?: boolean;
  pendingUserId?: string;
  otpCode?: string;
  error?: string;
  lockedUntil?: number | null;
  remainingAttempts?: number;
}

export type HistoryTimelineCategory =
  | 'appointment'
  | 'report'
  | 'allergy'
  | 'medication'
  | 'consultation'
  | 'event';

export interface HistoryTimelineEntry {
  id: string;
  date: string;
  time?: string;
  category: HistoryTimelineCategory;
  title: string;
  detail: string;
  actor?: string;
  citation?: CitationRef;
  sourceTitle?: string;
}

export interface HistoryMetricPoint {
  key: string;
  testName: string;
  value: string;
  numericValue?: number;
  unit?: string;
  referenceRange?: string;
  flag: 'Low' | 'High' | 'Normal' | 'Unstated';
  highlightSnippet?: string;
}

export interface ComparableHistoryReport {
  id: string;
  sourceId?: string;
  title: string;
  date: string;
  kind: 'Lab Report' | 'Visit Note' | 'Discharge Summary' | 'Measurement Snapshot' | 'Uploaded Report';
  facility?: string;
  metrics: HistoryMetricPoint[];
}

export interface ReportComparisonRow {
  key: string;
  testName: string;
  previousValue?: string;
  latestValue?: string;
  previousUnit?: string;
  latestUnit?: string;
  previousRange?: string;
  latestRange?: string;
  previousFlag?: HistoryMetricPoint['flag'];
  latestFlag?: HistoryMetricPoint['flag'];
  numericDifference?: number;
  unitMismatch: boolean;
  rangeDiffers: boolean;
  note?: string;
}

export interface HistoryChatAnswer {
  id: string;
  sender: 'user' | 'assistant';
  timestamp: string;
  text: string;
  recordedFacts?: Array<{ text: string; citation?: CitationRef; date?: string }>;
  educationalNote?: string;
  missingInfo?: string[];
  sources?: Array<{ title: string; date?: string; detail?: string; citation?: CitationRef }>;
  insufficientEvidence?: boolean;
  relatedQuestion?: string;
}

export interface SixMonthHealthSummary {
  generatedAt: string;
  windowStart: string;
  windowEnd: string;
  windowLabel: string;
  recordCount: number;
  sections: Array<{
    title: string;
    items: Array<{ text: string; date?: string; citation?: CitationRef }>;
  }>;
  comparableChanges: Array<{
    label: string;
    earlierLabel: string;
    earlierValue: string;
    latestLabel: string;
    latestValue: string;
    deltaText: string;
  }>;
  missingInformation: string[];
  sources: Array<{ title: string; date: string; type: string; citation?: CitationRef }>;
}

export interface SharedHistorySummary {
  id: string;
  patientId: string;
  patientName: string;
  createdAt: string;
  createdBy: string;
  consentConfirmed: boolean;
  patientQuestion: string;
  relevantRecords: string[];
  recordedChanges: string[];
  missingInformation: string[];
  sourcesUsed: Array<{ title: string; date?: string; citation?: CitationRef }>;
  patientNote?: string;
  status: 'Pending Doctor Review' | 'Reviewed';
  reviewedBy?: string;
  reviewedAt?: string;
}

export type ScannedLabFlag = 'Low' | 'High' | 'Normal' | 'Unverified';

export interface ExtractedLabItem {
  id: string;
  testName: string;
  value: string;
  numericValue?: number;
  unit?: string;
  referenceRange?: string;
  flag: ScannedLabFlag;
  simpleExplanation?: string;
  rawLine: string;
}

export type ScannedReportExtractionStatus = 'complete' | 'partial' | 'failed';

export type ScannedReportReviewStatus =
  | 'Pending Doctor Review'
  | 'Reviewed & Verified'
  | 'Needs Follow-Up';

export interface ScannedMedicalReport {
  id: string;
  patientId: string;
  patientName: string;
  fileName: string;
  fileType: 'PDF' | 'JPG' | 'PNG';
  fileSizeKb: number;
  extractionMethod:
    | 'PDF.js Text Layer'
    | 'PDF.js + Tesseract OCR'
    | 'Tesseract.js OCR'
    | 'Sample Demo Data';
  extractionStatus: ScannedReportExtractionStatus;
  extractionNote?: string;
  uploadedAt: string;
  uploadedBy: string;
  reportDate?: string;
  labName?: string;
  pagesProcessed: number;
  ocrConfidence?: number;
  rawText: string;
  items: ExtractedLabItem[];
  summaryLines: string[];
  reviewStatus: ScannedReportReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  doctorNotes?: string;
  sourceDocumentId?: string;
  isSampleDemo?: boolean;
}

export type ClinicRecordingStatus =
  | 'Draft'
  | 'Pending Doctor Review'
  | 'Approved'
  | 'Sent to Patient';

export type ClinicDeliveryChannel =
  | 'In-App Patient Portal'
  | 'Simulated Email'
  | 'Simulated SMS Notification';

export interface ClinicTranscriptEntry {
  id: string;
  timestamp: string;
  speaker: 'Doctor' | 'Patient';
  speakerName: string;
  text: string;
  language: LanguageCode;
  tag?: 'Symptom' | 'Medication' | 'Allergy' | 'Plan' | 'Safety';
}

export interface ClinicVisitInsightReport {
  id: string;
  patientId: string;
  patientName: string;
  patientMrn: string;
  visitDate: string;
  recordedAt: string;
  durationLabel: string;
  language: LanguageCode;
  recordingSource: 'Live Mic (Local)' | 'Backend Whisper (DPDP)' | 'Sample Visit' | 'Manual Notes';
  consentConfirmed: boolean;
  audioPurged: boolean;
  title: string;
  executiveSummary: string;
  symptomsAndConcerns: string[];
  medicationsDiscussed: string[];
  safetyAndAllergyAlerts: string[];
  actionPlan: string[];
  followUpTests: string[];
  lifestyleGuidance: string[];
  missingInfoToVerify: string[];
  patientFriendlySummary: string;
  doctorNotes: string;
  transcript: ClinicTranscriptEntry[];
  status: ClinicRecordingStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  verificationHash?: string;
  sentAt?: string;
  sentBy?: string;
  deliveryChannel?: ClinicDeliveryChannel;
  recipientContact?: string;
  sourceDocumentId?: string;
}
