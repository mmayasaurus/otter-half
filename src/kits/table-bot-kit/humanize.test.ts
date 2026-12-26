import { describe, expect, it, vi } from 'vitest';
import { DECISIVE, WIN } from './types';
import type { LevelTuning } from './types';
import { decide, moveKey } from './decide';
import { humanize, thinkingBeat } from './humanize';
import { DEFAULT_LEVELS, tuneLevels } from './levels';
import { bell, decisionKey, pickOne, shuffleWith, streamsFor, argMax, chance } from './rand';
import { flat, ladderSpec, rungs, tic, ticSpec } from './testkit';

vi.setConfig({ testTimeout: 30_000 }); // real searches, on a machine that may be very busy

const tune = (p: Partial<LevelTuning>): LevelTuning => ({ timeBoxMs: 100, blunderRate: 0, evalNoise: 0, thinkMs: [400, 800], ...p });
const ranked = (scores: number[], exact: boolean[] = []) => ({
  moves: scores.map((score, move) => ({ move, score, exact: exact[move] ?? true })), scored: true, depth: 1, nodes: 1, timedOut: false,
});
const draws = (i: number) => streamsFor(decisionKey(`s${i}`, 'ripple', 0, 'move')).choose;
/** How often each move is played over many fixed seeds. */
function tally(r: ReturnType<typeof ranked>, t: LevelTuning, n = 2000) {
  const counts = r.moves.map(() => 0);
  let slips = 0;
  for (let i = 0; i < n; i++) {
    const c = humanize(r, t, draws(i));
    counts[c.move]! += 1;
    if (c.blundered) slips += 1;
  }
  return { counts, slips };
}

describe('slips', () => {
  it('match the disclosed rate and are second or third choices', () => {
    const spec = ladderSpec(flat({ blunderRate: 0.25, blunderSpan: 250 }));
    const counts = [0, 0, 0, 0, 0];
    let slips = 0;
    for (let i = 0; i < 4000; i++) {
      const d = decide(spec, rungs([500, 400, 300, 200, 100]), 0, 'ripple', `slip-${i}`);
      counts[d.move.rung]! += 1;
      if (d.info.blundered) slips += 1;
      expect(d.info.blundered).toBe(d.move.rung !== 0);
    }
    expect(slips / 4000).toBeGreaterThan(0.22);
    expect(slips / 4000).toBeLessThan(0.28);
    expect(counts[3]! + counts[4]!).toBe(0);
    expect(counts[1]! / slips).toBeGreaterThan(0.52);
    expect(counts[1]! / slips).toBeLessThan(0.62);
  });
  it('never walk into a loss already seen, unless the level may overlook anything', () => {
    const r = ranked([50, 40, -(WIN - 2)]);
    expect(tally(r, tune({ blunderRate: 0.5, blunderSpan: 5e6 })).counts[2]).toBe(0);
    expect(tally(r, tune({ blunderRate: 0.5, blunderSpan: 1e9 })).counts[2]).toBeGreaterThan(0);
  });
  it('never turn a slow loss into a faster one, unless the level may overlook anything', () => {
    const lost = ranked([-(WIN - 8), -(WIN - 4), -(WIN - 2)]);
    expect(tally(lost, tune({ blunderRate: 0.5, blunderSpan: 250 }))).toEqual({ counts: [2000, 0, 0], slips: 0 });
    expect(tally(lost, tune({ blunderRate: 0.5, blunderSpan: 1e9 })).slips).toBeGreaterThan(0);
    // X on 1 and 3, O on 6 and 8, X to move: lost whatever X does, but blocking at 7 holds out longest.
    const spec = ticSpec(tuneLevels({ swell: { depth: 9, timeBoxMs: 1500, blunderRate: 0.5 } }));
    for (let i = 0; i < 60; i++) {
      const { info } = decide(spec, tic([1, 3], [6, 8]), 0, 'swell', `lost-${i}`, { now: () => 0 });
      expect(info.top[0]!.score).toBe(-(WIN - 4));
      expect(info.blundered).toBe(false);
    }
  });
  it('skip moves whose score is only a bound, and need a candidate to happen', () => {
    expect(tally(ranked([100, 90, 80], [true, false, true]), tune({ blunderRate: 0.5, blunderSpan: 50 })).counts[1]).toBe(0);
    expect(tally(ranked([100, 10]), tune({ blunderRate: 0.5, blunderSpan: 50 }))).toEqual({ counts: [2000, 0], slips: 0 });
  });
});

describe('noise and ties', () => {
  it('blurs close calls only', () => {
    const spec = ladderSpec(flat({ evalNoise: 25 }));
    const counts = [0, 0, 0];
    for (let i = 0; i < 4000; i++) counts[decide(spec, rungs([100, 95, 0]), 0, 'swell', `noise-${i}`).move.rung]! += 1;
    expect(counts[1]! / 4000).toBeGreaterThan(0.4);
    expect(counts[1]! / 4000).toBeLessThan(0.48);
    expect(counts[2]! / 4000).toBeLessThan(0.01);
  });
  it('never blurs a decisive score', () => {
    expect(tally(ranked([WIN - 3, WIN - 5]), tune({ evalNoise: 5000 })).counts).toEqual([2000, 0]);
    expect(tally(ranked([-(WIN - 6), -(WIN - 2)]), tune({ evalNoise: 5000 })).counts).toEqual([2000, 0]);
  });
  it('shares exact ties evenly but never with a mere bound', () => {
    const { counts } = tally(ranked([10, 10, 10], [true, true, false]), tune({}));
    expect(counts[2]).toBe(0);
    expect(counts[0]!).toBeGreaterThan(900);
    expect(counts[1]!).toBeGreaterThan(900);
  });
  it('has the promised spread', () => {
    const r = streamsFor(decisionKey('bell', 'surge', 0, 'move')).choose;
    const xs = Array.from({ length: 20_000 }, () => bell(r));
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
    const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length);
    expect(Math.abs(mean)).toBeLessThan(0.03);
    expect(Math.abs(sd - 1)).toBeLessThan(0.03);
    expect(Math.max(...xs.map(Math.abs))).toBeLessThanOrEqual(3.47);
  });
});

it('always takes a win on the board', () => {
  const spec = ticSpec(tuneLevels({ ripple: { blunderRate: 0.5, timeBoxMs: 1500 } }));
  for (let i = 0; i < 500; i++) {
    expect(moveKey(spec.game, decide(spec, tic([0, 1], [3, 4]), 0, 'ripple', `w${i}`).move)).toBe('2');
  }
});

it('plays a bare policy move untouched', () => {
  expect(humanize({ ...ranked([0, 5]), scored: false }, tune({ blunderRate: 0.5, evalNoise: 99 }), () => 0).move).toBe(0);
});

describe('thinking beat', () => {
  const t = tune({});
  const top = [{ score: 10 }];
  it('is quick for wins and runaway moves, longer for close calls', () => {
    expect(thinkingBeat([{ score: WIN - 1 }], 5, t, 1)).toBe(400);
    expect(thinkingBeat(top, 300, t, 0)).toBe(400);
    expect(thinkingBeat(top, 0, t, 1)).toBe(800);
    expect(thinkingBeat(top, null, t, 0)).toBe(400);
    expect(thinkingBeat([], null, t, 0.5)).toBe(600);
    for (const u of [0, 0.3, 1]) expect(thinkingBeat(top, 500, t, u)).toBeLessThan(thinkingBeat(top, 0, t, u));
  });
});

it('gives policy authors small seeded helpers', () => {
  const r = () => 0.999999;
  expect(pickOne(r, ['a', 'b'])).toBe('b');
  expect(() => pickOne(r, [])).toThrow(RangeError);
  expect(chance(() => 0, 0)).toBe(false);
  expect(chance(r, 1)).toBe(true);
  expect(argMax([1, 3, -3], (x) => x * x)).toBe(3);
  expect(() => argMax([], () => 0)).toThrow(RangeError);
  const items = [1, 2, 3, 4, 5];
  const out = shuffleWith(streamsFor(decisionKey('x', 'ripple', 0, 'move')).search, items);
  expect([...out].sort()).toEqual(items);
  expect(items).toEqual([1, 2, 3, 4, 5]);
  expect(DEFAULT_LEVELS.surge.depth).toBe(6);
  expect(DECISIVE).toBeLessThan(WIN);
});
