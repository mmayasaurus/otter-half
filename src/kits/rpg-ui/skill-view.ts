import type { Effect, MarkId, SkillDef } from '@/kits/rpg-engine';

const ORDER: readonly MarkId[] = ['soaked', 'warmed', 'snagged', 'dizzy', 'listening', 'lit'];

/** Every mark a skill can leave and cash, including the ones inside a cash or a condition. */
export function skillMarks(s: SkillDef): { applies: MarkId[]; cashes: MarkId[] } {
  const applies = new Set<MarkId>();
  const cashes = new Set<MarkId>();
  const walk = (effects: readonly Effect[] | undefined): void => {
    for (const e of effects ?? []) {
      if (e.op === 'mark') applies.add(e.mark);
      else if (e.op === 'cash') {
        cashes.add(e.mark);
        walk(e.then);
      } else if (e.op === 'if') {
        walk(e.then);
        walk(e.else);
      }
    }
  };
  walk(s.effects);
  return { applies: ORDER.filter((m) => applies.has(m)), cashes: ORDER.filter((m) => cashes.has(m)) };
}
