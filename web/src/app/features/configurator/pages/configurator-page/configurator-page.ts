import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';

import { type Drag } from '../../models/edits';
import { type OptionKey, type RackState, usedU } from '../../models/rack';
import { RACK_VIEWER } from '../../models/rack-viewer';
import { GROUPS } from '../../models/scad';
import { nextTheme, THEME_LABEL, THEME_STORE } from '../../models/theme';
import { issueCount } from '../../models/validation';
import { PartsExportService } from '../../services/parts-export';
import { RackStore } from '../../services/rack-store';
import { RenderService } from '../../services/render';
import { type View, ViewerService } from '../../services/viewer';
import { InspectorComponent } from '../../components/inspector/inspector';
import { IssueListComponent } from '../../components/issue-list/issue-list';
import { OptionsComponent } from '../../components/options/options';
import { PartsComponent } from '../../components/parts/parts';
import { PickerComponent } from '../../components/picker/picker';
import { type DragStart, StackComponent } from '../../components/stack/stack';

type Step = 'build' | 'look' | 'print';

/** The rack configurator: stack on the left, the 3D stage, on the right the selected U or the step
 *  (Build, Look, Print). */
@Component({
  selector: 'app-configurator-page',
  imports: [
    InspectorComponent,
    IssueListComponent,
    OptionsComponent,
    PartsComponent,
    PickerComponent,
    StackComponent,
  ],
  providers: [
    RackStore,
    RenderService,
    PartsExportService,
    ViewerService,
    { provide: RACK_VIEWER, useExisting: ViewerService },
  ],
  host: { '(window:keydown)': 'onKey($event)' },
  templateUrl: './configurator-page.html',
})
export class ConfiguratorPageComponent {
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('viewer');
  private readonly picker = viewChild.required(PickerComponent);
  private readonly viewer = inject(ViewerService);
  private readonly themes = inject(THEME_STORE);
  protected readonly store = inject(RackStore);
  protected readonly render = inject(RenderService);
  protected readonly exporter = inject(PartsExportService);
  /** What is being dragged onto the stack: a catalogue card or a U. */
  protected readonly dragging = signal<Drag | null>(null);
  protected readonly groups = GROUPS;
  protected readonly views: [View, string][] = [
    ['iso', '3D'],
    ['front', 'Front'],
    ['side', 'Side'],
    ['top', 'Top'],
    ['back', 'Back'],
  ];
  protected readonly view = signal<View>('iso');
  /** The right panel in three steps; a step shows its SCHEMA groups (Build and Look) or the output. */
  protected readonly steps: [Step, string][] = [
    ['build', 'Build'],
    ['look', 'Look'],
    ['print', 'Print'],
  ];
  protected readonly step = signal<Step>('build');
  protected readonly stepGroups: Record<Exclude<Step, 'print'>, string[]> = {
    build: ['Setup', 'Enclosure'],
    look: ['Look', 'Faceplates'],
  };
  protected readonly shareLabel = signal('Copy link');
  /** Auto follows the computer; the button overrides it (models/theme.ts). */
  protected readonly theme = signal(this.themes.load());
  protected readonly themeLabel = computed(() => THEME_LABEL[this.theme()]);
  protected readonly used = computed(() => usedU(this.store.state()));
  protected readonly errorCount = computed(
    () => this.store.issues().filter((x) => x.level === 'error').length,
  );
  protected readonly partsCount = computed(() => this.store.parts().reduce((a, p) => a + p.qty, 0));
  protected readonly issueText = computed(() => issueCount(this.store.issues()));
  protected readonly sizeText = computed(() => {
    const s = this.viewer.size(),
      st = this.store.state();
    return `${s ? `${Math.round(s[0])} × ${Math.round(s[1])} × ${Math.round(s[2])} mm outside · ` : ''}${this.used()} of ${st.rack_u} U used`;
  });

  constructor() {
    effect(() => this.viewer.recolor(this.store.state().colors));
    effect(() => this.viewer.highlight(this.store.band()));
    // a U picked in the stack or the 3D view is edited in Build
    effect(() => {
      if (this.store.selected() !== null) this.step.set('build');
    });
    afterNextRender(() => {
      this.viewer.attach(this.canvas().nativeElement, (z) => this.store.pickAt(z));
      this.render.start();
    });
    inject(DestroyRef).onDestroy(() => this.viewer.destroy());
  }

  /** Keys: ↑/↓ steps through U, Alt+↑/↓ moves the selected U, Delete empties it, Esc deselects, ⌘Z undoes. */
  onKey(e: KeyboardEvent): void {
    const target = e.target as HTMLElement | null;
    if (target?.matches?.('input, select, textarea')) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) this.store.redo();
      else this.store.undo();
      return;
    }
    const sel = this.store.selected();
    if (sel === null || !target?.closest?.('#grid')) {
      if (e.key === 'Escape' && sel !== null) this.store.select(sel);
      return;
    }
    const step = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0;
    const j = sel + step;
    if (step && j >= 0 && j < this.store.state().rows.length) {
      e.preventDefault();
      if (e.altKey) this.store.drop({ kind: 'row', i: sel }, j, 0);
      else this.store.select(j);
      setTimeout(() => document.getElementById(`u-${j}`)?.focus());
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      this.store.clearRow(sel);
    } else if (e.key === 'Escape') this.store.select(sel);
  }

  protected setStep(s: Step): void {
    this.step.set(s);
    if (s !== 'build' && this.store.selected() !== null) this.store.select(null);
  }

  protected cycleTheme(): void {
    this.theme.update(nextTheme);
    this.themes.apply(this.theme());
  }

  protected openPicker(): void {
    this.picker().toggle();
  }

  protected setView(v: View): void {
    this.view.set(v);
    this.viewer.frameCamera(v);
  }

  protected issueClick(): void {
    const x = this.store.issues().find((y) => y.i !== null);
    const sel = this.store.selected();
    if (x) {
      if (sel !== x.i) this.store.select(x.i);
    } else {
      if (sel !== null) this.store.select(sel);
      setTimeout(() => document.getElementById('issues')?.scrollIntoView({ block: 'nearest' }));
    }
  }

  protected async share(): Promise<void> {
    const href = this.store.saveLink();
    try {
      await navigator.clipboard.writeText(href);
      this.shareLabel.set('Link copied');
    } catch {
      this.shareLabel.set('Copy it from the address bar');
    }
    setTimeout(() => this.shareLabel.set('Copy link'), 2500);
  }

  protected async logoFile(input: HTMLInputElement): Promise<void> {
    const f = input.files?.[0];
    if (!f) return;
    if (f.size > 200 * 1024) {
      this.render.modelErrors.set([
        `${f.name} is ${Math.round(f.size / 1024)} KB: the logo SVG must be under 200 KB.`,
      ]);
      input.value = '';
      return;
    }
    this.store.setLogo(await f.text());
  }

  protected clearLogo(input: HTMLInputElement): void {
    input.value = '';
    this.store.setLogo(null);
  }

  protected undoToast(): void {
    this.store.undo();
    this.store.hideToast();
  }

  protected edit(fn: (s: RackState) => void): void {
    this.store.update(fn);
  }

  protected setOption(e: { key: OptionKey; value: unknown }): void {
    this.store.setOption(e.key, e.value);
  }

  protected dragStart({ event, drag }: DragStart): void {
    this.dragging.set(drag);
    if (!event.dataTransfer) return;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', JSON.stringify(drag));
    document.body.classList.add('dragging', `drag-z${drag.kind === 'zone' ? drag.z : 0}`);
  }

  protected dragEnd(): void {
    this.dragging.set(null);
    document.body.classList.remove('dragging', 'drag-z0', 'drag-z1', 'drag-z2');
  }
}
