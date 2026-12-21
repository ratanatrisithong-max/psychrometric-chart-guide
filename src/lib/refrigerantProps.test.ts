import { describe, expect, it } from 'vitest';
import {
  solveRefrigerantFromPH,
  solveVccFromTemperatures,
} from './refrigerantProps';

describe('Refrigerant P-h Thermodynamic Engine (R-134a, R-22, R-410A)', () => {
  it('R-134a IP matches ASHRAE chart reference points (-40°F to 100°F)', () => {
    const cyc = solveVccFromTemperatures('R134a', 0, 100, 1.0, 'IP');
    // At 0°F: P_sat ≈ 21.2 psia, h_g ≈ 102.9 Btu/lb
    expect(cyc.pEvap).toBeCloseTo(21.2, 0);
    expect(cyc.s1.h).toBeGreaterThan(100);
    expect(cyc.s1.h).toBeLessThan(106);

    // At 100°F: P_sat ≈ 138.8 psia, h_f ≈ 44.5-45.5 Btu/lb
    expect(cyc.pCond).toBeCloseTo(138.8, -1);
    expect(cyc.s3.h).toBeGreaterThan(43);
    expect(cyc.s3.h).toBeLessThan(47);

    // State 4 inside two-phase dome with realistic flash vapor quality (~33–39%)
    expect(cyc.s4.phase).toBe('two_phase');
    expect(cyc.s4.quality).not.toBeNull();
    expect(cyc.s4.quality!).toBeGreaterThan(0.28);
    expect(cyc.s4.quality!).toBeLessThan(0.45);
  });

  it('R-134a SI matches IIR reference (0°C: h_f = 200, h_g ≈ 398.6 kJ/kg)', () => {
    const cyc = solveVccFromTemperatures('R134a', 0, 40, 1.0, 'SI');
    expect(cyc.pEvap).toBeCloseTo(292.8, 0);
    expect(cyc.hfEvap).toBeCloseTo(200.0, 1);
    expect(cyc.hgEvap).toBeCloseTo(398.6, 0);
    expect(cyc.pCond).toBeCloseTo(1016.6, 0);
    expect(cyc.s3.h).toBeCloseTo(256.4, 0);
    expect(cyc.s2s.h).toBeGreaterThan(420);
    expect(cyc.s2s.h).toBeLessThan(435);
  });

  it('R-22 IP matches Ch.6 Slide 30–32 Worked Example (-20°F Evap, 100°F Cond)', () => {
    const cyc = solveVccFromTemperatures('R22', -20, 100, 1.0, 'IP');
    // Slide 30–32: h1 ≈ 102.5, h3 ≈ 39.5, h2s ≈ 126.0 Btu/lb, rho1 ≈ 0.48 lb/ft³
    expect(cyc.s1.h).toBeCloseTo(102.5, 0);
    expect(cyc.s3.h).toBeCloseTo(39.5, 0);
    expect(cyc.s2s.h).toBeGreaterThan(123);
    expect(cyc.s2s.h).toBeLessThan(129);
    expect(cyc.s1.rho).toBeCloseTo(0.48, 1);
  });

  it('solveRefrigerantFromPH distinguishes subcooled, two-phase, superheated & supercritical', () => {
    const sub = solveRefrigerantFromPH('R134a', 200, 20, 'IP');
    expect(sub.phase).toBe('subcooled');
    expect(sub.quality).toBeNull();

    const wet = solveRefrigerantFromPH('R134a', 50, 70, 'IP');
    expect(wet.phase).toBe('two_phase');
    expect(wet.quality).toBeGreaterThan(0.4);
    expect(wet.quality).toBeLessThan(0.7);

    const sup = solveRefrigerantFromPH('R134a', 50, 140, 'IP');
    expect(sup.phase).toBe('superheated');
    expect(sup.t).toBeGreaterThan(100);

    const sc = solveRefrigerantFromPH('R134a', 800, 130, 'IP');
    expect(sc.phase).toBe('supercritical');
  });
});
