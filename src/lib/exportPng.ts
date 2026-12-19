/**
 * High-Resolution PNG Export for the Psychrometric Chart + Pinned Points + Process + Active Guide
 */

import { createChartTransform } from './chartTransform';
import {
  ChartLayerToggles,
  ProcessOverlayData,
  renderBaseChart,
  renderDynamicOverlays,
} from './chartRenderer';
import { GuideRenderContext, renderGuideOverlay } from './guideRenderer';
import { PropKey, PsychroState, UnitSystem } from './psychrometrics';
import { PinnedPoint } from './urlState';
import { Language } from '../i18n/types';

export interface ExportPngOptions {
  unit: UnitSystem;
  pressureKpa: number;
  layers: ChartLayerToggles;
  activeState: PsychroState;
  activeKeys: [PropKey, PropKey];
  pinnedPoints: PinnedPoint[];
  processOverlay: ProcessOverlayData | null;
  guideStep: number | null;
  secondGuideState: PsychroState | null;
  lang: Language;
}

export function exportChartAsPng(opts: ExportPngOptions): void {
  const width = 1600;
  const height = 1040;
  const scale = 2; // 3200 x 2080 razor-sharp export

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(scale, scale);

  const tf = createChartTransform(
    width,
    height,
    opts.unit,
    { zoom: 1, panX: 0, panY: 0 },
    opts.layers.secondaryW
  );

  renderBaseChart(ctx, tf, opts.pressureKpa, opts.layers);
  renderDynamicOverlays(
    ctx,
    tf,
    opts.activeState,
    opts.pinnedPoints,
    null,
    opts.processOverlay,
    opts.layers
  );

  if (opts.guideStep !== null) {
    const gctx: GuideRenderContext = {
      step: opts.guideStep,
      elapsedMs: 2000,
      nowMs: 0,
      activeKeys: opts.activeKeys,
      activeState: opts.activeState,
      secondState: opts.secondGuideState,
      lang: opts.lang,
      showSecondaryW: opts.layers.secondaryW,
    };
    renderGuideOverlay(ctx, tf, gctx);
  }

  // Subtle educational footer stamp at bottom-left
  ctx.save();
  ctx.font = '500 11px "Inter", system-ui, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText(
    `Interactive Psychrometric Chart Guide (${opts.unit}) • Independently computed via Hyland-Wexler moist-air equations`,
    18,
    height - 8
  );
  ctx.restore();

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  link.download = `psychrometric-chart-${opts.unit.toLowerCase()}-${stamp}.png`;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
