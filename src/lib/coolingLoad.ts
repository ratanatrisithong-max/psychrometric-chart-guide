/**
 * Midterm Cooling Load Calculation Engine (CLTD/CLF Method + U-Factor + Overhang SLF + Aircraft Cabin)
 * Aligned with 01215464 Aircraft Air Conditioning and Pressurization Systems (Ch. 4–5).
 */

import { UnitSystem } from './psychrometrics';

export interface WallLayer {
  id: string;
  name: string;
  /** 'solid' uses thickness L / k; 'film' uses 1 / h; 'direct_r' uses R directly */
  kind: 'solid' | 'film' | 'direct_r';
  /** Thickness (m in SI, ft or in in IP — if unit='IP' solid L/k expects consistent units, or user enters direct R) */
  thickness: number;
  /** Thermal conductivity k (W/m·K in SI, Btu/h·ft·°F in IP) or film coeff h */
  conductivityOrH: number;
  /** Direct R value (m²·K/W in SI, h·ft²·°F/Btu in IP) */
  directR: number;
}

export interface UFactorResult {
  layerRs: number[];
  totalR: number;
  uFactor: number;
}

export function computeUFactor(layers: WallLayer[]): UFactorResult {
  const layerRs = layers.map((l) => {
    if (l.kind === 'direct_r') return Math.max(0, l.directR);
    if (l.kind === 'film') {
      return l.conductivityOrH > 0 ? 1 / l.conductivityOrH : 0;
    }
    return l.conductivityOrH > 0 ? Math.max(0, l.thickness) / l.conductivityOrH : 0;
  });
  const totalR = layerRs.reduce((sum, r) => sum + r, 0);
  const uFactor = totalR > 0 ? 1 / totalR : 0;
  return { layerRs, totalR, uFactor };
}

/** Parallel heat-flow path average U-value: U_av = Σ (frac_i * U_i) */
export function computeParallelU(paths: Array<{ fraction: number; u: number }>): number {
  return paths.reduce((sum, p) => sum + p.fraction * p.u, 0);
}

export interface CltdInput {
  unit: UnitSystem;
  surfaceType: 'opaque' | 'glass';
  u: number;
  area: number;
  cltdTable: number;
  /** Latitude & Month correction LM (only used for opaque wall/roof) */
  lm: number;
  /** Color correction k (0.5 light roof, 0.65 light wall, 1.0 dark; only for opaque) */
  colorK: number;
  roomTemp: number;
  outdoorMaxTemp: number;
  dailyRange: number;
}

export interface CltdResult {
  meanOutdoorTemp: number;
  cltdCorrected: number;
  load: number; // W in SI, Btu/hr in IP
}

/**
 * CLTD_cor calculation (Slide 29 of 04-05 Cooling Load):
 *   tm = to - DR / 2
 *   SI Opaque: CLTD_cor = (CLTD + LM)*k + (25.5 - tR) + (tm - 29.4)
 *   IP Opaque: CLTD_cor = (CLTD + LM)*k + (78 - tR) + (tm - 85)
 *   Glass: omits LM and k
 */
export function computeCltdConduction(input: CltdInput): CltdResult {
  const tm = input.outdoorMaxTemp - input.dailyRange / 2;
  const refRoom = input.unit === 'SI' ? 25.5 : 78;
  const refOut = input.unit === 'SI' ? 29.4 : 85;

  const baseCltd =
    input.surfaceType === 'opaque'
      ? (input.cltdTable + input.lm) * input.colorK
      : input.cltdTable;

  const cltdCorrected = baseCltd + (refRoom - input.roomTemp) + (tm - refOut);
  const load = input.u * input.area * cltdCorrected;
  return {
    meanOutdoorTemp: tm,
    cltdCorrected,
    load,
  };
}

export interface OverhangSolarInput {
  windowWidth: number;
  windowHeight: number;
  windowCount: number;
  /** Overhang projection depth (0 if no overhang) */
  overhangDepth: number;
  /** Vertical distance from bottom of overhang to top of window */
  topGap: number;
  /** Shade Line Factor (SLF) from table */
  slf: number;
  sc: number;
  shgfSunlit: number;
  shgfShaded: number;
  clf: number;
}

export interface OverhangSolarResult {
  totalArea: number;
  shadowDrop: number;
  shadedHeight: number;
  sunlitHeight: number;
  shadedArea: number;
  sunlitArea: number;
  qSunlit: number;
  qShaded: number;
  qTotal: number;
}

/**
 * Solar radiation through glass with optional external overhang shading (Slides 42–50 & Ex. 3).
 */
export function computeSolarWithOverhang(input: OverhangSolarInput): OverhangSolarResult {
  const count = Math.max(1, input.windowCount);
  const totalArea = count * Math.max(0, input.windowWidth) * Math.max(0, input.windowHeight);

  const shadowDrop = Math.max(0, input.overhangDepth) * Math.max(0, input.slf);
  const rawShadedH = shadowDrop > 0 ? shadowDrop - Math.max(0, input.topGap) : 0;
  const shadedHeight = Math.max(0, Math.min(input.windowHeight, rawShadedH));
  const sunlitHeight = Math.max(0, input.windowHeight - shadedHeight);

  const shadedArea = count * Math.max(0, input.windowWidth) * shadedHeight;
  const sunlitArea = count * Math.max(0, input.windowWidth) * sunlitHeight;

  const qSunlit = sunlitArea * input.sc * input.shgfSunlit * input.clf;
  const qShaded = shadedArea * input.sc * input.shgfShaded * input.clf;

  return {
    totalArea,
    shadowDrop,
    shadedHeight,
    sunlitHeight,
    shadedArea,
    sunlitArea,
    qSunlit,
    qShaded,
    qTotal: qSunlit + qShaded,
  };
}

export interface RoomCoilRollupInput {
  unit: UnitSystem;
  /** External conduction sensible (wall + roof + glass + partitions) */
  conductionSensible: number;
  /** External solar sensible */
  solarSensible: number;
  /** People */
  peopleCount: number;
  peopleShg: number;
  peopleLhg: number;
  peopleClf: number;
  /** Lights (watts total; in IP automatically multiplied by 3.41) */
  lightingWatts: number;
  lightingFul: number;
  lightingFsa: number;
  lightingClf: number;
  /** Equipment */
  equipSensible: number;
  equipLatent: number;
  equipClf: number;
  /** Infiltration via ACH */
  roomVolume: number; // m³ in SI, ft³ in IP
  ach: number;
  /** Ventilation OA flow (L/s in SI, CFM in IP) */
  ventilationFlow: number;
  /** Design Δt = to - tR and ΔW = Wo - Wi (kg/kg or lb/lb) */
  deltaT: number;
  deltaW: number;
  /** Fan heat % of room sensible (e.g. 5 for 5%) */
  fanHeatPercent: number;
  /** Supply temperature difference (tR - tS) for quick supply airflow sizing */
  supplyDeltaT: number;
}

export interface RoomCoilRollupResult {
  peopleSensible: number;
  peopleLatent: number;
  lightingSensible: number;
  equipSensible: number;
  equipLatent: number;
  infiltrationFlow: number; // L/s in SI, CFM in IP
  infiltrationSensible: number;
  infiltrationLatent: number;
  /** Room Load (External + Internal + Infiltration) */
  roomSensible: number; // RSCL
  roomLatent: number; // RLCL
  roomTotal: number; // RTCL
  rshr: number;
  /** System / Coil Additions */
  fanHeat: number;
  ventSensible: number;
  ventLatent: number;
  ventTotal: number;
  /** Total Cooling Coil Load */
  coilSensible: number; // CSCL
  coilLatent: number; // CLCL
  coilTotal: number; // CTCL
  cshr: number;
  tons: number;
  requiredSupplyFlow: number; // L/s in SI, CFM in IP
  /** Aircraft 14 CFR 25.831 minimum OA reference (lb/min and kg/s) */
  aircraftMinOaLbMin: number;
  aircraftMinOaKgS: number;
}

export function computeRoomCoilRollup(input: RoomCoilRollupInput): RoomCoilRollupResult {
  const isSI = input.unit === 'SI';

  const peopleSensible = input.peopleCount * input.peopleShg * input.peopleClf;
  const peopleLatent = input.peopleCount * input.peopleLhg; // Latent NEVER takes CLF!

  const lightUnitFactor = isSI ? 1 : 3.41;
  const lightingSensible =
    lightUnitFactor * input.lightingWatts * input.lightingFul * input.lightingFsa * input.lightingClf;

  const equipSensible = input.equipSensible * input.equipClf;
  const equipLatent = input.equipLatent;

  // Infiltration airflow: SI L/s = ACH * V(m³) * 1000 / 3600 = ACH * V / 3.6; IP CFM = ACH * V(ft³) / 60
  const infiltrationFlow = isSI
    ? (input.ach * input.roomVolume) / 3.6
    : (input.ach * input.roomVolume) / 60;

  // Course standard-air constants (04-05 Slide 69):
  // SI (W): Qs = 1.23 * Q(L/s) * Δt, Ql = 3010 * Q(L/s) * ΔW
  // IP (Btu/hr): Qs = 1.10 * CFM * Δt, Ql = 4840 * CFM * ΔW
  const kSens = isSI ? 1.23 : 1.1;
  const kLat = isSI ? 3010 : 4840;

  const infiltrationSensible = kSens * infiltrationFlow * input.deltaT;
  const infiltrationLatent = kLat * infiltrationFlow * input.deltaW;

  const roomSensible =
    input.conductionSensible +
    input.solarSensible +
    peopleSensible +
    lightingSensible +
    equipSensible +
    infiltrationSensible;

  const roomLatent = peopleLatent + equipLatent + infiltrationLatent;
  const roomTotal = roomSensible + roomLatent;
  const rshr = roomTotal > 0 ? roomSensible / roomTotal : 0;

  const fanHeat = roomSensible * (Math.max(0, input.fanHeatPercent) / 100);

  const ventSensible = kSens * input.ventilationFlow * input.deltaT;
  const ventLatent = kLat * input.ventilationFlow * input.deltaW;
  const ventTotal = ventSensible + ventLatent;

  const coilSensible = roomSensible + fanHeat + ventSensible;
  const coilLatent = roomLatent + ventLatent;
  const coilTotal = coilSensible + coilLatent;
  const cshr = coilTotal > 0 ? coilSensible / coilTotal : 0;

  const tons = isSI ? coilTotal / 3516.85 : coilTotal / 12000;
  const requiredSupplyFlow =
    input.supplyDeltaT > 0 ? roomSensible / (kSens * input.supplyDeltaT) : 0;

  // 14 CFR 25.831 Aircraft cabin minimum outside air: 0.55 lb/min per occupant
  const aircraftMinOaLbMin = input.peopleCount * 0.55;
  const aircraftMinOaKgS = (aircraftMinOaLbMin * 0.45359237) / 60;

  return {
    peopleSensible,
    peopleLatent,
    lightingSensible,
    equipSensible,
    equipLatent,
    infiltrationFlow,
    infiltrationSensible,
    infiltrationLatent,
    roomSensible,
    roomLatent,
    roomTotal,
    rshr,
    fanHeat,
    ventSensible,
    ventLatent,
    ventTotal,
    coilSensible,
    coilLatent,
    coilTotal,
    cshr,
    tons,
    requiredSupplyFlow,
    aircraftMinOaLbMin,
    aircraftMinOaKgS,
  };
}
