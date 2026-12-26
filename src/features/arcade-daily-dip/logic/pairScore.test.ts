import { describe, expect, it } from 'vitest';
import { ARCADE_GAMES, pairBand } from '@/kits/arcade-kit';
import { TIDE_BAND_NAMES, bandFromKit, halfScore } from './pairScore';

const higher = { better: 'higher' } as const;
const lower = { better: 'lower' } as const;

describe('the worked examples of spec 4.5', () => {
  const rows = [
    ['points', higher, { floor: 2_000, target: 12_000 }, 12_400, 7_000, 100, 60, 80, 'spring-tide'],
    ['points', higher, { floor: 2_000, target: 12_000 }, 8_000, 5_000, 68, 44, 56, 'swell'],
    ['ms', lower, { floor: 300_000, target: 75_000 }, 131_000, 402_000, 80, 20, 50, 'swell'],
    ['shots', lower, { floor: 60, target: 25 }, 25, 60, 100, 20, 60, 'high-tide'],
    ['stones', higher, { floor: 5, target: 30 }, 5, 5, 20, 20, 20, 'ripple'],
  ] as const;
  it.each(rows)('%s: the two halves average to the pair score of the kit', (_, spec, par, a, b, halfA, halfB, pair, band) => {
    expect([halfScore(a, spec, par), halfScore(b, spec, par)]).toEqual([halfA, halfB]);
    expect(Math.round((halfA + halfB) / 2)).toBe(pair);
    expect(bandFromKit(pairBand(pair))).toBe(band);
  });
});

describe('halfScore', () => {
  it('clamps at 20 and 100 in both directions', () => {
    const up = { floor: 2_000, target: 12_000 };
    const down = { floor: 300_000, target: 75_000 };
    expect([-5, 0, 2_000, 12_000, 9_000_000].map((s) => halfScore(s, higher, up))).toEqual([20, 20, 20, 100, 100]);
    expect([3_600_000, 300_000, 75_000, 1].map((s) => halfScore(s, lower, down))).toEqual([20, 20, 100, 100]);
  });
  it('survives a par or a score that makes no sense', () => {
    expect(halfScore(5, higher, { floor: 10, target: 10 })).toBe(20);
    expect(halfScore(5, lower, { floor: 10, target: 20 })).toBe(20);
    expect(halfScore(Number.NaN, higher, { floor: 0, target: 10 })).toBe(20);
  });
  it('gives 20 at the floor and 100 at the target of every variant in the catalog', () => {
    for (const { score, par } of ARCADE_GAMES.flatMap((g) => g.variants)) {
      expect([halfScore(par.floor, score, par), halfScore(par.target, score, par)]).toEqual([20, 100]);
    }
  });
});

describe('bands', () => {
  it('maps all four bands of the kit onto names of our own', () => {
    expect((['ripple', 'swell', 'wave', 'spring-tide'] as const).map((b) => TIDE_BAND_NAMES[bandFromKit(b)])).toEqual([
      'Ripple', 'Swell', 'High tide', 'Spring tide',
    ]);
  });
});
