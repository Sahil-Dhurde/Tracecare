/**
 * Lightweight client for the optional TraceCare FastAPI backend (/api/*).
 * Falls back silently to client-side localStorage mode when the backend isn't running,
 * keeping standalone frontend deployments (e.g. Vercel) 100% functional.
 */

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export interface BackendHealth {
  status: string;
  service: string;
  version: string;
  database: string;
  pgvector_enabled: boolean;
  dpdp_delete_raw_audio: boolean;
  gemini_configured?: boolean;
  gemini_key_present?: boolean;
  gemini_sdk_installed?: boolean;
  gemini_model?: string;
  llm_configured: boolean;
  ai_modules: {
    faster_whisper: boolean;
    tesseract_ocr: boolean;
  };
}

export interface GeminiCategorizePayload {
  user_input: string;
  language: string;
  doctors: Array<{
    id: string;
    name: string;
    category: string;
    specialization: string;
    keywords: string[];
  }>;
}

export interface GeminiCategorizeResponse {
  used_gemini: boolean;
  model?: string;
  reason?: string;
  result?: {
    recommended_category: string;
    secondary_categories: string[];
    matched_doctor_ids: string[];
    detected_symptoms: string[];
    reasoning: string;
  };
}

export interface GeminiTriagePayload {
  patient_id: string;
  patient_name: string;
  age?: number;
  sex?: string;
  conditions: string[];
  allergies: string[];
  medications: string[];
  conflicts: string[];
  latest_vitals?: string;
  previous_consultations: string[];
  symptom_description: string;
  duration: string;
  doctor_category: string;
  doctor_name: string;
  uploaded_file_name?: string;
  uploaded_file_excerpt?: string;
}

export interface GeminiTriageResponse {
  used_gemini: boolean;
  model?: string;
  reason?: string;
  result?: {
    predicted_cause: string;
    cause_confidence: 'High' | 'Moderate' | 'Preliminary';
    treatment_needed: 'Urgent' | 'Today';
    urgency_reasons: string[];
    matched_history_factors: Array<{ label: string; detail: string }>;
    recommended_questions: string[];
    clinical_summary_note: string;
  };
}

export async function fetchBackendHealth(timeoutMs = 2500): Promise<BackendHealth | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_BASE}/api/health`, { signal: controller.signal });
    if (!res.ok) return null;
    return (await res.json()) as BackendHealth;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function categorizeWithGemini(
  payload: GeminiCategorizePayload,
  timeoutMs = 15000
): Promise<GeminiCategorizeResponse | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_BASE}/api/appointments/categorize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as GeminiCategorizeResponse;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function triageWithGemini(
  payload: GeminiTriagePayload,
  timeoutMs = 20000
): Promise<GeminiTriageResponse | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_BASE}/api/appointments/triage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as GeminiTriageResponse;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function queryBackendRag(patientId: string, query: string, topK = 3) {
  const res = await fetch(`${API_BASE}/api/rag/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ patient_id: patientId, query, top_k: topK }),
  });
  if (!res.ok) throw new Error(`RAG request failed (${res.status})`);
  return res.json();
}

export async function fetchBackendSqlRules(patientId: string) {
  const res = await fetch(`${API_BASE}/api/safety/rules/${encodeURIComponent(patientId)}`);
  if (!res.ok) throw new Error(`Rules request failed (${res.status})`);
  return res.json();
}

export async function transcribeAudioBackend(
  patientId: string,
  language: string,
  audioBlob: Blob,
  filename = 'clinic-visit.webm'
): Promise<{
  engine: string;
  language: string;
  raw_audio_deleted: boolean;
  audio_retained_files: number;
  turns: Array<{ timestamp: string; speaker: 'Doctor' | 'Patient'; text: string; confidence: number }>;
}> {
  const form = new FormData();
  form.append('patient_id', patientId);
  form.append('language', language);
  form.append('audio', audioBlob, filename);
  const res = await fetch(`${API_BASE}/api/voice/transcribe`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) {
    throw new Error(`Transcription request failed (${res.status})`);
  }
  return res.json();
}
