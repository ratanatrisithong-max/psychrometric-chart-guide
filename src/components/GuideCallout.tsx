import React from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react';
import { Translations } from '../i18n/types';

interface GuideCalloutProps {
  t: Translations;
  step: number;
  isPlaying: boolean;
  darkChrome: boolean;
  onPrev: () => void;
  onNext: () => void;
  onSelectStep: (step: number) => void;
  onTogglePlay: () => void;
  onClose: () => void;
}

/**
 * Docked Step-by-Step Guide Bar placed cleanly OUTSIDE the chart canvas
 * so it never covers or obscures any part of the psychrometric chart.
 */
export const GuideCallout: React.FC<GuideCalloutProps> = ({
  t,
  step,
  isPlaying,
  darkChrome,
  onPrev,
  onNext,
  onSelectStep,
  onTogglePlay,
  onClose,
}) => {
  const stepInfo = t.guideUI.steps[step] ?? t.guideUI.steps[0];

  return (
    <div
      role="region"
      aria-label="Interactive Step-by-Step Guide"
      className={`shrink-0 border-t px-3 py-2.5 transition-colors sm:px-4 ${
        darkChrome
          ? 'border-emerald-800/70 bg-slate-900 text-slate-100'
          : 'border-emerald-200 bg-emerald-50/75 text-slate-900'
      }`}
    >
      {/* Row 1: Step Badge + Title + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-md bg-[#006B4E] px-2 py-0.5 font-mono-num text-[11px] font-bold text-white">
            {t.guideUI.stepLabel} {step} / 8
          </span>
          <h2 className="text-xs font-bold leading-snug sm:text-sm">{stepInfo.title}</h2>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {/* Progress dots (desktop) */}
          <div className="mr-1 hidden items-center gap-1 md:flex" role="tablist" aria-label="Guide Steps">
            {t.guideUI.steps.map((s) => (
              <button
                key={s.step}
                type="button"
                onClick={() => onSelectStep(s.step)}
                title={`${s.step}: ${s.shortTitle}`}
                className={`h-2 rounded-full transition-all ${
                  s.step === step
                    ? 'w-5 bg-[#006B4E]'
                    : s.step < step
                      ? 'w-2 bg-emerald-400'
                      : darkChrome
                        ? 'w-2 bg-slate-700 hover:bg-slate-500'
                        : 'w-2 bg-emerald-200 hover:bg-emerald-300'
                }`}
                aria-label={`Step ${s.step}`}
                aria-selected={s.step === step}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={onPrev}
            disabled={step <= 0}
            className={`inline-flex items-center gap-0.5 rounded-lg border px-2 py-1 text-xs font-medium transition-colors disabled:opacity-40 ${
              darkChrome
                ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                : 'border-emerald-200 bg-white text-slate-700 hover:bg-emerald-50'
            }`}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t.guideUI.prev}</span>
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-white transition-colors ${
              isPlaying ? 'bg-amber-600 hover:bg-amber-700' : 'bg-[#006B4E] hover:bg-[#00553E]'
            }`}
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{isPlaying ? t.guideUI.pause : t.guideUI.play}</span>
          </button>

          <button
            type="button"
            onClick={onNext}
            disabled={step >= 8}
            className={`inline-flex items-center gap-0.5 rounded-lg border px-2 py-1 text-xs font-medium transition-colors disabled:opacity-40 ${
              darkChrome
                ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                : 'border-emerald-200 bg-white text-slate-700 hover:bg-emerald-50'
            }`}
          >
            <span className="hidden sm:inline">{t.guideUI.next}</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onClose}
            title={t.guideUI.close}
            className={`rounded-lg p-1 transition-colors ${
              darkChrome
                ? 'text-slate-400 hover:bg-slate-800 hover:text-white'
                : 'text-slate-500 hover:bg-emerald-100 hover:text-slate-800'
            }`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Row 2: Concise Explanation & Action Hint */}
      <div className="mt-1.5 flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
        <p
          className={`text-xs leading-relaxed ${
            darkChrome ? 'text-slate-300' : 'text-slate-700'
          }`}
        >
          {stepInfo.summary}
        </p>
        <p
          className={`shrink-0 text-[11px] font-semibold ${
            darkChrome ? 'text-amber-300' : 'text-amber-800'
          }`}
        >
          ▸ {stepInfo.actionHint}
        </p>
      </div>
    </div>
  );
};
