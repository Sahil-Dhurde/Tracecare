import React from 'react';
import { ShieldAlert, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTraceCare } from '../context/TraceCareContext';
import { UserRole } from '../types';

interface RoleGuardProps {
  allowedRoles: UserRole[];
  featureName: string;
  children: React.ReactNode;
}

export const RoleGuard: React.FC<RoleGuardProps> = ({ allowedRoles, featureName, children }) => {
  const { currentRole, securitySettings, loginAsRole } = useTraceCare();
  const navigate = useNavigate();

  if (!securitySettings.enforceStrictRBAC || (currentRole && allowedRoles.includes(currentRole))) {
    return <>{children}</>;
  }

  const requiredRole = allowedRoles[0];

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
          onClick={() => navigate(currentRole === 'patient' ? '/portal' : '/doctor')}
          className="tc-btn-secondary text-xs"
        >
          Go to My Home
        </button>
        <button
          onClick={() => loginAsRole(requiredRole)}
          className="tc-btn-primary text-xs"
        >
          Switch to {requiredRole.toUpperCase()} Role
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
      <p className="text-[11px] text-slate-400">
        Strict RBAC enforcement can be toggled anytime in Security Center.
      </p>
    </div>
  );
};
