/**
 * Compose la texture d'un composant : matière → motif → visuels importés.
 * Le canvas contient deux moitiés (face avant | face arrière), dans le même repère mm que la géométrie :
 * un visuel ne peut donc pas sortir des contours des pièces choisies comme masque.
 */
import type { PartStyle } from '../catalog/types';
import type { PartGeometry } from '../models3d/kit';
import { ATLAS_PAD } from '../models3d/kit';
import type { Layer } from '../store/types';
import { getBitmap } from '../services/assets';
import { drawPattern, type Region } from './patterns';
import { WOOD_TILE, woodTile } from './woods';

export const needsCanvas = (s: PartStyle, layers: Layer[]) => !!s.wood || !!s.pattern || layers.length > 0;

export function atlasSize(part: PartGeometry, max: number): [number, number] {
  const w = 2 * (part.box.max.x - part.box.min.x + 2 * ATLAS_PAD), h = part.box.max.y - part.box.min.y + 2 * ATLAS_PAD;
  const k = Math.min(max / Math.max(w, h), 16);
  return [Math.max(8, Math.round((w * k) / 2) * 2), Math.max(8, Math.round(h * k))];
}

export function compose(canvas: HTMLCanvasElement, id: string, part: PartGeometry, style: PartStyle, layers: Layer[], max: number) {
  const [W, H] = atlasSize(part, max);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const ctx = canvas.getContext('2d')!, { box } = part;
  const w = box.max.x - box.min.x + 2 * ATLAS_PAD, h = box.max.y - box.min.y + 2 * ATLAS_PAD, k = H / h;
  for (const face of ['front', 'back'] as const) {
    const flip = face === 'back', u0 = (flip ? -box.max.x : box.min.x) - ATLAS_PAD, y0 = -box.max.y - ATLAS_PAD;
    const R: Region = { x: u0, y: y0, w, h };
    ctx.save();
    ctx.beginPath(); ctx.rect(flip ? W / 2 : 0, 0, W / 2, H); ctx.clip();
    ctx.setTransform(W / 2 / w, 0, 0, k, (flip ? W / 2 : 0) - (u0 * W) / 2 / w, -y0 * k);
    ctx.fillStyle = style.color; ctx.fillRect(R.x, R.y, w, h);
    if (style.wood) {
      const t = woodTile(style.wood), { w: tw, h: th } = WOOD_TILE, ox = (id.length * 37) % tw;
      for (let x = Math.floor((R.x + ox) / tw) * tw - ox; x < R.x + w; x += tw) for (let y = Math.floor(R.y / th) * th; y < R.y + h; y += th) ctx.drawImage(t, x, y, tw + 0.2, th + 0.2);
      if (style.tint > 0) {
        ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = style.tint; ctx.fillRect(R.x, R.y, w, h);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = style.tint * 0.35; ctx.fillRect(R.x, R.y, w, h);
        ctx.globalAlpha = 1;
      }
    }
    if (style.pattern) drawPattern(ctx, style.pattern, R, id, flip, part.outline, style.pattern.assetId ? getBitmap(style.pattern.assetId) : undefined);
    for (const l of layers) {
      const img = getBitmap(l.assetId);
      if (l.face !== face || !img) continue;
      ctx.save();
      ctx.globalAlpha = l.opacity;
      ctx.translate(l.x, -l.y); ctx.rotate((l.rotation * Math.PI) / 180); ctx.scale(l.flip ? -1 : 1, 1);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, -l.w / 2, -l.h / 2, l.w, l.h);
      ctx.restore();
    }
    ctx.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
}
