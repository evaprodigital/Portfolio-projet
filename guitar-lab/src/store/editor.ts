/** État de l'éditeur : document annulable, sélection, opérations. Ne connaît ni Three.js ni l'interface. */
import { create } from 'zustand';
import { getSpec } from '../catalog';
import { partLabel } from '../catalog/parts';
import type { PartStyle } from '../catalog/types';
import { uid } from '../services/assets';
import type { Asset, Doc, Face, Layer, Selection } from './types';

export function newDoc(modelId: string): Doc {
  const s = getSpec(modelId)!;
  return { modelId, name: `${s.name} personnalisée`, parts: structuredClone(s.defaults), layers: [], background: { kind: 'studio', color: '#d9d4cb' } };
}

interface State {
  doc: Doc;
  past: Doc[];
  future: Doc[];
  selection: Selection;
  projectId: string | null;
  /** Dernière version enregistrée, référence de « modifié » et du comparatif. */
  savedDoc: Doc | null;
  clipboard: PartStyle | null;
  hover: string | null;
  compare: null | 'factory' | 'saved';
  update: (fn: (d: Doc) => Doc, key?: string) => void;
  endGesture: () => void;
  undo: () => void;
  redo: () => void;
  open: (doc: Doc, projectId: string | null, saved: Doc | null) => void;
  setModel: (id: string) => void;
  select: (s: Selection) => void;
  setPart: (id: string, p: Partial<PartStyle>, key?: string) => void;
  resetPart: (id: string) => void;
  resetAll: () => void;
  copyPart: (id: string) => void;
  pastePart: (id: string) => void;
  addLayer: (a: Asset, part: string, face: Face, at: { x: number; y: number }, w: number, rotation?: number) => void;
  setLayer: (id: string, p: Partial<Layer>, key?: string) => void;
  removeLayer: (id: string) => void;
  duplicateLayer: (id: string) => void;
  moveLayer: (id: string, to: number) => void;
}

const LIMIT = 120;
let lastKey = '', lastTime = 0;

export const useEditor = create<State>((set, get) => {
  const keepSelection = (doc: Doc, s: Selection): Selection =>
    s && (s.kind === 'part' ? doc.parts[s.id] : doc.layers.some((l) => l.id === s.id)) ? s : null;
  return {
    doc: newDoc('solstice'), past: [], future: [], selection: { kind: 'part', id: 'body' }, projectId: null, savedDoc: null, clipboard: null, hover: null, compare: null,
    // Les modifications successives de même clé (glisser, curseur) ne forment qu'une étape d'historique.
    update: (fn, key = '') => set((s) => {
      const doc = fn(s.doc);
      if (doc === s.doc) return s;
      const now = Date.now(), merge = key !== '' && key === lastKey && (key.startsWith('g:') || now - lastTime < 900) && s.past.length > 0 && !s.future.length;
      lastKey = key; lastTime = now;
      return { doc, past: merge ? s.past : [...s.past.slice(-LIMIT + 1), s.doc], future: [], selection: keepSelection(doc, s.selection) };
    }),
    endGesture: () => { lastKey = ''; },
    undo: () => set((s) => { lastKey = ''; const doc = s.past.at(-1); return doc ? { doc, past: s.past.slice(0, -1), future: [s.doc, ...s.future], selection: keepSelection(doc, s.selection) } : s; }),
    redo: () => set((s) => { lastKey = ''; const [doc, ...future] = s.future; return doc ? { doc, past: [...s.past, s.doc], future, selection: keepSelection(doc, s.selection) } : s; }),
    open: (doc, projectId, savedDoc) => { lastKey = ''; set({ doc, projectId, savedDoc, past: [], future: [], compare: null, selection: { kind: 'part', id: doc.parts.top ? 'top' : 'body' in doc.parts ? 'body' : Object.keys(doc.parts)[0] } }); },
    setModel: (id) => {
      const cur = get().doc; if (id === cur.modelId) return;
      const d = newDoc(id), old = getSpec(cur.modelId);
      get().update(() => ({ ...d, name: old && cur.name !== `${old.name} personnalisée` ? cur.name : d.name, background: cur.background }));
      set({ selection: { kind: 'part', id: d.parts.top ? 'top' : 'body' in d.parts ? 'body' : Object.keys(d.parts)[0] }, compare: null });
    },
    select: (selection) => set({ selection }),
    setPart: (id, p, key) => get().update((d) => ({ ...d, parts: { ...d.parts, [id]: { ...d.parts[id], ...p } } }), key),
    resetPart: (id) => { const f = getSpec(get().doc.modelId)?.defaults[id]; if (f) get().update((d) => ({ ...d, parts: { ...d.parts, [id]: structuredClone(f) } })); },
    resetAll: () => get().update((d) => ({ ...d, parts: structuredClone(getSpec(d.modelId)!.defaults), layers: [] })),
    copyPart: (id) => set((s) => ({ clipboard: s.doc.parts[id] })),
    pastePart: (id) => { const c = get().clipboard; if (c) get().update((d) => ({ ...d, parts: { ...d.parts, [id]: { ...structuredClone(c), visible: true, locked: false } } })); },
    addLayer: (a, part, face, at, w, rotation = 0) => {
      const l: Layer = { id: uid(), name: a.name || partLabel(part), assetId: a.id, face, parts: [part], x: at.x, y: at.y, w, h: (w * a.h) / a.w, rotation, opacity: 1, flip: false, visible: true, locked: false };
      get().update((d) => ({ ...d, layers: [...d.layers, l] }));
      set({ selection: { kind: 'layer', id: l.id } });
    },
    setLayer: (id, p, key) => get().update((d) => ({ ...d, layers: d.layers.map((l) => (l.id === id ? { ...l, ...p } : l)) }), key),
    removeLayer: (id) => get().update((d) => ({ ...d, layers: d.layers.filter((l) => l.id !== id) })),
    duplicateLayer: (id) => {
      const nid = uid();
      get().update((d) => { const i = d.layers.findIndex((l) => l.id === id); if (i < 0) return d; const l = d.layers[i]; return { ...d, layers: [...d.layers.slice(0, i + 1), { ...l, id: nid, name: `${l.name} (copie)`, x: l.x + 12, y: l.y - 12, locked: false }, ...d.layers.slice(i + 1)] }; });
      set({ selection: { kind: 'layer', id: nid } });
    },
    moveLayer: (id, to) => get().update((d) => { const a = [...d.layers], i = a.findIndex((l) => l.id === id); const t = Math.max(0, Math.min(a.length - 1, to)); if (i < 0 || i === t) return d; const [l] = a.splice(i, 1); a.splice(t, 0, l); return { ...d, layers: a }; }),
  };
});
export const usedAssets = (d: Doc) => [...new Set([...d.layers.map((l) => l.assetId), ...Object.values(d.parts).map((p) => p.pattern?.assetId), d.background.assetId].filter((x): x is string => !!x))];
