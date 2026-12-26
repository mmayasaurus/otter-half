import { describe, expect, it } from 'vitest';
import { applyMove, createState, freePlayLevel, hintMove, legalMoves, sgRng, type Move } from '@/kits/arcade-seaglass-kit';
import { RULES_VERSION, TIDE_MOVES } from './constants';
import {
  RUNS_KEPT, bestCascade, decodeMoves, encodeMoves, logsToPublish, rememberRun, splashBeats, tideStart, verifyLog, type LocalRun,
} from './tideLog';

const allSwaps: Move[] = Array.from({ length: 56 }, (_, a) => a).flatMap((a) => [
  ...(a % 7 < 6 ? [{ a, b: a + 1 }, { a: a + 1, b: a }] : []), ...(a < 49 ? [{ a, b: a + 7 }, { a: a + 7, b: a }] : []),
]);

/** A whole dip: legal swaps picked by a seeded roll. */
function dip(seed: number, roll = seed): { moves: Move[]; score: number; tallies: Array<{ points: number; chains: number }> } {
  const rng = sgRng(roll);
  let state = createState(freePlayLevel(seed, TIDE_MOVES), seed);
  const moves: Move[] = [];
  const tallies = [];
  while (state.status === 'playing') {
    const legal = legalMoves(state);
    const move = legal[Math.floor(rng.next() * legal.length)];
    const r = applyMove(state, move);
    moves.push(move);
    tallies.push(r.tally);
    state = r.state;
  }
  return { moves, score: state.score, tallies };
}
const logOf = (seed: number, roll?: number): LocalRun => {
  const d = dip(seed, roll);
  return { seed, rules: RULES_VERSION, score: d.score, moves: encodeMoves(d.moves) };
};

describe('the codec', () => {
  it('takes every swap there is and back', () => {
    expect(decodeMoves(encodeMoves(allSwaps))).toEqual(allSwaps);
    expect(encodeMoves(allSwaps)).toMatch(/^[0-9a-z]+$/);
  });
  it('round-trips 1,000 random lists at two characters a swap', () => {
    const rng = sgRng(11);
    for (let i = 0; i < 1000; i++) {
      const list = Array.from({ length: Math.floor(rng.next() * 21) }, () => allSwaps[Math.floor(rng.next() * allSwaps.length)]);
      const text = encodeMoves(list);
      expect(text).toHaveLength(list.length * 2);
      expect(decodeMoves(text)).toEqual(list);
    }
  });
  it('refuses what is not a log', () => {
    const code = (n: number) => n.toString(36).padStart(2, '0');
    expect(() => decodeMoves('0')).toThrow(); // odd
    expect(() => decodeMoves('A0')).toThrow(); // capitals
    expect(() => decodeMoves('-1')).toThrow();
    expect(() => decodeMoves(code(224))).toThrow(); // past the last cell
    expect(() => decodeMoves(code(6 * 4 + 0))).toThrow(); // right from column 6
    expect(() => decodeMoves(code(49 * 4 + 1))).toThrow(); // down from the last row
    expect(() => decodeMoves(code(7 * 4 + 2))).toThrow(); // left from column 0
    expect(() => decodeMoves(code(3 * 4 + 3))).toThrow(); // up from the first row
    expect(() => encodeMoves([{ a: 6, b: 7 }])).toThrow();
    expect(() => encodeMoves([{ a: 0, b: 2 }])).toThrow();
  });
});

describe('the biggest splash', () => {
  it('is the swap worth most, and its replay ends on the same score', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const d = dip(seed);
      expect(d.moves).toHaveLength(TIDE_MOVES);
      const best = bestCascade(seed, d.moves)!;
      expect(best.finalScore).toBe(d.score);
      expect(best.tally.points).toBe(Math.max(...d.tallies.map((t) => t.points)));
      expect(d.tallies.findIndex((t) => t.points === best.tally.points && t.chains === best.tally.chains)).toBe(best.index);
      expect(applyMove(best.before, d.moves[best.index]).state).toEqual(best.after);
    }
  });
  it('breaks ties by the longer chain, then by the earlier swap', () => {
    expect(splashBeats({ points: 90, chains: 1 }, { points: 80, chains: 4 })).toBe(true);
    expect(splashBeats({ points: 80, chains: 3 }, { points: 80, chains: 2 })).toBe(true);
    expect(splashBeats({ points: 80, chains: 2 }, { points: 80, chains: 2 })).toBe(false);
    expect(splashBeats({ points: 80, chains: 1 }, { points: 80, chains: 2 })).toBe(false);
  });
  it('is null for a log that does not fit, or an empty one', () => {
    expect(bestCascade(5, [])).toBeNull();
    expect(bestCascade(5, [{ a: 0, b: 40 }])).toBeNull();
  });
  it('starts from one board for one seed', () => {
    expect(tideStart(42)).toBe(tideStart(42));
    expect(tideStart(42)).not.toBe(tideStart(43));
    expect(hintMove(createState(freePlayLevel(42, TIDE_MOVES), 42))).not.toBeNull();
  });
});

describe('checking a stored log', () => {
  const log = logOf(77);
  const want = { seed: 77, score: log.score };
  it('accepts a true one', () => expect(verifyLog(log, want)?.finalScore).toBe(log.score));
  it('rejects a wrong seed, score, version or list of swaps', () => {
    expect(verifyLog(log, { ...want, seed: 78 })).toBeNull();
    expect(verifyLog(log, { ...want, score: log.score + 10 })).toBeNull();
    expect(verifyLog({ ...log, score: log.score + 10 }, { ...want, score: log.score + 10 })).toBeNull();
    expect(verifyLog({ ...log, rules: RULES_VERSION + 1 }, want)).toBeNull();
    expect(verifyLog({ ...log, moves: 'zz' }, want)).toBeNull();
    expect(verifyLog({ ...log, moves: log.moves.slice(0, -2) }, want)).toBeNull();
    expect(verifyLog(undefined, want)).toBeNull();
  });
});

describe('which logs to store', () => {
  const run: LocalRun = { seed: 9, rules: RULES_VERSION, score: 500, moves: '0001' };
  const better: LocalRun = { ...run, score: 900, moves: '0101' };
  const view = (patch: object = {}) => ({ id: 'c1', seed: 9, rulesVersion: RULES_VERSION, mine: { score: 500 }, ...patch });
  const stored = (score: number) => [{ id: 'c1.me', data: { score } }];

  it('a sealed dip, and a free run sent afterwards (both are a view with my entry and a run on this device)', () => {
    expect(logsToPublish([view()], [run], [], 'me')).toEqual([{
      id: 'c1.me', data: { v: 1, challengeId: 'c1', seed: 9, rules: RULES_VERSION, score: 500, moves: '0001' },
    }]);
  });
  it("a chaser's better dip replaces the stored one", () => {
    const out = logsToPublish([view({ mine: { score: 900 } })], [better, run], stored(500), 'me');
    expect(out.map((o) => o.data.moves)).toEqual(['0101']);
  });
  it('nothing when it is stored, not mine to tell, or not on this device', () => {
    expect(logsToPublish([view()], [run], stored(500), 'me')).toEqual([]);
    expect(logsToPublish([view({ mine: undefined })], [run], [], 'me')).toEqual([]);
    expect(logsToPublish([view()], [], [], 'me')).toEqual([]);
    expect(logsToPublish([view()], [{ ...run, seed: 10 }, better, { ...run, rules: 1 }], [], 'me')).toEqual([]);
  });
  it('one document, however many views name the challenge', () => {
    expect(logsToPublish([view(), view()], [run], [{ id: 'c1.jo', data: { score: 500 } }], 'me')).toHaveLength(1);
  });
  it('remembers the newest runs only', () => {
    let runs: LocalRun[] = [];
    for (let i = 0; i < RUNS_KEPT + 3; i++) runs = rememberRun(runs, { ...run, score: i });
    expect(runs).toHaveLength(RUNS_KEPT);
    expect(runs[0].score).toBe(RUNS_KEPT + 2);
  });
});
