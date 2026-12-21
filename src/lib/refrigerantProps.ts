/**
 * Independent Refrigerant Thermodynamic Engine (R-134a, R-22, R-410A)
 * Computes real P-h chart properties (P, h, T, s, ρ, v, quality x, phase)
 * in both IP (ASHRAE ref: h_f = 0 Btu/lb, s_f = 0 Btu/lb·°R at -40°F)
 * and SI (IIR ref: h_f = 200 kJ/kg, s_f = 1.0 kJ/kg·K at 0°C).
 *
 * Uses NIST-calibrated saturation tables combined with Peng-Robinson (PR) real-gas
 * enthalpy/entropy/density departures anchored continuously at the saturation dome.
 */

import { UnitSystem } from './psychrometrics';

export type RefrigerantId = 'R134a' | 'R22' | 'R410A';
export type RefrigerantPhase = 'subcooled' | 'two_phase' | 'superheated' | 'supercritical';

export interface SatRow {
  tC: number; // °C
  pKpa: number; // kPa
  hfSi: number; // kJ/kg (IIR ref: 200 at 0°C)
  hgSi: number; // kJ/kg
  sfSi: number; // kJ/(kg·K) (IIR ref: 1.0 at 0°C)
  sgSi: number; // kJ/(kg·K)
  rhoF: number; // kg/m³
  rhoG: number; // kg/m³
}

export interface RefrigerantSpec {
  id: RefrigerantId;
  name: string;
  formula: string;
  molarMass: number; // g/mol
  tcK: number; // Critical temp (K)
  pcKpa: number; // Critical pressure (kPa)
  hcSi: number; // Critical enthalpy (kJ/kg, IIR)
  scSi: number; // Critical entropy (kJ/kg·K, IIR)
  rhoc: number; // Critical density (kg/m³)
  omega: number; // Acentric factor (for Peng-Robinson)
  /** Ideal-gas molar Cp polynomial: Cp0 (J/mol·K) = a + b*T + c*T^2 + d*T^3 (T in K) */
  cp0: [number, number, number, number];
  /** Offset converting SI IIR (kJ/kg) -> IP ASHRAE (Btu/lb): h_ip = (h_si - hOffsetSi) / 2.326 */
  hOffsetSi: number;
  /** Offset converting SI IIR (kJ/kg·K) -> IP ASHRAE (Btu/lb·°R): s_ip = (s_si - sOffsetSi) / 4.1868 */
  sOffsetSi: number;
  satTable: SatRow[];
  /** Chart display ranges */
  chartRange: {
    IP: { hMin: number; hMax: number; pMin: number; pMax: number };
    SI: { hMin: number; hMax: number; pMin: number; pMax: number };
  };
}

export interface RefrigerantState {
  refrigerant: RefrigerantId;
  unit: UnitSystem;
  phase: RefrigerantPhase;
  /** Pressure: psia (IP) or kPa (SI) */
  p: number;
  /** Pressure in kPa */
  pKpa: number;
  /** Enthalpy: Btu/lb (IP) or kJ/kg (SI) */
  h: number;
  /** Enthalpy in kJ/kg (IIR SI) */
  hSi: number;
  /** Temperature: °F (IP) or °C (SI) */
  t: number;
  /** Temperature in °C */
  tC: number;
  /** Entropy: Btu/(lb·°R) (IP) or kJ/(kg·K) (SI) */
  s: number;
  /** Entropy in kJ/(kg·K) (IIR SI) */
  sSi: number;
  /** Density: lb/ft³ (IP) or kg/m³ (SI) */
  rho: number;
  /** Density in kg/m³ */
  rhoSi: number;
  /** Specific volume: ft³/lb (IP) or m³/kg (SI) */
  v: number;
  /** Vapor quality 0..1 inside two-phase dome; null outside */
  quality: number | null;
}

export interface AutoVccCycleSolution {
  refrigerant: RefrigerantId;
  unit: UnitSystem;
  pEvap: number;
  pCond: number;
  s1: RefrigerantState; // Evaporator exit (with optional superheat)
  s2s: RefrigerantState; // Isentropic compressor exit
  s2: RefrigerantState; // Actual compressor exit
  s3: RefrigerantState; // Condenser exit (with optional subcooling)
  s4: RefrigerantState; // Expansion exit (h4 = h3, P4 = P_evap)
  hfEvap: number;
  hgEvap: number;
}

const R_UNIV = 8.314462618; // J/(mol·K)
const KJ_KG_PER_BTU_LB = 2.326;
const KJ_KGK_PER_BTU_LBR = 4.1868;
const KPA_PER_PSI = 6.894757293;
const KGM3_PER_LBFT3 = 16.01846337;

// ---------------------------------------------------------------------------
// NIST-Calibrated Saturation Tables (IIR SI: h_f = 200 kJ/kg, s_f = 1.0 at 0°C)
// ---------------------------------------------------------------------------

const R134A_SAT: SatRow[] = [
  { tC: -70, pKpa: 7.98, hfSi: 113.0, hgSi: 355.0, sfSi: 0.625, sgSi: 1.816, rhoF: 1508, rhoG: 0.49 },
  { tC: -60, pKpa: 15.91, hfSi: 124.9, hgSi: 361.3, sfSi: 0.682, sgSi: 1.791, rhoF: 1479, rhoG: 0.93 },
  { tC: -50, pKpa: 29.45, hfSi: 137.0, hgSi: 367.6, sfSi: 0.737, sgSi: 1.771, rhoF: 1448, rhoG: 1.65 },
  { tC: -40, pKpa: 51.21, hfSi: 149.2, hgSi: 374.0, sfSi: 0.791, sgSi: 1.755, rhoF: 1418, rhoG: 2.77 },
  { tC: -30, pKpa: 84.38, hfSi: 161.6, hgSi: 380.3, sfSi: 0.843, sgSi: 1.743, rhoF: 1388, rhoG: 4.43 },
  { tC: -20, pKpa: 132.73, hfSi: 174.1, hgSi: 386.6, sfSi: 0.893, sgSi: 1.733, rhoF: 1358, rhoG: 6.78 },
  { tC: -10, pKpa: 200.6, hfSi: 186.9, hgSi: 392.7, sfSi: 0.943, sgSi: 1.725, rhoF: 1327, rhoG: 10.04 },
  { tC: 0, pKpa: 292.8, hfSi: 200.0, hgSi: 398.6, sfSi: 1.0, sgSi: 1.727, rhoF: 1295, rhoG: 14.43 },
  { tC: 10, pKpa: 414.6, hfSi: 213.5, hgSi: 404.2, sfSi: 1.048, sgSi: 1.722, rhoF: 1261, rhoG: 20.23 },
  { tC: 20, pKpa: 571.7, hfSi: 227.5, hgSi: 409.7, sfSi: 1.096, sgSi: 1.718, rhoF: 1225, rhoG: 27.78 },
  { tC: 30, pKpa: 770.2, hfSi: 241.8, hgSi: 414.8, sfSi: 1.143, sgSi: 1.714, rhoF: 1187, rhoG: 37.54 },
  { tC: 40, pKpa: 1016.6, hfSi: 256.4, hgSi: 419.4, sfSi: 1.19, sgSi: 1.711, rhoF: 1147, rhoG: 50.09 },
  { tC: 50, pKpa: 1317.9, hfSi: 271.6, hgSi: 423.4, sfSi: 1.237, sgSi: 1.707, rhoF: 1102, rhoG: 66.27 },
  { tC: 60, pKpa: 1681.8, hfSi: 287.5, hgSi: 426.6, sfSi: 1.285, sgSi: 1.703, rhoF: 1053, rhoG: 87.38 },
  { tC: 70, pKpa: 2116.8, hfSi: 304.3, hgSi: 428.6, sfSi: 1.333, sgSi: 1.696, rhoF: 996, rhoG: 115.6 },
  { tC: 80, pKpa: 2633.2, hfSi: 322.4, hgSi: 428.8, sfSi: 1.384, sgSi: 1.685, rhoF: 928, rhoG: 155.1 },
  { tC: 90, pKpa: 3244.2, hfSi: 342.9, hgSi: 425.4, sfSi: 1.439, sgSi: 1.666, rhoF: 838, rhoG: 217.0 },
  { tC: 96, pKpa: 3664.2, hfSi: 358.5, hgSi: 419.4, sfSi: 1.481, sgSi: 1.646, rhoF: 757, rhoG: 281.0 },
  { tC: 100, pKpa: 3972.4, hfSi: 375.5, hgSi: 408.2, sfSi: 1.526, sgSi: 1.614, rhoF: 651, rhoG: 376.0 },
  { tC: 101.06, pKpa: 4059.3, hfSi: 389.6, hgSi: 389.6, sfSi: 1.562, sgSi: 1.562, rhoF: 511.9, rhoG: 511.9 },
];

const R22_SAT: SatRow[] = [
  { tC: -70, pKpa: 20.4, hfSi: 123.5, hgSi: 375.2, sfSi: 0.68, sgSi: 1.919, rhoF: 1492, rhoG: 1.07 },
  { tC: -60, pKpa: 37.5, hfSi: 134.1, hgSi: 380.1, sfSi: 0.731, sgSi: 1.885, rhoF: 1465, rhoG: 1.88 },
  { tC: -50, pKpa: 64.5, hfSi: 144.8, hgSi: 384.9, sfSi: 0.78, sgSi: 1.856, rhoF: 1437, rhoG: 3.11 },
  { tC: -40, pKpa: 104.9, hfSi: 155.6, hgSi: 389.5, sfSi: 0.827, sgSi: 1.831, rhoF: 1409, rhoG: 4.89 },
  { tC: -30, pKpa: 163.5, hfSi: 166.5, hgSi: 394.0, sfSi: 0.873, sgSi: 1.808, rhoF: 1380, rhoG: 7.41 },
  { tC: -20, pKpa: 244.8, hfSi: 177.5, hgSi: 398.2, sfSi: 0.917, sgSi: 1.789, rhoF: 1350, rhoG: 10.85 },
  { tC: -10, pKpa: 354.3, hfSi: 188.6, hgSi: 402.1, sfSi: 0.959, sgSi: 1.771, rhoF: 1318, rhoG: 15.44 },
  { tC: 0, pKpa: 497.6, hfSi: 200.0, hgSi: 405.8, sfSi: 1.0, sgSi: 1.754, rhoF: 1285, rhoG: 21.44 },
  { tC: 10, pKpa: 680.7, hfSi: 211.7, hgSi: 409.1, sfSi: 1.042, sgSi: 1.739, rhoF: 1250, rhoG: 29.18 },
  { tC: 20, pKpa: 909.9, hfSi: 223.8, hgSi: 412.0, sfSi: 1.083, sgSi: 1.725, rhoF: 1213, rhoG: 39.09 },
  { tC: 30, pKpa: 1191.9, hfSi: 236.4, hgSi: 414.4, sfSi: 1.124, sgSi: 1.711, rhoF: 1173, rhoG: 51.72 },
  { tC: 40, pKpa: 1533.6, hfSi: 249.6, hgSi: 416.2, sfSi: 1.166, sgSi: 1.698, rhoF: 1129, rhoG: 67.85 },
  { tC: 50, pKpa: 1942.7, hfSi: 263.6, hgSi: 417.1, sfSi: 1.209, sgSi: 1.684, rhoF: 1081, rhoG: 88.6 },
  { tC: 60, pKpa: 2427.3, hfSi: 278.5, hgSi: 416.9, sfSi: 1.253, sgSi: 1.669, rhoF: 1026, rhoG: 115.8 },
  { tC: 70, pKpa: 2996.8, hfSi: 294.7, hgSi: 415.1, sfSi: 1.3, sgSi: 1.651, rhoF: 961, rhoG: 152.7 },
  { tC: 80, pKpa: 3662.3, hfSi: 313.1, hgSi: 410.5, sfSi: 1.351, sgSi: 1.627, rhoF: 881, rhoG: 206.5 },
  { tC: 90, pKpa: 4439.1, hfSi: 336.4, hgSi: 400.2, sfSi: 1.414, sgSi: 1.59, rhoF: 763, rhoG: 299.0 },
  { tC: 94, pKpa: 4789.8, hfSi: 350.8, hgSi: 390.5, sfSi: 1.453, sgSi: 1.561, rhoF: 681, rhoG: 374.0 },
  { tC: 96.15, pKpa: 4990.0, hfSi: 371.2, hgSi: 371.2, sfSi: 1.508, sgSi: 1.508, rhoF: 523.8, rhoG: 523.8 },
];

const R410A_SAT: SatRow[] = [
  { tC: -60, pKpa: 64.1, hfSi: 115.5, hgSi: 392.4, sfSi: 0.654, sgSi: 1.953, rhoF: 1378, rhoG: 2.71 },
  { tC: -50, pKpa: 108.9, hfSi: 129.0, hgSi: 397.7, sfSi: 0.716, sgSi: 1.92, rhoF: 1345, rhoG: 4.46 },
  { tC: -40, pKpa: 175.8, hfSi: 142.8, hgSi: 402.8, sfSi: 0.776, sgSi: 1.891, rhoF: 1311, rhoG: 7.01 },
  { tC: -30, pKpa: 271.1, hfSi: 156.7, hgSi: 407.6, sfSi: 0.834, sgSi: 1.866, rhoF: 1277, rhoG: 10.63 },
  { tC: -20, pKpa: 400.9, hfSi: 170.9, hgSi: 412.1, sfSi: 0.891, sgSi: 1.844, rhoF: 1242, rhoG: 15.61 },
  { tC: -10, pKpa: 573.1, hfSi: 185.3, hgSi: 416.1, sfSi: 0.946, sgSi: 1.823, rhoF: 1205, rhoG: 22.33 },
  { tC: 0, pKpa: 798.7, hfSi: 200.0, hgSi: 419.6, sfSi: 1.0, sgSi: 1.804, rhoF: 1166, rhoG: 31.3 },
  { tC: 10, pKpa: 1085.7, hfSi: 215.2, hgSi: 422.4, sfSi: 1.054, sgSi: 1.786, rhoF: 1125, rhoG: 43.18 },
  { tC: 20, pKpa: 1444.2, hfSi: 231.0, hgSi: 424.3, sfSi: 1.108, sgSi: 1.768, rhoF: 1081, rhoG: 58.97 },
  { tC: 30, pKpa: 1885.1, hfSi: 247.7, hgSi: 425.1, sfSi: 1.163, sgSi: 1.748, rhoF: 1031, rhoG: 80.17 },
  { tC: 40, pKpa: 2420.7, hfSi: 265.7, hgSi: 424.3, sfSi: 1.22, sgSi: 1.727, rhoF: 974, rhoG: 109.4 },
  { tC: 50, pKpa: 3065.2, hfSi: 285.8, hgSi: 421.1, sfSi: 1.281, sgSi: 1.7, rhoF: 906, rhoG: 151.6 },
  { tC: 60, pKpa: 3836.9, hfSi: 309.5, hgSi: 413.2, sfSi: 1.351, sgSi: 1.663, rhoF: 814, rhoG: 219.5 },
  { tC: 68, pKpa: 4564.1, hfSi: 336.5, hgSi: 397.0, sfSi: 1.429, sgSi: 1.606, rhoF: 688, rhoG: 330.0 },
  { tC: 71.36, pKpa: 4901.2, hfSi: 367.5, hgSi: 367.5, sfSi: 1.519, sgSi: 1.519, rhoF: 459.5, rhoG: 459.5 },
];

export const REFRIGERANTS: Record<RefrigerantId, RefrigerantSpec> = {
  R134a: {
    id: 'R134a',
    name: 'R-134a (HFC-134a)',
    formula: 'CF₃CH₂F',
    molarMass: 102.03,
    tcK: 374.21,
    pcKpa: 4059.3,
    hcSi: 389.6,
    scSi: 1.562,
    rhoc: 511.9,
    omega: 0.3268,
    // Ideal gas Cp0 for R-134a (J/mol·K): ~85.2 at 298 K
    cp0: [19.4, 0.2586, -1.3e-4, 1.8e-8],
    hOffsetSi: 149.2, // h_f(-40°C) = 149.2 kJ/kg -> 0 Btu/lb
    sOffsetSi: 0.791, // s_f(-40°C) = 0.791 kJ/kg·K -> 0 Btu/lb·°R
    satTable: R134A_SAT,
    chartRange: {
      IP: { hMin: -20, hMax: 240, pMin: 1, pMax: 3000 },
      SI: { hMin: 100, hMax: 600, pMin: 10, pMax: 20000 },
    },
  },
  R22: {
    id: 'R22',
    name: 'R-22 (HCFC-22)',
    formula: 'CHClF₂',
    molarMass: 86.47,
    tcK: 369.3,
    pcKpa: 4990.0,
    hcSi: 371.2,
    scSi: 1.508,
    rhoc: 523.8,
    omega: 0.2208,
    // Ideal gas Cp0 for R-22 (J/mol·K): ~55.9 at 298 K
    cp0: [17.3, 0.162, -1.17e-4, 3.1e-8],
    hOffsetSi: 155.6, // h_f(-40°C) = 155.6 kJ/kg -> 0 Btu/lb
    sOffsetSi: 0.827,
    satTable: R22_SAT,
    chartRange: {
      IP: { hMin: -10, hMax: 200, pMin: 2, pMax: 3000 },
      SI: { hMin: 120, hMax: 560, pMin: 20, pMax: 20000 },
    },
  },
  R410A: {
    id: 'R410A',
    name: 'R-410A (HFC Blend)',
    formula: 'R-32 / R-125 (50/50)',
    molarMass: 72.58,
    tcK: 344.51,
    pcKpa: 4901.2,
    hcSi: 367.5,
    scSi: 1.519,
    rhoc: 459.5,
    omega: 0.296,
    cp0: [18.2, 0.185, -1.1e-4, 2.2e-8],
    hOffsetSi: 142.8,
    sOffsetSi: 0.776,
    satTable: R410A_SAT,
    chartRange: {
      IP: { hMin: -10, hMax: 220, pMin: 5, pMax: 3000 },
      SI: { hMin: 110, hMax: 580, pMin: 40, pMax: 20000 },
    },
  },
};

// ---------------------------------------------------------------------------
// Unit Conversion Helpers
// ---------------------------------------------------------------------------
export function siHToUnit(hSi: number, spec: RefrigerantSpec, unit: UnitSystem): number {
  return unit === 'SI' ? hSi : (hSi - spec.hOffsetSi) / KJ_KG_PER_BTU_LB;
}

export function unitHToSi(h: number, spec: RefrigerantSpec, unit: UnitSystem): number {
  return unit === 'SI' ? h : h * KJ_KG_PER_BTU_LB + spec.hOffsetSi;
}

export function siSToUnit(sSi: number, spec: RefrigerantSpec, unit: UnitSystem): number {
  return unit === 'SI' ? sSi : (sSi - spec.sOffsetSi) / KJ_KGK_PER_BTU_LBR;
}

export function siPToUnit(pKpa: number, unit: UnitSystem): number {
  return unit === 'SI' ? pKpa : pKpa / KPA_PER_PSI;
}

export function unitPToSi(p: number, unit: UnitSystem): number {
  return unit === 'SI' ? p : p * KPA_PER_PSI;
}

export function siTToUnit(tC: number, unit: UnitSystem): number {
  return unit === 'SI' ? tC : (tC * 9) / 5 + 32;
}

export function unitTToSi(t: number, unit: UnitSystem): number {
  return unit === 'SI' ? t : ((t - 32) * 5) / 9;
}

export function siRhoToUnit(rhoSi: number, unit: UnitSystem): number {
  return unit === 'SI' ? rhoSi : rhoSi / KGM3_PER_LBFT3;
}

// ---------------------------------------------------------------------------
// Smooth Saturation Interpolation (log-P linear, smooth properties)
// ---------------------------------------------------------------------------
export function satAtTempC(refId: RefrigerantId, tC: number): SatRow {
  const spec = REFRIGERANTS[refId];
  const tbl = spec.satTable;
  if (tC <= tbl[0].tC) return tbl[0];
  const last = tbl[tbl.length - 1];
  if (tC >= last.tC) return last;

  let lo = 0;
  let hi = tbl.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (tbl[mid].tC <= tC) lo = mid;
    else hi = mid;
  }
  const r0 = tbl[lo];
  const r1 = tbl[hi];
  const f = (tC - r0.tC) / (r1.tC - r0.tC);

  // Clausius-Clapeyron interpolation for P: ln(P) linear in 1/T
  const invT0 = 1 / (r0.tC + 273.15);
  const invT1 = 1 / (r1.tC + 273.15);
  const invT = 1 / (tC + 273.15);
  const fp = (invT - invT0) / (invT1 - invT0);
  const pKpa = Math.exp(Math.log(r0.pKpa) * (1 - fp) + Math.log(r1.pKpa) * fp);

  return {
    tC,
    pKpa,
    hfSi: r0.hfSi + f * (r1.hfSi - r0.hfSi),
    hgSi: r0.hgSi + f * (r1.hgSi - r0.hgSi),
    sfSi: r0.sfSi + f * (r1.sfSi - r0.sfSi),
    sgSi: r0.sgSi + f * (r1.sgSi - r0.sgSi),
    rhoF: r0.rhoF + f * (r1.rhoF - r0.rhoF),
    rhoG: Math.exp(Math.log(r0.rhoG) * (1 - f) + Math.log(r1.rhoG) * f),
  };
}

export function satAtPressureKpa(refId: RefrigerantId, pKpa: number): SatRow | null {
  const spec = REFRIGERANTS[refId];
  const tbl = spec.satTable;
  if (pKpa > spec.pcKpa) return null;
  if (pKpa <= tbl[0].pKpa) {
    // Extrapolate cleanly below lowest table point via Clausius-Clapeyron
    const r0 = tbl[0];
    const r1 = tbl[1];
    const slope = (Math.log(r1.pKpa) - Math.log(r0.pKpa)) / (1 / (r1.tC + 273.15) - 1 / (r0.tC + 273.15));
    const invT = 1 / (r0.tC + 273.15) + (Math.log(Math.max(0.5, pKpa)) - Math.log(r0.pKpa)) / slope;
    const tC = Math.max(-110, 1 / invT - 273.15);
    const dT = tC - r0.tC;
    const cpL = (r1.hfSi - r0.hfSi) / (r1.tC - r0.tC);
    const cpV = (r1.hgSi - r0.hgSi) / (r1.tC - r0.tC);
    return {
      tC,
      pKpa,
      hfSi: r0.hfSi + cpL * dT,
      hgSi: r0.hgSi + cpV * dT,
      sfSi: r0.sfSi + cpL * Math.log((tC + 273.15) / (r0.tC + 273.15)),
      sgSi: r0.sgSi + (r1.sgSi - r0.sgSi) * (dT / (r1.tC - r0.tC)),
      rhoF: r0.rhoF + ((r1.rhoF - r0.rhoF) / (r1.tC - r0.tC)) * dT,
      rhoG: Math.max(0.05, (pKpa * spec.molarMass) / (R_UNIV * (tC + 273.15))),
    };
  }
  const last = tbl[tbl.length - 1];
  if (pKpa >= last.pKpa * 0.9999) return last;

  let lo = 0;
  let hi = tbl.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (tbl[mid].pKpa <= pKpa) lo = mid;
    else hi = mid;
  }
  const r0 = tbl[lo];
  const r1 = tbl[hi];
  const fp = (Math.log(pKpa) - Math.log(r0.pKpa)) / (Math.log(r1.pKpa) - Math.log(r0.pKpa));
  const invT0 = 1 / (r0.tC + 273.15);
  const invT1 = 1 / (r1.tC + 273.15);
  const tC = 1 / (invT0 + fp * (invT1 - invT0)) - 273.15;
  return satAtTempC(refId, tC);
}

// ---------------------------------------------------------------------------
// Peng-Robinson Real-Gas Departure Functions (Superheated & Supercritical)
// ---------------------------------------------------------------------------
function idealGasHIntegralKJ(spec: RefrigerantSpec, t1K: number, t2K: number): number {
  const [a, b, c, d] = spec.cp0;
  const int = (T: number) => a * T + 0.5 * b * T * T + (c / 3) * T * T * T + 0.25 * d * T * T * T * T;
  return (int(t2K) - int(t1K)) / spec.molarMass; // J/mol / (g/mol) = kJ/kg
}

function idealGasSIntegralKJ(spec: RefrigerantSpec, t1K: number, t2K: number): number {
  const [a, b, c, d] = spec.cp0;
  const int = (T: number) => a * Math.log(T) + b * T + 0.5 * c * T * T + (d / 3) * T * T * T;
  return (int(t2K) - int(t1K)) / spec.molarMass; // kJ/(kg·K)
}

interface PrState {
  z: number;
  hDepKjKg: number;
  sDepKjKgK: number;
  rhoKgM3: number;
}

function solvePengRobinson(spec: RefrigerantSpec, pKpa: number, tK: number, preferLiquid: boolean): PrState {
  const Pc = spec.pcKpa * 1000; // Pa
  const Tc = spec.tcK;
  const P = Math.max(500, pKpa * 1000); // Pa
  const T = Math.max(150, tK);

  const kappa = 0.37464 + 1.54226 * spec.omega - 0.26992 * spec.omega * spec.omega;
  const Tr = T / Tc;
  const sqrtTr = Math.sqrt(Tr);
  const alphaSqrt = 1 + kappa * (1 - sqrtTr);
  const alpha = alphaSqrt * alphaSqrt;

  const a0 = (0.45724 * R_UNIV * R_UNIV * Tc * Tc) / Pc;
  const a = a0 * alpha;
  const b = (0.0778 * R_UNIV * Tc) / Pc;
  const daDt = -a0 * kappa * alphaSqrt / Math.sqrt(T * Tc);

  const A = (a * P) / (R_UNIV * R_UNIV * T * T);
  const B = (b * P) / (R_UNIV * T);

  // Solve cubic: Z^3 - (1-B)Z^2 + (A - 3B^2 - 2B)Z - (AB - B^2 - B^3) = 0
  const c2 = -(1 - B);
  const c1 = A - 3 * B * B - 2 * B;
  const c0 = -(A * B - B * B - B * B * B);

  const roots = solveRealCubic(c2, c1, c0).filter((r) => r > B + 1e-6);
  let z: number;
  if (roots.length === 0) {
    z = Math.max(B + 0.01, 1.0);
  } else if (preferLiquid) {
    z = Math.min(...roots);
  } else {
    z = Math.max(...roots);
  }

  const sq2 = Math.SQRT2;
  const logTerm = Math.log(Math.max(1e-9, (z + (1 + sq2) * B) / (z + (1 - sq2) * B)));
  const hDepMolar = R_UNIV * T * (z - 1) + ((T * daDt - a) / (2 * sq2 * b)) * logTerm; // J/mol
  const sDepMolar =
    R_UNIV * Math.log(Math.max(1e-9, z - B)) + (daDt / (2 * sq2 * b)) * logTerm; // J/(mol·K)

  const molarVol = (z * R_UNIV * T) / P; // m³/mol
  const rhoKgM3 = (spec.molarMass * 1e-3) / Math.max(1e-9, molarVol);

  return {
    z,
    hDepKjKg: hDepMolar / spec.molarMass,
    sDepKjKgK: sDepMolar / spec.molarMass,
    rhoKgM3,
  };
}

function solveRealCubic(c2: number, c1: number, c0: number): number[] {
  // Depressed cubic y^3 + p y + q = 0 where z = y - c2/3
  const p = c1 - (c2 * c2) / 3;
  const q = (2 * c2 * c2 * c2) / 27 - (c2 * c1) / 3 + c0;
  const disc = (q * q) / 4 + (p * p * p) / 27;
  const shift = -c2 / 3;

  if (disc > 1e-12) {
    const s = Math.sqrt(disc);
    const u = Math.cbrt(-q / 2 + s);
    const v = Math.cbrt(-q / 2 - s);
    return [u + v + shift];
  }
  const r = Math.sqrt(Math.max(0, -(p * p * p) / 27));
  if (r < 1e-12) return [shift];
  const phi = Math.acos(Math.max(-1, Math.min(1, -q / (2 * r))));
  const m = 2 * Math.cbrt(r);
  return [
    m * Math.cos(phi / 3) + shift,
    m * Math.cos((phi + 2 * Math.PI) / 3) + shift,
    m * Math.cos((phi + 4 * Math.PI) / 3) + shift,
  ];
}

// ---------------------------------------------------------------------------
// Core Forward Evaluator: (P_kPa, T_C) -> (hSi, sSi, rhoSi) in Single-Phase
// ---------------------------------------------------------------------------
function superheatedAtPT(
  spec: RefrigerantSpec,
  pKpa: number,
  tC: number
): { hSi: number; sSi: number; rhoSi: number } {
  const tK = tC + 273.15;
  if (pKpa < spec.pcKpa * 0.998) {
    const sat = satAtPressureKpa(spec.id, pKpa)!;
    const tSatK = sat.tC + 273.15;
    const prNow = solvePengRobinson(spec, pKpa, tK, false);
    const prSat = solvePengRobinson(spec, pKpa, tSatK, false);

    const hSi = sat.hgSi + idealGasHIntegralKJ(spec, tSatK, tK) + (prNow.hDepKjKg - prSat.hDepKjKg);
    const sSi = sat.sgSi + idealGasSIntegralKJ(spec, tSatK, tK) + (prNow.sDepKjKgK - prSat.sDepKjKgK);
    // Anchor density smoothly to NIST rhoG at saturation
    const rhoScale = sat.rhoG / Math.max(1e-6, prSat.rhoKgM3);
    const blend = Math.exp(-Math.max(0, tC - sat.tC) / 35);
    const rhoSi = prNow.rhoKgM3 * (1 + (rhoScale - 1) * blend);
    return { hSi, sSi, rhoSi };
  }

  // Supercritical region (P >= Pc): anchor continuously to Critical Point (Pc, Tc, hc, sc)
  const prNow = solvePengRobinson(spec, pKpa, tK, tK < spec.tcK);
  const prCrit = solvePengRobinson(spec, spec.pcKpa, spec.tcK, false);
  const hSi = spec.hcSi + idealGasHIntegralKJ(spec, spec.tcK, tK) + (prNow.hDepKjKg - prCrit.hDepKjKg);
  const rSpecific = R_UNIV / spec.molarMass; // kJ/(kg·K)
  const sSi =
    spec.scSi +
    idealGasSIntegralKJ(spec, spec.tcK, tK) -
    rSpecific * Math.log(pKpa / spec.pcKpa) +
    (prNow.sDepKjKgK - prCrit.sDepKjKgK);
  return { hSi, sSi, rhoSi: prNow.rhoKgM3 };
}

function subcooledAtPT(
  spec: RefrigerantSpec,
  pKpa: number,
  tC: number
): { hSi: number; sSi: number; rhoSi: number } {
  // Compressed liquid properties depend almost exclusively on temperature T (incompressible liquid approx)
  const satAtT = satAtTempC(spec.id, tC);
  const dP = Math.max(0, pKpa - satAtT.pKpa); // kPa
  const hSi = satAtT.hfSi + dP / Math.max(100, satAtT.rhoF); // v * dP correction (kPa / (kg/m³) = kJ/kg)
  const sSi = satAtT.sfSi;
  const rhoSi = satAtT.rhoF * (1 + dP * 1.2e-6);
  return { hSi, sSi, rhoSi };
}

// ---------------------------------------------------------------------------
// Primary Chart Solver: Given (P, h) in user's unit -> Full RefrigerantState!
// ---------------------------------------------------------------------------
export function solveRefrigerantFromPH(
  refId: RefrigerantId,
  pVal: number,
  hVal: number,
  unit: UnitSystem
): RefrigerantState {
  const spec = REFRIGERANTS[refId];
  const pKpa = Math.max(1, unitPToSi(pVal, unit));
  const hSi = unitHToSi(hVal, spec, unit);

  let phase: RefrigerantPhase;
  let tC: number;
  let sSi: number;
  let rhoSi: number;
  let quality: number | null = null;

  if (pKpa < spec.pcKpa * 0.998) {
    const sat = satAtPressureKpa(refId, pKpa)!;
    if (hSi >= sat.hfSi && hSi <= sat.hgSi) {
      // Two-Phase Wet Vapor Dome
      phase = 'two_phase';
      tC = sat.tC;
      quality = sat.hgSi > sat.hfSi + 1e-6 ? (hSi - sat.hfSi) / (sat.hgSi - sat.hfSi) : 0.5;
      sSi = sat.sfSi + quality * (sat.sgSi - sat.sfSi);
      const vSi = (1 - quality) / sat.rhoF + quality / sat.rhoG;
      rhoSi = 1 / Math.max(1e-7, vSi);
    } else if (hSi < sat.hfSi) {
      // Subcooled Liquid — bisect T in [-110, sat.tC]
      phase = 'subcooled';
      let lo = -110;
      let hi = sat.tC;
      for (let i = 0; i < 28; i++) {
        const mid = 0.5 * (lo + hi);
        if (subcooledAtPT(spec, pKpa, mid).hSi < hSi) lo = mid;
        else hi = mid;
      }
      tC = 0.5 * (lo + hi);
      const res = subcooledAtPT(spec, pKpa, tC);
      sSi = res.sSi;
      rhoSi = res.rhoSi;
    } else {
      // Superheated Vapor — bisect T in [sat.tC, 380]
      phase = 'superheated';
      let lo = sat.tC;
      let hi = 380;
      for (let i = 0; i < 30; i++) {
        const mid = 0.5 * (lo + hi);
        if (superheatedAtPT(spec, pKpa, mid).hSi < hSi) lo = mid;
        else hi = mid;
      }
      tC = 0.5 * (lo + hi);
      const res = superheatedAtPT(spec, pKpa, tC);
      sSi = res.sSi;
      rhoSi = res.rhoSi;
    }
  } else {
    // Supercritical Fluid — bisect T in [-80, 380]
    phase = 'supercritical';
    let lo = -80;
    let hi = 380;
    for (let i = 0; i < 30; i++) {
      const mid = 0.5 * (lo + hi);
      const evalH =
        mid < spec.tcK - 273.15 - 2
          ? subcooledAtPT(spec, pKpa, mid).hSi
          : superheatedAtPT(spec, pKpa, mid).hSi;
      if (evalH < hSi) lo = mid;
      else hi = mid;
    }
    tC = 0.5 * (lo + hi);
    const res =
      tC < spec.tcK - 273.15 - 2
        ? subcooledAtPT(spec, pKpa, tC)
        : superheatedAtPT(spec, pKpa, tC);
    sSi = res.sSi;
    rhoSi = res.rhoSi;
  }

  const rho = siRhoToUnit(rhoSi, unit);
  return {
    refrigerant: refId,
    unit,
    phase,
    p: siPToUnit(pKpa, unit),
    pKpa,
    h: siHToUnit(hSi, spec, unit),
    hSi,
    t: siTToUnit(tC, unit),
    tC,
    s: siSToUnit(sSi, spec, unit),
    sSi,
    rho,
    rhoSi,
    v: rho > 1e-9 ? 1 / rho : 0,
    quality,
  };
}

/**
 * Evaluate single-phase enthalpy h(P, T) in user's unit (used for plotting constant-T isotherms!)
 */
export function enthalpyAtPT(
  refId: RefrigerantId,
  pKpa: number,
  tC: number,
  unit: UnitSystem,
  side: 'liquid' | 'vapor'
): { h: number; hSi: number; sSi: number; rhoSi: number } {
  const spec = REFRIGERANTS[refId];
  const res =
    side === 'liquid' && tC < spec.tcK - 273.15 - 1
      ? subcooledAtPT(spec, pKpa, tC)
      : superheatedAtPT(spec, pKpa, tC);
  return {
    h: siHToUnit(res.hSi, spec, unit),
    hSi: res.hSi,
    sSi: res.sSi,
    rhoSi: res.rhoSi,
  };
}

/**
 * Solve Superheated Vapor state at target (P_kPa, s_Si) — used for 1 -> 2s isentropic compression
 * AND for tracing constant-entropy (s) curves on the P-h chart!
 */
export function solveSuperheatedAtPS(
  refId: RefrigerantId,
  pKpa: number,
  sSiTarget: number,
  unit: UnitSystem
): RefrigerantState | null {
  const spec = REFRIGERANTS[refId];
  const sat = pKpa < spec.pcKpa * 0.998 ? satAtPressureKpa(refId, pKpa) : null;
  const tMin = sat ? sat.tC : spec.tcK - 273.15;

  const sAtMin = sat ? sat.sgSi : superheatedAtPT(spec, pKpa, tMin).sSi;
  if (sSiTarget < sAtMin - 1e-4) return null; // inside dome (not superheated)

  let lo = tMin;
  let hi = 380;
  if (superheatedAtPT(spec, pKpa, hi).sSi < sSiTarget) return null;

  for (let i = 0; i < 30; i++) {
    const mid = 0.5 * (lo + hi);
    if (superheatedAtPT(spec, pKpa, mid).sSi < sSiTarget) lo = mid;
    else hi = mid;
  }
  const tC = 0.5 * (lo + hi);
  const res = superheatedAtPT(spec, pKpa, tC);
  const rho = siRhoToUnit(res.rhoSi, unit);
  return {
    refrigerant: refId,
    unit,
    phase: pKpa >= spec.pcKpa ? 'supercritical' : 'superheated',
    p: siPToUnit(pKpa, unit),
    pKpa,
    h: siHToUnit(res.hSi, spec, unit),
    hSi: res.hSi,
    t: siTToUnit(tC, unit),
    tC,
    s: siSToUnit(res.sSi, spec, unit),
    sSi: res.sSi,
    rho,
    rhoSi: res.rhoSi,
    v: rho > 1e-9 ? 1 / rho : 0,
    quality: null,
  };
}

/**
 * Solve Superheated Vapor state at target (P_kPa, rho_Si) — used for constant-density (ρ) curves!
 */
export function solveSuperheatedAtPRho(
  refId: RefrigerantId,
  pKpa: number,
  rhoSiTarget: number,
  unit: UnitSystem
): { h: number; p: number } | null {
  const spec = REFRIGERANTS[refId];
  const sat = pKpa < spec.pcKpa * 0.998 ? satAtPressureKpa(refId, pKpa) : null;
  const tMin = sat ? sat.tC : spec.tcK - 273.15 - 10;
  const rhoMax = sat ? sat.rhoG : superheatedAtPT(spec, pKpa, tMin).rhoSi;
  if (rhoSiTarget > rhoMax * 1.001) return null;

  let lo = tMin;
  let hi = 380;
  if (superheatedAtPT(spec, pKpa, hi).rhoSi > rhoSiTarget) return null;

  // Density decreases monotonically with T at constant P
  for (let i = 0; i < 24; i++) {
    const mid = 0.5 * (lo + hi);
    if (superheatedAtPT(spec, pKpa, mid).rhoSi > rhoSiTarget) lo = mid;
    else hi = mid;
  }
  const tC = 0.5 * (lo + hi);
  const res = superheatedAtPT(spec, pKpa, tC);
  return {
    h: siHToUnit(res.hSi, spec, unit),
    p: siPToUnit(pKpa, unit),
  };
}

/**
 * Auto-solve a complete Vapor Compression Cycle (1 -> 2s/2 -> 3 -> 4) from Evaporator & Condenser Temps!
 */
export function solveVccFromTemperatures(
  refId: RefrigerantId,
  tEvapVal: number,
  tCondVal: number,
  etaC: number,
  unit: UnitSystem,
  superheatDeltaT = 0,
  subcoolDeltaT = 0
): AutoVccCycleSolution {
  const spec = REFRIGERANTS[refId];
  const tEvapC = Math.min(spec.tcK - 273.15 - 5, unitTToSi(tEvapVal, unit));
  const tCondC = Math.min(spec.tcK - 273.15 - 2, Math.max(tEvapC + 2, unitTToSi(tCondVal, unit)));
  const shC = unit === 'SI' ? Math.max(0, superheatDeltaT) : (Math.max(0, superheatDeltaT) * 5) / 9;
  const scC = unit === 'SI' ? Math.max(0, subcoolDeltaT) : (Math.max(0, subcoolDeltaT) * 5) / 9;

  const satE = satAtTempC(refId, tEvapC);
  const satC = satAtTempC(refId, tCondC);

  const pEvap = siPToUnit(satE.pKpa, unit);
  const pCond = siPToUnit(satC.pKpa, unit);

  // State 1: Evaporator exit (sat vapor + optional superheat)
  const h1Val =
    shC > 0.05
      ? enthalpyAtPT(refId, satE.pKpa, satE.tC + shC, unit, 'vapor').h
      : siHToUnit(satE.hgSi, spec, unit);
  const s1 = solveRefrigerantFromPH(refId, pEvap, h1Val, unit);

  // State 2s: Isentropic compression from s1 to pCond
  const s2s =
    solveSuperheatedAtPS(refId, satC.pKpa, s1.sSi, unit) ??
    solveRefrigerantFromPH(refId, pCond, siHToUnit(satC.hgSi, spec, unit), unit);

  // State 2: Actual compression with η_c
  const safeEta = Math.max(0.1, Math.min(1, etaC));
  const h2Val = s1.h + (s2s.h - s1.h) / safeEta;
  const s2 = solveRefrigerantFromPH(refId, pCond, h2Val, unit);

  // State 3: Condenser exit (sat liquid - optional subcooling)
  const h3Val =
    scC > 0.05
      ? enthalpyAtPT(refId, satC.pKpa, satC.tC - scC, unit, 'liquid').h
      : siHToUnit(satC.hfSi, spec, unit);
  const s3 = solveRefrigerantFromPH(refId, pCond, h3Val, unit);

  // State 4: Isenthalpic expansion (h4 = h3, P4 = P_evap)
  const s4 = solveRefrigerantFromPH(refId, pEvap, s3.h, unit);

  return {
    refrigerant: refId,
    unit,
    pEvap,
    pCond,
    s1,
    s2s,
    s2,
    s3,
    s4,
    hfEvap: siHToUnit(satE.hfSi, spec, unit),
    hgEvap: siHToUnit(satE.hgSi, spec, unit),
  };
}
