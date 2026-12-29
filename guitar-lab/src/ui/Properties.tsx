import { useRef } from 'react';
import { ClipboardPaste, Copy, CopyPlus, Crosshair, Eye, EyeOff, FlipHorizontal2, Lock, LockOpen, Maximize, RotateCcw, Trash2, Upload } from 'lucide-react';
import { partLabel, sortParts } from '../catalog/parts';
import { FINISHES, PATTERNS, WOODS } from '../catalog/presets';
import { getInstrument } from '../models3d';
import { ACCEPT, getAsset, importImage } from '../services/assets';
import { stage } from '../scene/stageApi';
import { useEditor } from '../store/editor';
import type { Layer } from '../store/types';
import { toast, useUi } from '../store/ui';
import { ColorPicker } from './ColorPicker';
import { Ib, Num, Section, Segments, Slider } from './fields';
import { finishBall, woodUrl } from './swatch';

export function Properties() {
  const doc = useEditor((s) => s.doc), sel = useEditor((s) => s.selection);
  const layer = sel?.kind === 'layer' ? doc.layers.find((l) => l.id === sel.id) : undefined;
  if (layer) return <LayerProps l={layer} />;
  if (sel?.kind === 'part' && doc.parts[sel.id]) return <PartProps id={sel.id} />;
  return <DocProps />;
}

function PartProps({ id }: { id: string }) {
  const s = useEditor((x) => x.doc.parts[id]), clip = useEditor((x) => x.clipboard), { setPart, resetPart, copyPart, pastePart } = useEditor.getState();
  const file = useRef<HTMLInputElement>(null), off = s.locked;
  const set = (p: Partial<typeof s>, key?: string) => setPart(id, p, key && `${id}-${key}`);
  const tinted = !!s.wood && s.tint > 0;
  return <div className="panel">
    <div className="row"><h2>{partLabel(id)}</h2>
      <Ib label={s.visible ? 'Masquer' : 'Afficher'} onClick={() => set({ visible: !s.visible })}>{s.visible ? <Eye size={17} /> : <EyeOff size={17} />}</Ib>
      <Ib label={off ? 'Déverrouiller' : 'Verrouiller'} onClick={() => set({ locked: !off })}>{off ? <Lock size={16} /> : <LockOpen size={16} />}</Ib></div>
    <div className="acts"><button onClick={() => { copyPart(id); toast(`Style copié : ${partLabel(id)}`); }}><Copy size={15} /> Copier</button><button disabled={!clip || off} onClick={() => pastePart(id)}><ClipboardPaste size={15} /> Coller</button><button disabled={off} onClick={() => resetPart(id)}><RotateCcw size={15} /> Réinitialiser</button></div>
    {off && <p className="note">Ce composant est verrouillé. Déverrouillez-le pour le modifier.</p>}
    <fieldset disabled={off} inert={off}>
      <Section title="Matière">
        <Segments label="Matière" value={s.wood ? 'wood' : 'paint'} options={[{ id: 'paint', label: 'Couleur unie' }, { id: 'wood', label: 'Bois' }]} onChange={(v) => set(v === 'wood' ? { wood: 'maple', tint: 0 } : { wood: null })} />
        {s.wood && <>
          <div className="woods">{WOODS.map((w) => <button key={w.id} aria-pressed={s.wood === w.id} onClick={() => set({ wood: w.id })}><i style={{ backgroundImage: `url(${woodUrl(w.id)})` }} />{w.label}</button>)}</div>
          <Slider label="Teinte sur le bois" value={s.tint * 100} min={0} max={100} unit=" %" onChange={(v) => set({ tint: v / 100 }, 'tint')} />
        </>}
        {(!s.wood || tinted) && <ColorPicker value={s.color} onChange={(color) => set({ color }, 'color')} />}
      </Section>
      <Section title="Finition"><div className="fins">{FINISHES.map((f) => <button key={f.id} aria-pressed={s.finish === f.id} onClick={() => set({ finish: f.id })}><i style={{ background: finishBall[f.id] }} />{f.label}</button>)}</div></Section>
      <Section title="Motif">
        <div className="chips wrap"><button aria-pressed={!s.pattern} onClick={() => set({ pattern: null })}>Aucun</button>
          {PATTERNS.map((p) => <button key={p.id} aria-pressed={s.pattern?.id === p.id} onClick={() => set({ pattern: { id: p.id, color: p.color, scale: 1, angle: p.id === 'stripes' ? 35 : 0, opacity: 1 } })}>{p.label}</button>)}
          <button aria-pressed={s.pattern?.id === 'custom'} onClick={() => file.current?.click()}><Upload size={14} /> Ma texture</button></div>
        <input ref={file} id="file-texture" type="file" accept={ACCEPT} hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { const a = await importImage(f); set({ pattern: { id: 'custom', color: '#ffffff', scale: 1, angle: 0, opacity: 1, assetId: a.id } }); } catch (x) { toast((x as Error).message, true); } }} />
        {s.pattern && <>
          <Slider label="Échelle" value={s.pattern.scale * 100} min={20} max={300} unit=" %" onChange={(v) => set({ pattern: { ...s.pattern!, scale: v / 100 } }, 'pscale')} />
          {s.pattern.id !== 'sunburst' && <Slider label="Angle" value={s.pattern.angle} min={-180} max={180} unit="°" onChange={(v) => set({ pattern: { ...s.pattern!, angle: v } }, 'pangle')} />}
          <Slider label="Intensité" value={s.pattern.opacity * 100} min={0} max={100} unit=" %" onChange={(v) => set({ pattern: { ...s.pattern!, opacity: v / 100 } }, 'popacity')} />
          {s.pattern.id !== 'custom' && <details><summary>Couleur du motif <i className="dot" style={{ background: s.pattern.color }} /></summary><ColorPicker label="Couleur du motif" value={s.pattern.color} onChange={(color) => set({ pattern: { ...s.pattern!, color } }, 'pcolor')} /></details>}
        </>}
      </Section>
    </fieldset>
  </div>;
}

function LayerProps({ l }: { l: Layer }) {
  const doc = useEditor((s) => s.doc), { setLayer, removeLayer, duplicateLayer } = useEditor.getState();
  const set = (p: Partial<Layer>, key?: string) => setLayer(l.id, p, key && `${l.id}-${key}`);
  const inst = getInstrument(doc.modelId), boxes = l.parts.map((p) => inst.parts[p]?.box).filter(Boolean);
  const place = (fill: boolean) => {
    const b = boxes[0]; if (!b) return; const mid = (b.min.x + b.max.x) / 2, w = b.max.x - b.min.x, h = b.max.y - b.min.y, a = (l.rotation * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
    const k = fill ? Math.max((w * c + h * s) / l.w, (w * s + h * c) / l.h) * 1.01 : 1;
    set({ x: l.face === 'back' ? -mid : mid, y: (b.min.y + b.max.y) / 2, w: l.w * k, h: l.h * k });
  };
  const off = l.locked, order = sortParts(Object.keys(doc.parts)).filter((p) => !['strings', 'frets', 'poles', 'hardware', 'pins'].includes(p));
  return <div className="panel">
    <div className="row"><i className="prev" style={{ backgroundImage: `url(${getAsset(l.assetId)?.dataUrl})` }} /><h2 className="cut">{l.name}</h2>
      <Ib label={l.visible ? 'Masquer' : 'Afficher'} onClick={() => set({ visible: !l.visible })}>{l.visible ? <Eye size={17} /> : <EyeOff size={17} />}</Ib>
      <Ib label={off ? 'Déverrouiller' : 'Verrouiller'} onClick={() => set({ locked: !off })}>{off ? <Lock size={16} /> : <LockOpen size={16} />}</Ib></div>
    <div className="acts"><button onClick={() => duplicateLayer(l.id)}><CopyPlus size={15} /> Dupliquer</button><button disabled={off} onClick={() => set({ flip: !l.flip })}><FlipHorizontal2 size={15} /> Retourner</button><button disabled={off} onClick={() => removeLayer(l.id)}><Trash2 size={15} /> Supprimer</button></div>
    {off && <p className="note">Ce visuel est verrouillé. Déverrouillez-le pour le modifier.</p>}
    <fieldset disabled={off} inert={off}>
      <Section title="Masque">
        <p className="dim">Le visuel n’apparaît que sur les composants cochés et s’arrête net à leurs contours.</p>
        <div className="chips wrap">{order.map((p) => <button key={p} aria-pressed={l.parts.includes(p)} onClick={() => { const parts = l.parts.includes(p) ? l.parts.filter((x) => x !== p) : [...l.parts, p]; if (parts.length) set({ parts }); else toast('Gardez au moins un composant dans le masque.', true); }}>{partLabel(p)}</button>)}</div>
      </Section>
      <Section title="Position et taille">
        <Segments label="Face" value={l.face} options={[{ id: 'front', label: 'Face avant' }, { id: 'back', label: 'Dos' }]} onChange={(face) => { set({ face, x: -l.x, rotation: -l.rotation }); useUi.getState().set({ view: face }); stage.current?.view(face); }} />
        <div className="grid2"><Num label="X" unit="mm" value={l.x} onChange={(x) => set({ x }, 'x')} /><Num label="Y" unit="mm" value={l.y} onChange={(y) => set({ y }, 'y')} />
          <Num label="Largeur" unit="mm" min={4} value={l.w} onChange={(w) => set({ w, h: (w * l.h) / l.w }, 'w')} /><Num label="Hauteur" unit="mm" min={4} value={l.h} onChange={(h) => set({ h, w: (h * l.w) / l.h }, 'h')} /></div>
        <Slider label="Rotation" value={l.rotation} min={-180} max={180} unit="°" onChange={(rotation) => set({ rotation }, 'rot')} />
        <div className="acts two"><button onClick={() => place(false)}><Crosshair size={15} /> Centrer</button><button onClick={() => place(true)}><Maximize size={15} /> Remplir</button></div>
        <p className="dim">Maj pendant le redimensionnement libère les proportions ; pendant la rotation, elle cale par pas de 15°.</p>
      </Section>
      <Section title="Apparence"><Slider label="Opacité" value={l.opacity * 100} min={0} max={100} unit=" %" onChange={(v) => set({ opacity: v / 100 }, 'op')} /></Section>
    </fieldset>
  </div>;
}

function DocProps() {
  const { doc, update, resetAll } = useEditor(), file = useRef<HTMLInputElement>(null);
  return <div className="panel"><h2>{doc.name}</h2>
    <p>Cliquez sur une partie de l’instrument pour la personnaliser, ou choisissez-la dans la liste des calques.</p>
    <Section title="Couleur du fond"><ColorPicker label="Fond" value={doc.background.color} onChange={(color) => update((d) => ({ ...d, background: { kind: 'color', color } }), 'bg')} /></Section>
    <Section title="Image de fond"><button className="btn wide" onClick={() => file.current?.click()}><Upload size={16} /> Choisir une image</button>
      <input ref={file} id="file-bg" type="file" accept={ACCEPT} hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { const a = await importImage(f); update((d) => ({ ...d, background: { ...d.background, kind: 'image', assetId: a.id } })); } catch (x) { toast((x as Error).message, true); } }} /></Section>
    <Section title="Repartir de zéro"><button className="btn wide" onClick={() => { resetAll(); toast('Instrument réinitialisé. Annuler permet de revenir en arrière.'); }}><RotateCcw size={16} /> Réinitialiser tout l’instrument</button></Section>
  </div>;
}
