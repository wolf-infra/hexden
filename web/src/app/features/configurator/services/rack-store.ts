import { Injectable, computed, inject, signal } from '@angular/core';

import { SHORT } from '../models/catalogue';
import * as edits from '../models/edits';
import { type Drag } from '../models/edits';
import { ZONE_NAMES } from '../models/labels';
import { partsList } from '../models/parts';
import { type OptionKey, type RackState, normalize, rowAt, span } from '../models/rack';
import { SHARE_LOCATION } from '../models/share-location';
import { initialState, linkSearch } from '../models/share-link';
import { type Issue, validate } from '../models/validation';

/**
 * The configuration and everything that changes it: rows, options, selection, undo/redo and the
 * share link. Rendering (RenderService) and downloads (PartsExportService) read it. Provided by
 * the page.
 */
@Injectable()
export class RackStore {
  private readonly location = inject(SHARE_LOCATION);
  private past: string[] = [];
  private future: string[] = [];
  private lastSnap: string | null = null;
  private toastTimer?: ReturnType<typeof setTimeout>;
  private readonly _state = signal<RackState>(initialState(this.location.search()));
  private readonly _selected = signal<number | null>(null);
  private readonly _logoSvg = signal<string | null>(null);
  private readonly _revision = signal(0);
  private readonly _canUndo = signal(false);
  private readonly _canRedo = signal(false);
  private readonly _toast = signal<{ msg: string; canUndo: boolean } | null>(null);

  readonly state = this._state.asReadonly();
  /** Row index of the selected U, kept out of the saved state. */
  readonly selected = this._selected.asReadonly();
  /** The uploaded logo: part of the render, not of the share link. */
  readonly logoSvg = this._logoSvg.asReadonly();
  /** Bumps on every change that needs a new render. */
  readonly revision = this._revision.asReadonly();
  readonly canUndo = this._canUndo.asReadonly();
  readonly canRedo = this._canRedo.asReadonly();
  readonly toast = this._toast.asReadonly();
  readonly issues = computed(() => validate(this.state()));
  readonly parts = computed(() => partsList(this.state()));
  /** The selected U on the 3D rack: [first U (0-based), height in U], or null. */
  readonly band = computed((): [number, number] | null => {
    const s = this.state(),
      i = this.selected();
    return i === null || !s.rows[i] ? null : [rowAt(s, i), span(s, s.rows[i])];
  });

  constructor() {
    this.snapshot();
  }

  /** Change a copy of the state, then normalize, save the link, record undo, re-render. */
  update(fn: (s: RackState) => void, opts: { record?: boolean; render?: boolean } = {}): void {
    const s = structuredClone(this.state());
    fn(s);
    this.commit(s, opts.record !== false, opts.render !== false);
  }

  setOption(key: OptionKey, value: unknown): void {
    this.update((s) => edits.setOption(s, key, value));
  }

  /** Colours only repaint the 3D view: no OpenSCAD run, no undo step of their own (as in the site). */
  setColor(key: keyof RackState['colors'], value: string): void {
    this.update(
      (s) => {
        s.colors[key] = value;
      },
      { record: false, render: false },
    );
  }

  /** Select row i; selecting it again (or null) deselects. */
  select(i: number | null): void {
    this._selected.set(i === this.selected() ? null : i);
  }

  addDevice(k: string): void {
    let at = -1;
    this.update((s) => {
      at = edits.placeDevice(s, k, this.selected());
    });
    this._selected.set(at);
    this.showToast(`Added ${SHORT[k]} at U${rowAt(this.state(), at) + 1}`);
  }

  addU(): void {
    this.update((s) => {
      s.rack_u = Math.min(16, s.rack_u + 1);
    });
    this.showToast(`The rack is ${this.state().rack_u}U`);
  }

  clearRow(i: number): void {
    const k = SHORT[this.state().rows[i][0][0]];
    this.update((s) => edits.clearRow(s, i));
    this.showToast(`Cleared ${k}`);
  }

  duplicateRow(i: number): void {
    const k = SHORT[this.state().rows[i][0][0]];
    this.update((s) => edits.duplicateRow(s, i));
    this.showToast(`Duplicated ${k}`);
  }

  fix(x: Issue): void {
    if (!x.fix) return;
    this.update(x.fix);
    this.showToast('Fixed');
  }

  /** A device (or its U label) moves the whole U, back included; a catalogue card fills a U. */
  drop(d: Drag, i: number, z: number): void {
    const s0 = this.state(),
      at = `U${rowAt(s0, i) + 1}`;
    const msg =
      d.kind === 'device'
        ? `Added ${SHORT[d.k]} at ${at}`
        : d.kind === 'row'
          ? `Moved ${SHORT[s0.rows[d.i][0][0]] || 'the U'} from U${rowAt(s0, d.i) + 1} to ${at}`
          : `Moved the ${ZONE_NAMES[z]} part to ${at}`;
    this.update((s) => edits.drop(s, d, i, z));
    this._selected.set(i);
    this.showToast(msg);
  }

  /** Select the U at a click height on the 3D rack; a miss (null) deselects. */
  pickAt(z: number | null): void {
    if (z === null) {
      this._selected.set(null);
      return;
    }
    const i = edits.rowAtHeight(this.state(), z);
    if (i >= 0) this._selected.set(i);
  }

  setLogo(svg: string | null): void {
    this._logoSvg.set(svg);
    this.update(() => undefined);
  }

  undo(): void {
    if (!this.past.length) return;
    this.future.push(this.lastSnap!);
    this.restore(this.past.pop()!);
  }

  redo(): void {
    if (!this.future.length) return;
    this.past.push(this.lastSnap!);
    this.restore(this.future.pop()!);
  }

  showToast(msg: string, canUndo = true): void {
    this._toast.set({ msg, canUndo });
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this._toast.set(null), 5000);
  }

  hideToast(): void {
    this._toast.set(null);
  }

  /** Put the configuration in the address bar and return the full link. */
  saveLink(): string {
    return this.location.replace(linkSearch(this.state()));
  }

  private commit(s: RackState, record: boolean, render: boolean, fromHistory = false): void {
    normalize(s);
    this._state.set(s);
    const sel = this.selected();
    if (sel !== null && sel >= s.rows.length) this._selected.set(null);
    this.saveLink(); // the address only carries a configuration once you change something
    if (record && !fromHistory) this.snapshot();
    if (render) this._revision.update((n) => n + 1);
  }

  private snapshot(): void {
    const s = JSON.stringify(this.state());
    if (this.lastSnap && s !== this.lastSnap) {
      this.past.push(this.lastSnap);
      if (this.past.length > 100) this.past.shift();
      this.future = [];
    }
    this.lastSnap = s;
    this.syncHistory();
  }

  private restore(snap: string): void {
    this.lastSnap = snap;
    this.commit(JSON.parse(snap), false, true, true);
    this.syncHistory();
  }

  private syncHistory(): void {
    this._canUndo.set(this.past.length > 0);
    this._canRedo.set(this.future.length > 0);
  }
}
