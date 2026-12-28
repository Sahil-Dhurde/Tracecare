import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BellRing,
  CalendarClock,
  ClipboardCheck,
  Clock,
  Download,
  ExternalLink,
  Flame,
  Search,
  ShieldCheck,
  Users,
  FileSearch,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { StatusBadge } from '../components/StatusBadge';
import { Appointment } from '../types';
import { computePatientUrgency } from '../utils/riskScore';

type AdminTab = 'audit' | 'queue' | 'consents' | 'notes' | 'roles' | 'deliveries';

export const AdminDashboardPage: React.FC = () => {
  const {
    patients,
    appointments,
    conflicts,
    reminders,
    updateAppointmentStatus,
    setActivePatientId,
    users,
    toggleUserStatus,
    consents,
    auditLogs,
    soapNotes,
    deliveryLogs,
  } = useTraceCare();
  const navigate = useNavigate();
  const [tab, setTab] = useState<AdminTab>('audit');
  const [queueSort, setQueueSort] = useState<'urgency' | 'time'>('urgency');
  const [auditQuery, setAuditQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'doctor' | 'patient' | 'admin' | 'System'>('all');

  const filteredLogs = useMemo(() => {
    return auditLogs.filter((l) => {
      if (roleFilter !== 'all' && l.role !== roleFilter) return false;
      if (!auditQuery.trim()) return true;
      const q = auditQuery.toLowerCase();
      return (
        l.action.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q) ||
        l.actor.toLowerCase().includes(q) ||
        l.patientName.toLowerCase().includes(q)
      );
    });
  }, [auditLogs, auditQuery, roleFilter]);

  const handleExportAuditCsv = () => {
    const safeCsvCell = (val: unknown) => {
      const s = String(val ?? '');
      const neutralized = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return `"${neutralized.replace(/"/g, '""')}"`;
    };
    const header = ['Timestamp', 'Actor', 'Role', 'Patient', 'Module', 'Action', 'Details'];
    const rows = filteredLogs.map((l) =>
      [l.timestamp, l.actor, l.role, l.patientName, l.module, l.action, l.details]
        .map(safeCsvCell)
        .join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'TraceCare-Audit-Logs.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeConsents = Object.values(consents).filter((c) => c.recordingConsent).length;
  const approvedNotes = Object.values(soapNotes).filter((n) => n.status === 'Approved').length;

  const prioritizedAppointments = useMemo(() => {
    const items = appointments.map((apt) => {
      const patient = patients.find((p) => p.id === apt.patientId);
      const urgency = computePatientUrgency(patient, conflicts, reminders, soapNotes, apt);
      return { apt, urgency };
    });
    if (queueSort === 'urgency') {
      return [...items].sort((a, b) => b.urgency.score - a.urgency.score);
    }
    return items;
  }, [appointments, patients, conflicts, reminders, soapNotes, queueSort]);

  const tabItems: Array<{ id: AdminTab; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'audit', label: 'Access Audit Logs', icon: FileSearch },
    { id: 'queue', label: 'Appointment Queue', icon: CalendarClock },
    { id: 'consents', label: 'Consent Records', icon: ShieldCheck },
    { id: 'notes', label: 'Note Approval Status', icon: ClipboardCheck },
    { id: 'roles', label: 'User Roles', icon: Users },
    { id: 'deliveries', label: 'Simulated Deliveries', icon: BellRing },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
          Admin &amp; Audit Dashboard
        </h1>
        <p className="text-sm text-slate-600">
          Clinic operations, consent governance, live access audit logs, note sign-off status &amp; mock delivery tracking
        </p>
      </div>

      {/* Clinic Impact & Efficiency Metrics (WCE Hackathon PPT) */}
      <div className="tc-navy-card rounded-2xl p-4 sm:p-5 text-white grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl bg-white/10 border border-white/15 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-teal-200">Time Saved / Consult</p>
          <p className="text-xl font-extrabold mt-0.5">2–3 min</p>
          <p className="text-[10px] text-teal-100/80">Est. {appointments.length * 2.5} min saved today</p>
        </div>
        <div className="rounded-xl bg-white/10 border border-white/15 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-teal-200">AI Cost / Visit (Est.)</p>
          <p className="text-xl font-extrabold mt-0.5">₹1–₹3</p>
          <p className="text-[10px] text-teal-100/80">Low-cost clinic SaaS target</p>
        </div>
        <div className="rounded-xl bg-white/10 border border-white/15 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-teal-200">Raw Audio Retained</p>
          <p className="text-xl font-extrabold mt-0.5 text-emerald-300">0 files</p>
          <p className="text-[10px] text-teal-100/80">DPDP auto-delete after text</p>
        </div>
        <div className="rounded-xl bg-white/10 border border-white/15 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-teal-200">Audit-Ready Records</p>
          <p className="text-xl font-extrabold mt-0.5">100%</p>
          <p className="text-[10px] text-teal-100/80">Paperless &amp; citation-backed</p>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3.5">
        <div className="tc-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Queue Today</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{appointments.filter((a) => a.date === '2026-12-20').length}</p>
        </div>
        <div className="tc-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Active Staff</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{users.filter((u) => u.status === 'Active').length}</p>
        </div>
        <div className="tc-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Recording Opt-In</p>
          <p className="mt-1 text-2xl font-extrabold text-teal-700">{activeConsents}/{Object.keys(consents).length}</p>
        </div>
        <div className="tc-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Notes Approved</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700">{approvedNotes}/{Object.keys(soapNotes).length}</p>
        </div>
        <div className="tc-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Audit Events</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{auditLogs.length}</p>
        </div>
        <div className="tc-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Sim Deliveries</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-700">{deliveryLogs.length}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'border-slate-900 bg-navy-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {tab === 'audit' && (
        <div className="tc-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-base font-bold text-slate-900">Access &amp; Action Audit Logs</h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
                <input
                  value={auditQuery}
                  onChange={(e) => setAuditQuery(e.target.value)}
                  placeholder="Filter action, patient, actor..."
                  className="tc-input pl-8 py-1.5 text-xs"
                />
              </div>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)}
                className="tc-input w-36 py-1.5 text-xs"
              >
                <option value="all">All Roles</option>
                <option value="doctor">Doctor</option>
                <option value="patient">Patient</option>
                <option value="admin">Admin</option>
                <option value="System">System</option>
              </select>
              <button onClick={handleExportAuditCsv} className="tc-btn-secondary py-1.5 text-xs">
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-2.5">Timestamp</th>
                  <th className="px-4 py-2.5">Actor / Role</th>
                  <th className="px-4 py-2.5">Patient</th>
                  <th className="px-4 py-2.5">Module</th>
                  <th className="px-4 py-2.5">Action</th>
                  <th className="px-5 py-2.5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 whitespace-nowrap font-mono text-slate-600">{log.timestamp}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="font-semibold text-slate-900">{log.actor}</span>
                      <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                        {log.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-700">{log.patientName}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600">{log.module}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge
                        label={log.action}
                        tone={log.severity === 'warning' ? 'amber' : log.severity === 'success' ? 'green' : 'teal'}
                      />
                    </td>
                    <td className="px-5 py-3 text-slate-600 max-w-sm">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'queue' && (
        <div className="tc-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-gradient-to-r from-white to-teal-50/50 px-5 py-3.5">
            <div>
              <h2 className="text-base font-bold text-slate-900">Clinic Appointment Queue</h2>
              <p className="text-xs text-slate-500">Sort by clinical urgency (conflicts, missed doses, overdue labs) or appointment time</p>
            </div>
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setQueueSort('urgency')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all ${
                  queueSort === 'urgency'
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                <Flame className="h-3 w-3" />
                Clinical Urgency
              </button>
              <button
                type="button"
                onClick={() => setQueueSort('time')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all ${
                  queueSort === 'time'
                    ? 'bg-navy-800 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                <Clock className="h-3 w-3" />
                Date / Time
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-2.5">Date / Time</th>
                  <th className="px-4 py-2.5">Patient</th>
                  <th className="px-4 py-2.5">Priority &amp; Risk Signals</th>
                  <th className="px-4 py-2.5">Clinician</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-5 py-2.5 text-right">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {prioritizedAppointments.map(({ apt, urgency }) => (
                  <tr key={apt.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-semibold text-slate-900 whitespace-nowrap">{apt.date} · {apt.time}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      <button
                        onClick={() => {
                          setActivePatientId(apt.patientId);
                          navigate(`/patients/${apt.patientId}`);
                        }}
                        className="inline-flex items-center gap-1 hover:text-teal-700 hover:underline"
                      >
                        {apt.patientName} ({apt.patientMrn})
                        <ExternalLink className="h-3 w-3 text-slate-500" />
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge label={`${urgency.level} (${urgency.score})`} tone={urgency.tone} dot />
                        {urgency.reasons.slice(0, 2).map((r) => (
                          <span key={r} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                            {r}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{apt.clinician}</td>
                    <td className="px-4 py-3"><StatusBadge label={apt.status} tone={apt.status === 'Completed' ? 'green' : apt.status === 'In Consultation' ? 'teal' : 'slate'} dot /></td>
                    <td className="px-5 py-3 text-right">
                      <select
                        value={apt.status}
                        onChange={(e) => updateAppointmentStatus(apt.id, e.target.value as Appointment['status'])}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                      >
                        <option value="Scheduled">Scheduled</option>
                        <option value="Checked In">Checked In</option>
                        <option value="In Consultation">In Consultation</option>
                        <option value="Completed">Completed</option>
                        <option value="Pending Review">Pending Review</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'consents' && (
        <div className="tc-card overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-base font-bold text-slate-900">Patient Consent Records</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-2.5">Patient</th>
                  <th className="px-4 py-2.5">Recording</th>
                  <th className="px-4 py-2.5">AI Summary</th>
                  <th className="px-4 py-2.5">Reminders</th>
                  <th className="px-4 py-2.5">Safety Check</th>
                  <th className="px-5 py-2.5">Last Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {Object.values(consents).map((c) => (
                  <tr key={c.patientId} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-semibold text-slate-900">{c.patientName}</td>
                    <td className="px-4 py-3"><StatusBadge label={c.recordingConsent ? 'Opt-In' : 'Off'} tone={c.recordingConsent ? 'green' : 'amber'} /></td>
                    <td className="px-4 py-3"><StatusBadge label={c.aiSummaryConsent ? 'Opt-In' : 'Off'} tone={c.aiSummaryConsent ? 'green' : 'slate'} /></td>
                    <td className="px-4 py-3"><StatusBadge label={c.reminderConsent ? 'Opt-In' : 'Off'} tone={c.reminderConsent ? 'green' : 'slate'} /></td>
                    <td className="px-4 py-3"><StatusBadge label={c.crossDocSafetyConsent ? 'Opt-In' : 'Off'} tone={c.crossDocSafetyConsent ? 'green' : 'slate'} /></td>
                    <td className="px-5 py-3 text-slate-500">{c.updatedAt}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'notes' && (
        <div className="tc-card overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-base font-bold text-slate-900">SOAP Note Approval Status</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-2.5">Patient</th>
                  <th className="px-4 py-2.5">Visit Date</th>
                  <th className="px-4 py-2.5">Version</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-5 py-2.5">Approved / Rejection Info</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {Object.values(soapNotes).map((n) => (
                  <tr key={n.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-semibold text-slate-900">{n.patientName}</td>
                    <td className="px-4 py-3 text-slate-600">{n.visitDate}</td>
                    <td className="px-4 py-3 font-mono">v{n.version}</td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        label={n.status}
                        tone={n.status === 'Approved' ? 'green' : n.status === 'Rejected' ? 'rose' : 'amber'}
                        dot
                      />
                    </td>
                    <td className="px-5 py-3 text-slate-600">
                      {n.approvedBy ? `${n.approvedBy} (${n.approvedAt})` : n.rejectionReason ?? 'Pending attending physician review'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'roles' && (
        <div className="tc-card overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-base font-bold text-slate-900">User Roles &amp; Access Directory</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-2.5">User</th>
                  <th className="px-4 py-2.5">Role</th>
                  <th className="px-4 py-2.5">Department</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-5 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-slate-900">{u.name}</p>
                      <p className="text-[11px] text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3 capitalize font-medium text-slate-700">{u.role}</td>
                    <td className="px-4 py-3 text-slate-600">{u.department}</td>
                    <td className="px-4 py-3"><StatusBadge label={u.status} tone={u.status === 'Active' ? 'green' : 'slate'} dot /></td>
                    <td className="px-5 py-3 text-right">
                      <button onClick={() => toggleUserStatus(u.id)} className="tc-btn-secondary py-1 text-xs">
                        Toggle Status
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'deliveries' && (
        <div className="tc-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-base font-bold text-slate-900">Simulated Reminder Delivery Logs</h2>
            <StatusBadge label="Mock only — no real SMS/email" tone="amber" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-2.5">Sent At</th>
                  <th className="px-4 py-2.5">Patient</th>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5">Channel</th>
                  <th className="px-4 py-2.5">Message Preview</th>
                  <th className="px-5 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {deliveryLogs.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 whitespace-nowrap text-slate-600">{d.sentAt}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{d.patientName}</td>
                    <td className="px-4 py-3 text-slate-700">{d.category}</td>
                    <td className="px-4 py-3 text-slate-600">{d.channel}</td>
                    <td className="px-4 py-3 text-slate-600 max-w-md">{d.messagePreview}</td>
                    <td className="px-5 py-3"><StatusBadge label={d.status} tone="green" dot /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
