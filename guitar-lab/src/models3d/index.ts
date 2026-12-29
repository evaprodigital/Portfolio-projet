import { getSpec } from '../catalog';
import { buildParametric, type BuiltInstrument } from './build';

/** Cache des instruments construits. Une seule porte d'entrée pour l'éditeur, quelle que soit la source. */
const cache = new Map<string, BuiltInstrument>();
export const setBuilt = (id: string, b: BuiltInstrument) => void cache.set(id, b);
export function getInstrument(id: string): BuiltInstrument {
  let b = cache.get(id);
  if (!b) {
    const s = getSpec(id);
    if (s?.source.type !== 'parametric') throw new Error(`Modèle indisponible : ${id}`);
    b = buildParametric(s.source.build);
    cache.set(id, b);
  }
  return b;
}
