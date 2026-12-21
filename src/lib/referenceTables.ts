/**
 * Engineering Reference Lookup Tables (SI & IP) for HVAC & Cooling Load Analysis
 * Compiled from standard CLTD/CLF, SHGF, SC, SLF, U-factor, Occupant, Infiltration,
 * and Thailand Climatic Design tables.
 */

export type Direction8 = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';
export type Direction6 = 'N' | 'NE/NW' | 'E/W' | 'SE/SW' | 'S' | 'HOR';
export type Direction9 = Direction8 | 'HOR';
export type MonthName =
  | 'Jan'
  | 'Feb'
  | 'Mar'
  | 'Apr'
  | 'May'
  | 'Jun'
  | 'Jul'
  | 'Aug'
  | 'Sep'
  | 'Oct'
  | 'Nov'
  | 'Dec';
export type LmMonthGroup =
  | 'Dec'
  | 'Jan/Nov'
  | 'Feb/Oct'
  | 'Mar/Sept'
  | 'Apr/Aug'
  | 'May/Jul'
  | 'Jun';
export type WallGroup = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

export const MONTHS: MonthName[] = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export const LM_MONTH_GROUPS: LmMonthGroup[] = [
  'Dec',
  'Jan/Nov',
  'Feb/Oct',
  'Mar/Sept',
  'Apr/Aug',
  'May/Jul',
  'Jun',
];

export const DIRECTIONS_8: Direction8[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export const DIRECTIONS_6: Direction6[] = ['N', 'NE/NW', 'E/W', 'SE/SW', 'S', 'HOR'];
export const DIRECTIONS_9: Direction9[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW', 'HOR'];
export const WALL_GROUPS: WallGroup[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

// ---------------------------------------------------------------------------
// 1. Thailand Outdoor Design Conditions (SI, °C)
// ---------------------------------------------------------------------------
export interface ThailandDesignCity {
  id: string;
  nameTh: string;
  nameEn: string;
  latN: number;
  lonE: number;
  db04: number;
  mwb04: number;
  db1: number;
  mwb1: number;
  db2: number;
  mwb2: number;
  wb1: number;
  mdb1: number;
  dailyRange: number;
}

export const THAILAND_DESIGN_CITIES: ThailandDesignCity[] = [
  { id: 'bkk', nameTh: 'กรุงเทพฯ', nameEn: 'Bangkok', latN: 13.9, lonE: 100.6, db04: 37.1, mwb04: 26.5, db1: 36.1, mwb1: 26.1, db2: 35.2, mwb2: 25.7, wb1: 28.1, mdb1: 32.7, dailyRange: 9.3 },
  { id: 'cnx', nameTh: 'เชียงใหม่', nameEn: 'Chiang Mai', latN: 18.8, lonE: 99.0, db04: 37.8, mwb04: 22.5, db1: 36.8, mwb1: 22.4, db2: 35.5, mwb2: 22.6, wb1: 25.7, mdb1: 31.2, dailyRange: 13.6 },
  { id: 'cei', nameTh: 'เชียงราย', nameEn: 'Chiang Rai', latN: 19.9, lonE: 99.8, db04: 36.8, mwb04: 22.0, db1: 35.6, mwb1: 22.0, db2: 34.3, mwb2: 22.6, wb1: 25.9, mdb1: 31.1, dailyRange: 13.9 },
  { id: 'cpn', nameTh: 'ชุมพร', nameEn: 'Chumphon', latN: 10.5, lonE: 99.2, db04: 35.2, mwb04: 26.2, db1: 34.2, mwb1: 26.3, db2: 33.5, mwb2: 26.2, wb1: 27.2, mdb1: 32.6, dailyRange: 9.3 },
  { id: 'hdy', nameTh: 'หาดใหญ่', nameEn: 'Hat Yai', latN: 6.9, lonE: 100.4, db04: 35.0, mwb04: 24.9, db1: 34.2, mwb1: 24.9, db2: 33.9, mwb2: 24.9, wb1: 26.6, mdb1: 31.5, dailyRange: 10.0 },
  { id: 'pnb', nameTh: 'เพชรบูรณ์', nameEn: 'Phetchabun', latN: 16.4, lonE: 101.2, db04: 38.3, mwb04: 25.5, db1: 37.3, mwb1: 25.4, db2: 36.2, mwb2: 25.3, wb1: 27.2, mdb1: 32.9, dailyRange: 11.6 },
  { id: 'pre', nameTh: 'แพร่', nameEn: 'Phrae', latN: 18.2, lonE: 100.2, db04: 38.6, mwb04: 24.6, db1: 37.4, mwb1: 24.8, db2: 36.3, mwb2: 24.5, wb1: 27.0, mdb1: 32.5, dailyRange: 12.3 },
  { id: 'tak', nameTh: 'ตาก', nameEn: 'Tak', latN: 16.9, lonE: 99.2, db04: 39.1, mwb04: 23.2, db1: 38.1, mwb1: 23.5, db2: 37.1, mwb2: 23.3, wb1: 26.3, mdb1: 31.7, dailyRange: 10.4 },
];

// ---------------------------------------------------------------------------
// 2. Surface Air Film Resistances & Building Material Properties
// ---------------------------------------------------------------------------
export interface AirFilmRow {
  id: string;
  positionTh: string;
  positionEn: string;
  flowDir: string;
  hSI: number; // W/m²·K
  rSI: number; // m²·K/W
  hIP: number; // Btu/h·ft²·°F
  rIP: number; // h·ft²·°F/Btu
  note: string;
}

export const AIR_FILM_TABLE: AirFilmRow[] = [
  { id: 'out-summer', positionTh: 'อากาศภายนอก (หน้าร้อน ลม 7.5 mph / 3.4 m/s)', positionEn: 'Outdoor (Summer, 7.5 mph wind)', flowDir: 'Any', hSI: 25.0, rSI: 0.04, hIP: 4.0, rIP: 0.25, note: 'มาตรฐานหน้าร้อน (หรือ R_o ≈ 0.03–0.04 SI)' },
  { id: 'out-winter', positionTh: 'อากาศภายนอก (หน้าหนาว ลม 15 mph / 6.7 m/s)', positionEn: 'Outdoor (Winter, 15 mph wind)', flowDir: 'Any', hSI: 34.0, rSI: 0.03, hIP: 6.0, rIP: 0.17, note: 'มาตรฐานหน้าหนาว (Heating)' },
  { id: 'in-vert', positionTh: 'อากาศภายใน ผนังแนวตั้ง (Vertical Wall)', positionEn: 'Indoor — Vertical surface', flowDir: 'Horizontal', hSI: 8.33, rSI: 0.12, hIP: 1.46, rIP: 0.68, note: 'Non-reflective ε = 0.90' },
  { id: 'in-horiz-up', positionTh: 'อากาศภายใน แนวนอน (ความร้อนไหลขึ้น)', positionEn: 'Indoor — Horizontal (heat flow up)', flowDir: 'Upward', hSI: 9.26, rSI: 0.108, hIP: 1.63, rIP: 0.61, note: 'พื้น/เพดาน (ฤดูหนาว)' },
  { id: 'in-horiz-down', positionTh: 'อากาศภายใน แนวนอน (ความร้อนไหลลง — ฝ้า/หลังคาหน้าร้อน)', positionEn: 'Indoor — Horizontal (heat flow down)', flowDir: 'Downward', hSI: 6.25, rSI: 0.16, hIP: 1.08, rIP: 0.92, note: 'เพดาน/หลังคา (Cooling)' },
  { id: 'in-slope-up', positionTh: 'อากาศภายใน เอียง 45° (ไหลขึ้น)', positionEn: 'Indoor — Sloping 45° (upward)', flowDir: 'Upward', hSI: 9.09, rSI: 0.11, hIP: 1.6, rIP: 0.62, note: 'ε = 0.90' },
  { id: 'in-slope-down', positionTh: 'อากาศภายใน เอียง 45° (ไหลลง)', positionEn: 'Indoor — Sloping 45° (downward)', flowDir: 'Downward', hSI: 7.46, rSI: 0.134, hIP: 1.32, rIP: 0.76, note: 'ε = 0.90' },
  { id: 'air-space-v', positionTh: 'ช่องอากาศปิด (Air Space แนวตั้ง)', positionEn: 'Enclosed Air Space — Vertical', flowDir: 'Horizontal', hSI: 6.67, rSI: 0.15, hIP: 1.15, rIP: 0.87, note: 'fm แนวตั้ง (สไลด์หน้า 19)' },
  { id: 'air-space-h', positionTh: 'ช่องอากาศปิด (Air Space แนวนอน/เหนือฝ้า)', positionEn: 'Enclosed Air Space — Horizontal', flowDir: 'Downward', hSI: 5.56, rSI: 0.18, hIP: 1.0, rIP: 1.0, note: 'fm แนวนอน (สไลด์หน้า 19, 22)' },
];

export interface MaterialThermalRow {
  id: string;
  nameTh: string;
  nameEn: string;
  kSI: number; // W/m·K
  kIP_in: number; // Btu·in/(h·ft²·°F)
  typicalNote: string;
}

export const COMMON_MATERIALS_TABLE: MaterialThermalRow[] = [
  { id: 'plaster', nameTh: 'ปูนฉาบ (Cement Plaster / Mortar)', nameEn: 'Cement Plaster / Mortar', kSI: 0.72, kIP_in: 5.0, typicalNote: 'Example 1 (SI): 15 mm, k = 0.72' },
  { id: 'brick-common', nameTh: 'อิฐมอญ / อิฐก่อทั่วไป (Common Brick)', nameEn: 'Common Brick', kSI: 0.72, kIP_in: 5.0, typicalNote: 'Example 1 (SI): 100 mm, k = 0.72' },
  { id: 'brick-face', nameTh: 'อิฐโชว์แนว (Face Brick)', nameEn: 'Face Brick', kSI: 1.3, kIP_in: 9.0, typicalNote: '4 in. ≈ R 0.44–0.59 (IP)' },
  { id: 'concrete-hw', nameTh: 'คอนกรีตเสริมเหล็ก / คอนกรีตมวลหนัก', nameEn: 'Heavyweight Concrete (sand & gravel)', kSI: 1.5, kIP_in: 10.4, typicalNote: 'สไลด์หน้า 22: k = 1.5 W/m·K (IP: 10–20)' },
  { id: 'concrete-lw', nameTh: 'คอนกรีตมวลเบา (Lightweight Concrete)', nameEn: 'Lightweight Concrete', kSI: 0.38, kIP_in: 2.6, typicalNote: 'ขึ้นกับความหนาแน่น' },
  { id: 'gypsum', nameTh: 'แผ่นยิปซัมบอร์ด (Gypsum / Drywall)', nameEn: 'Gypsum or Plaster Board', kSI: 0.16, kIP_in: 1.1, typicalNote: '1/2 in. R ≈ 0.45 (IP), 12 mm k ≈ 0.16–0.17 (SI)' },
  { id: 'fiberglass', nameTh: 'ฉนวนใยแก้ว / ใยหิน (Fiberglass / Mineral Fiber)', nameEn: 'Glass / Mineral Fiber Insulation', kSI: 0.035, kIP_in: 0.25, typicalNote: 'Exercise 1: 25 mm, k = 0.035 W/m·K (~R 3.3/in IP)' },
  { id: 'pu-foam', nameTh: 'ฉนวนโฟมโพลียูรีเทน (Polyurethane Foam)', nameEn: 'Polyurethane Foam Board', kSI: 0.024, kIP_in: 0.17, typicalNote: 'ฉนวนประสิทธิภาพสูง' },
  { id: 'plywood', nameTh: 'ไม้อัด (Plywood)', nameEn: 'Plywood', kSI: 0.12, kIP_in: 0.8, typicalNote: '3/4 in. R ≈ 0.94–1.08 (IP)' },
  { id: 'seal-bitumen', nameTh: 'แผ่นกันซึมหลังคา (Roofing Seal / Felt)', nameEn: 'Roofing Seal / Built-up Membrane', kSI: 0.11, kIP_in: 0.76, typicalNote: 'สไลด์หน้า 22: 10 mm, k = 0.11' },
  { id: 'glass-clear', nameTh: 'กระจกใส (Soda-Lime Glass)', nameEn: 'Clear Window Glass', kSI: 0.96, kIP_in: 6.7, typicalNote: 'ปกติใช้ค่า U รวมฟิล์มจากตารางกระจกโดยตรง' },
  { id: 'aluminum', nameTh: 'อะลูมิเนียม (ผิวลำตัวเครื่องบิน / กรอบหน้าต่าง)', nameEn: 'Aluminum Alloy (Fuselage / Frame)', kSI: 160, kIP_in: 1110, typicalNote: 'ความต้านทานต่ำมาก ต้องพึ่งฉนวนและฟิล์มอากาศ' },
];

export interface GlassUValueRow {
  id: string;
  glazingTh: string;
  glazingEn: string;
  alWinterIP: number;
  alSummerIP: number;
  woodWinterIP: number;
  woodSummerIP: number;
  uSI: number;
}

export const GLASS_U_VALUES: GlassUValueRow[] = [
  { id: 'single', glazingTh: 'กระจกใสชั้นเดียว (Single Glass, 3–6 mm)', glazingEn: 'Single glass', alWinterIP: 1.1, alSummerIP: 1.01, woodWinterIP: 0.98, woodSummerIP: 0.9, uSI: 5.9 },
  { id: 'double-air', glazingTh: 'กระจก 2 ชั้น ช่องอากาศ 3/8 in. (2×6 mm)', glazingEn: 'Double glass (3/8 in. air space)', alWinterIP: 0.6, alSummerIP: 0.56, woodWinterIP: 0.51, woodSummerIP: 0.47, uSI: 3.0 },
  { id: 'double-efilm', glazingTh: 'กระจก 2 ชั้น ช่องอากาศ + ฟิล์มสะท้อนแสง (E-film)', glazingEn: 'Double glass (3/8 in. air + E-film)', alWinterIP: 0.48, alSummerIP: 0.45, woodWinterIP: 0.39, woodSummerIP: 0.37, uSI: 1.93 },
  { id: 'triple-air', glazingTh: 'กระจก 3 ชั้น ช่องอากาศ 3/8 in.', glazingEn: 'Triple glass (3/8 in. air space)', alWinterIP: 0.46, alSummerIP: 0.43, woodWinterIP: 0.38, woodSummerIP: 0.36, uSI: 2.3 },
  { id: 'triple-argon', glazingTh: 'กระจก 3 ชั้น ก๊าซอาร์กอน 3/8 in.', glazingEn: 'Triple glass (3/8 in. argon space)', alWinterIP: 0.34, alSummerIP: 0.33, woodWinterIP: 0.25, woodSummerIP: 0.24, uSI: 1.8 },
];

// ---------------------------------------------------------------------------
// 3. Wall Construction Groups & U-Factors (SI Table 2.2 & IP Table 6.3)
// ---------------------------------------------------------------------------
export interface WallConstructionRow {
  id: string;
  descTh: string;
  descEn: string;
  group: WallGroup;
  uSI: number;
  uIP: number;
  wtSI: number; // kg/m²
}

export const WALL_CONSTRUCTION_GROUPS: WallConstructionRow[] = [
  { id: 'w-con400', descTh: 'คอนกรีต 400 mm + ฉาบปูน', descEn: '400 mm Concrete + plaster', group: 'A', uSI: 2.27, uIP: 0.4, wtSI: 1076 },
  { id: 'w-fb-c8', descTh: 'อิฐโชว์ 4" + คอนกรีต 8" + ฉนวน (Table 6.3)', descEn: '4-in. Face brick + 8-in. concrete + insulation', group: 'A', uSI: 0.63, uIP: 0.111, wtSI: 780 },
  { id: 'w-fb-cb2', descTh: 'อิฐโชว์ 4" + ฉนวน 2" + อิฐมอญ 4" (Table 6.3)', descEn: '4-in. Face brick + 2-in. ins. + 4-in. common brick', group: 'B', uSI: 0.63, uIP: 0.111, wtSI: 430 },
  { id: 'w-c8-i1', descTh: 'คอนกรีต 8" + ฉนวน 1–2" (Table 6.3)', descEn: '8-in. Heavyweight concrete + 1–2 in. ins.', group: 'B', uSI: 0.85, uIP: 0.15, wtSI: 537 },
  { id: 'w-c8', descTh: 'คอนกรีต 8" ฉาบผิว (Table 6.3)', descEn: '8-in. Heavyweight concrete + finish', group: 'C', uSI: 2.78, uIP: 0.49, wtSI: 532 },
  { id: 'w-cb2-air', descTh: 'คอนกรีตบล็อก 2 ชั้น (2×100 mm) + อากาศ + ฉาบปูน', descEn: 'Double concrete block (2×100 mm) + air + plaster', group: 'D', uSI: 1.59, uIP: 0.28, wtSI: 239 },
  { id: 'w-cb2-foil', descTh: 'คอนกรีตบล็อก 2 ชั้น (2×100 mm) + อากาศ + ฉาบปูน + ฟอยล์', descEn: 'Double concrete block + air + foil + plaster', group: 'D', uSI: 1.02, uIP: 0.18, wtSI: 239 },
  { id: 'w-cb2-ins', descTh: 'คอนกรีตบล็อก 2 ชั้น (2×100 mm) + ฉาบปูน + ฉนวน 25 mm', descEn: 'Double concrete block + 25 mm ins. + plaster', group: 'D', uSI: 0.97, uIP: 0.17, wtSI: 240 },
  { id: 'w-br2', descTh: 'ก่ออิฐ 2 ชั้น (2×100 mm) ฉาบปูน', descEn: 'Double brick (2×100 mm) + plaster', group: 'D', uSI: 2.35, uIP: 0.41, wtSI: 440 },
  { id: 'w-br2-air', descTh: 'ก่ออิฐ 2 ชั้น (2×100 mm) + อากาศ + ฉาบปูน', descEn: 'Double brick + air space + plaster', group: 'D', uSI: 1.69, uIP: 0.3, wtSI: 440 },
  { id: 'w-br2-ins', descTh: 'ก่ออิฐ 2 ชั้น (2×100 mm) + ฉนวน 25 mm + ฉาบปูน', descEn: 'Double brick + 25 mm ins. + plaster', group: 'D', uSI: 0.85, uIP: 0.15, wtSI: 449 },
  { id: 'w-c100-i25', descTh: 'คอนกรีต 100 mm + ฉนวน 25 mm + ยิปซัมบอร์ด', descEn: '100 mm Concrete + 25 mm ins. + gypsum', group: 'D', uSI: 1.14, uIP: 0.2, wtSI: 307 },
  { id: 'w-c100-i50', descTh: 'คอนกรีต 100 mm + ฉนวน 50 mm + ยิปซัมบอร์ด', descEn: '100 mm Concrete + 50 mm ins. + gypsum', group: 'D', uSI: 0.68, uIP: 0.12, wtSI: 307 },
  { id: 'w-c150', descTh: 'คอนกรีต 150 mm + ฉาบปูน', descEn: '150 mm Concrete + plaster', group: 'D', uSI: 3.29, uIP: 0.58, wtSI: 383 },
  { id: 'w-br100', descTh: 'ก่ออิฐ 100 mm ฉาบปูน (ผนังอิฐมอญทั่วไป)', descEn: '100 mm Common brick + plaster', group: 'E', uSI: 2.84, uIP: 0.5, wtSI: 236 },
  { id: 'w-cb150', descTh: 'คอนกรีตบล็อก 150 mm + ฉาบปูน', descEn: '150 mm Concrete block + plaster', group: 'E', uSI: 2.67, uIP: 0.47, wtSI: 190 },
  { id: 'w-c100', descTh: 'คอนกรีต 100 mm + ฉาบปูน', descEn: '100 mm Concrete + plaster', group: 'E', uSI: 3.69, uIP: 0.65, wtSI: 269 },
  { id: 'w-cb100', descTh: 'คอนกรีตบล็อก 100 mm + ฉาบปูน', descEn: '100 mm Concrete block + plaster', group: 'F', uSI: 2.9, uIP: 0.51, wtSI: 140 },
  { id: 'w-ply', descTh: 'ไม้อัด 2 ชั้น (2×6 mm) / ผนังเบา / ผนังโครง', descEn: 'Double plywood (2×6 mm) / Curtain / Frame wall', group: 'G', uSI: 2.16, uIP: 0.38, wtSI: 9 },
];

// ---------------------------------------------------------------------------
// 4. CLTD for Sunlit Walls — SI (°C, ตารางที่ 2.3) & IP (°F, Table 6.2)
// Each array has 24 hourly values for Solar Time 01:00 to 24:00
// ---------------------------------------------------------------------------
export const WALL_CLTD_SI: Record<WallGroup, Record<Direction8, number[]>> = {
  A: {
    N: [8, 8, 8, 7, 7, 7, 7, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 7, 7, 7, 7, 8, 8],
    NE: [11, 11, 10, 10, 10, 9, 9, 9, 8, 8, 8, 9, 9, 9, 9, 10, 10, 10, 11, 11, 11, 11, 11, 11],
    E: [14, 13, 13, 13, 12, 12, 11, 11, 10, 10, 10, 11, 11, 12, 12, 13, 13, 13, 14, 14, 14, 14, 14, 14],
    SE: [13, 13, 13, 12, 12, 11, 11, 10, 10, 10, 10, 10, 10, 11, 11, 12, 12, 13, 13, 13, 13, 13, 13, 13],
    S: [11, 11, 11, 11, 10, 10, 9, 9, 9, 8, 8, 8, 8, 8, 8, 8, 9, 9, 10, 10, 11, 11, 11, 11],
    SW: [14, 14, 14, 14, 13, 13, 12, 12, 11, 11, 10, 10, 10, 9, 9, 10, 10, 10, 11, 12, 13, 13, 14, 14],
    W: [15, 15, 15, 14, 14, 14, 13, 13, 12, 12, 11, 11, 10, 10, 10, 10, 10, 11, 11, 12, 13, 14, 14, 15],
    NW: [12, 12, 11, 11, 11, 11, 10, 10, 10, 9, 9, 8, 8, 8, 8, 8, 8, 8, 9, 9, 10, 11, 11, 11],
  },
  B: {
    N: [8, 8, 8, 7, 7, 6, 6, 6, 5, 5, 5, 5, 5, 5, 5, 6, 6, 7, 7, 8, 8, 8, 8, 8],
    NE: [11, 10, 9, 9, 8, 8, 7, 7, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 11, 11, 12, 11, 11, 11],
    E: [13, 13, 12, 11, 10, 10, 9, 8, 8, 9, 9, 10, 12, 13, 13, 14, 14, 15, 15, 15, 15, 15, 14, 14],
    SE: [13, 12, 12, 11, 10, 10, 9, 8, 8, 8, 8, 9, 10, 11, 12, 13, 14, 14, 14, 14, 14, 14, 14, 14],
    S: [12, 11, 11, 10, 9, 9, 8, 7, 7, 6, 6, 6, 6, 7, 8, 9, 10, 11, 11, 12, 12, 12, 12, 12],
    SW: [15, 15, 14, 12, 11, 10, 9, 8, 7, 7, 6, 6, 6, 7, 8, 10, 12, 14, 16, 18, 18, 18, 18, 17],
    W: [16, 16, 15, 14, 14, 13, 12, 11, 10, 9, 9, 8, 8, 8, 8, 9, 11, 12, 14, 15, 16, 16, 17, 17],
    NW: [13, 12, 12, 11, 11, 10, 9, 9, 8, 7, 7, 7, 6, 6, 7, 7, 8, 8, 9, 11, 12, 13, 13, 13],
  },
  C: {
    N: [9, 8, 7, 7, 6, 5, 5, 4, 4, 4, 4, 4, 5, 5, 6, 6, 7, 8, 9, 9, 9, 10, 9, 9],
    NE: [10, 10, 9, 8, 7, 6, 6, 6, 7, 8, 9, 10, 11, 11, 12, 12, 13, 13, 13, 13, 12, 12, 11, 11],
    E: [13, 12, 11, 10, 9, 8, 7, 7, 8, 9, 11, 13, 14, 15, 16, 16, 17, 17, 16, 16, 16, 15, 14, 13],
    SE: [13, 12, 11, 10, 9, 8, 7, 6, 7, 7, 9, 10, 12, 14, 15, 16, 16, 16, 16, 16, 16, 15, 14, 13],
    S: [12, 11, 10, 9, 8, 7, 6, 6, 5, 5, 5, 6, 8, 9, 11, 12, 13, 14, 14, 14, 14, 14, 13, 12],
    SW: [16, 15, 14, 12, 11, 10, 9, 8, 7, 7, 6, 6, 7, 8, 10, 12, 14, 16, 18, 18, 18, 18, 18, 17],
    W: [17, 16, 15, 14, 12, 11, 10, 9, 8, 7, 7, 7, 7, 7, 8, 9, 11, 13, 16, 18, 19, 20, 19, 18],
    NW: [14, 13, 12, 11, 10, 9, 8, 7, 6, 6, 5, 5, 6, 6, 6, 7, 9, 10, 12, 14, 15, 15, 15, 15],
  },
  D: {
    N: [8, 7, 7, 6, 5, 4, 4, 3, 3, 3, 4, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 10, 9, 9],
    NE: [9, 8, 7, 6, 6, 5, 4, 4, 6, 8, 10, 11, 12, 13, 13, 13, 14, 14, 14, 13, 13, 12, 11, 10],
    E: [11, 10, 8, 7, 6, 5, 5, 5, 7, 10, 13, 15, 17, 18, 18, 18, 18, 17, 17, 16, 15, 13, 12, 11],
    SE: [11, 10, 9, 7, 6, 5, 5, 5, 5, 7, 10, 12, 14, 16, 17, 18, 18, 18, 17, 16, 15, 14, 12, 11],
    S: [11, 10, 8, 7, 6, 5, 4, 4, 3, 4, 4, 6, 8, 10, 13, 15, 16, 17, 17, 16, 15, 14, 12, 11],
    SW: [15, 14, 12, 10, 9, 8, 6, 5, 5, 4, 4, 4, 5, 5, 7, 9, 12, 15, 18, 20, 21, 21, 20, 19],
    W: [17, 15, 13, 12, 10, 9, 7, 6, 5, 5, 5, 5, 6, 6, 8, 10, 13, 17, 20, 22, 23, 22, 21, 19],
    NW: [14, 12, 11, 9, 8, 7, 6, 5, 4, 4, 4, 4, 5, 6, 7, 8, 10, 12, 15, 17, 18, 17, 16, 15],
  },
  E: {
    N: [6, 5, 4, 4, 3, 2, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 12, 11, 10, 9, 8, 7],
    NE: [7, 6, 5, 4, 3, 2, 3, 5, 8, 11, 13, 14, 14, 14, 14, 15, 14, 14, 13, 12, 11, 9, 8, 7],
    E: [8, 7, 6, 5, 4, 3, 3, 6, 10, 15, 18, 20, 21, 21, 20, 19, 18, 17, 15, 14, 12, 11, 9, 8],
    SE: [8, 7, 6, 5, 4, 3, 3, 4, 7, 10, 14, 17, 19, 20, 20, 20, 19, 18, 17, 16, 14, 13, 11, 10],
    S: [8, 7, 6, 5, 4, 3, 2, 2, 2, 3, 5, 7, 10, 14, 16, 18, 19, 18, 17, 16, 14, 13, 11, 10],
    SW: [12, 10, 8, 7, 6, 4, 4, 3, 3, 3, 4, 5, 7, 10, 14, 18, 21, 24, 25, 24, 22, 19, 17, 14],
    W: [14, 12, 10, 8, 6, 5, 4, 3, 3, 4, 4, 5, 6, 8, 11, 15, 20, 24, 27, 27, 25, 22, 19, 16],
    NW: [11, 9, 8, 6, 5, 4, 3, 3, 3, 3, 4, 5, 6, 7, 9, 11, 14, 18, 21, 21, 20, 18, 15, 13],
  },
  F: {
    N: [5, 3, 3, 2, 1, 1, 1, 2, 4, 5, 6, 8, 9, 11, 12, 13, 13, 13, 13, 11, 9, 7, 6, 5],
    NE: [5, 4, 3, 2, 1, 1, 3, 8, 13, 16, 17, 16, 16, 15, 15, 15, 14, 13, 12, 10, 9, 7, 6, 5],
    E: [5, 4, 3, 2, 2, 1, 4, 9, 16, 21, 24, 25, 24, 22, 20, 19, 18, 17, 15, 13, 11, 10, 8, 7],
    SE: [5, 4, 3, 2, 2, 1, 2, 5, 10, 15, 20, 24, 25, 24, 23, 21, 19, 17, 15, 13, 11, 10, 8, 7],
    S: [5, 4, 3, 2, 2, 1, 1, 1, 2, 4, 7, 11, 15, 19, 21, 22, 21, 19, 17, 15, 12, 10, 8, 7],
    SW: [8, 6, 5, 4, 3, 2, 1, 1, 2, 3, 4, 6, 10, 14, 20, 24, 28, 30, 29, 25, 20, 16, 13, 10],
    W: [9, 7, 5, 4, 3, 2, 2, 2, 2, 3, 4, 6, 8, 11, 16, 22, 27, 32, 33, 30, 24, 19, 15, 12],
    NW: [8, 6, 4, 3, 2, 2, 1, 2, 2, 3, 5, 6, 7, 8, 12, 15, 20, 23, 26, 24, 19, 15, 12, 10],
  },
  G: {
    N: [2, 1, 0, 0, 0, 1, 4, 5, 5, 7, 8, 10, 12, 13, 13, 14, 14, 15, 12, 8, 6, 5, 4, 3],
    NE: [2, 1, 1, 0, 0, 5, 15, 20, 22, 20, 16, 15, 15, 15, 15, 14, 12, 10, 8, 6, 5, 4, 3, 2],
    E: [2, 1, 1, 0, 0, 6, 17, 26, 30, 31, 28, 22, 19, 17, 17, 16, 15, 13, 11, 8, 7, 5, 4, 3],
    SE: [2, 1, 1, 0, 0, 3, 10, 18, 24, 27, 28, 27, 23, 20, 18, 16, 15, 13, 11, 8, 7, 6, 4, 3],
    S: [2, 1, 1, 0, 0, 0, 1, 3, 7, 12, 17, 22, 25, 26, 24, 21, 17, 14, 11, 8, 7, 5, 4, 3],
    SW: [3, 2, 2, 1, 0, 0, 1, 3, 4, 6, 9, 14, 21, 28, 33, 35, 34, 29, 20, 13, 10, 7, 6, 4],
    W: [3, 3, 2, 1, 0, 0, 1, 3, 5, 6, 8, 10, 15, 23, 31, 37, 40, 37, 27, 16, 11, 8, 6, 5],
    NW: [3, 2, 1, 1, 0, 0, 1, 3, 4, 6, 8, 10, 12, 15, 21, 26, 30, 31, 23, 13, 10, 7, 5, 4],
  },
};

export function getWallCltd(group: WallGroup, dir: Direction8, hour: number, unit: 'SI' | 'IP'): number {
  const idx = Math.max(0, Math.min(23, Math.round(hour) - 1));
  const siVal = WALL_CLTD_SI[group][dir][idx];
  return unit === 'SI' ? siVal : Math.round(siVal * 1.8);
}

// ---------------------------------------------------------------------------
// 5. CLTD for Flat Roofs — SI (°C, ตารางที่ 2.1) & IP (°F, Table 6.1)
// ---------------------------------------------------------------------------
export interface FlatRoofRow {
  no: number;
  descTh: string;
  descEn: string;
  uSI: number;
  uIP: number;
  cltdSI: number[]; // 24 hours (01..24)
}

export const FLAT_ROOF_WITH_CEILING: FlatRoofRow[] = [
  { no: 1, descTh: 'โลหะ บุฉนวนหนา 25 mm', descEn: 'Steel sheet with 1-in. insulation', uSI: 0.761, uIP: 0.134, cltdSI: [1, 0, -1, -2, -3, -3, 0, 5, 13, 20, 28, 35, 40, 43, 43, 41, 37, 31, 23, 15, 10, 7, 5, 3] },
  { no: 2, descTh: 'ไม้หนา 25 mm ฉนวนหนา 25 mm', descEn: '1-in. wood with 1-in. insulation', uSI: 0.653, uIP: 0.115, cltdSI: [11, 8, 6, 5, 3, 2, 1, 2, 4, 7, 12, 17, 22, 27, 31, 33, 35, 34, 32, 28, 24, 20, 17, 14] },
  { no: 3, descTh: 'คอนกรีตมวลเบาหนา 100 mm', descEn: '4-in. lightweight concrete', uSI: 0.761, uIP: 0.134, cltdSI: [10, 8, 6, 4, 2, 1, 0, 0, 2, 6, 10, 16, 21, 27, 31, 34, 36, 36, 34, 30, 26, 21, 17, 13] },
  { no: 4, descTh: 'คอนกรีตหนา 50 mm ฉนวนหนา 25 mm', descEn: '2-in. heavyweight concrete with 1-in. ins.', uSI: 0.744, uIP: 0.131, cltdSI: [16, 14, 13, 11, 10, 8, 7, 7, 8, 9, 11, 14, 17, 19, 22, 24, 25, 26, 26, 25, 23, 21, 20, 18] },
  { no: 5, descTh: 'ไม้หนา 25 mm ฉนวนหนา 50 mm', descEn: '1-in. wood with 2-in. insulation', uSI: 0.471, uIP: 0.083, cltdSI: [14, 11, 9, 7, 5, 4, 3, 3, 4, 6, 10, 14, 18, 23, 27, 30, 31, 32, 31, 29, 26, 22, 19, 16] },
  { no: 6, descTh: 'คอนกรีตมวลเบาหนา 150 mm', descEn: '6-in. lightweight concrete', uSI: 0.619, uIP: 0.109, cltdSI: [18, 15, 13, 11, 9, 7, 6, 4, 4, 4, 6, 9, 12, 16, 20, 24, 27, 29, 30, 30, 28, 26, 23, 20] },
  { no: 7, descTh: 'ไม้หนา 64 mm ฉนวนหนา 25 mm', descEn: '2.5-in. wood with 1-in. insulation', uSI: 0.545, uIP: 0.096, cltdSI: [19, 18, 16, 14, 13, 12, 10, 9, 8, 8, 9, 10, 12, 14, 17, 19, 21, 23, 24, 25, 24, 23, 22, 21] },
  { no: 8, descTh: 'คอนกรีตมวลเบาหนา 200 mm', descEn: '8-in. lightweight concrete', uSI: 0.528, uIP: 0.093, cltdSI: [22, 20, 18, 16, 15, 13, 11, 10, 9, 8, 8, 8, 9, 11, 14, 16, 19, 21, 23, 25, 25, 25, 24, 23] },
  { no: 9, descTh: 'คอนกรีตหนา 100 mm ฉนวนหนา 25 mm', descEn: '4-in. heavyweight concrete with 1-in. ins.', uSI: 0.727, uIP: 0.128, cltdSI: [17, 16, 15, 14, 13, 13, 12, 11, 11, 11, 12, 13, 15, 16, 18, 19, 20, 21, 21, 21, 21, 20, 19, 18] },
  { no: 10, descTh: 'ไม้หนา 64 mm ฉนวนหนา 50 mm', descEn: '2.5-in. wood with 2-in. insulation', uSI: 0.409, uIP: 0.072, cltdSI: [19, 18, 17, 16, 14, 13, 12, 11, 10, 10, 10, 11, 12, 14, 16, 18, 19, 21, 22, 23, 23, 22, 22, 21] },
  { no: 11, descTh: 'คอนกรีตหนา 150 mm ฉนวนหนา 25 mm (Roof terrace)', descEn: '6-in. heavyweight concrete with 1-in. ins.', uSI: 0.71, uIP: 0.125, cltdSI: [16, 16, 15, 15, 14, 13, 13, 12, 12, 12, 12, 13, 14, 15, 16, 17, 18, 18, 19, 19, 19, 18, 18, 18] },
  { no: 12, descTh: 'ไม้หนา 100 mm ฉนวนหนา 25 mm', descEn: '4-in. wood with 1-in. insulation', uSI: 0.465, uIP: 0.082, cltdSI: [20, 19, 19, 18, 17, 16, 15, 14, 14, 13, 12, 12, 12, 12, 13, 14, 15, 16, 18, 19, 20, 20, 20, 20] },
];

export const FLAT_ROOF_NO_CEILING: FlatRoofRow[] = [
  { no: 1, descTh: 'โลหะ ฉนวนหนา 25 mm', descEn: 'Steel sheet with 1-in. insulation', uSI: 1.209, uIP: 0.213, cltdSI: [0, -1, -2, -2, -3, -2, 3, 11, 19, 27, 34, 40, 43, 44, 43, 39, 33, 25, 17, 10, 7, 5, 3, 1] },
  { no: 2, descTh: 'ไม้หนา 25 mm ฉนวนหนา 25 mm', descEn: '1-in. wood with 1-in. insulation', uSI: 0.965, uIP: 0.17, cltdSI: [3, 2, 0, -1, -2, -2, -1, 2, 8, 15, 22, 29, 35, 39, 41, 41, 39, 35, 29, 21, 15, 11, 8, 5] },
  { no: 3, descTh: 'คอนกรีตมวลเบาหนา 100 mm', descEn: '4-in. lightweight concrete', uSI: 1.209, uIP: 0.213, cltdSI: [5, 3, 1, 0, -1, -2, -2, 1, 5, 11, 18, 25, 31, 36, 39, 40, 40, 37, 32, 25, 19, 14, 10, 7] },
  { no: 4, descTh: 'คอนกรีตหนา 50 mm ฉนวนหนา 25 mm', descEn: '2-in. heavyweight concrete with 1-in. ins.', uSI: 1.17, uIP: 0.206, cltdSI: [7, 5, 3, 2, 0, -1, 0, 2, 6, 11, 17, 23, 28, 33, 36, 37, 37, 34, 30, 25, 20, 16, 12, 10] },
  { no: 5, descTh: 'ไม้หนา 25 mm ฉนวนหนา 50 mm', descEn: '1-in. wood with 2-in. insulation', uSI: 0.619, uIP: 0.109, cltdSI: [2, 0, -2, -3, -4, -4, -4, -2, 3, 9, 15, 22, 27, 32, 35, 36, 35, 32, 27, 20, 14, 10, 6, 3] },
  { no: 6, descTh: 'คอนกรีตมวลเบาหนา 150 mm', descEn: '6-in. lightweight concrete', uSI: 0.897, uIP: 0.158, cltdSI: [12, 10, 7, 5, 3, 2, 1, 0, 2, 4, 8, 13, 18, 24, 29, 33, 35, 36, 35, 32, 28, 24, 19, 16] },
  { no: 7, descTh: 'ไม้หนา 64 mm ฉนวนหนา 25 mm', descEn: '2.5-in. wood with 1-in. insulation', uSI: 0.738, uIP: 0.13, cltdSI: [16, 13, 11, 9, 7, 6, 4, 3, 4, 5, 8, 11, 15, 19, 23, 27, 29, 31, 31, 30, 27, 25, 22, 19] },
  { no: 8, descTh: 'คอนกรีตมวลเบาหนา 200 mm', descEn: '8-in. lightweight concrete', uSI: 0.715, uIP: 0.126, cltdSI: [20, 17, 14, 12, 10, 8, 6, 5, 4, 4, 5, 7, 11, 14, 18, 22, 25, 28, 30, 30, 29, 27, 25, 22] },
  { no: 9, descTh: 'คอนกรีตหนา 100 mm ฉนวนหนา 25 mm', descEn: '4-in. heavyweight concrete with 1-in. ins.', uSI: 1.136, uIP: 0.2, cltdSI: [14, 12, 10, 8, 7, 5, 4, 4, 6, 8, 11, 15, 18, 22, 25, 28, 29, 30, 29, 27, 24, 21, 19, 16] },
  { no: 10, descTh: 'ไม้หนา 64 mm ฉนวนหนา 50 mm', descEn: '2.5-in. wood with 2-in. insulation', uSI: 0.528, uIP: 0.093, cltdSI: [18, 15, 13, 11, 9, 8, 6, 5, 5, 5, 7, 10, 13, 17, 21, 24, 27, 28, 29, 29, 27, 25, 23, 20] },
  { no: 11, descTh: 'คอนกรีตหนา 150 mm ฉนวนหนา 25 mm', descEn: '6-in. heavyweight concrete with 1-in. ins.', uSI: 1.09, uIP: 0.192, cltdSI: [18, 16, 14, 12, 11, 10, 9, 8, 8, 9, 10, 12, 15, 17, 20, 22, 24, 25, 25, 25, 24, 22, 20, 19] },
  { no: 12, descTh: 'ไม้หนา 100 mm ฉนวนหนา 25 mm', descEn: '4-in. wood with 1-in. insulation', uSI: 0.602, uIP: 0.106, cltdSI: [21, 20, 18, 17, 15, 14, 13, 11, 10, 9, 9, 9, 10, 12, 14, 16, 18, 20, 22, 23, 24, 24, 23, 22] },
];

// ---------------------------------------------------------------------------
// 6. Glass Conduction CLTD (ตารางที่ 2.8 SI °C & Table 6.5 IP °F)
// ---------------------------------------------------------------------------
export const GLASS_CLTD_SI: number[] = [
  1, 0, -1, -1, -1, -1, -1, 0, 1, 2, 4, 5, 7, 7, 8, 8, 7, 7, 6, 4, 3, 2, 2, 1,
];
export const GLASS_CLTD_IP: number[] = [
  1, 0, -1, -2, -2, -2, -2, 0, 2, 4, 7, 9, 12, 13, 14, 14, 13, 12, 10, 8, 6, 4, 3, 2,
];

// ---------------------------------------------------------------------------
// 7. LM Correction for Latitude and Month (ตารางที่ 2.4 SI °C & Table 6.4 IP °F)
// ---------------------------------------------------------------------------
export const LM_TABLE_SI: Record<string, Record<LmMonthGroup, Record<Direction6, number>>> = {
  '8°N (หาดใหญ่)': {
    Dec: { N: -2.2, 'NE/NW': -3.3, 'E/W': -1.6, 'SE/SW': 2.2, S: 6.6, HOR: -2.7 },
    'Jan/Nov': { N: -1.6, 'NE/NW': -3.3, 'E/W': -1.1, 'SE/SW': 1.6, S: 5.5, HOR: -2.2 },
    'Feb/Oct': { N: -1.6, 'NE/NW': -1.6, 'E/W': -0.5, 'SE/SW': 0.5, S: 2.2, HOR: -0.5 },
    'Mar/Sept': { N: -1.6, 'NE/NW': -0.5, 'E/W': -0.5, 'SE/SW': -1.1, S: -2.2, HOR: 0.0 },
    'Apr/Aug': { N: 1.1, 'NE/NW': 1.1, 'E/W': -0.5, 'SE/SW': -2.7, S: -3.8, HOR: -0.5 },
    'May/Jul': { N: 3.8, 'NE/NW': 2.2, 'E/W': -1.1, 'SE/SW': -3.8, S: -3.8, HOR: -1.1 },
    Jun: { N: 5.0, 'NE/NW': 2.2, 'E/W': -1.1, 'SE/SW': -4.4, S: -3.8, HOR: -1.1 },
  },
  '14°N (กรุงเทพฯ)': {
    Dec: { N: -2.2, 'NE/NW': -4.1, 'E/W': -2.1, 'SE/SW': 2.2, S: 7.1, HOR: -4.4 },
    'Jan/Nov': { N: -2.1, 'NE/NW': -3.7, 'E/W': -1.9, 'SE/SW': 2.1, S: 6.3, HOR: -3.4 },
    'Feb/Oct': { N: -1.6, 'NE/NW': -2.4, 'E/W': -1.0, 'SE/SW': 1.0, S: 3.4, HOR: -1.8 },
    'Mar/Sept': { N: -1.6, 'NE/NW': -1.0, 'E/W': -0.5, 'SE/SW': -0.3, S: -0.6, HOR: -0.4 },
    'Apr/Aug': { N: -0.1, 'NE/NW': -0.1, 'E/W': -0.5, 'SE/SW': -1.9, S: -3.4, HOR: -0.1 },
    'May/Jul': { N: 2.6, 'NE/NW': 1.8, 'E/W': -0.7, 'SE/SW': -3.0, S: -3.8, HOR: -0.3 },
    Jun: { N: 3.7, 'NE/NW': 2.2, 'E/W': -0.7, 'SE/SW': -3.6, S: -3.8, HOR: -0.3 },
  },
  '16°N': {
    Dec: { N: -2.2, 'NE/NW': -4.4, 'E/W': -2.2, 'SE/SW': 2.2, S: 7.2, HOR: -5.0 },
    'Jan/Nov': { N: -2.2, 'NE/NW': -3.8, 'E/W': -2.2, 'SE/SW': 2.2, S: 6.6, HOR: -3.8 },
    'Feb/Oct': { N: -1.6, 'NE/NW': -2.7, 'E/W': -1.1, 'SE/SW': 1.1, S: 3.8, HOR: -2.2 },
    'Mar/Sept': { N: -1.6, 'NE/NW': -1.1, 'E/W': -0.5, 'SE/SW': 0.0, S: 0.0, HOR: -0.5 },
    'Apr/Aug': { N: -0.5, 'NE/NW': -0.5, 'E/W': -0.5, 'SE/SW': -1.6, S: -3.3, HOR: 0.0 },
    'May/Jul': { N: 2.2, 'NE/NW': 1.6, 'E/W': -0.5, 'SE/SW': -2.7, S: -3.8, HOR: 0.0 },
    Jun: { N: 3.3, 'NE/NW': 2.2, 'E/W': -0.5, 'SE/SW': -3.3, S: -3.8, HOR: 0.0 },
  },
  '19°N (เชียงใหม่)': {
    Dec: { N: -2.4, 'NE/NW': -4.6, 'E/W': -2.8, 'SE/SW': 2.0, S: 7.2, HOR: -5.8 },
    'Jan/Nov': { N: -2.2, 'NE/NW': -4.0, 'E/W': -2.6, 'SE/SW': 2.0, S: 6.8, HOR: -4.7 },
    'Feb/Oct': { N: -1.8, 'NE/NW': -2.9, 'E/W': -1.3, 'SE/SW': 1.3, S: 4.4, HOR: -2.8 },
    'Mar/Sept': { N: -1.6, 'NE/NW': -1.3, 'E/W': -0.5, 'SE/SW': 0.2, S: 0.8, HOR: -0.9 },
    'Apr/Aug': { N: -0.7, 'NE/NW': -0.3, 'E/W': -0.5, 'SE/SW': -1.2, S: -2.7, HOR: 0.0 },
    'May/Jul': { N: 1.6, 'NE/NW': 1.4, 'E/W': -0.3, 'SE/SW': -2.3, S: -3.6, HOR: 0.2 },
    Jun: { N: 2.7, 'NE/NW': 2.0, 'E/W': -0.3, 'SE/SW': -2.9, S: -3.6, HOR: 0.2 },
  },
  '24°N': {
    Dec: { N: -2.7, 'NE/NW': -5.0, 'E/W': -3.8, 'SE/SW': 1.6, S: 7.2, HOR: -7.2 },
    'Jan/Nov': { N: -2.2, 'NE/NW': -4.4, 'E/W': -3.3, 'SE/SW': 1.6, S: 7.2, HOR: -6.1 },
    'Feb/Oct': { N: -2.2, 'NE/NW': -3.3, 'E/W': -1.6, 'SE/SW': 1.6, S: 5.5, HOR: -3.8 },
    'Mar/Sept': { N: -1.6, 'NE/NW': -1.6, 'E/W': -0.5, 'SE/SW': 0.5, S: 2.2, HOR: -1.6 },
    'Apr/Aug': { N: -1.1, 'NE/NW': 0.0, 'E/W': -0.5, 'SE/SW': -0.5, S: -1.6, HOR: 0.0 },
    'May/Jul': { N: 0.5, 'NE/NW': 1.1, 'E/W': 0.0, 'SE/SW': -1.6, S: -3.3, HOR: 0.5 },
    Jun: { N: 1.6, 'NE/NW': 1.6, 'E/W': 0.0, 'SE/SW': -2.2, S: -3.3, HOR: 0.5 },
  },
};

export const LM_TABLE_IP: Record<string, Record<LmMonthGroup, Record<Direction6, number>>> = {
  '0°N': {
    Dec: { N: -3, 'NE/NW': -5, 'E/W': -2, 'SE/SW': 3, S: 9, HOR: -1 },
    'Jan/Nov': { N: -3, 'NE/NW': -4, 'E/W': -1, 'SE/SW': 2, S: 7, HOR: -1 },
    'Feb/Oct': { N: -3, 'NE/NW': -2, 'E/W': -1, 'SE/SW': 0, S: 0, HOR: 0 },
    'Mar/Sept': { N: -3, 'NE/NW': 1, 'E/W': -1, 'SE/SW': -3, S: -8, HOR: 0 },
    'Apr/Aug': { N: 5, 'NE/NW': 3, 'E/W': -2, 'SE/SW': -6, S: -8, HOR: -2 },
    'May/Jul': { N: 10, 'NE/NW': 5, 'E/W': -3, 'SE/SW': -8, S: -8, HOR: -4 },
    Jun: { N: 12, 'NE/NW': 5, 'E/W': -3, 'SE/SW': -9, S: -8, HOR: -5 },
  },
  '8°N': {
    Dec: { N: -4, 'NE/NW': -6, 'E/W': -3, 'SE/SW': 4, S: 12, HOR: -5 },
    'Jan/Nov': { N: -3, 'NE/NW': -6, 'E/W': -2, 'SE/SW': 3, S: 10, HOR: -4 },
    'Feb/Oct': { N: -3, 'NE/NW': -3, 'E/W': -1, 'SE/SW': 1, S: 4, HOR: -1 },
    'Mar/Sept': { N: -3, 'NE/NW': -1, 'E/W': -1, 'SE/SW': -2, S: -4, HOR: 0 },
    'Apr/Aug': { N: 2, 'NE/NW': 2, 'E/W': -1, 'SE/SW': -5, S: -7, HOR: -1 },
    'May/Jul': { N: 7, 'NE/NW': 4, 'E/W': -2, 'SE/SW': -7, S: -7, HOR: -2 },
    Jun: { N: 9, 'NE/NW': 4, 'E/W': -2, 'SE/SW': -8, S: -7, HOR: -2 },
  },
  '16°N': {
    Dec: { N: -4, 'NE/NW': -8, 'E/W': -4, 'SE/SW': 4, S: 13, HOR: -9 },
    'Jan/Nov': { N: -4, 'NE/NW': -7, 'E/W': -4, 'SE/SW': 4, S: 12, HOR: -7 },
    'Feb/Oct': { N: -3, 'NE/NW': -5, 'E/W': -2, 'SE/SW': 2, S: 7, HOR: -4 },
    'Mar/Sept': { N: -3, 'NE/NW': -2, 'E/W': -1, 'SE/SW': 0, S: 0, HOR: -1 },
    'Apr/Aug': { N: -1, 'NE/NW': -1, 'E/W': -1, 'SE/SW': -3, S: -6, HOR: 0 },
    'May/Jul': { N: 4, 'NE/NW': 3, 'E/W': -1, 'SE/SW': -5, S: -7, HOR: 0 },
    Jun: { N: 6, 'NE/NW': 4, 'E/W': -1, 'SE/SW': -6, S: -7, HOR: 0 },
  },
  '24°N': {
    Dec: { N: -5, 'NE/NW': -9, 'E/W': -7, 'SE/SW': 3, S: 13, HOR: -13 },
    'Jan/Nov': { N: -4, 'NE/NW': -8, 'E/W': -6, 'SE/SW': 3, S: 13, HOR: -11 },
    'Feb/Oct': { N: -4, 'NE/NW': -6, 'E/W': -3, 'SE/SW': 3, S: 10, HOR: -7 },
    'Mar/Sept': { N: -3, 'NE/NW': -3, 'E/W': -1, 'SE/SW': 1, S: 4, HOR: -3 },
    'Apr/Aug': { N: -2, 'NE/NW': 0, 'E/W': -1, 'SE/SW': -1, S: -3, HOR: 0 },
    'May/Jul': { N: 1, 'NE/NW': 2, 'E/W': 0, 'SE/SW': -3, S: -6, HOR: 1 },
    Jun: { N: 3, 'NE/NW': 3, 'E/W': 0, 'SE/SW': -4, S: -6, HOR: 1 },
  },
  '32°N': {
    Dec: { N: -5, 'NE/NW': -10, 'E/W': -8, 'SE/SW': 2, S: 12, HOR: -17 },
    'Jan/Nov': { N: -5, 'NE/NW': -9, 'E/W': -8, 'SE/SW': 2, S: 9, HOR: -12 },
    'Feb/Oct': { N: -4, 'NE/NW': -7, 'E/W': -4, 'SE/SW': 4, S: 11, HOR: -10 },
    'Mar/Sept': { N: -3, 'NE/NW': -4, 'E/W': -2, 'SE/SW': 3, S: 7, HOR: -5 },
    'Apr/Aug': { N: -2, 'NE/NW': -1, 'E/W': 0, 'SE/SW': 0, S: 1, HOR: -1 },
    'May/Jul': { N: 1, 'NE/NW': 1, 'E/W': 0, 'SE/SW': -1, S: -3, HOR: 1 },
    Jun: { N: 1, 'NE/NW': 2, 'E/W': 0, 'SE/SW': -2, S: -4, HOR: 2 },
  },
  '40°N': {
    Dec: { N: -6, 'NE/NW': -10, 'E/W': -10, 'SE/SW': 0, S: 10, HOR: -21 },
    'Jan/Nov': { N: -5, 'NE/NW': -10, 'E/W': -9, 'SE/SW': 1, S: 11, HOR: -19 },
    'Feb/Oct': { N: -5, 'NE/NW': -8, 'E/W': -6, 'SE/SW': 3, S: 12, HOR: -14 },
    'Mar/Sept': { N: -4, 'NE/NW': -5, 'E/W': -3, 'SE/SW': 4, S: 10, HOR: -8 },
    'Apr/Aug': { N: -2, 'NE/NW': -2, 'E/W': 0, 'SE/SW': 2, S: 4, HOR: -3 },
    'May/Jul': { N: 0, 'NE/NW': 0, 'E/W': 0, 'SE/SW': 0, S: 1, HOR: 1 },
    Jun: { N: 1, 'NE/NW': 1, 'E/W': 1, 'SE/SW': 0, S: -1, HOR: 2 },
  },
};

// ---------------------------------------------------------------------------
// 8. SHGF (Solar Heat Gain Factor) — SI (W/m², ตาราง 2.5 & 2.5ก) & IP (Btu/h·ft², Table 6.6)
// 12 months (Jan..Dec) per direction
// ---------------------------------------------------------------------------
export const SHGF_SI: Record<string, Record<Direction6, number[]>> = {
  '8°N (หาดใหญ่)': {
    N: [101, 107, 117, 139, 233, 284, 243, 148, 120, 110, 104, 98],
    'NE/NW': [224, 360, 492, 581, 625, 631, 615, 565, 470, 353, 224, 174],
    'E/W': [707, 754, 760, 710, 659, 631, 644, 681, 726, 729, 694, 678],
    'SE/SW': [764, 691, 581, 423, 306, 259, 294, 404, 555, 666, 735, 779],
    S: [511, 347, 174, 123, 120, 123, 123, 129, 177, 341, 505, 565],
    HOR: [868, 928, 947, 912, 874, 849, 858, 890, 915, 909, 861, 836],
  },
  '12°N': {
    N: [98, 107, 114, 126, 189, 237, 199, 133, 117, 107, 101, 95],
    'NE/NW': [199, 331, 467, 562, 612, 625, 603, 549, 448, 325, 199, 148],
    'E/W': [685, 741, 757, 716, 669, 644, 653, 688, 722, 716, 675, 653],
    'SE/SW': [779, 713, 599, 448, 334, 284, 322, 426, 574, 691, 767, 792],
    S: [574, 420, 230, 126, 126, 126, 129, 448, 230, 410, 565, 622],
    HOR: [827, 902, 937, 915, 883, 864, 868, 890, 905, 883, 820, 789],
  },
  '14°N (กรุงเทพฯ)': {
    N: [97, 106, 112, 125, 177, 223, 187, 131, 116, 106, 98, 93],
    'NE/NW': [187, 317, 454, 553, 604, 619, 597, 540, 436, 313, 187, 139],
    'E/W': [674, 735, 751, 716, 674, 649, 658, 690, 719, 710, 663, 639],
    'SE/SW': [786, 724, 611, 461, 349, 298, 336, 439, 589, 701, 773, 797],
    S: [601, 453, 262, 134, 128, 128, 131, 297, 262, 442, 592, 646],
    HOR: [805, 885, 928, 914, 887, 869, 871, 890, 898, 868, 798, 764],
  },
  '16°N': {
    N: [95, 104, 110, 123, 164, 208, 174, 129, 114, 104, 95, 91],
    'NE/NW': [174, 303, 441, 543, 596, 612, 590, 530, 423, 300, 174, 129],
    'E/W': [663, 729, 745, 716, 678, 653, 663, 691, 716, 704, 650, 625],
    'SE/SW': [792, 735, 622, 473, 363, 312, 350, 451, 603, 710, 779, 801],
    S: [628, 486, 293, 142, 129, 129, 133, 145, 293, 473, 618, 669],
    HOR: [782, 868, 918, 912, 890, 874, 874, 890, 890, 852, 776, 738],
  },
  '19°N (เชียงใหม่)': {
    N: [92, 100, 108, 121, 152, 192, 157, 127, 114, 102, 92, 87],
    'NE/NW': [157, 284, 422, 529, 585, 600, 578, 516, 407, 281, 157, 115],
    'E/W': [641, 717, 747, 718, 683, 661, 668, 693, 712, 690, 629, 599],
    'SE/SW': [797, 747, 643, 492, 384, 334, 369, 473, 622, 724, 784, 801],
    S: [663, 533, 346, 173, 132, 132, 135, 171, 343, 520, 654, 702],
    HOR: [745, 840, 897, 907, 892, 879, 876, 885, 874, 824, 739, 698],
  },
  '20°N': {
    N: [91, 98, 107, 120, 148, 186, 151, 126, 114, 101, 91, 85],
    'NE/NW': [151, 278, 416, 524, 581, 596, 574, 511, 401, 274, 151, 110],
    'E/W': [634, 713, 748, 719, 685, 663, 669, 694, 710, 685, 622, 590],
    'SE/SW': [798, 751, 650, 498, 391, 341, 375, 480, 628, 729, 786, 801],
    S: [675, 549, 363, 183, 133, 133, 136, 180, 360, 536, 666, 713],
    HOR: [732, 830, 890, 905, 893, 880, 877, 883, 868, 814, 726, 685],
  },
};

// ตาราง 2.5ก Shaded Glass SHGF (SI, W/m², 0-24°N)
export const SHGF_SHADED_SI: Record<Direction6, number[]> = {
  N: [98, 107, 114, 126, 137, 142, 142, 133, 117, 107, 101, 95],
  'NE/NW': [98, 107, 117, 130, 142, 148, 145, 136, 120, 107, 101, 95],
  'E/W': [107, 114, 123, 133, 142, 145, 148, 145, 129, 120, 107, 101],
  'SE/SW': [117, 120, 126, 129, 129, 129, 133, 136, 133, 126, 120, 114],
  S: [120, 123, 123, 126, 126, 126, 129, 133, 129, 126, 123, 117],
  HOR: [50, 50, 60, 76, 88, 98, 98, 88, 73, 60, 54, 47],
};

// Table 6.6 SHGF (IP, Btu/h·ft²)
export const SHGF_IP: Record<string, Record<Direction6, number[]>> = {
  '20°N': {
    N: [29, 31, 34, 38, 47, 59, 48, 40, 36, 32, 29, 27],
    'NE/NW': [48, 88, 132, 166, 184, 189, 182, 162, 127, 87, 48, 35],
    'E/W': [201, 226, 237, 228, 217, 210, 212, 220, 225, 217, 197, 187],
    'SE/SW': [253, 238, 206, 158, 124, 108, 119, 152, 199, 231, 249, 254],
    S: [214, 174, 115, 58, 42, 42, 43, 57, 114, 170, 211, 226],
    HOR: [232, 263, 284, 287, 283, 279, 278, 280, 275, 258, 230, 217],
  },
  '24°N': {
    N: [27, 30, 34, 37, 43, 55, 45, 38, 35, 31, 27, 26],
    'NE/NW': [41, 80, 124, 159, 178, 184, 176, 156, 119, 79, 42, 29],
    'E/W': [190, 220, 234, 228, 218, 212, 213, 222, 225, 215, 187, 180],
    'SE/SW': [253, 243, 214, 169, 132, 117, 129, 162, 206, 236, 249, 254],
    S: [227, 192, 137, 75, 46, 43, 46, 72, 134, 187, 224, 237],
    HOR: [214, 249, 275, 283, 282, 279, 278, 277, 266, 244, 213, 199],
  },
  '32°N': {
    N: [24, 27, 32, 36, 38, 44, 40, 37, 33, 28, 24, 22],
    'NE/NW': [29, 65, 107, 146, 170, 176, 167, 141, 103, 63, 29, 22],
    'E/W': [175, 205, 227, 227, 220, 214, 215, 219, 215, 195, 173, 162],
    'SE/SW': [249, 248, 227, 187, 155, 139, 150, 181, 218, 239, 246, 246],
    S: [246, 221, 176, 115, 74, 60, 72, 111, 171, 215, 243, 252],
    HOR: [176, 217, 252, 271, 277, 276, 273, 265, 244, 213, 175, 158],
  },
  '40°N': {
    N: [20, 24, 29, 34, 37, 48, 38, 35, 30, 25, 20, 18],
    'NE/NW': [20, 50, 93, 140, 165, 172, 163, 135, 87, 49, 20, 18],
    'E/W': [154, 186, 218, 224, 220, 216, 216, 216, 203, 180, 151, 135],
    'SE/SW': [241, 246, 236, 203, 175, 161, 170, 196, 226, 238, 237, 232],
    S: [254, 241, 206, 154, 113, 95, 109, 149, 200, 234, 250, 253],
    HOR: [133, 180, 223, 252, 265, 267, 262, 247, 215, 177, 132, 113],
  },
};

// ---------------------------------------------------------------------------
// 9. Shading Coefficients (SC) — Table 6.7
// ---------------------------------------------------------------------------
export interface ShadingCoeffRow {
  id: string;
  glazingTh: string;
  glazingEn: string;
  noShade: number;
  venetianMed: number;
  venetianLight: number;
  rollerDark: number;
  rollerLight: number;
  rollerTranslucent: number;
}

export const SHADING_COEFF_TABLE: ShadingCoeffRow[] = [
  { id: 'single-clear', glazingTh: 'กระจกใสชั้นเดียว (Single Clear 1/4")', glazingEn: 'Single Clear (1/4 in.)', noShade: 0.94, venetianMed: 0.74, venetianLight: 0.67, rollerDark: 0.81, rollerLight: 0.39, rollerTranslucent: 0.44 },
  { id: 'single-ha', glazingTh: 'กระจกดูดความร้อนชั้นเดียว (Single Heat Absorbing 1/4")', glazingEn: 'Single Heat Absorbing (1/4 in.)', noShade: 0.69, venetianMed: 0.57, venetianLight: 0.53, rollerDark: 0.45, rollerLight: 0.3, rollerTranslucent: 0.36 },
  { id: 'double-clear', glazingTh: 'กระจกใส 2 ชั้น (Double Clear 1/4")', glazingEn: 'Double Clear (1/4 in.)', noShade: 0.81, venetianMed: 0.62, venetianLight: 0.58, rollerDark: 0.71, rollerLight: 0.35, rollerTranslucent: 0.4 },
  { id: 'double-ha', glazingTh: 'กระจกดูดความร้อน 2 ชั้น (Double Heat Absorbing 1/4")', glazingEn: 'Double Heat Absorbing (1/4 in.)', noShade: 0.55, venetianMed: 0.39, venetianLight: 0.36, rollerDark: 0.4, rollerLight: 0.22, rollerTranslucent: 0.3 },
];

// ---------------------------------------------------------------------------
// 10. Solar CLF for Glass — With Interior Shading (ตาราง 2.6 / Table 6.10)
//     & Without Interior Shading — Medium Construction (ตาราง 2.7)
// ---------------------------------------------------------------------------
export const GLASS_CLF_WITH_SHADE: Record<Direction9, number[]> = {
  N: [0.08, 0.07, 0.06, 0.06, 0.07, 0.73, 0.66, 0.65, 0.73, 0.8, 0.86, 0.89, 0.89, 0.86, 0.82, 0.75, 0.78, 0.91, 0.24, 0.18, 0.15, 0.13, 0.11, 0.1],
  NE: [0.03, 0.02, 0.02, 0.02, 0.02, 0.56, 0.76, 0.74, 0.58, 0.37, 0.29, 0.27, 0.26, 0.24, 0.22, 0.2, 0.16, 0.12, 0.06, 0.05, 0.04, 0.04, 0.03, 0.03],
  E: [0.03, 0.02, 0.02, 0.02, 0.02, 0.47, 0.72, 0.8, 0.76, 0.62, 0.41, 0.27, 0.24, 0.22, 0.2, 0.17, 0.14, 0.11, 0.06, 0.05, 0.05, 0.04, 0.03, 0.03],
  SE: [0.03, 0.03, 0.02, 0.02, 0.02, 0.3, 0.57, 0.74, 0.81, 0.79, 0.68, 0.49, 0.33, 0.28, 0.25, 0.22, 0.18, 0.13, 0.08, 0.07, 0.06, 0.05, 0.04, 0.04],
  S: [0.04, 0.04, 0.03, 0.03, 0.03, 0.09, 0.16, 0.23, 0.38, 0.58, 0.75, 0.83, 0.8, 0.68, 0.5, 0.35, 0.27, 0.19, 0.11, 0.09, 0.08, 0.07, 0.06, 0.05],
  SW: [0.05, 0.05, 0.04, 0.04, 0.03, 0.07, 0.11, 0.14, 0.16, 0.19, 0.22, 0.38, 0.59, 0.75, 0.83, 0.81, 0.69, 0.45, 0.16, 0.12, 0.1, 0.09, 0.07, 0.06],
  W: [0.05, 0.05, 0.04, 0.04, 0.03, 0.06, 0.09, 0.11, 0.13, 0.15, 0.16, 0.17, 0.31, 0.53, 0.72, 0.82, 0.81, 0.61, 0.16, 0.12, 0.1, 0.08, 0.07, 0.06],
  NW: [0.05, 0.04, 0.04, 0.03, 0.03, 0.07, 0.11, 0.14, 0.17, 0.19, 0.2, 0.21, 0.22, 0.3, 0.52, 0.73, 0.82, 0.69, 0.16, 0.12, 0.1, 0.08, 0.07, 0.06],
  HOR: [0.06, 0.05, 0.04, 0.04, 0.03, 0.12, 0.27, 0.44, 0.59, 0.72, 0.81, 0.85, 0.85, 0.81, 0.71, 0.58, 0.42, 0.25, 0.14, 0.12, 0.1, 0.08, 0.07, 0.06],
};

export const GLASS_CLF_NO_SHADE_MED: Record<Direction9, number[]> = {
  N: [0.23, 0.2, 0.18, 0.16, 0.14, 0.34, 0.41, 0.46, 0.53, 0.59, 0.65, 0.7, 0.73, 0.75, 0.76, 0.74, 0.75, 0.79, 0.61, 0.5, 0.42, 0.36, 0.31, 0.27],
  NE: [0.07, 0.06, 0.06, 0.05, 0.04, 0.21, 0.36, 0.44, 0.45, 0.4, 0.36, 0.33, 0.31, 0.3, 0.28, 0.26, 0.23, 0.21, 0.17, 0.15, 0.13, 0.11, 0.09, 0.08],
  E: [0.07, 0.06, 0.06, 0.05, 0.05, 0.18, 0.33, 0.44, 0.5, 0.51, 0.46, 0.39, 0.35, 0.31, 0.29, 0.26, 0.23, 0.21, 0.17, 0.15, 0.13, 0.11, 0.1, 0.08],
  SE: [0.09, 0.08, 0.07, 0.06, 0.05, 0.14, 0.26, 0.38, 0.48, 0.54, 0.56, 0.51, 0.45, 0.4, 0.36, 0.33, 0.29, 0.25, 0.21, 0.18, 0.16, 0.14, 0.12, 0.1],
  S: [0.12, 0.11, 0.09, 0.08, 0.07, 0.08, 0.11, 0.14, 0.21, 0.31, 0.42, 0.52, 0.57, 0.58, 0.53, 0.47, 0.41, 0.36, 0.29, 0.25, 0.21, 0.18, 0.16, 0.14],
  SW: [0.15, 0.14, 0.12, 0.1, 0.09, 0.09, 0.1, 0.12, 0.13, 0.15, 0.17, 0.23, 0.33, 0.44, 0.53, 0.58, 0.59, 0.53, 0.41, 0.33, 0.28, 0.24, 0.21, 0.18],
  W: [0.15, 0.13, 0.11, 0.1, 0.09, 0.09, 0.09, 0.1, 0.11, 0.12, 0.13, 0.14, 0.19, 0.29, 0.4, 0.5, 0.56, 0.55, 0.41, 0.33, 0.27, 0.23, 0.2, 0.17],
  NW: [0.14, 0.12, 0.11, 0.09, 0.08, 0.09, 0.1, 0.11, 0.13, 0.14, 0.16, 0.17, 0.18, 0.21, 0.3, 0.42, 0.51, 0.54, 0.39, 0.32, 0.26, 0.22, 0.19, 0.16],
  HOR: [0.16, 0.14, 0.12, 0.11, 0.09, 0.11, 0.16, 0.24, 0.33, 0.43, 0.52, 0.59, 0.64, 0.67, 0.66, 0.62, 0.56, 0.47, 0.38, 0.32, 0.28, 0.24, 0.21, 0.18],
};

// ---------------------------------------------------------------------------
// 11. Overhead Shading Factor (Table 6.11 Commercial & Table 6.21 Residential SLF)
// ---------------------------------------------------------------------------
export type OverhangTime = '9 am' | 'Noon' | '3 pm' | '6 pm';
export const OVERHANG_TIMES: OverhangTime[] = ['9 am', 'Noon', '3 pm', '6 pm'];
export const OVERHANG_LATS = ['24°N', '32°N', '40°N', '48°N', '56°N'] as const;

// null = completely shaded (—), -1 = shading not effective (*)
export const OVERHANG_TABLE_611: Record<
  (typeof OVERHANG_LATS)[number],
  Record<Direction8, Record<OverhangTime, number | null>>
> = {
  '24°N': {
    N: { '9 am': null, Noon: null, '3 pm': null, '6 pm': 0.58 },
    NE: { '9 am': 1.89, Noon: null, '3 pm': null, '6 pm': null },
    E: { '9 am': 1.0, Noon: null, '3 pm': null, '6 pm': null },
    SE: { '9 am': 0.93, Noon: 4.55, '3 pm': null, '6 pm': null },
    S: { '9 am': 4.35, Noon: 3.57, '3 pm': 4.35, '6 pm': null },
    SW: { '9 am': null, Noon: 4.55, '3 pm': 0.93, '6 pm': null },
    W: { '9 am': null, Noon: null, '3 pm': 1.0, '6 pm': -1 },
    NW: { '9 am': null, Noon: null, '3 pm': 1.89, '6 pm': -1 },
  },
  '32°N': {
    N: { '9 am': null, Noon: null, '3 pm': null, '6 pm': 0.63 },
    NE: { '9 am': 2.17, Noon: null, '3 pm': null, '6 pm': null },
    E: { '9 am': 0.97, Noon: null, '3 pm': null, '6 pm': null },
    SE: { '9 am': 1.0, Noon: 3.33, '3 pm': null, '6 pm': null },
    S: { '9 am': 2.63, Noon: 2.38, '3 pm': 2.63, '6 pm': null },
    SW: { '9 am': null, Noon: 3.33, '3 pm': 1.0, '6 pm': null },
    W: { '9 am': null, Noon: null, '3 pm': 0.97, '6 pm': -1 },
    NW: { '9 am': null, Noon: null, '3 pm': 2.17, '6 pm': -1 },
  },
  '40°N': {
    N: { '9 am': null, Noon: null, '3 pm': null, '6 pm': 0.83 },
    NE: { '9 am': 2.13, Noon: null, '3 pm': null, '6 pm': null },
    E: { '9 am': 0.89, Noon: null, '3 pm': null, '6 pm': null },
    SE: { '9 am': 0.86, Noon: 2.33, '3 pm': null, '6 pm': null },
    S: { '9 am': 1.85, Noon: 1.59, '3 pm': 1.85, '6 pm': null },
    SW: { '9 am': null, Noon: 2.33, '3 pm': 0.86, '6 pm': null },
    W: { '9 am': null, Noon: null, '3 pm': 0.89, '6 pm': -1 },
    NW: { '9 am': null, Noon: null, '3 pm': 2.13, '6 pm': -1 },
  },
  '48°N': {
    N: { '9 am': null, Noon: null, '3 pm': null, '6 pm': 1.37 },
    NE: { '9 am': 3.03, Noon: null, '3 pm': null, '6 pm': null },
    E: { '9 am': 0.83, Noon: null, '3 pm': null, '6 pm': null },
    SE: { '9 am': 0.73, Noon: 1.67, '3 pm': null, '6 pm': null },
    S: { '9 am': 1.33, Noon: 1.19, '3 pm': 1.33, '6 pm': null },
    SW: { '9 am': null, Noon: 1.67, '3 pm': 0.73, '6 pm': null },
    W: { '9 am': null, Noon: null, '3 pm': 0.83, '6 pm': -1 },
    NW: { '9 am': null, Noon: null, '3 pm': 3.03, '6 pm': -1 },
  },
  '56°N': {
    N: { '9 am': null, Noon: null, '3 pm': null, '6 pm': 1.61 },
    NE: { '9 am': 3.45, Noon: null, '3 pm': null, '6 pm': null },
    E: { '9 am': 0.74, Noon: null, '3 pm': null, '6 pm': null },
    SE: { '9 am': 0.61, Noon: 1.33, '3 pm': null, '6 pm': null },
    S: { '9 am': 1.08, Noon: 0.93, '3 pm': 1.08, '6 pm': null },
    SW: { '9 am': null, Noon: 1.33, '3 pm': 0.61, '6 pm': null },
    W: { '9 am': null, Noon: null, '3 pm': 0.74, '6 pm': -1 },
    NW: { '9 am': null, Noon: null, '3 pm': 3.45, '6 pm': -1 },
  },
};

// ---------------------------------------------------------------------------
// 12. Occupants Heat Gain (Table 3 SI W & Table 6.13 IP Btu/h)
// ---------------------------------------------------------------------------
export interface OccupantHeatRow {
  id: string;
  activityTh: string;
  activityEn: string;
  application: string;
  shgSI: number; // W
  lhgSI: number; // W
  shgIP: number; // Btu/h
  lhgIP: number; // Btu/h
}

export const OCCUPANTS_HEAT_TABLE: OccupantHeatRow[] = [
  { id: 'theater-matinee', activityTh: 'นั่งดูภาพยนตร์ (รอบกลางวัน)', activityEn: 'Seated at theater (matinee)', application: 'Theater — matinee', shgSI: 65, lhgSI: 30, shgIP: 225, lhgIP: 105 },
  { id: 'theater-night', activityTh: 'นั่งดูภาพยนตร์ (รอบกลางคืน) / ผู้โดยสารเครื่องบิน', activityEn: 'Seated at theater (night) / Aircraft Pax', application: 'Theater — night / Cabin', shgSI: 70, lhgSI: 35, shgIP: 245, lhgIP: 105 },
  { id: 'seated-light', activityTh: 'นั่งเรียน / งานเบามาก (ห้องเรียน, สำนักงาน, โรงแรม)', activityEn: 'Seated, very light work', application: 'Classroom, offices, hotels', shgSI: 70, lhgSI: 45, shgIP: 245, lhgIP: 155 },
  { id: 'mod-office', activityTh: 'ทำงานสำนักงานปานกลาง (Moderately active office)', activityEn: 'Moderately active office work', application: 'Offices, hotels, apartments', shgSI: 75, lhgSI: 55, shgIP: 250, lhgIP: 200 },
  { id: 'standing-light', activityTh: 'ยืน ทำงานเบา เดินช้า (ห้างสรรพสินค้า, ร้านค้า)', activityEn: 'Standing, light work; walking', application: 'Department store, retail', shgSI: 75, lhgSI: 55, shgIP: 250, lhgIP: 200 },
  { id: 'walking-standing', activityTh: 'เดิน ยืน (ธนาคาร, ร้านยา)', activityEn: 'Walking; standing', application: 'Drug store, bank', shgSI: 75, lhgSI: 70, shgIP: 250, lhgIP: 250 },
  { id: 'restaurant', activityTh: 'นั่งรับประทานอาหาร (รวมอาหาร 18 W / 60 Btu/h)', activityEn: 'Sedentary work (Restaurant)', application: 'Restaurant', shgSI: 80, lhgSI: 80, shgIP: 275, lhgIP: 275 },
  { id: 'bench-work', activityTh: 'งานประกอบเบาในโรงงาน (Light bench work)', activityEn: 'Light bench work', application: 'Factory', shgSI: 80, lhgSI: 140, shgIP: 275, lhgIP: 475 },
  { id: 'dancing', activityTh: 'เต้นรำปานกลาง (Moderate dancing)', activityEn: 'Moderate dancing', application: 'Dance hall', shgSI: 90, lhgSI: 160, shgIP: 305, lhgIP: 545 },
  { id: 'light-machine', activityTh: 'เดิน 4.8 km/h / งานเครื่องจักรเบา', activityEn: 'Walking 3 mph; light machine work', application: 'Factory', shgSI: 110, lhgSI: 185, shgIP: 375, lhgIP: 625 },
  { id: 'bowling', activityTh: 'โบว์ลิ่ง (Bowling)', activityEn: 'Bowling', application: 'Bowling alley', shgSI: 170, lhgSI: 255, shgIP: 580, lhgIP: 870 },
  { id: 'heavy-work', activityTh: 'งานหนักในโรงงาน (Heavy work)', activityEn: 'Heavy work', application: 'Factory', shgSI: 170, lhgSI: 255, shgIP: 580, lhgIP: 870 },
  { id: 'heavy-machine', activityTh: 'งานเครื่องจักรหนัก / ยกของหนัก', activityEn: 'Heavy machine work; lifting', application: 'Factory', shgSI: 185, lhgSI: 285, shgIP: 635, lhgIP: 965 },
  { id: 'athletics', activityTh: 'ออกกำลังกาย / กีฬา (Gymnasium)', activityEn: 'Athletics', application: 'Gymnasium', shgSI: 210, lhgSI: 315, shgIP: 710, lhgIP: 1090 },
];

// ---------------------------------------------------------------------------
// 13. Infiltration (ACH & Crack), Outdoor Air (Ventilation), & Allowances
// ---------------------------------------------------------------------------
export interface QuickRefFactor {
  id: string;
  category: 'vent' | 'infiltration' | 'allowance';
  itemTh: string;
  itemEn: string;
  valueText: string;
  note: string;
}

export const QUICK_FACTORS_TABLE: QuickRefFactor[] = [
  // Ventilation / Outdoor Air
  { id: 'oa-aircraft', category: 'vent', itemTh: 'ห้องโดยสารเครื่องบิน (14 CFR 25.831)', itemEn: 'Aircraft Cabin Minimum OA (14 CFR 25.831)', valueText: '≥ 0.55 lb/min·คน (~4.16 g/s ≈ 7.3 CFM)', note: 'มาตรฐานการบิน (Pressurized — ไม่มี Infiltration)' },
  { id: 'oa-classroom', category: 'vent', itemTh: 'ห้องเรียน (Classroom — ASHRAE 62.1)', itemEn: 'Classroom (ASHRAE 62.1)', valueText: '3.8 L/s·คน + 0.3 L/s·m² (หรือ 15 CFM/คน)', note: 'สไลด์หน้า 66 & ตัวอย่างห้องเรียน 200 L/s' },
  { id: 'oa-office', category: 'vent', itemTh: 'สำนักงาน (Office Space)', itemEn: 'Office Space', valueText: '20 CFM/คน (10 L/s·คน)', note: 'สไลด์หน้า 66' },
  { id: 'oa-auditorium', category: 'vent', itemTh: 'หอประชุม / โรงละคร (Auditorium)', itemEn: 'Auditorium', valueText: '15 CFM/คน (8 L/s·คน)', note: 'สไลด์หน้า 66' },
  { id: 'oa-restroom', category: 'vent', itemTh: 'ห้องน้ำสาธารณะ (Public Restrooms)', itemEn: 'Public Restrooms', valueText: '50 CFM/คน (25 L/s·คน)', note: 'สไลด์หน้า 66' },
  { id: 'oa-locker', category: 'vent', itemTh: 'ห้องล็อกเกอร์ (Locker Rooms)', itemEn: 'Locker Rooms', valueText: '0.5 CFM/ft² (2.5 L/s·m²)', note: 'สไลด์หน้า 66' },
  // Infiltration ACH & Crack
  { id: 'inf-neut-poor', category: 'infiltration', itemTh: 'ความดันปกติ — ก่อสร้างหลวม (Neutral, Poor)', itemEn: 'Neutral pressure, poor construction', valueText: '1.0 ACH', note: 'สไลด์หน้า 59' },
  { id: 'inf-neut-avg', category: 'infiltration', itemTh: 'ความดันปกติ — ก่อสร้างปานกลาง (Neutral, Average)', itemEn: 'Neutral pressure, average construction', valueText: '0.6 ACH', note: 'สไลด์หน้า 59' },
  { id: 'inf-neut-tight', category: 'infiltration', itemTh: 'ความดันปกติ — ก่อสร้างแน่น (Neutral, Tight)', itemEn: 'Neutral pressure, tight construction', valueText: '0.3 ACH', note: 'สไลด์หน้า 59' },
  { id: 'inf-press-poor', category: 'infiltration', itemTh: 'ห้องอัดความดัน — ก่อสร้างหลวม (Pressurized, Poor)', itemEn: 'Pressurized, poor construction', valueText: '0.5 ACH', note: 'สไลด์หน้า 59' },
  { id: 'inf-press-avg', category: 'infiltration', itemTh: 'ห้องอัดความดัน — ก่อสร้างปานกลาง (Pressurized, Avg)', itemEn: 'Pressurized, average construction', valueText: '0.3 ACH', note: 'สไลด์หน้า 59' },
  { id: 'inf-press-tight', category: 'infiltration', itemTh: 'ห้องอัดความดัน — ก่อสร้างแน่น (Pressurized, Tight)', itemEn: 'Pressurized, tight construction', valueText: '0.0 ACH', note: 'เช่น ห้องโดยสารเครื่องบิน / Cleanroom' },
  { id: 'inf-crack-win', category: 'infiltration', itemTh: 'วิธีรอยรั่ว: หน้าต่าง (Crack Method — Windows)', itemEn: 'Crack Method — Windows', valueText: '0.37 CFM / ft of sash crack', note: 'สไลด์หน้า 60' },
  { id: 'inf-crack-door', category: 'infiltration', itemTh: 'วิธีรอยรั่ว: ประตูบ้าน / ประตูอาคารพาณิชย์', itemEn: 'Crack Method — Doors (Res / Non-Res)', valueText: '0.50 / 1.00 CFM per ft²', note: 'สไลด์หน้า 60' },
  // Allowances (Color k, Lighting Fsa, Fan, Duct)
  { id: 'alw-color-k', category: 'allowance', itemTh: 'ค่าปรับสีผิว (Color Correction Factor k)', itemEn: 'Color Correction Factor k (CLTDc)', valueText: 'หลังคาอ่อน 0.50 | ผนังอ่อน 0.65 | สีเข้ม 1.00', note: 'สไลด์หน้า 29 (กระจกไม่ใช้ k)' },
  { id: 'alw-light-fsa', category: 'allowance', itemTh: 'ค่าบัลลาสต์หลอดไฟ (Lighting F_sa / BF)', itemEn: 'Lighting Special Allowance (F_sa)', valueText: 'LED/ไส้ = 1.00 | ฟลูออเรสเซนต์ = 1.25', note: 'สไลด์หน้า 54, 69' },
  { id: 'alw-fan', category: 'allowance', itemTh: 'ความร้อนพัดลม (Fan Heat Allowance)', itemEn: 'Fan Heat Allowance (% of BSCL)', valueText: '1 in.wg: 2.5% | 2 in.wg: 5% | 4 in.wg: 10%', note: 'Draw-through บวก BSCL, Blow-through บวก CSCL (หน้า 68)' },
  { id: 'alw-duct', category: 'allowance', itemTh: 'ความร้อนเข้าท่อลม (Supply Duct Heat Gain)', itemEn: 'Insulated Supply Duct Heat Gain', valueText: '1–3% BSCL (เชิงพาณิชย์) | 5–10% (บ้านพัก)', note: 'สไลด์หน้า 67, 76' },
];
