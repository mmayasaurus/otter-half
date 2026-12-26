import { describe, expect, it } from 'vitest';
import { buildIndex, resolveRound, startBattle } from '@/kits/rpg-engine';
import type { Id } from '@/kits/rpg-engine';
import core from './core';
import fixture from './fixture';
import { gateParty } from './testing';

const index = buildIndex(core, [fixture]);
const ROUNDS = 12;

/** What one Loose End does by itself while both heroes stand guard: per round, the move and the rule behind it. */
function alone(id: Id): { use: Id; rule: number | undefined }[] {
  const { snarl: _, ...plain } = index.encounter('fx0-sock-and-sulk');
  let s = startBattle({ ...plain, foes: [id], level: 12 }, gateParty(index, 12, 'breakwater', 'whipcord'), index, 'cards');
  for (const u of s.units) u.hp = u.maxHp = 1_000_000;                    // nobody sits down, and nothing is ever half undone
  return Array.from({ length: ROUNDS }, () => {
    const r = resolveRound(s, { a: { use: 'guard', targets: ['a'] }, b: { use: 'guard', targets: ['b'] } }, index, 'cards');
    s = r.state;
    const act = r.events.find((e) => e.t === 'act' && !['a', 'b'].includes(e.uid));
    return act?.t === 'act' ? { use: act.use, rule: act.byRule } : { use: '', rule: undefined };
  });
}
const claims = (phrase: string) =>
  core.looseEnds.flatMap((e) => core.extras.cards[e.id]!.flatMap((card, rule) => (card.startsWith(phrase) ? [[e.id, rule, card] as const] : [])));
const fired = (id: Id, rule: number) => alone(id).flatMap((x, i) => (x.rule === rule ? [i + 1] : []));

/** The cards are how two people plan a round, so a rhythm on a card has to be the rhythm of the engine. */
describe('rule cards keep their word', () => {
  it.each(claims('Every other round'))('%s, rule %i: %s', (id, rule) => {
    expect(fired(id, rule)).toEqual([2, 4, 6, 8, 10, 12]);
  });
  it.each(claims('After each commotion'))('%s, rule %i: %s', (id, rule) => {
    const loud = alone(id).flatMap((x, i) => (x.use === 'mv-commotion' && i + 2 <= ROUNDS ? [i + 2] : []));
    expect(loud.length).toBeGreaterThan(1);
    expect(fired(id, rule)).toEqual(loud);
  });
  it('finds both kinds of claim', () => {
    expect(claims('Every other round').length).toBeGreaterThan(10);
    expect(claims('After each commotion').map(([id]) => id)).toEqual(['le-overthinker', 'le-kettle-left-on']);
  });
});
