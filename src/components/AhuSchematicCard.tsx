import React, { useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import { PsychroState, UnitSystem } from '../lib/psychrometrics';
import { TwoPointProcessMetrics } from '../lib/processes';
import { Language } from '../i18n/types';

export interface AhuSchematicProps {
  lang: Language;
  unit: UnitSystem;
  darkChrome: boolean;
  room: PsychroState;
  supply: PsychroState;
  outdoor?: PsychroState | null;
  mixed?: PsychroState | null;
  coilLeaving?: PsychroState | null;
  totalFlow: number;
  oaFlow: number;
  roomProcess: TwoPointProcessMetrics;
  coilProcess: TwoPointProcessMetrics;
  reheatProcess?: TwoPointProcessMetrics | null;
}

function fmtPowerShort(val: number, unit: UnitSystem): string {
  const abs = Math.abs(val);
  if (unit === 'IP') {
    return abs >= 10000 ? `${(abs / 1000).toFixed(1)}k Btu/h` : `${Math.round(abs).toLocaleString()} Btu/h`;
  }
  return `${abs.toFixed(2)} kW`;
}

/**
 * Interactive AHU Apparatus Arrangement Schematic (Drafting Studio SVG)
 * Matches Ch.2-3 Review Question 3 ("Sketch the apparatus arrangement and show conditions at all locations")
 * and supports optional Reheat Coil (M -> C -> S -> R).
 */
export const AhuSchematicCard: React.FC<AhuSchematicProps> = ({
  lang,
  unit,
  darkChrome,
  room,
  supply,
  outdoor = null,
  mixed = null,
  coilLeaving = null,
  totalFlow,
  oaFlow,
  roomProcess,
  coilProcess,
  reheatProcess = null,
}) => {
  const [expanded, setExpanded] = useState(false);
  const isTh = lang === 'th';
  const unitT = unit === 'IP' ? '°F' : '°C';
  const flowUnit = unit === 'IP' ? 'CFM' : 'L/s';
  const moistUnit = unit === 'IP' ? 'lb/h' : 'kg/h';
  const raFlow = Math.max(0, totalFlow - oaFlow);
  const hasOa = Boolean(outdoor && mixed && oaFlow > 0);
  const hasReheat = Boolean(coilLeaving && reheatProcess);

  const ink = darkChrome ? '#e6e4dd' : '#1c1917';
  const muted = darkChrome ? '#9ca39f' : '#5e5952';
  const pine = darkChrome ? '#4ade80' : '#0f4c3a';
  const copper = darkChrome ? '#f09a60' : '#c2591a';
  const blue = darkChrome ? '#60a5fa' : '#1d4ed8';
  const purple = darkChrome ? '#c084fc' : '#6d28d9';
  const boxFill = darkChrome ? '#1c221f' : '#fcfbf8';
  const boxStroke = darkChrome ? '#333e38' : '#cfc8b8';

  const renderSvg = (isLarge: boolean) => (
    <svg
      viewBox="0 0 820 296"
      className={`w-full ${isLarge ? 'max-h-[70vh]' : 'h-auto'}`}
      role="img"
      aria-label={isTh ? 'แผนผังระบบปรับอากาศ AHU' : 'AHU Apparatus Arrangement Schematic'}
    >
      <defs>
        <marker id="ahu-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill={pine} />
        </marker>
        <marker id="ahu-arrow-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
          <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill={muted} />
        </marker>
      </defs>

      {/* Main AHU Casing Outline */}
      <rect
        x="122"
        y="68"
        width={hasReheat ? 434 : 362}
        height="112"
        rx="10"
        fill="none"
        stroke={boxStroke}
        strokeWidth="1.5"
        strokeDasharray="5 4"
      />
      <text
        x="132"
        y="60"
        fill={muted}
        fontSize="10"
        fontWeight="700"
        fontFamily="var(--font-mono)"
      >
        AHU APPARATUS ({Math.round(totalFlow).toLocaleString()} {flowUnit})
      </text>

      {/* OA Intake Branch (top-left) */}
      {hasOa && outdoor ? (
        <g>
          <path d="M 14 102 L 130 102" stroke={purple} strokeWidth="2.2" markerEnd="url(#ahu-arrow)" />
          <rect x="8" y="8" width="110" height="54" rx="6" fill={boxFill} stroke={purple} strokeWidth="1.3" />
          <path d="M 63 62 L 63 102" stroke={purple} strokeWidth="1.1" strokeDasharray="3 2" />
          <text x="15" y="23" fill={purple} fontSize="10.5" fontWeight="700" fontFamily="var(--font-mono)">
            OA ({Math.round(oaFlow).toLocaleString()})
          </text>
          <text x="15" y="38" fill={ink} fontSize="9.8" fontFamily="var(--font-mono)">
            {outdoor.db.toFixed(1)}{unitT} / {outdoor.wb.toFixed(1)} WB
          </text>
          <text x="15" y="53" fill={muted} fontSize="9.2" fontFamily="var(--font-mono)">
            h={outdoor.h.toFixed(1)} W={outdoor.w.toFixed(4)}
          </text>
        </g>
      ) : (
        <text x="16" y="102" fill={muted} fontSize="10" fontFamily="var(--font-mono)">
          0% OA (100% RA)
        </text>
      )}

      {/* Return Air Duct (bottom loop from Room R back to Mixing Box) */}
      <path
        d="M 735 178 L 735 256 L 62 256 L 62 144 L 130 144"
        fill="none"
        stroke={muted}
        strokeWidth="2"
        markerEnd="url(#ahu-arrow-muted)"
      />
      <rect x="275" y="236" width="264" height="38" rx="6" fill={boxFill} stroke={boxStroke} strokeWidth="1.2" />
      <text x="407" y="252" textAnchor="middle" fill={ink} fontSize="10" fontWeight="700" fontFamily="var(--font-mono)">
        Return Air (RA): {Math.round(raFlow).toLocaleString()} {flowUnit}
      </text>
      <text x="407" y="266" textAnchor="middle" fill={muted} fontSize="9.5" fontFamily="var(--font-mono)">
        {room.db.toFixed(1)}{unitT} • {room.rh.toFixed(0)}% RH • h={room.h.toFixed(1)}
      </text>

      {/* Mixing Box [M] */}
      <rect x="134" y="84" width="84" height="78" rx="7" fill={boxFill} stroke={hasOa ? purple : boxStroke} strokeWidth="1.5" />
      <text x="176" y="101" textAnchor="middle" fill={hasOa ? purple : ink} fontSize="10.5" fontWeight="700" fontFamily="var(--font-mono)">
        {hasOa ? 'MIX [M]' : 'IN [R]'}
      </text>
      <text x="176" y="118" textAnchor="middle" fill={ink} fontSize="10" fontWeight="600" fontFamily="var(--font-mono)">
        {(mixed ?? room).db.toFixed(1)}{unitT}
      </text>
      <text x="176" y="133" textAnchor="middle" fill={muted} fontSize="9.5" fontFamily="var(--font-mono)">
        {(mixed ?? room).wb.toFixed(1)} WB
      </text>
      <text x="176" y="148" textAnchor="middle" fill={muted} fontSize="9.2" fontFamily="var(--font-mono)">
        h={(mixed ?? room).h.toFixed(1)}
      </text>

      {/* Arrow M -> Cooling Coil */}
      <path d="M 218 123 L 244 123" stroke={pine} strokeWidth="2.2" markerEnd="url(#ahu-arrow)" />

      {/* Cooling & Dehumidification Coil */}
      <rect x="248" y="80" width="108" height="86" rx="7" fill={boxFill} stroke={blue} strokeWidth="1.8" />
      <path d="M 260 94 L 272 94 L 260 104 L 272 104 L 260 114 L 272 114" fill="none" stroke={blue} strokeWidth="1.5" />
      <text x="280" y="99" fill={blue} fontSize="10" fontWeight="700" fontFamily="var(--font-mono)">
        COOLING
      </text>
      <text x="280" y="112" fill={blue} fontSize="10" fontWeight="700" fontFamily="var(--font-mono)">
        COIL
      </text>
      <text x="302" y="129" textAnchor="middle" fill={ink} fontSize="10" fontWeight="700" fontFamily="var(--font-mono)">
        {coilProcess.tons.toFixed(2)} TR
      </text>
      <text x="302" y="143" textAnchor="middle" fill={muted} fontSize="9.2" fontFamily="var(--font-mono)">
        {coilProcess.adp ? `EST ${coilProcess.adp.db.toFixed(1)}${unitT}` : 'Sensible'}
      </text>
      <text x="302" y="157" textAnchor="middle" fill={muted} fontSize="9.2" fontFamily="var(--font-mono)">
        {coilProcess.contactFactor !== null ? `CF ${(coilProcess.contactFactor * 100).toFixed(0)}%` : fmtPowerShort(coilProcess.qt, unit)}
      </text>
      {/* Condensate Drain Drip */}
      {Math.abs(coilProcess.moistureRate) > 0.05 && (
        <g>
          <path d="M 302 166 L 302 194" stroke={blue} strokeWidth="1.4" strokeDasharray="3 2" />
          <text x="302" y="207" textAnchor="middle" fill={blue} fontSize="9.4" fontWeight="600" fontFamily="var(--font-mono)">
            ṁ_w {Math.abs(coilProcess.moistureRate).toFixed(1)} {moistUnit}
          </text>
        </g>
      )}

      {/* Optional Reheat Coil Stage [C] -> Reheat */}
      {hasReheat && coilLeaving && reheatProcess ? (
        <g>
          <path d="M 356 123 L 400 123" stroke={pine} strokeWidth="2" markerEnd="url(#ahu-arrow)" />
          <text x="378" y="109" textAnchor="middle" fill={blue} fontSize="9.4" fontWeight="700" fontFamily="var(--font-mono)">
            C:{coilLeaving.db.toFixed(0)}{unitT}
          </text>
          <rect x="404" y="84" width="84" height="78" rx="7" fill={boxFill} stroke={copper} strokeWidth="1.7" />
          <text x="446" y="102" textAnchor="middle" fill={copper} fontSize="10" fontWeight="700" fontFamily="var(--font-mono)">
            REHEAT
          </text>
          <text x="446" y="121" textAnchor="middle" fill={ink} fontSize="9.4" fontWeight="700" fontFamily="var(--font-mono)">
            +{fmtPowerShort(reheatProcess.qs, unit)}
          </text>
          <text x="446" y="137" textAnchor="middle" fill={muted} fontSize="9" fontFamily="var(--font-mono)">
            ΔT +{(supply.db - coilLeaving.db).toFixed(1)}{unitT}
          </text>
          <text x="446" y="151" textAnchor="middle" fill={muted} fontSize="8.8" fontFamily="var(--font-mono)">
            W const
          </text>
          <path d="M 488 123 L 508 123" stroke={pine} strokeWidth="2" markerEnd="url(#ahu-arrow)" />
          {/* Supply Fan Symbol */}
          <circle cx="528" cy="123" r="17" fill={boxFill} stroke={pine} strokeWidth="1.6" />
          <text x="528" y="127" textAnchor="middle" fill={pine} fontSize="9.5" fontWeight="700" fontFamily="var(--font-mono)">
            FAN
          </text>
          <path d="M 545 123 L 654 123" stroke={pine} strokeWidth="2.4" markerEnd="url(#ahu-arrow)" />
        </g>
      ) : (
        <g>
          <path d="M 356 123 L 408 123" stroke={pine} strokeWidth="2.2" markerEnd="url(#ahu-arrow)" />
          {/* Supply Fan Symbol */}
          <circle cx="432" cy="123" r="19" fill={boxFill} stroke={pine} strokeWidth="1.7" />
          <text x="432" y="127" textAnchor="middle" fill={pine} fontSize="10" fontWeight="700" fontFamily="var(--font-mono)">
            FAN
          </text>
          <path d="M 451 123 L 654 123" stroke={pine} strokeWidth="2.4" markerEnd="url(#ahu-arrow)" />
        </g>
      )}

      {/* Supply State [S] Callout cleanly ABOVE Supply Duct (zero overlap with Room [R]) */}
      <path d="M 596 62 L 596 123" stroke={copper} strokeWidth="1.2" strokeDasharray="3 2" />
      <rect
        x="530"
        y="8"
        width="124"
        height="54"
        rx="6"
        fill={boxFill}
        stroke={copper}
        strokeWidth="1.4"
      />
      <text x="538" y="23" fill={copper} fontSize="10.5" fontWeight="700" fontFamily="var(--font-mono)">
        SUPPLY [S]
      </text>
      <text x="538" y="38" fill={ink} fontSize="9.8" fontFamily="var(--font-mono)">
        {supply.db.toFixed(1)}{unitT} / {supply.wb.toFixed(1)} WB
      </text>
      <text x="538" y="53" fill={muted} fontSize="9.2" fontFamily="var(--font-mono)">
        h={supply.h.toFixed(1)} W={supply.w.toFixed(4)}
      </text>

      {/* Conditioned Space / Room [R] */}
      <rect x="660" y="70" width="150" height="108" rx="9" fill={boxFill} stroke={pine} strokeWidth="2" />
      <text x="735" y="90" textAnchor="middle" fill={pine} fontSize="11" fontWeight="700" fontFamily="var(--font-mono)">
        ROOM [R]
      </text>
      <text x="735" y="108" textAnchor="middle" fill={ink} fontSize="10.5" fontWeight="700" fontFamily="var(--font-mono)">
        {room.db.toFixed(1)}{unitT} • {room.rh.toFixed(0)}% RH
      </text>
      <text x="735" y="125" textAnchor="middle" fill={muted} fontSize="9.3" fontFamily="var(--font-mono)">
        RSCL {fmtPowerShort(roomProcess.qs, unit)}
      </text>
      <text x="735" y="140" textAnchor="middle" fill={muted} fontSize="9.3" fontFamily="var(--font-mono)">
        RLCL {fmtPowerShort(roomProcess.ql, unit)}
      </text>
      <text x="735" y="159" textAnchor="middle" fill={copper} fontSize="10" fontWeight="700" fontFamily="var(--font-mono)">
        RSHR {roomProcess.shr !== null ? roomProcess.shr.toFixed(2) : '—'}
      </text>
    </svg>
  );

  return (
    <>
      <div className="studio-tray rounded-xl p-2.5">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="font-mono-num text-[10.5px] font-bold tracking-wide text-[#0f4c3a] uppercase dark:text-[#6ee7b7]">
            {isTh ? 'แผนผังระบบ AHU (สำหรับวาดตอบ Q3)' : 'AHU Apparatus Sketch'}
          </span>
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="inline-flex items-center gap-1 rounded-md border border-[#d6cfc0] bg-[#fcfbf8] px-1.5 py-0.5 text-[10px] font-semibold text-[#44403c] hover:bg-[#efeae0] dark:border-[#2e3833] dark:bg-[#161a18] dark:text-[#d5ded9]"
          >
            <Maximize2 className="h-3 w-3" />
            <span>{isTh ? 'ขยายดูใหญ่' : 'Expand'}</span>
          </button>
        </div>
        {renderSvg(false)}
      </div>

      {expanded && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          onClick={() => setExpanded(false)}
        >
          <div
            className="studio-card w-full max-w-4xl rounded-2xl p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b border-[#e3ded2] pb-2.5 dark:border-[#28302c]">
              <div>
                <div className="font-mono-num text-[10px] font-bold tracking-widest text-[#c2591a] uppercase">
                  APPARATUS ARRANGEMENT SKETCH
                </div>
                <h3 className="text-sm font-bold sm:text-base">
                  {isTh
                    ? 'แผนผังระบบปรับอากาศ (AHU) พร้อมสภาวะอากาศทุกตำแหน่ง'
                    : 'AHU Apparatus Arrangement & Air States at All Stations'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="rounded-lg p-1.5 opacity-70 hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/10"
                aria-label="Close schematic"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderSvg(true)}
          </div>
        </div>
      )}
    </>
  );
};
