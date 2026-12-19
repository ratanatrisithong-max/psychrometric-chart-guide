/**
 * True Affine Mollier (h–W) Coordinate Transform & Mathematically Exact Protractor Geometry
 *
 * Mapping:
 *   X = (h - k0 * W) / c_pa
 *   Y = W
 *
 * Because h = c_pa * DB + W * (h_g0 + c_pv * DB), constant enthalpy lines
 * X = h / c_pa - (k0 / c_pa) * Y are strictly straight and parallel, and
 * the DB = T_ref isotherm (120°F in IP, 50°C in SI) is strictly vertical while
 * cooler isotherms tilt gently left as W increases — matching classic sea-level charts.
 */

import {
  ENTHALPY_CONST,
  STD_PRESSURE_KPA,
  UnitSystem,
  enthalpy,
  fToC,
  satHumidityRatio,
} from './psychrometrics';

export interface ChartLayout {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
  /** Visible X bounds in Mollier coordinate units (same scale as °F or °C at W=0) */
  xMin: number;
  xMax: number;
  /** Visible Y bounds in humidity ratio units */
  yMin: number;
  yMax: number;
}

export interface ViewportTransform {
  zoom: number;
  panX: number;
  panY: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface ChartTransform {
  unit: UnitSystem;
  layout: ChartLayout;
  viewport: ViewportTransform;
  /** Pixel scale ∂xPx/∂X (base, before zoom) */
  baseScaleX: number;
  /** Pixel scale ∂yPx/∂Y (base, before zoom, negative because canvas Y points down) */
  baseScaleY: number;
  /** Effective pixel scale ∂xPx/∂X including zoom */
  scaleX: number;
  /** Effective pixel scale ∂yPx/∂Y including zoom (negative) */
  scaleY: number;
  /** Convert (DB, W) in active unit to Mollier (X, Y) */
  dbWToXY: (db: number, w: number) => Point2D;
  /** Convert Mollier (X, Y) back to (DB, W) in active unit */
  xyToDbW: (x: number, y: number) => { db: number; w: number };
  /** Convert Mollier (X, Y) to screen canvas CSS pixels (including zoom & pan) */
  xyToPx: (x: number, y: number) => Point2D;
  /** Convert (DB, W) directly to screen canvas CSS pixels */
  dbWToPx: (db: number, w: number) => Point2D;
  /** Convert screen canvas CSS pixels to Mollier (X, Y) */
  pxToXY: (px: number, py: number) => Point2D;
  /** Convert screen canvas CSS pixels directly to (DB, W) */
  pxToDbW: (px: number, py: number) => { db: number; w: number };
  /** Exact canvas angle (radians, standard screen coords where +x right, +y down) for a given Δh/ΔW ratio */
  angleForDhDw: (dhDw: number) => number;
  /** Exact canvas angle (radians) for a given SHR = Qs/Qt using standard moist-air reference */
  angleForShr: (shr: number) => number;
  /** Protractor center and radii in canvas CSS pixels (in chart space, scales with zoom/pan) */
  getProtractorGeometry: () => ProtractorGeometry;
}

export interface ProtractorGeometry {
  cx: number;
  cy: number;
  outerRadius: number;
  innerRadius: number;
}

/**
 * Compute Mollier (X, Y) from (DB, W) in active unit system.
 */
export function dbWToMollierXY(db: number, w: number, unit: UnitSystem): Point2D {
  const c = ENTHALPY_CONST[unit];
  const h = enthalpy(db, w, unit);
  const x = (h - c.k0 * w) / c.cpa;
  return { x, y: w };
}

/**
 * Exact closed-form inverse from Mollier (X, Y) back to (DB, W).
 */
export function mollierXYToDbW(x: number, y: number, unit: UnitSystem): { db: number; w: number } {
  const c = ENTHALPY_CONST[unit];
  const w = y;
  const h = c.cpa * x + c.k0 * w;
  const db = (h - c.hg0 * w) / (c.cpa + c.cpv * w);
  return { db, w };
}

/**
 * Create default ChartLayout for a given canvas size and unit system.
 * Leaves comfortable room for upper-left enthalpy band, top-left protractor,
 * right humidity-ratio axis (+ optional gr/lb or g/kg), and bottom dry-bulb / enthalpy scale.
 */
export function createChartLayout(
  width: number,
  height: number,
  unit: UnitSystem,
  showSecondaryW = false
): ChartLayout {
  const c = ENTHALPY_CONST[unit];
  const isCompact = width < 560;

  // Extra left margin in Mollier X units to accommodate the hatched diagonal enthalpy scale band
  const xExtraLeft = unit === 'IP' ? 7.0 : 4.2;
  const xExtraRight = unit === 'IP' ? 1.0 : 0.6;
  const yExtraTop = 0.0012;

  const padLeft = isCompact ? 24 : 46;
  const padRight = showSecondaryW ? (isCompact ? 86 : 118) : isCompact ? 62 : 86;
  const rawPadTop = isCompact ? 56 : 52;
  const rawPadBottom = isCompact ? 64 : 62;

  // On tall portrait mobile screens, prevent excessive vertical stretching by centering
  // the plot inside a balanced aspect ratio (max height ≈ 0.92 * plotWidth)
  const availW = Math.max(180, width - padLeft - padRight);
  const availH = Math.max(180, height - rawPadTop - rawPadBottom);
  const maxPlotH = isCompact ? availW * 0.96 : availH;
  const extraV = Math.max(0, availH - maxPlotH);

  const padTop = rawPadTop + extraV * 0.42;
  const padBottom = rawPadBottom + extraV * 0.58;

  return {
    width,
    height,
    padLeft,
    padRight,
    padTop,
    padBottom,
    xMin: c.dbMin - xExtraLeft,
    xMax: c.dbMax + xExtraRight,
    yMin: 0,
    yMax: c.wMax + yExtraTop,
  };
}

/**
 * Build the complete ChartTransform object linking thermodynamic coordinates,
 * Mollier coordinates, canvas pixels, and mathematically exact protractor angles.
 */
export function createChartTransform(
  width: number,
  height: number,
  unit: UnitSystem,
  viewport: ViewportTransform = { zoom: 1, panX: 0, panY: 0 },
  showSecondaryW = false
): ChartTransform {
  const layout = createChartLayout(width, height, unit, showSecondaryW);
  const c = ENTHALPY_CONST[unit];

  const plotW = Math.max(100, layout.width - layout.padLeft - layout.padRight);
  const plotH = Math.max(100, layout.height - layout.padTop - layout.padBottom);

  const baseScaleX = plotW / (layout.xMax - layout.xMin);
  const baseScaleY = -plotH / (layout.yMax - layout.yMin); // Y increases upwards

  const scaleX = baseScaleX * viewport.zoom;
  const scaleY = baseScaleY * viewport.zoom;

  const xyToBasePx = (x: number, y: number): Point2D => ({
    x: layout.padLeft + (x - layout.xMin) * baseScaleX,
    y: layout.height - layout.padBottom + (y - layout.yMin) * baseScaleY,
  });

  const xyToPx = (x: number, y: number): Point2D => {
    const base = xyToBasePx(x, y);
    return {
      x: base.x * viewport.zoom + viewport.panX,
      y: base.y * viewport.zoom + viewport.panY,
    };
  };

  const pxToXY = (px: number, py: number): Point2D => {
    const bx = (px - viewport.panX) / viewport.zoom;
    const by = (py - viewport.panY) / viewport.zoom;
    return {
      x: layout.xMin + (bx - layout.padLeft) / baseScaleX,
      y: layout.yMin + (by - (layout.height - layout.padBottom)) / baseScaleY,
    };
  };

  const dbWToXY = (db: number, w: number): Point2D => dbWToMollierXY(db, w, unit);
  const xyToDbW = (x: number, y: number) => mollierXYToDbW(x, y, unit);

  const dbWToPx = (db: number, w: number): Point2D => {
    const { x, y } = dbWToXY(db, w);
    return xyToPx(x, y);
  };

  const pxToDbW = (px: number, py: number) => {
    const { x, y } = pxToXY(px, py);
    return xyToDbW(x, y);
  };

  /**
   * Mathematically exact canvas direction angle for a process with enthalpy/humidity slope q = Δh/ΔW.
   *
   * Given Δh = q * ΔW:
   *   ΔX = (q - k0) / c_pa * ΔW
   *   ΔY = ΔW
   *
   * For the standard lower-semicircle protractor, we pick the ray pointing into the lower half-plane
   * (dy >= 0 in canvas coordinates, which corresponds to ΔW <= 0, i.e., dehumidifying/cooling direction)
   * so ticks span smoothly around the lower semicircle from left (SHR = 1.0, angle = π)
   * through bottom (SHR = 0, angle ≈ π/2) to right (SHR = 1.0 / ∞, angle = 0).
   */
  const angleForDhDw = (dhDw: number): number => {
    if (!Number.isFinite(dhDw)) {
      // Pure sensible process (ΔW = 0): horizontal line
      return dhDw >= 0 ? Math.PI : 0;
    }
    // Use ΔW = -1 so that ΔY = -1 -> dy = scaleY * (-1) > 0 (downward into semicircle)
    const dW = -1;
    const dX = ((dhDw - c.k0) / c.cpa) * dW;
    const dxPx = scaleX * dX;
    const dyPx = scaleY * dW; // positive (downward on screen)
    return Math.atan2(dyPx, dxPx);
  };

  /**
   * Exact canvas angle for Sensible Heat Ratio SHR = Qs / Qt.
   *
   * Relation using standard room reference condition (75°F / 24°C, ~0.010 W):
   *   Qs = c_pm * ΔT, Qt = Δh = c_pm * ΔT + h_g,ref * ΔW
   *   SHR = Qs / Qt = 1 - (h_g,ref * ΔW) / Δh
   *   => Δh / ΔW = h_g,ref / (1 - SHR)
   *
   * Reference h_g,ref:
   *   IP: 1061 + 0.444 * 75 = 1094.3 Btu/lb_w (matches classic sea-level protractor where SHR=0 aligns near 1094)
   *   SI: 2501 + 1.86 * 24 = 2545.64 kJ/kg_w (matches classic SI protractor where SHR=0 aligns near 2.55 kJ/g)
   */
  const hgRef = unit === 'IP' ? c.hg0 + c.cpv * 75 : c.hg0 + c.cpv * 24;

  const angleForShr = (shr: number): number => {
    if (Math.abs(1 - shr) < 1e-6) {
      return Math.PI; // Horizontal left (sensible cooling)
    }
    const dhDw = hgRef / (1 - shr);
    return angleForDhDw(dhDw);
  };

  /**
   * Compute Protractor position inside the upper-left empty area above the saturation curve.
   * Placed in chart coordinates so it scales naturally with zoom and pan, never colliding with the saturation band.
   */
  const getProtractorGeometry = (): ProtractorGeometry => {
    // Center near X = 23% across plot, Y = 86% up plot (classic upper-left whitespace above saturation curve)
    const centerX = layout.xMin + (layout.xMax - layout.xMin) * (unit === 'IP' ? 0.24 : 0.22);
    const centerY = layout.yMax * 0.855;
    const centerPx = xyToPx(centerX, centerY);

    const minDim = Math.min(plotW, plotH) * viewport.zoom;
    const outerRadius = Math.max(46, Math.min(118, minDim * 0.145));
    const innerRadius = outerRadius * 0.78;

    return {
      cx: centerPx.x,
      cy: centerPx.y,
      outerRadius,
      innerRadius,
    };
  };

  return {
    unit,
    layout,
    viewport,
    baseScaleX,
    baseScaleY,
    scaleX,
    scaleY,
    dbWToXY,
    xyToDbW,
    xyToPx,
    dbWToPx,
    pxToXY,
    pxToDbW,
    angleForDhDw,
    angleForShr,
    getProtractorGeometry,
  };
}

/**
 * Compute the exact chart envelope boundary (saturation curve clipped at wMax, top horizontal edge,
 * right vertical edge at dbMax, and bottom horizontal edge at W=0).
 */
export function getSaturationBoundaryPoints(
  unit: UnitSystem,
  pressureKpa = STD_PRESSURE_KPA,
  samples = 160
): Array<{ db: number; w: number }> {
  const c = ENTHALPY_CONST[unit];
  const pts: Array<{ db: number; w: number }> = [];

  for (let i = 0; i <= samples; i++) {
    const db = c.dbMin + ((c.dbMax - c.dbMin) * i) / samples;
    const dbC = unit === 'IP' ? fToC(db) : db;
    const ws = satHumidityRatio(dbC, pressureKpa);
    if (ws <= c.wMax) {
      pts.push({ db, w: ws });
    } else {
      // Refine exact DB where satHumidityRatio(db) === wMax
      if (pts.length > 0) {
        let lo = pts[pts.length - 1].db;
        let hi = db;
        for (let k = 0; k < 28; k++) {
          const mid = 0.5 * (lo + hi);
          const midC = unit === 'IP' ? fToC(mid) : mid;
          if (satHumidityRatio(midC, pressureKpa) < c.wMax) lo = mid;
          else hi = mid;
        }
        pts.push({ db: 0.5 * (lo + hi), w: c.wMax });
      }
      break;
    }
  }
  return pts;
}
