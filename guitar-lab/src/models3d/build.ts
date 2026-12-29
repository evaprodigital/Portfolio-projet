/** Construit un instrument complet à partir de sa fiche : une géométrie indépendante par composant. */
import * as THREE from 'three';
import type { InstrumentBuild, P } from '../catalog/types';
import {
  circle, disc, edgeDistance, finish, inside, join, lathe, loft, mirror, movePts, plate, rbox, rod, roundRect, slab, smooth, spline, sweep, tube, prism,
  type Geo, type PartGeometry,
} from './kit';

export interface BuiltInstrument {
  parts: Record<string, PartGeometry>;
  /** Pièces d'habillage non personnalisables (intérieur de caisse). */
  interior?: Geo;
  bounds: THREE.Box3;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const rad = (d: number) => (d * Math.PI) / 180;

export function buildParametric(b: InstrumentBuild): BuiltInstrument {
  const { bag, outline, interior } = construct(b, false);
  const parts: Record<string, PartGeometry> = {}, bounds = new THREE.Box3();
  for (const [id, g] of Object.entries(bag)) {
    parts[id] = finish(g, id === 'body' || id === 'top' ? outline : undefined);
    bounds.union(parts[id].box);
  }
  return { parts, interior, bounds };
}

/** Variante pour l'impression : chaque pièce est un volume fermé, les caisses creuses sont pleines. */
export function buildSolids(b: InstrumentBuild): { solids: Record<string, Geo[]>; cut?: Geo; plane: number } {
  const { bag, cut, plane } = construct(b, true);
  return { solids: bag, cut, plane };
}

function construct(b: InstrumentBuild, solid: boolean) {
  let cut: Geo | undefined;
  const bag: Record<string, Geo[]> = {};
  const add = (id: string, ...g: Geo[]) => void (bag[id] ??= []).push(...g);

  const outline = spline(b.body.mirror ? mirror(b.body.outline) : b.body.outline, 3);
  const hollow = b.body.kind === 'hollow';
  const small = b.scale < 500;
  const fbZ = hollow ? 0 : b.body.carve ? 7 : 5;
  const fbTop = fbZ + b.board.thickness;
  const nutZ = fbTop + (small ? 1.3 : 1.7);
  const saddleZ = hollow ? (small ? 8.5 : 11.5) : b.body.carve ? 18 : 14.5;
  const fretY = (n: number) => b.scale * 2 ** (-n / 12);
  const boardEnd = fretY(b.frets) - (small ? 4 : 7);
  const halfAt = (y: number) => (b.neck.end + ((b.neck.nut - b.neck.end) * (y - boardEnd)) / (b.scale - boardEnd)) / 2;

  /* ---------- Caisse ---------- */
  const carve = b.body.carve ?? 0;
  const front = (x: number, y: number) => {
    let z = 0;
    if (carve) z -= carve * (1 - smooth(edgeDistance(outline, x, y) / 62));
    if (b.body.contour) { const d = -(x + 96) * 0.82 - (y - 10) * 0.57; z -= 15 * smooth(d / 80); }
    return z;
  };
  let interior: Geo | undefined;
  if (hollow) {
    const depth = (_: number, y: number) => {
      const t = (y + 200) / (b.neck.join + 200);
      return -(b.body.thickness + ((b.body.heelThickness ?? b.body.thickness) - b.body.thickness) * t);
    };
    const back = (x: number, y: number) => depth(x, y) - 5 * smooth(edgeDistance(outline, x, y) / 110);
    const hole = circle(b.body.soundhole!.r, 72, 0, b.body.soundhole!.y);
    const top = slab({ outline, holes: [hole], front: () => 0, back: () => -2.8, rf: b.body.edge, grid: 12 });
    add('top', join([top.front, top.side, top.back]));
    const shell = slab({ outline, front: () => -2.8, back, rb: 2, grid: 12 });
    if (solid) {
      const full = slab({ outline, front: () => -1.2, back, rb: 2, grid: 12 }), h = b.body.soundhole!;
      add('body', join([full.front, full.side, full.back]));
      cut = disc(h.r, -b.body.thickness * 0.5, 4, 0.2, 72).translate(0, h.y, 0);
    } else add('body', shell.side, shell.back);
    const inner = slab({ outline: outline.map(([x, y]): P => [x * 0.985, y * 0.985]), front: () => -2.9, back: (x, y) => back(x, y) + 3, grid: 24 });
    interior = join([inner.side, inner.back]);
    const n = interior.getAttribute('normal'); for (let i = 0; i < n.array.length; i++) n.array[i] *= -1;
    interior = finish([interior]).geometry;
    const r = b.body.soundhole!.r, w = small ? 7 : 15, sy = b.body.soundhole!.y;
    for (const [a, c] of [[r + 1.5, r + w * 0.22], [r + w * 0.36, r + w * 0.82], [r + w * 0.94, r + w * 1.1]])
      add('rosette', plate(circle(c, 96, 0, sy), 0, 0.25, 0, [circle(a, 96, 0, sy)]));
  } else {
    const back = (x: number, y: number) => {
      let z = -b.body.thickness;
      if (b.body.contour) { const d = -(x + 62) * 0.9 + (y - 70) * 0.25; z += 16 * smooth(d / 70) * smooth((y + 60) / 70) * smooth((210 - y) / 70); }
      return z;
    };
    const s = slab({ outline, front, back, rf: b.body.edge, rb: b.body.binding ? 5 : b.body.edge, grid: carve || b.body.contour ? 7 : 14 });
    add('body', join([s.front, s.side, s.back]));
  }
  if (b.body.binding) {
    const t = hollow ? 6 : 7, w = small ? 2 : 3.6;
    add('binding', sweep(outline, [[-w, 0.18], [-0.5, 0.18], [0.35, -0.6], [0.35, -t], [-0.2, -t]].map(([o, z]): P => [o, z]), front));
    if (hollow) {
      const bz = (_: number, y: number) => { const k = (y + 200) / (b.neck.join + 200); return -(b.body.thickness + ((b.body.heelThickness ?? b.body.thickness) - b.body.thickness) * k); };
      add('binding', sweep(outline, [[-0.2, 5], [0.35, 5], [0.35, 1.6], [-1.6, -0.35], [-2.8, -0.45]], bz));
    }
  }

  /* ---------- Manche ---------- */
  const neckSection = (w: number, zTop: number, depth: number, pow = 0.9): P[] => {
    const out: P[] = [];
    for (let i = 0; i <= 28; i++) { const a = (i / 28) * Math.PI; out.push([w * Math.cos(a), zTop - depth * Math.sin(a) ** pow]); }
    return out;
  };
  const headT = small ? 11 : 14.5;
  const start = hollow ? b.neck.join : boardEnd;
  const heel = hollow ? (b.body.heelThickness ?? 90) - 8 : 0;
  const secs: { y: number; pts: P[] }[] = [];
  const N = 60;
  for (let i = 0; i <= N; i++) {
    const y = start + ((b.scale + 2 - start) * i) / N, t = i / N;
    let d = b.neck.depth + 4 * (1 - t), w = halfAt(y), pow = 0.9;
    if (hollow) { const k = 1 - smooth((y - start) / (small ? 34 : 62)); d += (heel - d) * k ** 1.6; w *= 1 - 0.28 * k ** 2; pow = 0.9 - 0.35 * k; }
    else if (y < b.neck.join + 40) { const k = 1 - smooth((y - b.neck.join + 10) / 50); d += 8 * k; pow = 0.9 - 0.6 * k; }
    secs.push({ y, pts: neckSection(w, fbZ, d, pow) });
  }
  add('neck', loft(secs));

  const R = b.board.radius;
  const crown = (x: number) => (R ? R - Math.sqrt(R * R - x * x) : 0);
  const boardPts = (w: number): P[] => [[-w, fbZ], ...Array.from({ length: 17 }, (_, i): P => { const x = -w + (2 * w * i) / 16; return [x, fbTop - crown(x)]; }), [w, fbZ]];
  // dessus et flancs séparés pour garder une arête nette
  const ends = [boardEnd, b.scale];
  if (solid) add('fretboard', prism(ends.map((y) => ({ y, pts: boardPts(halfAt(y)).slice(1, -1) })), fbZ - 0.4));
  else {
  add('fretboard', loft(ends.map((y) => ({ y, pts: boardPts(halfAt(y)).slice(1, -1) })), false));
  for (const s of [0, 1]) add('fretboard', loft(ends.map((y) => { const q = boardPts(halfAt(y)); return { y, pts: s ? q.slice(-2) : q.slice(0, 2) }; }), false));
  for (const y of ends) { const q = boardPts(halfAt(y)); add('fretboard', loft([{ y, pts: q }, { y: y + 0.01, pts: q }])); }

  }

  const fw = small ? 0.8 : 1.25, fh = small ? 0.8 : 1.15;
  for (let n = 1; n <= b.frets; n++) {
    const y = fretY(n), w = halfAt(y) - 0.2;
    const sheet = Array.from({ length: 7 }, (_, i) => {
      const a = (i / 6) * Math.PI;
      return { y: y - fw * Math.cos(a), pts: Array.from({ length: 11 }, (_, j): P => { const x = -w + (2 * w * j) / 10; return [x, fbTop - 0.05 - crown(x) + fh * Math.sin(a)]; }) };
    });
    add('frets', solid ? prism(sheet, fbZ + 1) : loft(sheet, false));
  }
  for (const n of b.board.markers) {
    if (n > b.frets) continue;
    const y = (fretY(n) + fretY(n - 1)) / 2, gap = fretY(n - 1) - fretY(n), dbl = n === 12;
    const spots: P[][] = b.board.inlay === 'blocks'
      ? [[[-0.62, -0.3], [0.62, -0.3], [0.54, 0.3], [-0.54, 0.3]].map(([u, v]): P => [u * halfAt(y) * 1.1, y + v * gap])]
      : (dbl ? [-1, 1] : [0]).map((k) => circle(small ? 2.2 : 3.1, 28, (k * halfAt(y)) / 2, y));
    for (const o of spots) {
      const wide = b.board.inlay === 'blocks' ? o.flatMap((p, i): P[] => { const q = o[(i + 1) % o.length]; return Array.from({ length: 10 }, (_, j): P => [p[0] + ((q[0] - p[0]) * j) / 10, p[1] + ((q[1] - p[1]) * j) / 10]); }) : o;
      const s = slab({ outline: wide, front: (x) => fbTop - crown(x) + 0.12, back: () => fbZ + 1, grid: b.board.inlay === 'blocks' ? 5 : 0 });
      add('inlays', join(solid ? [s.front, s.side, s.back] : [s.front, s.side]));
    }
  }
  add('nut', rbox(b.neck.nut + 0.6, small ? 3.5 : 5, nutZ - fbZ + 1.2, 0.8).translate(0, b.scale + (small ? 1.6 : 2.3), (nutZ + fbZ) / 2 + 0.4));

  /* ---------- Tête et mécaniques ---------- */
  const k = b.head.size, posts: THREE.Vector3[] = [];
  const A = rad(b.head.angle), pivot = fbZ - (b.head.angle ? 0 : 3.5);
  const M = new THREE.Matrix4().makeTranslation(0, b.scale + (small ? 2.5 : 4), pivot).multiply(new THREE.Matrix4().makeRotationX(-A));
  const put = (g: Geo) => g.applyMatrix4(M);
  const hn = b.neck.nut / 2;
  let headPts: P[], slots: P[][] = [];
  if (b.head.shape === 'inline') {
    const n = b.strings, step = (n === 4 ? 34 : 26) * k, len = 34 * k + step * (n - 1), sx0 = -hn + 4.2, dx = (b.neck.nut - 8.4) / (n - 1);
    const ex = (y: number) => sx0 - 13.5 * Math.sqrt(k) + ((y - 34 * k) / step) * dx;
    headPts = spline([
      [-hn, -5], [-hn - 1, 4], [ex(22 * k) - 1, 18 * k], [ex(40 * k), 40 * k], [ex(len * 0.5), len * 0.5], [ex(len * 0.8), len * 0.8], [ex(len), len], [ex(len) + 7, len + 18 * k],
      [ex(len) + 24 * k, len + 27 * k], [hn + 17 * k, len + 17 * k], [hn + 20 * k, len - 4 * k], [hn + 11 * k, len - 24 * k], [hn + 13 * k, len * 0.55], [hn + 9 * k, len * 0.3], [hn + 2, 12 * k], [hn, -5],
    ], 2);
    for (let i = 0; i < n; i++) {
      const y = 34 * k + i * step, x = sx0 + i * dx;
      tuner(x, y, ex(y) - 1, -1, n === 4 ? 1.35 : 1);
    }
  } else if (b.head.shape === 'crown') {
    headPts = spline(mirror(([[0, 158], [17, 161], [35, 168], [46, 154], [42, 114], [38, 74], [35, 36], [24, 12], [hn / k, -5]] as P[]).map(([x, y]): P => [x * k, y * k]).reverse().reduce<P[]>((a, p) => [...a, p], [[0, -5 * k]])), 2);
    const per = b.strings / 2, ys = per === 3 ? [42, 80, 118] : [54, 106];
    for (const s of [-1, 1]) ys.forEach((y) => tuner(s * 25 * k, y * k, s * (34 + (y - 36) * 0.1) * k, s, small ? 0.8 : 1));
    if (b.strings === 6) posts.splice(0, 6, posts[0], posts[1], posts[2], posts[5], posts[4], posts[3]);
    else posts.splice(0, 4, posts[0], posts[1], posts[3], posts[2]);
  } else {
    headPts = spline(mirror([[0, -5], [hn, -5], [28, 12], [35, 30], [36, 90], [37, 162], [29, 184], [14, 180], [0, 188]]), 2);
    slots = [-1, 1].map((s) => movePts(roundRect(13, 122, 6.4, 8), s * 16.5, 92));
    for (const s of [-1, 1]) for (const y of [48, 92, 136]) {
      add('tuners', put(rod(V(s * 7, y, -7), V(s * 27, y, -7), 4)));
      add('tuners', put(rod(V(s * 34, y, -7), V(s * 41, y, -7), 2.2)), put(rbox(3, 13, 10, 1).translate(s * 38, y, -7)));
      add('tuners', put(rod(V(s * 41, y - 5, -7), V(s * 41, y - 5, -24), 1.8)));
      add('tuner-buttons', put(rbox(5, 15, 18, 2.4).translate(s * 41, y - 5, -31)));
    }
    for (const s of [-1, 1]) add('tuners', put(rbox(1.6, 112, 11, 0.6).translate(s * 37.6, 92, -7)));
    for (const [s, y, o] of [[-1, 48, -2], [-1, 92, 0], [-1, 136, 2], [1, 136, -2], [1, 92, 0], [1, 48, 2]]) posts.push(V(s * 16.5 + o * 0.8, y, -3).applyMatrix4(M));
  }
  add('headstock', put(plate(headPts, -headT, 0, 1.2, slots)));

  function tuner(x: number, y: number, edge: number, s: number, q: number) {
    add('tuners', put(lathe([[0, 0], [5.6, 0], [5.6, 1], [4.8, 1.6], [3, 1.6], [3, 7.2], [2.5, 7.8], [2.5, 9], [3, 9.6], [3, 11.6], [2.4, 12.2], [0, 12.2]]).scale(q, q, small ? 0.8 : 1).translate(x, y, 0)));
    add('tuners', put(rbox(16 * q, 15 * q, 10, 3.5).translate(x + s * 1.5, y, -headT - 4.4)));
    add('tuners', put(rod(V(x, y, -headT - 5), V(edge + s * 9 * q, y, -headT - 5), 2.1 * q)), put(lathe([[0, 0], [3.6, 0], [3.6, 2.5], [2.4, 3.6], [0, 3.6]]).rotateY((s * Math.PI) / 2).scale(q, q, q).translate(edge + s * 4 * q, y, -headT - 5)));
    const key = new THREE.SphereGeometry(1, 28, 18); const kp = key.getAttribute('position');
    for (let i = 0; i < kp.count; i++) { // aplat bombé d'une clé de mécanique
      const px = kp.getX(i), py = kp.getY(i), pz = kp.getZ(i);
      kp.setXYZ(i, Math.sign(px) * Math.abs(px) ** 0.8 * 9.5, Math.sign(py) * Math.abs(py) ** 0.8 * (9 + px * 1.6 * s), Math.sign(pz) * Math.abs(pz) ** 0.7 * 3.4);
    }
    key.computeVertexNormals();
    add('tuner-buttons', put(key.scale(q, q, q).translate(edge + s * 17 * q, y, -headT - 5)));
    posts.push(V(x, y, 8.4 * (small ? 0.8 : 1)).applyMatrix4(M));
  }

  /* ---------- Chevalet et cordes ---------- */
  const xs = Array.from({ length: b.strings }, (_, i) => -b.bridgeSpacing / 2 + (b.bridgeSpacing * i) / (b.strings - 1));
  const nx = Array.from({ length: b.strings }, (_, i) => (-hn + (small ? 4.5 : 3.8)) + ((b.neck.nut - (small ? 9 : 7.6)) * i) / (b.strings - 1));
  const gaugeAt = (i: number) => (b.gauge[1] + ((b.gauge[0] - b.gauge[1]) * i) / (b.strings - 1)) / 2;
  let anchor = (i: number) => V(xs[i], -20, 4);
  const screw = (x: number, y: number, z: number, r = 2.6) => {
    add('hardware', lathe([[0, z], [r, z], [r * 0.85, z + 0.8], [r * 0.3, z + 1.2], [r * 0.25, z + 0.5], [0, z + 0.5]], false, 20).translate(x, y, 0));
  };
  if (b.bridge === 'tremolo') {
    add('bridge', plate(movePts(roundRect(84, 42, 5), 0, -9), 0, 4, 1.2));
    xs.forEach((x, i) => {
      const z = saddleZ - gaugeAt(i);
      add('bridge', rbox(9.6, 25, 5, 1.2).translate(x, -10, 5.9), rbox(9.6, 7, z - 5, 1.8).translate(x, 0, (z + 5) / 2));
      for (const s of [-2.6, 2.6]) add('hardware', disc(1.3, 7.5, z + 0.4, 0.3, 12).translate(x + s, -5, 0));
      add('hardware', rod(V(x, -22, 6.4), V(x, -29, 6.4), 1.6));
    });
    for (let i = 0; i < 6; i++) screw(-35 + i * 14, 9.4, 4, 2.4);
    anchor = (i) => V(xs[i], -17, 7);
    add('hardware', tube([V(37, -4, 4), V(37, -4, 16), V(44, 8, 24), V(58, 50, 30), V(66, 98, 34), V(68, 128, 36)], 2.6));
    add('knobs', lathe([[0, 0], [2.8, 0], [4, 5], [4.2, 14], [3, 18], [0, 19]], true, 24).rotateX(-Math.PI / 2 - 0.1).translate(68, 126, 36));
  } else if (b.bridge === 'plate') {
    add('bridge', plate(movePts(roundRect(88, 88, 3), 0, 18), 0, 2.4, 0.5));
    for (const s of [-1, 1]) add('bridge', rbox(2, 88, 9, 0.7).translate(s * 43, 18, 4.5));
    add('bridge', rbox(88, 2, 9, 0.7).translate(0, -25, 4.5));
    for (let j = 0; j < 3; j++) add('hardware', rod(V((xs[2 * j] + xs[2 * j + 1]) / 2 - 8.6, 0, saddleZ - 5), V((xs[2 * j] + xs[2 * j + 1]) / 2 + 8.6, 0, saddleZ - 5), 4.2, 24));
    for (const x of xs) add('hardware', rod(V(x, -4, 7.5), V(x, -27, 7.5), 1.2));
    for (const [x, y] of [[-38, -16], [38, -16], [-38, 54], [38, 54]]) screw(x, y, 2.4);
    anchor = (i) => V(xs[i], -22, 3);
  } else if (b.bridge === 'tom') {
    add('bridge', plate(roundRect(92, 11, 5.4, 10), 8, saddleZ - 3, 1), plate(movePts(roundRect(104, 14, 6.9, 12), 0, -44), 7, 19, 4));
    xs.forEach((x, i) => add('bridge', rbox(7, 7, 5, 1.6).translate(x, 0, saddleZ - 3.2 - gaugeAt(i))));
    for (const s of [-1, 1]) {
      add('hardware', disc(5.5, -2, 8, 0.8).translate(s * 39, 0, 0), disc(4, 8, saddleZ - 1.4, 0.6).translate(s * 39, 0, 0));
      add('hardware', disc(7.5, -2, 7, 0.8).translate(s * 43, -44, 0), disc(5.4, 18, 20.4, 0.9).translate(s * 43, -44, 0));
    }
    anchor = (i) => V(xs[i], -38, 13);
  } else if (b.bridge === 'bass') {
    add('bridge', plate(movePts(roundRect(84, 60, 3), 0, -14), 0, 3, 0.8), rbox(84, 4, 14, 1).translate(0, -42, 7));
    xs.forEach((x, i) => {
      add('bridge', rod(V(x - 8.5, 0, saddleZ - 6.5), V(x + 8.5, 0, saddleZ - 6.5), 5 - gaugeAt(i) * 0.4, 28));
      add('hardware', rod(V(x, -4, 8), V(x, -46, 8), 1.6));
    });
    for (const [x, y] of [[-34, 10], [0, 10], [34, 10]]) screw(x, y, 3);
    anchor = (i) => V(xs[i], -40, 8);
  } else if (b.bridge === 'pin') {
    add('bridge', plate(spline(mirror([[0, -32], [30, -29], [54, -19], [80, -15], [84, 0], [78, 11], [44, 14], [0, 15]]), 2), 0, 8, 3));
    add('nut', rbox(80, 3, 7, 1.2).rotateZ(rad(-2)).translate(0, 0, 7.2));
    anchor = (i) => V(xs[i], -13, 8);
    xs.forEach((x) => add('pins', lathe([[0, 7], [2.7, 7], [4, 9], [4.2, 10.4], [3, 12.4], [0, 13.2]], true, 24).translate(x, -15.5, 0)));
  } else {
    const q = small ? 0.5 : 1, w = small ? 64 : 188, tb = small ? 50 : 84;
    add('bridge', plate(movePts(roundRect(w, 29 * (small ? 0.75 : 1), 3), 0, -6), 0, small ? 3 : 4, 1.4));
    add('bridge', rbox(tb, 11 * (q + 0.3), small ? 6 : 9, 1.2).translate(0, small ? -11 : -14, small ? 3 : 4.5), rbox(tb, 8 * (q + 0.2), small ? 6 : 8.5, 1.2).translate(0, 0, small ? 3 : 4.2));
    add('nut', rbox(tb - 4, small ? 2 : 2.8, 6, 0.9).translate(0, 0, saddleZ - 3.6));
    const tz = small ? 5 : 8;
    anchor = (i) => V(xs[i], small ? -7 : -8, tz - 1.4);
    xs.forEach((x, i) => add('strings', rod(V(x, small ? -7 : -8, tz - 1), V(x, small ? -15 : -20, tz + 1.4), gaugeAt(i), 8), rod(V(x - 1.6, small ? -15 : -20, tz + 1.4), V(x + 2, small ? -7 : -8.5, tz + 1.4), gaugeAt(i), 8)));
  }
  for (let i = 0; i < b.strings; i++) {
    const r = gaugeAt(i), bend = new THREE.SphereGeometry(r, 8, 6), z = hollow || b.bridge === 'tom' ? saddleZ - 0.4 : saddleZ;
    const s = V(xs[i], 0, z), n = V(nx[i], b.scale + 2, nutZ), p = posts[i];
    const off = b.head.shape === 'slotted' ? 0 : p.x < n.x - 1 || b.head.shape === 'inline' ? 2.9 : -2.9;
    const q = V(p.x + off, p.y, p.z);
    add('strings', rod(anchor(i), s, r, 8), rod(s, n, r, 10), rod(n, q, r, 8), bend.clone().translate(s.x, s.y, s.z), bend.clone().translate(n.x, n.y, n.z));
    if (b.head.shape !== 'slotted') for (let t = 0; t < 3; t++) { const tor = new THREE.TorusGeometry(2.9, r, 6, 24); add('strings', tor.translate(0, 0, 8.4 * (small ? 0.8 : 1) - t * 2 * r - 0.1).applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, 0).multiply(M).setPosition(0, 0, 0)).translate(...(new THREE.Vector3().subVectors(p, V(0, 0, 8.4 * (small ? 0.8 : 1)).applyMatrix4(M.clone().setPosition(0, 0, 0))).toArray() as [number, number, number]))); }
    else { const tor = new THREE.TorusGeometry(4.1, r, 6, 24).rotateY(Math.PI / 2); for (let t = 0; t < 3; t++) add('strings', tor.clone().translate(p.x + (t - 1) * 2 * r, p.y, p.z - 4)); }
  }

  /* ---------- Pickguard, micros, réglages ---------- */
  const guardZ = b.pickguard ? (hollow ? 1 : carve ? 8 : 2.4) : 0;
  if (b.pickguard) {
    const o = spline(b.pickguard, 2.5);
    add('pickguard', plate(o, hollow ? 0 : carve ? 5.8 : -0.2, guardZ, hollow ? 0.5 : 1));
    if (carve) add('hardware', rod(V(78, 70, 6), V(112, 66, -3), 1.8));
    else if (!hollow) {
      const c = o.reduce((s, q) => [s[0] + q[0] / o.length, s[1] + q[1] / o.length], [0, 0]);
      for (let i = 0; i < 11; i++) {
        const q = o[Math.floor(((i + 0.4) / 11) * o.length)], l = Math.hypot(c[0] - q[0], c[1] - q[1]);
        const x = q[0] + ((c[0] - q[0]) / l) * 7, y = q[1] + ((c[1] - q[1]) / l) * 7;
        if (Math.abs(x) > 32) screw(x, y, guardZ - 0.2, 2.2);
      }
    }
  }
  const guardShape = b.pickguard ? spline(b.pickguard, 2.5) : null;
  /** Hauteur de la surface sous un bouton : pickguard s'il passe dessous, caisse sinon. */
  const floorAt = (x: number, y: number) => (guardShape && !carve && inside(guardShape, x, y) ? guardZ : front(x, y));
  for (const p of b.pickups) {
    const a = rad(p.angle ?? 0), top = Math.min(saddleZ - 3.6, fbTop + 1);
    const at = (g: Geo) => g.rotateZ(a).translate(0, p.y, 0);
    const poles = (dy: number, spacing: number, r: number, dx = 0, n = b.strings) => {
      for (let i = 0; i < n; i++) add('poles', at(disc(r, top - 1, top + 0.5, 0.35, 18).translate(dx - (spacing * (n - 1)) / 2 + spacing * i, dy, 0)));
    };
    if (p.type === 'single') {
      add('pickups', at(plate(roundRect(p.poles === 'hidden' ? 72 : 70, 18, 8.9, 12), 0, top, 2)));
      if (p.poles !== 'hidden') poles(0, 10.3, 2.4);
    } else if (p.type === 'humbucker') {
      add('pickup-rings', at(plate(roundRect(90, 45, 4), -3, 6, 1.2)));
      add('pickups', at(plate(roundRect(69, 37, 4), 4, top, 2)));
      poles(-9.5, 9.8, 2.3);
      for (const s of [-1, 1]) screw(s * 40.5, p.y, 6, 2);
    } else if (p.type === 'soapbar') {
      add('pickups', at(plate(roundRect(92, 40, 12, 10), 0, top, 2.4)));
      poles(0, 10.3, 2.4);
    } else {
      for (const s of [-1, 1]) {
        add('pickups', at(plate(movePts(roundRect(56, 28, 3), s * 27, -s * 15), 0, top, 2)));
        for (const u of [-1, 1]) for (const v of [-1, 1]) add('poles', at(disc(2.4, top - 1, top + 0.6, 0.35, 18).translate(s * 27 + u * 9.5 + v * 4, -s * 15, 0)));
      }
    }
  }
  for (const [x, y] of b.knobs) {
    const z = floorAt(x, y) - 0.3;
    add('knobs', lathe([[0, 0], [11.5, 0], [11.5, 1.6], [9.8, 3], [8.8, 13], [8, 14], [6.2, 14], [5.8, 13.4], [0, 13.4]], false, 40).translate(x, y, z));
    if (!solid) for (let i = 0; i < 20; i++) { const t = (i / 20) * 2 * Math.PI; add('knobs', rod(V(x + 9.7 * Math.cos(t), y + 9.7 * Math.sin(t), z + 3), V(x + 8.8 * Math.cos(t), y + 8.8 * Math.sin(t), z + 12.8), 0.55, 6)); }
  }
  if (b.switch) {
    const [x, y] = b.switch, z = floorAt(x, y);
    add('hardware', disc(7, z - 1, z + 1.4, 0.4).translate(x, y, 0), disc(4.6, z, z + 4, 0.6, 6).translate(x, y, 0), rod(V(x, y, z + 2), V(x + 4, y + 2, z + 13), 1.7));
    add('knobs', new THREE.SphereGeometry(3.4, 20, 14).scale(1, 1, 1.2).translate(x + 4.8, y + 2.4, z + 15));
  }
  if (b.jack === 'side') {
    // prise jack sur la tranche, côté réglages
    const i = outline.reduce((m, q, j) => (Math.hypot(q[0] - 150, q[1] + 78) < Math.hypot(outline[m][0] - 150, outline[m][1] + 78) ? j : m), 0);
    const q = outline[i], l = Math.hypot(q[0], q[1] + 20), dir = V(q[0] / l, (q[1] + 20) / l, 0), z = -b.body.thickness / 2 - (carve ? 4 : 0);
    const g = join([disc(13, -8, 2, 0.6), lathe([[4.2, 1.4], [7, 1.4], [7, 5], [4.6, 5], [4.2, 1.4]])]);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), dir));
    add('hardware', g.translate(q[0], q[1], z));
  }
  // attaches de courroie
  if (!small) {
    const strap = lathe([[0, -1], [6.5, -1], [6.5, 1], [3.6, 2.5], [3.2, 7], [5.6, 9.5], [5.2, 11], [0, 11.6]], true, 28);
    const low = outline.reduce((m, q) => (Math.abs(q[0]) < 8 && q[1] < m[1] ? q : m), [0, 999] as P);
    add('hardware', strap.clone().rotateX(Math.PI / 2).translate(low[0], low[1], -b.body.thickness / 2));
    if (!hollow) { const hi = outline.filter((q) => q[0] < -50).reduce((m, q) => (q[1] > m[1] ? q : m)); add('hardware', strap.clone().rotateX(-Math.PI / 2).translate(hi[0] , hi[1], -b.body.thickness / 2 - 3)); }
  }

  return { bag, outline, interior, cut, plane: hollow ? -8 : fbZ - 8 };
}
