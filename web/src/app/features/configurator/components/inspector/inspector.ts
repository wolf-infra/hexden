import { Component, computed, input, output } from '@angular/core';

import { SegComponent, type SegOption } from '../../../../shared/components/seg/seg';
import { DEVICES, SHORT } from '../../models/catalogue';
import * as edits from '../../models/edits';
import { BACK_HELP } from '../../models/labels';
import {
  type RackState,
  dims,
  hasTag,
  hostname,
  isDevice,
  isWide,
  maxBricks,
  rowAt,
  span,
  tagName,
} from '../../models/rack';
import { type Issue } from '../../models/validation';
import { IssueListComponent } from '../issue-list/issue-list';

const BACKS: SegOption[] = [
  ['vent', 'Vented'],
  ['slots', 'Slots'],
  ['solid', 'Solid'],
  ['switch', 'Switch'],
  ['open', 'Open'],
];
const PORTS: SegOption[] = [
  [4, '4'],
  [6, '6'],
  [8, '8 (4 + 4)'],
];

/** The selected U's front, middle and back. */
@Component({
  selector: 'app-inspector',
  imports: [SegComponent, IssueListComponent],
  host: { class: 'inspector' },
  templateUrl: './inspector.html',
})
export class InspectorComponent {
  protected readonly devices = Object.entries(DEVICES);
  protected readonly backs = BACKS;
  protected readonly ports = PORTS;
  protected readonly backHelp = BACK_HELP;
  protected readonly vm = computed(() => {
    const s = this.rack(),
      i = this.selected();
    if (i === null || !s.rows[i]) return null;
    const r = s.rows[i],
      [f, m, b] = r,
      k = rowAt(s, i),
      n = span(s, r),
      dev = isDevice(f[0]),
      wide = isWide(s, f[0]);
    return {
      i,
      f,
      m,
      b,
      last: i + 1 >= s.rows.length,
      title: `${n > 1 ? `U${k + 1}–${k + n}` : `U${k + 1}`} · ${f[0] === 'empty' ? 'empty' : tagName(s, i) || SHORT[f[0]]}`,
      meta: dev ? `${DEVICES[f[0]]} · ${n}U · ${dims(s, f[0])[1]} mm deep` : DEVICES[f[0]],
      issues: this.issues().filter((x) => x.i === i),
      tag: hasTag(s, f[0]) ? tagName(s, i) : null,
      middles: (dev
        ? wide
          ? [['rails', 'Rails']]
          : [['shelf', 'Shelf']]
        : [
            ['none', 'Nothing'],
            ['caddy', 'Brick caddy'],
            ['tray', 'Cable tray'],
          ]) as SegOption[],
      bricks: Array.from({ length: maxBricks(s) + 1 }, (_, j): SegOption => [j, String(j)]),
      midHelp: dev
        ? wide
          ? `The ${SHORT[f[0]]} sits on the rails.`
          : 'The shelf can carry a power brick behind the device and the controller.'
        : 'Behind a panel: power bricks and the controller, or cables.',
    };
  });
  readonly rack = input.required<RackState>();
  readonly selected = input.required<number | null>();
  readonly issues = input.required<Issue[]>();
  /** A change to the selected U, applied by the page to a copy of the state. */
  readonly edit = output<(s: RackState) => void>();
  readonly selectRow = output<number>();
  readonly deselect = output<void>();
  readonly duplicate = output<number>();
  readonly clear = output<number>();
  readonly fix = output<Issue>();

  protected setFront(k: string): void {
    this.apply((s, i) => edits.setFront(s, i, k));
  }

  protected setHost(input: HTMLInputElement): void {
    const v = (input.value = hostname(input.value));
    this.apply((s, i) => edits.setHostname(s, i, v));
  }

  protected setMiddle(v: string | number): void {
    this.apply((s, i) => edits.setMiddle(s, i, String(v)));
  }

  protected setMid(index: 1 | 2, v: number | boolean): void {
    this.apply((s, i) => edits.setMiddleArg(s, i, index, v));
  }

  protected setPorts(v: string | number): void {
    this.apply((s, i) => edits.setPorts(s, i, Number(v)));
  }

  protected setBack(v: string | number): void {
    this.apply((s, i) => edits.setBack(s, i, String(v)));
  }

  protected step(d: 1 | -1): void {
    const j = this.selected()! + d;
    if (j >= 0 && j < this.rack().rows.length) this.selectRow.emit(j);
  }

  private apply(fn: (s: RackState, i: number) => void): void {
    const i = this.selected();
    if (i !== null) this.edit.emit((s) => fn(s, i));
  }
}
