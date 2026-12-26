// The device catalogue. The devices, their categories and sizes come from device() in
// rack-lib.scad: scripts/catalogue.js writes devices.json on every start, build and test, so a
// device added to the model shows up here by itself. The names and notes the picker shows are
// below; a device without one shows the models from its comment in the model.
import devices from './devices.json';

export type Vec3 = [number, number, number];
/** [w, d, h], or [w, d, h, units, gap]: equal units side by side, w includes the gaps. */
export type Dims = Vec3 | [number, number, number, number, number];
export interface Item {
  k: string;
  name: string;
  short: string;
  note: string;
  cat: string;
  dims?: Dims;
}
export interface Category {
  id: string;
  title: string;
  items: Item[];
}
export const U = 44.45;

// [name, short, note]
const LABELS: Record<string, [string, string, string]> = {
  'hp-mini': [
    'HP EliteDesk / ProDesk Mini',
    'HP Mini',
    '400/600/800 G2 to G9 Mini. Open bezel, light bar, name tag.',
  ],
  'lenovo-tiny': [
    'Lenovo ThinkCentre Tiny',
    'Lenovo Tiny',
    'M7x0q / M9x0q, M70q to M90q, M75q. Open bezel, light bar, name tag.',
  ],
  'dell-micro': [
    'Dell OptiPlex Micro',
    'Dell Micro',
    '3000 / 5000 / 7000 Micro. On rails, 2U plate.',
  ],
  nuc: ['Intel / ASUS NUC, tall', 'NUC tall', 'NUC 8 to 14 Pro tall chassis, on a shelf.'],
  'nuc-slim': ['Intel / ASUS NUC, slim', 'NUC slim', 'NUC 8 to 14 Pro slim chassis, on a shelf.'],
  'beelink-ser': ['Beelink SER5 / SER6', 'Beelink SER', 'On a shelf.'],
  'beelink-eq': ['Beelink EQ12', 'Beelink EQ12', 'EQ12 / EQ12 Pro, on a shelf.'],
  'minisforum-um': ['Minisforum UM790 Pro', 'Minisforum UM', 'UM790 Pro / UM780 XTX, on a shelf.'],
  'gmktec-g3': ['GMKtec NucBox G3', 'GMKtec G3', 'G3 / G3 Plus, on a shelf.'],
  pi: ['Raspberry Pi 5 / 4 (case)', 'Raspberry Pi', 'One Pi in the official case, on a shelf.'],
  'pi-x2': [
    'Two Raspberry Pis (case)',
    '2 × Pi',
    'Network end out, a divider between, room for the USB-C plugs.',
  ],
  zimaboard: ['ZimaBoard 832 / 432', 'ZimaBoard', 'Ports to the front, on a shelf.'],
  opi5: ['Orange Pi 5 (bare board)', 'Orange Pi 5', 'Board with a heatsink and feet, on a shelf.'],
  sg108e: [
    'TP-Link TL-SG108E / SG108',
    'TL-SG108E',
    '8 ports to the front, a power brick behind it.',
  ],
  sg105: ['TP-Link TL-SG105 / SG105E', 'TL-SG105', '5 ports to the front.'],
  gs308: ['Netgear GS308 / GS308E / GS108E', 'GS308', '8 ports to the front.'],
  gs305: ['Netgear GS305 / GS305E', 'GS305', '5 ports to the front.'],
  'flex-mini': ['UniFi Switch Flex Mini', 'Flex Mini', 'USW-Flex-Mini, 5 ports.'],
  'lite8-poe': ['UniFi Switch Lite 8 PoE', 'Lite 8 PoE', 'USW-Lite-8-PoE, ports on the long side.'],
  hex: ['MikroTik hEX / hEX S', 'hEX', 'RB750Gr3 / RB760iGS router.'],
  crs305: ['MikroTik CRS305', 'CRS305', 'CRS305-1G-4S+IN, 4 × SFP+.'],
  'beryl-ax': ['GL.iNet Beryl AX', 'Beryl AX', 'GL-MT3000 travel router.'],
  'hdd-35': ['3.5" drive', '3.5" HDD', 'Lying flat, on a USB / SATA dock board.'],
  'ssd-25-x2': ['Two 2.5" drives', '2 × 2.5"', 'Up to 15 mm thick, side by side.'],
};
/** Fronts without a device (they take no dims). */
const PANEL_ITEMS: [k: string, name: string, short: string, note: string][] = [
  [
    'keystone',
    'Keystone patch panel',
    'Keystone panel',
    'Keystone jacks (4, 6 or 8), a brick caddy and the controller behind.',
  ],
  [
    'brush',
    'Brush panel',
    'Brush panel',
    'Cables pass through printed fingers that close round them.',
  ],
  [
    'fan',
    'Fan panel',
    'Fan panel',
    'Two 80 mm fans (2U), or one 92 / 120 mm fan (3U), behind guards.',
  ],
  [
    'open-shelf',
    'Open shelf',
    'Open shelf',
    'A lipped, vented tray behind an open frame: for anything.',
  ],
  ['drawer', 'Drawer', 'Drawer', 'A box that slides on the rails, 1 to 3U.'],
  ['blank', 'Blank (vented)', 'Blank', 'A vented filler plate.'],
  ['empty', 'Empty U', 'Empty', 'Leave the U free.'],
];
export const MINI_PCS = 'mini-pcs';
export const NETWORK = 'switches-and-routers';

export const CATALOGUE: Category[] = [
  ...devices.map((c) => ({
    id: c.id,
    title: c.title,
    items: c.items.map((d): Item => {
      const [name, short, note] = LABELS[d.k] ?? [d.models || d.k, d.k, ''];
      return { k: d.k, name, short, note, cat: c.id, dims: d.dims as Dims };
    }),
  })),
  {
    id: 'patch',
    title: 'Panels',
    items: PANEL_ITEMS.map(([k, name, short, note]) => ({ k, name, short, note, cat: 'patch' })),
  },
  {
    id: 'custom',
    title: 'Custom',
    items: [
      {
        k: 'custom',
        name: 'Custom size',
        short: 'Custom',
        note: 'Any box: set its width, depth and height under Faceplates.',
        cat: 'custom',
      },
    ],
  },
];
export const ITEMS: Record<string, Item> = Object.fromEntries(
  CATALOGUE.flatMap((c) => c.items.map((it) => [it.k, it])),
);
const byKey = <T>(f: (it: Item) => T): Record<string, T> =>
  Object.fromEntries(Object.values(ITEMS).map((it) => [it.k, f(it)]));
export const DEVICES = byKey((it) => it.name);
export const SHORT = byKey((it) => it.short);
export const NOTE = byKey((it) => it.note);
export const DEV: Record<string, Dims> = Object.fromEntries(
  Object.values(ITEMS)
    .filter((it) => it.dims)
    .map((it) => [it.k, it.dims!]),
);
/** Mini PCs blow out the back and have a power brick. */
export const REAR_EXHAUST = Object.keys(ITEMS).filter((k) => ITEMS[k].cat === MINI_PCS);
export const isNet = (k: string) => ITEMS[k]?.cat === NETWORK;
export const PANELS = PANEL_ITEMS.map(([k]) => k);
export const CATEGORIES: [id: string, title: string, keys: string[]][] = CATALOGUE.map((c) => [
  c.id,
  c.title,
  c.items.map((it) => it.k),
]);
