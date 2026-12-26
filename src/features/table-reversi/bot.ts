// How the Tide judges a beach. Pure: the worker, the page and the tests all use this file.
import { alphaBeta, switchStrategy, tuneLevels, withTuning } from '@/kits/table-bot-kit';
import type { BotSpec } from '@/kits/table-bot-kit';
import type { Seat } from '@/kits/table-core-kit';
import { DISCLOSURES } from './content';
import { canPlace, cornersOf, counts, game, type RvMove, type RvState, type Size } from './rules';

/** Worth of a spot by its distance to the nearest edge in each direction. Corners are counted on their own. */
const BY_EDGE: Readonly<Record<Size, readonly (readonly number[])[]>> = {
  8: [[0, -12, 8, 5], [-12, -30, -2, -2], [8, -2, 3, 2], [5, -2, 2, 1]],
  6: [[0, -12, 6], [-12, -25, -1], [6, -1, 2]],
};
/** Beside a corner that is already taken, the danger is gone. */
const SAFE = 6;

interface Table {
  weight: number[];
  corners: number[];
  /** For the three cells touching a corner, that corner; else -1. */
  guards: number[];
}

function tableOf(size: Size): Table {
  const edge = (i: number): number => Math.min(i, size - 1 - i);
  const corners = cornersOf(size);
  const weight: number[] = [];
  const guards: number[] = [];
  for (let cell = 0; cell < size * size; cell++) {
    const [r, c] = [Math.floor(cell / size), cell % size];
    weight.push(BY_EDGE[size][edge(r)]![edge(c)]!);
    const beside = edge(r) <= 1 && edge(c) <= 1 && !corners.includes(cell);
    guards.push(beside ? (r <= 1 ? 0 : size - 1) * size + (c <= 1 ? 0 : size - 1) : -1);
  }
  return { weight, corners, guards };
}
const TABLES: Readonly<Record<Size, Table>> = { 8: tableOf(8), 6: tableOf(6) };

/** Corners owned, mine minus theirs. */
function cornerLead(s: RvState, seat: Seat): number {
  let lead = 0;
  for (const cell of TABLES[s.size].corners) {
    const spot = s.cells[cell];
    if (spot !== 0) lead += spot === seat + 1 ? 1 : -1;
  }
  return lead;
}

function pebbleLead(s: RvState, seat: Seat): number {
  const [a, b] = counts(s.cells);
  return seat === 0 ? a - b : b - a;
}

/** Corners, good spots, choices, and near the end the count. The same for both seats, with the sign turned. */
export function evaluate(s: RvState, seat: Seat): number {
  const { weight, guards } = TABLES[s.size];
  let spots = 0;
  let filled = 0;
  let mine = 0;
  let theirs = 0;
  const foe: Seat = seat === 0 ? 1 : 0;
  for (let cell = 0; cell < s.cells.length; cell++) {
    const spot = s.cells[cell];
    if (spot === 0) {
      if (canPlace(s.cells, s.size, cell, seat)) mine += 1;
      if (canPlace(s.cells, s.size, cell, foe)) theirs += 1;
      continue;
    }
    filled += 1;
    const guard = guards[cell]!;
    const worth = guard >= 0 && s.cells[guard] !== 0 ? SAFE : weight[cell]!;
    spots += spot === seat + 1 ? worth : -worth;
  }
  const gap = mine - theirs;
  const choices = Math.round((200 * Math.abs(gap)) / (mine + theirs + 2)) * Math.sign(gap);
  const count = filled > 0.8 * s.cells.length ? 6 * pebbleLead(s, seat) : 0;
  return 300 * cornerLead(s, seat) + 4 * spots + choices + count + 0;
}

/** The way newcomers play: loves a big turn, and sees a corner only when it is on offer. */
export const evaluateGentle = (s: RvState, seat: Seat): number => 10 * pebbleLead(s, seat) + 150 * cornerLead(s, seat);

/** For the last few spots, where the search reaches the end. */
export const evaluateCount = (s: RvState, seat: Seat): number => 10 * pebbleLead(s, seat);

/** Corners first, then the better spots, then by cell. */
export function order(s: RvState, moves: RvMove[]): RvMove[] {
  const { weight, corners } = TABLES[s.size];
  const rank = (m: RvMove): number => (corners.includes(m.cell) ? 1000 : weight[m.cell]!);
  return [...moves].sort((a, b) => rank(b) - rank(a) || a.cell - b.cell);
}

const openSpots = (s: RvState): number => {
  const [a, b] = counts(s.cells);
  return s.cells.length - a - b;
};

const gentle = alphaBeta<RvState, RvMove>({ evaluate: evaluateGentle, order });
const main = alphaBeta<RvState, RvMove>({ evaluate, order });
const exact = withTuning(alphaBeta<RvState, RvMove>({ evaluate: evaluateCount, order }), { depth: 10, timeBoxMs: 1200, blunderRate: 0, evalNoise: 0 });

export const botSpec: BotSpec<RvState, RvMove> = {
  game,
  strategy: { ripple: gentle, swell: main, surge: switchStrategy<RvState, RvMove>((view) => (openSpots(view) <= 8 ? exact : main)) },
  levels: tuneLevels({ ripple: { depth: 1 }, swell: { depth: 3 }, surge: { depth: 5 } }),
  disclosures: DISCLOSURES,
};
