// Issues: what won't print, what will run hot, each with a fix when there is an obvious one.

import { REAR_EXHAUST, SHORT } from './catalogue';
import {
  type RackState,
  backDefault,
  dims,
  innerW,
  isDevice,
  isWide,
  maxBricks,
  usedU,
} from './rack';

export interface Issue {
  level: 'error' | 'warn';
  i: number | null;
  zone: number | null;
  msg: string;
  /** Mutates a copy of the state; the store applies it. */
  fix?: (s: RackState) => void;
}

export function validate(s: RackState): Issue[] {
  const out: Issue[] = [];
  const add = (
    level: Issue['level'],
    i: number | null,
    zone: number | null,
    msg: string,
    fix?: Issue['fix'],
  ) => out.push({ level, i, zone, msg, fix });
  if (usedU(s) > s.rack_u)
    add(
      'error',
      null,
      null,
      `The layout needs ${usedU(s)} U but the rack has ${s.rack_u} U: remove a device or raise the height.`,
    );
  const room = s.rack_d - 37; // faceplate to the rail stops at the back, about
  s.rows.forEach((r, i) => {
    const [f, m, b] = r,
      k = f[0],
      name = SHORT[k];
    if (isDevice(k)) {
      const d = dims(s, k);
      if (d[1] > room)
        add(
          'error',
          i,
          0,
          `${name} is ${d[1]} mm deep: this rack fits about ${room} mm. Raise the depth.`,
        );
      if (d[0] + 2 >= innerW(s))
        add('error', i, 0, `${name} (${d[0]} mm) is too wide for the ${innerW(s)} mm opening.`);
      if (isWide(s, k) && m[0] !== 'rails')
        add('error', i, 1, `${name} is wide: it sits on rails.`, (x) => {
          x.rows[i][1] = ['rails'];
        });
      if (!isWide(s, k) && m[0] !== 'shelf')
        add('error', i, 1, `${name} is narrow: it sits on a shelf.`, (x) => {
          x.rows[i][1] = ['shelf', false, false];
        });
      if (REAR_EXHAUST.includes(k) && b[0] === 'solid')
        add('error', i, 2, `${name} blows air out the back: a solid cover traps it.`, (x) => {
          x.rows[i][2] = ['vent'];
        });
      if (REAR_EXHAUST.includes(k) && b[0] === 'slots')
        add(
          'warn',
          i,
          2,
          `A cable-slot cover has about 60 % of the vent area behind ${name}.`,
          (x) => {
            x.rows[i][2] = ['vent'];
          },
        );
      if (b[0] === 'switch')
        add('error', i, 2, `The switch tray at the back runs into ${name}.`, (x) => {
          x.rows[i][2] = backDefault(x, k);
        });
    } else {
      if (['rails', 'shelf'].includes(m[0]))
        add(
          'error',
          i,
          1,
          `${m[0] === 'rails' ? 'Rails' : 'A shelf'} without a device in front.`,
          (x) => {
            x.rows[i][1] = ['none'];
          },
        );
      if (b[0] === 'switch' && m[0] !== 'none')
        add('error', i, 2, 'The switch tray at the back needs the middle of this U free.', (x) => {
          x.rows[i][1] = ['none'];
        });
    }
    if (m[0] === 'caddy' && Number(m[1]) > maxBricks(s))
      add('error', i, 1, `${m[1]} bricks don't fit this width: ${maxBricks(s)} at most.`, (x) => {
        x.rows[i][1][1] = maxBricks(x);
      });
  });
  if (s.led_strip) {
    const cradles = s.rows.filter((r) => ['shelf', 'caddy'].includes(r[1][0]) && r[1][2]).length;
    const caddy = s.rows.findIndex((r) => r[1][0] === 'caddy'),
      host = caddy >= 0 ? caddy : s.rows.findIndex((r) => r[1][0] === 'shelf');
    if (!cradles)
      add(
        'error',
        host >= 0 ? host : null,
        host >= 0 ? 1 : null,
        host >= 0
          ? 'The status strip has no controller: put its cradle here.'
          : 'The status strip has no controller: add a brick caddy or a shelf for its cradle, or turn the strip off.',
        host >= 0
          ? (x) => {
              x.rows[host][1][2] = true;
            }
          : undefined,
      );
    if (cradles > 1) add('warn', null, null, `${cradles} controller cradles: one is enough.`);
  }
  const pcs = s.rows.filter((r) =>
    ['hp-mini', 'lenovo-tiny', 'dell-micro'].includes(r[0][0]),
  ).length;
  const places = s.rows.reduce(
    (a, r) => a + (r[1][0] === 'caddy' ? Number(r[1][1]) : r[1][0] === 'shelf' && r[1][1] ? 1 : 0),
    0,
  );
  if (pcs > places)
    add(
      'warn',
      null,
      null,
      `${pcs} mini PCs, ${places} brick place${places === 1 ? '' : 's'}: ${pcs - places} power brick${pcs - places > 1 ? 's stay' : ' stays'} outside the rack.`,
    );
  return out;
}

/** "2 problems, 1 warning" for the toolbar button. */
export function issueCount(list: Issue[]): string {
  const n = list.length,
    errs = list.filter((x) => x.level === 'error').length;
  return errs
    ? `${errs} problem${errs > 1 ? 's' : ''}${n > errs ? `, ${n - errs} warning${n - errs > 1 ? 's' : ''}` : ''}`
    : `${n} warning${n > 1 ? 's' : ''}`;
}
