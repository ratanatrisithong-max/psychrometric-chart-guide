/**
 * HVAC Process, Mixing, and Cooling-Coil (ADP / BF / CF) Calculations
 */

import {
  ENTHALPY_CONST,
  PsychroState,
  STD_PRESSURE_KPA,
  UnitSystem,
  buildStateFromDbWC,
  cToF,
  enthalpy,
  fToC,
  satHumidityRatio,
  solveFromHW,
} from './psychrometrics';

export type ProcessMode = 'two_point' | 'mixing' | 'coil';

export interface TwoPointProcessMetrics {
  unit: UnitSystem;
  from: PsychroState;
  to: PsychroState;
  /** Change in dry-bulb temperature (to - from) */
  deltaDb: number;
  /** Change in humidity ratio (to - from) */
  deltaW: number;
  /** Change in secondary humidity ratio (gr/lb or g/kg) */
  deltaWDisplay: number;
  /** Change in enthalpy (to - from) */
  deltaH: number;
  /** Process slope Δh / ΔW (Btu/lb_w in IP, kJ/kg_w in SI); null if ΔW ≈ 0 */
  dhDw: number | null;
  /** Sensible Heat Ratio Qs / Qt (null if Qt ≈ 0) */
  shr: number | null;
  /** Volumetric airflow used (CFM in IP, L/s in SI) */
  airflow: number;
  /** Dry-air mass flow rate (lb_da/hr in IP, kg_da/s in SI) */
  massFlow: number;
  /** Sensible heat transfer (Btu/h in IP, kW in SI) — signed (to - from) */
  qs: number;
  /** Latent heat transfer (Btu/h in IP, kW in SI) — signed (to - from) */
  ql: number;
  /** Total heat transfer (Btu/h in IP, kW in SI) — signed (to - from) */
  qt: number;
  /** Cooling tons (IP only; |Qt| / 12000; in SI also provided as |Qt| / 3.51685) */
  tons: number;
  /** Apparatus Dew Point (if line intersects 100% RH curve on cooling side) */
  adp: PsychroState | null;
  /** Coil Bypass Factor (0..1) if ADP exists and cooling occurs */
  bypassFactor: number | null;
  /** Coil Contact Factor (1 - BF) */
  contactFactor: number | null;
}

export interface MixingResult {
  mixed: PsychroState;
  oaFraction: number;
  oaLoad: TwoPointProcessMetrics;
}

export interface CoilSystemMetrics {
  /** Room load (S → R): RSCL, RLCL, RTCL, RSHR */
  roomProcess: TwoPointProcessMetrics;
  /** Outdoor Air ventilation load (R → OA) at OA airflow */
  oaProcess: TwoPointProcessMetrics | null;
  /** Mixed air state M */
  mixedState: PsychroState | null;
  /** Coil process (M → S) or (R → S) if no OA: Coil sensible/latent/total, CSHR, ADP, BF, CF */
  coilProcess: TwoPointProcessMetrics;
}

/**
 * Find the Apparatus Dew Point (ADP) where the straight line through (p1, p2) in (DB, W)
 * or (h, W) coordinates intersects the 100% RH saturation curve on the lower-temperature side.
 */
export function findAdpIntersection(
  entry: PsychroState,
  leaving: PsychroState,
  pressureKpa = STD_PRESSURE_KPA
): PsychroState | null {
  const unit = entry.unit;
  const dh = leaving.h - entry.h;
  const dw = leaving.w - entry.w;

  // Must be a cooling or cooling+dehumidification line (leaving colder than entry)
  if (Math.abs(leaving.db - entry.db) < 1e-4 && Math.abs(dw) < 1e-7) return null;

  // Parameterize ray in Mollier (h, W) space starting from leaving point along direction (leaving - entry):
  // h(t) = leaving.h + t * dh, W(t) = leaving.w + t * dw, for t >= 0 (continuing past leaving toward saturation)
  // Actually also allow finding saturation intersection for S -> R room line (extending past S toward saturation):
  const isCoolingDir = leaving.db < entry.db;
  const dirSign = isCoolingDir ? 1 : -1;
  const base = isCoolingDir ? leaving : entry;
  const stepH = dirSign * dh;
  const stepW = dirSign * dw;

  const c = ENTHALPY_CONST[unit];

  const evalGap = (t: number): { gap: number; dbC: number; wLine: number } => {
    const hLine = base.h + t * stepH;
    const wLine = base.w + t * stepW;
    const dbLine = (hLine - c.hg0 * wLine) / (c.cpa + c.cpv * wLine);
    const dbC = unit === 'IP' ? fToC(dbLine) : dbLine;
    const ws = satHumidityRatio(dbC, pressureKpa);
    return { gap: ws - wLine, dbC, wLine };
  };

  const g0 = evalGap(0);
  if (g0.gap <= 1e-7) {
    // Already on saturation curve
    return buildStateFromDbWC(g0.dbC, satHumidityRatio(g0.dbC, pressureKpa), unit, pressureKpa);
  }

  // March forward in t until gap <= 0 or out of reasonable temperature/humidity range
  let tPrev = 0;
  let tCurr = 0;
  let found = false;
  const dt = 0.05;
  for (let i = 1; i <= 400; i++) {
    tCurr = i * dt;
    const res = evalGap(tCurr);
    if (res.wLine < 0 || res.dbC < -40 || res.dbC > 90) {
      break;
    }
    if (res.gap <= 0) {
      found = true;
      break;
    }
    tPrev = tCurr;
  }

  if (!found) return null;

  // Bisect between tPrev and tCurr
  let lo = tPrev;
  let hi = tCurr;
  for (let i = 0; i < 44; i++) {
    const mid = 0.5 * (lo + hi);
    if (evalGap(mid).gap > 0) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const finalRes = evalGap(0.5 * (lo + hi));
  const wsAdp = satHumidityRatio(finalRes.dbC, pressureKpa);
  return buildStateFromDbWC(finalRes.dbC, wsAdp, unit, pressureKpa);
}

/**
 * Compute thermodynamic & HVAC load metrics for a process from state `from` to state `to`.
 * Airflow is CFM (IP) or L/s (SI).
 */
export function computeTwoPointProcess(
  from: PsychroState,
  to: PsychroState,
  airflow: number,
  pressureKpa = from.pressureKpa
): TwoPointProcessMetrics {
  const unit = from.unit;
  const c = ENTHALPY_CONST[unit];
  const deltaDb = to.db - from.db;
  const deltaW = to.w - from.w;
  const deltaWDisplay = to.wDisplay - from.wDisplay;
  const deltaH = to.h - from.h;

  // Reference humidity ratio (lower of the two or average) for moist-air sensible heat split:
  // Standard ASHRAE process split: Qs = m_da * (c_pa + c_pv * W_min) * ΔT, Qt = m_da * Δh, Ql = Qt - Qs
  const wMin = Math.min(from.w, to.w);
  const cpm = c.cpa + c.cpv * wMin;
  const deltaHSensible = cpm * deltaDb;

  const dhDw = Math.abs(deltaW) > 1e-7 ? deltaH / deltaW : null;
  const shr = Math.abs(deltaH) > 1e-6 ? deltaHSensible / deltaH : null;

  // Use average specific volume (or leaving/standard) for mass flow rate
  const vRef = 0.5 * (from.v + to.v);
  const safeAirflow = Math.max(0, airflow);

  let massFlow: number;
  let qt: number;
  let qs: number;
  let ql: number;
  let tons: number;

  if (unit === 'IP') {
    // CFM -> lb_da/hr: (CFM * 60) / v (ft³/lb_da)
    massFlow = vRef > 0 ? (safeAirflow * 60) / vRef : 0;
    qt = massFlow * deltaH; // Btu/hr
    qs = massFlow * deltaHSensible; // Btu/hr
    ql = qt - qs; // Btu/hr
    tons = Math.abs(qt) / 12000;
  } else {
    // L/s -> m³/s -> kg_da/s: (L/s / 1000) / v (m³/kg_da)
    massFlow = vRef > 0 ? safeAirflow / 1000 / vRef : 0;
    qt = massFlow * deltaH; // kW (kg/s * kJ/kg)
    qs = massFlow * deltaHSensible; // kW
    ql = qt - qs; // kW
    tons = Math.abs(qt) / 3.51685;
  }

  // ADP / Bypass Factor (meaningful when cooling occurs: to.db < from.db)
  let adp: PsychroState | null = null;
  let bypassFactor: number | null = null;
  let contactFactor: number | null = null;

  adp = findAdpIntersection(from, to, pressureKpa);
  if (adp && from.db > to.db && from.db > adp.db + 0.05) {
    const bf = (to.db - adp.db) / (from.db - adp.db);
    if (bf >= -0.001 && bf <= 1.001) {
      bypassFactor = Math.max(0, Math.min(1, bf));
      contactFactor = 1 - bypassFactor;
    }
  }

  return {
    unit,
    from,
    to,
    deltaDb,
    deltaW,
    deltaWDisplay,
    deltaH,
    dhDw,
    shr,
    airflow: safeAirflow,
    massFlow,
    qs,
    ql,
    qt,
    tons,
    adp,
    bypassFactor,
    contactFactor,
  };
}

/**
 * Compute adiabatic mixing of Return Air (R) and Outdoor Air (OA) given OA mass/volume fraction (0..1).
 * Uses exact conservation of enthalpy and humidity ratio.
 */
export function computeAdiabaticMixing(
  room: PsychroState,
  outdoor: PsychroState,
  oaFraction: number,
  totalAirflow: number
): MixingResult {
  const f = Math.max(0, Math.min(1, oaFraction));
  const hMix = f * outdoor.h + (1 - f) * room.h;
  const wMix = f * outdoor.w + (1 - f) * room.w;
  const mixed = solveFromHW(hMix, wMix, room.unit, room.pressureKpa).state;
  const oaAirflow = totalAirflow * f;
  const oaLoad = computeTwoPointProcess(room, outdoor, oaAirflow, room.pressureKpa);
  return {
    mixed,
    oaFraction: f,
    oaLoad,
  };
}

/**
 * Full HVAC cooling coil system analysis:
 * Room (R), Supply (S), and optional Outdoor Air (OA) with OA fraction.
 */
export function computeCoilSystem(
  room: PsychroState,
  supply: PsychroState,
  totalAirflow: number,
  outdoor?: PsychroState | null,
  oaFraction = 0.2
): CoilSystemMetrics {
  const roomProcess = computeTwoPointProcess(supply, room, totalAirflow, room.pressureKpa);

  if (outdoor && oaFraction > 0) {
    const mix = computeAdiabaticMixing(room, outdoor, oaFraction, totalAirflow);
    const coilProcess = computeTwoPointProcess(mix.mixed, supply, totalAirflow, room.pressureKpa);
    return {
      roomProcess,
      oaProcess: mix.oaLoad,
      mixedState: mix.mixed,
      coilProcess,
    };
  }

  const coilProcess = computeTwoPointProcess(room, supply, totalAirflow, room.pressureKpa);
  return {
    roomProcess,
    oaProcess: null,
    mixedState: null,
    coilProcess,
  };
}

/** Helper to format signed temperature / enthalpy deltas cleanly */
export function getEnthalpyForC(dbC: number, w: number, unit: UnitSystem): number {
  const db = unit === 'IP' ? cToF(dbC) : dbC;
  return enthalpy(db, w, unit);
}
