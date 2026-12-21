import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Magnet, Minus, Plus, RotateCcw } from 'lucide-react';
import {
  ChartTransform,
  ViewportTransform,
  createChartTransform,
} from '../lib/chartTransform';
import {
  ChartLayerToggles,
  ProcessOverlayData,
  renderBaseChart,
  renderDynamicOverlays,
} from '../lib/chartRenderer';
import { renderGuideOverlay } from '../lib/guideRenderer';
import {
  ENTHALPY_CONST,
  PropKey,
  PsychroState,
  UnitSystem,
  buildStateFromDbWC,
  fToC,
  satHumidityRatio,
} from '../lib/psychrometrics';
import { PinnedPoint } from '../lib/urlState';
import { Language, Translations } from '../i18n/types';
import { GuideCallout } from './GuideCallout';

interface ChartCanvasProps {
  t: Translations;
  lang: Language;
  unit: UnitSystem;
  pressureKpa: number;
  darkChrome: boolean;
  layers: ChartLayerToggles;
  snapToGrid: boolean;
  onToggleSnap: () => void;
  onToggleLayer: (key: keyof ChartLayerToggles) => void;
  activeKeys: [PropKey, PropKey];
  activeState: PsychroState;
  pinnedPoints: PinnedPoint[];
  processOverlay: ProcessOverlayData | null;
  guideStep: number | null;
  guidePlaying: boolean;
  secondGuideState: PsychroState | null;
  onChartClickState: (db: number, w: number) => void;
  onGuidePrev: () => void;
  onGuideNext: () => void;
  onGuideSelectStep: (step: number) => void;
  onGuideTogglePlay: () => void;
  onGuideClose: () => void;
}

export const ChartCanvas: React.FC<ChartCanvasProps> = ({
  t,
  lang,
  unit,
  pressureKpa,
  darkChrome,
  layers,
  snapToGrid,
  onToggleSnap,
  onToggleLayer,
  activeKeys,
  activeState,
  pinnedPoints,
  processOverlay,
  guideStep,
  guidePlaying,
  secondGuideState,
  onChartClickState,
  onGuidePrev,
  onGuideNext,
  onGuideSelectStep,
  onGuideTogglePlay,
  onGuideClose,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const baseCacheRef = useRef<HTMLCanvasElement | null>(null);
  const baseCacheKeyRef = useRef<string>('');

  const [size, setSize] = useState({ width: 960, height: 600 });
  const [viewport, setViewport] = useState<ViewportTransform>({ zoom: 1, panX: 0, panY: 0 });
  const [hoverState, setHoverState] = useState<PsychroState | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const stepStartRef = useRef<number>(performance.now());
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
    moved: boolean;
  }>({ active: false, startX: 0, startY: 0, origPanX: 0, origPanY: 0, moved: false });

  const pinchRef = useRef<{
    active: boolean;
    startDist: number;
    startZoom: number;
    midX: number;
    midY: number;
    origPanX: number;
    origPanY: number;
  }>({ active: false, startDist: 0, startZoom: 1, midX: 0, midY: 0, origPanX: 0, origPanY: 0 });

  // Reset animation clock whenever guideStep or activeState changes
  useEffect(() => {
    stepStartRef.current = performance.now();
  }, [guideStep, activeState.db, activeState.w, unit]);

  // Observe container resize for crisp High-DPI canvas (auto-adjusts when Guide bar opens/closes!)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(300, Math.floor(entry.contentRect.width));
        const h = Math.max(260, Math.floor(entry.contentRect.height));
        setSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const transform: ChartTransform = useMemo(
    () => createChartTransform(size.width, size.height, unit, viewport, layers.secondaryW),
    [size.width, size.height, unit, viewport, layers.secondaryW]
  );

  // Clamp pan so chart never disappears completely off-screen
  const clampViewport = useCallback(
    (next: ViewportTransform): ViewportTransform => {
      const z = Math.max(0.85, Math.min(4.5, next.zoom));
      const maxPanX = size.width * 0.65;
      const minPanX = -size.width * (z - 0.35);
      const maxPanY = size.height * 0.65;
      const minPanY = -size.height * (z - 0.35);
      return {
        zoom: z,
        panX: Math.max(minPanX, Math.min(maxPanX, next.panX)),
        panY: Math.max(minPanY, Math.min(maxPanY, next.panY)),
      };
    },
    [size.width, size.height]
  );

  // Zoom centered around a given CSS pixel coordinate
  const zoomAtPoint = useCallback(
    (factor: number, clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;

      setViewport((prev) => {
        const nextZoom = Math.max(0.85, Math.min(4.5, prev.zoom * factor));
        const ratio = nextZoom / prev.zoom;
        return clampViewport({
          zoom: nextZoom,
          panX: px - (px - prev.panX) * ratio,
          panY: py - (py - prev.panY) * ratio,
        });
      });
    },
    [clampViewport]
  );

  const handleZoomButton = (factor: number) => {
    setViewport((prev) => {
      const cx = size.width / 2;
      const cy = size.height / 2;
      const nextZoom = Math.max(0.85, Math.min(4.5, prev.zoom * factor));
      const ratio = nextZoom / prev.zoom;
      return clampViewport({
        zoom: nextZoom,
        panX: cx - (cx - prev.panX) * ratio,
        panY: cy - (cy - prev.panY) * ratio,
      });
    });
  };

  const handleResetView = () => setViewport({ zoom: 1, panX: 0, panY: 0 });

  // Attach non-passive wheel listener for smooth zooming without scrolling the page
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.14 : 1 / 1.14;
      zoomAtPoint(factor, e.clientX, e.clientY);
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [zoomAtPoint]);

  // Convert pointer coordinates to valid moist-air state (with optional Grid Snap for exam precision)
  const stateAtPointer = useCallback(
    (clientX: number, clientY: number): PsychroState | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      let { db, w } = transform.pxToDbW(px, py);
      const c = ENTHALPY_CONST[unit];
      if (db < c.dbMin || db > c.dbMax || w < 0 || w > c.wMax) return null;

      if (snapToGrid) {
        db = Math.round(db * 2) / 2; // Snap to nearest 0.5°F or 0.5°C
        w = Math.round(w * 2000) / 2000; // Snap to nearest 0.0005
      }

      const dbC = unit === 'IP' ? fToC(db) : db;
      const ws = satHumidityRatio(dbC, pressureKpa);
      if (w > ws + 0.0005) return null;
      return buildStateFromDbWC(dbC, Math.min(w, ws), unit, pressureKpa);
    },
    [transform, unit, pressureKpa, snapToGrid]
  );

  // Mouse handlers
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: viewport.panX,
      origPanY: viewport.panY,
      moved: false,
    };
    setIsDragging(true);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 4) {
        dragRef.current.moved = true;
      }
      if (dragRef.current.moved) {
        setViewport((prev) =>
          clampViewport({
            ...prev,
            panX: dragRef.current.origPanX + dx,
            panY: dragRef.current.origPanY + dy,
          })
        );
        return;
      }
    }
    setHoverState(stateAtPointer(e.clientX, e.clientY));
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const wasClick = dragRef.current.active && !dragRef.current.moved;
    dragRef.current.active = false;
    setIsDragging(false);

    if (wasClick) {
      const st = stateAtPointer(e.clientX, e.clientY);
      if (st) {
        onChartClickState(st.db, st.w);
      }
    }
  };

  const handleMouseLeave = () => {
    dragRef.current.active = false;
    setIsDragging(false);
    setHoverState(null);
  };

  // Touch handlers (single-finger tap/pan, two-finger pinch-zoom)
  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      dragRef.current = {
        active: true,
        startX: touch.clientX,
        startY: touch.clientY,
        origPanX: viewport.panX,
        origPanY: viewport.panY,
        moved: false,
      };
      pinchRef.current.active = false;
    } else if (e.touches.length === 2) {
      const [t1, t2] = [e.touches[0], e.touches[1]];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const rect = canvasRef.current?.getBoundingClientRect();
      const midX = (t1.clientX + t2.clientX) / 2 - (rect?.left ?? 0);
      const midY = (t1.clientY + t2.clientY) / 2 - (rect?.top ?? 0);
      dragRef.current.active = false;
      pinchRef.current = {
        active: true,
        startDist: Math.max(10, dist),
        startZoom: viewport.zoom,
        midX,
        midY,
        origPanX: viewport.panX,
        origPanY: viewport.panY,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 1 && dragRef.current.active) {
      const touch = e.touches[0];
      const dx = touch.clientX - dragRef.current.startX;
      const dy = touch.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 6) {
        dragRef.current.moved = true;
        setViewport((prev) =>
          clampViewport({
            ...prev,
            panX: dragRef.current.origPanX + dx,
            panY: dragRef.current.origPanY + dy,
          })
        );
      }
    } else if (e.touches.length === 2 && pinchRef.current.active) {
      const [t1, t2] = [e.touches[0], e.touches[1]];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const factor = dist / pinchRef.current.startDist;
      const nextZoom = Math.max(0.85, Math.min(4.5, pinchRef.current.startZoom * factor));
      const ratio = nextZoom / pinchRef.current.startZoom;
      setViewport(
        clampViewport({
          zoom: nextZoom,
          panX: pinchRef.current.midX - (pinchRef.current.midX - pinchRef.current.origPanX) * ratio,
          panY: pinchRef.current.midY - (pinchRef.current.midY - pinchRef.current.origPanY) * ratio,
        })
      );
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (dragRef.current.active && !dragRef.current.moved && e.changedTouches.length === 1) {
      const touch = e.changedTouches[0];
      const st = stateAtPointer(touch.clientX, touch.clientY);
      if (st) {
        onChartClickState(st.db, st.w);
      }
    }
    dragRef.current.active = false;
    pinchRef.current.active = false;
  };

  // High-DPI Canvas Render Loop (cached static grid + smooth 60fps overlay/animation)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const targetW = Math.round(size.width * dpr);
    const targetH = Math.round(size.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    // Build / refresh offscreen static base-grid cache when layout/zoom/layers/unit/pressure change
    const cacheKey = [
      targetW,
      targetH,
      unit,
      pressureKpa.toFixed(3),
      viewport.zoom.toFixed(4),
      viewport.panX.toFixed(2),
      viewport.panY.toFixed(2),
      layers.rh,
      layers.wb,
      layers.h,
      layers.v,
      layers.secondaryW,
      layers.protractor,
      layers.dimGrid,
    ].join('|');

    if (!baseCacheRef.current) {
      baseCacheRef.current = document.createElement('canvas');
    }
    const cacheCanvas = baseCacheRef.current;
    if (baseCacheKeyRef.current !== cacheKey) {
      cacheCanvas.width = targetW;
      cacheCanvas.height = targetH;
      const cacheCtx = cacheCanvas.getContext('2d');
      if (cacheCtx) {
        cacheCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderBaseChart(cacheCtx, transform, pressureKpa, layers);
      }
      baseCacheKeyRef.current = cacheKey;
    }

    let rafId = 0;
    const drawFrame = (now: number) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, targetW, targetH);
      ctx.drawImage(cacheCanvas, 0, 0);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderDynamicOverlays(
        ctx,
        transform,
        activeState,
        pinnedPoints,
        hoverState,
        processOverlay,
        layers
      );

      if (guideStep !== null) {
        renderGuideOverlay(ctx, transform, {
          step: guideStep,
          elapsedMs: now - stepStartRef.current,
          nowMs: now,
          activeKeys,
          activeState,
          secondState: secondGuideState,
          lang,
          showSecondaryW: layers.secondaryW,
        });
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [
    size.width,
    size.height,
    unit,
    pressureKpa,
    viewport,
    layers,
    transform,
    activeKeys,
    activeState,
    pinnedPoints,
    hoverState,
    processOverlay,
    guideStep,
    secondGuideState,
    lang,
  ]);

  const layerItems: Array<{ key: keyof ChartLayerToggles; label: string }> = [
    { key: 'rh', label: t.layers.rh },
    { key: 'wb', label: t.layers.wb },
    { key: 'h', label: t.layers.h },
    { key: 'v', label: t.layers.v },
    { key: 'secondaryW', label: t.layers.secondaryW[unit] },
    { key: 'protractor', label: t.layers.protractor },
    { key: 'dimGrid', label: t.layers.dimGrid },
  ];

  const displayState = hoverState ?? activeState;
  const isHovering = hoverState !== null;
  const unitT = t.units.db[unit];

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const quickMetrics = [
    { key: 'DB', val: `${displayState.db.toFixed(1)}${unitT}`, raw: displayState.db.toFixed(2) },
    { key: 'WB', val: `${displayState.wb.toFixed(1)}${unitT}`, raw: displayState.wb.toFixed(2) },
    { key: 'RH', val: `${displayState.rh.toFixed(1)}%`, raw: displayState.rh.toFixed(1) },
    {
      key: 'W',
      val: `${displayState.w.toFixed(5)} (${displayState.wDisplay.toFixed(1)} ${t.units.wSecondary[unit]})`,
      raw: displayState.w.toFixed(5),
    },
    { key: 'DP', val: `${displayState.dp.toFixed(1)}${unitT}`, raw: displayState.dp.toFixed(2) },
    {
      key: 'h',
      val: `${displayState.h.toFixed(2)} ${t.units.h[unit]}`,
      raw: displayState.h.toFixed(2),
    },
    {
      key: 'v',
      val: `${displayState.v.toFixed(unit === 'IP' ? 2 : 3)} ${t.units.v[unit]}`,
      raw: displayState.v.toFixed(unit === 'IP' ? 3 : 4),
    },
  ];

  const handleCopyAllQuick = () => {
    const line = `DB=${displayState.db.toFixed(2)}${unitT}, WB=${displayState.wb.toFixed(2)}${unitT}, RH=${displayState.rh.toFixed(1)}%, W=${displayState.w.toFixed(5)} ${t.units.w[unit]} (${displayState.wDisplay.toFixed(1)} ${t.units.wSecondary[unit]}), DP=${displayState.dp.toFixed(2)}${unitT}, h=${displayState.h.toFixed(2)} ${t.units.h[unit]}, v=${displayState.v.toFixed(unit === 'IP' ? 3 : 4)} ${t.units.v[unit]}`;
    copyText('ALL', line);
  };

  return (
    <div
      className={`flex min-h-0 flex-1 flex-col overflow-hidden select-none ${
        darkChrome ? 'bg-[#121614]' : 'bg-[#f4f1ea]'
      }`}
    >
      {/* Dedicated Compact Layer, Snap & Zoom Strip above Canvas (never covers chart!) */}
      <div
        className={`flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b px-3 py-1.5 ${
          darkChrome
            ? 'border-[#262e2a] bg-[#161a18] text-[#d5ded9]'
            : 'border-[#e3ded2] bg-[#f7f4ed] text-[#44403c]'
        }`}
      >
        <div className="flex flex-wrap items-center gap-1">
          {layerItems.map((item) => {
            const on = layers[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onToggleLayer(item.key)}
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                  on
                    ? item.key === 'dimGrid'
                      ? 'bg-[#c2591a] text-white'
                      : darkChrome
                        ? 'bg-[#2e9e79] text-[#0c1411]'
                        : 'bg-[#0f4c3a] text-[#fcfbf8]'
                    : darkChrome
                      ? 'bg-[#1e2421] text-[#8d9691] hover:bg-[#252d29] hover:text-[#f0eee9]'
                      : 'bg-[#fcfbf8] text-[#5e5952] ring-1 ring-[#e3ded2] hover:bg-[#efeae0] hover:text-[#1c1917]'
                }`}
              >
                {item.label}
              </button>
            );
          })}

          {/* Exam Grid Snap Toggle */}
          <button
            type="button"
            onClick={onToggleSnap}
            title={t.toolbar.snapGrid}
            className={`ml-0.5 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors ${
              snapToGrid
                ? 'bg-[#c2591a] text-white'
                : darkChrome
                  ? 'bg-[#1e2421] text-[#8d9691] hover:bg-[#252d29] hover:text-[#f0eee9]'
                  : 'bg-[#fcfbf8] text-[#5e5952] ring-1 ring-[#e3ded2] hover:bg-[#efeae0] hover:text-[#1c1917]'
            }`}
          >
            <Magnet className="h-3 w-3" />
            <span>{t.toolbar.snapGrid}</span>
          </button>
        </div>

        {/* Zoom Controls */}
        <div
          className={`flex items-center gap-0.5 rounded-lg border p-0.5 ${
            darkChrome
              ? 'border-[#28302c] bg-[#101312] text-[#d5ded9]'
              : 'border-[#e3ded2] bg-[#fcfbf8] text-[#44403c]'
          }`}
        >
          <button
            type="button"
            onClick={() => handleZoomButton(1.22)}
            title={t.toolbar.zoomIn}
            className="rounded-md p-1 hover:bg-emerald-500/15"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[36px] text-center font-mono-num text-[10px] font-semibold">
            {Math.round(viewport.zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => handleZoomButton(1 / 1.22)}
            title={t.toolbar.zoomOut}
            className="rounded-md p-1 hover:bg-emerald-500/15"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            title={t.toolbar.resetZoom}
            className="rounded-md p-1 hover:bg-emerald-500/15"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Main High-DPI Canvas Container (100% unobstructed — zero floating overlays blocking grid!) */}
      <div ref={containerRef} className="relative min-h-0 flex-1 overflow-hidden bg-white">
        <canvas
          ref={canvasRef}
          style={{ width: size.width, height: size.height }}
          className={`block touch-none bg-white ${isDragging ? 'cursor-grabbing' : 'cursor-crosshair'}`}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseLeave}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          aria-label="Interactive Psychrometric Chart Canvas"
        />
      </div>

      {/* Docked Step-by-Step Guide Bar (cleanly BELOW canvas — NEVER covers the chart!) */}
      {guideStep !== null && (
        <GuideCallout
          t={t}
          step={guideStep}
          isPlaying={guidePlaying}
          darkChrome={darkChrome}
          onPrev={onGuidePrev}
          onNext={onGuideNext}
          onSelectStep={onGuideSelectStep}
          onTogglePlay={onGuideTogglePlay}
          onClose={onGuideClose}
        />
      )}

      {/* Always-Visible Exam 7-Property Quick-Readout Strip (click any value to copy!) */}
      <div
        className={`hidden shrink-0 items-center justify-between gap-2 border-t px-3 py-1.5 sm:flex ${
          darkChrome
            ? 'border-[#262e2a] bg-[#161a18] text-[#e5e3dc]'
            : 'border-[#e3ded2] bg-[#fcfbf8] text-[#1c1917]'
        }`}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 font-mono-num text-[11.5px]">
          <span
            className={`rounded px-1.5 py-0.5 font-sans text-[10px] font-bold uppercase ${
              isHovering
                ? 'bg-[#edf4f0] text-[#0f4c3a] dark:bg-[#1d2b25] dark:text-[#6ee7b7]'
                : 'bg-[#f8ede5] text-[#c2591a] dark:bg-[#332118] dark:text-[#f0a573]'
            }`}
          >
            {isHovering ? (lang === 'th' ? 'เมาส์' : 'Hover') : 'P'}
          </span>
          {quickMetrics.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => copyText(m.key, m.raw)}
              title={lang === 'th' ? 'คลิกเพื่อคัดลอกค่านี้' : 'Click to copy value'}
              className={`rounded px-1 py-0.5 transition-colors ${
                copiedKey === m.key
                  ? 'bg-[#edf4f0] text-[#0f4c3a] dark:bg-[#1d2b25] dark:text-[#6ee7b7]'
                  : 'hover:bg-[#f2eee6] dark:hover:bg-[#222925]'
              }`}
            >
              <b className="text-[#0f4c3a] dark:text-[#5eead4]">{m.key}</b>{' '}
              <span>{copiedKey === m.key ? '✓' : m.val}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleCopyAllQuick}
          className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
            copiedKey === 'ALL'
              ? 'border-[#0f4c3a] bg-[#edf4f0] text-[#0f4c3a]'
              : darkChrome
                ? 'border-[#2b342f] bg-[#1e2421] text-[#d5ded9] hover:bg-[#262f2b]'
                : 'border-[#ddd7c8] bg-[#f7f4ed] text-[#44403c] hover:bg-[#efeae0]'
          }`}
        >
          {copiedKey === 'ALL' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          <span>{copiedKey === 'ALL' ? t.toolbar.copiedShort : t.toolbar.copyValues}</span>
        </button>
      </div>
    </div>
  );
};
