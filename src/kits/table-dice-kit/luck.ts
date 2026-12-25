// Luck arithmetic: how a match's rolls compare with what fair dice usually do. Numbers only, no words.
import type { Seat } from '@/kits/table-core-kit';
import { countFaces } from './dice';
import type { LuckOptions, LuckStats, RollRecord, SeatLuck } from './types';

/** Fewer fresh dice than this for a seat and there is nothing fair to say yet. */
export const THIN_DICE = 6;
const LEANED = 0.7;
const LOVED = 1.6;
const MAX_OUTCOMES = 50_000;

/** chances[m] = the chance that the largest matching group is at least m, memoised per (dice, sides). */
const groupTables = new Map<string, number[]>();

function groupTable(dice: number, sides: number): number[] {
  const key = `${dice}/${sides}`;
  const known = groupTables.get(key);
  if (known) return known;
  const exactly = new Array<number>(dice + 1).fill(0);
  const counts = new Array<number>(sides).fill(0);
  const visit = (left: number, largest: number): void => {
    if (left === 0) {
      exactly[largest]! += 1;
      return;
    }
    for (let f = 0; f < sides; f++) {
      counts[f]! += 1;
      visit(left - 1, Math.max(largest, counts[f]!));
      counts[f]! -= 1;
    }
  };
  visit(dice, 0);
  const total = sides ** dice;
  const table = exactly.map((_, m) => exactly.slice(m).reduce((a, b) => a + b, 0) / total);
  groupTables.set(key, table);
  return table;
}

/** The exact chance that at least `atLeast` of `dice` dice show the same face (1 when too many to count). */
export function ofAKindChance(dice: number, atLeast: number, sides = 6): number {
  if (atLeast <= 1) return 1;
  if (atLeast > dice) return 0;
  if (sides ** dice > MAX_OUTCOMES) return 1;
  return groupTable(dice, sides)[atLeast]!;
}

const highChances = new Map<string, number>();

/** The chance that `dice` dice add up to more than their average. */
export function pHigh(dice: number, sides = 6): number {
  const key = `${dice}/${sides}`;
  const known = highChances.get(key);
  if (known !== undefined) return known;
  let pMid = 0;
  if ((dice * (sides + 1)) % 2 === 0) {
    let ways = [1]; // ways[t] = ways to reach a total of t
    for (let d = 0; d < dice; d++) {
      const next = new Array<number>(ways.length + sides).fill(0);
      ways.forEach((w, t) => {
        for (let f = 1; f <= sides; f++) next[t + f]! += w;
      });
      ways = next;
    }
    pMid = ways[(dice * (sides + 1)) / 2]! / sides ** dice;
  }
  const p = (1 - pMid) / 2;
  highChances.set(key, p);
  return p;
}

/** The dice of a roll that were really thrown this time and are face up. */
export function freshDice(roll: RollRecord): number[] {
  return roll.dice.filter((v, i) => v >= 1 && roll.kept?.[i] !== true);
}

function longestRun(marks: readonly boolean[]): number {
  let best = 0;
  let run = 0;
  for (const m of marks) {
    run = m ? run + 1 : 0;
    if (run > best) best = run;
  }
  return best;
}

function bestRoll(counted: { roll: RollRecord; fresh: number[]; sum: number }[], sides: number, rate: LuckOptions['rate']): SeatLuck['best'] {
  let best: { index: number; rarity: number; score: number; sum: number } | null = null;
  counted.forEach(({ roll, fresh, sum }, index) => {
    const k = fresh.length;
    const rarity = k >= 2 && k <= 6 ? ofAKindChance(k, Math.max(...countFaces(fresh, Math.max(sides, ...fresh))), sides) : 1;
    // One "bigger is luckier" number either way; earlier rolls win ties because only a strict gain replaces.
    const score = rate ? rate(roll, [...fresh]) : -rarity;
    if (!best || score > best.score || (!rate && score === best.score && sum > best.sum)) best = { index, rarity, score, sum };
  });
  const found = best as { index: number; rarity: number } | null;
  if (!found) return null;
  const { roll, fresh } = counted[found.index]!;
  return { roll, ordinal: found.index + 1, fresh, rarity: found.rarity };
}

function seatLuck(rolls: readonly RollRecord[], sides: number, rate: LuckOptions['rate']): SeatLuck {
  const mu = (sides + 1) / 2;
  const variance = (sides * sides - 1) / 12;
  const counted = rolls
    .map((roll) => {
      const fresh = freshDice(roll);
      return { roll, fresh, sum: fresh.reduce((a, b) => a + b, 0) };
    })
    .filter((r) => r.fresh.length > 0);
  const all = counted.flatMap((r) => r.fresh);
  const dice = all.length;
  const sum = all.reduce((a, b) => a + b, 0);
  const faces = countFaces(all, sides);
  const pairs = counted.filter((r) => r.fresh.length === 2);
  const n = counted.length;
  let typicalRun = n;
  if (n >= 2) {
    const p = counted.reduce((acc, r) => acc + pHigh(r.fresh.length, sides), 0) / n;
    typicalRun = Math.max(1, Math.round(Math.log(n * (1 - p)) / Math.log(1 / p)));
  }
  return {
    rolls: n,
    dice,
    sum,
    mean: dice === 0 ? null : sum / dice,
    z: dice === 0 ? 0 : (sum - dice * mu) / Math.sqrt(dice * variance),
    pairRolls: pairs.length,
    doubles: pairs.filter((r) => r.fresh[0] === r.fresh[1]).length,
    top: faces[sides]!,
    hotRun: longestRun(counted.map((r) => r.sum * 2 > r.fresh.length * (sides + 1))),
    coldRun: longestRun(counted.map((r) => r.sum * 2 < r.fresh.length * (sides + 1))),
    typicalRun,
    faces,
    best: bestRoll(counted, sides, rate),
  };
}

function bandOf(size: number): 'even' | 'leaned' | 'loved' {
  return size < LEANED ? 'even' : size < LOVED ? 'leaned' : 'loved';
}

/** The seat that has the dice to itself, when exactly one seat has counted rolls. */
export function soloSeat(seats: readonly [SeatLuck, SeatLuck]): Seat | null {
  if (seats[0].rolls > 0 && seats[1].rolls === 0) return 0;
  if (seats[1].rolls > 0 && seats[0].rolls === 0) return 1;
  return null;
}

/** Everything the luck report is made of. Kept, blank and hidden dice never count. */
export function luckStats(rolls: readonly RollRecord[], o: LuckOptions = {}): LuckStats {
  const sides = o.sides ?? 6;
  const ordered = [...rolls].sort((a, b) => a.commitNo - b.commitNo);
  const valid = ordered.filter((r) => r.seat === 0 || r.seat === 1);
  if (import.meta.env?.DEV && valid.length !== ordered.length) {
    console.warn('table-dice-kit: luckStats ignored rolls whose seat is not 0 or 1');
  }
  const seats: [SeatLuck, SeatLuck] = [
    seatLuck(valid.filter((r) => r.seat === 0), sides, o.rate),
    seatLuck(valid.filter((r) => r.seat === 1), sides, o.rate),
  ];
  const [a, b] = seats;
  const variance = (sides * sides - 1) / 12;
  const lean = a.mean === null || b.mean === null ? 0 : (a.mean - b.mean) / Math.sqrt(variance * (1 / a.dice + 1 / b.dice));

  let band: LuckStats['band'] = 'thin';
  let favoured: Seat | null = null;
  const solo = soloSeat(seats);
  if (solo !== null) {
    const s = seats[solo];
    if (s.dice >= THIN_DICE) {
      band = bandOf(Math.abs(s.z));
      favoured = s.z >= LEANED ? solo : null;
    }
  } else if (a.dice >= THIN_DICE && b.dice >= THIN_DICE) {
    band = bandOf(Math.abs(lean));
    favoured = band === 'even' ? null : lean > 0 ? 0 : 1;
  }
  return { sides, expectedMean: (sides + 1) / 2, seats, lean, band, favoured };
}
