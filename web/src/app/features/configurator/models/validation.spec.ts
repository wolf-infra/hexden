import { defaultRow, normalize } from './rack';
import { initialState } from './share-link';
import { issueCount, validate } from './validation';

describe('validate', () => {
  it('flags an overfull rack', () => {
    const s = initialState('');
    s.rows.push(defaultRow(s, 'hp-mini'));
    normalize(s);
    const list = validate(s);
    expect(list[0].msg).toContain('needs 7 U');
    expect(issueCount(list)).toBe('1 problem, 1 warning');
  });

  it('fixes a wide device on a shelf and a solid cover behind a PC', () => {
    const s = initialState('');
    s.rows[0][1] = ['shelf', false, false];
    s.rows[0][2] = ['solid'];
    const list = validate(s).filter((x) => x.i === 0);
    expect(list.map((x) => x.zone)).toEqual([1, 2]);
    for (const x of list) x.fix!(s);
    expect(s.rows[0][1]).toEqual(['rails']);
    expect(s.rows[0][2]).toEqual(['vent']);
    expect(validate(s)).toEqual([]);
  });

  it('asks for the status strip controller, on the caddy', () => {
    const s = initialState('');
    s.rows[4][1][2] = false; // the switch shelf had the cradle
    const x = validate(s).find((y) => y.msg.includes('no controller'))!;
    expect(x.i).toBe(5);
    x.fix!(s);
    expect(validate(s)).toEqual([]);
  });

  it('flags a narrow device, a too-deep rack and too many bricks', () => {
    const s = initialState('');
    s.rows[0] = [['nuc', ''], ['rails'], ['switch']];
    s.rows[5][1] = ['caddy', 4, true];
    s.rack_d = 160;
    const msgs = validate(s).map((x) => x.msg);
    expect(msgs).toContain('NUC tall is narrow: it sits on a shelf.');
    expect(msgs).toContain('The switch tray at the back runs into NUC tall.');
    expect(msgs.some((m) => m.startsWith('HP Mini is 175 mm deep'))).toBe(true);
    expect(msgs).toContain("4 bricks don't fit this width: 3 at most.");
  });

  it('counts warnings alone', () => {
    expect(issueCount([{ level: 'warn', i: null, zone: null, msg: '' }])).toBe('1 warning');
  });
});
