import * as edits from './edits';
import { initialState } from './share-link';

describe('edits', () => {
  it('gives a caddy the bricks that fit and the controller if no U has it', () => {
    const s = initialState('');
    edits.setFront(s, 0, 'blank');
    edits.setMiddle(s, 0, 'caddy');
    expect(s.rows[0][1]).toEqual(['caddy', 3, false]); // the switch shelf has the controller
    edits.setMiddleArg(s, 4, 2, false);
    edits.setMiddle(s, 0, 'caddy');
    expect(s.rows[0][1]).toEqual(['caddy', 3, true]);
    edits.setMiddle(s, 0, 'tray');
    expect(s.rows[0][1]).toEqual(['tray']);
  });

  it('keeps the back when the front changes, and drops the hostname on a copy', () => {
    const s = initialState('');
    edits.setBack(s, 0, 'slots');
    edits.setFront(s, 0, 'empty');
    expect(s.rows[0]).toEqual([['empty'], ['none'], ['slots']]);
    edits.setFront(s, 1, 'hp-mini');
    edits.setHostname(s, 1, 'web 01!');
    edits.duplicateRow(s, 1);
    expect(s.rows[1][0]).toEqual(['hp-mini', 'web01']);
    expect(s.rows[2][0]).toEqual(['hp-mini', '']);
  });

  it('drops a card on a front, a U on another U, a zone on the same zone', () => {
    const s = initialState('');
    expect(edits.canDrop({ kind: 'device', k: 'pi' }, 0, 0)).toBe(true);
    expect(edits.canDrop({ kind: 'row', i: 0 }, 0, 0)).toBe(false);
    expect(edits.canDrop({ kind: 'zone', i: 0, z: 2 }, 1, 1)).toBe(false);
    expect(edits.canDrop(null, 1, 0)).toBe(false);
    const [b0, b5] = [s.rows[0][2], s.rows[5][2]];
    edits.drop(s, { kind: 'zone', i: 0, z: 2 }, 5, 2);
    expect([s.rows[0][2], s.rows[5][2]]).toEqual([b5, b0]);
    edits.drop(s, { kind: 'device', k: 'pi' }, 0, 0);
    expect(s.rows[0][0]).toEqual(['pi', '']);
  });

  it('applies a style through setOption', () => {
    const s = initialState('');
    edits.setOption(s, 'preset', 'studio');
    expect(s.pattern).toBe('circle');
    edits.setPorts(s, 5, 4);
    expect(s.rows[5][0]).toEqual(['keystone', 4]);
  });
});
