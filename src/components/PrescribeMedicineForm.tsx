import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Clock,
  Moon,
  Pill,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { DoseTimeOfDay, MealTiming, MedicationDoseSlot } from '../types';
import { DEMO_TODAY_ISO, format24hToDisplay, to24hInput } from '../utils/dateFormat';
import { evaluateSqlSafetyRules } from '../utils/ruleEngine';

interface PrescribeDraft {
  name: string;
  dosage: string;
  route: string;
  mealTiming: MealTiming;
  startDate: string;
  endDate: string;
  selectedSlots: Record<DoseTimeOfDay, string>;
  instructions: string;
}

// Keep unsaved prescription drafts per patient across tab/patient switches (fixes F20)
const draftCache = new Map<string, PrescribeDraft>();

interface PrescribeMedicineFormProps {
  patientId: string;
  patientName: string;
  appointmentId?: string;
  defaultStartDate?: string;
  onSaved?: () => void;
  compact?: boolean;
}

const SLOT_OPTIONS: Array<{
  slot: DoseTimeOfDay;
  defaultTime: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { slot: 'Morning', defaultTime: '08:00 AM', icon: Sunrise },
  { slot: 'Afternoon', defaultTime: '01:00 PM', icon: Sun },
  { slot: 'Evening', defaultTime: '06:00 PM', icon: Sunset },
  { slot: 'Night', defaultTime: '09:00 PM', icon: Moon },
];

const MEAL_OPTIONS: MealTiming[] = [
  'After Meal',
  'Before Meal',
  'With Food',
  'Empty Stomach',
];

function addDaysIso(baseIso: string, days: number): string {
  const d = new Date(baseIso);
  if (Number.isNaN(d.getTime())) return baseIso;
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const ALLERGY_CLASS_MAP: Record<string, string[]> = {
  penicillin: ['penicillin', 'amoxicillin', 'ampicillin', 'augmentin'],
  nsaid: ['ibuprofen', 'naproxen', 'diclofenac', 'aspirin', 'ketorolac', 'mefenamic'],
  aspirin: ['aspirin', 'ibuprofen', 'naproxen', 'diclofenac'],
  sulfa: ['sulfamethoxazole', 'bactrim', 'sulfasalazine', 'sulfa'],
  metformin: ['metformin', 'glycomet', 'glucophage'],
};

function makeDefaultDraft(startDate: string): PrescribeDraft {
  return {
    name: '',
    dosage: '',
    route: 'Oral',
    mealTiming: 'After Meal',
    startDate,
    endDate: addDaysIso(startDate, 6),
    selectedSlots: {
      Morning: '08:00 AM',
      Afternoon: '',
      Evening: '',
      Night: '09:00 PM',
    },
    instructions: '',
  };
}

export const PrescribeMedicineForm: React.FC<PrescribeMedicineFormProps> = ({
  patientId,
  patientName,
  appointmentId,
  defaultStartDate = DEMO_TODAY_ISO,
  onSaved,
  compact = false,
}) => {
  const { patients, conflicts, addMedication } = useTraceCare();
  const baseId = useId();
  const patient = patients.find((p) => p.id === patientId);

  const initial = draftCache.get(patientId) ?? makeDefaultDraft(defaultStartDate);
  const [name, setName] = useState(initial.name);
  const [dosage, setDosage] = useState(initial.dosage);
  const [route, setRoute] = useState(initial.route);
  const [mealTiming, setMealTiming] = useState<MealTiming>(initial.mealTiming);
  const [startDate, setStartDate] = useState(initial.startDate);
  const [endDate, setEndDate] = useState(initial.endDate);
  const [selectedSlots, setSelectedSlots] = useState<Record<DoseTimeOfDay, string>>(
    initial.selectedSlots
  );
  const [instructions, setInstructions] = useState(initial.instructions);
  const [overrideAck, setOverrideAck] = useState(false);

  // Restore draft when switching patient
  useEffect(() => {
    const next = draftCache.get(patientId) ?? makeDefaultDraft(defaultStartDate);
    setName(next.name);
    setDosage(next.dosage);
    setRoute(next.route);
    setMealTiming(next.mealTiming);
    setStartDate(next.startDate);
    setEndDate(next.endDate);
    setSelectedSlots(next.selectedSlots);
    setInstructions(next.instructions);
    setOverrideAck(false);
  }, [patientId, defaultStartDate]);

  // Persist draft in memory as user types
  useEffect(() => {
    if (name || dosage || instructions) {
      draftCache.set(patientId, {
        name,
        dosage,
        route,
        mealTiming,
        startDate,
        endDate,
        selectedSlots,
        instructions,
      });
    } else {
      draftCache.delete(patientId);
    }
  }, [patientId, name, dosage, route, mealTiming, startDate, endDate, selectedSlots, instructions]);

  // Reset override checkbox whenever the drug name/dosage changes
  useEffect(() => {
    setOverrideAck(false);
  }, [name, dosage]);

  const toggleSlot = (slot: DoseTimeOfDay, defaultTime: string) => {
    setSelectedSlots((prev) => ({
      ...prev,
      [slot]: prev[slot] ? '' : defaultTime,
    }));
  };

  const setSlotTime = (slot: DoseTimeOfDay, time24: string) => {
    setSelectedSlots((prev) => ({
      ...prev,
      [slot]: time24 ? format24hToDisplay(time24) : '',
    }));
  };

  const activeDoseSlots: MedicationDoseSlot[] = SLOT_OPTIONS.filter(
    ({ slot }) => Boolean(selectedSlots[slot]?.trim())
  ).map(({ slot }) => ({
    timeOfDay: slot,
    exactTime: selectedSlots[slot].trim(),
  }));

  // LIVE SAFETY CHECK (fixes P0 F2 — allergy, duplicate active med, SQL rule hits)
  const safetyWarnings = useMemo(() => {
    if (!patient || !name.trim()) return [] as Array<{ severity: 'rose' | 'amber'; title: string; detail: string }>;
    const normalized = name.trim().toLowerCase();
    const hits: Array<{ severity: 'rose' | 'amber'; title: string; detail: string }> = [];

    // 1. Direct & class allergy check
    for (const allergy of patient.allergies) {
      const algKey = allergy.substance.toLowerCase();
      const directMatch =
        normalized.includes(algKey) || algKey.split(/[\s/,()-]+/).some((tok) => tok.length >= 4 && normalized.includes(tok));
      const classMatch = Object.entries(ALLERGY_CLASS_MAP).some(
        ([cls, members]) => algKey.includes(cls) && members.some((m) => normalized.includes(m))
      );
      if (directMatch || classMatch) {
        hits.push({
          severity: 'rose',
          title: `Allergy Alert: ${allergy.substance} (${allergy.severity})`,
          detail: `Recorded reaction: ${allergy.reaction}. Confirm clinical safety before prescribing.`,
        });
      }
    }

    // 2. Duplicate active medication check
    const activeDuplicates = patient.medications.filter((m) => {
      if (m.status === 'Discontinued') return false;
      const existing = m.name.toLowerCase();
      const cleanInput = normalized.replace(/^(tab\.?|cap\.?|syp\.?|inj\.?)\s+/, '').split(/\s+/)[0];
      return cleanInput.length >= 4 && (existing.includes(cleanInput) || cleanInput.includes(existing.split(/\s+/)[0]));
    });
    for (const dup of activeDuplicates) {
      hits.push({
        severity: dup.status === 'Conflict' ? 'rose' : 'amber',
        title: dup.status === 'Conflict' ? `Unresolved Conflict: ${dup.name} ${dup.dosage}` : `Duplicate Active Therapy: ${dup.name} ${dup.dosage}`,
        detail: `Patient already has "${dup.name} ${dup.dosage}" (${dup.status}) on record. Verify dose change vs duplicate entry.`,
      });
    }

    // 3. Deterministic SQL safety rule check with proposed drug string
    const sqlHits = evaluateSqlSafetyRules(patient, conflicts, [
      { name: name.trim(), dosage: dosage.trim() },
    ]).filter(
      (r) => r.status === 'FLAGGED' && r.ruleName.toLowerCase().includes('allergy')
    );
    for (const r of sqlHits) {
      if (!hits.some((h) => h.title.toLowerCase().includes('allergy'))) {
        hits.push({
          severity: 'rose',
          title: `SQL Safety Rule Flagged: ${r.ruleName}`,
          detail: r.detail,
        });
      }
    }

    return hits;
  }, [patient, conflicts, name, dosage]);

  const hasSevereAlert = safetyWarnings.some((w) => w.severity === 'rose');
  const needsOverride = safetyWarnings.length > 0 && !overrideAck;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !dosage.trim() || activeDoseSlots.length === 0 || needsOverride) return;

    const freqSummary = `${activeDoseSlots.length}× daily (${activeDoseSlots
      .map((s) => `${s.timeOfDay} ${s.exactTime}`)
      .join(', ')})`;

    const safetyNote =
      safetyWarnings.length > 0
        ? ` [Clinician acknowledged ${safetyWarnings.length} safety alert(s)]`
        : '';

    addMedication(patientId, {
      name: name.trim(),
      dosage: dosage.trim(),
      frequency: freqSummary,
      route,
      startDate,
      endDate: endDate || undefined,
      doseSlots: activeDoseSlots,
      mealTiming,
      instructions: `${instructions.trim()}${safetyNote}`.trim() || undefined,
      appointmentId,
    });

    draftCache.delete(patientId);
    setName('');
    setDosage('');
    setInstructions('');
    setOverrideAck(false);
    onSaved?.();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`rounded-xl border border-slate-200 bg-slate-50/70 space-y-4 ${
        compact ? 'p-4' : 'p-5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
          <Pill className="h-3.5 w-3.5 text-teal-600" />
          Prescribe Medicine for {patientName}
        </p>
        <span className="rounded-full bg-white border border-slate-200 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
          Adds {activeDoseSlots.length} daily dose{activeDoseSlots.length === 1 ? '' : 's'} to adherence checklist
        </span>
      </div>

      {/* Persistent Inline Allergy Bar (fixes F18) */}
      {patient && (
        <div
          className={`flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
            patient.allergies.length > 0
              ? 'border-rose-200 bg-rose-50 text-rose-900'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          {patient.allergies.length > 0 ? (
            <>
              <ShieldAlert className="h-4 w-4 text-rose-600 shrink-0" />
              <span className="font-bold">Allergies on file:</span>
              <span>
                {patient.allergies.map((a) => `${a.substance} (${a.reaction})`).join(' · ')}
              </span>
            </>
          ) : (
            <>
              <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" />
              <span className="font-semibold">No known drug allergies (NKDA)</span>
            </>
          )}
        </div>
      )}

      {/* Name, Dosage, Route */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-5">
          <label htmlFor={`${baseId}-name`} className="block text-xs font-semibold text-slate-700">
            Medicine Name
          </label>
          <input
            id={`${baseId}-name`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Metformin or Tab. Paracetamol"
            className="tc-input mt-1 text-xs py-2"
            required
          />
        </div>
        <div className="sm:col-span-4">
          <label htmlFor={`${baseId}-dosage`} className="block text-xs font-semibold text-slate-700">
            Dose Strength
          </label>
          <input
            id={`${baseId}-dosage`}
            value={dosage}
            onChange={(e) => setDosage(e.target.value)}
            placeholder="e.g., 500 mg (1 tablet)"
            className="tc-input mt-1 text-xs py-2"
            required
          />
        </div>
        <div className="sm:col-span-3">
          <label htmlFor={`${baseId}-route`} className="block text-xs font-semibold text-slate-700">
            Route
          </label>
          <select
            id={`${baseId}-route`}
            value={route}
            onChange={(e) => setRoute(e.target.value)}
            className="tc-input mt-1 text-xs py-2"
          >
            <option value="Oral">Oral</option>
            <option value="Inhaled">Inhaled</option>
            <option value="Topical">Topical</option>
            <option value="Drops">Drops</option>
            <option value="Injection">Injection</option>
          </select>
        </div>
      </div>

      {/* Live Safety Alert Banner (blocks accidental allergy / duplicate prescribe) */}
      {safetyWarnings.length > 0 && (
        <div
          role="alert"
          className={`rounded-lg border p-3.5 space-y-2.5 ${
            hasSevereAlert
              ? 'border-rose-300 bg-rose-50 text-rose-950'
              : 'border-amber-300 bg-amber-50 text-amber-950'
          }`}
        >
          <div className="space-y-1.5">
            {safetyWarnings.map((w, idx) => (
              <div key={idx} className="flex items-start gap-2 text-xs">
                <AlertTriangle
                  className={`h-4 w-4 shrink-0 mt-0.5 ${
                    w.severity === 'rose' ? 'text-rose-600' : 'text-amber-700'
                  }`}
                />
                <div>
                  <p className="font-bold">{w.title}</p>
                  <p className="opacity-90">{w.detail}</p>
                </div>
              </div>
            ))}
          </div>
          <label className="flex items-center gap-2 pt-2 border-t border-current/15 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={overrideAck}
              onChange={(e) => setOverrideAck(e.target.checked)}
              className="h-4 w-4 rounded border-slate-400 text-teal-600 focus:ring-teal-600"
            />
            <span>I have verified this patient’s chart and clinically approve overriding the alert(s) above.</span>
          </label>
        </div>
      )}

      {/* Dates & Meal Timing */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label htmlFor={`${baseId}-start`} className="flex items-center gap-1 text-xs font-semibold text-slate-700">
            <Calendar className="h-3.5 w-3.5 text-teal-600" />
            Start Date
          </label>
          <input
            id={`${baseId}-start`}
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="tc-input mt-1 text-xs py-2"
            required
          />
        </div>
        <div>
          <label htmlFor={`${baseId}-end`} className="flex items-center gap-1 text-xs font-semibold text-slate-700">
            <Calendar className="h-3.5 w-3.5 text-teal-600" />
            End Date
          </label>
          <input
            id={`${baseId}-end`}
            type="date"
            value={endDate}
            min={startDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="tc-input mt-1 text-xs py-2"
          />
        </div>
        <div>
          <label htmlFor={`${baseId}-meal`} className="block text-xs font-semibold text-slate-700">
            Meal Timing
          </label>
          <select
            id={`${baseId}-meal`}
            value={mealTiming}
            onChange={(e) => setMealTiming(e.target.value as MealTiming)}
            className="tc-input mt-1 text-xs py-2"
          >
            {MEAL_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Daily Dose Time Slots */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-teal-600" />
            Daily Dose Times (select one or more)
          </span>
          <div className="flex items-center gap-1.5 text-[11px]">
            {[
              { label: '5 days', days: 4 },
              { label: '7 days', days: 6 },
              { label: '30 days', days: 29 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setEndDate(addDaysIso(startDate, p.days))}
                className="rounded-md border border-slate-300 bg-white px-2 py-0.5 font-semibold text-slate-700 hover:border-teal-500 hover:text-teal-700 transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {SLOT_OPTIONS.map(({ slot, defaultTime, icon: Icon }) => {
            const active = Boolean(selectedSlots[slot]);
            return (
              <div
                key={slot}
                className={`rounded-lg border p-2.5 transition-colors ${
                  active
                    ? 'border-teal-500 bg-teal-50/50'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleSlot(slot, defaultTime)}
                  className="flex w-full items-center gap-1.5 text-left"
                >
                  <Icon
                    className={`h-3.5 w-3.5 ${
                      active ? 'text-teal-700' : 'text-slate-500'
                    }`}
                  />
                  <span
                    className={`text-xs font-semibold ${
                      active ? 'text-slate-900' : 'text-slate-600'
                    }`}
                  >
                    {slot}
                  </span>
                </button>
                {active && (
                  <input
                    type="time"
                    aria-label={`${slot} dose time`}
                    value={to24hInput(selectedSlots[slot])}
                    onChange={(e) => setSlotTime(slot, e.target.value)}
                    className="mt-2 w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                )}
              </div>
            );
          })}
        </div>
        {activeDoseSlots.length === 0 && (
          <p className="text-xs text-rose-700 font-medium">
            Select at least one daily time slot above.
          </p>
        )}
      </div>

      {/* Instructions + Submit */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
        <div className="flex-1">
          <label htmlFor={`${baseId}-inst`} className="block text-xs font-semibold text-slate-700">
            Special Instructions (optional)
          </label>
          <input
            id={`${baseId}-inst`}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="e.g., Drink plenty of water; avoid skipping breakfast"
            className="tc-input mt-1 text-xs py-2"
          />
        </div>
        <button
          type="submit"
          disabled={!name.trim() || !dosage.trim() || activeDoseSlots.length === 0 || needsOverride}
          className="tc-btn-primary text-xs py-2.5 px-4 shrink-0"
        >
          <Plus className="h-4 w-4" />
          Prescribe &amp; Sync
        </button>
      </div>
    </form>
  );
};
