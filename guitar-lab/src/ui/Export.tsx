import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Download, FileJson } from 'lucide-react';
import { partLabel, sortParts } from '../catalog/parts';
import { getInstrument } from '../models3d';
import { getBitmap } from '../services/assets';
import { download, fileName, hosted, zip } from '../services/download';
import { NOT_PRINTABLE, preparePrint, toStl, type PrintMode, type PrintResult } from '../services/print';
import { projectFile } from '../services/projects';
import { fillOf, toSvg, type SvgStyle } from '../services/vector';
import { stage, type CaptureOptions } from '../scene/stageApi';
import { useEditor } from '../store/editor';
import type { Face } from '../store/types';
import { toast } from '../store/ui';
import { Dialog } from './Dialogs';
import { Num, Section, Segments, Slider } from './fields';

type Tab = 'png' | 'stl' | 'svg' | 'other';
const fr = (n: number, d = 0) => n.toLocaleString('fr-FR', { maximumFractionDigits: d });

export function Export() {
  const [tab, setTab] = useState<Tab>('png');
  return <Dialog title="Exporter" wide>
    <Segments label="Format" value={tab} onChange={setTab} options={[{ id: 'png', label: 'Image PNG' }, { id: 'stl', label: 'Impression 3D' }, { id: 'svg', label: 'Tracé SVG' }, { id: 'other', label: 'Autres' }]} />
    {tab === 'png' ? <Png /> : tab === 'stl' ? <Stl /> : tab === 'svg' ? <Svg /> : <Other />}
  </Dialog>;
}

function useRun() {
  const [busy, setBusy] = useState(false);
  return { busy, run: async (f: () => Promise<void>, ok: string) => { setBusy(true); await new Promise((r) => setTimeout(r, 30)); try { await f(); toast(ok); } catch (e) { toast((e as Error).message || 'Export impossible.', true); } setBusy(false); } };
}

function Png() {
  const doc = useEditor((s) => s.doc), [view, setView] = useState<CaptureOptions['view']>('current'), [size, setSize] = useState('4096'), [bg, setBg] = useState<'current' | 'transparent' | 'color'>('transparent');
  const [color, setColor] = useState(doc.background.color), [prev, setPrev] = useState(''), { busy, run } = useRun(), b = doc.background;
  const background = (): CaptureOptions['background'] => bg === 'transparent' ? 'transparent' : bg === 'color' ? { color } : b.kind === 'studio' ? 'studio' : b.kind === 'transparent' ? 'transparent' : b.kind === 'image' && b.assetId && getBitmap(b.assetId) ? { image: getBitmap(b.assetId)! } : { color: b.kind === 'white' ? '#ffffff' : b.kind === 'black' ? '#0c0c0d' : b.color };
  useEffect(() => { const t = setTimeout(() => { const c = stage.current?.capture({ view, size: 720, background: background() }); if (c) setPrev(c.toDataURL('image/png')); }, 60); return () => clearTimeout(t); }, [view, bg, color]);
  const png = () => run(async () => {
    const c = stage.current!.capture({ view, size: +size, background: background() });
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png')); if (!blob) throw new Error('Image trop grande pour cet appareil. Choisissez une taille inférieure.');
    await download(`${fileName(doc.name)}${view === 'current' ? '' : `-${{ front: 'face', back: 'dos', side: 'profil', hero: 'trois-quarts', body: 'corps', head: 'tete' }[view]}`}.png`, blob);
  }, 'Mockup exporté');
  return <div className="export">
    <div className={`preview ${bg === 'transparent' ? 'checker' : ''}`}>{prev && <img src={prev} alt="Aperçu du mockup" />}</div>
    <div>
      <Section title="Cadrage"><div className="chips wrap">{([['current', 'Vue actuelle'], ['front', 'Face'], ['back', 'Dos'], ['side', 'Profil'], ['hero', 'Trois quarts'], ['body', 'Corps'], ['head', 'Tête']] as const).map(([id, n]) => <button key={id} aria-pressed={view === id} onClick={() => setView(id)}>{n}</button>)}</div></Section>
      <Section title="Fond"><Segments label="Fond" value={bg} options={[{ id: 'transparent', label: 'Transparent' }, { id: 'current', label: 'Celui de la scène' }, { id: 'color', label: 'Couleur' }]} onChange={setBg} />
        {bg === 'color' && <label className="codes"><input type="color" aria-label="Couleur du fond" value={color} onChange={(e) => setColor(e.target.value)} /><input id="export-color" aria-label="Code couleur du fond" defaultValue={color} key={color} onChange={(e) => /^#[\da-f]{6}$/i.test(e.target.value) && setColor(e.target.value)} /></label>}</Section>
      <Section title="Grand côté"><Segments label="Taille" value={size} options={[{ id: '2048', label: '2048 px' }, { id: '4096', label: '4096 px' }, { id: '8192', label: '8192 px' }]} onChange={setSize} /></Section>
      <button className="btn main wide" disabled={busy} onClick={png}><Download size={17} /> {busy ? 'Export en cours…' : 'Exporter en PNG'}</button>
    </div></div>;
}

function Length({ value, onChange, real }: { value: number; onChange: (n: number) => void; real: number }) {
  return <Section title="Longueur de l’instrument"><Slider label="Échelle" value={(value / real) * 100} min={10} max={100} step={0.5} unit=" %" onChange={(v) => onChange(Math.round((v / 100) * real))} />
    <div className="grid2"><Num label="Longueur" unit="mm" min={50} value={value} onChange={(v) => onChange(Math.min(v, Math.round(real * 1.5)))} /><div className="acts one"><button onClick={() => onChange(Math.round(real))}>Taille réelle</button></div></div></Section>;
}
const realLength = (id: string) => { const b = getInstrument(id).bounds; return b.max.y - b.min.y; };

function Stl() {
  const doc = useEditor((s) => s.doc), real = realLength(doc.modelId), all = sortParts(Object.keys(doc.parts)).filter((id) => !NOT_PRINTABLE.includes(id));
  const [mode, setMode] = useState<PrintMode>('one'), [length, setLength] = useState(200), [parts, setParts] = useState(() => all.filter((id) => doc.parts[id].visible));
  const [res, setRes] = useState<PrintResult | null>(null), [err, setErr] = useState(''), [wait, setWait] = useState(true), { busy, run } = useRun();
  const key = parts.join();
  useEffect(() => {
    let live = true; setWait(true);
    const t = setTimeout(() => preparePrint(doc.modelId, parts, mode, length).then((r) => { if (live) { setRes(r); setErr(''); setWait(false); } }, (e) => { if (live) { setRes(null); setErr((e as Error).message?.startsWith('Aucun') ? (e as Error).message : 'La préparation 3D a échoué dans ce navigateur. Essayez avec une version récente de Chrome, Edge, Firefox ou Safari.'); setWait(false); } }), 220);
    return () => { live = false; clearTimeout(t); };
  }, [doc.modelId, key, mode, length]);
  const name = fileName(doc.name), cm = Math.round(length / 10);
  const save = () => run(async () => {
    const r = res!;
    if (r.pieces.length === 1) return download(`${name}-${cm}cm.stl`, new Blob([toStl(r.pieces[0])], { type: 'model/stl' }));
    return download(`${name}-${cm}cm-stl.zip`, zip(r.pieces.map((p) => ({ name: `${name}-${p.part ? fileName(partLabel(p.part)) : p.name}.stl`, data: new Uint8Array(toStl(p)) }))));
  }, 'Fichier STL exporté');
  const big = res && (mode === 'parts' ? [Math.max(...res.pieces.map((p) => p.size[0])), length, 0] : res.pieces.reduce((a, p) => (p.size[1] > a[1] ? p.size : a), [0, 0, 0]));
  // Chaque pièce peut être posée droite ou en diagonale ; on retient la plus exigeante.
  const need = res && Math.max(...(res.pieces[0].part ? [[Math.max(...res.pieces.map((p) => p.size[0])), length]] : res.pieces.map((p) => p.size)).map(([x, y]) => Math.min(Math.max(x, y), (x + y) / Math.SQRT2))), bed = need !== null && [180, 220, 256, 300, 350].find((b) => need <= b - 4);
  const thin = (4.2 * length) / real;
  return <div className="export">
    <div className="preview three">{res && <PrintView res={res} />}{wait && <span className="wait">Préparation du volume…</span>}</div>
    <div>
      <Section title="Découpe"><Segments label="Découpe" value={mode} onChange={setMode} options={[{ id: 'one', label: 'Un seul bloc' }, { id: 'two', label: 'Corps + manche' }, { id: 'parts', label: 'Par composant' }]} />
        <p className="dim">{{ one: 'Tous les composants sont fusionnés en un seul volume fermé.', two: 'Deux pièces à coller, pour imprimer plus grand. Un logement reçoit un bout de filament de 1,75 mm comme goupille.', parts: 'Un fichier par composant, tous calés au même repère : pour imprimer chaque partie dans sa couleur.' }[mode]}</p></Section>
      <Length value={length} real={real} onChange={setLength} />
      <details><summary>Composants imprimés ({parts.length} sur {all.length})</summary><div className="chips wrap">{all.map((id) => <button key={id} aria-pressed={parts.includes(id)} onClick={() => setParts((p) => (p.includes(id) ? p.filter((x) => x !== id) : all.filter((x) => x === id || p.includes(x))))}>{partLabel(id)}</button>)}</div></details>
      {err && <p className="note">{err}</p>}
      {res && <dl className="specs"><div><dt>{res.pieces.length > 1 && mode !== 'parts' ? 'Plus grande pièce' : 'Dimensions'}</dt><dd>{res.pieces[0].part ? `${fr(length)} mm de long` : big!.slice().sort((a, b) => b - a).map((v) => fr(v)).join(' × ') + ' mm'}</dd></div><div><dt>Plateau nécessaire</dt><dd>{bed ? `${bed} × ${bed} mm` : 'Plus de 350 mm'}</dd></div></dl>}
      {thin < 0.8 && parts.includes('tuners') && <p className="note">À cette taille, les axes des mécaniques font {fr(thin, 1)} mm : trop fins pour une buse de 0,4 mm. Passez à {Math.ceil((0.8 * real) / 42)} cm ou retirez les mécaniques.</p>}
      {res && res.dropped > 0 && <p className="dim">{res.dropped > 1 ? `${res.dropped} petits éléments détachés ont été retirés` : 'Un petit élément détaché a été retiré'} du fichier.</p>}
      {res && res.open.length > 0 && <p className="note">Surfaces ouvertes, non exportées : {res.open.map(partLabel).join(', ')}. Fermez ces objets dans votre logiciel 3D, puis réimportez le GLB.</p>}
      {res?.loose && <p className="note">La fusion des volumes est bloquée par ce navigateur. Le fichier contient des volumes fermés qui se chevauchent : votre trancheur les réunira.{mode === 'two' ? ' La découpe corps + manche n’est pas disponible ici.' : ''}</p>}
      <button className="btn main wide" disabled={busy || wait || !res} onClick={save}><Download size={17} /> {busy ? 'Export en cours…' : res && res.pieces.length > 1 ? `Exporter ${res.pieces.length} fichiers STL (.zip)` : 'Exporter en STL'}</button>
      <p className="dim">Sans les cordes, trop fines pour être imprimées. Le STL ne contient ni couleurs ni images. Prévoyez des supports sous le manche et la tête.</p>
    </div></div>;
}

function PrintView({ res }: { res: PrintResult }) {
  const doc = useEditor((s) => s.doc);
  const { geos, k, c } = useMemo(() => {
    const box = new THREE.Box3(); let off = 0;
    const geos = res.pieces.map((p) => {
      const i = new THREE.BufferGeometry(); i.setAttribute('position', new THREE.BufferAttribute(p.positions, 3)); i.setIndex(new THREE.BufferAttribute(p.index, 1));
      const g = i.toNonIndexed(); g.computeVertexNormals(); if (!p.part) { g.translate(0, off, 0); off += p.size[1] * 0.06; } g.computeBoundingBox(); box.union(g.boundingBox!); return g;
    });
    return { geos, k: 10 / box.getSize(new THREE.Vector3()).y, c: box.getCenter(new THREE.Vector3()) };
  }, [res]);
  useEffect(() => () => geos.forEach((g) => g.dispose()), [geos]);
  return <Canvas frameloop="demand" dpr={[1, 2]} camera={{ fov: 24, position: [-7, 9, 25] }} gl={{ alpha: true }}>
    <hemisphereLight args={['#ffffff', '#55585c', 1.25]} /><directionalLight position={[-6, 8, 9]} intensity={2.1} /><directionalLight position={[8, -3, 5]} intensity={0.7} />
    <group rotation-z={-Math.PI / 2} scale={k}><group position={[-c.x, -c.y, -c.z]}>{geos.map((g, i) => <mesh key={i} geometry={g}><meshStandardMaterial color={res.pieces[i].part ? fillOf(doc.parts[res.pieces[i].part!]) : '#969a9f'} roughness={0.62} /></mesh>)}</group></group>
    <OrbitControls makeDefault enablePan={false} minDistance={6} maxDistance={45} />
  </Canvas>;
}

function Svg() {
  const doc = useEditor((s) => s.doc), real = realLength(doc.modelId), [style, setStyle] = useState<SvgStyle>('outline'), [face, setFace] = useState<Face>('front'), [length, setLength] = useState(200), [out, setOut] = useState(''), [url, setUrl] = useState(''), { busy, run } = useRun();
  useEffect(() => { const t = setTimeout(() => { try { setOut(toSvg(doc, style, face, length)); } catch (e) { setOut(''); toast((e as Error).message, true); } }, 120); return () => clearTimeout(t); }, [doc, style, face, length]);
  useEffect(() => { if (!out) { setUrl(''); return; } const u = URL.createObjectURL(new Blob([out], { type: 'image/svg+xml' })); setUrl(u); return () => URL.revokeObjectURL(u); }, [out]);
  return <div className="export">
    <div className="preview paper">{url ? <img src={url} alt="Aperçu du tracé" /> : <span className="wait">Calcul des contours…</span>}</div>
    <div>
      <Section title="Contenu"><Segments label="Contenu" value={style} onChange={setStyle} options={[{ id: 'outline', label: 'Contours' }, { id: 'silhouette', label: 'Silhouette' }, { id: 'color', label: 'Couleurs' }]} />
        <p className="dim">{{ outline: 'Un tracé fermé par composant, à extruder dans Tinkercad ou Fusion, ou pour la découpe laser.', silhouette: 'Un seul contour extérieur : idéal pour un porte-clés, un emporte-pièce ou un pochoir.', color: 'Illustration vectorielle à plat, avec vos images masquées. Bois et motifs sont remplacés par leur couleur de base.' }[style]}</p></Section>
      <Section title="Face"><Segments label="Face" value={face} onChange={setFace} options={[{ id: 'front', label: 'Face avant' }, { id: 'back', label: 'Dos' }]} /></Section>
      <Length value={length} real={real} onChange={setLength} />
      <button className="btn main wide" disabled={busy || !out} onClick={() => run(() => download(`${fileName(doc.name)}-${{ outline: 'contours', silhouette: 'silhouette', color: 'couleurs' }[style]}${face === 'back' ? '-dos' : ''}.svg`, new Blob([out], { type: 'image/svg+xml' })), 'Fichier SVG exporté')}><Download size={17} /> Exporter en SVG</button>
      <p className="dim">Dimensions en millimètres. Un SVG est un dessin à plat : pour imprimer la guitare en volume, utilisez l’onglet Impression 3D.</p>
    </div></div>;
}

function Other() {
  const doc = useEditor((s) => s.doc), { busy, run } = useRun(), name = fileName(doc.name);
  return <div className="others">
    <Section title="Modèle 3D avec couleurs et images"><p className="dim">Pour Blender, un site web ou la réalité augmentée.</p><button className="btn wide" disabled={busy} onClick={() => run(async () => download(`${name}.glb`, new Blob([await stage.current!.exportGlb()], { type: 'model/gltf-binary' })), 'Modèle 3D exporté')}><Download size={16} /> Modèle 3D GLB{hosted ? ' (dans un .zip)' : ''}</button></Section>
    <Section title="Fichier projet"><p className="dim">Pour sauvegarder votre travail ou le rouvrir sur un autre appareil.</p><button className="btn wide" disabled={busy} onClick={() => run(() => download(`${name}.guitarlab.json`, projectFile()), 'Fichier projet exporté')}><FileJson size={16} /> Fichier projet, à rouvrir plus tard</button></Section>
  </div>;
}
