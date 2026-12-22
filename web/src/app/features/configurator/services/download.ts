import { Injectable } from '@angular/core';

import { type FileSaver } from '../models/file-saver';

/** FileSaver for the browser: a temporary link with `download`; JSZip, loaded on first use. */
@Injectable({ providedIn: 'root' })
export class DownloadService implements FileSaver {
  save(name: string, data: Uint8Array, type: string): void {
    this.saveBlob(name, new Blob([data as Uint8Array<ArrayBuffer>], { type }));
  }

  async saveZip(name: string, files: Record<string, Uint8Array | string>): Promise<void> {
    const { default: JSZip } = await import('jszip');
    const zip = new JSZip();
    for (const [path, data] of Object.entries(files)) zip.file(path, data);
    this.saveBlob(name, await zip.generateAsync({ type: 'blob' }));
  }

  private saveBlob(name: string, blob: Blob): void {
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(blob),
      download: name,
    });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
}
