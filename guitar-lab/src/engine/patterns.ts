/** Motifs dessinés en mm dans le repère de la pièce (y vers le bas). Chaque motif ne peint que sa couleur secondaire. */
import type { PatternStyle, P } from '../catalog/types';
import { edgeDistance, inside } from '../models3d/kit';
import { hexRgb, rng, valueNoise } from './noise';

export interface Region { x: number; y: number; w: number; h: number }
const fields = new Map<string, HTMLCanvasElement>();

function field(key: string, w: number, h: number, alpha: (x: number, y: number) => number, color: string) {
  const k = `${key}|${color}`;
  let c = fields.get(k);
  if (c) return c;
  c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d')!, img = ctx.createImageData(w, h), [r, g, b] = hexRgb(color);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b;
    img.data[i + 3] = 255 * Math.min(1, Math.max(0, alpha(x, y)));
  }
  ctx.putImageData(img, 0, 0);
  if (fields.size > 40) fields.delete(fields.keys().next().value!);
  fields.set(k, c);
  return c;
}

const distCache = new WeakMap<P[], Float32Array>();
const DW = 120;
/** Distance au bord de la pièce, pour que le sunburst épouse son contour. */
function edgeField(outline: P[], R: Region) {
  let d = distCache.get(outline);
  const dh = Math.round((DW * R.h) / R.w);
  if (!d) {
    d = new Float32Array(DW * dh);
    const o = outline.filter((_, i) => i % 2 === 0);
    for (let j = 0; j < dh; j++) for (let i = 0; i < DW; i++) {
      const x = R.x + ((i + 0.5) / DW) * R.w, y = -(R.y + ((j + 0.5) / dh) * R.h);
      d[j * DW + i] = inside(o, x, y) ? edgeDistance(o, x, y) : 0;
    }
    distCache.set(outline, d);
  }
  return { d, dh };
}

export function drawPattern(ctx: CanvasRenderingContext2D, p: PatternStyle, R: Region, key: string, flip: boolean, outline?: P[], image?: CanvasImageSource & { width: number; height: number }) {
  const { scale: s, color } = p;
  ctx.save();
  ctx.globalAlpha *= p.opacity;
  ctx.fillStyle = ctx.strokeStyle = color;
  const cx = R.x + R.w / 2, cy = R.y + R.h / 2, D = Math.hypot(R.w, R.h);
  if (p.id === 'sunburst') {
    if (outline) {
      const src: Region = flip ? { ...R, x: -(R.x + R.w) } : R;
      const { d, dh } = edgeField(outline, src);
      const c = field(`sun${key}${s}`, DW, dh, (x, y) => { const t = Math.max(0, 1 - d[y * DW + x] / (62 * s)); return t * t * (3 - 2 * t) * 1.25; }, color);
      if (flip) ctx.scale(-1, 1);
      ctx.drawImage(c, src.x, src.y, src.w, src.h);
    } else {
      ctx.translate(cx, cy); ctx.scale(R.w / 2, R.h / 2);
      const g = ctx.createRadialGradient(0, 0, Math.max(0, 0.75 - 0.35 * s), 0, 0, 1.1);
      g.addColorStop(0, color + '00'); g.addColorStop(1, color);
      ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2);
    }
    ctx.restore(); return;
  }
  ctx.translate(cx, cy); ctx.rotate((p.angle * Math.PI) / 180);
  const half = D / 2 + 2;
  switch (p.id) {
    case 'fade': {
      const a = Math.abs(Math.cos((p.angle * Math.PI) / 180)) * R.h + Math.abs(Math.sin((p.angle * Math.PI) / 180)) * R.w;
      const g = ctx.createLinearGradient(0, (-a / 2) * s, 0, (a / 2) * s);
      g.addColorStop(0, color + '00'); g.addColorStop(1, color);
      ctx.fillStyle = g; ctx.fillRect(-half, -half, D + 4, D + 4); break;
    }
    case 'stripes': { const w = 14 * s; for (let x = -Math.ceil(half / w / 2) * 2 * w - w / 2; x < half; x += 2 * w) ctx.fillRect(x, -half, w, D + 4); break; }
    case 'checker': { const w = 18 * s, n = Math.ceil(half / w); for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) if ((i + j) & 1) ctx.fillRect(i * w, j * w, w + 0.05, w + 0.05); break; }
    case 'dots': { const w = 22 * s, n = Math.ceil(half / w); ctx.beginPath(); for (let i = -n; i <= n; i++) for (let j = -2 * n; j <= 2 * n; j++) { const x = (i + (j & 1 ? 0.5 : 0)) * w, y = j * w * 0.5; ctx.moveTo(x + w * 0.2, y); ctx.arc(x, y, w * 0.2, 0, 7); } ctx.fill(); break; }
    case 'waves': {
      const w = 60 * s, st = 16 * s; ctx.lineWidth = st * 0.42;
      for (let y = -Math.ceil(half / st) * st; y < half; y += st) { ctx.beginPath(); for (let x = -half; x <= half; x += 3) { const v = y + Math.sin((x / w) * 2 * Math.PI) * 9 * s; x === -half ? ctx.moveTo(x, v) : ctx.lineTo(x, v); } ctx.stroke(); }
      break;
    }
    case 'splatter': {
      const r = rng(7), n = Math.min(900, Math.round((D * D) / (190 * s * s)));
      for (let i = 0; i < n; i++) {
        const x = (r() - 0.5) * D, y = (r() - 0.5) * D, q = (0.6 + r() ** 7 * 15) * s;
        ctx.beginPath(); ctx.arc(x, y, q, 0, 7); ctx.fill();
        if (q > 3 * s) for (let k = 0; k < 9; k++) { const a = r() * 6.28, l = q * (1.1 + r() * 1.3); ctx.beginPath(); ctx.arc(x + Math.cos(a) * l, y + Math.sin(a) * l, q * (0.08 + r() * 0.2), 0, 7); ctx.fill(); }
      }
      break;
    }
    case 'marble': case 'camo': case 'tortoise': {
      const T = 300 * s, id = p.id, seed = id === 'marble' ? 3 : id === 'camo' ? 5 : 9;
      const a = valueNoise(seed, 8, 8), b = valueNoise(seed + 1, 16, 16), e = valueNoise(seed + 2, 48, 48), S = 512;
      const c = field(id, S, S, (x, y) => {
        const u = x / S, v = y / S, n = a(u * 8, v * 8) * 0.55 + b(u * 16, v * 16) * 0.3 + e(u * 48, v * 48) * 0.15;
        if (id === 'marble') { const q = Math.abs(n - 0.5); return Math.max(0, 1 - q * 26) * 0.95 + Math.max(0, 0.28 - q * 1.4); }
        if (id === 'camo') return (n - 0.52) * 60;
        return (n - 0.45) * 6;
      }, color);
      const n = Math.ceil(half / T);
      for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) ctx.drawImage(c, i * T, j * T, T + 0.2, T + 0.2);
      break;
    }
    case 'custom': if (image) {
      const w = 120 * s, h = (w * image.height) / image.width, n = Math.min(60, Math.ceil(half / w)), m = Math.min(60, Math.ceil(half / h));
      for (let i = -n; i < n; i++) for (let j = -m; j < m; j++) ctx.drawImage(image, i * w, j * h, w + 0.1, h + 0.1);
    }
  }
  ctx.restore();
}
