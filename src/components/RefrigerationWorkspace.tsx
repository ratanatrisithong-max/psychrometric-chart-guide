import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, FileText, RotateCcw } from 'lucide-react';
import {
  CompressorType,
  PLR_COEFFICIENTS,
  computeAcmCycle,
  computePartLoad,
  computeVcc,
} from '../lib/refrigeration';
import { computeAircraftCabinAnalysis } from '../lib/aircraftAtmosphere';
import { UnitSystem } from '../lib/psychrometrics';
import { Language } from '../i18n/types';
import { AcmTsDiagram, VccPhDiagram } from './CycleDiagrams';

interface RefrigerationWorkspaceProps {
  lang: Language;
  unit: UnitSystem;
  darkChrome: boolean;
}

const STORAGE_KEY = 'psychro_refrig_v1';

interface SavedRefrigState {
  h1: number;
  h2s: number;
  h3: number;
  vccEtaC: number;
  vccLoad: number;
  vccRho1: number;
  tEvap: number;
  tCond: number;
  hfEvap: string;
  hgEvap: string;
  acmT1: number;
  acmT3: number;
  acmPLow: number;
  acmPHigh: number;
  acmEtaC: number;
  acmEtaT: number;
  acmGamma: number;
  acmLoad: number;
  compType: CompressorType;
  qFull: number;
  qPart: number;
  ratedCop: number;
  plrA: number;
  plrB: number;
  plrC: number;
  // Ch.1 ISA & Cabin Pressurization
  altUnit: 'ft' | 'm';
  cruiseAlt: number;
  cabinAlt: number;
  mach: number;
  recoveryFactor: number;
  cabinOccupants: number;
  cabinQsKw: number;
  cabinDeltaT: number;
}

function makeDefaults(isSI: boolean): SavedRefrigState {
  return {
    h1: isSI ? 250 : 102.5,
    h2s: isSI ? 290 : 126.0,
    h3: isSI ? 100 : 39.5,
    vccEtaC: 100,
    vccLoad: isSI ? 10 : 9000,
    vccRho1: isSI ? 12 : 0.48,
    tEvap: isSI ? -15 : -20,
    tCond: isSI ? 40 : 100,
    hfEvap: '',
    hgEvap: '',
    acmT1: isSI ? 20 : 68,
    acmT3: isSI ? 50 : 122,
    acmPLow: 100,
    acmPHigh: 200,
    acmEtaC: 75,
    acmEtaT: 75,
    acmGamma: 1.4,
    acmLoad: 0,
    compType: 'centrifugal',
    qFull: 500,
    qPart: 300,
    ratedCop: 3.6,
    plrA: PLR_COEFFICIENTS.centrifugal.a,
    plrB: PLR_COEFFICIENTS.centrifugal.b,
    plrC: PLR_COEFFICIENTS.centrifugal.c,
    altUnit: 'ft',
    cruiseAlt: 38000,
    cabinAlt: 8000,
    mach: 0.82,
    recoveryFactor: 0.89,
    cabinOccupants: 186,
    cabinQsKw: 31.8,
    cabinDeltaT: 14,
  };
}

export const RefrigerationWorkspace: React.FC<RefrigerationWorkspaceProps> = ({
  lang,
  unit,
  darkChrome,
}) => {
  const isTh = lang === 'th';
  const isSI = unit === 'SI';
  const hUnit = isSI ? 'kJ/kg' : 'Btu/lb';
  const tempUnit = isSI ? '°C' : '°F';
  const absUnit = isSI ? 'K' : '°R';
  const loadUnit = isSI ? 'kW' : 'Btu/hr';

  const [state, setState] = useState<SavedRefrigState>(() => {
    const defs = makeDefaults(isSI);
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) return { ...defs, ...(JSON.parse(raw) as Partial<SavedRefrigState>) };
    } catch {
      // ignore
    }
    return defs;
  });
  const [showSteps, setShowSteps] = useState(false);

  // Silent Auto-Save
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  const patch = <K extends keyof SavedRefrigState>(key: K, val: SavedRefrigState[K]) => {
    setState((prev) => ({ ...prev, [key]: val }));
  };

  const handleReset = () => {
    const defs = makeDefaults(isSI);
    setState(defs);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const handleCompTypeChange = (next: CompressorType) => {
    setState((prev) => ({
      ...prev,
      compType: next,
      plrA: PLR_COEFFICIENTS[next].a,
      plrB: PLR_COEFFICIENTS[next].b,
      plrC: PLR_COEFFICIENTS[next].c,
    }));
  };

  const vccResult = useMemo(
    () =>
      computeVcc({
        unit,
        h1: state.h1,
        h2s: state.h2s,
        h3: state.h3,
        etaC: state.vccEtaC / 100,
        coolingLoad: state.vccLoad,
        rho1: state.vccRho1,
        tEvap: state.tEvap,
        tCond: state.tCond,
        hfEvap:
          state.hfEvap !== '' && !Number.isNaN(Number(state.hfEvap))
            ? Number(state.hfEvap)
            : undefined,
        hgEvap:
          state.hgEvap !== '' && !Number.isNaN(Number(state.hgEvap))
            ? Number(state.hgEvap)
            : undefined,
      }),
    [
      unit,
      state.h1,
      state.h2s,
      state.h3,
      state.vccEtaC,
      state.vccLoad,
      state.vccRho1,
      state.tEvap,
      state.tCond,
      state.hfEvap,
      state.hgEvap,
    ]
  );

  const acmResult = useMemo(
    () =>
      computeAcmCycle({
        unit,
        t1: state.acmT1,
        t3: state.acmT3,
        pLow: state.acmPLow,
        pHigh: state.acmPHigh,
        gamma: state.acmGamma,
        etaC: state.acmEtaC / 100,
        etaT: state.acmEtaT / 100,
        coolingLoad: state.acmLoad > 0 ? state.acmLoad : undefined,
      }),
    [
      unit,
      state.acmT1,
      state.acmT3,
      state.acmPLow,
      state.acmPHigh,
      state.acmGamma,
      state.acmEtaC,
      state.acmEtaT,
      state.acmLoad,
    ]
  );

  const plrResult = useMemo(
    () =>
      computePartLoad({
        qFull: state.qFull,
        qPart: state.qPart,
        ratedCop: state.ratedCop,
        a: state.plrA,
        b: state.plrB,
        c: state.plrC,
      }),
    [state.qFull, state.qPart, state.ratedCop, state.plrA, state.plrB, state.plrC]
  );

  const cabinResult = useMemo(
    () =>
      computeAircraftCabinAnalysis({
        cruiseAlt: state.cruiseAlt,
        cabinAlt: state.cabinAlt,
        altUnit: state.altUnit,
        mach: state.mach,
        recoveryFactor: state.recoveryFactor,
        occupants: state.cabinOccupants,
        cabinSensibleKw: state.cabinQsKw,
        supplyDeltaTK: state.cabinDeltaT,
      }),
    [
      state.cruiseAlt,
      state.cabinAlt,
      state.altUnit,
      state.mach,
      state.recoveryFactor,
      state.cabinOccupants,
      state.cabinQsKw,
      state.cabinDeltaT,
    ]
  );

  const cardBg = 'studio-card rounded-xl';
  const inpBase =
    'studio-input rounded-md px-2 py-1 text-right font-mono-num text-xs font-semibold outline-none';
  const inp = `w-24 ${inpBase}`;

  const numPatch =
    <K extends keyof SavedRefrigState>(key: K) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const n = parseFloat(e.target.value);
      if (!Number.isNaN(n)) patch(key, n as SavedRefrigState[K]);
    };

  return (
    <div className="h-full overflow-y-auto px-3.5 py-4 pb-10 sm:px-5 sm:py-5 sm:pb-12">
      {/* Editorial Module Header */}
      <div className="mx-auto mb-4 flex max-w-7xl flex-wrap items-end justify-between gap-2 border-b border-[#e3ded2] pb-3 dark:border-[#28302c]">
        <div>
          <div className="font-mono-num text-[10.5px] font-semibold tracking-widest text-[#c2591a] uppercase dark:text-[#e58344]">
            MODULE 04 · CH. 1 PRESSURIZATION &amp; CH. 6 CYCLES ({unit})
          </div>
          <h2 className="mt-0.5 text-lg font-bold tracking-tight sm:text-xl">
            {isTh
              ? 'วัฏจักรทำความเย็น, Aircraft ACM, PLR & ความดันห้องโดยสาร (ISA)'
              : 'VCC, Aircraft ACM, PLR & Cabin Pressurization (ISA)'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSteps((s) => !s)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              showSteps
                ? 'border-[#0f4c3a] bg-[#0f4c3a] text-[#fcfbf8] dark:border-[#2e9e79] dark:bg-[#2e9e79] dark:text-[#0c1411]'
                : 'border-[#d6cfc0] bg-[#fcfbf8] text-[#1c1917] hover:bg-[#efeae0] dark:border-[#2e3833] dark:bg-[#171b19] dark:text-[#e6e4dd]'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>{isTh ? 'แสดงวิธีทำพร้อมแทนค่า' : 'Step-by-Step Solution'}</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 rounded-lg border border-[#d6cfc0] bg-[#fcfbf8] px-2.5 py-1.5 text-xs font-semibold text-[#5e5952] hover:bg-[#efeae0] hover:text-[#1c1917] dark:border-[#2e3833] dark:bg-[#171b19] dark:text-[#9ca39f]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{isTh ? 'รีเซ็ตค่า' : 'Reset'}</span>
          </button>
        </div>
      </div>

      {/* Collapsible Step-by-Step Substitution Sheet */}
      {showSteps && (
        <section className={`mx-auto mb-4 max-w-7xl p-4 sm:p-5 ${cardBg}`}>
          <div className="mb-3 flex items-center justify-between border-b border-[#ece7dc] pb-2 dark:border-[#252d29]">
            <h3 className="text-xs font-bold tracking-wide text-[#0f4c3a] uppercase dark:text-[#6ee7b7]">
              {isTh
                ? 'วิธีทำทีละขั้นตอนพร้อมแทนค่าตัวเลขจริง (บท 1 & บท 6)'
                : 'Live Step-by-Step Equation Substitution (Ch. 1 & Ch. 6)'}
            </h3>
            <span className="font-mono-num text-[10px] opacity-65">Auto-updated</span>
          </div>
          <div className="grid grid-cols-1 gap-3 font-mono-num text-[11px] leading-relaxed lg:grid-cols-2">
            <div className="studio-tray rounded-lg p-3">
              <div className="mb-1 font-sans text-xs font-bold text-[#0f4c3a] dark:text-[#6ee7b7]">
                01. Vapor Compression Cycle (VCC)
              </div>
              <div>q_L = h₁ − h₃ = {state.h1} − {state.h3} = <b>{vccResult.qL.toFixed(2)} {hUnit}</b></div>
              <div>w_s = h₂ₛ − h₁ = {state.h2s} − {state.h1} = <b>{vccResult.wIsentropic.toFixed(2)} {hUnit}</b></div>
              <div>w_c = w_s / η_c = {vccResult.wIsentropic.toFixed(2)} / {(state.vccEtaC / 100).toFixed(2)} = <b>{vccResult.wActual.toFixed(2)} {hUnit}</b></div>
              <div>h₂,act = h₁ + w_c = {state.h1} + {vccResult.wActual.toFixed(2)} = <b>{vccResult.h2Actual.toFixed(2)} {hUnit}</b></div>
              <div>COP = q_L / w_c = {vccResult.qL.toFixed(2)} / {vccResult.wActual.toFixed(2)} = <b>{vccResult.cop.toFixed(3)}</b> (EER = {vccResult.eer.toFixed(2)})</div>
              <div>ṁ = Q̇_L / q_L = {state.vccLoad} / {vccResult.qL.toFixed(2)} = <b>{vccResult.massFlow.toFixed(3)} {isSI ? 'kg/s' : 'lb/hr'}</b></div>
            </div>

            <div className="studio-tray rounded-lg p-3">
              <div className="mb-1 font-sans text-xs font-bold text-[#c2591a] dark:text-[#e58344]">
                02. Aircraft ACM (Reversed Brayton)
              </div>
              <div>r_p = P_h / P_l = {state.acmPHigh} / {state.acmPLow} = <b>{acmResult.pressureRatio.toFixed(3)}</b></div>
              <div>T₂ₛ = T₁·r_p^((γ-1)/γ) = {acmResult.t1Abs.toFixed(1)} × {acmResult.pressureRatio.toFixed(2)}^{((state.acmGamma - 1) / state.acmGamma).toFixed(4)} = <b>{acmResult.t2sAbs.toFixed(2)} {absUnit}</b></div>
              <div>T₂,act = T₁ + (T₂ₛ − T₁)/η_c = <b>{acmResult.t2ActAbs.toFixed(2)} {absUnit} ({acmResult.t2Act.toFixed(1)}{tempUnit})</b></div>
              <div>T₄ₛ = T₃ / r_p^((γ-1)/γ) = {acmResult.t3Abs.toFixed(1)} / {Math.pow(acmResult.pressureRatio, (state.acmGamma - 1) / state.acmGamma).toFixed(3)} = <b>{acmResult.t4sAbs.toFixed(2)} {absUnit}</b></div>
              <div>T₄,act = T₃ − η_t(T₃ − T₄ₛ) = <b>{acmResult.t4ActAbs.toFixed(2)} {absUnit} ({acmResult.t4Act.toFixed(1)}{tempUnit})</b></div>
              <div>COP_act = (T₁ − T₄,act) / [(T₂,act − T₁) − (T₃ − T₄,act)] = <b>{acmResult.copActual.toFixed(3)}</b> (Ideal = {acmResult.copIdeal.toFixed(2)})</div>
            </div>

            <div className="studio-tray rounded-lg p-3">
              <div className="mb-1 font-sans text-xs font-bold text-[#0f4c3a] dark:text-[#6ee7b7]">
                03. Part-Load Ratio (PLR — {state.compType})
              </div>
              <div>PLR = Q̇_part / Q̇_full = {state.qPart} / {state.qFull} = <b>{plrResult.plr.toFixed(3)}</b></div>
              <div>Ẇ_full = Q̇_full / COP = {state.qFull} / {state.ratedCop} = <b>{plrResult.wFull.toFixed(2)}</b></div>
              <div>f(PLR) = {state.plrA} + {state.plrB}({plrResult.plr.toFixed(3)}) + {state.plrC}({plrResult.plr.toFixed(3)})² = <b>{plrResult.powerFraction.toFixed(4)}</b></div>
              <div>Ẇ_c = Ẇ_full × f(PLR) = <b>{plrResult.wPart.toFixed(2)}</b> | COP_part = <b>{plrResult.copPart.toFixed(2)}</b></div>
            </div>

            <div className="studio-tray rounded-lg p-3">
              <div className="mb-1 font-sans text-xs font-bold text-[#c2591a] dark:text-[#e58344]">
                04. ISA Atmosphere, Pressurization &amp; Skin Recovery (Ch. 1)
              </div>
              <div>ΔP = P_cabin − P_amb = {cabinResult.cabin.pressurePsi.toFixed(2)} − {cabinResult.ambient.pressurePsi.toFixed(2)} = <b>{cabinResult.deltaPPsi.toFixed(2)} psi ({cabinResult.deltaPKpa.toFixed(1)} kPa)</b></div>
              <div>T_total = T_amb(1 + 0.2·M²) = {cabinResult.ambient.tempK.toFixed(1)}(1 + 0.2×{state.mach}²) = <b>{cabinResult.totalTempK.toFixed(1)} K ({cabinResult.totalTempC.toFixed(1)} °C)</b></div>
              <div>T_skin = T_amb(1 + r·0.2·M²) = {cabinResult.ambient.tempK.toFixed(1)}(1 + {state.recoveryFactor}×0.2×{state.mach}²) = <b>{cabinResult.recoveryTempK.toFixed(1)} K ({cabinResult.recoveryTempC.toFixed(1)} °C)</b></div>
              <div>ṁ_supply = Q_s / (c_p·ΔT) = {state.cabinQsKw} / (1.005 × {state.cabinDeltaT}) = <b>{cabinResult.supplyMassFlowKgS.toFixed(2)} kg/s</b> (Min OA = {cabinResult.minOaKgS.toFixed(2)} kg/s)</div>
            </div>
          </div>
        </section>
      )}

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 lg:grid-cols-2">
        {/* CARD 01: Vapor Compression Cycle (VCC) + Live P-h Diagram */}
        <section className={`p-4 sm:p-5 ${cardBg}`}>
          <div className="mb-3.5 flex items-center gap-2 border-b border-[#ece7dc] pb-2.5 dark:border-[#252d29]">
            <span className="rounded bg-[#f2eee6] px-1.5 py-0.5 font-mono-num text-[10.5px] font-bold text-[#0f4c3a] dark:bg-[#212b26] dark:text-[#6ee7b7]">
              01
            </span>
            <h3 className="text-sm font-bold">
              {isTh
                ? 'วัฏจักรอัดไอ (Vapor Compression Cycle — P-h Chart)'
                : 'Vapor Compression Cycle (P-h Analysis)'}
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="flex items-center justify-between gap-1">
              <span>h₁ (Evap Exit, {hUnit})</span>
              <input type="number" step={0.5} value={state.h1} onChange={numPatch('h1')} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>h₂ₛ (Comp Exit, {hUnit})</span>
              <input type="number" step={0.5} value={state.h2s} onChange={numPatch('h2s')} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>h₃ = h₄ (Cond Exit)</span>
              <input type="number" step={0.5} value={state.h3} onChange={numPatch('h3')} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>η_c ({isTh ? 'คอมเพรสเซอร์ %' : 'Comp η_c %'})</span>
              <input type="number" min={10} max={100} step={1} value={state.vccEtaC} onChange={numPatch('vccEtaC')} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>Q̇_L ({loadUnit})</span>
              <input type="number" min={0} step={100} value={state.vccLoad} onChange={numPatch('vccLoad')} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>ρ₁ ({isSI ? 'kg/m³' : 'lb/ft³'})</span>
              <input type="number" min={0.01} step={0.05} value={state.vccRho1} onChange={numPatch('vccRho1')} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>T_E ({tempUnit}, Carnot)</span>
              <input type="number" step={1} value={state.tEvap} onChange={numPatch('tEvap')} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>T_C ({tempUnit}, Carnot)</span>
              <input type="number" step={1} value={state.tCond} onChange={numPatch('tCond')} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="opacity-75">h_f (Evap, %Vapor)</span>
              <input
                type="text"
                inputMode="decimal"
                placeholder="optional"
                value={state.hfEvap}
                onChange={(e) => patch('hfEvap', e.target.value)}
                className={inp}
              />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="opacity-75">h_g (Evap, %Vapor)</span>
              <input
                type="text"
                inputMode="decimal"
                placeholder="optional"
                value={state.hgEvap}
                onChange={(e) => patch('hgEvap', e.target.value)}
                className={inp}
              />
            </div>
          </div>

          <div className="mt-3">
            <VccPhDiagram
              unit={unit}
              darkChrome={darkChrome}
              h1={state.h1}
              h2s={state.h2s}
              h3={state.h3}
              vcc={vccResult}
            />
          </div>

          <div className="studio-tray mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-lg border-l-2 border-l-[#0f4c3a] p-3 font-mono-num text-xs dark:border-l-[#34d399]">
            <div className="flex justify-between">
              <span className="opacity-70">q_L = h₁ - h₄</span>
              <b>{vccResult.qL.toFixed(2)} {hUnit}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70">w_c (Actual)</span>
              <b>{vccResult.wActual.toFixed(2)} {hUnit}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70">h₂ (Actual)</span>
              <b>{vccResult.h2Actual.toFixed(2)} {hUnit}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70">q_H = h₂ - h₃</span>
              <b>{vccResult.qH.toFixed(2)} {hUnit}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70">COP (Actual)</span>
              <b className="text-[#0f4c3a] dark:text-[#6ee7b7]">{vccResult.cop.toFixed(2)}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70">COP_Carnot</span>
              <b>{vccResult.copCarnot !== null ? vccResult.copCarnot.toFixed(2) : '—'}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70">EER (Btu/W·h)</span>
              <b>{vccResult.eer.toFixed(2)}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70">% Vapor (x₄)</span>
              <b>{vccResult.vaporFractionPercent !== null ? `${vccResult.vaporFractionPercent.toFixed(1)}%` : '—'}</b>
            </div>
            <div className="flex justify-between border-t border-[#e3ded2] pt-1.5 dark:border-[#2a332e]">
              <span className="opacity-70">ṁ = Q̇_L / q_L</span>
              <b>{vccResult.massFlow.toFixed(2)} {isSI ? 'kg/s' : 'lb/hr'}</b>
            </div>
            <div className="flex justify-between border-t border-[#e3ded2] pt-1.5 dark:border-[#2a332e]">
              <span className="opacity-70">Vol = ṁ / ρ₁</span>
              <b>{vccResult.volumeFlow.toFixed(2)} {isSI ? 'm³/s' : 'ft³/hr'}</b>
            </div>
            <div className="col-span-2 flex justify-between font-bold text-[#c2591a] dark:text-[#e58344]">
              <span>Ẇ_c = Q̇_L / COP</span>
              <span>
                {vccResult.compressorPower.toFixed(1)} {loadUnit}
                {!isSI && ` (${vccResult.compressorPowerKw.toFixed(2)} kW)`}
              </span>
            </div>
          </div>
        </section>

        {/* CARD 02: Aircraft Air Cycle Machine / Reversed Brayton Cycle (ACM) + Live T-s Diagram */}
        <section className={`p-4 sm:p-5 ${cardBg}`}>
          <div className="mb-3.5 flex items-center gap-2 border-b border-[#ece7dc] pb-2.5 dark:border-[#252d29]">
            <span className="rounded bg-[#f2eee6] px-1.5 py-0.5 font-mono-num text-[10.5px] font-bold text-[#c2591a] dark:bg-[#2a211c] dark:text-[#e58344]">
              02
            </span>
            <h3 className="text-sm font-bold">
              {isTh
                ? 'วัฏจักรอากาศบนเครื่องบิน (Air Cycle Machine / Reversed Brayton)'
                : 'Aircraft Air Cycle Machine (Reversed Brayton)'}
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="flex items-center justify-between gap-1">
              <span>T₁ (Comp In, {tempUnit})</span>
              <input type="number" step={1} value={state.acmT1} onChange={numPatch('acmT1')} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>T₃ (Turb In, {tempUnit})</span>
              <input type="number" step={1} value={state.acmT3} onChange={numPatch('acmT3')} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>P_low (kPa / psia)</span>
              <input type="number" min={1} step={10} value={state.acmPLow} onChange={numPatch('acmPLow')} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>P_high (kPa / psia)</span>
              <input type="number" min={1} step={10} value={state.acmPHigh} onChange={numPatch('acmPHigh')} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>η_c ({isTh ? 'คอมเพรสเซอร์ %' : 'Comp η_c %'})</span>
              <input type="number" min={10} max={100} step={1} value={state.acmEtaC} onChange={numPatch('acmEtaC')} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>η_t ({isTh ? 'เทอร์ไบน์ %' : 'Turb η_t %'})</span>
              <input type="number" min={10} max={100} step={1} value={state.acmEtaT} onChange={numPatch('acmEtaT')} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>γ = C_p / C_v</span>
              <input type="number" step={0.01} value={state.acmGamma} onChange={numPatch('acmGamma')} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>Q̇_L ({loadUnit}, opt.)</span>
              <input type="number" min={0} step={1} value={state.acmLoad} onChange={numPatch('acmLoad')} className={inp} />
            </div>
          </div>

          <div className="mt-3">
            <AcmTsDiagram unit={unit} darkChrome={darkChrome} acm={acmResult} />
          </div>

          <div className="studio-tray mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-lg border-l-2 border-l-[#c2591a] p-3 font-mono-num text-xs">
            <div className="flex justify-between">
              <span className="opacity-70">r_p = P_h / P_l</span>
              <b>{acmResult.pressureRatio.toFixed(3)}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70">T₁ / T₃ ({absUnit})</span>
              <b>{acmResult.t1Abs.toFixed(1)} / {acmResult.t3Abs.toFixed(1)}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70">T₂ₛ (Isentropic)</span>
              <b>{acmResult.t2sAbs.toFixed(2)} {absUnit}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70">T₄ₛ (Isentropic)</span>
              <b>{acmResult.t4sAbs.toFixed(2)} {absUnit}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70">T₂,act</span>
              <b>{acmResult.t2ActAbs.toFixed(1)} {absUnit} ({acmResult.t2Act.toFixed(1)}{tempUnit})</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70">T₄,act</span>
              <b>{acmResult.t4ActAbs.toFixed(1)} {absUnit} ({acmResult.t4Act.toFixed(1)}{tempUnit})</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70">T₁ - T₄,act</span>
              <b>{acmResult.deltaTRefrig.toFixed(2)} {absUnit}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70">q_L / w_net</span>
              <b>{acmResult.qL.toFixed(2)} / {acmResult.wNet.toFixed(2)}</b>
            </div>
            <div className="flex justify-between border-t border-[#e3ded2] pt-1.5 text-sm dark:border-[#2a332e]">
              <span className="opacity-70">COP_ideal</span>
              <b>{acmResult.copIdeal.toFixed(3)}</b>
            </div>
            <div className="flex justify-between border-t border-[#e3ded2] pt-1.5 text-sm font-bold text-[#0f4c3a] dark:border-[#2a332e] dark:text-[#6ee7b7]">
              <span>COP_actual</span>
              <span>{acmResult.copActual.toFixed(3)}</span>
            </div>
            {acmResult.massFlow !== null && (
              <div className="col-span-2 flex justify-between font-semibold">
                <span>ṁ = Q̇_L / q_L</span>
                <span>{acmResult.massFlow.toFixed(3)} {isSI ? 'kg/s' : 'lb/hr'}</span>
              </div>
            )}
          </div>
        </section>

        {/* CARD 03: Part-Load Performance (PLR) */}
        <section className={`p-4 sm:p-5 lg:col-span-2 ${cardBg}`}>
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#ece7dc] pb-2.5 dark:border-[#252d29]">
            <div className="flex items-center gap-2">
              <span className="rounded bg-[#f2eee6] px-1.5 py-0.5 font-mono-num text-[10.5px] font-bold text-[#0f4c3a] dark:bg-[#212b26] dark:text-[#6ee7b7]">
                03
              </span>
              <h3 className="text-sm font-bold">
                {isTh
                  ? 'สมรรถนะที่ภาระบางส่วน (Part-Load Ratio — PLR)'
                  : 'Compressor Part-Load Performance (PLR)'}
              </h3>
            </div>

            <div
              className={`inline-flex rounded-lg border p-0.5 text-xs font-semibold ${
                darkChrome ? 'border-[#28302c] bg-[#101312]' : 'border-[#e3ded2] bg-[#f4f1ea]'
              }`}
            >
              {(['reciprocating', 'hermetic', 'centrifugal'] as CompressorType[]).map((ct) => (
                <button
                  key={ct}
                  type="button"
                  onClick={() => handleCompTypeChange(ct)}
                  className={`rounded-md px-2.5 py-1 capitalize ${
                    state.compType === ct
                      ? 'bg-[#0f4c3a] text-[#fcfbf8] dark:bg-[#2e9e79] dark:text-[#0c1411]'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  {ct}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3 lg:grid-cols-6">
            <div>
              <label className="mb-1 block text-[11px] opacity-75">Q̇_full (kW / TR)</label>
              <input type="number" min={0} step={10} value={state.qFull} onChange={numPatch('qFull')} className={`w-full ${inpBase}`} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] opacity-75">Q̇_part (kW / TR)</label>
              <input type="number" min={0} step={10} value={state.qPart} onChange={numPatch('qPart')} className={`w-full ${inpBase}`} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] opacity-75">Rated COP</label>
              <input type="number" min={0.1} step={0.1} value={state.ratedCop} onChange={numPatch('ratedCop')} className={`w-full ${inpBase}`} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] opacity-75">Coeff a</label>
              <input type="number" step={0.01} value={state.plrA} onChange={numPatch('plrA')} className={`w-full ${inpBase}`} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] opacity-75">Coeff b</label>
              <input type="number" step={0.01} value={state.plrB} onChange={numPatch('plrB')} className={`w-full ${inpBase}`} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] opacity-75">Coeff c</label>
              <input type="number" step={0.01} value={state.plrC} onChange={numPatch('plrC')} className={`w-full ${inpBase}`} />
            </div>
          </div>

          <div className="studio-tray mt-3.5 grid grid-cols-2 gap-3 rounded-lg border-l-2 border-l-[#c2591a] p-3 font-mono-num text-xs sm:grid-cols-5">
            <div>
              <div className="text-[10px] opacity-65">PLR = Q̇_l / Q̇_full</div>
              <div className="text-sm font-bold">{plrResult.plr.toFixed(3)}</div>
            </div>
            <div>
              <div className="text-[10px] opacity-65">Ẇ_full = Q̇_full / COP</div>
              <div className="text-sm font-bold">{plrResult.wFull.toFixed(2)}</div>
            </div>
            <div>
              <div className="text-[10px] opacity-65">a + b·PLR + c·PLR²</div>
              <div className="text-sm font-bold">{plrResult.powerFraction.toFixed(4)}</div>
            </div>
            <div>
              <div className="text-[10px] opacity-65">Ẇ_c (Part Load)</div>
              <div className="text-sm font-bold text-[#c2591a] dark:text-[#e58344]">
                {plrResult.wPart.toFixed(2)}
              </div>
            </div>
            <div>
              <div className="text-[10px] opacity-65">Part-Load COP</div>
              <div className="text-sm font-bold text-[#0f4c3a] dark:text-[#6ee7b7]">
                {plrResult.copPart.toFixed(2)}
              </div>
            </div>
          </div>
        </section>

        {/* CARD 04: Chapter 1 — ISA Atmosphere, Cabin Pressurization (ΔP) & Aerodynamic Recovery Temp */}
        <section className={`p-4 sm:p-5 lg:col-span-2 ${cardBg}`}>
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#ece7dc] pb-2.5 dark:border-[#252d29]">
            <div className="flex items-center gap-2">
              <span className="rounded bg-[#f2eee6] px-1.5 py-0.5 font-mono-num text-[10.5px] font-bold text-[#c2591a] dark:bg-[#2a211c] dark:text-[#e58344]">
                04
              </span>
              <h3 className="text-sm font-bold">
                {isTh
                  ? 'บทที่ 1: บรรยากาศ ISA, ความดันห้องโดยสาร (ΔP / 14 CFR 25.841) & อุณหภูมิผิวลำตัวเครื่องบิน (Mach)'
                  : 'Ch. 1: ISA Atmosphere, Cabin Pressurization (ΔP) & Aerodynamic Skin Recovery Temp'}
              </h3>
            </div>

            <div
              className={`inline-flex rounded-lg border p-0.5 text-xs font-semibold ${
                darkChrome ? 'border-[#28302c] bg-[#101312]' : 'border-[#e3ded2] bg-[#f4f1ea]'
              }`}
            >
              {(['ft', 'm'] as const).map((au) => (
                <button
                  key={au}
                  type="button"
                  onClick={() => {
                    if (au === state.altUnit) return;
                    setState((prev) => ({
                      ...prev,
                      altUnit: au,
                      cruiseAlt:
                        au === 'm'
                          ? Math.round(prev.cruiseAlt * 0.3048)
                          : Math.round(prev.cruiseAlt / 0.3048),
                      cabinAlt:
                        au === 'm'
                          ? Math.round(prev.cabinAlt * 0.3048)
                          : Math.round(prev.cabinAlt / 0.3048),
                    }));
                  }}
                  className={`rounded-md px-2.5 py-0.5 font-mono-num ${
                    state.altUnit === au
                      ? 'bg-[#0f4c3a] text-[#fcfbf8] dark:bg-[#2e9e79] dark:text-[#0c1411]'
                      : 'opacity-70'
                  }`}
                >
                  {au === 'ft' ? 'Altitude (ft)' : 'Altitude (m)'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4 lg:grid-cols-7">
            <div>
              <label className="mb-1 block text-[11px] opacity-75">
                {isTh ? 'ความสูงบิน' : 'Cruise Alt'} ({state.altUnit})
              </label>
              <input
                type="number"
                step={state.altUnit === 'ft' ? 1000 : 500}
                value={state.cruiseAlt}
                onChange={numPatch('cruiseAlt')}
                className={`w-full ${inpBase}`}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] opacity-75">
                {isTh ? 'ความสูงห้องโดยสาร' : 'Cabin Alt'} ({state.altUnit})
              </label>
              <input
                type="number"
                step={state.altUnit === 'ft' ? 500 : 200}
                value={state.cabinAlt}
                onChange={numPatch('cabinAlt')}
                className={`w-full ${inpBase}`}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] opacity-75">Cruise Mach (M)</label>
              <input type="number" min={0} max={2.5} step={0.02} value={state.mach} onChange={numPatch('mach')} className={`w-full ${inpBase}`} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] opacity-75">Recovery r</label>
              <input type="number" min={0.5} max={1} step={0.01} value={state.recoveryFactor} onChange={numPatch('recoveryFactor')} className={`w-full ${inpBase}`} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] opacity-75">{isTh ? 'ผู้โดยสาร+ลูกเรือ' : 'Occupants (N)'}</label>
              <input type="number" min={0} step={10} value={state.cabinOccupants} onChange={numPatch('cabinOccupants')} className={`w-full ${inpBase}`} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] opacity-75">Cabin Q_s (kW)</label>
              <input type="number" min={0} step={1} value={state.cabinQsKw} onChange={numPatch('cabinQsKw')} className={`w-full ${inpBase}`} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] opacity-75">ΔT (T_cab−T_sup K)</label>
              <input type="number" min={1} step={1} value={state.cabinDeltaT} onChange={numPatch('cabinDeltaT')} className={`w-full ${inpBase}`} />
            </div>
          </div>

          <div className="studio-tray mt-3.5 grid grid-cols-2 gap-3 rounded-lg border-l-2 border-l-[#0f4c3a] p-3 font-mono-num text-xs sm:grid-cols-3 lg:grid-cols-6 dark:border-l-[#34d399]">
            <div>
              <div className="text-[10px] opacity-65">ISA Ambient ({Math.round(cabinResult.ambient.altitudeFt).toLocaleString()} ft)</div>
              <div className="font-bold">
                {cabinResult.ambient.tempC.toFixed(1)} °C • {cabinResult.ambient.pressureKpa.toFixed(2)} kPa
              </div>
              <div className="text-[10px] opacity-70">{cabinResult.ambient.pressurePsi.toFixed(2)} psia • ρ {cabinResult.ambient.densityKgM3.toFixed(3)}</div>
            </div>

            <div>
              <div className="text-[10px] opacity-65">Cabin ({Math.round(cabinResult.cabin.altitudeFt).toLocaleString()} ft)</div>
              <div className="font-bold">
                {cabinResult.cabin.pressureKpa.toFixed(2)} kPa ({cabinResult.cabin.pressurePsi.toFixed(2)} psia)
              </div>
              <div className="text-[10px] opacity-70">P_O₂ = {cabinResult.cabin.o2PartialKpa.toFixed(1)} kPa</div>
            </div>

            <div>
              <div className="text-[10px] opacity-65">Cabin ΔP (Struct. Load)</div>
              <div className="text-sm font-bold text-[#c2591a] dark:text-[#e58344]">
                {cabinResult.deltaPPsi.toFixed(2)} psi
              </div>
              <div className="text-[10px] opacity-70">{cabinResult.deltaPKpa.toFixed(2)} kPa</div>
            </div>

            <div>
              <div className="text-[10px] opacity-65">Ram Total / Skin T_rec</div>
              <div className="font-bold">
                {cabinResult.totalTempC.toFixed(1)} / <span className="text-[#c2591a] dark:text-[#e58344]">{cabinResult.recoveryTempC.toFixed(1)} °C</span>
              </div>
              <div className="text-[10px] opacity-70">TAS {Math.round(cabinResult.tasKt)} kt ({Math.round(cabinResult.tasMs)} m/s)</div>
            </div>

            <div>
              <div className="text-[10px] opacity-65">Supply ṁ &amp; Min OA</div>
              <div className="font-bold text-[#0f4c3a] dark:text-[#6ee7b7]">
                {cabinResult.supplyMassFlowKgS.toFixed(2)} kg/s
              </div>
              <div className="text-[10px] opacity-70">
                OA ≥ {cabinResult.minOaKgS.toFixed(2)} kg/s ({cabinResult.recircPercent.toFixed(0)}% recirc)
              </div>
            </div>

            <div>
              <div className="text-[10px] opacity-65">14 CFR 25.841 Check</div>
              <div
                className={`mt-0.5 inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-sans text-[11px] font-bold ${
                  cabinResult.meetsFaaCabinAlt
                    ? 'bg-[#edf4f0] text-[#0f4c3a] dark:bg-[#192822] dark:text-[#6ee7b7]'
                    : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                }`}
              >
                <CheckCircle2 className="h-3 w-3" />
                <span>
                  {cabinResult.meetsFaaCabinAlt
                    ? isTh ? 'ผ่าน (≤ 8,000 ft)' : 'Pass (≤ 8,000 ft)'
                    : isTh ? 'เกิน 8,000 ft!' : 'Exceeds 8,000 ft!'}
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
