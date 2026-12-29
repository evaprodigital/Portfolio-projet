/** Pont entre l'interface et la scène 3D, sans dépendance React. */
import type { Face } from '../store/types';

export type ViewId = 'front' | 'back' | 'side' | 'hero' | 'body' | 'head';
export interface Pick { part: string; face: Face; x: number; y: number }
export interface CaptureOptions { view: ViewId | 'current'; size: number; background: 'transparent' | { color: string } | { image: CanvasImageSource & { width: number; height: number } } | 'studio' }
export interface StageApi {
  view: (v: ViewId, animate?: boolean) => void;
  zoom: (factor: number) => void;
  pick: (clientX: number, clientY: number) => Pick | null;
  /** Position écran d'un point de l'instrument donné en mm. */
  project: (x: number, y: number, z: number) => { x: number; y: number };
  capture: (o: CaptureOptions) => HTMLCanvasElement;
  exportGlb: () => Promise<ArrayBuffer>;
}
export const stage: { current: StageApi | null } = { current: null };
