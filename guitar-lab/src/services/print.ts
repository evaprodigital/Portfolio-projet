/**
 * Préparation pour l'impression 3D : volumes fermés, fusionnés par booléens exacts (Manifold), mis à l'échelle et exportés en STL.
 * Les pièces de scène sont des surfaces ; ici l'instrument est reconstruit en volumes pleins.
 */
import * as THREE from 'three';
import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { getSpec } from '../catalog';
import { getInstrument } from '../models3d';
import { buildSolids } from '../models3d/build';
import type { Geo } from '../models3d/kit';

export type PrintMode = 'one' | 'two' | 'parts';
export interface PrintPiece { name: string; part?: string; positions: Float32Array; index: Uint32Array; size: [number, number, number] }
export interface PrintResult { pieces: PrintPiece[]; /** Longueur réelle de l'instrument, mm. */ length: number; volume: number; dropped: number; open: string[]; /** Moteur de fusion indisponible : volumes superposés, à fusionner par le trancheur. */ loose?: boolean }
/** Composants trop fins ou sans épaisseur pour être imprimés. */
export const NOT_PRINTABLE = ['strings'];

let lib: Promise<ManifoldToplevel> | null = null;
const manifold = () => (lib ??= (async () => {
  const [{ default: init }, { default: base64 }] = await Promise.all([import('manifold-3d'), import('virtual:manifold-wasm')]);
  const raw = atob(base64), wasmBinary = Uint8Array.from(raw, (c) => c.charCodeAt(0));
  const m = await (init as unknown as (o: object) => Promise<ManifoldToplevel>)({ wasmBinary }); m.setup(); return m;
})().catch((e) => { lib = null; throw e; }));

/** Soude les sommets, sépare les coques et les oriente vers l'extérieur. `closed` est faux si un bord reste ouvert. */
export function shells(g: Geo): { pos: number[]; tri: number[]; closed: boolean }[] {
  const p = g.getAttribute('position'), ix = g.index, n = ix ? ix.count : p.count, ids = new Map<string, number>(), V: number[] = [], T: number[][] = [];
  const at = (i: number) => {
    const k = ix ? ix.getX(i) : i, q = [p.getX(k), p.getY(k), p.getZ(k)], key = q.map((v) => Math.round(v * 500)).join();
    let id = ids.get(key); if (id === undefined) { id = V.length / 3; ids.set(key, id); V.push(...q); } return id;
  };
  for (let i = 0; i < n; i += 3) { const t = [at(i), at(i + 1), at(i + 2)]; if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) T.push(t); }
  const edges = new Map<string, number[]>(), ek = (a: number, b: number) => (a < b ? `${a},${b}` : `${b},${a}`);
  T.forEach((t, i) => { for (let k = 0; k < 3; k++) { const e = ek(t[k], t[(k + 1) % 3]), l = edges.get(e); if (l) l.push(i); else edges.set(e, [i]); } });
  // Referme les petits trous (un triangle plat perdu au maillage suffit à rendre un fichier non imprimable).
  const rim = new Map<number, number[]>();
  for (const [e, l] of edges) if (l.length === 1) { const [a, b] = e.split(',').map(Number); rim.set(a, [...(rim.get(a) ?? []), b]); rim.set(b, [...(rim.get(b) ?? []), a]); }
  const take = (a: number, b: number) => { for (const [x, y] of [[a, b], [b, a]]) { const l = rim.get(x)!; l.splice(l.indexOf(y), 1); if (!l.length) rim.delete(x); } };
  while (rim.size) {
    const path = [rim.keys().next().value!]; let loop: number[] | null = null;
    while (!loop) {
      const cur = path[path.length - 1], nx = rim.get(cur)?.[0]; if (nx === undefined) break;
      take(cur, nx); const i = path.indexOf(nx); if (i >= 0) loop = path.slice(i); else path.push(nx);
    }
    if (!loop || loop.length < 3 || loop.length > 48) continue;
    for (let i = 1; i + 1 < loop.length; i++) { const t = [loop[0], loop[i], loop[i + 1]]; T.push(t); for (let k = 0; k < 3; k++) { const e = ek(t[k], t[(k + 1) % 3]), l = edges.get(e); if (l) l.push(T.length - 1); else edges.set(e, [T.length - 1]); } }
    // le reste du chemin parcouru avant la boucle est remis en attente
    const k = path.indexOf(loop[0]); for (let i = 0; i < k; i++) for (const [x, y] of [[path[i], path[i + 1]], [path[i + 1], path[i]]]) rim.set(x, [...(rim.get(x) ?? []), y]);
  }
  const seen = new Uint8Array(T.length), out: { pos: number[]; tri: number[]; closed: boolean }[] = [];
  for (let s = 0; s < T.length; s++) {
    if (seen[s]) continue;
    const stack = [s], mine: number[] = []; let closed = true; seen[s] = 1;
    while (stack.length) {
      const i = stack.pop()!, t = T[i]; mine.push(i);
      for (let k = 0; k < 3; k++) {
        const a = t[k], b = t[(k + 1) % 3], l = edges.get(ek(a, b))!;
        if (l.length !== 2) closed = false;
        for (const j of l) if (!seen[j]) { const u = T[j]; if ([0, 1, 2].some((q) => u[q] === a && u[(q + 1) % 3] === b)) [u[1], u[2]] = [u[2], u[1]]; seen[j] = 1; stack.push(j); }
      }
    }
    const map = new Map<number, number>(), pos: number[] = [], tri: number[] = []; let vol = 0;
    for (const i of mine) {
      for (const v of T[i]) { let m = map.get(v); if (m === undefined) { m = map.size; map.set(v, m); pos.push(V[v * 3], V[v * 3 + 1], V[v * 3 + 2]); } tri.push(m); }
      const [a, b, c] = T[i].map((v) => [V[v * 3], V[v * 3 + 1], V[v * 3 + 2]]);
      vol += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
    }
    if (vol < 0) for (let i = 0; i < tri.length; i += 3) [tri[i + 1], tri[i + 2]] = [tri[i + 2], tri[i + 1]];
    out.push({ pos, tri, closed });
  }
  return out;
}

const cache = new Map<string, Promise<{ parts: Record<string, Manifold>; open: string[]; peg: number | null }>>();
function solidsOf(modelId: string) {
  let c = cache.get(modelId);
  if (!c) { c = (async () => {
    const { Manifold, Mesh } = await manifold(), spec = getSpec(modelId)!, inst = getInstrument(modelId);
    const src = spec.source.type === 'parametric' ? buildSolids(spec.source.build) : { solids: Object.fromEntries(Object.entries(inst.parts).map(([k, v]) => [k, [v.geometry]])) as Record<string, Geo[]>, cut: undefined, plane: 0 };
    const solid = (g: Geo, id: string, open: Set<string>) => shells(g).flatMap((s) => {
      if (s.tri.length < 12) return [];
      try { const m = new Manifold(new Mesh({ numProp: 3, vertProperties: new Float32Array(s.pos), triVerts: new Uint32Array(s.tri) })); return m.isEmpty() ? [] : [m]; } catch { open.add(id); return []; }
    });
    const open = new Set<string>(), parts: Record<string, Manifold> = {};
    for (const [id, gs] of Object.entries(src.solids)) {
      if (NOT_PRINTABLE.includes(id)) continue;
      const all = gs.flatMap((g) => solid(g, id, open)); if (!all.length) continue;
      parts[id] = Manifold.union(all);
      await new Promise((r) => setTimeout(r));
    }
    if (src.cut && parts.body) parts.body = parts.body.subtract(solid(src.cut, 'body', open)[0]);
    return { parts, open: [...open], peg: spec.source.type === 'parametric' ? src.plane : null };
  })(); cache.set(modelId, c); c.catch(() => cache.delete(modelId)); }
  return c;
}

/** Vrai si chaque arête est partagée par exactement deux triangles une fois les sommets confondus soudés. */
function watertight(p: Float32Array, ix: Uint32Array): boolean {
  const ids = new Map<string, number>(), v = new Uint32Array(p.length / 3), N = v.length, edges = new Map<number, number>();
  for (let i = 0; i < N; i++) { const k = `${p[i * 3]},${p[i * 3 + 1]},${p[i * 3 + 2]}`, o = ids.get(k); v[i] = o ?? i; if (o === undefined) ids.set(k, i); }
  for (let i = 0; i < ix.length; i += 3) for (let k = 0; k < 3; k++) { const a = v[ix[i + k]], b = v[ix[i + ((k + 1) % 3)]]; if (a === b) return false; const e = a < b ? a * N + b : b * N + a; edges.set(e, (edges.get(e) ?? 0) + 1); }
  for (const n of edges.values()) if (n !== 2) return false;
  return true;
}

/** `length` : longueur finale en mm. `include` : composants conservés. */
export async function preparePrint(modelId: string, include: string[], mode: PrintMode, length: number): Promise<PrintResult> {
  if (!(await manifold().catch(() => null))) return overlapped(modelId, include, mode, length);
  const { Manifold } = await manifold(), { parts, open, peg } = await solidsOf(modelId);
  const ids = Object.keys(parts).filter((id) => include.includes(id));
  if (!ids.length) throw new Error('Aucun composant imprimable dans la sélection.');
  const B = getInstrument(modelId).bounds, real = B.max.y - B.min.y, k = length / real;
  const pieces: PrintPiece[] = []; let dropped = 0, volume = 0;
  const push = (m: Manifold, name: string, z: number | null, part?: string) => {
    const b = m.boundingBox(), o = m.translate([0, 0, -(z ?? b.min[2])]).scale(k);
    // Le STL arrondit les coordonnées : on garde la première simplification dont le résultat arrondi reste étanche.
    let positions!: Float32Array, index!: Uint32Array;
    for (const tol of [0.004, 0.002, 0.008, 0.001, 0.015, 0]) {
      const mesh = (tol ? o.simplify(tol) : o).getMesh(), n = mesh.numProp, V = mesh.vertProperties;
      positions = n === 3 ? new Float32Array(V) : Float32Array.from({ length: (V.length / n) * 3 }, (_, i) => V[Math.floor(i / 3) * n + (i % 3)]);
      index = new Uint32Array(mesh.triVerts);
      if (watertight(positions, index)) break;
    }
    volume += o.volume() / 1000;
    pieces.push({ name, part, positions, index, size: [0, 1, 2].map((i) => (b.max[i] - b.min[i]) * k) as [number, number, number] });
  };
  /** Ne garde que le bloc principal : une pièce flottante ferait échouer l'impression. */
  const main = (m: Manifold) => { const c = m.decompose().sort((a, b) => b.volume() - a.volume()); dropped += c.length - 1; return c[0]; };
  if (mode === 'parts') {
    const z = Math.min(...ids.map((id) => parts[id].boundingBox().min[2]));
    for (const id of ids) push(parts[id], id, z, id);
  } else {
    const all = Manifold.union(ids.map((id) => parts[id]));
    if (mode === 'one' || !parts.body) push(main(all), 'instrument', null);
    else {
      const y = parts.body.boundingBox().max[1] + 14;
      let [neck, body] = all.splitByPlane([0, 1, 0], y);
      if (peg !== null && k * 15 > 3) { // logement pour une goupille en filament de 1,75 mm
        const hole = Manifold.cylinder(16 / k, 0.98 / k, 0.98 / k, 24, true).rotate([90, 0, 0]).translate([0, y, peg + 4]);
        neck = neck.subtract(hole); body = body.subtract(hole);
      }
      push(main(body), 'corps', null); push(main(neck), 'manche', null);
    }
  }
  return { pieces, length: real, volume, dropped, open: open.filter((id) => include.includes(id)) };
}

/** Repli sans WebAssembly : chaque coque est fermée, et les trancheurs fusionnent d'eux-mêmes les volumes qui se chevauchent. */
function overlapped(modelId: string, include: string[], mode: PrintMode, length: number): PrintResult {
  const spec = getSpec(modelId)!, inst = getInstrument(modelId), B = inst.bounds, real = B.max.y - B.min.y, k = length / real, open = new Set<string>();
  const src: Record<string, Geo[]> = spec.source.type === 'parametric' ? buildSolids(spec.source.build).solids : Object.fromEntries(Object.entries(inst.parts).map(([i, v]) => [i, [v.geometry]]));
  const ids = Object.keys(src).filter((id) => include.includes(id) && !NOT_PRINTABLE.includes(id)), groups = mode === 'parts' ? ids.map((i) => [i]) : [ids];
  if (!ids.length) throw new Error('Aucun composant imprimable dans la sélection.');
  const pieces = groups.map((g): PrintPiece => {
    const pos: number[] = [], index: number[] = [], box = new THREE.Box3();
    for (const id of g) for (const geo of src[id]) for (const s of shells(geo)) {
      if (!s.closed) { open.add(id); continue; }
      const o = pos.length / 3; for (let i = 0; i < s.pos.length; i += 3) { box.expandByPoint(new THREE.Vector3(s.pos[i], s.pos[i + 1], s.pos[i + 2])); pos.push(s.pos[i] * k, s.pos[i + 1] * k, (s.pos[i + 2] - B.min.z) * k); }
      for (const t of s.tri) index.push(t + o);
    }
    return { name: mode === 'parts' ? g[0] : 'instrument', part: mode === 'parts' ? g[0] : undefined, positions: new Float32Array(pos), index: new Uint32Array(index), size: box.isEmpty() ? [0, 0, 0] : (box.getSize(new THREE.Vector3()).multiplyScalar(k).toArray() as [number, number, number]) };
  }).filter((p) => p.index.length);
  return { pieces, length: real, volume: 0, dropped: 0, open: [...open], loose: true };
}

export function toStl(p: PrintPiece): ArrayBuffer {
  const n = p.index.length / 3, out = new DataView(new ArrayBuffer(84 + n * 50));
  new TextEncoder().encode('Guitar Lab - unites : mm').forEach((c, i) => out.setUint8(i, c));
  out.setUint32(80, n, true);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0, o = 84; i < n; i++) {
    a.fromArray(p.positions, p.index[i * 3] * 3); b.fromArray(p.positions, p.index[i * 3 + 1] * 3); c.fromArray(p.positions, p.index[i * 3 + 2] * 3);
    u.subVectors(b, a).cross(v.subVectors(c, a)).normalize();
    for (const q of [u, a, b, c]) for (const x of [q.x, q.y, q.z]) { out.setFloat32(o, x, true); o += 4; }
    o += 2;
  }
  return out.buffer;
}
