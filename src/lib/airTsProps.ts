/**
 * Ideal-Gas Dry Air Thermodynamic Engine for Interactive T-s Diagrams
 * (Aircraft Air Cycle Machine / Reversed Brayton Cycle — Ch. 6)
 *
 * Uses exact constant-specific-heat ideal-gas relations matching Ch. 6 ACM formulas:
 *   c_p = (gamma / (gamma - 1)) * R_air,   c_v = c_p / gamma
 *   s(T, P) = s_ref + c_p * ln(T_abs / T_ref) - R * ln(P / P_ref)
 *
 * Reference state (Standard Air, NIST / Cengel):
 *   T_ref = 298.15 K (25°C / 77°F / 536.67°R)
 *   P_ref = 101.325 kPa (14.696 psia)
 *   s_ref = 6.860 kJ/(kg·K) (1.6385 Btu/(lbm·°R))
 */

import { UnitSystem } from './psychrometrics';
import { AcmInput, AcmResult } from './refrigeration';

export const R_AIR_SI = 0.28705; // kJ/(kg·K)
export const T_REF_K = 298.15; // K
export const P_REF_KPA = 101.325; // kPa
export const S_REF_SI = 6.860; // kJ/(kg·K)

const KPA_PER_PSIA = 6.894757;
const KJ_KG_K_PER_BTU_LB_R = 4.1868;
const KJ_KG_PER_BTU_LB = 2.326;
const KG_M3_PER_LB_FT3 = 16.018463;

export interface AirTsState {
  unit: UnitSystem;
  /** Temperature in user's unit (°C in SI, °F in IP) */
  t: number;
  /** Absolute temperature (K in SI, °R in IP) */
  tAbs: number;
  /** Specific entropy (kJ/(kg·K) in SI, Btu/(lbm·°R) in IP) */
  s: number;
  /** Pressure (kPa in SI, psia in IP) */
  p: number;
  /** Specific enthalpy h = c_p * T_abs (kJ/kg in SI, Btu/lbm in IP) */
  h: number;
  /** Density ρ = P / (R * T_abs) (kg/m³ in SI, lbm/ft³ in IP) */
  rho: number;
  /** Specific volume v = 1/ρ (m³/kg in SI, ft³/lbm in IP) */
  v: number;
  /** Internal SI values for precision math */
  tK: number;
  sSi: number;
  pKpa: number;
}

export interface AcmTsCycleStates {
  unit: UnitSystem;
  gamma: number;
  pLow: number; // kPa or psia
  pHigh: number; // kPa or psia
  pLowKpa: number;
  pHighKpa: number;
  s1: AirTsState;
  s2s: AirTsState;
  s2: AirTsState;
  s3: AirTsState;
  s4s: AirTsState;
  s4: AirTsState;
  /** True if compressor or turbine efficiency < 100% */
  hasActual: boolean;
  /** Suggested visible axis bounds that cleanly frame the active cycle + neighboring isobars */
  bounds: {
    tMin: number;
    tMax: number;
    sMin: number;
    sMax: number;
  };
}

export function airCpSi(gamma: number): number {
  const g = Math.max(1.05, Math.min(1.67, gamma));
  return (g / (g - 1)) * R_AIR_SI;
}

export function airCvSi(gamma: number): number {
  const g = Math.max(1.05, Math.min(1.67, gamma));
  return airCpSi(g) / g;
}

export function unitTToK(tVal: number, unit: UnitSystem): number {
  return unit === 'SI' ? tVal + 273.15 : ((tVal + 459.67) * 5) / 9;
}

export function kToUnitT(tK: number, unit: UnitSystem): number {
  return unit === 'SI' ? tK - 273.15 : (tK * 9) / 5 - 459.67;
}

export function unitPToKpa(pVal: number, unit: UnitSystem): number {
  return unit === 'SI' ? pVal : pVal * KPA_PER_PSIA;
}

export function kpaToUnitP(pKpa: number, unit: UnitSystem): number {
  return unit === 'SI' ? pKpa : pKpa / KPA_PER_PSIA;
}

export function unitSToSi(sVal: number, unit: UnitSystem): number {
  return unit === 'SI' ? sVal : sVal * KJ_KG_K_PER_BTU_LB_R;
}

export function siSToUnit(sSi: number, unit: UnitSystem): number {
  return unit === 'SI' ? sSi : sSi / KJ_KG_K_PER_BTU_LB_R;
}

/**
 * Forward evaluator: Given (T_K, P_kPa) -> full AirTsState in user's unit.
 */
export function solveAirFromTP(
  tVal: number,
  pVal: number,
  unit: UnitSystem,
  gamma = 1.4
): AirTsState {
  const tK = Math.max(50, unitTToK(tVal, unit));
  const pKpa = Math.max(0.5, unitPToKpa(pVal, unit));
  const cp = airCpSi(gamma);

  const sSi = S_REF_SI + cp * Math.log(tK / T_REF_K) - R_AIR_SI * Math.log(pKpa / P_REF_KPA);
  const hSi = cp * tK;
  const rhoSi = pKpa / (R_AIR_SI * tK);

  return {
    unit,
    t: kToUnitT(tK, unit),
    tAbs: unit === 'SI' ? tK : (tK * 9) / 5,
    s: siSToUnit(sSi, unit),
    p: kpaToUnitP(pKpa, unit),
    h: unit === 'SI' ? hSi : hSi / KJ_KG_PER_BTU_LB,
    rho: unit === 'SI' ? rhoSi : rhoSi / KG_M3_PER_LB_FT3,
    v: unit === 'SI' ? 1 / rhoSi : KG_M3_PER_LB_FT3 / rhoSi,
    tK,
    sSi,
    pKpa,
  };
}

/**
 * Inverse evaluator: Given (T_user, s_user) on the T-s chart -> full AirTsState!
 */
export function solveAirFromTS(
  tVal: number,
  sVal: number,
  unit: UnitSystem,
  gamma = 1.4
): AirTsState {
  const tK = Math.max(50, unitTToK(tVal, unit));
  const sSi = unitSToSi(sVal, unit);
  const cp = airCpSi(gamma);
  const g = Math.max(1.05, Math.min(1.67, gamma));

  // s - s_ref = c_p ln(T/T_ref) - R ln(P/P_ref)
  // => ln(P/P_ref) = (c_p/R) ln(T/T_ref) - (s - s_ref)/R
  const lnPr = (g / (g - 1)) * Math.log(tK / T_REF_K) - (sSi - S_REF_SI) / R_AIR_SI;
  const pKpa = P_REF_KPA * Math.exp(Math.max(-12, Math.min(12, lnPr)));
  const hSi = cp * tK;
  const rhoSi = pKpa / (R_AIR_SI * tK);

  return {
    unit,
    t: kToUnitT(tK, unit),
    tAbs: unit === 'SI' ? tK : (tK * 9) / 5,
    s: siSToUnit(sSi, unit),
    p: kpaToUnitP(pKpa, unit),
    h: unit === 'SI' ? hSi : hSi / KJ_KG_PER_BTU_LB,
    rho: unit === 'SI' ? rhoSi : rhoSi / KG_M3_PER_LB_FT3,
    v: unit === 'SI' ? 1 / rhoSi : KG_M3_PER_LB_FT3 / rhoSi,
    tK,
    sSi,
    pKpa,
  };
}

/**
 * Exact Isobar curve T(s) at constant pressure P_kPa:
 *   T_K(s) = T_ref * (P / P_ref)^((γ-1)/γ) * exp((s - s_ref) / c_p)
 */
export function airIsobarTempAtS(
  sVal: number,
  pVal: number,
  unit: UnitSystem,
  gamma = 1.4
): number {
  const sSi = unitSToSi(sVal, unit);
  const pKpa = Math.max(0.5, unitPToKpa(pVal, unit));
  const g = Math.max(1.05, Math.min(1.67, gamma));
  const cp = airCpSi(g);
  const tK = T_REF_K * Math.pow(pKpa / P_REF_KPA, (g - 1) / g) * Math.exp((sSi - S_REF_SI) / cp);
  return kToUnitT(tK, unit);
}

/**
 * Exact Isochore (constant density ρ) curve T(s):
 *   T_K(s) = T_ref * (ρ / ρ_ref)^(γ-1) * exp((s - s_ref) / c_v)
 */
export function airIsochoreTempAtS(
  sVal: number,
  rhoVal: number,
  unit: UnitSystem,
  gamma = 1.4
): number {
  const sSi = unitSToSi(sVal, unit);
  const rhoSi = Math.max(1e-4, unit === 'SI' ? rhoVal : rhoVal * KG_M3_PER_LB_FT3);
  const rhoRef = P_REF_KPA / (R_AIR_SI * T_REF_K);
  const g = Math.max(1.05, Math.min(1.67, gamma));
  const cv = airCvSi(g);
  const tK = T_REF_K * Math.pow(rhoSi / rhoRef, g - 1) * Math.exp((sSi - S_REF_SI) / cv);
  return kToUnitT(tK, unit);
}

/**
 * Build complete, exact thermodynamic T-s cycle states (1, 2s, 2, 3, 4s, 4)
 * from the active Aircraft ACM inputs & computed results.
 */
export function buildAcmTsCycle(input: AcmInput, acm: AcmResult): AcmTsCycleStates {
  const { unit, gamma } = input;
  const pLow = Math.max(1, input.pLow);
  const pHigh = Math.max(pLow * 1.01, input.pHigh);

  const offset = unit === 'IP' ? 459.67 : 273.15;
  const t1 = acm.t1Abs - offset;
  const t2s = acm.t2sAbs - offset;
  const t2 = acm.t2Act;
  const t3 = acm.t3Abs - offset;
  const t4s = acm.t4sAbs - offset;
  const t4 = acm.t4Act;

  const s1 = solveAirFromTP(t1, pLow, unit, gamma);
  const s2s = solveAirFromTP(t2s, pHigh, unit, gamma);
  const s2 = solveAirFromTP(t2, pHigh, unit, gamma);
  const s3 = solveAirFromTP(t3, pHigh, unit, gamma);
  const s4s = solveAirFromTP(t4s, pLow, unit, gamma);
  const s4 = solveAirFromTP(t4, pLow, unit, gamma);

  const hasActual =
    Math.abs(acm.t2ActAbs - acm.t2sAbs) > 0.25 || Math.abs(acm.t4ActAbs - acm.t4sAbs) > 0.25;

  // Dynamic clean chart bounds centered around the active cycle, snapped to crisp engineering steps
  const allT = [s1.t, s2s.t, s2.t, s3.t, s4s.t, s4.t];
  const allS = [s1.s, s2s.s, s2.s, s3.s, s4s.s, s4.s];
  const tStep = unit === 'SI' ? 20 : 40;
  const sStep = unit === 'SI' ? 0.1 : 0.025;

  const rawTMin = Math.min(...allT) - (unit === 'SI' ? 45 : 80);
  const rawTMax = Math.max(...allT) + (unit === 'SI' ? 55 : 100);
  const tMin = Math.max(unit === 'SI' ? -140 : -220, Math.floor(rawTMin / tStep) * tStep);
  const tMax = Math.max(tMin + (unit === 'SI' ? 160 : 280), Math.ceil(rawTMax / tStep) * tStep);

  const rawSMin = Math.min(...allS) - (unit === 'SI' ? 0.28 : 0.065);
  const rawSMax = Math.max(...allS) + (unit === 'SI' ? 0.28 : 0.065);
  const sMin = Math.floor(rawSMin / sStep) * sStep;
  const sMax = Math.max(sMin + (unit === 'SI' ? 0.7 : 0.175), Math.ceil(rawSMax / sStep) * sStep);

  return {
    unit,
    gamma,
    pLow,
    pHigh,
    pLowKpa: unitPToKpa(pLow, unit),
    pHighKpa: unitPToKpa(pHigh, unit),
    s1,
    s2s,
    s2,
    s3,
    s4s,
    s4,
    hasActual,
    bounds: { tMin, tMax, sMin, sMax },
  };
}
