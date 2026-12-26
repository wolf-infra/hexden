import { nextTheme } from './theme';

describe('nextTheme', () => {
  it('steps auto, light, dark and back to auto', () => {
    expect(nextTheme('auto')).toBe('light');
    expect(nextTheme('light')).toBe('dark');
    expect(nextTheme('dark')).toBe('auto');
  });
});
