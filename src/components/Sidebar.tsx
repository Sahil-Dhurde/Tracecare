import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BellRing,
  CalendarPlus,
  ChevronDown,
  ClipboardCheck,
  FileHeart,
  History,
  LayoutDashboard,
  LockKeyhole,
  MessageSquareText,
  Mic,
  PanelLeftClose,
  PanelLeftOpen,
  Pill,
  Radio,
  Presentation,
  ScanLine,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserRound,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { BackendHealth, fetchBackendHealth } from '../utils/apiClient';
import { UserRole } from '../types';

interface NavItem {
  to: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  badge?: number;
  badgeTone?: 'rose' | 'teal' | 'amber';
}

interface SidebarProps {
  onNavigate?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onOpenTour?: () => void;
  onOpenCommand?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  onNavigate,
  collapsed = false,
  onToggleCollapse,
  onOpenTour,
  onOpenCommand,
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
    loginAsRole,
    securitySettings,
    showToast,
  } = useTraceCare();
  const navigate = useNavigate();

  const [apiHealth, setApiHealth] = useState<BackendHealth | null>(null);
  const [secondaryOpen, setSecondaryOpen] = useState(true);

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

  // Primary clinical workflow items (concise core list)
  const coreClinicalNav: NavItem[] = [
    { to: '/doctor', label: 'Doctor Dashboard', icon: LayoutDashboard },
    {
      to: currentRole === 'patient' ? `/patients/${activePatient.id}` : '/records',
      label: 'Patient Records',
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
    { to: '/summary', label: 'AI Summary', icon: Sparkles },
    { to: '/consultation', label: 'Consultation', icon: Mic },
    { to: '/soap', label: 'SOAP Notes', icon: ClipboardCheck },
    {
      to: '/safety',
      label: 'Safety & Conflicts',
      icon: AlertTriangle,
      badge: pendingConflicts > 0 ? pendingConflicts : undefined,
      badgeTone: 'rose',
    },
  ];

  // Secondary tools & governance (collapsible to lower cognitive load)
  const toolsAndGovNav: NavItem[] = [
    { to: '/ask', label: 'Ask Record', icon: MessageSquareText },
    { to: '/health-history', label: 'Health History', icon: History },
    {
      to: '/scanner',
      label: 'Report Scanner',
      icon: ScanLine,
      badge: pendingScannerReviews > 0 ? pendingScannerReviews : undefined,
      badgeTone: 'teal',
    },
    { to: '/portal', label: 'Patient Portal', icon: UserRound },
    {
      to: '/adherence',
      label: 'Med Tracker',
      icon: Pill,
      badge: lowStockCount > 0 ? lowStockCount : undefined,
      badgeTone: 'amber',
    },
    {
      to: '/reminders',
      label: 'Reminders',
      icon: BellRing,
      badge: pendingReminders > 0 ? pendingReminders : undefined,
      badgeTone: 'amber',
    },
    { to: '/progress', label: 'Health Progress', icon: TrendingUp },
    { to: '/admin', label: 'Admin & Audit', icon: ShieldCheck },
    { to: '/security', label: 'Security Center', icon: LockKeyhole },
  ];

  const patientPrimaryNav: NavItem[] = [
    { to: '/appointments', label: 'Book Appointment', icon: CalendarPlus },
    { to: '/portal', label: 'Patient Portal', icon: UserRound },
    {
      to: '/adherence',
      label: 'Medicine Tracker',
      icon: Pill,
      badge: lowStockCount > 0 ? lowStockCount : undefined,
      badgeTone: 'amber',
    },
    {
      to: '/reminders',
      label: 'Reminders',
      icon: BellRing,
      badge: pendingReminders > 0 ? pendingReminders : undefined,
      badgeTone: 'amber',
    },
    { to: '/health-history', label: 'Ask Health History', icon: History },
    {
      to: '/scanner',
      label: 'Report Scanner',
      icon: ScanLine,
      badge: pendingScannerReviews > 0 ? pendingScannerReviews : undefined,
      badgeTone: 'teal',
    },
    { to: '/progress', label: 'Health Progress', icon: TrendingUp },
  ];

  const patientSharedNav: NavItem[] = [
    { to: `/patients/${activePatient.id}`, label: 'My Health Record', icon: FileHeart },
    { to: '/summary', label: 'AI Summary', icon: Sparkles },
    { to: '/security', label: 'Security Center', icon: LockKeyhole },
  ];

  const handleMobileRoleSwitch = (role: UserRole) => {
    if (role === currentRole) return;
    if (securitySettings.enforceStrictRBAC && currentRole === 'patient' && role !== 'patient') {
      showToast(`Strict RBAC active — sign in with a ${role} account to switch.`, 'warning');
      return;
    }
    loginAsRole(role);
    onNavigate?.();
    if (role === 'doctor') navigate('/doctor');
    else if (role === 'patient') navigate('/appointments');
    else navigate('/admin');
  };

  const renderLink = (item: NavItem) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        onClick={onNavigate}
        title={collapsed ? item.label : undefined}
        aria-label={collapsed ? item.label : undefined}
        className={({ isActive }) =>
          `group relative flex items-center ${
            collapsed ? 'justify-center px-2 py-2.5' : 'justify-between gap-2 px-3 py-2'
          } rounded-lg text-[13px] font-medium transition-colors border ${
            isActive
              ? 'bg-navy-800 border-navy-700 text-white'
              : 'border-transparent text-slate-200/85 hover:bg-navy-800/60 hover:text-white'
          }`
        }
      >
        {({ isActive }) => (
          <>
            <span className={`flex items-center ${collapsed ? 'justify-center' : 'gap-2.5 min-w-0'}`}>
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isActive ? 'text-teal-300' : 'text-teal-200/65 group-hover:text-teal-200'
                }`}
              />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </span>

            {item.badge !== undefined &&
              (collapsed ? (
                <span
                  className={`absolute top-1.5 right-1.5 h-2 w-2 rounded-full ${
                    item.badgeTone === 'rose'
                      ? 'bg-rose-400'
                      : item.badgeTone === 'amber'
                      ? 'bg-amber-300'
                      : 'bg-teal-300'
                  }`}
                />
              ) : (
                <span
                  className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums ${
                    item.badgeTone === 'rose'
                      ? 'bg-rose-600 text-white'
                      : item.badgeTone === 'amber'
                      ? 'bg-amber-300 text-amber-950'
                      : 'bg-teal-500 text-white'
                  }`}
                >
                  {item.badge}
                </span>
              ))}
          </>
        )}
      </NavLink>
    );
  };

  return (
    <aside
      aria-label="Primary sidebar"
      className={`flex h-full shrink-0 flex-col bg-navy-900 border-r border-navy-700/80 text-white no-print transition-[width] duration-200 ease-out ${
        collapsed ? 'w-[68px]' : 'w-60'
      }`}
    >
      {/* Brand Header */}
      <div
        className={`flex items-center border-b border-navy-700/80 ${
          collapsed ? 'flex-col gap-2 py-3 px-2' : 'justify-between gap-2 h-16 px-4'
        }`}
      >
        <div className={`flex items-center gap-2.5 min-w-0 ${collapsed ? 'justify-center' : ''}`}>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-white">
            <Activity className="h-4.5 w-4.5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-[15px] font-extrabold tracking-tight text-white leading-none">
                TraceCare
              </p>
              <p className="mt-1 text-[11px] font-medium text-teal-200/80 truncate">
                Clinical Workspace
              </p>
            </div>
          )}
        </div>

        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-teal-200/75 hover:bg-navy-800 hover:text-white transition-colors"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {/* Scrollable Navigation Links */}
      <nav className={`flex-1 overflow-y-auto tc-rail-scroll py-4 space-y-5 ${collapsed ? 'px-2' : 'px-3'}`}>
        {/* Mobile Quick Patient Selector + Search */}
        {!collapsed && (
          <div className="md:hidden space-y-2.5 pb-3 border-b border-navy-700/70">
            {onOpenCommand && (
              <button
                type="button"
                onClick={onOpenCommand}
                className="flex w-full items-center gap-2 rounded-lg border border-navy-700 bg-navy-800 px-3 py-2 text-xs font-medium text-teal-100 hover:bg-navy-700"
              >
                <Search className="h-3.5 w-3.5 text-teal-300" />
                Quick search...
              </button>
            )}
            <div>
              <label
                htmlFor="mobile-patient-switcher"
                className="block text-[11px] font-semibold text-teal-200/80 mb-1"
              >
                Active Patient
              </label>
              <select
                id="mobile-patient-switcher"
                value={activePatientId}
                onChange={(e) => setActivePatientId(e.target.value)}
                className="w-full rounded-lg border border-navy-700 bg-navy-800 px-2.5 py-2 text-xs font-medium text-white focus:border-teal-400 focus:outline-none"
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.mrn})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {currentRole === 'patient' ? (
          <>
            <div className="space-y-1">
              {!collapsed && (
                <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-teal-200/70">
                  Patient Care
                </p>
              )}
              {patientPrimaryNav.map(renderLink)}
            </div>
            <div className="space-y-1">
              {!collapsed ? (
                <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-teal-200/70">
                  Records &amp; Access
                </p>
              ) : (
                <div className="mx-auto my-1 h-px w-6 bg-navy-700" aria-hidden="true" />
              )}
              {patientSharedNav.map(renderLink)}
            </div>
          </>
        ) : (
          <>
            <div className="space-y-1">
              {!collapsed && (
                <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-teal-200/70">
                  Clinical
                </p>
              )}
              {coreClinicalNav.map(renderLink)}
            </div>

            <div className="space-y-1">
              {!collapsed ? (
                <button
                  type="button"
                  onClick={() => setSecondaryOpen((v) => !v)}
                  aria-expanded={secondaryOpen}
                  className="flex w-full items-center justify-between px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-teal-200/70 hover:text-teal-100"
                >
                  <span>Tools &amp; Governance</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      secondaryOpen ? '' : '-rotate-90'
                    }`}
                  />
                </button>
              ) : (
                <div className="mx-auto my-1 h-px w-6 bg-navy-700" aria-hidden="true" />
              )}
              {(collapsed || secondaryOpen) && toolsAndGovNav.map(renderLink)}
            </div>
          </>
        )}

        {/* Mobile Demo Utilities */}
        {!collapsed && (
          <div className="md:hidden pt-3 border-t border-navy-700/70 space-y-2.5">
            {onOpenTour && (
              <button
                type="button"
                onClick={onOpenTour}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-500"
              >
                <Presentation className="h-3.5 w-3.5" />
                Open Pitch Guide
              </button>
            )}
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-navy-950/60 p-1">
              {(['doctor', 'patient', 'admin'] as UserRole[]).map((role) => {
                const blocked =
                  securitySettings.enforceStrictRBAC &&
                  currentRole === 'patient' &&
                  role !== 'patient';
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => handleMobileRoleSwitch(role)}
                    disabled={blocked}
                    className={`rounded-md py-1.5 text-xs font-semibold capitalize transition-colors ${
                      currentRole === role
                        ? 'bg-teal-600 text-white'
                        : blocked
                        ? 'text-slate-400/50 cursor-not-allowed'
                        : 'text-teal-100/80 hover:bg-navy-800'
                    }`}
                  >
                    {role}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      {/* Backend Connection Footer */}
      <div className={`border-t border-navy-700/80 py-3 bg-navy-950/40 ${collapsed ? 'px-2' : 'px-4'}`}>
        {collapsed ? (
          <div
            className="flex justify-center"
            title={
              apiHealth
                ? `Connected to FastAPI (${apiHealth.database}${apiHealth.pgvector_enabled ? ' + pgvector' : ''})`
                : 'Running in local browser storage mode'
            }
          >
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                apiHealth ? 'bg-emerald-400' : 'bg-teal-400'
              }`}
            />
          </div>
        ) : (
          <div className="flex items-center justify-between text-xs text-teal-100/80">
            <span className="inline-flex items-center gap-2 min-w-0 truncate">
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  apiHealth ? 'bg-emerald-400' : 'bg-teal-400'
                }`}
              />
              <span className="truncate">
                {apiHealth
                  ? apiHealth.pgvector_enabled
                    ? 'FastAPI · pgvector'
                    : 'FastAPI Live'
                  : 'Local Demo Mode'}
              </span>
            </span>
            <span className="font-mono text-[11px] text-teal-200/70">v1.0</span>
          </div>
        )}
      </div>
    </aside>
  );
};
