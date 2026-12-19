/**
 * Animated Step-by-Step Chart-Reading Guide Renderer (Steps 0–8)
 *
 * Renders rich educational callouts directly on top of the High-DPI Mollier canvas:
 * - Step 0: Overview highlights of all 5 major chart scales
 * - Step 1: Animated Input #1 line with white halo + arrowhead
 * - Step 2: Animated Input #2 line + pulsing intersection marker at P
 * - Step 3: Horizontal trace right to Humidity Ratio W (+ gr/lb or g/kg)
 * - Step 4: Diagonal trace up-left along Wet-Bulb (WB) line to saturation curve
 * - Step 5: Translucent Virtual Ruler aligned across BOTH Enthalpy scales through P
 * - Step 6: Horizontal trace left to saturation curve, then drop down to Dew Point (DP)
 * - Step 7: Bounding RH% curves and Specific Volume (v) lines for interpolation
 * - Step 8: Connect second point & animate parallel dashed orange ray on Protractor (SHR)
 */

import { ChartTransform, Point2D, getSaturationBoundaryPoints } from './chartTransform';
import {
  drawArrowhead,
  drawProtractorParallelRay,
  enthalpyLineEndpoints,
  traceEnvelopePath,
} from './chartRenderer';
import {
  ENTHALPY_CONST,
  PropKey,
  PsychroState,
  fToC,
  kpaToPsia,
  satHumidityRatio,
  satVaporPressureKpa,
  wFromDbWbC,
  wFromVaporPressure,
} from './psychrometrics';
import { Language } from '../i18n/types';

const FONT_MONO = '"Roboto Mono", ui-monospace, monospace';

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function drawBadge(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  bgColor: string,
  textColor = '#FFFFFF'
) {
  ctx.save();
  ctx.font = `700 11px ${FONT_MONO}`;
  const metrics = ctx.measureText(text);
  const padX = 8;
  const w = metrics.width + padX * 2;
  const h = 22;
  const rx = x - w / 2;
  const ry = y - h / 2;

  ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;

  ctx.beginPath();
  ctx.roundRect(rx, ry, w, h, 6);
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

function drawAnimatedPolyline(
  ctx: CanvasRenderingContext2D,
  pts: Point2D[],
  progress: number,
  color: string,
  width = 3.2,
  withArrow = true,
  dashed = false
) {
  if (pts.length < 2 || progress <= 0.001) return;

  // Compute cumulative arc length
  const cumLen = [0];
  for (let i = 1; i < pts.length; i++) {
    cumLen.push(cumLen[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  }
  const totalLen = cumLen[cumLen.length - 1];
  if (totalLen < 1e-3) return;
  const targetLen = totalLen * Math.min(1, progress);

  const partial: Point2D[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    if (cumLen[i] <= targetLen) {
      partial.push(pts[i]);
    } else {
      const segLen = cumLen[i] - cumLen[i - 1];
      const frac = segLen > 0 ? (targetLen - cumLen[i - 1]) / segLen : 0;
      partial.push({
        x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * frac,
        y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * frac,
      });
      break;
    }
  }

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Crisp white halo underneath
  ctx.beginPath();
  ctx.moveTo(partial[0].x, partial[0].y);
  for (let i = 1; i < partial.length; i++) ctx.lineTo(partial[i].x, partial[i].y);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.lineWidth = width + 4.2;
  if (dashed) ctx.setLineDash([8, 5]);
  ctx.stroke();

  // Foreground vivid color line
  ctx.beginPath();
  ctx.moveTo(partial[0].x, partial[0].y);
  for (let i = 1; i < partial.length; i++) ctx.lineTo(partial[i].x, partial[i].y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  if (dashed) ctx.setLineDash([8, 5]);
  ctx.stroke();
  ctx.setLineDash([]);

  if (withArrow && partial.length >= 2) {
    const tip = partial[partial.length - 1];
    const prev = partial[partial.length - 2];
    if (Math.hypot(tip.x - prev.x, tip.y - prev.y) > 1) {
      drawArrowhead(ctx, prev, tip, color, 11);
    }
  }
  ctx.restore();
}

/** Build polyline points for any of the 7 properties passing through state P */
function getPropertyCurvePoints(
  tf: ChartTransform,
  prop: PropKey,
  state: PsychroState
): Point2D[] {
  const c = ENTHALPY_CONST[tf.unit];
  const pts: Point2D[] = [];

  if (prop === 'DB') {
    const ws = Math.min(c.wMax, satHumidityRatio(state.dbC, state.pressureKpa));
    pts.push(tf.dbWToPx(state.db, 0));
    pts.push(tf.dbWToPx(state.db, ws));
    return pts;
  }

  if (prop === 'W') {
    const pRight = tf.dbWToPx(c.dbMax, state.w);
    const pLeft = tf.dbWToPx(Math.max(c.dbMin, state.dp), state.w);
    return [pRight, pLeft];
  }

  if (prop === 'DP') {
    const pBot = tf.dbWToPx(state.dp, 0);
    const pSat = tf.dbWToPx(state.dp, state.w);
    const pRight = tf.dbWToPx(c.dbMax, state.w);
    return [pBot, pSat, pRight];
  }

  if (prop === 'RH') {
    for (let i = 0; i <= 70; i++) {
      const db = c.dbMin + ((c.dbMax - c.dbMin) * i) / 70;
      const dbC = tf.unit === 'IP' ? fToC(db) : db;
      const w = wFromVaporPressure((state.rh / 100) * satVaporPressureKpa(dbC), state.pressureKpa);
      if (w > c.wMax) break;
      pts.push(tf.dbWToPx(db, w));
    }
    return pts;
  }

  if (prop === 'WB') {
    const wbC = state.wbC;
    for (let i = 0; i <= 40; i++) {
      const db = state.wb + ((c.dbMax - state.wb) * i) / 40;
      const dbC = tf.unit === 'IP' ? fToC(db) : db;
      const w = wFromDbWbC(dbC, wbC, state.pressureKpa);
      if (w < 0) break;
      if (w <= c.wMax) pts.push(tf.dbWToPx(db, w));
    }
    return pts;
  }

  if (prop === 'v') {
    const pPsia = kpaToPsia(state.pressureKpa);
    for (let i = 0; i <= 30; i++) {
      const w = (c.wMax * i) / 30;
      const db =
        tf.unit === 'IP'
          ? (state.v * pPsia) / (0.370486 * (1 + 1.607858 * w)) - 459.67
          : (state.v * state.pressureKpa) / (0.287042 * (1 + 1.607858 * w)) - 273.15;
      const ws = satHumidityRatio(tf.unit === 'IP' ? fToC(db) : db, state.pressureKpa);
      if (db >= c.dbMin && db <= c.dbMax && w <= ws + 0.0004) {
        pts.push(tf.dbWToPx(db, w));
      }
    }
    return pts;
  }

  // Enthalpy h
  const ep = enthalpyLineEndpoints(state.h, tf.unit, state.pressureKpa);
  if (ep) {
    return [tf.dbWToPx(ep.upper.db, ep.upper.w), tf.dbWToPx(ep.lower.db, ep.lower.w)];
  }
  return [];
}

function formatPropBadge(prop: PropKey, state: PsychroState, unit: 'IP' | 'SI'): string {
  const unitT = unit === 'IP' ? '°F' : '°C';
  const unitH = unit === 'IP' ? 'Btu/lb' : 'kJ/kg';
  const unitV = unit === 'IP' ? 'ft³/lb' : 'm³/kg';
  switch (prop) {
    case 'DB':
      return `DB = ${state.db.toFixed(1)}${unitT}`;
    case 'WB':
      return `WB = ${state.wb.toFixed(1)}${unitT}`;
    case 'RH':
      return `RH = ${state.rh.toFixed(1)}%`;
    case 'W':
      return `W = ${state.w.toFixed(5)}`;
    case 'DP':
      return `DP = ${state.dp.toFixed(1)}${unitT}`;
    case 'h':
      return `h = ${state.h.toFixed(2)} ${unitH}`;
    case 'v':
      return `v = ${state.v.toFixed(unit === 'IP' ? 2 : 3)} ${unitV}`;
  }
}

export interface GuideRenderContext {
  step: number;
  /** Elapsed milliseconds since entering this step (for smooth entry animation) */
  elapsedMs: number;
  /** Continuous clock ms (for subtle pulse) */
  nowMs: number;
  activeKeys: [PropKey, PropKey];
  activeState: PsychroState;
  secondState: PsychroState | null;
  lang: Language;
  showSecondaryW: boolean;
}

export function renderGuideOverlay(
  ctx: CanvasRenderingContext2D,
  tf: ChartTransform,
  gctx: GuideRenderContext
) {
  const { step, elapsedMs, nowMs, activeKeys, activeState, secondState, lang, showSecondaryW } = gctx;
  const c = ENTHALPY_CONST[tf.unit];
  const animT = easeOutCubic(elapsedMs / 950);
  const pulse = 0.5 + 0.5 * Math.sin(nowMs / 240);
  const pPx = tf.dbWToPx(activeState.db, activeState.w);
  const unitT = tf.unit === 'IP' ? '°F' : '°C';
  const unitW = tf.unit === 'IP' ? 'lb/lb' : 'kg/kg';
  const unitWSec = tf.unit === 'IP' ? 'gr/lb' : 'g/kg';
  const unitH = tf.unit === 'IP' ? 'Btu/lb' : 'kJ/kg';
  const unitV = tf.unit === 'IP' ? 'ft³/lb' : 'm³/kg';

  ctx.save();

  switch (step) {
    case 0: {
      // Overview: highlight all 5 key regions with pulsing badges
      const pBotL = tf.dbWToPx(c.dbMin, 0);
      const pBotR = tf.dbWToPx(c.dbMax, 0);
      const pTopR = tf.dbWToPx(c.dbMax, c.wMax);
      const satPts = getSaturationBoundaryPoints(tf.unit, activeState.pressureKpa, 80);
      const satPx = satPts.map((pt) => tf.dbWToPx(pt.db, pt.w));

      // Highlight DB bottom axis
      drawAnimatedPolyline(ctx, [pBotL, pBotR], animT, '#2563EB', 4.5, false);
      drawBadge(
        ctx,
        lang === 'th' ? '1. แกน DB (กระเปาะแห้ง)' : '1. Dry-Bulb (DB) Axis',
        (pBotL.x + pBotR.x) * 0.5,
        pBotL.y - 14,
        '#2563EB'
      );

      // Highlight W right axis
      drawAnimatedPolyline(ctx, [pBotR, pTopR], animT, '#059669', 4.5, false);
      drawBadge(
        ctx,
        lang === 'th' ? '2. แกน W (ความชื้น)' : '2. Humidity Ratio (W)',
        pTopR.x - 74,
        (pBotR.y + pTopR.y) * 0.5,
        '#059669'
      );

      // Highlight Saturation Curve
      drawAnimatedPolyline(ctx, satPx, animT, '#0891B2', 4.5, false);
      const midSat = satPx[Math.floor(satPx.length * 0.45)];
      if (midSat) {
        drawBadge(
          ctx,
          lang === 'th' ? '3. เส้นอิ่มตัว 100% RH' : '3. Saturation (100% RH)',
          midSat.x + 68,
          midSat.y + 8,
          '#0891B2'
        );
      }

      // Protractor highlight ring
      const pg = tf.getProtractorGeometry();
      ctx.save();
      ctx.beginPath();
      ctx.arc(pg.cx, pg.cy, pg.outerRadius + 10 + pulse * 3, 0, Math.PI, false);
      ctx.strokeStyle = '#EA580C';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.restore();
      drawBadge(
        ctx,
        lang === 'th' ? '5. โปรแทรกเตอร์ SHR' : '5. SHR Protractor',
        pg.cx,
        pg.cy + pg.outerRadius + 44,
        '#EA580C'
      );

      // Enthalpy scale badge (placed along lower-middle enthalpy band, well clear of Protractor)
      const bandAnchor = satPx[Math.floor(satPx.length * 0.34)];
      if (bandAnchor) {
        drawBadge(
          ctx,
          lang === 'th' ? '4. สเกลเอนทาลปี (h)' : '4. Enthalpy Scale (h)',
          Math.max(85, bandAnchor.x - 54),
          bandAnchor.y - 34,
          '#7C3AED'
        );
      }
      break;
    }

    case 1: {
      // Locate Input #1 line
      const p1Type = activeKeys[0];
      const line1 = getPropertyCurvePoints(tf, p1Type, activeState);
      drawAnimatedPolyline(ctx, line1, animT, '#2563EB', 3.6, true);
      const label = formatPropBadge(p1Type, activeState, tf.unit);
      const anchor = line1[Math.floor(line1.length * 0.45)] ?? pPx;
      drawBadge(ctx, label, anchor.x + 48, anchor.y, '#2563EB');
      break;
    }

    case 2: {
      // Locate Input #2 line + intersect at pulsing Point P
      const [p1Type, p2Type] = activeKeys;
      const line1 = getPropertyCurvePoints(tf, p1Type, activeState);
      const line2 = getPropertyCurvePoints(tf, p2Type, activeState);
      drawAnimatedPolyline(ctx, line1, 1, '#2563EB', 2.4, false, true);
      drawAnimatedPolyline(ctx, line2, animT, '#7C3AED', 3.5, true);

      // Pulsing rings around Point P
      ctx.save();
      ctx.beginPath();
      ctx.arc(pPx.x, pPx.y, 12 + pulse * 10, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(234, 88, 12, ${0.85 - pulse * 0.55})`;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(pPx.x, pPx.y, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = '#EA580C';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();

      drawBadge(ctx, `P (${formatPropBadge(p2Type, activeState, tf.unit)})`, pPx.x, pPx.y - 26, '#EA580C');
      break;
    }

    case 3: {
      // Trace horizontally right to Humidity Ratio W
      const pRight = tf.dbWToPx(c.dbMax, activeState.w);
      drawAnimatedPolyline(ctx, [pPx, pRight], animT, '#059669', 3.6, true);
      const secPart = showSecondaryW ? ` (${activeState.wDisplay.toFixed(1)} ${unitWSec})` : '';
      drawBadge(
        ctx,
        `W = ${activeState.w.toFixed(5)} ${unitW}${secPart}`,
        Math.min(tf.layout.width - 105, pRight.x - 10),
        pRight.y - 18,
        '#059669'
      );
      break;
    }

    case 4: {
      // Trace diagonally up-left along Wet-Bulb line to saturation curve
      const wsWb = Math.min(c.wMax, satHumidityRatio(activeState.wbC, activeState.pressureKpa));
      const pts: Point2D[] = [];
      const steps = 28;
      for (let i = 0; i <= steps; i++) {
        const db = activeState.db + ((activeState.wb - activeState.db) * i) / steps;
        const dbC = tf.unit === 'IP' ? fToC(db) : db;
        const w = Math.min(c.wMax, wFromDbWbC(dbC, activeState.wbC, activeState.pressureKpa));
        pts.push(tf.dbWToPx(db, w));
      }
      drawAnimatedPolyline(ctx, pts, animT, '#0D9488', 3.6, true);

      const pSatWb = tf.dbWToPx(activeState.wb, wsWb);
      ctx.save();
      ctx.beginPath();
      ctx.arc(pSatWb.x, pSatWb.y, 5.5 + pulse * 3, 0, Math.PI * 2);
      ctx.strokeStyle = '#0D9488';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();
      drawBadge(
        ctx,
        `WB = ${activeState.wb.toFixed(1)}${unitT}`,
        pSatWb.x - 42,
        pSatWb.y - 18,
        '#0D9488'
      );
      break;
    }

    case 5: {
      // Align a translucent Virtual Ruler across BOTH Enthalpy scales through P!
      const ep = enthalpyLineEndpoints(activeState.h, tf.unit, activeState.pressureKpa);
      if (ep) {
        const pUp = tf.dbWToPx(ep.upper.db, ep.upper.w);
        const pLow = tf.dbWToPx(ep.lower.db, ep.lower.w);
        const dx = pUp.x - pLow.x;
        const dy = pUp.y - pLow.y;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        // Extend cleanly across BOTH the upper-left diagonal band and bottom/right extension ticks
        const pBandOuter = { x: pUp.x + ux * 42, y: pUp.y + uy * 42 };
        const pExtOuter = { x: pLow.x - ux * 24, y: pLow.y - uy * 24 };

        // Draw translucent straightedge ruler body offset to one side of the aligned reading edge
        const nx = -uy; // perpendicular normal
        const ny = ux;
        const rulerWidth = 24;
        const slideOffset = (1 - animT) * 28;

        ctx.save();
        ctx.translate(nx * slideOffset, ny * slideOffset);
        ctx.beginPath();
        ctx.moveTo(pBandOuter.x, pBandOuter.y);
        ctx.lineTo(pExtOuter.x, pExtOuter.y);
        ctx.lineTo(pExtOuter.x + nx * rulerWidth, pExtOuter.y + ny * rulerWidth);
        ctx.lineTo(pBandOuter.x + nx * rulerWidth, pBandOuter.y + ny * rulerWidth);
        ctx.closePath();
        ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
        ctx.fill();
        ctx.strokeStyle = '#B45309';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Ruler tick marks along the reading edge
        const tickCount = Math.floor(len / 14);
        ctx.beginPath();
        for (let i = 1; i < tickCount; i++) {
          const frac = i / tickCount;
          const tx = pExtOuter.x + (pBandOuter.x - pExtOuter.x) * frac;
          const ty = pExtOuter.y + (pBandOuter.y - pExtOuter.y) * frac;
          const tl = i % 5 === 0 ? 9 : 5;
          ctx.moveTo(tx, ty);
          ctx.lineTo(tx + nx * tl, ty + ny * tl);
        }
        ctx.strokeStyle = 'rgba(180, 83, 9, 0.55)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();

        // Crisp purple alignment line passing straight through P and BOTH scales
        drawAnimatedPolyline(ctx, [pBandOuter, pExtOuter], animT, '#7C3AED', 3.2, false);

        // Pulsing alignment circles on BOTH enthalpy scales
        for (const scalePt of [pBandOuter, pExtOuter]) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(scalePt.x, scalePt.y, 6 + pulse * 3, 0, Math.PI * 2);
          ctx.strokeStyle = '#7C3AED';
          ctx.lineWidth = 2.4;
          ctx.stroke();
          ctx.restore();
        }

        drawBadge(
          ctx,
          `h = ${activeState.h.toFixed(2)} ${unitH}`,
          pBandOuter.x - 10,
          Math.max(20, pBandOuter.y - 22),
          '#7C3AED'
        );
        drawBadge(
          ctx,
          `h = ${activeState.h.toFixed(2)}`,
          pExtOuter.x,
          Math.min(tf.layout.height - 16, pExtOuter.y + 18),
          '#7C3AED'
        );
      }
      break;
    }

    case 6: {
      // Trace horizontally left to saturation curve, then drop down along DB to read Dew Point (DP)
      const pSatDp = tf.dbWToPx(activeState.dp, activeState.w);
      const pAxisDp = tf.dbWToPx(activeState.dp, 0);

      const seg1T = Math.min(1, animT * 2);
      const seg2T = Math.max(0, Math.min(1, (animT - 0.5) * 2));

      drawAnimatedPolyline(ctx, [pPx, pSatDp], seg1T, '#0891B2', 3.4, seg2T <= 0.01);
      if (seg2T > 0.01) {
        drawAnimatedPolyline(ctx, [pSatDp, pAxisDp], seg2T, '#0284C7', 3.4, true);
      }

      ctx.save();
      ctx.beginPath();
      ctx.arc(pSatDp.x, pSatDp.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#0891B2';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      drawBadge(
        ctx,
        `DP = ${activeState.dp.toFixed(1)}${unitT}`,
        pAxisDp.x,
        Math.min(tf.layout.height - 16, pAxisDp.y - 16),
        '#0284C7'
      );
      break;
    }

    case 7: {
      // Highlight nearest bounding RH% curves and Specific Volume (v) lines
      const rhLow = Math.max(10, Math.floor(activeState.rh / 10) * 10);
      const rhHigh = Math.min(100, rhLow + 10);

      const satPts = getSaturationBoundaryPoints(tf.unit, activeState.pressureKpa, 120);
      ctx.save();
      traceEnvelopePath(ctx, tf, satPts);
      ctx.clip();

      for (const rhVal of [rhLow, rhHigh]) {
        const pts: Point2D[] = [];
        for (let i = 0; i <= 80; i++) {
          const db = c.dbMin + ((c.dbMax - c.dbMin) * i) / 80;
          const dbC = tf.unit === 'IP' ? fToC(db) : db;
          const w = wFromVaporPressure((rhVal / 100) * satVaporPressureKpa(dbC), activeState.pressureKpa);
          if (w > c.wMax + 0.001) break;
          pts.push(tf.dbWToPx(db, w));
        }
        drawAnimatedPolyline(ctx, pts, animT, '#9333EA', 2.8, false);
      }

      // Bounding specific volume lines
      const vStep = tf.unit === 'IP' ? 0.5 : 0.02;
      const vLow = Math.floor(activeState.v / vStep) * vStep;
      const vHigh = +(vLow + vStep).toFixed(4);
      const pPsia = kpaToPsia(activeState.pressureKpa);

      for (const vVal of [vLow, vHigh]) {
        const pts: Point2D[] = [];
        for (let i = 0; i <= 25; i++) {
          const w = (c.wMax * i) / 25;
          const db =
            tf.unit === 'IP'
              ? (vVal * pPsia) / (0.370486 * (1 + 1.607858 * w)) - 459.67
              : (vVal * activeState.pressureKpa) / (0.287042 * (1 + 1.607858 * w)) - 273.15;
          pts.push(tf.dbWToPx(db, w));
        }
        drawAnimatedPolyline(ctx, pts, animT, '#0D9488', 2.8, false, true);
      }
      ctx.restore();

      drawBadge(ctx, `RH = ${activeState.rh.toFixed(1)}% (${rhLow}–${rhHigh}%)`, pPx.x + 76, pPx.y - 24, '#9333EA');
      drawBadge(
        ctx,
        `v = ${activeState.v.toFixed(tf.unit === 'IP' ? 2 : 3)} ${unitV}`,
        pPx.x + 76,
        pPx.y + 24,
        '#0D9488'
      );
      break;
    }

    case 8: {
      // Connect with a second point & highlight the parallel ray on the Top-Left Protractor!
      if (secondState) {
        const p2 = tf.dbWToPx(secondState.db, secondState.w);
        drawAnimatedPolyline(ctx, [p2, pPx], animT, '#EA580C', 3.6, true);

        const dh = activeState.h - secondState.h;
        const dw = activeState.w - secondState.w;
        const cpm = c.cpa + c.cpv * Math.min(activeState.w, secondState.w);
        const shr = Math.abs(dh) > 1e-6 ? (cpm * (activeState.db - secondState.db)) / dh : null;
        const dhDw = Math.abs(dw) > 1e-7 ? dh / dw : null;

        drawProtractorParallelRay(ctx, tf, { from: secondState, to: activeState, shr, dhDw });

        // Highlight protractor with subtle animated glow
        const pg = tf.getProtractorGeometry();
        ctx.save();
        ctx.beginPath();
        ctx.arc(pg.cx, pg.cy, pg.outerRadius + 8 + pulse * 3, 0, Math.PI, false);
        ctx.strokeStyle = 'rgba(234, 88, 12, 0.7)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();

        const mx = (pPx.x + p2.x) * 0.5;
        const my = (pPx.y + p2.y) * 0.5;
        drawBadge(
          ctx,
          shr !== null ? `SHR = ${shr.toFixed(2)}` : 'SHR = —',
          mx,
          my - 18,
          '#EA580C'
        );
      } else {
        drawBadge(
          ctx,
          lang === 'th' ? 'ปักหมุดจุดที่ 2 เพื่อดูเส้น SHR' : 'Pin a 2nd point to inspect SHR',
          pPx.x,
          pPx.y - 26,
          '#EA580C'
        );
      }
      break;
    }
  }

  ctx.restore();
}
