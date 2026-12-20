import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  FileSearch,
  KeyRound,
  Languages,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  UserPlus,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { evaluatePasswordStrength, generateOtpCode } from '../utils/security';
import { UserRole } from '../types';

const DEMO_ACCOUNTS: Array<{
  role: UserRole;
  label: string;
  email: string;
  password: string;
  badge: string;
  mfa: boolean;
}> = [
  { role: 'doctor', label: 'Doctor', email: 'doctor@tracecare.demo', password: 'Doctor@123', badge: '2FA On', mfa: true },
  { role: 'patient', label: 'Patient', email: 'patient@tracecare.demo', password: 'Patient@123', badge: 'Standard', mfa: false },
  { role: 'admin', label: 'Admin', email: 'admin@tracecare.demo', password: 'Admin@123', badge: '2FA On', mfa: true },
];

function roleHome(role: UserRole): string {
  if (role === 'patient') return '/portal';
  if (role === 'admin') return '/admin';
  return '/doctor';
}

export const LoginPage: React.FC = () => {
  const {
    authenticateCredentials,
    completeTwoFactorLogin,
    registerAccount,
    setActivePatientId,
    users,
    credentials,
  } = useTraceCare();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'signin' | 'signup' | '2fa'>('signin');
  const [email, setEmail] = useState('doctor@tracecare.demo');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [lockSeconds, setLockSeconds] = useState(0);

  // Sign up fields
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('doctor');

  // 2FA state
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [issuedOtp, setIssuedOtp] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState('');

  const strength = evaluatePasswordStrength(regPassword);

  useEffect(() => {
    if (!lockedUntil) {
      setLockSeconds(0);
      return;
    }
    const tick = () => {
      const rem = Math.max(0, Math.ceil((lockedUntil - Date.now()) / 1000));
      setLockSeconds(rem);
      if (rem === 0) {
        setLockedUntil(null);
        setError('');
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [lockedUntil]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const result = await authenticateCredentials(email, password);
    setLoading(false);

    if (!result.ok) {
      setError(result.error ?? 'Authentication failed.');
      if (result.lockedUntil) setLockedUntil(result.lockedUntil);
      return;
    }

    setActivePatientId('pat-aarav');
    if (result.requires2FA && result.pendingUserId && result.otpCode) {
      setPendingUserId(result.pendingUserId);
      setIssuedOtp(result.otpCode);
      setOtpInput('');
      setOtpError('');
      setMode('2fa');
      return;
    }

    navigate(roleHome(result.role ?? 'doctor'));
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingUserId) return;
    if (otpInput.trim() !== issuedOtp) {
      setOtpError('Invalid 6-digit verification code. Check the security banner above.');
      return;
    }
    const matchedUser = users.find((u) => u.id === pendingUserId);
    completeTwoFactorLogin(pendingUserId);
    navigate(roleHome(matchedUser?.role ?? 'doctor'));
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (strength.score < 3) {
      setError('Please choose a stronger password (at least 8 chars, uppercase, number, and symbol).');
      return;
    }
    if (regPassword !== regConfirm) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    setActivePatientId('pat-aarav');
    const res = await registerAccount({
      name: regName,
      email: regEmail,
      password: regPassword,
      role: regRole,
    });
    setLoading(false);
    if (!res.ok) {
      setError(res.error ?? 'Could not create account.');
      return;
    }
    navigate(roleHome(regRole));
  };

  const handleQuickFill = (acc: (typeof DEMO_ACCOUNTS)[number]) => {
    setMode('signin');
    setEmail(acc.email);
    setPassword(acc.password);
    const existingCred = credentials.find((c) => c.email.toLowerCase() === acc.email.toLowerCase());
    if (existingCred?.lockedUntil && existingCred.lockedUntil > Date.now()) {
      setLockedUntil(existingCred.lockedUntil);
      setError('Account temporarily locked due to repeated failed attempts.');
    } else {
      setLockedUntil(null);
      setError('');
    }
  };

  const strengthColors = ['bg-rose-500', 'bg-rose-400', 'bg-amber-400', 'bg-teal-500', 'bg-emerald-600'];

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
                Clinical AI Workspace
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-emerald-800 shadow-sm">
              <ShieldCheck className="h-3.5 w-3.5" />
              SHA-256 · 2FA · RBAC
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left Hero + 3D Clinical Stack */}
          <div className="lg:col-span-6 space-y-6 tc-fade-up">
            <div className="space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-teal-700 shadow-sm">
                <Sparkles className="h-3.5 w-3.5" />
                Zero-Trust Clinical Workspace
              </span>
              <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.08]">
                The AI remembers.
                <span className="block text-teal-600">The doctor decides.</span>
              </h1>
              <p className="text-sm sm:text-base leading-relaxed text-slate-600 max-w-lg">
                Secured with salted SHA-256 credential hashing, optional 6-digit 2FA, brute-force
                lockout protection, idle screen auto-lock, and role-based access control.
              </p>
            </div>

            {/* 3D Floating Clinical Preview */}
            <div className="perspective-1200 hidden sm:block max-w-md pt-2">
              <div className="relative py-5 preserve-3d tc-iso-stack">
                <div className="tc-card p-4 space-y-3 border-slate-200/90 shadow-[0_28px_60px_-20px_rgba(15,23,42,0.22)]">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-xs font-bold text-white tc-icon-3d">
                        AM
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900">Aarav Mehta</p>
                        <p className="text-[10px] text-slate-500">TC-2026-1042 · T2DM &amp; HTN</p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      <Lock className="h-2.5 w-2.5" /> Verified
                    </span>
                  </div>
                  <div className="rounded-xl border border-teal-100 bg-teal-50/70 p-2.5 space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">Cited Evidence</p>
                    <p className="text-[11px] text-slate-700">
                      HbA1c improved from <span className="line-through text-slate-400">8.1%</span> to <strong>7.4%</strong>.
                    </p>
                    <span className="inline-flex items-center gap-1 rounded bg-white border border-teal-200 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800">
                      <FileSearch className="h-2.5 w-2.5" /> [Lab Report, p.1]
                    </span>
                  </div>
                </div>

                <div className="absolute -top-3 -right-5 rounded-xl border border-rose-200 bg-white/95 p-2.5 shadow-[0_18px_36px_-10px_rgba(225,29,72,0.28)] tc-float-slow">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500 text-white tc-icon-3d">
                      <AlertTriangle className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <p className="text-[10px] font-bold text-rose-900">Conflict Flagged</p>
                      <p className="text-[9px] text-slate-600">Metformin 500 vs 1000 mg</p>
                    </div>
                  </div>
                </div>

                <div className="absolute -bottom-3 -left-6 rounded-xl border border-emerald-200 bg-white/95 p-2.5 shadow-[0_18px_36px_-10px_rgba(16,185,129,0.25)] tc-float-alt">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white tc-icon-3d">
                      <TrendingDown className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <p className="text-[10px] font-bold text-slate-900">HbA1c Delta</p>
                      <p className="text-[9px] font-semibold text-emerald-700">-0.7% improvement</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 shadow-sm">
                <Lock className="h-3.5 w-3.5 text-teal-600" /> Auto-Lock Sessions
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 shadow-sm">
                <KeyRound className="h-3.5 w-3.5 text-emerald-600" /> 6-Digit 2FA
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 shadow-sm">
                <Languages className="h-3.5 w-3.5 text-indigo-600" /> EN · HI · MR
              </span>
            </div>
          </div>

          {/* Right Auth Card */}
          <div className="lg:col-span-6">
            <div className="tc-card p-6 sm:p-8 max-w-md mx-auto w-full space-y-5 shadow-[0_28px_70px_-22px_rgba(15,23,42,0.2)]">
              {mode === '2fa' ? (
                <form onSubmit={handleVerifyOtp} className="space-y-4 tc-fade-up">
                  <button
                    type="button"
                    onClick={() => setMode('signin')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
                  </button>
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-600 text-white tc-icon-3d">
                      <KeyRound className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-extrabold text-slate-900">Two-Factor Verification</h2>
                      <p className="text-xs text-slate-500">Enter the 6-digit code for {email}</p>
                    </div>
                  </div>

                  {/* In-app OTP delivery preview */}
                  <div className="rounded-xl border border-teal-200 bg-teal-50/80 p-3.5 text-xs text-teal-900 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold">Security Verification Code (Local)</p>
                      <p className="text-[11px] text-teal-800">Simulated SMS/Authenticator delivery</p>
                    </div>
                    <span className="font-mono text-lg font-extrabold tracking-widest rounded-lg bg-white border border-teal-300 px-3 py-1 text-teal-800 shadow-sm">
                      {issuedOtp}
                    </span>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700">6-Digit OTP Code</label>
                    <input
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="••••••"
                      maxLength={6}
                      inputMode="numeric"
                      className="tc-input mt-1 text-center font-mono text-xl tracking-[0.4em]"
                      required
                      autoFocus
                    />
                  </div>

                  {otpError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                      {otpError}
                    </div>
                  )}

                  <button type="submit" className="tc-btn-primary w-full py-2.5">
                    Verify &amp; Enter Workspace
                    <ArrowRight className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIssuedOtp(generateOtpCode());
                      setOtpInput('');
                      setOtpError('');
                    }}
                    className="w-full text-center text-xs font-semibold text-teal-700 hover:underline"
                  >
                    Generate new verification code
                  </button>
                </form>
              ) : (
                <>
                  {/* Mode Switcher */}
                  <div className="grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-100/90 p-1 shadow-[0_1px_2px_rgba(15,23,42,0.06)_inset]">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('signin');
                        setError('');
                      }}
                      className={`rounded-lg py-2 text-xs font-bold transition-all ${
                        mode === 'signin' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('signup');
                        setError('');
                      }}
                      className={`rounded-lg py-2 text-xs font-bold transition-all ${
                        mode === 'signup' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Create Account
                    </button>
                  </div>

                  {mode === 'signin' ? (
                    <form onSubmit={handleSignIn} className="space-y-4">
                      <div>
                        <h2 className="text-xl font-extrabold text-slate-900">Sign in to TraceCare</h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Use your credentials or click a quick-fill account below.
                        </p>
                      </div>

                      {/* Quick-Fill Account Pills */}
                      <div className="space-y-1.5">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Quick-Fill Credentials
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          {DEMO_ACCOUNTS.map((acc) => {
                            const selected = email === acc.email;
                            return (
                              <button
                                key={acc.role}
                                type="button"
                                onClick={() => handleQuickFill(acc)}
                                className={`rounded-xl border px-2.5 py-2 text-left transition-all ${
                                  selected
                                    ? 'border-teal-500 bg-teal-50 shadow-sm'
                                    : 'border-slate-200 bg-slate-50 hover:border-slate-300 hover:bg-white'
                                }`}
                              >
                                <p className="text-xs font-bold text-slate-900">{acc.label}</p>
                                <p className="text-[10px] font-medium text-teal-700">{acc.badge}</p>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-3">
                        <div>
                          <label className="text-xs font-semibold text-slate-700">Email Address</label>
                          <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="doctor@tracecare.demo"
                            className="tc-input mt-1"
                            required
                            autoComplete="username"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-700">Password</label>
                          <div className="relative mt-1">
                            <input
                              type={showPass ? 'text' : 'password'}
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder="Enter password"
                              className="tc-input pr-10"
                              required
                              autoComplete="current-password"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPass((v) => !v)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                              aria-label="Toggle password visibility"
                            >
                              {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                        </div>
                      </div>

                      {error && (
                        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 flex items-start gap-2 text-xs text-rose-800">
                          <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                          <span>
                            {error}
                            {lockSeconds > 0 && <strong className="ml-1 font-mono">({lockSeconds}s)</strong>}
                          </span>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={loading || lockSeconds > 0}
                        className="tc-btn-primary w-full py-2.5"
                      >
                        {loading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : lockSeconds > 0 ? (
                          <Lock className="h-4 w-4" />
                        ) : (
                          <ArrowRight className="h-4 w-4" />
                        )}
                        {lockSeconds > 0 ? `Locked (${lockSeconds}s)` : loading ? 'Verifying...' : 'Sign In Securely'}
                      </button>

                      <p className="text-[11px] text-center text-slate-400">
                        Passwords stored as salted SHA-256 hashes in local browser storage (client-side prototype auth).
                      </p>
                    </form>
                  ) : (
                    <form onSubmit={handleSignUp} className="space-y-3.5">
                      <div>
                        <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
                          <UserPlus className="h-5 w-5 text-teal-600" />
                          Create TraceCare Account
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Assign a role and set a strong password.
                        </p>
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-slate-700">Full Name</label>
                        <input
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          placeholder="e.g., Dr. Rohan Joshi"
                          className="tc-input mt-1"
                          required
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-semibold text-slate-700">Email</label>
                          <input
                            type="email"
                            value={regEmail}
                            onChange={(e) => setRegEmail(e.target.value)}
                            placeholder="name@tracecare.demo"
                            className="tc-input mt-1"
                            required
                          />
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-700">Workspace Role</label>
                          <select
                            value={regRole}
                            onChange={(e) => setRegRole(e.target.value as UserRole)}
                            className="tc-input mt-1"
                          >
                            <option value="doctor">Doctor</option>
                            <option value="patient">Patient</option>
                            <option value="admin">Clinic Admin</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-slate-700">Password</label>
                        <input
                          type="password"
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="Min 8 chars, uppercase, number, symbol"
                          className="tc-input mt-1"
                          required
                        />
                        {regPassword && (
                          <div className="mt-2 space-y-1.5">
                            <div className="flex gap-1">
                              {[0, 1, 2, 3].map((idx) => (
                                <span
                                  key={idx}
                                  className={`h-1.5 flex-1 rounded-full transition-colors ${
                                    idx < strength.score ? strengthColors[strength.score] : 'bg-slate-200'
                                  }`}
                                />
                              ))}
                            </div>
                            <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500">
                              <span>Strength: {strength.label}</span>
                              <div className="flex gap-2">
                                <span className={strength.checks.length ? 'text-emerald-600' : ''}>8+</span>
                                <span className={strength.checks.uppercase ? 'text-emerald-600' : ''}>A-Z</span>
                                <span className={strength.checks.number ? 'text-emerald-600' : ''}>0-9</span>
                                <span className={strength.checks.special ? 'text-emerald-600' : ''}>#$@</span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      <div>
                        <label className="text-xs font-semibold text-slate-700">Confirm Password</label>
                        <input
                          type="password"
                          value={regConfirm}
                          onChange={(e) => setRegConfirm(e.target.value)}
                          placeholder="Re-enter password"
                          className="tc-input mt-1"
                          required
                        />
                      </div>

                      {error && (
                        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                          {error}
                        </div>
                      )}

                      <button type="submit" disabled={loading} className="tc-btn-primary w-full py-2.5">
                        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                        Create Account &amp; Sign In
                      </button>
                    </form>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
