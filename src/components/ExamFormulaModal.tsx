import React, { useState } from 'react';
import { ArrowLeftRight, BookMarked, X } from 'lucide-react';
import { PsychroState, UnitSystem } from '../lib/psychrometrics';
import { TwoPointProcessMetrics } from '../lib/processes';
import { Language } from '../i18n/types';
import { Frac, Pow, Sub } from './MathExpr';

interface ExamFormulaModalProps {
  lang: Language;
  unit: UnitSystem;
  darkChrome: boolean;
  activeState: PsychroState;
  activeProcess: TwoPointProcessMetrics | null;
  onClose: () => void;
}

type FormulaTab = 'psychro' | 'cooling' | 'refrig' | 'convert';

/**
 * Complete Midterm Exam Formula Sheet (01215464 Ch. 2–6) + Live Unit Converter
 */
export const ExamFormulaModal: React.FC<ExamFormulaModalProps> = ({
  lang,
  unit,
  darkChrome,
  activeState,
  activeProcess,
  onClose,
}) => {
  const isTh = lang === 'th';
  const [tab, setTab] = useState<FormulaTab>('psychro');

  // Unit Converter States
  const [pKpa, setPKpa] = useState<number>(101.325);
  const [tempC, setTempC] = useState<number>(25);
  const [powerKw, setPowerKw] = useState<number>(3.51685);
  const [flowLs, setFlowLs] = useState<number>(471.95);

  const cardClass = darkChrome
    ? 'border-slate-800 bg-slate-800/50'
    : 'border-slate-200 bg-slate-50/80';
  const inpClass = `w-28 rounded-md border px-2 py-1 text-right font-mono-num text-xs font-semibold outline-none focus:border-[#006B4E] ${
    darkChrome
      ? 'border-slate-700 bg-slate-900 text-slate-100'
      : 'border-slate-300 bg-white text-slate-900'
  }`;

  interface FormulaCardItem {
    title: React.ReactNode;
    key: string;
    eq: React.ReactNode;
    live?: React.ReactNode;
  }

  const psychroItems: FormulaCardItem[] =
    unit === 'IP'
      ? [
          {
            key: 'p-ip-1',
            title: isTh ? 'เอนทาลปี & อัตราส่วนความชื้น (IP)' : 'Enthalpy & Humidity Ratio (IP)',
            eq: (
              <div className="space-y-2">
                <div>
                  h = 0.240·DB + W·(1061 + 0.444·DB) &nbsp;[Btu/<Sub base="lb" sub="da" />]
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span>W = 0.621945 ·</span>
                  <Frac num={<Sub base="P" sub="w" />} den={<>P − <Sub base="P" sub="w" /></>} />
                  <span className="ml-2">W&apos; (gr/lb) = 7000 · W</span>
                </div>
              </div>
            ),
            live: (
              <>
                h = {activeState.h.toFixed(2)} Btu/lb &nbsp;|&nbsp; W = {activeState.w.toFixed(5)} lb/lb ({activeState.wDisplay.toFixed(1)} gr/lb) &nbsp;|&nbsp; v = {activeState.v.toFixed(3)} ft³/lb
              </>
            ),
          },
          {
            key: 'p-ip-2',
            title: isTh ? 'Standard Air Constants (IP: ρ = 0.075 lb/ft³)' : 'Standard Air Constants (IP: ρ = 0.075 lb/ft³)',
            eq: (
              <div className="space-y-2">
                <div>
                  <Sub base="q" sub="s" /> = 1.10 · CFM · Δt &nbsp;[Btu/hr] &nbsp;(or 1.08 · CFM · Δt)
                </div>
                <div>
                  <Sub base="q" sub="L" /> = 4840 · CFM · ΔW = 0.68 · CFM · ΔW&apos;(gr/lb) &nbsp;[Btu/hr]
                </div>
                <div>
                  <Sub base="q" sub="T" /> = 4.5 · CFM · Δh &nbsp;[Btu/hr] &nbsp;|&nbsp; 1 TR = 12,000 Btu/hr
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <span><Sub base="ṁ" sub="w" /> (น้ำกลั่นตัว) = 4.5 · CFM · ΔW =</span>
                  <Frac num="CFM" den="1556" />
                  <span>· ΔW&apos; &nbsp;[lb/hr]</span>
                </div>
              </div>
            ),
            live: activeProcess ? (
              <>
                <Sub base="Q" sub="s" /> = {Math.round(Math.abs(activeProcess.qs)).toLocaleString()} &nbsp;|&nbsp; <Sub base="Q" sub="l" /> = {Math.round(Math.abs(activeProcess.ql)).toLocaleString()} &nbsp;|&nbsp; <Sub base="Q" sub="t" /> = {Math.round(Math.abs(activeProcess.qt)).toLocaleString()} Btu/h ({activeProcess.tons.toFixed(2)} TR) &nbsp;|&nbsp; <Sub base="ṁ" sub="w" /> = {Math.abs(activeProcess.moistureRate).toFixed(2)} lb/h
              </>
            ) : undefined,
          },
          {
            key: 'p-ip-3',
            title: isTh ? 'การผสมลม, SHR, EST/ADP, Contact & Bypass Factor' : 'Mixing, SHR, EST/ADP, Contact & Bypass Factor',
            eq: (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-1">
                  <Sub base="T" sub="mix" />
                  <span>=</span>
                  <Frac
                    num={<><Sub base="T" sub="RA" />·<Sub base="q" sub="RA" /> + <Sub base="T" sub="OA" />·<Sub base="q" sub="OA" /></>}
                    den={<><Sub base="q" sub="RA" /> + <Sub base="q" sub="OA" /></>}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center">
                    SHR = <Frac num={<Sub base="Q" sub="s" />} den={<Sub base="Q" sub="t" />} />
                  </span>
                  <span>|</span>
                  <span className="inline-flex items-center">
                    CF = <Frac num={<><Sub base="DB" sub="1" /> − <Sub base="DB" sub="2" /></>} den={<><Sub base="DB" sub="1" /> − EST</>} />
                  </span>
                  <span>|</span>
                  <span>BF = 1 − CF</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center">
                    <Sub base="CFM" sub="in" /> = <Frac num={<><Sub base="ṁ" sub="a" /> · <Sub base="v" sub="1" /></>} den="60" />
                  </span>
                  <span>|</span>
                  <span className="inline-flex items-center">
                    <Sub base="CFM" sub="out" /> = <Frac num={<><Sub base="ṁ" sub="a" /> · <Sub base="v" sub="2" /></>} den="60" />
                  </span>
                </div>
              </div>
            ),
            live: activeProcess?.adp
              ? `EST/ADP = ${activeProcess.adp.db.toFixed(1)}°F | CF = ${((activeProcess.contactFactor ?? 0) * 100).toFixed(1)}% | BF = ${((activeProcess.bypassFactor ?? 0) * 100).toFixed(1)}%`
              : undefined,
          },
        ]
      : [
          {
            key: 'p-si-1',
            title: isTh ? 'เอนทาลปี & อัตราส่วนความชื้น (SI)' : 'Enthalpy & Humidity Ratio (SI)',
            eq: (
              <div className="space-y-2">
                <div>
                  h = 1.006·DB + W·(2501 + 1.86·DB) &nbsp;[kJ/<Sub base="kg" sub="da" />]
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span>W = 0.621945 ·</span>
                  <Frac num={<Sub base="P" sub="w" />} den={<>P − <Sub base="P" sub="w" /></>} />
                  <span className="ml-2">g/kg = 1000 · W</span>
                </div>
              </div>
            ),
            live: (
              <>
                h = {activeState.h.toFixed(2)} kJ/kg &nbsp;|&nbsp; W = {activeState.w.toFixed(5)} kg/kg ({activeState.wDisplay.toFixed(2)} g/kg) &nbsp;|&nbsp; v = {activeState.v.toFixed(4)} m³/kg
              </>
            ),
          },
          {
            key: 'p-si-2',
            title: isTh ? 'Standard Air Constants (SI: ρ = 1.204 kg/m³)' : 'Standard Air Constants (SI: ρ = 1.204 kg/m³)',
            eq: (
              <div className="space-y-2">
                <div><Sub base="q" sub="s" /> = 1.23 · Q(L/s) · Δt &nbsp;[W]</div>
                <div><Sub base="q" sub="L" /> = 3010 · Q(L/s) · ΔW &nbsp;[W]</div>
                <div><Sub base="q" sub="T" /> = 1.204 · Q(L/s) · Δh &nbsp;[W] &nbsp;|&nbsp; 1 TR = 3,516.85 W = 3.517 kW</div>
                <div><Sub base="ṁ" sub="w" /> (น้ำกลั่นตัว) = 1.204 · Q(L/s) · ΔW · 3.6 &nbsp;[kg/hr]</div>
              </div>
            ),
            live: activeProcess ? (
              <>
                <Sub base="Q" sub="s" /> = {Math.abs(activeProcess.qs).toFixed(2)} kW &nbsp;|&nbsp; <Sub base="Q" sub="l" /> = {Math.abs(activeProcess.ql).toFixed(2)} kW &nbsp;|&nbsp; <Sub base="Q" sub="t" /> = {Math.abs(activeProcess.qt).toFixed(2)} kW ({activeProcess.tons.toFixed(2)} TR) &nbsp;|&nbsp; <Sub base="ṁ" sub="w" /> = {Math.abs(activeProcess.moistureRate).toFixed(2)} kg/h
              </>
            ) : undefined,
          },
          {
            key: 'p-si-3',
            title: isTh ? 'การผสมลม, SHR, EST/ADP, Contact & Bypass Factor' : 'Mixing, SHR, EST/ADP, Contact & Bypass Factor',
            eq: (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-1">
                  <Sub base="T" sub="mix" />
                  <span>=</span>
                  <Frac
                    num={<><Sub base="T" sub="RA" />·<Sub base="q" sub="RA" /> + <Sub base="T" sub="OA" />·<Sub base="q" sub="OA" /></>}
                    den={<><Sub base="q" sub="RA" /> + <Sub base="q" sub="OA" /></>}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center">
                    SHR = <Frac num={<Sub base="Q" sub="s" />} den={<Sub base="Q" sub="t" />} />
                  </span>
                  <span>|</span>
                  <span className="inline-flex items-center">
                    CF = <Frac num={<><Sub base="DB" sub="1" /> − <Sub base="DB" sub="2" /></>} den={<><Sub base="DB" sub="1" /> − EST</>} />
                  </span>
                  <span>|</span>
                  <span>BF = 1 − CF</span>
                </div>
              </div>
            ),
            live: activeProcess?.adp
              ? `EST/ADP = ${activeProcess.adp.db.toFixed(1)}°C | CF = ${((activeProcess.contactFactor ?? 0) * 100).toFixed(1)}% | BF = ${((activeProcess.bypassFactor ?? 0) * 100).toFixed(1)}%`
              : undefined,
          },
        ];

  const coolingItems: FormulaCardItem[] = [
    {
      key: 'c-1',
      title: isTh ? <>ค่าความต้านทานความร้อนรวม (<Sub base="R" sub="T" />) &amp; U-Factor</> : <>Thermal Resistance (<Sub base="R" sub="T" />) &amp; U-Factor</>,
      eq: (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center">R = <Frac num="L" den="k" /> (solid)</span>
            <span>|</span>
            <span className="inline-flex items-center">R = <Frac num="1" den="h" /> (air film)</span>
            <span>|</span>
            <span><Sub base="R" sub="T" /> = <Sub base="R" sub="o" /> + Σ<Sub base="R" sub="i" /> + <Sub base="R" sub="in" /></span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center">U = <Frac num="1" den={<Sub base="R" sub="T" />} /></span>
            <span>|</span>
            <span>Parallel: <Sub base="U" sub="av" /> = a·<Sub base="U" sub="a" /> + b·<Sub base="U" sub="b" /> + …</span>
          </div>
        </div>
      ),
      live: (
        <>
          SI Air Films: <Sub base="R" sub="o" /> ≈ 0.03–0.04 (<Sub base="f" sub="o" />=25), <Sub base="R" sub="i" /> ≈ 0.12 (vert, <Sub base="f" sub="i" />=8.33), 0.16 (horiz, <Sub base="f" sub="i" />=6.25) m²·K/W
        </>
      ),
    },
    {
      key: 'c-2',
      title: isTh ? <>การนำความร้อนผนัง/หลังคา/กระจก (<Sub base="CLTD" sub="cor" />)</> : <>Conduction Through Exterior Envelope (<Sub base="CLTD" sub="cor" />)</>,
      eq: (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span>Q = U · A · <Sub base="CLTD" sub="cor" /></span>
            <span>|</span>
            <span className="inline-flex items-center">
              <Sub base="t" sub="m" /> = <Sub base="t" sub="o" /> − <Frac num="DR" den="2" />
            </span>
          </div>
          <div>
            SI Opaque: <Sub base="CLTD" sub="cor" /> = (CLTD + LM)·k + (25.5 − <Sub base="t" sub="R" />) + (<Sub base="t" sub="m" /> − 29.4)
          </div>
          <div>
            IP Opaque: <Sub base="CLTD" sub="cor" /> = (CLTD + LM)·k + (78 − <Sub base="t" sub="R" />) + (<Sub base="t" sub="m" /> − 85)
          </div>
          <div>Glass: ตัด LM และ k ออก | Color k: 0.5 (หลังคาสีอ่อน), 0.65 (ผนังสีอ่อน), 1.0 (สีเข้ม)</div>
        </div>
      ),
      live: (
        <>
          Interior partitions/floors: Q = U · A · (<Sub base="t" sub="adj" /> − <Sub base="t" sub="room" />)
        </>
      ),
    },
    {
      key: 'c-3',
      title: isTh ? 'รังสีอาทิตย์ผ่านกระจก & กันสาด (SLF)' : 'Solar Radiation Through Glass & Overhang (SLF)',
      eq: (
        <div className="space-y-1.5">
          <div><Sub base="Q" sub="solar" /> = A · SC · SHGF · CLF</div>
          <div><Sub base="L" sub="shadow" /> = SLF × P (ระยะยื่นกันสาด)</div>
          <div><Sub base="H" sub="shaded" /> = <Sub base="L" sub="shadow" /> − d (ระยะห่างขอบบน) → พื้นที่ร่มใช้ SHGF ทิศ N</div>
        </div>
      ),
    },
    {
      key: 'c-4',
      title: isTh ? 'โหลดภายใน (คน / ไฟ / อุปกรณ์), Infiltration & Aircraft Cabin' : 'Internal Loads, Infiltration & Aircraft Cabin',
      eq: (
        <div className="space-y-2">
          <div>
            People: <Sub base="Q" sub="s" /> = N·SHG·CLF, &nbsp;<Sub base="Q" sub="l" /> = N·LHG (Latent ไม่คูณ CLF!)
          </div>
          <div>
            Lights: Q = W·<Sub base="F" sub="ul" />·<Sub base="F" sub="sa" />·CLF (SI) &nbsp;|&nbsp; 3.41·W·<Sub base="F" sub="ul" />·<Sub base="F" sub="sa" />·CLF (IP)
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center">
              Infiltration (SI): Q(L/s) = <Frac num="ACH · V(m³)" den="3.6" />
            </span>
            <span>|</span>
            <span className="inline-flex items-center">
              (IP): CFM = <Frac num="ACH · V(ft³)" den="60" />
            </span>
          </div>
          <div>
            Aircraft Cabin (14 CFR 25.831): Min OA ≥ 0.55 lb/min·pax | CLF ≈ 1 | <Sub base="Q" sub="s" /> = ṁ·<Sub base="c" sub="p" />·ΔT
          </div>
        </div>
      ),
    },
  ];

  const refrigItems: FormulaCardItem[] = [
    {
      key: 'r-1',
      title: isTh ? 'Carnot & Vapor Compression Cycle (VCC)' : 'Carnot & Vapor Compression Cycle (VCC)',
      eq: (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center">
              <Sub base="COP" sub="Carnot" /> = <Frac num={<Sub base="T" sub="L" />} den={<><Sub base="T" sub="H" /> − <Sub base="T" sub="L" /></>} />
            </span>
            <span>[ใช้ K หรือ °R!]</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span><Sub base="q" sub="L" /> = <Sub base="h" sub="1" /> − <Sub base="h" sub="3" /></span>
            <span>|</span>
            <span><Sub base="w" sub="s" /> = <Sub base="h" sub="2s" /> − <Sub base="h" sub="1" /></span>
            <span>|</span>
            <span className="inline-flex items-center">
              <Sub base="η" sub="c" /> = <Frac num={<Sub base="w" sub="s" />} den={<Sub base="w" sub="c" />} />
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center">
              COP = <Frac num={<Sub base="q" sub="L" />} den={<Sub base="w" sub="c" />} /> = <Frac num={<Sub base="Q̇" sub="L" />} den={<Sub base="Ẇ" sub="c" />} />
            </span>
            <span>|</span>
            <span>EER = 3.412 · COP</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span>% Vapor (<Sub base="x" sub="4" />) =</span>
            <Frac num={<><Sub base="h" sub="A" /> − <Sub base="h" sub="f" /></>} den={<><Sub base="h" sub="g" /> − <Sub base="h" sub="f" /></>} />
            <span>× 100%</span>
          </div>
        </div>
      ),
      live: (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center">
            ṁ = <Frac num={<Sub base="Q̇" sub="L" />} den={<><Sub base="h" sub="1" /> − <Sub base="h" sub="3" /></>} />
          </span>
          <span>|</span>
          <span className="inline-flex items-center">
            Vol = ṁ·<Sub base="v" sub="1" /> = <Frac num="ṁ" den={<Sub base="ρ" sub="1" />} />
          </span>
          <span>|</span>
          <span className="inline-flex items-center">
            <Sub base="Ẇ" sub="c" /> = <Frac num={<Sub base="Q̇" sub="L" />} den="COP" />
          </span>
        </div>
      ),
    },
    {
      key: 'r-2',
      title: isTh ? 'Air Cycle Machine / Reversed Brayton (Aircraft ACM)' : 'Air Cycle Machine / Reversed Brayton (Aircraft ACM)',
      eq: (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Frac num={<Sub base="T" sub="2s" />} den={<Sub base="T" sub="1" />} />
              <span>=</span>
              <Pow
                base={<>(<Frac num={<Sub base="P" sub="h" />} den={<Sub base="P" sub="l" />} />)</>}
                exp={<Frac num="γ−1" den="γ" />}
              />
            </span>
            <span>|</span>
            <span className="inline-flex items-center gap-1">
              <Frac num={<Sub base="T" sub="4s" />} den={<Sub base="T" sub="3" />} />
              <span>=</span>
              <Pow
                base={<>(<Frac num={<Sub base="P" sub="l" />} den={<Sub base="P" sub="h" />} />)</>}
                exp={<Frac num="γ−1" den="γ" />}
              />
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Sub base="T" sub="2,act" /> = <Sub base="T" sub="1" /> +
              <Frac num={<><Sub base="T" sub="2s" /> − <Sub base="T" sub="1" /></>} den={<Sub base="η" sub="c" />} />
            </span>
            <span>|</span>
            <span>
              <Sub base="T" sub="4,act" /> = <Sub base="T" sub="3" /> − <Sub base="η" sub="t" />·(<Sub base="T" sub="3" /> − <Sub base="T" sub="4s" />)
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Sub base="COP" sub="ideal" /> =
              <Frac
                num="1"
                den={
                  <span className="inline-flex items-center pt-1.5">
                    <Pow
                      base={<>(<Frac num={<Sub base="P" sub="h" />} den={<Sub base="P" sub="l" />} />)</>}
                      exp={<Frac num="γ−1" den="γ" />}
                    />
                    <span className="ml-1">− 1</span>
                  </span>
                }
              />
            </span>
            <span>|</span>
            <span className="inline-flex items-center gap-1">
              <Sub base="COP" sub="act" /> =
              <Frac
                num={<><Sub base="T" sub="1" /> − <Sub base="T" sub="4,act" /></>}
                den={<>(<Sub base="T" sub="2,act" /> − <Sub base="T" sub="1" />) − (<Sub base="T" sub="3" /> − <Sub base="T" sub="4,act" />)</>}
              />
            </span>
          </div>
        </div>
      ),
      live: (
        <>
          อุณหภูมิ <Sub base="T" sub="1" />, <Sub base="T" sub="2" />, <Sub base="T" sub="3" />, <Sub base="T" sub="4" /> ทุกตัวต้องแปลงเป็นเคลวิน (K = °C + 273.15) หรือแรงคิน (°R = °F + 459.67) เสมอ!
        </>
      ),
    },
    {
      key: 'r-3',
      title: isTh ? 'Part-Load Performance (PLR)' : 'Part-Load Performance (PLR)',
      eq: (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              PLR = <Frac num={<Sub base="Q̇" sub="part" />} den={<Sub base="Q̇" sub="full" />} />
            </span>
            <span>|</span>
            <span className="inline-flex items-center gap-1">
              <Sub base="Ẇ" sub="full" /> = <Frac num={<Sub base="Q̇" sub="full" />} den={<Sub base="COP" sub="rated" />} />
            </span>
          </div>
          <div>
            <Sub base="Ẇ" sub="c" /> = <Sub base="Ẇ" sub="full" /> · (a + b·PLR + c·<Sub base="PLR" sup="2" />)
          </div>
          <div className="text-[11px] opacity-80">
            Reciprocating: (0.02, 1.43, −0.48) | Hermetic: (0.16, 0.32, 0.52) | Centrifugal: (0.05, 0.54, 0.39)
          </div>
        </div>
      ),
    },
  ];

  const tabs: Array<{ id: FormulaTab; label: string }> = [
    { id: 'psychro', label: isTh ? 'ไซโครฯ (บท 2–3)' : 'Psychro (Ch.2–3)' },
    { id: 'cooling', label: isTh ? 'ภาระเย็น (บท 4–5)' : 'Cooling Load (4–5)' },
    { id: 'refrig', label: isTh ? 'ทำความเย็น/ACM (6)' : 'Refrig / ACM (6)' },
    { id: 'convert', label: isTh ? 'แปลงหน่วยด่วน' : 'Unit Converter' },
  ];

  const renderCards = (items: FormulaCardItem[]) => (
    <div className="space-y-2.5">
      {items.map((item) => (
        <div key={item.key} className={`rounded-xl border p-3.5 ${cardClass}`}>
          <div className="text-xs font-bold text-[#006B4E] dark:text-emerald-400">{item.title}</div>
          <div className="mt-2 font-mono-num text-[12px] leading-relaxed">
            {item.eq}
          </div>
          {item.live && (
            <div className="mt-2 rounded-lg bg-emerald-600/10 px-2.5 py-1.5 font-mono-num text-[11px] font-semibold text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200">
              {item.live}
            </div>
          )}
        </div>
      ))}
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className={`flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${
          darkChrome
            ? 'border-slate-700 bg-slate-900 text-slate-100'
            : 'border-slate-200 bg-white text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200/70 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <BookMarked className="h-4 w-4 text-[#006B4E]" />
            <h2 className="text-sm font-bold">
              {isTh
                ? 'สรุปสูตรสอบกลางภาค (01215464) & แปลงหน่วยด่วน'
                : 'Midterm Exam Formula Sheet (01215464) & Unit Converter'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 opacity-70 hover:bg-slate-100 hover:opacity-100 dark:hover:bg-slate-800"
            aria-label="Close formula sheet"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div
          className={`grid grid-cols-2 gap-1 border-b p-2 sm:grid-cols-4 ${
            darkChrome ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
          }`}
        >
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition-all ${
                tab === item.id
                  ? 'bg-[#006B4E] text-white shadow-xs'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {tab === 'psychro' && renderCards(psychroItems)}
          {tab === 'cooling' && renderCards(coolingItems)}
          {tab === 'refrig' && renderCards(refrigItems)}
          {tab === 'convert' && (
            <div className="space-y-3 text-xs">
              <div className={`rounded-xl border p-3 ${cardClass}`}>
                <div className="mb-2 flex items-center gap-1.5 font-bold text-[#006B4E] dark:text-emerald-400">
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  <span>{isTh ? 'ความดัน (Pressure)' : 'Pressure'}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <label className="flex items-center justify-between gap-1">
                    <span>kPa</span>
                    <input
                      type="number"
                      step={1}
                      value={Number(pKpa.toFixed(3))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setPKpa(n);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>bar</span>
                    <input
                      type="number"
                      step={0.1}
                      value={Number((pKpa / 100).toFixed(4))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setPKpa(n * 100);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>atm</span>
                    <input
                      type="number"
                      step={0.1}
                      value={Number((pKpa / 101.325).toFixed(4))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setPKpa(n * 101.325);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>psia</span>
                    <input
                      type="number"
                      step={0.5}
                      value={Number((pKpa * 0.1450377).toFixed(3))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setPKpa(n / 0.1450377);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>in. Hg</span>
                    <input
                      type="number"
                      step={0.5}
                      value={Number((pKpa / 3.386389).toFixed(3))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setPKpa(n * 3.386389);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>Torr</span>
                    <input
                      type="number"
                      step={10}
                      value={Number((pKpa * 7.50062).toFixed(1))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setPKpa(n / 7.50062);
                      }}
                      className={inpClass}
                    />
                  </label>
                </div>
              </div>

              <div className={`rounded-xl border p-3 ${cardClass}`}>
                <div className="mb-2 font-bold text-[#006B4E] dark:text-emerald-400">
                  {isTh ? 'อุณหภูมิ (Temperature)' : 'Temperature'}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <label className="flex items-center justify-between gap-1">
                    <span>°C</span>
                    <input
                      type="number"
                      step={1}
                      value={Number(tempC.toFixed(2))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setTempC(n);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>°F</span>
                    <input
                      type="number"
                      step={1}
                      value={Number(((tempC * 9) / 5 + 32).toFixed(2))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setTempC(((n - 32) * 5) / 9);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>K</span>
                    <input
                      type="number"
                      step={1}
                      value={Number((tempC + 273.15).toFixed(2))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setTempC(n - 273.15);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>°R</span>
                    <input
                      type="number"
                      step={1}
                      value={Number(((tempC * 9) / 5 + 491.67).toFixed(2))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setTempC(((n - 491.67) * 5) / 9);
                      }}
                      className={inpClass}
                    />
                  </label>
                </div>
              </div>

              <div className={`rounded-xl border p-3 ${cardClass}`}>
                <div className="mb-2 font-bold text-[#006B4E] dark:text-emerald-400">
                  {isTh ? 'กำลังความเย็น (Cooling Capacity / Power)' : 'Cooling Capacity / Power'}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <label className="flex items-center justify-between gap-1">
                    <span>kW</span>
                    <input
                      type="number"
                      step={0.5}
                      value={Number(powerKw.toFixed(3))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setPowerKw(n);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>W</span>
                    <input
                      type="number"
                      step={100}
                      value={Number((powerKw * 1000).toFixed(1))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setPowerKw(n / 1000);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>Btu/h</span>
                    <input
                      type="number"
                      step={500}
                      value={Number((powerKw * 3412.142).toFixed(1))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setPowerKw(n / 3412.142);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>TR</span>
                    <input
                      type="number"
                      step={0.5}
                      value={Number((powerKw / 3.51685).toFixed(3))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setPowerKw(n * 3.51685);
                      }}
                      className={inpClass}
                    />
                  </label>
                </div>
              </div>

              <div className={`rounded-xl border p-3 ${cardClass}`}>
                <div className="mb-2 font-bold text-[#006B4E] dark:text-emerald-400">
                  {isTh ? 'อัตราการไหลอากาศ (Airflow)' : 'Airflow Rate'}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <label className="flex items-center justify-between gap-1">
                    <span>L/s</span>
                    <input
                      type="number"
                      step={10}
                      value={Number(flowLs.toFixed(2))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setFlowLs(n);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>CFM</span>
                    <input
                      type="number"
                      step={50}
                      value={Number((flowLs / 0.471947).toFixed(1))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setFlowLs(n * 0.471947);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>m³/s</span>
                    <input
                      type="number"
                      step={0.05}
                      value={Number((flowLs / 1000).toFixed(4))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setFlowLs(n * 1000);
                      }}
                      className={inpClass}
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1">
                    <span>m³/hr</span>
                    <input
                      type="number"
                      step={50}
                      value={Number((flowLs * 3.6).toFixed(1))}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!Number.isNaN(n)) setFlowLs(n / 3.6);
                      }}
                      className={inpClass}
                    />
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
