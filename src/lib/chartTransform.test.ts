import { describe, expect, it } from 'vitest';
import { createChartTransform, dbWToMollierXY, mollierXYToDbW } from './chartTransform';
import { solvePsychroState } from './psychrometrics';

describe('Mollier Coordinate Transform & Mathematical Protractor', () => {
  it('round-trips (DB, W) ↔ (X, Y) ↔ (xPx, yPx) accurately for both IP and SI', () => {
    const ipTransform = createChartTransform(1000, 700, 'IP', { zoom: 1.5, panX: -120, panY: 45 });
    const testPointsIP = [
      { db: 35, w: 0.002 },
      { db: 75, w: 0.00923 },
      { db: 95, w: 0.0132 },
      { db: 120, w: 0.025 },
    ];

    for (const pt of testPointsIP) {
      const xy = dbWToMollierXY(pt.db, pt.w, 'IP');
      const inv = mollierXYToDbW(xy.x, xy.y, 'IP');
      expect(inv.db).toBeCloseTo(pt.db, 8);
      expect(inv.w).toBeCloseTo(pt.w, 8);

      const px = ipTransform.dbWToPx(pt.db, pt.w);
      const back = ipTransform.pxToDbW(px.x, px.y);
      expect(back.db).toBeCloseTo(pt.db, 7);
      expect(back.w).toBeCloseTo(pt.w, 8);
    }

    const siTransform = createChartTransform(1000, 700, 'SI', { zoom: 1.2, panX: 30, panY: -20 });
    const testPointsSI = [
      { db: 5, w: 0.003 },
      { db: 25, w: 0.00988 },
      { db: 35, w: 0.021 },
      { db: 50, w: 0.028 },
    ];
    for (const pt of testPointsSI) {
      const px = siTransform.dbWToPx(pt.db, pt.w);
      const back = siTransform.pxToDbW(px.x, px.y);
      expect(back.db).toBeCloseTo(pt.db, 7);
      expect(back.w).toBeCloseTo(pt.w, 8);
    }
  });

  it('keeps constant-enthalpy lines strictly straight and parallel in Mollier space', () => {
    // Two different points on h = 30 Btu/lb IP and two points on h = 40 Btu/lb IP
    const a1 = solvePsychroState('DB_h', 65, 30, 'IP').state;
    const a2 = solvePsychroState('DB_h', 100, 30, 'IP').state;
    const b1 = solvePsychroState('DB_h', 80, 40, 'IP').state;
    const b2 = solvePsychroState('DB_h', 115, 40, 'IP').state;

    const pA1 = dbWToMollierXY(a1.db, a1.w, 'IP');
    const pA2 = dbWToMollierXY(a2.db, a2.w, 'IP');
    const pB1 = dbWToMollierXY(b1.db, b1.w, 'IP');
    const pB2 = dbWToMollierXY(b2.db, b2.w, 'IP');

    const slopeA = (pA2.y - pA1.y) / (pA2.x - pA1.x);
    const slopeB = (pB2.y - pB1.y) / (pB2.x - pB1.x);
    expect(slopeA).toBeCloseTo(slopeB, 8);
  });

  it('keeps protractor Δh/ΔW ray mathematically parallel to actual process line on canvas', () => {
    for (const unit of ['IP', 'SI'] as const) {
      const tf = createChartTransform(1120, 680, unit);
      const p1 =
        unit === 'IP'
          ? solvePsychroState('DB_RH', 75, 50, 'IP').state
          : solvePsychroState('DB_RH', 25, 50, 'SI').state;
      const p2 =
        unit === 'IP'
          ? solvePsychroState('DB_RH', 55, 85, 'IP').state
          : solvePsychroState('DB_RH', 14, 88, 'SI').state;

      const dhDw = (p2.h - p1.h) / (p2.w - p1.w);
      const protractorAngle = tf.angleForDhDw(dhDw);

      const px1 = tf.dbWToPx(p1.db, p1.w);
      const px2 = tf.dbWToPx(p2.db, p2.w);
      // Vector pointing in downward-W direction (p1 -> p2 since p2.w < p1.w -> dyPx > 0)
      const canvasAngle = Math.atan2(px2.y - px1.y, px2.x - px1.x);

      expect(protractorAngle).toBeCloseTo(canvasAngle, 6);
    }
  });
});
