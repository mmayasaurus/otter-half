import { describe, expect, it, vi } from 'vitest';
import type { Seat } from '@/kits/table-core-kit';
import { WORKED, roll, singles } from './fixtures';
import { luckStats, ofAKindChance, pHigh } from './luck';
import { HIDDEN } from './types';

describe('golden chances', () => {
  it.each([
    [2, 2, 6, 36], [3, 2, 96, 216], [3, 3, 6, 216],
    [4, 2, 936, 1296], [4, 3, 126, 1296], [4, 4, 6, 1296],
    [5, 2, 7056, 7776], [5, 3, 1656, 7776], [5, 4, 156, 7776], [5, 5, 6, 7776],
    [6, 2, 45936, 46656], [6, 3, 17136, 46656], [6, 4, 2436, 46656], [6, 5, 186, 46656], [6, 6, 6, 46656],
  ])('at least %i dice, %i alike', (dice, alike, ways, total) => {
    expect(ofAKindChance(dice, alike)).toBe(ways / total);
  });

  it('handles the edges of ofAKindChance', () => {
    expect(ofAKindChance(5, 1)).toBe(1);
    expect(ofAKindChance(2, 3)).toBe(0);
    expect(ofAKindChance(7, 2)).toBe(1); // 6^7 outcomes: too many to list
    expect(ofAKindChance(2, 2, 8)).toBe(8 / 64);
  });

  it.each([[1, 1 / 2], [2, 15 / 36], [3, 1 / 2], [4, 575 / 1296], [5, 1 / 2], [6, 21162 / 46656]])('pHigh(%i)', (dice, p) => {
    expect(pHigh(dice)).toBeCloseTo(p, 12);
  });

  it('pHigh for eight-sided pairs', () => {
    expect(pHigh(2, 8)).toBeCloseTo(7 / 16, 12);
  });
});

describe('luckStats', () => {
  it('reproduces the worked example', () => {
    const s = luckStats(WORKED);
    const [a, b] = s.seats;
    expect(a).toMatchObject({ rolls: 4, dice: 8, sum: 31, mean: 3.875, pairRolls: 4, doubles: 2, hotRun: 1, coldRun: 1, typicalRun: 1 });
    expect(b).toMatchObject({ rolls: 4, dice: 8, sum: 19, mean: 2.375, pairRolls: 4, doubles: 2, hotRun: 1, coldRun: 2, typicalRun: 1 });
    expect(a.z).toBeCloseTo(0.6211, 4);
    expect(b.z).toBeCloseTo(-1.8632, 4);
    expect(a.best).toMatchObject({ ordinal: 1, fresh: [6, 6], rarity: 6 / 36 });
    expect(b.best).toMatchObject({ ordinal: 2, fresh: [3, 3], rarity: 6 / 36 });
    expect(s.lean).toBeCloseTo(1.7566, 4);
    expect(s).toMatchObject({ sides: 6, expectedMean: 3.5, band: 'loved', favoured: 0 });
  });

  it('favours seat 1 when the seats are swapped', () => {
    const swapped = WORKED.map((r) => ({ ...r, seat: (1 - r.seat) as Seat }));
    expect(luckStats(swapped)).toMatchObject({ band: 'loved', favoured: 1 });
  });

  it('is all zeros and nulls for no rolls', () => {
    const s = luckStats([]);
    expect(s).toMatchObject({ lean: 0, band: 'thin', favoured: null });
    expect(s.seats[0]).toEqual({
      rolls: 0, dice: 0, sum: 0, mean: null, z: 0, pairRolls: 0, doubles: 0, top: 0, hotRun: 0, coldRun: 0, typicalRun: 0,
      faces: [0, 0, 0, 0, 0, 0, 0], best: null,
    });
  });

  it('never counts kept, blank or hidden dice', () => {
    const s = luckStats([
      roll(1, 0, [6, 6, 0, HIDDEN, 2], [true]), // kept is shorter than dice: the rest were rolled
      roll(2, 0, [6, 6], [true, true]),
      roll(3, 0, [HIDDEN, HIDDEN]),
    ]);
    expect(s.seats[0]).toMatchObject({ rolls: 1, dice: 2, sum: 8 });
    expect(s.seats[0].best?.fresh).toEqual([6, 2]);
  });

  it('is thin until both seats have six fresh dice', () => {
    expect(luckStats(singles([6, 6, 6, 6, 6, 6], [1, 1, 1, 1, 1])).band).toBe('thin');
    expect(luckStats(singles([6, 6, 6, 6, 6, 6], [1, 1, 1, 1, 1, 1])).band).toBe('loved');
  });

  it('judges a one-seat game against fair dice', () => {
    expect(luckStats(singles([6, 6, 6, 5, 6, 6], []))).toMatchObject({ band: 'loved', favoured: 0 });
    expect(luckStats(singles([], [6, 6, 6, 5, 6, 6]))).toMatchObject({ band: 'loved', favoured: 1 });
    expect(luckStats(singles([1, 1, 1, 2, 1, 1], []))).toMatchObject({ band: 'loved', favoured: null });
    expect(luckStats(singles([1, 6, 3, 4, 2, 5], []))).toMatchObject({ band: 'even', favoured: null });
    expect(luckStats(singles([6, 6, 6], []))).toMatchObject({ band: 'thin', favoured: null });
  });

  it('expects a run of four over thirty single dice', () => {
    expect(luckStats(singles(new Array<number>(30).fill(4), [])).seats[0]).toMatchObject({ typicalRun: 4, hotRun: 30, coldRun: 0 });
  });

  it('a roll exactly in the middle ends both kinds of run', () => {
    const s = luckStats([roll(1, 0, [6, 6]), roll(3, 0, [5, 6]), roll(5, 0, [3, 4]), roll(7, 0, [6, 5]), roll(9, 0, [1, 1])]);
    expect(s.seats[0]).toMatchObject({ hotRun: 2, coldRun: 1 });
  });

  it('picks the rarest roll, then the higher one, then the earlier one', () => {
    const s = luckStats([
      roll(1, 0, [2, 2, 5, 1, 6]), roll(2, 0, [3, 3, 3, 1, 2]), roll(3, 0, [4, 4, 4, 1, 2]), roll(4, 0, [1, 4, 4, 2, 4]),
    ]);
    expect(s.seats[0].best).toMatchObject({ ordinal: 3, rarity: 1656 / 7776 });
  });

  it('lets a game say what a good roll is; ties go to the earlier roll', () => {
    const s = luckStats([roll(1, 0, [6, 6]), roll(2, 0, [1, 2]), roll(3, 0, [2, 1])], { rate: (_, fresh) => -fresh.reduce((a, b) => a + b, 0) });
    expect(s.seats[0].best).toMatchObject({ ordinal: 2, rarity: 1 });
  });

  it('single dice have no rarity', () => {
    expect(luckStats(singles([3, 6, 6], [])).seats[0].best).toMatchObject({ ordinal: 2, rarity: 1 });
  });

  it('works for eight-sided dice', () => {
    const s = luckStats([roll(1, 0, [8, 8]), roll(2, 1, [1, 7])], { sides: 8 });
    expect(s.expectedMean).toBe(4.5);
    expect(s.seats[0]).toMatchObject({ top: 2, doubles: 1 });
    expect(s.seats[0].faces).toHaveLength(9);
    expect(s.seats[0].best?.rarity).toBe(8 / 64);
  });

  it('ignores rolls from a seat that does not exist, and says so in development', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(luckStats([...WORKED, roll(9, 2 as Seat, [6, 6])])).toEqual(luckStats(WORKED));
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
