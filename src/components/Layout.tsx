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
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('tracecare_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [commandOpen, setCommandOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const { toast, activeSession, isSessionLocked, lockSession, touchSessionActivity } = useTraceCare();
  const location = useLocation();
  const isDoctorSplitView = location.pathname === '/doctor';

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('tracecare_sidebar_collapsed', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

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
      } else if (e.key === 'Escape' && mobileOpen) {
        setMobileOpen(false);
      } else if (e.key === 'Escape' && commandOpen) {
        setCommandOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen, commandOpen]);

  return (
    <div className="flex min-h-screen xl:h-screen w-full tc-canvas-bg text-slate-900 overflow-x-clip xl:overflow-hidden">
      {/* Desktop Mineral Ink Navigation Rail */}
      <div className="hidden lg:flex lg:sticky lg:top-0 lg:h-screen shrink-0 z-20">
        <Sidebar collapsed={sidebarCollapsed} onToggleCollapse={toggleSidebar} />
      </div>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-navy-950/60 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-50 h-full max-w-[85vw]">
            <Sidebar
              onNavigate={() => setMobileOpen(false)}
              onOpenTour={() => {
                setMobileOpen(false);
                setTourOpen(true);
              }}
              onOpenCommand={() => {
                setMobileOpen(false);
                setCommandOpen(true);
              }}
            />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0 xl:h-screen xl:overflow-hidden">
        <TopBar
          onOpenMobileNav={() => setMobileOpen(true)}
          onOpenCommand={() => setCommandOpen(true)}
          onOpenTour={() => setTourOpen(true)}
        />
        <main
          className={`flex-1 min-h-0 px-3.5 sm:px-5 lg:px-6 ${
            isDoctorSplitView
              ? 'py-4 xl:overflow-hidden xl:flex xl:flex-col'
              : 'py-5 xl:overflow-y-auto tc-stage-3d'
          }`}
        >
          <div
            key={location.pathname}
            className={`mx-auto w-full max-w-[1480px] tc-fade-up ${
              isDoctorSplitView
                ? 'xl:flex-1 xl:min-h-0 xl:flex xl:flex-col pb-20 xl:pb-0'
                : 'space-y-5 pb-10'
            }`}
          >
            {children}
          </div>
        </main>
      </div>

      <SourceViewerModal />
      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />
      <HackathonTourDrawer open={tourOpen} onClose={() => setTourOpen(false)} />
      <SessionLockModal />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex max-w-[calc(100vw-2.5rem)] items-center gap-2.5 rounded-lg border border-navy-700 bg-navy-900 px-4 py-3 text-sm font-medium text-white shadow-popover tc-fade-up no-print"
        >
          {toast.tone === 'success' && <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />}
          {toast.tone === 'info' && <Info className="h-4 w-4 text-teal-300 shrink-0" />}
          {toast.tone === 'warning' && <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0" />}
          <span className="leading-snug">{toast.message}</span>
        </div>
      )}
    </div>
  );
};
