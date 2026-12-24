import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  MonitorSmartphone,
  ShieldAlert,
  ShieldCheck,
  Timer,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTraceCare } from '../context/TraceCareContext';
import { TiltCard } from '../components/TiltCard';
import { StatusBadge } from '../components/StatusBadge';
import { evaluatePasswordStrength, maskToken } from '../utils/security';

export const SecurityCenterPage: React.FC = () => {
  const {
    currentUser,
    activeSession,
    credentials,
    securitySettings,
    updateSecuritySettings,
    toggleUserTwoFactor,
    clearAccountLockout,
    changePassword,
    lockSession,
    logout,
    auditLogs,
    loginHistory,
  } = useTraceCare();
  const navigate = useNavigate();

  const canManageClinicPolicies = currentUser.role === 'admin' || currentUser.role === 'doctor' || !securitySettings.enforceStrictRBAC;
  const lockedAccounts = credentials.filter((c) => c.lockedUntil && c.lockedUntil > Date.now());

  const myCred = credentials.find((c) => c.userId === currentUser.id);
  const [remainingSec, setRemainingSec] = useState(0);

  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [pwMsg, setPwMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [pwBusy, setPwBusy] = useState(false);

  useEffect(() => {
    const tick = () => {
      if (!activeSession) {
        setRemainingSec(0);
        return;
      }
      setRemainingSec(Math.max(0, Math.floor((activeSession.expiresAt - Date.now()) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [activeSession]);

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const strength = evaluatePasswordStrength(newPass);

  const securityLogs = useMemo(
    () =>
      auditLogs.filter(
        (l) =>
          l.module.toLowerCase().includes('security') ||
          l.module.toLowerCase().includes('auth') ||
          l.action.toLowerCase().includes('lock') ||
          l.action.toLowerCase().includes('password') ||
          l.action.toLowerCase().includes('2fa') ||
          l.action.toLowerCase().includes('sign')
      ),
    [auditLogs]
  );

  const postureScore = useMemo(() => {
    let score = 50;
    if (securitySettings.require2FA) score += 15;
    if (myCred?.twoFactorEnabled) score += 15;
    if (securitySettings.enforceStrictRBAC) score += 10;
    if (securitySettings.maskSensitiveContact) score += 10;
    return score;
  }, [securitySettings, myCred]);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (strength.score < 3) {
      setPwMsg({ tone: 'err', text: 'New password must be Strong or Very Strong (8+ chars, uppercase, number, symbol).' });
      return;
    }
    if (newPass !== confirmPass) {
      setPwMsg({ tone: 'err', text: 'New passwords do not match.' });
      return;
    }
    setPwBusy(true);
    const res = await changePassword(currPass, newPass);
    setPwBusy(false);
    if (!res.ok) {
      setPwMsg({ tone: 'err', text: res.error ?? 'Password update failed.' });
      return;
    }
    setCurrPass('');
    setNewPass('');
    setConfirmPass('');
    setPwMsg({ tone: 'ok', text: 'Password updated and re-hashed with a fresh random salt (SHA-256).' });
  };

  const strengthColors = ['bg-rose-500', 'bg-rose-400', 'bg-amber-400', 'bg-teal-500', 'bg-emerald-600'];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Security Center
          </h1>
          <p className="text-sm text-slate-600">
            Manage authentication, 2FA, session lock timers, RBAC policies &amp; contact masking
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => lockSession('Manual lock from Security Center')} className="tc-btn-secondary">
            <Lock className="h-4 w-4 text-slate-700" />
            Lock Screen Now
          </button>
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="tc-btn-danger"
          >
            <LogOut className="h-4 w-4" />
            Revoke &amp; Sign Out
          </button>
        </div>
      </div>

      {/* 3D KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <TiltCard intensity={8} className="tc-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Security Posture</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white tc-icon-3d">
              <ShieldCheck className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{postureScore}/100</p>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${postureScore}%` }} />
          </div>
        </TiltCard>

        <TiltCard intensity={8} className="tc-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">2FA Status</span>
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl text-white tc-icon-3d ${myCred?.twoFactorEnabled ? 'bg-teal-600' : 'bg-amber-500'}`}>
              <KeyRound className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {myCred?.twoFactorEnabled ? 'Enabled' : 'Disabled'}
          </p>
          <p className="mt-1 text-xs text-slate-500">6-digit OTP challenge on login</p>
        </TiltCard>

        <TiltCard intensity={8} className="tc-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Idle Auto-Lock</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-teal-400 tc-icon-3d">
              <Timer className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-mono font-extrabold text-slate-900">
            {activeSession ? formatCountdown(remainingSec) : '--:--'}
          </p>
          <p className="mt-1 text-xs text-slate-500">Timeout: {securitySettings.idleTimeoutMinutes} min</p>
        </TiltCard>

        <TiltCard intensity={8} className="tc-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Brute-Force Shield</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white tc-icon-3d">
              <ShieldAlert className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">Active</p>
          <p className="mt-1 text-xs text-slate-500">Locks 60s after 5 failed logins</p>
        </TiltCard>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Policies + Active Session */}
        <div className="xl:col-span-7 space-y-5">
          <div className="tc-card p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <MonitorSmartphone className="h-4 w-4 text-teal-600" />
              Active Session &amp; Token Fingerprint
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-slate-500">Account</p>
                <p className="font-bold text-slate-900 mt-0.5">{currentUser.name}</p>
                <p className="text-slate-600">{currentUser.email}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-slate-500">Session Token (Masked)</p>
                <p className="font-mono font-bold text-teal-800 mt-0.5">
                  {activeSession ? maskToken(activeSession.token) : 'Legacy preview session'}
                </p>
                <p className="text-slate-600">{activeSession?.deviceLabel ?? 'Desktop Browser'}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-slate-500">Credential Hash</p>
                <p className="font-bold text-slate-900 mt-0.5">
                  {myCred?.hashAlgo === 'PBKDF2'
                    ? 'PBKDF2-SHA256 (100k iter)'
                    : myCred?.hashAlgo === 'SHA-256'
                    ? 'Salted SHA-256'
                    : 'Salted Digest (Upgrades on sign-in)'}
                </p>
                <p className="text-slate-500">Last rotated: {myCred?.lastPasswordChangeAt ?? '—'}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-slate-500">MFA Verification</p>
                <div className="mt-1">
                  <StatusBadge
                    label={activeSession?.mfaVerified ? 'OTP Verified Session' : 'Password Session'}
                    tone={activeSession?.mfaVerified ? 'green' : 'amber'}
                    dot
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Security Policy Toggles */}
          <div className="tc-card p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Workspace Security Policies</h2>
            <div className="space-y-3">
              {[
                {
                  label: 'My Account Two-Factor Auth (2FA)',
                  desc: 'Require a 6-digit OTP verification step whenever this account signs in.',
                  checked: Boolean(myCred?.twoFactorEnabled),
                  onToggle: () => toggleUserTwoFactor(currentUser.id),
                  restricted: false,
                },
                {
                  label: 'Enforce Global 2FA Policy',
                  desc: 'Honor 2FA challenges on sign-in across enabled clinic accounts.',
                  checked: securitySettings.require2FA,
                  onToggle: () => updateSecuritySettings({ require2FA: !securitySettings.require2FA }),
                  restricted: !canManageClinicPolicies,
                },
                {
                  label: 'Strict Role-Based Access Control (RBAC)',
                  desc: 'Block Patient role from accessing Admin Audit Console and clinician-only routes.',
                  checked: securitySettings.enforceStrictRBAC,
                  onToggle: () => updateSecuritySettings({ enforceStrictRBAC: !securitySettings.enforceStrictRBAC }),
                  restricted: !canManageClinicPolicies,
                },
                {
                  label: 'Mask Sensitive Contact Info (PII Privacy)',
                  desc: 'Obscure patient phone numbers & emails on Health Record screens.',
                  checked: securitySettings.maskSensitiveContact,
                  onToggle: () => updateSecuritySettings({ maskSensitiveContact: !securitySettings.maskSensitiveContact }),
                  restricted: !canManageClinicPolicies,
                },
              ].map((item, idx) => (
                <div key={idx} className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
                  <div>
                    <p className="text-sm font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                      {idx === 3 && <EyeOff className="h-3.5 w-3.5 text-teal-600" />}
                      {item.label}
                      {item.restricted && (
                        <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          Admin / Doctor Only
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={item.checked}
                    disabled={item.restricted}
                    onClick={item.onToggle}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                      item.checked ? 'bg-teal-600' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        item.checked ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              ))}

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
                <div>
                  <p className="text-sm font-bold text-slate-900">Idle Session Auto-Lock Timeout</p>
                  <p className="text-xs text-slate-600">Automatically locks the workspace after inactivity.</p>
                </div>
                <select
                  value={securitySettings.idleTimeoutMinutes}
                  disabled={!canManageClinicPolicies}
                  onChange={(e) =>
                    updateSecuritySettings({ idleTimeoutMinutes: Number(e.target.value) as 5 | 15 | 30 })
                  }
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 disabled:opacity-50"
                >
                  <option value={5}>5 minutes</option>
                  <option value={15}>15 minutes</option>
                  <option value={30}>30 minutes</option>
                </select>
              </div>
            </div>

            {canManageClinicPolicies && lockedAccounts.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
                  Temporarily Locked Accounts ({lockedAccounts.length})
                </p>
                {lockedAccounts.map((c) => (
                  <div key={c.userId} className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-900">{c.email}</span>
                    <button
                      type="button"
                      onClick={() => clearAccountLockout(c.userId)}
                      className="rounded-lg border border-amber-400 bg-white px-2.5 py-1 font-semibold text-amber-900 hover:bg-amber-100"
                    >
                      Clear Lockout
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Change Password + Security Log */}
        <div className="xl:col-span-5 space-y-5">
          <form onSubmit={handlePasswordChange} className="tc-card p-5 space-y-3.5">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-teal-600" />
              Change Password
            </h2>
            <div>
              <label className="text-xs font-semibold text-slate-700">Current Password</label>
              <input
                type="password"
                value={currPass}
                onChange={(e) => setCurrPass(e.target.value)}
                className="tc-input mt-1"
                required
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">New Password</label>
              <input
                type="password"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                className="tc-input mt-1"
                required
              />
              {newPass && (
                <div className="mt-2 space-y-1">
                  <div className="flex gap-1">
                    {[0, 1, 2, 3].map((idx) => (
                      <span
                        key={idx}
                        className={`h-1.5 flex-1 rounded-full ${
                          idx < strength.score ? strengthColors[strength.score] : 'bg-slate-200'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-[11px] font-semibold text-slate-500">Strength: {strength.label}</p>
                </div>
              )}
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Confirm New Password</label>
              <input
                type="password"
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
                className="tc-input mt-1"
                required
              />
            </div>

            {pwMsg && (
              <div
                className={`rounded-xl border px-3 py-2 text-xs font-medium flex items-center gap-2 ${
                  pwMsg.tone === 'ok'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-rose-200 bg-rose-50 text-rose-800'
                }`}
              >
                {pwMsg.tone === 'ok' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                {pwMsg.text}
              </div>
            )}

            <button type="submit" disabled={pwBusy} className="tc-btn-primary w-full">
              {pwBusy ? 'Deriving Key...' : 'Update Password (PBKDF2)'}
            </button>
          </form>

          <div className="tc-card p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900">Sign-In &amp; Recovery History</h2>
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {loginHistory.slice(0, 8).map((lh) => (
                <div key={lh.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{lh.email}</p>
                    <p className="text-[10px] text-slate-500">{lh.method} · {lh.deviceLabel}</p>
                  </div>
                  <div className="text-right shrink-0 space-y-0.5">
                    <StatusBadge
                      label={lh.status}
                      tone={lh.status === 'Success' ? 'green' : lh.status === 'Locked' ? 'rose' : 'amber'}
                    />
                    <p className="font-mono text-[10px] text-slate-400">{lh.timestamp.split(' ').slice(1).join(' ')}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="tc-card p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900">Recent Security Events</h2>
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {securityLogs.length === 0 ? (
                <p className="text-xs text-slate-500">No security events logged yet.</p>
              ) : (
                securityLogs.slice(0, 10).map((log) => (
                  <div key={log.id} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge
                        label={log.action}
                        tone={log.severity === 'warning' ? 'amber' : log.severity === 'success' ? 'green' : 'teal'}
                      />
                      <span className="font-mono text-[10px] text-slate-400">
                        {log.timestamp.split(' ').slice(1).join(' ')}
                      </span>
                    </div>
                    <p className="text-slate-600">{log.details}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      <p className="text-[11px] text-slate-400 text-center">
        Note: Client-side Web Crypto SHA-256 hashing, OTP verification, RBAC, and session locking run locally in browser storage for demonstration and are not a substitute for server-side HIPAA-compliant IAM.
      </p>
    </div>
  );
};
