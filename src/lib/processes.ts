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
  solveFromAnyPair,
  solveFromHW,
} from './psychrometrics';

export type ProcessMode = 'two_point' | 'mixing' | 'coil' | 'design';

export type AirflowBasis = 'standard' | 'exact';

export interface TwoPointProcessMetrics {
  unit: UnitSystem;
  basis: AirflowBasis;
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
  /** Moisture condensed (-) or added (+) rate (lb/hr in IP, kg/hr in SI) */
  moistureRate: number;
  /** Volumetric airflow at inlet (from) and outlet (to) for constant mass flow (CFM or L/s) */
  flowIn: number;
  flowOut: number;
  /** Sensible heat transfer (Btu/h in IP, kW in SI) — signed (to - from) */
  qs: number;
  /** Latent heat transfer (Btu/h in IP, kW in SI) — signed (to - from) */
  ql: number;
  /** Total heat transfer (Btu/h in IP, kW in SI) — signed (to - from) */
  qt: number;
  /** Cooling tons (IP: |Qt| / 12000; SI: |Qt| / 3.51685) */
  tons: number;
  /** Apparatus Dew Point / Effective Surface Temp (EST / ADP) if line intersects 100% RH curve */
  adp: PsychroState | null;
  /** Coil Bypass Factor (0..1) if ADP exists and cooling occurs */
  bypassFactor: number | null;
  /** Coil Contact Factor (1 - BF) */
  contactFactor: number | null;
}

export interface RoomLoadDesignInput {
  room: PsychroState;
  /** Room sensible cooling load (Btu/hr in IP, W in SI) */
  rscl: number;
  /** Room latent cooling load (Btu/hr in IP, W in SI) */
  rlcl: number;
  /** Specify either target supply DB temperature OR known supply airflow */
  specMode: 'by_supply_db' | 'by_airflow';
  supplyDb?: number;
  supplyAirflow?: number; // CFM in IP, L/s in SI
  /** Optional Outdoor Air state & direct OA volumetric flow (CFM or L/s) */
  outdoor?: PsychroState | null;
  oaFlow?: number;
  basis?: AirflowBasis;
  /** Optional Reheat Coil: cool & dehumidify to state C (same W as S, at coilLeaveRh %) then reheat C -> S */
  enableReheat?: boolean;
  coilLeaveRh?: number; // e.g. 95 or 100 (%)
}

export interface RoomLoadDesignResult {
  room: PsychroState;
  supply: PsychroState;
  /** Intermediate state C leaving cooling coil before reheat (null if reheat disabled) */
  coilLeaving: PsychroState | null;
  mixed: PsychroState | null;
  outdoor: PsychroState | null;
  rscl: number; // Btu/hr in IP, W in SI
  rlcl: number;
  rtcl: number;
  rshr: number;
  supplyAirflow: number; // CFM or L/s
  oaFlow: number;
  raFlow: number;
  oaFraction: number;
  roomProcess: TwoPointProcessMetrics;
  oaProcess: TwoPointProcessMetrics | null;
  coilProcess: TwoPointProcessMetrics;
  reheatProcess: TwoPointProcessMetrics | null;
  warning: string | null;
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
 * Supports both 'exact' (actual moist-air density from v) and 'standard' (course standard-air constants:
 * IP: 1.10 / 4840 / 4.5; SI: 1.23 / 3010 / 1.204).
 */
export function computeTwoPointProcess(
  from: PsychroState,
  to: PsychroState,
  airflow: number,
  pressureKpa = from.pressureKpa,
  basis: AirflowBasis = 'exact'
): TwoPointProcessMetrics {
  const unit = from.unit;
  const c = ENTHALPY_CONST[unit];
  const deltaDb = to.db - from.db;
  const deltaW = to.w - from.w;
  const deltaWDisplay = to.wDisplay - from.wDisplay;
  const deltaH = to.h - from.h;

  // Reference humidity ratio (lower of the two) for exact moist-air sensible split
  const wMin = Math.min(from.w, to.w);
  const cpm = c.cpa + c.cpv * wMin;
  const deltaHSensible = cpm * deltaDb;

  const dhDw = Math.abs(deltaW) > 1e-7 ? deltaH / deltaW : null;

  const vRef = 0.5 * (from.v + to.v);
  const safeAirflow = Math.max(0, airflow);

  let massFlow: number;
  let moistureRate: number;
  let flowIn: number;
  let flowOut: number;
  let qt: number;
  let qs: number;
  let ql: number;
  let tons: number;
  let shr: number | null;

  if (unit === 'IP') {
    if (basis === 'standard') {
      // Course standard air (ρ = 0.075 lb/ft³ -> 60 * 0.075 = 4.5)
      massFlow = 4.5 * safeAirflow; // lb_da/hr
      qs = 1.1 * safeAirflow * deltaDb; // Btu/hr
      ql = 4840 * safeAirflow * deltaW; // Btu/hr (= 0.68 * CFM * Δgr/lb)
      qt = 4.5 * safeAirflow * deltaH; // Btu/hr
    } else {
      massFlow = vRef > 0 ? (safeAirflow * 60) / vRef : 0; // lb_da/hr
      qt = massFlow * deltaH;
      qs = massFlow * deltaHSensible;
      ql = qt - qs;
    }
    moistureRate = massFlow * deltaW; // lb_w/hr
    flowIn = (massFlow * from.v) / 60; // CFM
    flowOut = (massFlow * to.v) / 60; // CFM
    tons = Math.abs(qt) / 12000;
    shr = Math.abs(qt) > 1e-5 ? qs / qt : Math.abs(deltaH) > 1e-6 ? deltaHSensible / deltaH : null;
  } else {
    if (basis === 'standard') {
      // Course standard air (ρ = 1.204 kg/m³ -> 1.204 g/s per L/s = 0.001204 kg/s per L/s)
      massFlow = (1.204 * safeAirflow) / 1000; // kg_da/s
      qs = (1.23 * safeAirflow * deltaDb) / 1000; // kW
      ql = (3010 * safeAirflow * deltaW) / 1000; // kW
      qt = (1.204 * safeAirflow * deltaH) / 1000; // kW
    } else {
      massFlow = vRef > 0 ? safeAirflow / 1000 / vRef : 0; // kg_da/s
      qt = massFlow * deltaH; // kW
      qs = massFlow * deltaHSensible; // kW
      ql = qt - qs; // kW
    }
    moistureRate = massFlow * deltaW * 3600; // kg_w/hr
    flowIn = massFlow * from.v * 1000; // L/s
    flowOut = massFlow * to.v * 1000; // L/s
    tons = Math.abs(qt) / 3.51685;
    shr = Math.abs(qt) > 1e-6 ? qs / qt : Math.abs(deltaH) > 1e-6 ? deltaHSensible / deltaH : null;
  }

  // EST / ADP & Bypass / Contact Factor (meaningful when cooling occurs: to.db < from.db)
  const adp = findAdpIntersection(from, to, pressureKpa);
  let bypassFactor: number | null = null;
  let contactFactor: number | null = null;

  if (adp && from.db > to.db && from.db > adp.db + 0.05) {
    const bf = (to.db - adp.db) / (from.db - adp.db);
    if (bf >= -0.001 && bf <= 1.001) {
      bypassFactor = Math.max(0, Math.min(1, bf));
      contactFactor = 1 - bypassFactor;
    }
  }

  return {
    unit,
    basis,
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
    moistureRate,
    flowIn,
    flowOut,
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
 * Compute adiabatic mixing of Return Air (R) and Outdoor Air (OA) given OA fraction (0..1).
 * Uses exact conservation of enthalpy and humidity ratio.
 */
export function computeAdiabaticMixing(
  room: PsychroState,
  outdoor: PsychroState,
  oaFraction: number,
  totalAirflow: number,
  basis: AirflowBasis = 'exact'
): MixingResult {
  const f = Math.max(0, Math.min(1, oaFraction));
  const hMix = f * outdoor.h + (1 - f) * room.h;
  const wMix = f * outdoor.w + (1 - f) * room.w;
  const mixed = solveFromHW(hMix, wMix, room.unit, room.pressureKpa).state;
  const oaAirflow = totalAirflow * f;
  const oaLoad = computeTwoPointProcess(room, outdoor, oaAirflow, room.pressureKpa, basis);
  return {
    mixed,
    oaFraction: f,
    oaLoad,
  };
}

/**
 * Compute adiabatic mixing directly from Return Air flow (qRA) and Outdoor Air flow (qOA)
 * (Matches Slides 23, 40, 51: T_mix = (T_RA*q_RA + T_OA*q_OA)/(q_RA + q_OA)).
 */
export function computeMixingByFlows(
  room: PsychroState,
  outdoor: PsychroState,
  raFlow: number,
  oaFlow: number,
  basis: AirflowBasis = 'exact'
): MixingResult {
  const safeRa = Math.max(0, raFlow);
  const safeOa = Math.max(0, oaFlow);
  const total = safeRa + safeOa;
  const f = total > 0 ? safeOa / total : 0;
  return computeAdiabaticMixing(room, outdoor, f, total, basis);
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
  oaFraction = 0.2,
  basis: AirflowBasis = 'exact'
): CoilSystemMetrics {
  const roomProcess = computeTwoPointProcess(supply, room, totalAirflow, room.pressureKpa, basis);

  if (outdoor && oaFraction > 0) {
    const mix = computeAdiabaticMixing(room, outdoor, oaFraction, totalAirflow, basis);
    const coilProcess = computeTwoPointProcess(mix.mixed, supply, totalAirflow, room.pressureKpa, basis);
    return {
      roomProcess,
      oaProcess: mix.oaLoad,
      mixedState: mix.mixed,
      coilProcess,
    };
  }

  const coilProcess = computeTwoPointProcess(room, supply, totalAirflow, room.pressureKpa, basis);
  return {
    roomProcess,
    oaProcess: null,
    mixedState: null,
    coilProcess,
  };
}

/**
 * Reverse / Complete Psychrometric Design Solver (02-03 Slides 28–30, 36–38, 52, 56–60, Review Q1/Q2/Q4):
 * Given Room State (R) and Room Loads (RSCL, RLCL), plus either Supply DB OR Supply Airflow,
 * and optional Outdoor Air (OA) + Ventilation Flow:
 * Solves Supply State (S), Supply Airflow, Mixed Air (M), OA Load, Cooling Coil Load, EST/ADP, CF & BF!
 */
export function solveRoomLoadDesign(input: RoomLoadDesignInput): RoomLoadDesignResult {
  const { room, rscl, rlcl, specMode, outdoor = null } = input;
  const unit = room.unit;
  const basis: AirflowBasis = input.basis ?? 'standard';
  const isSI = unit === 'SI';
  const c = ENTHALPY_CONST[unit];
  const rtcl = rscl + rlcl;
  const rshr = rtcl > 0 ? rscl / rtcl : 1;

  // Sensible & latent factors per unit airflow (CFM for IP -> Btu/hr; L/s for SI -> W)
  const kSens =
    basis === 'standard'
      ? isSI
        ? 1.23
        : 1.1
      : isSI
        ? ((c.cpa + c.cpv * room.w) * 1.0) / room.v // W / (L/s·K) since 1 L/s = 0.001 m³/s * 1000 J/kJ
        : (60 * (c.cpa + c.cpv * room.w)) / room.v; // Btu/hr / (CFM·°F)

  const kLat =
    basis === 'standard'
      ? isSI
        ? 3010
        : 4840
      : isSI
        ? 2501 / room.v
        : (60 * 1076) / room.v;

  let supplyAirflow: number;
  let supplyDb: number;
  let supplyW: number;
  let warning: string | null = null;

  if (specMode === 'by_supply_db') {
    supplyDb = input.supplyDb ?? (isSI ? room.db - 10 : room.db - 20);
    const deltaT = room.db - supplyDb;
    if (deltaT <= 0.1) {
      warning = 'Supply DB must be lower than Room DB for cooling.';
      supplyAirflow = 0;
      supplyW = room.w;
    } else {
      supplyAirflow = rscl > 0 ? rscl / (kSens * deltaT) : 0;
      supplyW = supplyAirflow > 0 ? room.w - rlcl / (kLat * supplyAirflow) : room.w;
    }
  } else {
    supplyAirflow = Math.max(1, input.supplyAirflow ?? (isSI ? 1000 : 2000));
    const deltaT = rscl / (kSens * supplyAirflow);
    supplyDb = room.db - deltaT;
    supplyW = room.w - rlcl / (kLat * supplyAirflow);
  }

  const supplyDbC = isSI ? supplyDb : fToC(supplyDb);
  const wsSupply = satHumidityRatio(supplyDbC, room.pressureKpa);
  if (supplyW > wsSupply) {
    warning =
      'Required supply state falls above 100% RH saturation (RSHR too steep for this ΔT — consider lower Supply DB or Reheat).';
  }
  const supply = buildStateFromDbWC(supplyDbC, Math.max(0, Math.min(supplyW, wsSupply)), unit, room.pressureKpa);

  // Mixing with Outdoor Air (if provided and oaFlow > 0)
  const rawOaFlow = outdoor ? Math.max(0, input.oaFlow ?? 0) : 0;
  const oaFlow = supplyAirflow > 0 ? Math.min(rawOaFlow, supplyAirflow) : rawOaFlow;
  const raFlow = Math.max(0, supplyAirflow - oaFlow);
  const oaFraction = supplyAirflow > 0 ? oaFlow / supplyAirflow : 0;

  let mixed: PsychroState | null = null;
  let oaProcess: TwoPointProcessMetrics | null = null;

  if (outdoor && oaFlow > 0 && supplyAirflow > 0) {
    const mix = computeAdiabaticMixing(room, outdoor, oaFraction, supplyAirflow, basis);
    mixed = mix.mixed;
    oaProcess = mix.oaLoad;
  }

  const enteringCoil = mixed ?? room;

  // Optional Reheat Coil: cool & dehumidify enteringCoil -> C (at W = W_S, RH = coilLeaveRh%), then reheat C -> S
  let coilLeaving: PsychroState | null = null;
  let reheatProcess: TwoPointProcessMetrics | null = null;
  let coilProcess: TwoPointProcessMetrics;

  if (input.enableReheat && supplyAirflow > 0) {
    const targetRh = Math.max(80, Math.min(100, input.coilLeaveRh ?? 95));
    const solvedC = solveFromAnyPair('RH', targetRh, 'W', supply.w, unit, room.pressureKpa).state;
    if (solvedC.db < supply.db - 0.05) {
      coilLeaving = solvedC;
      coilProcess = computeTwoPointProcess(enteringCoil, coilLeaving, supplyAirflow, room.pressureKpa, basis);
      reheatProcess = computeTwoPointProcess(coilLeaving, supply, supplyAirflow, room.pressureKpa, basis);
    } else {
      coilProcess = computeTwoPointProcess(enteringCoil, supply, supplyAirflow, room.pressureKpa, basis);
    }
  } else {
    coilProcess = computeTwoPointProcess(enteringCoil, supply, supplyAirflow, room.pressureKpa, basis);
  }

  const roomProcess = computeTwoPointProcess(supply, room, supplyAirflow, room.pressureKpa, basis);

  return {
    room,
    supply,
    coilLeaving,
    mixed,
    outdoor,
    rscl,
    rlcl,
    rtcl,
    rshr,
    supplyAirflow,
    oaFlow,
    raFlow,
    oaFraction,
    roomProcess,
    oaProcess,
    coilProcess,
    reheatProcess,
    warning,
  };
}

/** Helper to format signed temperature / enthalpy deltas cleanly */
export function getEnthalpyForC(dbC: number, w: number, unit: UnitSystem): number {
  const db = unit === 'IP' ? cToF(dbC) : dbC;
  return enthalpy(db, w, unit);
}
