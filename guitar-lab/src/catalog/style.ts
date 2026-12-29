import type { FinishId, PartStyle, PatternStyle, WoodId } from './types';

const base = { tint: 0, pattern: null, visible: true, locked: false };
export const paint = (color: string, finish: FinishId = 'gloss', pattern: PatternStyle | null = null): PartStyle =>
  ({ ...base, color, wood: null, finish, pattern });
export const wood = (id: WoodId, finish: FinishId = 'satin', color = '#b5482a', tint = 0, pattern: PatternStyle | null = null): PartStyle =>
  ({ ...base, color, wood: id, tint, finish, pattern });
export const pattern = (id: PatternStyle['id'], color: string, scale = 1, opacity = 1, angle = 0): PatternStyle =>
  ({ id, color, scale, opacity, angle });
