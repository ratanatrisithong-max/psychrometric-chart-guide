import { describe, expect, it } from 'vitest';
import { solvePsychroState } from './psychrometrics';
import { computeAdiabaticMixing, computeCoilSystem, computeTwoPointProcess } from './processes';

describe('HVAC Process & Coil Load Calculations', () => {
  it('computes adiabatic mixing with exact enthalpy and humidity-ratio conservation', () => {
    const room = solvePsychroState('DB_RH', 75, 55, 'IP').state;
    const oa = solvePsychroState('DB_WB', 95, 74, 'IP').state;
    const oaFraction = 0.25;
    const mix = computeAdiabaticMixing(room, oa, oaFraction, 2000);

    const expectedW = 0.25 * oa.w + 0.75 * room.w;
    const expectedH = 0.25 * oa.h + 0.75 * room.h;
    expect(mix.mixed.w).toBeCloseTo(expectedW, 5);
    expect(mix.mixed.h).toBeCloseTo(expectedH, 2);
    expect(mix.mixed.db).toBeGreaterThan(room.db);
    expect(mix.mixed.db).toBeLessThan(oa.db);
  });

  it('computes sensible-only heating SHR = 1.0', () => {
    const p1 = solvePsychroState('DB_RH', 20, 50, 'SI').state;
    const p2 = solvePsychroState('DB_W', 30, p1.w, 'SI').state;
    const proc = computeTwoPointProcess(p1, p2, 1000);

    expect(proc.deltaW).toBeCloseTo(0, 6);
    expect(proc.shr).toBeCloseTo(1.0, 2);
    expect(proc.ql).toBeCloseTo(0, 2);
    expect(proc.qs).toBeGreaterThan(0);
  });

  it('computes cooling coil ADP, Bypass Factor, and Contact Factor accurately', () => {
    const room = solvePsychroState('DB_RH', 75, 50, 'IP').state;
    const supply = solvePsychroState('DB_W', 54.6, 58.4 / 7000, 'IP').state;
    const oa = solvePsychroState('DB_WB', 95, 74, 'IP').state;

    const sys = computeCoilSystem(room, supply, 2000, oa, 0.2);

    expect(sys.roomProcess.qt).toBeGreaterThan(0); // Supply -> Room adds heat
    expect(sys.roomProcess.shr).toBeGreaterThan(0.7);
    expect(sys.roomProcess.shr).toBeLessThan(0.95);

    expect(sys.coilProcess.qt).toBeLessThan(0); // Mixed -> Supply removes heat
    expect(sys.coilProcess.adp).not.toBeNull();
    expect(sys.coilProcess.adp!.rh).toBeCloseTo(100, 0);
    expect(sys.coilProcess.adp!.db).toBeLessThan(supply.db);
    expect(sys.coilProcess.bypassFactor).not.toBeNull();
    expect(sys.coilProcess.bypassFactor!).toBeGreaterThan(0);
    expect(sys.coilProcess.bypassFactor!).toBeLessThan(1);
    expect(sys.coilProcess.bypassFactor! + sys.coilProcess.contactFactor!).toBeCloseTo(1, 6);
  });
});
