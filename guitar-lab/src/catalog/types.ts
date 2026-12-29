/** Types du catalogue. Aucune logique d'éditeur ici : uniquement des données. */
export type P = [number, number];

export type FinishId =
  | 'matte' | 'satin' | 'gloss' | 'metallic' | 'chrome' | 'brushed' | 'pearl' | 'glitter';
export type WoodId =
  | 'maple' | 'flame' | 'alder' | 'ash' | 'mahogany' | 'rosewood' | 'ebony' | 'spruce' | 'cedar' | 'koa';
export type PatternId =
  | 'sunburst' | 'fade' | 'stripes' | 'checker' | 'dots' | 'waves' | 'marble' | 'camo' | 'splatter' | 'tortoise' | 'custom';

export interface PatternStyle {
  id: PatternId;
  color: string;
  scale: number;
  angle: number;
  opacity: number;
  /** Texture importée (motif « custom »). */
  assetId?: string;
}

/** Apparence complète d'un composant, indépendante de tous les autres. */
export interface PartStyle {
  color: string;
  wood: WoodId | null;
  /** Intensité de la teinte posée sur le bois (0 = bois naturel). */
  tint: number;
  finish: FinishId;
  pattern: PatternStyle | null;
  visible: boolean;
  locked: boolean;
}

export type Category = 'electric' | 'acoustic' | 'classical' | 'bass' | 'ukulele' | 'custom';

export interface PickupSpec {
  type: 'single' | 'humbucker' | 'soapbar' | 'split';
  y: number;
  angle?: number;
  poles?: 'visible' | 'hidden';
}

export interface BodySpec {
  kind: 'solid' | 'hollow';
  /** Contour en mm, origine sur la ligne du chevalet, y vers la tête. */
  outline: P[];
  /** Contour donné par sa moitié droite, complété par symétrie. */
  mirror?: boolean;
  thickness: number;
  /** Caisse creuse : épaisseur côté talon (thickness = côté cordier). */
  heelThickness?: number;
  edge: number;
  carve?: number;
  contour?: boolean;
  binding?: boolean;
  soundhole?: { y: number; r: number };
}

export interface InstrumentBuild {
  scale: number;
  strings: number;
  frets: number;
  body: BodySpec;
  neck: { nut: number; end: number; depth: number; join: number };
  board: { thickness: number; radius: number; inlay: 'dots' | 'blocks' | 'none'; markers: number[] };
  head: { shape: 'inline' | 'crown' | 'slotted'; angle: number; size: number };
  bridge: 'tremolo' | 'plate' | 'tom' | 'pin' | 'tie' | 'bass';
  bridgeSpacing: number;
  pickups: PickupSpec[];
  pickguard?: P[];
  knobs: P[];
  switch?: P;
  jack?: 'top' | 'side' | 'none';
  gauge: [number, number];
}

export interface InstrumentSpec {
  id: string;
  name: string;
  category: Category;
  shape: string;
  description: string;
  facts: [string, string][];
  /** Modèle paramétrique maison, ou fichier GLB dont les nœuds suivent la convention `guitar-*`. */
  source: { type: 'parametric'; build: InstrumentBuild } | { type: 'glb'; url?: string };
  defaults: Record<string, PartStyle>;
  thumb?: string;
}
