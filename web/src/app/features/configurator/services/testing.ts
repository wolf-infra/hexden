import { TestBed } from '@angular/core/testing';

import { FILE_SAVER, type FileSaver } from '../models/file-saver';
import { RACK_VIEWER, type RackViewer } from '../models/rack-viewer';
import { SCAD_RENDERER, type ScadRenderer, type ScadResult } from '../models/scad';
import { SHARE_LOCATION, type ShareLocation } from '../models/share-location';
import { PartsExportService } from './parts-export';
import { RackStore } from './rack-store';
import { RenderService } from './render';

/** Fakes for the browser adapters: they record what the services ask of them. */
export class FakeLocation implements ShareLocation {
  saved: string[] = [];
  constructor(private readonly query = '') {}
  search(): string {
    return this.query;
  }
  replace(search: string): string {
    this.saved.push(search);
    return `https://example.test/${search}`;
  }
}

export class FakeRenderer implements ScadRenderer {
  jobs: Record<string, unknown>[] = [];
  /** What the next jobs return; by default a 3-byte STL and a BOM line. */
  result: (params: Record<string, unknown>) => ScadResult = () => ({
    ok: true,
    stl: new Uint8Array([1, 2, 3]),
    bom: 'BOM 6U: 40 × M6×12',
    errors: [],
  });
  async run(params: Record<string, unknown>): Promise<ScadResult> {
    this.jobs.push(params);
    return this.result(params);
  }
}

export class FakeViewer implements RackViewer {
  framed = false;
  meshes: Record<string, Uint8Array | null | undefined> = {};
  hidden = new Set<string>();
  setMesh(group: string, stl: Uint8Array | null | undefined): void {
    this.meshes[group] = stl;
  }
  setVisible(group: string, on: boolean): void {
    if (on) this.hidden.delete(group);
    else this.hidden.add(group);
  }
  frameCamera(): void {
    this.framed = true;
  }
}

export class FakeSaver implements FileSaver {
  files: Record<string, Uint8Array> = {};
  zips: Record<string, Record<string, Uint8Array | string>> = {};
  save(name: string, data: Uint8Array): void {
    this.files[name] = data;
  }
  async saveZip(name: string, files: Record<string, Uint8Array | string>): Promise<void> {
    this.zips[name] = files;
  }
}

/** The page's services over fresh fakes. */
export function setup(query = '') {
  const fakes = {
    location: new FakeLocation(query),
    renderer: new FakeRenderer(),
    viewer: new FakeViewer(),
    saver: new FakeSaver(),
  };
  TestBed.configureTestingModule({
    providers: [
      RackStore,
      RenderService,
      PartsExportService,
      { provide: SHARE_LOCATION, useValue: fakes.location },
      { provide: SCAD_RENDERER, useValue: fakes.renderer },
      { provide: RACK_VIEWER, useValue: fakes.viewer },
      { provide: FILE_SAVER, useValue: fakes.saver },
    ],
  });
  return {
    ...fakes,
    store: TestBed.inject(RackStore),
    render: TestBed.inject(RenderService),
    exporter: TestBed.inject(PartsExportService),
  };
}
