
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CalendarPlus,
  ClipboardCheck,
  FileHeart,
  FileText,
  History,
  LayoutDashboard,
  LockKeyhole,
  MessageSquareText,
  Mic,
  Pill,
  Radio,
  ScanLine,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserRound,
  X,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
}) => {
  const {
    patients,
    documents,
    activePatientId,
    currentRole,
    securitySettings,
    setActivePatientId,
    openSourceViewer,
  } = useTraceCare();

  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const navigate = useNavigate();

  const isPatientScoped =
    currentRole === 'patient' && securitySettings.enforceStrictRBAC;

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  const pages = useMemo(
    () =>
      [
        {
          label: 'Doctor Dashboard',
          hint: 'Appointments & overview',
          to: '/doctor',
          icon: LayoutDashboard,
          clinicianOnly: true,
        },
        {
          label: 'AI Clinical Summary',
          hint: 'Evidence-cited synthesis',
          to: '/summary',
          icon: Sparkles,
          clinicianOnly: false,
        },
        {
          label: 'Clinic Recording',
          hint: 'Record clinic visit, review insights & send PDF',
          to: '/recording',
          icon: Radio,
          clinicianOnly: true,
        },
        {
          label: 'Consultation Memory',
          hint: 'Consent & live transcript',
          to: '/consultation',
          icon: Mic,
          clinicianOnly: true,
        },
        {
          label: 'SOAP Notes',
          hint: 'Draft, edit & approve',
          to: '/soap',
          icon: ClipboardCheck,
          clinicianOnly: true,
        },
        {
          label: 'Ask Patient Record',
          hint: 'Grounded record chat',
          to: '/ask',
          icon: MessageSquareText,
          clinicianOnly: false,
        },
        {
          label: 'Safety & Conflicts',
          hint: 'Cross-document checks',
          to: '/safety',
          icon: AlertTriangle,
          clinicianOnly: true,
        },
        {
          label: 'Book Appointment',
          hint: 'AI-categorized doctor booking (Allopathy, Homeopathy, Ayurvedic)',
          to: '/appointments',
          icon: CalendarPlus,
          clinicianOnly: false,
        },
        {
          label: 'Patient Portal',
          hint: 'Multilingual care portal',
          to: '/portal',
          icon: UserRound,
          clinicianOnly: false,
        },
        {
          label: 'Medicine & Adherence Hub',
          hint: 'Smart snooze, caregiver sync & refill costs',
          to: '/adherence',
          icon: Pill,
          clinicianOnly: false,
        },
        {
          label: 'Follow-Up Reminders',
          hint: 'Dual-gate delivery',
          to: '/reminders',
          icon: BellRing,
          clinicianOnly: false,
        },
        {
          label: 'Health Progress',
          hint: 'Trends & adherence charts',
          to: '/progress',
          icon: TrendingUp,
          clinicianOnly: false,
        },

        // Ask My Health History
        {
          label: 'Ask My Health History',
          hint: '6-month summary, comparisons & timeline',
          to: '/health-history',
          icon: History,
          clinicianOnly: false,
        },

        // AI Medical Report Scanner
        {
          label: 'AI Medical Report Scanner',
          hint: 'Scan PDF, JPG & PNG lab reports locally',
          to: '/scanner',
          icon: ScanLine,
          clinicianOnly: false,
        },

        {
          label: 'Admin & Audit',
          hint: 'Compliance & queue',
          to: '/admin',
          icon: ShieldCheck,
          clinicianOnly: true,
        },
        {
          label: 'Security Center',
          hint: '2FA, sessions, RBAC & password',
          to: '/security',
          icon: LockKeyhole,
          clinicianOnly: false,
        },
      ].filter((p) => !isPatientScoped || !p.clinicianOnly),
    [isPatientScoped]
  );

  const q = query.trim().toLowerCase();

  const matchedPages = useMemo(
    () =>
      pages.filter(
        (p) =>
          !q ||
          p.label.toLowerCase().includes(q) ||
          p.hint.toLowerCase().includes(q)
      ),
    [pages, q]
  );

  const matchedPatients = useMemo(
    () =>
      (
        isPatientScoped
          ? patients.filter((p) => p.id === activePatientId)
          : patients
      ).filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.mrn.toLowerCase().includes(q) ||
          p.primaryConditions.some((c) => c.toLowerCase().includes(q))
      ),
    [patients, q, isPatientScoped, activePatientId]
  );

  const matchedDocs = useMemo(
    () =>
      (
        isPatientScoped
          ? documents.filter((d) => d.patientId === activePatientId)
          : documents
      )
        .filter(
          (d) =>
            !q ||
            d.title.toLowerCase().includes(q) ||
            d.type.toLowerCase().includes(q)
        )
        .slice(0, 4),
    [documents, q, isPatientScoped, activePatientId]
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-navy-900/45 pt-20 px-4 backdrop-blur-[3px] no-print"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-[0_30px_80px_-20px_rgba(15,23,42,0.45)] overflow-hidden tc-modal-3d"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3.5">
          <Search className="h-4 w-4 text-teal-600 shrink-0" />

          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search patients, pages, MRN, or clinical documents..."
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
          />

          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close quick jump"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[420px] overflow-y-auto p-3 space-y-4">
          {matchedPatients.length > 0 && (
            <div className="space-y-1">
              <p className="px-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                Patients
              </p>

              {matchedPatients.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    setActivePatientId(p.id);
                    navigate(`/patients/${p.id}`);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-teal-50/80 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-xs font-bold text-white tc-icon-3d">
                      {p.avatarInitials}
                    </span>

                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {p.name}
                      </p>

                      <p className="text-[11px] text-slate-500 truncate">
                        {p.mrn} · {p.primaryConditions.join(', ')}
                      </p>
                    </div>
                  </div>

                  <FileHeart className="h-4 w-4 text-teal-600 shrink-0" />
                </button>
              ))}
            </div>
          )}

          {matchedPages.length > 0 && (
            <div className="space-y-1">
              <p className="px-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                Workspace Modules
              </p>

              {matchedPages.map((pg) => {
                const Icon = pg.icon;

                return (
                  <button
                    key={pg.to}
                    onClick={() => {
                      navigate(pg.to);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-slate-100 transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-50 text-teal-700 border border-teal-200/60">
                        <Icon className="h-3.5 w-3.5" />
                      </span>

                      <div>
                        <p className="text-sm font-medium text-slate-900">
                          {pg.label}
                        </p>

                        <p className="text-[11px] text-slate-500">
                          {pg.hint}
                        </p>
                      </div>
                    </div>

                    <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
                  </button>
                );
              })}
            </div>
          )}

          {matchedDocs.length > 0 && (
            <div className="space-y-1">
              <p className="px-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                Source Documents
              </p>

              {matchedDocs.map((d) => (
                <button
                  key={d.id}
                  onClick={() => {
                    setActivePatientId(d.patientId);

                    openSourceViewer({
                      sourceId: d.id,
                      label: `[${d.type}, ${d.fullText[0]?.pageOrTime ?? 'p.1'}]`,
                      pageOrTime: d.fullText[0]?.pageOrTime ?? 'p.1',
                      highlightSnippet:
                        d.fullText[0]?.highlightTokens?.[0] ?? '',
                    });

                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-amber-50/70 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="h-4 w-4 text-slate-500 shrink-0" />

                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {d.title}
                      </p>

                      <p className="text-[11px] text-slate-500">
                        {d.type} · {d.date}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-2 text-[11px] text-slate-500">
          <span>
            Quick navigation across patients, modules &amp; evidence
          </span>

          <span className="font-mono text-[10px] bg-white border border-slate-200 rounded px-1.5 py-0.5">
            ESC
          </span>
        </div>
      </div>
    </div>
  );
};
