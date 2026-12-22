import { Component, computed, input, output, signal } from '@angular/core';

import { type Drag, canDrop } from '../../models/edits';
import { ZONE_NAMES, cellText, uLabel } from '../../models/labels';
import { type RackState, span } from '../../models/rack';
import { type Issue } from '../../models/validation';

/** A drag that starts here or on a catalogue card: the event, for its dataTransfer, and what moves. */
export interface DragStart {
  event: DragEvent;
  drag: Drag;
}

/** The stack: one row per U, top first. Click to select, drag to move a whole U. */
@Component({
  selector: 'app-stack',
  templateUrl: './stack.html',
})
export class StackComponent {
  /** Element id under a drag, for the drop outline. */
  protected readonly over = signal<string | null>(null);
  protected readonly rows = computed(() => {
    const s = this.rack(),
      issues = this.issues();
    return s.rows
      .map((r, i) => {
        const flag = issues.filter((x) => x.i === i);
        const lvl = flag.some((x) => x.level === 'error') ? 'error' : flag.length ? 'warn' : '';
        const ulabel = uLabel(s, i);
        const [t, sub] = cellText(s, r, 0, i);
        return {
          i,
          lvl,
          ulabel,
          t,
          n: span(s, r),
          sub: flag[0] ? flag[0].msg.split(':')[0] : sub, // the stack shows a U's problems on its one cell
          dim: r[0][0] === 'empty',
          drag: r[0][0] !== 'empty',
          aria: `${ulabel} ${ZONE_NAMES[0]}: ${t} ${sub}`,
        };
      })
      .reverse();
  });
  readonly rack = input.required<RackState>();
  readonly issues = input.required<Issue[]>();
  readonly selected = input.required<number | null>();
  /** What is being dragged, from here or from the catalogue. */
  readonly dragging = input.required<Drag | null>();
  readonly selectRow = output<number>();
  readonly dragStarted = output<DragStart>();
  readonly dragEnded = output<void>();
  readonly dropped = output<{ drag: Drag; i: number }>();

  protected dragStart(event: DragEvent, i: number, draggable = true): void {
    if (draggable) this.dragStarted.emit({ event, drag: { kind: 'row', i } });
  }

  protected dragEnd(): void {
    this.dragEnded.emit();
    this.over.set(null);
  }

  protected dragOver(e: DragEvent, i: number, id: string): void {
    if (!canDrop(this.dragging(), i, 0)) return;
    e.preventDefault();
    this.over.set(id);
  }

  protected dropOn(e: DragEvent, i: number): void {
    e.preventDefault();
    this.over.set(null);
    const d = this.dragging();
    if (d && canDrop(d, i, 0)) this.dropped.emit({ drag: d, i });
  }
}
