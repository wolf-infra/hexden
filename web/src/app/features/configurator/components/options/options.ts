import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input, output, signal } from '@angular/core';

import { SegComponent, type SegOption } from '../../../../shared/components/seg/seg';
import { summary } from '../../models/labels';
import { type Colors, type OptionKey, type RackState } from '../../models/rack';
import { type Option, SCHEMA } from '../../models/schema';

interface Field {
  key: OptionKey;
  type: Option['type'];
  id: string;
  label: string;
  value: unknown;
  help?: string;
  choices: SegOption[];
  min?: number;
  max?: number;
  step?: number;
  def?: unknown;
  names: string[];
}

// SCHEMA split into its groups, once.
const GROUPS = SCHEMA.reduce<{ group: string; open: boolean; items: Option[] }[]>((acc, o) => {
  if ('group' in o) acc.push({ group: o.group, open: !!o.open, items: [] });
  else acc[acc.length - 1].items.push(o);
  return acc;
}, []);

function field(o: Option, s: RackState): Field {
  const x = o as Option & {
    min?: number;
    max?: number;
    step?: number;
    names?: string[];
    options?: Record<string, string>;
    choices?: number[];
  };
  return {
    key: o.key,
    type: o.type,
    id: `opt-${o.key}`,
    label: o.label,
    def: o.def,
    value: (s as unknown as Record<string, unknown>)[o.key],
    help: typeof o.help === 'function' ? o.help(s) : o.help,
    choices: x.options
      ? Object.entries(x.options)
      : x.choices
        ? x.choices.map((n): SegOption => [n, `${n}U`])
        : [],
    min: x.min,
    max: x.max,
    step: x.step,
    names: x.names ?? [],
  };
}

/** The options panel (nothing selected): SCHEMA groups (all, or the step's), each with a Fine-tune drawer. */
@Component({
  selector: 'app-options',
  imports: [NgTemplateOutlet, SegComponent],
  templateUrl: './options.html',
})
export class OptionsComponent {
  protected readonly colorKeys: [keyof Colors, string][] = [
    ['frame', 'Frame'],
    ['panel', 'Panels'],
    ['insert', 'Inserts'],
  ];
  /** Range values while dragging, before they're committed on change. */
  protected readonly live = signal<Record<string, string | undefined>>({});
  protected readonly openGroups = new Set(GROUPS.filter((g) => g.open).map((g) => g.group));
  protected readonly openFine = new Set<string>();
  protected readonly groups = computed(() => {
    const s = this.rack();
    const only = this.only();
    return GROUPS.filter((g) => !only || only.includes(g.group)).map((g) => {
      const shown = g.items.filter((o) => !o.when || o.when(s));
      return {
        group: g.group,
        summary: summary(s, g.group),
        main: shown.filter((o) => !o.fine).map((o) => field(o, s)),
        fine: shown.filter((o) => o.fine).map((o) => field(o, s)),
      };
    });
  });
  readonly rack = input.required<RackState>();
  /** The SCHEMA groups to show (the step's), all when unset. */
  readonly only = input<string[] | null>(null);
  readonly option = output<{ key: OptionKey; value: unknown }>();
  /** A change the options can't name with a key and a value (one axis of a vector). */
  readonly edit = output<(s: RackState) => void>();
  readonly color = output<{ key: keyof Colors; value: string }>();

  protected set(key: OptionKey, value: unknown): void {
    this.option.emit({ key, value });
  }

  protected setNumber(f: Field, raw: string): void {
    if (f.type === 'useg')
      this.set(f.key, Math.min(f.max!, Math.max(f.min!, Math.round(Number(raw) || Number(f.def)))));
    else this.set(f.key, Number(raw));
  }

  protected setLive(key: string, v: string): void {
    this.live.set({ [key]: v });
  }

  protected setRange(f: Field, raw: string): void {
    this.live.set({});
    this.set(f.key, Number(raw));
  }

  protected setVec(f: Field, n: number, raw: string): void {
    this.edit.emit((s) => {
      (s as unknown as Record<string, number[]>)[f.key][n] = Number(raw);
    });
  }

  protected setColor(key: keyof Colors, value: string): void {
    this.color.emit({ key, value });
  }

  protected toggle(set: Set<string>, g: string, open: boolean): void {
    if (open) set.add(g);
    else set.delete(g);
  }

  protected asColors(v: unknown): Colors {
    return v as Colors;
  }

  protected asVec(v: unknown): number[] {
    return v as number[];
  }
}
