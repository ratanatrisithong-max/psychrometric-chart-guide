/**
 * Midterm Refrigeration Cycles Engine (Ch. 6 — 01215464)
 * Covers:
 * 1. Vapor Compression Cycle (VCC): COP, Carnot COP, EER, η_c, % Vapor (Flash Gas), ṁ, V̇1, Ẇc
 * 2. Air Cycle Machine (Reversed Brayton / Aircraft ACM): Ideal & Actual T2, T4, COP, qL, w_net
 * 3. Part-Load Performance (PLR): Reciprocating, Hermetic, Centrifugal compressor curves
 */

import { UnitSystem } from './psychrometrics';

// --- 1. Vapor Compression Cycle (VCC) ---

export interface VccInput {
  unit: UnitSystem;
  /** Evaporator exit enthalpy h1 (Btu/lb or kJ/kg) */
  h1: number;
  /** Isentropic compressor exit enthalpy h2s (Btu/lb or kJ/kg) */
  h2s: number;
  /** Condenser exit enthalpy h3 = h4 (Btu/lb or kJ/kg) */
  h3: number;
  /** Compressor isentropic efficiency (0.1..1.0; 1.0 = ideal cycle) */
  etaC: number;
  /** Cooling capacity Q̇_L (Btu/hr in IP, kW in SI) */
  coolingLoad: number;
  /** Suction vapor density ρ1 (lb/ft³ in IP, kg/m³ in SI) */
  rho1: number;
  /** Optional evaporator/condenser temps for Carnot COP comparison (°F in IP, °C in SI) */
  tEvap: number;
  tCond: number;
  /** Optional saturated liquid & vapor enthalpies at evaporator pressure for % Vapor (x4) */
  hfEvap?: number;
  hgEvap?: number;
}

export interface VccResult {
  qL: number; // h1 - h3
  wIsentropic: number; // h2s - h1
  wActual: number; // (h2s - h1) / etaC
  h2Actual: number; // h1 + wActual
  qH: number; // h2Actual - h3
  cop: number; // qL / wActual
  copCarnot: number | null; // TL / (TH - TL)
  eer: number; // 3.412 * COP
  /** Mass flow rate (lb/hr in IP, kg/s in SI) */
  massFlow: number;
  /** Compressor suction volumetric flow (ft³/hr in IP, m³/s in SI) */
  volumeFlow: number;
  /** Required compressor power (Btu/hr in IP, kW in SI) */
  compressorPower: number;
  /** Required compressor power in kW (always provided for convenience) */
  compressorPowerKw: number;
  /** Flash gas vapor fraction (%) at evaporator inlet A (state 4) */
  vaporFractionPercent: number | null;
}

export function computeVcc(input: VccInput): VccResult {
  const eta = Math.max(0.05, Math.min(1, input.etaC));
  const qL = input.h1 - input.h3;
  const wIsentropic = input.h2s - input.h1;
  const wActual = wIsentropic / eta;
  const h2Actual = input.h1 + wActual;
  const qH = h2Actual - input.h3;

  const cop = wActual > 1e-6 ? qL / wActual : 0;
  const eer = 3.412 * cop;

  const tLAbs = input.unit === 'IP' ? input.tEvap + 459.67 : input.tEvap + 273.15;
  const tHAbs = input.unit === 'IP' ? input.tCond + 459.67 : input.tCond + 273.15;
  const copCarnot = tHAbs > tLAbs ? tLAbs / (tHAbs - tLAbs) : null;

  const massFlow = qL > 1e-6 ? input.coolingLoad / qL : 0;
  const volumeFlow = input.rho1 > 1e-6 ? massFlow / input.rho1 : 0;
  const compressorPower = cop > 1e-6 ? input.coolingLoad / cop : 0;
  const compressorPowerKw = input.unit === 'IP' ? compressorPower / 3412.14 : compressorPower;

  let vaporFractionPercent: number | null = null;
  if (
    input.hfEvap !== undefined &&
    input.hgEvap !== undefined &&
    input.hgEvap > input.hfEvap + 1e-6
  ) {
    const x = ((input.h3 - input.hfEvap) / (input.hgEvap - input.hfEvap)) * 100;
    vaporFractionPercent = Math.max(0, Math.min(100, x));
  }

  return {
    qL,
    wIsentropic,
    wActual,
    h2Actual,
    qH,
    cop,
    copCarnot,
    eer,
    massFlow,
    volumeFlow,
    compressorPower,
    compressorPowerKw,
    vaporFractionPercent,
  };
}

// --- 2. Air Cycle Machine / Reversed Brayton Cycle (Aircraft ACM) ---

export interface AcmInput {
  unit: UnitSystem;
  /** Compressor inlet temp T1 (°C in SI, °F in IP) */
  t1: number;
  /** Turbine inlet / condenser-HX exit temp T3 (°C in SI, °F in IP) */
  t3: number;
  /** Low pressure P_l (any consistent unit, e.g. kPa or psia) */
  pLow: number;
  /** High pressure P_h (same unit as P_l) */
  pHigh: number;
  /** Specific heat ratio γ (default 1.4 for dry air) */
  gamma: number;
  /** Compressor isentropic efficiency (0.1..1.0) */
  etaC: number;
  /** Turbine isentropic efficiency (0.1..1.0) */
  etaT: number;
  /** Optional cooling load Q̇_L (kW in SI, Btu/hr in IP) for mass flow calculation */
  coolingLoad?: number;
}

export interface AcmResult {
  pressureRatio: number;
  t1Abs: number; // K or °R
  t3Abs: number; // K or °R
  t2sAbs: number;
  t4sAbs: number;
  t2ActAbs: number;
  t4ActAbs: number;
  t2Act: number; // °C or °F
  t4Act: number; // °C or °F
  /** Refrigeration temperature drop (T1 - T4,act) */
  deltaTRefrig: number;
  /** Ideal reversed Brayton COP = [(Ph/Pl)^((γ-1)/γ) - 1]^-1 */
  copIdeal: number;
  /** Actual COP accounting for η_c and η_t */
  copActual: number;
  /** Specific refrigeration q_L (kJ/kg or Btu/lb) */
  qL: number;
  /** Specific net work w_net = w_c - w_t (kJ/kg or Btu/lb) */
  wNet: number;
  /** Required air mass flow (kg/s in SI, lb/hr in IP) if coolingLoad > 0 */
  massFlow: number | null;
}

export function computeAcmCycle(input: AcmInput): AcmResult {
  const offset = input.unit === 'IP' ? 459.67 : 273.15;
  const cp = input.unit === 'IP' ? 0.24 : 1.005;
  const gamma = Math.max(1.05, input.gamma);
  const exp = (gamma - 1) / gamma;

  const pr = input.pLow > 1e-6 ? Math.max(1.001, input.pHigh / input.pLow) : 2;
  const t1Abs = input.t1 + offset;
  const t3Abs = input.t3 + offset;

  const prPow = Math.pow(pr, exp);
  const t2sAbs = t1Abs * prPow;
  const t4sAbs = t3Abs / prPow;

  const etaC = Math.max(0.05, Math.min(1, input.etaC));
  const etaT = Math.max(0.05, Math.min(1, input.etaT));

  const t2ActAbs = t1Abs + (t2sAbs - t1Abs) / etaC;
  const t4ActAbs = t3Abs - etaT * (t3Abs - t4sAbs);

  const deltaTRefrig = t1Abs - t4ActAbs;
  const deltaTComp = t2ActAbs - t1Abs;
  const deltaTTurb = t3Abs - t4ActAbs;
  const deltaTNet = deltaTComp - deltaTTurb;

  const copIdeal = 1 / (prPow - 1);
  const copActual = deltaTNet > 1e-6 ? deltaTRefrig / deltaTNet : 0;

  const qL = cp * deltaTRefrig;
  const wNet = cp * deltaTNet;
  const massFlow =
    input.coolingLoad && input.coolingLoad > 0 && qL > 1e-6 ? input.coolingLoad / qL : null;

  return {
    pressureRatio: pr,
    t1Abs,
    t3Abs,
    t2sAbs,
    t4sAbs,
    t2ActAbs,
    t4ActAbs,
    t2Act: t2ActAbs - offset,
    t4Act: t4ActAbs - offset,
    deltaTRefrig,
    copIdeal,
    copActual,
    qL,
    wNet,
    massFlow,
  };
}

// --- 3. Part-Load Performance (PLR, Slide 36–37) ---

export type CompressorType = 'reciprocating' | 'hermetic' | 'centrifugal';

export const PLR_COEFFICIENTS: Record<CompressorType, { a: number; b: number; c: number }> = {
  reciprocating: { a: 0.02, b: 1.43, c: -0.48 },
  hermetic: { a: 0.16, b: 0.32, c: 0.52 },
  centrifugal: { a: 0.05, b: 0.54, c: 0.39 },
};

export interface PlrInput {
  qFull: number;
  qPart: number;
  ratedCop: number;
  a: number;
  b: number;
  c: number;
}

export interface PlrResult {
  plr: number;
  wFull: number;
  powerFraction: number;
  wPart: number;
  copPart: number;
}

export function computePartLoad(input: PlrInput): PlrResult {
  const plr = input.qFull > 1e-6 ? Math.max(0, input.qPart / input.qFull) : 0;
  const wFull = input.ratedCop > 1e-6 ? input.qFull / input.ratedCop : 0;
  const powerFraction = input.a + input.b * plr + input.c * plr * plr;
  const wPart = wFull * powerFraction;
  const copPart = wPart > 1e-6 ? input.qPart / wPart : 0;
  return { plr, wFull, powerFraction, wPart, copPart };
}
