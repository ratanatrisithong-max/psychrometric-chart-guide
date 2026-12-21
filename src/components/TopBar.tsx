import React from 'react';
import {
  Activity,
  BookMarked,
  BookOpen,
  Check,
  Download,
  Eraser,
  Maximize2,
  Minimize2,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Search,
  Share2,
  Snowflake,
  Sun,
  Table2,
  ThermometerSun,
} from 'lucide-react';
import { UnitSystem } from '../lib/psychrometrics';
import { Language, Translations } from '../i18n/types';

export type AppWorkspace = 'psychro' | 'cooling' | 'refrig' | 'tables';

interface TopBarProps {
  t: Translations;
  unit: UnitSystem;
  lang: Language;
  workspace: AppWorkspace;
  darkChrome: boolean;
  guideOpen: boolean;
  tableOpen: boolean;
  panelOpen: boolean;
  isFullscreen: boolean;
  copiedLink: boolean;
  onWorkspaceChange: (workspace: AppWorkspace) => void;
  onUnitChange: (unit: UnitSystem) => void;
  onLangChange: (lang: Language) => void;
  onToggleGuide: () => void;
  onToggleTable: () => void;
  onOpenFormulas: () => void;
  onNewProblem: () => void;
  onTogglePanel: () => void;
  onToggleFullscreen: () => void;
  onCopyShareLink: () => void;
  onExportPng: () => void;
  onToggleDarkChrome: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  t,
  unit,
  lang,
  workspace,
  darkChrome,
  guideOpen,
  tableOpen,
  panelOpen,
  isFullscreen,
  copiedLink,
  onWorkspaceChange,
  onUnitChange,
  onLangChange,
  onToggleGuide,
  onToggleTable,
  onOpenFormulas,
  onNewProblem,
  onTogglePanel,
  onToggleFullscreen,
  onCopyShareLink,
  onExportPng,
  onToggleDarkChrome,
}) => {
  const isTh = lang === 'th';
  const isPsychro = workspace === 'psychro';
  const iconBtnClass = darkChrome
    ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';

  return (
    <header
      className={`shrink-0 border-b px-3 py-2 transition-colors ${
        darkChrome
          ? 'border-slate-800 bg-slate-900 text-slate-100'
          : 'border-slate-200 bg-white text-slate-900'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Brand + Title */}
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#006B4E] text-white shadow-sm">
            <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" aria-hidden="true">
              <path d="M5 26H27V6" stroke="#A7F3D0" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M5 23C11 22 17 17 23 6" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
              <circle cx="17.5" cy="17" r="3" fill="#F97316" stroke="#FFFFFF" strokeWidth="1.2" />
            </svg>
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold leading-tight sm:text-base">
              {t.appTitle}
            </h1>
            <p
              className={`hidden truncate text-[11px] sm:block ${
                darkChrome ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              {t.appSubtitle}
            </p>
          </div>
        </div>

        {/* 3-Module Midterm Workspace Switcher */}
        <nav
          aria-label="Workspace"
          className={`inline-flex items-center rounded-xl p-0.5 text-xs font-semibold ${
            darkChrome ? 'bg-slate-800' : 'bg-slate-100'
          }`}
        >
          {(
            [
              {
                id: 'psychro',
                icon: Activity,
                label: isTh ? 'ไซโครฯ (2–3)' : 'Psychro (2–3)',
                short: isTh ? 'ไซโครฯ' : 'Psychro',
              },
              {
                id: 'cooling',
                icon: ThermometerSun,
                label: isTh ? 'ภาระความเย็น (4–5)' : 'Cooling Load (4–5)',
                short: isTh ? 'ภาระฯ' : 'Load',
              },
              {
                id: 'tables',
                icon: Search,
                label: isTh ? 'ตารางเปิดค่า' : 'Tables',
                short: isTh ? 'ตาราง' : 'Tables',
              },
              {
                id: 'refrig',
                icon: Snowflake,
                label: isTh ? 'ทำความเย็น/ACM (6)' : 'Refrig / ACM (6)',
                short: 'VCC/ACM',
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = workspace === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onWorkspaceChange(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition-all ${
                  active
                    ? 'bg-[#006B4E] text-white shadow-xs'
                    : darkChrome
                      ? 'text-slate-300 hover:text-white'
                      : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">{item.label}</span>
                <span className="sm:hidden">{item.short}</span>
              </button>
            );
          })}
        </nav>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* IP / SI Segmented Switch */}
          <div
            role="group"
            aria-label="Unit System"
            className={`inline-flex rounded-lg p-0.5 text-xs font-semibold ${
              darkChrome ? 'bg-slate-800' : 'bg-slate-100'
            }`}
          >
            {(['IP', 'SI'] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => onUnitChange(u)}
                className={`rounded-md px-2.5 py-1 transition-all ${
                  unit === u
                    ? 'bg-[#006B4E] text-white shadow-xs'
                    : darkChrome
                      ? 'text-slate-300 hover:text-white'
                      : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.units[u]}
              </button>
            ))}
          </div>

          {/* TH / EN Language Toggle */}
          <div
            role="group"
            aria-label="Language"
            className={`inline-flex rounded-lg p-0.5 text-xs font-semibold ${
              darkChrome ? 'bg-slate-800' : 'bg-slate-100'
            }`}
          >
            {(['th', 'en'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => onLangChange(l)}
                className={`rounded-md px-2 py-1 uppercase transition-all ${
                  lang === l
                    ? darkChrome
                      ? 'bg-slate-600 text-white'
                      : 'bg-white text-slate-900 shadow-xs'
                    : darkChrome
                      ? 'text-slate-400 hover:text-white'
                      : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {l}
              </button>
            ))}
          </div>

          {/* Exam Utility: States Comparison Table (Psychro only) */}
          {isPsychro && (
            <button
              type="button"
              onClick={onToggleTable}
              title={t.toolbar.statesTable}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors ${
                tableOpen
                  ? 'border-[#006B4E] bg-[#006B4E] text-white'
                  : iconBtnClass
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">{t.toolbar.statesTable}</span>
            </button>
          )}

          {/* Exam Utility: Live Formula Cheat Sheet + Unit Converter (All Workspaces) */}
          <button
            type="button"
            onClick={onOpenFormulas}
            title={t.toolbar.formulas}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors ${iconBtnClass}`}
          >
            <BookMarked className="h-3.5 w-3.5 text-[#006B4E] dark:text-emerald-400" />
            <span className="hidden md:inline">{t.toolbar.formulas}</span>
          </button>

          {/* Exam Utility: Clear / New Problem (Psychro only) */}
          {isPsychro && (
            <button
              type="button"
              onClick={onNewProblem}
              title={t.toolbar.newProblem}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors ${iconBtnClass}`}
            >
              <Eraser className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">{t.toolbar.newProblem}</span>
            </button>
          )}

          {/* Guide Steps 0-8 Trigger (Psychro only) */}
          {isPsychro && (
            <button
              type="button"
              onClick={onToggleGuide}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                guideOpen
                  ? 'bg-amber-500 text-white shadow-xs hover:bg-amber-600'
                  : 'bg-emerald-50 text-[#006B4E] hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{t.toolbar.guide}</span>
              <span className="md:hidden">0–8</span>
            </button>
          )}

          {/* Copy Share Link (Psychro only) */}
          {isPsychro && (
            <button
              type="button"
              onClick={onCopyShareLink}
              title={t.toolbar.share}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors ${
                copiedLink ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : iconBtnClass
              }`}
            >
              {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
              <span className="hidden 2xl:inline">
                {copiedLink ? t.toolbar.copied : t.toolbar.share}
              </span>
            </button>
          )}

          {/* Export PNG (Psychro only) */}
          {isPsychro && (
            <button
              type="button"
              onClick={onExportPng}
              title={t.toolbar.exportPng}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors ${iconBtnClass}`}
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden 2xl:inline">{t.toolbar.exportPng}</span>
            </button>
          )}

          {/* Desktop Hide Panel Toggle (Psychro only) */}
          {isPsychro && (
            <button
              type="button"
              onClick={onTogglePanel}
              title={panelOpen ? t.toolbar.hidePanel : t.toolbar.showPanel}
              className={`hidden items-center rounded-lg border p-1.5 text-xs transition-colors lg:inline-flex ${iconBtnClass}`}
            >
              {panelOpen ? (
                <PanelRightClose className="h-3.5 w-3.5" />
              ) : (
                <PanelRightOpen className="h-3.5 w-3.5" />
              )}
            </button>
          )}

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? t.toolbar.exitFullscreen : t.toolbar.fullscreen}
            className={`hidden items-center rounded-lg border p-1.5 text-xs transition-colors sm:inline-flex ${iconBtnClass}`}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>

          {/* Light / Dark UI Chrome Toggle */}
          <button
            type="button"
            onClick={onToggleDarkChrome}
            title={darkChrome ? t.toolbar.lightChrome : t.toolbar.darkChrome}
            className={`inline-flex items-center rounded-lg border p-1.5 text-xs transition-colors ${
              darkChrome
                ? 'border-slate-700 bg-slate-800 text-amber-300 hover:bg-slate-700'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {darkChrome ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </header>
  );
};
