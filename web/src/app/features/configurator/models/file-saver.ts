import { InjectionToken } from '@angular/core';

/** Hands files to the user: one file, or several in a zip. */
export interface FileSaver {
  save(name: string, data: Uint8Array, type: string): void;
  saveZip(name: string, files: Record<string, Uint8Array | string>): Promise<void>;
}
export const FILE_SAVER = new InjectionToken<FileSaver>('FILE_SAVER');
