import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CheckCircle2, Info, AlertTriangle } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { SourceViewerModal } from './SourceViewerModal';
import { CommandPalette } from './CommandPalette';
import { SessionLockModal } from './SessionLockModal';
import { HackathonTourDrawer } from './HackathonTourDrawer';
import { useTraceCare } from '../context/TraceCareContext';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const { toast, activeSession, isSessionLocked, lockSession, touchSessionActivity } = useTraceCare();
  const location = useLocation();

  useEffect(() => {
    const onActivity = () => touchSessionActivity();
    window.addEventListener('mousemove', onActivity, { passive: true });
    window.addEventListener('click', onActivity, { passive: true });
    window.addEventListener('keydown', onActivity, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onActivity);
      window.removeEventListener('click', onActivity);
      window.removeEventListener('keydown', onActivity);
    };
  }, [touchSessionActivity]);

  useEffect(() => {
    if (!activeSession || isSessionLocked) return;
    const id = window.setInterval(() => {
      if (Date.now() >= activeSession.expiresAt) {
        lockSession('Inactivity timeout reached');
      }
    }, 5000);
    return () => window.clearInterval(id);
  }, [activeSession, isSessionLocked, lockSession]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setCommandOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="flex h-screen w-full overflow-hidden tc-canvas-bg text-slate-900">
      <div className="tc-depth-grid no-print" aria-hidden="true" />
      <div className="tc-orb tc-orb-a no-print" aria-hidden="true" />
      <div className="tc-orb tc-orb-b no-print" aria-hidden="true" />
      {/* Desktop sidebar */}
      <div className="hidden lg:flex h-full relative z-10">
        <Sidebar />
      </div>

      {/* Mobile drawer sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-50 h-full">
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      {/* Main area */}
      <div className="relative z-10 flex flex-1 flex-col min-w-0 overflow-hidden">
        <TopBar
          onOpenMobileNav={() => setMobileOpen(true)}
          onOpenCommand={() => setCommandOpen(true)}
          onOpenTour={() => setTourOpen(true)}
        />
        <main className="flex-1 overflow-y-auto px-4 py-5 lg:px-6 tc-stage-3d">
          <div key={location.pathname} className="mx-auto max-w-[1440px] space-y-5 pb-8 tc-fade-up">
            {children}
          </div>
        </main>
      </div>

      <SourceViewerModal />
      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />
      <HackathonTourDrawer open={tourOpen} onClose={() => setTourOpen(false)} />
      <SessionLockModal />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-2xl border border-slate-700/60 bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-[0_20px_45px_-12px_rgba(15,23,42,0.5)] tc-fade-up no-print">
          {toast.tone === 'success' && <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />}
          {toast.tone === 'info' && <Info className="h-4 w-4 text-teal-400 shrink-0" />}
          {toast.tone === 'warning' && <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
};
