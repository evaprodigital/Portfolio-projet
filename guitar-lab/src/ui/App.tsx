import { useEffect, useRef, useState } from 'react';
import { Download, Expand, FolderOpen, Guitar as GuitarIcon, Hand, Layers, Minus, Orbit, Plus, Redo2, RectangleHorizontal, RectangleVertical, Rotate3d, Save, Scan, Shrink, SlidersHorizontal, SplitSquareHorizontal, Undo2 } from 'lucide-react';
import { partLabel } from '../catalog/parts';
import { getBitmap } from '../services/assets';
import { Stage } from '../scene/Stage';
import { stage, type ViewId } from '../scene/stageApi';
import { useEditor } from '../store/editor';
import { useUi } from '../store/ui';
import type { Background } from '../store/types';
import { addImages, onKey, pickFromEvent, save } from './actions';
import { Projects } from './Dialogs';
import { Export } from './Export';
import { Ib } from './fields';
import { LayerPanel, ModelPanel } from './Panels';
import { Properties } from './Properties';

const VIEWS: { id: ViewId; label: string }[] = [{ id: 'hero', label: 'Trois quarts' }, { id: 'front', label: 'Face' }, { id: 'back', label: 'Dos' }, { id: 'side', label: 'Profil' }, { id: 'body', label: 'Corps' }, { id: 'head', label: 'Tête' }];
const FONDS: { id: Background['kind']; label: string }[] = [{ id: 'studio', label: 'Fond gris studio' }, { id: 'white', label: 'Fond blanc' }, { id: 'black', label: 'Fond noir' }, { id: 'transparent', label: 'Fond transparent' }];

export function App() {
  const { doc, past, future, savedDoc, projectId, undo, redo, update, compare, hover, selection } = useEditor();
  const ui = useUi(), root = useRef<HTMLDivElement>(null), [split, setSplit] = useState(0.5), [drop, setDrop] = useState(false), [gone, setGone] = useState(0);
  const dirty = doc !== savedDoc, b = doc.background;
  useEffect(() => { window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); }, []);
  useEffect(() => { const n = ui.toast?.n ?? 0, t = setTimeout(() => setGone(n), ui.toast?.error ? 6000 : 2800); return () => clearTimeout(t); }, [ui.toast]);
  useEffect(() => { const f = () => { if (!document.fullscreenElement) useUi.setState({ focus: false }); }; document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);
  const focus = async () => {
    if (ui.focus) { ui.set({ focus: false }); if (document.fullscreenElement) await document.exitFullscreen().catch(() => {}); }
    else { ui.set({ focus: true }); await root.current?.requestFullscreen?.().catch(() => {}); }
  };
  const bg = b.kind === 'image' && b.assetId ? { backgroundImage: `url(${getBitmap(b.assetId)?.src})`, backgroundSize: 'cover', backgroundPosition: 'center' } : b.kind === 'color' ? { background: b.color } : undefined;
  const tabs = [{ id: 'models' as const, label: 'Modèles', icon: <GuitarIcon size={20} /> }, { id: 'layers' as const, label: 'Calques', icon: <Layers size={20} /> }, { id: 'props' as const, label: 'Réglages', icon: <SlidersHorizontal size={20} /> }];

  return <div ref={root} className={`app ${ui.focus ? 'focus' : ''}`} data-tab={ui.tab}>
    <header className="top">
      <strong className="logo">Guitar Lab</strong>
      <input id="project-name" className="ghost name" aria-label="Nom de la création" value={doc.name} onChange={(e) => update((d) => ({ ...d, name: e.target.value }), 'docname')} />
      <span className="state" aria-live="polite">{!projectId ? 'Brouillon' : dirty ? 'Modifié' : 'Enregistré'}</span>
      <span className="gap" />
      <Ib label="Annuler (Ctrl+Z)" disabled={!past.length} onClick={undo}><Undo2 size={19} /></Ib>
      <Ib label="Rétablir (Ctrl+Y)" disabled={!future.length} onClick={redo}><Redo2 size={19} /></Ib>
      <Ib label="Comparer avant et après" aria-pressed={!!compare} onClick={() => useEditor.setState({ compare: compare ? null : 'factory' })}><SplitSquareHorizontal size={19} /></Ib>
      <button className="btn" onClick={() => ui.set({ dialog: 'projects' })}><FolderOpen size={17} /><span>Mes créations</span></button>
      <button className="btn" onClick={save}><Save size={17} /><span>Enregistrer</span></button>
      <button className="btn main" onClick={() => ui.set({ dialog: 'export' })}><Download size={17} /><span>Exporter</span></button>
    </header>

    <nav className="rail" aria-label="Panneaux">{tabs.map((t) => <button key={t.id} className={t.id} aria-pressed={ui.tab === t.id || (t.id === 'layers' && ui.tab === 'props' && matchMedia('(min-width: 1021px)').matches)} onClick={() => ui.set({ tab: t.id })}>{t.icon}{t.label}</button>)}</nav>
    <aside className="left">{ui.tab === 'models' ? <ModelPanel /> : <LayerPanel />}</aside>

    <main className={`stage bg-${b.kind} ${drop ? 'dropping' : ''}`} style={bg}
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDrop(true); const p = pickFromEvent(e); if ((p?.part ?? null) !== useEditor.getState().hover) useEditor.setState({ hover: p?.part ?? null }); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) { setDrop(false); useEditor.setState({ hover: null }); } }}
      onDrop={(e) => { e.preventDefault(); setDrop(false); useEditor.setState({ hover: null }); void addImages([...e.dataTransfer.files], pickFromEvent(e)); }}>
      <Stage split={split} />
      <div className="tip" aria-live="polite">{drop ? `Déposer sur : ${hover ? partLabel(hover) : 'le composant sélectionné'}` : hover ? partLabel(hover) : selection?.kind === 'part' ? partLabel(selection.id) : ''}</div>
      <div className="fonds" role="group" aria-label="Fond">{FONDS.map((f) => <button key={f.id} className={`f-${f.id}`} aria-label={f.label} title={f.label} aria-pressed={b.kind === f.id} onClick={() => update((d) => ({ ...d, background: { ...d.background, kind: f.id } }))} />)}</div>
      {compare && <Wipe split={split} setSplit={setSplit} />}
      <div className="views">
        <div role="group" aria-label="Vues">{VIEWS.map((v) => <button key={v.id} aria-pressed={ui.view === v.id} onClick={() => { ui.set({ view: v.id, spin: false }); stage.current?.view(v.id); }}>{v.label}</button>)}</div>
        <div role="group" aria-label="Navigation">
          <Ib label="Zoom arrière" onClick={() => stage.current?.zoom(1 / 1.35)}><Minus size={18} /></Ib><Ib label="Zoom avant" onClick={() => stage.current?.zoom(1.35)}><Plus size={18} /></Ib>
          <Ib label="Recadrer" onClick={() => { ui.set({ view: 'hero', spin: false }); stage.current?.view('hero'); }}><Scan size={18} /></Ib>
          <Ib label={ui.tool === 'pan' ? 'Passer en rotation' : 'Passer en déplacement'} aria-pressed={ui.tool === 'pan'} onClick={() => ui.set({ tool: ui.tool === 'pan' ? 'orbit' : 'pan' })}>{ui.tool === 'pan' ? <Hand size={18} /> : <Orbit size={18} />}</Ib>
          <Ib label="Rotation automatique à 360°" aria-pressed={ui.spin} onClick={() => ui.set({ spin: !ui.spin })}><Rotate3d size={18} /></Ib>
          <Ib label={ui.orientation === 'h' ? 'Mettre à la verticale' : 'Mettre à l’horizontale'} onClick={() => ui.set({ orientation: ui.orientation === 'h' ? 'v' : 'h' })}>{ui.orientation === 'h' ? <RectangleVertical size={18} /> : <RectangleHorizontal size={18} />}</Ib>
          <Ib label={ui.focus ? 'Quitter le plein écran' : 'Plein écran'} aria-pressed={ui.focus} onClick={focus}>{ui.focus ? <Shrink size={18} /> : <Expand size={18} />}</Ib>
        </div>
      </div>
      {ui.toast && ui.toast.n !== gone && <div key={ui.toast.n} className={`toast ${ui.toast.error ? 'err' : ''}`} role="status">{ui.toast.text}</div>}
    </main>
    <aside className="right"><Properties /></aside>
    {ui.dialog === 'projects' && <Projects />}{ui.dialog === 'export' && <Export />}
  </div>;
}

function Wipe({ split, setSplit }: { split: number; setSplit: (n: number) => void }) {
  const { compare, savedDoc, doc } = useEditor(), ref = useRef<HTMLDivElement>(null);
  const to = (x: number) => { const r = ref.current!.getBoundingClientRect(); setSplit(Math.min(0.97, Math.max(0.03, (x - r.left) / r.width))); };
  return <div ref={ref} className="wipe">
    <span className="lab l">{compare === 'saved' ? 'Dernière version enregistrée' : 'Modèle d’origine'}</span><span className="lab r">Votre création</span>
    <div className="bar" style={{ left: `${split * 100}%` }} role="slider" tabIndex={0} aria-label="Limite avant et après" aria-valuenow={Math.round(split * 100)} onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={(e) => { if (e.buttons) to(e.clientX); }} onKeyDown={(e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.stopPropagation(); setSplit(Math.min(0.97, Math.max(0.03, split + (e.key === 'ArrowLeft' ? -0.03 : 0.03)))); } }}><i /></div>
    <div className="ref" role="group" aria-label="Comparer avec"><button aria-pressed={compare === 'factory'} onClick={() => useEditor.setState({ compare: 'factory' })}>Modèle d’origine</button><button aria-pressed={compare === 'saved'} disabled={!savedDoc || savedDoc.modelId !== doc.modelId} title={savedDoc ? '' : 'Enregistrez d’abord la création'} onClick={() => useEditor.setState({ compare: 'saved' })}>Version enregistrée</button><button onClick={() => useEditor.setState({ compare: null })}>Fermer</button></div>
  </div>;
}
