/**
 * Shareable URL Query-String State Encoder & Decoder
 */

import { PropKey, PsychroState, STD_PRESSURE_KPA, UnitSystem, arePropsIndependent, buildStateFromDbWC } from './psychrometrics';
import { ProcessMode } from './processes';

export interface PinnedPoint {
  id: string;
  label: string;
  color: string;
  state: PsychroState;
}

export interface ShareableAppState {
  unit: UnitSystem;
  lang: 'th' | 'en';
  keys: [PropKey, PropKey];
  val1: number;
  val2: number;
  step: number | null; // null = guide closed, 0..8 = active step
  airflow: number;
  oaFraction: number;
  processMode: ProcessMode;
  pressureKpa: number;
  pinned: Array<{ label: string; color: string; dbC: number; w: number }>;
}

const VALID_KEYS: PropKey[] = ['DB', 'WB', 'RH', 'W', 'DP', 'h', 'v'];
const VALID_MODES: ProcessMode[] = ['two_point', 'mixing', 'coil', 'design'];

export function encodeStateToSearch(state: ShareableAppState): string {
  const params = new URLSearchParams();
  params.set('u', state.unit);
  params.set('lang', state.lang);
  params.set('pair', `${state.keys[0]}_${state.keys[1]}`);
  params.set('a', Number(state.val1.toFixed(5)).toString());
  params.set('b', Number(state.val2.toFixed(5)).toString());
  if (state.step !== null) params.set('step', String(state.step));
  params.set('flow', String(Math.round(state.airflow)));
  params.set('oa', Number(state.oaFraction.toFixed(3)).toString());
  params.set('mode', state.processMode);
  if (Math.abs(state.pressureKpa - STD_PRESSURE_KPA) > 0.05) {
    params.set('p', state.pressureKpa.toFixed(2));
  }
  if (state.pinned.length > 0) {
    // Compact format: label|color|dbC|w;...
    const encodedPts = state.pinned
      .slice(0, 8)
      .map(
        (pt) =>
          `${encodeURIComponent(pt.label)}~${pt.color.replace('#', '')}~${pt.dbC.toFixed(3)}~${pt.w.toFixed(6)}`
      )
      .join(',');
    params.set('pts', encodedPts);
  }
  return `?${params.toString()}`;
}

export function decodeStateFromSearch(search: string): Partial<ShareableAppState> & {
  decodedPinned?: PinnedPoint[];
} {
  const params = new URLSearchParams(search);
  const result: Partial<ShareableAppState> & { decodedPinned?: PinnedPoint[] } = {};

  const u = params.get('u');
  const unit: UnitSystem = u === 'SI' ? 'SI' : u === 'IP' ? 'IP' : 'IP';
  if (u === 'IP' || u === 'SI') result.unit = u;

  const lang = params.get('lang');
  if (lang === 'th' || lang === 'en') result.lang = lang;

  const pair = params.get('pair');
  if (pair) {
    const parts = pair.split('_') as [PropKey, PropKey];
    if (
      parts.length === 2 &&
      VALID_KEYS.includes(parts[0]) &&
      VALID_KEYS.includes(parts[1]) &&
      arePropsIndependent(parts[0], parts[1])
    ) {
      result.keys = parts;
    }
  }

  const a = params.get('a');
  const b = params.get('b');
  if (a !== null && !Number.isNaN(Number(a))) result.val1 = Number(a);
  if (b !== null && !Number.isNaN(Number(b))) result.val2 = Number(b);

  const step = params.get('step');
  if (step !== null) {
    const s = parseInt(step, 10);
    if (!Number.isNaN(s) && s >= 0 && s <= 8) result.step = s;
  }

  const flow = params.get('flow');
  if (flow !== null && !Number.isNaN(Number(flow)) && Number(flow) >= 0) {
    result.airflow = Number(flow);
  }

  const oa = params.get('oa');
  if (oa !== null && !Number.isNaN(Number(oa))) {
    result.oaFraction = Math.max(0, Math.min(1, Number(oa)));
  }

  const mode = params.get('mode') as ProcessMode | null;
  if (mode && VALID_MODES.includes(mode)) result.processMode = mode;

  const p = params.get('p');
  let pressureKpa = STD_PRESSURE_KPA;
  if (p !== null && !Number.isNaN(Number(p))) {
    const pNum = Number(p);
    if (pNum >= 40 && pNum <= 115) {
      pressureKpa = pNum;
      result.pressureKpa = pNum;
    }
  }

  const pts = params.get('pts');
  if (pts) {
    const decoded: PinnedPoint[] = [];
    const seenIds = new Set<string>();
    for (const seg of pts.split(',')) {
      const parts = seg.split('~');
      if (parts.length === 4) {
        const label = decodeURIComponent(parts[0]).slice(0, 12) || `P${decoded.length + 1}`;
        const hex = parts[1].match(/^[0-9a-fA-F]{6}$/) ? `#${parts[1]}` : '#EA580C';
        const dbC = Number(parts[2]);
        const w = Number(parts[3]);
        if (!Number.isNaN(dbC) && !Number.isNaN(w) && w >= 0 && w <= 0.05) {
          let id = label;
          if (seenIds.has(id)) id = `${label}-${decoded.length + 1}`;
          seenIds.add(id);
          decoded.push({
            id,
            label,
            color: hex,
            state: buildStateFromDbWC(dbC, w, unit, pressureKpa),
          });
        }
      }
    }
    if (decoded.length > 0) result.decodedPinned = decoded;
  }

  return result;
}
