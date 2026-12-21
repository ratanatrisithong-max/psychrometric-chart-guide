import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Calculator, ChevronUp, SlidersHorizontal, X } from 'lucide-react';
import { th } from './i18n/th';
import { en } from './i18n/en';
import { Language } from './i18n/types';
import {
  PropKey,
  PsychroState,
  STD_PRESSURE_KPA,
  UnitSystem,
  arePropsIndependent,
  cToF,
  convertStateUnit,
  fToC,
  getPropValue,
  solveFromAnyPair,
  solvePsychroState,
} from './lib/psychrometrics';
import {
  AirflowBasis,
  ProcessMode,
  computeAdiabaticMixing,
  computeCoilSystem,
  computeMixingByFlows,
  computeTwoPointProcess,
  solveRoomLoadDesign,
} from './lib/processes';
import { ChartLayerToggles, ProcessOverlayData } from './lib/chartRenderer';
import { PinnedPoint, decodeStateFromSearch, encodeStateToSearch } from './lib/urlState';
import { exportChartAsPng } from './lib/exportPng';
import { AppWorkspace, FontPreset, TopBar } from './components/TopBar';
import { ChartCanvas } from './components/ChartCanvas';
import { InputPanel } from './components/InputPanel';
import { ProcessPanel } from './components/ProcessPanel';
import { GuideStepList } from './components/GuideStepList';
import { FooterDisclaimer } from './components/FooterDisclaimer';
import { StatesSummaryTable } from './components/StatesSummaryTable';
import { ExamFormulaModal } from './components/ExamFormulaModal';
import { CoolingLoadWorkspace } from './components/CoolingLoadWorkspace';
import { RefrigerationWorkspace } from './components/RefrigerationWorkspace';
import {
  ReferenceTablesWorkspace,
  TableTransferPayload,
} from './components/ReferenceTablesWorkspace';

type SidebarTab = 'state' | 'process' | 'guide';

const PSYCHRO_STORAGE_KEY = 'psychro_main_v1';

interface SavedPsychroSnapshot {
  unit: UnitSystem;
  keys: [PropKey, PropKey];
  val1: number;
  val2: number;
  airflow: number;
  oaFraction: number;
  processMode: ProcessMode;
  airflowBasis: AirflowBasis;
  designRscl: number;
  designRlcl: number;
  designSpecMode: 'by_supply_db' | 'by_airflow';
  designSupplyDb: number;
  designSupplyFlow: number;
  designOaFlow: number;
  designEnableReheat: boolean;
  designCoilLeaveRh: number;
  pinned: Array<{ id: string; label: string; color: string; dbC: number; w: number }>;
}

function loadSavedPsychro(): Partial<SavedPsychroSnapshot> {
  try {
    const raw = window.localStorage.getItem(PSYCHRO_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Partial<SavedPsychroSnapshot>;
  } catch {
    // ignore
  }
  return {};
}

export function App() {
  const rootRef = useRef<HTMLDivElement | null>(null);

  // Decode initial shareable URL params once on mount (URL link takes precedence over localStorage Auto-Save)
  const initialUrl = useMemo(() => decodeStateFromSearch(window.location.search), []);
  const hasUrlState = window.location.search.length > 1;
  const savedMain = useMemo(() => (hasUrlState ? {} : loadSavedPsychro()), [hasUrlState]);

  const initialUnit: UnitSystem = initialUrl.unit ?? savedMain.unit ?? 'IP';

  const [unit, setUnit] = useState<UnitSystem>(initialUnit);
  const [lang, setLang] = useState<Language>(initialUrl.lang ?? 'th');
  const [workspace, setWorkspace] = useState<AppWorkspace>('psychro');
  const [fontPreset, setFontPreset] = useState<FontPreset>(() => {
    try {
      const saved = window.localStorage.getItem('psychro_font_preset');
      if (saved === 'ibm' || saved === 'anuphan' || saved === 'sarabun' || saved === 'prompt' || saved === 'kanit') {
        return saved;
      }
    } catch {
      // ignore storage access issues
    }
    return 'anuphan';
  });
  const [tableTransfer, setTableTransfer] = useState<TableTransferPayload | null>(null);
  const [darkChrome, setDarkChrome] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [tableOpen, setTableOpen] = useState(false);
  const [formulasOpen, setFormulasOpen] = useState(false);
  const [snapToGrid, setSnapToGrid] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activeTab, setActiveTab] = useState<SidebarTab>('state');
  const [copiedLink, setCopiedLink] = useState(false);

  // Barometric pressure (Sea Level locked by default)
  const [pressureKpa, setPressureKpa] = useState<number>(
    initialUrl.pressureKpa ?? STD_PRESSURE_KPA
  );
  const [altitudeUnlocked, setAltitudeUnlocked] = useState<boolean>(
    initialUrl.pressureKpa !== undefined &&
      Math.abs(initialUrl.pressureKpa - STD_PRESSURE_KPA) > 0.05
  );

  // Active state: any 2 independent properties from {DB, WB, RH, W, DP, h, v}
  // activeKeys[0] is the most recently edited property; activeKeys[1] is the second locked property
  const [activeKeys, setActiveKeys] = useState<[PropKey, PropKey]>(
    initialUrl.keys ?? savedMain.keys ?? ['DB', 'RH']
  );
  const [val1, setVal1] = useState<number>(
    initialUrl.val1 ?? savedMain.val1 ?? (initialUnit === 'SI' ? 25 : 75)
  );
  const [val2, setVal2] = useState<number>(initialUrl.val2 ?? savedMain.val2 ?? 50);

  // Pinned points (starts clean & empty unless restored from shared link or local Auto-Save)
  const initialPinned = useMemo<PinnedPoint[]>(() => {
    if (initialUrl.decodedPinned && initialUrl.decodedPinned.length > 0) {
      return initialUrl.decodedPinned;
    }
    if (savedMain.pinned && savedMain.pinned.length > 0) {
      return savedMain.pinned.map((p) => {
        const db = initialUnit === 'IP' ? cToF(p.dbC) : p.dbC;
        return {
          id: p.id,
          label: p.label,
          color: p.color,
          state: solvePsychroState('DB_W', db, p.w, initialUnit, STD_PRESSURE_KPA).state,
        };
      });
    }
    return [];
  }, [initialUrl.decodedPinned, savedMain.pinned, initialUnit]);

  const [pinnedPoints, setPinnedPoints] = useState<PinnedPoint[]>(initialPinned);

  // Process calculator state (auto-resolve R, S, OA IDs from initial pinned points on URL restore)
  const [processMode, setProcessMode] = useState<ProcessMode>(
    initialUrl.processMode ?? savedMain.processMode ?? 'two_point'
  );
  const [airflowBasis, setAirflowBasis] = useState<AirflowBasis>(
    savedMain.airflowBasis ?? 'standard'
  );
  const [airflow, setAirflow] = useState<number>(
    initialUrl.airflow ?? savedMain.airflow ?? (initialUnit === 'SI' ? 1000 : 2000)
  );
  const [oaFraction, setOaFraction] = useState<number>(
    initialUrl.oaFraction ?? savedMain.oaFraction ?? 0.2
  );
  const [mixInputMode, setMixInputMode] = useState<'flows' | 'fraction'>('flows');
  const [mixRaFlow, setMixRaFlow] = useState<number>(initialUnit === 'SI' ? 800 : 1600);
  const [mixOaFlow, setMixOaFlow] = useState<number>(initialUnit === 'SI' ? 200 : 400);

  // Room-Load Reverse Design inputs (02-03 Ch.2-3 & 04-05 Ch.4-5)
  const [designRscl, setDesignRscl] = useState<number>(
    savedMain.designRscl ?? (initialUnit === 'SI' ? 12000 : 40000)
  );
  const [designRlcl, setDesignRlcl] = useState<number>(
    savedMain.designRlcl ?? (initialUnit === 'SI' ? 3000 : 10000)
  );
  const [designSpecMode, setDesignSpecMode] = useState<'by_supply_db' | 'by_airflow'>(
    savedMain.designSpecMode ?? 'by_supply_db'
  );
  const [designSupplyDb, setDesignSupplyDb] = useState<number>(
    savedMain.designSupplyDb ?? (initialUnit === 'SI' ? 14 : 55)
  );
  const [designSupplyFlow, setDesignSupplyFlow] = useState<number>(
    savedMain.designSupplyFlow ?? (initialUnit === 'SI' ? 1000 : 2000)
  );
  const [designOaFlow, setDesignOaFlow] = useState<number>(
    savedMain.designOaFlow ?? (initialUnit === 'SI' ? 200 : 400)
  );
  const [designEnableReheat, setDesignEnableReheat] = useState<boolean>(
    savedMain.designEnableReheat ?? false
  );
  const [designCoilLeaveRh, setDesignCoilLeaveRh] = useState<number>(
    savedMain.designCoilLeaveRh ?? 95
  );

  const [fromId, setFromId] = useState<string>(
    () => initialPinned.find((p) => p.label === 'S')?.id ?? initialPinned[1]?.id ?? ''
  );
  const [toId, setToId] = useState<string>(
    () => initialPinned.find((p) => p.label === 'R')?.id ?? initialPinned[0]?.id ?? ''
  );
  const [roomId, setRoomId] = useState<string>(
    () => initialPinned.find((p) => p.label === 'R')?.id ?? initialPinned[0]?.id ?? '__P__'
  );
  const [supplyId, setSupplyId] = useState<string>(
    () => initialPinned.find((p) => p.label === 'S')?.id ?? initialPinned[1]?.id ?? ''
  );
  const [oaId, setOaId] = useState<string>(
    () => initialPinned.find((p) => p.label === 'OA')?.id ?? ''
  );

  // Layer toggles
  const [layers, setLayers] = useState<ChartLayerToggles>({
    rh: true,
    wb: true,
    h: true,
    v: true,
    secondaryW: false,
    protractor: true,
    dimGrid: false,
  });

  // Step-by-step animated tutorial (Steps 0–8)
  const [guideStep, setGuideStep] = useState<number | null>(initialUrl.step ?? null);
  const [guidePlaying, setGuidePlaying] = useState(false);

  const t = lang === 'th' ? th : en;

  // Sync HTML lang attribute & active font preset (persisted in localStorage)
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    document.documentElement.setAttribute('data-font', fontPreset);
    try {
      window.localStorage.setItem('psychro_font_preset', fontPreset);
    } catch {
      // ignore storage errors
    }
  }, [fontPreset]);

  // Silent Auto-Save for Psychrometry state & pinned points (protects against accidental F5 during exam)
  useEffect(() => {
    const snap: SavedPsychroSnapshot = {
      unit,
      keys: activeKeys,
      val1,
      val2,
      airflow,
      oaFraction,
      processMode,
      airflowBasis,
      designRscl,
      designRlcl,
      designSpecMode,
      designSupplyDb,
      designSupplyFlow,
      designOaFlow,
      designEnableReheat,
      designCoilLeaveRh,
      pinned: pinnedPoints.map((pt) => ({
        id: pt.id,
        label: pt.label,
        color: pt.color,
        dbC: pt.state.dbC,
        w: pt.state.w,
      })),
    };
    try {
      window.localStorage.setItem(PSYCHRO_STORAGE_KEY, JSON.stringify(snap));
    } catch {
      // ignore
    }
  }, [
    unit,
    activeKeys,
    val1,
    val2,
    airflow,
    oaFraction,
    processMode,
    airflowBasis,
    designRscl,
    designRlcl,
    designSpecMode,
    designSupplyDb,
    designSupplyFlow,
    designOaFlow,
    designEnableReheat,
    designCoilLeaveRh,
    pinnedPoints,
  ]);

  // Solve active thermodynamic state from ANY 2 independent properties
  const solveResult = useMemo(
    () => solveFromAnyPair(activeKeys[0], val1, activeKeys[1], val2, unit, pressureKpa),
    [activeKeys, val1, val2, unit, pressureKpa]
  );
  const activeState = solveResult.state;

  // Keep pinned point states updated when barometric pressure changes
  const syncedPinnedPoints = useMemo(
    () =>
      pinnedPoints.map((pt) =>
        Math.abs(pt.state.pressureKpa - pressureKpa) < 1e-4 && pt.state.unit === unit
          ? pt
          : {
              ...pt,
              state: solvePsychroState('DB_W', pt.state.db, pt.state.w, unit, pressureKpa).state,
            }
      ),
    [pinnedPoints, pressureKpa, unit]
  );

  // Ensure selected process IDs always resolve to valid pinned points
  const resolvePoint = useCallback(
    (preferredId: string, fallbackIndex: number): PinnedPoint | null => {
      const exact = syncedPinnedPoints.find((p) => p.id === preferredId);
      if (exact) return exact;
      return syncedPinnedPoints[fallbackIndex] ?? syncedPinnedPoints[0] ?? null;
    },
    [syncedPinnedPoints]
  );

  // Compute process metrics
  const twoPointMetrics = useMemo(() => {
    if (syncedPinnedPoints.length < 2) return null;
    const pFrom = resolvePoint(fromId, 1);
    const pTo = resolvePoint(toId, 0);
    if (!pFrom || !pTo || pFrom.id === pTo.id) return null;
    return computeTwoPointProcess(pFrom.state, pTo.state, airflow, pressureKpa, airflowBasis);
  }, [syncedPinnedPoints, fromId, toId, airflow, pressureKpa, airflowBasis, resolvePoint]);

  const mixingResult = useMemo(() => {
    if (syncedPinnedPoints.length < 2) return null;
    const pRoom = resolvePoint(roomId, 0);
    const pOa = resolvePoint(oaId, 1);
    if (!pRoom || !pOa || pRoom.id === pOa.id) return null;
    if (mixInputMode === 'flows') {
      return computeMixingByFlows(pRoom.state, pOa.state, mixRaFlow, mixOaFlow, airflowBasis);
    }
    return computeAdiabaticMixing(pRoom.state, pOa.state, oaFraction, airflow, airflowBasis);
  }, [
    syncedPinnedPoints,
    roomId,
    oaId,
    mixInputMode,
    mixRaFlow,
    mixOaFlow,
    oaFraction,
    airflow,
    airflowBasis,
    resolvePoint,
  ]);

  const coilMetrics = useMemo(() => {
    if (syncedPinnedPoints.length < 2) return null;
    const pRoom = resolvePoint(roomId, 0);
    const pSupply = resolvePoint(supplyId, 1);
    if (!pRoom || !pSupply || pRoom.id === pSupply.id) return null;
    const pOa = oaId ? syncedPinnedPoints.find((p) => p.id === oaId) ?? null : null;
    return computeCoilSystem(
      pRoom.state,
      pSupply.state,
      airflow,
      pOa?.state ?? null,
      oaFraction,
      airflowBasis
    );
  }, [
    syncedPinnedPoints,
    roomId,
    supplyId,
    oaId,
    airflow,
    oaFraction,
    airflowBasis,
    resolvePoint,
  ]);

  const designResult = useMemo(() => {
    const pRoom =
      roomId && roomId !== '__P__'
        ? syncedPinnedPoints.find((p) => p.id === roomId) ?? null
        : null;
    const roomState = pRoom ? pRoom.state : activeState;
    const pOa = oaId ? syncedPinnedPoints.find((p) => p.id === oaId) ?? null : null;
    return solveRoomLoadDesign({
      room: roomState,
      rscl: designRscl,
      rlcl: designRlcl,
      specMode: designSpecMode,
      supplyDb: designSupplyDb,
      supplyAirflow: designSupplyFlow,
      outdoor: pOa?.state ?? null,
      oaFlow: designOaFlow,
      basis: airflowBasis,
      enableReheat: designEnableReheat,
      coilLeaveRh: designCoilLeaveRh,
    });
  }, [
    roomId,
    oaId,
    syncedPinnedPoints,
    activeState,
    designRscl,
    designRlcl,
    designSpecMode,
    designSupplyDb,
    designSupplyFlow,
    designOaFlow,
    airflowBasis,
    designEnableReheat,
    designCoilLeaveRh,
  ]);

  // Build process canvas overlay segments + protractor vector
  const processOverlay: ProcessOverlayData | null = useMemo(() => {
    // Reverse Design works even with 0 pinned points (uses Point P as Room R)
    if (processMode === 'design' && designResult) {
      const segments: ProcessOverlayData['segments'] = [];
      const derivedMarkers: ProcessOverlayData['derivedMarkers'] = [];

      // Room line S -> R
      segments.push({
        from: designResult.supply,
        to: designResult.room,
        color: '#EA580C',
        showArrow: true,
        label: `RSHR ${designResult.rshr.toFixed(2)}`,
      });
      derivedMarkers.push({
        label: 'S',
        color: '#EA580C',
        state: designResult.supply,
      });

      // Mixing line R -- M -- OA
      if (designResult.mixed && designResult.outdoor) {
        segments.push({
          from: designResult.room,
          to: designResult.outdoor,
          color: '#7C3AED',
          dashed: true,
          label: `${Math.round(designResult.oaFraction * 100)}% OA`,
        });
        derivedMarkers.push({
          label: 'M',
          color: '#7C3AED',
          state: designResult.mixed,
        });
      }

      // Coil line M -> C (if reheat) or M -> S
      segments.push({
        from: designResult.coilProcess.from,
        to: designResult.coilProcess.to,
        color: '#2563EB',
        showArrow: true,
        label:
          designResult.coilProcess.shr !== null
            ? `CSHR ${designResult.coilProcess.shr.toFixed(2)}`
            : undefined,
      });

      // Reheat horizontal line C -> S (if reheat active)
      if (designResult.coilLeaving && designResult.reheatProcess) {
        derivedMarkers.push({
          label: 'C',
          color: '#0284C7',
          state: designResult.coilLeaving,
        });
        segments.push({
          from: designResult.coilLeaving,
          to: designResult.supply,
          color: '#C2591A',
          showArrow: true,
          label: 'Reheat',
        });
      }

      // Coil extension to EST / ADP
      if (designResult.coilProcess.adp) {
        segments.push({
          from: designResult.coilLeaving ?? designResult.supply,
          to: designResult.coilProcess.adp,
          color: '#0284C7',
          dashed: true,
        });
        derivedMarkers.push({
          label: 'EST',
          color: '#0284C7',
          state: designResult.coilProcess.adp,
        });
      }

      return {
        segments,
        derivedMarkers,
        protractorVector: {
          from: designResult.supply,
          to: designResult.room,
          shr: designResult.rshr,
          dhDw: designResult.roomProcess.dhDw,
        },
      };
    }

    if (syncedPinnedPoints.length < 2) return null;

    if (processMode === 'two_point' && twoPointMetrics) {
      const segments: ProcessOverlayData['segments'] = [
        {
          from: twoPointMetrics.from,
          to: twoPointMetrics.to,
          color: '#EA580C',
          showArrow: true,
          label:
            twoPointMetrics.shr !== null
              ? `SHR ${twoPointMetrics.shr.toFixed(2)}`
              : undefined,
        },
      ];
      const derivedMarkers: ProcessOverlayData['derivedMarkers'] = [];
      if (twoPointMetrics.adp) {
        segments.push({
          from:
            twoPointMetrics.from.db < twoPointMetrics.to.db
              ? twoPointMetrics.from
              : twoPointMetrics.to,
          to: twoPointMetrics.adp,
          color: '#0284C7',
          dashed: true,
        });
        derivedMarkers.push({
          label: 'ADP',
          color: '#0284C7',
          state: twoPointMetrics.adp,
        });
      }
      return {
        segments,
        derivedMarkers,
        protractorVector: {
          from: twoPointMetrics.from,
          to: twoPointMetrics.to,
          shr: twoPointMetrics.shr,
          dhDw: twoPointMetrics.dhDw,
        },
      };
    }

    if (processMode === 'mixing' && mixingResult) {
      const pRoom = resolvePoint(roomId, 0);
      const pOa = resolvePoint(oaId, 1);
      if (!pRoom || !pOa) return null;
      return {
        segments: [
          {
            from: pRoom.state,
            to: pOa.state,
            color: '#7C3AED',
            dashed: true,
            label: `${Math.round(mixingResult.oaFraction * 100)}% OA`,
          },
        ],
        derivedMarkers: [{ label: 'M', color: '#7C3AED', state: mixingResult.mixed }],
        protractorVector: {
          from: pRoom.state,
          to: pOa.state,
          shr: mixingResult.oaLoad.shr,
          dhDw: mixingResult.oaLoad.dhDw,
        },
      };
    }

    if (processMode === 'coil' && coilMetrics) {
      const segments: ProcessOverlayData['segments'] = [];
      const derivedMarkers: ProcessOverlayData['derivedMarkers'] = [];

      // Room line S -> R
      segments.push({
        from: coilMetrics.roomProcess.from,
        to: coilMetrics.roomProcess.to,
        color: '#EA580C',
        showArrow: true,
        label:
          coilMetrics.roomProcess.shr !== null
            ? `RSHR ${coilMetrics.roomProcess.shr.toFixed(2)}`
            : undefined,
      });

      // Mixing line R -- M -- OA
      if (coilMetrics.mixedState && coilMetrics.oaProcess) {
        segments.push({
          from: coilMetrics.oaProcess.from,
          to: coilMetrics.oaProcess.to,
          color: '#7C3AED',
          dashed: true,
        });
        derivedMarkers.push({ label: 'M', color: '#7C3AED', state: coilMetrics.mixedState });
      }

      // Coil line M -> S (or R -> S)
      segments.push({
        from: coilMetrics.coilProcess.from,
        to: coilMetrics.coilProcess.to,
        color: '#2563EB',
        showArrow: true,
        label:
          coilMetrics.coilProcess.shr !== null
            ? `CSHR ${coilMetrics.coilProcess.shr.toFixed(2)}`
            : undefined,
      });

      // Coil extension to ADP
      if (coilMetrics.coilProcess.adp) {
        segments.push({
          from: coilMetrics.coilProcess.to,
          to: coilMetrics.coilProcess.adp,
          color: '#0284C7',
          dashed: true,
        });
        derivedMarkers.push({
          label: 'ADP',
          color: '#0284C7',
          state: coilMetrics.coilProcess.adp,
        });
      }

      return {
        segments,
        derivedMarkers,
        protractorVector: {
          from: coilMetrics.roomProcess.from,
          to: coilMetrics.roomProcess.to,
          shr: coilMetrics.roomProcess.shr,
          dhDw: coilMetrics.roomProcess.dhDw,
        },
      };
    }

    return null;
  }, [
    syncedPinnedPoints,
    processMode,
    twoPointMetrics,
    mixingResult,
    coilMetrics,
    designResult,
    roomId,
    oaId,
    resolvePoint,
  ]);

  // Second state for Guide Step 8 (pick first pinned point distinct from active P)
  const secondGuideState = useMemo(() => {
    const distinct = syncedPinnedPoints.find(
      (pt) => Math.abs(pt.state.db - activeState.db) > 0.5 || Math.abs(pt.state.w - activeState.w) > 0.0005
    );
    return distinct?.state ?? null;
  }, [syncedPinnedPoints, activeState]);

  // Auto-play timer for Steps 0–8
  useEffect(() => {
    if (!guidePlaying || guideStep === null) return;
    const timer = window.setInterval(() => {
      setGuideStep((prev) => {
        if (prev === null) return null;
        if (prev >= 8) {
          setGuidePlaying(false);
          return 8;
        }
        return prev + 1;
      });
    }, 4200);
    return () => window.clearInterval(timer);
  }, [guidePlaying, guideStep]);

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Keyboard navigation when Guide is open (Left/Right arrows, Esc)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (guideStep !== null) {
        if (e.key === 'ArrowRight') {
          setGuidePlaying(false);
          setGuideStep((s) => (s !== null ? Math.min(8, s + 1) : 0));
        } else if (e.key === 'ArrowLeft') {
          setGuidePlaying(false);
          setGuideStep((s) => (s !== null ? Math.max(0, s - 1) : 0));
        } else if (e.key === 'Escape') {
          setGuidePlaying(false);
          setGuideStep(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [guideStep]);

  // Seamlessly switch between IP and SI, converting active state, pinned points, flows, and loads!
  const handleUnitChange = (nextUnit: UnitSystem) => {
    if (nextUnit === unit) return;
    const convertedActive = convertStateUnit(activeState, nextUnit);
    setUnit(nextUnit);
    setVal1(getPropValue(convertedActive, activeKeys[0]));
    setVal2(getPropValue(convertedActive, activeKeys[1]));
    setPinnedPoints((prev) =>
      prev.map((pt) => ({ ...pt, state: convertStateUnit(pt.state, nextUnit) }))
    );
    // Convert airflow CFM ↔ L/s (1 CFM = 0.471947 L/s)
    const convFlow = (prev: number) =>
      nextUnit === 'SI' ? Math.round(prev * 0.471947) : Math.round(prev / 0.471947);
    setAirflow(convFlow);
    setMixRaFlow(convFlow);
    setMixOaFlow(convFlow);
    setDesignSupplyFlow(convFlow);
    setDesignOaFlow(convFlow);

    // Convert loads Btu/h ↔ W (1 W = 3.412142 Btu/h)
    const convLoad = (prev: number) =>
      nextUnit === 'SI' ? Math.round(prev / 3.412142) : Math.round(prev * 3.412142);
    setDesignRscl(convLoad);
    setDesignRlcl(convLoad);

    // Convert design supply DB °F ↔ °C
    setDesignSupplyDb((prev) =>
      Number((nextUnit === 'SI' ? fToC(prev) : cToF(prev)).toFixed(1))
    );
  };

  /**
   * Edit ANY of the 7 property fields directly:
   * - If editing one of the 2 currently active inputs, promote it to index 0 and update its value.
   * - If editing one of the 5 auto-calculated fields, pair it with the most recent independent input!
   */
  const handleEditProperty = (key: PropKey, newValue: number) => {
    const [k0, k1] = activeKeys;
    if (key === k0) {
      setVal1(newValue);
      return;
    }
    if (key === k1) {
      // Promote edited field to primary (index 0) so the NEXT field edited pairs with it naturally
      setActiveKeys([k1, k0]);
      setVal1(newValue);
      setVal2(getPropValue(activeState, k0));
      return;
    }
    // Editing a brand-new property: pair with k0 if independent, else with k1 (guards W+DP dependence)
    const partner = arePropsIndependent(key, k0) ? k0 : k1;
    setActiveKeys([key, partner]);
    setVal1(newValue);
    setVal2(getPropValue(activeState, partner));
  };

  /** Clicking the lock icon on any card pins that property as primary input (index 0) */
  const handlePromoteKey = (key: PropKey) => {
    const [k0, k1] = activeKeys;
    if (key === k0) return;
    const partner = key === k1 ? k0 : arePropsIndependent(key, k0) ? k0 : k1;
    setActiveKeys([key, partner]);
    setVal1(getPropValue(activeState, key));
    setVal2(getPropValue(activeState, partner));
  };

  const handleChartClickState = (db: number, w: number) => {
    const clicked = solvePsychroState('DB_W', db, w, unit, pressureKpa).state;
    setVal1(getPropValue(clicked, activeKeys[0]));
    setVal2(getPropValue(clicked, activeKeys[1]));
  };

  const handlePinPoint = (customLabel: string, color: string) => {
    const defaultLabels = ['R', 'S', 'OA', 'P1', 'P2', 'P3', 'P4', 'P5'];
    const existingLabels = new Set(pinnedPoints.map((p) => p.label));
    const fallbackLabel =
      defaultLabels.find((l) => !existingLabels.has(l)) ?? `P${pinnedPoints.length + 1}`;
    const label = customLabel || fallbackLabel;
    const id = `${label}-${Date.now().toString(36)}`;
    const nextPt: PinnedPoint = { id, label, color, state: activeState };
    setPinnedPoints((prev) => [...prev, nextPt]);
    if (pinnedPoints.length === 0) {
      setToId(id);
      setRoomId(id);
    } else if (pinnedPoints.length === 1) {
      setFromId(id);
      setSupplyId(id);
    }
  };

  const handlePinCustomState = (label: string, color: string, customState: PsychroState) => {
    const id = `${label}-${Date.now().toString(36)}`;
    const nextPt: PinnedPoint = { id, label, color, state: customState };
    setPinnedPoints((prev) => [...prev, nextPt]);
  };

  const handleApplyTableToCoolingLoad = (payload: Omit<TableTransferPayload, 'token'>) => {
    setTableTransfer({ ...payload, token: Date.now() });
    setWorkspace('cooling');
  };

  const handleSendToPsychroDesign = (payload: {
    rscl: number;
    rlcl: number;
    ventFlow: number;
    supplyDeltaT: number;
  }) => {
    const pRoom =
      roomId && roomId !== '__P__'
        ? syncedPinnedPoints.find((p) => p.id === roomId) ?? null
        : null;
    const refDb = pRoom ? pRoom.state.db : activeState.db;
    setDesignRscl(Math.max(0, Math.round(payload.rscl)));
    setDesignRlcl(Math.max(0, Math.round(payload.rlcl)));
    setDesignOaFlow(Math.max(0, Math.round(payload.ventFlow)));
    setDesignSpecMode('by_supply_db');
    setDesignSupplyDb(Number((refDb - payload.supplyDeltaT).toFixed(1)));
    setProcessMode('design');
    setActiveTab('process');
    setWorkspace('psychro');
    setPanelOpen(true);
    if (window.innerWidth < 1024) {
      setMobileSheetOpen(true);
    }
  };

  const handleCopyShareLink = async () => {
    const search = encodeStateToSearch({
      unit,
      lang,
      keys: activeKeys,
      val1,
      val2,
      step: guideStep,
      airflow,
      oaFraction,
      processMode,
      pressureKpa,
      pinned: syncedPinnedPoints.map((pt) => ({
        label: pt.label,
        color: pt.color,
        dbC: pt.state.dbC,
        w: pt.state.w,
      })),
    });
    const shareUrl = `${window.location.origin}${window.location.pathname}${search}`;
    window.history.replaceState(null, '', search);
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // Clipboard API may be unavailable on non-HTTPS; URL bar is already updated!
    }
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2200);
  };

  const handleExportPng = () => {
    exportChartAsPng({
      unit,
      pressureKpa,
      layers,
      activeState,
      activeKeys,
      pinnedPoints: syncedPinnedPoints,
      processOverlay,
      guideStep,
      secondGuideState,
      lang,
    });
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      rootRef.current?.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleToggleGuide = () => {
    if (guideStep === null) {
      setGuideStep(0);
    } else {
      setGuidePlaying(false);
      setGuideStep(null);
    }
  };

  const handleNewProblem = () => {
    setPinnedPoints([]);
    setGuidePlaying(false);
    setGuideStep(null);
    setProcessMode('two_point');
    setActiveKeys(['DB', 'RH']);
    setDesignEnableReheat(false);
    if (unit === 'IP') {
      setVal1(75);
      setVal2(50);
    } else {
      setVal1(25);
      setVal2(50);
    }
    try {
      window.localStorage.removeItem(PSYCHRO_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const activeProcessForFormulas =
    processMode === 'design'
      ? designResult?.coilProcess ?? designResult?.roomProcess ?? null
      : processMode === 'coil'
        ? coilMetrics?.coilProcess ?? coilMetrics?.roomProcess ?? null
        : processMode === 'mixing'
          ? mixingResult?.oaLoad ?? null
          : twoPointMetrics;

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Sidebar Tabs */}
      <div
        className={`grid shrink-0 grid-cols-3 gap-1 border-b p-1.5 ${
          darkChrome ? 'border-[#262e2a] bg-[#141816]' : 'border-[#e3ded2] bg-[#f4f1ea]'
        }`}
      >
        {(
          [
            { id: 'state', label: t.tabs.state, icon: SlidersHorizontal },
            { id: 'process', label: t.tabs.process, icon: Calculator },
            { id: 'guide', label: t.tabs.guide, icon: BookOpen },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition-all ${
                active
                  ? darkChrome
                    ? 'bg-[#2e9e79] text-[#0c1411] shadow-2xs'
                    : 'bg-[#0f4c3a] text-[#fcfbf8] shadow-2xs'
                  : darkChrome
                    ? 'text-[#9ca39f] hover:bg-[#1e2421] hover:text-[#f0eee9]'
                    : 'text-[#5e5952] hover:bg-[#fcfbf8] hover:text-[#1c1917]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-3.5">
        {activeTab === 'state' && (
          <InputPanel
            t={t}
            lang={lang}
            unit={unit}
            darkChrome={darkChrome}
            activeKeys={activeKeys}
            state={activeState}
            warnings={solveResult.warnings}
            pressureKpa={pressureKpa}
            altitudeUnlocked={altitudeUnlocked}
            onEditProperty={handleEditProperty}
            onPromoteKey={handlePromoteKey}
            onPinPoint={handlePinPoint}
            onToggleAltitudeUnlock={() => setAltitudeUnlocked((u) => !u)}
            onPressureKpaChange={setPressureKpa}
            onResetSeaLevel={() => {
              setPressureKpa(STD_PRESSURE_KPA);
              setAltitudeUnlocked(false);
            }}
          />
        )}

        {activeTab === 'process' && (
          <ProcessPanel
            t={t}
            lang={lang}
            unit={unit}
            darkChrome={darkChrome}
            activeState={activeState}
            pinnedPoints={syncedPinnedPoints}
            processMode={processMode}
            airflowBasis={airflowBasis}
            fromId={fromId}
            toId={toId}
            roomId={roomId}
            supplyId={supplyId}
            oaId={oaId}
            airflow={airflow}
            oaFraction={oaFraction}
            mixInputMode={mixInputMode}
            mixRaFlow={mixRaFlow}
            mixOaFlow={mixOaFlow}
            designRscl={designRscl}
            designRlcl={designRlcl}
            designSpecMode={designSpecMode}
            designSupplyDb={designSupplyDb}
            designSupplyFlow={designSupplyFlow}
            designOaFlow={designOaFlow}
            designEnableReheat={designEnableReheat}
            designCoilLeaveRh={designCoilLeaveRh}
            twoPointMetrics={twoPointMetrics}
            mixingResult={mixingResult}
            coilMetrics={coilMetrics}
            designResult={designResult}
            onFocusPoint={(pt) => {
              setVal1(getPropValue(pt.state, activeKeys[0]));
              setVal2(getPropValue(pt.state, activeKeys[1]));
            }}
            onRemovePoint={(id) =>
              setPinnedPoints((prev) => prev.filter((p) => p.id !== id))
            }
            onClearAll={() => setPinnedPoints([])}
            onQuickPinCurrent={() => handlePinPoint('', '#EA580C')}
            onPinCustomState={handlePinCustomState}
            onProcessModeChange={setProcessMode}
            onAirflowBasisChange={setAirflowBasis}
            onFromIdChange={setFromId}
            onToIdChange={setToId}
            onRoomIdChange={setRoomId}
            onSupplyIdChange={setSupplyId}
            onOaIdChange={setOaId}
            onAirflowChange={setAirflow}
            onOaFractionChange={setOaFraction}
            onMixInputModeChange={setMixInputMode}
            onMixRaFlowChange={setMixRaFlow}
            onMixOaFlowChange={setMixOaFlow}
            onDesignRsclChange={setDesignRscl}
            onDesignRlclChange={setDesignRlcl}
            onDesignSpecModeChange={setDesignSpecMode}
            onDesignSupplyDbChange={setDesignSupplyDb}
            onDesignSupplyFlowChange={setDesignSupplyFlow}
            onDesignOaFlowChange={setDesignOaFlow}
            onDesignEnableReheatChange={setDesignEnableReheat}
            onDesignCoilLeaveRhChange={setDesignCoilLeaveRh}
          />
        )}

        {activeTab === 'guide' && (
          <GuideStepList
            t={t}
            activeStep={guideStep}
            isPlaying={guidePlaying}
            darkChrome={darkChrome}
            onSelectStep={(s) => {
              setGuidePlaying(false);
              setGuideStep(s);
            }}
            onTogglePlay={() => {
              if (guideStep === null) {
                setGuideStep(0);
                setGuidePlaying(true);
              } else {
                setGuidePlaying((p) => !p);
              }
            }}
            onCloseGuide={() => {
              setGuidePlaying(false);
              setGuideStep(null);
            }}
          />
        )}
      </div>
    </div>
  );

  return (
    <div
      ref={rootRef}
      className={`flex h-full min-h-screen flex-col overflow-hidden ${
        darkChrome ? 'dark bg-[#101312] text-[#f0eee9]' : 'bg-[#f4f1ea] text-[#1c1917]'
      }`}
    >
      <TopBar
        t={t}
        unit={unit}
        lang={lang}
        workspace={workspace}
        fontPreset={fontPreset}
        darkChrome={darkChrome}
        guideOpen={guideStep !== null}
        tableOpen={tableOpen}
        panelOpen={panelOpen}
        isFullscreen={isFullscreen}
        copiedLink={copiedLink}
        onWorkspaceChange={setWorkspace}
        onFontPresetChange={setFontPreset}
        onUnitChange={handleUnitChange}
        onLangChange={setLang}
        onToggleGuide={handleToggleGuide}
        onToggleTable={() => setTableOpen((o) => !o)}
        onOpenFormulas={() => setFormulasOpen(true)}
        onNewProblem={handleNewProblem}
        onTogglePanel={() => setPanelOpen((o) => !o)}
        onToggleFullscreen={handleToggleFullscreen}
        onCopyShareLink={handleCopyShareLink}
        onExportPng={handleExportPng}
        onToggleDarkChrome={() => setDarkChrome((d) => !d)}
      />

      {/* Main Workspace Router */}
      {workspace === 'psychro' && (
        <main className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Interactive Chart Area */}
        <div className="relative flex min-w-0 flex-1 flex-col">
          <ChartCanvas
            t={t}
            lang={lang}
            unit={unit}
            pressureKpa={pressureKpa}
            darkChrome={darkChrome}
            layers={layers}
            snapToGrid={snapToGrid}
            onToggleSnap={() => setSnapToGrid((s) => !s)}
            onToggleLayer={(key) => setLayers((prev) => ({ ...prev, [key]: !prev[key] }))}
            activeKeys={activeKeys}
            activeState={activeState}
            pinnedPoints={syncedPinnedPoints}
            processOverlay={processOverlay}
            guideStep={guideStep}
            guidePlaying={guidePlaying}
            secondGuideState={secondGuideState}
            onChartClickState={handleChartClickState}
            onGuidePrev={() => {
              setGuidePlaying(false);
              setGuideStep((s) => (s !== null ? Math.max(0, s - 1) : 0));
            }}
            onGuideNext={() => {
              setGuidePlaying(false);
              setGuideStep((s) => (s !== null ? Math.min(8, s + 1) : 0));
            }}
            onGuideSelectStep={(s) => {
              setGuidePlaying(false);
              setGuideStep(s);
            }}
            onGuideTogglePlay={() => setGuidePlaying((p) => !p)}
            onGuideClose={() => {
              setGuidePlaying(false);
              setGuideStep(null);
            }}
          />

          {/* Docked Exam Side-by-Side States Summary Table (toggleable) */}
          {tableOpen && (
            <StatesSummaryTable
              t={t}
              lang={lang}
              unit={unit}
              darkChrome={darkChrome}
              activeState={activeState}
              pinnedPoints={syncedPinnedPoints}
              derivedMarkers={processOverlay?.derivedMarkers}
              onFocusState={(st) => {
                setVal1(getPropValue(st, activeKeys[0]));
                setVal2(getPropValue(st, activeKeys[1]));
              }}
              onClose={() => setTableOpen(false)}
            />
          )}

          {/* Mobile Compact Quick Bar + Bottom-Sheet Launcher (< lg) */}
          <div
            className={`flex items-center justify-between gap-2 border-t px-3 py-2 lg:hidden ${
              darkChrome
                ? 'border-slate-800 bg-slate-900 text-slate-100'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono-num text-[11px]">
              <span>
                <b className="text-[#006B4E] dark:text-emerald-400">DB</b> {activeState.db.toFixed(1)}
                {t.units.db[unit]}
              </span>
              <span>
                <b className="text-[#006B4E] dark:text-emerald-400">RH</b> {activeState.rh.toFixed(0)}%
              </span>
              <span>
                <b className="text-[#006B4E] dark:text-emerald-400">h</b> {activeState.h.toFixed(1)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMobileSheetOpen(true)}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#006B4E] px-3 py-1.5 text-xs font-semibold text-white shadow-xs"
            >
              <ChevronUp className="h-3.5 w-3.5" />
              <span>{t.mobile.openControls}</span>
            </button>
          </div>
        </div>

        {/* Desktop Right Sidebar */}
        {panelOpen && (
          <aside
            className={`hidden w-[372px] shrink-0 border-l xl:w-[398px] lg:flex lg:flex-col ${
              darkChrome
                ? 'border-[#262e2a] bg-[#161a18] text-[#f0eee9]'
                : 'border-[#e3ded2] bg-[#fcfbf8] text-[#1c1917]'
            }`}
          >
            {sidebarContent}
          </aside>
        )}

        {/* Mobile Collapsible Bottom Sheet Drawer (< lg) */}
        {mobileSheetOpen && (
          <div className="fixed inset-0 z-40 flex flex-col justify-end bg-slate-950/50 backdrop-blur-[1px] lg:hidden">
            <div
              className={`flex max-h-[78vh] flex-col rounded-t-2xl border-t shadow-2xl ${
                darkChrome
                  ? 'border-slate-700 bg-slate-900 text-slate-100'
                  : 'border-slate-200 bg-white text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between border-b border-slate-200/70 px-4 py-2.5 dark:border-slate-800">
                <span className="text-xs font-bold">{t.mobile.openControls}</span>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  className="rounded-lg p-1 opacity-75 hover:opacity-100"
                  aria-label={t.mobile.closeControls}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-hidden">{sidebarContent}</div>
            </div>
          </div>
        )}
        </main>
      )}

      {/* Keep CoolingLoadWorkspace mounted so values persist when hopping to Tables tab! */}
      <main className={workspace === 'cooling' ? 'studio-paper min-h-0 flex-1 overflow-y-auto' : 'hidden'}>
        <CoolingLoadWorkspace
          lang={lang}
          unit={unit}
          darkChrome={darkChrome}
          tableTransfer={tableTransfer}
          onSendToPsychroDesign={handleSendToPsychroDesign}
        />
      </main>

      {workspace === 'tables' && (
        <main className="studio-paper min-h-0 flex-1 overflow-y-auto">
          <ReferenceTablesWorkspace
            lang={lang}
            unit={unit}
            darkChrome={darkChrome}
            onApplyToCoolingLoad={handleApplyTableToCoolingLoad}
          />
        </main>
      )}

      {workspace === 'refrig' && (
        <main className="studio-paper min-h-0 flex-1 overflow-y-auto">
          <RefrigerationWorkspace lang={lang} unit={unit} darkChrome={darkChrome} />
        </main>
      )}

      {/* Exam Live Formula Sheet Modal */}
      {formulasOpen && (
        <ExamFormulaModal
          lang={lang}
          unit={unit}
          darkChrome={darkChrome}
          activeState={activeState}
          activeProcess={activeProcessForFormulas}
          onClose={() => setFormulasOpen(false)}
        />
      )}

      <FooterDisclaimer t={t} darkChrome={darkChrome} />
    </div>
  );
}

export default App;
