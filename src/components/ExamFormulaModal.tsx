import React from 'react';
import { BookMarked, X } from 'lucide-react';
import { PsychroState, UnitSystem } from '../lib/psychrometrics';
import { TwoPointProcessMetrics } from '../lib/processes';
import { Language } from '../i18n/types';

interface ExamFormulaModalProps {
  lang: Language;
  unit: UnitSystem;
  darkChrome: boolean;
  activeState: PsychroState;
  activeProcess: TwoPointProcessMetrics | null;
  onClose: () => void;
}

/**
 * Exam Quick-Reference HVAC Formula Sheet with live substituted numbers
 * for the active unit system (IP or SI).
 */
export const ExamFormulaModal: React.FC<ExamFormulaModalProps> = ({
  lang,
  unit,
  darkChrome,
  activeState,
  activeProcess,
  onClose,
}) => {
  const isTh = lang === 'th';

  const ipFormulas = [
    {
      title: isTh ? 'เอนทาลปีจำเพาะ (Enthalpy, h)' : 'Specific Enthalpy (h)',
      eq: 'h = 0.240·DB + W·(1061 + 0.444·DB)',
      live: `= 0.240(${activeState.db.toFixed(1)}) + ${activeState.w.toFixed(5)}(1061 + 0.444×${activeState.db.toFixed(1)}) = ${activeState.h.toFixed(2)} Btu/lb`,
    },
    {
      title: isTh ? 'อัตราส่วนความชื้น (Humidity Ratio, W)' : 'Humidity Ratio (W)',
      eq: 'W = 0.621945 · Pw / (P - Pw),   gr/lb = 7000 · W',
      live: `W = ${activeState.w.toFixed(5)} lb/lb = ${activeState.wDisplay.toFixed(1)} gr/lb`,
    },
    {
      title: isTh ? 'ปริมาตรจำเพาะ (Specific Volume, v)' : 'Specific Volume (v)',
      eq: 'v = 0.370486 · (DB + 459.67) · (1 + 1.60786·W) / P_psia',
      live: `v = ${activeState.v.toFixed(3)} ft³/lb_da`,
    },
    {
      title: isTh ? 'ภาระความร้อน (Standard Air Shortcuts vs Exact Mass Flow)' : 'HVAC Heat Transfer Loads (IP)',
      eq: 'Exact: ṁ = 60·CFM / v  |  Qt = ṁ·Δh,  Qs = ṁ·cpm·ΔDB,  Ql = Qt - Qs\nStd Air: Qs ≈ 1.08·CFM·ΔDB,  Ql ≈ 0.68·CFM·Δ(gr/lb),  Qt ≈ 4.5·CFM·Δh,  TR = |Qt|/12000',
      live: activeProcess
        ? `ṁ = ${activeProcess.massFlow.toFixed(0)} lb/hr  →  Qs = ${Math.round(Math.abs(activeProcess.qs)).toLocaleString()} | Ql = ${Math.round(Math.abs(activeProcess.ql)).toLocaleString()} | Qt = ${Math.round(Math.abs(activeProcess.qt)).toLocaleString()} Btu/h (${activeProcess.tons.toFixed(2)} TR)`
        : isTh
          ? 'ปักหมุดอย่างน้อย 2 จุดเพื่อดูตัวเลขแทนค่าสด'
          : 'Pin 2+ points to see live substituted values',
    },
    {
      title: isTh ? 'การผสมอากาศและคอยล์เย็น (Mixing, SHR, BF, CF)' : 'Mixing, SHR, Bypass & Contact Factor',
      eq: 'SHR = Qs / Qt  |  h_M = f_OA·h_OA + (1 - f_OA)·h_R  |  W_M = f_OA·W_OA + (1 - f_OA)·W_R\nBF = (DB_S - ADP) / (DB_M - ADP)  |  CF = 1 - BF',
      live: activeProcess
        ? `SHR = ${activeProcess.shr?.toFixed(3) ?? '—'}${
            activeProcess.adp
              ? `  |  ADP = ${activeProcess.adp.db.toFixed(1)}°F  |  BF = ${((activeProcess.bypassFactor ?? 0) * 100).toFixed(1)}%`
              : ''
          }`
        : '',
    },
  ];

  const siFormulas = [
    {
      title: isTh ? 'เอนทาลปีจำเพาะ (Enthalpy, h)' : 'Specific Enthalpy (h)',
      eq: 'h = 1.006·DB + W·(2501 + 1.86·DB)',
      live: `= 1.006(${activeState.db.toFixed(1)}) + ${activeState.w.toFixed(5)}(2501 + 1.86×${activeState.db.toFixed(1)}) = ${activeState.h.toFixed(2)} kJ/kg`,
    },
    {
      title: isTh ? 'อัตราส่วนความชื้น (Humidity Ratio, W)' : 'Humidity Ratio (W)',
      eq: 'W = 0.621945 · Pw / (P - Pw),   g/kg = 1000 · W',
      live: `W = ${activeState.w.toFixed(5)} kg/kg = ${activeState.wDisplay.toFixed(2)} g/kg`,
    },
    {
      title: isTh ? 'ปริมาตรจำเพาะ (Specific Volume, v)' : 'Specific Volume (v)',
      eq: 'v = 0.287042 · (DB + 273.15) · (1 + 1.60786·W) / P_kPa',
      live: `v = ${activeState.v.toFixed(4)} m³/kg_da`,
    },
    {
      title: isTh ? 'ภาระความร้อน (Exact Mass Flow & Standard Air)' : 'HVAC Heat Transfer Loads (SI)',
      eq: 'Exact: ṁ = (L/s ÷ 1000) / v  [kg/s]  |  Qt = ṁ·Δh [kW],  Qs = ṁ·cpm·ΔDB [kW],  Ql = Qt - Qs\nStd Air: Qs ≈ 1.21·(m³/s)·ΔDB,  Ql ≈ 3.01·(m³/s)·Δ(g/kg),  TR = |Qt| / 3.517',
      live: activeProcess
        ? `ṁ = ${activeProcess.massFlow.toFixed(3)} kg/s  →  Qs = ${Math.abs(activeProcess.qs).toFixed(2)} kW | Ql = ${Math.abs(activeProcess.ql).toFixed(2)} kW | Qt = ${Math.abs(activeProcess.qt).toFixed(2)} kW (${activeProcess.tons.toFixed(2)} TR)`
        : isTh
          ? 'ปักหมุดอย่างน้อย 2 จุดเพื่อดูตัวเลขแทนค่าสด'
          : 'Pin 2+ points to see live substituted values',
    },
    {
      title: isTh ? 'การผสมอากาศและคอยล์เย็น (Mixing, SHR, BF, CF)' : 'Mixing, SHR, Bypass & Contact Factor',
      eq: 'SHR = Qs / Qt  |  h_M = f_OA·h_OA + (1 - f_OA)·h_R  |  W_M = f_OA·W_OA + (1 - f_OA)·W_R\nBF = (DB_S - ADP) / (DB_M - ADP)  |  CF = 1 - BF',
      live: activeProcess
        ? `SHR = ${activeProcess.shr?.toFixed(3) ?? '—'}${
            activeProcess.adp
              ? `  |  ADP = ${activeProcess.adp.db.toFixed(1)}°C  |  BF = ${((activeProcess.bypassFactor ?? 0) * 100).toFixed(1)}%`
              : ''
          }`
        : '',
    },
  ];

  const items = unit === 'IP' ? ipFormulas : siFormulas;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className={`max-h-[85vh] w-full max-w-2xl overflow-hidden rounded-2xl border shadow-2xl ${
          darkChrome
            ? 'border-slate-700 bg-slate-900 text-slate-100'
            : 'border-slate-200 bg-white text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200/70 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <BookMarked className="h-4 w-4 text-[#006B4E]" />
            <h2 className="text-sm font-bold">
              {isTh
                ? `สรุปสูตรคำนวณ HVAC & แทนค่าสด (${unit})`
                : `HVAC Exam Formula Sheet & Live Values (${unit})`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 opacity-70 hover:bg-slate-100 hover:opacity-100 dark:hover:bg-slate-800"
            aria-label="Close formula sheet"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[72vh] space-y-2.5 overflow-y-auto p-4">
          {items.map((item) => (
            <div
              key={item.title}
              className={`rounded-xl border p-3 ${
                darkChrome
                  ? 'border-slate-800 bg-slate-800/50'
                  : 'border-slate-200 bg-slate-50/80'
              }`}
            >
              <div className="text-xs font-bold text-[#006B4E] dark:text-emerald-400">
                {item.title}
              </div>
              <pre className="mt-1 whitespace-pre-wrap font-mono-num text-[11.5px] leading-relaxed">
                {item.eq}
              </pre>
              {item.live && (
                <div className="mt-1.5 rounded-lg bg-emerald-600/10 px-2.5 py-1.5 font-mono-num text-[11px] font-semibold text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200">
                  {item.live}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
