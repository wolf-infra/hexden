// The options (SCHEMA) and the styles that preset them. scripts/check-params.py checks the keys
// against the .scad model in CI.

import { type Vec3 } from './catalogue';
import { type Colors, type OptionKey, type RackState } from './rack';

// ---- options -----------------------------------------------------------------------
type Pred = (s: RackState) => boolean;
interface OptBase {
  label: string;
  fine?: boolean;
  when?: Pred;
  help?: string | ((s: RackState) => string);
}
export type Option = OptBase &
  (
    | { key: OptionKey; type: 'select' | 'seg'; def: string; options: Record<string, string> }
    | { key: OptionKey; type: 'vec3'; def: Vec3; names: string[] }
    | {
        key: OptionKey;
        type: 'number' | 'range';
        def: number;
        min: number;
        max: number;
        step: number;
      }
    | { key: OptionKey; type: 'useg'; def: number; choices: number[]; min: number; max: number }
    | { key: OptionKey; type: 'toggle'; def: boolean }
    | { key: OptionKey; type: 'text'; def: string }
    | { key: 'colors'; type: 'colors'; def: Colors }
  );
export interface Group {
  group: string;
  open?: boolean;
}
export type SchemaEntry = Group | Option;

export const SCHEMA: SchemaEntry[] = [
  { group: 'Setup', open: true },
  {
    key: 'printer',
    label: 'Printer',
    type: 'select',
    def: 'mega-pro',
    options: {
      'mega-pro': 'Anycubic Mega Pro (210 mm)',
      ender3: 'Creality Ender 3 (220 mm)',
      'prusa-mk4': 'Prusa MK4 (250 × 210 mm)',
      bambu: 'Bambu Lab A1 / P1S / X1 (256 mm)',
      custom: 'Custom bed',
    },
  },
  {
    key: 'custom_bed',
    label: 'Bed x, y, z (mm)',
    type: 'vec3',
    def: [210, 210, 205],
    names: ['x', 'y', 'z'],
    when: (s) => s.printer === 'custom',
  },
  {
    key: 'standard',
    label: 'Rack width',
    type: 'seg',
    def: 'narrow',
    options: { narrow: 'Narrow', '10inch': 'EIA 10-inch', custom: 'Custom' },
    help: (s) =>
      s.standard === 'narrow'
        ? '192 mm opening: every device in the catalogue (mini PCs, Pis, switches, drives). Prints on any bed from 210 mm.'
        : s.standard === '10inch'
          ? '222 mm opening, standard 10-inch rack holes: fits 10-inch rack gear. Needs a 256 mm bed.'
          : 'Any opening: the site warns if the faceplates no longer fit your bed.',
  },
  {
    key: 'custom_w',
    label: 'Opening between the posts (mm)',
    type: 'number',
    def: 192,
    min: 160,
    max: 260,
    step: 1,
    when: (s) => s.standard === 'custom',
  },
  { key: 'rack_u', label: 'Height', type: 'useg', def: 6, choices: [4, 6, 8, 10], min: 2, max: 16 },
  {
    key: 'rack_d',
    label: 'Depth (mm)',
    type: 'number',
    def: 230,
    min: 160,
    max: 240,
    step: 5,
    help: 'Front of the front posts to the back of the rear posts.',
  },
  { group: 'Look', open: true },
  {
    key: 'preset',
    label: 'Style',
    type: 'seg',
    def: 'classic',
    options: { classic: 'Classic', monolith: 'Monolith', studio: 'Studio' },
  },
  {
    key: 'colors',
    label: 'Filament colours',
    type: 'colors',
    def: { frame: '#F3F1EC', panel: '#232427', insert: '#F7F7F4' },
  },
  {
    key: 'vents',
    label: 'Vent style',
    type: 'select',
    def: 'grade',
    options: {
      grade: 'Grade: openings shrink into dimples',
      radial: 'Radial',
      fade: 'Fade from a corner',
      band: 'Band',
      full: 'Full grill',
      solid: 'Solid',
    },
  },
  {
    key: 'pattern',
    label: 'Vent shape',
    type: 'select',
    def: 'hex',
    options: {
      hex: 'Hexagon',
      circle: 'Circle',
      slot: 'Slot',
      louvre: 'Louvre',
      diamond: 'Diamond',
      flute: 'Fluted',
    },
  },
  {
    key: 'top_style',
    label: 'Top plate',
    type: 'select',
    def: 'grill-logo',
    options: {
      'grill-logo': 'Grill with logo',
      logo: 'Solid with logo',
      minimal: 'Solid, small engraved logo',
      honeycomb: 'Grill, no logo',
    },
  },
  {
    key: 'logo_text',
    label: 'Logo text',
    type: 'text',
    def: 'HOMELAB',
    when: (s) => s.top_style !== 'honeycomb',
  },
  {
    key: 'hex_d',
    label: 'Cell size (mm)',
    type: 'range',
    def: 9,
    min: 6,
    max: 14,
    step: 0.5,
    fine: true,
  },
  {
    key: 'grade_min',
    label: 'Fade: smallest hexagon',
    type: 'range',
    def: 0.6,
    min: 0.2,
    max: 1,
    step: 0.05,
    when: (s) => s.vents === 'grade',
    fine: true,
    help: '1 = no fade; lower fades the open hexagons out more.',
  },
  {
    key: 'ring',
    label: 'Closed dimples around the vents',
    type: 'range',
    def: 0.2,
    min: 0,
    max: 0.3,
    step: 0.02,
    when: (s) => !['full', 'solid'].includes(s.vents),
    fine: true,
    help: 'Closed hexagons where the open ones end; 0 = none.',
  },
  {
    key: 'fade_cut',
    label: 'Open area',
    type: 'range',
    def: 0.62,
    min: 0.3,
    max: 0.9,
    step: 0.02,
    when: (s) => !['full', 'solid'].includes(s.vents),
    fine: true,
  },
  {
    key: 'medallion',
    label: 'Logo frame',
    type: 'select',
    def: 'pill',
    options: { pill: 'Pill', rounded: 'Rounded rectangle', circle: 'Circle', none: 'None' },
    when: (s) => !['honeycomb', 'minimal'].includes(s.top_style),
    fine: true,
  },
  {
    key: 'front_logo',
    label: 'Logo on the top front blank too',
    type: 'toggle',
    def: false,
    fine: true,
  },
  { key: 'front_text', label: 'Name on the top frame', type: 'text', def: '', fine: true },
  { key: 'u_numbers', label: 'U numbers on the post', type: 'toggle', def: true, fine: true },
  { group: 'Faceplates' },
  {
    key: 'window_style',
    label: 'Device window',
    type: 'seg',
    def: 'open',
    options: { open: 'Open', grill: 'Grill' },
  },
  { key: 'nameplates', label: 'Name tags (white stencil inserts)', type: 'toggle', def: true },
  { key: 'led_strip', label: 'Status light strip (light bars)', type: 'toggle', def: true },
  {
    key: 'window_align',
    label: 'Window side',
    type: 'seg',
    def: 'right',
    options: { left: 'Left', right: 'Right' },
    when: (s) => s.nameplates,
    fine: true,
  },
  {
    key: 'front_screws',
    label: 'Screws per faceplate',
    type: 'seg',
    def: 'middle',
    options: { middle: '2', outer: '4' },
    fine: true,
  },
  {
    key: 'nut_shape',
    label: 'Nuts',
    type: 'seg',
    def: 'square',
    options: { square: 'Square DIN 557', hex: 'Hex ISO 4032' },
  },
  {
    key: 'custom_device',
    label: 'Custom device w, d, h (mm)',
    type: 'vec3',
    def: [150, 150, 40],
    names: ['width', 'depth', 'height'],
    when: (s) => s.rows.some((r) => r[0][0] === 'custom'),
  },
  { key: 'fill_blanks', label: 'Empty U get a blank plate', type: 'toggle', def: true },
  { group: 'Enclosure' },
  {
    key: 'side',
    label: 'Side panels',
    type: 'seg',
    def: 'magnet',
    options: { magnet: 'Magnetic', none: 'Open frame' },
  },
  {
    key: 'magnets',
    label: 'Magnets (mm)',
    type: 'seg',
    def: '6x2',
    options: { '6x2': '6 × 2', '5x2': '5 × 2' },
    when: (s) => s.side !== 'none',
  },
  {
    key: 'side_vents',
    label: 'Side vents',
    type: 'seg',
    def: 'all',
    options: { lower: 'Lower', all: 'All', none: 'None' },
    when: (s) => s.side !== 'none',
  },
  {
    key: 'rear',
    label: 'Back of a new U',
    type: 'seg',
    def: 'cover',
    options: { cover: 'Vented cover', open: 'Open' },
  },
  {
    key: 'fan',
    label: 'Fan',
    type: 'seg',
    def: 'none',
    options: { none: 'None', base: '140 mm in the base' },
  },
  {
    key: 'feet_h',
    label: 'Feet (mm)',
    type: 'range',
    def: 10,
    min: 0,
    max: 30,
    step: 1,
    help: '10 mm lets the base vents breathe, 15–18 mm with a base fan. They press into the base corners.',
  },
  {
    key: 'feet_inset',
    label: 'Feet set back (mm)',
    type: 'range',
    def: 0,
    min: 0,
    max: 10,
    step: 1,
    help: '6 mm leaves a shadow gap: the rack floats.',
    when: (s) => s.feet_h > 0,
    fine: true,
  },
  { key: 'filters', label: 'Dust filter frames', type: 'toggle', def: false, fine: true },
];
export const OPTIONS = SCHEMA.filter((o): o is Option => 'key' in o);

// What each style sets (mirrors pick() in rack-lib.scad). Choosing a style resets these controls.
export const PRESETS: Record<string, Partial<RackState> & { colors: Colors }> = {
  classic: {
    pattern: 'hex',
    vents: 'grade',
    ring: 0.2,
    grade_min: 0.6,
    top_style: 'grill-logo',
    medallion: 'pill',
    hex_d: 9,
    side_vents: 'all',
    colors: { frame: '#F3F1EC', panel: '#232427', insert: '#F7F7F4' },
  },
  monolith: {
    pattern: 'louvre',
    vents: 'full',
    ring: 0,
    top_style: 'minimal',
    medallion: 'none',
    hex_d: 9,
    side_vents: 'all',
    colors: { frame: '#5A5E65', panel: '#1E2023', insert: '#F7F7F4' },
  },
  studio: {
    pattern: 'circle',
    vents: 'full',
    ring: 0,
    top_style: 'grill-logo',
    medallion: 'rounded',
    hex_d: 7,
    side_vents: 'all',
    colors: { frame: '#F3F1EC', panel: '#56626E', insert: '#F7F7F4' },
  },
};

/** Apply a style: the preset's options, its colours over the current ones. */
export function applyPreset(s: RackState, name: string): void {
  const p = structuredClone(PRESETS[name]);
  Object.assign(s, p, { colors: { ...s.colors, ...p.colors }, preset: name });
}
