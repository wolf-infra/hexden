// The parts to print (mirrors the rows), grouped by filament.

import { DEVICES } from './catalogue';
import { type RackState, frameRails, hasTag, isDevice, segs, span, tagName } from './rack';

export interface Part {
  name: string;
  qty: number;
  params: Record<string, unknown> & { part: string };
}
export function partsList(s: RackState): Part[] {
  const sg = segs(s),
    list: Part[] = [];
  const push = (name: string, qty: number, params: Part['params']) => {
    const e = list.find((x) => x.name === name);
    if (e) e.qty += qty;
    else list.push({ name, qty, params });
  };
  push('Fit test (print first: nuts, M6 holes, splice, inserts, cap)', 1, { part: 'fit-test' });
  const rails = (name: string, device: string, extra = {}) => {
    push(`${name}, left`, 1, { part: 'rail', device, right: false, ...extra });
    push(`${name}, right`, 1, { part: 'rail', device, right: true, ...extra });
  };
  sg.forEach((n, i) => {
    const p = `Post, ${n}U piece ${i + 1}`;
    if (s.led_strip) {
      push(`${p}, front left (strip slot, U numbers)`, 1, { part: 'post', piece: i, right: false });
      push(`${p}, rear right`, 1, { part: 'post', piece: i, right: false, front: false });
    } else push(`${p}, front left + rear right`, 2, { part: 'post', piece: i, right: false });
    push(`${p}, front right + rear left`, 2, { part: 'post', piece: i, right: true });
    if (s.led_strip)
      push(`Status strip carrier, ${n}U piece ${i + 1}`, 1, { part: 'strip-carrier', piece: i });
  });
  push('Cross beam, top', 2, { part: 'cross-beam' });
  push('Cross beam, base', 2, { part: 'cross-beam', base: true });
  push('Side beam, top (grip)', 2, { part: 'side-beam', grip: true });
  push('Side beam, base', 2, { part: 'side-beam', grip: false });
  push('Top plate', 1, { part: 'top-plate' });
  push(s.fan === 'base' ? 'Base plate (fan)' : 'Base plate', 1, { part: 'base-plate' });
  if (s.side !== 'none')
    sg.forEach((n, i) =>
      push(`Side panel, ${n}U piece ${i + 1}`, 2, { part: 'side-panel', piece: i }),
    );
  const starts = sg.map((_, i) => sg.slice(0, i).reduce((a, b) => a + b, 0));
  sg.forEach((_, i) => {
    const n = (i === sg.length - 1 ? s.rack_u : starts[i + 1] + 1) - (i === 0 ? 0 : starts[i] + 1);
    push(`Nut cassette ${i + 1}, front (rack nuts, ${n}U)`, 4, {
      part: 'cassette',
      piece: i,
      back: false,
    });
    push(`Nut cassette ${i + 1}, back (rail + side beam nuts)`, 4, {
      part: 'cassette',
      piece: i,
      back: true,
    });
  });
  const topBlank = s.front_logo
    ? s.rows.map((r, i) => (r[0][0] === 'blank' ? i : -1)).reduce((a, b) => Math.max(a, b), -1)
    : -1;
  s.rows.forEach((r, i) => {
    const [f, m] = r,
      k = f[0];
    if (k === 'keystone') {
      push(`Keystone patch panel, ${f[1]} ports`, 1, {
        part: 'keystone-panel',
        keystone_ports: f[1],
      });
      if (s.led_strip) push('Light bar', 1, { part: 'light-bar' });
    } else if (k === 'brush') push('Brush panel (cable pass-through)', 1, { part: 'brush-panel' });
    else if (k === 'fan')
      for (let p = 0; p < span(s, r); p++)
        push(`Fan panel, ${f[1]} mm: U ${p + 1} of ${span(s, r)}`, 1, {
          part: 'fan-panel',
          size: f[1],
          piece: p,
        });
    else if (k === 'open-shelf')
      for (let p = 0; p < span(s, r); p++)
        push(
          `Open shelf front, ${f[1]}U${span(s, r) > 1 ? `: U ${p + 1} of ${span(s, r)}` : ''}`,
          1,
          {
            part: 'shelf-front',
            units: f[1],
            piece: p,
          },
        );
    else if (k === 'drawer')
      push(`Drawer, ${f[1]}U (front and box, print front down)`, 1, {
        part: 'drawer',
        units: f[1],
      });
    else if (k === 'blank' || (k === 'empty' && s.fill_blanks))
      push(i === topBlank ? 'Blank, 1U with logo (print face up)' : 'Blank, 1U', 1, {
        part: 'blank',
        logo: i === topBlank,
      });
    else if (isDevice(k)) {
      const n = span(s, r);
      for (let p = 0; p < n; p++)
        push(`${DEVICES[k]}: faceplate${n > 1 ? `, U ${p + 1} of ${n}` : ''}`, 1, {
          part: 'device-front',
          device: k,
          piece: p,
        });
      if (n === 1 && s.led_strip) push('Light bar', 1, { part: 'light-bar' });
      if (hasTag(s, k))
        push(`Name tag "${tagName(s, i)}"`, 1, {
          part: 'name-tag',
          device: k,
          name: tagName(s, i),
        });
    }
    if (m[0] === 'rails') rails(`${DEVICES[k]}: rail`, k);
    if (m[0] === 'shelf') {
      rails(`${DEVICES[k]}: shelf rail`, k);
      push(
        `${DEVICES[k]}: shelf${m[1] ? ' with brick bay' : ''}${m[2] ? ' and controller cradle' : ''}`,
        1,
        { part: 'device-shelf', device: k, bay: !!m[1], cradle: !!m[2] },
      );
    }
    if (['brush', 'fan', 'open-shelf'].includes(k) && s.led_strip)
      push('Light bar', span(s, r), { part: 'light-bar' });
    if (m[0] === 'caddy' || m[0] === 'tray') rails('Tray rail', 'keystone');
    if (m[0] === 'drawer') rails('Drawer rail (plain)', '');
    if (m[0] === 'caddy')
      push(
        `Brick caddy, ${m[1]} brick${m[1] === 1 ? '' : 's'}${m[2] ? ' + controller cradle' : ''}`,
        1,
        { part: 'brick-caddy', bricks: m[1], cradle: !!m[2] },
      );
    if (m[0] === 'tray')
      push(m[1] ? 'Shelf tray (lipped)' : 'Cable tray', 1, {
        part: 'cable-tray',
        tray_lip: !!m[1],
      });
  });
  const { kit, tie } = frameRails(s);
  for (let j = 0; j < kit.length; j++) rails('Frame rail (ties the post joint)', '');
  for (let j = 0; j < tie.length; j++)
    rails('Frame rail tie (behind a taller device)', '', { tie: true });
  const backs: string[] = [];
  s.rows.forEach((r) => {
    for (let j = 0; j < span(s, r); j++) backs.push(r[2][0]);
  });
  const count = (b: string) => backs.filter((x) => x === b).length;
  if (count('vent'))
    push('Rear cover, 1U, vented', count('vent'), { part: 'rear-cover', slot: false });
  if (count('slots'))
    push('Rear cover, 1U, cable slots', count('slots'), { part: 'rear-cover', slot: true });
  if (count('solid'))
    push('Rear cover, 1U, solid', count('solid'), { part: 'rear-cover', slot: false, solid: true });
  if (count('switch'))
    push('Switch tray (TL-SG108E, ports out the back)', count('switch'), { part: 'switch-tray' });
  if (!count('vent') && !count('slots') && !count('solid'))
    push('Cable clip (rear rack holes)', 6, { part: 'cable-clip' });
  if (s.filters) push('Filter frame (top/base)', 2, { part: 'filter-retainer' });
  if (s.feet_h > 0) push('Foot', 4, { part: 'foot' });
  push('Corner screw cap (top frame)', 4, { part: 'cap' });
  return list;
}

export type Filament = 'frame' | 'panel' | 'insert' | 'any';
const FILAMENT: Record<Exclude<Filament, 'any'>, string[]> = {
  frame: ['post', 'cross-beam', 'side-beam', 'cap', 'strip-carrier'],
  panel: [
    'device-front',
    'blank',
    'keystone-panel',
    'brush-panel',
    'fan-panel',
    'shelf-front',
    'drawer',
    'rear-cover',
    'side-panel',
    'top-plate',
    'base-plate',
    'switch-tray',
    'hp-front',
    'foot',
  ],
  insert: ['light-bar', 'name-tag'],
};
export function filament(p: Part): Filament {
  return (
    (Object.keys(FILAMENT) as (keyof typeof FILAMENT)[]).find((f) =>
      FILAMENT[f].includes(p.params.part),
    ) ?? 'any'
  );
}
export const FILAMENT_LABEL: Record<Filament, string> = {
  frame: 'Frame colour',
  panel: 'Panel colour',
  insert: 'Insert colour',
  any: 'Any colour (hidden inside)',
};
export function byFilament(list: Part[]): [Filament, Part[]][] {
  return (['frame', 'panel', 'insert', 'any'] as Filament[])
    .map((f): [Filament, Part[]] => [f, list.filter((p) => filament(p) === f)])
    .filter(([, l]) => l.length > 0);
}
export const slug = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
/** Path of part `i` (0-based) in the zip: one folder per filament, the quantity in the name. */
export const partFile = (p: Part, i: number) =>
  `${filament(p)}/${String(i + 1).padStart(2, '0')}-${slug(p.name)}-x${p.qty}.stl`;
