import { Component, computed, ElementRef, input, output, signal, viewChild } from '@angular/core';

import { CATEGORIES, DEV, DEVICES, NOTE, SHORT } from '../../models/catalogue';
import { deviceIcon } from '../../models/labels';
import { type RackState, spanOf } from '../../models/rack';
import { type DragStart } from '../stack/stack';

/** The device catalogue: a drawer beside the stack (not modal, so cards can be dragged onto it). */
@Component({
  selector: 'app-picker',
  templateUrl: './picker.html',
})
export class PickerComponent {
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly search = viewChild.required<ElementRef<HTMLInputElement>>('search');
  protected readonly q = signal('');
  protected readonly cat = signal('all');
  protected readonly cats = [
    ['all', 'All', CATEGORIES.flatMap((c) => c[2])] as const,
    ...CATEGORIES,
  ];
  protected readonly sections = computed(() => {
    const s = this.rack(),
      q = this.q().trim().toLowerCase(),
      cat = this.cat();
    return CATEGORIES.filter(([c]) => cat === 'all' || c === cat)
      .map(([, title, keys]) => ({
        title,
        cards: keys
          .filter(
            (k) => !q || `${DEVICES[k]} ${SHORT[k]} ${NOTE[k]} ${title}`.toLowerCase().includes(q),
          )
          .map((k) => ({
            k,
            name: DEVICES[k],
            note: NOTE[k] + (DEV[k] ? ` ${DEV[k][0]} × ${DEV[k][1]} × ${DEV[k][2]} mm.` : ''),
            u: spanOf(s, k),
            icon: deviceIcon(s, k),
          })),
      }))
      .filter((x) => x.cards.length);
  });
  /** Card sizes and icons follow the rack (a custom device's height). */
  readonly rack = input.required<RackState>();
  readonly add = output<string>();
  readonly dragStarted = output<DragStart>();
  readonly dragEnded = output<void>();

  toggle(): void {
    const d = this.dialog().nativeElement;
    if (d.open) return d.close();
    this.q.set('');
    this.search().nativeElement.value = '';
    d.show();
    this.search().nativeElement.focus();
  }

  protected close(): void {
    this.dialog().nativeElement.close();
  }
}
