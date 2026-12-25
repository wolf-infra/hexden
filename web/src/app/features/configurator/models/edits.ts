// What a user can do to a rack: each edit mutates a copy of the state that RackStore hands it.
import { U } from './catalogue';
import {
  type Back,
  type OptionKey,
  type RackState,
  defaultRow,
  emptyRow,
  hostname,
  isDevice,
  maxBricks,
  rowAt,
  span,
} from './rack';
import { applyPreset } from './schema';

/** What is being dragged: a catalogue card, a whole U, or one zone of a U. */
export type Drag =
  | { kind: 'device'; k: string }
  | { kind: 'row'; i: number }
  | { kind: 'zone'; i: number; z: number };

export function setOption(s: RackState, key: OptionKey, value: unknown): void {
  if (key === 'preset') applyPreset(s, String(value));
  else (s as unknown as Record<string, unknown>)[key] = value;
}

/** Put a device in the selected U if empty, else the first empty U, else on top. Returns its row. */
export function placeDevice(s: RackState, k: string, selected: number | null): number {
  let at =
    selected !== null && s.rows[selected]?.[0][0] === 'empty'
      ? selected
      : s.rows.findIndex((r) => r[0][0] === 'empty');
  if (at >= 0) s.rows[at] = defaultRow(s, k, s.rows[at][2]);
  else {
    s.rows.push(defaultRow(s, k));
    at = s.rows.length - 1;
  }
  return at;
}

export function clearRow(s: RackState, i: number): void {
  s.rows[i] = emptyRow(s);
}

/** A copy of the U just above it, without the hostname. */
export function duplicateRow(s: RackState, i: number): void {
  const c = structuredClone(s.rows[i]);
  if (isDevice(c[0][0])) c[0][1] = '';
  s.rows.splice(i + 1, 0, c);
}

export function setFront(s: RackState, i: number, k: string): void {
  const b: Back = s.rows[i][2];
  s.rows[i] = k === 'empty' ? [['empty'], ['none'], b] : defaultRow(s, k, b);
}

export function setHostname(s: RackState, i: number, name: string): void {
  s.rows[i][0][1] = hostname(name);
}

/** The front's number: keystone ports, fan size, or the U of an open shelf or drawer. */
export function setFrontArg(s: RackState, i: number, v: number): void {
  s.rows[i][0][1] = v;
}

/** A caddy gets as many bricks as fit (3 at most) and the controller if no other U has it;
 * a tray behind an open shelf gets lips. */
export function setMiddle(s: RackState, i: number, kind: string): void {
  s.rows[i][1] =
    kind === 'caddy'
      ? [
          'caddy',
          Math.min(3, maxBricks(s)),
          !s.rows.some((r) => ['shelf', 'caddy'].includes(r[1][0]) && r[1][2]),
        ]
      : kind === 'shelf'
        ? ['shelf', false, false]
        : kind === 'tray'
          ? ['tray', s.rows[i][0][0] === 'open-shelf']
          : [kind];
}

/** The middle's arguments: 1 = bricks (caddy), brick bay (shelf) or lips (tray), 2 = controller cradle. */
export function setMiddleArg(s: RackState, i: number, index: 1 | 2, v: number | boolean): void {
  (s.rows[i][1] as unknown[])[index] = v;
}

export function setBack(s: RackState, i: number, kind: string): void {
  s.rows[i][2] = [kind];
}

/** Can `d` land on zone `z` of row `i`? A device or a whole U lands on the front only. */
export function canDrop(d: Drag | null, i: number, z: number): boolean {
  if (!d) return false;
  if (d.kind === 'device') return z === 0;
  if (d.kind === 'row') return z === 0 && d.i !== i;
  return d.kind === 'zone' && d.z === z && d.i !== i;
}

/** A catalogue card fills the U with that device and its defaults; a U or a zone swaps places. */
export function drop(s: RackState, d: Drag, i: number, z: number): void {
  if (d.kind === 'device') s.rows[i] = defaultRow(s, d.k, s.rows[i][2]);
  else if (d.kind === 'row') [s.rows[d.i], s.rows[i]] = [s.rows[i], s.rows[d.i]];
  else {
    const a = s.rows[d.i],
      b = s.rows[i];
    [a[z], b[z]] = [b[z], a[z]] as [never, never];
  }
}

/** The row at a height (mm) on the 3D rack, -1 for none. */
export function rowAtHeight(s: RackState, z: number): number {
  const k = Math.floor(z / U);
  return s.rows.findIndex((row, j) => k >= rowAt(s, j) && k < rowAt(s, j) + span(s, row));
}
