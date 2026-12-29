import type { PartStyle } from '../catalog/types';

export type Face = 'front' | 'back';
/** Visuel importé. Position en mm, dans le repère de la face telle qu'on la regarde. */
export interface Layer {
  id: string;
  name: string;
  assetId: string;
  face: Face;
  /** Masque : composants sur lesquels le visuel est visible. */
  parts: string[];
  x: number; y: number; w: number; h: number;
  rotation: number;
  opacity: number;
  flip: boolean;
  visible: boolean;
  locked: boolean;
}
export interface Background { kind: 'studio' | 'white' | 'black' | 'transparent' | 'color' | 'image'; color: string; assetId?: string }
/** Document complet : tout ce qui est annulable et sauvegardé. */
export interface Doc {
  modelId: string;
  name: string;
  parts: Record<string, PartStyle>;
  layers: Layer[];
  background: Background;
}
export interface Asset { id: string; name: string; dataUrl: string; w: number; h: number }
export interface Project { id: string; updated: number; thumb: string; doc: Doc; assets: Asset[] }
export interface ProjectMeta { id: string; name: string; modelId: string; updated: number; thumb: string }
export type Selection = { kind: 'part'; id: string } | { kind: 'layer'; id: string } | null;
