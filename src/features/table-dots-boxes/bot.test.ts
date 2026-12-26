import { describe, expect, it } from 'vitest';
import { BOT_LEVELS, DEFAULT_LEVELS, decide, levelCard, selfPlay } from '@/kits/table-bot-kit';
import type { BotSpec } from '@/kits/table-bot-kit';
import { botSpec, endValue } from './bot';
import { closes, game, hasFreePool, openLines, scoopPlan, topology } from './rules';
import type { DotsMove, DotsState } from './rules';
import { G4, G5, play, wander } from './testing';

/** The same players without slips and noise. */
const calm = (level: (typeof BOT_LEVELS)[number]): typeof DEFAULT_LEVELS.surge => ({ ...DEFAULT_LEVELS[level], blunderRate: 0, evalNoise: 0 });
const steady: BotSpec<DotsState, DotsMove> = { ...botSpec, levels: { ripple: calm('ripple'), swell: calm('swell'), surge: calm('surge') } };

describe('chains and loops', () => {
  it.each([
    [[3], [], -3], [[3, 3], [], -2], [[3, 3, 3], [], -1], [[1, 1], [], 0], [[1, 3], [], 2], [[2, 5], [], 3], [[3, 4, 6], [], -5], [[], [4], -4], [[4], [4], 0], [[], [], 0],
  ] as [number[], number[], number][])('chains %j and loops %j are worth %i', (chains, loops, value) => expect(endValue(chains, loops) + 0).toBe(value));
});

describe('Surge', () => {
  it('leaves two pools behind in G4', () => {
    const s = play(3, G4);
    expect(decide(steady, s, 0, 'surge', 'g4').move).toEqual({ t: 'line', line: 'h:0:1' });
  });
  it('agrees with a plain search of every line, to the last pool', () => {
    // the slow way, straight from the rules
    const value = (s: DotsState, seat: 0 | 1): number => {
      if (s.over) return 0;
      let best = -Infinity;
      for (const l of openLines(s)) {
        const next = game.apply(s, { t: 'line', line: topology(s.n).ids[l]! }, seat).state;
        const claimed = closes(s, l).length;
        best = Math.max(best, claimed ? claimed + value(next, seat) : -value(next, seat === 0 ? 1 : 0));
      }
      return best;
    };
    let checked = 0;
    for (let i = 0; checked < 12; i++) {
      const s = wander(3, `exact-${i}`);
      if (s.over || openLines(s).length > 6 || openLines(s).length < 3) continue;
      checked += 1;
      const { move } = decide(steady, s, s.turn, 'surge', 'x');
      const next = game.apply(s, move, s.turn).state;
      const gained = next.score[s.turn] - s.score[s.turn];
      const rest = next.over ? 0 : next.turn === s.turn ? value(next, s.turn) : -value(next, next.turn);
      expect(gained + rest).toBe(value(s, s.turn));
    }
  });
  it('beats Swell on Small pool', () => {
    const r = selfPlay(botSpec, { games: 60, levels: ['surge', 'swell'], rules: { size: 3, border: false }, seed: 'level' });
    expect(r.wins[0]).toBeGreaterThanOrEqual(39);
  }, 120_000);
});

describe('every level', () => {
  it.each(BOT_LEVELS)('%s always answers with a legal move', (level) => {
    for (let i = 0; i < 200; i++) {
      const s = wander(([3, 5] as const)[i % 2]!, `legal-${i}`);
      if (s.over) continue;
      const { move, info } = decide(botSpec, s, s.turn, level, `m${i}`);
      expect(info.degraded ?? null).toBeNull();
      expect(game.legalMoves(s, s.turn)).toContainEqual(move);
    }
  }, 120_000);
  it('Ripple and Swell never walk past a free pool without a slip', () => {
    for (const level of ['ripple', 'swell'] as const) {
      expect(decide(steady, play(3, G5), 1, level, 'scoop').move).toEqual({ t: 'scoop' });
      for (let i = 0; i < 80; i++) {
        const s = wander(5, `greedy-${i}`);
        if (s.over || !hasFreePool(s)) continue;
        const { move } = decide(steady, s, s.turn, level, 'free');
        const taken = move.t === 'scoop' ? scoopPlan(s).pools.flat() : closes(s, topology(5).index.get(move.line)!);
        expect(taken.length).toBeGreaterThan(0);
      }
    }
  });
  it('says plainly how it plays', () => {
    for (const level of BOT_LEVELS) expect(levelCard(botSpec, level).facts.join(' ')).toContain(level[0]!.toUpperCase() + level.slice(1));
  });
});
