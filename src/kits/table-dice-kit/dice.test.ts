import { describe, expect, it } from 'vitest';
import { fork, type SeedCursor } from '@/kits/table-core-kit';
import { countFaces, isDoubles, rerollUnheld, rollDice, sumDice } from './dice';
import { BLANK, HIDDEN } from './types';

const cur = (seed = 'kelp', n = 0): SeedCursor => ({ seed, n });

/** `count` dice from one stream, drawn in trays of up to 12. */
function stream(seed: string, count: number, sides = 6): number[] {
  const out: number[] = [];
  let at = cur(seed);
  while (out.length < count) {
    const [dice, next] = rollDice(at, Math.min(12, count - out.length), sides);
    out.push(...dice);
    at = next;
  }
  return out;
}

function chiSquare(counts: readonly number[], total: number): number {
  const expected = total / counts.length;
  return counts.reduce((sum, c) => sum + (c - expected) ** 2 / expected, 0);
}

describe('rollDice', () => {
  it('is pure: the same cursor gives the same dice and the same next cursor', () => {
    const at = Object.freeze(cur());
    const first = rollDice(at, 5);
    expect(rollDice(at, 5)).toEqual(first);
    expect(at).toEqual(cur());
    expect(first[1]).not.toEqual(at);
  });

  it('does not depend on how a draw is split', () => {
    const [two, mid] = rollDice(cur(), 2);
    const [three, end] = rollDice(mid, 3);
    expect(rollDice(cur(), 5)).toEqual([[...two, ...three], end]);
  });

  it('returns whole numbers in 1..sides and reaches both ends', () => {
    for (const sides of [2, 6, 8, 20]) {
      const dice = stream('range', 600, sides);
      expect(dice.every((v) => Number.isInteger(v))).toBe(true);
      expect(Math.min(...dice)).toBe(1);
      expect(Math.max(...dice)).toBe(sides);
    }
  });

  it('draws nothing for a count of 0 and hands back the same cursor', () => {
    const at = cur();
    const [dice, next] = rollDice(at, 0);
    expect(dice).toEqual([]);
    expect(next).toBe(at);
  });

  it('refuses impossible dice', () => {
    for (const count of [-1, 13, 1.5, NaN]) {
      expect(() => rollDice(cur(), count)).toThrow(new RangeError('rollDice: count must be a whole number from 0 to 12'));
    }
    for (const sides of [1, 21, 6.5, NaN]) {
      expect(() => rollDice(cur(), 1, sides)).toThrow(new RangeError('rollDice: sides must be a whole number from 2 to 20'));
    }
  });
});

// These values are written into the specs of the games that roll them. If one changes, every match already in
// progress would roll differently, so a failure here is a break in the seed stream and not a test to update.
describe('streams the dice games rely on', () => {
  const run = (from: SeedCursor, count: number): string => {
    let at = from;
    return Array.from({ length: count }, () => {
      const [dice, next] = rollDice(at, 1);
      at = next;
      return dice[0];
    }).join('');
  };

  it.each([['decider-1', '5444632334226364332555546'], ['otter', '1523134454615614622651553']])('deciders: seed %s', (seed, values) => {
    expect(run(cur(seed), 25)).toBe(values);
  });

  it.each([['seat0', '634663521242'], ['seat1', '311543625615']])('shut the box: the stream of %s', (label, values) => {
    expect(run(fork(cur('otter'), label), 12)).toBe(values);
  });
});

describe('fairness', () => {
  it('spreads 60,000 dice evenly', () => {
    const dice = stream('driftwood', 60_000);
    expect(chiSquare(countFaces(dice).slice(1), dice.length)).toBeLessThan(20.52);
  });

  it('gives doubles one time in six, and no pair of neighbours is favoured', () => {
    const dice = stream('lantern', 72_000);
    let doubles = 0;
    const pairs = new Array<number>(36).fill(0);
    for (let i = 0; i < dice.length; i += 2) {
      if (dice[i] === dice[i + 1]) doubles += 1;
      pairs[(dice[i]! - 1) * 6 + dice[i + 1]! - 1]! += 1;
    }
    expect(Math.abs(doubles - 6000)).toBeLessThanOrEqual(220);
    expect(chiSquare(pairs, 36_000)).toBeLessThan(66.62);
  });

  it('starts fairly whatever the seed', () => {
    const first = Array.from({ length: 200 }, (_, i) => rollDice(cur(`match-${i}`), 5)[0]).flat();
    expect(chiSquare(countFaces(first).slice(1), first.length)).toBeLessThan(20.52);
  });

  it('gives each cup its own stream', () => {
    const at = cur('cups', 9);
    const mine = rollDice(fork(at, 'cup:1:0'), 5)[0];
    const theirs = rollDice(fork(at, 'cup:1:1'), 5)[0];
    expect(mine).not.toEqual(theirs);
  });
});

describe('rerollUnheld', () => {
  it('draws one value per free slot and fills them left to right', () => {
    const [fresh, next] = rollDice(cur(), 3);
    const dice = Object.freeze([6, 1, 6, 2, 3]);
    const r = rerollUnheld(cur(), dice, [true, false, true]);
    expect(r.dice).toEqual([6, fresh[0], 6, fresh[1], fresh[2]]);
    expect(r.kept).toEqual([true, false, true, false, false]);
    expect(r.rolled).toBe(3);
    expect(r.cur).toEqual(next);
  });

  it('changes nothing when everything is held, and ignores extra entries', () => {
    const at = cur();
    const r = rerollUnheld(at, [4, 4], [true, true, false, false]);
    expect(r).toEqual({ dice: [4, 4], kept: [true, true], rolled: 0, cur: at });
    expect(r.cur).toBe(at);
  });

  it('refuses more dice than a tray holds, even when they are held', () => {
    const many = new Array<number>(13).fill(1);
    expect(() => rerollUnheld(cur(), many, many.map(() => true))).toThrow(RangeError);
  });
});

describe('helpers', () => {
  it('sums pips and skips blank and hidden dice', () => {
    expect(sumDice([6, BLANK, 3, HIDDEN])).toBe(9);
    expect(sumDice([])).toBe(0);
  });

  it('counts faces by index', () => {
    expect(countFaces([1, 6, 6, BLANK, HIDDEN, 7])).toEqual([0, 1, 0, 0, 0, 0, 2]);
    expect(countFaces([8, 2], 8)).toEqual([0, 0, 1, 0, 0, 0, 0, 0, 1]);
  });

  it('knows doubles', () => {
    expect(isDoubles([4, 4])).toBe(true);
    expect(isDoubles([4, BLANK, 4])).toBe(true);
    expect(isDoubles([4, 5])).toBe(false);
    expect(isDoubles([4, 4, 4])).toBe(false);
    expect(isDoubles([4])).toBe(false);
    expect(isDoubles([HIDDEN, HIDDEN])).toBe(false);
  });
});
