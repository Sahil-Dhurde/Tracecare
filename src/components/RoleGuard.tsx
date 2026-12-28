import React from 'react';
import { ShieldAlert, LogIn } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTraceCare } from '../context/TraceCareContext';
import { UserRole } from '../types';

interface RoleGuardProps {
  allowedRoles: UserRole[];
  featureName: string;
  children: React.ReactNode;
}

export const RoleGuard: React.FC<RoleGuardProps> = ({ allowedRoles, featureName, children }) => {
  const { currentRole, securitySettings, logout } = useTraceCare();
  const navigate = useNavigate();

  if (!securitySettings.enforceStrictRBAC || (currentRole && allowedRoles.includes(currentRole))) {
    return <>{children}</>;
  }

  return (
    <div className="tc-card max-w-lg mx-auto my-12 p-8 text-center space-y-4">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
        <ShieldAlert className="h-7 w-7" />
      </div>
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Restricted by Role Access Policy</h2>
        <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
          <strong>{featureName}</strong> requires role{' '}
          <span className="font-bold uppercase text-teal-700">{allowedRoles.join(' / ')}</span>. Your current session role is{' '}
          <span className="font-bold uppercase text-rose-700">{currentRole ?? 'guest'}</span>.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
        <button
          onClick={() => navigate(currentRole === 'patient' ? '/appointments' : '/doctor')}
          className="tc-btn-secondary text-xs"
        >
          Return to My Home
        </button>
        <button
          onClick={() => {
            logout();
            navigate('/login');
          }}
          className="tc-btn-primary text-xs"
        >
          <LogIn className="h-3.5 w-3.5" />
          Sign in with Authorized Account
        </button>
      </div>
      <p className="text-xs text-slate-500">
        For security, privilege escalation is blocked while Strict RBAC is enabled.
      </p>
    </div>
  );
};
