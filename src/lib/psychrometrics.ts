/**
 * Pure TypeScript Moist-Air Thermodynamic Engine (IP & SI)
 * Based on standard Hyland-Wexler (1983) saturation vapor pressure
 * and moist-air psychrometric relations (Sea Level default, arbitrary barometric pressure supported).
 */

export type UnitSystem = 'IP' | 'SI';

export type InputPair = 'DB_RH' | 'DB_WB' | 'DB_W' | 'DB_DP' | 'DB_h' | 'WB_RH';

export interface PsychroState {
  unit: UnitSystem;
  pressureKpa: number;
  /** Dry-bulb temperature (°F in IP, °C in SI) */
  db: number;
  /** Wet-bulb temperature (°F in IP, °C in SI) */
  wb: number;
  /** Relative humidity (0–100 %) */
  rh: number;
  /** Humidity ratio (lb_w/lb_da in IP, kg_w/kg_da in SI) — dimensionless mass ratio */
  w: number;
  /** Secondary humidity ratio (gr/lb in IP, g/kg in SI) */
  wDisplay: number;
  /** Dew-point temperature (°F in IP, °C in SI) */
  dp: number;
  /** Specific enthalpy (Btu/lb_da in IP, kJ/kg_da in SI) */
  h: number;
  /** Specific volume (ft³/lb_da in IP, m³/kg_da in SI) */
  v: number;
  /** Water vapor partial pressure (kPa) */
  pwKpa: number;
  /** Saturation vapor pressure at DB (kPa) */
  pwsKpa: number;
  /** Internal canonical values in SI for seamless unit switching */
  dbC: number;
  wbC: number;
  dpC: number;
  /** Whether input had to be clamped or triggered a physical-range warning */
  warnings: PsychroWarningCode[];
}

export type PsychroWarningCode =
  | 'WB_GT_DB'
  | 'DP_GT_DB'
  | 'RH_OUT_OF_RANGE'
  | 'W_SUPERSATURATED'
  | 'W_NEGATIVE'
  | 'H_BELOW_DRY_AIR'
  | 'H_SUPERSATURATED'
  | 'OUT_OF_CHART_RANGE';

export interface SolveResult {
  state: PsychroState;
  warnings: PsychroWarningCode[];
  valid: boolean;
}

export const STD_PRESSURE_KPA = 101.325;
export const STD_PRESSURE_INHG = 29.921;
export const STD_PRESSURE_PSIA = 14.6959487755;

const KPA_PER_INHG = 3.386389;
const PSIA_PER_KPA = 0.14503773773;
const MW_RATIO = 0.621945; // M_w / M_da

// Enthalpy & Mollier constants
export const ENTHALPY_CONST = {
  IP: {
    cpa: 0.24,
    hg0: 1061.0,
    cpv: 0.444,
    tRef: 120.0,
    k0: 1114.28, // 1061 + 0.444 * 120
    dbMin: 32,
    dbMax: 120,
    wMin: 0,
    wMax: 0.03,
  },
  SI: {
    cpa: 1.006,
    hg0: 2501.0,
    cpv: 1.86,
    tRef: 50.0,
    k0: 2594.0, // 2501 + 1.86 * 50
    dbMin: 0,
    dbMax: 50,
    wMin: 0,
    wMax: 0.03,
  },
} as const;

// Unit conversion helpers
export const cToF = (c: number): number => (c * 9) / 5 + 32;
export const fToC = (f: number): number => ((f - 32) * 5) / 9;
export const kpaToInHg = (kpa: number): number => kpa / KPA_PER_INHG;
export const inHgToKpa = (inHg: number): number => inHg * KPA_PER_INHG;
export const kpaToPsia = (kpa: number): number => kpa * PSIA_PER_KPA;
export const psiaToKpa = (psia: number): number => psia / PSIA_PER_KPA;

/** Standard atmosphere barometric pressure (kPa) from altitude in meters */
export function altitudeMetersToKpa(altM: number): number {
  const clamped = Math.max(-500, Math.min(10000, altM));
  return STD_PRESSURE_KPA * Math.pow(1 - 2.25577e-5 * clamped, 5.2559);
}

/** Standard atmosphere barometric pressure (kPa) from altitude in feet */
export function altitudeFeetToKpa(altFt: number): number {
  return altitudeMetersToKpa(altFt * 0.3048);
}

/** Inverse standard atmosphere: barometric pressure (kPa) to altitude in meters */
export function kpaToAltitudeMeters(pKpa: number): number {
  const ratio = Math.max(0.2, Math.min(1.1, pKpa / STD_PRESSURE_KPA));
  return (1 - Math.pow(ratio, 1 / 5.2559)) / 2.25577e-5;
}

/**
 * Hyland-Wexler (1983) saturation water vapor pressure (kPa) over ice (< 0°C) or liquid (>= 0°C).
 */
export function satVaporPressureKpa(tempC: number): number {
  const T = Math.max(173.15, Math.min(473.15, tempC + 273.15));
  let lnP: number;
  if (tempC < 0) {
    // Over ice (-100°C to 0°C)
    lnP =
      -5.6745359e3 / T +
      6.3925247 +
      -9.677843e-3 * T +
      6.2215701e-7 * T * T +
      2.0747825e-9 * T * T * T +
      -9.484024e-13 * T * T * T * T +
      4.1635019 * Math.log(T);
  } else {
    // Over liquid water (0°C to 200°C)
    lnP =
      -5.8002206e3 / T +
      1.3914993 +
      -4.8640239e-2 * T +
      4.1764768e-5 * T * T +
      -1.4452093e-8 * T * T * T +
      6.5459673 * Math.log(T);
  }
  return Math.exp(lnP) / 1000;
}

/** Saturation humidity ratio W_s (kg_w/kg_da = lb_w/lb_da) at tempC and pressureKpa */
export function satHumidityRatio(tempC: number, pressureKpa = STD_PRESSURE_KPA): number {
  const pws = satVaporPressureKpa(tempC);
  if (pws >= pressureKpa * 0.99) return 10;
  return (MW_RATIO * pws) / (pressureKpa - pws);
}

/** Partial water vapor pressure (kPa) from humidity ratio W and barometric pressure */
export function vaporPressureFromW(w: number, pressureKpa = STD_PRESSURE_KPA): number {
  const wSafe = Math.max(0, w);
  return (wSafe * pressureKpa) / (MW_RATIO + wSafe);
}

/** Humidity ratio W from partial vapor pressure (kPa) and barometric pressure */
export function wFromVaporPressure(pwKpa: number, pressureKpa = STD_PRESSURE_KPA): number {
  const pwSafe = Math.max(0, Math.min(pwKpa, pressureKpa * 0.98));
  return (MW_RATIO * pwSafe) / (pressureKpa - pwSafe);
}

/** Exact inverse of Hyland-Wexler: dew-point temperature (°C) from partial vapor pressure (kPa) */
export function dewPointFromVaporPressureC(pwKpa: number): number {
  if (pwKpa <= 1e-6) return -80;
  let lo = -80;
  let hi = 100;
  if (pwKpa >= satVaporPressureKpa(hi)) return hi;
  for (let i = 0; i < 48; i++) {
    const mid = 0.5 * (lo + hi);
    if (satVaporPressureKpa(mid) < pwKpa) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return 0.5 * (lo + hi);
}

/** Enthalpy in SI (kJ/kg_da) from DB (°C) and W */
export function enthalpySI(dbC: number, w: number): number {
  return ENTHALPY_CONST.SI.cpa * dbC + w * (ENTHALPY_CONST.SI.hg0 + ENTHALPY_CONST.SI.cpv * dbC);
}

/** Enthalpy in IP (Btu/lb_da) from DB (°F) and W */
export function enthalpyIP(dbF: number, w: number): number {
  return ENTHALPY_CONST.IP.cpa * dbF + w * (ENTHALPY_CONST.IP.hg0 + ENTHALPY_CONST.IP.cpv * dbF);
}

/** Enthalpy in requested unit system from DB (in that unit) and W */
export function enthalpy(db: number, w: number, unit: UnitSystem): number {
  return unit === 'IP' ? enthalpyIP(db, w) : enthalpySI(db, w);
}

/** Specific volume in SI (m³/kg_da) */
export function specificVolumeSI(dbC: number, w: number, pressureKpa = STD_PRESSURE_KPA): number {
  return (0.287042 * (dbC + 273.15) * (1 + 1.607858 * w)) / pressureKpa;
}

/** Specific volume in IP (ft³/lb_da) */
export function specificVolumeIP(dbF: number, w: number, pressureKpa = STD_PRESSURE_KPA): number {
  const pPsia = kpaToPsia(pressureKpa);
  return (0.370486 * (dbF + 459.67) * (1 + 1.607858 * w)) / pPsia;
}

/** Thermodynamic humidity ratio W given DB (°C), WB (°C), and pressure (kPa) */
export function wFromDbWbC(dbC: number, wbC: number, pressureKpa = STD_PRESSURE_KPA): number {
  const wsStar = satHumidityRatio(wbC, pressureKpa);
  if (wbC >= 0) {
    return (
      ((2501 - 2.326 * wbC) * wsStar - 1.006 * (dbC - wbC)) /
      (2501 + 1.86 * dbC - 4.186 * wbC)
    );
  }
  return (
    ((2830 - 0.24 * wbC) * wsStar - 1.006 * (dbC - wbC)) /
    (2830 + 1.86 * dbC - 2.1 * wbC)
  );
}

/** Solve thermodynamic wet-bulb temperature (°C) given DB (°C), W, and pressure (kPa) */
export function wetBulbFromDbWC(dbC: number, w: number, pressureKpa = STD_PRESSURE_KPA): number {
  const wsDb = satHumidityRatio(dbC, pressureKpa);
  if (w >= wsDb) return dbC;
  const wTarget = Math.max(0, w);

  let lo = -60;
  let hi = dbC;
  // Tighter lower bound if dew point is above -60°C
  if (wTarget > 1e-6) {
    const dpC = dewPointFromVaporPressureC(vaporPressureFromW(wTarget, pressureKpa));
    lo = Math.max(-60, dpC - 1.0);
  }
  // Ensure lo is strictly below target
  while (wFromDbWbC(dbC, lo, pressureKpa) > wTarget && lo > -80) {
    lo -= 10;
  }

  for (let i = 0; i < 52; i++) {
    const mid = 0.5 * (lo + hi);
    if (wFromDbWbC(dbC, mid, pressureKpa) < wTarget) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return 0.5 * (lo + hi);
}

/** Build a complete PsychroState from canonical (dbC, w, pressureKpa) in the requested unit system */
export function buildStateFromDbWC(
  dbC: number,
  wInput: number,
  unit: UnitSystem,
  pressureKpa = STD_PRESSURE_KPA,
  warnings: PsychroWarningCode[] = []
): PsychroState {
  const pwsKpa = satVaporPressureKpa(dbC);
  const wsMax = satHumidityRatio(dbC, pressureKpa);
  const localWarnings = [...warnings];

  let w = wInput;
  if (w < 0) {
    w = 0;
    if (!localWarnings.includes('W_NEGATIVE')) localWarnings.push('W_NEGATIVE');
  }
  if (w > wsMax) {
    w = wsMax;
    if (!localWarnings.includes('W_SUPERSATURATED')) localWarnings.push('W_SUPERSATURATED');
  }

  const pwKpa = vaporPressureFromW(w, pressureKpa);
  const rh = Math.max(0, Math.min(100, (pwKpa / pwsKpa) * 100));
  const dpC = w <= 1e-7 ? -80 : dewPointFromVaporPressureC(pwKpa);
  const wbC = wetBulbFromDbWC(dbC, w, pressureKpa);

  const dbF = cToF(dbC);
  const wbF = cToF(wbC);
  const dpF = cToF(dpC);

  const db = unit === 'IP' ? dbF : dbC;
  const wb = unit === 'IP' ? wbF : wbC;
  const dp = unit === 'IP' ? dpF : dpC;
  const h = unit === 'IP' ? enthalpyIP(dbF, w) : enthalpySI(dbC, w);
  const v = unit === 'IP' ? specificVolumeIP(dbF, w, pressureKpa) : specificVolumeSI(dbC, w, pressureKpa);
  const wDisplay = unit === 'IP' ? w * 7000 : w * 1000;

  return {
    unit,
    pressureKpa,
    db,
    wb,
    rh,
    w,
    wDisplay,
    dp,
    h,
    v,
    pwKpa,
    pwsKpa,
    dbC,
    wbC,
    dpC,
    warnings: localWarnings,
  };
}

/** Convert an existing PsychroState cleanly to the other unit system without losing accuracy */
export function convertStateUnit(state: PsychroState, targetUnit: UnitSystem): PsychroState {
  if (state.unit === targetUnit) return state;
  return buildStateFromDbWC(state.dbC, state.w, targetUnit, state.pressureKpa, state.warnings);
}

/** Solve moist-air state from (h, W) directly — used for adiabatic mixing and Mollier inverse */
export function solveFromHW(
  hVal: number,
  wVal: number,
  unit: UnitSystem,
  pressureKpa = STD_PRESSURE_KPA
): SolveResult {
  const warnings: PsychroWarningCode[] = [];
  const wSafe = Math.max(0, wVal);
  if (wVal < 0) warnings.push('W_NEGATIVE');

  const c = ENTHALPY_CONST[unit];
  const db = (hVal - c.hg0 * wSafe) / (c.cpa + c.cpv * wSafe);
  const dbC = unit === 'IP' ? fToC(db) : db;
  const ws = satHumidityRatio(dbC, pressureKpa);

  if (wSafe > ws) {
    // Supersaturated fog state — find saturated temperature along constant enthalpy
    warnings.push('W_SUPERSATURATED');
    let lo = -50;
    let hi = 90;
    for (let i = 0; i < 48; i++) {
      const midC = 0.5 * (lo + hi);
      const midDb = unit === 'IP' ? cToF(midC) : midC;
      const midWs = satHumidityRatio(midC, pressureKpa);
      const hMid = enthalpy(midDb, midWs, unit);
      if (hMid < hVal) lo = midC;
      else hi = midC;
    }
    const satC = 0.5 * (lo + hi);
    const satW = satHumidityRatio(satC, pressureKpa);
    const state = buildStateFromDbWC(satC, satW, unit, pressureKpa, warnings);
    return { state, warnings: state.warnings, valid: false };
  }

  const state = buildStateFromDbWC(dbC, wSafe, unit, pressureKpa, warnings);
  return { state, warnings: state.warnings, valid: state.warnings.length === 0 };
}

/**
 * Master Psychrometric State Solver supporting all 6 input pairs:
 * (DB, RH), (DB, WB), (DB, W), (DB, DP), (DB, h), (WB, RH)
 */
export function solvePsychroState(
  pair: InputPair,
  val1: number,
  val2: number,
  unit: UnitSystem,
  pressureKpa = STD_PRESSURE_KPA
): SolveResult {
  const warnings: PsychroWarningCode[] = [];
  const toC = (t: number) => (unit === 'IP' ? fToC(t) : t);

  switch (pair) {
    case 'DB_RH': {
      const dbC = toC(val1);
      let rh = val2;
      if (rh < 0 || rh > 100) {
        warnings.push('RH_OUT_OF_RANGE');
        rh = Math.max(0, Math.min(100, rh));
      }
      const pws = satVaporPressureKpa(dbC);
      const pw = (rh / 100) * pws;
      const w = wFromVaporPressure(pw, pressureKpa);
      const state = buildStateFromDbWC(dbC, w, unit, pressureKpa, warnings);
      return { state, warnings: state.warnings, valid: state.warnings.length === 0 };
    }

    case 'DB_WB': {
      const dbC = toC(val1);
      let wbC = toC(val2);
      if (wbC > dbC) {
        warnings.push('WB_GT_DB');
        wbC = dbC;
      }
      const w = wFromDbWbC(dbC, wbC, pressureKpa);
      if (w < 0) {
        warnings.push('W_NEGATIVE');
      }
      const state = buildStateFromDbWC(dbC, Math.max(0, w), unit, pressureKpa, warnings);
      return { state, warnings: state.warnings, valid: state.warnings.length === 0 };
    }

    case 'DB_W': {
      const dbC = toC(val1);
      const w = val2;
      const state = buildStateFromDbWC(dbC, w, unit, pressureKpa, warnings);
      return { state, warnings: state.warnings, valid: state.warnings.length === 0 };
    }

    case 'DB_DP': {
      const dbC = toC(val1);
      let dpC = toC(val2);
      if (dpC > dbC) {
        warnings.push('DP_GT_DB');
        dpC = dbC;
      }
      const pw = satVaporPressureKpa(dpC);
      const w = wFromVaporPressure(pw, pressureKpa);
      const state = buildStateFromDbWC(dbC, w, unit, pressureKpa, warnings);
      return { state, warnings: state.warnings, valid: state.warnings.length === 0 };
    }

    case 'DB_h': {
      const db = val1;
      const dbC = toC(db);
      const hVal = val2;
      const c = ENTHALPY_CONST[unit];
      const hDry = c.cpa * db;
      const ws = satHumidityRatio(dbC, pressureKpa);
      const hSat = enthalpy(db, ws, unit);
      let w = (hVal - hDry) / (c.hg0 + c.cpv * db);
      if (hVal < hDry - 1e-6) {
        warnings.push('H_BELOW_DRY_AIR');
        w = 0;
      } else if (hVal > hSat + 1e-6) {
        warnings.push('H_SUPERSATURATED');
        w = ws;
      }
      const state = buildStateFromDbWC(dbC, w, unit, pressureKpa, warnings);
      return { state, warnings: state.warnings, valid: state.warnings.length === 0 };
    }

    case 'WB_RH': {
      const wbC = toC(val1);
      let rh = val2;
      if (rh < 0 || rh > 100) {
        warnings.push('RH_OUT_OF_RANGE');
        rh = Math.max(0, Math.min(100, rh));
      }
      if (rh >= 99.999) {
        const ws = satHumidityRatio(wbC, pressureKpa);
        const state = buildStateFromDbWC(wbC, ws, unit, pressureKpa, warnings);
        return { state, warnings: state.warnings, valid: state.warnings.length === 0 };
      }

      // Along constant WB, as DB increases above WB, W decreases and RH decreases monotonically from 100% to 0%.
      let lo = wbC;
      let hi = wbC + 1;
      const maxDbC = 140;
      const rhAtDb = (dbTest: number): number => {
        const wTest = wFromDbWbC(dbTest, wbC, pressureKpa);
        if (wTest <= 0) return 0;
        const pw = vaporPressureFromW(wTest, pressureKpa);
        const pws = satVaporPressureKpa(dbTest);
        return (pw / pws) * 100;
      };

      while (hi < maxDbC && rhAtDb(hi) > rh) {
        hi = Math.min(maxDbC, hi + (hi - wbC) * 1.5 + 2);
      }

      for (let i = 0; i < 52; i++) {
        const mid = 0.5 * (lo + hi);
        if (rhAtDb(mid) > rh) {
          lo = mid;
        } else {
          hi = mid;
        }
      }
      const dbC = 0.5 * (lo + hi);
      const w = Math.max(0, wFromDbWbC(dbC, wbC, pressureKpa));
      const state = buildStateFromDbWC(dbC, w, unit, pressureKpa, warnings);
      return { state, warnings: state.warnings, valid: state.warnings.length === 0 };
    }
  }
}

/** Check whether a state lies inside the standard normal-temperature chart bounds */
export function isWithinChartBounds(state: PsychroState): boolean {
  const c = ENTHALPY_CONST[state.unit];
  return (
    state.db >= c.dbMin - 0.01 &&
    state.db <= c.dbMax + 0.01 &&
    state.w >= c.wMin - 1e-6 &&
    state.w <= c.wMax + 1e-6
  );
}
