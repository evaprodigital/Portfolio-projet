/** Finitions PBR : chaque entrée règle un MeshPhysicalMaterial, sans toucher à sa couleur. */
import * as THREE from 'three';
import type { FinishId } from '../catalog/types';
import { rng } from './noise';

interface FinishDef {
  metalness: number; roughness: number; clearcoat?: number; clearcoatRoughness?: number;
  iridescence?: number; relief?: 'brushed' | 'flakes' | 'fine'; strength?: number; repeat?: number; env?: number;
}
export const FINISH_DEFS: Record<FinishId, FinishDef> = {
  matte: { metalness: 0, roughness: 0.88 },
  satin: { metalness: 0, roughness: 0.48, clearcoat: 0.25, clearcoatRoughness: 0.45 },
  gloss: { metalness: 0, roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.04 },
  metallic: { metalness: 0.65, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.05, relief: 'fine', strength: 0.22, repeat: 2, env: 1.25 },
  glitter: { metalness: 0.85, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.05, relief: 'flakes', strength: 0.95, repeat: 0.8, env: 1.7 },
  pearl: { metalness: 0.25, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, iridescence: 1, relief: 'fine', strength: 0.12, repeat: 0.5, env: 1.2 },
  chrome: { metalness: 1, roughness: 0.07, env: 1.25 },
  brushed: { metalness: 1, roughness: 0.34, relief: 'brushed', strength: 0.55, repeat: 1, env: 1.25 },
};

const reliefs = new Map<string, THREE.CanvasTexture>();
function relief(kind: 'brushed' | 'flakes' | 'fine', repeat: number) {
  const key = kind + repeat;
  let t = reliefs.get(key);
  if (t) return t;
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d')!, r = rng(21);
  ctx.fillStyle = 'rgb(128,128,255)'; ctx.fillRect(0, 0, S, S);
  if (kind === 'brushed') {
    for (let i = 0; i < 5200; i++) {
      const v = 128 + (r() - 0.5) * 150, y = Math.floor(r() * S), x = r() * S, l = 60 + r() * 400;
      ctx.fillStyle = `rgba(128,${v | 0},240,.5)`; ctx.fillRect(x, y, l, 1); ctx.fillRect(x - S, y, l, 1);
    }
  } else { // paillettes : petites facettes orientées au hasard
    const n = kind === 'flakes' ? 5200 : 16000, size = kind === 'flakes' ? 8 : 3.4;
    for (let i = 0; i < n; i++) {
      const a = r() * 6.28, m = r() * 112, x = r() * S, y = r() * S, q = size * (0.5 + r() * 0.7), o = r();
      ctx.fillStyle = `rgb(${(128 + Math.cos(a) * m) | 0},${(128 + Math.sin(a) * m) | 0},${(255 - m * 0.45) | 0})`;
      ctx.beginPath(); for (let k = 0; k < 6; k++) ctx.lineTo(x + q * Math.cos(o + k * 1.047), y + q * Math.sin(o + k * 1.047)); ctx.fill();
    }
  }
  t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.channel = 1; t.anisotropy = 8; t.repeat.setScalar(repeat);
  reliefs.set(key, t);
  return t;
}

export function applyFinish(m: THREE.MeshPhysicalMaterial, id: FinishId) {
  const f = FINISH_DEFS[id];
  m.metalness = f.metalness; m.roughness = f.roughness;
  m.clearcoat = f.clearcoat ?? 0; m.clearcoatRoughness = f.clearcoatRoughness ?? 0;
  m.iridescence = f.iridescence ?? 0; m.iridescenceIOR = 1.7; m.iridescenceThicknessRange = [220, 480];
  m.envMapIntensity = f.env ?? 1;
  m.normalMap = f.relief ? relief(f.relief, f.repeat ?? 1) : null;
  m.normalScale.setScalar(f.strength ?? 1);
  m.needsUpdate = true;
}
