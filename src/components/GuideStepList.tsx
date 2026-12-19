import React from 'react';
import { BookOpen, Pause, Play } from 'lucide-react';
import { Translations } from '../i18n/types';

interface GuideStepListProps {
  t: Translations;
  activeStep: number | null;
  isPlaying: boolean;
  darkChrome: boolean;
  onSelectStep: (step: number) => void;
  onTogglePlay: () => void;
  onCloseGuide: () => void;
}

export const GuideStepList: React.FC<GuideStepListProps> = ({
  t,
  activeStep,
  isPlaying,
  darkChrome,
  onSelectStep,
  onTogglePlay,
  onCloseGuide,
}) => {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-[#006B4E]" />
          <h3 className="text-xs font-bold uppercase tracking-wide">{t.toolbar.guide}</h3>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex items-center gap-1 rounded-lg bg-[#006B4E] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#00553E]"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {isPlaying ? t.guideUI.pause : t.guideUI.play}
          </button>
          {activeStep !== null && (
            <button
              type="button"
              onClick={onCloseGuide}
              className={`rounded-lg border px-2 py-1 text-xs ${
                darkChrome
                  ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.guideUI.close}
            </button>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        {t.guideUI.steps.map((s) => {
          const isActive = activeStep === s.step;
          return (
            <button
              key={s.step}
              type="button"
              onClick={() => onSelectStep(s.step)}
              className={`w-full rounded-xl border p-2.5 text-left transition-all ${
                isActive
                  ? 'border-[#006B4E] bg-emerald-50/90 text-slate-900 shadow-xs dark:bg-emerald-950/50 dark:text-emerald-50'
                  : darkChrome
                    ? 'border-slate-800 bg-slate-800/50 text-slate-200 hover:border-slate-700'
                    : 'border-slate-200 bg-white text-slate-800 hover:border-emerald-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono-num text-[11px] font-bold ${
                    isActive
                      ? 'bg-[#006B4E] text-white'
                      : darkChrome
                        ? 'bg-slate-700 text-slate-300'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {s.step}
                </span>
                <span className="text-xs font-semibold">{s.shortTitle}</span>
              </div>
              {isActive && (
                <p
                  className={`mt-1.5 pl-7 text-[11px] leading-relaxed ${
                    darkChrome ? 'text-emerald-100/90' : 'text-slate-600'
                  }`}
                >
                  {s.summary}
                </p>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
