/**
 * High-DPI HTML5 Canvas Renderer for the Classic Engineering Green Psychrometric Chart
 *
 * Uses true affine Mollier geometry (ChartTransform) with zero hardcoded protractor angles,
 * zero copyrighted logos/scans, and crisp line-weight hierarchy.
 */

import {
  ChartTransform,
  Point2D,
  getSaturationBoundaryPoints,
} from './chartTransform';
import {
  ENTHALPY_CONST,
  PsychroState,
  STD_PRESSURE_KPA,
  UnitSystem,
  fToC,
  kpaToAltitudeMeters,
  kpaToInHg,
  kpaToPsia,
  satHumidityRatio,
  satVaporPressureKpa,
  wFromDbWbC,
  wFromVaporPressure,
} from './psychrometrics';
import { PinnedPoint } from './urlState';

export interface ChartLayerToggles {
  rh: boolean;
  wb: boolean;
  h: boolean;
  v: boolean;
  secondaryW: boolean;
  protractor: boolean;
  dimGrid: boolean;
}

export interface ProcessOverlayData {
  segments: Array<{
    from: PsychroState;
    to: PsychroState;
    color: string;
    dashed?: boolean;
    label?: string;
    showArrow?: boolean;
  }>;
  /** Primary process vector reflected onto the top-left protractor */
  protractorVector?: {
    from: PsychroState;
    to: PsychroState;
    shr: number | null;
    dhDw: number | null;
  } | null;
  /** Extra derived markers (such as Mixed state M or ADP on saturation curve) */
  derivedMarkers?: Array<{
    label: string;
    color: string;
    state: PsychroState;
  }>;
}

// Classic engineering green palette
const INK_MAJOR = '#004D38';
const INK_PRIMARY = '#006B4E';
const INK_MINOR = '#2E8B6E';
const INK_FAINT = '#7BB8A2';
const PAPER_BG = '#FFFFFF';
const FONT_CHART = '"Plus Jakarta Sans", "Noto Sans Thai", system-ui, sans-serif';
const FONT_MONO = '"Roboto Mono", ui-monospace, monospace';

/** Draw text with a crisp subtle white halo so labels remain legible over dense engineering grids */
function drawHaloText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  haloWidth = 3.2
) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = haloWidth;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** Build the closed interior envelope path (saturation curve + top + right + bottom) */
export function traceEnvelopePath(
  ctx: CanvasRenderingContext2D,
  tf: ChartTransform,
  satPts: Array<{ db: number; w: number }>
) {
  const c = ENTHALPY_CONST[tf.unit];
  ctx.beginPath();
  const bl = tf.dbWToPx(c.dbMin, 0);
  ctx.moveTo(bl.x, bl.y);
  for (const pt of satPts) {
    const p = tf.dbWToPx(pt.db, pt.w);
    ctx.lineTo(p.x, p.y);
  }
  const tr = tf.dbWToPx(c.dbMax, c.wMax);
  const br = tf.dbWToPx(c.dbMax, 0);
  ctx.lineTo(tr.x, tr.y);
  ctx.lineTo(br.x, br.y);
  ctx.closePath();
}

/**
 * Find the exact (DB, W) on the saturation/top boundary for a given constant enthalpy h.
 * Returns null if the enthalpy line never intersects the chart envelope.
 */
export function enthalpyLineEndpoints(
  hVal: number,
  unit: UnitSystem,
  pressureKpa: number
): { upper: { db: number; w: number }; lower: { db: number; w: number }; hitSide: 'bottom' | 'right' } | null {
  const c = ENTHALPY_CONST[unit];

  // Lower endpoint: either hits bottom border (W=0) or right border (DB=dbMax)
  const dbAtW0 = hVal / c.cpa;
  let lower: { db: number; w: number };
  let hitSide: 'bottom' | 'right';

  if (dbAtW0 <= c.dbMax) {
    if (dbAtW0 < c.dbMin - 0.1) return null;
    lower = { db: dbAtW0, w: 0 };
    hitSide = 'bottom';
  } else {
    const wAtDbMax = (hVal - c.cpa * c.dbMax) / (c.hg0 + c.cpv * c.dbMax);
    if (wAtDbMax < 0 || wAtDbMax > c.wMax) return null;
    lower = { db: c.dbMax, w: wAtDbMax };
    hitSide = 'right';
  }

  // Upper endpoint: either hits top border (W = wMax) or saturation curve (100% RH)
  const dbAtWMax = (hVal - c.hg0 * c.wMax) / (c.cpa + c.cpv * c.wMax);
  const wsAtTopDb = satHumidityRatio(unit === 'IP' ? fToC(dbAtWMax) : dbAtWMax, pressureKpa);

  if (dbAtWMax <= c.dbMax && dbAtWMax >= c.dbMin && wsAtTopDb >= c.wMax) {
    return { upper: { db: dbAtWMax, w: c.wMax }, lower, hitSide };
  }

  // Otherwise intersect constant-enthalpy line with saturation curve via bisection
  let lo: number = c.dbMin - 5;
  let hi: number = c.dbMax;
  const hSat = (db: number) => {
    const ws = satHumidityRatio(unit === 'IP' ? fToC(db) : db, pressureKpa);
    return c.cpa * db + ws * (c.hg0 + c.cpv * db);
  };
  if (hVal < hSat(lo) || hVal > hSat(hi)) return null;

  for (let i = 0; i < 36; i++) {
    const mid = 0.5 * (lo + hi);
    if (hSat(mid) < hVal) lo = mid;
    else hi = mid;
  }
  const satDb = 0.5 * (lo + hi);
  const satW = satHumidityRatio(unit === 'IP' ? fToC(satDb) : satDb, pressureKpa);
  if (satW > c.wMax) {
    return { upper: { db: dbAtWMax, w: c.wMax }, lower, hitSide };
  }
  if (satDb < c.dbMin) {
    // Hits left vertical line at dbMin
    const wAtDbMin = (hVal - c.cpa * c.dbMin) / (c.hg0 + c.cpv * c.dbMin);
    if (wAtDbMin < 0 || wAtDbMin > c.wMax) return null;
    return { upper: { db: c.dbMin, w: wAtDbMin }, lower, hitSide };
  }
  return { upper: { db: satDb, w: satW }, lower, hitSide };
}

/**
 * Render the complete static psychrometric base chart (paper, title, grid, scales, hatched enthalpy band, protractor).
 */
export function renderBaseChart(
  ctx: CanvasRenderingContext2D,
  tf: ChartTransform,
  pressureKpa: number,
  layers: ChartLayerToggles
) {
  const { layout, unit, viewport } = tf;
  const c = ENTHALPY_CONST[unit];
  const zoom = viewport.zoom;
  const satPts = getSaturationBoundaryPoints(unit, pressureKpa, 180);

  // Clean crisp engineering paper background
  ctx.save();
  ctx.fillStyle = PAPER_BG;
  ctx.fillRect(0, 0, layout.width, layout.height);

  if (layers.dimGrid) {
    ctx.globalAlpha = 0.24;
  }

  // --- 1. Chart Title Block (top-left, generic non-trademarked engineering header) ---
  drawChartTitle(ctx, tf, pressureKpa);

  // --- 2. Hatched Diagonal Enthalpy Band (outside upper-left saturation curve) ---
  if (layers.h) {
    drawEnthalpyBandAndExtensions(ctx, tf, satPts, pressureKpa, layers.secondaryW);
  }

  // --- 3. Clipped Interior Grid Lines ---
  ctx.save();
  traceEnvelopePath(ctx, tf, satPts);
  ctx.clip();

  // 3a. Horizontal Humidity Ratio Grid Lines (W)
  const wStepMinor = zoom > 1.35 ? 0.0005 : 0.001;
  const wSteps = Math.round(c.wMax / wStepMinor);
  for (let i = 1; i <= wSteps; i++) {
    const w = +(i * wStepMinor).toFixed(5);
    const isMajor = Math.abs((w * 1000) % 2) < 1e-4;
    const pL = tf.dbWToPx(c.dbMin - 5, w);
    const pR = tf.dbWToPx(c.dbMax + 1, w);
    ctx.beginPath();
    ctx.moveTo(pL.x, pL.y);
    ctx.lineTo(pR.x, pR.y);
    ctx.strokeStyle = isMajor ? INK_PRIMARY : INK_MINOR;
    ctx.lineWidth = isMajor ? 0.85 : 0.42;
    ctx.stroke();
  }

  // 3b. Dry-Bulb Temperature Isotherms (slightly tilted via Mollier transform)
  const dbStepMinor = unit === 'IP' ? 1 : zoom > 1.35 ? 0.5 : 1;
  const dbMajorEvery = 5;
  for (let db: number = c.dbMin; db <= c.dbMax + 1e-6; db = +(db + dbStepMinor).toFixed(4)) {
    const isMajor = Math.abs(db % dbMajorEvery) < 1e-4;
    const pBot = tf.dbWToPx(db, 0);
    const pTop = tf.dbWToPx(db, c.wMax);
    ctx.beginPath();
    ctx.moveTo(pBot.x, pBot.y);
    ctx.lineTo(pTop.x, pTop.y);
    ctx.strokeStyle = isMajor ? INK_PRIMARY : INK_MINOR;
    ctx.lineWidth = isMajor ? 0.9 : 0.42;
    ctx.stroke();
  }

  // 3c. Constant Enthalpy Interior Lines (strictly straight & parallel in Mollier space)
  if (layers.h) {
    const hMin = unit === 'IP' ? 10 : 10;
    const hMax = unit === 'IP' ? 62 : 126;
    const hStepMinor = unit === 'IP' ? 1 : zoom > 1.3 ? 1 : 2;
    const hMajorEvery = unit === 'IP' ? 5 : 10;

    for (let h = hMin; h <= hMax; h += hStepMinor) {
      const ep = enthalpyLineEndpoints(h, unit, pressureKpa);
      if (!ep) continue;
      const isMajor = h % hMajorEvery === 0;
      const p1 = tf.dbWToPx(ep.upper.db, ep.upper.w);
      const p2 = tf.dbWToPx(ep.lower.db, ep.lower.w);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.strokeStyle = isMajor ? INK_MAJOR : INK_FAINT;
      ctx.lineWidth = isMajor ? 0.95 : 0.42;
      ctx.stroke();
    }
  }

  // 3d. Wet-Bulb Temperature Lines (slanted, thermodynamically exact)
  if (layers.wb) {
    const wbMin = unit === 'IP' ? 35 : 2;
    const wbMax = unit === 'IP' ? 92 : 35;
    const wbStep = 1;
    const wbMajorEvery = 5;

    for (let wb = wbMin; wb <= wbMax; wb += wbStep) {
      const isMajor = wb % wbMajorEvery === 0;
      const wbC = unit === 'IP' ? fToC(wb) : wb;
      const wsStart = satHumidityRatio(wbC, pressureKpa);
      if (wsStart > c.wMax * 1.15) continue;

      ctx.beginPath();
      let started = false;
      const samples = 24;
      for (let s = 0; s <= samples; s++) {
        const db = wb + ((c.dbMax - wb) * s) / samples;
        if (db < c.dbMin - 2) continue;
        const dbC = unit === 'IP' ? fToC(db) : db;
        const w = wFromDbWbC(dbC, wbC, pressureKpa);
        if (w < -0.001) break;
        const pt = tf.dbWToPx(db, Math.max(0, w));
        if (!started) {
          ctx.moveTo(pt.x, pt.y);
          started = true;
        } else {
          ctx.lineTo(pt.x, pt.y);
        }
      }
      ctx.strokeStyle = isMajor ? INK_MAJOR : INK_MINOR;
      ctx.lineWidth = isMajor ? 0.9 : 0.36;
      if (!isMajor) ctx.setLineDash([3, 2]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // 3e. Relative Humidity Curves (10% to 90%)
  if (layers.rh) {
    for (let rh = 10; rh <= 90; rh += 10) {
      ctx.beginPath();
      let started = false;
      const steps = 110;
      for (let i = 0; i <= steps; i++) {
        const db = c.dbMin + ((c.dbMax - c.dbMin) * i) / steps;
        const dbC = unit === 'IP' ? fToC(db) : db;
        const pw = (rh / 100) * satVaporPressureKpa(dbC);
        const w = wFromVaporPressure(pw, pressureKpa);
        if (w > c.wMax + 0.002) break;
        const pt = tf.dbWToPx(db, w);
        if (!started) {
          ctx.moveTo(pt.x, pt.y);
          started = true;
        } else {
          ctx.lineTo(pt.x, pt.y);
        }
      }
      ctx.strokeStyle = INK_MAJOR;
      ctx.lineWidth = rh === 50 ? 1.25 : 0.95;
      ctx.stroke();
    }
  }

  // 3f. Specific Volume Lines (v)
  if (layers.v) {
    const vList =
      unit === 'IP'
        ? [12.5, 13.0, 13.5, 14.0, 14.5, 15.0, 15.5]
        : [0.78, 0.8, 0.82, 0.84, 0.86, 0.88, 0.9, 0.92, 0.94, 0.96];
    const pPsia = kpaToPsia(pressureKpa);

    for (const vTarget of vList) {
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= 30; i++) {
        const w = (c.wMax * i) / 30;
        let db: number;
        if (unit === 'IP') {
          db = (vTarget * pPsia) / (0.370486 * (1 + 1.607858 * w)) - 459.67;
        } else {
          db = (vTarget * pressureKpa) / (0.287042 * (1 + 1.607858 * w)) - 273.15;
        }
        const pt = tf.dbWToPx(db, w);
        if (!started) {
          ctx.moveTo(pt.x, pt.y);
          started = true;
        } else {
          ctx.lineTo(pt.x, pt.y);
        }
      }
      ctx.strokeStyle = INK_MAJOR;
      ctx.lineWidth = 1.05;
      ctx.stroke();
    }
  }

  // Interior inline labels (RH, WB, Volume) drawn inside clip region
  drawInteriorLabels(ctx, tf, pressureKpa, layers);

  ctx.restore(); // end interior clip

  // --- 4. Crisp Chart Outer Envelope & Saturation Curve ---
  traceEnvelopePath(ctx, tf, satPts);
  ctx.strokeStyle = INK_MAJOR;
  ctx.lineWidth = 1.85;
  ctx.stroke();

  // --- 5. Axis Ticks & Labels (Bottom DB, Right W + Optional Secondary gr/lb or g/kg, Saturation Temp) ---
  drawAxesAndLabels(ctx, tf, satPts, pressureKpa, layers);

  // --- 6. Top-Left Mathematical Protractor (Qs/Qt & Δh/ΔW) ---
  if (layers.protractor) {
    drawProtractor(ctx, tf);
  }

  ctx.restore();
}

function drawChartTitle(ctx: CanvasRenderingContext2D, tf: ChartTransform, pressureKpa: number) {
  const { layout, unit, viewport } = tf;
  const isSeaLevel = Math.abs(pressureKpa - STD_PRESSURE_KPA) < 0.05;
  const pText =
    unit === 'IP'
      ? `${kpaToInHg(pressureKpa).toFixed(3)} IN. HG (${kpaToPsia(pressureKpa).toFixed(3)} PSIA)`
      : `${pressureKpa.toFixed(3)} kPa`;
  const altM = kpaToAltitudeMeters(pressureKpa);
  const elevText = isSeaLevel
    ? 'SEA LEVEL'
    : unit === 'IP'
      ? `ALTITUDE ${Math.round(altM / 0.3048)} FT`
      : `ALTITUDE ${Math.round(altM)} M`;

  const anchor = tf.xyToPx(layout.xMin + (layout.xMax - layout.xMin) * 0.02, layout.yMax * 1.03);
  const scale = Math.max(0.75, Math.min(1.25, (layout.width / 1000) * Math.min(1.2, viewport.zoom)));

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = INK_MAJOR;
  ctx.font = `700 ${Math.round(14 * scale)}px ${FONT_CHART}`;
  ctx.fillText(`PSYCHROMETRIC CHART (${unit})`, anchor.x, Math.max(8, anchor.y - 22 * scale));

  ctx.font = `600 ${Math.round(9.5 * scale)}px ${FONT_CHART}`;
  ctx.fillStyle = INK_PRIMARY;
  ctx.fillText(`NORMAL TEMPERATURE • ${elevText}`, anchor.x, Math.max(24, anchor.y - 5 * scale));

  ctx.font = `500 ${Math.round(8.5 * scale)}px ${FONT_MONO}`;
  ctx.fillText(`BAROMETRIC PRESSURE: ${pText}`, anchor.x, Math.max(36, anchor.y + 8 * scale));
  ctx.restore();
}

/**
 * Draw the authentic upper-left hatched diagonal enthalpy band AND bottom/right enthalpy extension ticks.
 */
function drawEnthalpyBandAndExtensions(
  ctx: CanvasRenderingContext2D,
  tf: ChartTransform,
  satPts: Array<{ db: number; w: number }>,
  pressureKpa: number,
  showSecondaryW: boolean
) {
  const { unit, viewport, layout } = tf;
  const c = ENTHALPY_CONST[unit];
  const isCompact = layout.width < 560;
  const fontSize = Math.max(8, Math.min(11, (isCompact ? 8.2 : 9.5) * Math.sqrt(viewport.zoom)));

  // Compute exact canvas unit vector pointing diagonally up-left along a constant-enthalpy line
  const hRef = unit === 'IP' ? 30 : 60;
  const pA = tf.dbWToPx(hRef / c.cpa, 0);
  const pB = tf.dbWToPx((hRef - c.hg0 * 0.01) / (c.cpa + c.cpv * 0.01), 0.01);
  const vx = pB.x - pA.x;
  const vy = pB.y - pA.y;
  const vLen = Math.hypot(vx, vy) || 1;
  const ux = vx / vLen; // points up-left along constant-h
  const uy = vy / vLen;

  // Define the outer straight boundary line of the diagonal enthalpy scale band:
  const bandMinX = tf.layout.xMin + (unit === 'IP' ? 1.5 : 0.9);
  const bandOffsetPx = Math.max(18, Math.min(42, (isCompact ? 22 : 34) * viewport.zoom));

  // Build outer envelope points shifted along constant-h direction (clamped cleanly at W = wMax)
  const satPx = satPts.map((pt) => tf.dbWToPx(pt.db, pt.w));
  const outerPx: Point2D[] = satPts.map((pt, idx) => {
    const p = satPx[idx];
    const frac = pt.w / c.wMax;
    const extra = bandOffsetPx * (1.05 - 0.12 * frac);
    return {
      x: Math.max(tf.xyToPx(bandMinX, pt.w).x, p.x + ux * extra),
      y: Math.max(tf.dbWToPx(c.dbMax, c.wMax).y, p.y + uy * extra),
    };
  });

  // Draw band polygon border & diagonal hatches
  const hMin = unit === 'IP' ? 10 : 10;
  const hMax = unit === 'IP' ? 60 : 120;
  const hTickStep = unit === 'IP' ? 0.5 : 1;
  const hMajorEvery = unit === 'IP' ? 5 : 10;
  const hLabelStart = unit === 'IP' ? 15 : 10;

  // Clip strictly to the band region between saturation curve and outer diagonal rail
  ctx.save();
  ctx.beginPath();
  if (satPx.length > 0) {
    ctx.moveTo(satPx[0].x, satPx[0].y);
    for (let i = 1; i < satPx.length; i++) ctx.lineTo(satPx[i].x, satPx[i].y);
    for (let i = outerPx.length - 1; i >= 0; i--) ctx.lineTo(outerPx[i].x, outerPx[i].y);
    ctx.closePath();
  }
  ctx.fillStyle = 'rgba(0, 107, 78, 0.035)';
  ctx.fill();
  ctx.clip();

  for (let h = hMin; h <= hMax + 1e-6; h = +(h + hTickStep).toFixed(3)) {
    const ep = enthalpyLineEndpoints(h, unit, pressureKpa);
    if (!ep) continue;
    const isMajor = Math.abs(h % hMajorEvery) < 1e-4;
    const isMid = !isMajor && Math.abs(h % (unit === 'IP' ? 1 : 2)) < 1e-4;
    const pSat = tf.dbWToPx(ep.upper.db, ep.upper.w);
    const pExt = { x: pSat.x + ux * bandOffsetPx * 1.6, y: pSat.y + uy * bandOffsetPx * 1.6 };

    ctx.beginPath();
    ctx.moveTo(pSat.x, pSat.y);
    ctx.lineTo(pExt.x, pExt.y);
    ctx.strokeStyle = isMajor ? INK_MAJOR : INK_MINOR;
    ctx.lineWidth = isMajor ? 1.15 : isMid ? 0.6 : 0.35;
    ctx.stroke();
  }
  ctx.restore();

  // Draw crisp outer rail line of the enthalpy band
  if (outerPx.length > 1) {
    ctx.beginPath();
    ctx.moveTo(outerPx[0].x, outerPx[0].y);
    for (let i = 1; i < outerPx.length; i++) ctx.lineTo(outerPx[i].x, outerPx[i].y);
    ctx.strokeStyle = INK_MAJOR;
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  // Labels along outer upper-left enthalpy rail AND bottom/right extension ticks
  ctx.save();
  ctx.font = `600 ${fontSize}px ${FONT_MONO}`;
  for (let h = hLabelStart; h <= hMax + 1e-6; h += hMajorEvery) {
    const ep = enthalpyLineEndpoints(h, unit, pressureKpa);
    if (!ep) continue;

    // Upper-left label just outside the band (multiples of 5 for IP: 15..60; multiples of 10 for SI: 10..120)
    const pSat = tf.dbWToPx(ep.upper.db, ep.upper.w);
    const hitTop = Math.abs(ep.upper.w - c.wMax) < 1e-4;
    const labelDist = hitTop ? 13 * Math.min(1.2, viewport.zoom) : bandOffsetPx * 1.18;
    const lblX = pSat.x + ux * labelDist;
    const lblY = pSat.y + uy * labelDist;

    ctx.textAlign = hitTop ? 'center' : 'right';
    ctx.textBaseline = 'middle';
    drawHaloText(ctx, String(h), lblX - (hitTop ? 0 : 2), lblY - (hitTop ? 4 : 1), INK_MAJOR, 2.8);

    // Bottom / Right extension tick & matching enthalpy label (placed outside W / secondary W columns)
    const pLow = tf.dbWToPx(ep.lower.db, ep.lower.w);
    if (ep.hitSide === 'bottom') {
      const tickLen = isCompact ? 13 : 16;
      const pTickEnd = { x: pLow.x - ux * tickLen, y: pLow.y - uy * tickLen };
      ctx.beginPath();
      ctx.moveTo(pLow.x, pLow.y);
      ctx.lineTo(pTickEnd.x, pTickEnd.y);
      ctx.strokeStyle = INK_MAJOR;
      ctx.lineWidth = 1.0;
      ctx.stroke();

      const pLbl = {
        x: pLow.x - ux * (tickLen + 11),
        y: pLow.y - uy * (tickLen + 11),
      };
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      drawHaloText(ctx, String(h), pLbl.x, pLbl.y, INK_PRIMARY, 2.5);
    } else {
      // Right side: place extension ticks neatly outside the W (and optional g/kg) label columns
      const rightSkip = showSecondaryW ? (isCompact ? 54 : 68) : isCompact ? 34 : 42;
      const tickStart = {
        x: pLow.x + rightSkip,
        y: pLow.y - (uy / Math.max(0.15, Math.abs(ux))) * rightSkip,
      };
      const tickEnd = { x: tickStart.x - ux * 9, y: tickStart.y - uy * 9 };
      ctx.beginPath();
      ctx.moveTo(tickStart.x, tickStart.y);
      ctx.lineTo(tickEnd.x, tickEnd.y);
      ctx.strokeStyle = INK_PRIMARY;
      ctx.lineWidth = 0.95;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      drawHaloText(ctx, String(h), tickEnd.x + 2, tickEnd.y + 1, INK_PRIMARY, 2.5);
    }
  }

  // Diagonal title along the upper-left enthalpy band
  const midIdx = Math.floor(outerPx.length * 0.45);
  if (outerPx[midIdx] && outerPx[Math.min(outerPx.length - 1, midIdx + 12)]) {
    const p1 = outerPx[midIdx];
    const p2 = outerPx[Math.min(outerPx.length - 1, midIdx + 12)];
    const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    ctx.save();
    ctx.translate(p1.x - 24 * Math.min(1.2, viewport.zoom), p1.y - 24 * Math.min(1.2, viewport.zoom));
    ctx.rotate(angle);
    ctx.font = `700 ${Math.max(8, fontSize)}px ${FONT_CHART}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const title =
      unit === 'IP'
        ? 'ENTHALPY — BTU PER POUND OF DRY AIR'
        : 'ENTHALPY — kJ PER KILOGRAM OF DRY AIR';
    drawHaloText(ctx, title, 0, 0, INK_MAJOR, 3);
    ctx.restore();
  }
  ctx.restore();
}

/** Draw clean, non-overlapping interior labels for RH%, WB, and Specific Volume */
function drawInteriorLabels(
  ctx: CanvasRenderingContext2D,
  tf: ChartTransform,
  pressureKpa: number,
  layers: ChartLayerToggles
) {
  const { unit, viewport } = tf;
  const c = ENTHALPY_CONST[unit];
  const fontSize = Math.max(8, Math.min(11, 9.2 * Math.sqrt(viewport.zoom)));

  // RH% inline labels along a smooth diagonal band
  if (layers.rh) {
    ctx.save();
    ctx.font = `600 ${fontSize}px ${FONT_CHART}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const baseDb = unit === 'IP' ? 62 : 17;
    for (let rh = 10; rh <= 90; rh += 10) {
      const db = baseDb + (unit === 'IP' ? (50 - rh) * 0.14 : (50 - rh) * 0.08);
      const dbC = unit === 'IP' ? fToC(db) : db;
      const pw = (rh / 100) * satVaporPressureKpa(dbC);
      const w = wFromVaporPressure(pw, pressureKpa);
      if (w <= 0.0005 || w >= c.wMax - 0.001) continue;

      // Tangent angle along RH curve
      const db2 = db + (unit === 'IP' ? 2 : 1);
      const db2C = unit === 'IP' ? fToC(db2) : db2;
      const w2 = wFromVaporPressure((rh / 100) * satVaporPressureKpa(db2C), pressureKpa);
      const p1 = tf.dbWToPx(db, w);
      const p2 = tf.dbWToPx(db2, w2);
      const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);

      ctx.save();
      ctx.translate(p1.x, p1.y);
      ctx.rotate(angle);
      const label = rh === 10 ? '10% RELATIVE HUMIDITY' : `${rh}%`;
      drawHaloText(ctx, label, 0, -1, INK_MAJOR, 3.2);
      ctx.restore();
    }
    ctx.restore();
  }

  // Specific volume rotated inline labels
  if (layers.v) {
    ctx.save();
    ctx.font = `600 ${fontSize}px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const vList =
      unit === 'IP'
        ? [12.5, 13.0, 13.5, 14.0, 14.5, 15.0]
        : [0.78, 0.8, 0.82, 0.84, 0.86, 0.88, 0.9, 0.92, 0.94];
    const pPsia = kpaToPsia(pressureKpa);
    const wAnchor = 0.0065;
    const wAnchor2 = 0.012;

    for (const vTarget of vList) {
      const dbAt = (w: number) =>
        unit === 'IP'
          ? (vTarget * pPsia) / (0.370486 * (1 + 1.607858 * w)) - 459.67
          : (vTarget * pressureKpa) / (0.287042 * (1 + 1.607858 * w)) - 273.15;

      const db1 = dbAt(wAnchor);
      const db2 = dbAt(wAnchor2);
      if (db1 < c.dbMin + 2 || db1 > c.dbMax - 2) continue;
      // Ensure point is below saturation
      if (wAnchor > satHumidityRatio(unit === 'IP' ? fToC(db1) : db1, pressureKpa) * 0.9) continue;

      const p1 = tf.dbWToPx(db1, wAnchor);
      const p2 = tf.dbWToPx(db2, wAnchor2);
      let angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      if (angle > Math.PI / 2) angle -= Math.PI;
      if (angle < -Math.PI / 2) angle += Math.PI;

      ctx.save();
      ctx.translate(p1.x, p1.y);
      ctx.rotate(angle);
      const isDescLine = (unit === 'IP' && vTarget === 14.0) || (unit === 'SI' && vTarget === 0.86);
      const txt = isDescLine
        ? unit === 'IP'
          ? '14.0 VOLUME — FT³/LB DRY AIR'
          : '0.86 VOLUME — M³/KG DRY AIR'
        : vTarget.toFixed(unit === 'IP' ? 1 : 2);
      drawHaloText(ctx, txt, 0, 0, INK_MAJOR, 3.2);
      ctx.restore();
    }
    ctx.restore();
  }

  // Interior Wet-Bulb labels along a clear upper-right diagonal
  if (layers.wb) {
    ctx.save();
    ctx.font = `600 ${fontSize}px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const wbMarks = unit === 'IP' ? [55, 60, 65, 70, 75, 80, 85] : [15, 20, 25, 30];
    for (const wb of wbMarks) {
      const wbC = unit === 'IP' ? fToC(wb) : wb;
      const dbSample = wb + (unit === 'IP' ? 12 : 7);
      if (dbSample > c.dbMax - 4) continue;
      const dbC = unit === 'IP' ? fToC(dbSample) : dbSample;
      const w = wFromDbWbC(dbC, wbC, pressureKpa);
      if (w <= 0.002 || w >= c.wMax - 0.002) continue;

      const db2 = dbSample + (unit === 'IP' ? 4 : 2);
      const w2 = wFromDbWbC(unit === 'IP' ? fToC(db2) : db2, wbC, pressureKpa);
      const p1 = tf.dbWToPx(dbSample, w);
      const p2 = tf.dbWToPx(db2, w2);
      const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);

      ctx.save();
      ctx.translate(p1.x, p1.y);
      ctx.rotate(angle);
      const isTitleLine = (unit === 'IP' && wb === 85) || (unit === 'SI' && wb === 30);
      const txt = isTitleLine
        ? unit === 'IP'
          ? '85 WET BULB TEMP — °F'
          : '30 WET BULB TEMP — °C'
        : String(wb);
      drawHaloText(ctx, txt, 0, 0, INK_PRIMARY, 3.0);
      ctx.restore();
    }
    ctx.restore();
  }
}

function drawAxesAndLabels(
  ctx: CanvasRenderingContext2D,
  tf: ChartTransform,
  satPts: Array<{ db: number; w: number }>,
  pressureKpa: number,
  layers: ChartLayerToggles
) {
  const { unit, viewport, layout } = tf;
  const c = ENTHALPY_CONST[unit];
  const isCompact = layout.width < 560;
  const fontSize = Math.max(8, Math.min(11, (isCompact ? 8.5 : 9.8) * Math.sqrt(viewport.zoom)));

  // --- Bottom Dry-Bulb Axis ---
  ctx.save();
  ctx.font = `600 ${fontSize}px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const dbLabelStep = isCompact && viewport.zoom < 1.2 ? 10 : 5;
  const dbStart = Math.ceil(c.dbMin / 5) * 5;
  for (let db = dbStart; db <= c.dbMax; db += dbLabelStep) {
    const p = tf.dbWToPx(db, 0);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x, p.y + 4);
    ctx.strokeStyle = INK_MAJOR;
    ctx.lineWidth = 1;
    ctx.stroke();
    drawHaloText(ctx, String(db), p.x, p.y + 5, INK_MAJOR, 2.4);
  }
  // Bottom DB Axis Title (placed clearly below bottom enthalpy extension labels)
  const pMidBot = tf.dbWToPx((c.dbMin + c.dbMax) * 0.52, 0);
  ctx.font = `700 ${Math.max(8.5, fontSize)}px ${FONT_CHART}`;
  drawHaloText(
    ctx,
    unit === 'IP' ? 'DRY BULB TEMPERATURE — °F' : 'DRY BULB TEMPERATURE — °C',
    pMidBot.x,
    pMidBot.y + (isCompact ? 38 : 40),
    INK_MAJOR,
    2.6
  );

  // --- Right Vertical Humidity Ratio Axis (W) + Optional Secondary Scale (gr/lb or g/kg) ---
  ctx.font = `600 ${fontSize}px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const wLabelStep = isCompact && viewport.zoom < 1.2 ? 0.004 : 0.002;
  for (let w = 0; w <= c.wMax + 1e-6; w = +(w + wLabelStep).toFixed(4)) {
    const p = tf.dbWToPx(c.dbMax, w);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + 4, p.y);
    ctx.strokeStyle = INK_MAJOR;
    ctx.lineWidth = 1;
    ctx.stroke();
    const primaryLabel = w === 0 ? '0' : w.toFixed(3).replace(/^0/, '');
    drawHaloText(ctx, primaryLabel, p.x + 6, p.y, INK_MAJOR, 2.4);

    if (layers.secondaryW) {
      const secVal = unit === 'IP' ? Math.round(w * 7000) : Math.round(w * 1000);
      drawHaloText(ctx, String(secVal), p.x + (isCompact ? 34 : 42), p.y, '#0F766E', 2.4);
    }
  }

  // Vertical right axis title (placed cleanly outside enthalpy extension ticks)
  const pMidRight = tf.dbWToPx(c.dbMax, c.wMax * 0.52);
  ctx.save();
  ctx.translate(
    pMidRight.x + (layers.secondaryW ? (isCompact ? 76 : 100) : isCompact ? 54 : 74),
    pMidRight.y
  );
  ctx.rotate(-Math.PI / 2);
  ctx.font = `700 ${Math.max(8, fontSize - 0.5)}px ${FONT_CHART}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const wTitle =
    unit === 'IP'
      ? layers.secondaryW
        ? 'HUMIDITY RATIO — LB/LB (GR/LB)'
        : 'HUMIDITY RATIO — LB MOISTURE / LB DRY AIR'
      : layers.secondaryW
        ? 'HUMIDITY RATIO — KG/KG (G/KG)'
        : 'HUMIDITY RATIO — KG MOISTURE / KG DRY AIR';
  drawHaloText(ctx, wTitle, 0, 0, INK_MAJOR, 2.6);
  ctx.restore();

  // --- Saturation Temperature Labels along the 100% RH curve ---
  ctx.font = `600 ${fontSize}px ${FONT_MONO}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const satLabelStep = 5;
  const satStart = unit === 'IP' ? 35 : 5;
  const satEnd = unit === 'IP' ? 90 : 32;
  for (let t = satStart; t <= satEnd; t += satLabelStep) {
    const ws = satHumidityRatio(unit === 'IP' ? fToC(t) : t, pressureKpa);
    if (ws > c.wMax - 0.0005) break;
    const p = tf.dbWToPx(t, ws);
    // Tiny tick along saturation curve
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
    ctx.fillStyle = INK_MAJOR;
    ctx.fill();
    drawHaloText(ctx, String(t), p.x - 5, p.y - 3, INK_MAJOR, 2.8);
  }

  // Saturation curve title
  const midSat = satPts[Math.floor(satPts.length * 0.52)];
  const nextSat = satPts[Math.min(satPts.length - 1, Math.floor(satPts.length * 0.52) + 8)];
  if (midSat && nextSat) {
    const p1 = tf.dbWToPx(midSat.db, midSat.w);
    const p2 = tf.dbWToPx(nextSat.db, nextSat.w);
    const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    ctx.save();
    ctx.translate(p1.x - 10, p1.y - 10);
    ctx.rotate(angle);
    ctx.font = `700 ${Math.max(8, fontSize - 0.5)}px ${FONT_CHART}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    drawHaloText(
      ctx,
      unit === 'IP' ? 'SATURATION TEMPERATURE — °F' : 'SATURATION TEMPERATURE — °C',
      0,
      0,
      INK_MAJOR,
      3.0
    );
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Draw the Mathematically Exact Top-Left Protractor (Qs/Qt SHR inner arc & Δh/ΔW outer arc).
 * Every single tick angle is computed dynamically from tf.angleForShr() and tf.angleForDhDw()!
 */
export function drawProtractor(ctx: CanvasRenderingContext2D, tf: ChartTransform) {
  const { unit } = tf;
  const g = tf.getProtractorGeometry();
  const { cx, cy, outerRadius, innerRadius } = g;

  ctx.save();

  // Subtle white paper backdrop disc for ultra-clean readability
  ctx.beginPath();
  ctx.arc(cx, cy, outerRadius + 22, 0, Math.PI, false);
  ctx.lineTo(cx - outerRadius - 22, cy - 12);
  ctx.lineTo(cx + outerRadius + 22, cy - 12);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fill();

  // Top horizontal baseline (1.0 to 1.0) & center crosshair (+)
  ctx.beginPath();
  ctx.moveTo(cx - outerRadius, cy);
  ctx.lineTo(cx + outerRadius, cy);
  ctx.strokeStyle = INK_MAJOR;
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Center crosshair (+)
  ctx.beginPath();
  ctx.moveTo(cx - 5, cy);
  ctx.lineTo(cx + 5, cy);
  ctx.moveTo(cx, cy - 5);
  ctx.lineTo(cx, cy + 5);
  ctx.strokeStyle = INK_MAJOR;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Inner semicircle (Qs/Qt = SHR)
  ctx.beginPath();
  ctx.arc(cx, cy, innerRadius, 0, Math.PI, false);
  ctx.strokeStyle = INK_MAJOR;
  ctx.lineWidth = 1.05;
  ctx.stroke();

  // Outer semicircle (Δh/ΔW)
  ctx.beginPath();
  ctx.arc(cx, cy, outerRadius, 0, Math.PI, false);
  ctx.strokeStyle = INK_PRIMARY;
  ctx.lineWidth = 0.95;
  ctx.stroke();

  const tickFontSize = Math.max(7, Math.min(9.5, outerRadius * 0.095));
  ctx.font = `600 ${tickFontSize}px ${FONT_MONO}`;

  // Inner SHR ticks (Qs/Qt) with automatic angular collision avoidance so labels never crowd or overlap
  const shrTicks =
    unit === 'IP'
      ? [1.0, 0.8, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 0, -0.2, -0.5, -1.0, -2.0, 2.0]
      : [1.0, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 0, -0.2, -0.5, -1.0, -2.0, 2.0];

  const minInnerAngleGap = Math.max(0.18, (tickFontSize * 2.15) / Math.max(30, innerRadius - 12));
  const placedInnerAngles: number[] = [];

  for (const val of shrTicks) {
    const angle = tf.angleForShr(val);
    if (angle < -0.02 || angle > Math.PI + 0.02) continue;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    ctx.beginPath();
    ctx.moveTo(cx + cos * (innerRadius - 4), cy + sin * (innerRadius - 4));
    ctx.lineTo(cx + cos * innerRadius, cy + sin * innerRadius);
    ctx.strokeStyle = INK_MAJOR;
    ctx.lineWidth = 0.95;
    ctx.stroke();

    // Only print text label if angular separation from previously placed labels avoids overlap
    if (placedInnerAngles.every((a) => Math.abs(a - angle) >= minInnerAngleGap)) {
      placedInnerAngles.push(angle);
      const lblR = innerRadius - Math.max(10, outerRadius * 0.135);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = INK_MAJOR;
      const label = val === 0 ? '0' : val.toFixed(1);
      ctx.fillText(label, cx + cos * lblR, cy + sin * lblR);
    }
  }

  // Outer Δh/ΔW ticks (IP in Btu/lb_w, SI in kJ/g = kJ/kg / 1000) with angular collision avoidance
  const dhDwTicks =
    unit === 'IP'
      ? [
          { val: 5000, label: '5000' },
          { val: 3000, label: '3000' },
          { val: 2000, label: '2000' },
          { val: 1500, label: '1500' },
          { val: 1000, label: '1000' },
          { val: 500, label: '500' },
          { val: 0, label: '0' },
          { val: -1000, label: '-1000' },
          { val: -2000, label: '-2000' },
        ]
      : [
          { val: 10000, label: '10' },
          { val: 5000, label: '5.0' },
          { val: 3000, label: '3.0' },
          { val: 2500, label: '2.5' },
          { val: 2000, label: '2.0' },
          { val: 1000, label: '1.0' },
          { val: 0, label: '0.0' },
          { val: -2000, label: '-2.0' },
          { val: -5000, label: '-5.0' },
        ];

  const minOuterAngleGap = Math.max(0.2, (tickFontSize * 2.5) / Math.max(40, outerRadius + 15));
  const placedOuterAngles: number[] = [];

  for (const item of dhDwTicks) {
    const angle = tf.angleForDhDw(item.val);
    if (angle < -0.02 || angle > Math.PI + 0.02) continue;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    ctx.beginPath();
    ctx.moveTo(cx + cos * outerRadius, cy + sin * outerRadius);
    ctx.lineTo(cx + cos * (outerRadius + 5), cy + sin * (outerRadius + 5));
    ctx.strokeStyle = INK_PRIMARY;
    ctx.lineWidth = 0.95;
    ctx.stroke();

    if (placedOuterAngles.every((a) => Math.abs(a - angle) >= minOuterAngleGap)) {
      placedOuterAngles.push(angle);
      const lblR = outerRadius + Math.max(13, outerRadius * 0.16);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = INK_PRIMARY;
      ctx.fillText(item.label, cx + cos * lblR, cy + sin * lblR);
    }
  }

  // Labels inside & below protractor
  const titleSize = Math.max(7.5, Math.min(10, outerRadius * 0.105));
  ctx.font = `700 ${titleSize}px ${FONT_CHART}`;
  ctx.fillStyle = INK_MAJOR;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHR = Qs / Qt', cx, cy + innerRadius * 0.36);

  ctx.font = `600 ${Math.max(7, titleSize - 0.8)}px ${FONT_CHART}`;
  ctx.fillStyle = INK_PRIMARY;
  ctx.fillText(
    unit === 'IP' ? 'Δh / ΔW (Btu/lb)' : 'Δh / ΔW (kJ/g)',
    cx,
    cy + outerRadius + 30
  );

  ctx.restore();
}

/**
 * Draw dynamic interactive overlays: processes, pinned points, active Point P, hover crosshair,
 * and dashed orange parallel reference ray on the Protractor.
 */
export function renderDynamicOverlays(
  ctx: CanvasRenderingContext2D,
  tf: ChartTransform,
  activeState: PsychroState,
  pinnedPoints: PinnedPoint[],
  hoverState: PsychroState | null,
  processOverlay: ProcessOverlayData | null,
  layers: ChartLayerToggles
) {
  ctx.save();

  // 1. Process Segments (S -> R, R -> OA, M -> S -> ADP)
  if (processOverlay) {
    for (const seg of processOverlay.segments) {
      const p1 = tf.dbWToPx(seg.from.db, seg.from.w);
      const p2 = tf.dbWToPx(seg.to.db, seg.to.w);

      // White halo under line
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = 5;
      if (seg.dashed) ctx.setLineDash([7, 5]);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.strokeStyle = seg.color;
      ctx.lineWidth = 2.6;
      if (seg.dashed) ctx.setLineDash([7, 5]);
      ctx.stroke();
      ctx.setLineDash([]);

      if (seg.showArrow) {
        drawArrowhead(ctx, p1, p2, seg.color, 9);
      }

      if (seg.label) {
        const mx = (p1.x + p2.x) * 0.5;
        const my = (p1.y + p2.y) * 0.5;
        ctx.font = `700 10.5px ${FONT_CHART}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        drawHaloText(ctx, seg.label, mx, my - 6, seg.color, 3.6);
      }
      ctx.restore();
    }

    // Derived markers (M, ADP — place ADP label bottom-left so it never collides with Supply S)
    if (processOverlay.derivedMarkers) {
      for (const m of processOverlay.derivedMarkers) {
        drawStateMarker(
          ctx,
          tf,
          m.state,
          m.label,
          m.color,
          false,
          m.label === 'ADP' ? 'bottom-left' : 'top-right'
        );
      }
    }

    // Parallel dashed orange ray on the Top-Left Protractor!
    if (layers.protractor && processOverlay.protractorVector) {
      drawProtractorParallelRay(ctx, tf, processOverlay.protractorVector);
    }
  }

  // 2. Pinned Points (R, S, OA, etc.)
  for (const pt of pinnedPoints) {
    drawStateMarker(ctx, tf, pt.state, pt.label, pt.color, false);
  }

  // 3. Active Point P
  drawStateMarker(ctx, tf, activeState, 'P', '#EA580C', true);

  // 4. Live Hover Crosshair
  if (hoverState) {
    const hp = tf.dbWToPx(hoverState.db, hoverState.w);
    const c = ENTHALPY_CONST[tf.unit];
    const pBot = tf.dbWToPx(hoverState.db, 0);
    const pRight = tf.dbWToPx(c.dbMax, hoverState.w);

    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.moveTo(pBot.x, pBot.y);
    ctx.lineTo(hp.x, hp.y);
    ctx.lineTo(pRight.x, pRight.y);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(hp.x, hp.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export function drawProtractorParallelRay(
  ctx: CanvasRenderingContext2D,
  tf: ChartTransform,
  vec: { from: PsychroState; to: PsychroState; shr: number | null; dhDw: number | null }
) {
  const g = tf.getProtractorGeometry();
  const p1 = tf.dbWToPx(vec.from.db, vec.from.w);
  const p2 = tf.dbWToPx(vec.to.db, vec.to.w);
  let dx = p2.x - p1.x;
  let dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-3) return;
  // Project into lower semicircle (dy >= 0) so it intersects the protractor scales cleanly
  if (dy < 0) {
    dx = -dx;
    dy = -dy;
  }
  const angle = Math.atan2(dy, dx);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const rayR = g.outerRadius + 8;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(g.cx, g.cy);
  ctx.lineTo(g.cx + cos * rayR, g.cy + sin * rayR);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 4.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(g.cx, g.cy);
  ctx.lineTo(g.cx + cos * rayR, g.cy + sin * rayR);
  ctx.strokeStyle = '#EA580C';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([5, 3]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Intersection dot on inner SHR arc
  const dotX = g.cx + cos * g.innerRadius;
  const dotY = g.cy + sin * g.innerRadius;
  ctx.beginPath();
  ctx.arc(dotX, dotY, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#EA580C';
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (vec.shr !== null && Number.isFinite(vec.shr)) {
    ctx.font = `700 9.5px ${FONT_MONO}`;
    const rawX = g.cx + cos * (g.outerRadius + 20);
    const rawY = g.cy + sin * (g.outerRadius + 20);
    // Keep SHR readout inside visible canvas bounds (zero left-edge clipping on mobile)
    const clampedX = Math.max(36, Math.min(tf.layout.width - 36, rawX));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    drawHaloText(ctx, `SHR ${vec.shr.toFixed(2)}`, clampedX, rawY, '#C2410C', 3.6);
  }
  ctx.restore();
}

export function drawStateMarker(
  ctx: CanvasRenderingContext2D,
  tf: ChartTransform,
  state: PsychroState,
  label: string,
  color: string,
  isActive: boolean,
  labelPos: 'top-right' | 'bottom-left' = 'top-right'
) {
  const p = tf.dbWToPx(state.db, state.w);
  ctx.save();
  // Outer white halo ring
  ctx.beginPath();
  ctx.arc(p.x, p.y, isActive ? 7.5 : 6, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(p.x, p.y, isActive ? 5.5 : 4.5, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();

  if (isActive) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 10.5, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = 0.55;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Label pill
  ctx.font = `700 11px ${FONT_CHART}`;
  if (labelPos === 'bottom-left') {
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    drawHaloText(ctx, label, p.x - 8, p.y + 6, color, 4);
  } else {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    drawHaloText(ctx, label, p.x + 9, p.y - 6, color, 4);
  }
  ctx.restore();
}

export function drawArrowhead(
  ctx: CanvasRenderingContext2D,
  from: Point2D,
  to: Point2D,
  color: string,
  size = 10
) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  ctx.save();
  ctx.translate(to.x, to.y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-size, -size * 0.48);
  ctx.lineTo(-size * 0.78, 0);
  ctx.lineTo(-size, size * 0.48);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}
