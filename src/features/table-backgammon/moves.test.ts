import { describe, expect, it } from 'vitest';
import { nextInt, otherSeat, type Seat, type SeedCursor } from '@/kits/table-core-kit';
import {
  BAR, HOME, OFF, canonicalPlays, hasPlay, landing, legalSteps, moveOne, pips, positionKey, rearmost, spread, winSize, without, type Both, type Pts, type Step,
} from './moves';
import { after, finish, side } from './testkit';

const CLASSIC = '24:2 13:5 8:3 6:5';
const HYPER = '24:1 23:1 22:1';
type Roll = [number, number];

/** The same check from both chairs: nothing in the rules may depend on the seat. */
const seats = [0, 1] as const;
const place = (seat: Seat, mover: string, other: string): Both => (seat === 0 ? [side(mover), side(other)] : [side(other), side(mover)]);

describe('golden positions', () => {
  const G3 = ['4:1 2:1 off:13', '5:5 off:10'] as const;
  const G5 = ['bar:1 6:14', '1:11 3:2 6:2'] as const;
  const G7 = ['bar:2 6:13', '1:13 4:2'] as const;
  const G9 = ['6:1 3:2 off:12', '20:5 off:10'] as const;
  const cases: [string, readonly [string, string], Roll, string[]][] = [
    ['G1 order matters', ['13:1 2:2 off:12', '3:2 11:2 17:2 off:9'], [6, 5], ['13/7 7/2']],
    ['G2 either, not both', ['13:1 off:14', '21:2 off:13'], [5, 4], ['13/8']],
    ['G3 bearing off', G3, [6, 1], ['4/off 2/1', '4/3 3/off']],
    ['G4 5-4', G3, [5, 4], ['4/off 2/off']],
    ['G4 3-1', G3, [3, 1], ['4/1 2/1', '4/1 1/off']],
    ['G4 2-2', G3, [2, 2], ['4/2 2/off 2/off']],
    ['G5 6-3', G5, [6, 3], []],
    ['G5 3-3', G5, [3, 3], []],
    ['G6 one way in', G5, [6, 5], ['bar/20 20/14']],
    ['G7 4-2', G7, [4, 2], ['bar/23']],
    ['G7 2-2', G7, [2, 2], ['bar/23 bar/23 6/4 6/4', 'bar/23 bar/23 6/4 4/2']],
    ['G7 5-3', G7, [5, 3], ['bar/20 bar/22']],
    ['G8 part of a double', ['8:1 7:1 off:13', '22:2 off:13'], [4, 4], ['8/4']],
    ['G9 5-5', G9, [5, 5], ['6/1 3/off 3/off 1/off']],
    ['G9 4-2', G9, [4, 2], ['6/2 3/1', '6/2 2/off']],
    ['G9 6-3', G9, [6, 3], ['6/off 3/off', '6/3 3/off']],
    ['G10 hits on the way', ['bar:1 13:14', '1:13 3:1 5:1'], [3, 2], ['bar/22* 22/20*', 'bar/22* 13/11', 'bar/23 23/20*', 'bar/23 13/10']],
  ];
  it.each(cases)('%s', (_, [mover, other], roll, plays) => {
    for (const seat of seats) {
      const pts = place(seat, mover, other);
      for (const dice of [roll, [roll[1], roll[0]] as Roll]) {
        const found = canonicalPlays(pts, seat, dice);
        expect(new Set(found.map((p) => finish(pts, seat, p)))).toEqual(new Set(plays.map((p) => after(pts, seat, p))));
        expect(found).toHaveLength(plays.length);
        expect(hasPlay(pts, seat, dice)).toBe(plays.length > 0);
      }
    }
  });
});

describe('plays from the start', () => {
  const counts: Record<string, Record<string, number>> = {
    [CLASSIC]: {
      11: 42, 21: 15, 31: 16, 41: 14, 51: 8, 61: 10, 22: 75, 32: 17, 42: 18, 52: 8, 62: 14,
      33: 73, 43: 17, 53: 9, 63: 14, 44: 52, 54: 9, 64: 14, 55: 4, 65: 7, 66: 11,
    },
    [HYPER]: {
      11: 7, 21: 6, 31: 7, 41: 7, 51: 7, 61: 7, 22: 11, 32: 8, 42: 8, 52: 8, 62: 8,
      33: 15, 43: 9, 53: 9, 63: 9, 44: 15, 54: 9, 64: 9, 55: 15, 65: 9, 66: 12,
    },
  };
  it.each([['classic', CLASSIC], ['hyper', HYPER]])('%s, all 21 rolls', (_, start) => {
    const pts: Both = [side(start), side(start)];
    const found = Object.fromEntries(Object.keys(counts[start]!).map((k) => [k, canonicalPlays(pts, 1, [Number(k[0]), Number(k[1])]).length]));
    expect(found).toEqual(counts[start]);
  });
  it('counts pips', () => {
    expect([pips(side(CLASSIC)), pips(side(HYPER)), pips(side('bar:2 1:1'))]).toEqual([167, 69, 51]);
  });
  it('stops looking once it knows enough', () => {
    expect(canonicalPlays([side(CLASSIC), side(CLASSIC)], 0, [2, 2], 2)).toHaveLength(2);
  });
});

describe('size of the win', () => {
  it.each([['off:1 24:1 1:13', 1], ['18:1 1:14', 2], ['19:1 1:14', 3], ['24:1 1:14', 3], ['bar:1 1:14', 3]])('%s → %i', (loser, size) => {
    expect(winSize(side(loser))).toBe(size);
  });
});

// ---- the slow way: every order of the dice, no memory, no canonical order; then keep the longest plays ----------

function bruteForce(pts: Both, seat: Seat, dice: Roll): Set<string> {
  const all: { key: string; used: number[] }[] = [];
  const walk = (at: Both, rest: number[], used: number[]): void => {
    all.push({ key: positionKey(at), used });
    for (const die of new Set(rest)) {
      for (let from = 1; from <= BAR; from++) {
        const mine = at[seat];
        const theirs = at[otherSeat(seat)];
        if (!mine[from] || (mine[BAR] && from !== BAR)) continue;
        const to = from - die;
        if (to >= 1 && theirs[25 - to]! > 1) continue;
        if (to < 1 && (mine.some((n, i) => n > 0 && i > HOME) || (to < 0 && mine.some((n, i) => n > 0 && i > from)))) continue;
        walk(moveOne(at, seat, from, Math.max(OFF, to)).pts, without(rest, die), [...used, die]);
      }
    }
  };
  walk(pts, spread(dice), []);
  const most = Math.max(...all.map((x) => x.used.length));
  if (most === 0) return new Set();
  let best = all.filter((x) => x.used.length === most);
  const high = Math.max(...dice);
  if (most === 1 && best.some((x) => x.used[0] === high)) best = best.filter((x) => x.used[0] === high);
  return new Set(best.map((x) => x.key));
}

describe('against the slow way', () => {
  it('finds the same plays on 500 random positions', () => {
    let cur: SeedCursor = { seed: 'positions', n: 0 };
    const draw = (max: number): number => {
      const [v, next] = nextInt(cur, max);
      cur = next;
      return v;
    };
    const kinds = { none: 0, one: 0, bar: 0, off: 0 };
    for (let i = 0; i < 500; i++) {
      const total = draw(3) === 0 ? 3 : 8 + draw(8);
      const pts: [Pts, Pts] = [side(''), side('')];
      const reach = [6, 12, 24][draw(3)]!; // some positions are bear-offs, some are all over the board
      for (const s of seats) {
        for (let c = 0; c < total; c++) {
          let at = draw(12) === 0 ? (draw(2) ? BAR : OFF) : 1 + draw(reach);
          while (at >= 1 && at <= 24 && pts[otherSeat(s)][25 - at]) at -= 1;
          pts[s][at]! += 1;
        }
      }
      const seat = draw(2) as Seat;
      const dice: Roll = [1 + draw(6), 1 + draw(6)];
      const plays = canonicalPlays(pts, seat, dice);
      const keys = plays.map((p: Step[]) => finish(pts, seat, p));
      expect(new Set(keys)).toEqual(bruteForce(pts, seat, dice));
      expect(new Set(keys).size).toBe(plays.length);
      kinds.none += Number(plays.length === 0);
      kinds.one += Number(plays.length === 1);
      kinds.bar += Number(pts[seat][BAR]! > 0);
      kinds.off += Number(rearmost(pts[seat]) <= HOME);
    }
    for (const n of Object.values(kinds)) expect(n).toBeGreaterThanOrEqual(10); // the sample really holds the odd ones
  });
});

describe('single steps', () => {
  it('lists the higher die first, then the checker farther back', () => {
    const steps = legalSteps([side(CLASSIC), side(CLASSIC)], 0, [6, 2]);
    expect(steps.map((s) => `${s.from}/${s.to}`)).toEqual(['24/18', '13/7', '8/2', '24/22', '13/11', '8/6', '6/4']);
  });
  it('says when a step bumps', () => {
    expect(legalSteps(place(1, '8:1 3:1', '20:1 2:1'), 1, [3])[0]).toEqual({ from: 8, die: 3, to: 5, hit: true });
  });
  it('never moves past the bar or off a point that is empty', () => {
    const mine = side('bar:1 6:2');
    expect([landing(mine, side(''), 6, 2), landing(mine, side(''), 5, 2), landing(mine, side(''), BAR, 2)]).toEqual([null, null, 23]);
  });
});
