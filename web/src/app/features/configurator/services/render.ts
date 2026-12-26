import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';

import { RACK_VIEWER } from '../models/rack-viewer';
import { GROUPS, SCAD_RENDERER, scadParams } from '../models/scad';
import { RackStore } from './rack-store';

/**
 * The preview pipeline: each shown group of parts through OpenSCAD into the 3D view, 400 ms after
 * the last change. Owns what the model says: the status line, the hardware list, its errors.
 */
@Injectable()
export class RenderService {
  private readonly store = inject(RackStore);
  private readonly openscad = inject(SCAD_RENDERER);
  private readonly viewer = inject(RACK_VIEWER);
  private timer?: ReturnType<typeof setTimeout>;
  private generation = 0;
  private readonly done: Record<string, { key: string; bom: string; errors: string[] }> = {}; // group -> its last render
  private readonly renderBlocked = signal(false); // OpenSCAD reported errors
  private readonly _fast = signal(false);
  private readonly _shown = signal(new Set(GROUPS.map(([g]) => g)));
  private readonly _status = signal<{ text: string; cls: string }>({
    text: 'Loading OpenSCAD…',
    cls: '',
  });
  private readonly _bom = signal('–');

  readonly fast = this._fast.asReadonly();
  readonly shown = this._shown.asReadonly();
  readonly status = this._status.asReadonly();
  /** The hardware to buy, as the model counts it. */
  readonly bom = this._bom.asReadonly();
  /** What OpenSCAD (or a download) reported; the page adds its own (a logo too big). */
  readonly modelErrors = signal<string[]>([]);
  /** The configuration won't print: downloads are off until it does. */
  readonly blocked = computed(
    () => this.renderBlocked() || this.store.issues().some((x) => x.level === 'error'),
  );

  constructor() {
    effect(() => {
      if (this.store.revision()) untracked(() => this.schedule(400));
    });
  }

  /** The first render, once the 3D view is on the page. */
  start(): void {
    this.schedule(0);
  }

  setShown(group: string, on: boolean): void {
    const next = new Set(this.shown());
    if (on) next.add(group);
    else next.delete(group);
    this._shown.set(next);
    this.viewer.setVisible(group, on);
    void this.render();
  }

  setFast(on: boolean): void {
    this._fast.set(on);
    void this.render();
  }

  /** Render each shown group that changed since its last render; on failure keep the last good mesh. */
  async render(): Promise<void> {
    const gen = ++this.generation;
    const s = this.store.state(),
      fast = this.fast(),
      logo = this.store.logoSvg();
    const key = JSON.stringify(scadParams(s, { detail: !fast })) + (logo ? logo.length : '');
    if (this.store.issues().some((x) => x.level === 'error')) return this.report([], ''); // the page knows already: no need to ask OpenSCAD
    const groups = GROUPS.filter(([g]) => this.shown().has(g) && this.done[g]?.key !== key);
    for (const [n, [g, label]] of groups.entries()) {
      this._status.set({
        text: `Rendering ${label.toLowerCase()} (${n + 1} of ${groups.length})…`,
        cls: 'busy',
      });
      const r = await this.openscad.run(
        scadParams(s, { part: `preview-${g}`, detail: !fast }),
        logo,
      );
      if (gen !== this.generation) return; // a newer change superseded this render
      if (r.ok) this.viewer.setMesh(g, r.stl);
      this.done[g] = { key, bom: r.bom || '', errors: r.errors || [] };
      if (!this.viewer.framed && r.ok) this.viewer.frameCamera();
    }
    const current = GROUPS.map(([g]) => this.done[g]).filter((d) => d?.key === key);
    this.report(
      [...new Set(current.flatMap((d) => d.errors))],
      current.map((d) => d.bom).find(Boolean) || '',
    );
  }

  /** Download progress and the like: the status line, outside a render. */
  setStatus(text: string): void {
    this._status.set({ text, cls: '' });
  }

  private schedule(ms: number): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.render(), ms);
  }

  private report(modelErrors: string[], bom: string): void {
    this.renderBlocked.set(modelErrors.length > 0);
    this.modelErrors.set(modelErrors);
    if (bom) this._bom.set(bom.replace(/^BOM \d+U: /, ''));
    const blocked = this.blocked();
    this._status.set({
      text: blocked
        ? 'Won’t print: see the issues'
        : this.fast()
          ? 'Fast preview'
          : 'Ready to print',
      cls: blocked ? 'bad' : '',
    });
  }
}
