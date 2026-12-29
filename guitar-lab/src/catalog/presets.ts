import type { FinishId, PatternId, WoodId } from './types';

export const FINISHES: { id: FinishId; label: string }[] = [
  { id: 'gloss', label: 'Brillant' },
  { id: 'satin', label: 'Satiné' },
  { id: 'matte', label: 'Mat' },
  { id: 'metallic', label: 'Métallisé' },
  { id: 'glitter', label: 'Pailleté' },
  { id: 'pearl', label: 'Nacré' },
  { id: 'chrome', label: 'Chromé' },
  { id: 'brushed', label: 'Brossé' },
];

export const WOODS: { id: WoodId; label: string; light: string; dark: string; grain: number; flame?: boolean; pores?: number }[] = [
  { id: 'maple', label: 'Érable', light: '#e9c891', dark: '#d3a565', grain: 0.35 },
  { id: 'flame', label: 'Érable flammé', light: '#e8c07e', dark: '#b87c38', grain: 0.3, flame: true },
  { id: 'alder', label: 'Aulne', light: '#cf9d69', dark: '#ad7746', grain: 0.5 },
  { id: 'ash', label: 'Frêne', light: '#e3c08a', dark: '#a87b46', grain: 1, pores: 0.5 },
  { id: 'mahogany', label: 'Acajou', light: '#94502f', dark: '#66301a', grain: 0.6, pores: 1 },
  { id: 'rosewood', label: 'Palissandre', light: '#6b3f2a', dark: '#2f1810', grain: 1, pores: 0.8 },
  { id: 'ebony', label: 'Ébène', light: '#2b2522', dark: '#151110', grain: 0.6, pores: 0.4 },
  { id: 'spruce', label: 'Épicéa', light: '#eed19c', dark: '#d6ab68', grain: 0.8 },
  { id: 'cedar', label: 'Cèdre', light: '#c78350', dark: '#9d5a30', grain: 0.8 },
  { id: 'koa', label: 'Koa', light: '#b8743a', dark: '#6f3d1b', grain: 0.9, flame: true, pores: 0.5 },
];

export const PATTERNS: { id: PatternId; label: string; color: string }[] = [
  { id: 'sunburst', label: 'Sunburst', color: '#1d0d08' },
  { id: 'fade', label: 'Dégradé', color: '#16181d' },
  { id: 'stripes', label: 'Rayures', color: '#ffffff' },
  { id: 'checker', label: 'Damier', color: '#111111' },
  { id: 'dots', label: 'Pois', color: '#ffffff' },
  { id: 'waves', label: 'Vagues', color: '#ffffff' },
  { id: 'marble', label: 'Marbre', color: '#ffffff' },
  { id: 'camo', label: 'Camouflage', color: '#3d4a2c' },
  { id: 'splatter', label: 'Projections', color: '#111111' },
  { id: 'tortoise', label: 'Écaille', color: '#2b0f08' },
];

export const PALETTES: { name: string; colors: string[] }[] = [
  { name: 'Laques', colors: ['#f4efe2', '#111214', '#c5281c', '#e2572b', '#f0b429', '#9fd3c0', '#4fa3b8', '#1f4e8c', '#20453a', '#e79aa5', '#6b2d4f', '#8a8d90'] },
  { name: 'Métaux', colors: ['#e8eaec', '#c9c4ba', '#e2b659', '#d08b62', '#3a3c40', '#7d8a96'] },
];
