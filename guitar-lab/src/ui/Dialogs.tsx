import { useEffect, useRef, useState } from 'react';
import { Copy, Pencil, Trash2, Upload, X } from 'lucide-react';
import { getSpec } from '../catalog';
import { duplicateProject, importProjectFile, openProject, removeProject, renameProject, saveCurrent } from '../services/projects';
import { listProjects, persistent } from '../services/storage';
import { useEditor } from '../store/editor';
import type { ProjectMeta } from '../store/types';
import { toast, useUi } from '../store/ui';
import { Ib } from './fields';

export function Dialog({ title, children, wide }: { title: string; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null), close = () => useUi.getState().set({ dialog: null });
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} className={wide ? 'wide' : ''} onClose={close} onClick={(e) => { if (e.target === ref.current) close(); }} aria-label={title}><header><h2>{title}</h2><Ib label="Fermer" onClick={close}><X size={19} /></Ib></header><div className="dbody">{children}</div></dialog>;
}
const fail = (e: unknown) => toast((e as Error).message || 'Action impossible.', true);

export function Projects() {
  const [list, setList] = useState<ProjectMeta[] | null>(null), [ok, setOk] = useState(true), [ask, setAsk] = useState<string | null>(null), [edit, setEdit] = useState<string | null>(null);
  const cur = useEditor((s) => s.projectId), dirty = useEditor((s) => s.doc !== s.savedDoc && (s.past.length > 0 || !!s.savedDoc)), file = useRef<HTMLInputElement>(null);
  const load = () => listProjects().then(setList, () => setList([])); useEffect(() => { void load(); void persistent().then(setOk); }, []);
  const close = () => useUi.getState().set({ dialog: null });
  return <Dialog title="Mes créations" wide>
    <div className="acts dacts"><button onClick={() => saveCurrent().then(load, fail)}>Enregistrer la création ouverte</button><button onClick={() => saveCurrent(true).then(load, fail)}><Copy size={15} /> Enregistrer une copie</button><button onClick={() => file.current?.click()}><Upload size={15} /> Ouvrir un fichier projet</button></div>
    <input ref={file} id="file-project" type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) importProjectFile(f).then(() => { close(); toast('Projet ouvert'); }, fail); }} />
    {!ok && <p className="note">Ce navigateur bloque le stockage local : les créations disparaîtront à la fermeture de la page. Exportez le fichier projet pour les garder.</p>}
    {list?.length === 0 && <p className="empty">Aucune création enregistrée pour l’instant. Enregistrez l’instrument ouvert pour le retrouver ici.</p>}
    <div className="projects">{list?.map((p) => <article key={p.id} data-project={p.name} className={p.id === cur ? 'on' : ''}>
      <button className="cover" aria-label={`Ouvrir ${p.name}`} onClick={() => { if (dirty && p.id !== cur && ask !== `open${p.id}`) { setAsk(`open${p.id}`); return; } openProject(p.id).then(() => { close(); toast(`« ${p.name} » ouvert`); }, fail); }}>{p.thumb && <img src={p.thumb} alt="" />}</button>
      {edit === p.id ? <input autoFocus aria-label="Nouveau nom" defaultValue={p.name} onBlur={(e) => { setEdit(null); renameProject(p.id, e.target.value).then(load, fail); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); e.stopPropagation(); }} /> : <b>{p.name}</b>}
      <span className="dim">{getSpec(p.modelId)?.name ?? 'Modèle retiré'}, {new Date(p.updated).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
      {ask === `open${p.id}` ? <div className="confirm"><span>Les modifications non enregistrées seront perdues.</span><button onClick={() => openProject(p.id).then(close, fail)}>Ouvrir quand même</button><button onClick={() => setAsk(null)}>Annuler</button></div>
        : ask === p.id ? <div className="confirm"><span>Supprimer définitivement ?</span><button className="danger" onClick={() => { setAsk(null); removeProject(p.id).then(load, fail); }}>Supprimer</button><button onClick={() => setAsk(null)}>Annuler</button></div>
          : <div className="tools"><Ib label="Renommer" onClick={() => setEdit(p.id)}><Pencil size={15} /></Ib><Ib label="Dupliquer" onClick={() => duplicateProject(p.id).then(load, fail)}><Copy size={15} /></Ib><Ib label="Supprimer" onClick={() => setAsk(p.id)}><Trash2 size={15} /></Ib></div>}
    </article>)}</div>
  </Dialog>;
}
