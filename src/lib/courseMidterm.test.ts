import { describe, expect, it } from 'vitest';
import { solvePsychroState } from './psychrometrics';
import { computeCoilSystem, computeTwoPointProcess, solveRoomLoadDesign } from './processes';
import {
  computeCltdConduction,
  computeRoomCoilRollup,
  computeSolarWithOverhang,
  computeUFactor,
} from './coolingLoad';
import { PLR_COEFFICIENTS, computeAcmCycle, computePartLoad, computeVcc } from './refrigeration';
import { computeAircraftCabinAnalysis, computeIsaAtAltitudeMeters } from './aircraftAtmosphere';
import {
  GLASS_CLF_WITH_SHADE,
  GLASS_CLTD_IP,
  GLASS_CLTD_SI,
  LM_TABLE_SI,
  OCCUPANTS_HEAT_TABLE,
  OVERHANG_TABLE_611,
  SHADING_COEFF_TABLE,
  SHGF_IP,
  SHGF_SI,
  getWallCltd,
} from './referenceTables';

describe('01215464 Midterm Course Worked Examples Verification', () => {
  it('Ch.2-3 Slide 56–60: High Life Insurance Complete Psychrometric Analysis', () => {
    const room = solvePsychroState('DB_RH', 78, 50, 'IP').state;
    const oa = solvePsychroState('DB_WB', 94, 75, 'IP').state;

    const design = solveRoomLoadDesign({
      room,
      rscl: 740000,
      rlcl: 150000,
      specMode: 'by_supply_db',
      supplyDb: 58,
      outdoor: oa,
      oaFlow: 6730,
      basis: 'standard',
    });

    // Slide 57: Supply air = 33,640 CFM, SHR = 0.83, WB3 ≈ 56.3°F
    expect(design.supplyAirflow).toBeCloseTo(33636, -2);
    expect(design.rshr).toBeCloseTo(0.831, 2);
    expect(design.supply.db).toBeCloseTo(58, 1);
    expect(design.supply.wb).toBeCloseTo(56.3, 0);

    // Slide 58: Mixed DB2 ≈ 81.2°F, WB2 ≈ 67.2°F
    expect(design.mixed).not.toBeNull();
    expect(design.mixed!.db).toBeCloseTo(81.2, 0);
    expect(design.mixed!.wb).toBeCloseTo(67.2, 0);

    // Slide 59–60: Coil total load ≈ 1,145,000 Btu/hr, OA load ≈ 257,400 Btu/hr
    expect(Math.abs(design.coilProcess.qt)).toBeGreaterThan(1100000);
    expect(Math.abs(design.coilProcess.qt)).toBeLessThan(1200000);
  });

  it('Ch.2-3 Slide 48: Cooling & Dehumidification Moisture Condensed (20,000 CFM)', () => {
    const p1 = solvePsychroState('DB_RH', 82, 50, 'IP').state;
    const p2 = solvePsychroState('DB_WB', 64, 61, 'IP').state;
    const proc = computeTwoPointProcess(p1, p2, 20000, p1.pressureKpa, 'standard');

    expect(Math.abs(proc.qs)).toBeCloseTo(396000, -3);
    expect(Math.abs(proc.moistureRate)).toBeGreaterThan(75);
    expect(Math.abs(proc.moistureRate)).toBeLessThan(95);
  });

  it('Ch.4-5 Examples 1–6: Bangkok Classroom Cooling Load (SI)', () => {
    // Example 1: Brick wall U-factor = 3.03 W/m²·K, RT = 0.331
    const uRes = computeUFactor([
      { id: '1', name: 'Outside air', kind: 'direct_r', thickness: 0, conductivityOrH: 0, directR: 0.03 },
      { id: '2', name: 'Plaster outer', kind: 'solid', thickness: 0.015, conductivityOrH: 0.72, directR: 0 },
      { id: '3', name: 'Common brick', kind: 'solid', thickness: 0.1, conductivityOrH: 0.72, directR: 0 },
      { id: '4', name: 'Plaster inner', kind: 'solid', thickness: 0.015, conductivityOrH: 0.72, directR: 0 },
      { id: '5', name: 'Inside air', kind: 'direct_r', thickness: 0, conductivityOrH: 0, directR: 0.12 },
    ]);
    expect(uRes.totalR).toBeCloseTo(0.331, 2);
    expect(uRes.uFactor).toBeCloseTo(3.03, 1);

    // Example 2: Wall (1,207 W) & Glass (358 W) conduction
    const wall = computeCltdConduction({
      unit: 'SI',
      surfaceType: 'opaque',
      u: 3.03,
      area: 24,
      cltdTable: 15,
      lm: -0.5,
      colorK: 1.0,
      roomTemp: 25,
      outdoorMaxTemp: 35,
      dailyRange: 8,
    });
    expect(wall.meanOutdoorTemp).toBeCloseTo(31, 1);
    expect(wall.cltdCorrected).toBeCloseTo(16.6, 1);
    expect(wall.load).toBeCloseTo(1207, -1);

    const glass = computeCltdConduction({
      unit: 'SI',
      surfaceType: 'glass',
      u: 5.9,
      area: 6,
      cltdTable: 8,
      lm: 0,
      colorK: 1,
      roomTemp: 25,
      outdoorMaxTemp: 35,
      dailyRange: 8,
    });
    expect(glass.cltdCorrected).toBeCloseTo(10.1, 1);
    expect(glass.load).toBeCloseTo(358, -1);

    // Example 3: Solar gain through west glass (2,360 W)
    const solar = computeSolarWithOverhang({
      windowWidth: 6,
      windowHeight: 1,
      windowCount: 1,
      overhangDepth: 0,
      topGap: 0,
      slf: 0,
      sc: 0.67,
      shgfSunlit: 716,
      shgfShaded: 120,
      clf: 0.82,
    });
    expect(solar.qTotal).toBeCloseTo(2360, -1);

    // Example 4–6: Rollup (Room sensible 8,215 W, latent 1,800 W, Vent 2,460 + 6,200 W)
    const rollup = computeRoomCoilRollup({
      unit: 'SI',
      conductionSensible: 1207 + 358,
      solarSensible: 2360,
      peopleCount: 40,
      peopleShg: 70,
      peopleLhg: 45,
      peopleClf: 1,
      lightingWatts: 13 * 80,
      lightingFul: 1,
      lightingFsa: 1,
      lightingClf: 1,
      equipSensible: 450,
      equipLatent: 0,
      equipClf: 1,
      roomVolume: 240,
      ach: 0,
      ventilationFlow: 200,
      deltaT: 10,
      deltaW: 0.0103,
      fanHeatPercent: 5,
      supplyDeltaT: 11,
    });
    expect(rollup.roomSensible).toBeCloseTo(8215, 0);
    expect(rollup.roomLatent).toBeCloseTo(1800, 0);
    expect(rollup.ventSensible).toBeCloseTo(2460, 0);
    expect(rollup.ventLatent).toBeCloseTo(6200.6, 0);
    expect(rollup.rshr).toBeCloseTo(0.82, 2);
  });

  it('Ch.6 Slides 23, 30–32: Vapor Compression Cycle (R-22 & % Vapor)', () => {
    const vcc = computeVcc({
      unit: 'IP',
      h1: 102.5,
      h2s: 126.0,
      h3: 39.5,
      etaC: 1.0,
      coolingLoad: 9000,
      rho1: 0.48,
      tEvap: -20,
      tCond: 100,
    });
    expect(vcc.qL).toBeCloseTo(63.0, 1);
    expect(vcc.wActual).toBeCloseTo(23.5, 1);
    expect(vcc.cop).toBeCloseTo(2.68, 2);
    expect(vcc.copCarnot).toBeCloseTo(3.66, 2);
    expect(vcc.massFlow).toBeCloseTo(142.9, 0);
    expect(vcc.volumeFlow).toBeCloseTo(297.7, 0);
    expect(vcc.compressorPower).toBeCloseTo(3358, -1);

    // Slide 23: % Vapor at A = (42.4 - 21.8) / (108.2 - 21.8) = 23.8%
    const flashCheck = computeVcc({
      unit: 'IP',
      h1: 108.2,
      h2s: 125,
      h3: 42.4,
      etaC: 1,
      coolingLoad: 12000,
      rho1: 1,
      tEvap: 41.2,
      tCond: 121.5,
      hfEvap: 21.8,
      hgEvap: 108.2,
    });
    expect(flashCheck.vaporFractionPercent).toBeCloseTo(23.8, 1);
  });

  it('Ch.6 Slides 43–44: Aircraft Air Cycle Machine (Reversed Brayton) Ideal & Actual COP', () => {
    const ideal = computeAcmCycle({
      unit: 'SI',
      t1: 20,
      t3: 50,
      pLow: 100,
      pHigh: 200,
      gamma: 1.4,
      etaC: 1.0,
      etaT: 1.0,
    });
    expect(ideal.copIdeal).toBeCloseTo(4.57, 1); // Slide rounds 4.6
    expect(ideal.t2sAbs).toBeCloseTo(357.3, 0);
    expect(ideal.t4sAbs).toBeCloseTo(265.1, 0);

    const actual = computeAcmCycle({
      unit: 'SI',
      t1: 20,
      t3: 50,
      pLow: 100,
      pHigh: 200,
      gamma: 1.4,
      etaC: 0.75,
      etaT: 0.75,
    });
    expect(actual.t2ActAbs).toBeCloseTo(378.7, 0);
    expect(actual.t4ActAbs).toBeCloseTo(279.6, 0);
    expect(actual.copActual).toBeCloseTo(0.32, 2);
  });

  it('Ch.6 Slide 37: Centrifugal Chiller Part-Load Performance (PLR = 0.6 -> ~72 kW)', () => {
    const c = PLR_COEFFICIENTS.centrifugal;
    const res = computePartLoad({
      qFull: 500,
      qPart: 300,
      ratedCop: 3.6,
      a: c.a,
      b: c.b,
      c: c.c,
    });
    expect(res.plr).toBeCloseTo(0.6, 3);
    expect(res.wFull).toBeCloseTo(138.9, 1);
    expect(res.wPart).toBeCloseTo(71.5, 0); // ~71.5–72 kW depending on table rounding (0.049/0.545/0.389 vs 0.05/0.54/0.39)
  });

  it('Appendix Reference Tables match Course Worked Examples (SI & IP)', () => {
    // Example 2 (SI): Wall Group E, W at 16:00 = 15 K; Glass at 16:00 = 8 K; LM (14°N, Apr/Aug, E/W) = -0.5 K
    expect(getWallCltd('E', 'W', 16, 'SI')).toBe(15);
    expect(GLASS_CLTD_SI[15]).toBe(8);
    expect(LM_TABLE_SI['14°N (กรุงเทพฯ)']['Apr/Aug']['E/W']).toBe(-0.5);

    // Example 3 (SI): SHGF (14°N, Apr, E/W) = 716 W/m², SC (Single Clear Venetian Light) = 0.67, CLF (W, 16:00) = 0.82
    expect(SHGF_SI['14°N (กรุงเทพฯ)']['E/W'][3]).toBe(716);
    expect(SHADING_COEFF_TABLE.find((r) => r.id === 'single-clear')?.venetianLight).toBe(0.67);
    expect(GLASS_CLF_WITH_SHADE['W'][15]).toBe(0.82);

    // Example 4 (SI): Seated very light work = 70 W sensible, 45 W latent
    const classroomPax = OCCUPANTS_HEAT_TABLE.find((r) => r.id === 'seated-light');
    expect(classroomPax?.shgSI).toBe(70);
    expect(classroomPax?.lhgSI).toBe(45);

    // Pitta IP Slides: Glass CLTD 13:00 = 12°F; SHGF 40°N Aug SE/SW = 196; Overhang 32°N W 3pm = 0.97
    expect(GLASS_CLTD_IP[12]).toBe(12);
    expect(SHGF_IP['40°N']['SE/SW'][7]).toBe(196);
    expect(OVERHANG_TABLE_611['32°N']['W']['3 pm']).toBe(0.97);
  });

  it('Ch.2-3 Review Questions Q1, Q2, Q3 & Optional Reheat Coil (M -> C -> S -> R)', () => {
    // Q1: 75°F/50% RH, RSCL 112k, RLCL 21k, 5000 CFM -> Supply DB ≈ 54.6°F, WB ≈ 53.2°F
    const roomQ1 = solvePsychroState('DB_RH', 75, 50, 'IP').state;
    const q1 = solveRoomLoadDesign({
      room: roomQ1,
      rscl: 112000,
      rlcl: 21000,
      specMode: 'by_airflow',
      supplyAirflow: 5000,
      basis: 'standard',
    });
    expect(q1.supply.db).toBeCloseTo(54.6, 0);
    expect(q1.supply.wb).toBeCloseTo(53.2, 0);

    // Q2: 77°F/50% RH, RSCL 20k, RLCL 9k, Supply DB 58°F -> CFM ≈ 957, WB ≈ 54.1°F
    const roomQ2 = solvePsychroState('DB_RH', 77, 50, 'IP').state;
    const q2 = solveRoomLoadDesign({
      room: roomQ2,
      rscl: 20000,
      rlcl: 9000,
      specMode: 'by_supply_db',
      supplyDb: 58,
      basis: 'standard',
    });
    expect(q2.supplyAirflow).toBeCloseTo(957, -1);
    expect(q2.supply.wb).toBeGreaterThan(52);
    expect(q2.supply.wb).toBeLessThan(56);

    // Q3: 4000 CFM @ 55°F DB / 53°F WB to 75°F / 55% RH; OA 95°F / 74°F WB @ 1000 CFM (25%)
    const roomQ3 = solvePsychroState('DB_RH', 75, 55, 'IP').state;
    const supplyQ3 = solvePsychroState('DB_WB', 55, 53, 'IP').state;
    const oaQ3 = solvePsychroState('DB_WB', 95, 74, 'IP').state;
    const q3 = computeCoilSystem(roomQ3, supplyQ3, 4000, oaQ3, 1000 / 4000, 'standard');
    expect(q3.roomProcess.qs).toBeCloseTo(88000, -2);
    expect(q3.mixedState!.db).toBeCloseTo(80, 0);
    expect(q3.coilProcess.contactFactor).toBeGreaterThan(0.7);
    expect(q3.coilProcess.contactFactor).toBeLessThan(0.95);

    // Reheat Coil: high latent load -> cool to 95% RH (C) then sensible reheat C -> S
    const reheat = solveRoomLoadDesign({
      room: roomQ2,
      rscl: 20000,
      rlcl: 9000,
      specMode: 'by_supply_db',
      supplyDb: 58,
      outdoor: oaQ3,
      oaFlow: 200,
      basis: 'standard',
      enableReheat: true,
      coilLeaveRh: 95,
    });
    expect(reheat.coilLeaving).not.toBeNull();
    expect(reheat.reheatProcess).not.toBeNull();
    expect(reheat.coilLeaving!.w).toBeCloseTo(reheat.supply.w, 5);
    expect(reheat.coilLeaving!.db).toBeLessThan(reheat.supply.db);
    expect(reheat.reheatProcess!.qs).toBeGreaterThan(1000);
  });

  it('Ch.1 ISA Atmosphere, Cabin Pressurization ΔP & Slide 82 Aircraft Cabin Supply Air', () => {
    // Sea-level ISA check
    const sl = computeIsaAtAltitudeMeters(0);
    expect(sl.tempC).toBeCloseTo(15, 1);
    expect(sl.pressureKpa).toBeCloseTo(101.325, 2);

    // 38,000 ft cruise, 8,000 ft cabin, Mach 0.82, 186 pax, 31.8 kW, ΔT=14 K (Slide 82)
    const cab = computeAircraftCabinAnalysis({
      cruiseAlt: 38000,
      cabinAlt: 8000,
      altUnit: 'ft',
      mach: 0.82,
      recoveryFactor: 0.89,
      occupants: 186,
      cabinSensibleKw: 31.8,
      supplyDeltaTK: 14,
    });
    expect(cab.ambient.tempC).toBeCloseTo(-56.5, 0);
    expect(cab.deltaPPsi).toBeCloseTo(7.91, 1);
    expect(cab.meetsFaaCabinAlt).toBe(true);
    expect(cab.recoveryTempC).toBeGreaterThan(-35);
    expect(cab.recoveryTempC).toBeLessThan(-25);
    // Slide 82: ṁ = 31.8 / (1.005 * 14) = 2.26 kg/s (~2.3), Min OA = 186*0.55 = 102.3 lb/min ≈ 0.77 kg/s
    expect(cab.supplyMassFlowKgS).toBeCloseTo(2.26, 1);
    expect(cab.minOaLbMin).toBeCloseTo(102.3, 1);
    expect(cab.minOaKgS).toBeCloseTo(0.773, 2);
  });
});
