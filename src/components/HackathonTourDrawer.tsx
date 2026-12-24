import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  ClipboardCheck,
  FileSearch,
  Lock,
  Mic,
  Pause,
  Play,
  Presentation,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';

interface TourChapter {
  id: number;
  title: string;
  duration: string;
  route: string;
  patientId?: string;
  icon: React.FC<{ className?: string }>;
  problem: string;
  action: string;
  script: string;
}

const PITCH_CHAPTERS: TourChapter[] = [
  {
    id: 1,
    title: 'Real-World Case: Aarav Mehta',
    duration: '0:25',
    route: '/doctor',
    patientId: 'pat-aarav',
    icon: AlertTriangle,
    problem:
      'Patients visit ERs and clinics on disconnected paper systems. When discharge doses conflict with clinic prescriptions, accidental double-dosing happens.',
    action: 'Point to the red conflict alert banner, queue, and risk chart on the Doctor Dashboard.',
    script:
      '“Meet Aarav Mehta, a 54-year-old diabetic patient discharged from City Care ER last month. Today, TraceCare flags a life-critical discrepancy before the consult even ends.”',
  },
  {
    id: 2,
    title: 'Multilingual Patient Intake',
    duration: '0:25',
    route: '/portal',
    patientId: 'pat-aarav',
    icon: UserRound,
    problem:
      'Language barriers make pre-visit symptom reporting and consent collection slow and error-prone across diverse clinics.',
    action: 'Switch language EN → हिन्दी → मराठी, show Voice Intake microphone, and check Granular Consent toggles.',
    script:
      '“Before meeting Dr. Deshmukh, Aarav submits symptoms by voice in English, Hindi, or Marathi and grants explicit consent for recording and safety checks.”',
  },
  {
    id: 3,
    title: 'Consent-Gated Consultation Memory',
    duration: '0:30',
    route: '/consultation',
    patientId: 'pat-aarav',
    icon: Mic,
    problem:
      'Doctors spend up to 40% of visits typing instead of looking at the patient — yet recording without explicit patient consent violates trust.',
    action: 'Toggle Consent Off → show recorder locks. Toggle On → click Start Sim to stream the trilingual transcript.',
    script:
      '“TraceCare physically locks recording until patient consent is active. Once enabled, it captures structured doctor–patient dialogue in English, Hindi, or Marathi.”',
  },
  {
    id: 4,
    title: '100% Evidence-Cited AI Summary',
    duration: '0:30',
    route: '/summary',
    patientId: 'pat-aarav',
    icon: FileSearch,
    problem:
      'Black-box AI summaries hallucinate dosages and omit context, making physicians afraid to trust them.',
    action: 'Click [Discharge Summary, p.1] or [Transcript, 01:49] to open the highlighted Source Evidence Viewer.',
    script:
      '“Every single clinical sentence carries a clickable proof badge. Doctors verify the exact highlighted excerpt inside the original document in one click.”',
  },
  {
    id: 5,
    title: 'Cross-Document Safety Conflict Catch',
    duration: '0:30',
    route: '/safety',
    patientId: 'pat-aarav',
    icon: ShieldCheck,
    problem:
      'ER discharge papers listed Metformin 1000 mg BID while Clinic Rx-204 listed 500 mg BID — doubling the total daily dose silently.',
    action: 'Show Side-by-Side Comparison (Source A vs Source B) and click Verify & Log (no auto-prescribing).',
    script:
      '“The AI remembers. The doctor decides. TraceCare highlights the 500 mg vs 1000 mg conflict side by side — it never prescribes automatically.”',
  },
  {
    id: 6,
    title: 'SOAP Sign-Off & Dual-Gate Reminders',
    duration: '0:25',
    route: '/soap',
    patientId: 'pat-aarav',
    icon: ClipboardCheck,
    problem:
      'Unreviewed AI drafts can leak unapproved instructions straight to patients.',
    action: 'Click Approve & Sign on SOAP Notes, then open Follow-Up Reminders to show Gate 1 (Doctor) + Gate 2 (Patient).',
    script:
      '“Only after the physician signs the SOAP note do care instructions unlock — and reminders require both doctor approval and patient confirmation.”',
  },
  {
    id: 7,
    title: 'Zero-Trust Security & Audit Trail',
    duration: '0:25',
    route: '/security',
    patientId: 'pat-aarav',
    icon: Lock,
    problem:
      'Healthcare software demands strong authentication, role isolation, PII privacy, and tamper-evident audit logs.',
    action: 'Show PBKDF2-SHA256 hashing, 6-digit 2FA, Idle Auto-Lock countdown, RBAC toggle, and CSV Audit Export (/admin).',
    script:
      '“Under the hood, every account uses 100k-iteration PBKDF2 hashing, 2FA OTP, brute-force lockout, auto-lock sessions, strict RBAC, and exportable audit logs.”',
  },
];

interface HackathonTourDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const HackathonTourDrawer: React.FC<HackathonTourDrawerProps> = ({ open, onClose }) => {
  const { setActivePatientId } = useTraceCare();
  const navigate = useNavigate();

  const [completed, setCompleted] = useState<number[]>([]);
  const [seconds, setSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const formatTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const pct = Math.round((completed.length / PITCH_CHAPTERS.length) * 100);

  const handleJump = (ch: TourChapter) => {
    if (ch.patientId) setActivePatientId(ch.patientId);
    setCompleted((prev) => (prev.includes(ch.id) ? prev : [...prev, ch.id]));
    navigate(ch.route);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[2px] no-print"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col bg-white border-l border-slate-200 shadow-[0_0_80px_-20px_rgba(15,23,42,0.45)] tc-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="tc-navy-card px-5 py-4 text-white flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-500/25 border border-teal-400/40 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-200">
              <Presentation className="h-3 w-3" />
              3-Min Hackathon Walkthrough
            </div>
            <h2 className="text-lg font-extrabold tracking-tight">Live Story: Prevented Double-Dose</h2>
            <p className="text-[11px] text-slate-300">
              Click each chapter to jump straight to the screen &amp; read the pitch line.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
            aria-label="Close pitch guide"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Pitch Stopwatch & Progress */}
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className={`font-mono text-lg font-extrabold ${
                seconds >= 180 ? 'text-rose-600' : 'text-slate-900'
              }`}
            >
              {formatTime(seconds)}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              / 03:00 target
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setTimerRunning((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-500"
            >
              {timerRunning ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              {timerRunning ? 'Pause' : 'Start Timer'}
            </button>
            <button
              onClick={() => {
                setTimerRunning(false);
                setSeconds(0);
              }}
              className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
              title="Reset stopwatch"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        </div>

        <div className="px-5 pt-3 pb-1 flex items-center gap-2 text-[11px] font-semibold text-slate-600">
          <div className="h-1.5 flex-1 rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full rounded-full bg-teal-600 transition-all" style={{ width: `${pct}%` }} />
          </div>
          <span>{completed.length}/{PITCH_CHAPTERS.length} shown</span>
        </div>

        {/* Chapters */}
        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-3">
          {PITCH_CHAPTERS.map((ch) => {
            const Icon = ch.icon;
            const done = completed.includes(ch.id);
            return (
              <div
                key={ch.id}
                className={`rounded-2xl border p-4 space-y-2.5 transition-all ${
                  done
                    ? 'border-emerald-200 bg-emerald-50/40'
                    : 'border-slate-200 bg-white hover:border-teal-300 hover:shadow-sm'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white tc-icon-3d ${
                        done ? 'bg-emerald-600' : 'bg-teal-600'
                      }`}
                    >
                      {done ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                    </span>
                    <div>
                      <p className="text-xs font-extrabold text-slate-900">
                        {ch.id}. {ch.title}
                      </p>
                      <p className="text-[10px] font-semibold text-slate-500">Suggested: {ch.duration}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleJump(ch)}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-700 transition-colors shrink-0"
                  >
                    Open <ArrowRight className="h-3 w-3" />
                  </button>
                </div>

                <p className="text-[11px] text-slate-600 leading-relaxed">
                  <strong className="text-slate-800">Problem:</strong> {ch.problem}
                </p>
                <p className="text-[11px] text-teal-800 bg-teal-50/80 border border-teal-100 rounded-lg px-2.5 py-1.5 leading-relaxed">
                  <strong>Show judges:</strong> {ch.action}
                </p>
                <p className="text-[11px] italic text-slate-700 border-l-2 border-slate-300 pl-2.5 leading-relaxed">
                  {ch.script}
                </p>
              </div>
            );
          })}

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[11px] text-slate-600 flex items-start gap-2">
            <Sparkles className="h-4 w-4 text-teal-600 shrink-0 mt-0.5" />
            <span>
              <strong>Bonus tip:</strong> Switch to <strong>Vikram Nair</strong> in the top bar to show a second conflict caught across an external ortho clinic (`Ibuprofen 400 mg` vs documented NSAID sensitivity &amp; Aspirin).
            </span>
          </div>
        </div>
      </aside>
    </div>
  );
};
