import { Injectable, inject, signal } from '@angular/core';

import { FILE_SAVER } from '../models/file-saver';
import { type Part, partFile, slug } from '../models/parts';
import { SCAD_RENDERER, scadParams } from '../models/scad';
import { RackStore } from './rack-store';
import { RenderService } from './render';

/** The STL downloads: one part, or every part into one zip. */
@Injectable()
export class PartsExportService {
  private readonly store = inject(RackStore);
  private readonly render = inject(RenderService);
  private readonly openscad = inject(SCAD_RENDERER);
  private readonly files = inject(FILE_SAVER);
  private cancelZip = false;
  private readonly _busy = signal(new Set<string>());
  private readonly _zipLabel = signal<string | null>(null);

  /** Names of the parts being rendered for a download. */
  readonly busy = this._busy.asReadonly();
  /** The zip button's progress, null while idle. */
  readonly zipLabel = this._zipLabel.asReadonly();

  async downloadPart(p: Part): Promise<void> {
    this._busy.update((b) => new Set(b).add(p.name));
    const r = await this.openscad.run(
      scadParams(this.store.state(), { ...p.params, detail: true }),
      this.store.logoSvg(),
    );
    this._busy.update((b) => {
      const n = new Set(b);
      n.delete(p.name);
      return n;
    });
    if (r.ok && r.stl) this.files.save(`${slug(p.name)}.stl`, r.stl, 'model/stl');
    else
      this.render.modelErrors.set(
        r.errors?.length ? r.errors : [`${p.name}: nothing to print with these options`],
      );
  }

  /** Every part into one zip, one folder per filament. A second call stops the run. */
  async downloadZip(): Promise<void> {
    if (this.zipLabel() !== null) {
      this.cancelZip = true;
      this._zipLabel.set('Stopping…');
      return;
    }
    const s = this.store.state(),
      logo = this.store.logoSvg(),
      list = this.store.parts(),
      zip: Record<string, Uint8Array | string> = {},
      failed: string[] = [];
    this.cancelZip = false;
    for (const [i, p] of list.entries()) {
      if (this.cancelZip) break;
      this._zipLabel.set(`Rendering ${i + 1} of ${list.length}… (click to stop)`);
      const r = await this.openscad.run(scadParams(s, { ...p.params, detail: true }), logo);
      if (r.ok && r.stl) zip[partFile(p, i)] = r.stl;
      else failed.push(`${p.name}: ${(r.errors || ['no output']).join('; ')}`);
    }
    if (this.cancelZip) {
      this._zipLabel.set(null);
      this.render.setStatus('Download stopped');
      return;
    }
    if (failed.length) {
      this.render.modelErrors.set(failed);
      zip['FAILED.txt'] = `These parts did not render and are missing:\n${failed.join('\n')}\n`;
    }
    if (logo) zip['logo.svg'] = logo;
    zip['config.json'] = JSON.stringify(s, null, 2);
    zip['README.txt'] =
      `Rack parts, one folder per filament (frame, panel, insert, any). Quantities are in the file names (-xN).\nHardware: ${this.render.bom()}\nConfiguration: config.json${failed.length ? '\nSome parts are missing: see FAILED.txt' : ''}\n`;
    await this.files.saveZip('rack-parts.zip', zip);
    this._zipLabel.set(null);
  }
}
