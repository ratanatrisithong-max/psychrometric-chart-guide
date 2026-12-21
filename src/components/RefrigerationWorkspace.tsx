import React, { useMemo, useState } from 'react';
import {
  CompressorType,
  PLR_COEFFICIENTS,
  computeAcmCycle,
  computePartLoad,
  computeVcc,
} from '../lib/refrigeration';
import { UnitSystem } from '../lib/psychrometrics';
import { Language } from '../i18n/types';

interface RefrigerationWorkspaceProps {
  lang: Language;
  unit: UnitSystem;
  darkChrome: boolean;
}

export const RefrigerationWorkspace: React.FC<RefrigerationWorkspaceProps> = ({
  lang,
  unit,
  darkChrome,
}) => {
  const isTh = lang === 'th';
  const isSI = unit === 'SI';
  const hUnit = isSI ? 'kJ/kg' : 'Btu/lb';
  const tempUnit = isSI ? '°C' : '°F';
  const absUnit = isSI ? 'K' : '°R';
  const loadUnit = isSI ? 'kW' : 'Btu/hr';

  // --- 1. Vapor Compression Cycle (VCC) ---
  const [h1, setH1] = useState<number>(isSI ? 250 : 102.5);
  const [h2s, setH2s] = useState<number>(isSI ? 290 : 126.0);
  const [h3, setH3] = useState<number>(isSI ? 100 : 39.5);
  const [vccEtaC, setVccEtaC] = useState<number>(100);
  const [vccLoad, setVccLoad] = useState<number>(isSI ? 10 : 9000);
  const [vccRho1, setVccRho1] = useState<number>(isSI ? 12 : 0.48);
  const [tEvap, setTEvap] = useState<number>(isSI ? -15 : -20);
  const [tCond, setTCond] = useState<number>(isSI ? 40 : 100);
  const [hfEvap, setHfEvap] = useState<string>('');
  const [hgEvap, setHgEvap] = useState<string>('');

  const vccResult = useMemo(
    () =>
      computeVcc({
        unit,
        h1,
        h2s,
        h3,
        etaC: vccEtaC / 100,
        coolingLoad: vccLoad,
        rho1: vccRho1,
        tEvap,
        tCond,
        hfEvap: hfEvap !== '' && !Number.isNaN(Number(hfEvap)) ? Number(hfEvap) : undefined,
        hgEvap: hgEvap !== '' && !Number.isNaN(Number(hgEvap)) ? Number(hgEvap) : undefined,
      }),
    [unit, h1, h2s, h3, vccEtaC, vccLoad, vccRho1, tEvap, tCond, hfEvap, hgEvap]
  );

  // --- 2. Air Cycle Machine / Reversed Brayton (Aircraft ACM) ---
  const [acmT1, setAcmT1] = useState<number>(isSI ? 20 : 68);
  const [acmT3, setAcmT3] = useState<number>(isSI ? 50 : 122);
  const [acmPLow, setAcmPLow] = useState<number>(100);
  const [acmPHigh, setAcmPHigh] = useState<number>(200);
  const [acmGamma, setAcmGamma] = useState<number>(1.4);
  const [acmEtaC, setAcmEtaC] = useState<number>(75);
  const [acmEtaT, setAcmEtaT] = useState<number>(75);
  const [acmLoad, setAcmLoad] = useState<number>(0);

  const acmResult = useMemo(
    () =>
      computeAcmCycle({
        unit,
        t1: acmT1,
        t3: acmT3,
        pLow: acmPLow,
        pHigh: acmPHigh,
        gamma: acmGamma,
        etaC: acmEtaC / 100,
        etaT: acmEtaT / 100,
        coolingLoad: acmLoad,
      }),
    [unit, acmT1, acmT3, acmPLow, acmPHigh, acmGamma, acmEtaC, acmEtaT, acmLoad]
  );

  // --- 3. Part-Load Performance (PLR) ---
  const [compType, setCompType] = useState<CompressorType>('centrifugal');
  const [plrA, setPlrA] = useState<number>(PLR_COEFFICIENTS.centrifugal.a);
  const [plrB, setPlrB] = useState<number>(PLR_COEFFICIENTS.centrifugal.b);
  const [plrC, setPlrC] = useState<number>(PLR_COEFFICIENTS.centrifugal.c);
  const [qFull, setQFull] = useState<number>(500);
  const [qPart, setQPart] = useState<number>(300);
  const [ratedCop, setRatedCop] = useState<number>(3.6);

  const handleCompTypeChange = (next: CompressorType) => {
    setCompType(next);
    setPlrA(PLR_COEFFICIENTS[next].a);
    setPlrB(PLR_COEFFICIENTS[next].b);
    setPlrC(PLR_COEFFICIENTS[next].c);
  };

  const plrResult = useMemo(
    () => computePartLoad({ qFull, qPart, ratedCop, a: plrA, b: plrB, c: plrC }),
    [qFull, qPart, ratedCop, plrA, plrB, plrC]
  );

  const cardBg = 'studio-card rounded-xl';
  const inpBase = 'studio-input rounded-md px-2 py-1 text-right font-mono-num text-xs font-semibold outline-none';
  const inp = `w-24 ${inpBase}`;

  const numChange = (setter: (v: number) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const n = parseFloat(e.target.value);
    if (!Number.isNaN(n)) setter(n);
  };

  return (
    <div className="h-full overflow-y-auto px-3.5 py-4 pb-10 sm:px-5 sm:py-5 sm:pb-12">
      {/* Editorial Module Header */}
      <div className="mx-auto mb-4 flex max-w-7xl flex-wrap items-end justify-between gap-2 border-b border-[#e3ded2] pb-3 dark:border-[#28302c]">
        <div>
          <div className="font-mono-num text-[10.5px] font-semibold tracking-widest text-[#c2591a] uppercase dark:text-[#e58344]">
            MODULE 04 · THERMODYNAMIC CYCLES ({unit})
          </div>
          <h2 className="mt-0.5 text-lg font-bold tracking-tight sm:text-xl">
            {isTh
              ? 'วัฏจักรทำความเย็น, Aircraft ACM และภาระบางส่วน (PLR)'
              : 'Vapor Compression, Aircraft ACM & Part-Load Analysis'}
          </h2>
        </div>
        <p className="text-xs text-[#6b655c] dark:text-[#8d9691]">
          {isTh
            ? 'รองรับ P-h Chart, Reversed Brayton (Ideal/Actual) และสมการกำลังไฟฟ้าที่ภาระบางส่วน'
            : 'P-h VCC cycle, Reversed Brayton Air Cycle Machine, and quadratic chiller PLR'}
        </p>
      </div>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 lg:grid-cols-2">
        {/* CARD 1: Vapor Compression Cycle (VCC) */}
        <section className={`p-4 sm:p-5 ${cardBg}`}>
          <div className="mb-3.5 flex items-center gap-2 border-b border-[#ece7dc] pb-2.5 dark:border-[#252d29]">
            <span className="rounded bg-[#f2eee6] px-1.5 py-0.5 font-mono-num text-[10.5px] font-bold text-[#0f4c3a] dark:bg-[#212b26] dark:text-[#6ee7b7]">
              01
            </span>
            <h3 className="text-sm font-bold">
              {isTh
                ? 'วัฏจักรอัดไอ (Vapor Compression Cycle — P-h Chart)'
                : 'Vapor Compression Cycle (P-h Analysis)'}
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="flex items-center justify-between gap-1">
              <span>h₁ (Evap Exit, {hUnit})</span>
              <input type="number" step={0.5} value={h1} onChange={numChange(setH1)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>h₂ₛ (Comp Exit, {hUnit})</span>
              <input type="number" step={0.5} value={h2s} onChange={numChange(setH2s)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>h₃ = h₄ (Cond Exit)</span>
              <input type="number" step={0.5} value={h3} onChange={numChange(setH3)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>η_c ({isTh ? 'ประสิทธิภาพคอมฯ %' : 'Comp η_c %'})</span>
              <input type="number" min={10} max={100} step={1} value={vccEtaC} onChange={numChange(setVccEtaC)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>Q̇_L ({loadUnit})</span>
              <input type="number" min={0} step={100} value={vccLoad} onChange={numChange(setVccLoad)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>ρ₁ ({isSI ? 'kg/m³' : 'lb/ft³'})</span>
              <input type="number" min={0.01} step={0.05} value={vccRho1} onChange={numChange(setVccRho1)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>T_E ({tempUnit}, Carnot)</span>
              <input type="number" step={1} value={tEvap} onChange={numChange(setTEvap)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>T_C ({tempUnit}, Carnot)</span>
              <input type="number" step={1} value={tCond} onChange={numChange(setTCond)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="opacity-75">h_f (Evap, %Vapor)</span>
              <input
                type="text"
                inputMode="decimal"
                placeholder="optional"
                value={hfEvap}
                onChange={(e) => setHfEvap(e.target.value)}
                className={inp}
              />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="opacity-75">h_g (Evap, %Vapor)</span>
              <input
                type="text"
                inputMode="decimal"
                placeholder="optional"
                value={hgEvap}
                onChange={(e) => setHgEvap(e.target.value)}
                className={inp}
              />
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-xl border border-sky-500/35 bg-sky-50/75 p-3 font-mono-num text-xs dark:bg-sky-950/35">
            <div className="flex justify-between">
              <span className="opacity-75">q_L = h₁ - h₃</span>
              <b>{vccResult.qL.toFixed(2)} {hUnit}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-75">w_c = h₂ - h₁</span>
              <b>{vccResult.wActual.toFixed(2)} {hUnit}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-75">h₂,act</span>
              <b>{vccResult.h2Actual.toFixed(2)} {hUnit}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-75">q_H = h₂ - h₃</span>
              <b>{vccResult.qH.toFixed(2)} {hUnit}</b>
            </div>
            <div className="flex justify-between text-sm">
              <span className="font-bold text-[#006B4E] dark:text-emerald-300">COP</span>
              <b className="text-[#006B4E] dark:text-emerald-300">{vccResult.cop.toFixed(3)}</b>
            </div>
            <div className="flex justify-between text-sm">
              <span className="opacity-75">COP_Carnot</span>
              <b>{vccResult.copCarnot !== null ? vccResult.copCarnot.toFixed(3) : '—'}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-75">EER = 3.412·COP</span>
              <b>{vccResult.eer.toFixed(2)}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-75">% Vapor (x₄)</span>
              <b>
                {vccResult.vaporFractionPercent !== null
                  ? `${vccResult.vaporFractionPercent.toFixed(1)}%`
                  : '—'}
              </b>
            </div>
            <div className="flex justify-between border-t border-sky-400/25 pt-1">
              <span className="opacity-75">ṁ = Q̇_L / q_L</span>
              <b>
                {vccResult.massFlow.toFixed(2)} {isSI ? 'kg/s' : 'lb/hr'}
              </b>
            </div>
            <div className="flex justify-between border-t border-sky-400/25 pt-1">
              <span className="opacity-75">Vol = ṁ / ρ₁</span>
              <b>
                {vccResult.volumeFlow.toFixed(2)} {isSI ? 'm³/s' : 'ft³/hr'}
              </b>
            </div>
            <div className="col-span-2 flex justify-between font-bold text-sky-900 dark:text-sky-200">
              <span>Ẇ_c = Q̇_L / COP</span>
              <span>
                {vccResult.compressorPower.toFixed(1)} {loadUnit}
                {!isSI && ` (${vccResult.compressorPowerKw.toFixed(2)} kW)`}
              </span>
            </div>
          </div>
        </section>

        {/* CARD 2: Aircraft Air Cycle Machine / Reversed Brayton Cycle (ACM) */}
        <section className={`p-4 sm:p-5 ${cardBg}`}>
          <div className="mb-3.5 flex items-center gap-2 border-b border-[#ece7dc] pb-2.5 dark:border-[#252d29]">
            <span className="rounded bg-[#f2eee6] px-1.5 py-0.5 font-mono-num text-[10.5px] font-bold text-[#c2591a] dark:bg-[#2a211c] dark:text-[#e58344]">
              02
            </span>
            <h3 className="text-sm font-bold">
              {isTh
                ? 'วัฏจักรอากาศบนเครื่องบิน (Air Cycle Machine / Reversed Brayton)'
                : 'Aircraft Air Cycle Machine (Reversed Brayton)'}
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="flex items-center justify-between gap-1">
              <span>T₁ (Comp In, {tempUnit})</span>
              <input type="number" step={1} value={acmT1} onChange={numChange(setAcmT1)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>T₃ (Turb In, {tempUnit})</span>
              <input type="number" step={1} value={acmT3} onChange={numChange(setAcmT3)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>P_low (kPa / psia)</span>
              <input type="number" min={1} step={10} value={acmPLow} onChange={numChange(setAcmPLow)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>P_high (kPa / psia)</span>
              <input type="number" min={1} step={10} value={acmPHigh} onChange={numChange(setAcmPHigh)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>η_c ({isTh ? 'คอมเพรสเซอร์ %' : 'Comp η_c %'})</span>
              <input type="number" min={10} max={100} step={1} value={acmEtaC} onChange={numChange(setAcmEtaC)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>η_t ({isTh ? 'เทอร์ไบน์ %' : 'Turb η_t %'})</span>
              <input type="number" min={10} max={100} step={1} value={acmEtaT} onChange={numChange(setAcmEtaT)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>γ = C_p / C_v</span>
              <input type="number" step={0.01} value={acmGamma} onChange={numChange(setAcmGamma)} className={inp} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span>Q̇_L ({loadUnit}, opt.)</span>
              <input type="number" min={0} step={1} value={acmLoad} onChange={numChange(setAcmLoad)} className={inp} />
            </div>
          </div>

          <div className="studio-tray mt-3.5 grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-lg border-l-2 border-l-[#0f4c3a] p-3 font-mono-num text-xs dark:border-l-[#34d399]">
            <div className="flex justify-between">
              <span className="opacity-75">r_p = P_h / P_l</span>
              <b>{acmResult.pressureRatio.toFixed(3)}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-75">T₁ / T₃ ({absUnit})</span>
              <b>
                {acmResult.t1Abs.toFixed(1)} / {acmResult.t3Abs.toFixed(1)}
              </b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-75">T₂ₛ (Isentropic)</span>
              <b>{acmResult.t2sAbs.toFixed(2)} {absUnit}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-75">T₄ₛ (Isentropic)</span>
              <b>{acmResult.t4sAbs.toFixed(2)} {absUnit}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-75">T₂,act</span>
              <b>
                {acmResult.t2ActAbs.toFixed(2)} {absUnit} ({acmResult.t2Act.toFixed(1)}{tempUnit})
              </b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-75">T₄,act</span>
              <b>
                {acmResult.t4ActAbs.toFixed(2)} {absUnit} ({acmResult.t4Act.toFixed(1)}{tempUnit})
              </b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-75">T₁ - T₄,act</span>
              <b>{acmResult.deltaTRefrig.toFixed(2)} {absUnit}</b>
            </div>
            <div className="flex justify-between">
              <span className="opacity-75">q_L / w_net</span>
              <b>
                {acmResult.qL.toFixed(2)} / {acmResult.wNet.toFixed(2)}
              </b>
            </div>
            <div className="flex justify-between border-t border-emerald-500/30 pt-1.5 text-sm">
              <span className="opacity-75">COP_ideal</span>
              <b>{acmResult.copIdeal.toFixed(3)}</b>
            </div>
            <div className="flex justify-between border-t border-emerald-500/30 pt-1.5 text-sm font-bold text-[#006B4E] dark:text-emerald-300">
              <span>COP_actual</span>
              <span>{acmResult.copActual.toFixed(3)}</span>
            </div>
            {acmResult.massFlow !== null && (
              <div className="col-span-2 flex justify-between font-semibold">
                <span>ṁ = Q̇_L / q_L</span>
                <span>
                  {acmResult.massFlow.toFixed(3)} {isSI ? 'kg/s' : 'lb/hr'}
                </span>
              </div>
            )}
          </div>
        </section>

        {/* CARD 3: Part-Load Performance (PLR) */}
        <section className={`p-4 sm:p-5 lg:col-span-2 ${cardBg}`}>
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#ece7dc] pb-2.5 dark:border-[#252d29]">
            <div className="flex items-center gap-2">
              <span className="rounded bg-[#f2eee6] px-1.5 py-0.5 font-mono-num text-[10.5px] font-bold text-[#0f4c3a] dark:bg-[#212b26] dark:text-[#6ee7b7]">
                03
              </span>
              <h3 className="text-sm font-bold">
                {isTh
                  ? 'สมรรถนะที่ภาระบางส่วน (Part-Load Ratio — PLR)'
                  : 'Compressor Part-Load Performance (PLR)'}
              </h3>
            </div>

            <div
              className={`inline-flex rounded-lg border p-0.5 text-xs font-semibold ${
                darkChrome ? 'border-[#28302c] bg-[#101312]' : 'border-[#e3ded2] bg-[#f4f1ea]'
              }`}
            >
              {(['reciprocating', 'hermetic', 'centrifugal'] as CompressorType[]).map((ct) => (
                <button
                  key={ct}
                  type="button"
                  onClick={() => handleCompTypeChange(ct)}
                  className={`rounded-md px-2.5 py-1 capitalize ${
                    compType === ct
                      ? 'bg-[#0f4c3a] text-[#fcfbf8] dark:bg-[#2e9e79] dark:text-[#0c1411]'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  {ct}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3 lg:grid-cols-6">
            <div>
              <label className="mb-1 block text-[11px] opacity-75">Q̇_full (kW / TR)</label>
              <input type="number" min={0} step={10} value={qFull} onChange={numChange(setQFull)} className={`w-full ${inpBase}`} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] opacity-75">Q̇_part (kW / TR)</label>
              <input type="number" min={0} step={10} value={qPart} onChange={numChange(setQPart)} className={`w-full ${inpBase}`} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] opacity-75">Rated COP</label>
              <input type="number" min={0.1} step={0.1} value={ratedCop} onChange={numChange(setRatedCop)} className={`w-full ${inpBase}`} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] opacity-75">Coeff a</label>
              <input type="number" step={0.01} value={plrA} onChange={numChange(setPlrA)} className={`w-full ${inpBase}`} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] opacity-75">Coeff b</label>
              <input type="number" step={0.01} value={plrB} onChange={numChange(setPlrB)} className={`w-full ${inpBase}`} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] opacity-75">Coeff c</label>
              <input type="number" step={0.01} value={plrC} onChange={numChange(setPlrC)} className={`w-full ${inpBase}`} />
            </div>
          </div>

          <div className="studio-tray mt-3.5 grid grid-cols-2 gap-3 rounded-lg border-l-2 border-l-[#c2591a] p-3 font-mono-num text-xs sm:grid-cols-5">
            <div>
              <div className="text-[10px] opacity-65">PLR = Q̇_l / Q̇_full</div>
              <div className="text-sm font-bold">{plrResult.plr.toFixed(3)}</div>
            </div>
            <div>
              <div className="text-[10px] opacity-65">Ẇ_full = Q̇_full / COP</div>
              <div className="text-sm font-bold">{plrResult.wFull.toFixed(2)}</div>
            </div>
            <div>
              <div className="text-[10px] opacity-65">a + b·PLR + c·PLR²</div>
              <div className="text-sm font-bold">{plrResult.powerFraction.toFixed(4)}</div>
            </div>
            <div>
              <div className="text-[10px] opacity-65">Ẇ_c (Part Load)</div>
              <div className="text-sm font-bold text-[#c2591a] dark:text-[#e58344]">
                {plrResult.wPart.toFixed(2)}
              </div>
            </div>
            <div>
              <div className="text-[10px] opacity-65">Part-Load COP</div>
              <div className="text-sm font-bold text-[#0f4c3a] dark:text-[#6ee7b7]">
                {plrResult.copPart.toFixed(2)}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
