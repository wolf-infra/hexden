import { Injectable } from '@angular/core';

import { type ShareLocation } from '../models/share-location';

/** ShareLocation for the browser: the address bar, rewritten without a reload or a history entry. */
@Injectable({ providedIn: 'root' })
export class AddressBarService implements ShareLocation {
  search(): string {
    return location.search;
  }

  replace(search: string): string {
    history.replaceState(null, '', search);
    return location.href;
  }
}
