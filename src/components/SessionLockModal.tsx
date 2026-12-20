import React, { useState } from 'react';
import { Lock, LogOut, ShieldCheck, Unlock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTraceCare } from '../context/TraceCareContext';

export const SessionLockModal: React.FC = () => {
  const { isSessionLocked, currentUser, unlockSession, logout } = useTraceCare();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  if (!isSessionLocked) return null;

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const res = await unlockSession(password);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'Could not unlock session.');
      return;
    }
    setPassword('');
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 backdrop-blur-lg p-4 no-print">
      <form
        onSubmit={handleUnlock}
        className="w-full max-w-sm rounded-3xl border border-slate-700/80 bg-white p-7 shadow-[0_32px_90px_-16px_rgba(0,0,0,0.65)] space-y-5 text-center tc-fade-up"
      >
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 text-teal-400 tc-icon-3d">
          <Lock className="h-7 w-7" />
        </div>
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Session Locked</h2>
          <p className="text-xs text-slate-500 mt-1">
            Signed in as <strong className="text-slate-800">{currentUser.name}</strong> ({currentUser.email})
          </p>
        </div>

        <div className="text-left space-y-1.5">
          <label className="text-xs font-semibold text-slate-700">Re-enter Password to Resume</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            className="tc-input"
            required
            autoFocus
          />
          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
        </div>

        <button type="submit" disabled={busy} className="tc-btn-primary w-full py-2.5">
          <Unlock className="h-4 w-4" />
          {busy ? 'Verifying...' : 'Unlock Workspace'}
        </button>

        <button
          type="button"
          onClick={() => {
            logout();
            navigate('/login');
          }}
          className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-rose-600"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out &amp; switch account
        </button>

        <p className="flex items-center justify-center gap-1 text-[10px] text-slate-400">
          <ShieldCheck className="h-3 w-3 text-teal-600" />
          Protected by TraceCare inactivity lock
        </p>
      </form>
    </div>
  );
};
