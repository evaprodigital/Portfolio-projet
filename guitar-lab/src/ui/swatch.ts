import type { CSSProperties } from 'react';
import { WOODS } from '../catalog/presets';
import type { FinishId, PartStyle, WoodId } from '../catalog/types';
import { woodTile } from '../engine/woods';

const urls = new Map<WoodId, string>();
export function woodUrl(id: WoodId) {
  let u = urls.get(id);
  if (!u) { const c = document.createElement('canvas'); c.width = 96; c.height = 72; c.getContext('2d')!.drawImage(woodTile(id), 0, 0, 340, 255, 0, 0, 96, 72); u = c.toDataURL('image/jpeg', 0.8); urls.set(id, u); }
  return u;
}
export const partSwatch = (s: PartStyle): CSSProperties => {
  if (!s.wood) return { background: s.color };
  const w = WOODS.find((x) => x.id === s.wood)!.light;
  return { background: s.tint ? `color-mix(in srgb, ${s.color} ${s.tint * 80}%, ${w})` : w };
};
export const finishBall: Record<FinishId, string> = {
  gloss: 'radial-gradient(circle at 34% 26%,#fff 0 9%,#0000 13%),radial-gradient(circle at 40% 34%,#c8ccd0,#4e5358)',
  satin: 'radial-gradient(circle at 36% 28%,#e8eaec,#8d9297 55%,#54595e)',
  matte: 'radial-gradient(circle at 40% 34%,#a9adb1,#7d8286)',
  metallic: 'radial-gradient(circle at 34% 26%,#fff 0 7%,#0000 16%),radial-gradient(circle at 42% 38%,#dfe5ea 5%,#7f8a94 45%,#2f353b)',
  glitter: 'radial-gradient(#fff 22%,#0000 26%) 0 0/5px 5px,radial-gradient(#ffffffa0 22%,#0000 26%) 2px 3px/7px 7px,radial-gradient(circle at 40% 34%,#a5abb1,#454a50)',
  pearl: 'radial-gradient(circle at 34% 26%,#fff 0 8%,#0000 20%),conic-gradient(from 40deg,#e9d8e6,#cfe4e4,#e8e6d0,#d3d8ee,#e9d8e6)',
  chrome: 'linear-gradient(#f9fafb 0 30%,#aab0b6 46%,#2b2f33 52%,#8d949a 70%,#e6e9eb)',
  brushed: 'repeating-linear-gradient(#ffffff38 0 1px,#0000001f 1px 2px),linear-gradient(100deg,#8f959b,#dfe2e5 45%,#7d8389)',
};
