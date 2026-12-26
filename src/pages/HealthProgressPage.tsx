import React, { useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from 'recharts';
import { Activity, AlertTriangle, Plus, Send, TrendingDown } from 'lucide-react';
import { useTraceCare } from '../context/TraceCareContext';
import { PatientBanner } from '../components/PatientBanner';
import { StatusBadge } from '../components/StatusBadge';

type MetricKey = 'hba1c' | 'fastingGlucose' | 'bp' | 'weightKg';

export const HealthProgressPage: React.FC = () => {
  const { activePatient, addMeasurement, sendForecastReportToDoctor } = useTraceCare();
  const [metric, setMetric] = useState<MetricKey>('hba1c');
  const [showAdd, setShowAdd] = useState(false);

  const [newHba1c, setNewHba1c] = useState('7.3');
  const [newGlucose, setNewGlucose] = useState('134');
  const [newSys, setNewSys] = useState('130');
  const [newDia, setNewDia] = useState('82');
  const [newWeight, setNewWeight] = useState('77.8');

  const actualMeasurements = activePatient.measurements.filter((m) => !m.isForecast);
  const fullSeries = activePatient.measurements.map((m) => ({
    ...m,
    actualGlucose: !m.isForecast ? m.fastingGlucose : null,
    simulatedForecast: m.isForecast ? m.forecastGlucose ?? m.fastingGlucose : undefined,
    forecastRange:
      m.isForecast && m.forecastLower !== undefined && m.forecastUpper !== undefined
        ? ([m.forecastLower, m.forecastUpper] as [number, number])
        : undefined,
  }));

  // Connect last actual point smoothly to simulated forecast curve
  const lastActualIdx = fullSeries.reduce((acc, item, i) => (!item.isForecast ? i : acc), -1);
  if (lastActualIdx >= 0 && lastActualIdx < fullSeries.length - 1) {
    const anchor = fullSeries[lastActualIdx].fastingGlucose;
    fullSeries[lastActualIdx].simulatedForecast = anchor;
    fullSeries[lastActualIdx].forecastRange = [anchor, anchor];
  }

  const firstActual = actualMeasurements[0];
  const latestActual = actualMeasurements[actualMeasurements.length - 1];
  const hasForecast = activePatient.measurements.some((m) => m.isForecast);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    addMeasurement(activePatient.id, {
      hba1c: Number(newHba1c) || 7.3,
      fastingGlucose: Number(newGlucose) || 134,
      systolicBp: Number(newSys) || 130,
      diastolicBp: Number(newDia) || 82,
      weightKg: Number(newWeight) || 77.8,
    });
    setShowAdd(false);
  };

  const avgAdherence = activePatient.adherenceSeries.length
    ? Math.round(
        activePatient.adherenceSeries.reduce((s, d) => s + d.percent, 0) /
          activePatient.adherenceSeries.length
      )
    : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Health Progress &amp; Adherence
          </h1>
          <p className="text-sm text-slate-600">
            Recorded measurements, weekly medicine adherence &amp; explicitly illustrative forecast demo
          </p>
        </div>
        <button onClick={() => setShowAdd((v) => !v)} className="tc-btn-primary">
          <Plus className="h-4 w-4" />
          Log Synthetic Measurement
        </button>
      </div>

      <PatientBanner />

      {/* Top KPI Cards */}
      {latestActual && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="tc-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Latest HbA1c</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">{latestActual.hba1c}%</p>
            {firstActual && firstActual !== latestActual && (
              <p className="text-xs text-emerald-700 font-medium mt-0.5">
                {(latestActual.hba1c - firstActual.hba1c).toFixed(1)}% vs {firstActual.label}
              </p>
            )}
          </div>
          <div className="tc-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Fasting Glucose</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">{latestActual.fastingGlucose} <span className="text-xs font-medium text-slate-500">mg/dL</span></p>
            {firstActual && firstActual !== latestActual && (
              <p className="text-xs text-emerald-700 font-medium mt-0.5">
                {latestActual.fastingGlucose - firstActual.fastingGlucose} mg/dL vs {firstActual.label}
              </p>
            )}
          </div>
          <div className="tc-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Blood Pressure</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">{latestActual.systolicBp}/{latestActual.diastolicBp}</p>
            <p className="text-xs text-slate-500 mt-0.5">mmHg ({latestActual.label})</p>
          </div>
          <div className="tc-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">7-Day Adherence</p>
            <p className="mt-1 text-2xl font-extrabold text-teal-700">{avgAdherence}%</p>
            <p className="text-xs text-slate-500 mt-0.5">Synced with Patient Portal</p>
          </div>
        </div>
      )}

      {showAdd && (
        <form onSubmit={handleAdd} className="tc-card p-4 grid grid-cols-2 md:grid-cols-6 gap-3 items-end bg-teal-50/40 border-teal-200">
          <div>
            <label className="text-[11px] font-semibold text-slate-700">HbA1c (%)</label>
            <input value={newHba1c} onChange={(e) => setNewHba1c(e.target.value)} type="number" step="0.1" className="tc-input mt-1 text-xs" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-700">Fasting Gluc.</label>
            <input value={newGlucose} onChange={(e) => setNewGlucose(e.target.value)} type="number" className="tc-input mt-1 text-xs" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-700">Systolic BP</label>
            <input value={newSys} onChange={(e) => setNewSys(e.target.value)} type="number" className="tc-input mt-1 text-xs" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-700">Diastolic BP</label>
            <input value={newDia} onChange={(e) => setNewDia(e.target.value)} type="number" className="tc-input mt-1 text-xs" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-700">Weight (kg)</label>
            <input value={newWeight} onChange={(e) => setNewWeight(e.target.value)} type="number" step="0.1" className="tc-input mt-1 text-xs" />
          </div>
          <button type="submit" className="tc-btn-primary py-2 text-xs">Save Point</button>
        </form>
      )}

      {/* Top row: Recorded trends + Adherence */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 tc-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <TrendingDown className="h-4 w-4 text-teal-600" />
                Recorded Health Measurements
              </h2>
              <p className="text-xs text-slate-500">Synthetic longitudinal vitals &amp; lab records</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'hba1c', label: 'HbA1c (%)' },
                  { id: 'fastingGlucose', label: 'Glucose' },
                  { id: 'bp', label: 'Blood Pressure' },
                  { id: 'weightKg', label: 'Weight' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMetric(m.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                    metric === m.id
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={actualMeasurements} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E0E4F1" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#606891' }} />
                <YAxis tick={{ fontSize: 12, fill: '#606891' }} domain={['auto', 'auto']} />
                <Tooltip contentStyle={{ borderRadius: 10, borderColor: '#C5CBE0', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {metric === 'hba1c' && (
                  <>
                    <ReferenceLine y={7.0} stroke="#188F71" strokeDasharray="4 4" label={{ value: 'Target 7.0%', fontSize: 11, fill: '#14715A', position: 'insideTopRight' }} />
                    <Line type="monotone" dataKey="hba1c" name="HbA1c (%)" stroke="#4457D4" strokeWidth={3} dot={{ r: 5 }} />
                  </>
                )}
                {metric === 'fastingGlucose' && (
                  <>
                    <ReferenceLine y={130} stroke="#188F71" strokeDasharray="4 4" label={{ value: 'Ref 130', fontSize: 11, fill: '#14715A', position: 'insideTopRight' }} />
                    <Line type="monotone" dataKey="fastingGlucose" name="Fasting Glucose (mg/dL)" stroke="#4457D4" strokeWidth={3} dot={{ r: 5 }} />
                  </>
                )}
                {metric === 'bp' && (
                  <>
                    <Line type="monotone" dataKey="systolicBp" name="Systolic (mmHg)" stroke="#1A2145" strokeWidth={2.5} dot={{ r: 4 }} />
                    <Line type="monotone" dataKey="diastolicBp" name="Diastolic (mmHg)" stroke="#4457D4" strokeWidth={2.5} dot={{ r: 4 }} />
                  </>
                )}
                {metric === 'weightKg' && (
                  <Line type="monotone" dataKey="weightKg" name="Weight (kg)" stroke="#1A2145" strokeWidth={3} dot={{ r: 5 }} />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Medication Adherence Chart */}
        <div className="xl:col-span-5 tc-card p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Activity className="h-4 w-4 text-emerald-600" />
                Medication Adherence (7-Day)
              </h2>
              <p className="text-xs text-slate-500">Synced with Patient Portal dose check-ins</p>
            </div>
            <StatusBadge label={`Avg: ${avgAdherence}%`} tone={avgAdherence >= 85 ? 'green' : 'amber'} />
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activePatient.adherenceSeries} margin={{ top: 10, right: 10, left: -12, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E0E4F1" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#606891' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#606891' }} unit="%" />
                <Tooltip contentStyle={{ borderRadius: 10, borderColor: '#C5CBE0', fontSize: 12 }} />
                <Bar dataKey="percent" name="Adherence %" fill="#4457D4" radius={[6, 6, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Explicitly Illustrative Predicted vs Actual Chart */}
      <div className="tc-card p-5 space-y-4 border-amber-200">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">
                Illustrative Glucose Trajectory: Actual vs. Simulated Forecast
              </h2>
              <StatusBadge label="SIMULATED · NON-CLINICAL · NOT VALIDATED" tone="amber" dot />
            </div>
            <p className="text-xs text-slate-600 mt-1">
              Dashed line represents a purely illustrative demo projection for hackathon presentation — <strong>not</strong> a validated clinical prediction model.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => sendForecastReportToDoctor(activePatient.id)}
              className="tc-btn-secondary py-1.5 text-xs"
            >
              <Send className="h-3.5 w-3.5 text-teal-600" />
              Send Forecast Report to Doctor
            </button>
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900">
              <AlertTriangle className="h-4 w-4 text-amber-700" />
              Do not use for medical dosing
            </div>
          </div>
        </div>

        <div className="h-72 w-full">
          {hasForecast ? (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={fullSeries} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E0E4F1" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#606891' }} />
                <YAxis tick={{ fontSize: 12, fill: '#606891' }} domain={[105, 175]} />
                <Tooltip contentStyle={{ borderRadius: 10, borderColor: '#C5CBE0', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area
                  type="monotone"
                  dataKey="forecastRange"
                  name="Illustrative Band (Simulated)"
                  stroke="none"
                  fill="#F9D6A5"
                  fillOpacity={0.55}
                />
                <Line
                  type="monotone"
                  dataKey="actualGlucose"
                  name="Recorded Fasting Glucose (mg/dL)"
                  stroke="#1A2145"
                  strokeWidth={3}
                  dot={{ r: 5 }}
                  connectNulls={false}
                />
                <Line
                  type="monotone"
                  dataKey="simulatedForecast"
                  name="Simulated Forecast (Non-Clinical)*"
                  stroke="#D98422"
                  strokeWidth={2.5}
                  strokeDasharray="6 4"
                  dot={{ r: 4, fill: '#D98422' }}
                  connectNulls
                />
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 text-center text-sm text-slate-600">
              No simulated forecast series configured for {activePatient.name}. Switch to <strong>Aarav Mehta</strong> in the top bar to view the illustrative predicted-vs-actual glucose band.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
