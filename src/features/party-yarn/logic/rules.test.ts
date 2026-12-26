import { describe, expect, it } from 'vitest';
import { IllegalMove } from '@/core/match/game';
import type { NoticeContext } from '@/core/match/game';
import { rewardGrants } from '@/core/match/logic';
import { replay, testGame } from '@/core/match/testing';
import { yarnGame } from '../game';
import { A, B, T0, configOf } from './fixtures';
import { applyLine, applyMove, authorOf, clampLength, noticeOf, passUsed, setupYarn, turnOf, twistTurnOf } from './rules';
import type { Claim, Seat, YarnConfig, YarnMove, YarnState } from './types';

const line = (claim: Claim = 'a', len = 20) => ({ claim, len });
const write = (s: YarnState, times: number): YarnState => {
  let out = s;
  for (let i = 0; i < times; i++) out = applyLine(out, line(), turnOf(out)!, T0 + i);
  return out;
};

describe('turns', () => {
  it.each([[[A, B], 0], [[B, A], 1]] as [[string, string], Seat][])('starts with the starter, whichever seat that is', (players, seat) => {
    let s = setupYarn(players, configOf());
    expect(s.starterSeat).toBe(seat);
    for (let i = 0; i < 8; i++) {
      expect(turnOf(s)).toBe(i % 2 === 0 ? seat : 1 - seat);
      s = applyLine(s, line(), turnOf(s)!, T0 + i);
    }
    expect([s.n, turnOf(s), s.ats.length, s.claims.length]).toEqual([8, null, 8, 8]);
    expect(yarnGame.result(s)).toEqual({ winner: 'both', reason: 'told' });
  });

  it('refuses a line out of turn, after the end, of a wrong length or with a strange claim', () => {
    const s = setupYarn([A, B], configOf());
    expect(() => applyLine(s, line(), 1, T0)).toThrow(IllegalMove);
    expect(() => applyLine(write(s, 8), line(), 0, T0)).toThrow(IllegalMove);
    for (const len of [0, 1, 241, 2.5, NaN]) expect(() => applyLine(s, line('a', len), 0, T0)).toThrow(IllegalMove);
    expect(() => applyLine(s, line('z' as Claim), 0, T0)).toThrow(IllegalMove);
    for (const len of [2, 240]) expect(applyLine(s, line('ab', len), 0, T0).n).toBe(1);
  });

  it('gives each writer one free pass of their own', () => {
    let s = setupYarn([A, B], configOf());
    s = applyLine(s, line('n'), 0, T0);
    expect([passUsed(s, 0), passUsed(s, 1)]).toEqual([true, false]);
    s = applyLine(s, line('n'), 1, T0);
    expect(() => applyLine(s, line('n'), 0, T0)).toThrow(IllegalMove);
    s = applyLine(s, line('b'), 0, T0);
    expect(() => applyLine(s, line('n'), 1, T0)).toThrow(IllegalMove);
  });

  it('drifts only from the seat that holds the pen, and nothing moves after that', () => {
    const s = write(setupYarn([A, B], configOf()), 3);
    expect(() => applyMove(s, { t: 'drift' }, 0, T0)).toThrow(IllegalMove);
    const gone = applyMove(s, { t: 'drift' }, 1, T0);
    expect(turnOf(gone)).toBeNull();
    expect(yarnGame.result(gone)).toEqual({ winner: 'nobody', reason: 'drifted' });
    expect(() => applyMove(gone, { t: 'drift' }, 1, T0)).toThrow(IllegalMove);
    expect(() => applyMove(gone, { t: 'line', ...line() }, 1, T0)).toThrow(IllegalMove);
    expect(() => applyMove(write(s, 5), { t: 'drift' }, 0, T0)).toThrow(IllegalMove);
  });

  it('names the author of every turn', () => {
    expect([1, 2, 3, 20].map((t) => authorOf(t, A, [A, B]))).toEqual([A, B, A, B]);
    expect([1, 2].map((t) => authorOf(t, B, [A, B]))).toEqual([B, A]);
  });
});

describe('the match kit', () => {
  it('survives random yarns', () => {
    const lengths = [4, 8, 20].map((length) => configOf({ length, starter: 'member-a', dice: [] }));
    const report = testGame(yarnGame, {
      randomPlayouts: 60, config: lengths, maxMoves: 20,
      sample: (_s, _seat, rng): YarnMove => (rng.chance(0.02) ? { t: 'drift' } : { t: 'line', claim: rng.pick(['a', 'b', 'ab', 'n'] as const), len: rng.int(2, 240) }),
    });
    expect(report.coopWins).toBeGreaterThan(10);
    expect(report.unfinished).toBe(0);
  });

  it('pays, posts and counts nothing by itself', () => {
    expect([yarnGame.feed, yarnGame.stats]).toEqual([false, false]);
    const moves = Array.from({ length: 20 }, (_, i): [Seat, YarnMove] => [(i % 2) as Seat, { t: 'line', claim: 'a', len: 9 }]);
    const match = replay(yarnGame, moves, { config: configOf({ length: 20, starter: 'member-a' }) });
    expect(match.status).toBe('finished');
    expect([0, 1].flatMap((seat) => rewardGrants(yarnGame, 'm1', match, seat as Seat))).toEqual([]);
  });

  it('words its notices without a name, a rematch or story text', () => {
    const standard = { title: 'Your turn in Sea Yarn' };
    const state = write(setupYarn([A, B], configOf()), 3);
    const ctx = (event: 'turn' | 'over', s: YarnState) => ({ event, state: s, standard }) as NoticeContext<YarnState, YarnConfig>;
    expect(noticeOf(ctx('turn', state))).toBe(standard);
    const texts = [write(state, 5), { ...state, drifted: true as const }].map((s) => noticeOf(ctx('over', s)));
    expect(texts[0]).not.toEqual(texts[1]);
    for (const t of texts) expect(`${t.title} ${t.body}`).not.toMatch(/rematch|tide came/i);
    expect(texts[1]!.title).not.toMatch(/you|let/i);
  });
});

describe('lengths and the twist', () => {
  it('clamps to an even number from 4 to 20', () => {
    expect([1, 4, 5, 6, 7, 8, 12.2, 19, 50, -3, NaN].map(clampLength)).toEqual([4, 4, 6, 6, 8, 8, 14, 20, 20, 4, 4]);
  });
  it('puts the twist around the middle, for either partner, the same way every time', () => {
    for (const length of [4, 8, 12, 20]) {
      const turns = Array.from({ length: 60 }, (_, i) => twistTurnOf(length, `seed-${i}`));
      expect(new Set(turns)).toEqual(new Set([length / 2, length / 2 + 1]));
      expect(turns).toEqual(Array.from({ length: 60 }, (_, i) => twistTurnOf(length, `seed-${i}`)));
      expect(Math.max(...turns)).toBeLessThan(length);
    }
  });
});
