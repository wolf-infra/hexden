// What the stack, the inspector and the picker show: labels, help texts, small icons.

import { DEV, SHORT } from './catalogue';
import { type RackState, type Row, dims, rowAt, span, spanOf, tagName } from './rack';

export const ZONE_NAMES = ['front', 'middle', 'back'];
export function cellText(s: RackState, r: Row, z: number, i: number): [string, string] {
  const [f, m, b] = r;
  if (z === 0) {
    if (f[0] === 'keystone')
      return [SHORT['keystone'], `${f[1]} ports${f[1] === 8 ? ' (4 + 4)' : ''}`];
    if (f[0] === 'empty') return ['Empty U', 'drop a device here'];
    if (f[0] === 'blank') return ['Blank', 'vented plate'];
    if (f[0] === 'brush') return ['Brush panel', 'cable pass-through'];
    if (f[0] === 'fan') return ['Fan panel', `${f[1] === 80 ? '2 × ' : ''}${f[1]} mm`];
    if (f[0] === 'open-shelf') return ['Open shelf', `${f[1]}U`];
    if (f[0] === 'drawer') return ['Drawer', `${f[1]}U`];
    return [SHORT[f[0]], tagName(s, i) || `${dims(s, f[0])[1]} mm deep`];
  }
  if (z === 1) {
    if (m[0] === 'rails') return ['Rails', 'under the device'];
    if (m[0] === 'shelf')
      return [
        'Shelf',
        [m[1] && 'brick bay', m[2] && 'controller'].filter(Boolean).join(' + ') || 'plain',
      ];
    if (m[0] === 'caddy')
      return ['Brick caddy', `${m[1]} brick${m[1] === 1 ? '' : 's'}${m[2] ? ' + controller' : ''}`];
    if (m[0] === 'tray') return m[1] ? ['Shelf tray', 'lipped'] : ['Cable tray', 'vented'];
    if (m[0] === 'drawer') return ['Drawer box', 'on the rails'];
    return ['Nothing', ''];
  }
  return BACK_TEXT[b[0]];
}
const BACK_TEXT: Record<string, [string, string]> = {
  vent: ['Vented', 'cover'],
  slots: ['Cable slots', 'cover'],
  solid: ['Solid', 'cover'],
  switch: ['Switch tray', 'ports out the back'],
  open: ['Open', 'no cover'],
};
export const BACK_HELP: Record<string, string> = {
  vent: 'A 1U vented cover.',
  slots: 'A cover with cable slots: where cords leave the rack.',
  solid: 'A plain cover, no vents.',
  switch: 'The TL-SG108E on a tray, ports out the back.',
  open: 'No cover in this U.',
};
/** U label of a row: "U3" or "U4–3" (top first, as the stack shows it). */
export function uLabel(s: RackState, i: number, topFirst = true): string {
  const k = rowAt(s, i),
    n = span(s, s.rows[i]);
  if (n === 1) return `U${k + 1}`;
  return topFirst ? `U${k + n}–${k + 1}` : `U${k + 1}–${k + n}`;
}

export function summary(s: RackState, group: string): string {
  const printers: Record<string, string> = {
    'mega-pro': 'Mega Pro',
    ender3: 'Ender 3',
    'prusa-mk4': 'MK4',
    bambu: 'Bambu',
    custom: 'Custom bed',
  };
  return group === 'Setup'
    ? `${printers[s.printer]} · ${s.rack_u}U · ${s.rack_d} mm`
    : group === 'Look'
      ? `${s.preset[0].toUpperCase()}${s.preset.slice(1)}`
      : group === 'Faceplates'
        ? [
            s.window_style === 'open' ? 'Open window' : 'Grill',
            s.nameplates && 'tags',
            s.led_strip && 'light bars',
          ]
            .filter(Boolean)
            .join(' · ')
        : [
            s.side === 'magnet' ? 'Magnetic sides' : 'Open frame',
            s.fan === 'base' ? 'fan' : 'no fan',
            s.feet_h ? `${s.feet_h} mm feet` : 'no feet',
          ].join(' · ');
}

export interface Icon {
  h: number;
  ghost: boolean;
  rects: { x: number; y: number; w: number; h: number; rx: number }[];
  circles: { cx: number; cy: number; r: number }[];
}
/** A small front view: the plate, its window(s), jacks, fans or slot, its height in U. */
export function deviceIcon(s: RackState, k: string): Icon {
  const h = 12 * spanOf(s, k) + 4,
    d = DEV[k];
  // a window per unit, to scale: 44 px for 180 mm
  const units = d
    ? Array.from({ length: d[3] ?? 1 }, (_, j) => {
        const n = d[3] ?? 1,
          w = (44 * d[0]) / 180,
          g = d[4] ? (44 * d[4]) / 180 : 0,
          uw = (w - (n - 1) * g) / n;
        return {
          x: +(30 - w / 2 + j * (uw + g)).toFixed(1),
          y: 4,
          w: +uw.toFixed(1),
          h: h - 8,
          rx: 1.5,
        };
      })
    : [{ x: 8, y: 4, w: 44, h: h - 8, rx: 1.5 }];
  const rects =
    k === 'keystone'
      ? [0, 1, 2, 3, 5, 6, 7, 8].map((i) => ({ x: 9 + i * 5.2, y: 5, w: 4, h: 6, rx: 0.6 }))
      : k === 'blank' || k === 'empty' || k === 'fan'
        ? []
        : k === 'brush'
          ? [{ x: 12, y: h / 2 - 3, w: 36, h: 6, rx: 1 }]
          : k === 'drawer'
            ? [{ x: 22, y: 5, w: 16, h: 3, rx: 1.5 }]
            : k === 'open-shelf'
              ? [{ x: 7, y: 4, w: 46, h: h - 8, rx: 1.5 }]
              : units;
  const circles =
    k === 'blank'
      ? Array.from({ length: 9 }, (_, i) => ({ cx: 12 + i * 5, cy: h / 2, r: 1.3 }))
      : k === 'fan'
        ? [20, 40].map((cx) => ({ cx, cy: h / 2, r: h / 2 - 4 }))
        : [];
  return { h, ghost: k === 'empty', rects, circles };
}
