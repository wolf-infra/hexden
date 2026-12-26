import { Component, input, output } from '@angular/core';

import { ZONE_NAMES } from '../../models/labels';
import { type RackState, rowAt } from '../../models/rack';
import { type Issue } from '../../models/validation';

/** Issue cards: where, what, and a Fix (or Show) button. */
@Component({
  selector: 'app-issue-list',
  host: { class: 'issues' },
  template: `
    @for (x of issues(); track $index) {
      <div class="issue" [class]="x.level">
        <span class="where">{{ where(x) }}</span>
        <p>{{ x.msg }}</p>
        @if (x.fix) {
          <button type="button" class="btn sm" (click)="fix.emit(x)">Fix</button>
        } @else if (x.i !== null && x.i !== selected()) {
          <button type="button" class="btn sm" (click)="show.emit(x.i)">Show</button>
        }
      </div>
    }
  `,
})
export class IssueListComponent {
  readonly issues = input.required<Issue[]>();
  readonly rack = input.required<RackState>();
  readonly selected = input.required<number | null>();
  readonly fix = output<Issue>();
  /** Select the U the issue is about. */
  readonly show = output<number>();

  protected where(x: Issue): string {
    if (x.i === null) return 'Rack';
    return `U${rowAt(this.rack(), x.i) + 1}${x.zone !== null ? ' · ' + ZONE_NAMES[x.zone] : ''}`;
  }
}
