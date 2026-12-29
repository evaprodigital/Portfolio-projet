/** Charge un modèle GLB/GLTF et le ramène à la même structure que les modèles maison. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PARTS } from '../catalog/parts';
import { paint } from '../catalog/style';
import type { PartStyle } from '../catalog/types';
import { finish, type Geo, type PartGeometry } from './kit';
import type { BuiltInstrument } from './build';

/** `guitar-body`, `Guitar_Body.001` ou `body` → `body` ; sinon le nom du nœud devient un composant à part entière. */
export function partIdFromNames(names: string[]): string {
  for (const raw of names) {
    const s = raw.toLowerCase().replace(/[._]\d+$/, '').replace(/_/g, '-').replace(/^guitar-/, '');
    if (PARTS[s]) return s;
  }
  return names.find(Boolean)?.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'piece';
}

/** Couleur de départ : celle du matériau, ou la moyenne de sa texture. */
function colorOf(m: THREE.MeshStandardMaterial): string {
  const img = m.map?.image as CanvasImageSource | undefined;
  if (!img) return m.color ? `#${m.color.getHexString()}` : '#c9c4ba';
  const c = document.createElement('canvas'); c.width = c.height = 16;
  const x = c.getContext('2d')!; x.drawImage(img, 0, 0, 16, 16);
  const d = x.getImageData(0, 0, 16, 16).data, s = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += d[i + k] / 256;
  return '#' + s.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}

export async function parseGlb(data: ArrayBuffer): Promise<{ built: BuiltInstrument; defaults: Record<string, PartStyle> }> {
  const { scene } = await new GLTFLoader().parseAsync(data.slice(0), '');
  scene.updateMatrixWorld(true);
  const bag: Record<string, Geo[]> = {}, defaults: Record<string, PartStyle> = {};
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const names: string[] = []; for (let p: THREE.Object3D | null = m; p; p = p.parent) names.push(p.name);
    const id = partIdFromNames(names), g = m.geometry.clone();
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    // Attributs entrelacés ou quantifiés → Float32 simples
    const out = new THREE.BufferGeometry();
    for (const k of ['position', 'normal']) {
      const a = g.getAttribute(k), f = new Float32Array(a.count * 3);
      for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); }
      out.setAttribute(k, new THREE.BufferAttribute(f, 3));
    }
    if (g.index) out.setIndex(g.index);
    (bag[id] ??= []).push(out.applyMatrix4(m.matrixWorld));
    const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial;
    defaults[id] ??= paint(colorOf(mat), mat.metalness > 0.8 ? 'chrome' : mat.roughness > 0.7 ? 'matte' : 'satin');
  });
  if (!Object.keys(bag).length) throw new Error('Ce fichier ne contient aucun objet 3D.');
  const box = new THREE.Box3();
  for (const gs of Object.values(bag)) for (const g of gs) { g.computeBoundingBox(); box.union(g.boundingBox!); }
  const s = 1000 / (box.max.y - box.min.y || 1), c = box.getCenter(new THREE.Vector3());
  const parts: Record<string, PartGeometry> = {}, bounds = new THREE.Box3();
  for (const [id, gs] of Object.entries(bag)) {
    parts[id] = finish(gs.map((g) => g.translate(-c.x, -c.y, -c.z).scale(s, s, s)));
    bounds.union(parts[id].box);
  }
  return { built: { parts, bounds }, defaults };
}
