import React from 'react';
import { AlertTriangle, ArrowRight, Flame, Pin, Trash2 } from 'lucide-react';
import {
  AirflowBasis,
  CoilSystemMetrics,
  MixingResult,
  ProcessMode,
  RoomLoadDesignResult,
  TwoPointProcessMetrics,
} from '../lib/processes';
import { PsychroState, UnitSystem } from '../lib/psychrometrics';
import { PinnedPoint } from '../lib/urlState';
import { Language, Translations } from '../i18n/types';
import { AhuSchematicCard } from './AhuSchematicCard';
import { Frac, Sub } from './MathExpr';

interface ProcessPanelProps {
  t: Translations;
  lang: Language;
  unit: UnitSystem;
  darkChrome: boolean;
  activeState: PsychroState;
  pinnedPoints: PinnedPoint[];
  processMode: ProcessMode;
  airflowBasis: AirflowBasis;
  fromId: string;
  toId: string;
  roomId: string;
  supplyId: string;
  oaId: string;
  airflow: number;
  oaFraction: number;
  /** Direct q_RA + q_OA mixing option */
  mixInputMode: 'flows' | 'fraction';
  mixRaFlow: number;
  mixOaFlow: number;
  /** Room-Load Reverse Design inputs */
  designRscl: number; // Btu/hr in IP, W in SI
  designRlcl: number; // Btu/hr in IP, W in SI
  designSpecMode: 'by_supply_db' | 'by_airflow';
  designSupplyDb: number;
  designSupplyFlow: number;
  designOaFlow: number;
  designEnableReheat: boolean;
  designCoilLeaveRh: number;
  twoPointMetrics: TwoPointProcessMetrics | null;
  mixingResult: MixingResult | null;
  coilMetrics: CoilSystemMetrics | null;
  designResult: RoomLoadDesignResult | null;
  onFocusPoint: (pt: PinnedPoint) => void;
  onRemovePoint: (id: string) => void;
  onClearAll: () => void;
  onQuickPinCurrent: () => void;
  onPinCustomState: (label: string, color: string, state: PsychroState) => void;
  onProcessModeChange: (mode: ProcessMode) => void;
  onAirflowBasisChange: (basis: AirflowBasis) => void;
  onFromIdChange: (id: string) => void;
  onToIdChange: (id: string) => void;
  onRoomIdChange: (id: string) => void;
  onSupplyIdChange: (id: string) => void;
  onOaIdChange: (id: string) => void;
  onAirflowChange: (flow: number) => void;
  onOaFractionChange: (frac: number) => void;
  onMixInputModeChange: (mode: 'flows' | 'fraction') => void;
  onMixRaFlowChange: (flow: number) => void;
  onMixOaFlowChange: (flow: number) => void;
  onDesignRsclChange: (v: number) => void;
  onDesignRlclChange: (v: number) => void;
  onDesignSpecModeChange: (m: 'by_supply_db' | 'by_airflow') => void;
  onDesignSupplyDbChange: (v: number) => void;
  onDesignSupplyFlowChange: (v: number) => void;
  onDesignOaFlowChange: (v: number) => void;
  onDesignEnableReheatChange: (v: boolean) => void;
  onDesignCoilLeaveRhChange: (v: number) => void;
}

function fmtPower(val: number, unit: UnitSystem): string {
  if (unit === 'IP') {
    return `${Math.round(val).toLocaleString()} Btu/h`;
  }
  return `${val.toFixed(2)} kW`;
}

export const ProcessPanel: React.FC<ProcessPanelProps> = ({
  t,
  lang,
  unit,
  darkChrome,
  activeState,
  pinnedPoints,
  processMode,
  airflowBasis,
  fromId,
  toId,
  roomId,
  supplyId,
  oaId,
  airflow,
  oaFraction,
  mixInputMode,
  mixRaFlow,
  mixOaFlow,
  designRscl,
  designRlcl,
  designSpecMode,
  designSupplyDb,
  designSupplyFlow,
  designOaFlow,
  designEnableReheat,
  designCoilLeaveRh,
  twoPointMetrics,
  mixingResult,
  coilMetrics,
  designResult,
  onFocusPoint,
  onRemovePoint,
  onClearAll,
  onQuickPinCurrent,
  onPinCustomState,
  onProcessModeChange,
  onAirflowBasisChange,
  onFromIdChange,
  onToIdChange,
  onRoomIdChange,
  onSupplyIdChange,
  onOaIdChange,
  onAirflowChange,
  onOaFractionChange,
  onMixInputModeChange,
  onMixRaFlowChange,
  onMixOaFlowChange,
  onDesignRsclChange,
  onDesignRlclChange,
  onDesignSpecModeChange,
  onDesignSupplyDbChange,
  onDesignSupplyFlowChange,
  onDesignOaFlowChange,
  onDesignEnableReheatChange,
  onDesignCoilLeaveRhChange,
}) => {
  const isTh = lang === 'th';
  const cardClass = darkChrome
    ? 'border-slate-800 bg-slate-800/60'
    : 'border-slate-200 bg-slate-50/80';
  const inputClass = `w-24 rounded-md border px-2 py-1 text-right font-mono-num text-xs font-semibold outline-none focus:border-[#006B4E] ${
    darkChrome
      ? 'border-slate-700 bg-slate-900 text-slate-100'
      : 'border-slate-300 bg-white text-slate-900'
  }`;
  const selectClass = `w-full rounded-lg border px-2 py-1.5 text-xs font-medium outline-none focus:border-[#006B4E] ${
    darkChrome
      ? 'border-slate-700 bg-slate-900 text-slate-100'
      : 'border-slate-200 bg-white text-slate-800'
  }`;

  const unitT = t.units.db[unit];
  const flowUnit = t.units.airflow[unit];
  const loadInputUnit = unit === 'IP' ? 'Btu/h' : 'W';

  const modeButtons: Array<{ id: ProcessMode; label: string }> = [
    { id: 'two_point', label: isTh ? '2 จุด' : '2-Point' },
    { id: 'mixing', label: isTh ? 'ผสมลม' : 'Mixing' },
    { id: 'coil', label: isTh ? 'คอยล์เย็น' : 'Coil' },
    { id: 'design', label: isTh ? 'ออกแบบ' : 'Design' },
  ];

  const renderLoadSummary = (title: string, proc: TwoPointProcessMetrics, highlight = false) => (
    <div
      className={`rounded-xl border p-2.5 ${
        highlight
          ? 'border-[#006B4E]/60 bg-emerald-50/60 dark:bg-emerald-950/35'
          : cardClass
      }`}
    >
      <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
        <span>{title}</span>
        <span className="font-mono-num text-[11px] text-[#006B4E] dark:text-emerald-400">
          {proc.tons.toFixed(2)} TR
        </span>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono-num text-[11px]">
        <div className="flex justify-between">
          <span className="opacity-70">ΔDB</span>
          <b>
            {proc.deltaDb >= 0 ? '+' : ''}
            {proc.deltaDb.toFixed(1)}
            {unitT}
          </b>
        </div>
        <div className="flex justify-between">
          <span className="opacity-70">Δh</span>
          <b>
            {proc.deltaH >= 0 ? '+' : ''}
            {proc.deltaH.toFixed(2)}
          </b>
        </div>
        <div className="flex justify-between">
          <span className="opacity-70"><Sub base="Q" sub="s" /></span>
          <b>{fmtPower(Math.abs(proc.qs), unit)}</b>
        </div>
        <div className="flex justify-between">
          <span className="opacity-70"><Sub base="Q" sub="l" /></span>
          <b>{fmtPower(Math.abs(proc.ql), unit)}</b>
        </div>
        <div className="flex justify-between">
          <span className="opacity-70"><Sub base="Q" sub="t" /></span>
          <b className="text-[#006B4E] dark:text-emerald-300">{fmtPower(Math.abs(proc.qt), unit)}</b>
        </div>
        <div className="flex justify-between">
          <span className="opacity-70">SHR</span>
          <b className="text-amber-600 dark:text-amber-400">
            {proc.shr !== null ? proc.shr.toFixed(3) : '—'}
          </b>
        </div>
        <div className="flex justify-between">
          <span className="opacity-70"><Sub base="ṁ" sub="a" /></span>
          <b>
            {unit === 'IP'
              ? `${Math.round(proc.massFlow).toLocaleString()} lb/h`
              : `${proc.massFlow.toFixed(3)} kg/s`}
          </b>
        </div>
        <div className="flex justify-between">
          <span className="opacity-70"><Sub base="ṁ" sub="w" /></span>
          <b className="text-sky-700 dark:text-sky-300">
            {Math.abs(proc.moistureRate).toFixed(2)} {unit === 'IP' ? 'lb/h' : 'kg/h'}
          </b>
        </div>
        <div className="col-span-2 flex justify-between border-t border-slate-200/60 pt-1 text-[10.5px] dark:border-slate-700/60">
          <span className="opacity-70">
            {isTh ? 'ลมเข้า → ออก' : 'Flow in → out'}
          </span>
          <b>
            {Math.round(proc.flowIn).toLocaleString()} → {Math.round(proc.flowOut).toLocaleString()}{' '}
            {flowUnit}
          </b>
        </div>
        <div className="col-span-2 flex items-center justify-between text-[10.5px]">
          <span className="inline-flex items-center opacity-70">
            <Frac num="Δh" den="ΔW" />
          </span>
          <b>
            {proc.dhDw !== null ? (
              unit === 'IP' ? (
                <>{Math.round(proc.dhDw)} Btu/<Sub base="lb" sub="w" /></>
              ) : (
                `${(proc.dhDw / 1000).toFixed(2)} kJ/g`
              )
            ) : (
              '∞ (Sensible)'
            )}
          </b>
        </div>
      </div>

      {proc.adp && (
        <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-slate-900/5 p-1.5 font-mono-num text-[10px] dark:bg-white/5">
          <div>
            <div className="opacity-65">EST / ADP</div>
            <div className="font-bold text-sky-700 dark:text-sky-300">
              {proc.adp.db.toFixed(1)}
              {unitT}
            </div>
          </div>
          <div>
            <div className="opacity-65">CF</div>
            <div className="font-bold text-emerald-700 dark:text-emerald-300">
              {proc.contactFactor !== null ? `${(proc.contactFactor * 100).toFixed(1)}%` : '—'}
            </div>
          </div>
          <div>
            <div className="opacity-65">BF</div>
            <div className="font-bold">
              {proc.bypassFactor !== null ? `${(proc.bypassFactor * 100).toFixed(1)}%` : '—'}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-3.5">
      {/* Pinned Points List */}
      <section className={`rounded-xl border p-3 ${cardClass}`}>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[#006B4E] dark:text-emerald-400">
            {t.processPanel.pinnedPointsTitle} ({pinnedPoints.length})
          </h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onQuickPinCurrent}
              className="inline-flex items-center gap-1 rounded-md bg-[#006B4E] px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#00553E]"
            >
              <Pin className="h-3 w-3" />
              <span>+ P</span>
            </button>
            {pinnedPoints.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="rounded-md px-1.5 py-1 text-[11px] text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
              >
                {t.processPanel.clearAll}
              </button>
            )}
          </div>
        </div>

        {pinnedPoints.length === 0 ? (
          <p className="text-xs opacity-70">{t.processPanel.noPinnedHint}</p>
        ) : (
          <div className="space-y-1.5">
            {pinnedPoints.map((pt) => (
              <div
                key={pt.id}
                className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                  darkChrome
                    ? 'border-slate-700/80 bg-slate-900/70'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onFocusPoint(pt)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: pt.color }}
                  />
                  <span className="font-bold">{pt.label}</span>
                  <span className="truncate font-mono-num text-[11px] opacity-75">
                    {pt.state.db.toFixed(1)}
                    {unitT}, {pt.state.rh.toFixed(0)}% • h={pt.state.h.toFixed(1)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemovePoint(pt.id)}
                  className="rounded p-1 opacity-60 hover:bg-rose-500/10 hover:text-rose-500 hover:opacity-100"
                  aria-label={`Remove ${pt.label}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Process Mode & Standard/Exact Air Basis */}
      <section className={`rounded-xl border p-3 ${cardClass}`}>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wide opacity-80">
            {t.processPanel.modeTitle}
          </h3>
          {/* Standard Air (course slide constants) vs Exact Density */}
          <div
            className={`inline-flex rounded-md p-0.5 text-[10px] font-semibold ${
              darkChrome ? 'bg-slate-900' : 'bg-slate-200/80'
            }`}
            title={
              isTh
                ? 'Standard Air ใช้ค่าคงที่ตามสไลด์เรียน (IP: 1.10/4840/4.5, SI: 1.23/3010/1.204)'
                : 'Standard Air uses textbook constants (IP: 1.10/4840/4.5, SI: 1.23/3010/1.204)'
            }
          >
            <button
              type="button"
              onClick={() => onAirflowBasisChange('standard')}
              className={`rounded px-1.5 py-0.5 transition-all ${
                airflowBasis === 'standard' ? 'bg-[#006B4E] text-white' : 'opacity-70 hover:opacity-100'
              }`}
            >
              {isTh ? 'Std Air (สไลด์)' : 'Std Air'}
            </button>
            <button
              type="button"
              onClick={() => onAirflowBasisChange('exact')}
              className={`rounded px-1.5 py-0.5 transition-all ${
                airflowBasis === 'exact' ? 'bg-[#006B4E] text-white' : 'opacity-70 hover:opacity-100'
              }`}
            >
              {isTh ? 'Exact (v จริง)' : 'Exact v'}
            </button>
          </div>
        </div>

        <div
          className={`mb-3 grid grid-cols-4 gap-1 rounded-lg p-1 ${
            darkChrome ? 'bg-slate-900' : 'bg-slate-200/70'
          }`}
        >
          {modeButtons.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onProcessModeChange(m.id)}
              className={`rounded-md px-1 py-1.5 text-[11px] font-semibold transition-all ${
                processMode === m.id
                  ? 'bg-[#006B4E] text-white shadow-xs'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Mode 4: Reverse / Complete Room-Load Design (Works even with 0 pinned points — uses Point P as Room!) */}
        {processMode === 'design' ? (
          <div className="space-y-2.5">
            <p className="text-[11px] leading-snug opacity-75">
              {isTh
                ? 'กรอกภาระห้อง (RSCL, RLCL) เพื่อหาลมจ่าย (S), ปริมาณลม, จุดผสม (M), ภาระคอยล์, EST และ CF/BF อัตโนมัติ'
                : 'Enter Room loads (RSCL, RLCL) to solve Supply (S), Airflow, Mixed Air (M), Coil Load, EST & CF/BF.'}
            </p>

            {/* Room State Picker (defaults to Point P if no pinned points) */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] opacity-75">{t.processPanel.roomPoint}</label>
                <select
                  value={roomId}
                  onChange={(e) => onRoomIdChange(e.target.value)}
                  className={selectClass}
                >
                  <option value="__P__">
                    P ({activeState.db.toFixed(1)}
                    {unitT}, {activeState.rh.toFixed(0)}%)
                  </option>
                  {pinnedPoints.map((pt) => (
                    <option key={pt.id} value={pt.id}>
                      {pt.label} ({pt.state.db.toFixed(1)}
                      {unitT})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] opacity-75">{t.processPanel.oaPoint}</label>
                <select
                  value={oaId}
                  onChange={(e) => onOaIdChange(e.target.value)}
                  className={selectClass}
                >
                  <option value="">{isTh ? '— ไม่มี OA (0%) —' : '— None (0% OA) —'}</option>
                  {pinnedPoints.map((pt) => (
                    <option key={pt.id} value={pt.id}>
                      {pt.label} ({pt.state.db.toFixed(1)}
                      {unitT})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* RSCL & RLCL */}
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium">RSCL ({isTh ? 'สัมผัสห้อง' : 'Room Sensible'})</label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={0}
                  step={unit === 'IP' ? 1000 : 100}
                  value={designRscl}
                  onChange={(e) => {
                    const n = parseFloat(e.target.value);
                    if (!Number.isNaN(n) && n >= 0) onDesignRsclChange(n);
                  }}
                  className={inputClass}
                />
                <span className="w-10 text-[11px] opacity-70">{loadInputUnit}</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium">RLCL ({isTh ? 'แฝงห้อง' : 'Room Latent'})</label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={0}
                  step={unit === 'IP' ? 1000 : 100}
                  value={designRlcl}
                  onChange={(e) => {
                    const n = parseFloat(e.target.value);
                    if (!Number.isNaN(n) && n >= 0) onDesignRlclChange(n);
                  }}
                  className={inputClass}
                />
                <span className="w-10 text-[11px] opacity-70">{loadInputUnit}</span>
              </div>
            </div>

            {/* Specify Supply DB OR Supply Airflow */}
            <div
              className={`grid grid-cols-2 gap-1 rounded-lg p-1 text-[11px] font-semibold ${
                darkChrome ? 'bg-slate-900' : 'bg-slate-200/70'
              }`}
            >
              <button
                type="button"
                onClick={() => onDesignSpecModeChange('by_supply_db')}
                className={`rounded-md py-1 ${
                  designSpecMode === 'by_supply_db' ? 'bg-[#006B4E] text-white' : 'opacity-70'
                }`}
              >
                {isTh ? 'กำหนด DB ลมจ่าย' : 'Given Supply DB'}
              </button>
              <button
                type="button"
                onClick={() => onDesignSpecModeChange('by_airflow')}
                className={`rounded-md py-1 ${
                  designSpecMode === 'by_airflow' ? 'bg-[#006B4E] text-white' : 'opacity-70'
                }`}
              >
                {isTh ? `กำหนดลม (${flowUnit})` : `Given Flow (${flowUnit})`}
              </button>
            </div>

            {designSpecMode === 'by_supply_db' ? (
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium">
                  {isTh ? <>อุณหภูมิลมจ่าย (<Sub base="DB" sub="S" />)</> : <>Supply Air <Sub base="DB" sub="S" /></>}
                </label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    step={0.5}
                    value={designSupplyDb}
                    onChange={(e) => {
                      const n = parseFloat(e.target.value);
                      if (!Number.isNaN(n)) onDesignSupplyDbChange(n);
                    }}
                    className={inputClass}
                  />
                  <span className="w-10 text-[11px] opacity-70">{unitT}</span>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium">{isTh ? 'ปริมาณลมจ่ายรวม' : 'Supply Airflow'}</label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={1}
                    step={unit === 'IP' ? 100 : 50}
                    value={designSupplyFlow}
                    onChange={(e) => {
                      const n = parseFloat(e.target.value);
                      if (!Number.isNaN(n) && n > 0) onDesignSupplyFlowChange(n);
                    }}
                    className={inputClass}
                  />
                  <span className="w-10 text-[11px] opacity-70">{flowUnit}</span>
                </div>
              </div>
            )}

            {oaId && (
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium">
                  {isTh ? 'ปริมาณอากาศภายนอก (OA)' : 'Outdoor Air Flow (OA)'}
                </label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    step={unit === 'IP' ? 100 : 20}
                    value={designOaFlow}
                    onChange={(e) => {
                      const n = parseFloat(e.target.value);
                      if (!Number.isNaN(n) && n >= 0) onDesignOaFlowChange(n);
                    }}
                    className={inputClass}
                  />
                  <span className="w-10 text-[11px] opacity-70">{flowUnit}</span>
                </div>
              </div>
            )}

            {/* Optional Reheat Coil Toggle (M -> C -> S -> R) */}
            <div className="space-y-1.5 border-t border-slate-200/70 pt-2 dark:border-slate-700/70">
              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Flame className="h-3.5 w-3.5 text-[#c2591a]" />
                  <span>{isTh ? 'เพิ่ม Reheat Coil (คอยล์เย็น → อุ่นซ้ำ C→S)' : 'Enable Reheat Coil (C → S)'}</span>
                </span>
                <input
                  type="checkbox"
                  checked={designEnableReheat}
                  onChange={(e) => onDesignEnableReheatChange(e.target.checked)}
                  className="h-4 w-4 accent-[#c2591a]"
                />
              </label>
              {designEnableReheat && (
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] opacity-80">
                    {isTh ? 'RH ออกจากคอยล์เย็น (จุด C)' : 'Coil Leaving RH (State C)'}
                  </label>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={80}
                      max={100}
                      step={1}
                      value={designCoilLeaveRh}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) onDesignCoilLeaveRhChange(Math.max(80, Math.min(100, n)));
                      }}
                      className={inputClass}
                    />
                    <span className="w-10 text-[11px] opacity-70">% RH</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : pinnedPoints.length < 2 ? (
          <p className="text-xs opacity-70">{t.processPanel.needTwoPoints}</p>
        ) : (
          <div className="space-y-2.5">
            {processMode === 'two_point' ? (
              <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                <div>
                  <label className="mb-1 block text-[11px] opacity-75">
                    {t.processPanel.fromPoint}
                  </label>
                  <select
                    value={fromId}
                    onChange={(e) => onFromIdChange(e.target.value)}
                    className={selectClass}
                  >
                    {pinnedPoints.map((pt) => (
                      <option key={pt.id} value={pt.id}>
                        {pt.label} ({pt.state.db.toFixed(1)}
                        {unitT})
                      </option>
                    ))}
                  </select>
                </div>
                <ArrowRight className="mb-2 h-4 w-4 opacity-50" />
                <div>
                  <label className="mb-1 block text-[11px] opacity-75">
                    {t.processPanel.toPoint}
                  </label>
                  <select
                    value={toId}
                    onChange={(e) => onToIdChange(e.target.value)}
                    className={selectClass}
                  >
                    {pinnedPoints.map((pt) => (
                      <option key={pt.id} value={pt.id}>
                        {pt.label} ({pt.state.db.toFixed(1)}
                        {unitT})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] opacity-75">
                    {t.processPanel.roomPoint}
                  </label>
                  <select
                    value={roomId}
                    onChange={(e) => onRoomIdChange(e.target.value)}
                    className={selectClass}
                  >
                    {pinnedPoints.map((pt) => (
                      <option key={pt.id} value={pt.id}>
                        {pt.label} ({pt.state.db.toFixed(1)}
                        {unitT})
                      </option>
                    ))}
                  </select>
                </div>
                {processMode === 'coil' && (
                  <div>
                    <label className="mb-1 block text-[11px] opacity-75">
                      {t.processPanel.supplyPoint}
                    </label>
                    <select
                      value={supplyId}
                      onChange={(e) => onSupplyIdChange(e.target.value)}
                      className={selectClass}
                    >
                      {pinnedPoints.map((pt) => (
                        <option key={pt.id} value={pt.id}>
                          {pt.label} ({pt.state.db.toFixed(1)}
                          {unitT})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className={processMode === 'mixing' ? '' : 'col-span-2'}>
                  <label className="mb-1 block text-[11px] opacity-75">
                    {t.processPanel.oaPoint}
                  </label>
                  <select
                    value={oaId}
                    onChange={(e) => onOaIdChange(e.target.value)}
                    className={selectClass}
                  >
                    {processMode === 'coil' && <option value="">— None (0% OA) —</option>}
                    {pinnedPoints.map((pt) => (
                      <option key={pt.id} value={pt.id}>
                        {pt.label} ({pt.state.db.toFixed(1)}
                        {unitT})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Mixing mode: Direct q_RA + q_OA OR Total + %OA */}
            {processMode === 'mixing' ? (
              <div className="space-y-2 pt-1">
                <div
                  className={`grid grid-cols-2 gap-1 rounded-lg p-0.5 text-[10.5px] font-semibold ${
                    darkChrome ? 'bg-slate-900' : 'bg-slate-200/70'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onMixInputModeChange('flows')}
                    className={`rounded-md py-1 ${
                      mixInputMode === 'flows' ? 'bg-[#006B4E] text-white' : 'opacity-70'
                    }`}
                  >
                    {isTh ? 'กรอก q_RA + q_OA' : 'q_RA + q_OA'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onMixInputModeChange('fraction')}
                    className={`rounded-md py-1 ${
                      mixInputMode === 'fraction' ? 'bg-[#006B4E] text-white' : 'opacity-70'
                    }`}
                  >
                    {isTh ? 'ลมรวม + %OA' : 'Total + %OA'}
                  </button>
                </div>

                {mixInputMode === 'flows' ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-medium"><Sub base="q" sub="RA" /> ({isTh ? 'ลมกลับ' : 'Return'})</label>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          step={unit === 'IP' ? 100 : 20}
                          value={Math.round(mixRaFlow)}
                          onChange={(e) => {
                            const n = parseFloat(e.target.value);
                            if (!Number.isNaN(n) && n >= 0) onMixRaFlowChange(n);
                          }}
                          className={inputClass}
                        />
                        <span className="w-9 text-[11px] opacity-70">{flowUnit}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-medium"><Sub base="q" sub="OA" /> ({isTh ? 'ลมภายนอก' : 'Outdoor'})</label>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          step={unit === 'IP' ? 100 : 20}
                          value={Math.round(mixOaFlow)}
                          onChange={(e) => {
                            const n = parseFloat(e.target.value);
                            if (!Number.isNaN(n) && n >= 0) onMixOaFlowChange(n);
                          }}
                          className={inputClass}
                        />
                        <span className="w-9 text-[11px] opacity-70">{flowUnit}</span>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-medium">{t.processPanel.airflowLabel}</label>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          step={unit === 'IP' ? 100 : 50}
                          value={Math.round(airflow)}
                          onChange={(e) => {
                            const n = parseFloat(e.target.value);
                            if (!Number.isNaN(n) && n >= 0) onAirflowChange(n);
                          }}
                          className={inputClass}
                        />
                        <span className="w-9 text-[11px] opacity-70">{flowUnit}</span>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium">{t.processPanel.oaFractionLabel}</span>
                        <span className="font-mono-num font-bold text-[#006B4E] dark:text-emerald-400">
                          {Math.round(oaFraction * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        className="psychro-slider w-full"
                        min={0}
                        max={100}
                        step={1}
                        value={Math.round(oaFraction * 100)}
                        onChange={(e) => onOaFractionChange(parseInt(e.target.value, 10) / 100)}
                      />
                    </div>
                  </>
                )}
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <label className="text-xs font-medium">{t.processPanel.airflowLabel}</label>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={0}
                      step={unit === 'IP' ? 100 : 50}
                      value={Math.round(airflow)}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n) && n >= 0) onAirflowChange(n);
                      }}
                      className={inputClass}
                    />
                    <span className="w-9 text-[11px] opacity-70">{flowUnit}</span>
                  </div>
                </div>
                {processMode === 'coil' && oaId && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-medium">
                        {isTh ? 'ปริมาณ OA โดยตรง' : 'Direct OA Flow'}
                      </label>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          max={Math.max(airflow, 1)}
                          step={unit === 'IP' ? 100 : 20}
                          value={Math.round(airflow * oaFraction)}
                          onChange={(e) => {
                            const n = parseFloat(e.target.value);
                            if (!Number.isNaN(n) && n >= 0 && airflow > 0) {
                              onOaFractionChange(Math.min(1, n / airflow));
                            }
                          }}
                          className={inputClass}
                        />
                        <span className="w-9 text-[11px] opacity-70">{flowUnit}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">{t.processPanel.oaFractionLabel}</span>
                      <span className="font-mono-num font-bold text-[#0f4c3a] dark:text-emerald-400">
                        {(oaFraction * 100).toFixed(1)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      className="psychro-slider w-full"
                      min={0}
                      max={100}
                      step={1}
                      value={Math.round(oaFraction * 100)}
                      onChange={(e) => onOaFractionChange(parseInt(e.target.value, 10) / 100)}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </section>

      {/* Computed Results */}
      {processMode === 'two_point' && twoPointMetrics && (
        <div className="space-y-2.5">
          {renderLoadSummary(t.processPanel.resultsTitle, twoPointMetrics, true)}
        </div>
      )}

      {processMode === 'mixing' && mixingResult && (
        <div className="space-y-2.5">
          <div className="rounded-xl border border-violet-500/40 bg-violet-50/70 p-2.5 dark:bg-violet-950/35">
            <div className="mb-1 flex items-center justify-between text-xs font-bold text-violet-700 dark:text-violet-300">
              <span>
                {t.processPanel.metrics.mixedState} ({(mixingResult.oaFraction * 100).toFixed(1)}% OA)
              </span>
              <button
                type="button"
                onClick={() => onPinCustomState('M', '#7C3AED', mixingResult.mixed)}
                className="rounded bg-violet-600 px-1.5 py-0.5 text-[10px] font-semibold text-white hover:bg-violet-700"
              >
                + Pin M
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1 font-mono-num text-[11px]">
              <span>
                DB: <b>{mixingResult.mixed.db.toFixed(1)}{unitT}</b>
              </span>
              <span>
                WB: <b>{mixingResult.mixed.wb.toFixed(1)}{unitT}</b>
              </span>
              <span>
                RH: <b>{mixingResult.mixed.rh.toFixed(1)}%</b>
              </span>
              <span>
                h: <b>{mixingResult.mixed.h.toFixed(2)} {t.units.h[unit]}</b>
              </span>
              <span className="col-span-2">
                W: <b>{mixingResult.mixed.w.toFixed(5)}</b> ({mixingResult.mixed.wDisplay.toFixed(1)}{' '}
                {t.units.wSecondary[unit]})
              </span>
            </div>
          </div>
          {renderLoadSummary(t.processPanel.metrics.oaLoad, mixingResult.oaLoad)}
        </div>
      )}

      {processMode === 'coil' && coilMetrics && (
        <div className="space-y-2.5">
          <AhuSchematicCard
            lang={lang}
            unit={unit}
            darkChrome={darkChrome}
            room={coilMetrics.roomProcess.to}
            supply={coilMetrics.roomProcess.from}
            outdoor={coilMetrics.oaProcess?.to ?? null}
            mixed={coilMetrics.mixedState}
            totalFlow={airflow}
            oaFlow={coilMetrics.oaProcess ? airflow * oaFraction : 0}
            roomProcess={coilMetrics.roomProcess}
            coilProcess={coilMetrics.coilProcess}
          />
          {coilMetrics.mixedState && (
            <div className="rounded-xl border border-violet-500/40 bg-violet-50/70 p-2.5 dark:bg-violet-950/35">
              <div className="mb-1 text-xs font-bold text-violet-700 dark:text-violet-300">
                {t.processPanel.metrics.mixedState} ({Math.round(oaFraction * 100)}% OA)
              </div>
              <div className="grid grid-cols-3 gap-1 font-mono-num text-[11px]">
                <span>
                  DB <b>{coilMetrics.mixedState.db.toFixed(1)}{unitT}</b>
                </span>
                <span>
                  WB <b>{coilMetrics.mixedState.wb.toFixed(1)}{unitT}</b>
                </span>
                <span>
                  h <b>{coilMetrics.mixedState.h.toFixed(1)}</b>
                </span>
              </div>
            </div>
          )}
          {renderLoadSummary(t.processPanel.metrics.roomLoad, coilMetrics.roomProcess)}
          {coilMetrics.oaProcess &&
            renderLoadSummary(t.processPanel.metrics.oaLoad, coilMetrics.oaProcess)}
          {renderLoadSummary(t.processPanel.metrics.coilLoad, coilMetrics.coilProcess, true)}
        </div>
      )}

      {processMode === 'design' && designResult && (
        <div className="space-y-2.5">
          <AhuSchematicCard
            lang={lang}
            unit={unit}
            darkChrome={darkChrome}
            room={designResult.room}
            supply={designResult.supply}
            outdoor={designResult.outdoor}
            mixed={designResult.mixed}
            coilLeaving={designResult.coilLeaving}
            totalFlow={designResult.supplyAirflow}
            oaFlow={designResult.oaFlow}
            roomProcess={designResult.roomProcess}
            coilProcess={designResult.coilProcess}
            reheatProcess={designResult.reheatProcess}
          />
          {designResult.warning && (
            <div className="flex items-start gap-1.5 rounded-lg border border-amber-400/60 bg-amber-50 p-2 text-[11px] text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>{designResult.warning}</span>
            </div>
          )}

          {/* Solved Supply Air State S + Required Airflow */}
          <div className="rounded-xl border border-blue-500/40 bg-blue-50/70 p-2.5 dark:bg-blue-950/35">
            <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-blue-700 dark:text-blue-300">
              <span>{isTh ? 'ลมจ่ายที่คำนวณได้ (จุด S)' : 'Solved Supply Air (State S)'}</span>
              <button
                type="button"
                onClick={() => onPinCustomState('S', '#2563EB', designResult.supply)}
                className="rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-semibold text-white hover:bg-blue-700"
              >
                + Pin S
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1 font-mono-num text-[11px]">
              <span className="col-span-2">
                {isTh ? 'ลมจ่าย' : 'Supply Flow'}:{' '}
                <b className="text-blue-800 dark:text-blue-200">
                  {Math.round(designResult.supplyAirflow).toLocaleString()} {flowUnit}
                </b>{' '}
                • RSHR <b>{designResult.rshr.toFixed(3)}</b>
              </span>
              <span>
                DB: <b>{designResult.supply.db.toFixed(1)}{unitT}</b>
              </span>
              <span>
                WB: <b>{designResult.supply.wb.toFixed(1)}{unitT}</b>
              </span>
              <span>
                RH: <b>{designResult.supply.rh.toFixed(1)}%</b>
              </span>
              <span>
                h: <b>{designResult.supply.h.toFixed(2)}</b>
              </span>
              <span className="col-span-2">
                W: <b>{designResult.supply.w.toFixed(5)}</b> ({designResult.supply.wDisplay.toFixed(1)}{' '}
                {t.units.wSecondary[unit]})
              </span>
            </div>
          </div>

          {designResult.mixed && (
            <div className="rounded-xl border border-violet-500/40 bg-violet-50/70 p-2.5 dark:bg-violet-950/35">
              <div className="mb-1 flex items-center justify-between text-xs font-bold text-violet-700 dark:text-violet-300">
                <span>
                  {t.processPanel.metrics.mixedState} ({(designResult.oaFraction * 100).toFixed(1)}% OA)
                </span>
                <button
                  type="button"
                  onClick={() => onPinCustomState('M', '#7C3AED', designResult.mixed!)}
                  className="rounded bg-violet-600 px-1.5 py-0.5 text-[10px] font-semibold text-white hover:bg-violet-700"
                >
                  + Pin M
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1 font-mono-num text-[11px]">
                <span>
                  DB: <b>{designResult.mixed.db.toFixed(1)}{unitT}</b>
                </span>
                <span>
                  WB: <b>{designResult.mixed.wb.toFixed(1)}{unitT}</b>
                </span>
                <span>
                  W: <b>{designResult.mixed.w.toFixed(5)}</b> ({designResult.mixed.wDisplay.toFixed(1)})
                </span>
                <span>
                  h: <b>{designResult.mixed.h.toFixed(2)}</b>
                </span>
                <span className="col-span-2 text-[10.5px] opacity-80">
                  RA = {Math.round(designResult.raFlow).toLocaleString()} + OA ={' '}
                  {Math.round(designResult.oaFlow).toLocaleString()} {flowUnit}
                </span>
              </div>
            </div>
          )}

          {designResult.oaProcess &&
            renderLoadSummary(t.processPanel.metrics.oaLoad, designResult.oaProcess)}
          {renderLoadSummary(
            designResult.coilLeaving
              ? isTh
                ? 'ภาระคอยล์เย็น (M → C)'
                : 'Cooling Coil Load (M → C)'
              : t.processPanel.metrics.coilLoad,
            designResult.coilProcess,
            true
          )}

          {designResult.coilLeaving && designResult.reheatProcess && (
            <div className="rounded-xl border border-[#c2591a]/45 bg-[#f8ede5]/70 p-2.5 dark:bg-[#2c1d15]/60">
              <div className="mb-1 flex items-center justify-between text-xs font-bold text-[#c2591a] dark:text-[#f09a60]">
                <span>{isTh ? 'ภาระคอยล์อุ่นซ้ำ Reheat (C → S)' : 'Reheat Coil Load (C → S)'}</span>
                <button
                  type="button"
                  onClick={() => onPinCustomState('C', '#0284C7', designResult.coilLeaving!)}
                  className="rounded bg-[#c2591a] px-1.5 py-0.5 text-[10px] font-semibold text-white hover:opacity-90"
                >
                  + Pin C
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1 font-mono-num text-[11px]">
                <span>
                  DB_C: <b>{designResult.coilLeaving.db.toFixed(1)}{unitT}</b>
                </span>
                <span>
                  RH_C: <b>{designResult.coilLeaving.rh.toFixed(0)}%</b>
                </span>
                <span>
                  ΔT Reheat: <b>+{(designResult.supply.db - designResult.coilLeaving.db).toFixed(1)}{unitT}</b>
                </span>
                <span>
                  Q_reheat:{' '}
                  <b className="text-[#c2591a] dark:text-[#f09a60]">
                    {fmtPower(Math.abs(designResult.reheatProcess.qs), unit)}
                  </b>
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
