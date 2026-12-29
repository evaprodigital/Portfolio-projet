/** Persistance locale (IndexedDB), avec repli en mémoire si le navigateur la refuse. */
import { createStore, del, get, keys, set, type UseStore } from 'idb-keyval';
import type { Asset, Doc, Project, ProjectMeta } from '../store/types';

const mem = new Map<string, unknown>();
let db: UseStore | null = null, ready: Promise<boolean> | null = null;
export const persistent = () => (ready ??= (async () => {
  try { db = createStore('guitar-lab', 'kv'); await set('probe', 1, db); return true; } catch { db = null; return false; }
})());
const read = async <T,>(k: string) => { await persistent(); return (db ? await get<T>(k, db) : (mem.get(k) as T)) ?? undefined; };
const write = async (k: string, v: unknown) => { await persistent(); db ? await set(k, v, db) : void mem.set(k, v); };
const remove = async (k: string) => { await persistent(); db ? await del(k, db) : void mem.delete(k); };
const list = async (prefix: string) => { await persistent(); return ((db ? await keys(db) : [...mem.keys()]) as string[]).filter((k) => String(k).startsWith(prefix)); };

export const saveProject = (p: Project) => write(`project:${p.id}`, p);
export const loadProject = (id: string) => read<Project>(`project:${id}`);
export const deleteProject = (id: string) => remove(`project:${id}`);
export async function listProjects(): Promise<ProjectMeta[]> {
  const all = await Promise.all((await list('project:')).map((k) => read<Project>(k)));
  return all.filter((p): p is Project => !!p).map((p) => ({ id: p.id, name: p.doc.name, modelId: p.doc.modelId, updated: p.updated, thumb: p.thumb })).sort((a, b) => b.updated - a.updated);
}
export interface Draft { doc: Doc; assets: Asset[]; projectId: string | null; savedDoc: Doc | null }
export const saveDraft = (d: Draft) => write('draft', d);
export const loadDraft = () => read<Draft>('draft');
export interface Prefs { favorites: string[]; palettes: { name: string; colors: string[] }[] }
export const savePrefs = (p: Prefs) => write('prefs', p);
export const loadPrefs = () => read<Prefs>('prefs');
export interface CustomModel { id: string; name: string; data: ArrayBuffer }
export const saveModel = (m: CustomModel) => write(`model:${m.id}`, m);
export const deleteModel = (id: string) => remove(`model:${id}`);
export const listModels = async () => (await Promise.all((await list('model:')).map((k) => read<CustomModel>(k)))).filter((m): m is CustomModel => !!m);
