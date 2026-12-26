// The Tide at Sea Battle (spec 4.10). It sees only its own view, throws one pebble at a time in its head, then commits.
import { BLUNDER_ANY, chance, pickOne, ruleBased, tuneLevels } from '@/kits/table-bot-kit';
import type { BotSpec, LevelTuning } from '@/kits/table-bot-kit';
import { otherSeat } from '@/kits/table-core-kit';
import type { BotLevel, Seat, TableGame } from '@/kits/table-core-kit';
import { TIDE } from './content';
import { cellsOf, fits, randomFleet } from './fleet';
import { game, looseHits, openCells, pebbles } from './rules';
import type { SeaMove, SeaState, Side } from './rules';

/** Swell and Surge: every mooring a boat still afloat could have. One that explains a loose hit counts ten times as much per hit. */
export function heat(side: Side, size: number): number[] {
  const score = side.marks.map(() => 0);
  const loose = new Set(looseHits(side, size));
  // splashes, cleared water and found boats: nothing else can lie there
  const shut = side.marks.map((m, c) => m === 1 || m === 3 || (m === 2 && !loose.has(c)));
  for (const { len, sunk } of side.boats) {
    if (sunk) continue;
    for (const dir of [0, 1]) {
      for (let at = 0; at < shut.length; at++) {
        if (!fits(at, dir, len, size)) continue;
        const cells = cellsOf(at, dir, len, size);
        if (cells.some((c) => shut[c])) continue;
        const k = cells.filter((c) => loose.has(c)).length;
        if (k === len) continue;
        for (const c of cells) if (!loose.has(c)) score[c]! += 10 ** k;
      }
    }
  }
  return score;
}

/** Ripple: next door to a loose hit, and twice as keen when that makes a line of three. */
export function follow(side: Side, size: number): number[] {
  const loose = new Set(looseHits(side, size));
  return side.marks.map((m, c) => {
    if (m !== 0) return 0;
    const row = Math.floor(c / size);
    const col = c % size;
    let best = 0;
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      const hit = (steps: number): boolean => {
        const r = row + dr * steps;
        const k = col + dc * steps;
        return r >= 0 && r < size && k >= 0 && k < size && loose.has(r * size + k);
      };
      if (hit(1)) best = Math.max(best, hit(2) ? 2 : 1);
    }
    return best;
  });
}

const SLIPS = [4, 3, 2, 1];
/** Mean 0, standard deviation 1: a sum of four uniforms, the same on every phone. */
const bell = (rng: () => number): number => (rng() + rng() + rng() + rng() - 2) * 1.7320508;

function pickCell(open: readonly number[], score: readonly number[], rng: () => number, tune: LevelTuning): number {
  const ranked = open.map((cell) => ({ cell, value: 100 * score[cell]! })).sort((a, b) => b.value - a.value);
  const top = ranked[0]!.value;
  if (chance(rng, tune.blunderRate)) {
    const span = tune.blunderSpan ?? BLUNDER_ANY;
    const slips = ranked.filter((c) => c.value < top && c.value >= top - span).slice(0, SLIPS.length);
    if (slips.length) return pickOne(rng, slips.flatMap((c, i) => Array.from({ length: SLIPS[i]! }, () => c.cell)));
  }
  const noisy = ranked.map((c) => ({ cell: c.cell, value: c.value + (tune.evalNoise > 0 ? bell(rng) * tune.evalNoise : 0) }));
  const best = Math.max(...noisy.map((c) => c.value));
  return pickOne(rng, noisy.filter((c) => c.value === best)).cell;
}

export function pickVolley(view: SeaState, seat: Seat, level: BotLevel, rng: () => number, tune: LevelTuning): number[] {
  const target = view.sides[otherSeat(seat)];
  const imagined: Side = { ...target, marks: target.marks.slice() };
  const cells: number[] = [];
  for (let left = pebbles(view, seat); left > 0; left--) {
    const score = level === 'ripple' ? follow(imagined, view.size) : heat(imagined, view.size);
    const cell = pickCell(openCells(imagined), score, rng, tune);
    cells.push(cell);
    imagined.marks[cell] = 1; // a splash, so the next pebble spreads out
  }
  return cells.sort((a, b) => a - b);
}

const policy = (describe: string) =>
  ruleBased<SeaState, SeaMove>((view, _legal, seat, level, rng, tune) => (
    view.sides[seat].placed
      ? { t: 'fire', cells: pickVolley(view, seat, level, rng, tune) }
      : { t: 'place', fleet: randomFleet((max) => Math.min(max - 1, Math.floor(rng() * max))) }
  ), { describe });

/**
 * The kit accepts a bot move only when its key is among those of `legalMoves`, and ours is a sample. With the kind of move
 * as its key every volley and every fleet passes; `apply` remains the judge. Moves travel to the worker as plain objects.
 */
export const botGame: TableGame<SeaState, SeaMove, any, any> = { ...game, encode: (m) => m.t };

const ripple = policy(TIDE.ripple);
const weighing = policy(TIDE.heat);
export const botSpec: BotSpec<SeaState, SeaMove> = {
  game: botGame,
  strategy: { ripple, swell: weighing, surge: weighing },
  levels: tuneLevels({
    ripple: { blunderRate: 0.25, blunderSpan: BLUNDER_ANY, evalNoise: 30 },
    swell: { blunderRate: 0.1, blunderSpan: 250, evalNoise: 500 },
    surge: { blunderRate: 0, blunderSpan: 80, evalNoise: 0 },
  }),
  disclosures: { ripple: [TIDE.discloseRipple], all: [TIDE.discloseAll] },
};
