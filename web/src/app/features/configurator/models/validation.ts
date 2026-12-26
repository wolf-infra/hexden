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
  if (s.nut_shape === 'hex' && s.front_screws === 'outer')
    add(
      'error',
      null,
      null,
      '4 screws per faceplate need square nuts: hex pockets leave too thin a cassette web.',
      (x) => {
        x.front_screws = 'middle';
      },
    );
  if (usedU(s) > s.rack_u)
    add(
      'error',
      null,
      null,
      `The layout needs ${usedU(s)} U but the rack has ${s.rack_u} U: remove a device or raise the height.`,
    );
  // dev_max_d in rack-lib.scad: faceplate to the rear posts, less the stop behind the device
  const room = Math.floor(s.rack_d - 34.2);
  s.rows.forEach((r, i) => {
    const [f, m, b] = r,
      k = f[0],
      name = SHORT[k];
    if (isDevice(k)) {
      const d = dims(s, k);
      if (d[0] + 2 >= innerW(s))
        add('error', i, 0, `${name} (${d[0]} mm) is too wide for the ${innerW(s)} mm opening.`);
      if (d[1] > room)
        add(
          'error',
          i,
          0,
          `${name} is ${d[1]} mm deep: this rack fits ${room} mm in front of the rear posts. Raise the depth.`,
          s.rack_d < 240 && d[1] + 34.2 <= 240
            ? (x) => {
                x.rack_d = Math.min(240, Math.ceil((d[1] + 34.2) / 5) * 5);
              }
            : undefined,
        );
      if (d[0] + 2 < innerW(s) && s.led_strip && d[0] > innerW(s) - 12)
        add(
          'error',
          i,
          0,
          `${name} (${d[0]} mm) leaves no room for the status strip beside it: the ${innerW(s)} mm opening fits ${innerW(s) - 12} mm with the strip.`,
          (x) => {
            x.led_strip = false;
          },
        );
      const behind = s.rack_d - 27 - (3.2 + d[1] + 29); // shelf: room behind the device for a brick bay or the cradle (device_shelf)
      if (m[0] === 'shelf' && m[1] && behind < 50.4)
        add(
          'error',
          i,
          1,
          `No room for a power brick behind ${name}: the rack is too shallow.`,
          (x) => {
            x.rows[i][1][1] = false;
          },
        );
      if (m[0] === 'shelf' && m[2] && behind < 22)
        add(
          'error',
          i,
          1,
          `No room for the controller cradle behind ${name}: put it in a brick caddy.`,
          (x) => {
            x.rows[i][1][2] = false;
          },
        );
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
      if (k === 'drawer' && m[0] !== 'drawer')
        add(
          'error',
          i,
          1,
          'The drawer slides on its own rails: the middle is the drawer box.',
          (x) => {
            x.rows[i][1] = ['drawer'];
          },
        );
      if (k !== 'drawer' && m[0] === 'drawer')
        add('error', i, 1, 'A drawer box needs its drawer front.', (x) => {
          x.rows[i][1] = ['none'];
        });
      if (k === 'open-shelf' && m[0] !== 'tray')
        add('warn', i, 1, 'The open shelf has nothing to stand on: give it a tray.', (x) => {
          x.rows[i][1] = ['tray', true];
        });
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
  if (s.fan === 'base' && s.feet_h < 15)
    add(
      'warn',
      null,
      null,
      `The base fan draws air from under the rack: give it 15 mm feet (now ${s.feet_h} mm).`,
      (x) => {
        x.feet_h = 15;
      },
    );
  else if (s.fan !== 'base' && s.vents !== 'solid' && s.feet_h === 0)
    add(
      'warn',
      null,
      null,
      'With no feet the base vents sit flat on the shelf: 10 mm feet let them breathe.',
      (x) => {
        x.feet_h = 10;
      },
    );
  const r0 = s.rows[0];
  if (s.fan === 'base' && r0 && (isDevice(r0[0][0]) || r0[1][0] !== 'none'))
    add(
      'error',
      0,
      isDevice(r0[0][0]) ? 0 : 1,
      `The base fan stands 25 mm into U1 and runs into ${SHORT[r0[0][0]] ?? r0[0][0]}: leave U1 empty.`,
      (x) => {
        const e = x.rows.findIndex((r) => r[0][0] === 'empty'); // move an empty U to the bottom, or drop the fan
        if (e > 0) x.rows.unshift(x.rows.splice(e, 1)[0]);
        else x.fan = 'none';
      },
    );
  const pcs = s.rows.filter((r) => REAR_EXHAUST.includes(r[0][0])).length;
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
