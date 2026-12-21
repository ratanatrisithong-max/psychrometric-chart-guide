import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, Minus, Plus, RotateCcw } from 'lucide-react';
import { UnitSystem } from '../lib/psychrometrics';
import {
  AcmTsCycleStates,
  AirTsState,
  airCpSi,
  airIsobarTempAtS,
  airIsochoreTempAtS,
  solveAirFromTS,
  unitTToK,
} from '../lib/airTsProps';
import { AcmResult } from '../lib/refrigeration';
import { Language } from '../i18n/types';
import { Sub, fillCanvasSubText, measureCanvasSubText } from './MathExpr';

export interface TsLayerToggles {
  isobars: boolean;
  isochores: boolean;
  enthalpyScale: boolean;
  areaShading: boolean;
  dimGrid: boolean;
}

interface TsChartCanvasProps {
  lang: Language;
  unit: UnitSystem;
  darkChrome: boolean;
  cycle: AcmTsCycleStates;
  acm: AcmResult;
  inspectedState: AirTsState | null;
  onSelectPoint: (st: AirTsState) => void;
}

interface TsViewport {
  zoom: number;
  panX: number;
  panY: number;
}

interface TsTransform {
  width: number;
  height: number;
  plotLeft: number;
  plotRight: number;
  plotTop: number;
  plotBottom: number;
  tMin: number;
  tMax: number;
  sMin: number;
  sMax: number;
  sToX: (s: number) => number;
  tToY: (t: number) => number;
  xToS: (x: number) => number;
  yToT: (y: number) => number;
}

const CHART_GREEN = '#006B4E';

function buildTsTransform(
  width: number,
  height: number,
  bounds: AcmTsCycleStates['bounds'],
  vp: TsViewport
): TsTransform {
  const padLeft = 58;
  const padRight = 60;
  const padTop = 42;
  const padBottom = 46;

  const baseW = Math.max(120, width - padLeft - padRight);
  const baseH = Math.max(120, height - padTop - padBottom);

  const plotLeft = padLeft + vp.panX;
  const plotRight = plotLeft + baseW * vp.zoom;
  const plotTop = padTop + vp.panY;
  const plotBottom = plotTop + baseH * vp.zoom;

  const sToX = (s: number) =>
    plotLeft + ((s - bounds.sMin) / Math.max(1e-6, bounds.sMax - bounds.sMin)) * (plotRight - plotLeft);
  const tToY = (t: number) =>
    plotBottom - ((t - bounds.tMin) / Math.max(1e-6, bounds.tMax - bounds.tMin)) * (plotBottom - plotTop);
  const xToS = (x: number) =>
    bounds.sMin + ((x - plotLeft) / Math.max(1e-6, plotRight - plotLeft)) * (bounds.sMax - bounds.sMin);
  const yToT = (y: number) =>
    bounds.tMin + ((plotBottom - y) / Math.max(1e-6, plotBottom - plotTop)) * (bounds.tMax - bounds.tMin);

  return {
    width,
    height,
    plotLeft,
    plotRight,
    plotTop,
    plotBottom,
    tMin: bounds.tMin,
    tMax: bounds.tMax,
    sMin: bounds.sMin,
    sMax: bounds.sMax,
    sToX,
    tToY,
    xToS,
    yToT,
  };
}

function niceStep(span: number, targetTicks: number): number {
  const raw = span / Math.max(1, targetTicks);
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / pow;
  if (norm <= 1.2) return pow;
  if (norm <= 2.5) return 2 * pow;
  if (norm <= 5.5) return 5 * pow;
  return 10 * pow;
}

function drawBaseTsChart(
  ctx: CanvasRenderingContext2D,
  tr: TsTransform,
  unit: UnitSystem,
  gamma: number,
  layers: TsLayerToggles
) {
  const isSI = unit === 'SI';
  const alpha = layers.dimGrid ? 0.34 : 1.0;

  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, tr.width, tr.height);

  // Clip interior plot region
  ctx.save();
  ctx.beginPath();
  ctx.rect(tr.plotLeft, tr.plotTop, tr.plotRight - tr.plotLeft, tr.plotBottom - tr.plotTop);
  ctx.clip();

  // 1. Entropy (Vertical) & Temperature (Horizontal) Grid
  const sMajor = niceStep(tr.sMax - tr.sMin, 7);
  const sMinor = sMajor / 5;
  const tMajor = niceStep(tr.tMax - tr.tMin, 7);
  const tMinor = tMajor / 4;

  // Minor grid
  ctx.strokeStyle = `rgba(0, 107, 78, ${0.09 * alpha})`;
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  const sStartMinor = Math.ceil(tr.sMin / sMinor) * sMinor;
  for (let s = sStartMinor; s <= tr.sMax + 1e-6; s += sMinor) {
    const x = tr.sToX(s);
    ctx.moveTo(x, tr.plotTop);
    ctx.lineTo(x, tr.plotBottom);
  }
  const tStartMinor = Math.ceil(tr.tMin / tMinor) * tMinor;
  for (let t = tStartMinor; t <= tr.tMax + 1e-6; t += tMinor) {
    const y = tr.tToY(t);
    ctx.moveTo(tr.plotLeft, y);
    ctx.lineTo(tr.plotRight, y);
  }
  ctx.stroke();

  // Major grid
  ctx.strokeStyle = `rgba(0, 107, 78, ${0.22 * alpha})`;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  const sStartMajor = Math.ceil((tr.sMin - 1e-9) / sMajor) * sMajor;
  for (let s = sStartMajor; s <= tr.sMax + 1e-6; s += sMajor) {
    const x = tr.sToX(s);
    ctx.moveTo(x, tr.plotTop);
    ctx.lineTo(x, tr.plotBottom);
  }
  const tStartMajor = Math.ceil((tr.tMin - 1e-9) / tMajor) * tMajor;
  for (let t = tStartMajor; t <= tr.tMax + 1e-6; t += tMajor) {
    const y = tr.tToY(t);
    ctx.moveTo(tr.plotLeft, y);
    ctx.lineTo(tr.plotRight, y);
  }
  ctx.stroke();

  // 2. Constant Pressure Curves (Isobars — exponential curves sweeping up-right!)
  if (layers.isobars) {
    const pressures = isSI
      ? [15, 25, 40, 60, 80, 100, 140, 200, 300, 450, 700, 1000]
      : [2, 4, 7, 10, 14.7, 20, 30, 45, 70, 100, 150, 220];

    ctx.lineWidth = 1.05;
    ctx.strokeStyle = `rgba(0, 107, 78, ${0.52 * alpha})`;
    ctx.font = '600 8.5px "IBM Plex Mono", monospace';

    const labelTargetY = tr.plotTop + 0.16 * (tr.plotBottom - tr.plotTop);

    for (const p of pressures) {
      ctx.beginPath();
      let started = false;
      let labelPt: { x: number; y: number; ang: number; dist: number } | null = null;
      let prevPt: { x: number; y: number } | null = null;
      const steps = 48;

      for (let k = 0; k <= steps; k++) {
        const s = tr.sMin + (k / steps) * (tr.sMax - tr.sMin);
        const t = airIsobarTempAtS(s, p, unit, gamma);
        const x = tr.sToX(s);
        const y = tr.tToY(t);
        if (y < tr.plotTop - 80 || y > tr.plotBottom + 80) {
          prevPt = null;
          continue;
        }
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }

        if (
          prevPt &&
          x > tr.plotLeft + 46 &&
          x < tr.plotRight - 44 &&
          y > tr.plotTop + 26 &&
          y < tr.plotBottom - 36
        ) {
          // Place isobar labels cleanly along upper-band diagonal
          const dist = Math.abs(y - labelTargetY);
          if (!labelPt || dist < labelPt.dist) {
            const ang = Math.atan2(y - prevPt.y, x - prevPt.x);
            labelPt = { x, y, ang, dist };
          }
        }
        prevPt = { x, y };
      }
      ctx.stroke();

      if (labelPt) {
        const txt = `P=${p}`;
        ctx.save();
        ctx.translate(labelPt.x, labelPt.y);
        ctx.rotate(labelPt.ang);
        ctx.fillStyle = '#FFFFFF';
        const tw = ctx.measureText(txt).width;
        ctx.fillRect(-tw / 2 - 2, -5.5, tw + 4, 11);
        ctx.fillStyle = `rgba(0, 107, 78, ${0.9 * alpha})`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(txt, 0, 0);
        ctx.restore();
      }
    }
  }

  // 3. Constant Density / Specific Volume Curves (Isochores — steeper purple dashed!)
  if (layers.isochores) {
    const densities = isSI
      ? [0.25, 0.5, 0.8, 1.2, 1.8, 2.8, 4.5, 7.0]
      : [0.015, 0.03, 0.05, 0.075, 0.12, 0.2, 0.35, 0.55];

    ctx.lineWidth = 0.8;
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = `rgba(109, 40, 217, ${0.42 * alpha})`;
    ctx.font = '600 8.5px "IBM Plex Mono", monospace';
    const targetY = tr.plotTop + 0.84 * (tr.plotBottom - tr.plotTop);

    for (const rho of densities) {
      ctx.beginPath();
      let started = false;
      let labelPt: { x: number; y: number; ang: number; dist: number } | null = null;
      let prevPt: { x: number; y: number } | null = null;
      const steps = 48;

      for (let k = 0; k <= steps; k++) {
        const s = tr.sMin + (k / steps) * (tr.sMax - tr.sMin);
        const t = airIsochoreTempAtS(s, rho, unit, gamma);
        const x = tr.sToX(s);
        const y = tr.tToY(t);
        if (y < tr.plotTop - 80 || y > tr.plotBottom + 80) {
          prevPt = null;
          continue;
        }
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
        if (
          prevPt &&
          x > tr.plotLeft + 46 &&
          x < tr.plotRight - 44 &&
          y > tr.plotTop + 34 &&
          y < tr.plotBottom - 18
        ) {
          const dist = Math.abs(y - targetY);
          if (!labelPt || dist < labelPt.dist) {
            const ang = Math.atan2(y - prevPt.y, x - prevPt.x);
            labelPt = { x, y, ang, dist };
          }
        }
        prevPt = { x, y };
      }
      ctx.stroke();

      if (labelPt) {
        const txt = `ρ=${rho}`;
        ctx.save();
        ctx.translate(labelPt.x, labelPt.y);
        ctx.rotate(labelPt.ang);
        ctx.fillStyle = '#FFFFFF';
        const tw = ctx.measureText(txt).width;
        ctx.fillRect(-tw / 2 - 2, -5.5, tw + 4, 11);
        ctx.fillStyle = `rgba(109, 40, 217, ${0.88 * alpha})`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(txt, 0, 0);
        ctx.restore();
      }
    }
    ctx.setLineDash([]);
  }

  ctx.restore(); // End clip

  // 4. Outer Engineering Frame
  ctx.strokeStyle = CHART_GREEN;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(tr.plotLeft, tr.plotTop, tr.plotRight - tr.plotLeft, tr.plotBottom - tr.plotTop);

  // 5. X-Axis Labels (Bottom & Top: Specific Entropy s)
  ctx.fillStyle = '#1C1917';
  ctx.font = '600 10px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  const sDecimals = sMajor < 0.05 ? 3 : 2;
  for (let s = sStartMajor; s <= tr.sMax + 1e-6; s += sMajor) {
    const x = tr.sToX(s);
    if (x < tr.plotLeft - 2 || x > tr.plotRight + 2) continue;
    const lbl = s.toFixed(sDecimals);
    ctx.fillText(lbl, x, tr.plotBottom + 14);
    ctx.fillText(lbl, x, tr.plotTop - 8);
  }
  ctx.font = '700 11px "IBM Plex Sans", sans-serif';
  ctx.fillStyle = CHART_GREEN;
  ctx.fillText(
    `SPECIFIC ENTROPY, s (${isSI ? 'kJ/(kg·K)' : 'Btu/(lbm·°R)'})`,
    (tr.plotLeft + tr.plotRight) / 2,
    tr.height - 10
  );

  // 6. Left Y-Axis: Temperature T (°C or °F) + Right Y-Axis: Enthalpy h = c_p·T_abs
  const cpSi = airCpSi(gamma);
  ctx.font = '600 10px "IBM Plex Mono", monospace';
  for (let t = tStartMajor; t <= tr.tMax + 1e-6; t += tMajor) {
    const y = tr.tToY(t);
    if (y < tr.plotTop - 2 || y > tr.plotBottom + 2) continue;
    ctx.fillStyle = '#1C1917';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(t)}°`, tr.plotLeft - 6, y);

    if (layers.enthalpyScale) {
      const tK = unitTToK(t, unit);
      const hSi = cpSi * tK;
      const hDisp = isSI ? hSi : hSi / 2.326;
      ctx.fillStyle = '#9A3412';
      ctx.textAlign = 'left';
      ctx.fillText(`${Math.round(hDisp)}`, tr.plotRight + 6, y);
    }
  }

  // Left Rotated Axis Title (Temperature)
  ctx.save();
  ctx.translate(15, (tr.plotTop + tr.plotBottom) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.font = '700 11px "IBM Plex Sans", sans-serif';
  ctx.fillStyle = CHART_GREEN;
  ctx.textAlign = 'center';
  ctx.fillText(`TEMPERATURE, T (${isSI ? '°C' : '°F'})`, 0, 0);
  ctx.restore();

  // Right Rotated Axis Title (Ideal-Gas Enthalpy h = cp·T)
  if (layers.enthalpyScale) {
    ctx.save();
    ctx.translate(tr.width - 13, (tr.plotTop + tr.plotBottom) / 2);
    ctx.rotate(Math.PI / 2);
    ctx.font = '700 10.5px "IBM Plex Sans", sans-serif';
    ctx.fillStyle = '#9A3412';
    ctx.textAlign = 'center';
    ctx.fillText(`ENTHALPY, h (${isSI ? 'kJ/kg' : 'Btu/lbm'})`, 0, 0);
    ctx.restore();
  }

  // Title Banner (Top-Left inside plot)
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.93)';
  ctx.fillRect(tr.plotLeft + 8, tr.plotTop + 7, 232, 32);
  ctx.strokeStyle = 'rgba(0, 107, 78, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(tr.plotLeft + 8, tr.plotTop + 7, 232, 32);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = CHART_GREEN;
  ctx.font = '700 11px "IBM Plex Sans", sans-serif';
  ctx.fillText(`TEMPERATURE–ENTROPY (AIR · ${unit})`, tr.plotLeft + 15, tr.plotTop + 12);
  ctx.fillStyle = '#5E5952';
  ctx.font = '500 9.5px "IBM Plex Mono", monospace';
  ctx.fillText(
    `Ideal Gas Air • γ=${gamma.toFixed(2)} • cp=${isSI ? cpSi.toFixed(3) + ' kJ/kg·K' : (cpSi / 4.1868).toFixed(3) + ' Btu/lb·R'}`,
    tr.plotLeft + 15,
    tr.plotTop + 26
  );
  ctx.restore();

  ctx.restore();
}

function drawCurvedIsobarProcess(
  ctx: CanvasRenderingContext2D,
  tr: TsTransform,
  sStart: number,
  sEnd: number,
  pVal: number,
  unit: UnitSystem,
  gamma: number,
  color: string,
  label: string,
  labelOffsetY: number,
  labelFrac = 0.5
) {
  const steps = 36;
  const pts: { x: number; y: number }[] = [];
  for (let k = 0; k <= steps; k++) {
    const s = sStart + (k / steps) * (sEnd - sStart);
    const t = airIsobarTempAtS(s, pVal, unit, gamma);
    pts.push({ x: tr.sToX(s), y: tr.tToY(t) });
  }

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.stroke();

  // Midpoint Arrowhead along exact curve tangent
  const midIdx = Math.floor(steps / 2);
  const pPrev = pts[Math.max(0, midIdx - 1)];
  const pMid = pts[midIdx];
  const pNext = pts[Math.min(steps, midIdx + 1)];
  const ang = Math.atan2(pNext.y - pPrev.y, pNext.x - pPrev.x);
  const head = 7;
  ctx.beginPath();
  ctx.moveTo(pMid.x + head * Math.cos(ang), pMid.y + head * Math.sin(ang));
  ctx.lineTo(pMid.x - head * Math.cos(ang - 0.5), pMid.y - head * Math.sin(ang - 0.5));
  ctx.lineTo(pMid.x - head * Math.cos(ang + 0.5), pMid.y - head * Math.sin(ang + 0.5));
  ctx.closePath();
  ctx.fill();

  // Label Pill at labelFrac along curve (with true canvas subscripts!)
  const lblIdx = Math.max(1, Math.min(steps - 1, Math.round(steps * labelFrac)));
  const pLbl = pts[lblIdx];
  const baseFont = '700 9.5px "IBM Plex Mono", monospace';
  const subFont = '700 7.2px "IBM Plex Mono", monospace';
  const tw = measureCanvasSubText(ctx, label, baseFont, subFont);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fillRect(pLbl.x - tw / 2 - 4, pLbl.y + labelOffsetY - 7.5, tw + 8, 15);
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  fillCanvasSubText(ctx, label, pLbl.x, pLbl.y + labelOffsetY - 0.5, baseFont, subFont, 'center');
  ctx.restore();
}

function drawStraightProcess(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  dashed: boolean,
  label?: string,
  labelSide: 'left' | 'right' = 'right'
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = dashed ? 1.7 : 2.6;
  if (dashed) ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);

  const mx = 0.5 * (x1 + x2);
  const my = 0.5 * (y1 + y2);
  if (!dashed) {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const head = 7;
    ctx.beginPath();
    ctx.moveTo(mx + head * Math.cos(ang), my + head * Math.sin(ang));
    ctx.lineTo(mx - head * Math.cos(ang - 0.5), my - head * Math.sin(ang - 0.5));
    ctx.lineTo(mx - head * Math.cos(ang + 0.5), my - head * Math.sin(ang + 0.5));
    ctx.closePath();
    ctx.fill();
  }

  if (label) {
    ctx.font = '700 10px "IBM Plex Mono", monospace';
    const tw = ctx.measureText(label).width;
    const lx = labelSide === 'right' ? mx + 9 : mx - tw - 17;
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    ctx.fillRect(lx, my - 7.5, tw + 8, 15);
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, lx + 4, my);
  }
  ctx.restore();
}

function drawNodeBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  color: string,
  dx: number,
  dy: number
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();

  ctx.font = '700 10px "IBM Plex Mono", monospace';
  const tw = ctx.measureText(label).width;
  const bx = x + dx;
  const by = y + dy;
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.fillRect(bx - tw / 2 - 4, by - 7.5, tw + 8, 15);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.1;
  ctx.strokeRect(bx - tw / 2 - 4, by - 7.5, tw + 8, 15);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, bx, by + 0.5);
  ctx.restore();
}

export const TsChartCanvas: React.FC<TsChartCanvasProps> = ({
  lang,
  unit,
  darkChrome,
  cycle,
  acm,
  inspectedState,
  onSelectPoint,
}) => {
  const isTh = lang === 'th';
  const isSI = unit === 'SI';
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const baseCacheRef = useRef<{ key: string; canvas: HTMLCanvasElement } | null>(null);

  const [size, setSize] = useState({ width: 760, height: 480 });
  const [viewport, setViewport] = useState<TsViewport>({ zoom: 1, panX: 0, panY: 0 });
  const [layers, setLayers] = useState<TsLayerToggles>({
    isobars: true,
    isochores: true,
    enthalpyScale: true,
    areaShading: true,
    dimGrid: false,
  });
  const [hoverState, setHoverState] = useState<AirTsState | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const dragRef = useRef({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    origPanX: 0,
    origPanY: 0,
  });

  // Reset viewport when unit changes so cycle stays centered cleanly
  useEffect(() => {
    setViewport({ zoom: 1, panX: 0, panY: 0 });
  }, [unit]);

  // Responsive ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 120 && rect.height > 120) {
        setSize({ width: Math.round(rect.width), height: Math.round(rect.height) });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const transform = useMemo(
    () => buildTsTransform(size.width, size.height, cycle.bounds, viewport),
    [size.width, size.height, cycle.bounds, viewport]
  );

  const clampViewport = useCallback(
    (vp: TsViewport): TsViewport => {
      const zoom = Math.max(1, Math.min(5, vp.zoom));
      if (zoom <= 1.01) return { zoom: 1, panX: 0, panY: 0 };
      const maxPanX = (size.width - 118) * (zoom - 1);
      const maxPanY = (size.height - 88) * (zoom - 1);
      return {
        zoom,
        panX: Math.min(20, Math.max(-maxPanX - 20, vp.panX)),
        panY: Math.min(20, Math.max(-maxPanY - 20, vp.panY)),
      };
    },
    [size.width, size.height]
  );

  // Wheel Zoom
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      setViewport((prev) => {
        const nextZoom = Math.max(1, Math.min(5, prev.zoom * factor));
        const ratio = nextZoom / prev.zoom;
        const padLeft = 58;
        const padTop = 42;
        return clampViewport({
          zoom: nextZoom,
          panX: cx - padLeft - (cx - padLeft - prev.panX) * ratio,
          panY: cy - padTop - (cy - padTop - prev.panY) * ratio,
        });
      });
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [clampViewport]);

  // High-DPI Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(size.width * dpr);
    canvas.height = Math.round(size.height * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cacheKey = [
      unit,
      cycle.gamma.toFixed(3),
      cycle.bounds.tMin,
      cycle.bounds.tMax,
      cycle.bounds.sMin.toFixed(3),
      cycle.bounds.sMax.toFixed(3),
      size.width,
      size.height,
      dpr.toFixed(2),
      viewport.zoom.toFixed(4),
      viewport.panX.toFixed(1),
      viewport.panY.toFixed(1),
      layers.isobars,
      layers.isochores,
      layers.enthalpyScale,
      layers.dimGrid,
    ].join('|');

    let baseCanvas: HTMLCanvasElement;
    if (baseCacheRef.current?.key === cacheKey) {
      baseCanvas = baseCacheRef.current.canvas;
    } else {
      baseCanvas = document.createElement('canvas');
      baseCanvas.width = canvas.width;
      baseCanvas.height = canvas.height;
      const bCtx = baseCanvas.getContext('2d');
      if (bCtx) {
        bCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawBaseTsChart(bCtx, transform, unit, cycle.gamma, layers);
      }
      baseCacheRef.current = { key: cacheKey, canvas: baseCanvas };
    }

    ctx.drawImage(baseCanvas, 0, 0, size.width, size.height);

    // Overlay inside plot clip
    ctx.save();
    ctx.beginPath();
    ctx.rect(
      transform.plotLeft,
      transform.plotTop,
      transform.plotRight - transform.plotLeft,
      transform.plotBottom - transform.plotTop
    );
    ctx.clip();

    const { s1, s2s, s2, s3, s4s, s4, hasActual, pLow, pHigh, gamma } = cycle;
    const x1 = transform.sToX(s1.s);
    const y1 = transform.tToY(s1.t);
    const x2s = transform.sToX(s2s.s);
    const y2s = transform.tToY(s2s.t);
    const x2 = transform.sToX(s2.s);
    const y2 = transform.tToY(s2.t);
    const x3 = transform.sToX(s3.s);
    const y3 = transform.tToY(s3.t);
    const x4s = transform.sToX(s4s.s);
    const y4s = transform.tToY(s4s.t);
    const x4 = transform.sToX(s4.s);
    const y4 = transform.tToY(s4.t);

    // Optional Thermodynamic Area Shading: q_L = ∫ T ds under 4 -> 1!
    if (layers.areaShading) {
      // Shaded area under 4 -> 1 (Cabin Cooling Effect q_L)
      ctx.save();
      ctx.beginPath();
      const sStartQ = s4.s;
      const sEndQ = s1.s;
      const stepsQ = 28;
      ctx.moveTo(transform.sToX(sStartQ), transform.plotBottom);
      for (let k = 0; k <= stepsQ; k++) {
        const s = sStartQ + (k / stepsQ) * (sEndQ - sStartQ);
        const t = airIsobarTempAtS(s, pLow, unit, gamma);
        ctx.lineTo(transform.sToX(s), transform.tToY(t));
      }
      ctx.lineTo(transform.sToX(sEndQ), transform.plotBottom);
      ctx.closePath();
      ctx.fillStyle = 'rgba(29, 78, 216, 0.08)';
      ctx.fill();

      // Subtle enclosed cycle area tint (4 -> 1 -> 2 -> 3 -> 4)
      ctx.beginPath();
      ctx.moveTo(x4, y4);
      for (let k = 1; k <= stepsQ; k++) {
        const s = s4.s + (k / stepsQ) * (s1.s - s4.s);
        ctx.lineTo(transform.sToX(s), transform.tToY(airIsobarTempAtS(s, pLow, unit, gamma)));
      }
      ctx.lineTo(x2, y2);
      for (let k = 1; k <= stepsQ; k++) {
        const s = s2.s + (k / stepsQ) * (s3.s - s2.s);
        ctx.lineTo(transform.sToX(s), transform.tToY(airIsobarTempAtS(s, pHigh, unit, gamma)));
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(194, 89, 26, 0.07)';
      ctx.fill();
      ctx.restore();
    }

    // Highlighted Active Isobars P_low & P_high faintly extended beyond cycle
    for (const activeP of [
      { p: pLow, color: 'rgba(29, 78, 216, 0.28)' },
      { p: pHigh, color: 'rgba(15, 76, 58, 0.28)' },
    ]) {
      ctx.save();
      ctx.strokeStyle = activeP.color;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      const nExt = 44;
      for (let k = 0; k <= nExt; k++) {
        const s = transform.sMin + (k / nExt) * (transform.sMax - transform.sMin);
        const t = airIsobarTempAtS(s, activeP.p, unit, gamma);
        const px = transform.sToX(s);
        const py = transform.tToY(t);
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    const pUnit = isSI ? 'kPa' : 'psia';
    const tUnit = isSI ? '°C' : '°F';

    // 4 -> 1: Constant P_low Cabin Cooling (q_L)
    drawCurvedIsobarProcess(
      ctx,
      transform,
      s4.s,
      s1.s,
      pLow,
      unit,
      gamma,
      '#1D4ED8',
      `q_L=${acm.qL.toFixed(1)} (${pLow.toFixed(0)} ${pUnit})`,
      62,
      0.52
    );

    // 2 -> 3: Constant P_high Heat Exchanger Cooling (q_H)
    drawCurvedIsobarProcess(
      ctx,
      transform,
      s2.s,
      s3.s,
      pHigh,
      unit,
      gamma,
      '#0F4C3A',
      `HX (${pHigh.toFixed(0)} ${pUnit})`,
      -17,
      0.72
    );

    // 1 -> 2s (Isentropic) & 1 -> 2 (Actual Compressor)
    if (hasActual) {
      drawStraightProcess(ctx, x1, y1, x2s, y2s, '#64748B', true);
      drawStraightProcess(ctx, x1, y1, x2, y2, '#C2591A', false, 'Comp', 'right');
    } else {
      drawStraightProcess(ctx, x1, y1, x2s, y2s, '#C2591A', false, 'Comp (s=c)', 'right');
    }

    // 3 -> 4s (Isentropic) & 3 -> 4 (Actual Turbine)
    if (hasActual) {
      drawStraightProcess(ctx, x3, y3, x4s, y4s, '#64748B', true);
      drawStraightProcess(ctx, x3, y3, x4, y4, '#0D9488', false, 'Turb', 'right');
    } else {
      drawStraightProcess(ctx, x3, y3, x4s, y4s, '#0D9488', false, 'Turb (s=c)', 'left');
    }

    // State Badges (cleanly offset so zero overlap with curves or grid labels)
    drawNodeBadge(ctx, x1, y1, `1 (${s1.t.toFixed(0)}${tUnit})`, '#1D4ED8', 38, 6);
    if (hasActual) {
      drawNodeBadge(ctx, x2s, y2s, '2s', '#64748B', -18, -14);
      drawNodeBadge(ctx, x2, y2, `2 (${s2.t.toFixed(0)}${tUnit})`, '#C2591A', 30, -14);
    } else {
      drawNodeBadge(ctx, x2s, y2s, `2 (${s2s.t.toFixed(0)}${tUnit})`, '#C2591A', 30, -14);
    }
    drawNodeBadge(ctx, x3, y3, `3 (${s3.t.toFixed(0)}${tUnit})`, '#0F4C3A', -36, -12);
    if (hasActual) {
      drawNodeBadge(ctx, x4s, y4s, '4s', '#64748B', -20, -2);
      drawNodeBadge(ctx, x4, y4, `4 (${s4.t.toFixed(1)}${tUnit})`, '#0D9488', 26, 16);
    } else {
      drawNodeBadge(ctx, x4s, y4s, `4 (${s4s.t.toFixed(1)}${tUnit})`, '#0D9488', -34, 14);
    }

    // Inspected Point P Marker
    if (inspectedState) {
      const ix = transform.sToX(inspectedState.s);
      const iy = transform.tToY(inspectedState.t);
      ctx.save();
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.45)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(ix, transform.plotTop);
      ctx.lineTo(ix, transform.plotBottom);
      ctx.moveTo(transform.plotLeft, iy);
      ctx.lineTo(transform.plotRight, iy);
      ctx.stroke();
      ctx.setLineDash([]);
      drawNodeBadge(ctx, ix, iy, 'P', '#DC2626', 14, -14);
      ctx.restore();
    }

    // Live Hover Crosshair
    if (hoverState) {
      const hx = transform.sToX(hoverState.s);
      const hy = transform.tToY(hoverState.t);
      ctx.save();
      ctx.strokeStyle = 'rgba(15, 76, 58, 0.52)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(hx, transform.plotTop);
      ctx.lineTo(hx, transform.plotBottom);
      ctx.moveTo(transform.plotLeft, hy);
      ctx.lineTo(transform.plotRight, hy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(hx, hy, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#0F4C3A';
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }, [size, transform, unit, cycle, acm, layers, inspectedState, hoverState]);

  const stateAtPointer = useCallback(
    (clientX: number, clientY: number): AirTsState | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      if (
        x < transform.plotLeft ||
        x > transform.plotRight ||
        y < transform.plotTop ||
        y > transform.plotBottom
      ) {
        return null;
      }
      const sVal = transform.xToS(x);
      const tVal = transform.yToT(y);
      return solveAirFromTS(tVal, sVal, unit, cycle.gamma);
    },
    [transform, unit, cycle.gamma]
  );

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: viewport.panX,
      origPanY: viewport.panY,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 4 && viewport.zoom > 1.01) {
        dragRef.current.moved = true;
        setIsDragging(true);
        setViewport((prev) =>
          clampViewport({
            ...prev,
            panX: dragRef.current.origPanX + dx,
            panY: dragRef.current.origPanY + dy,
          })
        );
      }
    }
    setHoverState(stateAtPointer(e.clientX, e.clientY));
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragRef.current.active && !dragRef.current.moved) {
      const st = stateAtPointer(e.clientX, e.clientY);
      if (st) onSelectPoint(st);
    }
    dragRef.current.active = false;
    setIsDragging(false);
  };

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `ts-chart-acm-${unit.toLowerCase()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const displaySt = hoverState ?? inspectedState ?? cycle.s4;
  const copyVal = (key: string, txt: string) => {
    navigator.clipboard?.writeText(txt).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1400);
  };

  return (
    <div className="studio-card flex flex-col overflow-hidden rounded-xl">
      {/* Top Interactive Layer & Zoom Bar (Matching Psychrometric & P-h Charts!) */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b px-3 py-1.5 ${
          darkChrome
            ? 'border-[#262e2a] bg-[#161a18] text-[#d5ded9]'
            : 'border-[#e3ded2] bg-[#f7f4ed] text-[#44403c]'
        }`}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded bg-[#f8ede5] px-2 py-0.5 font-mono-num text-[10.5px] font-bold text-[#c2591a] dark:bg-[#2a211c] dark:text-[#e58344]">
            T–s · AIR (ACM)
          </span>
          <span className={`h-4 w-px ${darkChrome ? 'bg-[#28302c]' : 'bg-[#dcd6c8]'}`} />
          {(
            [
              { key: 'isobars', label: isTh ? 'ความดัน P' : 'Isobars P' },
              { key: 'isochores', label: isTh ? 'ความหนาแน่น ρ' : 'Density ρ' },
              { key: 'enthalpyScale', label: isTh ? 'แกนเอนทาลปี h' : 'Enthalpy h' },
              { key: 'areaShading', label: isTh ? <>พื้นที่ <Sub base="q" sub="L" /></> : <>Area <Sub base="q" sub="L" /></> },
              { key: 'dimGrid', label: isTh ? 'หรี่ตาราง' : 'Dim Grid' },
            ] as const
          ).map((item) => {
            const on = layers[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setLayers((prev) => ({ ...prev, [item.key]: !prev[item.key] }))}
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                  on
                    ? item.key === 'dimGrid'
                      ? 'bg-[#c2591a] text-white'
                      : 'bg-[#0f4c3a] text-[#fcfbf8] dark:bg-[#2e9e79] dark:text-[#0c1411]'
                    : darkChrome
                      ? 'bg-[#1e2421] text-[#8d9691] hover:text-white'
                      : 'bg-[#fcfbf8] text-[#5e5952] ring-1 ring-[#e3ded2] hover:bg-[#efeae0]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Zoom + PNG Export */}
        <div className="flex items-center gap-1.5">
          <div
            className={`flex items-center gap-0.5 rounded-lg border p-0.5 ${
              darkChrome ? 'border-[#28302c] bg-[#101312]' : 'border-[#e3ded2] bg-[#fcfbf8]'
            }`}
          >
            <button
              type="button"
              onClick={() =>
                setViewport((p) => clampViewport({ ...p, zoom: Math.min(5, p.zoom * 1.25) }))
              }
              className="rounded p-1 hover:bg-emerald-500/15"
              title="Zoom In"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[36px] text-center font-mono-num text-[10px] font-semibold">
              {Math.round(viewport.zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() =>
                setViewport((p) => clampViewport({ ...p, zoom: Math.max(1, p.zoom / 1.25) }))
              }
              className="rounded p-1 hover:bg-emerald-500/15"
              title="Zoom Out"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewport({ zoom: 1, panX: 0, panY: 0 })}
              className="rounded p-1 hover:bg-emerald-500/15"
              title="Reset Zoom"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={handleExportPng}
            title={isTh ? 'บันทึกภาพ PNG' : 'Export PNG'}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold ${
              darkChrome
                ? 'border-[#28302c] bg-[#101312] hover:bg-[#1e2421]'
                : 'border-[#e3ded2] bg-[#fcfbf8] hover:bg-[#efeae0]'
            }`}
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">PNG</span>
          </button>
        </div>
      </div>

      {/* High-DPI Canvas Container */}
      <div
        ref={containerRef}
        className="relative h-[420px] w-full flex-1 overflow-hidden bg-white sm:h-[490px] xl:min-h-[510px]"
      >
        <canvas
          ref={canvasRef}
          style={{ width: size.width, height: size.height }}
          className={`block touch-none bg-white ${isDragging ? 'cursor-grabbing' : 'cursor-crosshair'}`}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={() => {
            dragRef.current.active = false;
            setIsDragging(false);
            setHoverState(null);
          }}
          aria-label="Interactive Air Temperature-Entropy T-s Chart"
        />
      </div>

      {/* Bottom Click-to-Copy Quick-Readout Strip */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-t px-3 py-1.5 text-[11.5px] ${
          darkChrome
            ? 'border-[#262e2a] bg-[#161a18] text-[#e6e4dd]'
            : 'border-[#e3ded2] bg-[#fcfbf8] text-[#1c1917]'
        }`}
      >
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono-num">
          <span
            className={`rounded px-1.5 py-0.5 font-sans text-[10px] font-bold ${
              hoverState
                ? 'bg-[#edf4f0] text-[#0f4c3a] dark:bg-[#1d2b25] dark:text-[#6ee7b7]'
                : 'bg-[#f8ede5] text-[#c2591a] dark:bg-[#332118] dark:text-[#f0a573]'
            }`}
          >
            {hoverState ? (isTh ? 'เมาส์' : 'Hover') : inspectedState ? 'P' : isTh ? 'จุด 4 (ลมเย็น)' : 'Pt 4 (Cold Air)'}
          </span>

          {[
            { k: 'T', v: `${displaySt.t.toFixed(1)}°${isSI ? 'C' : 'F'} (${displaySt.tAbs.toFixed(1)}${isSI ? 'K' : '°R'})`, raw: displaySt.t.toFixed(1) },
            { k: 's', v: `${displaySt.s.toFixed(3)}`, raw: displaySt.s.toFixed(4) },
            { k: 'P', v: `${displaySt.p.toFixed(1)} ${isSI ? 'kPa' : 'psia'}`, raw: displaySt.p.toFixed(2) },
            { k: 'h', v: `${displaySt.h.toFixed(1)} ${isSI ? 'kJ/kg' : 'Btu/lb'}`, raw: displaySt.h.toFixed(2) },
            { k: 'ρ', v: `${displaySt.rho.toFixed(3)} ${isSI ? 'kg/m³' : 'lb/ft³'}`, raw: displaySt.rho.toFixed(3) },
          ].map((item) => (
            <button
              key={item.k}
              type="button"
              onClick={() => copyVal(item.k, item.raw)}
              title={isTh ? 'คลิกเพื่อคัดลอก' : 'Click to copy'}
              className="rounded px-1 py-0.5 hover:bg-[#f2eee6] dark:hover:bg-[#222925]"
            >
              <b className="text-[#0f4c3a] dark:text-[#6ee7b7]">{item.k}</b>{' '}
              <span>{copiedKey === item.k ? '✓' : item.v}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() =>
            copyVal(
              'ALL',
              `Air T-s: T=${displaySt.t.toFixed(1)}°${isSI ? 'C' : 'F'} (${displaySt.tAbs.toFixed(1)}${isSI ? 'K' : '°R'}), s=${displaySt.s.toFixed(4)}, P=${displaySt.p.toFixed(2)} ${isSI ? 'kPa' : 'psia'}, h=${displaySt.h.toFixed(1)} ${isSI ? 'kJ/kg' : 'Btu/lb'}, rho=${displaySt.rho.toFixed(3)}`
            )
          }
          className="inline-flex items-center gap-1 rounded-md border border-[#ddd7c8] bg-[#f7f4ed] px-2 py-0.5 text-[11px] font-semibold text-[#44403c] hover:bg-[#efeae0] dark:border-[#2b342f] dark:bg-[#1e2421] dark:text-[#d5ded9]"
        >
          {copiedKey === 'ALL' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          <span>{copiedKey === 'ALL' ? (isTh ? 'คัดลอกแล้ว' : 'Copied') : (isTh ? 'คัดลอก' : 'Copy')}</span>
        </button>
      </div>
    </div>
  );
};
