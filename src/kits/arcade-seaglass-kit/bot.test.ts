import { describe, expect, it } from 'vitest';
import { botMove, hintMove } from './bot';
import { applyMove, createState, legalMoves } from './engine';
import { freePlayLevel } from './levels/generate';
import { sgRng } from './prng';
import { board, games, LONG, mv } from './testkit';

function average(skill: number): number {
  let total = 0;
  const count = games(40, 100);
  for (let n = 0; n < count; n++) {
    let state = createState(freePlayLevel(n, 15), n);
    const rng = sgRng(n);
    while (state.status === 'playing') state = applyMove(state, botMove(state, rng, skill)).state;
    total += state.score;
  }
  return total / count;
}

describe('the bot', () => {
  it('scores more the more skilled it is', LONG, () => {
    const [random, middling, greedy] = [0, 0.5, 1].map(average);
    expect(middling).toBeGreaterThan(random);
    expect(greedy).toBeGreaterThan(middling);
  });
  it('always plays a legal move, and refuses a finished board', () => {
    for (let n = 0; n < 50; n++) {
      const state = createState(freePlayLevel(n, 15), n);
      expect(legalMoves(state)).toContainEqual(botMove(state, sgRng(n), n / 50));
    }
    expect(() => botMove({ ...board({ '0,0': 'M.' }), status: 'lost' }, sgRng(1), 1)).toThrow(/lost/);
  });
  it('glassWeight shifts what it goes for, including negative weights', LONG, () => {
    const share = (weights?: number[]): number => {
      let mine = 0;
      let all = 0;
      for (let n = 0; n < 150; n++) {
        const state = createState(freePlayLevel(n, 15), n);
        const { byGlass } = applyMove(state, botMove(state, sgRng(n), 1, { glassWeight: weights })).tally;
        mine += byGlass[0] + byGlass[1];
        all += byGlass.reduce((a, b) => a + b, 0);
      }
      return mine / all;
    };
    expect(share([2, 2, -1, -1, -1, -1])).toBeGreaterThan(share() + 0.1);
  });
});

describe('the hint', () => {
  it('prefers the bigger special, and the objective over both', () => {
    const changes = {
      '0,0': 'd.', '1,0': 'd.', '2,0': 'f.', '3,0': 'd.', '4,0': 'd.', '5,0': 'b.', '2,1': 'd.',      // a line of five
      '4,7': 'a.', '5,7': 'a.', '6,7': 'c.', '6,6': 'a.',                                                 // a line of three a's
    };
    expect(hintMove(board(changes))).toEqual({ a: 2, b: 9 });
    const wants = { level: { objectives: [{ kind: 'collect' as const, glass: 0, count: 9 }] } };
    const { a, b } = mv(6, 6, 6, 7);
    expect(hintMove(board(changes, wants))).toEqual({ a, b });
  });
  it('is deterministic', () => {
    const state = createState(freePlayLevel(5, 15), 5);
    expect(hintMove(state)).toEqual(hintMove(createState(freePlayLevel(5, 15), 5)));
  });
});
