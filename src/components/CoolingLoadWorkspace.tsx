import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, FileText, Plane, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  WallLayer,
  computeCltdConduction,
  computeRoomCoilRollup,
  computeSolarWithOverhang,
  computeUFactor,
} from '../lib/coolingLoad';
import { UnitSystem } from '../lib/psychrometrics';
import { Language } from '../i18n/types';
import { TableTransferPayload } from './ReferenceTablesWorkspace';

interface CoolingLoadWorkspaceProps {
  lang: Language;
  unit: UnitSystem;
  darkChrome: boolean;
  tableTransfer?: TableTransferPayload | null;
  onSendToPsychroDesign: (payload: {
    rscl: number;
    rlcl: number;
    ventFlow: number;
    supplyDeltaT: number;
  }) => void;
}

const COOLING_STORAGE_KEY = 'psychro_cooling_v1';

interface SavedCoolingSnapshot {
  layers: WallLayer[];
  surfaceType: 'opaque' | 'glass';
  condU: number;
  condArea: number;
  cltdTable: number;
  cltdLm: number;
  colorK: number;
  tRoom: number;
  tOutMax: number;
  dailyRange: number;
  extraConduction: number;
  winWidth: number;
  winHeight: number;
  winCount: number;
  overhangDepth: number;
  overhangGap: number;
  slf: number;
  sc: number;
  shgfSun: number;
  shgfShade: number;
  solarClf: number;
  peopleCount: number;
  peopleShg: number;
  peopleLhg: number;
  peopleClf: number;
  lightWatts: number;
  lightFul: number;
  lightFsa: number;
  lightClf: number;
  equipSens: number;
  equipLat: number;
  equipClf: number;
  roomVol: number;
  ach: number;
  ventFlow: number;
  deltaT: number;
  deltaW: number;
  fanPct: number;
  supplyDeltaT: number;
}

function loadSavedCooling(): Partial<SavedCoolingSnapshot> {
  try {
    const raw = window.localStorage.getItem(COOLING_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Partial<SavedCoolingSnapshot>;
  } catch {
    // ignore
  }
  return {};
}

export const CoolingLoadWorkspace: React.FC<CoolingLoadWorkspaceProps> = ({
  lang,
  unit,
  darkChrome,
  tableTransfer,
  onSendToPsychroDesign,
}) => {
  const isTh = lang === 'th';
  const isSI = unit === 'SI';
  const powerUnit = isSI ? 'W' : 'Btu/h';
  const areaUnit = isSI ? 'm²' : 'ft²';
  const tempUnit = isSI ? '°C' : '°F';
  const flowUnit = isSI ? 'L/s' : 'CFM';
  const uUnit = isSI ? 'W/m²·K' : 'Btu/h·ft²·°F';
  const rUnit = isSI ? 'm²·K/W' : 'h·ft²·°F/Btu';

  const saved = useMemo(() => loadSavedCooling(), []);
  const [showSteps, setShowSteps] = useState(false);

  // --- 1. Multi-Layer U-Factor Calculator ---
  const defaultLayers: WallLayer[] = [
    { id: 'o', name: 'Outside Air Film', kind: 'direct_r', thickness: 0, conductivityOrH: 25, directR: 0.03 },
    { id: 'm1', name: 'Wall Layer 1', kind: 'solid', thickness: 0.1, conductivityOrH: 0.72, directR: 0 },
    { id: 'i', name: 'Inside Air Film', kind: 'direct_r', thickness: 0, conductivityOrH: 8.33, directR: 0.12 },
  ];
  const [layers, setLayers] = useState<WallLayer[]>(saved.layers ?? defaultLayers);

  const uResult = useMemo(() => computeUFactor(layers), [layers]);

  // --- 2. Conduction (CLTDc) & Partition ---
  const [surfaceType, setSurfaceType] = useState<'opaque' | 'glass'>(saved.surfaceType ?? 'opaque');
  const [condU, setCondU] = useState<number>(saved.condU ?? 3.03);
  const [condArea, setCondArea] = useState<number>(saved.condArea ?? 24);
  const [cltdTable, setCltdTable] = useState<number>(saved.cltdTable ?? 15);
  const [cltdLm, setCltdLm] = useState<number>(saved.cltdLm ?? 0);
  const [colorK, setColorK] = useState<number>(saved.colorK ?? 1.0);
  const [tRoom, setTRoom] = useState<number>(saved.tRoom ?? (isSI ? 25 : 75));
  const [tOutMax, setTOutMax] = useState<number>(saved.tOutMax ?? (isSI ? 35 : 95));
  const [dailyRange, setDailyRange] = useState<number>(saved.dailyRange ?? (isSI ? 8 : 16));

  // Additional partition / glass / roof conduction items the user accumulates
  const [extraConduction, setExtraConduction] = useState<number>(saved.extraConduction ?? 0);

  const cltdResult = useMemo(
    () =>
      computeCltdConduction({
        unit,
        surfaceType,
        u: condU,
        area: condArea,
        cltdTable,
        lm: cltdLm,
        colorK,
        roomTemp: tRoom,
        outdoorMaxTemp: tOutMax,
        dailyRange,
      }),
    [unit, surfaceType, condU, condArea, cltdTable, cltdLm, colorK, tRoom, tOutMax, dailyRange]
  );

  // --- 3. Solar Gain + Overhang Shading (SLF) ---
  const [winWidth, setWinWidth] = useState<number>(saved.winWidth ?? 3);
  const [winHeight, setWinHeight] = useState<number>(saved.winHeight ?? 2);
  const [winCount, setWinCount] = useState<number>(saved.winCount ?? 1);
  const [overhangDepth, setOverhangDepth] = useState<number>(saved.overhangDepth ?? 0);
  const [overhangGap, setOverhangGap] = useState<number>(saved.overhangGap ?? 0.3);
  const [slf, setSlf] = useState<number>(saved.slf ?? 1.2);
  const [sc, setSc] = useState<number>(saved.sc ?? 0.67);
  const [shgfSun, setShgfSun] = useState<number>(saved.shgfSun ?? (isSI ? 716 : 216));
  const [shgfShade, setShgfShade] = useState<number>(saved.shgfShade ?? (isSI ? 120 : 48));
  const [solarClf, setSolarClf] = useState<number>(saved.solarClf ?? 0.82);

  const solarResult = useMemo(
    () =>
      computeSolarWithOverhang({
        windowWidth: winWidth,
        windowHeight: winHeight,
        windowCount: winCount,
        overhangDepth,
        topGap: overhangGap,
        slf,
        sc,
        shgfSunlit: shgfSun,
        shgfShaded: shgfShade,
        clf: solarClf,
      }),
    [winWidth, winHeight, winCount, overhangDepth, overhangGap, slf, sc, shgfSun, shgfShade, solarClf]
  );

  // --- 4. Internal, Infiltration, Ventilation & Rollup ---
  const [peopleCount, setPeopleCount] = useState<number>(saved.peopleCount ?? 0);
  const [peopleShg, setPeopleShg] = useState<number>(saved.peopleShg ?? (isSI ? 70 : 250));
  const [peopleLhg, setPeopleLhg] = useState<number>(saved.peopleLhg ?? (isSI ? 45 : 200));
  const [peopleClf, setPeopleClf] = useState<number>(saved.peopleClf ?? 1.0);

  const [lightWatts, setLightWatts] = useState<number>(saved.lightWatts ?? 0);
  const [lightFul, setLightFul] = useState<number>(saved.lightFul ?? 1.0);
  const [lightFsa, setLightFsa] = useState<number>(saved.lightFsa ?? 1.0);
  const [lightClf, setLightClf] = useState<number>(saved.lightClf ?? 1.0);

  const [equipSens, setEquipSens] = useState<number>(saved.equipSens ?? 0);
  const [equipLat, setEquipLat] = useState<number>(saved.equipLat ?? 0);
  const [equipClf, setEquipClf] = useState<number>(saved.equipClf ?? 1.0);

  const [roomVol, setRoomVol] = useState<number>(saved.roomVol ?? (isSI ? 240 : 8000));
  const [ach, setAch] = useState<number>(saved.ach ?? 0);
  const [ventFlow, setVentFlow] = useState<number>(saved.ventFlow ?? 0);
  const [deltaT, setDeltaT] = useState<number>(saved.deltaT ?? (isSI ? 10 : 18));
  const [deltaW, setDeltaW] = useState<number>(saved.deltaW ?? 0.01);
  const [fanPct, setFanPct] = useState<number>(saved.fanPct ?? 0);
  const [supplyDeltaT, setSupplyDeltaT] = useState<number>(saved.supplyDeltaT ?? (isSI ? 11 : 20));
  const [lastAppliedLabel, setLastAppliedLabel] = useState<string | null>(null);

  // Silent Auto-Save to localStorage
  useEffect(() => {
    const snap: SavedCoolingSnapshot = {
      layers,
      surfaceType,
      condU,
      condArea,
      cltdTable,
      cltdLm,
      colorK,
      tRoom,
      tOutMax,
      dailyRange,
      extraConduction,
      winWidth,
      winHeight,
      winCount,
      overhangDepth,
      overhangGap,
      slf,
      sc,
      shgfSun,
      shgfShade,
      solarClf,
      peopleCount,
      peopleShg,
      peopleLhg,
      peopleClf,
      lightWatts,
      lightFul,
      lightFsa,
      lightClf,
      equipSens,
      equipLat,
      equipClf,
      roomVol,
      ach,
      ventFlow,
      deltaT,
      deltaW,
      fanPct,
      supplyDeltaT,
    };
    try {
      window.localStorage.setItem(COOLING_STORAGE_KEY, JSON.stringify(snap));
    } catch {
      // ignore
    }
  }, [
    layers,
    surfaceType,
    condU,
    condArea,
    cltdTable,
    cltdLm,
    colorK,
    tRoom,
    tOutMax,
    dailyRange,
    extraConduction,
    winWidth,
    winHeight,
    winCount,
    overhangDepth,
    overhangGap,
    slf,
    sc,
    shgfSun,
    shgfShade,
    solarClf,
    peopleCount,
    peopleShg,
    peopleLhg,
    peopleClf,
    lightWatts,
    lightFul,
    lightFsa,
    lightClf,
    equipSens,
    equipLat,
    equipClf,
    roomVol,
    ach,
    ventFlow,
    deltaT,
    deltaW,
    fanPct,
    supplyDeltaT,
  ]);

  const handleResetAll = () => {
    setLayers(defaultLayers);
    setSurfaceType('opaque');
    setCondU(3.03);
    setCondArea(24);
    setCltdTable(15);
    setCltdLm(0);
    setColorK(1.0);
    setTRoom(isSI ? 25 : 75);
    setTOutMax(isSI ? 35 : 95);
    setDailyRange(isSI ? 8 : 16);
    setExtraConduction(0);
    setWinWidth(3);
    setWinHeight(2);
    setWinCount(1);
    setOverhangDepth(0);
    setOverhangGap(0.3);
    setSlf(1.2);
    setSc(0.67);
    setShgfSun(isSI ? 716 : 216);
    setShgfShade(isSI ? 120 : 48);
    setSolarClf(0.82);
    setPeopleCount(0);
    setPeopleShg(isSI ? 70 : 250);
    setPeopleLhg(isSI ? 45 : 200);
    setPeopleClf(1.0);
    setLightWatts(0);
    setLightFul(1.0);
    setLightFsa(1.0);
    setLightClf(1.0);
    setEquipSens(0);
    setEquipLat(0);
    setEquipClf(1.0);
    setRoomVol(isSI ? 240 : 8000);
    setAch(0);
    setVentFlow(0);
    setDeltaT(isSI ? 10 : 18);
    setDeltaW(0.01);
    setFanPct(0);
    setSupplyDeltaT(isSI ? 11 : 20);
    setLastAppliedLabel(null);
    try {
      window.localStorage.removeItem(COOLING_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  // Apply 1-click values transferred from Reference Tables tab
  useEffect(() => {
    if (!tableTransfer) return;
    if (tableTransfer.surfaceType !== undefined) setSurfaceType(tableTransfer.surfaceType);
    if (tableTransfer.condU !== undefined) setCondU(tableTransfer.condU);
    if (tableTransfer.cltdTable !== undefined) setCltdTable(tableTransfer.cltdTable);
    if (tableTransfer.cltdLm !== undefined) setCltdLm(tableTransfer.cltdLm);
    if (tableTransfer.tOutMax !== undefined) setTOutMax(tableTransfer.tOutMax);
    if (tableTransfer.dailyRange !== undefined) setDailyRange(tableTransfer.dailyRange);
    if (tableTransfer.sc !== undefined) setSc(tableTransfer.sc);
    if (tableTransfer.solarClf !== undefined) setSolarClf(tableTransfer.solarClf);
    if (tableTransfer.shgfSun !== undefined) setShgfSun(tableTransfer.shgfSun);
    if (tableTransfer.shgfShade !== undefined) setShgfShade(tableTransfer.shgfShade);
    if (tableTransfer.slf !== undefined) setSlf(tableTransfer.slf);
    if (tableTransfer.peopleShg !== undefined) setPeopleShg(tableTransfer.peopleShg);
    if (tableTransfer.peopleLhg !== undefined) setPeopleLhg(tableTransfer.peopleLhg);
    setLastAppliedLabel(tableTransfer.label);
  }, [tableTransfer]);

  const rollup = useMemo(
    () =>
      computeRoomCoilRollup({
        unit,
        conductionSensible: Math.max(0, cltdResult.load) + extraConduction,
        solarSensible: solarResult.qTotal,
        peopleCount,
        peopleShg,
        peopleLhg,
        peopleClf,
        lightingWatts: lightWatts,
        lightingFul: lightFul,
        lightingFsa: lightFsa,
        lightingClf: lightClf,
        equipSensible: equipSens,
        equipLatent: equipLat,
        equipClf,
        roomVolume: roomVol,
        ach,
        ventilationFlow: ventFlow,
        deltaT,
        deltaW,
        fanHeatPercent: fanPct,
        supplyDeltaT,
      }),
    [
      unit,
      cltdResult.load,
      extraConduction,
      solarResult.qTotal,
      peopleCount,
      peopleShg,
      peopleLhg,
      peopleClf,
      lightWatts,
      lightFul,
      lightFsa,
      lightClf,
      equipSens,
      equipLat,
      equipClf,
      roomVol,
      ach,
      ventFlow,
      deltaT,
      deltaW,
      fanPct,
      supplyDeltaT,
    ]
  );

  const cardBg = 'studio-card rounded-xl';
  const subBg = 'studio-tray rounded-lg';
  const inpBase = 'studio-input rounded-md px-2 py-1 text-right font-mono-num text-xs font-semibold outline-none';
  const inp = `w-24 ${inpBase}`;
  const inpSm = `w-14 ${inpBase}`;

  const numChange = (setter: (v: number) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const n = parseFloat(e.target.value);
    if (!Number.isNaN(n)) setter(n);
  };

  return (
    <div className="h-full overflow-y-auto px-3.5 py-4 pb-10 sm:px-5 sm:py-5 sm:pb-12">
      {/* Editorial Module Header */}
      <div className="mx-auto mb-4 flex max-w-7xl flex-wrap items-end justify-between gap-2 border-b border-[#e3ded2] pb-3 dark:border-[#28302c]">
        <div>
          <div className="font-mono-num text-[10.5px] font-semibold tracking-widest text-[#c2591a] uppercase dark:text-[#e58344]">
            MODULE 02 · CLTD / CLF METHOD ({unit})
          </div>
          <h2 className="mt-0.5 text-lg font-bold tracking-tight sm:text-xl">
            {isTh ? 'คำนวณภาระการทำความเย็น (Cooling Load Worksheet)' : 'Cooling Load Calculation Worksheet'}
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
            onClick={handleResetAll}
            className="inline-flex items-center gap-1 rounded-lg border border-[#d6cfc0] bg-[#fcfbf8] px-2.5 py-1.5 text-xs font-semibold text-[#5e5952] hover:bg-[#efeae0] hover:text-[#1c1917] dark:border-[#2e3833] dark:bg-[#171b19] dark:text-[#9ca39f]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{isTh ? 'รีเซ็ตค่า' : 'Reset'}</span>
          </button>
        </div>
      </div>

      {/* Collapsible Step-by-Step Substitution Panel */}
      {showSteps && (
        <section className={`mx-auto mb-4 max-w-7xl p-4 sm:p-5 ${cardBg}`}>
          <div className="mb-3 flex items-center justify-between border-b border-[#ece7dc] pb-2 dark:border-[#252d29]">
            <h3 className="text-xs font-bold tracking-wide text-[#0f4c3a] uppercase dark:text-[#6ee7b7]">
              {isTh
                ? 'วิธีทำทีละขั้นตอนพร้อมแทนค่าตัวเลขจริง (บท 4–5)'
                : 'Live Step-by-Step Equation Substitution (Ch. 4–5)'}
            </h3>
            <span className="font-mono-num text-[10px] opacity-65">Auto-updated</span>
          </div>
          <div className="grid grid-cols-1 gap-3 font-mono-num text-[11px] leading-relaxed lg:grid-cols-2">
            <div className="studio-tray rounded-lg p-3">
              <div className="mb-1 font-sans text-xs font-bold text-[#0f4c3a] dark:text-[#6ee7b7]">
                01. R_total &amp; U-Factor
              </div>
              <div>
                R_T = {uResult.layerRs.map((r) => r.toFixed(3)).join(' + ')} = <b>{uResult.totalR.toFixed(4)} {rUnit}</b>
              </div>
              <div>
                U = 1 / R_T = 1 / {uResult.totalR.toFixed(4)} = <b>{uResult.uFactor.toFixed(3)} {uUnit}</b>
              </div>
            </div>

            <div className="studio-tray rounded-lg p-3">
              <div className="mb-1 font-sans text-xs font-bold text-[#c2591a] dark:text-[#e58344]">
                02. Conduction ({surfaceType === 'opaque' ? 'Wall / Roof' : 'Glass'})
              </div>
              <div>
                t_m = t_o − DR/2 = {tOutMax} − {dailyRange}/2 = <b>{cltdResult.meanOutdoorTemp.toFixed(1)} {tempUnit}</b>
              </div>
              <div>
                CLTD_cor = {surfaceType === 'opaque' ? `(${cltdTable} + (${cltdLm}))×${colorK}` : `${cltdTable}`} + ({isSI ? '25.5' : '78'} − {tRoom}) + ({cltdResult.meanOutdoorTemp.toFixed(1)} − {isSI ? '29.4' : '85'}) = <b>{cltdResult.cltdCorrected.toFixed(2)} {isSI ? 'K' : '°F'}</b>
              </div>
              <div>
                Q_cond = U·A·CLTD_c = {condU} × {condArea} × {cltdResult.cltdCorrected.toFixed(2)} = <b>{Math.round(cltdResult.load).toLocaleString()} {powerUnit}</b>
                {extraConduction > 0 && ` (+ ${extraConduction.toLocaleString()} extra)`}
              </div>
            </div>

            <div className="studio-tray rounded-lg p-3">
              <div className="mb-1 font-sans text-xs font-bold text-[#c2591a] dark:text-[#e58344]">
                03. Solar Gain &amp; Overhang Shading
              </div>
              <div>
                Shadow S = P × SLF = {overhangDepth} × {slf} = <b>{solarResult.shadowDrop.toFixed(2)}</b> | Sunlit A = <b>{solarResult.sunlitArea.toFixed(2)} {areaUnit}</b>, Shaded A = <b>{solarResult.shadedArea.toFixed(2)} {areaUnit}</b>
              </div>
              <div>
                Q_sun = {solarResult.sunlitArea.toFixed(2)} × {sc} × {shgfSun} × {solarClf} = <b>{Math.round(solarResult.qSunlit).toLocaleString()} {powerUnit}</b>
              </div>
              <div>
                Q_shade = {solarResult.shadedArea.toFixed(2)} × {sc} × {shgfShade} × {solarClf} = <b>{Math.round(solarResult.qShaded).toLocaleString()} {powerUnit}</b> → Q_solar = <b>{Math.round(solarResult.qTotal).toLocaleString()} {powerUnit}</b>
              </div>
            </div>

            <div className="studio-tray rounded-lg p-3">
              <div className="mb-1 font-sans text-xs font-bold text-[#0f4c3a] dark:text-[#6ee7b7]">
                04. Internal, Ventilation &amp; Coil Rollup
              </div>
              <div>
                People: Q_s = {peopleCount}×{peopleShg}×{peopleClf} = <b>{Math.round(rollup.peopleSensible).toLocaleString()}</b> | Q_l = {peopleCount}×{peopleLhg} = <b>{Math.round(rollup.peopleLatent).toLocaleString()} {powerUnit}</b>
              </div>
              <div>
                Lights = {isSI ? '' : '3.41×'}{lightWatts}×{lightFul}×{lightFsa}×{lightClf} = <b>{Math.round(rollup.lightingSensible).toLocaleString()}</b> | Equip S/L = <b>{Math.round(rollup.equipSensible).toLocaleString()}/{Math.round(rollup.equipLatent).toLocaleString()}</b>
              </div>
              <div>
                Vent OA: Q_s = {isSI ? '1.23' : '1.10'}×{ventFlow}×{deltaT} = <b>{Math.round(rollup.ventSensible).toLocaleString()}</b> | Q_l = {isSI ? '3010' : '4840'}×{ventFlow}×{deltaW} = <b>{Math.round(rollup.ventLatent).toLocaleString()} {powerUnit}</b>
              </div>
              <div>
                RSCL = <b>{Math.round(rollup.roomSensible).toLocaleString()}</b> | Fan ({fanPct}%) = <b>{Math.round(rollup.fanHeat).toLocaleString()}</b> | CTCL = <b>{Math.round(rollup.coilTotal).toLocaleString()} {powerUnit} ({rollup.tons.toFixed(2)} TR)</b>
              </div>
            </div>
          </div>
        </section>
      )}

      {lastAppliedLabel && (
        <div className="mx-auto mb-3.5 flex max-w-7xl items-center justify-between gap-2 rounded-xl border border-[#0f4c3a]/30 bg-[#edf4f0] px-3.5 py-2 text-xs font-semibold text-[#0f4c3a] dark:border-[#2e9e79]/40 dark:bg-[#192822] dark:text-[#86efac]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              {isTh ? 'ดึงค่าจากตารางเปิดค่าเรียบร้อย: ' : 'Applied from Data Tables: '}
              <b className="font-mono-num">{lastAppliedLabel}</b>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setLastAppliedLabel(null)}
            className="text-[11px] opacity-70 hover:opacity-100"
          >
            {isTh ? 'ปิด' : 'Dismiss'}
          </button>
        </div>
      )}
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 lg:grid-cols-2">
        {/* CARD 1: Multi-Layer Wall/Roof U-Factor & R_T */}
        <section className={`p-4 sm:p-5 ${cardBg}`}>
          <div className="mb-3.5 flex items-center justify-between gap-2 border-b border-[#ece7dc] pb-2.5 dark:border-[#252d29]">
            <div className="flex items-center gap-2">
              <span className="rounded bg-[#f2eee6] px-1.5 py-0.5 font-mono-num text-[10.5px] font-bold text-[#0f4c3a] dark:bg-[#212b26] dark:text-[#6ee7b7]">
                01
              </span>
              <h3 className="text-sm font-bold">
                {isTh ? 'ค่าความต้านทานความร้อนรวม (R_T) & U-Factor' : 'Multi-Layer R_T & U-Factor'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() =>
                setLayers((prev) => [
                  ...prev,
                  {
                    id: `l-${Date.now()}`,
                    name: `Layer ${prev.length + 1}`,
                    kind: 'solid',
                    thickness: 0.025,
                    conductivityOrH: 0.035,
                    directR: 0,
                  },
                ])
              }
              className="inline-flex items-center gap-1 rounded-lg bg-[#0f4c3a] px-2.5 py-1 text-xs font-semibold text-[#fcfbf8] transition-colors hover:bg-[#0a382b] dark:bg-[#2e9e79] dark:text-[#0c1411]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isTh ? 'เพิ่มชั้นวัสดุ' : 'Add Layer'}</span>
            </button>
          </div>

          <div className="space-y-1.5">
            {layers.map((layer, idx) => (
              <div
                key={layer.id}
                className={`flex flex-wrap items-center gap-1.5 rounded-xl border p-2 text-xs ${subBg}`}
              >
                <input
                  type="text"
                  value={layer.name}
                  onChange={(e) =>
                    setLayers((prev) =>
                      prev.map((l) => (l.id === layer.id ? { ...l, name: e.target.value } : l))
                    )
                  }
                  className={`w-28 rounded border px-2 py-1 text-xs outline-none focus:border-[#006B4E] ${
                    darkChrome ? 'border-slate-700 bg-slate-900' : 'border-slate-200 bg-white'
                  }`}
                />
                <select
                  value={layer.kind}
                  onChange={(e) =>
                    setLayers((prev) =>
                      prev.map((l) =>
                        l.id === layer.id ? { ...l, kind: e.target.value as WallLayer['kind'] } : l
                      )
                    )
                  }
                  className={`rounded border px-1.5 py-1 text-[11px] outline-none ${
                    darkChrome ? 'border-slate-700 bg-slate-900' : 'border-slate-200 bg-white'
                  }`}
                >
                  <option value="solid">L / k</option>
                  <option value="film">1 / h</option>
                  <option value="direct_r">R</option>
                </select>

                {layer.kind === 'solid' && (
                  <>
                    <label className="text-[10.5px] opacity-70">L:</label>
                    <input
                      type="number"
                      step={0.005}
                      value={layer.thickness}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (!Number.isNaN(v))
                          setLayers((prev) =>
                            prev.map((l) => (l.id === layer.id ? { ...l, thickness: v } : l))
                          );
                      }}
                      className={`${inp} w-18`}
                    />
                    <label className="text-[10.5px] opacity-70">k:</label>
                    <input
                      type="number"
                      step={0.01}
                      value={layer.conductivityOrH}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (!Number.isNaN(v))
                          setLayers((prev) =>
                            prev.map((l) => (l.id === layer.id ? { ...l, conductivityOrH: v } : l))
                          );
                      }}
                      className={`${inp} w-18`}
                    />
                  </>
                )}
                {layer.kind === 'film' && (
                  <>
                    <label className="text-[10.5px] opacity-70">h:</label>
                    <input
                      type="number"
                      step={0.5}
                      value={layer.conductivityOrH}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (!Number.isNaN(v))
                          setLayers((prev) =>
                            prev.map((l) => (l.id === layer.id ? { ...l, conductivityOrH: v } : l))
                          );
                      }}
                      className={`${inp} w-20`}
                    />
                  </>
                )}
                {layer.kind === 'direct_r' && (
                  <>
                    <label className="text-[10.5px] opacity-70">R:</label>
                    <input
                      type="number"
                      step={0.01}
                      value={layer.directR}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (!Number.isNaN(v))
                          setLayers((prev) =>
                            prev.map((l) => (l.id === layer.id ? { ...l, directR: v } : l))
                          );
                      }}
                      className={`${inp} w-20`}
                    />
                  </>
                )}

                <span className="ml-auto font-mono-num text-[11px] font-bold text-[#006B4E] dark:text-emerald-400">
                  R={uResult.layerRs[idx]?.toFixed(3)}
                </span>
                <button
                  type="button"
                  onClick={() => setLayers((prev) => prev.filter((l) => l.id !== layer.id))}
                  className="rounded p-1 opacity-60 hover:text-rose-500 hover:opacity-100"
                  aria-label="Remove layer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="studio-tray mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border-l-2 border-l-[#0f4c3a] p-3 dark:border-l-[#34d399]">
            <div className="flex flex-wrap gap-5 font-mono-num text-xs">
              <div>
                <div className="text-[10px] opacity-65">R_total ({rUnit})</div>
                <div className="text-sm font-bold">{uResult.totalR.toFixed(4)}</div>
              </div>
              <div>
                <div className="text-[10px] opacity-65">U = 1 / R_T ({uUnit})</div>
                <div className="text-sm font-bold text-[#0f4c3a] dark:text-[#6ee7b7]">
                  {uResult.uFactor.toFixed(3)}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCondU(Number(uResult.uFactor.toFixed(3)))}
              className="inline-flex items-center gap-1 rounded-lg border border-[#0f4c3a]/30 bg-[#edf4f0] px-2.5 py-1.5 text-xs font-semibold text-[#0f4c3a] transition-colors hover:bg-[#dfece5] dark:border-[#2e9e79]/40 dark:bg-[#1d2b25] dark:text-[#6ee7b7]"
            >
              <span>{isTh ? 'ส่งค่า U ไปช่อง CLTD' : 'Use U in CLTD'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>

        {/* CARD 2: Conduction (CLTD_cor) */}
        <section className={`p-4 sm:p-5 ${cardBg}`}>
          <div className="mb-3.5 flex items-center justify-between gap-2 border-b border-[#ece7dc] pb-2.5 dark:border-[#252d29]">
            <div className="flex items-center gap-2">
              <span className="rounded bg-[#f2eee6] px-1.5 py-0.5 font-mono-num text-[10.5px] font-bold text-[#c2591a] dark:bg-[#2a211c] dark:text-[#e58344]">
                02
              </span>
              <h3 className="text-sm font-bold">
                {isTh ? 'การนำความร้อนผนัง/หลังคา/กระจก (CLTD_cor)' : 'Exterior Conduction (CLTD_cor)'}
              </h3>
            </div>
            <div
              className={`inline-flex rounded-lg border p-0.5 text-[11px] font-semibold ${
                darkChrome ? 'border-[#28302c] bg-[#101312]' : 'border-[#e3ded2] bg-[#f4f1ea]'
              }`}
            >
              <button
                type="button"
                onClick={() => setSurfaceType('opaque')}
                className={`rounded-md px-2 py-0.5 ${
                  surfaceType === 'opaque'
                    ? 'bg-[#0f4c3a] text-[#fcfbf8] dark:bg-[#2e9e79] dark:text-[#0c1411]'
                    : 'opacity-70'
                }`}
              >
                {isTh ? 'ผนัง/หลังคาทึบ' : 'Wall / Roof'}
              </button>
              <button
                type="button"
                onClick={() => setSurfaceType('glass')}
                className={`rounded-md px-2 py-0.5 ${
                  surfaceType === 'glass'
                    ? 'bg-[#0f4c3a] text-[#fcfbf8] dark:bg-[#2e9e79] dark:text-[#0c1411]'
                    : 'opacity-70'
                }`}
              >
                {isTh ? 'กระจก' : 'Glass'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="flex items-center justify-between gap-1">
              <span>U ({uUnit})</span>
              <input type="number" step={0.01} value={condU} onChange={numChange(setCondU)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>Net Area ({areaUnit})</span>
              <input type="number" step={1} value={condArea} onChange={numChange(setCondArea)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>Table CLTD</span>
              <input type="number" step={0.5} value={cltdTable} onChange={numChange(setCltdTable)} className={inp} />
            </div>
            {surfaceType === 'opaque' && (
              <>
                <div className="flex items-center justify-between gap-1">
                  <span>LM (Lat/Month)</span>
                  <input type="number" step={0.1} value={cltdLm} onChange={numChange(setCltdLm)} className={inp} />
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span>Color k (0.5/0.65/1)</span>
                  <input type="number" step={0.05} value={colorK} onChange={numChange(setColorK)} className={inp} />
                </div>
              </>
            )}
            <div className="flex items-center justify-between gap-1">
              <span>Room t_R ({tempUnit})</span>
              <input type="number" step={0.5} value={tRoom} onChange={numChange(setTRoom)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>Out Max t_o ({tempUnit})</span>
              <input type="number" step={0.5} value={tOutMax} onChange={numChange(setTOutMax)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>Daily Range DR</span>
              <input type="number" step={0.5} value={dailyRange} onChange={numChange(setDailyRange)} className={inp} />
            </div>
            <div className="col-span-2 flex items-center justify-between gap-1 border-t border-slate-200/60 pt-2 dark:border-slate-800">
              <span>{isTh ? 'บวก Q นำความร้อนส่วนอื่น (กระจก/หลังคา/ผนังกั้น)' : 'Additional conduction loads (glass/roof/partition)'}</span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  step={50}
                  value={extraConduction}
                  onChange={numChange(setExtraConduction)}
                  className={inp}
                />
                <span className="text-[11px] opacity-70">{powerUnit}</span>
              </div>
            </div>
          </div>

          <div className="studio-tray mt-3.5 grid grid-cols-3 gap-2 rounded-lg border-l-2 border-l-[#c2591a] p-3 font-mono-num text-xs">
            <div>
              <div className="text-[10px] opacity-65">t_m = t_o - DR/2</div>
              <div className="text-sm font-bold">
                {cltdResult.meanOutdoorTemp.toFixed(1)} {tempUnit}
              </div>
            </div>
            <div>
              <div className="text-[10px] opacity-65">CLTD_cor</div>
              <div className="text-sm font-bold text-[#c2591a] dark:text-[#e58344]">
                {cltdResult.cltdCorrected.toFixed(2)} {isSI ? 'K' : '°F'}
              </div>
            </div>
            <div>
              <div className="text-[10px] opacity-65">Q = U·A·CLTD_c</div>
              <div className="text-sm font-bold text-[#0f4c3a] dark:text-[#6ee7b7]">
                {Math.round(cltdResult.load).toLocaleString()} {powerUnit}
              </div>
            </div>
          </div>
        </section>

        {/* CARD 3: Solar Gain & External Overhang Shading (SLF) */}
        <section className={`p-4 sm:p-5 ${cardBg}`}>
          <div className="mb-3.5 flex items-center gap-2 border-b border-[#ece7dc] pb-2.5 dark:border-[#252d29]">
            <span className="rounded bg-[#f2eee6] px-1.5 py-0.5 font-mono-num text-[10.5px] font-bold text-[#c2591a] dark:bg-[#2a211c] dark:text-[#e58344]">
              03
            </span>
            <h3 className="text-sm font-bold">
              {isTh ? 'รังสีอาทิตย์ผ่านกระจก & กันสาดบังแดด (SLF)' : 'Solar Through Glass & Overhang Shading (SLF)'}
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="flex items-center justify-between gap-1">
              <span>{isTh ? 'กว้าง W' : 'Width'} ({isSI ? 'm' : 'ft'})</span>
              <input type="number" step={0.1} value={winWidth} onChange={numChange(setWinWidth)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>{isTh ? 'สูง H' : 'Height'} ({isSI ? 'm' : 'ft'})</span>
              <input type="number" step={0.1} value={winHeight} onChange={numChange(setWinHeight)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>{isTh ? 'จำนวนบาน' : 'Count'}</span>
              <input type="number" min={1} step={1} value={winCount} onChange={numChange(setWinCount)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>{isTh ? 'ยื่นกันสาด P (0=ไม่มี)' : 'Overhang P'}</span>
              <input type="number" min={0} step={0.1} value={overhangDepth} onChange={numChange(setOverhangDepth)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>{isTh ? 'ระยะห่างบน d' : 'Top gap d'}</span>
              <input type="number" min={0} step={0.1} value={overhangGap} onChange={numChange(setOverhangGap)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>SLF</span>
              <input type="number" min={0} step={0.05} value={slf} onChange={numChange(setSlf)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>SC (Shading Coeff)</span>
              <input type="number" min={0} step={0.01} value={sc} onChange={numChange(setSc)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>CLF</span>
              <input type="number" min={0} step={0.01} value={solarClf} onChange={numChange(setSolarClf)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>SHGF ({isTh ? 'โดนแดด' : 'Sunlit'})</span>
              <input type="number" step={10} value={shgfSun} onChange={numChange(setShgfSun)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>SHGF ({isTh ? 'ร่ม/ทิศ N' : 'Shaded/N'})</span>
              <input type="number" step={10} value={shgfShade} onChange={numChange(setShgfShade)} className={inp} />
            </div>
          </div>

          <div className="studio-tray mt-3.5 grid grid-cols-3 gap-2 rounded-lg border-l-2 border-l-[#c2591a] p-3 font-mono-num text-xs">
            <div>
              <div className="text-[10px] opacity-65">{isTh ? 'เงาตก / พื้นที่ร่ม' : 'Shadow / Shaded A'}</div>
              <div className="font-bold">
                {solarResult.shadowDrop.toFixed(2)} / {solarResult.shadedArea.toFixed(2)} {areaUnit}
              </div>
            </div>
            <div>
              <div className="text-[10px] opacity-65">{isTh ? 'พื้นที่รับแดด' : 'Sunlit Area'}</div>
              <div className="font-bold">
                {solarResult.sunlitArea.toFixed(2)} {areaUnit}
              </div>
            </div>
            <div>
              <div className="text-[10px] opacity-65">Q_solar</div>
              <div className="text-sm font-bold text-[#c2591a] dark:text-[#e58344]">
                {Math.round(solarResult.qTotal).toLocaleString()} {powerUnit}
              </div>
            </div>
          </div>
        </section>

        {/* CARD 4: Internal, Infiltration, Ventilation & Room/Coil Rollup */}
        <section className={`p-4 sm:p-5 ${cardBg}`}>
          <div className="mb-3.5 flex items-center justify-between gap-2 border-b border-[#ece7dc] pb-2.5 dark:border-[#252d29]">
            <div className="flex items-center gap-2">
              <span className="rounded bg-[#f2eee6] px-1.5 py-0.5 font-mono-num text-[10.5px] font-bold text-[#0f4c3a] dark:bg-[#212b26] dark:text-[#6ee7b7]">
                04
              </span>
              <h3 className="text-sm font-bold">
                {isTh ? 'โหลดภายใน + อากาศรั่วไหล/ระบายอากาศ → สรุปภาระคอยล์' : 'Internal, Infiltration, Ventilation & Rollup'}
              </h3>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="flex items-center justify-between gap-1">
              <span>{isTh ? 'จำนวนคน (N)' : 'People (N)'}</span>
              <input type="number" min={0} value={peopleCount} onChange={numChange(setPeopleCount)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>People CLF</span>
              <input type="number" step={0.05} value={peopleClf} onChange={numChange(setPeopleClf)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>SHG / {isTh ? 'คน' : 'pax'}</span>
              <input type="number" step={5} value={peopleShg} onChange={numChange(setPeopleShg)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>LHG / {isTh ? 'คน' : 'pax'}</span>
              <input type="number" step={5} value={peopleLhg} onChange={numChange(setPeopleLhg)} className={inp} />
            </div>

            <div className="flex items-center justify-between gap-1">
              <span>{isTh ? 'ไฟส่องสว่าง (W รวม)' : 'Lights (Total W)'}</span>
              <input type="number" min={0} step={50} value={lightWatts} onChange={numChange(setLightWatts)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>F_sa (1.0 / 1.25)</span>
              <input type="number" step={0.05} value={lightFsa} onChange={numChange(setLightFsa)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>F_ul / Light CLF</span>
              <div className="flex shrink-0 gap-1">
                <input type="number" step={0.1} value={lightFul} onChange={numChange(setLightFul)} className={inpSm} title="Lighting Use Factor (F_ul)" />
                <input type="number" step={0.1} value={lightClf} onChange={numChange(setLightClf)} className={inpSm} title="Lighting CLF" />
              </div>
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>{isTh ? 'อุปกรณ์ S/L/CLF' : 'Equip S/L/CLF'}</span>
              <div className="flex shrink-0 gap-1">
                <input type="number" step={50} value={equipSens} onChange={numChange(setEquipSens)} className={`w-14 ${inpBase}`} title="Equipment Sensible" />
                <input type="number" step={50} value={equipLat} onChange={numChange(setEquipLat)} className={`w-14 ${inpBase}`} title="Equipment Latent" />
                <input type="number" step={0.1} value={equipClf} onChange={numChange(setEquipClf)} className={`w-12 ${inpBase}`} title="Equipment CLF" />
              </div>
            </div>

            <div className="flex items-center justify-between gap-1">
              <span>{isTh ? 'ปริมาตรห้อง' : 'Volume'} ({isSI ? 'm³' : 'ft³'})</span>
              <input type="number" min={0} step={10} value={roomVol} onChange={numChange(setRoomVol)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>Infiltration ACH</span>
              <input type="number" min={0} step={0.1} value={ach} onChange={numChange(setAch)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>Vent OA ({flowUnit})</span>
              <input type="number" min={0} step={20} value={ventFlow} onChange={numChange(setVentFlow)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>Fan Heat (%)</span>
              <input type="number" min={0} step={1} value={fanPct} onChange={numChange(setFanPct)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>Δt (Out − Room)</span>
              <input type="number" step={0.5} value={deltaT} onChange={numChange(setDeltaT)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>ΔW (Out − Room)</span>
              <input type="number" step={0.0005} value={deltaW} onChange={numChange(setDeltaW)} className={inp} />
            </div>
            <div className="col-span-2 flex items-center justify-between gap-1">
              <span>{isTh ? 'ΔT ลมจ่าย (t_Room − t_Supply) สำหรับหาปริมาณลมจ่าย' : 'Supply ΔT (t_Room − t_Supply) for Supply Flow'}</span>
              <input type="number" step={0.5} value={supplyDeltaT} onChange={numChange(setSupplyDeltaT)} className={inp} />
            </div>
          </div>

          {/* Summary Table */}
          <div className="studio-tray mt-3.5 rounded-lg border-l-2 border-l-[#0f4c3a] p-3 font-mono-num text-xs dark:border-l-[#34d399]">
            <div className="grid grid-cols-2 gap-x-4 gap-y-1">
              <div className="flex justify-between">
                <span className="opacity-70">Room Sensible (RSCL)</span>
                <b>{Math.round(rollup.roomSensible).toLocaleString()} {powerUnit}</b>
              </div>
              <div className="flex justify-between">
                <span className="opacity-70">Room Latent (RLCL)</span>
                <b>{Math.round(rollup.roomLatent).toLocaleString()} {powerUnit}</b>
              </div>
              <div className="flex justify-between">
                <span className="opacity-70">Infiltration Flow</span>
                <b>{rollup.infiltrationFlow.toFixed(1)} {flowUnit}</b>
              </div>
              <div className="flex justify-between">
                <span className="opacity-70">Vent OA (S / L)</span>
                <b>{Math.round(rollup.ventSensible).toLocaleString()} / {Math.round(rollup.ventLatent).toLocaleString()}</b>
              </div>
              <div className="flex justify-between">
                <span className="opacity-70">Coil Sensible (CSCL)</span>
                <b>{Math.round(rollup.coilSensible).toLocaleString()} {powerUnit}</b>
              </div>
              <div className="flex justify-between">
                <span className="opacity-70">Coil Latent (CLCL)</span>
                <b>{Math.round(rollup.coilLatent).toLocaleString()} {powerUnit}</b>
              </div>
              <div className="col-span-2 mt-1 flex flex-wrap items-center justify-between gap-2 border-t border-[#e3ded2] pt-2 text-sm dark:border-[#2a332e]">
                <span className="font-bold text-[#0f4c3a] dark:text-[#6ee7b7]">
                  CTCL: {Math.round(rollup.coilTotal).toLocaleString()} {powerUnit} ({rollup.tons.toFixed(2)} TR)
                </span>
                <span className="text-xs font-semibold">
                  RSHR {rollup.rshr.toFixed(2)} • CSHR {rollup.cshr.toFixed(2)} • Supply {Math.round(rollup.requiredSupplyFlow).toLocaleString()} {flowUnit}
                </span>
              </div>
            </div>

            {peopleCount > 0 && (
              <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-sky-500/10 px-2 py-1 text-[11px] text-sky-900 dark:text-sky-200">
                <Plane className="h-3.5 w-3.5 shrink-0" />
                <span>
                  14 CFR 25.831 Aircraft Min OA ({peopleCount} pax × 0.55 lb/min):{' '}
                  <b>{rollup.aircraftMinOaLbMin.toFixed(1)} lb/min</b> (<b>{rollup.aircraftMinOaKgS.toFixed(3)} kg/s</b>)
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() =>
                onSendToPsychroDesign({
                  rscl: Math.round(rollup.roomSensible),
                  rlcl: Math.round(rollup.roomLatent),
                  ventFlow: Math.round(ventFlow),
                  supplyDeltaT,
                })
              }
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#006B4E] px-3 py-2 font-sans text-xs font-semibold text-white shadow-xs hover:bg-[#00553E]"
            >
              <span>
                {isTh
                  ? 'ส่ง RSCL, RLCL & OA ไปออกแบบต่อบนแผนภูมิไซโครเมตริก'
                  : 'Send RSCL, RLCL & OA to Psychrometric Design'}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
