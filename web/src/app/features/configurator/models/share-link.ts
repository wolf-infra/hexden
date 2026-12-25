// Share links: `?c=` is base64 of the UTF-8 JSON of the state, as site/app.js writes it.
// A link is untrusted input: only known keys, each checked against its type.

import { DEVICES, ITEMS, PANELS } from './catalogue';
import { type RackState, type Row, defaultRow, hostname, isDevice, normalize } from './rack';
import { OPTIONS } from './schema';

/** Older links carry `layout`: turn it into rows with the defaults. */
function fromLayout(s: RackState, layout: unknown[]): void {
  s.rows = [];
  for (const it of layout) {
    if (!Array.isArray(it) || !Object.hasOwn(DEVICES, it[0])) continue;
    const n =
      PANELS.includes(it[0]) && it[0] !== 'keystone'
        ? Math.max(1, Math.min(4, Math.round(Number(it[1]) || 1)))
        : 1;
    for (let k = 0; k < n; k++) {
      const r = defaultRow(s, it[0]);
      if (isDevice(it[0])) r[0][1] = hostname(it[2]);
      s.rows.push(r);
    }
  }
}

// ---- state and share links ----------------------------------------------------------------
/** The defaults and the reference build, before normalize(). Key order matches site/app.js. */
function defaults(): RackState {
  const s = { rows: [] } as unknown as RackState;
  const rec = s as unknown as Record<string, unknown>;
  for (const o of OPTIONS) rec[o.key] = structuredClone(o.def);
  fromLayout(s, [['hp-mini'], ['hp-mini'], ['hp-mini'], ['hp-mini'], ['sg108e'], ['keystone']]); // the reference build
  return s;
}

const ZONES = [
  Object.keys(ITEMS),
  ['rails', 'shelf', 'caddy', 'tray', 'drawer', 'none'],
  ['vent', 'slots', 'solid', 'switch', 'open'],
];
/** v as a number if it is one of `list`, else `def`. */
const oneOf = (v: unknown, list: number[], def: number) =>
  list.includes(Number(v)) ? Number(v) : def;

/** A shared link is untrusted input: take only known keys, each checked against its type. */
export function loadLink(s: RackState, raw: unknown): void {
  if (typeof raw !== 'object' || raw === null) return;
  const src = raw as Record<string, unknown>;
  const rec = s as unknown as Record<string, unknown>;
  for (const o of OPTIONS) {
    if (!Object.hasOwn(src, o.key)) continue;
    const v = src[o.key];
    if (o.type === 'select' || o.type === 'seg') {
      if (typeof v === 'string' && Object.hasOwn(o.options, v)) rec[o.key] = v;
    } else if (o.type === 'toggle') rec[o.key] = v === true;
    else if (o.type === 'text') rec[o.key] = String(v).slice(0, 40);
    else if (o.type === 'vec3') {
      if (Array.isArray(v) && v.length === 3 && v.every((n) => Number.isFinite(+n)))
        rec[o.key] = v.map(Number);
    } else if (o.type === 'colors') {
      const c = v as Record<string, unknown> | null;
      for (const k of ['frame', 'panel', 'insert'] as const)
        if (/^#[0-9a-f]{6}$/i.test(String(c?.[k]))) s.colors[k] = String(c?.[k]);
    } else {
      const n = Number(v),
        r = o as { min?: number; max?: number };
      if (Number.isFinite(n)) rec[o.key] = Math.min(r.max ?? n, Math.max(r.min ?? n, n));
    }
  }
  if (Array.isArray(src['rows'])) {
    s.rows = (src['rows'] as unknown[])
      .filter(
        (r): r is unknown[][] =>
          Array.isArray(r) &&
          r.length === 3 &&
          [0, 1, 2].every((z) => Array.isArray(r[z]) && ZONES[z].includes(r[z][0])),
      )
      .slice(0, 24)
      .map(([f, m, b]): Row => [
        f[0] === 'keystone'
          ? ['keystone', oneOf(f[1], [4, 6, 8], 8)]
          : f[0] === 'fan'
            ? ['fan', oneOf(f[1], [80, 92, 120], 80)]
            : ['open-shelf', 'drawer'].includes(f[0] as string)
              ? [f[0] as string, oneOf(f[1], [1, 2, 3], 1)]
              : isDevice(f[0] as string)
                ? [f[0] as string, hostname(f[1])]
                : [f[0] as string],
        m[0] === 'caddy'
          ? ['caddy', Math.max(0, Math.min(4, Math.round(Number(m[1]) || 0))), m[2] === true]
          : m[0] === 'shelf'
            ? ['shelf', m[1] === true, m[2] === true]
            : m[0] === 'tray'
              ? ['tray', m[1] === true]
              : [m[0] as string],
        [b[0] as string],
      ]);
  } else if (Array.isArray(src['layout'])) fromLayout(s, src['layout']);
}

/** The state a page opens with: the defaults, then the `c` link parameter if any. */
export function initialState(search = ''): RackState {
  const s = defaults();
  try {
    const c = new URLSearchParams(search).get('c');
    if (c) loadLink(s, decodeLink(c));
  } catch {
    /* a broken link: keep the defaults */
  }
  normalize(s);
  return s;
}

/** `c` as site/app.js writes it: base64 of the UTF-8 JSON. */
export function encodeLink(s: RackState): string {
  const bytes = new TextEncoder().encode(JSON.stringify(s));
  return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
}
export function decodeLink(c: string): unknown {
  const bytes = Uint8Array.from(atob(c), (ch) => ch.charCodeAt(0));
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}
export const linkSearch = (s: RackState) => `?c=${encodeURIComponent(encodeLink(s))}`;
