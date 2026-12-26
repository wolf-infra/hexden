import { Component, computed, input, output } from '@angular/core';

import { type Part, FILAMENT_LABEL, byFilament } from '../../models/parts';
import { type Colors } from '../../models/rack';

/** Parts to print, grouped by filament, one STL button each. */
@Component({
  selector: 'app-parts',
  template: `
    <table class="parts">
      <tbody>
        @for (g of groups(); track g.f) {
          <tr class="group">
            <th colspan="3" scope="colgroup">
              <span class="swatch" [style.background]="g.colour"></span>{{ g.label }} ·
              {{ g.count }}
            </th>
          </tr>
          @for (p of g.parts; track p.name) {
            <tr>
              <td>{{ p.name }}</td>
              <td class="qty">× {{ p.qty }}</td>
              <td>
                <button
                  type="button"
                  class="btn"
                  [disabled]="blocked() || busy().has(p.name)"
                  [title]="blocked() ? 'Fix the problems listed first' : ''"
                  [attr.aria-label]="'Download the STL: ' + p.name"
                  (click)="download.emit(p)"
                >
                  {{ busy().has(p.name) ? '…' : 'STL' }}
                </button>
              </td>
            </tr>
          }
        }
      </tbody>
    </table>
  `,
})
export class PartsComponent {
  protected readonly groups = computed(() => {
    const colors = this.colors() as unknown as Record<string, string>;
    return byFilament(this.parts()).map(([f, parts]) => ({
      f,
      parts,
      label: FILAMENT_LABEL[f],
      count: parts.reduce((a, p) => a + p.qty, 0),
      colour: f === 'any' ? null : colors[f] || '#F7F7F4',
    }));
  });
  readonly parts = input.required<Part[]>();
  readonly colors = input.required<Colors>();
  /** The configuration won't print: no downloads. */
  readonly blocked = input.required<boolean>();
  /** Parts being rendered for a download. */
  readonly busy = input.required<ReadonlySet<string>>();
  readonly download = output<Part>();
}
