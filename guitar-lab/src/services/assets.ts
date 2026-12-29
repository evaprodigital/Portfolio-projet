/** Images importées : lecture, mise à l'échelle et cache des bitmaps prêts à dessiner. */
import type { Asset } from '../store/types';

const assets = new Map<string, Asset>(), bitmaps = new Map<string, HTMLImageElement>();
export const getAsset = (id: string) => assets.get(id);
export const getBitmap = (id: string) => bitmaps.get(id);
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

const load = (src: string) => new Promise<HTMLImageElement>((ok, ko) => {
  const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('Image illisible.')); i.src = src;
});
export async function registerAsset(a: Asset) {
  if (assets.has(a.id)) return;
  if (!/^data:image\/(png|jpeg|webp);/.test(a.dataUrl)) throw new Error('Image non prise en charge dans ce projet.');
  bitmaps.set(a.id, await load(a.dataUrl)); assets.set(a.id, a);
}

const MAX = 2400;
export const ACCEPT = 'image/png,image/jpeg,image/svg+xml,.png,.jpg,.jpeg,.svg';
export async function importImage(file: File): Promise<Asset> {
  const svg = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name);
  if (!svg && !/^image\/(png|jpeg)$/.test(file.type)) throw new Error(`« ${file.name} » n'est pas un fichier PNG, JPG ou SVG.`);
  let url: string, w = 0, h = 0;
  if (svg) {
    // Un SVG sans dimensions explicites n'a pas de taille fiable : on la lit dans sa viewBox.
    const doc = new DOMParser().parseFromString(await file.text(), 'image/svg+xml'), el = doc.documentElement;
    if (el.nodeName.toLowerCase() !== 'svg') throw new Error(`« ${file.name} » n'est pas un SVG valide.`);
    const vb = (el.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number);
    w = vb[2] || parseFloat(el.getAttribute('width') ?? '') || 512; h = vb[3] || parseFloat(el.getAttribute('height') ?? '') || 512;
    if (vb.length !== 4) el.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const k = 1600 / Math.max(w, h); w *= k; h *= k;
    el.setAttribute('width', String(w)); el.setAttribute('height', String(h));
    url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(doc)], { type: 'image/svg+xml' }));
  } else url = URL.createObjectURL(file);
  try {
    const img = await load(url);
    w ||= img.naturalWidth; h ||= img.naturalHeight;
    const k = Math.min(1, MAX / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    const a: Asset = { id: uid(), name: file.name.replace(/\.[^.]+$/, ''), w: c.width, h: c.height, dataUrl: file.type === 'image/jpeg' ? c.toDataURL('image/jpeg', 0.92) : c.toDataURL('image/png') };
    await registerAsset(a);
    return a;
  } finally { URL.revokeObjectURL(url); }
}
