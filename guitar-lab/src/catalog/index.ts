import type { Category, InstrumentSpec } from './types';
import { BASSES, ELECTRICS } from './instruments/electric';
import { ACOUSTICS, CLASSICALS, UKULELES } from './instruments/acoustic';

/** Pour ajouter un instrument : créer sa fiche, puis l'ajouter à cette liste. L'éditeur n'a pas à changer. */
export const CATALOG: InstrumentSpec[] = [...ELECTRICS, ...ACOUSTICS, ...CLASSICALS, ...BASSES, ...UKULELES];

const thumbs = import.meta.glob('../assets/thumbs/*.webp', { eager: true, query: '?inline', import: 'default' }) as Record<string, string>;
for (const s of CATALOG) s.thumb = thumbs[`../assets/thumbs/${s.id}.webp`];

export const CATEGORIES: { id: Category; label: string }[] = [
  { id: 'electric', label: 'Électriques' },
  { id: 'acoustic', label: 'Acoustiques' },
  { id: 'classical', label: 'Classiques' },
  { id: 'bass', label: 'Basses' },
  { id: 'ukulele', label: 'Ukulélés' },
  { id: 'custom', label: 'Importés' },
];

/** Modèles GLB importés pendant la session ou relus depuis le stockage local. */
const customs = new Map<string, InstrumentSpec>();
export const registerCustom = (s: InstrumentSpec) => void customs.set(s.id, s);
export const unregisterCustom = (id: string) => void customs.delete(id);
export const customSpecs = () => [...customs.values()];
export const getSpec = (id: string): InstrumentSpec | undefined => customs.get(id) ?? CATALOG.find((s) => s.id === id);
