import { create } from 'zustand';
import { savePrefs, type Prefs } from '../services/storage';
import type { ViewId } from '../scene/stageApi';

/** Préférences d'affichage : hors historique, hors projet. */
interface Ui extends Prefs {
  orientation: 'h' | 'v'; tool: 'orbit' | 'pan'; spin: boolean; view: ViewId; focus: boolean;
  tab: 'models' | 'layers' | 'props'; dialog: null | 'projects' | 'export'; toast: { text: string; n: number; error?: boolean } | null;
  set: (p: Partial<Ui>) => void;
  toggleFavorite: (c: string) => void;
  setPalettes: (p: Prefs['palettes']) => void;
}
export const useUi = create<Ui>((set, get) => ({
  orientation: 'h', tool: 'orbit', spin: false, view: 'hero', focus: false, tab: 'layers', dialog: null, toast: null, favorites: [], palettes: [],
  set: (p) => set(p),
  toggleFavorite: (c) => { const f = get().favorites, favorites = f.includes(c) ? f.filter((x) => x !== c) : [...f, c]; set({ favorites }); void savePrefs({ favorites, palettes: get().palettes }); },
  setPalettes: (palettes) => { set({ palettes }); void savePrefs({ favorites: get().favorites, palettes }); },
}));
export const toast = (text: string, error = false) => useUi.setState((s) => ({ toast: { text, error, n: (s.toast?.n ?? 0) + 1 } }));
