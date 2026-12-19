import React from 'react';
import { ArrowRight, Pin, Trash2 } from 'lucide-react';
import {
  CoilSystemMetrics,
  MixingResult,
  ProcessMode,
  TwoPointProcessMetrics,
} from '../lib/processes';
import { UnitSystem } from '../lib/psychrometrics';
import { PinnedPoint } from '../lib/urlState';
import { Translations } from '../i18n/types';

interface ProcessPanelProps {
  t: Translations;
  unit: UnitSystem;
  darkChrome: boolean;
  pinnedPoints: PinnedPoint[];
  processMode: ProcessMode;
  fromId: string;
  toId: string;
  roomId: string;
  supplyId: string;
  oaId: string;
  airflow: number;
  oaFraction: number;
  twoPointMetrics: TwoPointProcessMetrics | null;
  mixingResult: MixingResult | null;
  coilMetrics: CoilSystemMetrics | null;
  onFocusPoint: (pt: PinnedPoint) => void;
  onRemovePoint: (id: string) => void;
  onClearAll: () => void;
  onQuickPinCurrent: () => void;
  onProcessModeChange: (mode: ProcessMode) => void;
  onFromIdChange: (id: string) => void;
  onToIdChange: (id: string) => void;
  onRoomIdChange: (id: string) => void;
  onSupplyIdChange: (id: string) => void;
  onOaIdChange: (id: string) => void;
  onAirflowChange: (flow: number) => void;
  onOaFractionChange: (frac: number) => void;
}

function fmtPower(val: number, unit: UnitSystem): string {
  if (unit === 'IP') {
    return `${Math.round(val).toLocaleString()} Btu/h`;
  }
  return `${val.toFixed(2)} kW`;
}

export const ProcessPanel: React.FC<ProcessPanelProps> = ({
  t,
  unit,
  darkChrome,
  pinnedPoints,
  processMode,
  fromId,
  toId,
  roomId,
  supplyId,
  oaId,
  airflow,
  oaFraction,
  twoPointMetrics,
  mixingResult,
  coilMetrics,
  onFocusPoint,
  onRemovePoint,
  onClearAll,
  onQuickPinCurrent,
  onProcessModeChange,
  onFromIdChange,
  onToIdChange,
  onRoomIdChange,
  onSupplyIdChange,
  onOaIdChange,
  onAirflowChange,
  onOaFractionChange,
}) => {
  const cardClass = darkChrome
    ? 'border-slate-800 bg-slate-800/60'
    : 'border-slate-200 bg-slate-50/80';
  const selectClass = `w-full rounded-lg border px-2 py-1.5 text-xs font-medium outline-none focus:border-[#006B4E] ${
    darkChrome
      ? 'border-slate-700 bg-slate-900 text-slate-100'
      : 'border-slate-200 bg-white text-slate-800'
  }`;

  const unitT = t.units.db[unit];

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
          <span className="opacity-70">Qs</span>
          <b>{fmtPower(Math.abs(proc.qs), unit)}</b>
        </div>
        <div className="flex justify-between">
          <span className="opacity-70">Ql</span>
          <b>{fmtPower(Math.abs(proc.ql), unit)}</b>
        </div>
        <div className="flex justify-between">
          <span className="opacity-70">Qt</span>
          <b className="text-[#006B4E] dark:text-emerald-300">{fmtPower(Math.abs(proc.qt), unit)}</b>
        </div>
        <div className="flex justify-between">
          <span className="opacity-70">SHR</span>
          <b className="text-amber-600 dark:text-amber-400">
            {proc.shr !== null ? proc.shr.toFixed(3) : '—'}
          </b>
        </div>
        <div className="col-span-2 flex justify-between border-t border-slate-200/60 pt-1 dark:border-slate-700/60">
          <span className="opacity-70">Δh/ΔW</span>
          <b>
            {proc.dhDw !== null
              ? unit === 'IP'
                ? `${Math.round(proc.dhDw)} Btu/lb_w`
                : `${(proc.dhDw / 1000).toFixed(2)} kJ/g`
              : '∞ (Sensible)'}
          </b>
        </div>
      </div>

      {proc.adp && (
        <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-slate-900/5 p-1.5 font-mono-num text-[10px] dark:bg-white/5">
          <div>
            <div className="opacity-65">ADP</div>
            <div className="font-bold text-sky-700 dark:text-sky-300">
              {proc.adp.db.toFixed(1)}
              {unitT}
            </div>
          </div>
          <div>
            <div className="opacity-65">BF</div>
            <div className="font-bold">
              {proc.bypassFactor !== null ? `${(proc.bypassFactor * 100).toFixed(1)}%` : '—'}
            </div>
          </div>
          <div>
            <div className="opacity-65">CF</div>
            <div className="font-bold">
              {proc.contactFactor !== null ? `${(proc.contactFactor * 100).toFixed(1)}%` : '—'}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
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

      {/* Process Mode & Controls */}
      <section className={`rounded-xl border p-3 ${cardClass}`}>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wide opacity-80">
          {t.processPanel.modeTitle}
        </h3>
        <div
          className={`mb-3 grid grid-cols-3 gap-1 rounded-lg p-1 ${
            darkChrome ? 'bg-slate-900' : 'bg-slate-200/70'
          }`}
        >
          {(['two_point', 'mixing', 'coil'] as ProcessMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onProcessModeChange(m)}
              className={`rounded-md px-1.5 py-1.5 text-[11px] font-semibold transition-all ${
                processMode === m
                  ? 'bg-[#006B4E] text-white shadow-xs'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              {t.processPanel.modes[m]}
            </button>
          ))}
        </div>

        {pinnedPoints.length < 2 ? (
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

            {/* Airflow input */}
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
                  className={`w-24 rounded-md border px-2 py-1 text-right font-mono-num text-xs font-semibold ${
                    darkChrome
                      ? 'border-slate-700 bg-slate-900 text-slate-100'
                      : 'border-slate-300 bg-white text-slate-900'
                  }`}
                />
                <span className="w-9 text-[11px] opacity-70">{t.units.airflow[unit]}</span>
              </div>
            </div>

            {/* OA Fraction slider for Mixing / Coil */}
            {(processMode === 'mixing' || (processMode === 'coil' && oaId)) && (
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
            <div className="mb-1 text-xs font-bold text-violet-700 dark:text-violet-300">
              {t.processPanel.metrics.mixedState}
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
    </div>
  );
};
