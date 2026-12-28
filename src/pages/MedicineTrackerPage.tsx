import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  BellOff,
  BellRing,
  Calendar,
  CalendarCheck2,
  Check,
  Clock,
  Edit3,
  HeartHandshake,
  IndianRupee,
  Moon,
  Package,
  Pill,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTraceCare } from '../context/TraceCareContext';
import { AdherenceDayRecord, AdherenceDose } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { PatientBanner } from '../components/PatientBanner';
import {
  buildMonthlyHeatmap,
  BrowserNotifPermission,
  calculateRefillEstimate,
  computeStreakAndBadges,
  formatCountdown,
  getNotificationPermission,
  inferTimeSlot,
  requestBrowserNotificationPermission,
  sendBrowserNotification,
} from '../utils/adherence';
import { isSpeechSynthesisSupported, speakText, stopSpeaking } from '../utils/speech';

type ViewMode = 'personal' | 'caregiver';
type TimeSlot = 'Morning' | 'Afternoon' | 'Evening' | 'Night';
type MealTiming = 'Before Meal' | 'After Meal' | 'With Food' | 'Empty Stomach';

export const MedicineTrackerPage: React.FC = () => {
  const {
    activePatient,
    language,
    appointments,
    confirmedAppointmentIds,
    confirmAppointmentByPatient,
    setAdherenceDoseStatus,
    snoozeDoseWithTimer,
    updateDoseStockAndPack,
    addAdherenceDose,
    removeAdherenceDose,
    requestRefillReminder,
    sendCaregiverCheckIn,
    showToast,
  } = useTraceCare();

  const [viewMode, setViewMode] = useState<ViewMode>('personal');
  const [notifPermission, setNotifPermission] = useState<BrowserNotifPermission>(() =>
    getNotificationPermission()
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [doseFilter, setDoseFilter] = useState<'All' | 'Pending' | 'Taken' | 'Snoozed' | 'Skipped'>('All');
  const [openSnoozeId, setOpenSnoozeId] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<AdherenceDayRecord | null>(null);

  // Add Medicine Form
  const [showAddDose, setShowAddDose] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newSlot, setNewSlot] = useState<TimeSlot>('Morning');
  const [newTime, setNewTime] = useState('08:30 AM');
  const [newMeal, setNewMeal] = useState<MealTiming>('After Meal');
  const [newPills, setNewPills] = useState('20');
  const [newStripSize, setNewStripSize] = useState('10');
  const [newStripPrice, setNewStripPrice] = useState('65');
  const [newDosesPerDay, setNewDosesPerDay] = useState('1');
  const [newNote, setNewNote] = useState('');

  // Inline Pack Editor
  const [editingPackId, setEditingPackId] = useState<string | null>(null);
  const [editPills, setEditPills] = useState('');
  const [editStripSize, setEditStripSize] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editPerDay, setEditPerDay] = useState('');

  // Caregiver Check-In Note
  const [caregiverNote, setCaregiverNote] = useState('');
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  const firedSnoozesRef = useRef<Set<string>>(new Set());
  const ttsAvailable = isSpeechSynthesisSupported();

  // Live 1-second ticker for Smart Snooze countdowns & auto-firing notifications
  useEffect(() => {
    const id = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);

      activePatient.adherenceChecklist.forEach((dose) => {
        if (dose.status === 'Snoozed' && dose.snoozeUntil && current >= dose.snoozeUntil) {
          const fireKey = `${dose.id}-${dose.snoozeUntil}`;
          if (!firedSnoozesRef.current.has(fireKey)) {
            firedSnoozesRef.current.add(fireKey);
            const firedOs = sendBrowserNotification(
              `TraceCare Dose Reminder: ${dose.label}`,
              `Snooze complete — please take ${dose.label} (${dose.mealTiming ?? dose.schedule}).`,
              fireKey
            );
            showToast(
              firedOs
                ? `Browser notification fired for ${dose.label}.`
                : `Reminder due: ${dose.label} (enable browser pop-ups for desktop alerts).`,
              'warning'
            );
            setAdherenceDoseStatus(activePatient.id, dose.id, 'Pending');
          }
        }
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [activePatient.id, activePatient.adherenceChecklist, setAdherenceDoseStatus, showToast]);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  const handleEnableNotifications = async () => {
    const perm = await requestBrowserNotificationPermission();
    setNotifPermission(perm);
    if (perm === 'granted') {
      sendBrowserNotification(
        'TraceCare Smart Reminders Active',
        `You will receive desktop pop-ups for ${activePatient.name}'s due and snoozed doses.`
      );
      showToast('Browser notifications enabled! Test alert sent.', 'success');
    } else if (perm === 'denied') {
      showToast('Notifications blocked in browser settings. Using in-app alerts instead.', 'warning');
    } else if (perm === 'unsupported') {
      showToast('Browser does not support native Web Notifications API.', 'warning');
    }
  };

  const handleTestNotification = () => {
    const sent = sendBrowserNotification(
      `TraceCare Check-In: ${activePatient.name}`,
      'Sample medicine reminder — Metformin (after dinner, 08:30 PM).'
    );
    showToast(
      sent
        ? 'Desktop test notification sent!'
        : 'Enable notifications first to receive native desktop pop-ups.',
      sent ? 'success' : 'info'
    );
  };

  const handleSpeak = (text: string, key: string) => {
    if (speakingKey === key) {
      stopSpeaking();
      setSpeakingKey(null);
      return;
    }
    setSpeakingKey(key);
    const ok = speakText(text, language, () => {
      setSpeakingKey((curr) => (curr === key ? null : curr));
    });
    if (!ok) setSpeakingKey(null);
  };

  // Core derived metrics
  const checklist = activePatient.adherenceChecklist;
  const takenCount = checklist.filter((i) => i.taken || i.status === 'Taken').length;
  const snoozedCount = checklist.filter((i) => i.status === 'Snoozed').length;
  const skippedCount = checklist.filter((i) => i.status === 'Skipped').length;
  const pendingCount = checklist.length - takenCount - snoozedCount - skippedCount;
  const adherencePct = checklist.length ? Math.round((takenCount / checklist.length) * 100) : 0;

  // Deduplicated medicine refill inventory (group by label so 2x/day Metformin counts once)
  const refillInventory = useMemo(() => {
    const seen = new Map<string, AdherenceDose>();
    for (const item of checklist) {
      const key = item.label.trim().toLowerCase();
      const existing = seen.get(key);
      if (!existing || (item.pillsRemaining ?? 999) < (existing.pillsRemaining ?? 999)) {
        seen.set(key, item);
      }
    }
    return Array.from(seen.values()).map((dose) => ({
      dose,
      estimate: calculateRefillEstimate(dose),
    }));
  }, [checklist]);

  const totalMonthlyCostInr = refillInventory.reduce(
    (sum, r) => sum + r.estimate.estimatedMonthlyCostInr,
    0
  );
  const lowStockList = refillInventory.filter((r) => r.estimate.urgency !== 'comfortable');
  const soonestRunOut = refillInventory.reduce<(typeof refillInventory)[number] | null>(
    (min, item) => (!min || item.estimate.daysRemaining < min.estimate.daysRemaining ? item : min),
    null
  );

  // 28-Day Monthly Heatmap + Streak Badges
  const monthlyHeatmap = useMemo(() => buildMonthlyHeatmap(activePatient), [activePatient]);
  const streakStats = useMemo(
    () =>
      computeStreakAndBadges(
        monthlyHeatmap,
        lowStockList.length > 0,
        notifPermission === 'granted'
      ),
    [monthlyHeatmap, lowStockList.length, notifPermission]
  );

  const missedOrSnoozed = checklist.filter((i) => i.status === 'Skipped' || i.status === 'Snoozed');
  const patientAppointments = appointments.filter((a) => a.patientId === activePatient.id);
  const caregiverParts = activePatient.emergencyContact.split('—');
  const caregiverName = caregiverParts[0]?.trim() || 'Family Caregiver';
  const caregiverPhone = caregiverParts[1]?.trim() || 'Not on file';

  // Ring gauge math
  const ringR = 46;
  const ringCirc = 2 * Math.PI * ringR;
  const ringOffset = ringCirc - (adherencePct / 100) * ringCirc;

  const filteredChecklist = checklist.filter((item) => {
    const eff = item.status ?? (item.taken ? 'Taken' : 'Pending');
    return doseFilter === 'All' || eff === doseFilter;
  });

  const groupedSlots = (
    [
      { slot: 'Morning', icon: Sunrise, tint: 'text-amber-700 bg-amber-50 border-amber-200' },
      { slot: 'Afternoon', icon: Sun, tint: 'text-teal-700 bg-teal-50 border-teal-200' },
      { slot: 'Evening', icon: Sunset, tint: 'text-rose-700 bg-rose-50 border-rose-200' },
      { slot: 'Night', icon: Moon, tint: 'text-navy-800 bg-slate-100 border-slate-200' },
    ] as const
  )
    .map((g) => ({
      ...g,
      items: filteredChecklist.filter((i) => inferTimeSlot(i.schedule, i.timeOfDay) === g.slot),
    }))
    .filter((g) => g.items.length > 0);

  const startPackEdit = (dose: AdherenceDose) => {
    setEditingPackId(dose.id);
    setEditPills(String(dose.pillsRemaining ?? 14));
    setEditStripSize(String(dose.stripSize ?? 10));
    setEditPrice(String(dose.stripPriceInr ?? 55));
    setEditPerDay(String(dose.dosesPerDay ?? 1));
  };

  const savePackEdit = (doseId: string) => {
    updateDoseStockAndPack(activePatient.id, doseId, {
      pillsRemaining: Math.max(0, Number(editPills) || 0),
      stripSize: Math.max(1, Number(editStripSize) || 10),
      stripPriceInr: Math.max(0, Number(editPrice) || 0),
      dosesPerDay: Math.max(0.5, Number(editPerDay) || 1),
    });
    setEditingPackId(null);
  };

  const handleAddDose = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    addAdherenceDose(activePatient.id, {
      label: newLabel.trim(),
      schedule: `${newSlot} · ${newTime}`,
      timeOfDay: newSlot,
      mealTiming: newMeal,
      pillsRemaining: Math.max(0, Number(newPills) || 0),
      refillThreshold: 7,
      stripSize: Math.max(1, Number(newStripSize) || 10),
      stripPriceInr: Math.max(0, Number(newStripPrice) || 0),
      dosesPerDay: Math.max(0.5, Number(newDosesPerDay) || 1),
      dosageNote: newNote.trim() || 'Follow prescribed label instructions',
    });
    setNewLabel('');
    setNewNote('');
    setShowAddDose(false);
  };

  const handleCaregiverSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!caregiverNote.trim()) return;
    sendCaregiverCheckIn(activePatient.id, caregiverNote);
    setCaregiverNote('');
  };

  const heatmapCellClass = (status: AdherenceDayRecord['status']) => {
    if (status === 'taken') return 'bg-emerald-500 border-emerald-600/30 shadow-[0_2px_6px_-2px_rgba(24,143,113,0.45)]';
    if (status === 'partial') return 'bg-teal-400 border-teal-500/30';
    if (status === 'snoozed') return 'bg-amber-400 border-amber-500/30';
    if (status === 'skipped') return 'bg-rose-400 border-rose-500/30';
    return 'bg-slate-100 border-slate-200';
  };

  const caregiverSummarySpeech = `Caregiver sync for ${activePatient.name}. Today ${takenCount} of ${checklist.length} doses are taken, ${pendingCount} pending, ${snoozedCount} snoozed, and ${skippedCount} skipped. ${
    soonestRunOut
      ? `${soonestRunOut.dose.label} runs out in ${soonestRunOut.estimate.daysRemaining} days around ${soonestRunOut.estimate.runOutDateLabel}.`
      : ''
  }`;

  return (
    <div className="space-y-5">
      {/* Header + Personal / Caregiver Mode Toggle */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Medicine Tracker &amp; Adherence Hub
            </h1>
            <StatusBadge label="Core Feature" tone="teal" dot />
          </div>
          <p className="text-sm text-slate-600">
            Smart snooze alerts, caregiver family sync, refill cost forecasting &amp; monthly adherence streaks
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Personal vs Caregiver View Toggle */}
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white/90 p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setViewMode('personal')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                viewMode === 'personal'
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Pill className="h-3.5 w-3.5" />
              Personal Tracker
            </button>
            <button
              type="button"
              onClick={() => setViewMode('caregiver')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                viewMode === 'caregiver'
                  ? 'bg-navy-800 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Caregiver / Family Sync
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowAddDose((v) => !v)}
            className="tc-btn-primary text-xs py-2"
          >
            <Plus className="h-4 w-4" />
            Add Medicine
          </button>
        </div>
      </div>

      <PatientBanner />

      {/* Browser Notification Control Deck */}
      <div className="tc-navy-card rounded-2xl p-5 text-white flex flex-wrap items-center justify-between gap-4 transition-transform duration-300 hover:-translate-y-0.5">
        <div className="flex items-start gap-3.5 min-w-[260px]">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur border border-white/20 ${
              notifPermission === 'granted' ? 'tc-pulse-ring' : ''
            }`}
          >
            {notifPermission === 'granted' ? (
              <BellRing className="h-5 w-5 text-emerald-300" />
            ) : notifPermission === 'denied' ? (
              <BellOff className="h-5 w-5 text-rose-300" />
            ) : (
              <Bell className="h-5 w-5 text-teal-200" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold">Smart Snooze &amp; Browser Notifications</h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                  notifPermission === 'granted'
                    ? 'bg-emerald-400/25 text-emerald-200 border border-emerald-300/30'
                    : notifPermission === 'denied'
                    ? 'bg-rose-400/25 text-rose-200 border border-rose-300/30'
                    : 'bg-white/15 text-teal-100 border border-white/20'
                }`}
              >
                {notifPermission === 'granted'
                  ? 'Desktop Alerts On'
                  : notifPermission === 'denied'
                  ? 'Blocked in Browser'
                  : notifPermission === 'unsupported'
                  ? 'In-App Only'
                  : 'Permission Needed'}
              </span>
            </div>
            <p className="text-xs text-teal-100/90 mt-1">
              Get real OS pop-up reminders when a dose is due or after a Smart Snooze timer ends. Use <strong>10s Demo</strong> on any dose card to preview it live.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
            <button
              type="button"
              onClick={handleEnableNotifications}
              className="rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-navy-900 shadow-lg hover:bg-teal-50 transition-all inline-flex items-center gap-1.5"
            >
              <Bell className="h-3.5 w-3.5 text-teal-600" />
              Enable Desktop Alerts
            </button>
          )}
          <button
            type="button"
            onClick={handleTestNotification}
            className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20 transition-all inline-flex items-center gap-1.5"
          >
            <Send className="h-3.5 w-3.5" />
            Send Test Pop-Up
          </button>
        </div>
      </div>

      {/* Add Medicine Form */}
      {showAddDose && (
        <form
          onSubmit={handleAddDose}
          className="tc-card tc-glow-card p-5 space-y-3 tc-fade-up"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Pill className="h-4 w-4 text-teal-600" />
              Add Medicine &amp; Pharmacy Pack Details
            </h3>
            <button type="button" aria-label="Close add medicine form" onClick={() => setShowAddDose(false)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-slate-100">
              <X className="h-4 w-4 text-slate-600" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="lg:col-span-2">
              <label className="text-[11px] font-semibold text-slate-700">Medicine &amp; Strength</label>
              <input value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="e.g., Vitamin D3 1000 IU" className="tc-input mt-1 text-xs" required />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-700">Time of Day</label>
              <select value={newSlot} onChange={(e) => setNewSlot(e.target.value as TimeSlot)} className="tc-input mt-1 text-xs">
                <option value="Morning">Morning</option>
                <option value="Afternoon">Afternoon</option>
                <option value="Evening">Evening</option>
                <option value="Night">Night</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-700">Clock Time</label>
              <input value={newTime} onChange={(e) => setNewTime(e.target.value)} className="tc-input mt-1 text-xs" />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-700">Meal Timing</label>
              <select value={newMeal} onChange={(e) => setNewMeal(e.target.value as MealTiming)} className="tc-input mt-1 text-xs">
                <option value="Before Meal">Before Meal</option>
                <option value="After Meal">After Meal</option>
                <option value="With Food">With Food</option>
                <option value="Empty Stomach">Empty Stomach</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-700">Tablets in Hand</label>
              <input value={newPills} onChange={(e) => setNewPills(e.target.value)} type="number" min={0} className="tc-input mt-1 text-xs" />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-700">Strip Size (tabs/strip)</label>
              <input value={newStripSize} onChange={(e) => setNewStripSize(e.target.value)} type="number" min={1} className="tc-input mt-1 text-xs" />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-700">Price / Strip (₹)</label>
              <input value={newStripPrice} onChange={(e) => setNewStripPrice(e.target.value)} type="number" min={0} className="tc-input mt-1 text-xs" />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-700">Doses per Day</label>
              <input value={newDosesPerDay} onChange={(e) => setNewDosesPerDay(e.target.value)} type="number" step="0.5" min={0.5} className="tc-input mt-1 text-xs" />
            </div>
            <div className="lg:col-span-3">
              <label className="text-[11px] font-semibold text-slate-700">Instructions / Note</label>
              <input value={newNote} onChange={(e) => setNewNote(e.target.value)} placeholder="e.g., take with warm water after breakfast" className="tc-input mt-1 text-xs" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setShowAddDose(false)} className="tc-btn-secondary text-xs py-1.5">
              Cancel
            </button>
            <button type="submit" className="tc-btn-primary text-xs py-1.5">
              Save Medicine
            </button>
          </div>
        </form>
      )}

      {/* ============ CAREGIVER / FAMILY SYNC VIEW ============ */}
      {viewMode === 'caregiver' ? (
        <div className="space-y-5 tc-fade-up">
          {/* Caregiver Hero Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 tc-card p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-800 text-white tc-icon-3d">
                    <HeartHandshake className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                      Family Caregiver Sync
                    </p>
                    <h2 className="text-lg font-extrabold text-slate-900">
                      Monitoring {activePatient.name}
                    </h2>
                    <p className="text-xs text-slate-600">
                      Linked Caregiver: <strong>{caregiverName}</strong> · {caregiverPhone}
                    </p>
                  </div>
                </div>
                {ttsAvailable && (
                  <button
                    type="button"
                    onClick={() => handleSpeak(caregiverSummarySpeech, 'caregiver')}
                    className="tc-btn-secondary text-xs py-1.5"
                  >
                    {speakingKey === 'caregiver' ? (
                      <>
                        <VolumeX className="h-3.5 w-3.5 text-rose-600" /> Stop Read-Out
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5 text-teal-600" /> Read Status Aloud
                      </>
                    )}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-center">
                  <p className="text-[10px] font-bold uppercase text-emerald-700">Taken Today</p>
                  <p className="text-2xl font-extrabold text-emerald-900">{takenCount}/{checklist.length}</p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-center">
                  <p className="text-[10px] font-bold uppercase text-amber-700">Snoozed</p>
                  <p className="text-2xl font-extrabold text-amber-900">{snoozedCount}</p>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-center">
                  <p className="text-[10px] font-bold uppercase text-rose-700">Missed / Skip</p>
                  <p className="text-2xl font-extrabold text-rose-900">{skippedCount}</p>
                </div>
                <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-3 text-center">
                  <p className="text-[10px] font-bold uppercase text-teal-700">Streak</p>
                  <p className="text-2xl font-extrabold text-teal-900">{streakStats.currentStreak}d</p>
                </div>
              </div>

              {/* Send Supportive Check-In Note */}
              <form onSubmit={handleCaregiverSend} className="space-y-2 pt-1">
                <label className="text-xs font-bold text-slate-700">
                  Send Supportive Family Check-In (logs to patient timeline)
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={caregiverNote}
                    onChange={(e) => setCaregiverNote(e.target.value)}
                    placeholder={`e.g., "Hi ${activePatient.name.split(' ')[0]}, did you take your evening dose after dinner?"`}
                    className="tc-input flex-1 min-w-[220px] text-xs"
                  />
                  <button type="submit" className="tc-btn-primary text-xs py-2">
                    <Send className="h-3.5 w-3.5" />
                    Log Check-In
                  </button>
                </div>
              </form>
            </div>

            {/* Upcoming Appointments Confirmation Card */}
            <div className="lg:col-span-5 tc-card p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <CalendarCheck2 className="h-4 w-4 text-teal-600" />
                Upcoming Appointments
              </h3>
              {patientAppointments.length === 0 ? (
                <p className="text-xs text-slate-500">No upcoming visits scheduled.</p>
              ) : (
                <div className="space-y-2.5">
                  {patientAppointments.map((apt) => {
                    const isConfirmed = confirmedAppointmentIds.includes(apt.id);
                    return (
                      <div key={apt.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold text-slate-900">{apt.type}</p>
                            <p className="text-[11px] text-slate-600">{apt.date} · {apt.time} · {apt.clinician}</p>
                          </div>
                          <StatusBadge label={isConfirmed ? 'Confirmed' : apt.status} tone={isConfirmed ? 'green' : 'amber'} dot />
                        </div>
                        {!isConfirmed && (
                          <button
                            type="button"
                            onClick={() => confirmAppointmentByPatient(apt.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Confirm Attendance for Parent
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Alerts: Missed / Snoozed + Low Stock */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="tc-card p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-rose-500" />
                Attention Needed: Missed, Snoozed &amp; Pending
              </h3>
              {checklist.filter((i) => i.status !== 'Taken' && !i.taken).length === 0 ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-800 flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  All scheduled medicines for today are taken. Peace of mind!
                </div>
              ) : (
                <div className="space-y-2.5">
                  {checklist
                    .filter((i) => i.status !== 'Taken' && !i.taken)
                    .map((dose) => {
                      const eff = dose.status ?? 'Pending';
                      return (
                        <div key={dose.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3">
                          <div>
                            <p className="text-xs font-bold text-slate-900">{dose.label}</p>
                            <p className="text-[11px] text-slate-500">
                              {dose.schedule} · {dose.mealTiming ?? 'Daily'}
                              {dose.snoozeUntil && eff === 'Snoozed' && ` · Due in ${formatCountdown(dose.snoozeUntil, nowMs)}`}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <StatusBadge label={eff} tone={eff === 'Skipped' ? 'rose' : eff === 'Snoozed' ? 'amber' : 'teal'} dot />
                            <button
                              type="button"
                              onClick={() => setAdherenceDoseStatus(activePatient.id, dose.id, 'Taken')}
                              className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                            >
                              Mark Taken
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>

            <div className="tc-card p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Package className="h-4 w-4 text-amber-600" />
                Low Stock &amp; Refill Run-Out Watch
              </h3>
              {refillInventory.map(({ dose, estimate }) => (
                <div key={dose.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <div>
                    <p className="text-xs font-bold text-slate-900">{dose.label}</p>
                    <p className="text-[11px] text-slate-600">
                      {estimate.pillsRemaining} tabs left ·{' '}
                      <strong className={estimate.urgency === 'critical' ? 'text-rose-700' : estimate.urgency === 'soon' ? 'text-amber-700' : 'text-emerald-700'}>
                        Runs out in {estimate.daysRemaining}d ({estimate.runOutDateLabel})
                      </strong>{' '}
                      · Est. ₹{estimate.estimatedMonthlyCostInr}/mo
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => requestRefillReminder(activePatient.id, dose.label)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1 ${
                      estimate.urgency === 'critical'
                        ? 'bg-rose-600 text-white hover:bg-rose-600'
                        : 'border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                    }`}
                  >
                    <RefreshCw className="h-3 w-3" />
                    Request Refill
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* ============ PERSONAL TRACKER VIEW ============ */
        <div className="space-y-5 tc-fade-up">
          {/* Row 1: Adherence Ring + KPI Strip + Gentle Recovery */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-7 tc-card p-6 flex flex-wrap items-center justify-between gap-6">
              <div className="flex items-center gap-5">
                <div className="relative h-28 w-28 shrink-0">
                  <svg className="h-28 w-28 -rotate-90" viewBox="0 0 112 112">
                    <circle cx="56" cy="56" r={ringR} stroke="#EBF1F0" strokeWidth="10" fill="none" />
                    <circle
                      cx="56"
                      cy="56"
                      r={ringR}
                      stroke={adherencePct >= 75 ? '#16794C' : adherencePct >= 40 ? '#0F6D64' : '#B8710B'}
                      strokeWidth="10"
                      strokeLinecap="round"
                      fill="none"
                      strokeDasharray={ringCirc}
                      strokeDashoffset={ringOffset}
                      className="transition-all duration-500"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-extrabold text-slate-900">{adherencePct}%</span>
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Today</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <h2 className="text-lg font-extrabold text-slate-900">Daily Dose Progress</h2>
                  <p className="text-xs text-slate-600 max-w-sm">
                    Use <strong>Smart Snooze</strong> for real countdown pop-ups or check remaining pill strips below.
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <StatusBadge label={`${takenCount} Taken`} tone="green" dot />
                    <StatusBadge label={`${pendingCount} Pending`} tone="teal" dot />
                    {snoozedCount > 0 && <StatusBadge label={`${snoozedCount} Snoozed`} tone="amber" dot />}
                    {skippedCount > 0 && <StatusBadge label={`${skippedCount} Skipped`} tone="rose" dot />}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center w-full sm:w-auto">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/75 px-3 py-2.5">
                  <p className="text-[10px] font-bold uppercase text-emerald-700">Streak</p>
                  <p className="text-xl font-extrabold text-emerald-900">{streakStats.currentStreak}d</p>
                </div>
                <div className="rounded-xl border border-teal-200 bg-teal-50/75 px-3 py-2.5">
                  <p className="text-[10px] font-bold uppercase text-teal-700">28d Avg</p>
                  <p className="text-xl font-extrabold text-teal-900">{streakStats.monthlyAvg}%</p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/75 px-3 py-2.5">
                  <p className="text-[10px] font-bold uppercase text-amber-700">Est. / Mo</p>
                  <p className="text-xl font-extrabold text-amber-900">₹{totalMonthlyCostInr}</p>
                </div>
              </div>
            </div>

            {/* 7-Day Adherence Bar Chart */}
            <div className="xl:col-span-5 tc-card p-5 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">7-Day Trend</h3>
                {ttsAvailable && (
                  <button
                    type="button"
                    onClick={() => handleSpeak(caregiverSummarySpeech, 'summary')}
                    className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100"
                  >
                    {speakingKey === 'summary' ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                    {speakingKey === 'summary' ? 'Stop' : 'Read Summary'}
                  </button>
                )}
              </div>
              <div className="h-32 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={activePatient.adherenceSeries} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DCE4E2" vertical={false} />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#4D6366' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#4D6366' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: 10, borderColor: '#C0CECB', fontSize: 12 }} />
                    <Bar dataKey="percent" name="Adherence %" fill="#0F6D64" radius={[6, 6, 0, 0]} maxBarSize={26} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Gentle Recovery Card (shows when any dose is skipped or snoozed) */}
          {missedOrSnoozed.length > 0 && (
            <div className="rounded-2xl border border-teal-200 bg-gradient-to-r from-teal-50/90 via-white to-emerald-50/70 p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white tc-icon-3d">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    Gentle Recovery — It’s okay to adjust a busy day
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {missedOrSnoozed.length} dose(s) were snoozed or skipped today. Never double up to “catch up” — check your label or ask your doctor, and pick right back up with your next scheduled time.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewMode('caregiver')}
                className="tc-btn-secondary text-xs py-1.5"
              >
                <Users className="h-3.5 w-3.5 text-teal-600" />
                Notify Family View
              </button>
            </div>
          )}

          {/* Row 2: Monthly 28-Day Pill Calendar Heatmap + Streak Badges */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-7 tc-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-teal-600" />
                    28-Day Pill Calendar Heatmap
                  </h3>
                  <p className="text-xs text-slate-500">
                    Click or hover any square to inspect daily adherence ({streakStats.perfectDays} full days)
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded bg-emerald-500" /> Taken</span>
                  <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded bg-teal-400" /> Partial</span>
                  <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded bg-amber-400" /> Snoozed</span>
                  <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded bg-rose-400" /> Skipped</span>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-2">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <span key={d} className="text-center text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {d}
                  </span>
                ))}
                {monthlyHeatmap.map((day, idx) => {
                  const isToday = idx === monthlyHeatmap.length - 1;
                  const isSelected = selectedDay?.date === day.date;
                  return (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => setSelectedDay(day)}
                      title={`${day.dayLabel}: ${day.taken}/${day.scheduled} doses (${day.percent}%)`}
                      className={`group relative h-11 rounded-xl border transition-all hover:scale-105 ${heatmapCellClass(
                        day.status
                      )} ${isToday ? 'ring-2 ring-navy-900 ring-offset-2' : ''} ${
                        isSelected ? 'ring-2 ring-teal-600 ring-offset-1 scale-105' : ''
                      }`}
                    >
                      <span className="text-[11px] font-bold text-white drop-shadow-sm">
                        {day.dayLabel.split(' ')[1] ?? day.dayLabel}
                      </span>
                    </button>
                  );
                })}
              </div>

              {selectedDay && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span>
                    <strong>{selectedDay.dayLabel}</strong> — {selectedDay.taken} of {selectedDay.scheduled} doses taken ({selectedDay.percent}%)
                  </span>
                  <StatusBadge
                    label={selectedDay.status.toUpperCase()}
                    tone={
                      selectedDay.status === 'taken'
                        ? 'green'
                        : selectedDay.status === 'partial'
                        ? 'teal'
                        : selectedDay.status === 'snoozed'
                        ? 'amber'
                        : 'rose'
                    }
                  />
                </div>
              )}
            </div>

            {/* Streak Badges */}
            <div className="xl:col-span-5 tc-card p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Award className="h-4 w-4 text-amber-500" />
                  Adherence Milestones
                </h3>
                <span className="text-xs font-semibold text-slate-500">Best: {streakStats.bestStreak}d</span>
              </div>
              <div className="space-y-2.5">
                {streakStats.badges.map((badge) => (
                  <div
                    key={badge.id}
                    className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 transition-all ${
                      badge.unlocked
                        ? 'border-emerald-200/80 bg-emerald-50/45'
                        : 'border-slate-200 bg-slate-50/70 opacity-75'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900">{badge.title}</p>
                      <p className="text-[11px] text-slate-600">{badge.description}</p>
                    </div>
                    <StatusBadge
                      label={badge.unlocked ? 'Unlocked' : 'Pending'}
                      tone={badge.unlocked ? badge.tone : 'slate'}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Row 3: Refill Cost & Pharmacy Pack Estimate */}
          <div className="tc-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <IndianRupee className="h-4 w-4 text-teal-600" />
                  Refill Cost &amp; Pharmacy Pack Estimate
                </h3>
                <p className="text-xs text-slate-500">
                  Tracks strip size, estimated monthly pharmacy cost, days of supply left &amp; predicted run-out date (indicative estimates)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {soonestRunOut && (
                  <StatusBadge
                    label={`Soonest Run-Out: ${soonestRunOut.estimate.runOutDateLabel} (${soonestRunOut.estimate.daysRemaining}d)`}
                    tone={soonestRunOut.estimate.urgency === 'critical' ? 'rose' : 'amber'}
                    dot
                  />
                )}
                <span className="rounded-xl bg-teal-50 border border-teal-200 px-3 py-1 text-xs font-extrabold text-teal-900">
                  Est. Total: ₹{totalMonthlyCostInr} / 30 days
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {refillInventory.map(({ dose, estimate }) => {
                const isEditing = editingPackId === dose.id;
                const pctBar = Math.min(100, Math.round((estimate.daysRemaining / 30) * 100));
                return (
                  <div
                    key={dose.id}
                    className={`rounded-2xl border p-4 space-y-3 transition-all ${
                      estimate.urgency === 'critical'
                        ? 'border-rose-200 bg-rose-50/40'
                        : estimate.urgency === 'soon'
                        ? 'border-amber-200 bg-amber-50/35'
                        : 'border-slate-200 bg-slate-50/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{dose.label}</p>
                        <p className="text-[11px] text-slate-500">
                          {estimate.stripSize} tabs/strip · ₹{estimate.stripPriceInr}/strip · {estimate.dosesPerDay}/day
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => (isEditing ? setEditingPackId(null) : startPackEdit(dose))}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-teal-700"
                        title="Edit strip size, price & stock"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {isEditing ? (
                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <div>
                          <label className="text-slate-600 font-semibold">Tabs left</label>
                          <input value={editPills} onChange={(e) => setEditPills(e.target.value)} type="number" className="tc-input py-1 px-2 text-xs mt-0.5" />
                        </div>
                        <div>
                          <label className="text-slate-600 font-semibold">Strip size</label>
                          <input value={editStripSize} onChange={(e) => setEditStripSize(e.target.value)} type="number" className="tc-input py-1 px-2 text-xs mt-0.5" />
                        </div>
                        <div>
                          <label className="text-slate-600 font-semibold">Price (₹)</label>
                          <input value={editPrice} onChange={(e) => setEditPrice(e.target.value)} type="number" className="tc-input py-1 px-2 text-xs mt-0.5" />
                        </div>
                        <div>
                          <label className="text-slate-600 font-semibold">Doses/day</label>
                          <input value={editPerDay} onChange={(e) => setEditPerDay(e.target.value)} type="number" step="0.5" className="tc-input py-1 px-2 text-xs mt-0.5" />
                        </div>
                        <button
                          type="button"
                          onClick={() => savePackEdit(dose.id)}
                          className="col-span-2 tc-btn-primary py-1.5 text-xs mt-1"
                        >
                          Save Pack Estimate
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span
                              className={`font-bold ${
                                estimate.urgency === 'critical'
                                  ? 'text-rose-700'
                                  : estimate.urgency === 'soon'
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                              }`}
                            >
                              Runs out in {estimate.daysRemaining}d — {estimate.runOutDateLabel}
                            </span>
                            <span className="text-[11px] font-medium text-slate-500">
                              {estimate.pillsRemaining} tabs
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-white overflow-hidden border border-slate-200/70">
                            <div
                              className={`h-full rounded-full transition-all ${
                                estimate.urgency === 'critical'
                                  ? 'bg-rose-600'
                                  : estimate.urgency === 'soon'
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                              }`}
                              style={{ width: `${pctBar}%` }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-1 text-[11px]">
                          <span className="text-slate-600">
                            30d refill: <strong>{estimate.stripsNeededFor30Days} strip{estimate.stripsNeededFor30Days > 1 ? 's' : ''}</strong> (<strong>₹{estimate.estimatedMonthlyCostInr}</strong>)
                          </span>
                          <button
                            type="button"
                            onClick={() => requestRefillReminder(activePatient.id, dose.label)}
                            className="font-bold text-teal-700 hover:underline"
                          >
                            Refill →
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Row 4: Today's Dose Schedule with Smart Snooze Picker */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(['All', 'Pending', 'Taken', 'Snoozed', 'Skipped'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setDoseFilter(f)}
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-all ${
                      doseFilter === f
                        ? 'bg-teal-600 text-white shadow-sm'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <span className="text-xs text-slate-500">
                Showing {filteredChecklist.length} of {checklist.length} doses
              </span>
            </div>

            {groupedSlots.map(({ slot, icon: SlotIcon, tint, items }) => (
              <div key={slot} className="space-y-2.5">
                <div className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold ${tint}`}>
                  <SlotIcon className="h-3.5 w-3.5" />
                  {slot} ({items.length})
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {items.map((item) => {
                    const effStatus = item.status ?? (item.taken ? 'Taken' : 'Pending');
                    const isSnoozeMenuOpen = openSnoozeId === item.id;
                    const countdownLabel =
                      effStatus === 'Snoozed' && item.snoozeUntil
                        ? formatCountdown(item.snoozeUntil, nowMs)
                        : null;

                    return (
                      <div
                        key={item.id}
                        className={`tc-card p-4 space-y-3 border ${
                          effStatus === 'Taken'
                            ? 'border-emerald-200 bg-emerald-50/40'
                            : effStatus === 'Skipped'
                            ? 'border-rose-200 bg-rose-50/40'
                            : effStatus === 'Snoozed'
                            ? 'border-amber-200 bg-amber-50/40'
                            : 'border-slate-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-bold text-slate-900">{item.label}</p>
                              {item.mealTiming && (
                                <span className="rounded-md bg-white border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                  {item.mealTiming}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                              <Clock className="h-3 w-3" />
                              {item.schedule}
                              {countdownLabel && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                  <BellRing className="h-2.5 w-2.5" /> Alert in {countdownLabel}
                                </span>
                              )}
                              {!countdownLabel && item.takenAt && (
                                <span className="text-emerald-700 font-medium">· {item.takenAt}</span>
                              )}
                            </p>
                            {item.dosageNote && (
                              <p className="text-[11px] text-slate-600 mt-1">{item.dosageNote}</p>
                            )}
                            {(item.startDate || item.prescribedBy) && (
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                                {item.startDate && (
                                  <span className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-1.5 py-0.5 font-semibold text-teal-800">
                                    <Calendar className="h-2.5 w-2.5" />
                                    {item.startDate}
                                    {item.endDate ? ` → ${item.endDate}` : ' (Ongoing)'}
                                  </span>
                                )}
                                {item.prescribedBy && (
                                  <span className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-semibold text-slate-600">
                                    Rx: {item.prescribedBy}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <StatusBadge
                              label={effStatus}
                              tone={
                                effStatus === 'Taken'
                                  ? 'green'
                                  : effStatus === 'Skipped'
                                  ? 'rose'
                                  : effStatus === 'Snoozed'
                                  ? 'amber'
                                  : 'slate'
                              }
                              dot
                            />
                            <button
                              type="button"
                              onClick={() => removeAdherenceDose(activePatient.id, item.id)}
                              className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                              title="Remove dose"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Actions + Smart Snooze Picker */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {effStatus !== 'Taken' ? (
                            <button
                              type="button"
                              onClick={() => setAdherenceDoseStatus(activePatient.id, item.id, 'Taken')}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors"
                            >
                              <Check className="h-3.5 w-3.5" /> Mark Taken
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setAdherenceDoseStatus(activePatient.id, item.id, 'Pending')}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                            >
                              <RotateCcw className="h-3 w-3" /> Undo
                            </button>
                          )}

                          {effStatus !== 'Taken' && (
                            <div className="relative">
                              <button
                                type="button"
                                onClick={() => setOpenSnoozeId(isSnoozeMenuOpen ? null : item.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                              >
                                <BellRing className="h-3 w-3" /> Smart Snooze
                              </button>
                              {isSnoozeMenuOpen && (
                                <div className="absolute left-0 bottom-9 z-20 flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl tc-fade-up">
                                  {[
                                    { label: '10s Demo', mins: 1 / 6 },
                                    { label: '15m', mins: 15 },
                                    { label: '30m', mins: 30 },
                                    { label: '1h', mins: 60 },
                                  ].map((opt) => (
                                    <button
                                      key={opt.label}
                                      type="button"
                                      onClick={() => {
                                        snoozeDoseWithTimer(activePatient.id, item.id, opt.mins);
                                        setOpenSnoozeId(null);
                                      }}
                                      className="whitespace-nowrap rounded-lg bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-200/80"
                                    >
                                      {opt.label}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          {effStatus !== 'Skipped' && effStatus !== 'Taken' && (
                            <button
                              type="button"
                              onClick={() => setAdherenceDoseStatus(activePatient.id, item.id, 'Skipped')}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
                            >
                              <X className="h-3 w-3" /> Skip
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
