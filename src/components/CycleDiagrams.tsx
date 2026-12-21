import React from 'react';
import { AcmResult, VccResult } from '../lib/refrigeration';
import { UnitSystem } from '../lib/psychrometrics';

interface VccPhDiagramProps {
  unit: UnitSystem;
  darkChrome: boolean;
  h1: number;
  h2s: number;
  h3: number;
  vcc: VccResult;
}

/**
 * Live P-h Diagram SVG for Vapor Compression Cycle (Ch. 6)
 * Plots states 1, 2s, 2 (actual), 3, 4 with saturation dome, q_L, w_c, q_H & %Vapor.
 */
export const VccPhDiagram: React.FC<VccPhDiagramProps> = ({
  unit,
  darkChrome,
  h1,
  h2s,
  h3,
  vcc,
}) => {
  const hUnit = unit === 'IP' ? 'Btu/lb' : 'kJ/kg';
  const ink = darkChrome ? '#e6e4dd' : '#1c1917';
  const muted = darkChrome ? '#9ca39f' : '#6b655c';
  const pine = darkChrome ? '#4ade80' : '#0f4c3a';
  const copper = darkChrome ? '#f09a60' : '#c2591a';
  const blue = darkChrome ? '#60a5fa' : '#1d4ed8';
  const domeStroke = darkChrome ? '#475569' : '#b8b0a0';
  const hasActual = Math.abs(vcc.h2Actual - h2s) > 0.05;

  return (
    <div className="studio-tray rounded-lg p-2">
      <div className="mb-1 flex items-center justify-between font-mono-num text-[10px] font-bold uppercase opacity-70">
        <span>P–h Diagram (VCC Cycle)</span>
        <span>COP = {vcc.cop.toFixed(2)}</span>
      </div>
      <svg viewBox="0 0 360 165" className="h-auto w-full" role="img" aria-label="P-h Diagram">
        <defs>
          <marker id="ph-arr" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill={pine} />
          </marker>
        </defs>
        {/* Axes */}
        <line x1="34" y1="14" x2="34" y2="142" stroke={muted} strokeWidth="1.2" />
        <line x1="34" y1="142" x2="346" y2="142" stroke={muted} strokeWidth="1.2" />
        <text x="16" y="24" fill={muted} fontSize="9.5" fontWeight="700" fontFamily="var(--font-mono)">P</text>
        <text x="310" y="156" fill={muted} fontSize="9" fontWeight="700" fontFamily="var(--font-mono)">h ({hUnit})</text>

        {/* Saturation Dome */}
        <path
          d="M 74 138 C 88 86, 125 32, 175 32 C 225 32, 255 86, 266 138"
          fill="none"
          stroke={domeStroke}
          strokeWidth="1.4"
          strokeDasharray="4 3"
        />
        <text x="175" y="25" textAnchor="middle" fill={muted} fontSize="8.5" fontFamily="var(--font-mono)">Critical Pt</text>

        {/* Cycle Lines: 4 -> 1 (Evap), 1 -> 2s (Isentropic), 1 -> 2 (Actual), 2 -> 3 (Cond), 3 -> 4 (Expansion) */}
        {/* 4 -> 1 Evaporator */}
        <line x1="126" y1="116" x2="255" y2="116" stroke={blue} strokeWidth="2.2" markerEnd="url(#ph-arr)" />
        {/* 1 -> 2s Isentropic */}
        <line
          x1="255"
          y1="116"
          x2="294"
          y2="54"
          stroke={hasActual ? muted : copper}
          strokeWidth={hasActual ? 1.4 : 2.2}
          strokeDasharray={hasActual ? '3 2' : undefined}
        />
        {/* 1 -> 2 Actual */}
        {hasActual && (
          <line x1="255" y1="116" x2="318" y2="54" stroke={copper} strokeWidth="2.2" />
        )}
        {/* 2 -> 3 Condenser */}
        <line x1={hasActual ? 318 : 294} y1="54" x2="126" y2="54" stroke={pine} strokeWidth="2.2" />
        {/* 3 -> 4 Expansion Valve (h3 = h4) */}
        <line x1="126" y1="54" x2="126" y2="116" stroke={muted} strokeWidth="1.8" strokeDasharray="3 2" />

        {/* State Dots & Labels */}
        <circle cx="255" cy="116" r="3.5" fill={blue} />
        <text x="261" y="129" fill={ink} fontSize="9.2" fontWeight="700" fontFamily="var(--font-mono)">
          1 ({h1.toFixed(1)})
        </text>

        <circle cx="294" cy="54" r="3" fill={hasActual ? muted : copper} />
        <text x={hasActual ? 286 : 298} y="45" textAnchor={hasActual ? 'end' : 'start'} fill={hasActual ? muted : copper} fontSize="9" fontWeight="700" fontFamily="var(--font-mono)">
          2s ({h2s.toFixed(1)})
        </text>

        {hasActual && (
          <>
            <circle cx="318" cy="54" r="3.5" fill={copper} />
            <text x="318" y="45" textAnchor="middle" fill={copper} fontSize="9" fontWeight="700" fontFamily="var(--font-mono)">
              2 ({vcc.h2Actual.toFixed(1)})
            </text>
          </>
        )}

        <circle cx="126" cy="54" r="3.5" fill={pine} />
        <text x="120" y="46" textAnchor="end" fill={pine} fontSize="9.2" fontWeight="700" fontFamily="var(--font-mono)">
          3 ({h3.toFixed(1)})
        </text>

        <circle cx="126" cy="116" r="3.5" fill={blue} />
        <text x="120" y="129" textAnchor="end" fill={ink} fontSize="9.2" fontWeight="700" fontFamily="var(--font-mono)">
          4 ({h3.toFixed(1)})
        </text>

        {/* Energy Labels */}
        <text x="190" y="132" textAnchor="middle" fill={blue} fontSize="9.2" fontWeight="700" fontFamily="var(--font-mono)">
          q_L = {vcc.qL.toFixed(1)}
        </text>
        <text x="210" y="48" textAnchor="middle" fill={pine} fontSize="9.2" fontWeight="700" fontFamily="var(--font-mono)">
          q_H = {vcc.qH.toFixed(1)}
        </text>
        <text x="298" y="94" fill={copper} fontSize="8.8" fontWeight="700" fontFamily="var(--font-mono)">
          w_c={vcc.wActual.toFixed(1)}
        </text>
        {vcc.vaporFractionPercent !== null && (
          <text x="190" y="109" textAnchor="middle" fill={muted} fontSize="8.5" fontFamily="var(--font-mono)">
            x₄ = {vcc.vaporFractionPercent.toFixed(1)}% vapor
          </text>
        )}
      </svg>
    </div>
  );
};

interface AcmTsDiagramProps {
  unit: UnitSystem;
  darkChrome: boolean;
  acm: AcmResult;
}

/**
 * Live T-s Diagram SVG for Aircraft Air Cycle Machine / Reversed Brayton Cycle (Ch. 6)
 */
export const AcmTsDiagram: React.FC<AcmTsDiagramProps> = ({ unit, darkChrome, acm }) => {
  const tUnit = unit === 'IP' ? '°F' : '°C';
  const ink = darkChrome ? '#e6e4dd' : '#1c1917';
  const muted = darkChrome ? '#9ca39f' : '#6b655c';
  const pine = darkChrome ? '#4ade80' : '#0f4c3a';
  const copper = darkChrome ? '#f09a60' : '#c2591a';
  const blue = darkChrome ? '#60a5fa' : '#1d4ed8';
  const hasActual =
    Math.abs(acm.t2ActAbs - acm.t2sAbs) > 0.2 || Math.abs(acm.t4ActAbs - acm.t4sAbs) > 0.2;

  return (
    <div className="studio-tray rounded-lg p-2">
      <div className="mb-1 flex items-center justify-between font-mono-num text-[10px] font-bold uppercase opacity-70">
        <span>T–s Diagram (Aircraft ACM / Reversed Brayton)</span>
        <span>r_p = {acm.pressureRatio.toFixed(2)}</span>
      </div>
      <svg viewBox="0 0 360 165" className="h-auto w-full" role="img" aria-label="T-s Diagram">
        {/* Axes */}
        <line x1="34" y1="14" x2="34" y2="142" stroke={muted} strokeWidth="1.2" />
        <line x1="34" y1="142" x2="346" y2="142" stroke={muted} strokeWidth="1.2" />
        <text x="16" y="24" fill={muted} fontSize="9.5" fontWeight="700" fontFamily="var(--font-mono)">T</text>
        <text x="330" y="156" fill={muted} fontSize="9.5" fontWeight="700" fontFamily="var(--font-mono)">s</text>

        {/* P_high (upper curve) and P_low (lower curve) */}
        <path d="M 88 94 Q 175 68, 286 30" fill="none" stroke={copper} strokeWidth="1.9" />
        <path d="M 88 134 Q 175 112, 266 78" fill="none" stroke={blue} strokeWidth="1.9" />
        <text x="180" y="46" fill={copper} fontSize="8.8" fontWeight="700" fontFamily="var(--font-mono)">
          P_high (HX Cooling)
        </text>
        <text x="180" y="128" fill={blue} fontSize="8.8" fontWeight="700" fontFamily="var(--font-mono)">
          P_low (Cabin Cooling q_L)
        </text>

        {/* 1 -> 2s (vertical isentropic comp) & 1 -> 2 (actual) */}
        <line x1="252" y1="84" x2="252" y2="41" stroke={hasActual ? muted : copper} strokeWidth={hasActual ? 1.4 : 2} strokeDasharray={hasActual ? '3 2' : undefined} />
        {hasActual && <line x1="252" y1="84" x2="282" y2="32" stroke={copper} strokeWidth="2.1" />}

        {/* 3 -> 4s (vertical isentropic turb) & 3 -> 4 (actual) */}
        <line x1="112" y1="84" x2="112" y2="127" stroke={hasActual ? muted : pine} strokeWidth={hasActual ? 1.4 : 2} strokeDasharray={hasActual ? '3 2' : undefined} />
        {hasActual && <line x1="112" y1="84" x2="136" y2="119" stroke={pine} strokeWidth="2.1" />}

        {/* Points & Temperatures */}
        <circle cx="252" cy="84" r="3.5" fill={blue} />
        <text x="260" y="92" fill={ink} fontSize="9" fontWeight="700" fontFamily="var(--font-mono)">
          1: {(acm.t1Abs - (unit === 'IP' ? 459.67 : 273.15)).toFixed(0)}{tUnit}
        </text>

        <circle cx={hasActual ? 282 : 252} cy={hasActual ? 32 : 41} r="3.5" fill={copper} />
        <text x={hasActual ? 286 : 258} y="29" fill={copper} fontSize="9" fontWeight="700" fontFamily="var(--font-mono)">
          2: {acm.t2Act.toFixed(0)}{tUnit}
        </text>

        <circle cx="112" cy="84" r="3.5" fill={copper} />
        <text x="104" y="80" textAnchor="end" fill={ink} fontSize="9" fontWeight="700" fontFamily="var(--font-mono)">
          3: {(acm.t3Abs - (unit === 'IP' ? 459.67 : 273.15)).toFixed(0)}{tUnit}
        </text>

        <circle cx={hasActual ? 136 : 112} cy={hasActual ? 119 : 127} r="3.5" fill={pine} />
        <text x={hasActual ? 128 : 104} y="137" textAnchor="end" fill={pine} fontSize="9" fontWeight="700" fontFamily="var(--font-mono)">
          4: {acm.t4Act.toFixed(1)}{tUnit}
        </text>
      </svg>
    </div>
  );
};
