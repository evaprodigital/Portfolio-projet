/** Export SVG : contour vectoriel de chaque composant, en millimètres, calculé depuis la géométrie 3D. */
import { nodeName, partLabel } from '../catalog/parts';
import { WOODS } from '../catalog/presets';
import type { P, PartStyle } from '../catalog/types';
import { hexRgb } from '../engine/noise';
import { getInstrument } from '../models3d';
import type { Doc, Face } from '../store/types';
import { getAsset } from './assets';

export type SvgStyle = 'color' | 'outline' | 'silhouette';
/** Composants cachés par la caisse quand on regarde le dos. */
const FRONT_ONLY = ['pickguard', 'pickups', 'pickup-rings', 'poles', 'frets', 'inlays', 'fretboard', 'nut', 'bridge', 'pins', 'strings', 'knobs', 'rosette', 'top'];
type Geos = { geometry: { getAttribute: (n: string) => { count: number; getX: (i: number) => number; getY: (i: number) => number; getZ: (i: number) => number }; index: { count: number; getX: (i: number) => number } | null }; box: { min: { x: number; y: number }; max: { x: number; y: number } } };

function trace(parts: Geos[], under = Infinity): P[][] {
  const x0 = Math.min(...parts.map((p) => p.box.min.x)), x1 = Math.max(...parts.map((p) => p.box.max.x)), y0 = Math.min(...parts.map((p) => p.box.min.y)), y1 = Math.max(...parts.map((p) => p.box.max.y));
  const k = Math.min(10, Math.sqrt(4e6 / ((x1 - x0) * (y1 - y0)))), W = Math.ceil((x1 - x0) * k) + 6, H = Math.ceil((y1 - y0) * k) + 6;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  const X = (x: number) => (x - x0) * k + 3, Y = (y: number) => (y1 - y) * k + 3;
  for (const { geometry: g } of parts) {
    const p = g.getAttribute('position'), ix = g.index, n = ix ? ix.count : p.count, v = (i: number) => (ix ? ix.getX(i) : i);
    ctx.beginPath();
    for (let i = 0, q = 0; i < n; i += 3) {
      const [a, b, d] = [v(i), v(i + 1), v(i + 2)]; if (Math.min(p.getZ(a), p.getZ(b), p.getZ(d)) > under) continue;
      const ax = X(p.getX(a)), ay = Y(p.getY(a)), bx = X(p.getX(b)), by = Y(p.getY(b)), dx = X(p.getX(d)), dy = Y(p.getY(d));
      const s = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax); if (Math.abs(s) < 1e-4) continue;
      ctx.moveTo(ax, ay); if (s > 0) { ctx.lineTo(bx, by); ctx.lineTo(dx, dy); } else { ctx.lineTo(dx, dy); ctx.lineTo(bx, by); } ctx.closePath();
      if (++q % 400 === 0) { ctx.fill(); ctx.beginPath(); }
    }
    ctx.fill();
  }
  const A = ctx.getImageData(0, 0, W, H).data, f = (x: number, y: number) => A[(y * W + x) * 4 + 3], T = 127.5;
  // Marching squares avec interpolation : précision inférieure au pixel.
  const next = new Map<number, number>(), SEG: Record<number, number[]> = { 1: [3, 0], 2: [0, 1], 3: [3, 1], 4: [1, 2], 5: [3, 0, 1, 2], 6: [0, 2], 7: [3, 2], 8: [2, 3], 9: [2, 0], 10: [0, 1, 2, 3], 11: [2, 1], 12: [1, 3], 13: [1, 0], 14: [0, 3] };
  const edge = (x: number, y: number, e: number) => (e === 0 ? (y * W + x) * 2 : e === 2 ? ((y + 1) * W + x) * 2 : e === 3 ? (y * W + x) * 2 + 1 : (y * W + x + 1) * 2 + 1);
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const m = (f(x, y) > T ? 1 : 0) | (f(x + 1, y) > T ? 2 : 0) | (f(x + 1, y + 1) > T ? 4 : 0) | (f(x, y + 1) > T ? 8 : 0), s = SEG[m];
    if (s) for (let i = 0; i < s.length; i += 2) next.set(edge(x, y, s[i]), edge(x, y, s[i + 1]));
  }
  const point = (e: number): P => {
    const i = e >> 1, x = i % W, y = (i / W) | 0, a = f(x, y), b = e & 1 ? f(x, y + 1) : f(x + 1, y), t = (T - a) / (b - a || 1);
    return [(x + (e & 1 ? 0 : t) + 0.5 - 3) / k + x0, y1 - (y + (e & 1 ? t : 0) + 0.5 - 3) / k];
  };
  const loops: P[][] = [];
  while (next.size) {
    const s = next.keys().next().value!, l: P[] = []; let e: number | undefined = s;
    while (e !== undefined && next.has(e)) { l.push(point(e)); const n: number = next.get(e)!; next.delete(e); e = n; }
    const area = Math.abs(l.reduce((t, a, i) => { const b = l[(i + 1) % l.length]; return t + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
    if (area > 0.12) loops.push(simplify(l, 0.05));
  }
  return loops;
}

/** Douglas-Peucker sur un contour fermé. */
function simplify(l: P[], tol: number): P[] {
  if (l.length < 8) return l;
  let far = 0, m = 0; l.forEach((p, i) => { const d = Math.hypot(p[0] - l[0][0], p[1] - l[0][1]); if (d > m) { m = d; far = i; } });
  const keep = new Uint8Array(l.length + 1), L = [...l, l[0]], stack = [[0, far], [far, l.length]]; keep[0] = keep[far] = 1;
  while (stack.length) {
    const [a, b] = stack.pop()!, [p, q] = [L[a], L[b]], len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1e-9; let w = -1, d = tol;
    for (let i = a + 1; i < b; i++) { const e = Math.abs((q[0] - p[0]) * (L[i][1] - p[1]) - (q[1] - p[1]) * (L[i][0] - p[0])) / len; if (e > d) { d = e; w = i; } }
    if (w > 0) { keep[w] = 1; stack.push([a, w], [w, b]); }
  }
  return l.filter((_, i) => keep[i]);
}

export function fillOf(s: PartStyle): string {
  if (!s.wood) return s.color;
  const w = WOODS.find((x) => x.id === s.wood)!, [a, b, t] = [hexRgb(w.light), hexRgb(w.dark), hexRgb(s.color)];
  return '#' + a.map((v, i) => { const m = v * 0.7 + b[i] * 0.3; return Math.round(m + (((m * t[i]) / 255) * 0.65 + t[i] * 0.35 - m) * s.tint).toString(16).padStart(2, '0'); }).join('');
}
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const cache = new Map<string, P[][]>();

/** `length` : longueur de l'instrument dans le fichier, en mm. */
export function toSvg(doc: Doc, style: SvgStyle, face: Face, length: number): string {
  const inst = getInstrument(doc.modelId), B = inst.bounds, m = 5, flip = face === 'back' ? -1 : 1;
  const ids = Object.keys(inst.parts).filter((id) => doc.parts[id]?.visible && !(face === 'back' && FRONT_ONLY.includes(id)))
    .sort((a, b) => (face === 'front' ? inst.parts[a].box.max.z - inst.parts[b].box.max.z : inst.parts[b].box.min.z - inst.parts[a].box.min.z));
  if (!ids.length) throw new Error('Aucun composant visible à exporter.');
  // La tête et la caisse sont des supports : leurs accessoires se dessinent toujours par-dessus.
  const BASE = face === 'front' ? ['body', 'top', 'neck', 'headstock'] : ['neck', 'headstock', 'body']; ids.sort((a, b) => (BASE.includes(a) ? BASE.indexOf(a) : 9) - (BASE.includes(b) ? BASE.indexOf(b) : 9));
  const traced = (key: string, list: string[]) => { // De dos, les vis et le vibrato de la face avant ne se voient pas.
    const hidden = face === 'back' && key === 'hardware', q = `${doc.modelId}|${key}|${hidden}`; let t = cache.get(q); if (!t) { t = trace(list.map((i) => inst.parts[i]), hidden ? (inst.parts.body?.box.max.z ?? 0) - 8 : Infinity); cache.set(q, t); } return t; };
  const d = (ls: P[][]) => ls.map((l) => `M${l.map(([x, y]) => `${(x * flip).toFixed(2)} ${(-y).toFixed(2)}`).join('L')}Z`).join('');
  const x0 = (flip > 0 ? B.min.x : -B.max.x) - m, w = B.max.x - B.min.x + 2 * m, y0 = -B.max.y - m, h = B.max.y - B.min.y + 2 * m, k = length / (h - 2 * m);
  const defs: string[] = [], body: string[] = [];
  if (style === 'silhouette') { const s = ids.filter((i) => i !== 'strings'); body.push(`<path id="silhouette" d="${d(traced(s.slice().sort().join(), s))}" fill="none" stroke="#000" stroke-width="${0.1 / k}"/>`); }
  else for (const id of ids) {
    const loops = traced(id, [id]), path = d(loops);
    if (!path) continue;
    const title = `<title>${esc(partLabel(id))}</title>`;
    if (style === 'outline') { body.push(`<g id="${esc(nodeName(id))}">${title}<path d="${path}" fill="none" stroke="#000" stroke-width="${(0.1 / k).toFixed(3)}"/></g>`); continue; }
    let g = id === 'top' ? `<path d="${path}" fill="#3a2413"/>` : '';
    g += `<path d="${path}" fill="${fillOf(doc.parts[id])}" fill-rule="evenodd"/>`;
    const ls = doc.layers.filter((l) => l.visible && l.face === face && l.parts.includes(id) && getAsset(l.assetId));
    if (ls.length) {
      defs.push(`<clipPath id="masque-${esc(id)}"><path d="${path}" clip-rule="evenodd"/></clipPath>`);
      g += `<g clip-path="url(#masque-${esc(id)})">${ls.map((l) => `<image href="${getAsset(l.assetId)!.dataUrl}" x="${-l.w / 2}" y="${-l.h / 2}" width="${l.w}" height="${l.h}" preserveAspectRatio="none" opacity="${l.opacity}" transform="translate(${l.x} ${-l.y}) rotate(${l.rotation}) scale(${l.flip ? -1 : 1} 1)"/>`).join('')}</g>`;
    }
    body.push(`<g id="${esc(nodeName(id))}">${title}${g}</g>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${(w * k).toFixed(2)}mm" height="${(h * k).toFixed(2)}mm" viewBox="${x0.toFixed(2)} ${y0.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}"><title>${esc(doc.name)}</title>${defs.length ? `<defs>${defs.join('')}</defs>` : ''}${body.join('')}</svg>`;
}
