import React, { useEffect, useRef, useState } from 'react';
import {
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
  Share2,
  Sun,
  Table2,
  Type,
} from 'lucide-react';
import { UnitSystem } from '../lib/psychrometrics';
import { Language, Translations } from '../i18n/types';

export type AppWorkspace = 'psychro' | 'cooling' | 'refrig' | 'tables';
export type FontPreset = 'ibm' | 'anuphan' | 'sarabun' | 'prompt' | 'kanit';

export const FONT_PRESETS: Array<{
  id: FontPreset;
  nameTh: string;
  nameEn: string;
  descTh: string;
  descEn: string;
  sansFamily: string;
  monoFamily: string;
}> = [
  {
    id: 'anuphan',
    nameTh: 'Anuphan (อนุพันธ์)',
    nameEn: 'Anuphan + IBM Plex Mono',
    descTh: 'เรียบหรู มินิมอล สวยแพง อ่านง่าย',
    descEn: 'Clean modern editorial (Cadson Demak)',
    sansFamily: "'Anuphan', sans-serif",
    monoFamily: "'IBM Plex Mono', monospace",
  },
  {
    id: 'sarabun',
    nameTh: 'Sarabun (สารบรรณ)',
    nameEn: 'Sarabun + JetBrains Mono',
    descTh: 'ฟอนต์มีหัวแบบไทย/ตำราเรียน สบายตา',
    descEn: 'Classic Thai looped textbook serif-feel',
    sansFamily: "'Sarabun', sans-serif",
    monoFamily: "'JetBrains Mono', monospace",
  },
  {
    id: 'ibm',
    nameTh: 'IBM Plex Sans Thai',
    nameEn: 'IBM Plex Sans Thai + Mono',
    descTh: 'สไตล์สตูดิโอวิศวกรรม เส้นคมชัด',
    descEn: 'Technical drafting studio standard',
    sansFamily: "'IBM Plex Sans Thai', 'IBM Plex Sans', sans-serif",
    monoFamily: "'IBM Plex Mono', monospace",
  },
  {
    id: 'prompt',
    nameTh: 'Prompt (พร้อม)',
    nameEn: 'Prompt + JetBrains Mono',
    descTh: 'ไร้หัวเรขาคณิต โปร่ง ทันสมัย',
    descEn: 'Geometric loopless Thai sans',
    sansFamily: "'Prompt', sans-serif",
    monoFamily: "'JetBrains Mono', monospace",
  },
  {
    id: 'kanit',
    nameTh: 'Kanit (คณิต)',
    nameEn: 'Kanit + JetBrains Mono',
    descTh: 'กระชับ เท่ สไตล์การบิน/วิศวกรรม',
    descEn: 'Compact aerospace & instrument feel',
    sansFamily: "'Kanit', sans-serif",
    monoFamily: "'JetBrains Mono', monospace",
  },
];

interface TopBarProps {
  t: Translations;
  unit: UnitSystem;
  lang: Language;
  workspace: AppWorkspace;
  fontPreset: FontPreset;
  darkChrome: boolean;
  guideOpen: boolean;
  tableOpen: boolean;
  panelOpen: boolean;
  isFullscreen: boolean;
  copiedLink: boolean;
  onWorkspaceChange: (workspace: AppWorkspace) => void;
  onFontPresetChange: (preset: FontPreset) => void;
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
  fontPreset,
  darkChrome,
  guideOpen,
  tableOpen,
  panelOpen,
  isFullscreen,
  copiedLink,
  onWorkspaceChange,
  onFontPresetChange,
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
  const [fontMenuOpen, setFontMenuOpen] = useState(false);
  const fontMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!fontMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (fontMenuRef.current && !fontMenuRef.current.contains(e.target as Node)) {
        setFontMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFontMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [fontMenuOpen]);

  const ghostBtn = darkChrome
    ? 'text-[#b6beb9] hover:bg-[#222925] hover:text-[#f0eee9]'
    : 'text-[#57524b] hover:bg-[#efeae0] hover:text-[#1c1917]';

  const activePill = darkChrome
    ? 'bg-[#2e9e79] text-[#0c1411] font-semibold'
    : 'bg-[#0f4c3a] text-[#fcfbf8] font-semibold';

  const navItems: Array<{ id: AppWorkspace; num: string; label: string; short: string }> = [
    { id: 'psychro', num: '01', label: isTh ? 'ไซโครเมตริก' : 'Psychrometrics', short: isTh ? 'ไซโครฯ' : 'Chart' },
    { id: 'cooling', num: '02', label: isTh ? 'ภาระความเย็น' : 'Cooling Load', short: isTh ? 'ภาระฯ' : 'Load' },
    { id: 'tables', num: '03', label: isTh ? 'ตารางเปิดค่า' : 'Data Tables', short: isTh ? 'ตาราง' : 'Tables' },
    { id: 'refrig', num: '04', label: isTh ? 'ทำความเย็น / ACM' : 'Refrig & ACM', short: 'ACM' },
  ];

  return (
    <header
      className={`shrink-0 border-b px-3.5 transition-colors ${
        darkChrome
          ? 'border-[#262e2a] bg-[#161a18] text-[#f0eee9]'
          : 'border-[#e3ded2] bg-[#fcfbf8] text-[#1c1917]'
      }`}
    >
      <div className="flex min-h-[52px] flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-1.5">
        {/* Brand Identity — Minimal Architectural Mark */}
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
              darkChrome
                ? 'border-[#2e9e79]/40 bg-[#0f4c3a]/40 text-[#5eead4]'
                : 'border-[#0f4c3a]/20 bg-[#0f4c3a] text-[#fcfbf8]'
            }`}
          >
            <svg viewBox="0 0 32 32" className="h-4.5 w-4.5" fill="none" aria-hidden="true">
              <path d="M5 25H26V6" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M5 22C11.5 21 17 16.5 23 6.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              <circle cx="17.5" cy="16.5" r="2.8" fill="#E07A3C" stroke="#FCFBF8" strokeWidth="1.1" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-[14px] font-bold tracking-tight sm:text-[15px]">
                {t.appTitle}
              </h1>
              <span
                className={`hidden rounded px-1.5 py-0.5 font-mono-num text-[9.5px] font-semibold tracking-wider uppercase 2xl:inline-block ${
                  darkChrome
                    ? 'bg-[#222925] text-[#8da89c]'
                    : 'bg-[#f1ede4] text-[#5e5952]'
                }`}
              >
                HVAC LAB
              </span>
            </div>
            <p
              className={`hidden truncate text-[10.5px] sm:block ${
                darkChrome ? 'text-[#8d9691]' : 'text-[#6b655c]'
              }`}
            >
              {t.appSubtitle}
            </p>
          </div>
        </div>

        {/* Architectural Underline Workspace Navigation */}
        <nav aria-label="Workspace" className="flex items-center gap-1 sm:gap-1.5">
          {navItems.map((item) => {
            const active = workspace === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onWorkspaceChange(item.id)}
                className={`relative flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? darkChrome
                      ? 'bg-[#212b26] text-[#6ee7b7]'
                      : 'bg-[#edf4f0] text-[#0f4c3a]'
                    : darkChrome
                      ? 'text-[#9ca39f] hover:bg-[#1e2421] hover:text-[#f0eee9]'
                      : 'text-[#5e5952] hover:bg-[#f2eee6] hover:text-[#1c1917]'
                }`}
              >
                <span
                  className={`font-mono-num text-[10px] ${
                    active
                      ? darkChrome
                        ? 'text-[#34d399]'
                        : 'text-[#c2591a]'
                      : 'opacity-45'
                  }`}
                >
                  {item.num}
                </span>
                <span className="hidden sm:inline">{item.label}</span>
                <span className="sm:hidden">{item.short}</span>
                {active && (
                  <span
                    className={`absolute right-2.5 bottom-0 left-2.5 h-[2px] rounded-full ${
                      darkChrome ? 'bg-[#34d399]' : 'bg-[#0f4c3a]'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Controls — Clean Grouped Strip */}
        <div className="flex flex-wrap items-center gap-1">
          {/* IP / SI Unit Switch */}
          <div
            role="group"
            aria-label="Unit System"
            className={`inline-flex rounded-lg border p-0.5 text-[11px] font-semibold ${
              darkChrome
                ? 'border-[#28302c] bg-[#101312]'
                : 'border-[#e3ded2] bg-[#f4f1ea]'
            }`}
          >
            {(['IP', 'SI'] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => onUnitChange(u)}
                className={`rounded-md px-2 py-0.5 font-mono-num transition-all ${
                  unit === u
                    ? activePill
                    : darkChrome
                      ? 'text-[#9ca39f] hover:text-[#f0eee9]'
                      : 'text-[#5e5952] hover:text-[#1c1917]'
                }`}
              >
                {u}
              </button>
            ))}
          </div>

          {/* TH / EN Switch */}
          <div
            role="group"
            aria-label="Language"
            className={`inline-flex rounded-lg border p-0.5 text-[11px] font-semibold ${
              darkChrome
                ? 'border-[#28302c] bg-[#101312]'
                : 'border-[#e3ded2] bg-[#f4f1ea]'
            }`}
          >
            {(['th', 'en'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => onLangChange(l)}
                className={`rounded-md px-1.5 py-0.5 font-mono-num uppercase transition-all ${
                  lang === l
                    ? darkChrome
                      ? 'bg-[#28312d] text-[#f0eee9]'
                      : 'bg-[#fcfbf8] text-[#1c1917] shadow-2xs'
                    : darkChrome
                      ? 'text-[#8d9691] hover:text-[#f0eee9]'
                      : 'text-[#6b655c] hover:text-[#1c1917]'
                }`}
              >
                {l}
              </button>
            ))}
          </div>

          <span
            className={`mx-0.5 hidden h-4 w-px sm:inline-block ${
              darkChrome ? 'bg-[#28302c]' : 'bg-[#e3ded2]'
            }`}
          />

          {/* Formulas & Unit Converter (All Workspaces) */}
          <button
            type="button"
            onClick={onOpenFormulas}
            title={t.toolbar.formulas}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
              darkChrome
                ? 'border-[#2e3934] bg-[#1d2421] text-[#d5ded9] hover:border-[#3c4d45] hover:text-white'
                : 'border-[#ddd7c8] bg-[#f7f4ed] text-[#1c1917] hover:border-[#c9c1af] hover:bg-[#efeae0]'
            }`}
          >
            <BookMarked className="h-3.5 w-3.5 text-[#c2591a] dark:text-[#e58344]" />
            <span className="hidden md:inline">{t.toolbar.formulas}</span>
          </button>

          {/* Psychro-Specific Tools */}
          {isPsychro && (
            <>
              <button
                type="button"
                onClick={onToggleGuide}
                title={t.toolbar.guide}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition-colors ${
                  guideOpen
                    ? 'bg-[#c2591a] text-white'
                    : darkChrome
                      ? 'bg-[#1d2b25] text-[#6ee7b7] hover:bg-[#24362e]'
                      : 'bg-[#edf4f0] text-[#0f4c3a] hover:bg-[#dfece5]'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span className="hidden 2xl:inline">{t.toolbar.guide}</span>
                <span className="font-mono-num 2xl:hidden">0–8</span>
              </button>

              <button
                type="button"
                onClick={onToggleTable}
                title={t.toolbar.statesTable}
                className={`inline-flex items-center gap-1 rounded-lg p-1.5 text-xs font-medium transition-colors ${
                  tableOpen ? activePill : ghostBtn
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={onNewProblem}
                title={t.toolbar.newProblem}
                className={`inline-flex items-center rounded-lg p-1.5 text-xs transition-colors ${ghostBtn}`}
              >
                <Eraser className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={onCopyShareLink}
                title={t.toolbar.share}
                className={`inline-flex items-center rounded-lg p-1.5 text-xs transition-colors ${
                  copiedLink ? 'bg-[#edf4f0] text-[#0f4c3a]' : ghostBtn
                }`}
              >
                {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
              </button>

              <button
                type="button"
                onClick={onExportPng}
                title={t.toolbar.exportPng}
                className={`inline-flex items-center rounded-lg p-1.5 text-xs transition-colors ${ghostBtn}`}
              >
                <Download className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={onTogglePanel}
                title={panelOpen ? t.toolbar.hidePanel : t.toolbar.showPanel}
                className={`hidden items-center rounded-lg p-1.5 text-xs transition-colors lg:inline-flex ${ghostBtn}`}
              >
                {panelOpen ? (
                  <PanelRightClose className="h-3.5 w-3.5" />
                ) : (
                  <PanelRightOpen className="h-3.5 w-3.5" />
                )}
              </button>
            </>
          )}

          {/* Live Font Picker Popover */}
          <div ref={fontMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setFontMenuOpen((o) => !o)}
              title={isTh ? 'เลือกแบบอักษร (5 ฟอนต์)' : 'Choose Font (5 presets)'}
              aria-expanded={fontMenuOpen}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition-colors ${
                fontMenuOpen ? activePill : ghostBtn
              }`}
            >
              <Type className="h-3.5 w-3.5" />
              <span className="hidden 2xl:inline">{isTh ? 'ฟอนต์' : 'Font'}</span>
            </button>

            {fontMenuOpen && (
              <div
                className={`studio-card absolute right-0 z-50 mt-2 w-72 rounded-xl p-2 shadow-xl ${
                  darkChrome ? 'bg-[#171b19] text-[#f0eee9]' : 'bg-[#fcfbf8] text-[#1c1917]'
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between border-b border-[#e3ded2] px-2 pb-1.5 dark:border-[#28302c]">
                  <span className="font-mono-num text-[10px] font-bold tracking-wider uppercase opacity-70">
                    {isTh ? 'เลือกแบบอักษร (บันทึกอัตโนมัติ)' : 'Font Preset (Auto-Saved)'}
                  </span>
                </div>
                <div className="space-y-1">
                  {FONT_PRESETS.map((fp) => {
                    const active = fontPreset === fp.id;
                    return (
                      <button
                        key={fp.id}
                        type="button"
                        onClick={() => {
                          onFontPresetChange(fp.id);
                          setFontMenuOpen(false);
                        }}
                        className={`flex w-full items-start justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                          active
                            ? darkChrome
                              ? 'border-[#2e9e79] bg-[#1c2a24]'
                              : 'border-[#0f4c3a] bg-[#edf4f0]'
                            : darkChrome
                              ? 'border-transparent hover:bg-[#1f2623]'
                              : 'border-transparent hover:bg-[#f4f1ea]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div
                            style={{ fontFamily: fp.sansFamily }}
                            className="text-[13px] font-bold leading-snug"
                          >
                            {isTh ? fp.nameTh : fp.nameEn}
                          </div>
                          <div
                            style={{ fontFamily: fp.sansFamily }}
                            className="mt-0.5 text-[11px] opacity-70"
                          >
                            {isTh ? fp.descTh : fp.descEn}
                          </div>
                          <div className="mt-1 flex items-center gap-2 text-[10.5px] opacity-80">
                            <span style={{ fontFamily: fp.sansFamily }}>
                              {isTh ? 'ภาระความเย็น' : 'Cooling Load'}
                            </span>
                            <span
                              style={{ fontFamily: fp.monoFamily }}
                              className="font-semibold text-[#0f4c3a] dark:text-[#6ee7b7]"
                            >
                              25.0°C · 1,454 W
                            </span>
                          </div>
                        </div>
                        {active && (
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0f4c3a] dark:text-[#6ee7b7]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Fullscreen & Theme */}
          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? t.toolbar.exitFullscreen : t.toolbar.fullscreen}
            className={`hidden items-center rounded-lg p-1.5 text-xs transition-colors sm:inline-flex ${ghostBtn}`}
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={onToggleDarkChrome}
            title={darkChrome ? t.toolbar.lightChrome : t.toolbar.darkChrome}
            className={`inline-flex items-center rounded-lg p-1.5 text-xs transition-colors ${
              darkChrome
                ? 'text-[#f0c674] hover:bg-[#222925]'
                : ghostBtn
            }`}
          >
            {darkChrome ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </header>
  );
};
