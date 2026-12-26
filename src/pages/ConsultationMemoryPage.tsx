import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  Languages,
  Lock,
  Mic,
  Pause,
  Play,
  Radio,
  Search,
  ShieldCheck,
  Square,
  Volume2,
  VolumeX,
  AlertCircle,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { LanguageCode } from '../types';
import { PatientBanner } from '../components/PatientBanner';
import { StatusBadge } from '../components/StatusBadge';
import { JourneyStepper } from '../components/JourneyStepper';
import {
  createSpeechRecognition,
  friendlySpeechError,
  inferTranscriptTag,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  speakText,
  SpeechRecognitionLike,
  startMicLevelMonitor,
  stopSpeaking,
} from '../utils/speech';

const STATIC_BARS = [
  0.35, 0.72, 0.45, 0.9, 0.6, 0.3, 0.85, 0.95, 0.5, 0.75, 0.4, 0.88,
  0.65, 0.38, 0.92, 0.58, 0.42, 0.78, 0.62, 0.33, 0.82, 0.55, 0.7, 0.48,
];

export const ConsultationMemoryPage: React.FC = () => {
  const {
    activePatient,
    consents,
    toggleConsent,
    transcript,
    toggleTranscriptBookmark,
    appendLiveTranscriptLine,
    saveTranscriptToRecord,
    purgeAudioBufferLog,
    setActivePatientId,
    addAuditLog,
    showToast,
  } = useTraceCare();
  const navigate = useNavigate();

  const consent = consents[activePatient.id];
  const hasConsent = Boolean(consent?.recordingConsent);

  const [transcriptLang, setTranscriptLang] = useState<LanguageCode>('en');
  const [search, setSearch] = useState('');
  const [speakerFilter, setSpeakerFilter] = useState<'All' | 'Doctor' | 'Patient'>('All');

  // Recorder Mode: Replay Sample Stream vs Live Microphone Speech Capture
  const [captureMode, setCaptureMode] = useState<'replay' | 'live'>('replay');
  const [activeSpeaker, setActiveSpeaker] = useState<'Doctor' | 'Patient'>('Patient');
  const [recState, setRecState] = useState<'idle' | 'recording' | 'paused' | 'saved'>('idle');
  const [elapsedSec, setElapsedSec] = useState(238);
  const [visibleCount, setVisibleCount] = useState(transcript.length);

  // Live Voice & TTS state
  const [liveLevels, setLiveLevels] = useState<number[]>(STATIC_BARS.map(() => 0.14));
  const [interimText, setInterimText] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [speakingLineId, setSpeakingLineId] = useState<string | null>(null);
  const [autoPurgeAudio, setAutoPurgeAudio] = useState(true);
  const [lastPurgeLabel, setLastPurgeLabel] = useState('0 audio files retained (DPDP Ready)');

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const stopMeterRef = useRef<(() => void) | null>(null);
  const activeSpeakerRef = useRef<'Doctor' | 'Patient'>(activeSpeaker);
  const langRef = useRef<LanguageCode>(transcriptLang);

  const speechAvailable = isSpeechRecognitionSupported();
  const ttsAvailable = isSpeechSynthesisSupported();

  useEffect(() => {
    activeSpeakerRef.current = activeSpeaker;
  }, [activeSpeaker]);

  useEffect(() => {
    langRef.current = transcriptLang;
  }, [transcriptLang]);

  const stopLiveMic = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }
    if (stopMeterRef.current) {
      stopMeterRef.current();
      stopMeterRef.current = null;
    }
    setInterimText('');
    setLiveLevels(STATIC_BARS.map(() => 0.14));
  };

  // Cleanup mic, audio meter & speech synthesis on unmount
  useEffect(() => {
    return () => {
      stopLiveMic();
      stopSpeaking();
    };
  }, []);

  // Stop live capture when consent is revoked
  useEffect(() => {
    if (!hasConsent && recState === 'recording') {
      stopLiveMic();
      setRecState('paused');
    }
  }, [hasConsent, recState]);

  // Keep transcript tail visible when new live lines arrive
  useEffect(() => {
    if (captureMode === 'live' || recState === 'idle' || recState === 'saved') {
      setVisibleCount(transcript.length);
    }
  }, [transcript.length, captureMode, recState]);

  // Timer
  useEffect(() => {
    if (recState !== 'recording') return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [recState]);

  // Replay stream stepper
  useEffect(() => {
    if (captureMode !== 'replay' || recState !== 'recording') return;
    if (visibleCount >= transcript.length) return;
    const tId = window.setTimeout(() => {
      setVisibleCount((c) => Math.min(c + 1, transcript.length));
    }, 1700);
    return () => window.clearTimeout(tId);
  }, [captureMode, recState, visibleCount, transcript.length]);

  const formatTimer = (sec: number) => {
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  const handleModeSwitch = (next: 'replay' | 'live') => {
    if (next === captureMode) return;
    stopLiveMic();
    stopSpeaking();
    setSpeakingLineId(null);
    setVoiceError('');
    setRecState('idle');
    setCaptureMode(next);
    setVisibleCount(transcript.length);
  };

  const handleLanguageChange = (code: LanguageCode) => {
    if (code === transcriptLang) return;
    if (captureMode === 'live' && recState === 'recording') {
      stopLiveMic();
      setRecState('paused');
      showToast('Live mic paused for language switch — click Resume Mic to continue.', 'info');
    }
    stopSpeaking();
    setSpeakingLineId(null);
    setTranscriptLang(code);
  };

  const startLiveMicCapture = async () => {
    setVoiceError('');
    if (!speechAvailable) {
      setVoiceError(
        'Live speech recognition is unavailable in this browser (try Chrome or Edge). Switch to Replay Sample to stream the trilingual consultation.'
      );
      return;
    }

    try {
      const rec = createSpeechRecognition(transcriptLang);
      if (!rec) return;

      if (recState !== 'paused') {
        setElapsedSec(0);
      }
      setRecState('recording');
      setVisibleCount(transcript.length);

      startMicLevelMonitor(STATIC_BARS.length, (levels) => setLiveLevels(levels)).then((stopFn) => {
        if (!stopFn) return;
        if (!recognitionRef.current) stopFn();
        else stopMeterRef.current = stopFn;
      });

      rec.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const phrase = event.results[i][0].transcript;
          if (event.results[i].isFinal) finalChunk += phrase;
          else interimChunk += phrase;
        }
        setInterimText(interimChunk);
        if (finalChunk.trim()) {
          const clean = finalChunk.trim();
          const tag = inferTranscriptTag(clean);
          appendLiveTranscriptLine(activeSpeakerRef.current, clean, langRef.current, tag);
        }
      };

      rec.onerror = (evt) => {
        setVoiceError(friendlySpeechError(evt.error));
        stopLiveMic();
        setRecState('paused');
      };

      rec.onend = () => {
        stopLiveMic();
        setRecState((curr) => (curr === 'recording' ? 'paused' : curr));
      };

      recognitionRef.current = rec;
      rec.start();
      addAuditLog(
        'Live Microphone Capture Started',
        'Consultation Memory',
        `Started live Web Speech capture (${transcriptLang.toUpperCase()}) after consent verification.`,
        'info'
      );
    } catch {
      setVoiceError('Could not start microphone capture. Check browser permissions and try again.');
      stopLiveMic();
      setRecState('idle');
    }
  };

  const handleStart = () => {
    if (!hasConsent) {
      showToast('Patient consent must be enabled before starting recording.', 'warning');
      return;
    }
    setVoiceError('');
    if (captureMode === 'live') {
      void startLiveMicCapture();
      return;
    }
    if (recState !== 'paused') {
      setElapsedSec(0);
      setVisibleCount(1);
    }
    setRecState('recording');
    addAuditLog(
      'Simulated Recording Started',
      'Consultation Memory',
      'Started live simulated consultation stream after consent verification.',
      'info'
    );
  };

  const handlePause = () => {
    if (captureMode === 'live') stopLiveMic();
    setRecState('paused');
  };

  const handleStopSave = () => {
    stopLiveMic();
    setRecState('saved');
    setVisibleCount(transcript.length);
    const dur = formatTimer(elapsedSec);
    saveTranscriptToRecord(activePatient.id, dur);
    if (autoPurgeAudio) {
      purgeAudioBufferLog(activePatient.id, dur);
      setLastPurgeLabel(`Last audio buffer (${dur}) purged immediately after text extraction`);
    }
  };

  const handleSpeakLine = (lineId: string, text: string) => {
    if (speakingLineId === lineId) {
      stopSpeaking();
      setSpeakingLineId(null);
      return;
    }
    setSpeakingLineId(lineId);
    const ok = speakText(text, transcriptLang, () => {
      setSpeakingLineId((curr) => (curr === lineId ? null : curr));
    });
    if (!ok) {
      setSpeakingLineId(null);
      showToast('Text-to-speech is not available in this browser.', 'warning');
    }
  };

  const filteredLines = useMemo(() => {
    return transcript.slice(0, visibleCount).filter((line) => {
      if (speakerFilter !== 'All' && line.speaker !== speakerFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        line.text[transcriptLang].toLowerCase().includes(q) ||
        line.speakerName.toLowerCase().includes(q) ||
        (line.tag?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [transcript, visibleCount, speakerFilter, search, transcriptLang]);

  const langLabels: Record<LanguageCode, string> = {
    en: 'English',
    hi: 'हिन्दी (Hindi)',
    mr: 'मराठी (Marathi)',
  };

  const isLiveRunning = captureMode === 'live' && recState === 'recording';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Consultation Memory
          </h1>
          <p className="text-sm text-slate-600">
            Consent-gated live voice capture, sample replay, speaker-labelled multilingual transcript &amp; TTS playback
          </p>
        </div>
        <button onClick={() => navigate('/soap')} className="tc-btn-primary">
          Generate SOAP Draft from Transcript
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      <JourneyStepper />
      <PatientBanner />

      {/* Voice capability & simulation disclosure */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs text-amber-900">
        <div className="flex items-center gap-2.5">
          <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
          <span>
            <strong>Local Browser Voice + Sample Replay:</strong> Switch to <strong>Live Mic</strong> to dictate real speech locally via your browser’s Web Speech API (zero audio uploaded), or use <strong>Replay Sample</strong> to step through the pre-seeded trilingual demo consultation.
          </span>
        </div>
        {activePatient.id !== 'pat-aarav' && (
          <button
            onClick={() => setActivePatientId('pat-aarav')}
            className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
          >
            Switch to Aarav Mehta
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Consent + Recording Console */}
        <div className="xl:col-span-4 space-y-5">
          {/* Consent Gate Card */}
          <div className={`tc-card p-5 space-y-3 border-2 ${hasConsent ? 'border-emerald-200' : 'border-amber-300 bg-amber-50/30'}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Step 1 · Mandatory Gate</p>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 mt-0.5">
                  <ShieldCheck className={`h-5 w-5 ${hasConsent ? 'text-emerald-600' : 'text-amber-600'}`} />
                  Patient Recording Consent
                </h2>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={hasConsent}
                onClick={() => {
                  if (recState === 'recording') {
                    stopLiveMic();
                    setRecState('paused');
                  }
                  toggleConsent(activePatient.id, 'recordingConsent');
                }}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-teal-500 ${
                  hasConsent ? 'bg-emerald-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    hasConsent ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              {hasConsent
                ? `Active consent recorded for ${activePatient.name} (${consent?.updatedAt}). Synced live with Patient Portal and Admin Audit Logs.`
                : 'Consent is currently OFF. Live mic and replay controls are locked until explicit patient consent is enabled.'}
            </p>
            <div className="pt-2 border-t border-slate-200/80 flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold text-slate-800">DPDP Audio Deletion Guarantee</p>
                <p className="text-[10px] text-slate-500">{lastPurgeLabel}</p>
              </div>
              <button
                type="button"
                onClick={() => setAutoPurgeAudio((v) => !v)}
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                  autoPurgeAudio ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                }`}
              >
                {autoPurgeAudio ? 'Auto-Purge ON' : 'Auto-Purge OFF'}
              </button>
            </div>
          </div>

          {/* Recorder Controls */}
          <div className="tc-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                {captureMode === 'live' ? (
                  <Radio className="h-4 w-4 text-teal-600" />
                ) : (
                  <Mic className="h-4 w-4 text-teal-600" />
                )}
                {captureMode === 'live' ? 'Live Voice Studio' : 'Sample Replay Console'}
              </h2>
              <StatusBadge
                label={
                  recState === 'recording'
                    ? captureMode === 'live'
                      ? 'Live Mic'
                      : 'Replaying'
                    : recState === 'paused'
                    ? 'Paused'
                    : recState === 'saved'
                    ? 'Saved'
                    : 'Ready'
                }
                tone={recState === 'recording' ? 'rose' : recState === 'saved' ? 'green' : 'slate'}
                dot
              />
            </div>

            {/* Mode Toggle */}
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 border border-slate-200/80">
              <button
                type="button"
                onClick={() => handleModeSwitch('live')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                  captureMode === 'live'
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                <Mic className="h-3.5 w-3.5" />
                Live Mic
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch('replay')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                  captureMode === 'replay'
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                <Play className="h-3.5 w-3.5" />
                Replay Sample
              </button>
            </div>

            {/* Speaker Selector for Live Mode */}
            {captureMode === 'live' && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Active Speaker Label
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(['Doctor', 'Patient'] as const).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setActiveSpeaker(sp)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        activeSpeaker === sp
                          ? sp === 'Doctor'
                            ? 'border-navy-800 bg-navy-800 text-white'
                            : 'border-teal-600 bg-teal-600 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {sp === 'Doctor' ? 'Doctor Speaking' : 'Patient Speaking'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Harbor-Teal Voice Deck */}
            <div className="rounded-2xl tc-navy-card p-5 text-center space-y-4">
              <div className="font-mono text-4xl font-bold tracking-wider text-white drop-shadow">
                {formatTimer(elapsedSec)}
              </div>

              {/* Waveform: Real Web Audio levels in Live Mode, smooth CSS bars in Replay Mode */}
              <div className="flex h-14 items-center justify-center gap-1">
                {captureMode === 'live'
                  ? liveLevels.map((lvl, idx) => (
                      <span
                        key={idx}
                        style={{ height: `${Math.round(lvl * 100)}%` }}
                        className={`w-1.5 rounded-full transition-all duration-75 ${
                          isLiveRunning
                            ? 'bg-teal-300 shadow-[0_0_10px_rgba(136,201,193,0.7)]'
                            : recState === 'paused'
                            ? 'bg-amber-300/70'
                            : 'bg-white/25'
                        }`}
                      />
                    ))
                  : STATIC_BARS.map((height, idx) => (
                      <span
                        key={idx}
                        style={{
                          height: `${Math.round(height * 100)}%`,
                          animationDelay: `${idx * 0.06}s`,
                          animationPlayState: recState === 'recording' ? 'running' : 'paused',
                        }}
                        className={`w-1.5 rounded-full transition-colors ${
                          recState === 'recording'
                            ? 'bg-teal-300 shadow-[0_0_10px_rgba(136,201,193,0.65)] waveform-bar'
                            : recState === 'paused'
                            ? 'bg-amber-300/70'
                            : 'bg-white/25'
                        }`}
                      />
                    ))}
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] text-teal-50/90">
                  {!hasConsent
                    ? 'Locked — enable consent toggle above'
                    : captureMode === 'live'
                    ? isLiveRunning
                      ? `Listening (${activeSpeaker} · ${langLabels[transcriptLang]}) — speak naturally`
                      : speechAvailable
                      ? `Ready for live mic capture (${langLabels[transcriptLang]})`
                      : 'Speech recognition unavailable — switch to Replay Sample'
                    : recState === 'recording'
                    ? `Live streaming turn ${visibleCount} of ${transcript.length}...`
                    : 'Ready — click Start Replay to stream sample conversation'}
                </p>

                {captureMode === 'live' && interimText && (
                  <p className="rounded-xl bg-white/10 px-3 py-1.5 text-xs italic text-teal-100 line-clamp-2">
                    “{interimText}…”
                  </p>
                )}

                {captureMode === 'replay' && recState === 'recording' && (
                  <div className="mx-auto h-1.5 w-40 rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-teal-300 transition-all duration-500"
                      style={{ width: `${Math.round((visibleCount / Math.max(1, transcript.length)) * 100)}%` }}
                    />
                  </div>
                )}
              </div>
            </div>

            {voiceError && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                {voiceError}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {recState !== 'recording' ? (
                <button
                  onClick={handleStart}
                  disabled={!hasConsent}
                  className="tc-btn-primary flex-1"
                >
                  {hasConsent ? (
                    captureMode === 'live' ? <Mic className="h-4 w-4" /> : <Play className="h-4 w-4" />
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                  {recState === 'paused'
                    ? captureMode === 'live'
                      ? 'Resume Mic'
                      : 'Resume Replay'
                    : captureMode === 'live'
                    ? 'Start Live Mic'
                    : 'Start Replay'}
                </button>
              ) : (
                <button
                  onClick={handlePause}
                  className="tc-btn-secondary flex-1 border-amber-300 text-amber-800 bg-amber-50"
                >
                  <Pause className="h-4 w-4" />
                  Pause
                </button>
              )}
              <button
                onClick={handleStopSave}
                disabled={!hasConsent || recState === 'idle'}
                className="tc-btn-danger flex-1 disabled:opacity-40"
              >
                <Square className="h-3.5 w-3.5" />
                Stop &amp; Save
              </button>
            </div>
          </div>

          {/* Quick Tag Legend */}
          <div className="tc-card p-5 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Captured Memory Signals
            </h3>
            <div className="flex flex-wrap gap-2">
              <StatusBadge label="Symptom" tone="teal" />
              <StatusBadge label="Safety Discrepancy" tone="rose" />
              <StatusBadge label="Medication" tone="slate" />
              <StatusBadge label="Allergy" tone="amber" />
              <StatusBadge label="Plan" tone="green" />
            </div>
            <p className="text-xs text-slate-500 pt-1">
              Bookmarked lines: <strong className="text-slate-900">{transcript.filter((l) => l.bookmarked).length}</strong> of {transcript.length}
            </p>
          </div>
        </div>

        {/* Right: Multilingual Speaker-Labelled Transcript */}
        <div className="xl:col-span-8">
          <div className="tc-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Speaker-Labelled Transcript
                </h2>
                <p className="text-xs text-slate-500">
                  Switch language for display &amp; live dictation · tap the speaker icon on any turn to listen aloud
                </p>
              </div>

              <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1">
                <Languages className="h-4 w-4 text-slate-500 ml-1.5 mr-0.5" />
                {(['en', 'hi', 'mr'] as LanguageCode[]).map((code) => (
                  <button
                    key={code}
                    onClick={() => handleLanguageChange(code)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      transcriptLang === code
                        ? 'bg-teal-600 text-white shadow-sm'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    {langLabels[code]}
                  </button>
                ))}
              </div>
            </div>

            {/* Search & Speaker filter */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search transcript text or tag (e.g. Metformin, tingling, allergy)..."
                  className="tc-input pl-9 py-2"
                />
              </div>
              <div className="flex items-center gap-1.5">
                {(['All', 'Doctor', 'Patient'] as const).map((sp) => (
                  <button
                    key={sp}
                    onClick={() => setSpeakerFilter(sp)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                      speakerFilter === sp
                        ? 'border-navy-800 bg-navy-800 text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {sp}
                  </button>
                ))}
              </div>
            </div>

            {/* Transcript lines */}
            <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
              {filteredLines.map((line) => {
                const isLineSpeaking = speakingLineId === line.id;
                return (
                  <div
                    key={line.id}
                    className={`rounded-xl border p-4 transition-all tc-fade-up hover:shadow-md ${
                      line.speaker === 'Doctor'
                        ? 'border-slate-200 bg-slate-50/80'
                        : 'border-teal-200/80 bg-teal-50/45'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-500 bg-white border border-slate-200 px-1.5 py-0.5 rounded">
                          {line.timestamp}
                        </span>
                        <span
                          className={`text-xs font-bold ${
                            line.speaker === 'Doctor' ? 'text-slate-900' : 'text-teal-800'
                          }`}
                        >
                          {line.speakerName}
                        </span>
                        <span className="text-[11px] text-slate-500">({line.speaker})</span>
                        {line.tag && (
                          <StatusBadge
                            label={line.tag}
                            tone={
                              line.tag === 'Safety'
                                ? 'rose'
                                : line.tag === 'Allergy'
                                ? 'amber'
                                : line.tag === 'Plan'
                                ? 'green'
                                : 'teal'
                            }
                          />
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        {ttsAvailable && (
                          <button
                            type="button"
                            onClick={() => handleSpeakLine(line.id, line.text[transcriptLang])}
                            className={`rounded-lg p-1.5 transition-colors ${
                              isLineSpeaking
                                ? 'bg-teal-100 text-teal-800'
                                : 'text-slate-400 hover:bg-slate-200/60 hover:text-teal-700'
                            }`}
                            title={isLineSpeaking ? 'Stop audio playback' : 'Listen aloud'}
                          >
                            {isLineSpeaking ? (
                              <VolumeX className="h-3.5 w-3.5" />
                            ) : (
                              <Volume2 className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleTranscriptBookmark(line.id)}
                          className={`rounded-lg p-1.5 transition-colors ${
                            line.bookmarked
                              ? 'bg-amber-100 text-amber-700'
                              : 'text-slate-400 hover:bg-slate-200/60 hover:text-slate-700'
                          }`}
                          title="Bookmark clinical moment"
                        >
                          <Bookmark className="h-3.5 w-3.5" fill={line.bookmarked ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </div>
                    <p className="text-sm leading-relaxed text-slate-800">{line.text[transcriptLang]}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
