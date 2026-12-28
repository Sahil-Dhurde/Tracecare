import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  BellRing,
  ChevronDown,
  ClipboardCheck,
  HelpCircle,
  Lock,
  LogOut,
  Menu,
  Presentation,
  RotateCcw,
  Search,
  SlidersHorizontal,
  UserCheck,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { UserRole } from '../types';

interface TopBarProps {
  onOpenMobileNav: () => void;
  onOpenCommand: () => void;
  onOpenTour: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ onOpenMobileNav, onOpenCommand, onOpenTour }) => {
  const {
    currentRole,
    currentUser,
    patients,
    activePatientId,
    setActivePatientId,
    loginAsRole,
    logout,
    lockSession,
    resetDemoData,
    conflicts,
    soapNotes,
    reminders,
    securitySettings,
    showToast,
  } = useTraceCare();
  const navigate = useNavigate();
  const location = useLocation();
  const isDoctorDashboard = location.pathname === '/doctor';

  const [notifOpen, setNotifOpen] = useState(false);
  const [demoMenuOpen, setDemoMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const isPatientScoped = currentRole === 'patient' && securitySettings.enforceStrictRBAC;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setDemoMenuOpen(false);
        setHelpOpen(false);
        setConfirmReset(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const openConflicts = conflicts.filter(
    (c) =>
      c.status === 'Needs Doctor Verification' &&
      (!isPatientScoped || c.patientId === activePatientId)
  );
  const pendingNotes = isPatientScoped
    ? []
    : Object.values(soapNotes).filter(
        (s) => s.status === 'Pending Review' || s.status === 'Draft'
      );
  const readyReminders = reminders.filter(
    (r) =>
      r.doctorApproved &&
      r.patientConfirmed &&
      r.deliveryStatus !== 'Delivered (Simulated)' &&
      (!isPatientScoped || r.patientId === activePatientId)
  );
  const alertCount = openConflicts.length + pendingNotes.length + readyReminders.length;

  const handleRoleSwitch = (role: UserRole) => {
    if (role === currentRole) return;
    if (
      securitySettings.enforceStrictRBAC &&
      currentRole === 'patient' &&
      (role === 'doctor' || role === 'admin')
    ) {
      showToast(`Strict RBAC active — sign in with a ${role} account to switch.`, 'warning');
      return;
    }
    loginAsRole(role);
    setDemoMenuOpen(false);
    if (role === 'doctor') navigate('/doctor');
    else if (role === 'patient') navigate('/appointments');
    else navigate('/admin');
  };

  const closeAllMenus = () => {
    setNotifOpen(false);
    setDemoMenuOpen(false);
    setHelpOpen(false);
    setConfirmReset(false);
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-2 sm:gap-3 border-b border-slate-200 bg-white px-3.5 sm:px-5 lg:px-6 no-print">
      {/* Left: Mobile Drawer Button, Search, Context Patient Switcher */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenMobileNav}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-4.5 w-4.5" />
        </button>

        {/* Mobile Search Icon */}
        <button
          type="button"
          onClick={onOpenCommand}
          className="inline-flex sm:hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          aria-label="Search patients and pages"
        >
          <Search className="h-4 w-4 text-teal-600" />
        </button>

        {/* Desktop Quick Search Trigger (Ctrl+K) */}
        <button
          type="button"
          onClick={onOpenCommand}
          className="hidden sm:flex items-center justify-between gap-2 w-48 lg:w-60 xl:w-80 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-600 hover:border-teal-500 hover:bg-white transition-colors"
          aria-label="Open quick search (Ctrl+K)"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="h-3.5 w-3.5 text-teal-600 shrink-0" />
            <span className="truncate">Search patients, records...</span>
          </span>
          <kbd className="hidden lg:inline-block rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-500">
            Ctrl K
          </kbd>
        </button>

        {/* Hide redundant patient switcher on /doctor where the queue IS the single selector */}
        {!isDoctorDashboard && (
          <div className="hidden md:flex items-center gap-2 min-w-0">
            <label
              htmlFor="patient-switcher"
              className="text-xs font-medium text-slate-500 whitespace-nowrap"
            >
              Patient
            </label>
            <select
              id="patient-switcher"
              value={activePatientId}
              onChange={(e) => setActivePatientId(e.target.value)}
              disabled={isPatientScoped}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:opacity-70 max-w-[200px] lg:max-w-none"
            >
              {(isPatientScoped
                ? patients.filter((p) => p.id === activePatientId)
                : patients
              ).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.mrn})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Right: Alerts, Help, Demo Controls Menu, Lock, Profile */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Notifications Popover */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              const next = !notifOpen;
              closeAllMenus();
              setNotifOpen(next);
            }}
            aria-label={`Clinical alerts (${alertCount} pending)`}
            aria-expanded={notifOpen}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:border-teal-400 hover:text-teal-700 transition-colors"
            title="Clinical Alerts"
          >
            <Bell className="h-4 w-4" />
            {alertCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white tabular-nums">
                {alertCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setNotifOpen(false)} />
              <div
                role="region"
                aria-label="Action Center alerts"
                className="fixed inset-x-3 top-[68px] sm:inset-x-auto sm:top-auto sm:absolute sm:right-0 sm:mt-2 z-40 sm:w-80 rounded-xl border border-slate-200 bg-white shadow-popover overflow-hidden tc-fade-up"
              >
                <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                  <span className="text-xs font-bold text-slate-900">Action Center</span>
                  <span className="text-xs font-semibold text-teal-700 tabular-nums">
                    {alertCount} pending
                  </span>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {openConflicts.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setActivePatientId(c.patientId);
                        navigate('/safety');
                        setNotifOpen(false);
                      }}
                      className="flex w-full items-start gap-2.5 px-4 py-3 text-left hover:bg-rose-50 transition-colors"
                    >
                      <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900">{c.medicationName}</p>
                        <p className="text-xs text-slate-600">
                          {c.patientName} · Verification required
                        </p>
                      </div>
                    </button>
                  ))}
                  {pendingNotes.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setActivePatientId(n.patientId);
                        navigate('/soap');
                        setNotifOpen(false);
                      }}
                      className="flex w-full items-start gap-2.5 px-4 py-3 text-left hover:bg-amber-50 transition-colors"
                    >
                      <ClipboardCheck className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900">SOAP Note {n.status}</p>
                        <p className="text-xs text-slate-600">
                          {n.patientName} · v{n.version}
                        </p>
                      </div>
                    </button>
                  ))}
                  {readyReminders.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setActivePatientId(r.patientId);
                        navigate('/reminders');
                        setNotifOpen(false);
                      }}
                      className="flex w-full items-start gap-2.5 px-4 py-3 text-left hover:bg-teal-50 transition-colors"
                    >
                      <BellRing className="h-4 w-4 text-teal-600 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900">{r.title}</p>
                        <p className="text-xs text-slate-600">{r.patientName} · Ready to send</p>
                      </div>
                    </button>
                  ))}
                  {alertCount === 0 && (
                    <p className="px-4 py-6 text-center text-xs text-slate-500">
                      All clinical alerts cleared.
                    </p>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Keyboard Shortcuts & Help */}
        <div className="relative hidden sm:block">
          <button
            type="button"
            onClick={() => {
              const next = !helpOpen;
              closeAllMenus();
              setHelpOpen(next);
            }}
            aria-label="Keyboard shortcuts and help"
            aria-expanded={helpOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:border-teal-400 hover:text-teal-700 transition-colors"
            title="Shortcuts & Help"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
          {helpOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setHelpOpen(false)} />
              <div className="absolute right-0 mt-2 z-40 w-72 rounded-xl border border-slate-200 bg-white p-4 shadow-popover tc-fade-up space-y-2.5">
                <p className="text-xs font-bold text-slate-900">Keyboard Shortcuts</p>
                <div className="space-y-1.5 text-xs text-slate-600">
                  <div className="flex items-center justify-between">
                    <span>Global quick search</span>
                    <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                      Ctrl K
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Next / prev patient</span>
                    <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                      J / K
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Prescribe tab (Dashboard)</span>
                    <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                      P
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Close modal / viewer</span>
                    <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                      Esc
                    </kbd>
                  </div>
                </div>
                <p className="border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                  AI summaries are draft aids backed by synthetic demo records. The physician verifies every decision.
                </p>
              </div>
            </>
          )}
        </div>

        {/* Demo Controls Popover (tucks Pitch Guide, Role Switch, Reset out of primary chrome) */}
        <div className="relative hidden md:block">
          <button
            type="button"
            onClick={() => {
              const next = !demoMenuOpen;
              closeAllMenus();
              setDemoMenuOpen(next);
            }}
            aria-expanded={demoMenuOpen}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-teal-400 hover:text-teal-700 transition-colors"
            title="Demo mode controls"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-teal-600" />
            <span>Demo</span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
          </button>

          {demoMenuOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => { setDemoMenuOpen(false); setConfirmReset(false); }} />
              <div className="absolute right-0 mt-2 z-40 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-popover tc-fade-up space-y-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5 px-1">
                    Switch Role View
                  </p>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
                    {(['doctor', 'patient', 'admin'] as UserRole[]).map((role) => {
                      const blocked =
                        securitySettings.enforceStrictRBAC &&
                        currentRole === 'patient' &&
                        role !== 'patient';
                      return (
                        <button
                          key={role}
                          type="button"
                          disabled={blocked}
                          onClick={() => handleRoleSwitch(role)}
                          aria-pressed={currentRole === role}
                          className={`rounded-md py-1.5 text-xs font-semibold capitalize transition-colors ${
                            currentRole === role
                              ? 'bg-white text-slate-900 shadow-sm'
                              : blocked
                              ? 'text-slate-500/60 cursor-not-allowed'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {role}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-2 space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setDemoMenuOpen(false);
                      onOpenTour();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-800 hover:bg-teal-50 hover:text-teal-800 transition-colors"
                  >
                    <Presentation className="h-4 w-4 text-teal-600" />
                    Open 3-Min Pitch Guide
                  </button>

                  {!confirmReset ? (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 transition-colors"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Reset Demo Workspace Data
                    </button>
                  ) : (
                    <div className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 space-y-2">
                      <p className="text-xs font-semibold text-rose-900">
                        Erase all local changes and restore seed records?
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            resetDemoData();
                            setConfirmReset(false);
                            setDemoMenuOpen(false);
                          }}
                          className="flex-1 rounded-md bg-rose-600 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                        >
                          Confirm Reset
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="flex-1 rounded-md border border-slate-300 bg-white py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => lockSession('Manual lock from TopBar')}
          aria-label="Lock session screen"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:border-teal-400 hover:text-teal-700 transition-colors"
          title="Lock session"
        >
          <Lock className="h-4 w-4" />
        </button>

        {/* User Profile & Sign Out */}
        <div className="flex items-center gap-2 border-l border-slate-200 pl-2 sm:pl-2.5">
          <div className="hidden lg:block text-right leading-tight">
            <p className="text-xs font-semibold text-slate-900">{currentUser.name}</p>
            <p className="text-[11px] font-medium text-slate-500 capitalize flex items-center justify-end gap-1">
              <UserCheck className="h-3 w-3 text-teal-600" />
              {currentRole}
            </p>
          </div>
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-xs font-bold text-white"
            aria-hidden="true"
          >
            {currentUser.avatarInitials}
          </div>
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/login');
            }}
            aria-label="Sign out"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-rose-50 hover:text-rose-700 transition-colors"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
