import { partFile } from '../models/parts';
import { setup } from './testing';

describe('PartsExportService', () => {
  it('saves one part as an STL, rendered in full detail', async () => {
    const { store, exporter, renderer, saver } = setup();
    const p = store.parts()[0];
    const done = exporter.downloadPart(p);
    expect(exporter.busy().has(p.name)).toBe(true);
    await done;
    expect(exporter.busy().size).toBe(0);
    expect(renderer.jobs[0]).toMatchObject({ part: 'fit-test', detail: true });
    expect(Object.keys(saver.files)).toEqual([
      'fit-test-print-first-nuts-m6-holes-splice-inserts-cap.stl',
    ]);
  });

  it('zips every part by filament, with the configuration and a README', async () => {
    const { store, exporter, saver } = setup();
    await exporter.downloadZip();
    const files = saver.zips['rack-parts.zip'];
    const parts = store.parts();
    expect(Object.keys(files)).toEqual([
      ...parts.map((p, i) => partFile(p, i)),
      'config.json',
      'README.txt',
    ]);
    expect(Object.keys(files)[0]).toMatch(/^any\/01-fit-test.*-x1\.stl$/);
    expect(JSON.parse(files['config.json'] as string)).toEqual(store.state());
    expect(exporter.zipLabel()).toBeNull();
  });

  it('lists the parts that failed in FAILED.txt', async () => {
    const { exporter, renderer, saver, render } = setup();
    renderer.result = (p) =>
      p['part'] === 'cap' ? { ok: false, errors: ['boom'] } : { ok: true, stl: new Uint8Array(1) };
    await exporter.downloadZip();
    const files = saver.zips['rack-parts.zip'];
    expect(files['FAILED.txt']).toContain('Corner screw cap (top frame): boom');
    expect(render.modelErrors()).toEqual(['Corner screw cap (top frame): boom']);
  });

  it('stops on a second click', async () => {
    const { exporter, saver, render } = setup();
    const run = exporter.downloadZip();
    const stop = exporter.downloadZip();
    expect(exporter.zipLabel()).toBe('Stopping…');
    await Promise.all([run, stop]);
    expect(saver.zips).toEqual({});
    expect(render.status().text).toBe('Download stopped');
  });
});
