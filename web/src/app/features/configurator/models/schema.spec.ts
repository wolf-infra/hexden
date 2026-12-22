import { OPTIONS, SCHEMA, applyPreset } from './schema';
import { initialState } from './share-link';

describe('SCHEMA', () => {
  it('has unique keys, each in a group', () => {
    const keys = OPTIONS.map((o) => o.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect('group' in SCHEMA[0]).toBe(true);
  });

  it('applies a style and keeps the insert colour', () => {
    const s = initialState('');
    s.colors.insert = '#123456';
    applyPreset(s, 'monolith');
    expect(s).toMatchObject({
      preset: 'monolith',
      pattern: 'louvre',
      vents: 'full',
      top_style: 'minimal',
    });
    expect(s.colors).toEqual({ frame: '#5A5E65', panel: '#1E2023', insert: '#F7F7F4' });
  });
});
