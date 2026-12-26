import { InjectionToken } from '@angular/core';

/** The page theme: follow the computer, or a choice that overrides it. */
export type Theme = 'auto' | 'light' | 'dark';
const ORDER: Theme[] = ['auto', 'light', 'dark'];
/** The theme button steps auto → light → dark → auto. */
export const nextTheme = (t: Theme): Theme => ORDER[(ORDER.indexOf(t) + 1) % ORDER.length];
export const THEME_LABEL: Record<Theme, string> = { auto: 'Auto', light: 'Light', dark: 'Dark' };

/** Where the choice is kept and how it reaches the page. */
export interface ThemeStore {
  load(): Theme;
  apply(theme: Theme): void;
}
export const THEME_STORE = new InjectionToken<ThemeStore>('THEME_STORE');
