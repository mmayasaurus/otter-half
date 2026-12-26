import { describe, expect, it } from 'vitest';
import { buildIndex, resolveRound, startBattle } from '@/kits/rpg-engine';
import type { BattleState, Effect, Unit } from '@/kits/rpg-engine';
import core from './core';
import fixture from './fixture';
import { fx } from './index';
import { gateParty } from './testing';

/** What this kit's data takes for granted about the engine. If one of these fails, the skill texts are no longer true. */
const looseningWith = (effects: Effect[], marks: readonly ('soaked' | 'lit')[]) => {
  const mine = structuredClone(core);
  mine.skills.find((s) => s.id === 'wc-wring-out')!.effects = effects;
  const index = buildIndex(mine, [fixture]);
  const s: BattleState = startBattle(index.encounter('fx0-granny'), gateParty(index, 5, 'lightkeeper', 'whipcord'), index, 'k');
  const f = s.units.find((u) => u.side === 'foe')!;
  f.marks = marks.map((id) => ({ id, turns: 3, by: 'a' }));
  const next = resolveRound(s, { a: { use: 'guard', targets: ['a'] }, b: { use: 'wc-wring-out', targets: [f.uid] } }, index, 'k');
  const after = next.state.units.find((u) => u.uid === f.uid) as Unit;
  return { lost: f.hp - after.hp, cashed: next.events.filter((e) => e.t === 'mark' && e.op === 'cash').length, left: after.marks.map((m) => m.id) };
};
const { cash, hit } = fx;

describe('the engine contract', () => {
  it('cashes one mark per target per action, however many the skill could cash', () => {
    const both = [cash('soaked'), cash('lit'), hit(100)];
    const none = looseningWith(both, []);
    const one = looseningWith(both, ['soaked']);
    const two = looseningWith(both, ['soaked', 'lit']);
    expect([none.cashed, one.cashed, two.cashed]).toEqual([0, 1, 1]);
    expect(one.lost).toBeGreaterThan(none.lost);
    expect(two.lost).toBe(one.lost);
    expect(two.left).toHaveLength(1);
  });
  it('cashes before it loosens, so the bonus counts for the same move', () => {
    expect(looseningWith([cash('soaked'), hit(100)], ['soaked']).lost).toBeGreaterThan(looseningWith([hit(100)], ['soaked']).lost);
  });
});
