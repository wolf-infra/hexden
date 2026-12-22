import { TestBed } from '@angular/core/testing';

import { GROUPS } from '../models/scad';
import { setup } from './testing';

describe('RenderService', () => {
  it('renders each shown group into the view and reports the hardware', async () => {
    const { render, renderer, viewer } = setup();
    await render.render();
    expect(renderer.jobs.map((p) => p['part'])).toEqual(GROUPS.map(([g]) => `preview-${g}`));
    expect(Object.keys(viewer.meshes)).toEqual(GROUPS.map(([g]) => g));
    expect(viewer.framed).toBe(true);
    expect(render.bom()).toBe('40 × M6×12');
    expect(render.status()).toEqual({ text: 'Ready to print', cls: '' });
    expect(render.blocked()).toBe(false);
  });

  it('skips groups that did not change and groups that are hidden', async () => {
    const { render, renderer, viewer } = setup();
    await render.render();
    renderer.jobs = [];
    await render.render();
    expect(renderer.jobs).toEqual([]);
    render.setShown('devices', false);
    render.setFast(true);
    await render.render();
    expect(viewer.hidden.has('devices')).toBe(true);
    expect(renderer.jobs.map((p) => p['part'])).not.toContain('preview-devices');
    expect(render.status().text).toBe('Fast preview');
  });

  it('blocks downloads when OpenSCAD reports an error', async () => {
    const { render, renderer } = setup();
    renderer.result = () => ({ ok: false, errors: ['PC too wide'] });
    await render.render();
    expect(render.modelErrors()).toEqual(['PC too wide']);
    expect(render.blocked()).toBe(true);
    expect(render.status().cls).toBe('bad');
  });

  it("doesn't ask OpenSCAD about a configuration that won't print", async () => {
    const { store, render, renderer } = setup();
    store.setOption('rack_u', 4); // 6U of devices in a 4U rack
    await render.render();
    expect(renderer.jobs).toEqual([]);
    expect(render.blocked()).toBe(true);
  });

  it('renders 400 ms after a change', async () => {
    vi.useFakeTimers();
    try {
      const { store, renderer } = setup();
      store.setOption('logo_text', 'LAB');
      TestBed.tick(); // runs the effect that schedules the render
      await vi.advanceTimersByTimeAsync(399);
      expect(renderer.jobs).toEqual([]);
      await vi.advanceTimersByTimeAsync(1);
      expect(renderer.jobs[0]['logo_text']).toBe('LAB');
    } finally {
      vi.useRealTimers();
    }
  });
});
