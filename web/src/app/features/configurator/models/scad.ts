// What OpenSCAD gets from the state, and the messages between the page and its worker.
import { InjectionToken } from '@angular/core';

import { type RackState, isDevice, tagName } from './rack';
import { OPTIONS } from './schema';

/** What OpenSCAD gets: every option but the colours, the rows as `slots`, plus `extra`. */
export function scadParams(
  s: RackState,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  const rec = s as unknown as Record<string, unknown>;
  const p: Record<string, unknown> = {};
  for (const o of OPTIONS) if (o.key !== 'colors') p[o.key] = rec[o.key];
  p['slots'] = s.rows.map(([f, m, b], i) => [
    f[0] === 'empty'
      ? [s.fill_blanks ? 'blank' : 'none']
      : isDevice(f[0])
        ? [f[0], tagName(s, i)]
        : f,
    m,
    b,
  ]);
  p['fill_blanks'] = false; // the empty U are in the rows already
  p['show_sides'] = true;
  return { ...p, ...extra };
}

// The 3D view's groups: each renders as `preview-<id>`.
export const GROUPS: [id: string, label: string][] = [
  ['frame', 'Frame'],
  ['plates', 'Top, base and feet'],
  ['sides', 'Side panels'],
  ['rear', 'Rear covers'],
  ['fronts', 'Faceplates'],
  ['inserts', 'Light bars and tags'],
  ['hardware', 'Screw heads'],
  ['rails', 'Rails and trays'],
  ['devices', 'Devices'],
];

// Messages between the page and the OpenSCAD worker.
export interface ScadJob {
  id: number;
  params: Record<string, unknown>;
  logoSvg: string | null;
}
export interface ScadResult {
  id?: number;
  ok: boolean;
  stl?: Uint8Array | null;
  ms?: number;
  bom?: string;
  errors?: string[];
  log?: string[];
}

/** Runs one OpenSCAD job: the part in `params`, with the logo SVG if any. */
export interface ScadRenderer {
  run(params: Record<string, unknown>, logoSvg: string | null): Promise<ScadResult>;
}
export const SCAD_RENDERER = new InjectionToken<ScadRenderer>('SCAD_RENDERER');
