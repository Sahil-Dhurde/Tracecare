
import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BellRing,
  ClipboardCheck,
  FileHeart,
  History,
  LayoutDashboard,
  LockKeyhole,
  MessageSquareText,
  Mic,
  Pill,
  Radio,
  ScanLine,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserRound,
} from 'lucide-react';

import { useTraceCare } from '../context/TraceCareContext';
import { BackendHealth, fetchBackendHealth } from '../utils/apiClient';

interface NavItem {
  to: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  badge?: number;
  badgeTone?: 'rose' | 'teal' | 'amber';
}

export const Sidebar: React.FC<{ onNavigate?: () => void }> = ({
  onNavigate,
}) => {
  const {
    currentRole,
    conflicts,
    activePatient,
    patients,
    activePatientId,
    setActivePatientId,
    reminders,
    scannedReports,
    clinicVisitRecordings,
  } = useTraceCare();

  const [apiHealth, setApiHealth] =
    useState<BackendHealth | null>(null);

  useEffect(() => {
    let active = true;

    fetchBackendHealth()
      .then((res) => {
        if (active) setApiHealth(res);
      })
      .catch(() => {
        if (active) setApiHealth(null);
      });

    return () => {
      active = false;
    };
  }, []);

  const pendingConflicts = conflicts.filter(
    (c) =>
      c.patientId === activePatient.id &&
      c.status === 'Needs Doctor Verification'
  ).length;

  const pendingReminders = reminders.filter(
    (r) => r.deliveryStatus !== 'Delivered (Simulated)'
  ).length;

  const pendingScannerReviews = (scannedReports ?? []).filter(
    (r) =>
      r.reviewStatus === 'Pending Doctor Review' &&
      (currentRole !== 'patient' || r.patientId === activePatient.id)
  ).length;

  const pendingRecordingReviews = (clinicVisitRecordings ?? []).filter(
    (r) => r.status === 'Pending Doctor Review' || r.status === 'Draft'
  ).length;

  const lowStockCount = activePatient.adherenceChecklist.filter(
    (d) =>
      typeof d.pillsRemaining === 'number' &&
      d.pillsRemaining <= (d.refillThreshold ?? 7)
  ).length;

  // Clinical workspace navigation
  const clinicalNav: NavItem[] = [
    {
      to: '/doctor',
      label: 'Doctor Dashboard',
      icon: LayoutDashboard,
    },
    {
      to: `/patients/${activePatient.id}`,
      label: 'Patient Health Record',
      icon: FileHeart,
    },
    {
      to: '/summary',
      label: 'AI Clinical Summary',
      icon: Sparkles,
    },
    {
      to: '/recording',
      label: 'Clinic Recording',
      icon: Radio,
      badge:
        pendingRecordingReviews > 0
          ? pendingRecordingReviews
          : undefined,
      badgeTone: 'amber',
    },
    {
      to: '/consultation',
      label: 'Consultation Memory',
      icon: Mic,
    },
    {
      to: '/soap',
      label: 'SOAP Notes',
      icon: ClipboardCheck,
    },
    {
      to: '/ask',
      label: 'Ask Patient Record',
      icon: MessageSquareText,
    },
    {
      to: '/safety',
      label: 'Safety & Conflicts',
      icon: AlertTriangle,
      badge: pendingConflicts > 0 ? pendingConflicts : undefined,
      badgeTone: 'rose',
    },
  ];

  // Care and governance navigation
  const careNav: NavItem[] = [
    {
      to: '/portal',
      label: 'Patient Portal',
      icon: UserRound,
    },
    {
      to: '/adherence',
      label: 'Medicine & Adherence',
      icon: Pill,
      badge: lowStockCount > 0 ? lowStockCount : undefined,
      badgeTone: 'amber',
    },
    {
      to: '/reminders',
      label: 'Follow-Up Reminders',
      icon: BellRing,
      badge: pendingReminders > 0 ? pendingReminders : undefined,
      badgeTone: 'amber',
    },
    {
      to: '/progress',
      label: 'Health Progress',
      icon: TrendingUp,
    },

    // Feature 1: Ask Health History
    {
      to: '/health-history',
      label: 'Ask Health History',
      icon: History,
    },

    // Feature 2: AI Medical Report Scanner
    {
      to: '/scanner',
      label: 'Report Scanner',
      icon: ScanLine,
      badge:
        pendingScannerReviews > 0
          ? pendingScannerReviews
          : undefined,
      badgeTone: 'teal',
    },
    {
      to: '/admin',
      label: 'Admin & Audit',
      icon: ShieldCheck,
    },
    {
      to: '/security',
      label: 'Security Center',
      icon: LockKeyhole,
    },
  ];

  // Render navigation groups
  const renderGroup = (title: string, items: NavItem[]) => (
    <div className="space-y-1">
      <p className="px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">
        {title}
      </p>

      {items.map((item) => {
        const Icon = item.icon;

        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `group flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-200 ${
                isActive
                  ? 'tc-nav-active-3d text-teal-800 translate-x-1'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 border border-transparent hover:translate-x-1'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-all ${
                      isActive
                        ? 'bg-teal-600 text-white tc-icon-3d'
                        : 'bg-slate-100 text-slate-500 group-hover:bg-white group-hover:text-teal-700 group-hover:shadow-sm'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>

                  <span className="truncate">{item.label}</span>
                </span>

                {item.badge !== undefined && (
                  <span
                    className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-bold shadow-sm ${
                      item.badgeTone === 'rose'
                        ? 'bg-rose-500 text-white'
                        : item.badgeTone === 'amber'
                          ? 'bg-amber-400 text-amber-950'
                          : 'bg-teal-600 text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </>
            )}
          </NavLink>
        );
      })}
    </div>
  );

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-slate-200/90 bg-white/95 backdrop-blur shadow-[6px_0_24px_-16px_rgba(15,23,42,0.12)] no-print z-20">

      {/* TraceCare Branding */}
      <div className="flex items-center gap-3 border-b border-slate-200/80 px-5 py-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white tc-avatar-3d">
          <Activity className="h-5 w-5" />
        </div>

        <div className="min-w-0">
          <p className="text-base font-extrabold tracking-tight text-slate-900 leading-none">
            TraceCare
          </p>

          <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-teal-700 truncate">
            Clinical AI Workspace
          </p>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">

        {/* Mobile Patient Selector */}
        <div className="md:hidden px-1">
          <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Active Patient
          </label>

          <select
            value={activePatientId}
            onChange={(e) => setActivePatientId(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800"
          >
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.mrn})
              </option>
            ))}
          </select>
        </div>

        {currentRole === 'patient' ? (
          <>
            {renderGroup('Patient Experience', [
              careNav[0],
              careNav[4],
              careNav[1],
              careNav[2],
              careNav[3],
              careNav[5],
              careNav[7],
            ])}

            {renderGroup('Shared Views', [
              clinicalNav[1],
              clinicalNav[2],
            ])}
          </>
        ) : (
          <>
            {renderGroup('Clinical Workspace', clinicalNav)}

            {renderGroup('Care & Governance', careNav)}
          </>
        )}
      </div>

      {/* Backend Connection Status */}
      <div className="border-t border-slate-200/80 px-4 py-3.5 bg-slate-50/60">
        <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
          <span
            className="inline-flex items-center gap-1.5"
            title={
              apiHealth
                ? `Connected to FastAPI (${apiHealth.database}${apiHealth.pgvector_enabled ? ' + pgvector' : ''})`
                : 'Running in standalone client-side localStorage mode'
            }
          >
            <span
              className={`h-2 w-2 rounded-full ${
                apiHealth
                  ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]'
                  : 'bg-teal-500 shadow-[0_0_8px_rgba(68,87,212,0.55)]'
              }`}
            />

            {apiHealth
              ? apiHealth.pgvector_enabled
                ? 'FastAPI · pgvector'
                : 'FastAPI · Live'
              : 'Local Mode Ready'}
          </span>

          <span className="font-mono text-[10px] text-slate-400">
            v1.0
          </span>
        </div>
      </div>
    </aside>
  );
};
