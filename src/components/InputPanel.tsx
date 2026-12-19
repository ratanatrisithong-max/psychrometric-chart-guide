import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Lock,
  Pin,
  RotateCcw,
  Unlock,
} from 'lucide-react';
import {
  InputPair,
  PsychroState,
  PsychroWarningCode,
  STD_PRESSURE_KPA,
  UnitSystem,
  altitudeFeetToKpa,
  altitudeMetersToKpa,
  inHgToKpa,
  kpaToAltitudeMeters,
  kpaToInHg,
} from '../lib/psychrometrics';
import { Translations } from '../i18n/types';

interface InputPanelProps {
  t: Translations;
  unit: UnitSystem;
  darkChrome: boolean;
  pair: InputPair;
  val1: number;
  val2: number;
  state: PsychroState;
  warnings: PsychroWarningCode[];
  pressureKpa: number;
  altitudeUnlocked: boolean;
  onPairChange: (pair: InputPair) => void;
  onVal1Change: (v: number) => void;
  onVal2Change: (v: number) => void;
  onPinPoint: (label: string, color: string) => void;
  onToggleAltitudeUnlock: () => void;
  onPressureKpaChange: (pKpa: number) => void;
  onResetSeaLevel: () => void;
}

const PIN_COLORS = ['#EA580C', '#2563EB', '#DC2626', '#7C3AED', '#0D9488', '#D97706'];

interface FieldSpec {
  label: string;
  unitLabel: string;
  min: number;
  max: number;
  step: number;
  decimals: number;
}

function getPairFieldSpecs(pair: InputPair, unit: UnitSystem, t: Translations): [FieldSpec, FieldSpec] {
  const dbSpec: FieldSpec =
    unit === 'IP'
      ? { label: t.props.db, unitLabel: '°F', min: 32, max: 120, step: 0.5, decimals: 1 }
      : { label: t.props.db, unitLabel: '°C', min: 0, max: 50, step: 0.2, decimals: 1 };

  const wbSpec: FieldSpec =
    unit === 'IP'
      ? { label: t.props.wb, unitLabel: '°F', min: 32, max: 95, step: 0.5, decimals: 1 }
      : { label: t.props.wb, unitLabel: '°C', min: 0, max: 35, step: 0.2, decimals: 1 };

  const dpSpec: FieldSpec =
    unit === 'IP'
      ? { label: t.props.dp, unitLabel: '°F', min: 15, max: 90, step: 0.5, decimals: 1 }
      : { label: t.props.dp, unitLabel: '°C', min: -10, max: 32, step: 0.2, decimals: 1 };

  const rhSpec: FieldSpec = {
    label: t.props.rh,
    unitLabel: '%',
    min: 0,
    max: 100,
    step: 1,
    decimals: 1,
  };

  const wSpec: FieldSpec = {
    label: t.props.w,
    unitLabel: t.units.w[unit],
    min: 0,
    max: 0.03,
    step: 0.0001,
    decimals: 5,
  };

  const hSpec: FieldSpec =
    unit === 'IP'
      ? { label: t.props.h, unitLabel: 'Btu/lb', min: 8, max: 62, step: 0.2, decimals: 2 }
      : { label: t.props.h, unitLabel: 'kJ/kg', min: 2, max: 125, step: 0.5, decimals: 1 };

  switch (pair) {
    case 'DB_RH':
      return [dbSpec, rhSpec];
    case 'DB_WB':
      return [dbSpec, wbSpec];
    case 'DB_W':
      return [dbSpec, wSpec];
    case 'DB_DP':
      return [dbSpec, dpSpec];
    case 'DB_h':
      return [dbSpec, hSpec];
    case 'WB_RH':
      return [wbSpec, rhSpec];
  }
}

export const InputPanel: React.FC<InputPanelProps> = ({
  t,
  unit,
  darkChrome,
  pair,
  val1,
  val2,
  state,
  warnings,
  pressureKpa,
  altitudeUnlocked,
  onPairChange,
  onVal1Change,
  onVal2Change,
  onPinPoint,
  onToggleAltitudeUnlock,
  onPressureKpaChange,
  onResetSeaLevel,
}) => {
  const [pinLabel, setPinLabel] = useState('');
  const [pinColor, setPinColor] = useState(PIN_COLORS[0]);
  const [advOpen, setAdvOpen] = useState(false);

  const [spec1, spec2] = getPairFieldSpecs(pair, unit, t);

  // Smooth local text buffers so users can freely clear/type decimals (e.g. "75.5" or "0.009") without cursor jumps
  const [text1, setText1] = useState(() =>
    Number.isFinite(val1) ? String(Number(val1.toFixed(spec1.decimals))) : ''
  );
  const [text2, setText2] = useState(() =>
    Number.isFinite(val2) ? String(Number(val2.toFixed(spec2.decimals))) : ''
  );
  const [focus1, setFocus1] = useState(false);
  const [focus2, setFocus2] = useState(false);

  useEffect(() => {
    if (!focus1 && Number.isFinite(val1)) {
      setText1(String(Number(val1.toFixed(spec1.decimals))));
    }
  }, [val1, spec1.decimals, focus1]);

  useEffect(() => {
    if (!focus2 && Number.isFinite(val2)) {
      setText2(String(Number(val2.toFixed(spec2.decimals))));
    }
  }, [val2, spec2.decimals, focus2]);

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onPinPoint(pinLabel.trim(), pinColor);
    setPinLabel('');
    const nextIdx = (PIN_COLORS.indexOf(pinColor) + 1) % PIN_COLORS.length;
    setPinColor(PIN_COLORS[nextIdx]);
  };

  const altMeters = kpaToAltitudeMeters(pressureKpa);
  const altDisplay = unit === 'IP' ? Math.round(altMeters / 0.3048) : Math.round(altMeters);
  const pDisplay = unit === 'IP' ? kpaToInHg(pressureKpa) : pressureKpa;

  const cardClass = darkChrome
    ? 'border-slate-800 bg-slate-800/60'
    : 'border-slate-200 bg-slate-50/80';

  const propCards = [
    {
      label: t.props.db,
      value: `${state.db.toFixed(1)}`,
      unitText: t.units.db[unit],
      accent: 'text-blue-600 dark:text-blue-400',
    },
    {
      label: t.props.wb,
      value: `${state.wb.toFixed(1)}`,
      unitText: t.units.wb[unit],
      accent: 'text-teal-600 dark:text-teal-400',
    },
    {
      label: t.props.rh,
      value: `${state.rh.toFixed(1)}`,
      unitText: '%',
      accent: 'text-violet-600 dark:text-violet-400',
    },
    {
      label: t.props.w,
      value: `${state.w.toFixed(5)}`,
      unitText: `${t.units.w[unit]} • ${state.wDisplay.toFixed(1)} ${t.units.wSecondary[unit]}`,
      accent: 'text-emerald-700 dark:text-emerald-400',
      spanTwo: true,
    },
    {
      label: t.props.dp,
      value: `${state.dp.toFixed(1)}`,
      unitText: t.units.dp[unit],
      accent: 'text-sky-600 dark:text-sky-400',
    },
    {
      label: t.props.h,
      value: `${state.h.toFixed(2)}`,
      unitText: t.units.h[unit],
      accent: 'text-purple-600 dark:text-purple-400',
    },
    {
      label: t.props.v,
      value: `${state.v.toFixed(unit === 'IP' ? 2 : 3)}`,
      unitText: t.units.v[unit],
      accent: 'text-amber-600 dark:text-amber-400',
      spanTwo: true,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Input Pair Selector + Sliders */}
      <section className={`rounded-xl border p-3 ${cardClass}`}>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[#006B4E] dark:text-emerald-400">
            {t.inputPanel.title}
          </h3>
        </div>

        <label className="mb-1 block text-[11px] font-medium opacity-75">
          {t.inputPanel.inputPair}
        </label>
        <select
          value={pair}
          onChange={(e) => onPairChange(e.target.value as InputPair)}
          className={`mb-3 w-full rounded-lg border px-2.5 py-1.5 text-xs font-medium outline-none focus:border-[#006B4E] ${
            darkChrome
              ? 'border-slate-700 bg-slate-900 text-slate-100'
              : 'border-slate-200 bg-white text-slate-800'
          }`}
        >
          {(Object.keys(t.inputPanel.pairLabels) as InputPair[]).map((k) => (
            <option key={k} value={k}>
              {t.inputPanel.pairLabels[k]}
            </option>
          ))}
        </select>

        {/* Input 1 */}
        <div className="mb-3 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold">{spec1.label}</label>
            <div className="flex items-center gap-1">
              <input
                type="text"
                inputMode="decimal"
                value={text1}
                onFocus={(e) => {
                  setFocus1(true);
                  e.currentTarget.select();
                }}
                onBlur={() => {
                  setFocus1(false);
                  if (Number.isFinite(val1)) {
                    setText1(String(Number(val1.toFixed(spec1.decimals))));
                  }
                }}
                onChange={(e) => {
                  const raw = e.target.value;
                  setText1(raw);
                  const n = parseFloat(raw);
                  if (!Number.isNaN(n)) onVal1Change(n);
                }}
                className={`w-24 rounded-md border px-2 py-1 text-right font-mono-num text-xs font-semibold outline-none focus:border-[#006B4E] ${
                  darkChrome
                    ? 'border-slate-700 bg-slate-900 text-slate-100'
                    : 'border-slate-300 bg-white text-slate-900'
                }`}
              />
              <span className="w-10 text-[11px] opacity-70">{spec1.unitLabel}</span>
            </div>
          </div>
          <input
            type="range"
            className="psychro-slider w-full"
            min={spec1.min}
            max={spec1.max}
            step={spec1.step}
            value={Math.max(spec1.min, Math.min(spec1.max, val1))}
            onChange={(e) => onVal1Change(parseFloat(e.target.value))}
          />
        </div>

        {/* Input 2 */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold">{spec2.label}</label>
            <div className="flex items-center gap-1">
              <input
                type="text"
                inputMode="decimal"
                value={text2}
                onFocus={(e) => {
                  setFocus2(true);
                  e.currentTarget.select();
                }}
                onBlur={() => {
                  setFocus2(false);
                  if (Number.isFinite(val2)) {
                    setText2(String(Number(val2.toFixed(spec2.decimals))));
                  }
                }}
                onChange={(e) => {
                  const raw = e.target.value;
                  setText2(raw);
                  const n = parseFloat(raw);
                  if (!Number.isNaN(n)) onVal2Change(n);
                }}
                className={`w-24 rounded-md border px-2 py-1 text-right font-mono-num text-xs font-semibold outline-none focus:border-[#006B4E] ${
                  darkChrome
                    ? 'border-slate-700 bg-slate-900 text-slate-100'
                    : 'border-slate-300 bg-white text-slate-900'
                }`}
              />
              <span className="w-10 text-[11px] opacity-70">{spec2.unitLabel}</span>
            </div>
          </div>
          <input
            type="range"
            className="psychro-slider w-full"
            min={spec2.min}
            max={spec2.max}
            step={spec2.step}
            value={Math.max(spec2.min, Math.min(spec2.max, val2))}
            onChange={(e) => onVal2Change(parseFloat(e.target.value))}
          />
        </div>

        {/* Validation Warnings */}
        {warnings.length > 0 && (
          <div className="mt-3 space-y-1 rounded-lg border border-amber-400/60 bg-amber-50 p-2 text-[11px] text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
            {warnings.map((w) => (
              <div key={w} className="flex items-start gap-1.5">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>{t.inputPanel.warnings[w]}</span>
              </div>
            ))}
          </div>
        )}

        <p className="mt-2.5 text-[11px] opacity-65">{t.inputPanel.clickChartHint}</p>
      </section>

      {/* Pin Current State Form */}
      <form onSubmit={handlePinSubmit} className={`rounded-xl border p-3 ${cardClass}`}>
        <div className="flex items-center gap-2">
          <input
            type="text"
            maxLength={10}
            value={pinLabel}
            onChange={(e) => setPinLabel(e.target.value)}
            placeholder={t.inputPanel.pointLabelPlaceholder}
            className={`min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-xs outline-none focus:border-[#006B4E] ${
              darkChrome
                ? 'border-slate-700 bg-slate-900 text-slate-100 placeholder:text-slate-500'
                : 'border-slate-200 bg-white text-slate-800 placeholder:text-slate-400'
            }`}
          />
          <div className="flex items-center gap-1">
            {PIN_COLORS.slice(0, 4).map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => setPinColor(col)}
                className={`h-5 w-5 rounded-full border-2 transition-transform ${
                  pinColor === col ? 'scale-115 border-slate-900 dark:border-white' : 'border-transparent'
                }`}
                style={{ backgroundColor: col }}
                aria-label={`Color ${col}`}
              />
            ))}
          </div>
          <button
            type="submit"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#006B4E] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#00553E]"
          >
            <Pin className="h-3.5 w-3.5" />
            <span>{t.inputPanel.pinPoint}</span>
          </button>
        </div>
      </form>

      {/* All 7 Moist-Air Properties Readout */}
      <section>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wide opacity-75">
          {t.inputPanel.propertiesTitle}
        </h3>
        <div className="grid grid-cols-2 gap-2">
          {propCards.map((item) => (
            <div
              key={item.label}
              className={`rounded-xl border px-2.5 py-2 ${cardClass} ${
                item.spanTwo ? 'col-span-2' : ''
              }`}
            >
              <div className="truncate text-[10px] font-medium opacity-70">{item.label}</div>
              <div className="mt-0.5 flex items-baseline justify-between gap-1">
                <span className={`font-mono-num text-sm font-bold ${item.accent}`}>
                  {item.value}
                </span>
                <span className="truncate font-mono-num text-[10px] opacity-70">
                  {item.unitText}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Collapsible Advanced: Altitude / Barometric Pressure (Sea Level Locked by Default) */}
      <section className={`rounded-xl border ${cardClass}`}>
        <button
          type="button"
          onClick={() => setAdvOpen((o) => !o)}
          className="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs font-semibold"
        >
          <span className="flex items-center gap-1.5">
            {altitudeUnlocked ? (
              <Unlock className="h-3.5 w-3.5 text-amber-500" />
            ) : (
              <Lock className="h-3.5 w-3.5 text-[#006B4E]" />
            )}
            <span>{t.inputPanel.advancedTitle}</span>
          </span>
          {advOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {advOpen && (
          <div className="space-y-3 border-t border-slate-200/70 px-3 py-3 dark:border-slate-700/70">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] opacity-80">
                {altitudeUnlocked ? t.inputPanel.unlockAltitude : t.inputPanel.seaLevelLocked}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleAltitudeUnlock}
                  className={`rounded-md px-2 py-1 text-[11px] font-semibold ${
                    altitudeUnlocked
                      ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                      : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                  }`}
                >
                  {altitudeUnlocked ? 'Lock' : 'Unlock'}
                </button>
                {Math.abs(pressureKpa - STD_PRESSURE_KPA) > 0.05 && (
                  <button
                    type="button"
                    onClick={onResetSeaLevel}
                    title={t.inputPanel.resetSeaLevel}
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-600/15 px-2 py-1 text-[11px] font-semibold text-[#006B4E] dark:text-emerald-300"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Sea Level
                  </button>
                )}
              </div>
            </div>

            <div className={`space-y-2 ${!altitudeUnlocked ? 'pointer-events-none opacity-55' : ''}`}>
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-medium">{t.inputPanel.altitudeLabel}</label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    disabled={!altitudeUnlocked}
                    value={altDisplay}
                    step={unit === 'IP' ? 100 : 50}
                    onChange={(e) => {
                      const n = parseFloat(e.target.value);
                      if (!Number.isNaN(n)) {
                        onPressureKpaChange(
                          unit === 'IP' ? altitudeFeetToKpa(n) : altitudeMetersToKpa(n)
                        );
                      }
                    }}
                    className={`w-20 rounded-md border px-2 py-1 text-right font-mono-num text-xs ${
                      darkChrome
                        ? 'border-slate-700 bg-slate-900 text-slate-100'
                        : 'border-slate-300 bg-white text-slate-900'
                    }`}
                  />
                  <span className="w-8 text-[11px] opacity-70">{t.units.altitude[unit]}</span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-medium">{t.inputPanel.pressureLabel}</label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    disabled={!altitudeUnlocked}
                    value={Number(pDisplay.toFixed(3))}
                    step={unit === 'IP' ? 0.05 : 0.2}
                    onChange={(e) => {
                      const n = parseFloat(e.target.value);
                      if (!Number.isNaN(n) && n > 10) {
                        const kpa = unit === 'IP' ? inHgToKpa(n) : n;
                        if (kpa >= 45 && kpa <= 115) onPressureKpaChange(kpa);
                      }
                    }}
                    className={`w-20 rounded-md border px-2 py-1 text-right font-mono-num text-xs ${
                      darkChrome
                        ? 'border-slate-700 bg-slate-900 text-slate-100'
                        : 'border-slate-300 bg-white text-slate-900'
                    }`}
                  />
                  <span className="w-10 text-[11px] opacity-70">{t.units.pressure[unit]}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
