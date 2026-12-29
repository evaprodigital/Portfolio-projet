/** Essences de bois générées par calcul : 160 × 320 mm par tuile, raccordables. */
import { WOODS } from '../catalog/presets';
import type { WoodId } from '../catalog/types';
import { hexRgb, valueNoise } from './noise';

export const WOOD_TILE = { w: 160, h: 320 };
const cache = new Map<WoodId, HTMLCanvasElement>();

export function woodTile(id: WoodId): HTMLCanvasElement {
  const hit = cache.get(id);
  if (hit) return hit;
  const w = WOODS.find((x) => x.id === id)!, W = 512, H = 1024;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d')!, img = ctx.createImageData(W, H), d = img.data;
  const s = WOODS.indexOf(w) * 97 + 11;
  const warp = valueNoise(s, 4, 3), band = valueNoise(s + 1, 26, 2), fine = valueNoise(s + 2, 170, 6), pore = valueNoise(s + 3, 256, 34), fl = valueNoise(s + 4, 5, 22), fl2 = valueNoise(s + 5, 9, 40);
  const [a, b] = [hexRgb(w.light), hexRgb(w.dark)];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H, wx = warp(u * 4, v * 3) - 0.5;
    const t0 = band(u * 26 + wx * 5, v * 2), t1 = fine(u * 170 + wx * 10, v * 6);
    let t = t0 * t0 * 0.75 * w.grain + t1 * 0.32 * w.grain;
    if (w.pores) { const q = pore(u * 256 + wx * 12, v * 34); if (q > 0.78) t += (q - 0.78) * 2.6 * w.pores; }
    let k = 1;
    if (w.flame) { const f = fl(u * 5 + wx, v * 22 + wx * 2.5) * 0.65 + fl2(u * 9, v * 40) * 0.35; k = 0.8 + 0.42 * f; t += (0.5 - f) * 0.5; }
    t = Math.min(1, Math.max(0, t));
    const i = (y * W + x) * 4;
    for (let n = 0; n < 3; n++) d[i + n] = Math.min(255, (a[n] + (b[n] - a[n]) * t) * k);
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  cache.set(id, c);
  return c;
}
