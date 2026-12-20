import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  Languages,
  Lock,
  Mic,
  Pause,
  Play,
  Search,
  ShieldCheck,
  Square,
  AlertCircle,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { LanguageCode } from '../types';
import { PatientBanner } from '../components/PatientBanner';
import { StatusBadge } from '../components/StatusBadge';
import { JourneyStepper } from '../components/JourneyStepper';

export const ConsultationMemoryPage: React.FC = () => {
  const {
    activePatient,
    consents,
    toggleConsent,
    transcript,
    toggleTranscriptBookmark,
    saveTranscriptToRecord,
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
  const [recState, setRecState] = useState<'idle' | 'recording' | 'paused' | 'saved'>('idle');
  const [elapsedSec, setElapsedSec] = useState(238);
  const [visibleCount, setVisibleCount] = useState(transcript.length);

  useEffect(() => {
    if (recState !== 'recording') return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [recState]);

  useEffect(() => {
    if (recState !== 'recording') return;
    if (visibleCount >= transcript.length) return;
    const tId = window.setTimeout(() => {
      setVisibleCount((c) => Math.min(c + 1, transcript.length));
    }, 1700);
    return () => window.clearTimeout(tId);
  }, [recState, visibleCount, transcript.length]);

  const formatTimer = (sec: number) => {
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  const handleStart = () => {
    if (!hasConsent) {
      showToast('Patient consent must be enabled before starting recording.', 'warning');
      return;
    }
    if (recState !== 'paused') {
      setElapsedSec(0);
      setVisibleCount(1);
    }
    setRecState('recording');
    addAuditLog('Simulated Recording Started', 'Consultation Memory', 'Started live simulated consultation stream after consent verification.', 'info');
  };

  const handleStopSave = () => {
    setRecState('saved');
    setVisibleCount(transcript.length);
    saveTranscriptToRecord(activePatient.id, formatTimer(elapsedSec));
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

  const bars = [0.35, 0.72, 0.45, 0.9, 0.6, 0.3, 0.85, 0.95, 0.5, 0.75, 0.4, 0.88, 0.65, 0.38, 0.92, 0.58, 0.42, 0.78, 0.62, 0.33, 0.82, 0.55, 0.7, 0.48];

  const langLabels: Record<LanguageCode, string> = {
    en: 'English',
    hi: 'हिन्दी (Hindi)',
    mr: 'मराठी (Marathi)',
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Consultation Memory
          </h1>
          <p className="text-sm text-slate-600">
            Consent-gated simulated recording, speaker-labelled multilingual transcript &amp; bookmarks
          </p>
        </div>
        <button onClick={() => navigate('/soap')} className="tc-btn-primary">
          Generate SOAP Draft from Transcript
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      <JourneyStepper />
      <PatientBanner />

      {/* Explicit simulation disclosure */}
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs text-amber-900">
        <div className="flex items-center gap-2.5">
          <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
          <span>
            <strong>Explicitly Simulated Conversation:</strong> No real microphone audio is captured and no real speech-to-text transcription is performed. Showing flagship trilingual demo conversation (English, Hindi &amp; Marathi).
          </span>
        </div>
        {activePatient.id !== 'pat-aarav' && (
          <button
            onClick={() => setActivePatientId('pat-aarav')}
            className="rounded-md border border-amber-400 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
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
                  if (recState === 'recording') setRecState('paused');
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
                : 'Consent is currently OFF. Recording controls are locked until explicit patient consent is enabled.'}
            </p>
          </div>

          {/* Recorder Controls */}
          <div className="tc-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Mic className="h-4 w-4 text-teal-600" />
                Simulated Recorder
              </h2>
              <StatusBadge
                label={
                  recState === 'recording'
                    ? 'Recording (Sim)'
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

            <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-teal-950 p-5 text-center space-y-4 shadow-[0_18px_36px_-12px_rgba(15,23,42,0.45),0_1px_0_rgba(255,255,255,0.12)_inset]">
              <div className="font-mono text-4xl font-bold tracking-wider text-white drop-shadow">
                {formatTimer(elapsedSec)}
              </div>

              {/* Waveform */}
              <div className="flex h-14 items-center justify-center gap-1">
                {bars.map((height, idx) => (
                  <span
                    key={idx}
                    style={{
                      height: `${Math.round(height * 100)}%`,
                      animationDelay: `${idx * 0.06}s`,
                      animationPlayState: recState === 'recording' ? 'running' : 'paused',
                    }}
                    className={`w-1.5 rounded-full transition-colors ${
                      recState === 'recording'
                        ? 'bg-teal-400 shadow-[0_0_10px_rgba(45,212,191,0.65)] waveform-bar'
                        : recState === 'paused'
                        ? 'bg-amber-400/70'
                        : 'bg-slate-600'
                    }`}
                  />
                ))}
              </div>
              <div className="space-y-1.5">
                <p className="text-[11px] text-slate-300">
                  {hasConsent
                    ? recState === 'recording'
                      ? `Live streaming turn ${visibleCount} of ${transcript.length}...`
                      : 'Ready — click Start Sim to replay live capture'
                    : 'Locked — enable consent toggle above'}
                </p>
                {recState === 'recording' && (
                  <div className="mx-auto h-1.5 w-40 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-teal-400 transition-all duration-500"
                      style={{ width: `${Math.round((visibleCount / transcript.length) * 100)}%` }}
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {recState !== 'recording' ? (
                <button
                  onClick={handleStart}
                  disabled={!hasConsent}
                  className="tc-btn-primary flex-1"
                >
                  {hasConsent ? <Play className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                  {recState === 'paused' ? 'Resume Sim' : 'Start Sim'}
                </button>
              ) : (
                <button
                  onClick={() => setRecState('paused')}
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
                  Switch language to view the same simulated consultation in English, Hindi, or Marathi
                </p>
              </div>

              <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 p-1">
                <Languages className="h-4 w-4 text-slate-500 ml-1.5 mr-0.5" />
                {(['en', 'hi', 'mr'] as LanguageCode[]).map((code) => (
                  <button
                    key={code}
                    onClick={() => setTranscriptLang(code)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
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
                        ? 'border-slate-900 bg-slate-900 text-white'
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
              {filteredLines.map((line) => (
                <div
                  key={line.id}
                  className={`rounded-xl border p-4 transition-all tc-fade-up hover:shadow-md ${
                    line.speaker === 'Doctor'
                      ? 'border-slate-200 bg-slate-50/80'
                      : 'border-teal-200/80 bg-teal-50/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2">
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
                    <button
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
                  <p className="text-sm leading-relaxed text-slate-800">{line.text[transcriptLang]}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
