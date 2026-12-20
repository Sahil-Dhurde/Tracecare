import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSearch,
  Languages,
  Settings2,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  TrendingDown,
  UserRound,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { TiltCard } from '../components/TiltCard';
import { UserRole } from '../types';

export const LoginPage: React.FC = () => {
  const { loginAsRole, setActivePatientId } = useTraceCare();
  const navigate = useNavigate();

  const roles: Array<{
    role: UserRole;
    title: string;
    name: string;
    subtitle: string;
    icon: React.FC<{ className?: string }>;
    highlights: string[];
    route: string;
    iconBg: string;
  }> = [
    {
      role: 'doctor',
      title: 'Doctor',
      name: 'Dr. Ananya Deshmukh',
      subtitle: 'Senior Consultant, Internal Medicine',
      icon: Stethoscope,
      highlights: ['Appointment queue & clinical workspace', 'Evidence-cited summaries & SOAP sign-off', 'Cross-document conflict verification'],
      route: '/doctor',
      iconBg: 'bg-teal-600',
    },
    {
      role: 'patient',
      title: 'Patient',
      name: 'Aarav Mehta',
      subtitle: 'MRN TC-2026-1042 · Personal Health Portal',
      icon: UserRound,
      highlights: ['English / Hindi / Marathi interface', 'Voice intake, uploads & consent controls', 'Medicine tracking & reminders'],
      route: '/portal',
      iconBg: 'bg-slate-900',
    },
    {
      role: 'admin',
      title: 'Clinic Admin',
      name: 'Rohan Kulkarni',
      subtitle: 'Operations & Compliance Lead',
      icon: Settings2,
      highlights: ['Live queue & staff role directory', 'Consent matrix & exportable audit logs', 'Note sign-off & delivery logs'],
      route: '/admin',
      iconBg: 'bg-indigo-600',
    },
  ];

  const handleEnter = (role: UserRole, route: string) => {
    setActivePatientId('pat-aarav');
    loginAsRole(role);
    navigate(route);
  };

  return (
    <div className="min-h-screen tc-canvas-bg flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur-md px-6 py-4 sticky top-0 z-20">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white tc-icon-3d">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <p className="text-lg font-extrabold tracking-tight text-slate-900 leading-none">
                TraceCare
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-teal-700">
                by Team MedMinds
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-2 rounded-full border border-teal-200/80 bg-teal-50/90 px-3 py-1 text-xs font-semibold text-teal-800 shadow-sm">
            <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]" />
            Interactive Clinical Workspace
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 py-10 space-y-12">
        {/* Top Hero with 3D Stacked Showcase */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5 tc-fade-up">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-teal-700 shadow-sm">
              <Sparkles className="h-3.5 w-3.5" />
              Evidence-First Clinical Intelligence
            </span>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.08]">
              The AI remembers.
              <span className="block text-teal-600">The doctor decides.</span>
            </h1>
            <p className="text-base leading-relaxed text-slate-600 max-w-xl">
              TraceCare unites consent-first consultation memory, clickable source citations,
              cross-document medication safety verification, and multilingual patient follow-ups
              in one unified healthcare workspace.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs font-medium text-slate-700">
              <div className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2 shadow-sm">
                <FileSearch className="h-4 w-4 text-teal-600 shrink-0" />
                <span>Cited Evidence</span>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2 shadow-sm">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>Consent Gated</span>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2 shadow-sm">
                <Languages className="h-4 w-4 text-indigo-600 shrink-0" />
                <span>EN · HI · MR</span>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                onClick={() => handleEnter('doctor', '/doctor')}
                className="tc-btn-primary px-6 py-3 text-sm"
              >
                Launch Clinical Workspace
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => handleEnter('patient', '/portal')}
                className="tc-btn-secondary px-5 py-3 text-sm"
              >
                Open Patient Portal
              </button>
            </div>
          </div>

          {/* 3D Floating Stacked Clinical Showcase */}
          <div className="lg:col-span-6 perspective-1200 hidden sm:block">
            <div className="relative mx-auto max-w-md py-6 preserve-3d tc-iso-stack">
              {/* Base Elevated Card */}
              <div className="tc-card p-5 space-y-4 border-slate-200/90 shadow-[0_32px_70px_-20px_rgba(15,23,42,0.22)]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-xs font-bold text-white tc-icon-3d">
                      AM
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">Aarav Mehta</p>
                      <p className="text-[11px] text-slate-500">TC-2026-1042 · T2DM &amp; HTN</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Consent On
                  </span>
                </div>

                <div className="rounded-xl border border-teal-100 bg-teal-50/60 p-3 space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                    Evidence-Cited Clinical Summary
                  </p>
                  <p className="text-xs leading-relaxed text-slate-700">
                    HbA1c improved from <span className="line-through text-slate-400">8.1%</span> to{' '}
                    <strong className="text-slate-900">7.4%</strong> with preserved renal function (eGFR 82).
                  </p>
                  <span className="inline-flex items-center gap-1 rounded-md border border-teal-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-teal-800 shadow-sm">
                    <FileSearch className="h-3 w-3" /> [Lab Report, p.1]
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-lg bg-slate-50 border border-slate-100 p-2 text-center">
                    <p className="text-[10px] text-slate-500">HbA1c</p>
                    <p className="text-sm font-extrabold text-teal-700">7.4%</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-100 p-2 text-center">
                    <p className="text-[10px] text-slate-500">BP</p>
                    <p className="text-sm font-extrabold text-slate-900">134/84</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-100 p-2 text-center">
                    <p className="text-[10px] text-slate-500">Adherence</p>
                    <p className="text-sm font-extrabold text-emerald-700">86%</p>
                  </div>
                </div>
              </div>

              {/* Floating 3D Conflict Chip */}
              <div className="absolute -top-4 -right-6 w-60 rounded-2xl border border-rose-200 bg-white/95 p-3.5 shadow-[0_22px_45px_-12px_rgba(225,29,72,0.28)] backdrop-blur tc-float-slow">
                <div className="flex items-start gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-500 text-white tc-icon-3d">
                    <AlertTriangle className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-rose-900">Medication Conflict</p>
                    <p className="text-[10px] text-slate-600 mt-0.5">
                      Metformin 500 mg vs 1000 mg flagged for MD verification
                    </p>
                  </div>
                </div>
              </div>

              {/* Floating 3D Trend Chip */}
              <div className="absolute -bottom-5 -left-8 w-52 rounded-2xl border border-emerald-200 bg-white/95 p-3 shadow-[0_22px_45px_-12px_rgba(16,185,129,0.26)] backdrop-blur tc-float-alt">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white tc-icon-3d">
                    <TrendingDown className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-slate-900">Glycemic Delta</p>
                    <p className="text-[10px] font-semibold text-emerald-700">-0.7% HbA1c improvement</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 3D Role Selector Cards */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-widest text-slate-500">
              Select Workspace Role
            </h2>
            <span className="text-xs text-slate-400">Hover cards for 3D depth · Instant access</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {roles.map((r) => {
              const Icon = r.icon;
              return (
                <TiltCard
                  key={r.role}
                  intensity={8}
                  className="tc-card p-6 flex flex-col justify-between gap-5 cursor-pointer hover:border-teal-300"
                  onClick={() => handleEnter(r.role, r.route)}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className={`flex h-12 w-12 items-center justify-center rounded-2xl text-white tc-icon-3d ${r.iconBg}`}>
                        <Icon className="h-6 w-6" />
                      </div>
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                        {r.title}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-lg font-extrabold text-slate-900">{r.title} Portal</h3>
                      <p className="text-xs font-semibold text-teal-700 mt-0.5">{r.name}</p>
                      <p className="text-[11px] text-slate-500">{r.subtitle}</p>
                    </div>
                    <ul className="space-y-1.5">
                      {r.highlights.map((h, i) => (
                        <li key={i} className="flex items-center gap-2 text-xs text-slate-600">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                          {h}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleEnter(r.role, r.route);
                    }}
                    className="tc-btn-primary w-full"
                  >
                    Enter as {r.title}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </TiltCard>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
};
