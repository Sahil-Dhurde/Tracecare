import React, { useEffect, useId, useState } from 'react';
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
  MailCheck,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { evaluatePasswordStrength, generateOtpCode } from '../utils/security';
import { UserRole } from '../types';

const WORKSPACE_ACCOUNTS: Array<{
  role: UserRole;
  label: string;
  email: string;
  password: string;
  badge: string;
}> = [
  { role: 'doctor', label: 'Doctor', email: 'doctor@tracecare.demo', password: 'Doctor@123', badge: '2FA On' },
  { role: 'patient', label: 'Patient', email: 'patient@tracecare.demo', password: 'Patient@123', badge: 'Standard' },
  { role: 'admin', label: 'Admin', email: 'admin@tracecare.demo', password: 'Admin@123', badge: '2FA On' },
];

function roleHome(role: UserRole): string {
  if (role === 'patient') return '/appointments';
  if (role === 'admin') return '/admin';
  return '/doctor';
}

export const LoginPage: React.FC = () => {
  const {
    authenticateCredentials,
    completeTwoFactorLogin,
    registerAccount,
    requestPasswordResetOtp,
    completePasswordReset,
    setActivePatientId,
    users,
    credentials,
  } = useTraceCare();
  const navigate = useNavigate();
  const formId = useId();

  const [mode, setMode] = useState<'signin' | 'signup' | '2fa' | 'forgot'>('signin');
  const [email, setEmail] = useState('doctor@tracecare.demo');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showRegPass, setShowRegPass] = useState(false);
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

  // Forgot password state
  const [forgotStep, setForgotStep] = useState<'email' | 'verify'>('email');
  const [forgotEmail, setForgotEmail] = useState('doctor@tracecare.demo');
  const [resetOtp, setResetOtp] = useState('');
  const [resetOtpInput, setResetOtpInput] = useState('');
  const [resetNewPass, setResetNewPass] = useState('');
  const [resetConfirmPass, setResetConfirmPass] = useState('');
  const [resetShowPass, setResetShowPass] = useState(false);

  const strength = evaluatePasswordStrength(mode === 'forgot' ? resetNewPass : regPassword);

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
      setOtpError('Invalid 6-digit verification code. Check the security code card above.');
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

  const handleRequestReset = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = requestPasswordResetOtp(forgotEmail);
    if (!res.ok || !res.otpCode) {
      setError(res.error ?? 'Could not issue recovery code.');
      return;
    }
    setResetOtp(res.otpCode);
    setResetOtpInput('');
    setResetNewPass('');
    setResetConfirmPass('');
    setForgotStep('verify');
  };

  const handleCompleteReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (resetOtpInput.trim() !== resetOtp) {
      setError('Invalid 6-digit recovery code.');
      return;
    }
    if (evaluatePasswordStrength(resetNewPass).score < 3) {
      setError('New password must be Strong or Very Strong (8+ chars, uppercase, number, symbol).');
      return;
    }
    if (resetNewPass !== resetConfirmPass) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    const res = await completePasswordReset(forgotEmail, resetNewPass);
    setLoading(false);
    if (!res.ok) {
      setError(res.error ?? 'Password reset failed.');
      return;
    }
    setEmail(forgotEmail);
    setPassword('');
    setLockedUntil(null);
    setForgotStep('email');
    setMode('signin');
  };

  const handleQuickFill = (acc: (typeof WORKSPACE_ACCOUNTS)[number]) => {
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

  const strengthColors = ['bg-rose-600', 'bg-rose-500', 'bg-amber-500', 'bg-teal-500', 'bg-emerald-700'];

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-slate-50">
      {/* Left Brand & Evidence Authority Panel (Mineral Ink) */}
      <aside className="lg:col-span-6 bg-navy-900 text-white px-6 py-8 sm:px-10 lg:px-14 lg:py-12 flex flex-col justify-between gap-10 border-b lg:border-b-0 lg:border-r border-navy-700">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-600 text-white">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <p className="text-lg font-extrabold tracking-tight leading-none text-white">
                TraceCare
              </p>
              <p className="mt-1 text-xs font-medium text-teal-200">
                Clinical AI Workspace
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-navy-700 bg-navy-800 px-3 py-1 text-xs font-semibold text-teal-200">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-300" />
            PBKDF2 · 2FA · RBAC
          </span>
        </div>

        <div className="space-y-8 max-w-lg">
          <div className="space-y-4">
            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-[1.08] text-white">
              The AI remembers.
              <span className="block text-teal-300">The doctor decides.</span>
            </h1>
            <p className="text-sm sm:text-base leading-relaxed text-slate-200/90">
              Consent-gated consultation memory, 100% source-cited summaries, live allergy and
              medication conflict verification, and multilingual patient care in one workspace.
            </p>
          </div>

          {/* Crisp Flat Evidence Chain Preview (zero 3D tilt gimmick) */}
          <div className="rounded-xl border border-navy-700 bg-navy-800/90 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-xs font-bold text-white">
                  AM
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white truncate">Aarav Mehta</p>
                  <p className="font-mono text-xs text-teal-200/80">TC-2026-1042 · Synthetic Demo</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-semibold text-white shrink-0">
                <AlertTriangle className="h-3 w-3" />
                Double-Dose Caught
              </span>
            </div>

            <div className="rounded-lg border border-navy-700 bg-navy-900/70 p-3.5 space-y-2">
              <p className="text-xs leading-relaxed text-slate-100">
                Metformin <strong className="text-amber-300">500 mg BID</strong> (clinic Rx) conflicts
                with <strong className="text-rose-300">1000 mg BID</strong> (ER discharge summary).
                Held for explicit physician verification.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded border border-teal-400/40 bg-teal-500/15 px-2 py-0.5 text-[11px] font-medium text-teal-100">
                  <FileSearch className="h-3 w-3" /> [Rx-204, p.1]
                </span>
                <span className="inline-flex items-center gap-1 rounded border border-teal-400/40 bg-teal-500/15 px-2 py-0.5 text-[11px] font-medium text-teal-100">
                  <FileSearch className="h-3 w-3" /> [Discharge Summary, p.1]
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-0.5 text-center">
              <div className="rounded-lg bg-navy-900/60 border border-navy-700 py-2 px-2">
                <p className="text-[11px] text-teal-200/80">Citations</p>
                <p className="text-sm font-bold text-white tabular-nums">100%</p>
              </div>
              <div className="rounded-lg bg-navy-900/60 border border-navy-700 py-2 px-2">
                <p className="text-[11px] text-teal-200/80">Auto-Dose</p>
                <p className="text-sm font-bold text-emerald-300">Blocked</p>
              </div>
              <div className="rounded-lg bg-navy-900/60 border border-navy-700 py-2 px-2">
                <p className="text-[11px] text-teal-200/80">Languages</p>
                <p className="text-sm font-bold text-white">EN · HI · MR</p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-teal-100/85">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-teal-300" /> Auto-Lock Sessions
          </span>
          <span className="inline-flex items-center gap-1.5">
            <KeyRound className="h-3.5 w-3.5 text-teal-300" /> 6-Digit 2FA + Reset
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Languages className="h-3.5 w-3.5 text-teal-300" /> English, Hindi &amp; Marathi
          </span>
        </div>
      </aside>

      {/* Right Authentication Form Panel (Crisp Porcelain) */}
      <main className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10 bg-slate-50">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 sm:p-8 shadow-card space-y-5">
          {mode === '2fa' ? (
            <form onSubmit={handleVerifyOtp} className="space-y-4 tc-fade-up">
              <button
                type="button"
                onClick={() => setMode('signin')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
              </button>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-600 text-white">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">Two-Factor Verification</h2>
                  <p className="text-xs text-slate-500">Enter the 6-digit code for {email}</p>
                </div>
              </div>

              <div className="rounded-lg border border-teal-200 bg-teal-50 p-3.5 text-xs text-teal-900 flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold">Security Verification Code</p>
                  <p className="text-teal-800">One-time code delivered in-app</p>
                </div>
                <span className="font-mono text-lg font-bold tracking-widest rounded-md bg-white border border-teal-300 px-3 py-1 text-teal-900">
                  {issuedOtp}
                </span>
              </div>

              <div>
                <label htmlFor={`${formId}-otp`} className="block text-xs font-semibold text-slate-700">
                  6-Digit OTP Code
                </label>
                <input
                  id={`${formId}-otp`}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  maxLength={6}
                  inputMode="numeric"
                  className="tc-input mt-1 text-center font-mono text-xl tracking-[0.4em]"
                  required
                  autoFocus
                />
              </div>

              {otpError && (
                <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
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
          ) : mode === 'forgot' ? (
            <div className="space-y-4 tc-fade-up">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setForgotStep('email');
                  setError('');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
              </button>

              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy-900 text-teal-300">
                  <MailCheck className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">Recover Account</h2>
                  <p className="text-xs text-slate-500">Reset password &amp; clear any active lockout</p>
                </div>
              </div>

              {forgotStep === 'email' ? (
                <form onSubmit={handleRequestReset} className="space-y-3.5">
                  <div>
                    <label htmlFor={`${formId}-femail`} className="block text-xs font-semibold text-slate-700">
                      Account Email
                    </label>
                    <input
                      id={`${formId}-femail`}
                      type="email"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="doctor@tracecare.demo"
                      className="tc-input mt-1"
                      required
                    />
                  </div>
                  {error && (
                    <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                      {error}
                    </div>
                  )}
                  <button type="submit" className="tc-btn-primary w-full py-2.5">
                    Send Recovery Code
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              ) : (
                <form onSubmit={handleCompleteReset} className="space-y-3">
                  <div className="rounded-lg border border-teal-200 bg-teal-50 p-3 text-xs text-teal-900 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold">Recovery Code (In-App)</p>
                      <p className="text-teal-800">{forgotEmail}</p>
                    </div>
                    <span className="font-mono text-base font-bold tracking-widest rounded bg-white border border-teal-300 px-2.5 py-1 text-teal-900">
                      {resetOtp}
                    </span>
                  </div>
                  <div>
                    <label htmlFor={`${formId}-rotp`} className="block text-xs font-semibold text-slate-700">
                      6-Digit Code
                    </label>
                    <input
                      id={`${formId}-rotp`}
                      value={resetOtpInput}
                      onChange={(e) => setResetOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      className="tc-input mt-1 font-mono text-center tracking-[0.35em]"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor={`${formId}-rnew`} className="block text-xs font-semibold text-slate-700">
                      New Password
                    </label>
                    <div className="relative mt-1">
                      <input
                        id={`${formId}-rnew`}
                        type={resetShowPass ? 'text' : 'password'}
                        value={resetNewPass}
                        onChange={(e) => setResetNewPass(e.target.value)}
                        className="tc-input pr-10"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setResetShowPass((v) => !v)}
                        aria-label="Toggle new password visibility"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900"
                      >
                        {resetShowPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {resetNewPass && (
                      <div className="mt-1.5 flex gap-1">
                        {[0, 1, 2, 3].map((idx) => (
                          <span
                            key={idx}
                            className={`h-1.5 flex-1 rounded-full ${
                              idx < strength.score ? strengthColors[strength.score] : 'bg-slate-200'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                  <div>
                    <label htmlFor={`${formId}-rconf`} className="block text-xs font-semibold text-slate-700">
                      Confirm New Password
                    </label>
                    <input
                      id={`${formId}-rconf`}
                      type={resetShowPass ? 'text' : 'password'}
                      value={resetConfirmPass}
                      onChange={(e) => setResetConfirmPass(e.target.value)}
                      className="tc-input mt-1"
                      required
                    />
                  </div>
                  {error && (
                    <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                      {error}
                    </div>
                  )}
                  <button type="submit" disabled={loading} className="tc-btn-primary w-full py-2.5">
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    Reset Password
                  </button>
                </form>
              )}
            </div>
          ) : (
            <>
              {/* Mode Switcher */}
              <div className="grid grid-cols-2 rounded-lg border border-slate-200 bg-slate-100 p-1">
                <button
                  type="button"
                  aria-pressed={mode === 'signin'}
                  onClick={() => {
                    setMode('signin');
                    setError('');
                  }}
                  className={`rounded-md py-2 text-xs font-bold transition-colors ${
                    mode === 'signin'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  aria-pressed={mode === 'signup'}
                  onClick={() => {
                    setMode('signup');
                    setError('');
                  }}
                  className={`rounded-md py-2 text-xs font-bold transition-colors ${
                    mode === 'signup'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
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
                      Use your credentials or quick-fill a synthetic demo role below.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Demo Role Accounts
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {WORKSPACE_ACCOUNTS.map((acc) => {
                        const selected = email === acc.email;
                        return (
                          <button
                            key={acc.role}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => handleQuickFill(acc)}
                            className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                              selected
                                ? 'border-teal-600 bg-teal-50'
                                : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            <p className="text-xs font-bold text-slate-900">{acc.label}</p>
                            <p className="text-[11px] font-medium text-teal-700">{acc.badge}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label htmlFor={`${formId}-email`} className="block text-xs font-semibold text-slate-700">
                        Email Address
                      </label>
                      <input
                        id={`${formId}-email`}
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
                      <div className="flex items-center justify-between">
                        <label htmlFor={`${formId}-pass`} className="text-xs font-semibold text-slate-700">
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setForgotEmail(email);
                            setForgotStep('email');
                            setError('');
                            setMode('forgot');
                          }}
                          className="text-xs font-semibold text-teal-700 hover:underline"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative mt-1">
                        <input
                          id={`${formId}-pass`}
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
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900"
                          aria-label="Toggle password visibility"
                        >
                          {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {error && (
                    <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 flex items-start gap-2 text-xs text-rose-800">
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
                    {lockSeconds > 0 ? `Locked (${lockSeconds}s)` : loading ? 'Deriving Key...' : 'Sign In Securely'}
                  </button>

                  <p className="text-[11px] text-center text-slate-500">
                    PBKDF2-SHA256 (100k iterations), random salts &amp; constant-time compare.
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
                      Assign a workspace role and choose a strong password.
                    </p>
                  </div>

                  <div>
                    <label htmlFor={`${formId}-rname`} className="block text-xs font-semibold text-slate-700">
                      Full Name
                    </label>
                    <input
                      id={`${formId}-rname`}
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="e.g., Dr. Rohan Joshi"
                      className="tc-input mt-1"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor={`${formId}-remail`} className="block text-xs font-semibold text-slate-700">
                        Email
                      </label>
                      <input
                        id={`${formId}-remail`}
                        type="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="name@tracecare.demo"
                        className="tc-input mt-1"
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor={`${formId}-rrole`} className="block text-xs font-semibold text-slate-700">
                        Workspace Role
                      </label>
                      <select
                        id={`${formId}-rrole`}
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
                    <label htmlFor={`${formId}-rpass`} className="block text-xs font-semibold text-slate-700">
                      Password
                    </label>
                    <div className="relative mt-1">
                      <input
                        id={`${formId}-rpass`}
                        type={showRegPass ? 'text' : 'password'}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Min 8 chars, uppercase, number, symbol"
                        className="tc-input pr-10"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPass((v) => !v)}
                        aria-label="Toggle registration password visibility"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900"
                      >
                        {showRegPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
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
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                          <span>Strength: {strength.label}</span>
                          <div className="flex gap-2">
                            <span className={strength.checks.length ? 'text-emerald-700' : ''}>8+</span>
                            <span className={strength.checks.uppercase ? 'text-emerald-700' : ''}>A-Z</span>
                            <span className={strength.checks.number ? 'text-emerald-700' : ''}>0-9</span>
                            <span className={strength.checks.special ? 'text-emerald-700' : ''}>#$@</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label htmlFor={`${formId}-rconfirm`} className="block text-xs font-semibold text-slate-700">
                      Confirm Password
                    </label>
                    <input
                      id={`${formId}-rconfirm`}
                      type={showRegPass ? 'text' : 'password'}
                      value={regConfirm}
                      onChange={(e) => setRegConfirm(e.target.value)}
                      placeholder="Re-enter password"
                      className="tc-input mt-1"
                      required
                    />
                  </div>

                  {error && (
                    <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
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
      </main>
    </div>
  );
};
