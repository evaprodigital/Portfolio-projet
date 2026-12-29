/** Nomenclature des composants : identifiant → libellé et groupe. */
export const PART_GROUPS = ['Caisse', 'Manche', 'Micros et réglages', 'Accastillage'] as const;

export const PARTS: Record<string, { label: string; group: (typeof PART_GROUPS)[number] }> = {
  body: { label: 'Corps', group: 'Caisse' },
  top: { label: 'Table', group: 'Caisse' },
  binding: { label: 'Filets', group: 'Caisse' },
  rosette: { label: 'Rosace', group: 'Caisse' },
  pickguard: { label: 'Pickguard', group: 'Caisse' },
  neck: { label: 'Manche', group: 'Manche' },
  headstock: { label: 'Tête', group: 'Manche' },
  fretboard: { label: 'Touche', group: 'Manche' },
  frets: { label: 'Frettes', group: 'Manche' },
  inlays: { label: 'Incrustations', group: 'Manche' },
  nut: { label: 'Sillets', group: 'Manche' },
  pickups: { label: 'Micros', group: 'Micros et réglages' },
  'pickup-rings': { label: 'Cadres de micros', group: 'Micros et réglages' },
  poles: { label: 'Plots des micros', group: 'Micros et réglages' },
  knobs: { label: 'Boutons de réglage', group: 'Micros et réglages' },
  bridge: { label: 'Chevalet', group: 'Accastillage' },
  pins: { label: 'Chevilles', group: 'Accastillage' },
  tuners: { label: 'Mécaniques', group: 'Accastillage' },
  'tuner-buttons': { label: 'Têtes de mécaniques', group: 'Accastillage' },
  strings: { label: 'Cordes', group: 'Accastillage' },
  hardware: { label: 'Pièces métalliques', group: 'Accastillage' },
};

const ORDER = Object.keys(PARTS);
/** Ordre d'affichage stable, quel que soit l'ordre de construction du modèle. */
export const sortParts = (ids: string[]) => [...ids].sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99));
export const partLabel = (id: string) => PARTS[id]?.label ?? id.replace(/[-_]+/g, ' ');
export const partGroup = (id: string) => PARTS[id]?.group ?? 'Accastillage';
/** Nom du nœud 3D, conservé à l'export GLB et reconnu à l'import. */
export const nodeName = (id: string) => `guitar-${id}`;
