import React, { useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  FlaskConical,
  Plus,
  RotateCw,
  Send,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { FollowUpReminder } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { JourneyStepper } from '../components/JourneyStepper';

export const FollowUpRemindersPage: React.FC = () => {
  const {
    activePatient,
    reminders,
    deliveryLogs,
    consents,
    doctorApproveReminder,
    patientConfirmReminder,
    dispatchSimulatedReminder,
    simulateReminderBounce,
    retryReminderDispatch,
    createDraftReminder,
  } = useTraceCare();

  const [categoryFilter, setCategoryFilter] = useState<'All' | FollowUpReminder['category']>('All');
  const [patientScope, setPatientScope] = useState<'all' | 'active'>('all');
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<FollowUpReminder['category']>('Laboratory Test');
  const [newSchedule, setNewSchedule] = useState('2027-02-01 · 09:00 AM');
  const [newChannel, setNewChannel] = useState<FollowUpReminder['channel']>('Simulated SMS');

  const visibleReminders = reminders.filter((r) => {
    if (patientScope === 'active' && r.patientId !== activePatient.id) return false;
    return categoryFilter === 'All' || r.category === categoryFilter;
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    createDraftReminder({
      patientId: activePatient.id,
      patientName: activePatient.name,
      category: newCategory,
      title: newTitle.trim(),
      scheduledFor: newSchedule,
      channel: newChannel,
    });
    setNewTitle('');
    setShowCreate(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Follow-Up Reminders
          </h1>
          <p className="text-sm text-slate-600">
            Dual-gate reminders requiring BOTH doctor approval and simulated patient confirmation
          </p>
        </div>
        <button onClick={() => setShowCreate((v) => !v)} className="tc-btn-primary">
          <Plus className="h-4 w-4" />
          New Draft Reminder
        </button>
      </div>

      <JourneyStepper />

      {/* Safety notice */}
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 flex items-center gap-2.5 text-xs text-amber-900">
        <FlaskConical className="h-4 w-4 text-amber-700 shrink-0" />
        <span>
          <strong>Mock Delivery Only:</strong> Reminders are strictly simulated and logged locally. No real SMS, WhatsApp, or email messages are ever transmitted.
        </span>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="tc-card p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end border-teal-200 bg-teal-50/30">
          <div className="md:col-span-4">
            <label className="text-xs font-semibold text-slate-700">Reminder Title</label>
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g., Repeat Lipid Panel Fasting Lab"
              className="tc-input mt-1"
              required
            />
          </div>
          <div className="md:col-span-3">
            <label className="text-xs font-semibold text-slate-700">Category</label>
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as FollowUpReminder['category'])}
              className="tc-input mt-1"
            >
              <option value="Appointment">Appointment</option>
              <option value="Laboratory Test">Laboratory Test</option>
              <option value="Medicine Schedule">Medicine Schedule</option>
              <option value="Prescription Renewal">Prescription Renewal</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="text-xs font-semibold text-slate-700">Schedule</label>
            <input value={newSchedule} onChange={(e) => setNewSchedule(e.target.value)} className="tc-input mt-1 text-xs" />
          </div>
          <div className="md:col-span-2">
            <label className="text-xs font-semibold text-slate-700">Channel</label>
            <select
              value={newChannel}
              onChange={(e) => setNewChannel(e.target.value as FollowUpReminder['channel'])}
              className="tc-input mt-1 text-xs"
            >
              <option value="Simulated SMS">Simulated SMS</option>
              <option value="Simulated In-App">Simulated In-App</option>
              <option value="Simulated Email">Simulated Email</option>
            </select>
          </div>
          <div className="md:col-span-1">
            <button type="submit" className="tc-btn-primary w-full py-2 text-xs">Add</button>
          </div>
        </form>
      )}

      {/* Filter pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {(['All', 'Appointment', 'Laboratory Test', 'Medicine Schedule', 'Prescription Renewal'] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                categoryFilter === cat
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-semibold">
          <button
            onClick={() => setPatientScope('all')}
            className={`rounded-md px-2.5 py-1 ${patientScope === 'all' ? 'bg-teal-600 text-white' : 'text-slate-600'}`}
          >
            All Patients
          </button>
          <button
            onClick={() => setPatientScope('active')}
            className={`rounded-md px-2.5 py-1 ${patientScope === 'active' ? 'bg-teal-600 text-white' : 'text-slate-600'}`}
          >
            {activePatient.name.split(' ')[0]}
          </button>
        </div>
      </div>

      {/* Reminders Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {visibleReminders.map((r) => {
          const hasConsent = consents[r.patientId]?.reminderConsent !== false;
          const canSend =
            hasConsent &&
            r.doctorApproved &&
            r.patientConfirmed &&
            r.deliveryStatus !== 'Delivered (Simulated)';
          return (
            <div key={r.id} className="tc-card p-5 space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge label={r.category} tone="teal" />
                    <span className="text-[11px] font-medium text-slate-500">{r.channel}</span>
                  </div>
                  <h2 className="mt-1.5 text-base font-bold text-slate-900">{r.title}</h2>
                  <p className="text-xs text-slate-500">
                    {r.patientName} · Scheduled: {r.scheduledFor}
                  </p>
                </div>
                <StatusBadge
                  label={r.deliveryStatus}
                  tone={
                    r.deliveryStatus === 'Delivered (Simulated)'
                      ? 'green'
                      : r.deliveryStatus === 'Failed — Retry Needed'
                      ? 'rose'
                      : r.deliveryStatus === 'Ready to Queue'
                      ? 'teal'
                      : 'amber'
                  }
                  dot
                />
              </div>

              {/* Dual-gate pills */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <div
                  className={`rounded-lg border px-3 py-2 text-xs ${
                    r.doctorApproved ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-900'
                  }`}
                >
                  <p className="font-bold flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Gate 1: Doctor
                  </p>
                  <p className="text-[11px] mt-0.5">{r.doctorApproved ? 'Approved' : 'Pending approval'}</p>
                </div>
                <div
                  className={`rounded-lg border px-3 py-2 text-xs ${
                    r.patientConfirmed ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-900'
                  }`}
                >
                  <p className="font-bold flex items-center gap-1">
                    <UserCheck className="h-3.5 w-3.5" />
                    Gate 2: Patient
                  </p>
                  <p className="text-[11px] mt-0.5">{r.patientConfirmed ? 'Confirmed' : 'Pending confirmation'}</p>
                </div>
              </div>

              {!hasConsent && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-semibold text-rose-800">
                  Blocked: Patient paused Reminder Consent in Portal.
                </div>
              )}

              <p className="text-xs text-slate-600">{r.lastActionNote}</p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {!r.doctorApproved && (
                  <button
                    onClick={() => doctorApproveReminder(r.id)}
                    className="tc-btn-secondary py-1.5 text-xs border-teal-300 text-teal-800 hover:bg-teal-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve (Doctor)
                  </button>
                )}
                {!r.patientConfirmed && (
                  <button
                    onClick={() => patientConfirmReminder(r.id)}
                    className="tc-btn-secondary py-1.5 text-xs"
                  >
                    Confirm (Patient Sim)
                  </button>
                )}
                {r.deliveryStatus === 'Failed — Retry Needed' ? (
                  <button
                    onClick={() => retryReminderDispatch(r.id)}
                    className="tc-btn-primary py-1.5 text-xs ml-auto bg-amber-600"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    Retry Send ({r.retryCount ?? 1})
                  </button>
                ) : (
                  <div className="ml-auto flex items-center gap-1.5">
                    {canSend && (
                      <button
                        type="button"
                        onClick={() => simulateReminderBounce(r.id)}
                        className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                        title="Demonstrate failed delivery & safe retry recovery"
                      >
                        Sim Bounce
                      </button>
                    )}
                    <button
                      disabled={!canSend}
                      onClick={() => dispatchSimulatedReminder(r.id)}
                      className="tc-btn-primary py-1.5 text-xs"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {r.deliveryStatus === 'Delivered (Simulated)' ? 'Logged' : 'Simulate Send'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Mock Delivery History */}
      <div className="tc-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <BellRing className="h-4 w-4 text-teal-600" />
            Simulated Delivery History
          </h2>
          <StatusBadge label="No real SMS/Email sent" tone="slate" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase tracking-wider text-slate-500 font-semibold">
              <tr>
                <th className="px-5 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Patient</th>
                <th className="px-4 py-2.5">Category</th>
                <th className="px-4 py-2.5">Channel</th>
                <th className="px-4 py-2.5">Simulated Message Preview</th>
                <th className="px-5 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {deliveryLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3 whitespace-nowrap text-slate-600">{log.sentAt}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{log.patientName}</td>
                  <td className="px-4 py-3 text-slate-700">{log.category}</td>
                  <td className="px-4 py-3 text-slate-600">{log.channel}</td>
                  <td className="px-4 py-3 text-slate-600 max-w-md">{log.messagePreview}</td>
                  <td className="px-5 py-3 whitespace-nowrap">
                    <StatusBadge label={log.status} tone="green" dot />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
