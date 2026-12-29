import { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Box, Eye, EyeOff, GripVertical, ImagePlus, Lock, LockOpen, Upload } from 'lucide-react';
import { CATALOG, CATEGORIES, customSpecs, getSpec, unregisterCustom } from '../catalog';
import { PART_GROUPS, partGroup, partLabel, sortParts } from '../catalog/parts';
import type { Category } from '../catalog/types';
import { ACCEPT, getAsset } from '../services/assets';
import { importModel } from '../services/projects';
import { deleteModel } from '../services/storage';
import { useEditor } from '../store/editor';
import { toast, useUi } from '../store/ui';
import { addImages } from './actions';
import { partSwatch } from './swatch';
import { Ib } from './fields';

export function ModelPanel() {
  const modelId = useEditor((s) => s.doc.modelId), setModel = useEditor((s) => s.setModel);
  const [cat, setCat] = useState<Category | 'all'>('all'), [, refresh] = useState(0), file = useRef<HTMLInputElement>(null);
  const all = [...CATALOG, ...customSpecs()], list = all.filter((s) => cat === 'all' || s.category === cat), cur = getSpec(modelId)!;
  return <div className="panel">
    <div className="fiche"><h2>{cur.name}</h2><p>{cur.shape}</p><p className="dim">{cur.description}</p>
      <dl>{cur.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}<div><dt>Vues</dt><dd>Toutes, 360°</dd></div></dl></div>
    <div className="chips" role="group" aria-label="Catégories">{[{ id: 'all' as const, label: 'Tous' }, ...CATEGORIES.filter((c) => all.some((s) => s.category === c.id))].map((c) => <button key={c.id} aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{c.label}</button>)}</div>
    <div className="models">{list.map((s) => (
      <button key={s.id} className="model" aria-pressed={s.id === modelId} onClick={() => setModel(s.id)}>
        {s.thumb ? <img src={s.thumb} alt="" /> : <span className="ph"><Box size={30} /></span>}<b>{s.name}</b><span>{s.shape}</span>
      </button>))}</div>
    <button className="btn wide" onClick={() => file.current?.click()}><Upload size={17} /> Importer un modèle GLB</button>
    <p className="dim">Les objets nommés guitar-body, guitar-neck, guitar-pickguard… deviennent des composants personnalisables.</p>
    {cur.category === 'custom' && <button className="link" onClick={() => { setModel('solstice'); unregisterCustom(cur.id); void deleteModel(cur.id); refresh((n) => n + 1); toast('Modèle retiré de la bibliothèque'); }}>Retirer « {cur.name} » de la bibliothèque</button>}
    <input ref={file} id="file-glb" type="file" accept=".glb,model/gltf-binary" hidden onChange={async (e) => {
      const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
      try { const id = await importModel(f); setModel(id); refresh((n) => n + 1); toast('Modèle 3D importé'); } catch (x) { toast((x as Error).message, true); }
    }} />
  </div>;
}

export function LayerPanel() {
  const { doc, selection, select, setLayer, setPart, moveLayer } = useEditor(), ui = useUi();
  const file = useRef<HTMLInputElement>(null), [drag, setDrag] = useState<string | null>(null), [over, setOver] = useState<string | null>(null);
  const pick = (f: () => void) => { f(); if (matchMedia('(max-width: 1020px)').matches) ui.set({ tab: 'props' }); };
  const n = doc.layers.length;
  return <div className="panel">
    <div className="row"><h2>Visuels</h2></div>
    <button className="drop" onClick={() => file.current?.click()}><ImagePlus size={22} /><b>Importer une image</b><span>PNG, JPG ou SVG. Vous pouvez aussi la déposer directement sur l’instrument.</span></button>
    <input ref={file} id="file-image" type="file" accept={ACCEPT} multiple hidden onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; void addImages(f); }} />
    {n > 0 && <ul className="list">{[...doc.layers].reverse().map((l, r) => { const i = n - 1 - r, sel = selection?.kind === 'layer' && selection.id === l.id; return (
      <li key={l.id} data-layer={l.name} className={`${sel ? 'on' : ''} ${over === l.id && drag !== l.id ? 'over' : ''}`} draggable onDragStart={(e) => { setDrag(l.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', l.id); }} onDragOver={(e) => { if (drag) { e.preventDefault(); setOver(l.id); } }} onDragEnd={() => { setDrag(null); setOver(null); }} onDrop={(e) => { e.preventDefault(); if (drag) moveLayer(drag, i); setDrag(null); setOver(null); }}>
        <GripVertical className="grip" size={15} />
        <button className="thumb" aria-label={`Sélectionner ${l.name}`} style={{ backgroundImage: `url(${getAsset(l.assetId)?.dataUrl})` }} onClick={() => pick(() => select({ kind: 'layer', id: l.id }))} />
        <input className="ghost" aria-label="Nom du calque" value={l.name} onFocus={() => select({ kind: 'layer', id: l.id })} onChange={(e) => setLayer(l.id, { name: e.target.value }, `name-${l.id}`)} />
        <Ib label="Monter" disabled={i === n - 1} onClick={() => moveLayer(l.id, i + 1)}><ArrowUp size={15} /></Ib>
        <Ib label="Descendre" disabled={i === 0} onClick={() => moveLayer(l.id, i - 1)}><ArrowDown size={15} /></Ib>
        <Ib label={l.visible ? 'Masquer' : 'Afficher'} onClick={() => setLayer(l.id, { visible: !l.visible })}>{l.visible ? <Eye size={16} /> : <EyeOff size={16} />}</Ib>
        <Ib label={l.locked ? 'Déverrouiller' : 'Verrouiller'} onClick={() => setLayer(l.id, { locked: !l.locked })}>{l.locked ? <Lock size={15} /> : <LockOpen size={15} />}</Ib>
      </li>); })}</ul>}
    {PART_GROUPS.map((g) => { const ids = sortParts(Object.keys(doc.parts)).filter((id) => partGroup(id) === g); return ids.length > 0 && <div key={g}><h3 className="group">{g}</h3><ul className="list">{ids.map((id) => { const s = doc.parts[id], sel = selection?.kind === 'part' && selection.id === id; return (
      <li key={id} data-part={id} className={sel ? 'on' : ''} onPointerEnter={() => useEditor.setState({ hover: id })} onPointerLeave={() => useEditor.setState({ hover: null })}>
        <button className="part" aria-pressed={sel} onClick={() => pick(() => select({ kind: 'part', id }))}><i style={partSwatch(s)} />{partLabel(id)}</button>
        <Ib label={s.visible ? `Masquer : ${partLabel(id)}` : `Afficher : ${partLabel(id)}`} onClick={() => setPart(id, { visible: !s.visible })}>{s.visible ? <Eye size={16} /> : <EyeOff size={16} />}</Ib>
        <Ib label={s.locked ? `Déverrouiller : ${partLabel(id)}` : `Verrouiller : ${partLabel(id)}`} onClick={() => setPart(id, { locked: !s.locked })}>{s.locked ? <Lock size={15} /> : <LockOpen size={15} />}</Ib>
      </li>); })}</ul></div>; })}
  </div>;
}
