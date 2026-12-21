import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  CloudSun,
  Copy,
  Layers,
  Search,
  Sun,
  ThermometerSun,
  Users,
  X,
} from 'lucide-react';
import { UnitSystem } from '../lib/psychrometrics';
import { Language } from '../i18n/types';
import {
  AIR_FILM_TABLE,
  COMMON_MATERIALS_TABLE,
  DIRECTIONS_6,
  DIRECTIONS_8,
  DIRECTIONS_9,
  Direction6,
  Direction8,
  Direction9,
  FLAT_ROOF_NO_CEILING,
  FLAT_ROOF_WITH_CEILING,
  GLASS_CLF_NO_SHADE_MED,
  GLASS_CLF_WITH_SHADE,
  GLASS_CLTD_IP,
  GLASS_CLTD_SI,
  GLASS_U_VALUES,
  LM_MONTH_GROUPS,
  LM_TABLE_IP,
  LM_TABLE_SI,
  LmMonthGroup,
  MONTHS,
  OCCUPANTS_HEAT_TABLE,
  OVERHANG_LATS,
  OVERHANG_TABLE_611,
  OVERHANG_TIMES,
  OverhangTime,
  QUICK_FACTORS_TABLE,
  SHADING_COEFF_TABLE,
  SHGF_IP,
  SHGF_SHADED_SI,
  SHGF_SI,
  THAILAND_DESIGN_CITIES,
  WALL_CLTD_SI,
  WALL_CONSTRUCTION_GROUPS,
  WALL_GROUPS,
  WallGroup,
  getWallCltd,
} from '../lib/referenceTables';

export interface TableTransferPayload {
  token: number;
  label: string;
  // Card 2 (Conduction)
  surfaceType?: 'opaque' | 'glass';
  condU?: number;
  cltdTable?: number;
  cltdLm?: number;
  tOutMax?: number;
  dailyRange?: number;
  // Card 3 (Solar)
  sc?: number;
  solarClf?: number;
  shgfSun?: number;
  shgfShade?: number;
  slf?: number;
  // Card 4 (People)
  peopleShg?: number;
  peopleLhg?: number;
}

interface ReferenceTablesWorkspaceProps {
  lang: Language;
  unit: UnitSystem;
  darkChrome: boolean;
  onApplyToCoolingLoad: (payload: Omit<TableTransferPayload, 'token'>) => void;
}

type TableCategory = 'all' | 'cltd' | 'solar' | 'materials' | 'internal';

export const ReferenceTablesWorkspace: React.FC<ReferenceTablesWorkspaceProps> = ({
  lang,
  unit,
  darkChrome,
  onApplyToCoolingLoad,
}) => {
  const isTh = lang === 'th';
  const isSI = unit === 'SI';

  // Global search & category filter
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<TableCategory>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // --- Interactive Picker States ---
  // Wall CLTD
  const [wallGroup, setWallGroup] = useState<WallGroup>('E');
  const [wallDir, setWallDir] = useState<Direction8>('W');
  const [wallHour, setWallHour] = useState<number>(16);
  const [selectedWallU, setSelectedWallU] = useState<number | null>(2.84);

  // Flat Roof CLTD
  const [roofCeiling, setRoofCeiling] = useState<'with' | 'without'>('with');
  const [roofNo, setRoofNo] = useState<number>(9);
  const [roofHour, setRoofHour] = useState<number>(14);

  // Glass CLTD
  const [glassHour, setGlassHour] = useState<number>(16);

  // LM Picker
  const lmLats = Object.keys(isSI ? LM_TABLE_SI : LM_TABLE_IP);
  const [lmLat, setLmLat] = useState<string>(isSI ? '14°N (กรุงเทพฯ)' : '40°N');
  const [lmMonth, setLmMonth] = useState<LmMonthGroup>('Apr/Aug');
  const [lmDir, setLmDir] = useState<Direction6>('E/W');

  // Solar SHGF / SC / CLF / SLF Picker
  const shgfLats = Object.keys(isSI ? SHGF_SI : SHGF_IP);
  const [shgfLat, setShgfLat] = useState<string>(isSI ? '14°N (กรุงเทพฯ)' : '40°N');
  const [shgfMonthIdx, setShgfMonthIdx] = useState<number>(3); // Apr
  const [shgfDir, setShgfDir] = useState<Direction6>('E/W');

  const [scGlazingId, setScGlazingId] = useState<string>('single-clear');
  const [scShadeKey, setScShadeKey] = useState<
    'noShade' | 'venetianMed' | 'venetianLight' | 'rollerDark' | 'rollerLight' | 'rollerTranslucent'
  >('venetianLight');

  const [clfMode, setClfMode] = useState<'with_shade' | 'no_shade'>('with_shade');
  const [clfDir, setClfDir] = useState<Direction9>('W');
  const [clfHour, setClfHour] = useState<number>(16);

  const [ovLat, setOvLat] = useState<(typeof OVERHANG_LATS)[number]>('32°N');
  const [ovDir, setOvDir] = useState<Direction8>('W');
  const [ovTime, setOvTime] = useState<OverhangTime>('3 pm');

  // Ensure lat keys stay valid when switching SI <-> IP
  const safeLmLat = lmLats.includes(lmLat) ? lmLat : lmLats[isSI ? 1 : lmLats.length - 1];
  const safeShgfLat = shgfLats.includes(shgfLat) ? shgfLat : shgfLats[isSI ? 2 : shgfLats.length - 1];

  const copyText = (key: string, val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1500);
  };

  // --- Derived Smart Picker Values ---
  const wallCltdValue = getWallCltd(wallGroup, wallDir, wallHour, unit);
  const wallRow24 = useMemo(
    () => WALL_CLTD_SI[wallGroup][wallDir].map((v) => (isSI ? v : Math.round(v * 1.8))),
    [wallGroup, wallDir, isSI]
  );
  const wallMax = Math.max(...wallRow24);
  const wallPeakHour = wallRow24.indexOf(wallMax) + 1;

  const roofList = roofCeiling === 'with' ? FLAT_ROOF_WITH_CEILING : FLAT_ROOF_NO_CEILING;
  const roofRow = roofList.find((r) => r.no === roofNo) ?? roofList[0];
  const roofRow24 = useMemo(
    () => roofRow.cltdSI.map((v) => (isSI ? v : Math.round(v * 1.8))),
    [roofRow, isSI]
  );
  const roofCltdValue = roofRow24[Math.max(0, Math.min(23, roofHour - 1))];
  const roofU = isSI ? roofRow.uSI : roofRow.uIP;

  const glassCltdArr = isSI ? GLASS_CLTD_SI : GLASS_CLTD_IP;
  const glassCltdVal = glassCltdArr[Math.max(0, Math.min(23, glassHour - 1))];

  const lmVal = (isSI ? LM_TABLE_SI : LM_TABLE_IP)[safeLmLat][lmMonth][lmDir];

  const shgfTable = isSI ? SHGF_SI : SHGF_IP;
  const shgfSunVal = shgfTable[safeShgfLat][shgfDir][shgfMonthIdx];
  const shgfShadeVal = isSI
    ? SHGF_SHADED_SI[shgfDir][shgfMonthIdx]
    : shgfTable[safeShgfLat]['N'][shgfMonthIdx];

  const scRow = SHADING_COEFF_TABLE.find((r) => r.id === scGlazingId) ?? SHADING_COEFF_TABLE[0];
  const scVal = scRow[scShadeKey];

  const clfRow24 =
    clfMode === 'with_shade' ? GLASS_CLF_WITH_SHADE[clfDir] : GLASS_CLF_NO_SHADE_MED[clfDir];
  const clfVal = clfRow24[Math.max(0, Math.min(23, clfHour - 1))];

  const ovVal = OVERHANG_TABLE_611[ovLat][ovDir][ovTime];

  // --- Search Engine Filtering ---
  const q = query.trim().toLowerCase();
  const matchesQ = (...texts: string[]) =>
    !q || texts.some((t) => t.toLowerCase().includes(q));

  const filteredWalls = useMemo(
    () =>
      WALL_CONSTRUCTION_GROUPS.filter((w) =>
        matchesQ(w.descTh, w.descEn, `group ${w.group}`, w.group, 'ผนัง', 'wall', 'อิฐ', 'brick', 'คอนกรีต', 'concrete', 'บล็อก')
      ),
    [q]
  );

  const filteredCities = useMemo(
    () =>
      THAILAND_DESIGN_CITIES.filter((c) =>
        matchesQ(c.nameTh, c.nameEn, 'อากาศ', 'outdoor', 'design', 'ไทย', 'thailand', 'dr', 'daily range')
      ),
    [q]
  );

  const filteredAirFilms = useMemo(
    () =>
      AIR_FILM_TABLE.filter((r) =>
        matchesQ(r.positionTh, r.positionEn, r.flowDir, r.note, 'film', 'ฟิล์ม', 'อากาศ', 'ro', 'ri', 'ho', 'hi')
      ),
    [q]
  );

  const filteredMaterials = useMemo(
    () =>
      COMMON_MATERIALS_TABLE.filter((m) =>
        matchesQ(m.nameTh, m.nameEn, m.typicalNote, 'material', 'วัสดุ', 'conductivity', 'ฉนวน', 'ปูน', 'อิฐ', 'คอนกรีต')
      ),
    [q]
  );

  const filteredGlassU = useMemo(
    () =>
      GLASS_U_VALUES.filter((g) =>
        matchesQ(g.glazingTh, g.glazingEn, 'กระจก', 'glass', 'window', 'u-value', 'e-film')
      ),
    [q]
  );

  const filteredOccupants = useMemo(
    () =>
      OCCUPANTS_HEAT_TABLE.filter((o) =>
        matchesQ(o.activityTh, o.activityEn, o.application, 'คน', 'people', 'occupant', 'shg', 'lhg', 'นักเรียน', 'เครื่องบิน')
      ),
    [q]
  );

  const filteredQuickFactors = useMemo(
    () =>
      QUICK_FACTORS_TABLE.filter((f) =>
        matchesQ(f.itemTh, f.itemEn, f.valueText, f.note, f.category, 'ach', 'infiltration', 'vent', 'oa', 'fan', 'พัดลม', 'ไฟ', 'สี', 'color', '25.831', '62.1')
      ),
    [q]
  );

  // Instant Search Quick Matches across ALL tables when user types something
  const instantHits = useMemo(() => {
    if (!q) return [];
    const hits: { id: string; tag: string; title: string; value: string; copyVal: string }[] = [];
    for (const c of filteredCities.slice(0, 3)) {
      hits.push({
        id: `city-${c.id}`,
        tag: isTh ? 'สภาพอากาศไทย' : 'Thailand Weather',
        title: `${c.nameTh} (${c.latN}°N)`,
        value: `1% DB ${c.db1}°C / MWB ${c.mwb1}°C | DR ${c.dailyRange} K`,
        copyVal: String(c.db1),
      });
    }
    for (const w of filteredWalls.slice(0, 3)) {
      hits.push({
        id: `wall-${w.id}`,
        tag: `Wall Group ${w.group}`,
        title: isTh ? w.descTh : w.descEn,
        value: `Group ${w.group} • U = ${isSI ? w.uSI : w.uIP} ${isSI ? 'W/m²·K' : 'Btu/h·ft²·°F'}`,
        copyVal: String(isSI ? w.uSI : w.uIP),
      });
    }
    for (const o of filteredOccupants.slice(0, 3)) {
      hits.push({
        id: `occ-${o.id}`,
        tag: isTh ? 'โหลดคน' : 'Occupants',
        title: isTh ? o.activityTh : o.activityEn,
        value: isSI
          ? `SHG ${o.shgSI} W / LHG ${o.lhgSI} W`
          : `SHG ${o.shgIP} / LHG ${o.lhgIP} Btu/h`,
        copyVal: `${isSI ? o.shgSI : o.shgIP}`,
      });
    }
    for (const m of filteredMaterials.slice(0, 3)) {
      hits.push({
        id: `mat-${m.id}`,
        tag: isTh ? 'วัสดุ k' : 'Material k',
        title: isTh ? m.nameTh : m.nameEn,
        value: `k = ${m.kSI} W/m·K (${m.kIP_in} Btu·in/h·ft²·°F)`,
        copyVal: String(isSI ? m.kSI : m.kIP_in),
      });
    }
    for (const f of filteredQuickFactors.slice(0, 4)) {
      hits.push({
        id: `qf-${f.id}`,
        tag: f.category === 'vent' ? 'Vent OA' : f.category === 'infiltration' ? 'Infiltration' : 'Allowance',
        title: isTh ? f.itemTh : f.itemEn,
        value: f.valueText,
        copyVal: f.valueText,
      });
    }
    return hits.slice(0, 8);
  }, [q, filteredCities, filteredWalls, filteredOccupants, filteredMaterials, filteredQuickFactors, isTh, isSI]);

  const showCltd =
    (category === 'all' || category === 'cltd') &&
    (!q ||
      matchesQ('cltd', 'wall', 'roof', 'glass', 'lm', 'ผนัง', 'หลังคา', 'กระจก', 'ละติจูด', 'ทิศ', 'อิฐ', 'คอนกรีต') ||
      filteredWalls.length > 0);
  const showSolar =
    (category === 'all' || category === 'solar') &&
    (!q ||
      matchesQ('solar', 'shgf', 'sc', 'clf', 'slf', 'overhang', 'กันสาด', 'ม่าน', 'มู่ลี่', 'รังสี', 'แดด', 'กระจก', 'บ่าย', 'ทิศ'));
  const showMaterials =
    (category === 'all' || category === 'materials') &&
    (!q || filteredAirFilms.length > 0 || filteredMaterials.length > 0 || filteredGlassU.length > 0);
  const showInternal =
    (category === 'all' || category === 'internal') &&
    (!q || filteredCities.length > 0 || filteredOccupants.length > 0 || filteredQuickFactors.length > 0);

  const cardBg = 'studio-card rounded-xl';
  const subBg = 'studio-tray rounded-lg';
  const selClass = 'studio-input rounded-lg px-2 py-1.5 text-xs font-semibold outline-none';

  const uUnit = isSI ? 'W/m²·K' : 'Btu/h·ft²·°F';
  const cltdUnit = isSI ? 'K (°C)' : '°F';
  const shgfUnit = isSI ? 'W/m²' : 'Btu/h·ft²';

  return (
    <div className="h-full overflow-y-auto px-3.5 py-4 pb-10 sm:px-5 sm:py-5 sm:pb-12">
      <div className="mx-auto max-w-7xl space-y-4">
        {/* Editorial Module Header */}
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[#e3ded2] pb-3 dark:border-[#28302c]">
          <div>
            <div className="font-mono-num text-[10.5px] font-semibold tracking-widest text-[#c2591a] uppercase dark:text-[#e58344]">
              MODULE 03 · DESIGN DATA &amp; LOOKUP ENGINE ({unit})
            </div>
            <h2 className="mt-0.5 text-lg font-bold tracking-tight sm:text-xl">
              {isTh ? 'ตารางเปิดค่ามาตรฐาน & ระบบค้นหาด่วน' : 'Engineering Data Tables & Smart Lookup'}
            </h2>
          </div>
          <p className="text-xs text-[#6b655c] dark:text-[#8d9691]">
            {isTh
              ? 'ค้นหาหรือเลือกพารามิเตอร์แล้วกดส่งค่าข้ามไปคำนวณในหน้า 02 ภาระความเย็นได้ทันที'
              : 'Search or pick parameters directly — send values straight to Cooling Load in one click'}
          </p>
        </div>

        {/* TOP SEARCH ENGINE + CATEGORY PILLS */}
        <section className={`p-3.5 sm:p-4 ${cardBg}`}>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#0f4c3a] dark:text-[#6ee7b7]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  isTh
                    ? 'ค้นหาค่าจากทุกตารางทันที... เช่น กรุงเทพ, อิฐ, หลังคา, ม่าน, คน, SHGF, CLTD, LM, SLF, ฟิล์ม, 25.831, ACH'
                    : 'Search across all HVAC tables... e.g., Bangkok, brick, roof, blinds, office, SHGF, CLTD, LM, SLF, film, ACH'
                }
                className="studio-input w-full rounded-lg py-2 pr-9 pl-9 text-xs font-medium outline-none sm:text-sm"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 opacity-60 hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
              {(
                [
                  { id: 'all', label: isTh ? 'ทั้งหมด' : 'All Tables' },
                  { id: 'cltd', label: isTh ? 'CLTD & LM' : 'CLTD & LM' },
                  { id: 'solar', label: 'SHGF / SC / CLF / SLF' },
                  { id: 'materials', label: isTh ? 'วัสดุ / ฟิล์ม / U กระจก' : 'Materials / Films / U' },
                  { id: 'internal', label: isTh ? 'คน / Vent / ACH / ไทย' : 'People / Vent / Cities' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  className={`rounded-lg px-2.5 py-1.5 transition-colors ${
                    category === c.id
                      ? 'bg-[#0f4c3a] text-[#fcfbf8] dark:bg-[#2e9e79] dark:text-[#0c1411]'
                      : darkChrome
                        ? 'bg-[#1e2421] text-[#b6beb9] hover:bg-[#262f2b]'
                        : 'bg-[#f4f1ea] text-[#57524b] hover:bg-[#eae5da]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          {/* Instant Quick Search Matches */}
          {instantHits.length > 0 && (
            <div className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-200/70 pt-3 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800">
              {instantHits.map((hit) => (
                <div
                  key={hit.id}
                  className={`flex items-start justify-between gap-2 rounded-xl border p-2.5 text-xs ${subBg}`}
                >
                  <div className="min-w-0">
                    <span className="inline-block rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-[#006B4E] dark:bg-emerald-950 dark:text-emerald-300">
                      {hit.tag}
                    </span>
                    <div className="mt-1 truncate font-semibold" title={hit.title}>
                      {hit.title}
                    </div>
                    <div className="font-mono-num text-[11px] font-bold text-[#006B4E] dark:text-emerald-400">
                      {hit.value}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(hit.id, hit.copyVal)}
                    title={isTh ? 'คัดลอกค่า' : 'Copy value'}
                    className="shrink-0 rounded-md p-1 opacity-70 hover:bg-emerald-500/15 hover:opacity-100"
                  >
                    {copiedKey === hit.id ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ================================================================
            SECTION 1: SMART CLTD & LM FINDER (Wall, Roof, Glass, LM)
           ================================================================ */}
        {showCltd && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* 1A: Smart Wall CLTD Finder + Wall Group Lookup */}
            <section className={`p-4 sm:p-5 ${cardBg}`}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-[#006B4E]" />
                  <h2 className="text-sm font-bold">
                    {isTh
                      ? `1. ตัวช่วยเปิดค่า Wall CLTD (${isSI ? 'ตาราง 2.2–2.3 SI' : 'Table 6.2–6.3 IP'})`
                      : `1. Smart Wall CLTD Finder (${isSI ? 'SI' : 'IP'})`}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onApplyToCoolingLoad({
                      label: `Wall Group ${wallGroup} (${wallDir} ${String(wallHour).padStart(2, '0')}:00)`,
                      surfaceType: 'opaque',
                      cltdTable: wallCltdValue,
                      ...(selectedWallU ? { condU: selectedWallU } : {}),
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-[#006B4E] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#00553E]"
                >
                  <span>{isTh ? 'ส่ง CLTD ไปการ์ด 2' : 'Send to Card 2'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Selectors: Group, Direction, Solar Time */}
              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-1 text-[11px]">
                  <span className="font-semibold opacity-75">Wall Group</span>
                  <select
                    value={wallGroup}
                    onChange={(e) => setWallGroup(e.target.value as WallGroup)}
                    className={`w-full ${selClass}`}
                  >
                    {WALL_GROUPS.map((g) => (
                      <option key={g} value={g}>
                        Group {g}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-[11px]">
                  <span className="font-semibold opacity-75">{isTh ? 'ทิศผนัง' : 'Direction'}</span>
                  <select
                    value={wallDir}
                    onChange={(e) => setWallDir(e.target.value as Direction8)}
                    className={`w-full ${selClass}`}
                  >
                    {DIRECTIONS_8.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-[11px]">
                  <span className="font-semibold opacity-75">{isTh ? 'เวลาสุริยะ' : 'Solar Time'}</span>
                  <select
                    value={wallHour}
                    onChange={(e) => setWallHour(Number(e.target.value))}
                    className={`w-full ${selClass}`}
                  >
                    {Array.from({ length: 24 }, (_, i) => i + 1).map((h) => (
                      <option key={h} value={h}>
                        {String(h).padStart(2, '0')}:00
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Big Instant Readout */}
              <div className="studio-tray mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border-l-2 border-l-[#0f4c3a] p-3 dark:border-l-[#34d399]">
                <div>
                  <div className="text-[10.5px] font-semibold opacity-70">
                    Wall CLTD (Group {wallGroup} • {wallDir} • {String(wallHour).padStart(2, '0')}:00)
                  </div>
                  <div className="font-mono-num text-2xl font-extrabold text-[#0f4c3a] dark:text-[#6ee7b7]">
                    {wallCltdValue} <span className="text-xs font-semibold">{cltdUnit}</span>
                  </div>
                </div>
                <div className="text-right font-mono-num text-[11px]">
                  <div>
                    Peak: <b>{wallMax}</b> @ {String(wallPeakHour).padStart(2, '0')}:00
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText('wall-cltd', String(wallCltdValue))}
                    className="mt-1 inline-flex items-center gap-1 rounded-md border border-[#d6cfc0] bg-[#fcfbf8] px-2 py-0.5 text-[11px] font-semibold text-[#0f4c3a] hover:bg-[#edf4f0] dark:border-[#2e3833] dark:bg-[#161a18] dark:text-[#6ee7b7]"
                  >
                    {copiedKey === 'wall-cltd' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedKey === 'wall-cltd' ? (isTh ? 'คัดลอกแล้ว' : 'Copied') : (isTh ? 'คัดลอก' : 'Copy')}</span>
                  </button>
                </div>
              </div>

              {/* 24-Hour Highlight Strip (Click any hour!) */}
              <div className="mt-2.5">
                <div className="mb-1 text-[10.5px] opacity-70">
                  {isTh ? 'แถบค่าทั้ง 24 ชม. (คลิกชั่วโมงเพื่อเลือก):' : 'Full 24h strip (click any hour):'}
                </div>
                <div className="grid grid-cols-12 gap-1 font-mono-num text-[10px]">
                  {wallRow24.map((val, idx) => {
                    const hr = idx + 1;
                    const active = hr === wallHour;
                    return (
                      <button
                        key={hr}
                        type="button"
                        onClick={() => setWallHour(hr)}
                        className={`rounded border py-1 text-center transition-colors ${
                          active
                            ? 'border-[#0f4c3a] bg-[#0f4c3a] font-bold text-[#fcfbf8] dark:border-[#2e9e79] dark:bg-[#2e9e79] dark:text-[#0c1411]'
                            : darkChrome
                              ? 'border-[#252d29] bg-[#141816] hover:border-[#37423c]'
                              : 'border-[#e3ded2] bg-[#f7f4ed] hover:border-[#0f4c3a]/50'
                        }`}
                      >
                        <div className="text-[9px] opacity-65">{String(hr).padStart(2, '0')}</div>
                        <div>{val}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Wall Group Picker List */}
              <div className="mt-3">
                <div className="mb-1 text-[11px] font-bold opacity-80">
                  {isTh ? 'เลือกชนิดผนังเพื่อระบุ Group & ค่า U อัตโนมัติ:' : 'Pick Wall Type to auto-select Group & U:'}
                </div>
                <div className="max-h-44 space-y-1 overflow-y-auto pr-1 text-xs">
                  {filteredWalls.map((w) => {
                    const uVal = isSI ? w.uSI : w.uIP;
                    const active = wallGroup === w.group && selectedWallU === uVal;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => {
                          setWallGroup(w.group);
                          setSelectedWallU(uVal);
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left transition-colors ${
                          active
                            ? 'border-[#006B4E] bg-emerald-50/70 dark:bg-emerald-950/40'
                            : `${subBg} hover:border-emerald-400`
                        }`}
                      >
                        <span className="min-w-0 truncate">{isTh ? w.descTh : w.descEn}</span>
                        <span className="flex shrink-0 items-center gap-1.5 font-mono-num text-[11px]">
                          <span className="rounded bg-[#006B4E] px-1.5 py-0.5 font-bold text-white">
                            {w.group}
                          </span>
                          <span className="opacity-80">U={uVal}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* 1B: Smart Flat Roof CLTD + Glass CLTD + LM Correction */}
            <div className="space-y-4">
              {/* Flat Roof CLTD */}
              <section className={`p-4 sm:p-5 ${cardBg}`}>
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ThermometerSun className="h-4 w-4 text-orange-600" />
                    <h2 className="text-sm font-bold">
                      {isTh
                        ? `2. หลังคาเรียบ Flat Roof CLTD (${isSI ? 'ตาราง 2.1 SI' : 'Table 6.1 IP'})`
                        : `2. Flat Roof CLTD (${isSI ? 'SI' : 'IP'})`}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onApplyToCoolingLoad({
                        label: `Roof #${roofRow.no} (${String(roofHour).padStart(2, '0')}:00)`,
                        surfaceType: 'opaque',
                        condU: roofU,
                        cltdTable: roofCltdValue,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-orange-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-orange-700"
                  >
                    <span>{isTh ? 'ส่ง U+CLTD ไปการ์ด 2' : 'Send to Card 2'}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div
                    className={`inline-flex rounded-lg p-0.5 text-[11px] font-semibold ${
                      darkChrome ? 'bg-slate-800' : 'bg-slate-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setRoofCeiling('with')}
                      className={`flex-1 rounded-md px-2 py-1 ${
                        roofCeiling === 'with' ? 'bg-[#006B4E] text-white' : 'opacity-70'
                      }`}
                    >
                      {isTh ? 'มีฝ้าเพดาน' : 'With Ceiling'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRoofCeiling('without')}
                      className={`flex-1 rounded-md px-2 py-1 ${
                        roofCeiling === 'without' ? 'bg-[#006B4E] text-white' : 'opacity-70'
                      }`}
                    >
                      {isTh ? 'ไม่มีฝ้า' : 'No Ceiling'}
                    </button>
                  </div>

                  <select
                    value={roofNo}
                    onChange={(e) => setRoofNo(Number(e.target.value))}
                    className={selClass}
                  >
                    {roofList.map((r) => (
                      <option key={r.no} value={r.no}>
                        #{r.no} {isTh ? r.descTh : r.descEn}
                      </option>
                    ))}
                  </select>

                  <select
                    value={roofHour}
                    onChange={(e) => setRoofHour(Number(e.target.value))}
                    className={selClass}
                  >
                    {Array.from({ length: 24 }, (_, i) => i + 1).map((h) => (
                      <option key={h} value={h}>
                        {isTh ? 'เวลา' : 'Hour'} {String(h).padStart(2, '0')}:00
                      </option>
                    ))}
                  </select>
                </div>

                <div className="studio-tray mt-2.5 flex items-center justify-between rounded-lg border-l-2 border-l-[#c2591a] px-3 py-2.5 font-mono-num">
                  <div>
                    <span className="text-[10.5px] opacity-70">CLTD = </span>
                    <span className="text-xl font-extrabold text-[#c2591a] dark:text-[#e58344]">
                      {roofCltdValue}
                    </span>{' '}
                    <span className="text-xs">{cltdUnit}</span>
                  </div>
                  <div className="text-xs">
                    U = <b className="text-[#0f4c3a] dark:text-[#6ee7b7]">{roofU}</b> {uUnit}
                  </div>
                </div>
              </section>

              {/* LM Correction + Glass CLTD */}
              <section className={`p-4 sm:p-5 ${cardBg}`}>
                <h2 className="mb-2.5 text-sm font-bold">
                  {isTh
                    ? `3. ตัวปรับแก้ละติจูด/เดือน LM (${isSI ? 'ตาราง 2.4 SI' : 'Table 6.4 IP'}) & กระจก Glass CLTD`
                    : `3. Latitude/Month LM (${isSI ? 'SI' : 'IP'}) & Glass Conduction CLTD`}
                </h2>

                {/* LM Controls */}
                <div className="grid grid-cols-3 gap-2">
                  <label className="space-y-1 text-[11px]">
                    <span className="font-semibold opacity-75">{isTh ? 'ละติจูด' : 'Latitude'}</span>
                    <select
                      value={safeLmLat}
                      onChange={(e) => setLmLat(e.target.value)}
                      className={`w-full ${selClass}`}
                    >
                      {lmLats.map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-[11px]">
                    <span className="font-semibold opacity-75">{isTh ? 'เดือน' : 'Month'}</span>
                    <select
                      value={lmMonth}
                      onChange={(e) => setLmMonth(e.target.value as LmMonthGroup)}
                      className={`w-full ${selClass}`}
                    >
                      {LM_MONTH_GROUPS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-[11px]">
                    <span className="font-semibold opacity-75">{isTh ? 'ทิศ' : 'Direction'}</span>
                    <select
                      value={lmDir}
                      onChange={(e) => setLmDir(e.target.value as Direction6)}
                      className={`w-full ${selClass}`}
                    >
                      {DIRECTIONS_6.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="studio-tray mt-2.5 flex items-center justify-between rounded-lg border-l-2 border-l-[#0f4c3a] px-3 py-2 dark:border-l-[#34d399]">
                  <div className="font-mono-num">
                    <span className="text-[11px] opacity-70">LM ({safeLmLat}, {lmMonth}, {lmDir}) = </span>
                    <span className="text-lg font-extrabold text-[#0f4c3a] dark:text-[#6ee7b7]">
                      {lmVal > 0 ? `+${lmVal}` : lmVal}
                    </span>{' '}
                    <span className="text-xs">{cltdUnit}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onApplyToCoolingLoad({
                        label: `LM = ${lmVal}`,
                        surfaceType: 'opaque',
                        cltdLm: lmVal,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0f4c3a] px-2.5 py-1 text-xs font-semibold text-[#fcfbf8] hover:bg-[#0a382b] dark:bg-[#2e9e79] dark:text-[#0c1411]"
                  >
                    <span>{isTh ? 'ส่ง LM ไปการ์ด 2' : 'Send LM'}</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>

                {/* Glass CLTD Controls */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-3 dark:border-slate-800">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold">
                      {isTh ? 'Glass CLTD ที่เวลา:' : 'Glass CLTD @ Hour:'}
                    </span>
                    <select
                      value={glassHour}
                      onChange={(e) => setGlassHour(Number(e.target.value))}
                      className={selClass}
                    >
                      {Array.from({ length: 24 }, (_, i) => i + 1).map((h) => (
                        <option key={h} value={h}>
                          {String(h).padStart(2, '0')}:00
                        </option>
                      ))}
                    </select>
                    <span className="font-mono-num text-base font-extrabold text-[#006B4E] dark:text-emerald-300">
                      {glassCltdVal} {cltdUnit}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onApplyToCoolingLoad({
                        label: `Glass CLTD (${String(glassHour).padStart(2, '0')}:00)`,
                        surfaceType: 'glass',
                        cltdTable: glassCltdVal,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#006B4E] px-2.5 py-1 text-xs font-semibold text-[#006B4E] hover:bg-emerald-50 dark:border-emerald-500 dark:text-emerald-300 dark:hover:bg-emerald-950/40"
                  >
                    <span>{isTh ? 'ส่ง Glass CLTD ไปการ์ด 2' : 'Send Glass CLTD'}</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </section>
            </div>
          </div>
        )}

        {/* ================================================================
            SECTION 2: SMART SOLAR FINDER (SHGF + SC + CLF + Overhang SLF)
           ================================================================ */}
        {showSolar && (
          <section className={`p-4 sm:p-5 ${cardBg}`}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sun className="h-4 w-4 text-[#c2591a]" />
                <h2 className="text-sm font-bold">
                  {isTh
                    ? `4. ตัวช่วยเปิดค่ารังสีอาทิตย์ครบชุด — SHGF + SC + CLF + กันสาด SLF (${isSI ? 'ตาราง 2.5–2.7 SI' : 'Table 6.6–6.11 IP'})`
                    : `4. Complete Solar Lookup — SHGF + SC + CLF + Overhang SLF (${isSI ? 'SI' : 'IP'})`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() =>
                  onApplyToCoolingLoad({
                    label: `Solar (${safeShgfLat}, ${MONTHS[shgfMonthIdx]}, ${clfDir} ${String(clfHour).padStart(2, '0')}:00)`,
                    shgfSun: shgfSunVal,
                    shgfShade: shgfShadeVal,
                    sc: scVal,
                    solarClf: clfVal,
                    ...(ovVal !== null && ovVal > 0 ? { slf: ovVal } : {}),
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
              >
                <span>{isTh ? 'ส่ง SHGF + SC + CLF ไปการ์ด 3' : 'Send All Solar Values to Card 3'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
              {/* SHGF */}
              <div className={`space-y-2 rounded-xl border p-3 ${subBg}`}>
                <div className="text-xs font-bold text-amber-700 dark:text-amber-300">
                  A. SHGF ({shgfUnit})
                </div>
                <select value={safeShgfLat} onChange={(e) => setShgfLat(e.target.value)} className={`w-full ${selClass}`}>
                  {shgfLats.map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-1.5">
                  <select value={shgfMonthIdx} onChange={(e) => setShgfMonthIdx(Number(e.target.value))} className={selClass}>
                    {MONTHS.map((m, i) => (
                      <option key={m} value={i}>{m}</option>
                    ))}
                  </select>
                  <select value={shgfDir} onChange={(e) => setShgfDir(e.target.value as Direction6)} className={selClass}>
                    {DIRECTIONS_6.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div className="rounded-lg bg-amber-100/70 p-2 font-mono-num dark:bg-amber-950/40">
                  <div className="flex items-center justify-between text-xs">
                    <span className="opacity-75">{isTh ? 'โดนแดด:' : 'Sunlit:'}</span>
                    <b className="text-base text-amber-800 dark:text-amber-200">{shgfSunVal}</b>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="opacity-75">{isTh ? 'ในร่ม/กันสาด:' : 'Shaded:'}</span>
                    <b>{shgfShadeVal}</b>
                  </div>
                </div>
              </div>

              {/* SC */}
              <div className={`space-y-2 rounded-xl border p-3 ${subBg}`}>
                <div className="text-xs font-bold text-amber-700 dark:text-amber-300">
                  B. Shading Coeff (SC — Table 6.7)
                </div>
                <select value={scGlazingId} onChange={(e) => setScGlazingId(e.target.value)} className={`w-full ${selClass}`}>
                  {SHADING_COEFF_TABLE.map((r) => (
                    <option key={r.id} value={r.id}>
                      {isTh ? r.glazingTh : r.glazingEn}
                    </option>
                  ))}
                </select>
                <select
                  value={scShadeKey}
                  onChange={(e) => setScShadeKey(e.target.value as typeof scShadeKey)}
                  className={`w-full ${selClass}`}
                >
                  <option value="noShade">{isTh ? 'ไม่มีม่าน (Without Shading)' : 'Without Shading'}</option>
                  <option value="venetianMed">{isTh ? 'มู่ลี่ สีกลาง (Venetian Med)' : 'Venetian Blinds — Medium'}</option>
                  <option value="venetianLight">{isTh ? 'มู่ลี่ สีอ่อน (Venetian Light)' : 'Venetian Blinds — Light'}</option>
                  <option value="rollerDark">{isTh ? 'ม่านม้วนทึบ สีเข้ม' : 'Roller Opaque — Dark'}</option>
                  <option value="rollerLight">{isTh ? 'ม่านม้วนทึบ สีอ่อน' : 'Roller Opaque — Light'}</option>
                  <option value="rollerTranslucent">{isTh ? 'ม่านม้วนโปร่งแสง สีอ่อน' : 'Roller Translucent — Light'}</option>
                </select>
                <div className="rounded-lg bg-amber-100/70 p-2 font-mono-num dark:bg-amber-950/40">
                  <div className="flex items-center justify-between text-xs">
                    <span className="opacity-75">SC =</span>
                    <b className="text-lg text-amber-800 dark:text-amber-200">{scVal.toFixed(2)}</b>
                  </div>
                </div>
              </div>

              {/* CLF */}
              <div className={`space-y-2 rounded-xl border p-3 ${subBg}`}>
                <div className="text-xs font-bold text-amber-700 dark:text-amber-300">
                  C. Solar CLF ({isSI ? 'ตาราง 2.6–2.7' : 'Table 6.10'})
                </div>
                <select
                  value={clfMode}
                  onChange={(e) => setClfMode(e.target.value as 'with_shade' | 'no_shade')}
                  className={`w-full ${selClass}`}
                >
                  <option value="with_shade">{isTh ? 'มีม่าน/มู่ลี่ภายใน (With Shading)' : 'With Interior Shading'}</option>
                  <option value="no_shade">{isTh ? 'ไม่มีม่าน — อาคารมวลปานกลาง' : 'No Shading (Medium Const.)'}</option>
                </select>
                <div className="grid grid-cols-2 gap-1.5">
                  <select value={clfDir} onChange={(e) => setClfDir(e.target.value as Direction9)} className={selClass}>
                    {DIRECTIONS_9.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                  <select value={clfHour} onChange={(e) => setClfHour(Number(e.target.value))} className={selClass}>
                    {Array.from({ length: 24 }, (_, i) => i + 1).map((h) => (
                      <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>
                    ))}
                  </select>
                </div>
                <div className="rounded-lg bg-amber-100/70 p-2 font-mono-num dark:bg-amber-950/40">
                  <div className="flex items-center justify-between text-xs">
                    <span className="opacity-75">CLF =</span>
                    <b className="text-lg text-amber-800 dark:text-amber-200">{clfVal.toFixed(2)}</b>
                  </div>
                </div>
              </div>

              {/* Overhang SLF (Table 6.11) */}
              <div className={`space-y-2 rounded-xl border p-3 ${subBg}`}>
                <div className="text-xs font-bold text-amber-700 dark:text-amber-300">
                  D. กันสาด SLF (Table 6.11)
                </div>
                <select
                  value={ovLat}
                  onChange={(e) => setOvLat(e.target.value as (typeof OVERHANG_LATS)[number])}
                  className={`w-full ${selClass}`}
                >
                  {OVERHANG_LATS.map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-1.5">
                  <select value={ovDir} onChange={(e) => setOvDir(e.target.value as Direction8)} className={selClass}>
                    {DIRECTIONS_8.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                  <select value={ovTime} onChange={(e) => setOvTime(e.target.value as OverhangTime)} className={selClass}>
                    {OVERHANG_TIMES.map((tm) => (
                      <option key={tm} value={tm}>{tm}</option>
                    ))}
                  </select>
                </div>
                <div className="rounded-lg bg-amber-100/70 p-2 font-mono-num dark:bg-amber-950/40">
                  <div className="flex items-center justify-between text-xs">
                    <span className="opacity-75">SLF =</span>
                    <b className="text-base text-amber-800 dark:text-amber-200">
                      {ovVal === null
                        ? isTh ? 'ร่มสนิท (—)' : 'Full Shade'
                        : ovVal < 0
                          ? isTh ? 'กันไม่ได้ (*)' : 'Not Effective'
                          : ovVal.toFixed(2)}
                    </b>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ================================================================
            SECTION 3: MATERIALS, AIR FILMS & GLASS U-VALUES
           ================================================================ */}
        {showMaterials && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Air Films + Glass U */}
            <section className={`p-4 sm:p-5 ${cardBg}`}>
              <div className="mb-2.5 flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#006B4E]" />
                <h2 className="text-sm font-bold">
                  {isTh ? '5. ค่าฟิล์มอากาศ (Surface Air Films — Table 10) & ค่า U กระจก (Table A.8)' : '5. Surface Air Films & Glass U-Values'}
                </h2>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[10.5px] opacity-70 dark:border-slate-700">
                      <th className="py-1.5 pr-2">{isTh ? 'ตำแหน่งผิว' : 'Surface'}</th>
                      <th className="px-1.5 py-1.5 text-right">h (SI)</th>
                      <th className="px-1.5 py-1.5 text-right">R (SI)</th>
                      <th className="px-1.5 py-1.5 text-right">h (IP)</th>
                      <th className="py-1.5 pl-1.5 text-right">R (IP)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800">
                    {filteredAirFilms.map((r) => (
                      <tr key={r.id}>
                        <td className="py-1.5 pr-2">
                          <div className="font-medium">{isTh ? r.positionTh : r.positionEn}</div>
                        </td>
                        <td className="px-1.5 py-1.5 text-right font-mono-num">{r.hSI}</td>
                        <td className="px-1.5 py-1.5 text-right font-mono-num font-bold text-[#006B4E] dark:text-emerald-400">
                          {r.rSI}
                        </td>
                        <td className="px-1.5 py-1.5 text-right font-mono-num">{r.hIP}</td>
                        <td className="py-1.5 pl-1.5 text-right font-mono-num font-bold">{r.rIP}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Glass U-Values */}
              <div className="mt-3 border-t border-slate-200/70 pt-3 dark:border-slate-800">
                <div className="mb-1.5 text-xs font-bold opacity-80">
                  {isTh ? 'ค่า U กระจกแนวตั้ง (Table A.8 / ตาราง 2.8)' : 'Vertical Glass U-Values (Table A.8)'}
                </div>
                <div className="space-y-1 text-xs">
                  {filteredGlassU.map((g) => (
                    <div
                      key={g.id}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 ${subBg}`}
                    >
                      <span className="font-medium">{isTh ? g.glazingTh : g.glazingEn}</span>
                      <div className="flex items-center gap-2 font-mono-num text-[11px]">
                        <span>
                          SI: <b className="text-[#006B4E] dark:text-emerald-300">{g.uSI}</b>
                        </span>
                        <span className="opacity-80">
                          IP (Sum): Al <b>{g.alSummerIP}</b> / Wood <b>{g.woodSummerIP}</b>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Common Building Material Thermal Conductivity k */}
            <section className={`p-4 sm:p-5 ${cardBg}`}>
              <h2 className="mb-2.5 text-sm font-bold">
                {isTh ? '6. ค่าการนำความร้อนวัสดุยอดนิยม (Thermal Conductivity k)' : '6. Common Building Material Conductivity (k)'}
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[10.5px] opacity-70 dark:border-slate-700">
                      <th className="py-1.5 pr-2">{isTh ? 'วัสดุ' : 'Material'}</th>
                      <th className="px-1.5 py-1.5 text-right">k (W/m·K)</th>
                      <th className="px-1.5 py-1.5 text-right">k (IP in.)</th>
                      <th className="py-1.5 pl-2">{isTh ? 'หมายเหตุ' : 'Note'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800">
                    {filteredMaterials.map((m) => (
                      <tr key={m.id}>
                        <td className="py-1.5 pr-2 font-medium">{isTh ? m.nameTh : m.nameEn}</td>
                        <td className="px-1.5 py-1.5 text-right font-mono-num font-bold text-[#006B4E] dark:text-emerald-400">
                          {m.kSI}
                        </td>
                        <td className="px-1.5 py-1.5 text-right font-mono-num">{m.kIP_in}</td>
                        <td className="py-1.5 pl-2 text-[11px] opacity-75">{m.typicalNote}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* ================================================================
            SECTION 4: OCCUPANTS, THAILAND CITIES, VENTILATION & INFILTRATION
           ================================================================ */}
        {showInternal && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Occupants Heat Gain */}
            <section className={`p-4 sm:p-5 ${cardBg}`}>
              <div className="mb-2.5 flex items-center gap-2">
                <Users className="h-4 w-4 text-violet-600" />
                <h2 className="text-sm font-bold">
                  {isTh ? '7. ความร้อนจากคนตามกิจกรรม (Table 3 SI / Table 6.13 IP)' : '7. Occupant Heat Gain (Table 3 SI / Table 6.13 IP)'}
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[10.5px] opacity-70 dark:border-slate-700">
                      <th className="py-1.5 pr-2">{isTh ? 'กิจกรรม' : 'Activity'}</th>
                      <th className="px-1.5 py-1.5 text-right">SHG ({isSI ? 'W' : 'Btu/h'})</th>
                      <th className="px-1.5 py-1.5 text-right">LHG ({isSI ? 'W' : 'Btu/h'})</th>
                      <th className="py-1.5 pl-1.5 text-right">{isTh ? 'ส่ง' : 'Use'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800">
                    {filteredOccupants.map((o) => {
                      const shg = isSI ? o.shgSI : o.shgIP;
                      const lhg = isSI ? o.lhgSI : o.lhgIP;
                      return (
                        <tr key={o.id}>
                          <td className="py-1.5 pr-2">
                            <div className="font-medium">{isTh ? o.activityTh : o.activityEn}</div>
                            <div className="text-[10px] opacity-60">{o.application}</div>
                          </td>
                          <td className="px-1.5 py-1.5 text-right font-mono-num font-bold text-orange-600 dark:text-orange-400">
                            {shg}
                          </td>
                          <td className="px-1.5 py-1.5 text-right font-mono-num font-bold text-sky-600 dark:text-sky-400">
                            {lhg}
                          </td>
                          <td className="py-1.5 pl-1.5 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                onApplyToCoolingLoad({
                                  label: `${isTh ? o.activityTh : o.activityEn} (${shg}/${lhg})`,
                                  peopleShg: shg,
                                  peopleLhg: lhg,
                                })
                              }
                              className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-[#006B4E] hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
                            >
                              {isTh ? 'ใช้ค่า →' : 'Use →'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Thailand Outdoor Design Cities + Vent / ACH / Allowances */}
            <div className="space-y-4">
              {/* Thailand Cities */}
              <section className={`p-4 sm:p-5 ${cardBg}`}>
                <div className="mb-2.5 flex items-center gap-2">
                  <CloudSun className="h-4 w-4 text-sky-600" />
                  <h2 className="text-sm font-bold">
                    {isTh ? '8. สภาพอากาศออกแบบประเทศไทย (ASHRAE — สไลด์หน้า 16)' : '8. Thailand Outdoor Design Conditions (°C)'}
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[10.5px] opacity-70 dark:border-slate-700">
                        <th className="py-1.5 pr-2">{isTh ? 'จังหวัด (ละติจูด)' : 'City (Lat)'}</th>
                        <th className="px-1.5 py-1.5 text-right">0.4% DB/MWB</th>
                        <th className="px-1.5 py-1.5 text-right">1% DB/MWB</th>
                        <th className="px-1.5 py-1.5 text-right">DR (K)</th>
                        <th className="py-1.5 pl-1 text-right">{isTh ? 'ส่ง' : 'Use'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/60 font-mono-num dark:divide-slate-800">
                      {filteredCities.map((c) => (
                        <tr key={c.id}>
                          <td className="py-1.5 pr-2 font-sans">
                            <span className="font-semibold">{isTh ? c.nameTh : c.nameEn}</span>{' '}
                            <span className="text-[10px] opacity-65">({c.latN}°N)</span>
                          </td>
                          <td className="px-1.5 py-1.5 text-right">{c.db04} / {c.mwb04}</td>
                          <td className="px-1.5 py-1.5 text-right font-bold text-[#006B4E] dark:text-emerald-400">
                            {c.db1} / {c.mwb1}
                          </td>
                          <td className="px-1.5 py-1.5 text-right font-bold">{c.dailyRange}</td>
                          <td className="py-1.5 pl-1 text-right font-sans">
                            <button
                              type="button"
                              onClick={() =>
                                onApplyToCoolingLoad({
                                  label: `${c.nameTh} (1% DB=${c.db1}°C, DR=${c.dailyRange})`,
                                  tOutMax: isSI ? c.db1 : Number((c.db1 * 1.8 + 32).toFixed(1)),
                                  dailyRange: isSI ? c.dailyRange : Number((c.dailyRange * 1.8).toFixed(1)),
                                })
                              }
                              className="rounded-md bg-sky-50 px-2 py-0.5 text-[10.5px] font-semibold text-sky-700 hover:bg-sky-100 dark:bg-sky-950/60 dark:text-sky-300"
                            >
                              {isTh ? 'ใช้ค่า →' : 'Use →'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Ventilation, Infiltration ACH & Allowances */}
              <section className={`p-4 sm:p-5 ${cardBg}`}>
                <h2 className="mb-2.5 text-sm font-bold">
                  {isTh ? '9. อากาศระบาย (OA), อากาศรั่วไหล (ACH/Crack) & ค่าเผื่อต่างๆ' : '9. Ventilation OA, Infiltration (ACH/Crack) & Allowances'}
                </h2>
                <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1 text-xs">
                  {filteredQuickFactors.map((f) => (
                    <div
                      key={f.id}
                      className={`flex items-start justify-between gap-2 rounded-xl border px-2.5 py-2 ${subBg}`}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold">{isTh ? f.itemTh : f.itemEn}</div>
                        <div className="text-[10.5px] opacity-65">{f.note}</div>
                      </div>
                      <div className="shrink-0 text-right font-mono-num text-[11px] font-bold text-[#006B4E] dark:text-emerald-300">
                        {f.valueText}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
