import { describe, expect, it } from 'vitest';
import {
  PropKey,
  STD_PRESSURE_KPA,
  altitudeFeetToKpa,
  altitudeMetersToKpa,
  arePropsIndependent,
  convertStateUnit,
  getPropValue,
  solveFromAnyPair,
  solveFromHW,
  solvePsychroState,
} from './psychrometrics';

describe('Psychrometric Engine — Sea-Level Reference States', () => {
  it('IP: 75°F DB, 50% RH matches standard ASHRAE sea-level values', () => {
    const { state, valid } = solvePsychroState('DB_RH', 75, 50, 'IP', STD_PRESSURE_KPA);
    expect(valid).toBe(true);
    expect(state.w).toBeCloseTo(0.00923, 4);
    expect(state.wDisplay).toBeCloseTo(64.6, 0); // ~64.6 gr/lb
    expect(Math.abs(state.wb - 62.5)).toBeLessThan(0.1); // ASHRAE exact ~62.56°F
    expect(state.h).toBeCloseTo(28.1, 1);
    expect(state.dp).toBeCloseTo(55.1, 1);
    expect(state.v).toBeCloseTo(13.68, 2);
  });

  it('IP: 77°F DB, 50% RH matches standard ASHRAE sea-level values', () => {
    const { state, valid } = solvePsychroState('DB_RH', 77, 50, 'IP', STD_PRESSURE_KPA);
    expect(valid).toBe(true);
    expect(state.w).toBeCloseTo(0.00988, 4);
    expect(state.wDisplay).toBeCloseTo(69.2, 0);
    expect(state.wb).toBeCloseTo(64.2, 1);
    expect(state.h).toBeCloseTo(29.3, 1);
  });

  it('IP: 95°F DB, 74°F WB matches standard ASHRAE sea-level values', () => {
    const { state, valid } = solvePsychroState('DB_WB', 95, 74, 'IP', STD_PRESSURE_KPA);
    expect(valid).toBe(true);
    expect(state.w).toBeCloseTo(0.0132, 3);
    expect(state.wDisplay).toBeCloseTo(92.4, 0);
    expect(state.h).toBeCloseTo(37.36, 1);
  });

  it('SI: 25°C DB, 50% RH matches standard ASHRAE sea-level values', () => {
    const { state, valid } = solvePsychroState('DB_RH', 25, 50, 'SI', STD_PRESSURE_KPA);
    expect(valid).toBe(true);
    expect(state.w).toBeCloseTo(0.00988, 4);
    expect(state.wDisplay).toBeCloseTo(9.88, 1); // g/kg
    expect(state.wb).toBeCloseTo(17.9, 1);
    expect(state.h).toBeCloseTo(50.3, 1);
    expect(state.v).toBeCloseTo(0.858, 3);
  });

  it('recovers identical state across all 6 input pairs in both IP and SI', () => {
    const refIP = solvePsychroState('DB_RH', 78, 55, 'IP').state;
    const fromWb = solvePsychroState('DB_WB', refIP.db, refIP.wb, 'IP').state;
    const fromW = solvePsychroState('DB_W', refIP.db, refIP.w, 'IP').state;
    const fromDp = solvePsychroState('DB_DP', refIP.db, refIP.dp, 'IP').state;
    const fromH = solvePsychroState('DB_h', refIP.db, refIP.h, 'IP').state;
    const fromWbRh = solvePsychroState('WB_RH', refIP.wb, refIP.rh, 'IP').state;
    const fromHW = solveFromHW(refIP.h, refIP.w, 'IP').state;

    for (const s of [fromWb, fromW, fromDp, fromH, fromWbRh, fromHW]) {
      expect(s.db).toBeCloseTo(refIP.db, 2);
      expect(s.w).toBeCloseTo(refIP.w, 5);
      expect(s.rh).toBeCloseTo(refIP.rh, 1);
      expect(s.wb).toBeCloseTo(refIP.wb, 2);
      expect(s.dp).toBeCloseTo(refIP.dp, 2);
      expect(s.h).toBeCloseTo(refIP.h, 2);
      expect(s.v).toBeCloseTo(refIP.v, 3);
    }

    // Check SI unit conversion preserves humidity ratio and RH identically
    const convertedSI = convertStateUnit(refIP, 'SI');
    expect(convertedSI.w).toBeCloseTo(refIP.w, 6);
    expect(convertedSI.rh).toBeCloseTo(refIP.rh, 4);
  });

  it('flags invalid physical inputs gracefully with clamping and warnings', () => {
    const wbGtDb = solvePsychroState('DB_WB', 70, 78, 'IP');
    expect(wbGtDb.valid).toBe(false);
    expect(wbGtDb.warnings).toContain('WB_GT_DB');
    expect(wbGtDb.state.wb).toBeCloseTo(70, 2);
    expect(wbGtDb.state.rh).toBeCloseTo(100, 1);

    const dpGtDb = solvePsychroState('DB_DP', 20, 25, 'SI');
    expect(dpGtDb.valid).toBe(false);
    expect(dpGtDb.warnings).toContain('DP_GT_DB');
    expect(dpGtDb.state.dp).toBeCloseTo(20, 2);

    const rhOver = solvePsychroState('DB_RH', 25, 120, 'SI');
    expect(rhOver.valid).toBe(false);
    expect(rhOver.warnings).toContain('RH_OUT_OF_RANGE');
    expect(rhOver.state.rh).toBeCloseTo(100, 1);
  });

  it('computes lower barometric pressure at higher altitude', () => {
    const p1600m = altitudeMetersToKpa(1600);
    expect(p1600m).toBeCloseTo(83.5, 0);
    const p5280ft = altitudeFeetToKpa(5280);
    expect(p5280ft).toBeCloseTo(83.4, 0);
  });

  it('recovers identical state across all 20 independent property pairs in both IP and SI', () => {
    const keys: PropKey[] = ['DB', 'WB', 'RH', 'W', 'DP', 'h', 'v'];
    for (const unit of ['IP', 'SI'] as const) {
      const ref =
        unit === 'IP'
          ? solvePsychroState('DB_RH', 78, 52, 'IP').state
          : solvePsychroState('DB_RH', 26, 55, 'SI').state;

      let testedPairs = 0;
      for (let i = 0; i < keys.length; i++) {
        for (let j = i + 1; j < keys.length; j++) {
          const k1 = keys[i];
          const k2 = keys[j];
          if (!arePropsIndependent(k1, k2)) continue;
          testedPairs++;
          const res = solveFromAnyPair(k1, getPropValue(ref, k1), k2, getPropValue(ref, k2), unit);
          expect(res.valid, `${unit} pair ${k1}+${k2}`).toBe(true);
          expect(res.state.db, `${unit} ${k1}+${k2} DB`).toBeCloseTo(ref.db, 1);
          expect(res.state.w, `${unit} ${k1}+${k2} W`).toBeCloseTo(ref.w, 4);
          expect(res.state.rh, `${unit} ${k1}+${k2} RH`).toBeCloseTo(ref.rh, 1);
          expect(res.state.h, `${unit} ${k1}+${k2} h`).toBeCloseTo(ref.h, 1);
          expect(res.state.v, `${unit} ${k1}+${k2} v`).toBeCloseTo(ref.v, 2);
        }
      }
      expect(testedPairs).toBe(20);
    }
  });
});
