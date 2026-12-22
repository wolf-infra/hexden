// The device catalogue: names, sizes (mirror device() in rack-lib.scad) and the picker's cards.

export type Vec3 = [number, number, number];
// ---- catalogue (sizes mirror device() in rack-lib.scad) ------------------------------
export const DEVICES: Record<string, string> = {
  'hp-mini': 'HP EliteDesk / ProDesk Mini',
  'lenovo-tiny': 'Lenovo ThinkCentre Tiny',
  'dell-micro': 'Dell OptiPlex Micro',
  nuc: 'Intel / ASUS NUC',
  pi: 'Raspberry Pi 4 / 5 (case)',
  sg108e: 'TP-Link TL-SG108E switch',
  custom: 'Custom size',
  keystone: 'Keystone patch panel',
  blank: 'Blank (vented)',
  empty: 'Empty U',
};
export const SHORT: Record<string, string> = {
  'hp-mini': 'HP Mini',
  'lenovo-tiny': 'Lenovo Tiny',
  'dell-micro': 'Dell Micro',
  nuc: 'NUC',
  pi: 'Raspberry Pi',
  sg108e: 'TL-SG108E',
  custom: 'Custom',
  keystone: 'Keystone panel',
  blank: 'Blank',
  empty: 'Empty',
};
export const DEV: Record<string, Vec3> = {
  'hp-mini': [177.8, 175, 34],
  'lenovo-tiny': [179, 183, 34.5],
  'dell-micro': [182, 178, 36],
  nuc: [117, 112, 54],
  pi: [92, 63, 30],
  sg108e: [158, 101, 25],
};
export const REAR_EXHAUST = ['hp-mini', 'lenovo-tiny', 'dell-micro', 'nuc'];
export const PANELS = ['blank', 'empty', 'keystone'];
export const U = 44.45;

// ---- the catalogue: cards to click or drag onto a U ------------------------------------
export const CATEGORIES: [id: string, title: string, keys: string[]][] = [
  ['mini', 'Mini PCs', ['hp-mini', 'lenovo-tiny', 'dell-micro', 'nuc']],
  ['sbc', 'Single-board computers', ['pi']],
  ['network', 'Switches', ['sg108e']],
  ['patch', 'Patch panels', ['keystone']],
  ['panels', 'Blanks and gaps', ['blank', 'empty']],
  ['custom', 'Custom', ['custom']],
];
export const NOTE: Record<string, string> = {
  'hp-mini': 'EliteDesk / ProDesk G3 to G9 Mini. Open bezel, light bar, name tag.',
  'lenovo-tiny': 'ThinkCentre M7x0q / M9x0q. Open bezel, light bar, name tag.',
  'dell-micro': 'OptiPlex Micro. Open bezel, light bar, name tag.',
  nuc: 'Intel / ASUS NUC on a drop-in shelf.',
  pi: 'Raspberry Pi 4 / 5 in its case, on a shelf.',
  custom: 'Any box: set its width, depth and height under Faceplates.',
  sg108e: 'TP-Link TL-SG108E on a shelf, a power brick behind it.',
  keystone: 'Keystone jacks (4, 6 or 8), a brick caddy and the controller behind.',
  blank: 'A vented filler plate.',
  empty: 'Leave the U free.',
};
