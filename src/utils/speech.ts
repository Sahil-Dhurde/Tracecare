import { LanguageCode, TranscriptLine } from '../types';

export const SPEECH_LANG_MAP: Record<LanguageCode, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

export interface SpeechRecognitionResultEventLike {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string; confidence?: number };
  }>;
}

export interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives?: number;
  start: () => void;
  stop: () => void;
  abort?: () => void;
  onresult: ((event: SpeechRecognitionResultEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function createSpeechRecognition(lang: LanguageCode): SpeechRecognitionLike | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) return null;
  const recognition = new Ctor();
  recognition.lang = SPEECH_LANG_MAP[lang] ?? 'en-IN';
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  return recognition;
}

export function friendlySpeechError(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone access was denied. Allow microphone permission in your browser settings or use the quick-fill voice presets.';
    case 'no-speech':
      return 'No speech was detected. Please speak closer to your microphone and try again.';
    case 'audio-capture':
      return 'No microphone was found on this device. Connect a mic or use the quick-fill presets.';
    case 'network':
      return 'Speech recognition needs a brief network connection in this browser. Try again or use sample replay.';
    case 'aborted':
      return 'Voice capture was stopped.';
    default:
      return `Voice capture error (${code || 'unknown'}). Please try again or use presets.`;
  }
}

export function speakText(
  text: string,
  lang: LanguageCode,
  onEnd?: () => void
): boolean {
  if (!isSpeechSynthesisSupported() || !text.trim()) {
    onEnd?.();
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = SPEECH_LANG_MAP[lang] ?? 'en-IN';
    utterance.rate = 0.96;
    utterance.pitch = 1;

    const voices = window.speechSynthesis.getVoices();
    const targetPrefix = (SPEECH_LANG_MAP[lang] ?? 'en').split('-')[0];
    const exactMatch = voices.find((v) => v.lang.toLowerCase() === utterance.lang.toLowerCase());
    const prefixMatch = voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix));
    if (exactMatch) utterance.voice = exactMatch;
    else if (prefixMatch) utterance.voice = prefixMatch;

    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore synthesis errors on cleanup
  }
}

/**
 * Starts a lightweight Web Audio API microphone volume analyzer feeding normalized
 * bar heights [0.12..1.0] to visualize real voice input energy in real time.
 */
export async function startMicLevelMonitor(
  barCount: number,
  onLevels: (levels: number[]) => void
): Promise<(() => void) | null> {
  if (
    typeof window === 'undefined' ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.getUserMedia !== 'function'
  ) {
    return null;
  }

  let stream: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;
  let rafId = 0;
  let stopped = false;

  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      stream.getTracks().forEach((t) => t.stop());
      return null;
    }

    audioCtx = new AudioCtx();
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 64;
    analyser.smoothingTimeConstant = 0.72;

    const source = audioCtx.createMediaStreamSource(stream);
    source.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);

    const tick = () => {
      if (stopped) return;
      analyser.getByteFrequencyData(data);
      const next: number[] = [];
      for (let i = 0; i < barCount; i++) {
        const binIndex = Math.min(data.length - 1, Math.floor((i / barCount) * data.length));
        const normalized = data[binIndex] / 255;
        next.push(Math.max(0.14, Math.min(1, normalized * 1.18 + 0.08)));
      }
      onLevels(next);
      rafId = window.requestAnimationFrame(tick);
    };

    tick();

    return () => {
      stopped = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      stream?.getTracks().forEach((t) => t.stop());
      if (audioCtx && audioCtx.state !== 'closed') {
        audioCtx.close().catch(() => {});
      }
    };
  } catch {
    stream?.getTracks().forEach((t) => t.stop());
    if (audioCtx && audioCtx.state !== 'closed') {
      audioCtx.close().catch(() => {});
    }
    return null;
  }
}

export function extractDurationHint(text: string): string | null {
  const match = text.match(
    /\b(\d+|one|two|three|four|five|six|seven|ten|few)\s*(day|days|week|weeks|month|months|hour|hours)\b/i
  );
  if (match) return match[0];

  const hiMatch = text.match(/(\d+)\s*(दिन|सप्ताह|हफ्ते|महीने|महीना|घंटे)/);
  if (hiMatch) return hiMatch[0];

  const mrMatch = text.match(/(\d+)\s*(दिवस|आठवडा|आठवडे|महिना|महिने|तास)/);
  if (mrMatch) return mrMatch[0];

  return null;
}

export function inferTranscriptTag(text: string): TranscriptLine['tag'] | undefined {
  const q = text.toLowerCase();
  if (/conflict|discrepancy|mismatch|wrong dose|confusion|1000\s*mg|500\s*mg|द्विधा|बदल/.test(q)) {
    return 'Safety';
  }
  if (/allerg|rash|hives|swelling|penicillin|sulfa|एलर्जी|खाज/.test(q)) {
    return 'Allergy';
  }
  if (/metformin|telmisartan|atorvastatin|aspirin|tablet|pill|dose|mg|medicine|गोली|दवा|औषध/.test(q)) {
    return 'Medication';
  }
  if (/follow-?up|lab|hba1c|test|walk|diet|review|plan|order|check|तपासणी|चाचणी/.test(q)) {
    return 'Plan';
  }
  if (/pain|ache|tingl|fatigue|tired|dizzy|fever|cough|headache|थकान|थकवा|झुनझुनी|मुंग्या|चक्कर/.test(q)) {
    return 'Symptom';
  }
  return undefined;
}
