import { InjectionToken } from '@angular/core';

/** The 3D view, as the render pipeline drives it: one mesh per group of parts. */
export interface RackViewer {
  /** False until the camera has been fitted to a mesh. */
  readonly framed: boolean;
  setMesh(group: string, stl: Uint8Array | null | undefined): void;
  setVisible(group: string, on: boolean): void;
  frameCamera(): void;
}
export const RACK_VIEWER = new InjectionToken<RackViewer>('RACK_VIEWER');
