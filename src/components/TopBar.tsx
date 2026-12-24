import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  BellRing,
  ClipboardCheck,
  Lock,
  LogOut,
  Menu,
  Presentation,
  RotateCcw,
  Search,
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
  const [notifOpen, setNotifOpen] = useState(false);

  const isPatientScoped = currentRole === 'patient' && securitySettings.enforceStrictRBAC;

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
    if (securitySettings.enforceStrictRBAC && currentRole === 'patient' && (role === 'doctor' || role === 'admin')) {
      showToast(`Strict RBAC active — sign in with a ${role} account to switch.`, 'warning');
      return;
    }
    loginAsRole(role);
    if (role === 'doctor') navigate('/doctor');
    else if (role === 'patient') navigate('/portal');
    else navigate('/admin');
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/85 px-4 lg:px-6 backdrop-blur-md shadow-[0_4px_20px_-14px_rgba(15,23,42,0.12)] no-print">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <button
          onClick={onOpenMobileNav}
          className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 shadow-sm hover:bg-slate-50 lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-4 w-4" />
        </button>

        {/* Global Quick Search Trigger (Ctrl+K) */}
        <button
          onClick={onOpenCommand}
          className="hidden sm:flex items-center justify-between gap-3 w-64 xl:w-80 rounded-xl border border-slate-200 bg-slate-50/90 px-3 py-1.5 text-xs text-slate-500 shadow-[0_1px_2px_rgba(15,23,42,0.04)_inset] hover:border-teal-300 hover:bg-white transition-all"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="h-3.5 w-3.5 text-teal-600 shrink-0" />
            <span className="truncate">Search patients, records, pages...</span>
          </span>
          <kbd className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500 shadow-sm">
            Ctrl K
          </kbd>
        </button>

        <div className="hidden md:flex items-center gap-2 min-w-0">
          <label htmlFor="patient-switcher" className="text-xs font-medium text-slate-400 whitespace-nowrap">
            Patient:
          </label>
          <select
            id="patient-switcher"
            value={activePatientId}
            onChange={(e) => setActivePatientId(e.target.value)}
            disabled={isPatientScoped}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:opacity-70"
          >
            {(isPatientScoped ? patients.filter((p) => p.id === activePatientId) : patients).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.mrn})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={onOpenTour}
          className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white shadow-[0_6px_16px_-6px_rgba(15,23,42,0.45)] hover:bg-teal-700 transition-all"
          title="Open 3-minute guided hackathon pitch & story walkthrough"
        >
          <Presentation className="h-3.5 w-3.5 text-teal-300" />
          <span>Pitch Guide</span>
        </button>

        {/* Notifications Popover */}
        <div className="relative">
          <button
            onClick={() => setNotifOpen((v) => !v)}
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm hover:border-teal-300 hover:text-teal-700 transition-all"
            title="Clinical Alerts & Pending Actions"
          >
            <Bell className="h-4 w-4" />
            {alertCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow">
                {alertCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setNotifOpen(false)} />
              <div className="absolute right-0 mt-2 z-40 w-80 rounded-2xl border border-slate-200 bg-white shadow-[0_24px_60px_-15px_rgba(15,23,42,0.28)] overflow-hidden tc-fade-up">
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2.5">
                  <span className="text-xs font-bold text-slate-900">Action Center</span>
                  <span className="text-[11px] font-semibold text-teal-700">{alertCount} pending</span>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {openConflicts.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        setActivePatientId(c.patientId);
                        navigate('/safety');
                        setNotifOpen(false);
                      }}
                      className="flex w-full items-start gap-2.5 px-4 py-3 text-left hover:bg-rose-50/60"
                    >
                      <AlertTriangle className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">{c.medicationName}</p>
                        <p className="text-[11px] text-slate-500">{c.patientName} · Verification required</p>
                      </div>
                    </button>
                  ))}
                  {pendingNotes.map((n) => (
                    <button
                      key={n.id}
                      onClick={() => {
                        setActivePatientId(n.patientId);
                        navigate('/soap');
                        setNotifOpen(false);
                      }}
                      className="flex w-full items-start gap-2.5 px-4 py-3 text-left hover:bg-amber-50/60"
                    >
                      <ClipboardCheck className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">SOAP Note {n.status}</p>
                        <p className="text-[11px] text-slate-500">{n.patientName} · v{n.version}</p>
                      </div>
                    </button>
                  ))}
                  {readyReminders.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => {
                        setActivePatientId(r.patientId);
                        navigate('/reminders');
                        setNotifOpen(false);
                      }}
                      className="flex w-full items-start gap-2.5 px-4 py-3 text-left hover:bg-teal-50/60"
                    >
                      <BellRing className="h-4 w-4 text-teal-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">{r.title}</p>
                        <p className="text-[11px] text-slate-500">{r.patientName} · Ready to send</p>
                      </div>
                    </button>
                  ))}
                  {alertCount === 0 && (
                    <p className="px-4 py-6 text-center text-xs text-slate-500">All clinical alerts cleared.</p>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        <button
          onClick={() => lockSession('Manual lock from TopBar')}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm hover:border-teal-300 hover:text-teal-700 transition-all"
          title="Lock session screen"
        >
          <Lock className="h-4 w-4" />
        </button>

        <button
          onClick={resetDemoData}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50"
          title="Reset workspace data to defaults"
        >
          <RotateCcw className="h-3.5 w-3.5 text-slate-500" />
          <span className="hidden sm:inline">Reset</span>
        </button>

        <div className="hidden md:flex items-center rounded-xl border border-slate-200 bg-slate-100/90 p-0.5 shadow-[0_1px_2px_rgba(15,23,42,0.06)_inset]">
          {(['doctor', 'patient', 'admin'] as UserRole[]).map((role) => {
            const blocked = securitySettings.enforceStrictRBAC && currentRole === 'patient' && role !== 'patient';
            return (
              <button
                key={role}
                onClick={() => handleRoleSwitch(role)}
                title={blocked ? `Sign in as ${role} to switch` : `Switch to ${role}`}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize transition-all ${
                  currentRole === role
                    ? 'bg-white text-slate-900 shadow-[0_2px_6px_-2px_rgba(15,23,42,0.18)]'
                    : blocked
                    ? 'text-slate-300 cursor-not-allowed'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {role}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 border-l border-slate-200 pl-2.5">
          <div className="hidden lg:block text-right leading-tight">
            <p className="text-xs font-semibold text-slate-900">{currentUser.name}</p>
            <p className="text-[11px] text-slate-500 capitalize flex items-center justify-end gap-1">
              <UserCheck className="h-3 w-3 text-teal-600" />
              {currentRole}
            </p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-xs font-bold text-white tc-icon-3d">
            {currentUser.avatarInitials}
          </div>
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100 hover:text-rose-600 transition-colors"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
