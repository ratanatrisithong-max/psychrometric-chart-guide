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
import { Frac, Sub } from './MathExpr';
import { NumInput } from './NumInput';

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

const COOLING_STORAGE_KEY = 'psychro_cooling_v2';

export interface ConductionSurfaceItem {
  id: string;
  name: string;
  surfaceType: 'opaque' | 'glass';
  u: number;
  area: number;
  cltdTable: number;
  lm: number;
  colorK: number;
  /** When true, cltdTable is treated directly as already-corrected CLTD_cor (skips LM/k/t_R/t_m) */
  directCltdCor?: boolean;
}

interface SavedCoolingSnapshot {
  layers: WallLayer[];
  surfaces: ConductionSurfaceItem[];
  activeSurfaceId: string;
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

function makeDefaultSurfaces(isSI: boolean): ConductionSurfaceItem[] {
  return [
    {
      id: 'wall-1',
      name: 'ผนัง/หลังคา #1',
      surfaceType: 'opaque',
      u: isSI ? 3.03 : 0.53,
      area: 24,
      cltdTable: 15,
      lm: -0.5,
      colorK: 1.0,
    },
    {
      id: 'glass-1',
      name: 'กระจก #1',
      surfaceType: 'glass',
      u: isSI ? 5.9 : 1.04,
      area: 0,
      cltdTable: 8,
      lm: 0,
      colorK: 1.0,
    },
  ];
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

  // --- 2. Multi-Surface Conduction (CLTDc) — Stores Wall, Roof & Glass simultaneously & sums all! ---
  const [surfaces, setSurfaces] = useState<ConductionSurfaceItem[]>(() =>
    saved.surfaces && saved.surfaces.length > 0 ? saved.surfaces : makeDefaultSurfaces(isSI)
  );
  const [activeSurfaceId, setActiveSurfaceId] = useState<string>(() =>
    saved.activeSurfaceId && saved.surfaces?.some((s) => s.id === saved.activeSurfaceId)
      ? saved.activeSurfaceId
      : (saved.surfaces?.[0]?.id ?? 'wall-1')
  );
  const [tRoom, setTRoom] = useState<number>(saved.tRoom ?? (isSI ? 25 : 75));
  const [tOutMax, setTOutMax] = useState<number>(saved.tOutMax ?? (isSI ? 35 : 95));
  const [dailyRange, setDailyRange] = useState<number>(saved.dailyRange ?? (isSI ? 8 : 16));

  // Optional manual extra conduction (e.g., interior partition U*A*ΔT)
  const [extraConduction, setExtraConduction] = useState<number>(saved.extraConduction ?? 0);

  const surfaceResults = useMemo(
    () =>
      surfaces.map((surf) => {
        if (surf.directCltdCor) {
          const tm = tOutMax - dailyRange / 2;
          return {
            item: surf,
            res: {
              meanOutdoorTemp: tm,
              cltdCorrected: surf.cltdTable,
              load: surf.u * surf.area * surf.cltdTable,
            },
          };
        }
        return {
          item: surf,
          res: computeCltdConduction({
            unit,
            surfaceType: surf.surfaceType,
            u: surf.u,
            area: surf.area,
            cltdTable: surf.cltdTable,
            lm: surf.lm,
            colorK: surf.colorK,
            roomTemp: tRoom,
            outdoorMaxTemp: tOutMax,
            dailyRange,
          }),
        };
      }),
    [surfaces, unit, tRoom, tOutMax, dailyRange]
  );

  const activeSurfaceEntry =
    surfaceResults.find((e) => e.item.id === activeSurfaceId) ?? surfaceResults[0];
  const activeSurface = activeSurfaceEntry.item;
  const cltdResult = activeSurfaceEntry.res;

  const totalSurfacesConduction = useMemo(
    () => surfaceResults.reduce((sum, e) => sum + Math.max(0, e.res.load), 0),
    [surfaceResults]
  );

  const patchActiveSurface = <K extends keyof ConductionSurfaceItem>(
    key: K,
    val: ConductionSurfaceItem[K]
  ) => {
    setSurfaces((prev) =>
      prev.map((s) => (s.id === activeSurface.id ? { ...s, [key]: val } : s))
    );
  };

  const addSurface = (type: 'opaque' | 'glass') => {
    const countOfType = surfaces.filter((s) => s.surfaceType === type).length + 1;
    const id = `${type}-${Date.now()}`;
    const newItem: ConductionSurfaceItem =
      type === 'opaque'
        ? {
            id,
            name: isTh ? `ผนัง/หลังคา #${countOfType}` : `Wall/Roof #${countOfType}`,
            surfaceType: 'opaque',
            u: isSI ? 3.03 : 0.53,
            area: 0,
            cltdTable: 15,
            lm: 0,
            colorK: 1.0,
          }
        : {
            id,
            name: isTh ? `กระจก #${countOfType}` : `Glass #${countOfType}`,
            surfaceType: 'glass',
            u: isSI ? 5.9 : 1.04,
            area: 0,
            cltdTable: 8,
            lm: 0,
            colorK: 1.0,
          };
    setSurfaces((prev) => [...prev, newItem]);
    setActiveSurfaceId(id);
  };

  const removeSurface = (id: string) => {
    if (surfaces.length <= 1) return;
    setSurfaces((prev) => {
      const next = prev.filter((s) => s.id !== id);
      if (activeSurfaceId === id && next[0]) {
        setActiveSurfaceId(next[0].id);
      }
      return next;
    });
  };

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
      surfaces,
      activeSurfaceId,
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
    surfaces,
    activeSurfaceId,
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
    const defs = makeDefaultSurfaces(isSI);
    setSurfaces(defs);
    setActiveSurfaceId(defs[0].id);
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

  // Apply 1-click values transferred from Reference Tables tab (routes cleanly to matching Wall vs Glass surface without overwriting the other!)
  useEffect(() => {
    if (!tableTransfer) return;
    if (
      tableTransfer.surfaceType !== undefined ||
      tableTransfer.condU !== undefined ||
      tableTransfer.cltdTable !== undefined ||
      tableTransfer.cltdLm !== undefined
    ) {
      const targetType: 'opaque' | 'glass' =
        tableTransfer.surfaceType ??
        (tableTransfer.cltdLm !== undefined ? 'opaque' : activeSurface.surfaceType);

      const currentIsMatch = surfaces.find(
        (s) => s.id === activeSurfaceId && s.surfaceType === targetType
      );
      const match = currentIsMatch ?? surfaces.find((s) => s.surfaceType === targetType);

      if (match) {
        setActiveSurfaceId(match.id);
        setSurfaces((prev) =>
          prev.map((s) =>
            s.id === match.id
              ? {
                  ...s,
                  ...(tableTransfer.condU !== undefined ? { u: tableTransfer.condU } : {}),
                  ...(tableTransfer.cltdTable !== undefined
                    ? { cltdTable: tableTransfer.cltdTable, directCltdCor: false }
                    : {}),
                  ...(tableTransfer.cltdLm !== undefined ? { lm: tableTransfer.cltdLm, directCltdCor: false } : {}),
                }
              : s
          )
        );
      } else {
        const newId = `${targetType}-${Date.now()}`;
        setActiveSurfaceId(newId);
        setSurfaces((prev) => [
          ...prev,
          {
            id: newId,
            name: targetType === 'glass' ? 'กระจก #1' : 'ผนัง/หลังคา #1',
            surfaceType: targetType,
            u: tableTransfer.condU ?? (targetType === 'glass' ? 5.9 : 3.03),
            area: targetType === 'glass' ? 6 : 24,
            cltdTable: tableTransfer.cltdTable ?? (targetType === 'glass' ? 8 : 15),
            lm: tableTransfer.cltdLm ?? 0,
            colorK: 1.0,
          },
        ]);
      }
    }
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tableTransfer]);

  const rollup = useMemo(
    () =>
      computeRoomCoilRollup({
        unit,
        conductionSensible: totalSurfacesConduction + extraConduction,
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
      totalSurfacesConduction,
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
            <div className="studio-tray space-y-1 rounded-lg p-3">
              <div className="mb-1 font-sans text-xs font-bold text-[#0f4c3a] dark:text-[#6ee7b7]">
                01. <Sub base="R" sub="total" /> &amp; U-Factor
              </div>
              <div>
                <Sub base="R" sub="T" /> = {uResult.layerRs.map((r) => r.toFixed(3)).join(' + ')} = <b>{uResult.totalR.toFixed(4)} {rUnit}</b>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <span>U =</span>
                <Frac num="1" den={<Sub base="R" sub="T" />} />
                <span>=</span>
                <Frac num="1" den={uResult.totalR.toFixed(4)} />
                <span>= <b>{uResult.uFactor.toFixed(3)} {uUnit}</b></span>
              </div>
            </div>

            <div className="studio-tray space-y-1 rounded-lg p-3">
              <div className="mb-1 font-sans text-xs font-bold text-[#c2591a] dark:text-[#e58344]">
                02. Conduction ({surfaceResults.length} {isTh ? 'พื้นผิวรวมกัน' : 'Surfaces Combined'})
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <Sub base="t" sub="m" />
                <span>=</span>
                <Sub base="t" sub="o" />
                <span>−</span>
                <Frac num="DR" den="2" />
                <span>= {tOutMax} −</span>
                <Frac num={dailyRange} den="2" />
                <span>= <b>{cltdResult.meanOutdoorTemp.toFixed(1)} {tempUnit}</b></span>
              </div>
              {surfaceResults
                .filter((e) => e.item.area > 0)
                .map(({ item, res }) => (
                  <div key={item.id}>
                    <b>{item.name}</b>:{' '}
                    {item.directCltdCor ? (
                      <>
                        <Sub base="CLTD" sub="cor" /> ({isTh ? 'กรอกตรง' : 'direct'}) = <b>{res.cltdCorrected.toFixed(2)}</b> → Q = {item.u}×{item.area}×{res.cltdCorrected.toFixed(2)} = <b>{Math.round(res.load).toLocaleString()} {powerUnit}</b>
                      </>
                    ) : (
                      <>
                        <Sub base="CLTD" sub="cor" /> = {item.surfaceType === 'opaque' ? `(${item.cltdTable}+(${item.lm}))×${item.colorK}` : `${item.cltdTable}`} + ({isSI ? '25.5' : '78'}−{tRoom}) + ({res.meanOutdoorTemp.toFixed(1)}−{isSI ? '29.4' : '85'}) = <b>{res.cltdCorrected.toFixed(2)}</b> → Q = {item.u}×{item.area}×{res.cltdCorrected.toFixed(2)} = <b>{Math.round(res.load).toLocaleString()} {powerUnit}</b>
                      </>
                    )}
                  </div>
                ))}
              <div className="mt-1 border-t border-[#e3ded2] pt-1 dark:border-[#2a332e]">
                <Sub base="ΣQ" sub="cond" /> = <b>{Math.round(totalSurfacesConduction + extraConduction).toLocaleString()} {powerUnit}</b>
                {extraConduction > 0 && ` (รวม extra ${extraConduction.toLocaleString()})`}
              </div>
            </div>

            <div className="studio-tray space-y-1 rounded-lg p-3">
              <div className="mb-1 font-sans text-xs font-bold text-[#c2591a] dark:text-[#e58344]">
                03. Solar Gain &amp; Overhang Shading
              </div>
              <div>
                Shadow S = P × SLF = {overhangDepth} × {slf} = <b>{solarResult.shadowDrop.toFixed(2)}</b> | Sunlit A = <b>{solarResult.sunlitArea.toFixed(2)} {areaUnit}</b>, Shaded A = <b>{solarResult.shadedArea.toFixed(2)} {areaUnit}</b>
              </div>
              <div>
                <Sub base="Q" sub="sun" /> = {solarResult.sunlitArea.toFixed(2)} × {sc} × {shgfSun} × {solarClf} = <b>{Math.round(solarResult.qSunlit).toLocaleString()} {powerUnit}</b>
              </div>
              <div>
                <Sub base="Q" sub="shade" /> = {solarResult.shadedArea.toFixed(2)} × {sc} × {shgfShade} × {solarClf} = <b>{Math.round(solarResult.qShaded).toLocaleString()} {powerUnit}</b> → <Sub base="Q" sub="solar" /> = <b>{Math.round(solarResult.qTotal).toLocaleString()} {powerUnit}</b>
              </div>
            </div>

            <div className="studio-tray space-y-1 rounded-lg p-3">
              <div className="mb-1 font-sans text-xs font-bold text-[#0f4c3a] dark:text-[#6ee7b7]">
                04. Internal, Ventilation &amp; Coil Rollup
              </div>
              <div>
                People: <Sub base="Q" sub="s" /> = {peopleCount}×{peopleShg}×{peopleClf} = <b>{Math.round(rollup.peopleSensible).toLocaleString()}</b> | <Sub base="Q" sub="l" /> = {peopleCount}×{peopleLhg} = <b>{Math.round(rollup.peopleLatent).toLocaleString()} {powerUnit}</b>
              </div>
              <div>
                Lights = {isSI ? '' : '3.41×'}{lightWatts}×{lightFul}×{lightFsa}×{lightClf} = <b>{Math.round(rollup.lightingSensible).toLocaleString()}</b> | Equip S/L = <b>{Math.round(rollup.equipSensible).toLocaleString()}/{Math.round(rollup.equipLatent).toLocaleString()}</b>
              </div>
              <div>
                Vent OA: <Sub base="Q" sub="s" /> = {isSI ? '1.23' : '1.10'}×{ventFlow}×{deltaT} = <b>{Math.round(rollup.ventSensible).toLocaleString()}</b> | <Sub base="Q" sub="l" /> = {isSI ? '3010' : '4840'}×{ventFlow}×{deltaW} = <b>{Math.round(rollup.ventLatent).toLocaleString()} {powerUnit}</b>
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
                {isTh ? (
                  <>ค่าความต้านทานความร้อนรวม (<Sub base="R" sub="T" />) &amp; U-Factor</>
                ) : (
                  <>Multi-Layer <Sub base="R" sub="T" /> &amp; U-Factor</>
                )}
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
                    <NumInput
                      step={0.005}
                      minVal={0}
                      value={layer.thickness}
                      onValueChange={(v) =>
                        setLayers((prev) =>
                          prev.map((l) => (l.id === layer.id ? { ...l, thickness: v } : l))
                        )
                      }
                      className={`${inp} w-18`}
                    />
                    <label className="text-[10.5px] opacity-70">k:</label>
                    <NumInput
                      step={0.01}
                      minVal={0}
                      value={layer.conductivityOrH}
                      onValueChange={(v) =>
                        setLayers((prev) =>
                          prev.map((l) => (l.id === layer.id ? { ...l, conductivityOrH: v } : l))
                        )
                      }
                      className={`${inp} w-18`}
                    />
                  </>
                )}
                {layer.kind === 'film' && (
                  <>
                    <label className="text-[10.5px] opacity-70">h:</label>
                    <NumInput
                      step={0.5}
                      minVal={0}
                      value={layer.conductivityOrH}
                      onValueChange={(v) =>
                        setLayers((prev) =>
                          prev.map((l) => (l.id === layer.id ? { ...l, conductivityOrH: v } : l))
                        )
                      }
                      className={`${inp} w-20`}
                    />
                  </>
                )}
                {layer.kind === 'direct_r' && (
                  <>
                    <label className="text-[10.5px] opacity-70">R:</label>
                    <NumInput
                      step={0.01}
                      minVal={0}
                      value={layer.directR}
                      onValueChange={(v) =>
                        setLayers((prev) =>
                          prev.map((l) => (l.id === layer.id ? { ...l, directR: v } : l))
                        )
                      }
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
                <div className="text-[10px] opacity-65"><Sub base="R" sub="total" /> ({rUnit})</div>
                <div className="text-sm font-bold">{uResult.totalR.toFixed(4)}</div>
              </div>
              <div>
                <div className="flex items-center gap-1 text-[10px] opacity-65">
                  <span>U =</span>
                  <Frac num="1" den={<Sub base="R" sub="T" />} />
                  <span>({uUnit})</span>
                </div>
                <div className="text-sm font-bold text-[#0f4c3a] dark:text-[#6ee7b7]">
                  {uResult.uFactor.toFixed(3)}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => patchActiveSurface('u', Number(uResult.uFactor.toFixed(3)))}
              className="inline-flex items-center gap-1 rounded-lg border border-[#0f4c3a]/30 bg-[#edf4f0] px-2.5 py-1.5 text-xs font-semibold text-[#0f4c3a] transition-colors hover:bg-[#dfece5] dark:border-[#2e9e79]/40 dark:bg-[#1d2b25] dark:text-[#6ee7b7]"
            >
              <span>{isTh ? `ส่งค่า U ไปยัง "${activeSurface.name}"` : `Use U in "${activeSurface.name}"`}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>

        {/* CARD 2: Multi-Surface Conduction (CLTD_cor — Wall, Roof & Glass Stored Separately & Summed!) */}
        <section className={`p-4 sm:p-5 ${cardBg}`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#ece7dc] pb-2.5 dark:border-[#252d29]">
            <div className="flex items-center gap-2">
              <span className="rounded bg-[#f2eee6] px-1.5 py-0.5 font-mono-num text-[10.5px] font-bold text-[#c2591a] dark:bg-[#2a211c] dark:text-[#e58344]">
                02
              </span>
              <h3 className="text-sm font-bold">
                {isTh ? (
                  <>การนำความร้อนผนัง/หลังคา/กระจก (<Sub base="CLTD" sub="cor" />)</>
                ) : (
                  <>Exterior Conduction (<Sub base="CLTD" sub="cor" />)</>
                )}
              </h3>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => addSurface('opaque')}
                className="inline-flex items-center gap-1 rounded-md border border-[#0f4c3a]/30 bg-[#edf4f0] px-2 py-0.5 text-[11px] font-semibold text-[#0f4c3a] hover:bg-[#dfece5] dark:border-[#2e9e79]/40 dark:bg-[#192822] dark:text-[#6ee7b7]"
              >
                <Plus className="h-3 w-3" />
                <span>{isTh ? 'เพิ่มผนัง/หลังคา' : 'Add Wall'}</span>
              </button>
              <button
                type="button"
                onClick={() => addSurface('glass')}
                className="inline-flex items-center gap-1 rounded-md border border-[#c2591a]/30 bg-[#f8ede5] px-2 py-0.5 text-[11px] font-semibold text-[#c2591a] hover:bg-[#f1ded0] dark:border-[#e58344]/40 dark:bg-[#2a211c] dark:text-[#e58344]"
              >
                <Plus className="h-3 w-3" />
                <span>{isTh ? 'เพิ่มกระจก' : 'Add Glass'}</span>
              </button>
            </div>
          </div>

          {/* Multi-Surface Selector Pills (Each surface stores its own U, A, CLTD, LM, k & auto-sums!) */}
          <div className="mb-3 flex flex-wrap gap-1.5">
            {surfaceResults.map(({ item, res }) => {
              const isSelected = item.id === activeSurface.id;
              return (
                <div
                  key={item.id}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors ${
                    isSelected
                      ? 'border-[#0f4c3a] bg-[#0f4c3a] text-[#fcfbf8] dark:border-[#2e9e79] dark:bg-[#2e9e79] dark:text-[#0c1411]'
                      : 'border-[#ddd7c8] bg-[#f7f4ed] text-[#44403c] hover:bg-[#efeae0] dark:border-[#2b342f] dark:bg-[#161a18] dark:text-[#d5ded9]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveSurfaceId(item.id)}
                    className="inline-flex items-center gap-1.5"
                  >
                    <span>{item.name}</span>
                    <span
                      className={`rounded px-1 py-0.2 font-mono-num text-[10px] ${
                        isSelected
                          ? 'bg-white/20 text-white dark:bg-black/20 dark:text-[#0c1411]'
                          : 'bg-[#e8e2d5] text-[#0f4c3a] dark:bg-[#252d29] dark:text-[#6ee7b7]'
                      }`}
                    >
                      {Math.round(Math.max(0, res.load)).toLocaleString()} {powerUnit}
                    </span>
                  </button>
                  {surfaces.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeSurface(item.id)}
                      className="ml-0.5 rounded p-0.5 opacity-60 hover:opacity-100"
                      aria-label={`Remove ${item.name}`}
                      title={isTh ? 'ลบพื้นผิวนี้' : 'Remove surface'}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Shared Outdoor & Room Design Temps (apply to all surfaces automatically!) */}
          <div className="mb-2.5 grid grid-cols-3 gap-2 rounded-lg border border-[#e3ded2] bg-[#f7f4ed] px-2.5 py-2 text-[11px] dark:border-[#262e2a] dark:bg-[#131715]">
            <div className="flex items-center justify-between gap-1">
              <span className="opacity-75"><Sub base="t" sub="R" /> ({tempUnit})</span>
              <NumInput step={0.5} value={tRoom} onValueChange={setTRoom} className={`w-16 ${inpBase}`} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="opacity-75"><Sub base="t" sub="o" /> ({tempUnit})</span>
              <NumInput step={0.5} value={tOutMax} onValueChange={setTOutMax} className={`w-16 ${inpBase}`} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="opacity-75">DR</span>
              <NumInput step={0.5} minVal={0} value={dailyRange} onValueChange={setDailyRange} className={`w-14 ${inpBase}`} />
            </div>
          </div>

          {/* Active Surface Editor */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="col-span-2 flex flex-wrap items-center justify-between gap-2">
              <input
                type="text"
                value={activeSurface.name}
                onChange={(e) => patchActiveSurface('name', e.target.value)}
                className="studio-input flex-1 rounded-md px-2 py-1 text-xs font-semibold outline-none"
                placeholder={isTh ? 'ชื่อพื้นผิว เช่น ผนังทิศตะวันตก' : 'Surface name'}
              />
              <div
                className={`inline-flex rounded-lg border p-0.5 text-[11px] font-semibold ${
                  darkChrome ? 'border-[#28302c] bg-[#101312]' : 'border-[#e3ded2] bg-[#f4f1ea]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => patchActiveSurface('surfaceType', 'opaque')}
                  className={`rounded-md px-2 py-0.5 ${
                    activeSurface.surfaceType === 'opaque'
                      ? 'bg-[#0f4c3a] text-[#fcfbf8] dark:bg-[#2e9e79] dark:text-[#0c1411]'
                      : 'opacity-70'
                  }`}
                >
                  {isTh ? 'ผนัง/หลังคาทึบ' : 'Wall / Roof'}
                </button>
                <button
                  type="button"
                  onClick={() => patchActiveSurface('surfaceType', 'glass')}
                  className={`rounded-md px-2 py-0.5 ${
                    activeSurface.surfaceType === 'glass'
                      ? 'bg-[#0f4c3a] text-[#fcfbf8] dark:bg-[#2e9e79] dark:text-[#0c1411]'
                      : 'opacity-70'
                  }`}
                >
                  {isTh ? 'กระจก' : 'Glass'}
                </button>
              </div>
            </div>

            <div className="col-span-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] opacity-75">
                {isTh ? 'โหมดค่า CLTD:' : 'CLTD Input Mode:'}
              </span>
              <div
                className={`inline-flex rounded-lg border p-0.5 text-[11px] font-semibold ${
                  darkChrome ? 'border-[#28302c] bg-[#101312]' : 'border-[#e3ded2] bg-[#f4f1ea]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => patchActiveSurface('directCltdCor', false)}
                  className={`rounded-md px-2 py-0.5 ${
                    !activeSurface.directCltdCor
                      ? 'bg-[#0f4c3a] text-[#fcfbf8] dark:bg-[#2e9e79] dark:text-[#0c1411]'
                      : 'opacity-70'
                  }`}
                >
                  {isTh ? 'ปรับแก้จากตาราง' : 'From Table'}
                </button>
                <button
                  type="button"
                  onClick={() => patchActiveSurface('directCltdCor', true)}
                  className={`rounded-md px-2 py-0.5 ${
                    activeSurface.directCltdCor
                      ? 'bg-[#c2591a] text-[#fcfbf8] dark:bg-[#e58344] dark:text-[#0c1411]'
                      : 'opacity-70'
                  }`}
                >
                  {isTh ? <>กรอก <Sub base="CLTD" sub="cor" /> โดยตรง</> : <>Direct <Sub base="CLTD" sub="cor" /></>}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-1">
              <span>U ({uUnit})</span>
              <NumInput
                key={`${activeSurface.id}-u`}
                step={0.01}
                minVal={0}
                value={activeSurface.u}
                onValueChange={(v) => patchActiveSurface('u', v)}
                className={inp}
              />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>Net Area ({areaUnit})</span>
              <NumInput
                key={`${activeSurface.id}-area`}
                minVal={0}
                step={1}
                value={activeSurface.area}
                onValueChange={(v) => patchActiveSurface('area', v)}
                className={inp}
              />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className={activeSurface.directCltdCor ? 'font-semibold text-[#c2591a] dark:text-[#e58344]' : ''}>
                {activeSurface.directCltdCor ? (
                  <><Sub base="CLTD" sub="cor" /> ({isTh ? 'ตรง' : 'direct'})</>
                ) : (
                  'Table CLTD'
                )}
              </span>
              <NumInput
                key={`${activeSurface.id}-cltd`}
                step={0.5}
                value={activeSurface.cltdTable}
                onValueChange={(v) => patchActiveSurface('cltdTable', v)}
                className={inp}
              />
            </div>
            {activeSurface.surfaceType === 'opaque' && !activeSurface.directCltdCor && (
              <>
                <div className="flex items-center justify-between gap-1">
                  <span>LM (Lat/Month)</span>
                  <NumInput
                    key={`${activeSurface.id}-lm`}
                    step={0.1}
                    value={activeSurface.lm}
                    onValueChange={(v) => patchActiveSurface('lm', v)}
                    className={inp}
                  />
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span>Color k (0.5/0.65/1)</span>
                  <NumInput
                    key={`${activeSurface.id}-k`}
                    step={0.05}
                    minVal={0}
                    value={activeSurface.colorK}
                    onValueChange={(v) => patchActiveSurface('colorK', v)}
                    className={inp}
                  />
                </div>
              </>
            )}
            <div className="col-span-2 flex items-center justify-between gap-1 border-t border-slate-200/60 pt-2 dark:border-slate-800">
              <span>{isTh ? 'บวก Q ส่วนอื่นเพิ่มเติม (เช่น ผนังกั้นภายใน U·A·ΔT)' : 'Extra conduction (e.g. interior partition)'}</span>
              <div className="flex items-center gap-1">
                <NumInput
                  step={50}
                  value={extraConduction}
                  onValueChange={setExtraConduction}
                  className={inp}
                />
                <span className="text-[11px] opacity-70">{powerUnit}</span>
              </div>
            </div>
          </div>

          <div className="studio-tray mt-3 grid grid-cols-2 gap-2 rounded-lg border-l-2 border-l-[#c2591a] p-3 font-mono-num text-xs sm:grid-cols-4">
            <div>
              <div className="flex items-center gap-0.5 text-[10px] opacity-65">
                <Sub base="t" sub="m" />=<Sub base="t" sub="o" />−<Frac num="DR" den="2" />
              </div>
              <div className="text-sm font-bold">
                {cltdResult.meanOutdoorTemp.toFixed(1)} {tempUnit}
              </div>
            </div>
            <div>
              <div className="text-[10px] opacity-65"><Sub base="CLTD" sub="cor" /> ({isTh ? 'นี้' : 'cur'})</div>
              <div className="text-sm font-bold text-[#c2591a] dark:text-[#e58344]">
                {cltdResult.cltdCorrected.toFixed(2)} {isSI ? 'K' : '°F'}
              </div>
            </div>
            <div>
              <div className="text-[10px] opacity-65">Q ({isTh ? 'พื้นผิวนี้' : 'this'})</div>
              <div className="text-sm font-bold">
                {Math.round(Math.max(0, cltdResult.load)).toLocaleString()} {powerUnit}
              </div>
            </div>
            <div>
              <div className="text-[10px] opacity-65">{isTh ? 'ΣQ รวมทุกพื้นผิว' : 'ΣQ All Surfaces'}</div>
              <div className="text-sm font-bold text-[#0f4c3a] dark:text-[#6ee7b7]">
                {Math.round(totalSurfacesConduction + extraConduction).toLocaleString()} {powerUnit}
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
              <NumInput step={0.1} minVal={0} value={winWidth} onValueChange={setWinWidth} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>{isTh ? 'สูง H' : 'Height'} ({isSI ? 'm' : 'ft'})</span>
              <NumInput step={0.1} minVal={0} value={winHeight} onValueChange={setWinHeight} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>{isTh ? 'จำนวนบาน' : 'Count'}</span>
              <NumInput minVal={1} emptyValue={1} step={1} value={winCount} onValueChange={setWinCount} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>{isTh ? 'ยื่นกันสาด P (0=ไม่มี)' : 'Overhang P'}</span>
              <NumInput minVal={0} step={0.1} value={overhangDepth} onValueChange={setOverhangDepth} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>{isTh ? 'ระยะห่างบน d' : 'Top gap d'}</span>
              <NumInput minVal={0} step={0.1} value={overhangGap} onValueChange={setOverhangGap} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>SLF</span>
              <NumInput minVal={0} step={0.05} value={slf} onValueChange={setSlf} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>SC (Shading Coeff)</span>
              <NumInput minVal={0} step={0.01} value={sc} onValueChange={setSc} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>CLF</span>
              <NumInput minVal={0} step={0.01} value={solarClf} onValueChange={setSolarClf} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>SHGF ({isTh ? 'โดนแดด' : 'Sunlit'})</span>
              <NumInput step={10} minVal={0} value={shgfSun} onValueChange={setShgfSun} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>SHGF ({isTh ? 'ร่ม/ทิศ N' : 'Shaded/N'})</span>
              <NumInput step={10} minVal={0} value={shgfShade} onValueChange={setShgfShade} className={inp} />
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
              <div className="text-[10px] opacity-65"><Sub base="Q" sub="solar" /></div>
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
              <NumInput minVal={0} value={peopleCount} onValueChange={setPeopleCount} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>People CLF</span>
              <NumInput step={0.05} minVal={0} value={peopleClf} onValueChange={setPeopleClf} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>SHG / {isTh ? 'คน' : 'pax'}</span>
              <NumInput step={5} minVal={0} value={peopleShg} onValueChange={setPeopleShg} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>LHG / {isTh ? 'คน' : 'pax'}</span>
              <NumInput step={5} minVal={0} value={peopleLhg} onValueChange={setPeopleLhg} className={inp} />
            </div>

            <div className="flex items-center justify-between gap-1">
              <span>{isTh ? 'ไฟส่องสว่าง (W รวม)' : 'Lights (Total W)'}</span>
              <NumInput minVal={0} step={50} value={lightWatts} onValueChange={setLightWatts} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span><Sub base="F" sub="sa" /> (1.0 / 1.25)</span>
              <NumInput step={0.05} minVal={0} value={lightFsa} onValueChange={setLightFsa} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span><Sub base="F" sub="ul" /> / Light CLF</span>
              <div className="flex shrink-0 gap-1">
                <NumInput step={0.1} minVal={0} value={lightFul} onValueChange={setLightFul} className={inpSm} title="Lighting Use Factor" />
                <NumInput step={0.1} minVal={0} value={lightClf} onValueChange={setLightClf} className={inpSm} title="Lighting CLF" />
              </div>
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>{isTh ? 'อุปกรณ์ S/L/CLF' : 'Equip S/L/CLF'}</span>
              <div className="flex shrink-0 gap-1">
                <NumInput step={50} minVal={0} value={equipSens} onValueChange={setEquipSens} className={`w-14 ${inpBase}`} title="Equipment Sensible" />
                <NumInput step={50} minVal={0} value={equipLat} onValueChange={setEquipLat} className={`w-14 ${inpBase}`} title="Equipment Latent" />
                <NumInput step={0.1} minVal={0} value={equipClf} onValueChange={setEquipClf} className={`w-12 ${inpBase}`} title="Equipment CLF" />
              </div>
            </div>

            <div className="flex items-center justify-between gap-1">
              <span>{isTh ? 'ปริมาตรห้อง' : 'Volume'} ({isSI ? 'm³' : 'ft³'})</span>
              <NumInput minVal={0} step={10} value={roomVol} onValueChange={setRoomVol} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>Infiltration ACH</span>
              <NumInput minVal={0} step={0.1} value={ach} onValueChange={setAch} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>Vent OA ({flowUnit})</span>
              <NumInput minVal={0} step={20} value={ventFlow} onValueChange={setVentFlow} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>Fan Heat (%)</span>
              <NumInput minVal={0} step={1} value={fanPct} onValueChange={setFanPct} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>Δt (Out − Room)</span>
              <NumInput step={0.5} value={deltaT} onValueChange={setDeltaT} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>ΔW (Out − Room)</span>
              <NumInput step={0.0005} value={deltaW} onValueChange={setDeltaW} className={inp} />
            </div>
            <div className="col-span-2 flex items-center justify-between gap-1">
              <span>
                {isTh ? (
                  <>ΔT ลมจ่าย (<Sub base="t" sub="Room" /> − <Sub base="t" sub="Supply" />) สำหรับหาปริมาณลมจ่าย</>
                ) : (
                  <>Supply ΔT (<Sub base="t" sub="Room" /> − <Sub base="t" sub="Supply" />) for Supply Flow</>
                )}
              </span>
              <NumInput step={0.5} minVal={0.5} value={supplyDeltaT} onValueChange={setSupplyDeltaT} className={inp} />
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
