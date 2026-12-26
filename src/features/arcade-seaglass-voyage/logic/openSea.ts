// Open Sea levels. The kit generates the board, but leaves the move count a guess and the stars at zero. Here a few
// quick bot runs settle both, the same way on both phones: everything depends on the level number alone.
import { calibrateLevel, generateLevel, sgSeed, type LevelDef } from '@/kits/arcade-seaglass-kit';

/** Share of bot runs that should meet the goals within the moves, by how hard the level means to be. */
const FIT: Record<LevelDef['band'], number> = { calm: 0.9, rolling: 0.75, choppy: 0.55 };
const LEAST = 8;
const MOST = 40;
const RUNS = 32;
const CHUNK = 4;
const LAYOUTS = 4;
const STAR_AT = [0.15, 0.55, 0.85] as const;
const STEP = 50;

/** The board of an Open Sea level as the kit first draws it: cheap, and enough to know how choppy the water is. */
export function drawOpenSea(n: number, layout = 0): LevelDef {
  return generateLevel(n - 1, layout === 0 ? sgSeed('sgv-open-sea', n) : sgSeed('sgv-open-sea', n, layout));
}

/** The fewest moves within which enough of the runs had met their goals, or null when too few ever did. */
export function fitOpenMoves(needed: readonly number[], share: number): number | null {
  if (needed.length === 0) return null;
  for (let m = LEAST; m <= MOST; m++) {
    if (needed.filter((x) => x <= m).length >= share * needed.length) return m;
  }
  return null;
}

/** Three rising marks from the scores of winning runs. */
export function starsFrom(scores: readonly number[]): [number, number, number] {
  const sorted = [...scores].sort((a, b) => a - b);
  const at = (share: number): number => {
    const v = sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))] ?? 0;
    return Math.max(STEP, Math.floor(v / STEP) * STEP);
  };
  const one = at(STAR_AT[0]);
  const two = Math.max(at(STAR_AT[1]), one + STEP);
  return [one, two, Math.max(at(STAR_AT[2]), two + STEP)];
}

/** Settles one level a few runs at a time, so a phone can draw a frame between two steps. */
export function* settleOpenSea(n: number): Generator<void, LevelDef> {
  let spare: LevelDef | null = null;
  for (let layout = 0; layout < LAYOUTS; layout++) {
    const drawn = drawOpenSea(n, layout);
    const needed: number[] = [];
    for (let i = 0; i < RUNS; i += CHUNK) {
      needed.push(...calibrateLevel(drawn, CHUNK, { moveCap: MOST, seedBase: 1000 + i }).needed);
      yield;
    }
    const fitted = fitOpenMoves(needed, FIT[drawn.band]);
    if (fitted === null && layout + 1 < LAYOUTS) continue;         // too stubborn a board: draw another
    const level: LevelDef = { ...drawn, moves: fitted ?? MOST };
    const scores: number[] = [];
    for (let i = 0; i < RUNS; i += CHUNK) {
      scores.push(...calibrateLevel(level, CHUNK, { seedBase: 2000 + i }).winScores);
      yield;
    }
    level.stars = starsFrom(scores);
    if (scores.length > 0) return level;
    spare = level;
  }
  return spare ?? drawOpenSea(n);
}
