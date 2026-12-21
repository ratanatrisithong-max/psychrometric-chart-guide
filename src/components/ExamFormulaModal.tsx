import React, { useState } from 'react';
import { ArrowLeftRight, BookMarked, X } from 'lucide-react';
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

type FormulaTab = 'psychro' | 'cooling' | 'refrig' | 'convert';

/**
 * Complete Midterm Exam Formula Sheet (01215464 Ch. 2–6) + Live Unit Converter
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
  const [tab, setTab] = useState<FormulaTab>('psychro');

  // Unit Converter States
  const [pKpa, setPKpa] = useState<number>(101.325);
  const [tempC, setTempC] = useState<number>(25);
  const [powerKw, setPowerKw] = useState<number>(3.51685);
  const [flowLs, setFlowLs] = useState<number>(471.95);

  const cardClass = darkChrome
    ? 'border-slate-800 bg-slate-800/50'
    : 'border-slate-200 bg-slate-50/80';
  const inpClass = `w-28 rounded-md border px-2 py-1 text-right font-mono-num text-xs font-semibold outline-none focus:border-[#006B4E] ${
    darkChrome
      ? 'border-slate-700 bg-slate-900 text-slate-100'
      : 'border-slate-300 bg-white text-slate-900'
  }`;

  const psychroItems =
    unit === 'IP'
      ? [
          {
            title: isTh ? 'เอนทาลปี & อัตราส่วนความชื้น (IP)' : 'Enthalpy & Humidity Ratio (IP)',
            eq: 'h = 0.240·DB + W·(1061 + 0.444·DB)  [Btu/lb_da]\nW = 0.621945 · Pw / (P - Pw),   W\' (gr/lb) = 7000 · W',
            live: `h = ${activeState.h.toFixed(2)} Btu/lb  |  W = ${activeState.w.toFixed(5)} lb/lb (${activeState.wDisplay.toFixed(1)} gr/lb)  |  v = ${activeState.v.toFixed(3)} ft³/lb`,
          },
          {
            title: isTh ? 'Standard Air Constants (ตามสไลด์เรียน IP: ρ = 0.075 lb/ft³)' : 'Standard Air Constants (IP: ρ = 0.075 lb/ft³)',
            eq: 'qs = 1.10 · CFM · Δt   [Btu/hr]   (or 1.08 · CFM · Δt)\nqL = 4840 · CFM · ΔW = 0.68 · CFM · ΔW\'(gr/lb)   [Btu/hr]\nqT = 4.5 · CFM · Δh   [Btu/hr]   |   1 TR = 12,000 Btu/hr\nṁ_w (น้ำกลั่นตัว/เติม) = 4.5 · CFM · ΔW = (CFM / 1556) · ΔW\'  [lb/hr]',
            live: activeProcess
              ? `Qs = ${Math.round(Math.abs(activeProcess.qs)).toLocaleString()} | Ql = ${Math.round(Math.abs(activeProcess.ql)).toLocaleString()} | Qt = ${Math.round(Math.abs(activeProcess.qt)).toLocaleString()} Btu/h (${activeProcess.tons.toFixed(2)} TR) | ṁ_w = ${Math.abs(activeProcess.moistureRate).toFixed(2)} lb/h`
              : '',
          },
          {
            title: isTh ? 'การผสมลม, SHR, EST/ADP, Contact & Bypass Factor' : 'Mixing, SHR, EST/ADP, Contact & Bypass Factor',
            eq: 'T_mix = (T_RA·q_RA + T_OA·q_OA) / (q_RA + q_OA)\nSHR = Qs / Qt  |  CF = (DB₁ - DB₂) / (DB₁ - EST)  |  BF = 1 - CF\nCFM_in = ṁ_a · v₁ / 60  |  CFM_out = ṁ_a · v₂ / 60',
            live: activeProcess?.adp
              ? `EST/ADP = ${activeProcess.adp.db.toFixed(1)}°F | CF = ${((activeProcess.contactFactor ?? 0) * 100).toFixed(1)}% | BF = ${((activeProcess.bypassFactor ?? 0) * 100).toFixed(1)}%`
              : '',
          },
        ]
      : [
          {
            title: isTh ? 'เอนทาลปี & อัตราส่วนความชื้น (SI)' : 'Enthalpy & Humidity Ratio (SI)',
            eq: 'h = 1.006·DB + W·(2501 + 1.86·DB)  [kJ/kg_da]\nW = 0.621945 · Pw / (P - Pw),   g/kg = 1000 · W',
            live: `h = ${activeState.h.toFixed(2)} kJ/kg  |  W = ${activeState.w.toFixed(5)} kg/kg (${activeState.wDisplay.toFixed(2)} g/kg)  |  v = ${activeState.v.toFixed(4)} m³/kg`,
          },
          {
            title: isTh ? 'Standard Air Constants (ตามสไลด์เรียน SI: ρ = 1.204 kg/m³)' : 'Standard Air Constants (SI: ρ = 1.204 kg/m³)',
            eq: 'qs = 1.23 · Q(L/s) · Δt   [W]\nqL = 3010 · Q(L/s) · ΔW   [W]\nqT = 1.204 · Q(L/s) · Δh  [W]   |   1 TR = 3,516.85 W = 3.517 kW\nṁ_w (น้ำกลั่นตัว/เติม) = 1.204 · Q(L/s) · ΔW · 3.6  [kg/hr]',
            live: activeProcess
              ? `Qs = ${Math.abs(activeProcess.qs).toFixed(2)} kW | Ql = ${Math.abs(activeProcess.ql).toFixed(2)} kW | Qt = ${Math.abs(activeProcess.qt).toFixed(2)} kW (${activeProcess.tons.toFixed(2)} TR) | ṁ_w = ${Math.abs(activeProcess.moistureRate).toFixed(2)} kg/h`
              : '',
          },
          {
            title: isTh ? 'การผสมลม, SHR, EST/ADP, Contact & Bypass Factor' : 'Mixing, SHR, EST/ADP, Contact & Bypass Factor',
            eq: 'T_mix = (T_RA·q_RA + T_OA·q_OA) / (q_RA + q_OA)\nSHR = Qs / Qt  |  CF = (DB₁ - DB₂) / (DB₁ - EST)  |  BF = 1 - CF',
            live: activeProcess?.adp
              ? `EST/ADP = ${activeProcess.adp.db.toFixed(1)}°C | CF = ${((activeProcess.contactFactor ?? 0) * 100).toFixed(1)}% | BF = ${((activeProcess.bypassFactor ?? 0) * 100).toFixed(1)}%`
              : '',
          },
        ];

  const coolingItems = [
    {
      title: isTh ? 'ค่าความต้านทานความร้อนรวม (R_T) & U-Factor' : 'Thermal Resistance (R_T) & U-Factor',
      eq: 'R = L / k  (solid)  |  R = 1 / h  (air film)  |  R_T = R_o + ΣR_i + R_i\nU = 1 / R_T   |   Parallel paths: U_av = a·U_a + b·U_b + ...',
      live: 'SI Air Films: Ro ≈ 0.03–0.04 (fo=25), Ri ≈ 0.12 (vert, fi=8.33), 0.16 (horiz, fi=6.25) m²·K/W',
    },
    {
      title: isTh ? 'การนำความร้อนผนัง/หลังคา/กระจก (CLTD_cor)' : 'Conduction Through Exterior Envelope (CLTD_cor)',
      eq: 'Q = U · A · CLTD_cor   |   t_m = t_o − DR / 2\nSI Opaque: CLTD_cor = (CLTD + LM)·k + (25.5 − t_R) + (t_m − 29.4)\nIP Opaque: CLTD_cor = (CLTD + LM)·k + (78 − t_R) + (t_m − 85)\nGlass: omits LM & k  |  Color k: 0.5 (light roof), 0.65 (light wall), 1.0 (dark)',
      live: 'Interior partitions/floors: Q = U · A · (t_adjacent − t_room)',
    },
    {
      title: isTh ? 'รังสีอาทิตย์ผ่านกระจก & กันสาด (SLF)' : 'Solar Radiation Through Glass & Overhang (SLF)',
      eq: 'Q_solar = A · SC · SHGF · CLF\nOverhang shadow drop: L_shadow = SLF × Overhang_depth\nShaded height = L_shadow − top_gap  →  use North (shaded) SHGF for shaded area',
      live: '',
    },
    {
      title: isTh ? 'โหลดภายใน (คน / ไฟ / อุปกรณ์), Infiltration & Aircraft Cabin' : 'Internal Loads, Infiltration & Aircraft Cabin',
      eq: 'People: Qs = N·SHG·CLF,  Ql = N·LHG (Latent NEVER uses CLF!)\nLights: Q = W·F_ul·F_sa·CLF (SI)  |  3.41·W·F_ul·F_sa·CLF (IP)  [F_sa: 1.25 fluor, 1.0 LED/incand]\nInfiltration: Q(L/s) = ACH·V(m³)/3.6  |  CFM = ACH·V(ft³)/60\nAircraft Cabin (14 CFR 25.831): Min OA ≥ 0.55 lb/min per occupant | CLF ≈ 1 | Qs = ṁ·cp·ΔT',
      live: '',
    },
  ];

  const refrigItems = [
    {
      title: isTh ? 'Carnot & Vapor Compression Cycle (VCC)' : 'Carnot & Vapor Compression Cycle (VCC)',
      eq: 'COP_Carnot = T_L / (T_H − T_L)   [use absolute K or °R!]\nq_L = h₁ − h₃  |  w_s = h₂ₛ − h₁  |  η_c = w_s / w_c  |  w_c = h₂ − h₁\nCOP = q_L / w_c = Q̇_L / Ẇ_c  |  EER = 3.412 · COP\n% Vapor (Flash gas at evap inlet A) = (h_A − h_f) / (h_g − h_f) × 100%',
      live: 'ṁ = Q̇_L / (h₁ − h₃)  |  Vol = ṁ·v₁ = ṁ / ρ₁  |  Ẇ_c = Q̇_L / COP',
    },
    {
      title: isTh ? 'Air Cycle Machine / Reversed Brayton (Aircraft ACM)' : 'Air Cycle Machine / Reversed Brayton (Aircraft ACM)',
      eq: 'T₂ₛ / T₁ = (P_h / P_l)^((γ−1)/γ)   |   T₄ₛ / T₃ = (P_l / P_h)^((γ−1)/γ)   [γ = 1.4]\nT₂,act = T₁ + (T₂ₛ − T₁) / η_c   |   T₄,act = T₃ − η_t·(T₃ − T₄ₛ)\nCOP_ideal = [(P_h / P_l)^((γ−1)/γ) − 1]⁻¹\nCOP_actual = (T₁ − T₄,act) / [(T₂,act − T₁) − (T₃ − T₄,act)]',
      live: 'All temperatures T₁, T₂, T₃, T₄ MUST be in Kelvin (K = °C + 273.15) or Rankine (°R = °F + 459.67)!',
    },
    {
      title: isTh ? 'Part-Load Performance (PLR)' : 'Part-Load Performance (PLR)',
      eq: 'PLR = Q̇_L / Q̇_full   |   Ẇ_full = Q̇_full / COP_rated\nẆ_c = Ẇ_full · (a + b·PLR + c·PLR²)\nReciprocating: (0.02, 1.43, -0.48) | Hermetic: (0.16, 0.32, 0.52) | Centrifugal: (0.05, 0.54, 0.39)',
      live: '',
    },
  ];

  const tabs: Array<{ id: FormulaTab; label: string }> = [
    { id: 'psychro', label: isTh ? 'ไซโครฯ (บท 2–3)' : 'Psychro (Ch.2–3)' },
    { id: 'cooling', label: isTh ? 'ภาระเย็น (บท 4–5)' : 'Cooling Load (4–5)' },
    { id: 'refrig', label: isTh ? 'ทำความเย็น/ACM (6)' : 'Refrig / ACM (6)' },
    { id: 'convert', label: isTh ? 'แปลงหน่วยด่วน' : 'Unit Converter' },
  ];

  const renderCards = (items: Array<{ title: string; eq: string; live: string }>) => (
    <div className="space-y-2.5">
      {items.map((item) => (
        <div key={item.title} className={`rounded-xl border p-3 ${cardClass}`}>
          <div className="text-xs font-bold text-[#006B4E] dark:text-emerald-400">{item.title}</div>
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
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className={`flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${
          darkChrome
            ? 'border-slate-700 bg-slate-900 text-slate-100'
            : 'border-slate-200 bg-white text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200/70 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <BookMarked className="h-4 w-4 text-[#006B4E]" />
            <h2 className="text-sm font-bold">
              {isTh
                ? 'สรุปสูตรสอบกลางภาค (01215464) & แปลงหน่วยด่วน'
                : 'Midterm Exam Formula Sheet (01215464) & Unit Converter'}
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

        {/* Tabs */}
        <div
          className={`grid grid-cols-2 gap-1 border-b p-2 sm:grid-cols-4 ${
            darkChrome ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
          }`}
        >
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition-all ${
                tab === item.id
                  ? 'bg-[#006B4E] text-white shadow-xs'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {tab === 'psychro' && renderCards(psychroItems)}
          {tab === 'cooling' && renderCards(coolingItems)}
          {tab === 'refrig' && renderCards(refrigItems)}
          {tab === 'convert' && (
            <div className="space-y-3 text-xs">
              <div className={`rounded-xl border p-3 ${cardClass}`}>
                <div className="mb-2 flex items-center gap-1.5 font-bold text-[#006B4E] dark:text-emerald-400">
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  <span>{isTh ? 'ความดัน (Pressure)' : 'Pressure'}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <label className="flex items-center justify-between gap-1">
                    <span>kPa</span>
                    <input
                      type="number"
                      step={1}
                      value={Number(pKpa.toFixed(3))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setPKpa(n);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>bar</span>
                    <input
                      type="number"
                      step={0.1}
                      value={Number((pKpa / 100).toFixed(4))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setPKpa(n * 100);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>atm</span>
                    <input
                      type="number"
                      step={0.1}
                      value={Number((pKpa / 101.325).toFixed(4))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setPKpa(n * 101.325);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>psia</span>
                    <input
                      type="number"
                      step={0.5}
                      value={Number((pKpa * 0.1450377).toFixed(3))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setPKpa(n / 0.1450377);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>in. Hg</span>
                    <input
                      type="number"
                      step={0.5}
                      value={Number((pKpa / 3.386389).toFixed(3))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setPKpa(n * 3.386389);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>Torr</span>
                    <input
                      type="number"
                      step={10}
                      value={Number((pKpa * 7.50062).toFixed(1))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setPKpa(n / 7.50062);
                      }}
                      className={inpClass}
                    />
                  </label>
                </div>
              </div>

              <div className={`rounded-xl border p-3 ${cardClass}`}>
                <div className="mb-2 font-bold text-[#006B4E] dark:text-emerald-400">
                  {isTh ? 'อุณหภูมิ (Temperature)' : 'Temperature'}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <label className="flex items-center justify-between gap-1">
                    <span>°C</span>
                    <input
                      type="number"
                      step={1}
                      value={Number(tempC.toFixed(2))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setTempC(n);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>°F</span>
                    <input
                      type="number"
                      step={1}
                      value={Number(((tempC * 9) / 5 + 32).toFixed(2))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setTempC(((n - 32) * 5) / 9);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>K</span>
                    <input
                      type="number"
                      step={1}
                      value={Number((tempC + 273.15).toFixed(2))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setTempC(n - 273.15);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>°R</span>
                    <input
                      type="number"
                      step={1}
                      value={Number(((tempC * 9) / 5 + 491.67).toFixed(2))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setTempC(((n - 491.67) * 5) / 9);
                      }}
                      className={inpClass}
                    />
                  </label>
                </div>
              </div>

              <div className={`rounded-xl border p-3 ${cardClass}`}>
                <div className="mb-2 font-bold text-[#006B4E] dark:text-emerald-400">
                  {isTh ? 'กำลังความเย็น (Cooling Capacity / Power)' : 'Cooling Capacity / Power'}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <label className="flex items-center justify-between gap-1">
                    <span>kW</span>
                    <input
                      type="number"
                      step={0.5}
                      value={Number(powerKw.toFixed(3))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setPowerKw(n);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>W</span>
                    <input
                      type="number"
                      step={100}
                      value={Number((powerKw * 1000).toFixed(1))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setPowerKw(n / 1000);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>Btu/h</span>
                    <input
                      type="number"
                      step={500}
                      value={Number((powerKw * 3412.142).toFixed(1))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setPowerKw(n / 3412.142);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>TR</span>
                    <input
                      type="number"
                      step={0.5}
                      value={Number((powerKw / 3.51685).toFixed(3))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setPowerKw(n * 3.51685);
                      }}
                      className={inpClass}
                    />
                  </label>
                </div>
              </div>

              <div className={`rounded-xl border p-3 ${cardClass}`}>
                <div className="mb-2 font-bold text-[#006B4E] dark:text-emerald-400">
                  {isTh ? 'อัตราการไหลอากาศ (Airflow)' : 'Airflow Rate'}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <label className="flex items-center justify-between gap-1">
                    <span>L/s</span>
                    <input
                      type="number"
                      step={10}
                      value={Number(flowLs.toFixed(2))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setFlowLs(n);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>CFM</span>
                    <input
                      type="number"
                      step={50}
                      value={Number((flowLs / 0.471947).toFixed(1))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setFlowLs(n * 0.471947);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>m³/s</span>
                    <input
                      type="number"
                      step={0.05}
                      value={Number((flowLs / 1000).toFixed(4))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setFlowLs(n * 1000);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>m³/hr</span>
                    <input
                      type="number"
                      step={50}
                      value={Number((flowLs * 3.6).toFixed(1))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setFlowLs(n / 3.6);
                      }}
                      className={inpClass}
                    />
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
