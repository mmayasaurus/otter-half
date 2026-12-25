import { describe, expect, it } from 'vitest';
import { highRoll } from './fixtures/highRoll';
import { peekDraw } from './fixtures/peekDraw';
import { both, pebbles } from './fixtures/pebbles';
import type { AnyTableGame } from './machine';
import { fuzzSelfPlay, replay } from './testing';

const run = (game: AnyTableGame, rules: unknown = {}, games = 20) => fuzzSelfPlay(game, { games, rules, seed: 'fuzz', maxCommits: 200 });
/** The fixture with something broken in it. */
const bad = (over: Partial<AnyTableGame>): AnyTableGame => ({ ...(pebbles as AnyTableGame), ...over });
const pile = { pile: 9 };

describe('fuzzSelfPlay', () => {
  it('finishes every game of the fixtures', () => {
    const dice = run(highRoll, { sides: 6 }, 500);
    expect(dice.finished).toBe(500);
    expect(dice.wins[0] + dice.wins[1]).toBe(500);
    expect(Math.min(...dice.wins)).toBeGreaterThan(150);
    expect(run(peekDraw, {}, 200).finished).toBe(200);
    expect(run(pebbles, { pile: 21, again: 2, blocks: 3 }, 200).finished).toBe(200);
    expect(run(both).longest).toBe(2);
  });
  it('is repeatable', () => expect(run(peekDraw)).toEqual(run(peekDraw)));
  it('counts games that do not end instead of throwing', () => {
    expect(fuzzSelfPlay(pebbles, { games: 5, rules: { pile: 50 }, seed: 'x', maxCommits: 3 })).toMatchObject({ finished: 0, longest: 3 });
  });
  it('runs the game’s own invariant', () => {
    expect(() => fuzzSelfPlay(pebbles, { games: 1, rules: pile, seed: 'x', maxCommits: 50, invariant: (s) => expect(s.pile).toBeGreaterThan(1) })).toThrow();
  });

  it.each<[string, RegExp, Partial<AnyTableGame>]>([
    ['apply changes its input', /law 1.*changed its input/, { apply: (s, m, seat) => { const r = pebbles.apply(s, m, seat); s.pile -= 1; return r; } }],
    ['the state is not JSON', /law 1.*\$\.when/, { setup: (r, c, x) => ({ ...pebbles.setup(r, c, x), when: undefined }) }],
    ['apply is random', /law 2/, { apply: (() => { let n = 0; return (s: never, m: never, seat: 0 | 1) => { const r = pebbles.apply(s, m, seat); return { ...r, state: { ...r.state, n: n++ } }; }; })() }],
    ['toMove is null without an outcome', /law 4.*no outcome/, { outcome: () => null }],
    ['an outcome while somebody is to move', /law 4.*toMove is/, { toMove: (s) => s.turn }],
    ['no legal move for the seat to move', /law 4.*no legal move/, { legalMoves: () => [] }],
    ['legal moves for the wrong seat', /law 4.*not empty/, { legalMoves: (s) => (s.pile ? [{ take: 1 }] : []) }],
    ['the wrong seat may play', /law 6.*accepted/, { apply: (s, m) => pebbles.apply(s, m, s.turn) }],
    ['an ordinary error for an illegal move', /law 6.*instead of/, { apply: (s, m, seat) => { if (s.turn !== seat) throw new Error('no'); return pebbles.apply(s, m, seat); } }],
    ['viewFor is not idempotent', /law 8/, { viewFor: (s) => ({ ...s, pile: s.pile + 1 }) }],
    ['describe has nothing to say', /law 9/, { describe: () => ' ' }],
    ['forced is not a legal move', /law 10.*not in legalMoves/, { forced: (s, seat) => (s.turn === seat && s.pile ? { take: 9 } : null) }],
    ['encode loses the move', /law 11.*decode/, { decode: () => ({ take: 7 }) }],
    ['encode is too long', /law 11.*200/, { encode: (m) => JSON.stringify(m).padEnd(300) }],
  ])('names the law when %s', (_name, message, over) => {
    expect(() => run(bad(over), pile, 3)).toThrow(message);
  });
});

describe('replay', () => {
  it('plays a list from the start', () => {
    expect(replay(pebbles, pile, 'g', 0, [{ take: 3 }, { take: 1 }])).toMatchObject({ pile: 5, turn: 0, taken: [3, 1] });
    expect(replay(pebbles, pile, 'g', 1, [])).toMatchObject({ pile: 9, turn: 1 });
  });
  it('needs seat tags in a phase where both may move', () => {
    expect(() => replay(both, {}, 'g', 0, [{ v: 1 }])).toThrow('pass { seat, move }');
    expect(replay(both, {}, 'g', 0, [{ seat: 1, move: { v: 3 } }, { v: 2 }])).toEqual({ set: [2, 3] });
  });
  it('gives the same dice for the same seed', () => {
    const roll = { t: 'roll' as const };
    expect(replay(highRoll, { sides: 6 }, 'dice', 0, [roll, roll])).toEqual(replay(highRoll, { sides: 6 }, 'dice', 0, [roll, roll]));
  });
});
