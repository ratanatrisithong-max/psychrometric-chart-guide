import React, { useState } from 'react';
import { Check, Copy, Table2, X } from 'lucide-react';
import { PsychroState, UnitSystem } from '../lib/psychrometrics';
import { PinnedPoint } from '../lib/urlState';
import { Language, Translations } from '../i18n/types';

export interface SummaryRow {
  id: string;
  label: string;
  color: string;
  state: PsychroState;
  badge?: string;
}

interface StatesSummaryTableProps {
  t: Translations;
  lang: Language;
  unit: UnitSystem;
  darkChrome: boolean;
  activeState: PsychroState;
  pinnedPoints: PinnedPoint[];
  derivedMarkers?: Array<{ label: string; color: string; state: PsychroState }>;
  onFocusState: (state: PsychroState) => void;
  onClose: () => void;
}

/**
 * Exam-Friendly Side-by-Side State Properties Summary Table
 * Shows Point P, all Pinned Points (R, S, OA...), Mixed M, and ADP in one glance
 * with 1-click Copy as Tab-Separated Table.
 */
export const StatesSummaryTable: React.FC<StatesSummaryTableProps> = ({
  t,
  lang,
  unit,
  darkChrome,
  activeState,
  pinnedPoints,
  derivedMarkers = [],
  onFocusState,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  const rows: SummaryRow[] = [
    {
      id: '__active__',
      label: 'P',
      color: '#EA580C',
      state: activeState,
      badge: lang === 'th' ? 'ปัจจุบัน' : 'Active',
    },
    ...pinnedPoints.map((pt) => ({
      id: pt.id,
      label: pt.label,
      color: pt.color,
      state: pt.state,
    })),
    ...derivedMarkers.map((m, idx) => ({
      id: `derived-${m.label}-${idx}`,
      label: m.label,
      color: m.color,
      state: m.state,
      badge: lang === 'th' ? 'คำนวณ' : 'Calc',
    })),
  ];

  const unitT = t.units.db[unit];
  const unitW = t.units.w[unit];
  const unitWSec = t.units.wSecondary[unit];
  const unitH = t.units.h[unit];
  const unitV = t.units.v[unit];

  const handleCopyTsv = async () => {
    const header = [
      'Point',
      `DB (${unitT})`,
      `WB (${unitT})`,
      'RH (%)',
      `W (${unitW})`,
      `W (${unitWSec})`,
      `DP (${unitT})`,
      `h (${unitH})`,
      `v (${unitV})`,
    ].join('\t');
    const lines = rows.map((r) =>
      [
        r.label,
        r.state.db.toFixed(2),
        r.state.wb.toFixed(2),
        r.state.rh.toFixed(1),
        r.state.w.toFixed(5),
        r.state.wDisplay.toFixed(2),
        r.state.dp.toFixed(2),
        r.state.h.toFixed(2),
        r.state.v.toFixed(unit === 'IP' ? 3 : 4),
      ].join('\t')
    );
    try {
      await navigator.clipboard.writeText([header, ...lines].join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className={`shrink-0 border-t transition-colors ${
        darkChrome
          ? 'border-slate-800 bg-slate-900 text-slate-100'
          : 'border-slate-200 bg-white text-slate-900'
      }`}
    >
      <div
        className={`flex items-center justify-between border-b px-3 py-1.5 ${
          darkChrome ? 'border-slate-800 bg-slate-950/60' : 'border-slate-100 bg-slate-50'
        }`}
      >
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#006B4E] dark:text-emerald-400">
          <Table2 className="h-3.5 w-3.5" />
          <span>
            {t.toolbar.statesTable} ({rows.length})
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopyTsv}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
              copied
                ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                : darkChrome
                  ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? t.toolbar.copiedShort : t.toolbar.copyValues}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-0.5 opacity-65 hover:opacity-100"
            aria-label="Close states table"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="max-h-40 overflow-auto">
        <table className="w-full border-collapse text-left font-mono-num text-[11px]">
          <thead
            className={`sticky top-0 text-[10px] font-semibold uppercase ${
              darkChrome ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'
            }`}
          >
            <tr>
              <th className="px-2.5 py-1.5 font-sans">Point</th>
              <th className="px-2 py-1.5 text-right">DB ({unitT})</th>
              <th className="px-2 py-1.5 text-right">WB ({unitT})</th>
              <th className="px-2 py-1.5 text-right">RH (%)</th>
              <th className="px-2 py-1.5 text-right">W ({unitW})</th>
              <th className="px-2 py-1.5 text-right">{unitWSec}</th>
              <th className="px-2 py-1.5 text-right">DP ({unitT})</th>
              <th className="px-2 py-1.5 text-right">h ({unitH})</th>
              <th className="px-2.5 py-1.5 text-right">v ({unitV})</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800">
            {rows.map((r) => (
              <tr
                key={r.id}
                onClick={() => onFocusState(r.state)}
                className={`cursor-pointer transition-colors ${
                  darkChrome ? 'hover:bg-slate-800/70' : 'hover:bg-emerald-50/70'
                }`}
              >
                <td className="px-2.5 py-1.5 font-sans font-bold">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: r.color }}
                    />
                    <span>{r.label}</span>
                    {r.badge && (
                      <span className="rounded bg-slate-200/80 px-1 py-0.2 text-[9px] font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                        {r.badge}
                      </span>
                    )}
                  </span>
                </td>
                <td className="px-2 py-1.5 text-right font-semibold">{r.state.db.toFixed(1)}</td>
                <td className="px-2 py-1.5 text-right">{r.state.wb.toFixed(1)}</td>
                <td className="px-2 py-1.5 text-right">{r.state.rh.toFixed(1)}</td>
                <td className="px-2 py-1.5 text-right">{r.state.w.toFixed(5)}</td>
                <td className="px-2 py-1.5 text-right">{r.state.wDisplay.toFixed(1)}</td>
                <td className="px-2 py-1.5 text-right">{r.state.dp.toFixed(1)}</td>
                <td className="px-2 py-1.5 text-right font-semibold text-[#006B4E] dark:text-emerald-400">
                  {r.state.h.toFixed(2)}
                </td>
                <td className="px-2.5 py-1.5 text-right">
                  {r.state.v.toFixed(unit === 'IP' ? 2 : 3)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
