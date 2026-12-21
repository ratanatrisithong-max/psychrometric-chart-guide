import { describe, expect, it } from 'vitest';
import {
  airIsobarTempAtS,
  airIsochoreTempAtS,
  buildAcmTsCycle,
  solveAirFromTP,
  solveAirFromTS,
} from './airTsProps';
import { computeAcmCycle } from './refrigeration';

describe('Ideal-Gas Dry Air T-s Thermodynamic Engine', () => {
  it('reproduces standard air reference state and exact (T,P) <-> (T,s) round-trip in SI and IP', () => {
    const stdSi = solveAirFromTP(25, 101.325, 'SI', 1.4);
    expect(stdSi.s).toBeCloseTo(6.86, 3);
    expect(stdSi.rho).toBeCloseTo(1.184, 2);

    const rtSi = solveAirFromTS(stdSi.t, stdSi.s, 'SI', 1.4);
    expect(rtSi.p).toBeCloseTo(101.325, 2);
    expect(rtSi.rho).toBeCloseTo(stdSi.rho, 3);

    const stdIp = solveAirFromTP(77, 14.696, 'IP', 1.4);
    expect(stdIp.s).toBeCloseTo(1.6385, 3);
    expect(stdIp.rho).toBeCloseTo(0.0739, 3);

    const rtIp = solveAirFromTS(stdIp.t, stdIp.s, 'IP', 1.4);
    expect(rtIp.p).toBeCloseTo(14.696, 2);
  });

  it('satisfies exact isobar and isochore curve consistency', () => {
    const st = solveAirFromTP(50, 200, 'SI', 1.4);
    const tOnIsobar = airIsobarTempAtS(st.s, 200, 'SI', 1.4);
    expect(tOnIsobar).toBeCloseTo(50, 3);

    const tOnIsochore = airIsochoreTempAtS(st.s, st.rho, 'SI', 1.4);
    expect(tOnIsochore).toBeCloseTo(50, 3);

    // Isochore must be steeper than isobar (dT/ds|_v = gamma * dT/ds|_p)
    const ds = 0.05;
    const dTIsobar = airIsobarTempAtS(st.s + ds, 200, 'SI', 1.4) - tOnIsobar;
    const dTIsochore = airIsochoreTempAtS(st.s + ds, st.rho, 'SI', 1.4) - tOnIsochore;
    expect(dTIsochore).toBeGreaterThan(dTIsobar * 1.35);
  });

  it('constructs exact ACM Reversed Brayton T-s cycle with vertical isentropes and positive entropy generation', () => {
    const input = {
      unit: 'SI' as const,
      t1: 20,
      t3: 50,
      pLow: 100,
      pHigh: 200,
      gamma: 1.4,
      etaC: 0.75,
      etaT: 0.75,
    };
    const acm = computeAcmCycle(input);
    const cycle = buildAcmTsCycle(input, acm);

    // 1 -> 2s and 3 -> 4s are strictly isentropic (vertical)
    expect(cycle.s2s.s).toBeCloseTo(cycle.s1.s, 4);
    expect(cycle.s4s.s).toBeCloseTo(cycle.s3.s, 4);

    // Actual compression & expansion increase entropy (2nd law)
    expect(cycle.s2.s).toBeGreaterThan(cycle.s1.s);
    expect(cycle.s4.s).toBeGreaterThan(cycle.s3.s);

    // States lie on their respective isobars
    expect(cycle.s2.p).toBeCloseTo(200, 2);
    expect(cycle.s3.p).toBeCloseTo(200, 2);
    expect(cycle.s4.p).toBeCloseTo(100, 2);
    expect(cycle.s1.p).toBeCloseTo(100, 2);
  });
});
