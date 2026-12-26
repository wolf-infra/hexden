import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';

import { FILE_SAVER } from './features/configurator/models/file-saver';
import { SCAD_RENDERER } from './features/configurator/models/scad';
import { SHARE_LOCATION } from './features/configurator/models/share-location';
import { THEME_STORE } from './features/configurator/models/theme';
import { AddressBarService } from './features/configurator/services/address-bar';
import { DownloadService } from './features/configurator/services/download';
import { OpenscadService } from './features/configurator/services/openscad';
import { BrowserThemeService } from './features/configurator/services/theme';

// The configurator's browser adapters, behind the interfaces its services inject (tests swap them).
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: SCAD_RENDERER, useExisting: OpenscadService },
    { provide: FILE_SAVER, useExisting: DownloadService },
    { provide: SHARE_LOCATION, useExisting: AddressBarService },
    { provide: THEME_STORE, useExisting: BrowserThemeService },
  ],
};
