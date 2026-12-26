// How the Tide draws lines (spec 4.9). Every level returns a scored list, 100 points to a pool; slips and noise are
// the kit's. No React, no board kit: the worker loads this file.
import { DEFAULT_LEVELS, ruleBased } from '@/kits/table-bot-kit';
import type { BotSpec, Scored } from '@/kits/table-bot-kit';
import { DISCLOSURES } from './content';
import { game, topology } from './rules';
import type { DotsMove, DotsState, Topology } from './rules';

// ---- a light copy of the board to draw on --------------------------------------------------------------------

interface Sand {
  grid: Topology;
  /** By line: 1 while it is open. */
  open: Uint8Array;
  /** By pool: how many of its sides are open. */
  sides: Uint8Array;
  /** Open lines left. */
  left: number;
}

function sandOf(s: Pick<DotsState, 'n' | 'lines'>): Sand {
  const grid = topology(s.n);
  const open = Uint8Array.from(s.lines, (owner) => (owner === 0 ? 1 : 0));
  return { grid, open, sides: Uint8Array.from(grid.sidesOf, (sides) => sides.filter((l) => open[l]).length), left: open.reduce((n, x) => n + x, 0) };
}
const copyOf = (b: Sand): Sand => ({ grid: b.grid, open: b.open.slice(), sides: b.sides.slice(), left: b.left });

/** Draws a line and says how many pools it closed. */
function cut(b: Sand, line: number): number {
  b.open[line] = 0;
  b.left -= 1;
  let closed = 0;
  for (const p of b.grid.poolsOf[line]!) if (--b.sides[p]! === 0) closed += 1;
  return closed;
}

/** Takes everything on offer and says how many pools that was. */
function takeAll(b: Sand): number {
  let taken = 0;
  for (let p = 0; p < b.sides.length; p++) {
    if (b.sides[p] !== 1) continue;
    taken += cut(b, b.grid.sidesOf[p]!.find((l) => b.open[l])!);
    p = -1; // closing one pool can free an earlier one
  }
  return taken;
}

function safeLines(b: Sand): number[] {
  const out: number[] = [];
  for (let l = 0; l < b.open.length; l++) if (b.open[l] && b.grid.poolsOf[l]!.every((p) => b.sides[p]! > 2)) out.push(l);
  return out;
}

// ---- the end of the game, exactly ----------------------------------------------------------------------------

const EXACT_LINES = 12;

/** Pools for whoever moves minus pools for the other, from here on, when both play perfectly. At most 12 open lines. */
function solver(b: Sand): (gone: readonly number[]) => number {
  const lines = [...b.open.keys()].filter((l) => b.open[l]);
  const at = new Map(lines.map((l, i) => [l, 1 << i]));
  /** By open line: its pools, each as the set of its open sides. */
  const around = lines.map((l) => b.grid.poolsOf[l]!.map((p) => b.grid.sidesOf[p]!.reduce((set, side) => set | (at.get(side) ?? 0), 0)));
  const known = new Map<number, number>([[0, 0]]);
  const value = (open: number): number => {
    const seen = known.get(open);
    if (seen !== undefined) return seen;
    let best = -Infinity;
    for (let i = 0; i < lines.length; i++) {
      const bit = 1 << i;
      if (!(open & bit)) continue;
      let closed = 0;
      for (const pool of around[i]!) if ((pool & open) === bit) closed += 1;
      const rest = value(open ^ bit);
      best = Math.max(best, closed > 0 ? closed + rest : -rest);
    }
    known.set(open, best);
    return best;
  };
  return (gone) => value(gone.reduce((set, l) => set & ~at.get(l)!, (1 << lines.length) - 1));
}

// ---- chains and loops ----------------------------------------------------------------------------------------

const ends = new Map<string, number>();

/**
 * Value for the player who must open the next one, when only chains and loops of these lengths are left. The other
 * side eats what is opened, or leaves two pools of a chain (four of a loop) to keep the upper paw.
 */
export function endValue(chains: readonly number[], loops: readonly number[]): number {
  if (!chains.length && !loops.length) return 0;
  const up = (a: number, b: number): number => a - b;
  const [c, o] = [[...chains].sort(up), [...loops].sort(up)];
  const key = `${c.join()}|${o.join()}`;
  const known = ends.get(key);
  if (known !== undefined) return known;
  let best = -Infinity;
  const open = (length: number, leave: number, rest: number): void => {
    best = Math.max(best, -Math.max(length + rest, leave ? length - 2 * leave - rest : -Infinity));
  };
  c.forEach((length, i) => length !== c[i - 1] && open(length, length >= 3 ? 2 : 0, endValue(c.toSpliced(i, 1), o)));
  o.forEach((length, i) => length !== o[i - 1] && open(length, 4, endValue(c, o.toSpliced(i, 1))));
  if (ends.size > 20_000) ends.clear();
  ends.set(key, best);
  return best;
}

/** The pools with exactly two open sides, grouped by the open lines between them. */
function groups(b: Sand): { chains: number[]; loops: number[] } {
  const chains: number[] = [];
  const loops: number[] = [];
  const seen = new Uint8Array(b.sides.length);
  for (let start = 0; start < b.sides.length; start++) {
    if (seen[start] || b.sides[start] !== 2) continue;
    const queue = [start];
    seen[start] = 1;
    let links = 0; // each is met from both of its pools
    for (let i = 0; i < queue.length; i++) {
      for (const l of b.grid.sidesOf[queue[i]!]!) {
        if (!b.open[l]) continue;
        for (const q of b.grid.poolsOf[l]!) {
          if (q === queue[i] || b.sides[q] !== 2) continue;
          links += 1;
          if (!seen[q]) {
            seen[q] = 1;
            queue.push(q);
          }
        }
      }
    }
    (links / 2 >= queue.length ? loops : chains).push(queue.length);
  }
  return { chains, loops };
}

/** How many pools one could leave behind to make the other side open the next run; 0 when that is impossible. */
function leavable(b: Sand): 0 | 2 | 4 {
  let loop = false;
  for (let start = 0; start < b.sides.length; start++) {
    if (b.sides[start] !== 1) continue;
    let pool = start;
    let from = -1;
    let length = 1;
    for (;;) {
      const line = b.grid.sidesOf[pool]!.find((l) => b.open[l] && l !== from)!;
      const next = b.grid.poolsOf[line]!.find((p) => p !== pool);
      if (next === undefined || b.sides[next]! > 2) {
        if (length >= 2) return 2;
        break;
      }
      length += 1;
      if (b.sides[next] === 1) { // free from both ends: an opened loop, or a corridor cut off at both sides
        loop ||= length >= 4;
        break;
      }
      pool = next;
      from = line;
    }
  }
  return loop ? 4 : 0;
}

const FILL_INS = 16;

/** Value for the player to move when no pool is free. */
function restValue(b: Sand, rng: () => number): number {
  const safe = safeLines(b);
  if (!safe.length) {
    const { chains, loops } = groups(b);
    return endValue(chains, loops);
  }
  let sum = 0;
  for (let i = 0; i < FILL_INS; i++) {
    const copy = copyOf(b);
    let sign = 1;
    for (let list = safe; list.length > 0; list = list.filter((l) => copy.open[l] && copy.grid.poolsOf[l]!.every((p) => copy.sides[p]! > 2))) {
      cut(copy, list[Math.floor(rng() * list.length)]!);
      sign = -sign;
    }
    const { chains, loops } = groups(copy);
    sum += sign * endValue(chains, loops);
  }
  return sum / FILL_INS;
}

/** What the rest of the game is worth to whoever moves next. */
function worth(b: Sand, rng: () => number): number {
  const leave = leavable(b);
  const after = copyOf(b);
  const taken = takeAll(after);
  const rest = restValue(after, rng);
  return leave ? Math.max(taken + rest, taken - 2 * leave - rest) : taken + rest;
}

// ---- the three levels ----------------------------------------------------------------------------------------

type List = Scored<DotsMove>[];
/** Scores the lines in `lines` and, when it is on offer, the Scoop. */
function score(view: DotsState, legal: DotsMove[], line: (l: number) => number | null, scoop: () => number): List {
  const { index } = topology(view.n);
  return legal.flatMap((move) => {
    const points = move.t === 'scoop' ? scoop() : line(index.get(move.line)!);
    return points === null ? [] : [{ move, score: points }];
  });
}
const freeAt = (b: Sand, line: number): number => b.grid.poolsOf[line]!.filter((p) => b.sides[p] === 1).length;
const isSafe = (b: Sand, line: number): boolean => b.grid.poolsOf[line]!.every((p) => b.sides[p]! > 2);

const ripple = ruleBased<DotsState, DotsMove>((view, legal) => {
  const b = sandOf(view);
  return score(view, legal, (l) => (freeAt(b, l) ? 100 * freeAt(b, l) + 60 : isSafe(b, l) ? 0 : -40), () => 100 * takeAll(copyOf(b)) + 60);
}, { describe: 'Takes any pool within reach.' });

const swell = ruleBased<DotsState, DotsMove>((view, legal) => {
  const b = sandOf(view);
  const line = (l: number): number => {
    if (freeAt(b, l)) return 100 * freeAt(b, l) + 50;
    if (isSafe(b, l)) return 0;
    const next = copyOf(b);
    cut(next, l);
    return -100 * takeAll(next);
  };
  return score(view, legal, line, () => 100 * takeAll(copyOf(b)) + 60);
}, { describe: 'Counts how many pools each line would give away.' });

const MANY_SAFE = 24;

const surge = ruleBased<DotsState, DotsMove>((view, legal, _seat, _level, rng) => {
  const b = sandOf(view);

  if (b.left <= EXACT_LINES) {
    const value = solver(b);
    const line = (l: number): number => 100 * (freeAt(b, l) ? freeAt(b, l) + value([l]) : -value([l]));
    return score(view, legal, line, () => {
      const after = copyOf(b);
      const taken = takeAll(after);
      return 100 * (taken + value([...b.open.keys()].filter((l) => b.open[l] && !after.open[l]))) + 1;
    });
  }

  const safe = safeLines(b);
  const free = b.sides.includes(1);
  const scoop = (): number => {
    const after = copyOf(b);
    const taken = takeAll(after);
    if (after.left <= EXACT_LINES) return Math.round(100 * (taken + solver(after)([]))) + 1;
    return safeLines(after).length ? 100 * taken + 60 : 100 * (taken + restValue(after, rng)) + 1;
  };
  if (!free && safe.length > MANY_SAFE) return score(view, legal, (l) => (isSafe(b, l) ? 0 : -300), scoop);
  if (free && safe.length) return score(view, legal, (l) => (freeAt(b, l) ? 100 * freeAt(b, l) + 50 : -300), scoop);
  const line = (l: number): number | null => {
    if (safe.length && !isSafe(b, l)) return null;
    const next = copyOf(b);
    const closed = cut(next, l);
    const then = worth(next, rng);
    return Math.round(100 * (closed ? closed + then : -then));
  };
  return score(view, legal, line, scoop);
}, { describe: 'Reads the last twelve lines right to the end.' });

export const botSpec: BotSpec<DotsState, DotsMove> = {
  game,
  strategy: { ripple, swell, surge },
  levels: DEFAULT_LEVELS,
  disclosures: { ripple: [...DISCLOSURES.ripple], swell: [...DISCLOSURES.swell], surge: [...DISCLOSURES.surge] },
};
