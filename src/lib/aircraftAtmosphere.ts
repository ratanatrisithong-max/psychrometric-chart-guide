/**
 * Chapter 1 & Aircraft Cabin Pressurization / ISA Standard Atmosphere Calculations
 * Covers:
 *  - International Standard Atmosphere (ISA, 0 to 20,000 m / 65,617 ft)
 *  - Cabin Pressure Differential ΔP (14 CFR 25.841: max 8,000 ft normal cruise cabin alt)
 *  - Aerodynamic Stagnation (Total) & Skin Recovery Temperature (Mach)
 *  - Aircraft Cabin Supply Mass Flow & 14 CFR 25.831 Min Outside Air (0.55 lb/min/pax)
 */

export interface IsaState {
  altitudeM: number;
  altitudeFt: number;
  tempK: number;
  tempC: number;
  tempF: number;
  pressureKpa: number;
  pressurePsi: number;
  densityKgM3: number;
  speedOfSoundMs: number;
  o2PartialKpa: number;
}

export interface AircraftCabinAnalysisInput {
  /** Cruise altitude in ft (when altUnit='ft') or m (when altUnit='m') */
  cruiseAlt: number;
  /** Cabin pressure altitude in ft or m */
  cabinAlt: number;
  altUnit: 'ft' | 'm';
  /** Cruise Mach number */
  mach: number;
  /** Recovery factor r (0.85 laminar, 0.89 turbulent boundary layer) */
  recoveryFactor: number;
  /** Total occupants (passengers + crew) for 14 CFR 25.831 */
  occupants: number;
  /** Cabin sensible cooling load Qs (kW) for supply air mass flow sizing */
  cabinSensibleKw: number;
  /** Cabin - Supply temperature difference ΔT (K or °C) */
  supplyDeltaTK: number;
}

export interface AircraftCabinAnalysisResult {
  ambient: IsaState;
  cabin: IsaState;
  /** Cabin differential pressure ΔP = P_cabin - P_ambient */
  deltaPKpa: number;
  deltaPPsi: number;
  /** FAA 14 CFR 25.841 normal cruise cabin altitude <= 8,000 ft */
  meetsFaaCabinAlt: boolean;
  /** True airspeed (m/s and knots) */
  tasMs: number;
  tasKt: number;
  /** Ram / Stagnation total air temperature */
  totalTempK: number;
  totalTempC: number;
  /** Skin aerodynamic recovery temperature */
  recoveryTempK: number;
  recoveryTempC: number;
  /** Required supply air mass flow ṁ = Qs / (cp * ΔT) [kg/s] */
  supplyMassFlowKgS: number;
  /** 14 CFR 25.831 minimum outside air (lb/min and kg/s) */
  minOaLbMin: number;
  minOaKgS: number;
  /** Recirculated air fraction (%) if supplyMassFlow > minOa */
  recircPercent: number;
}

const G0 = 9.80665; // m/s²
const R_AIR = 287.058; // J/(kg·K)
const GAMMA_AIR = 1.4;
const CP_AIR = 1.005; // kJ/(kg·K)
const T0 = 288.15; // K (15 °C)
const P0 = 101.325; // kPa
const LAPSE = 0.0065; // K/m
const H_TROP = 11000; // m (36,089.2 ft)
const T_TROP = T0 - LAPSE * H_TROP; // 216.65 K (-56.5 °C)
const P_TROP = P0 * Math.pow(T_TROP / T0, G0 / (R_AIR * LAPSE)); // 22.632 kPa
const FT_TO_M = 0.3048;
const KPA_TO_PSI = 0.1450377377;

export function computeIsaAtAltitudeMeters(altM: number): IsaState {
  const h = Math.max(-500, Math.min(20000, altM));
  let tempK: number;
  let pressureKpa: number;

  if (h <= H_TROP) {
    tempK = T0 - LAPSE * h;
    pressureKpa = P0 * Math.pow(tempK / T0, G0 / (R_AIR * LAPSE));
  } else {
    tempK = T_TROP;
    pressureKpa = P_TROP * Math.exp((-G0 * (h - H_TROP)) / (R_AIR * T_TROP));
  }

  const tempC = tempK - 273.15;
  const tempF = (tempC * 9) / 5 + 32;
  const pressurePsi = pressureKpa * KPA_TO_PSI;
  const densityKgM3 = (pressureKpa * 1000) / (R_AIR * tempK);
  const speedOfSoundMs = Math.sqrt(GAMMA_AIR * R_AIR * tempK);
  const o2PartialKpa = 0.2095 * pressureKpa;

  return {
    altitudeM: h,
    altitudeFt: h / FT_TO_M,
    tempK,
    tempC,
    tempF,
    pressureKpa,
    pressurePsi,
    densityKgM3,
    speedOfSoundMs,
    o2PartialKpa,
  };
}

export function computeAircraftCabinAnalysis(
  input: AircraftCabinAnalysisInput
): AircraftCabinAnalysisResult {
  const cruiseM = input.altUnit === 'ft' ? input.cruiseAlt * FT_TO_M : input.cruiseAlt;
  const cabinM = input.altUnit === 'ft' ? input.cabinAlt * FT_TO_M : input.cabinAlt;

  const ambient = computeIsaAtAltitudeMeters(cruiseM);
  const cabin = computeIsaAtAltitudeMeters(cabinM);

  const deltaPKpa = cabin.pressureKpa - ambient.pressureKpa;
  const deltaPPsi = cabin.pressurePsi - ambient.pressurePsi;
  const meetsFaaCabinAlt = cabin.altitudeFt <= 8000.5;

  const m = Math.max(0, input.mach);
  const r = Math.max(0, Math.min(1.2, input.recoveryFactor));
  const tasMs = m * ambient.speedOfSoundMs;
  const tasKt = tasMs * 1.943844;

  const totalTempK = ambient.tempK * (1 + 0.5 * (GAMMA_AIR - 1) * m * m);
  const totalTempC = totalTempK - 273.15;

  const recoveryTempK = ambient.tempK * (1 + r * 0.5 * (GAMMA_AIR - 1) * m * m);
  const recoveryTempC = recoveryTempK - 273.15;

  const safeDt = Math.max(0.1, input.supplyDeltaTK);
  const supplyMassFlowKgS = Math.max(0, input.cabinSensibleKw) / (CP_AIR * safeDt);

  const safeOcc = Math.max(0, input.occupants);
  const minOaLbMin = safeOcc * 0.55;
  const minOaKgS = (minOaLbMin * 0.45359237) / 60;

  const recircPercent =
    supplyMassFlowKgS > 1e-6
      ? Math.max(0, ((supplyMassFlowKgS - minOaKgS) / supplyMassFlowKgS) * 100)
      : 0;

  return {
    ambient,
    cabin,
    deltaPKpa,
    deltaPPsi,
    meetsFaaCabinAlt,
    tasMs,
    tasKt,
    totalTempK,
    totalTempC,
    recoveryTempK,
    recoveryTempC,
    supplyMassFlowKgS,
    minOaLbMin,
    minOaKgS,
    recircPercent,
  };
}
