/** Actions partagées entre boutons, raccourcis et glisser-déposer. */
import { partLabel } from '../catalog/parts';
import { getInstrument } from '../models3d';
import { stage, type Pick } from '../scene/stageApi';
import { importImage } from '../services/assets';
import { saveCurrent } from '../services/projects';
import { useEditor } from '../store/editor';
import { toast, useUi } from '../store/ui';

const FACES = ['top', 'body'];
/** Importe des images : à l'endroit visé sur l'instrument, sinon au centre du composant actif. */
export async function addImages(files: File[], at?: Pick | null) {
  for (const f of files) {
    try {
      const a = await importImage(f), s = useEditor.getState(), sel = s.selection;
      const cur = sel?.kind === 'layer' ? s.doc.layers.find((l) => l.id === sel.id) : null;
      const fallback = FACES.find((p) => s.doc.parts[p]) ?? Object.keys(s.doc.parts)[0];
      const part = at?.part ?? cur?.parts[0] ?? (sel?.kind === 'part' ? sel.id : fallback), face = at?.face ?? cur?.face ?? 'front';
      const b = getInstrument(s.doc.modelId).parts[part].box, w = b.max.x - b.min.x, h = b.max.y - b.min.y, mid = (b.min.x + b.max.x) / 2;
      // À l'horizontale, l'image arrive droite à l'écran plutôt que couchée le long du manche.
      const turned = useUi.getState().orientation === 'h', rotation = turned ? (face === 'front' ? -90 : 90) : 0;
      const k = Math.min((w * 0.6) / (turned ? a.h : a.w), (h * 0.6) / (turned ? a.w : a.h));
      s.addLayer(a, part, face, at ?? { x: face === 'back' ? -mid : mid, y: (b.min.y + b.max.y) / 2 }, a.w * k, rotation);
      toast(`« ${a.name} » posé sur : ${partLabel(part)}`);
    } catch (e) { toast((e as Error).message, true); }
  }
}
export async function save() {
  try { await saveCurrent(); toast('Création enregistrée'); } catch { toast('Enregistrement impossible. Exportez le projet en fichier pour le conserver.', true); }
}
export const pickFromEvent = (e: { clientX: number; clientY: number }) => stage.current?.pick(e.clientX, e.clientY) ?? null;

export function onKey(e: KeyboardEvent) {
  const t = e.target as HTMLElement, typing = /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && (t as HTMLInputElement).type !== 'range';
  const s = useEditor.getState(), mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (mod && k === 's') { e.preventDefault(); void save(); return; }
  if (typing) return;
  if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? s.redo() : s.undo(); return; }
  if (mod && k === 'y') { e.preventDefault(); s.redo(); return; }
  const l = s.selection?.kind === 'layer' ? s.doc.layers.find((x) => x.id === s.selection!.id) : undefined;
  if (e.key === 'Escape') { s.select(null); return; }
  if (!l) return;
  if (mod && k === 'd') { e.preventDefault(); s.duplicateLayer(l.id); return; }
  if (l.locked || mod || (t as HTMLInputElement).type === 'range' || t.getAttribute('role') === 'slider') return;
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); s.removeLayer(l.id); return; }
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  if (d) { e.preventDefault(); const q = e.shiftKey ? 10 : 1; s.setLayer(l.id, { x: l.x + d[0] * q, y: l.y + d[1] * q }, `nudge-${l.id}`); }
}
