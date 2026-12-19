import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Calculator, ChevronUp, SlidersHorizontal, X } from 'lucide-react';
import { th } from './i18n/th';
import { en } from './i18n/en';
import { Language } from './i18n/types';
import {
  PropKey,
  STD_PRESSURE_KPA,
  UnitSystem,
  arePropsIndependent,
  convertStateUnit,
  getPropValue,
  solveFromAnyPair,
  solvePsychroState,
} from './lib/psychrometrics';
import {
  ProcessMode,
  computeAdiabaticMixing,
  computeCoilSystem,
  computeTwoPointProcess,
} from './lib/processes';
import { ChartLayerToggles, ProcessOverlayData } from './lib/chartRenderer';
import { PinnedPoint, decodeStateFromSearch, encodeStateToSearch } from './lib/urlState';
import { exportChartAsPng } from './lib/exportPng';
import { TopBar } from './components/TopBar';
import { ChartCanvas } from './components/ChartCanvas';
import { InputPanel } from './components/InputPanel';
import { ProcessPanel } from './components/ProcessPanel';
import { GuideStepList } from './components/GuideStepList';
import { FooterDisclaimer } from './components/FooterDisclaimer';
import { StatesSummaryTable } from './components/StatesSummaryTable';
import { ExamFormulaModal } from './components/ExamFormulaModal';

type SidebarTab = 'state' | 'process' | 'guide';

export function App() {
  const rootRef = useRef<HTMLDivElement | null>(null);

  // Decode initial shareable URL params once on mount
  const initialUrl = useMemo(() => decodeStateFromSearch(window.location.search), []);

  const initialUnit: UnitSystem = initialUrl.unit ?? 'IP';

  const [unit, setUnit] = useState<UnitSystem>(initialUnit);
  const [lang, setLang] = useState<Language>(initialUrl.lang ?? 'th');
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
    initialUrl.keys ?? ['DB', 'RH']
  );
  const [val1, setVal1] = useState<number>(initialUrl.val1 ?? (initialUnit === 'SI' ? 25 : 75));
  const [val2, setVal2] = useState<number>(initialUrl.val2 ?? 50);

  // Pinned points (starts clean & empty unless restored from a shared link)
  const initialPinned = useMemo<PinnedPoint[]>(() => {
    if (initialUrl.decodedPinned && initialUrl.decodedPinned.length > 0) {
      return initialUrl.decodedPinned;
    }
    return [];
  }, [initialUrl.decodedPinned]);

  const [pinnedPoints, setPinnedPoints] = useState<PinnedPoint[]>(initialPinned);

  // Process calculator state (auto-resolve R, S, OA IDs from initial pinned points on URL restore)
  const [processMode, setProcessMode] = useState<ProcessMode>(
    initialUrl.processMode ?? 'two_point'
  );
  const [airflow, setAirflow] = useState<number>(
    initialUrl.airflow ?? (initialUnit === 'SI' ? 1000 : 2000)
  );
  const [oaFraction, setOaFraction] = useState<number>(initialUrl.oaFraction ?? 0.2);
  const [fromId, setFromId] = useState<string>(
    () => initialPinned.find((p) => p.label === 'S')?.id ?? initialPinned[1]?.id ?? ''
  );
  const [toId, setToId] = useState<string>(
    () => initialPinned.find((p) => p.label === 'R')?.id ?? initialPinned[0]?.id ?? ''
  );
  const [roomId, setRoomId] = useState<string>(
    () => initialPinned.find((p) => p.label === 'R')?.id ?? initialPinned[0]?.id ?? ''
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

  // Sync HTML lang attribute
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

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
    return computeTwoPointProcess(pFrom.state, pTo.state, airflow, pressureKpa);
  }, [syncedPinnedPoints, fromId, toId, airflow, pressureKpa, resolvePoint]);

  const mixingResult = useMemo(() => {
    if (syncedPinnedPoints.length < 2) return null;
    const pRoom = resolvePoint(roomId, 0);
    const pOa = resolvePoint(oaId, 1);
    if (!pRoom || !pOa || pRoom.id === pOa.id) return null;
    return computeAdiabaticMixing(pRoom.state, pOa.state, oaFraction, airflow);
  }, [syncedPinnedPoints, roomId, oaId, oaFraction, airflow, resolvePoint]);

  const coilMetrics = useMemo(() => {
    if (syncedPinnedPoints.length < 2) return null;
    const pRoom = resolvePoint(roomId, 0);
    const pSupply = resolvePoint(supplyId, 1);
    if (!pRoom || !pSupply || pRoom.id === pSupply.id) return null;
    const pOa = oaId ? syncedPinnedPoints.find((p) => p.id === oaId) ?? null : null;
    return computeCoilSystem(pRoom.state, pSupply.state, airflow, pOa?.state ?? null, oaFraction);
  }, [syncedPinnedPoints, roomId, supplyId, oaId, airflow, oaFraction, resolvePoint]);

  // Build process canvas overlay segments + protractor vector
  const processOverlay: ProcessOverlayData | null = useMemo(() => {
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
            label: `${Math.round(oaFraction * 100)}% OA`,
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
    roomId,
    oaId,
    oaFraction,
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

  // Seamlessly switch between IP and SI, converting active state, pinned points, and airflow!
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
    setAirflow((prev) =>
      nextUnit === 'SI' ? Math.round(prev * 0.471947) : Math.round(prev / 0.471947)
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
    if (unit === 'IP') {
      setVal1(75);
      setVal2(50);
    } else {
      setVal1(25);
      setVal2(50);
    }
  };

  const activeProcessForFormulas =
    processMode === 'coil'
      ? coilMetrics?.coilProcess ?? coilMetrics?.roomProcess ?? null
      : processMode === 'mixing'
        ? mixingResult?.oaLoad ?? null
        : twoPointMetrics;

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Sidebar Tabs */}
      <div
        className={`grid shrink-0 grid-cols-3 border-b p-1.5 ${
          darkChrome ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-slate-50'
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
                  ? 'bg-[#006B4E] text-white shadow-xs'
                  : darkChrome
                    ? 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                    : 'text-slate-600 hover:bg-white hover:text-slate-900'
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
            unit={unit}
            darkChrome={darkChrome}
            pinnedPoints={syncedPinnedPoints}
            processMode={processMode}
            fromId={fromId}
            toId={toId}
            roomId={roomId}
            supplyId={supplyId}
            oaId={oaId}
            airflow={airflow}
            oaFraction={oaFraction}
            twoPointMetrics={twoPointMetrics}
            mixingResult={mixingResult}
            coilMetrics={coilMetrics}
            onFocusPoint={(pt) => {
              setVal1(getPropValue(pt.state, activeKeys[0]));
              setVal2(getPropValue(pt.state, activeKeys[1]));
            }}
            onRemovePoint={(id) =>
              setPinnedPoints((prev) => prev.filter((p) => p.id !== id))
            }
            onClearAll={() => setPinnedPoints([])}
            onQuickPinCurrent={() => handlePinPoint('', '#EA580C')}
            onProcessModeChange={setProcessMode}
            onFromIdChange={setFromId}
            onToIdChange={setToId}
            onRoomIdChange={setRoomId}
            onSupplyIdChange={setSupplyId}
            onOaIdChange={setOaId}
            onAirflowChange={setAirflow}
            onOaFractionChange={setOaFraction}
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
        darkChrome ? 'dark bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900'
      }`}
    >
      <TopBar
        t={t}
        unit={unit}
        lang={lang}
        darkChrome={darkChrome}
        guideOpen={guideStep !== null}
        tableOpen={tableOpen}
        panelOpen={panelOpen}
        isFullscreen={isFullscreen}
        copiedLink={copiedLink}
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

      {/* Main Split Workspace */}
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
            className={`hidden w-[370px] shrink-0 border-l xl:w-[395px] lg:flex lg:flex-col ${
              darkChrome
                ? 'border-slate-800 bg-slate-900 text-slate-100'
                : 'border-slate-200 bg-white text-slate-900'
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
