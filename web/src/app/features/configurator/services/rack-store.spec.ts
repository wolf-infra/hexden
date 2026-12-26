import { linkSearch } from '../models/share-link';
import site from '../models/site-links.json';
import { setup } from './testing';

describe('RackStore', () => {
  it('opens the link in the address', () => {
    const { store } = setup(`?c=${encodeURIComponent(site.customLink)}`);
    expect(store.state().logo_text).toBe('Café ✓ é');
    expect(store.canUndo()).toBe(false);
  });

  it('saves the link, records undo and asks for a render on every change', () => {
    const { store, location } = setup();
    store.setOption('rack_u', 8);
    expect(store.state().rows.length).toBe(8); // padded with empty U
    expect(location.saved.at(-1)).toBe(linkSearch(store.state()));
    expect(store.revision()).toBe(1);
    store.undo();
    expect(store.state().rack_u).toBe(6);
    expect(store.canRedo()).toBe(true);
    store.redo();
    expect(store.state().rack_u).toBe(8);
  });

  it('repaints colours without an undo step or a render', () => {
    const { store } = setup();
    store.setColor('frame', '#000000');
    expect(store.state().colors.frame).toBe('#000000');
    expect(store.canUndo()).toBe(false);
    expect(store.revision()).toBe(0);
  });

  it('adds a device to the selected empty U, else the first empty one', () => {
    const { store } = setup();
    store.setOption('rack_u', 8);
    store.select(7);
    store.addDevice('lenovo-tiny');
    expect(store.state().rows[7][0]).toEqual(['lenovo-tiny', '']);
    expect(store.selected()).toBe(7);
    expect(store.toast()?.msg).toBe('Added Lenovo Tiny at U8');
    store.select(0); // a full U: the device goes to the first empty one
    store.addDevice('pi');
    expect(store.state().rows[6][0]).toEqual(['pi', '']);
  });

  it('moves a whole U on drop and selects it', () => {
    const { store } = setup();
    const [a, b] = [store.state().rows[4], store.state().rows[0]];
    store.drop({ kind: 'row', i: 4 }, 0, 0);
    expect(store.state().rows[0]).toEqual(a);
    expect(store.state().rows[4]).toEqual(b);
    expect(store.selected()).toBe(0);
    expect(store.toast()?.msg).toBe('Moved TL-SG108E from U5 to U1');
  });

  it('selects the U under a click on the 3D rack, deselects on a miss', () => {
    const { store } = setup();
    store.pickAt(44.45 * 2.5);
    expect(store.selected()).toBe(2);
    expect(store.band()).toEqual([2, 1]);
    store.pickAt(null);
    expect(store.selected()).toBeNull();
  });

  it('applies an issue fix', () => {
    const { store } = setup();
    store.update((s) => {
      s.rows[0][2] = ['solid'];
    });
    const x = store.issues().find((y) => y.fix)!;
    store.fix(x);
    expect(store.issues()).toEqual([]);
    expect(store.toast()?.msg).toBe('Fixed');
  });
});
