import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import { nodeName } from '../catalog/parts';
import type { PartStyle } from '../catalog/types';
import { applyFinish } from '../engine/finishes';
import { compose, needsCanvas } from '../engine/compositor';
import { getInstrument } from '../models3d';
import type { PartGeometry } from '../models3d/kit';
import { useEditor } from '../store/editor';
import type { Layer } from '../store/types';
import type { Pick } from './stageApi';

const small = Math.min(window.innerWidth, window.innerHeight) < 700;
/** Résolution des textures : légère pendant un geste, fine au repos. */
const LIVE = 2048, FULL = small ? 2048 : 4096;

const useStable = <T,>(next: T[]): T[] => {
  const r = useRef(next);
  if (r.current.length !== next.length || r.current.some((v, i) => v !== next[i])) r.current = next;
  return r.current;
};

function Part({ id, part, style, layers, interactive, selected }: { id: string; part: PartGeometry; style: PartStyle; layers: Layer[]; interactive: boolean; selected: boolean }) {
  const { invalidate } = useThree();
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#fff' }), []);
  const canvas = useMemo(() => document.createElement('canvas'), []);
  const own = useStable(layers);
  const hover = useEditor((s) => interactive && s.hover === id);
  useEffect(() => () => { mat.map?.dispose(); mat.dispose(); }, [mat]);

  useLayoutEffect(() => { applyFinish(mat, style.finish); invalidate(); }, [mat, style.finish, invalidate]);

  useLayoutEffect(() => {
    if (!needsCanvas(style, own)) {
      mat.map?.dispose();
      if (mat.map) { mat.map = null; mat.needsUpdate = true; }
      mat.color.set(style.color); invalidate(); return;
    }
    mat.color.set('#fff');
    const draw = (max: number) => {
      const [w, h] = [canvas.width, canvas.height];
      compose(canvas, id, part, style, own, max);
      if (!mat.map || w !== canvas.width || h !== canvas.height) {
        const fresh = !mat.map; mat.map?.dispose();
        const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
        mat.map = t; if (fresh) mat.needsUpdate = true;
      }
      mat.map!.needsUpdate = true; invalidate();
    };
    draw(LIVE);
    if (FULL === LIVE || !own.length) return;
    const t = setTimeout(() => draw(FULL), 260);
    return () => clearTimeout(t);
  }, [mat, canvas, id, part, style.color, style.wood, style.tint, style.pattern, own, invalidate]);

  // Survol discret, et brève impulsion lumineuse à la sélection : la couleur reste ensuite fidèle.
  useEffect(() => { mat.emissive.set('#ffffff'); mat.emissiveIntensity = hover ? 0.07 : 0; invalidate(); }, [hover, mat, invalidate]);
  useEffect(() => {
    if (!selected || !interactive) return;
    let raf = 0; const t0 = performance.now();
    const step = () => { const t = (performance.now() - t0) / 480; mat.emissiveIntensity = t >= 1 ? 0 : 0.28 * (1 - t); invalidate(); if (t < 1) raf = requestAnimationFrame(step); };
    step(); return () => { cancelAnimationFrame(raf); mat.emissiveIntensity = 0; };
  }, [selected, interactive, mat, invalidate]);

  const ev = interactive ? {
    onClick: (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); if (e.delta <= 5) pickAt(toPick(id, e)); },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); if (e.pointerType === 'mouse' && !e.buttons && useEditor.getState().hover !== id) useEditor.setState({ hover: id }); },
    onPointerOut: () => { if (useEditor.getState().hover === id) useEditor.setState({ hover: null }); },
  } : {};
  return <mesh name={nodeName(id)} userData={{ part: id }} geometry={part.geometry} material={mat} castShadow receiveShadow {...ev} />;
}

export function toPick(part: string, hit: { point: THREE.Vector3; face?: THREE.Face | null; object: THREE.Object3D }): Pick {
  const p = hit.object.worldToLocal(hit.point.clone()), back = (hit.face?.normal.z ?? 1) < -0.02;
  return { part, face: back ? 'back' : 'front', x: back ? -p.x : p.x, y: p.y };
}

/** Un clic sélectionne le visuel le plus haut sous le curseur, sinon le composant. */
function pickAt(p: Pick) {
  const { doc, select, selection } = useEditor.getState();
  for (const l of [...doc.layers].reverse()) {
    if (!l.visible || l.locked || l.face !== p.face || !l.parts.includes(p.part)) continue;
    const a = (l.rotation * Math.PI) / 180, dx = p.x - l.x, dy = p.y - l.y;
    const u = dx * Math.cos(a) - dy * Math.sin(a), v = dx * Math.sin(a) + dy * Math.cos(a);
    if (Math.abs(u) <= l.w / 2 && Math.abs(v) <= l.h / 2 && !(selection?.kind === 'layer' && selection.id === l.id)) return select({ kind: 'layer', id: l.id });
  }
  if (!doc.parts[p.part].locked) select({ kind: 'part', id: p.part });
}

export function Guitar({ modelId, parts, layers, interactive = false, selected = null }: { modelId: string; parts: Record<string, PartStyle>; layers: Layer[]; interactive?: boolean; selected?: string | null }) {
  const inst = getInstrument(modelId);
  return <>
    {Object.entries(inst.parts).map(([id, part]) => parts[id]?.visible && (
      <Part key={`${modelId}:${id}`} id={id} part={part} style={parts[id]} interactive={interactive} selected={selected === id}
        layers={layers.filter((l) => l.visible && l.parts.includes(id))} />
    ))}
    {inst.interior && (parts.body?.visible || parts.top?.visible) && <mesh geometry={inst.interior} name="interieur" raycast={() => null} receiveShadow><meshStandardMaterial color="#8a6238" roughness={0.95} /></mesh>}
  </>;
}
