import { frameRails, segs, tagName } from './rack';
import { byFilament, partsList } from './parts';
import { initialState } from './share-link';

describe('parts', () => {
  it('lists the reference build', () => {
    const s = initialState('');
    const list = partsList(s);
    const qty = (name: string) => list.find((p) => p.name === name)?.qty;
    expect(segs(s)).toEqual([3, 3]);
    expect(qty('Light bar')).toBe(6);
    expect(qty('Rear cover, 1U, vented')).toBe(4);
    expect(qty('Rear cover, 1U, cable slots')).toBe(2);
    expect(list.filter((p) => p.params.part === 'name-tag').map((p) => p.params['name'])).toEqual([
      'node-01',
      'node-02',
      'node-03',
      'node-04',
    ]);
    expect(byFilament(list).map(([f]) => f)).toEqual(['frame', 'panel', 'insert', 'any']);
    expect(frameRails(s)).toEqual({ kit: [], tie: [] });
  });

  it('names tags from the hostname, else node-NN', () => {
    const s = initialState('');
    s.rows[1][0][1] = 'web';
    expect([0, 1, 2, 4].map((i) => tagName(s, i))).toEqual(['node-01', 'web', 'node-03', '']);
  });

  it('adds frame rails at an empty post joint, and feet, filters and a fan', () => {
    const s = initialState('');
    s.rows[2] = [['empty'], ['none'], ['vent']];
    Object.assign(s, { feet_h: 10, filters: true, fan: 'base', led_strip: false, side: 'none' });
    const names = partsList(s).map((p) => p.name);
    expect(frameRails(s).kit).toEqual([2]);
    expect(names).toContain('Frame rail (ties the post joint), left');
    expect(names).toContain('Foot');
    expect(names).toContain('Filter frame (top/base)');
    expect(names).toContain('Base plate (fan)');
    expect(names).toContain('Post, 3U piece 1, front left + rear right');
    expect(names.some((n) => n.startsWith('Side panel'))).toBe(false);
  });
});
