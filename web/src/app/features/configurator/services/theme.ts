import { Injectable } from '@angular/core';

import { type Theme, type ThemeStore } from '../models/theme';

const KEY = 'hexden-theme';

/** ThemeStore for the browser: data-theme on <html> (styles.scss), kept in localStorage. Auto removes
 *  both, so prefers-color-scheme decides. index.html applies the saved choice before the app boots. */
@Injectable({ providedIn: 'root' })
export class BrowserThemeService implements ThemeStore {
  load(): Theme {
    try {
      const t = localStorage.getItem(KEY);
      return t === 'light' || t === 'dark' ? t : 'auto';
    } catch {
      return 'auto';
    }
  }

  apply(theme: Theme): void {
    const root = document.documentElement;
    if (theme === 'auto') delete root.dataset['theme'];
    else root.dataset['theme'] = theme;
    try {
      if (theme === 'auto') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, theme);
    } catch {
      // private window or blocked storage: the choice lasts until the page closes
    }
  }
}
