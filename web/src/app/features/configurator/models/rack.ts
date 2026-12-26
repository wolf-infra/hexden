// The rack: its state, rows and the values derived from them. Pure functions, no DOM.
// Keep it in step with hardware/3d-prints/rack-lib.scad.

import { DEV, type Dims, PANELS, REAR_EXHAUST, U, type Vec3, isNet } from './catalogue';

export interface Colors {
  frame: string;
  panel: string;
  insert: string;
}

// ---- rows: one per U (a taller device spans several), bottom to top ------------------------
// [front, middle, back], each [kind, ...args], as `slots` in rack-lib.scad:
//   front  [device, hostname] | ["keystone", ports] | ["fan", 80|92|120] | ["open-shelf", U]
//          | ["drawer", U] | ["brush"] | ["blank"] | ["empty"]
//   middle ["rails"] | ["shelf", bay, cradle] | ["caddy", bricks, cradle] | ["tray", lip]
//          | ["drawer"] | ["none"]
//   back   ["vent"] | ["slots"] | ["solid"] | ["switch"] | ["open"]
export type Front = [kind: string, arg?: string | number];
export type Middle = [kind: string, a?: number | boolean, cradle?: boolean];
export type Back = [kind: string];
export type Row = [Front, Middle, Back];

export interface RackState {
  rows: Row[];
  printer: string;
  custom_bed: Vec3;
  standard: string;
  custom_w: number;
  rack_u: number;
  rack_d: number;
  preset: string;
  colors: Colors;
  vents: string;
  pattern: string;
  top_style: string;
  logo_text: string;
  hex_d: number;
  grade_min: number;
  ring: number;
  fade_cut: number;
  medallion: string;
  front_logo: boolean;
  front_text: string;
  u_numbers: boolean;
  window_style: string;
  nameplates: boolean;
  led_strip: boolean;
  window_align: string;
  front_screws: string;
  nut_shape: string;
  custom_device: Vec3;
  fill_blanks: boolean;
  side: string;
  magnets: string;
  side_vents: string;
  rear: string;
  fan: string;
  feet_h: number;
  feet_inset: number;
  filters: boolean;
}
export type OptionKey = Exclude<keyof RackState, 'rows'>;

// ---- derived values ---------------------------------------------------------------------
export const innerW = (s: RackState) =>
  s.standard === '10inch' ? 222.25 : s.standard === 'custom' ? s.custom_w : 192;
export const dims = (s: RackState, k: string): Dims => (k === 'custom' ? s.custom_device : DEV[k]);
export const isDevice = (k: string) => !PANELS.includes(k);
export const isWide = (s: RackState, k: string) => isDevice(k) && dims(s, k)[0] >= innerW(s) - 20;
/** U taken by a fan panel of fan size `size` (fan_u in rack-lib.scad). */
export const fanU = (size: number) => Math.ceil((size + 4) / U);
/** How many U a front takes: a device by its height, a fan panel by its fans, a shelf or drawer as set. */
export function frontSpan(s: RackState, f: Front): number {
  const [k, a] = f;
  if (isDevice(k)) return Math.max(1, Math.ceil((dims(s, k)[2] + 9) / U));
  if (k === 'fan') return fanU(Number(a) || 80);
  return ['open-shelf', 'drawer'].includes(k) ? Number(a) || 1 : 1;
}
/** How many U a catalogue item takes when dropped (with its default front). */
export const spanOf = (s: RackState, k: string) => frontSpan(s, defaultFront(k));
export const span = (s: RackState, r: Row) => frontSpan(s, r[0]);
export const maxBricks = (s: RackState) => Math.floor((innerW(s) - 6.4) / 50.4);
export const usedU = (s: RackState) => s.rows.reduce((a, r) => a + span(s, r), 0);
/** The first U (0-based) of row i. */
export const rowAt = (s: RackState, i: number) =>
  s.rows.slice(0, i).reduce((a, r) => a + span(s, r), 0);
const hasCradle = (s: RackState) =>
  s.rows.some((r) => ['shelf', 'caddy'].includes(r[1][0]) && r[1][2]);
// cords leave where the bricks are
export const backDefault = (s: RackState, k: string): Back =>
  s.rear === 'open'
    ? ['open']
    : isNet(k) || ['keystone', 'brush'].includes(k)
      ? ['slots']
      : ['vent'];
export const emptyRow = (s: RackState): Row => [['empty'], ['none'], backDefault(s, 'empty')];
export const hostname = (t: unknown) =>
  String(t ?? '')
    .replace(/[^A-Za-z0-9._-]/g, '')
    .slice(0, 10);

/** A catalogue item's front with its default argument. */
export const defaultFront = (k: string): Front =>
  k === 'keystone'
    ? ['keystone', 8]
    : k === 'fan'
      ? ['fan', 80]
      : ['open-shelf', 'drawer'].includes(k)
        ? [k, 1]
        : isDevice(k)
          ? [k, '']
          : [k];

/** The engineer's defaults for a dropped item: the middle that carries it and a back that lets it breathe. */
export function defaultRow(s: RackState, k: string, keepBack?: Back): Row {
  const front = defaultFront(k);
  const middle: Middle =
    k === 'keystone'
      ? ['caddy', Math.min(3, maxBricks(s)), !hasCradle(s)]
      : k === 'open-shelf'
        ? ['tray', true]
        : k === 'drawer'
          ? ['drawer']
          : !isDevice(k)
            ? ['none']
            : isWide(s, k)
              ? ['rails']
              : ['shelf', isNet(k), false];
  if (isNet(k) && !hasCradle(s) && !s.rows.some((r) => r[0][0] === 'keystone')) middle[2] = true;
  const back =
    keepBack && !(REAR_EXHAUST.includes(k) && keepBack[0] === 'solid') && keepBack[0] !== 'switch'
      ? keepBack
      : backDefault(s, k);
  return [front, middle, back];
}

/** Pad with empty U up to the height, drop empty U from the top while it overflows. */
export function normalize(s: RackState): void {
  while (usedU(s) < s.rack_u) s.rows.push(emptyRow(s));
  for (let i = s.rows.length - 1; i >= 0 && usedU(s) > s.rack_u; i--)
    if (s.rows[i][0][0] === 'empty') s.rows.splice(i, 1);
}

// ---- name tags -----------------------------------------------------------------------------
/** bz_tag in rack-lib.scad: wide 1U devices only. */
export const hasTag = (s: RackState, k: string) =>
  s.nameplates && isWide(s, k) && spanOf(s, k) === 1;
export function tagName(s: RackState, i: number): string {
  const r = s.rows[i];
  if (!r || !hasTag(s, r[0][0])) return '';
  if (r[0][1]) return String(r[0][1]);
  const n = s.rows.slice(0, i + 1).filter((x) => hasTag(s, x[0][0])).length;
  return `node-${String(n).padStart(2, '0')}`;
}

/** Post pieces: at most 4U each, as even as possible. */
export function segs(s: RackState): number[] {
  const n = Math.ceil(s.rack_u / 4);
  return Array.from({ length: n }, (_, i) => Math.floor(s.rack_u / n) + (i < s.rack_u % n ? 1 : 0));
}
// frame rails: a pair either side of every post splice (kit_at in rack-lib.scad), unless a middle
// there already ties the U; inside a taller device they become ties
export function frameRails(s: RackState): { kit: number[]; tie: number[] } {
  const sg = segs(s),
    starts = sg.map((_, i) => sg.slice(0, i).reduce((a, b) => a + b, 0));
  const mid = Math.floor(s.rack_u / 2);
  const at = sg.length > 1 ? starts.slice(1).flatMap((j) => [j - 1, j]) : [mid - 1, mid];
  const midU: number[] = [],
    inside: number[] = [];
  s.rows.forEach((r, i) => {
    const k = rowAt(s, i);
    if (r[1][0] !== 'none') midU.push(k);
    for (let j = 1; j < span(s, r); j++) inside.push(k + j);
  });
  return {
    kit: at.filter((k) => k >= 0 && k < s.rack_u && !midU.includes(k) && !inside.includes(k)),
    tie: at.filter((k) => k >= 0 && k < s.rack_u && inside.includes(k)),
  };
}
