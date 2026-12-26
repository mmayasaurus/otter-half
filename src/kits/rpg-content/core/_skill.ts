import type { CallingId, Effect, SkillDef, Speed } from '@/kits/rpg-engine';

type Row = [
  id: string, name: string, unlock: number, cost: 1 | 2 | 3, speed: Speed, target: SkillDef['target'], glyph: string, desc: string,
  effects: Effect[], path?: string,
];

/** One Calling's twelve skills, a row each. */
export const skillsOf = (calling: CallingId, rows: Row[]): SkillDef[] =>
  rows.map(([id, name, unlock, cost, speed, target, glyph, desc, effects, path]) => ({
    id, name, desc, icon: `sk-${glyph}-${calling}`, calling, unlock, ...(path ? { path } : {}), cost, speed, target, effects,
  }));
