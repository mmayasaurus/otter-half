// How the Tide looks at a board of stones. The search, the slips and the thinking pause are the bot kit's.
import { alphaBeta, pickOne, ruleBased, switchStrategy, tuneLevels, type BotSpec, type LevelTuning, type Strategy } from '@/kits/table-bot-kit';
import type { Seat } from '@/kits/table-core-kit';
import { TIDE } from './content';
import { game, phaseOf, toneNext, windows, type GomokuMove, type GomokuState } from './rules';

/** Worth of an open window holding k stones of one tone, for the judgement and for the heat of its open points. */
const WORTH = [0, 1, 8, 40, 120];
const HEAT = [0, 1, 6, 30, 400];

interface Survey {
  /** Windows with exactly k stones of a tone and none of the other: count[tone − 1][k]. */
  count: [number[], number[]];
  /** Points where one more stone of the tone wins. */
  finish: [Set<number>, Set<number>];
  heat: number[];
}

/** One pass over every window. */
export function survey(s: GomokuState): Survey {
  const { cells, exact } = s;
  const out: Survey = { count: [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], finish: [new Set(), new Set()], heat: new Array<number>(cells.length).fill(0) };
  for (const w of windows(s.size)) {
    let dark = 0;
    let light = 0;
    for (let i = 0; i < 5; i++) {
      const p = cells[w[i]!];
      if (p === 1) dark++;
      else if (p === 2) light++;
    }
    const k = dark + light;
    if (k === 0 || k === 5 || (dark && light)) continue;
    const tone = dark ? 1 : 2;
    if (exact && (cells[w[5]] === tone || cells[w[6]] === tone)) continue; // it could only become six
    out.count[tone - 1]![k]! += 1;
    for (let i = 0; i < 5; i++) {
      const c = w[i]!;
      if (cells[c]) continue;
      out.heat[c]! += HEAT[k]!;
      if (k === 4) out.finish[tone - 1]!.add(c);
    }
  }
  return out;
}

/** The position from `seat`'s side. Good for whoever is to move, unless the other tone has two ways to finish. */
export function evaluate(s: GomokuState, seat: Seat): number {
  const { count, finish } = survey(s);
  const me = toneNext(s) - 1;
  const them = 1 - me;
  let score: number;
  if (finish[me]!.size) score = 50_000;
  else if (finish[them]!.size >= 2) score = -40_000;
  else {
    score = 20;
    for (let k = 1; k <= 4; k++) score += WORTH[k]! * (count[me]![k]! - count[them]![k]!);
    if (count[me]![3]! >= 2 && !finish[them]!.size) score += 400;
  }
  return seat === s.turn ? score : 0 - score;
}

const fromCentre = (n: number, cell: number): number => {
  const mid = (n - 1) / 2;
  return Math.max(Math.abs(Math.floor(cell / n) - mid), Math.abs((cell % n) - mid));
};

/** The few points worth thinking about: finish, else block, else the warmest points near other stones. */
const candidates = (cut: number) => (s: GomokuState, moves: GomokuMove[]): GomokuMove[] => {
  if (moves[0]?.t !== 'stone') return moves;
  const { finish, heat } = survey(s);
  const me = toneNext(s) - 1;
  const must = finish[me]!.size ? finish[me]! : finish[1 - me]!;
  const at = (cells: number[]): GomokuMove[] => cells.map((cell) => ({ t: 'stone', cell }));
  if (must.size) return at([...must].sort((a, b) => a - b));
  const open = s.cells.flatMap((p, cell) => (p ? [] : [cell]));
  const warm = open.filter((c) => heat[c]! > 0);
  return at((warm.length ? warm : open).sort((a, b) => heat[b]! - heat[a]! || fromCentre(s.size, a) - fromCentre(s.size, b) || a - b).slice(0, cut));
};

// ---- the opening -------------------------------------------------------------------------------------------

/** Dark, light, dark: openings that came out about even between two Tides. */
export const BOOK: Record<GomokuState['size'], readonly (readonly [number, number, number])[]> = {
  13: [[41, 36, 47], [67, 59, 70], [54, 119, 100], [68, 133, 121], [82, 32, 110], [41, 35, 96], [80, 84, 108], [83, 57, 29]],
  9: [[39, 33, 61], [29, 33, 46], [20, 67, 16], [19, 38, 46], [39, 30, 64]],
};

/** A cell after one of the eight ways to turn and mirror a square board. */
export function turned(n: number, cell: number, way: number): number {
  let r = Math.floor(cell / n);
  let c = cell % n;
  if (way & 1) c = n - 1 - c;
  if (way & 2) r = n - 1 - r;
  return way & 4 ? c * n + r : r * n + c;
}

function openingStone(s: GomokuState, rng: () => number): GomokuMove {
  const { size: n, log } = s;
  const lines = BOOK[n].flatMap((entry) => Array.from({ length: 8 }, (_, way) => entry.map((cell) => turned(n, cell, way))));
  const known = lines.filter((line) => log.every((cell, i) => line[i] === cell));
  if (known.length) return { t: 'stone', cell: pickOne(rng, known)[log.length]! };
  // not in the book (somebody else began): a loose gap from the first stone, not too far from the middle
  const first = log[0]!;
  const gap = (cell: number): number => Math.max(Math.abs(Math.floor(cell / n) - Math.floor(first / n)), Math.abs((cell % n) - (first % n)));
  const loose = s.cells.flatMap((p, cell) => (!p && gap(cell) >= 3 && gap(cell) <= 4 && fromCentre(n, cell) <= 4 ? [cell] : []));
  return { t: 'stone', cell: pickOne(rng, loose) };
}
const opening = ruleBased<GomokuState, GomokuMove>((view, _legal, _seat, _level, rng) => openingStone(view, rng));

// ---- the three levels --------------------------------------------------------------------------------------

function strategy(cut: number, says: string): Strategy<GomokuState, GomokuMove> {
  const search = alphaBeta<GomokuState, GomokuMove>({ evaluate, order: candidates(cut) });
  const whole = switchStrategy<GomokuState, GomokuMove>((view) => (phaseOf(view) === 'opening' ? opening : search));
  return { ...whole, describe: (_tune: LevelTuning) => says };
}

export const botSpec: BotSpec<GomokuState, GomokuMove> = {
  game,
  strategy: { ripple: strategy(10, TIDE.ripple), swell: strategy(10, TIDE.swell), surge: strategy(12, TIDE.surge) },
  levels: tuneLevels({
    ripple: { depth: 1, timeBoxMs: 200, blunderRate: 0.5, evalNoise: 300 },
    swell: { depth: 2, timeBoxMs: 400, blunderRate: 0.25, blunderSpan: 600, evalNoise: 80 },
    surge: { depth: 6, timeBoxMs: 900, blunderRate: 0, evalNoise: 3 },
  }),
  disclosures: { all: [TIDE.all], ripple: [TIDE.missesThrees] },
};
