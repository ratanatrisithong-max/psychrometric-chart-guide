import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Lock,
  Pin,
  RotateCcw,
  Unlock,
} from 'lucide-react';
import { NumInput } from './NumInput';
import {
  PropKey,
  PsychroState,
  PsychroWarningCode,
  STD_PRESSURE_KPA,
  UnitSystem,
  altitudeFeetToKpa,
  altitudeMetersToKpa,
  getPropValue,
  inHgToKpa,
  kpaToAltitudeMeters,
  kpaToInHg,
} from '../lib/psychrometrics';
import { Language, Translations } from '../i18n/types';

interface InputPanelProps {
  t: Translations;
  lang: Language;
  unit: UnitSystem;
  darkChrome: boolean;
  /** [mostRecentKey, secondLockedKey] — the 2 active inputs driving the solver */
  activeKeys: [PropKey, PropKey];
  state: PsychroState;
  warnings: PsychroWarningCode[];
  pressureKpa: number;
  altitudeUnlocked: boolean;
  onEditProperty: (key: PropKey, value: number) => void;
  onPromoteKey: (key: PropKey) => void;
  onPinPoint: (label: string, color: string) => void;
  onToggleAltitudeUnlock: () => void;
  onPressureKpaChange: (pKpa: number) => void;
  onResetSeaLevel: () => void;
}

const PIN_COLORS = ['#EA580C', '#2563EB', '#DC2626', '#7C3AED', '#0D9488', '#D97706'];

interface PropFieldMeta {
  key: PropKey;
  label: string;
  unitLabel: string;
  min: number;
  max: number;
  step: number;
  decimals: number;
  accent: string;
}

function getAllFieldMeta(unit: UnitSystem, t: Translations): PropFieldMeta[] {
  return [
    {
      key: 'DB',
      label: t.props.db,
      unitLabel: unit === 'IP' ? '°F' : '°C',
      min: unit === 'IP' ? 32 : 0,
      max: unit === 'IP' ? 120 : 50,
      step: unit === 'IP' ? 0.5 : 0.2,
      decimals: 1,
      accent: 'text-blue-600 dark:text-blue-400',
    },
    {
      key: 'WB',
      label: t.props.wb,
      unitLabel: unit === 'IP' ? '°F' : '°C',
      min: unit === 'IP' ? 32 : 0,
      max: unit === 'IP' ? 92 : 35,
      step: unit === 'IP' ? 0.5 : 0.2,
      decimals: 1,
      accent: 'text-teal-600 dark:text-teal-400',
    },
    {
      key: 'RH',
      label: t.props.rh,
      unitLabel: '%',
      min: 0,
      max: 100,
      step: 1,
      decimals: 1,
      accent: 'text-violet-600 dark:text-violet-400',
    },
    {
      key: 'W',
      label: t.props.w,
      unitLabel: t.units.w[unit],
      min: 0,
      max: 0.03,
      step: 0.0001,
      decimals: 5,
      accent: 'text-emerald-700 dark:text-emerald-400',
    },
    {
      key: 'DP',
      label: t.props.dp,
      unitLabel: unit === 'IP' ? '°F' : '°C',
      min: unit === 'IP' ? 15 : -10,
      max: unit === 'IP' ? 90 : 32,
      step: unit === 'IP' ? 0.5 : 0.2,
      decimals: 1,
      accent: 'text-sky-600 dark:text-sky-400',
    },
    {
      key: 'h',
      label: t.props.h,
      unitLabel: t.units.h[unit],
      min: unit === 'IP' ? 8 : 2,
      max: unit === 'IP' ? 62 : 125,
      step: unit === 'IP' ? 0.2 : 0.5,
      decimals: 2,
      accent: 'text-purple-600 dark:text-purple-400',
    },
    {
      key: 'v',
      label: t.props.v,
      unitLabel: t.units.v[unit],
      min: unit === 'IP' ? 12.2 : 0.77,
      max: unit === 'IP' ? 15.6 : 0.98,
      step: unit === 'IP' ? 0.02 : 0.002,
      decimals: unit === 'IP' ? 2 : 3,
      accent: 'text-amber-600 dark:text-amber-400',
    },
  ];
}

export const InputPanel: React.FC<InputPanelProps> = ({
  t,
  lang,
  unit,
  darkChrome,
  activeKeys,
  state,
  warnings,
  pressureKpa,
  altitudeUnlocked,
  onEditProperty,
  onPromoteKey,
  onPinPoint,
  onToggleAltitudeUnlock,
  onPressureKpaChange,
  onResetSeaLevel,
}) => {
  const [pinLabel, setPinLabel] = useState('');
  const [pinColor, setPinColor] = useState(PIN_COLORS[0]);
  const [advOpen, setAdvOpen] = useState(false);

  const fields = getAllFieldMeta(unit, t);
  const wSecFactor = unit === 'IP' ? 7000 : 1000;

  // Per-field text buffers so users can freely type decimals without cursor jumping
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const justFocusedFieldRef = useRef<string | null>(null);

  useEffect(() => {
    setDrafts((prev) => {
      const next: Record<string, string> = {};
      for (const f of fields) {
        if (focusedField === f.key && prev[f.key] !== undefined) {
          next[f.key] = prev[f.key];
        } else {
          const val = getPropValue(state, f.key);
          next[f.key] = Number.isFinite(val) ? val.toFixed(f.decimals) : '';
        }
      }
      // Secondary W field (gr/lb or g/kg)
      if (focusedField === 'W_SEC' && prev.W_SEC !== undefined) {
        next.W_SEC = prev.W_SEC;
      } else {
        next.W_SEC = Number.isFinite(state.wDisplay) ? state.wDisplay.toFixed(1) : '';
      }
      return next;
    });
  }, [state, unit, focusedField]);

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

  const isTh = lang === 'th';

  return (
    <div className="space-y-3.5">
      {/* Header + Usage Tip */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[#006B4E] dark:text-emerald-400">
            {isTh ? 'คุณสมบัติอากาศทั้ง 7 ค่า (กรอกช่องใดก็ได้ 2 ค่า)' : 'All 7 Properties (Edit Any 2 Fields)'}
          </h3>
        </div>
        <p className="mt-1 text-[11px] leading-snug opacity-75">
          {isTh
            ? 'พิมพ์ตัวเลขลงในช่องที่ทราบ 2 ช่องใดก็ได้ อีก 5 ช่องจะคำนวณอัตโนมัติ (ช่องกรอบเขียวคือ 2 ค่าตั้งต้นล่าสุด)'
            : 'Type any 2 known values directly — the remaining 5 calculate automatically. Green cards mark the 2 active inputs.'}
        </p>
      </div>

      {/* Validation Warnings */}
      {warnings.length > 0 && (
        <div className="space-y-1 rounded-lg border border-amber-400/60 bg-amber-50 p-2 text-[11px] text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
          {warnings.map((w) => (
            <div key={w} className="flex items-start gap-1.5">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>{t.inputPanel.warnings[w]}</span>
            </div>
          ))}
        </div>
      )}

      {/* All 7 Editable Property Cards */}
      <section className="space-y-2">
        {fields.map((f) => {
          const idx = activeKeys.indexOf(f.key);
          const isLocked = idx !== -1;
          const numericVal = getPropValue(state, f.key);
          const isW = f.key === 'W';

          return (
            <div
              key={f.key}
              className={`rounded-xl border px-2.5 py-2 transition-all ${
                isLocked
                  ? darkChrome
                    ? 'border-[#2e9e79]/75 bg-[#192822] shadow-2xs'
                    : 'border-[#0f4c3a] bg-[#edf4f0]/75 shadow-2xs'
                  : darkChrome
                    ? 'border-[#262e2a] bg-[#1a1f1d] hover:border-[#34403a]'
                    : 'border-[#e3ded2] bg-[#fcfbf8] hover:border-[#cfc8b8]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onPromoteKey(f.key)}
                    title={
                      isTh
                        ? 'ล็อกค่านี้เป็นค่าตั้งต้นหลัก'
                        : 'Lock this property as primary input'
                    }
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md transition-colors ${
                      isLocked
                        ? 'bg-[#0f4c3a] text-[#fcfbf8] dark:bg-[#2e9e79] dark:text-[#0c1411]'
                        : darkChrome
                          ? 'bg-[#252d29] text-[#8d9691] hover:bg-[#2e3833] hover:text-[#f0eee9]'
                          : 'bg-[#f2eee6] text-[#8c857b] hover:bg-[#e5dfd2] hover:text-[#1c1917]'
                    }`}
                  >
                    {isLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-semibold">{f.label}</span>
                      {isLocked ? (
                        <span className="shrink-0 rounded bg-[#0f4c3a]/12 px-1.5 py-0.2 font-mono-num text-[9.5px] font-bold text-[#0f4c3a] dark:bg-[#2e9e79]/20 dark:text-[#6ee7b7]">
                          {isTh ? `ค่าที่ ${idx + 1}` : `In ${idx + 1}`}
                        </span>
                      ) : (
                        <span className="shrink-0 text-[9.5px] opacity-45">
                          {isTh ? 'อัตโนมัติ' : 'Auto'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Primary Numeric Input */}
                <div className="flex shrink-0 items-center gap-1">
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label={f.label}
                    value={drafts[f.key] ?? numericVal.toFixed(f.decimals)}
                    onFocus={(e) => {
                      setFocusedField(f.key);
                      justFocusedFieldRef.current = f.key;
                      const el = e.currentTarget;
                      el.select();
                      window.requestAnimationFrame(() => {
                        if (document.activeElement === el) el.select();
                      });
                    }}
                    onMouseUp={(e) => {
                      if (justFocusedFieldRef.current === f.key) {
                        e.preventDefault();
                        e.currentTarget.select();
                        justFocusedFieldRef.current = null;
                      }
                    }}
                    onBlur={() => {
                      justFocusedFieldRef.current = null;
                      setFocusedField((cur) => (cur === f.key ? null : cur));
                    }}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setDrafts((d) => ({ ...d, [f.key]: raw }));
                      const n = parseFloat(raw);
                      if (!Number.isNaN(n)) {
                        onEditProperty(f.key, n);
                      }
                    }}
                    className={`w-[88px] rounded-md border px-2 py-1 text-right font-mono-num text-xs font-bold outline-none transition-colors focus:border-[#006B4E] ${
                      isLocked
                        ? `${f.accent} ${
                            darkChrome
                              ? 'border-emerald-600/60 bg-slate-900'
                              : 'border-emerald-300 bg-white'
                          }`
                        : darkChrome
                          ? 'border-slate-700 bg-slate-900/80 text-slate-200'
                          : 'border-slate-200 bg-slate-50/70 text-slate-800 focus:bg-white'
                    }`}
                  />
                  <span className="w-11 text-[10.5px] font-medium opacity-70">{f.unitLabel}</span>
                </div>
              </div>

              {/* Extra direct gr/lb or g/kg input synced 1:1 with W */}
              {isW && (
                <div className="mt-1.5 flex items-center justify-end gap-1 border-t border-slate-200/50 pt-1.5 dark:border-slate-700/50">
                  <span className="mr-auto pl-6 text-[10.5px] opacity-65">
                    {isTh ? 'หรือกรอกเป็นหน่วยย่อย' : 'or enter directly in'}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label={t.units.wSecondary[unit]}
                    value={drafts.W_SEC ?? state.wDisplay.toFixed(1)}
                    onFocus={(e) => {
                      setFocusedField('W_SEC');
                      justFocusedFieldRef.current = 'W_SEC';
                      const el = e.currentTarget;
                      el.select();
                      window.requestAnimationFrame(() => {
                        if (document.activeElement === el) el.select();
                      });
                    }}
                    onMouseUp={(e) => {
                      if (justFocusedFieldRef.current === 'W_SEC') {
                        e.preventDefault();
                        e.currentTarget.select();
                        justFocusedFieldRef.current = null;
                      }
                    }}
                    onBlur={() => {
                      justFocusedFieldRef.current = null;
                      setFocusedField((cur) => (cur === 'W_SEC' ? null : cur));
                    }}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setDrafts((d) => ({ ...d, W_SEC: raw }));
                      const n = parseFloat(raw);
                      if (!Number.isNaN(n)) {
                        onEditProperty('W', n / wSecFactor);
                      }
                    }}
                    className={`w-[88px] rounded-md border px-2 py-0.5 text-right font-mono-num text-xs font-semibold outline-none focus:border-[#006B4E] ${
                      darkChrome
                        ? 'border-slate-700 bg-slate-900 text-emerald-300'
                        : 'border-slate-200 bg-white text-emerald-700'
                    }`}
                  />
                  <span className="w-11 text-[10.5px] font-medium opacity-70">
                    {t.units.wSecondary[unit]}
                  </span>
                </div>
              )}

              {/* Range slider shown on the 2 active inputs for quick tactile tuning */}
              {isLocked && (
                <div className="mt-1.5 px-0.5">
                  <input
                    type="range"
                    className="psychro-slider w-full"
                    min={f.min}
                    max={f.max}
                    step={f.step}
                    value={Math.max(f.min, Math.min(f.max, numericVal))}
                    onChange={(e) => onEditProperty(f.key, parseFloat(e.target.value))}
                  />
                </div>
              )}
            </div>
          );
        })}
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
        <p className="mt-2 text-[11px] opacity-65">{t.inputPanel.clickChartHint}</p>
      </form>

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
                  <NumInput
                    disabled={!altitudeUnlocked}
                    value={altDisplay}
                    step={unit === 'IP' ? 100 : 50}
                    onValueChange={(n) =>
                      onPressureKpaChange(
                        unit === 'IP' ? altitudeFeetToKpa(n) : altitudeMetersToKpa(n)
                      )
                    }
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
                  <NumInput
                    disabled={!altitudeUnlocked}
                    value={Number(pDisplay.toFixed(3))}
                    step={unit === 'IP' ? 0.05 : 0.2}
                    onValueChange={(n) => {
                      if (n > 10) {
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
