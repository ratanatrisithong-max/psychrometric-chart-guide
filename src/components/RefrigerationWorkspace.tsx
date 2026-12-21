import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, FileText, RefreshCw, RotateCcw } from 'lucide-react';
import {
  CompressorType,
  PLR_COEFFICIENTS,
  computeAcmCycle,
  computePartLoad,
  computeVcc,
} from '../lib/refrigeration';
import {
  AutoVccCycleSolution,
  RefrigerantId,
  RefrigerantState,
  solveRefrigerantFromPH,
  solveVccFromTemperatures,
} from '../lib/refrigerantProps';
import { computeAircraftCabinAnalysis } from '../lib/aircraftAtmosphere';
import { AirTsState, buildAcmTsCycle } from '../lib/airTsProps';
import { UnitSystem } from '../lib/psychrometrics';
import { Language } from '../i18n/types';
import { PhChartCanvas } from './PhChartCanvas';
import { TsChartCanvas } from './TsChartCanvas';
import { Frac, Pow, Sub } from './MathExpr';

interface RefrigerationWorkspaceProps {
  lang: Language;
  unit: UnitSystem;
  darkChrome: boolean;
}

const STORAGE_KEY = 'psychro_refrig_v2';

interface SavedRefrigState {
  unitSaved: UnitSystem;
  refrigerant: RefrigerantId;
  autoSyncPh: boolean;
  superheat: number;
  subcool: number;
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

function roundDec(v: number, digits = 2): number {
  const f = Math.pow(10, digits);
  return Math.round(v * f) / f;
}

function makeDefaults(isSI: boolean, refrigerant: RefrigerantId = 'R134a'): SavedRefrigState {
  const unit: UnitSystem = isSI ? 'SI' : 'IP';
  const tEvap = isSI ? -15 : 0;
  const tCond = isSI ? 40 : 100;
  const vccEtaC = 85;
  const solved = solveVccFromTemperatures(refrigerant, tEvap, tCond, vccEtaC / 100, unit, 0, 0);
  return {
    unitSaved: unit,
    refrigerant,
    autoSyncPh: true,
    superheat: 0,
    subcool: 0,
    h1: roundDec(solved.s1.h, 2),
    h2s: roundDec(solved.s2s.h, 2),
    h3: roundDec(solved.s3.h, 2),
    vccEtaC,
    vccLoad: isSI ? 10 : 12000,
    vccRho1: roundDec(solved.s1.rho, 3),
    tEvap,
    tCond,
    hfEvap: roundDec(solved.hfEvap, 2).toString(),
    hgEvap: roundDec(solved.hgEvap, 2).toString(),
    acmT1: isSI ? 20 : 68,
    acmT3: isSI ? 50 : 122,
    acmPLow: isSI ? 100 : 14.7,
    acmPHigh: isSI ? 200 : 29.4,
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
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SavedRefrigState>;
        if (parsed.unitSaved === unit) {
          return { ...defs, ...parsed };
        }
      }
    } catch {
      // ignore
    }
    return defs;
  });
  const [showSteps, setShowSteps] = useState(false);
  const [inspectedPhState, setInspectedPhState] = useState<RefrigerantState | null>(null);
  const [inspectedTsState, setInspectedTsState] = useState<AirTsState | null>(null);

  // Convert temperatures & re-solve P-h properties smoothly when TopBar unit (IP <-> SI) toggles
  useEffect(() => {
    setState((prev) => {
      if (prev.unitSaved === unit) return prev;
      const toSI = unit === 'SI';
      const convT = (t: number) => roundDec(toSI ? ((t - 32) * 5) / 9 : (t * 9) / 5 + 32, 1);
      const convDt = (dt: number) => roundDec(toSI ? (dt * 5) / 9 : (dt * 9) / 5, 1);
      const nextTEvap = convT(prev.tEvap);
      const nextTCond = convT(prev.tCond);
      const nextSh = convDt(prev.superheat);
      const nextSc = convDt(prev.subcool);
      const solved = solveVccFromTemperatures(
        prev.refrigerant,
        nextTEvap,
        nextTCond,
        prev.vccEtaC / 100,
        unit,
        nextSh,
        nextSc
      );
      return {
        ...prev,
        unitSaved: unit,
        tEvap: nextTEvap,
        tCond: nextTCond,
        superheat: nextSh,
        subcool: nextSc,
        h1: roundDec(solved.s1.h, 2),
        h2s: roundDec(solved.s2s.h, 2),
        h3: roundDec(solved.s3.h, 2),
        vccRho1: roundDec(solved.s1.rho, 3),
        hfEvap: roundDec(solved.hfEvap, 2).toString(),
        hgEvap: roundDec(solved.hgEvap, 2).toString(),
        vccLoad: toSI ? roundDec(prev.vccLoad / 3412.14, 2) : Math.round(prev.vccLoad * 3412.14),
        acmT1: convT(prev.acmT1),
        acmT3: convT(prev.acmT3),
        acmPLow: toSI ? roundDec(prev.acmPLow * 6.894757, 1) : roundDec(prev.acmPLow / 6.894757, 2),
        acmPHigh: toSI ? roundDec(prev.acmPHigh * 6.894757, 1) : roundDec(prev.acmPHigh / 6.894757, 2),
        autoSyncPh: true,
      };
    });
    setInspectedPhState(null);
    setInspectedTsState(null);
  }, [unit]);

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

  /** Pull h1, h2s, h3, rho1, hf, hg directly from the real Refrigerant P-h equation engine */
  const syncFromPhChart = (
    override?: Partial<Pick<SavedRefrigState, 'refrigerant' | 'tEvap' | 'tCond' | 'vccEtaC' | 'superheat' | 'subcool'>>
  ) => {
    setState((prev) => {
      const refId = override?.refrigerant ?? prev.refrigerant;
      const tE = override?.tEvap ?? prev.tEvap;
      const tC = override?.tCond ?? prev.tCond;
      const eta = override?.vccEtaC ?? prev.vccEtaC;
      const sh = override?.superheat ?? prev.superheat;
      const sc = override?.subcool ?? prev.subcool;
      const solved = solveVccFromTemperatures(refId, tE, tC, eta / 100, unit, sh, sc);
      return {
        ...prev,
        ...override,
        autoSyncPh: true,
        h1: roundDec(solved.s1.h, 2),
        h2s: roundDec(solved.s2s.h, 2),
        h3: roundDec(solved.s3.h, 2),
        vccRho1: roundDec(solved.s1.rho, 3),
        hfEvap: roundDec(solved.hfEvap, 2).toString(),
        hgEvap: roundDec(solved.hgEvap, 2).toString(),
      };
    });
  };

  const handleReset = () => {
    const defs = makeDefaults(isSI, state.refrigerant);
    setState(defs);
    setInspectedPhState(null);
    setInspectedTsState(null);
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

  const acmInput = useMemo(
    () => ({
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

  const acmResult = useMemo(() => computeAcmCycle(acmInput), [acmInput]);
  const acmTsCycle = useMemo(() => buildAcmTsCycle(acmInput, acmResult), [acmInput, acmResult]);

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

  const phAutoCycle = useMemo(
    () =>
      solveVccFromTemperatures(
        state.refrigerant,
        state.tEvap,
        state.tCond,
        state.vccEtaC / 100,
        unit,
        state.superheat,
        state.subcool
      ),
    [state.refrigerant, state.tEvap, state.tCond, state.vccEtaC, unit, state.superheat, state.subcool]
  );

  // Displayed cycle on the P-h chart always reflects user's active h1, h2s, h2_actual, h3 at pEvap / pCond!
  const displayedPhCycle: AutoVccCycleSolution = useMemo(() => {
    if (state.autoSyncPh) return phAutoCycle;
    const s1 = solveRefrigerantFromPH(state.refrigerant, phAutoCycle.pEvap, state.h1, unit);
    const s2s = solveRefrigerantFromPH(state.refrigerant, phAutoCycle.pCond, state.h2s, unit);
    const s2 = solveRefrigerantFromPH(state.refrigerant, phAutoCycle.pCond, vccResult.h2Actual, unit);
    const s3 = solveRefrigerantFromPH(state.refrigerant, phAutoCycle.pCond, state.h3, unit);
    const s4 = solveRefrigerantFromPH(state.refrigerant, phAutoCycle.pEvap, state.h3, unit);
    return {
      ...phAutoCycle,
      s1,
      s2s,
      s2,
      s3,
      s4,
    };
  }, [state.autoSyncPh, phAutoCycle, state.refrigerant, state.h1, state.h2s, state.h3, vccResult.h2Actual, unit]);

  const cardBg = 'studio-card rounded-xl';
  const inpBase =
    'studio-input rounded-md px-2 py-1 text-right font-mono-num text-xs font-semibold outline-none';

  const numPatch =
    <K extends keyof SavedRefrigState>(key: K) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const n = parseFloat(e.target.value);
      if (!Number.isNaN(n)) patch(key, n as SavedRefrigState[K]);
    };

  const manualVccPatch =
    <K extends 'h1' | 'h2s' | 'h3' | 'vccRho1'>(key: K) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const n = parseFloat(e.target.value);
      if (!Number.isNaN(n)) {
        setState((prev) => ({ ...prev, autoSyncPh: false, [key]: n }));
      }
    };

  const cycleTempPatch =
    (key: 'tEvap' | 'tCond' | 'superheat' | 'subcool') =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const n = parseFloat(e.target.value);
      if (Number.isNaN(n)) return;
      if (state.autoSyncPh) {
        syncFromPhChart({ [key]: n });
      } else {
        patch(key, n);
      }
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
            <div className="studio-tray space-y-1.5 rounded-lg p-3">
              <div className="mb-1 font-sans text-xs font-bold text-[#0f4c3a] dark:text-[#6ee7b7]">
                01. Vapor Compression Cycle (VCC)
              </div>
              <div>
                <Sub base="q" sub="L" /> = <Sub base="h" sub="1" /> − <Sub base="h" sub="3" /> = {state.h1} − {state.h3} = <b>{vccResult.qL.toFixed(2)} {hUnit}</b>
              </div>
              <div>
                <Sub base="w" sub="s" /> = <Sub base="h" sub="2s" /> − <Sub base="h" sub="1" /> = {state.h2s} − {state.h1} = <b>{vccResult.wIsentropic.toFixed(2)} {hUnit}</b>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <span><Sub base="w" sub="c" /> =</span>
                <Frac num={<Sub base="w" sub="s" />} den={<Sub base="η" sub="c" />} />
                <span>=</span>
                <Frac num={vccResult.wIsentropic.toFixed(2)} den={(state.vccEtaC / 100).toFixed(2)} />
                <span>= <b>{vccResult.wActual.toFixed(2)} {hUnit}</b></span>
              </div>
              <div>
                <Sub base="h" sub="2,act" /> = <Sub base="h" sub="1" /> + <Sub base="w" sub="c" /> = {state.h1} + {vccResult.wActual.toFixed(2)} = <b>{vccResult.h2Actual.toFixed(2)} {hUnit}</b>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <span>COP =</span>
                <Frac num={<Sub base="q" sub="L" />} den={<Sub base="w" sub="c" />} />
                <span>=</span>
                <Frac num={vccResult.qL.toFixed(2)} den={vccResult.wActual.toFixed(2)} />
                <span>= <b>{vccResult.cop.toFixed(3)}</b> (EER = {vccResult.eer.toFixed(2)})</span>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <span>ṁ =</span>
                <Frac num={<Sub base="Q̇" sub="L" />} den={<Sub base="q" sub="L" />} />
                <span>=</span>
                <Frac num={state.vccLoad} den={vccResult.qL.toFixed(2)} />
                <span>= <b>{vccResult.massFlow.toFixed(3)} {isSI ? 'kg/s' : 'lb/hr'}</b></span>
              </div>
            </div>

            <div className="studio-tray space-y-1.5 rounded-lg p-3">
              <div className="mb-1 font-sans text-xs font-bold text-[#c2591a] dark:text-[#e58344]">
                02. Aircraft ACM (Reversed Brayton)
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <span><Sub base="r" sub="p" /> =</span>
                <Frac num={<Sub base="P" sub="h" />} den={<Sub base="P" sub="l" />} />
                <span>=</span>
                <Frac num={state.acmPHigh} den={state.acmPLow} />
                <span>= <b>{acmResult.pressureRatio.toFixed(3)}</b></span>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <span><Sub base="T" sub="2s" /> = <Sub base="T" sub="1" />·</span>
                <Pow base={<Sub base="r" sub="p" />} exp={<Frac num="γ−1" den="γ" />} />
                <span>= {acmResult.t1Abs.toFixed(1)} × <Pow base={acmResult.pressureRatio.toFixed(2)} exp={((state.acmGamma - 1) / state.acmGamma).toFixed(4)} /> = <b>{acmResult.t2sAbs.toFixed(2)} {absUnit}</b></span>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <span><Sub base="T" sub="2,act" /> = <Sub base="T" sub="1" /> +</span>
                <Frac num={<><Sub base="T" sub="2s" /> − <Sub base="T" sub="1" /></>} den={<Sub base="η" sub="c" />} />
                <span>= <b>{acmResult.t2ActAbs.toFixed(2)} {absUnit} ({acmResult.t2Act.toFixed(1)}{tempUnit})</b></span>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <span><Sub base="T" sub="4s" /> =</span>
                <Frac num={<Sub base="T" sub="3" />} den={<Pow base={<Sub base="r" sub="p" />} exp={<Frac num="γ−1" den="γ" />} />} />
                <span>=</span>
                <Frac num={acmResult.t3Abs.toFixed(1)} den={Math.pow(acmResult.pressureRatio, (state.acmGamma - 1) / state.acmGamma).toFixed(3)} />
                <span>= <b>{acmResult.t4sAbs.toFixed(2)} {absUnit}</b></span>
              </div>
              <div>
                <Sub base="T" sub="4,act" /> = <Sub base="T" sub="3" /> − <Sub base="η" sub="t" />(<Sub base="T" sub="3" /> − <Sub base="T" sub="4s" />) = <b>{acmResult.t4ActAbs.toFixed(2)} {absUnit} ({acmResult.t4Act.toFixed(1)}{tempUnit})</b>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <span><Sub base="COP" sub="act" /> =</span>
                <Frac
                  num={<><Sub base="T" sub="1" /> − <Sub base="T" sub="4,act" /></>}
                  den={<>(<Sub base="T" sub="2,act" /> − <Sub base="T" sub="1" />) − (<Sub base="T" sub="3" /> − <Sub base="T" sub="4,act" />)</>}
                />
                <span>= <b>{acmResult.copActual.toFixed(3)}</b> (Ideal = {acmResult.copIdeal.toFixed(2)})</span>
              </div>
            </div>

            <div className="studio-tray space-y-1.5 rounded-lg p-3">
              <div className="mb-1 font-sans text-xs font-bold text-[#0f4c3a] dark:text-[#6ee7b7]">
                03. Part-Load Ratio (PLR — {state.compType})
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <span>PLR =</span>
                <Frac num={<Sub base="Q̇" sub="part" />} den={<Sub base="Q̇" sub="full" />} />
                <span>=</span>
                <Frac num={state.qPart} den={state.qFull} />
                <span>= <b>{plrResult.plr.toFixed(3)}</b></span>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <span><Sub base="Ẇ" sub="full" /> =</span>
                <Frac num={<Sub base="Q̇" sub="full" />} den="COP" />
                <span>=</span>
                <Frac num={state.qFull} den={state.ratedCop} />
                <span>= <b>{plrResult.wFull.toFixed(2)}</b></span>
              </div>
              <div>
                f(PLR) = {state.plrA} + {state.plrB}({plrResult.plr.toFixed(3)}) + {state.plrC}({plrResult.plr.toFixed(3)})<sup className="math-sup">2</sup> = <b>{plrResult.powerFraction.toFixed(4)}</b>
              </div>
              <div>
                <Sub base="Ẇ" sub="c" /> = <Sub base="Ẇ" sub="full" /> × f(PLR) = <b>{plrResult.wPart.toFixed(2)}</b> | <Sub base="COP" sub="part" /> = <b>{plrResult.copPart.toFixed(2)}</b>
              </div>
            </div>

            <div className="studio-tray space-y-1.5 rounded-lg p-3">
              <div className="mb-1 font-sans text-xs font-bold text-[#c2591a] dark:text-[#e58344]">
                04. ISA Atmosphere, Pressurization &amp; Skin Recovery (Ch. 1)
              </div>
              <div>
                ΔP = <Sub base="P" sub="cabin" /> − <Sub base="P" sub="amb" /> = {cabinResult.cabin.pressurePsi.toFixed(2)} − {cabinResult.ambient.pressurePsi.toFixed(2)} = <b>{cabinResult.deltaPPsi.toFixed(2)} psi ({cabinResult.deltaPKpa.toFixed(1)} kPa)</b>
              </div>
              <div>
                <Sub base="T" sub="total" /> = <Sub base="T" sub="amb" />(1 + 0.2·M<sup className="math-sup">2</sup>) = {cabinResult.ambient.tempK.toFixed(1)}(1 + 0.2×{state.mach}<sup className="math-sup">2</sup>) = <b>{cabinResult.totalTempK.toFixed(1)} K ({cabinResult.totalTempC.toFixed(1)} °C)</b>
              </div>
              <div>
                <Sub base="T" sub="skin" /> = <Sub base="T" sub="amb" />(1 + r·0.2·M<sup className="math-sup">2</sup>) = {cabinResult.ambient.tempK.toFixed(1)}(1 + {state.recoveryFactor}×0.2×{state.mach}<sup className="math-sup">2</sup>) = <b>{cabinResult.recoveryTempK.toFixed(1)} K ({cabinResult.recoveryTempC.toFixed(1)} °C)</b>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <span><Sub base="ṁ" sub="supply" /> =</span>
                <Frac num={<Sub base="Q" sub="s" />} den={<><Sub base="c" sub="p" />·ΔT</>} />
                <span>=</span>
                <Frac num={state.cabinQsKw} den={`1.005 × ${state.cabinDeltaT}`} />
                <span>= <b>{cabinResult.supplyMassFlowKgS.toFixed(2)} kg/s</b> (Min OA = {cabinResult.minOaKgS.toFixed(2)} kg/s)</span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TOP HERO ROW: Real High-DPI Interactive P-h Chart + Live VCC Panel (Matching Tab 01 Psychrometric Layout!) */}
      <div className="mx-auto mb-4 grid max-w-7xl grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <PhChartCanvas
            lang={lang}
            unit={unit}
            darkChrome={darkChrome}
            refrigerant={state.refrigerant}
            onRefrigerantChange={(r) => {
              setInspectedPhState(null);
              syncFromPhChart({ refrigerant: r });
            }}
            cycle={displayedPhCycle}
            inspectedState={inspectedPhState}
            onSelectPoint={(st) => setInspectedPhState(st)}
          />
        </div>

        {/* CARD 01: Vapor Compression Cycle (VCC) Controls & Live Readouts */}
        <section className={`flex flex-col justify-between p-4 xl:col-span-4 ${cardBg}`}>
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#ece7dc] pb-2 dark:border-[#252d29]">
              <div className="flex items-center gap-2">
                <span className="rounded bg-[#f2eee6] px-1.5 py-0.5 font-mono-num text-[10.5px] font-bold text-[#0f4c3a] dark:bg-[#212b26] dark:text-[#6ee7b7]">
                  01
                </span>
                <h3 className="text-sm font-bold">
                  {isTh ? 'วัฏจักรอัดไอ (VCC)' : 'Vapor Compression Cycle'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => syncFromPhChart()}
                title={isTh ? 'ดึงค่า h₁, h₂ₛ, h₃, ρ₁ จากแผนภูมิ P-h ตาม T_E และ T_C' : 'Auto-fill h₁, h₂ₛ, h₃, ρ₁ from P-h chart'}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] font-bold transition-colors ${
                  state.autoSyncPh
                    ? 'border-[#0f4c3a]/30 bg-[#edf4f0] text-[#0f4c3a] dark:border-[#2e9e79]/40 dark:bg-[#192822] dark:text-[#6ee7b7]'
                    : 'border-[#c2591a] bg-[#c2591a] text-white hover:bg-[#a64a13]'
                }`}
              >
                <RefreshCw className="h-3 w-3" />
                <span>
                  {state.autoSyncPh
                    ? isTh ? 'ซิงก์กราฟ P–h' : 'P–h Synced'
                    : isTh ? 'ดึงค่าจากกราฟ P–h' : 'Sync from P–h'}
                </span>
              </button>
            </div>

            {/* Operating Conditions (T_E, T_C, Superheat, Subcool) */}
            <div className="mb-2.5 grid grid-cols-2 gap-2 text-xs">
              <div className="flex items-center justify-between gap-1">
                <span className="font-semibold text-[#1d4ed8] dark:text-[#60a5fa]"><Sub base="T" sub="E" /> ({tempUnit})</span>
                <input type="number" step={1} value={state.tEvap} onChange={cycleTempPatch('tEvap')} className={`w-20 ${inpBase}`} />
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className="font-semibold text-[#0f4c3a] dark:text-[#6ee7b7]"><Sub base="T" sub="C" /> ({tempUnit})</span>
                <input type="number" step={1} value={state.tCond} onChange={cycleTempPatch('tCond')} className={`w-20 ${inpBase}`} />
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className="opacity-75">Superheat ΔT</span>
                <input type="number" min={0} step={1} value={state.superheat} onChange={cycleTempPatch('superheat')} className={`w-20 ${inpBase}`} />
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className="opacity-75">Subcool ΔT</span>
                <input type="number" min={0} step={1} value={state.subcool} onChange={cycleTempPatch('subcool')} className={`w-20 ${inpBase}`} />
              </div>
            </div>

            {/* Pressure Strip from Chart */}
            <div className="mb-2.5 flex items-center justify-between rounded-md border border-[#e3ded2] bg-[#f7f4ed] px-2.5 py-1 font-mono-num text-[10.5px] dark:border-[#27302c] dark:bg-[#131715]">
              <span>
                <Sub base="P" sub="E" /> = <b>{phAutoCycle.pEvap.toFixed(1)}</b> {isSI ? 'kPa' : 'psia'}
              </span>
              <span>
                <Sub base="P" sub="C" /> = <b>{phAutoCycle.pCond.toFixed(1)}</b> {isSI ? 'kPa' : 'psia'}
              </span>
              <span className="opacity-75">
                <Sub base="r" sub="p" /> = <b>{(phAutoCycle.pCond / Math.max(0.01, phAutoCycle.pEvap)).toFixed(2)}</b>
              </span>
            </div>

            {/* Direct Enthalpy / Efficiency / Load Inputs (Editable for Exam Overrides!) */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex items-center justify-between gap-1">
                <span><Sub base="h" sub="1" /> ({hUnit})</span>
                <input type="number" step={0.5} value={state.h1} onChange={manualVccPatch('h1')} className={`w-20 ${inpBase}`} />
              </div>
              <div className="flex items-center justify-between gap-1">
                <span><Sub base="h" sub="2s" /> ({hUnit})</span>
                <input type="number" step={0.5} value={state.h2s} onChange={manualVccPatch('h2s')} className={`w-20 ${inpBase}`} />
              </div>
              <div className="flex items-center justify-between gap-1">
                <span><Sub base="h" sub="3" /> = <Sub base="h" sub="4" /></span>
                <input type="number" step={0.5} value={state.h3} onChange={manualVccPatch('h3')} className={`w-20 ${inpBase}`} />
              </div>
              <div className="flex items-center justify-between gap-1">
                <span><Sub base="η" sub="c" /> (%)</span>
                <input
                  type="number"
                  min={10}
                  max={100}
                  step={1}
                  value={state.vccEtaC}
                  onChange={numPatch('vccEtaC')}
                  className={`w-20 ${inpBase}`}
                />
              </div>
              <div className="flex items-center justify-between gap-1">
                <span><Sub base="Q̇" sub="L" /> ({loadUnit})</span>
                <input type="number" min={0} step={isSI ? 1 : 500} value={state.vccLoad} onChange={numPatch('vccLoad')} className={`w-20 ${inpBase}`} />
              </div>
              <div className="flex items-center justify-between gap-1">
                <span><Sub base="ρ" sub="1" /> ({isSI ? 'kg/m³' : 'lb/ft³'})</span>
                <input type="number" min={0.01} step={0.05} value={state.vccRho1} onChange={manualVccPatch('vccRho1')} className={`w-20 ${inpBase}`} />
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className="opacity-70"><Sub base="h" sub="f" /> (Evap)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="auto"
                  value={state.hfEvap}
                  onChange={(e) => setState((prev) => ({ ...prev, autoSyncPh: false, hfEvap: e.target.value }))}
                  className={`w-20 ${inpBase}`}
                />
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className="opacity-70"><Sub base="h" sub="g" /> (Evap)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="auto"
                  value={state.hgEvap}
                  onChange={(e) => setState((prev) => ({ ...prev, autoSyncPh: false, hgEvap: e.target.value }))}
                  className={`w-20 ${inpBase}`}
                />
              </div>
            </div>
          </div>

          <div className="studio-tray mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-lg border-l-2 border-l-[#0f4c3a] p-3 font-mono-num text-[11.5px] dark:border-l-[#34d399]">
            <div className="flex justify-between">
              <span className="opacity-70"><Sub base="q" sub="L" /> = <Sub base="h" sub="1" />−<Sub base="h" sub="4" /></span>
              <b>{vccResult.qL.toFixed(2)}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70"><Sub base="w" sub="c" /> (Act)</span>
              <b>{vccResult.wActual.toFixed(2)}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70"><Sub base="h" sub="2" /> (Act)</span>
              <b>{vccResult.h2Actual.toFixed(2)}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70"><Sub base="q" sub="H" /> = <Sub base="h" sub="2" />−<Sub base="h" sub="3" /></span>
              <b>{vccResult.qH.toFixed(2)}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70">COP (Act)</span>
              <b className="text-[#0f4c3a] dark:text-[#6ee7b7]">{vccResult.cop.toFixed(2)}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70"><Sub base="COP" sub="Carnot" /></span>
              <b>{vccResult.copCarnot !== null ? vccResult.copCarnot.toFixed(2) : '—'}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70">EER</span>
              <b>{vccResult.eer.toFixed(2)}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70">% Vapor <Sub base="x" sub="4" /></span>
              <b>{vccResult.vaporFractionPercent !== null ? `${vccResult.vaporFractionPercent.toFixed(1)}%` : '—'}</b>
            </div>
            <div className="flex justify-between border-t border-[#e3ded2] pt-1.5 dark:border-[#2a332e]">
              <span className="opacity-70">ṁ</span>
              <b>{vccResult.massFlow.toFixed(2)} {isSI ? 'kg/s' : 'lb/hr'}</b>
            </div>
            <div className="flex justify-between border-t border-[#e3ded2] pt-1.5 dark:border-[#2a332e]">
              <span className="opacity-70">Vol</span>
              <b>{vccResult.volumeFlow.toFixed(2)} {isSI ? 'm³/s' : 'ft³/hr'}</b>
            </div>
            <div className="col-span-2 flex items-center justify-between font-bold text-[#c2591a] dark:text-[#e58344]">
              <span className="inline-flex items-center gap-1">
                <Sub base="Ẇ" sub="c" /> = <Frac num={<Sub base="Q̇" sub="L" />} den="COP" />
              </span>
              <span>
                {vccResult.compressorPower.toFixed(1)} {loadUnit}
                {!isSI && ` (${vccResult.compressorPowerKw.toFixed(2)} kW)`}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* ROW 02: Real High-DPI Interactive Air T-s Chart + Live Aircraft ACM Panel (Identical Split Layout!) */}
      <div className="mx-auto mb-4 grid max-w-7xl grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <TsChartCanvas
            lang={lang}
            unit={unit}
            darkChrome={darkChrome}
            cycle={acmTsCycle}
            acm={acmResult}
            inspectedState={inspectedTsState}
            onSelectPoint={(st) => setInspectedTsState(st)}
          />
        </div>

        {/* CARD 02: Aircraft Air Cycle Machine / Reversed Brayton Cycle (ACM) Controls & Readouts */}
        <section className={`flex flex-col justify-between p-4 xl:col-span-4 ${cardBg}`}>
          <div>
            <div className="mb-3 flex items-center gap-2 border-b border-[#ece7dc] pb-2 dark:border-[#252d29]">
              <span className="rounded bg-[#f2eee6] px-1.5 py-0.5 font-mono-num text-[10.5px] font-bold text-[#c2591a] dark:bg-[#2a211c] dark:text-[#e58344]">
                02
              </span>
              <h3 className="text-sm font-bold">
                {isTh
                  ? 'วัฏจักรอากาศเครื่องบิน (ACM / Reversed Brayton)'
                  : 'Aircraft Air Cycle Machine (Reversed Brayton)'}
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex items-center justify-between gap-1">
                <span className="font-semibold text-[#1d4ed8] dark:text-[#60a5fa]"><Sub base="T" sub="1" /> ({tempUnit})</span>
                <input type="number" step={1} value={state.acmT1} onChange={numPatch('acmT1')} className={`w-20 ${inpBase}`} />
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className="font-semibold text-[#0f4c3a] dark:text-[#6ee7b7]"><Sub base="T" sub="3" /> ({tempUnit})</span>
                <input type="number" step={1} value={state.acmT3} onChange={numPatch('acmT3')} className={`w-20 ${inpBase}`} />
              </div>
              <div className="flex items-center justify-between gap-1">
                <span><Sub base="P" sub="l" /> ({isSI ? 'kPa' : 'psia'})</span>
                <input type="number" min={1} step={isSI ? 10 : 1} value={state.acmPLow} onChange={numPatch('acmPLow')} className={`w-20 ${inpBase}`} />
              </div>
              <div className="flex items-center justify-between gap-1">
                <span><Sub base="P" sub="h" /> ({isSI ? 'kPa' : 'psia'})</span>
                <input type="number" min={1} step={isSI ? 10 : 2} value={state.acmPHigh} onChange={numPatch('acmPHigh')} className={`w-20 ${inpBase}`} />
              </div>
              <div className="flex items-center justify-between gap-1">
                <span><Sub base="η" sub="c" /> (%)</span>
                <input type="number" min={10} max={100} step={1} value={state.acmEtaC} onChange={numPatch('acmEtaC')} className={`w-20 ${inpBase}`} />
              </div>
              <div className="flex items-center justify-between gap-1">
                <span><Sub base="η" sub="t" /> (%)</span>
                <input type="number" min={10} max={100} step={1} value={state.acmEtaT} onChange={numPatch('acmEtaT')} className={`w-20 ${inpBase}`} />
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className="inline-flex items-center gap-0.5">γ = <Frac num={<Sub base="C" sub="p" />} den={<Sub base="C" sub="v" />} /></span>
                <input type="number" step={0.01} value={state.acmGamma} onChange={numPatch('acmGamma')} className={`w-20 ${inpBase}`} />
              </div>
              <div className="flex items-center justify-between gap-1">
                <span><Sub base="Q̇" sub="L" /> ({loadUnit})</span>
                <input type="number" min={0} step={isSI ? 1 : 500} value={state.acmLoad} onChange={numPatch('acmLoad')} className={`w-20 ${inpBase}`} />
              </div>
            </div>

            {/* Entropy Generation & Pressure Ratio Summary Strip */}
            <div className="mt-2.5 flex items-center justify-between rounded-md border border-[#e3ded2] bg-[#f7f4ed] px-2.5 py-1 font-mono-num text-[10.5px] dark:border-[#27302c] dark:bg-[#131715]">
              <span>
                <Sub base="r" sub="p" /> = <b>{acmResult.pressureRatio.toFixed(2)}</b>
              </span>
              <span>
                <Sub base="Δs" sub="c" /> = <b>{(acmTsCycle.s2.s - acmTsCycle.s1.s).toFixed(3)}</b>
              </span>
              <span>
                <Sub base="Δs" sub="t" /> = <b>{(acmTsCycle.s4.s - acmTsCycle.s3.s).toFixed(3)}</b>
              </span>
            </div>
          </div>

          <div className="studio-tray mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-lg border-l-2 border-l-[#c2591a] p-3 font-mono-num text-[11.5px]">
            <div className="flex justify-between">
              <span className="opacity-70"><Sub base="T" sub="1" /> / <Sub base="T" sub="3" /> ({absUnit})</span>
              <b>{acmResult.t1Abs.toFixed(0)} / {acmResult.t3Abs.toFixed(0)}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70"><Sub base="T" sub="1" /> − <Sub base="T" sub="4" /></span>
              <b>{acmResult.deltaTRefrig.toFixed(1)} {absUnit}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70"><Sub base="T" sub="2s" /> ({absUnit})</span>
              <b>{acmResult.t2sAbs.toFixed(1)}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70"><Sub base="T" sub="4s" /> ({absUnit})</span>
              <b>{acmResult.t4sAbs.toFixed(1)}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70"><Sub base="T" sub="2,act" /></span>
              <b className="text-[#c2591a] dark:text-[#e58344]">{acmResult.t2Act.toFixed(1)}{tempUnit}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70"><Sub base="T" sub="4,act" /></span>
              <b className="text-[#0f4c3a] dark:text-[#6ee7b7]">{acmResult.t4Act.toFixed(1)}{tempUnit}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70"><Sub base="q" sub="L" /> ({hUnit})</span>
              <b>{acmResult.qL.toFixed(2)}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70"><Sub base="w" sub="net" /> ({hUnit})</span>
              <b>{acmResult.wNet.toFixed(2)}</b>
            </div>
            <div className="flex justify-between border-t border-[#e3ded2] pt-1.5 text-sm dark:border-[#2a332e]">
              <span className="opacity-70"><Sub base="COP" sub="ideal" /></span>
              <b>{acmResult.copIdeal.toFixed(3)}</b>
            </div>
            <div className="flex justify-between border-t border-[#e3ded2] pt-1.5 text-sm font-bold text-[#0f4c3a] dark:border-[#2a332e] dark:text-[#6ee7b7]">
              <span><Sub base="COP" sub="act" /></span>
              <span>{acmResult.copActual.toFixed(3)}</span>
            </div>
            {acmResult.massFlow !== null && (
              <div className="col-span-2 flex items-center justify-between font-semibold">
                <span className="inline-flex items-center gap-1">
                  ṁ = <Frac num={<Sub base="Q̇" sub="L" />} den={<Sub base="q" sub="L" />} />
                </span>
                <span>{acmResult.massFlow.toFixed(3)} {isSI ? 'kg/s' : 'lb/hr'}</span>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* LOWER GRID: PLR & Ch. 1 ISA/Pressurization */}
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 lg:grid-cols-2">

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
              <label className="mb-1 block text-[11px] opacity-75"><Sub base="Q̇" sub="full" /> (kW / TR)</label>
              <input type="number" min={0} step={10} value={state.qFull} onChange={numPatch('qFull')} className={`w-full ${inpBase}`} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] opacity-75"><Sub base="Q̇" sub="part" /> (kW / TR)</label>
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
              <div className="flex items-center gap-0.5 text-[10px] opacity-65">
                PLR = <Frac num={<Sub base="Q̇" sub="part" />} den={<Sub base="Q̇" sub="full" />} />
              </div>
              <div className="text-sm font-bold">{plrResult.plr.toFixed(3)}</div>
            </div>
            <div>
              <div className="flex items-center gap-0.5 text-[10px] opacity-65">
                <Sub base="Ẇ" sub="full" /> = <Frac num={<Sub base="Q̇" sub="full" />} den="COP" />
              </div>
              <div className="text-sm font-bold">{plrResult.wFull.toFixed(2)}</div>
            </div>
            <div>
              <div className="text-[10px] opacity-65">a + b·PLR + c·PLR<sup className="math-sup">2</sup></div>
              <div className="text-sm font-bold">{plrResult.powerFraction.toFixed(4)}</div>
            </div>
            <div>
              <div className="text-[10px] opacity-65"><Sub base="Ẇ" sub="c" /> (Part Load)</div>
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
              <label className="mb-1 block text-[11px] opacity-75">Cabin <Sub base="Q" sub="s" /> (kW)</label>
              <input type="number" min={0} step={1} value={state.cabinQsKw} onChange={numPatch('cabinQsKw')} className={`w-full ${inpBase}`} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] opacity-75">ΔT (<Sub base="T" sub="cab" />−<Sub base="T" sub="sup" /> K)</label>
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
              <div className="text-[10px] opacity-70"><Sub base="P" sub={<>O<sub className="math-sub">2</sub></>} /> = {cabinResult.cabin.o2PartialKpa.toFixed(1)} kPa</div>
            </div>

            <div>
              <div className="text-[10px] opacity-65">Cabin ΔP (Struct. Load)</div>
              <div className="text-sm font-bold text-[#c2591a] dark:text-[#e58344]">
                {cabinResult.deltaPPsi.toFixed(2)} psi
              </div>
              <div className="text-[10px] opacity-70">{cabinResult.deltaPKpa.toFixed(2)} kPa</div>
            </div>

            <div>
              <div className="text-[10px] opacity-65">Ram Total / Skin <Sub base="T" sub="rec" /></div>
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
