import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, Minus, Plus, RotateCcw } from 'lucide-react';
import { UnitSystem } from '../lib/psychrometrics';
import {
  AutoVccCycleSolution,
  REFRIGERANTS,
  RefrigerantId,
  RefrigerantState,
  enthalpyAtPT,
  satAtTempC,
  siHToUnit,
  siPToUnit,
  siSToUnit,
  siTToUnit,
  solveRefrigerantFromPH,
  solveSuperheatedAtPRho,
  solveSuperheatedAtPS,
  unitTToSi,
} from '../lib/refrigerantProps';
import { Language } from '../i18n/types';
import { fillCanvasSubText, measureCanvasSubText } from './MathExpr';

export interface PhLayerToggles {
  isotherms: boolean;
  quality: boolean;
  isentropes: boolean;
  density: boolean;
  dimGrid: boolean;
}

interface PhChartCanvasProps {
  lang: Language;
  unit: UnitSystem;
  darkChrome: boolean;
  refrigerant: RefrigerantId;
  onRefrigerantChange: (r: RefrigerantId) => void;
  /** Optional live VCC cycle plotted on the real P-h coordinates */
  cycle: AutoVccCycleSolution | null;
  /** Optional custom clicked/inspected state */
  inspectedState: RefrigerantState | null;
  onSelectPoint: (st: RefrigerantState) => void;
}

interface PhViewport {
  zoom: number;
  panX: number;
  panY: number;
}

interface PhTransform {
  width: number;
  height: number;
  plotLeft: number;
  plotRight: number;
  plotTop: number;
  plotBottom: number;
  hMin: number;
  hMax: number;
  logPMin: number;
  logPMax: number;
  hToX: (h: number) => number;
  pToY: (p: number) => number;
  xToH: (x: number) => number;
  yToP: (y: number) => number;
}

const CHART_GREEN = '#006B4E';

function buildPhTransform(
  width: number,
  height: number,
  refId: RefrigerantId,
  unit: UnitSystem,
  vp: PhViewport
): PhTransform {
  const range = REFRIGERANTS[refId].chartRange[unit];
  const padLeft = 58;
  const padRight = 54;
  const padTop = 42;
  const padBottom = 46;

  const baseW = Math.max(120, width - padLeft - padRight);
  const baseH = Math.max(120, height - padTop - padBottom);

  const plotLeft = padLeft + vp.panX;
  const plotRight = plotLeft + baseW * vp.zoom;
  const plotTop = padTop + vp.panY;
  const plotBottom = plotTop + baseH * vp.zoom;

  const logPMin = Math.log10(range.pMin);
  const logPMax = Math.log10(range.pMax);

  const hToX = (h: number) =>
    plotLeft + ((h - range.hMin) / (range.hMax - range.hMin)) * (plotRight - plotLeft);
  const pToY = (p: number) => {
    const lp = Math.log10(Math.max(range.pMin * 0.5, p));
    return plotBottom - ((lp - logPMin) / (logPMax - logPMin)) * (plotBottom - plotTop);
  };
  const xToH = (x: number) =>
    range.hMin + ((x - plotLeft) / (plotRight - plotLeft)) * (range.hMax - range.hMin);
  const yToP = (y: number) => {
    const frac = (plotBottom - y) / (plotBottom - plotTop);
    return Math.pow(10, logPMin + frac * (logPMax - logPMin));
  };

  return {
    width,
    height,
    plotLeft,
    plotRight,
    plotTop,
    plotBottom,
    hMin: range.hMin,
    hMax: range.hMax,
    logPMin,
    logPMax,
    hToX,
    pToY,
    xToH,
    yToP,
  };
}

function renderBasePhChart(
  ctx: CanvasRenderingContext2D,
  tr: PhTransform,
  refId: RefrigerantId,
  unit: UnitSystem,
  layers: PhLayerToggles
) {
  const spec = REFRIGERANTS[refId];
  const isSI = unit === 'SI';
  const alpha = layers.dimGrid ? 0.3 : 1.0;

  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, tr.width, tr.height);

  // Clip region for interior grid & curves
  ctx.save();
  ctx.beginPath();
  ctx.rect(tr.plotLeft, tr.plotTop, tr.plotRight - tr.plotLeft, tr.plotBottom - tr.plotTop);
  ctx.clip();

  // 1. Vertical Enthalpy Grid (major & minor)
  const hMinor = isSI ? 10 : 5;
  const hMajor = isSI ? 50 : 20;
  for (let h = tr.hMin; h <= tr.hMax + 0.01; h += hMinor) {
    const isMaj = Math.abs(h % hMajor) < 0.01;
    const x = tr.hToX(h);
    ctx.beginPath();
    ctx.moveTo(x, tr.plotTop);
    ctx.lineTo(x, tr.plotBottom);
    ctx.strokeStyle = isMaj
      ? `rgba(0, 107, 78, ${0.3 * alpha})`
      : `rgba(0, 107, 78, ${0.1 * alpha})`;
    ctx.lineWidth = isMaj ? 0.85 : 0.45;
    ctx.stroke();
  }

  // 2. Horizontal Logarithmic Pressure Grid (1..9 per decade)
  const decMin = Math.floor(tr.logPMin);
  const decMax = Math.ceil(tr.logPMax);
  for (let d = decMin; d <= decMax; d++) {
    const base = Math.pow(10, d);
    for (let m = 1; m <= 9; m++) {
      const p = m * base;
      if (p < Math.pow(10, tr.logPMin) * 0.99 || p > Math.pow(10, tr.logPMax) * 1.01) continue;
      const y = tr.pToY(p);
      const isMaj = m === 1 || m === 2 || m === 4;
      ctx.beginPath();
      ctx.moveTo(tr.plotLeft, y);
      ctx.lineTo(tr.plotRight, y);
      ctx.strokeStyle = isMaj
        ? `rgba(0, 107, 78, ${m === 1 ? 0.36 * alpha : 0.22 * alpha})`
        : `rgba(0, 107, 78, ${0.1 * alpha})`;
      ctx.lineWidth = m === 1 ? 0.95 : isMaj ? 0.65 : 0.4;
      ctx.stroke();
    }
  }

  // Build dense saturation dome points
  const tMinSatC = spec.satTable[0].tC;
  const tCritC = spec.tcK - 273.15;
  const domeSamples = 95;
  const liqPts: Array<{ x: number; y: number; h: number; p: number; tC: number }> = [];
  const vapPts: Array<{ x: number; y: number; h: number; p: number; tC: number }> = [];

  for (let i = 0; i <= domeSamples; i++) {
    // Cluster samples denser near critical point for ultra-smooth top dome
    const u = i / domeSamples;
    const tC = tMinSatC + (tCritC - tMinSatC) * (1 - Math.pow(1 - u, 1.8));
    const sat = satAtTempC(refId, tC);
    const p = siPToUnit(sat.pKpa, unit);
    const hf = siHToUnit(sat.hfSi, spec, unit);
    const hg = siHToUnit(sat.hgSi, spec, unit);
    liqPts.push({ x: tr.hToX(hf), y: tr.pToY(p), h: hf, p, tC });
    vapPts.push({ x: tr.hToX(hg), y: tr.pToY(p), h: hg, p, tC });
  }

  // Subtle light-green tint inside the two-phase dome
  ctx.beginPath();
  liqPts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  for (let i = vapPts.length - 1; i >= 0; i--) {
    ctx.lineTo(vapPts[i].x, vapPts[i].y);
  }
  ctx.closePath();
  ctx.fillStyle = `rgba(0, 107, 78, ${0.03 * alpha})`;
  ctx.fill();

  // 3. Quality Lines (x = 0.1 to 0.9 inside dome)
  if (layers.quality) {
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = `rgba(0, 107, 78, ${0.42 * alpha})`;
    ctx.fillStyle = `rgba(0, 107, 78, ${0.82 * alpha})`;
    ctx.font = '600 9px "IBM Plex Mono", monospace';
    for (let qi = 1; qi <= 9; qi++) {
      const q = qi / 10;
      ctx.beginPath();
      let labelPt: { x: number; y: number } | null = null;
      for (let i = 0; i < liqPts.length; i++) {
        const hq = liqPts[i].h + q * (vapPts[i].h - liqPts[i].h);
        const x = tr.hToX(hq);
        const y = liqPts[i].y;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        if (i === 12) labelPt = { x, y };
      }
      ctx.stroke();
      if (labelPt) {
        ctx.save();
        ctx.fillStyle = '#FFFFFF';
        const txt = qi === 5 ? `x=0.5` : `0.${qi}`;
        const tw = ctx.measureText(txt).width;
        ctx.fillRect(labelPt.x - tw / 2 - 2, labelPt.y - 6, tw + 4, 11);
        ctx.fillStyle = `rgba(0, 107, 78, ${0.9 * alpha})`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(txt, labelPt.x, labelPt.y);
        ctx.restore();
      }
    }
  }

  // 4. Constant Temperature Isotherms (Subcooled -> Two-Phase Horizontal -> Superheated!)
  if (layers.isotherms) {
    const tempsUnit = isSI
      ? [-40, -20, 0, 20, 40, 60, 80, 100, 120, 140, 160, 180]
      : [-60, -20, 20, 60, 100, 140, 180, 220, 260, 300, 340];

    ctx.lineWidth = 0.8;
    ctx.strokeStyle = `rgba(180, 83, 9, ${0.42 * alpha})`;
    ctx.font = '600 9px "IBM Plex Mono", monospace';

    for (const tVal of tempsUnit) {
      const tC = unitTToSi(tVal, unit);
      const isBelowCrit = tC < tCritC - 0.5;

      ctx.beginPath();
      let started = false;
      let labelPos: { x: number; y: number } | null = null;

      if (isBelowCrit) {
        const sat = satAtTempC(refId, tC);
        const pSat = siPToUnit(sat.pKpa, unit);
        const hf = siHToUnit(sat.hfSi, spec, unit);
        const hg = siHToUnit(sat.hgSi, spec, unit);

        // Subcooled branch (from pMax down to pSat)
        const pMaxVal = Math.pow(10, tr.logPMax);
        const subSteps = 12;
        for (let k = 0; k <= subSteps; k++) {
          const lp = tr.logPMax - (k / subSteps) * (tr.logPMax - Math.log10(Math.max(1, pSat)));
          const p = Math.pow(10, lp);
          if (p <= pSat) continue;
          const pKpa = isSI ? p : p * 6.894757;
          const hSub = enthalpyAtPT(refId, pKpa, tC, unit, 'liquid').h;
          const x = tr.hToX(hSub);
          const y = tr.pToY(p);
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        // Horizontal inside dome
        const xF = tr.hToX(hf);
        const ySat = tr.pToY(pSat);
        const xG = tr.hToX(hg);
        if (!started) {
          ctx.moveTo(xF, ySat);
          started = true;
        } else {
          ctx.lineTo(xF, ySat);
        }
        ctx.lineTo(xG, ySat);

        // Superheated branch (from pSat down to pMin)
        const supSteps = 22;
        const lpSat = Math.log10(Math.max(Math.pow(10, tr.logPMin), pSat));
        const supTargetIdx = Math.floor(supSteps * 0.78);
        for (let k = 1; k <= supSteps; k++) {
          const lp = lpSat - (k / supSteps) * (lpSat - tr.logPMin);
          const p = Math.pow(10, lp);
          const pKpa = isSI ? p : p * 6.894757;
          const hSup = enthalpyAtPT(refId, pKpa, tC, unit, 'vapor').h;
          const x = tr.hToX(hSup);
          const y = tr.pToY(p);
          ctx.lineTo(x, y);
          if (k === supTargetIdx) {
            labelPos = { x, y };
          }
        }
        if (pMaxVal > pSat * 2 && !labelPos) {
          labelPos = { x: xF, y: ySat };
        }
      } else {
        // Supercritical isotherm (continuous curve from pMax down to pMin)
        const steps = 34;
        const supCritFrac = Math.round(tVal / (isSI ? 20 : 40)) % 2 === 0 ? 0.85 : 0.91;
        for (let k = 0; k <= steps; k++) {
          const lp = tr.logPMax - (k / steps) * (tr.logPMax - tr.logPMin);
          const p = Math.pow(10, lp);
          const pKpa = isSI ? p : p * 6.894757;
          const hSup = enthalpyAtPT(refId, pKpa, tC, unit, 'vapor').h;
          const x = tr.hToX(hSup);
          const y = tr.pToY(p);
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
          if (k === Math.floor(steps * supCritFrac)) {
            labelPos = { x, y };
          }
        }
      }
      ctx.stroke();

      if (labelPos && labelPos.x > tr.plotLeft + 22 && labelPos.x < tr.plotRight - 22) {
        const txt = `${tVal}°${isSI ? 'C' : 'F'}`;
        ctx.save();
        ctx.fillStyle = '#FFFFFF';
        const tw = ctx.measureText(txt).width;
        ctx.fillRect(labelPos.x - tw / 2 - 2, labelPos.y - 5.5, tw + 4, 11);
        ctx.fillStyle = `rgba(154, 52, 18, ${0.88 * alpha})`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(txt, labelPos.x, labelPos.y);
        ctx.restore();
      }
    }
  }

  // 5. Constant Entropy Lines (Isentropes s — slanted curves in superheated vapor!)
  if (layers.isentropes) {
    const sValuesSi = isSI
      ? [1.65, 1.7, 1.75, 1.8, 1.85, 1.9, 1.95, 2.0, 2.05, 2.1, 2.15, 2.2]
      : [1.63, 1.71, 1.8, 1.88, 1.96, 2.05, 2.13, 2.21, 2.3, 2.38];

    ctx.lineWidth = 0.75;
    ctx.strokeStyle = `rgba(2, 132, 199, ${0.44 * alpha})`;
    ctx.font = '600 8.5px "IBM Plex Mono", monospace';
    const targetLogP = tr.logPMin + 0.50 * (tr.logPMax - tr.logPMin);

    for (const sSi of sValuesSi) {
      ctx.beginPath();
      let started = false;
      let labelPt: { x: number; y: number; ang: number; dist: number } | null = null;
      let prevPt: { x: number; y: number } | null = null;
      const steps = 34;

      for (let k = 0; k <= steps; k++) {
        const lp = tr.logPMin + (k / steps) * (tr.logPMax - tr.logPMin);
        const p = Math.pow(10, lp);
        const pKpa = isSI ? p : p * 6.894757;
        const st = solveSuperheatedAtPS(refId, pKpa, sSi, unit);
        if (!st) continue;
        if (st.h < tr.hMin - 20 || st.h > tr.hMax + 20) continue;
        const x = tr.hToX(st.h);
        const y = tr.pToY(st.p);
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
        if (prevPt && x > tr.plotLeft + 34 && x < tr.plotRight - 42 && y > tr.plotTop + 26 && y < tr.plotBottom - 40) {
          const dist = Math.abs(lp - targetLogP);
          if (!labelPt || dist < labelPt.dist) {
            const ang = Math.atan2(y - prevPt.y, x - prevPt.x);
            labelPt = { x, y, ang, dist };
          }
        }
        prevPt = { x, y };
      }
      ctx.stroke();

      if (labelPt) {
        const sDisp = siSToUnit(sSi, spec, unit);
        const txt = `s=${sDisp.toFixed(2)}`;
        ctx.save();
        ctx.translate(labelPt.x, labelPt.y);
        ctx.rotate(labelPt.ang);
        ctx.fillStyle = '#FFFFFF';
        const tw = ctx.measureText(txt).width;
        ctx.fillRect(-tw / 2 - 2, -5.5, tw + 4, 11);
        ctx.fillStyle = `rgba(3, 105, 161, ${0.9 * alpha})`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(txt, 0, 0);
        ctx.restore();
      }
    }
  }

  // 6. Constant Density Lines (ρ in superheated vapor)
  if (layers.density) {
    const rhosUnit = isSI
      ? [1, 2, 5, 10, 20, 40, 80, 150, 300]
      : [0.05, 0.1, 0.2, 0.5, 1, 2, 4, 8, 16];

    ctx.lineWidth = 0.7;
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = `rgba(109, 40, 217, ${0.42 * alpha})`;
    ctx.font = '600 8.5px "IBM Plex Mono", monospace';

    for (const rhoU of rhosUnit) {
      const rhoSi = isSI ? rhoU : rhoU * 16.018463;
      ctx.beginPath();
      let started = false;
      let labelPt: { x: number; y: number } | null = null;
      const steps = 32;

      for (let k = 0; k <= steps; k++) {
        const lp = tr.logPMin + (k / steps) * (tr.logPMax - tr.logPMin);
        const p = Math.pow(10, lp);
        const pKpa = isSI ? p : p * 6.894757;
        const pt = solveSuperheatedAtPRho(refId, pKpa, rhoSi, unit);
        if (!pt || pt.h < tr.hMin - 15 || pt.h > tr.hMax + 15) continue;
        const x = tr.hToX(pt.h);
        const y = tr.pToY(pt.p);
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
        if (
          x > tr.plotLeft + 44 &&
          x < tr.plotRight - 28 &&
          y > tr.plotTop + 26 &&
          y < tr.plotBottom - 26
        ) {
          // Prefer rightmost visible point along the right edge (classic ASHRAE P-h chart density scale!)
          if (!labelPt || x > labelPt.x) {
            labelPt = { x, y };
          }
        }
      }
      ctx.stroke();

      if (labelPt) {
        const txt = `ρ=${rhoU}`;
        ctx.save();
        ctx.fillStyle = '#FFFFFF';
        const tw = ctx.measureText(txt).width;
        const lx = Math.min(labelPt.x, tr.plotRight - tw / 2 - 6);
        ctx.fillRect(lx - tw / 2 - 2, labelPt.y - 5.5, tw + 4, 11);
        ctx.fillStyle = `rgba(109, 40, 217, ${0.88 * alpha})`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(txt, lx, labelPt.y);
        ctx.restore();
      }
    }
    ctx.setLineDash([]);
  }

  // 7. Bold Classic Dark-Green Saturation Dome (Liquid x=0 & Vapor x=1)
  ctx.beginPath();
  liqPts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  for (let i = vapPts.length - 1; i >= 0; i--) {
    ctx.lineTo(vapPts[i].x, vapPts[i].y);
  }
  ctx.strokeStyle = CHART_GREEN;
  ctx.lineWidth = 2.3;
  ctx.stroke();

  // Critical Point Dot & Label
  const critX = tr.hToX(siHToUnit(spec.hcSi, spec, unit));
  const critY = tr.pToY(siPToUnit(spec.pcKpa, unit));
  ctx.beginPath();
  ctx.arc(critX, critY, 3.8, 0, Math.PI * 2);
  ctx.fillStyle = CHART_GREEN;
  ctx.fill();
  ctx.font = '700 9.5px "IBM Plex Mono", monospace';
  ctx.fillStyle = CHART_GREEN;
  ctx.textAlign = 'center';
  ctx.fillText(
    `CP (${siTToUnit(tCritC, unit).toFixed(0)}°${isSI ? 'C' : 'F'}, ${Math.round(siPToUnit(spec.pcKpa, unit))})`,
    critX,
    critY - 9
  );

  // Saturated Liquid / Vapor Labels placed cleanly in lower dome legs (away from typical VCC cycles)
  const liqIdx = Math.max(2, Math.floor(liqPts.length * 0.16));
  const vapIdx = Math.max(2, Math.floor(vapPts.length * 0.14));
  const liqMid = liqPts[liqIdx];
  const liqNext = liqPts[Math.min(liqPts.length - 1, liqIdx + 3)];
  const vapMid = vapPts[vapIdx];
  const vapNext = vapPts[Math.min(vapPts.length - 1, vapIdx + 3)];
  ctx.font = '700 9px "IBM Plex Sans", sans-serif';
  ctx.fillStyle = `rgba(0, 107, 78, ${0.85 * alpha})`;
  if (liqMid && liqNext) {
    const ang = Math.atan2(liqNext.y - liqMid.y, liqNext.x - liqMid.x);
    ctx.save();
    ctx.translate(liqMid.x - 10, liqMid.y - 4);
    ctx.rotate(ang);
    ctx.textAlign = 'center';
    ctx.fillText('Saturated Liquid (x=0)', 0, 0);
    ctx.restore();
  }
  if (vapMid && vapNext) {
    const ang = Math.atan2(vapNext.y - vapMid.y, vapNext.x - vapMid.x);
    ctx.save();
    ctx.translate(vapMid.x - 10, vapMid.y - 2);
    ctx.rotate(ang);
    ctx.textAlign = 'center';
    ctx.fillText('Saturated Vapor (x=1)', 0, 0);
    ctx.restore();
  }

  ctx.restore(); // End clip

  // 8. Crisp Outer Plot Frame
  ctx.strokeStyle = CHART_GREEN;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(tr.plotLeft, tr.plotTop, tr.plotRight - tr.plotLeft, tr.plotBottom - tr.plotTop);

  // 9. X-Axis Labels (Bottom & Top — just like standard P-h engineering charts!)
  ctx.fillStyle = '#1C1917';
  ctx.font = '600 10px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  for (let h = tr.hMin; h <= tr.hMax + 0.01; h += hMajor) {
    const x = tr.hToX(h);
    if (x < tr.plotLeft - 2 || x > tr.plotRight + 2) continue;
    ctx.fillText(String(h), x, tr.plotBottom + 14);
    ctx.fillText(String(h), x, tr.plotTop - 8);
  }
  ctx.font = '700 11px "IBM Plex Sans", sans-serif';
  ctx.fillStyle = CHART_GREEN;
  ctx.fillText(
    `ENTHALPY, h (${isSI ? 'kJ/kg — IIR Ref' : 'Btu/lbm — ASHRAE Ref'})`,
    (tr.plotLeft + tr.plotRight) / 2,
    tr.height - 10
  );

  // 10. Y-Axis Log Pressure Labels (Left & Right)
  ctx.fillStyle = '#1C1917';
  ctx.font = '600 10px "IBM Plex Mono", monospace';
  const majorPressures = isSI
    ? [10, 20, 40, 100, 200, 400, 1000, 2000, 4000, 10000, 20000]
    : [1, 2, 4, 10, 20, 40, 100, 200, 400, 1000, 2000, 3000];
  for (const p of majorPressures) {
    const y = tr.pToY(p);
    if (y < tr.plotTop - 2 || y > tr.plotBottom + 2) continue;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p), tr.plotLeft - 6, y);
    ctx.textAlign = 'left';
    ctx.fillText(String(p), tr.plotRight + 6, y);
  }

  // Rotated Y-Axis Title
  ctx.save();
  ctx.translate(15, (tr.plotTop + tr.plotBottom) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.font = '700 11px "IBM Plex Sans", sans-serif';
  ctx.fillStyle = CHART_GREEN;
  ctx.textAlign = 'center';
  ctx.fillText(`PRESSURE, P (${isSI ? 'kPa abs' : 'psia'})`, 0, 0);
  ctx.restore();

  // Chart Title Banner (Top-Left inside frame, clean white pill)
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillRect(tr.plotLeft + 8, tr.plotTop + 7, 224, 32);
  ctx.strokeStyle = 'rgba(0, 107, 78, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(tr.plotLeft + 8, tr.plotTop + 7, 224, 32);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = CHART_GREEN;
  ctx.font = '700 11px "IBM Plex Sans", sans-serif';
  ctx.fillText(`PRESSURE–ENTHALPY (${spec.id} · ${unit})`, tr.plotLeft + 15, tr.plotTop + 12);
  ctx.fillStyle = '#5E5952';
  ctx.font = '500 9.5px "IBM Plex Mono", monospace';
  ctx.fillText(`${spec.formula} • Pc=${Math.round(siPToUnit(spec.pcKpa, unit))} ${isSI ? 'kPa' : 'psia'}`, tr.plotLeft + 15, tr.plotTop + 26);
  ctx.restore();

  ctx.restore();
}

function drawArrowSegment(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  dashed = false,
  label?: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = dashed ? 1.8 : 2.6;
  if (dashed) ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Arrowhead at midpoint
  const mx = 0.5 * (x1 + x2);
  const my = 0.5 * (y1 + y2);
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const head = 7;
  ctx.beginPath();
  ctx.moveTo(mx + head * Math.cos(ang), my + head * Math.sin(ang));
  ctx.lineTo(mx - head * Math.cos(ang - 0.5), my - head * Math.sin(ang - 0.5));
  ctx.lineTo(mx - head * Math.cos(ang + 0.5), my - head * Math.sin(ang + 0.5));
  ctx.closePath();
  ctx.fill();

  if (label) {
    const baseFont = '700 10px "IBM Plex Mono", monospace';
    const subFont = '700 7.5px "IBM Plex Mono", monospace';
    const tw = measureCanvasSubText(ctx, label, baseFont, subFont);
    const isSteep = Math.abs(y2 - y1) > Math.abs(x2 - x1);
    if (isSteep) {
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      ctx.fillRect(mx + 8, my - 8, tw + 8, 16);
      ctx.fillStyle = color;
      ctx.textBaseline = 'middle';
      fillCanvasSubText(ctx, label, mx + 12, my - 1, baseFont, subFont, 'left');
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillRect(mx - tw / 2 - 4, my - 20, tw + 8, 15);
      ctx.fillStyle = color;
      ctx.textBaseline = 'middle';
      fillCanvasSubText(ctx, label, mx, my - 13, baseFont, subFont, 'center');
    }
  }
  ctx.restore();
}

function drawStateMarker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  color: string,
  dx = 0,
  dy = -14
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 5.2, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();

  ctx.font = '700 10.5px "IBM Plex Mono", monospace';
  const tw = ctx.measureText(label).width;
  const lx = x + dx;
  const ly = y + dy;
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fillRect(lx - tw / 2 - 4, ly - 7, tw + 8, 14);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.strokeRect(lx - tw / 2 - 4, ly - 7, tw + 8, 14);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, lx, ly);
  ctx.restore();
}

export const PhChartCanvas: React.FC<PhChartCanvasProps> = ({
  lang,
  unit,
  darkChrome,
  refrigerant,
  onRefrigerantChange,
  cycle,
  inspectedState,
  onSelectPoint,
}) => {
  const isTh = lang === 'th';
  const isSI = unit === 'SI';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const baseCacheRef = useRef<HTMLCanvasElement | null>(null);
  const baseCacheKeyRef = useRef<string>('');

  const [size, setSize] = useState({ width: 820, height: 480 });
  const [viewport, setViewport] = useState<PhViewport>({ zoom: 1, panX: 0, panY: 0 });
  const [layers, setLayers] = useState<PhLayerToggles>({
    isotherms: true,
    quality: true,
    isentropes: true,
    density: true,
    dimGrid: false,
  });
  const [hoverState, setHoverState] = useState<RefrigerantState | null>(null);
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

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 50 && rect.height > 50) {
        setSize({ width: Math.round(rect.width), height: Math.round(rect.height) });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Reset zoom cleanly when switching refrigerant or unit
  useEffect(() => {
    setViewport({ zoom: 1, panX: 0, panY: 0 });
    setHoverState(null);
  }, [refrigerant, unit]);

  const transform = useMemo(
    () => buildPhTransform(size.width, size.height, refrigerant, unit, viewport),
    [size.width, size.height, refrigerant, unit, viewport]
  );

  const clampViewport = useCallback(
    (vp: PhViewport): PhViewport => {
      const z = Math.max(1, Math.min(5, vp.zoom));
      if (z <= 1.001) return { zoom: 1, panX: 0, panY: 0 };
      const maxPanX = size.width * (z - 1) * 0.95;
      const maxPanY = size.height * (z - 1) * 0.95;
      return {
        zoom: z,
        panX: Math.max(-maxPanX, Math.min(40, vp.panX)),
        panY: Math.max(-maxPanY, Math.min(40, vp.panY)),
      };
    },
    [size.width, size.height]
  );

  const stateAtPointer = useCallback(
    (clientX: number, clientY: number): RefrigerantState | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      if (x < transform.plotLeft || x > transform.plotRight || y < transform.plotTop || y > transform.plotBottom) {
        return null;
      }
      const h = transform.xToH(x);
      const p = transform.yToP(y);
      return solveRefrigerantFromPH(refrigerant, p, h, unit);
    },
    [transform, refrigerant, unit]
  );

  // Wheel Zoom
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      setViewport((prev) => {
        const nextZoom = Math.max(1, Math.min(5, prev.zoom * factor));
        const ratio = nextZoom / prev.zoom;
        return clampViewport({
          zoom: nextZoom,
          panX: mx - (mx - prev.panX) * ratio,
          panY: my - (my - prev.panY) * ratio,
        });
      });
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [clampViewport]);

  // High-DPI Render Loop (offscreen cached base grid + crisp 60fps cycle & crosshair overlay)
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

    const cacheKey = [
      targetW,
      targetH,
      refrigerant,
      unit,
      viewport.zoom.toFixed(4),
      viewport.panX.toFixed(1),
      viewport.panY.toFixed(1),
      layers.isotherms,
      layers.quality,
      layers.isentropes,
      layers.density,
      layers.dimGrid,
    ].join('|');

    if (!baseCacheRef.current) baseCacheRef.current = document.createElement('canvas');
    const cacheCanvas = baseCacheRef.current;
    if (baseCacheKeyRef.current !== cacheKey) {
      cacheCanvas.width = targetW;
      cacheCanvas.height = targetH;
      const cctx = cacheCanvas.getContext('2d');
      if (cctx) {
        cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderBasePhChart(cctx, transform, refrigerant, unit, layers);
      }
      baseCacheKeyRef.current = cacheKey;
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, targetW, targetH);
    ctx.drawImage(cacheCanvas, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Clip dynamic overlays to plot area
    ctx.save();
    ctx.beginPath();
    ctx.rect(transform.plotLeft, transform.plotTop, transform.plotRight - transform.plotLeft, transform.plotBottom - transform.plotTop);
    ctx.clip();

    // Plot VCC Cycle (1 -> 2s/2 -> 3 -> 4 -> 1)
    if (cycle && cycle.refrigerant === refrigerant && cycle.unit === unit) {
      const x1 = transform.hToX(cycle.s1.h);
      const y1 = transform.pToY(cycle.s1.p);
      const x2s = transform.hToX(cycle.s2s.h);
      const y2s = transform.pToY(cycle.s2s.p);
      const x2 = transform.hToX(cycle.s2.h);
      const y2 = transform.pToY(cycle.s2.p);
      const x3 = transform.hToX(cycle.s3.h);
      const y3 = transform.pToY(cycle.s3.p);
      const x4 = transform.hToX(cycle.s4.h);
      const y4 = transform.pToY(cycle.s4.p);
      const hasActual = Math.abs(cycle.s2.h - cycle.s2s.h) > 0.15;

      // 4 -> 1 Evaporator
      drawArrowSegment(
        ctx,
        x4,
        y4,
        x1,
        y1,
        '#1D4ED8',
        false,
        `q_L=${(cycle.s1.h - cycle.s4.h).toFixed(1)}`
      );
      // 1 -> 2s (dashed if actual differs)
      drawArrowSegment(ctx, x1, y1, x2s, y2s, hasActual ? '#64748B' : '#C2591A', hasActual);
      // 1 -> 2 Actual
      if (hasActual) {
        drawArrowSegment(ctx, x1, y1, x2, y2, '#C2591A', false, `w_c=${(cycle.s2.h - cycle.s1.h).toFixed(1)}`);
      }
      // 2 -> 3 Condenser
      drawArrowSegment(
        ctx,
        hasActual ? x2 : x2s,
        hasActual ? y2 : y2s,
        x3,
        y3,
        '#0F4C3A',
        false,
        `q_H=${((hasActual ? cycle.s2.h : cycle.s2s.h) - cycle.s3.h).toFixed(1)}`
      );
      // 3 -> 4 Expansion Valve
      drawArrowSegment(ctx, x3, y3, x4, y4, '#475569', true);

      // Markers
      drawStateMarker(ctx, x1, y1, '1', '#1D4ED8', 12, 13);
      drawStateMarker(ctx, x2s, y2s, '2s', hasActual ? '#64748B' : '#C2591A', hasActual ? -14 : 12, -14);
      if (hasActual) {
        drawStateMarker(ctx, x2, y2, '2', '#C2591A', 14, -14);
      }
      drawStateMarker(ctx, x3, y3, '3', '#0F4C3A', -14, -14);
      drawStateMarker(
        ctx,
        x4,
        y4,
        cycle.s4.quality !== null ? `4 (${Math.round(cycle.s4.quality * 100)}%)` : '4',
        '#1D4ED8',
        -16,
        15
      );
    }

    // Inspected Clicked Point P
    if (inspectedState && inspectedState.refrigerant === refrigerant && inspectedState.unit === unit) {
      const px = transform.hToX(inspectedState.h);
      const py = transform.pToY(inspectedState.p);
      drawStateMarker(ctx, px, py, 'P', '#DC2626', 14, -14);
    }

    // Live Hover Crosshair
    if (hoverState) {
      const hx = transform.hToX(hoverState.h);
      const hy = transform.pToY(hoverState.p);
      ctx.strokeStyle = 'rgba(15, 76, 58, 0.55)';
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
    }

    ctx.restore();
  }, [size, refrigerant, unit, viewport, layers, transform, cycle, inspectedState, hoverState]);

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: viewport.panX,
      origPanY: viewport.panY,
    };
    setIsDragging(true);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 4) dragRef.current.moved = true;
      if (dragRef.current.moved && viewport.zoom > 1.01) {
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
    link.download = `ph-chart-${refrigerant.toLowerCase()}-${unit.toLowerCase()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const displaySt = hoverState ?? inspectedState ?? cycle?.s1 ?? null;
  const phaseLabel: Record<string, string> = {
    subcooled: isTh ? 'ของเหลวอัดตัว (Subcooled)' : 'Subcooled Liquid',
    two_phase: isTh ? 'ของผสม 2 สถานะ (Wet)' : 'Two-Phase Wet',
    superheated: isTh ? 'ไอยิ่งยวด (Superheated)' : 'Superheated Vapor',
    supercritical: isTh ? 'เหนือวิกฤต (Supercritical)' : 'Supercritical',
  };

  const copyVal = (key: string, txt: string) => {
    navigator.clipboard?.writeText(txt).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1400);
  };

  return (
    <div className="studio-card flex flex-col overflow-hidden rounded-xl">
      {/* Top Interactive Layer, Refrigerant & Zoom Bar (Identical UX to Psychrometric Chart!) */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b px-3 py-1.5 ${
          darkChrome
            ? 'border-[#262e2a] bg-[#161a18] text-[#d5ded9]'
            : 'border-[#e3ded2] bg-[#f7f4ed] text-[#44403c]'
        }`}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Refrigerant Picker */}
          <div
            className={`inline-flex rounded-lg border p-0.5 text-[11px] font-bold ${
              darkChrome ? 'border-[#28302c] bg-[#101312]' : 'border-[#e3ded2] bg-[#fcfbf8]'
            }`}
          >
            {(['R134a', 'R22', 'R410A'] as RefrigerantId[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onRefrigerantChange(r)}
                className={`rounded-md px-2 py-0.5 font-mono-num transition-colors ${
                  refrigerant === r
                    ? 'bg-[#0f4c3a] text-[#fcfbf8] dark:bg-[#2e9e79] dark:text-[#0c1411]'
                    : 'opacity-70 hover:opacity-100'
                }`}
              >
                {r === 'R134a' ? 'R-134a' : r === 'R22' ? 'R-22' : 'R-410A'}
              </button>
            ))}
          </div>

          <span className={`h-4 w-px ${darkChrome ? 'bg-[#28302c]' : 'bg-[#dcd6c8]'}`} />

          {/* Layer Toggles */}
          {(
            [
              { key: 'isotherms', label: isTh ? 'เส้น T' : 'T (°)' },
              { key: 'quality', label: isTh ? 'คุณภาพ x' : 'Quality x' },
              { key: 'isentropes', label: isTh ? 'เอนโทรปี s' : 'Entropy s' },
              { key: 'density', label: isTh ? 'ความหนาแน่น ρ' : 'Density ρ' },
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
      <div ref={containerRef} className="relative h-[440px] w-full flex-1 overflow-hidden bg-white sm:h-[520px] xl:min-h-[560px]">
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
          aria-label="Interactive Refrigerant Pressure-Enthalpy Chart"
        />
      </div>

      {/* Always-Visible Bottom Quick-Readout Strip (click any value to copy!) */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-t px-3 py-1.5 text-[11.5px] ${
          darkChrome
            ? 'border-[#262e2a] bg-[#161a18] text-[#e6e4dd]'
            : 'border-[#e3ded2] bg-[#fcfbf8] text-[#1c1917]'
        }`}
      >
        {displaySt ? (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono-num">
            <span
              className={`rounded px-1.5 py-0.5 font-sans text-[10px] font-bold ${
                hoverState
                  ? 'bg-[#edf4f0] text-[#0f4c3a] dark:bg-[#1d2b25] dark:text-[#6ee7b7]'
                  : 'bg-[#f8ede5] text-[#c2591a] dark:bg-[#332118] dark:text-[#f0a573]'
              }`}
            >
              {hoverState ? (isTh ? 'เมาส์' : 'Hover') : inspectedState ? 'P' : '1'} · {phaseLabel[displaySt.phase]}
            </span>

            {[
              { k: 'P', v: `${displaySt.p.toFixed(1)} ${isSI ? 'kPa' : 'psia'}`, raw: displaySt.p.toFixed(2) },
              { k: 'h', v: `${displaySt.h.toFixed(1)} ${isSI ? 'kJ/kg' : 'Btu/lb'}`, raw: displaySt.h.toFixed(2) },
              { k: 'T', v: `${displaySt.t.toFixed(1)}°${isSI ? 'C' : 'F'}`, raw: displaySt.t.toFixed(1) },
              { k: 's', v: `${displaySt.s.toFixed(3)}`, raw: displaySt.s.toFixed(4) },
              { k: 'ρ', v: `${displaySt.rho.toFixed(2)} ${isSI ? 'kg/m³' : 'lb/ft³'}`, raw: displaySt.rho.toFixed(3) },
              ...(displaySt.quality !== null
                ? [{ k: 'x', v: `${(displaySt.quality * 100).toFixed(1)}%`, raw: displaySt.quality.toFixed(3) }]
                : []),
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
        ) : (
          <span className="text-xs opacity-65">
            {isTh ? 'เลื่อนเมาส์หรือคลิกบนแผนภูมิ P-h เพื่ออ่านค่า' : 'Hover or click on P-h chart to inspect state'}
          </span>
        )}

        {displaySt && (
          <button
            type="button"
            onClick={() =>
              copyVal(
                'ALL',
                `${displaySt.refrigerant}: P=${displaySt.p.toFixed(2)} ${isSI ? 'kPa' : 'psia'}, h=${displaySt.h.toFixed(2)} ${isSI ? 'kJ/kg' : 'Btu/lb'}, T=${displaySt.t.toFixed(1)}°${isSI ? 'C' : 'F'}, s=${displaySt.s.toFixed(4)}, rho=${displaySt.rho.toFixed(3)}`
              )
            }
            className="inline-flex items-center gap-1 rounded-md border border-[#ddd7c8] bg-[#f7f4ed] px-2 py-0.5 text-[11px] font-semibold text-[#44403c] hover:bg-[#efeae0] dark:border-[#2b342f] dark:bg-[#1e2421] dark:text-[#d5ded9]"
          >
            {copiedKey === 'ALL' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            <span>{copiedKey === 'ALL' ? (isTh ? 'คัดลอกแล้ว' : 'Copied') : (isTh ? 'คัดลอก' : 'Copy')}</span>
          </button>
        )}
      </div>
    </div>
  );
};
