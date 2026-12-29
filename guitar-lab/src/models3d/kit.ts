/** Boîte à outils géométrique : contours, dalles à bords arrondis, pièces tournées, balayages. Unités : mm. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import Delaunator from 'delaunator';
import type { P } from '../catalog/types';

export type Geo = THREE.BufferGeometry;
type Height = (x: number, y: number) => number;

export const smooth = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
const area = (p: P[]) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);

/** Contour lisse fermé, toujours dans le sens trigonométrique. */
export function spline(pts: P[], step = 3): P[] {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal');
  c.arcLengthDivisions = 1200;
  const n = Math.max(24, Math.round(c.getLength() / step));
  const out = c.getSpacedPoints(n).slice(0, -1).map((v): P => [v.x, v.y]);
  return area(out) < 0 ? out.reverse() : out;
}
export const mirror = (half: P[]): P[] => [...half, ...half.slice(1, -1).reverse().map(([x, y]): P => [-x, y])];

export function roundRect(w: number, h: number, r: number, seg = 6): P[] {
  const R = Math.min(r, w / 2 - 0.01, h / 2 - 0.01), out: P[] = [];
  const cs: [number, number, number][] = [[w / 2 - R, h / 2 - R, 0], [-w / 2 + R, h / 2 - R, 1], [-w / 2 + R, -h / 2 + R, 2], [w / 2 - R, -h / 2 + R, 3]];
  for (const [cx, cy, q] of cs) for (let i = 0; i <= seg; i++) {
    const a = ((q + i / seg) * Math.PI) / 2;
    out.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]);
  }
  return out;
}
export const circle = (r: number, n = 64, cx = 0, cy = 0): P[] =>
  Array.from({ length: n }, (_, i): P => [cx + r * Math.cos((i / n) * 2 * Math.PI), cy + r * Math.sin((i / n) * 2 * Math.PI)]);
export const movePts = (pts: P[], x: number, y: number, a = 0): P[] =>
  pts.map(([u, v]) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)]);

const densify = (p: P[], max: number): P[] => p.flatMap((a, i) => {
  const b = p[(i + 1) % p.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / max));
  return Array.from({ length: n }, (_, k): P => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
});
function normals2(p: P[]): P[] {
  return p.map((_, i) => {
    const a = p[(i - 1 + p.length) % p.length], b = p[(i + 1) % p.length];
    const tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
    return [ty / l, -tx / l];
  });
}
export function inside(p: P[], x: number, y: number) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++)
    if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
  return c;
}
export function edgeDistance(p: P[], x: number, y: number) {
  let m = Infinity;
  for (const [a, b] of p) { const d = (a - x) ** 2 + (b - y) ** 2; if (d < m) m = d; }
  return Math.sqrt(m);
}

export function makeGeo(pos: number[], nor: number[], idx: number[]): Geo {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/** Surface réglée entre anneaux successifs. */
function strip(rings: { p: number[]; n: number[] }[], closed = true): Geo {
  const N = rings[0].p.length / 3, idx: number[] = [];
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < (closed ? N : N - 1); i++) {
    const a = k * N + i, b = k * N + ((i + 1) % N);
    idx.push(a, b, a + N, b, b + N, a + N);
  }
  return makeGeo(rings.flatMap((r) => r.p), rings.flatMap((r) => r.n), idx);
}

export interface SlabOpts { outline: P[]; holes?: P[][]; front: Height; back: Height; rf?: number; rb?: number; grid?: number }

/** Dalle à contour libre : faces en relief, bords arrondis, trous. Chaque face est rendue séparément. */
export function slab({ outline: rawOutline, holes: rawHoles = [], front, back, rf = 0, rb = 0, grid = 0 }: SlabOpts) {
  const outline = rawOutline.filter((p, i, l) => { const q = l[(i + l.length - 1) % l.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.3; });
  const holes = rawHoles.map((h) => densify(h, 4));
  const nrm = normals2(outline);
  const inset = (d: number[]): P[] => outline.map(([x, y], i) => [x - nrm[i][0] * d[i], y - nrm[i][1] * d[i]]);
  /** Rayon d'arrondi par point : réduit là où le contour est plus serré que l'arrondi, pour éviter tout croisement. */
  const radii = (r: number): number[] => {
    if (!r) return outline.map(() => 0);
    let R = outline.map(([x, y], i) => {
      let d = r; for (let k = 0; k < 12 && edgeDistance(outline, x - nrm[i][0] * d, y - nrm[i][1] * d) < d * 0.985; k++) d *= 0.8; return d;
    });
    if (R.some((v) => v < r)) for (let k = 0; k < 8; k++) R = R.map((v, i) => Math.min(v, (R[(i + 1) % R.length] + R[(i - 1 + R.length) % R.length]) / 2));
    return R;
  };
  const Rf = radii(rf), Rb = radii(rb);

  const face = (H: Height, s: 1 | -1, r: number, R: number[]): Geo => {
    const geos: Geo[] = [];
    const grad = (x: number, y: number) => {
      const e = 0.6, v = new THREE.Vector3(-(H(x + e, y) - H(x - e, y)) / (2 * e), -(H(x, y + e) - H(x, y - e)) / (2 * e), 1);
      return v.normalize().multiplyScalar(s);
    };
    if (r > 0) {
      const K = 6;
      geos.push(strip(Array.from({ length: K + 1 }, (_, k) => {
        const a = (k / K) * (Math.PI / 2), pts = inset(R.map((v) => v * (1 - Math.cos(a))));
        const p: number[] = [], n: number[] = [];
        pts.forEach(([x, y], i) => {
          p.push(x, y, H(x, y) - s * (R[i] - R[i] * Math.sin(a)));
          const g = grad(x, y).multiplyScalar(Math.sin(a));
          const v = new THREE.Vector3(nrm[i][0] * Math.cos(a) + g.x, nrm[i][1] * Math.cos(a) + g.y, g.z).normalize();
          n.push(v.x, v.y, v.z);
        });
        return { p, n };
      })));
    }
    const rim = inset(R), pts: P[] = [...rim, ...holes.flat()];
    if (grid) {
      const xs = rim.map((q) => q[0]), ys = rim.map((q) => q[1]);
      let row = 0;
      for (let y = Math.min(...ys); y < Math.max(...ys); y += grid * 0.866, row++)
        for (let x = Math.min(...xs) + (row % 2) * grid * 0.5; x < Math.max(...xs); x += grid)
          if (inside(rim, x, y) && edgeDistance(rim, x, y) > grid * 0.55 && holes.every((h) => !inside(h, x, y) && edgeDistance(h, x, y) > grid * 0.4)) pts.push([x, y]);
    }
    // Micro-décalage réservé au maillage : lève l'ambiguïté des points alignés sans déplacer la surface.
    const jit = pts.map(([x, y], i): P => [x + 0.0012 * Math.sin(i * 12.9898), y + 0.0012 * Math.sin(i * 78.233)]);
    const jRim = jit.slice(0, rim.length); let at = rim.length;
    const jHoles = holes.map((h) => jit.slice(at, (at += h.length)));
    const tri = Delaunator.from(jit).triangles, idx: number[] = [];
    for (let i = 0; i < tri.length; i += 3) {
      const [a, b, c] = [jit[tri[i]], jit[tri[i + 1]], jit[tri[i + 2]]];
      const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3;
      if (inside(jRim, cx, cy) && jHoles.every((h) => !inside(h, cx, cy))) idx.push(tri[i], tri[i + 1], tri[i + 2]);
    }
    const p: number[] = [], n: number[] = [];
    for (const [x, y] of pts) { p.push(x, y, H(x, y)); const g = grad(x, y); n.push(g.x, g.y, g.z); }
    geos.push(makeGeo(p, n, idx));
    return join(geos);
  };

  const wall = (pts: P[], nn: P[], a: (x: number, y: number, i: number) => number, b: (x: number, y: number, i: number) => number, sign: number) =>
    strip([a, b].map((h) => ({ p: pts.flatMap(([x, y], i) => [x, y, h(x, y, i)]), n: nn.flatMap(([x, y]) => [x * sign, y * sign, 0]) })));

  const side = join([
    wall(outline, nrm, (x, y, i) => front(x, y) - Rf[i], (x, y, i) => back(x, y) + Rb[i], 1),
    ...holes.map((h) => { const ccw = area(h) > 0 ? h : [...h].reverse(); return wall(ccw, normals2(ccw), front, back, -1); }),
  ]);
  return { front: face(front, 1, rf, Rf), side, back: face(back, -1, rb, Rb) };
}
/** Dalle plate complète entre z0 et z1. */
export const plate = (outline: P[], z0: number, z1: number, r = 0.6, holes?: P[][]): Geo => {
  const s = slab({ outline: area(outline) < 0 ? [...outline].reverse() : outline, holes, front: () => z1, back: () => z0, rf: r, rb: 0 });
  return join([s.front, s.side, s.back]);
};

/** Pièce tournée d'axe z. Profil [rayon, z] de bas en haut ; `soft` lisse les arêtes. */
export function lathe(profile: P[], soft = false, seg = 36): Geo {
  const turn = (p: P[]) => new THREE.LatheGeometry(p.map(([r, z]) => new THREE.Vector2(Math.max(r, 1e-4), z)), seg).rotateX(Math.PI / 2) as Geo;
  return soft ? turn(profile) : join(profile.slice(1).map((b, i) => turn([profile[i], b])));
}
export const disc = (r: number, z0: number, z1: number, bevel = 0.5, seg = 36): Geo =>
  lathe([[0, z0], [r, z0], [r, z1 - bevel], [r - bevel, z1], [0, z1]], false, seg);
export const rbox = (w: number, h: number, d: number, r = 1): Geo => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
export function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, seg = 10): Geo {
  const d = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}
export function tube(pts: THREE.Vector3[], r: number): Geo {
  const S = 40, N = 12, g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), S, r, N), p = g.getAttribute('position');
  const cap = (k: number) => {
    const ring = Array.from({ length: N }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, k * (N + 1) + i));
    const c = ring.reduce((a, v) => a.add(v), new THREE.Vector3()).divideScalar(N), n = new THREE.Vector3().subVectors(k ? pts.at(-1)! : pts[0], k ? pts.at(-2)! : pts[1]).normalize();
    return makeGeo([c, ...ring].flatMap((v) => v.toArray()), Array(N + 1).fill(n.toArray()).flat(), ring.flatMap((_, i) => [0, i + 1, ((i + 1) % N) + 1]));
  };
  return join([g, cap(0), cap(S)]);
}

/** Balayage d'un profil (décalage vers l'extérieur, z) le long d'un contour fermé. */
export function sweep(outline: P[], open: P[], zAt: Height = () => 0): Geo {
  const profile = [...open, open[0]]; // profil refermé : la pièce est un volume
  const nrm = normals2(outline), geos: Geo[] = [];
  for (let k = 0; k + 1 < profile.length; k++) {
    const [a, b] = [profile[k], profile[k + 1]], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), no = -dz / l, nz = dx / l;
    geos.push(strip([a, b].map(([o, z]) => ({
      p: outline.flatMap(([x, y], i) => [x + nrm[i][0] * o, y + nrm[i][1] * o, z + zAt(x, y)]),
      n: nrm.flatMap(([x, y]) => [x * no, y * no, nz]),
    }))));
  }
  return join(geos);
}

/** Loft : sections ouvertes successives [x,z][] placées en y, normales lissées. */
export function loft(sections: { y: number; pts: P[] }[], caps = true): Geo {
  const N = sections[0].pts.length, pos: number[] = [], idx: number[] = [];
  for (const s of sections) for (const [x, z] of s.pts) pos.push(x, s.y, z);
  for (let k = 0; k + 1 < sections.length; k++) for (let i = 0; i + 1 < N; i++) {
    const a = k * N + i; idx.push(a, a + 1, a + N, a + 1, a + N + 1, a + N);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const out: Geo[] = [g];
  if (caps) for (const [s, dir] of [[sections[0], -1], [sections[sections.length - 1], 1]] as const) {
    const cx = s.pts.reduce((t, q) => t + q[0], 0) / N, cz = s.pts.reduce((t, q) => t + q[1], 0) / N;
    const p = [cx, s.y, cz, ...s.pts.flatMap(([x, z]) => [x, s.y, z])], id: number[] = [];
    for (let i = 1; i < N; i++) id.push(0, i, i + 1);
    out.push(makeGeo(p, Array(N + 1).fill([0, dir, 0]).flat(), [...id, 0, N, 1]));
  }
  if (caps) { // face plate reliant le dernier point de chaque section au premier
    const e = new THREE.BufferGeometry(), q: number[] = [], t: number[] = [];
    for (const s of sections) for (const [x, z] of [s.pts[N - 1], s.pts[0]]) q.push(x, s.y, z);
    for (let k = 0; k + 1 < sections.length; k++) t.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2);
    e.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); e.setIndex(t); e.computeVertexNormals(); out.push(e);
  }
  return join(out);
}

/** Volume plein entre une nappe de sections et un plan z. */
export function prism(sections: { y: number; pts: P[] }[], z: number): Geo {
  const N = sections[0].pts.length, S = sections.length, pos: number[] = [], idx: number[] = [], rim: number[] = [];
  for (const flat of [false, true]) for (const s of sections) for (const [x, h] of s.pts) pos.push(x, s.y, flat ? z : h);
  const quad = (a: number, b: number, c: number, d: number) => idx.push(a, b, c, a, c, d);
  for (let k = 0; k + 1 < S; k++) for (let i = 0; i + 1 < N; i++) {
    const a = k * N + i, o = S * N; quad(a, a + 1, a + N + 1, a + N); quad(o + a + N, o + a + N + 1, o + a + 1, o + a);
  }
  for (let i = 0; i < N; i++) rim.push(i);
  for (let k = 1; k < S; k++) rim.push(k * N + N - 1);
  for (let i = N - 2; i >= 0; i--) rim.push((S - 1) * N + i);
  for (let k = S - 2; k > 0; k--) rim.push(k * N);
  rim.forEach((a, i) => { const b = rim[(i + 1) % rim.length], o = S * N; quad(b, a, o + a, o + b); });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const h = g.toNonIndexed(); h.computeVertexNormals(); return h;
}

export function join(geos: Geo[]): Geo {
  const clean = geos.map((g) => {
    const h = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(h.attributes)) if (k !== 'position' && k !== 'normal') h.deleteAttribute(k);
    h.morphAttributes = {};
    return h;
  });
  return clean.length === 1 ? clean[0] : mergeGeometries(clean)!;
}

export interface PartGeometry { geometry: Geo; box: THREE.Box3; outline?: P[] }
export const ATLAS_PAD = 1.5;

/**
 * Étape finale commune à toutes les pièces (paramétriques ou GLB) :
 * - uv  : atlas mm → moitié gauche = face avant, moitié droite = face arrière vue de dos ;
 * - uv1 : coordonnées répétées en mm pour les micro-reliefs (brossé, paillettes).
 */
export function finish(geos: Geo[], outline?: P[]): PartGeometry {
  const g = join(geos);
  const p = g.getAttribute('position') as THREE.BufferAttribute, n = g.getAttribute('normal') as THREE.BufferAttribute;
  g.computeBoundingBox();
  const box = g.boundingBox!.clone(), W = box.max.x - box.min.x + 2 * ATLAS_PAD, H = box.max.y - box.min.y + 2 * ATLAS_PAD;
  const uv = new Float32Array(p.count * 2), uv1 = new Float32Array(p.count * 2);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3(), M = new THREE.Vector3(), v = new THREE.Vector3();
  for (let t = 0; t < p.count; t += 3) {
    A.fromBufferAttribute(p, t); B.fromBufferAttribute(p, t + 1); C.fromBufferAttribute(p, t + 2);
    N.subVectors(B, A).cross(M.subVectors(C, A)).normalize();
    M.set(0, 0, 0); for (let k = 0; k < 3; k++) M.add(v.fromBufferAttribute(n, t + k));
    if (N.dot(M) < 0) { // sens des faces aligné sur les normales
      for (const at of [p, n]) for (let c = 0; c < 3; c++) {
        const q = at.array[(t + 1) * 3 + c]; at.array[(t + 1) * 3 + c] = at.array[(t + 2) * 3 + c]; at.array[(t + 2) * 3 + c] = q;
      }
      N.negate();
    }
    const isFront = N.z > -0.02, ax = Math.abs(N.x), ay = Math.abs(N.y), az = Math.abs(N.z);
    for (let k = t; k < t + 3; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      const u = isFront ? (x - box.min.x + ATLAS_PAD) / W : (box.max.x - x + ATLAS_PAD) / W;
      uv[k * 2] = u * 0.5 + (isFront ? 0 : 0.5);
      uv[k * 2 + 1] = (y - box.min.y + ATLAS_PAD) / H;
      const [s, r] = az >= ax && az >= ay ? [x, y] : ax > ay ? [z, y] : [x, z];
      uv1[k * 2] = s / 40; uv1[k * 2 + 1] = r / 40;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
  g.computeBoundingSphere();
  return { geometry: g, box, outline };
}
