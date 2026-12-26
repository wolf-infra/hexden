import { InjectionToken } from '@angular/core';

/** Where the share link lives: the page address. */
export interface ShareLocation {
  /** The query the page opened with (`?c=…`). */
  search(): string;
  /** Put this query in the address without a reload; returns the full link. */
  replace(search: string): string;
}
export const SHARE_LOCATION = new InjectionToken<ShareLocation>('SHARE_LOCATION');
