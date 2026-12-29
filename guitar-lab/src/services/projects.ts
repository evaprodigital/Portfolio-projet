/** Opérations sur les projets : enregistrement, reprise, import/export de fichier, modèles GLB. */
import { getSpec, registerCustom } from '../catalog';
import type { Doc, Project } from '../store/types';
import { setBuilt } from '../models3d';
import { parseGlb } from '../models3d/glb';
import { stage } from '../scene/stageApi';
import { useEditor, usedAssets } from '../store/editor';
import { getAsset, registerAsset, uid } from './assets';
import * as db from './storage';

const assetsOf = (d: Doc) => usedAssets(d).map(getAsset).filter((a) => !!a);

function thumb(): string {
  const c = stage.current?.capture({ view: 'front', size: 560, background: 'transparent' });
  return c ? c.toDataURL('image/webp', 0.85) : '';
}
export async function saveCurrent(asCopy = false) {
  const s = useEditor.getState(), id = (!asCopy && s.projectId) || uid();
  const doc = asCopy ? { ...s.doc, name: `${s.doc.name} (copie)` } : s.doc;
  await db.saveProject({ id, updated: Date.now(), thumb: thumb(), doc, assets: assetsOf(doc) });
  useEditor.setState({ projectId: id, savedDoc: doc, doc });
  return id;
}
/** Vérifie et complète un document venu du stockage ou d'un fichier. */
function heal(doc: Doc): Doc {
  const spec = getSpec(doc?.modelId);
  if (!spec) throw new Error('Le modèle de cette création est introuvable. Réimportez son fichier GLB.');
  const parts = Object.fromEntries(Object.entries(spec.defaults).map(([k, v]) => [k, { ...v, ...doc.parts?.[k] }]));
  return { ...doc, name: String(doc.name ?? spec.name), parts, layers: (doc.layers ?? []).filter((l) => getAsset(l.assetId)), background: doc.background ?? { kind: 'studio', color: '#d9d4cb' } };
}
export async function openProject(id: string) {
  const p = await db.loadProject(id); if (!p) throw new Error('Création introuvable.');
  for (const a of p.assets) await registerAsset(a);
  const doc = heal(p.doc); useEditor.getState().open(doc, p.id, doc);
}
export async function duplicateProject(id: string) {
  const p = await db.loadProject(id); if (p) await db.saveProject({ ...p, id: uid(), updated: Date.now(), doc: { ...p.doc, name: `${p.doc.name} (copie)` } });
}
export async function renameProject(id: string, name: string) {
  const p = await db.loadProject(id); if (!p || !name.trim()) return;
  await db.saveProject({ ...p, doc: { ...p.doc, name: name.trim() } });
  const s = useEditor.getState(); if (s.projectId === id) useEditor.setState({ doc: { ...s.doc, name: name.trim() }, savedDoc: s.savedDoc && (s.savedDoc === s.doc ? { ...s.doc, name: name.trim() } : { ...s.savedDoc, name: name.trim() }) });
}
export async function removeProject(id: string) {
  await db.deleteProject(id); if (useEditor.getState().projectId === id) useEditor.setState({ projectId: null, savedDoc: null });
}
export function projectFile(): Blob {
  const { doc } = useEditor.getState();
  return new Blob([JSON.stringify({ format: 'guitar-lab', version: 1, doc, assets: assetsOf(doc) })], { type: 'application/json' });
}
export async function importProjectFile(f: File) {
  let p: Partial<Project> & { format?: string };
  try { p = JSON.parse(await f.text()); } catch { throw new Error('Ce fichier n’est pas une création Guitar Lab.'); }
  if (p.format !== 'guitar-lab' || !p.doc) throw new Error('Ce fichier n’est pas une création Guitar Lab.');
  for (const a of p.assets ?? []) await registerAsset(a);
  useEditor.getState().open(heal(p.doc), null, null);
}

export async function addModel(m: db.CustomModel) {
  const { built, defaults } = await parseGlb(m.data);
  setBuilt(m.id, built);
  registerCustom({ id: m.id, name: m.name, category: 'custom', shape: 'Modèle importé', description: `${Object.keys(built.parts).length} composants reconnus dans le fichier.`, facts: [['Composants', String(Object.keys(built.parts).length)], ['Format', 'GLB']], source: { type: 'glb' }, defaults });
}
export async function importModel(f: File) {
  const m = { id: `glb-${uid()}`, name: f.name.replace(/\.(glb|gltf)$/i, ''), data: await f.arrayBuffer() };
  try { await addModel(m); } catch { throw new Error('Fichier 3D illisible. Utilisez un GLB autonome, sans compression Draco.'); }
  await db.saveModel(m); return m.id;
}

/** Au démarrage : modèles importés, préférences, puis reprise du travail en cours. */
export async function boot() {
  for (const m of await db.listModels()) await addModel(m).catch(() => {});
  const prefs = await db.loadPrefs(), d = await db.loadDraft();
  if (d) try { for (const a of d.assets) await registerAsset(a); const doc = heal(d.doc); useEditor.getState().open(doc, d.projectId, d.savedDoc && JSON.stringify(d.savedDoc) === JSON.stringify(d.doc) ? doc : d.savedDoc); } catch { /* brouillon illisible : on repart du modèle par défaut */ }
  let t = 0;
  useEditor.subscribe((s, o) => {
    if (s.doc === o.doc && s.savedDoc === o.savedDoc) return;
    clearTimeout(t); t = window.setTimeout(() => { const e = useEditor.getState(); void db.saveDraft({ doc: e.doc, assets: assetsOf(e.doc) as never, projectId: e.projectId, savedDoc: e.savedDoc }).catch(() => {}); }, 500);
  });
  return prefs;
}
