// generateLevel, freePlayLevel and validateLevel (spec 4.16 and 4.17).
import { unpackCells } from '../deps';
import { hasTile, isAnchor, isBarnacle, isFreeTile, isHole, seabedOf } from '../board';
import { SG_CELLS, SG_COLS, SG_ROWS } from '../constants';
import { movableCells } from '../current';
import { layoutOf, startSim } from '../engine';
import { sgSeed, Stream } from '../prng';
import type { LevelDef, Objective } from '../types';
import { encodeLayout, PRESET_ANCHOR, PRESET_TANGLE } from './art';
import { bandFor, GEN_FEATURES, type Goal, type RampRow, rampRow } from './ramp';
import { BARNACLE_PATTERNS, HOLE_TEMPLATES, innermostFirst, mirrored, SAND_PATTERNS, SHAPED_TEMPLATES } from './templates';

const rowOf = (i: number): number => Math.floor(i / SG_COLS);
const roundTo = (value: number, step: number): number => Math.max(step, Math.round(value / step) * step);

class Dice {
  private readonly stream: Stream;
  constructor(seed: number) { this.stream = new Stream(seed); }
  int = (n: number): number => this.stream.int(n);
  between(range: readonly [number, number]): number { return range[0] + this.int(range[1] - range[0] + 1); }
  chance(share: number | undefined): boolean { return this.int(1000) < Math.round((share ?? 0) * 1000); }
  pick<T>(items: readonly T[]): T { return items[this.int(items.length)]; }
  /** `n` different items in random order. */
  some<T>(items: readonly T[], n: number): T[] {
    const pool = items.slice();
    const out: T[] = [];
    while (out.length < n && pool.length > 0) out.push(pool.splice(this.int(pool.length), 1)[0]);
    return out;
  }
}

function pickGoals(row: RampRow, dice: Dice): Goal[] {
  const pool = row.goals.filter((goal) => GEN_FEATURES.anchors || goal !== 'sink-anchors');
  const want = Math.min(dice.between(row.goalCount), pool.length);
  const goals = dice.some(pool, want);
  // A bare score target sits oddly beside a concrete goal, so it only ever stands alone.
  return goals.length > 1 && goals.includes('score') ? goals.filter((goal) => goal !== 'score') : goals;
}

function placeBarnacles(row: RampRow, dice: Dice, free: (i: number) => boolean, hasPool: boolean): number[] {
  const spec = row.barnacles;
  if (!spec) return [];
  const [min, max] = spec.count;
  const options: Array<() => number[]> = [];
  const pairs = (n: number): number[] => {
    const spots = [0, 1, 2].flatMap((col) => [2, 3, 4, 5, 6].map((r) => [col, r] as const));
    return BARNACLE_PATTERNS.pairs(dice.some(spots.filter(([col, r]) => mirrored(col, r).every(free)), n));
  };
  const lowPairs = Math.ceil(min / 2);
  const highPairs = Math.floor(max / 2);
  options.push(() => pairs(dice.between([lowPairs, highPairs])));
  options.push(() => BARNACLE_PATTERNS.posts(dice.between([2, 4]), max >= 6 && dice.chance(0.5) ? 3 : 2));
  if (hasPool) options.push(() => BARNACLE_PATTERNS.cap(), () => BARNACLE_PATTERNS.cap());
  if (max >= 6) options.push(() => BARNACLE_PATTERNS.wall(dice.between([3, 5]), dice.chance(0.5) ? 1 : 2));
  if (max >= 10) options.push(() => [...BARNACLE_PATTERNS.wall(dice.between([4, 5]), 1), ...BARNACLE_PATTERNS.pairs([[dice.int(3), 2]])]);
  const cells = [...new Set(dice.pick(options)())].filter(free);
  return cells.length >= min && cells.length <= max ? cells : pairs(lowPairs);
}

function placeSand(row: RampRow, dice: Dice, isBoard: (i: number) => boolean): { cells: number[]; pool: boolean } {
  const [min, max] = row.sand ?? [0, 0];
  const pool = SAND_PATTERNS.pool();
  const scatter = (): number[] => SAND_PATTERNS.scatter(dice.between([Math.ceil(min / 2), Math.floor(Math.min(max, 20) / 2)]), dice.int);
  const fixed = row.sandPattern === 'floor' ? SAND_PATTERNS.floor(2) : row.sandPattern === 'pool' ? pool
    : row.sandPattern === 'scatter' ? scatter() : null;
  const options: number[][] = (fixed ? [fixed] : [
    SAND_PATTERNS.floor(1), SAND_PATTERNS.floor(2), SAND_PATTERNS.floor(3), SAND_PATTERNS.frame(), pool, pool,
    SAND_PATTERNS.stripes(), SAND_PATTERNS.checker(), scatter(),
  ]).map((cells) => cells.filter(isBoard)).filter((cells) => cells.length >= min && cells.length <= max);
  const cells = options.length > 0 ? dice.pick(options) : scatter().filter(isBoard);
  return { cells, pool: cells.length > 0 && pool.every((i) => cells.includes(i)) && cells.length <= 12 };
}

function buildLevel(index: number, seed: number): LevelDef {
  const row = rampRow(index);
  const dice = new Dice(sgSeed('gen', index, seed));
  const goals = pickGoals(row, dice);
  const glasses = dice.chance(row.sixShare) ? 6 : row.glasses;

  const shape = dice.chance(row.holeShare) ? dice.pick(SHAPED_TEMPLATES) : 'open';
  const holes = new Uint8Array(SG_CELLS);
  for (const i of HOLE_TEMPLATES[shape]) holes[i] = 1;
  const codes = new Uint8Array(SG_CELLS);
  const isBoard = (i: number): boolean => !holes[i];

  const wantsSand = row.sand !== undefined && (goals.includes('clear-sand') || dice.chance(row.looseSand));
  const sand = wantsSand ? placeSand(row, dice, isBoard) : { cells: [], pool: false };

  const wantsBarnacles = row.barnacles !== undefined && (goals.includes('crack-barnacles') || dice.chance(row.barnacles.share));
  const barnacles = wantsBarnacles ? placeBarnacles(row, dice, isBoard, sand.pool) : [];
  const maxHits = row.barnacles?.hits ?? 1;
  // Mirror images carry the same number of hits. The level that introduces a tougher shell always shows one.
  const hitsByRow = new Map<string, number>();
  barnacles.forEach((i, k) => {
    const key = `${Math.min(i % SG_COLS, 6 - (i % SG_COLS))}:${rowOf(i)}`;
    if (!hitsByRow.has(key)) hitsByRow.set(key, k === 0 && maxHits > 1 ? maxHits : 1 + dice.int(maxHits));
    codes[i] |= (hitsByRow.get(key) as number) << 2;
  });

  const anchors: number[] = [];
  if (goals.includes('sink-anchors') && row.anchors) {
    const n = dice.between(row.anchors);
    const used = new Set<number>();
    const add = (cells: number[]): void => {
      for (const i of cells) { anchors.push(i); used.add(i % SG_COLS); }
    };
    const top = (cols: readonly number[], count: number): void => {
      for (const col of dice.some(cols, count)) add(mirrored(col, dice.int(3)).filter((i) => isBoard(i) && codes[i] === 0));
    };
    if (n % 2 === 1) top([3], 1);
    top([0, 1, 2], Math.floor(n / 2));
    for (const i of anchors) codes[i] |= PRESET_ANCHOR;
  }

  if (GEN_FEATURES.tangles && row.tangles && dice.chance(row.tangles.share)) {
    const n = Math.max(1, Math.floor(dice.between(row.tangles.count) / 2));
    const spots = [0, 1, 2].flatMap((col) => [2, 3, 4, 5, 6].map((r) => mirrored(col, r)))
      .filter((pair) => pair.every((i) => isBoard(i) && codes[i] === 0));
    for (const pair of dice.some(spots, n)) for (const i of pair) codes[i] |= PRESET_TANGLE;
  }

  const deep = row.deepSand ? dice.int(Math.floor(sand.cells.length / 4) + 1) & ~1 : 0;
  const order = innermostFirst(sand.cells);
  sand.cells.forEach((i) => { codes[i] |= order.indexOf(i) < deep ? 2 : 1; });

  let current: LevelDef['current'];
  if (row.current && dice.chance(row.current.share)) {
    const rows = [1, 2, 3, 4, 5, 6].filter((r) => {
      for (let i = r * SG_COLS; i < (r + 1) * SG_COLS; i++) if (holes[i] || codes[i] & 0x1c) return false;
      return true;
    });
    if (rows.length > 0) current = { row: dice.pick(rows), dir: dice.chance(0.5) ? 1 : -1, every: dice.between(row.current.every) };
  }

  let blockers = barnacles.length;
  for (let i = 0; i < SG_CELLS; i++) if (codes[i] & (PRESET_TANGLE | 3)) blockers++;
  const moves = Math.min(32, (row.baseMoves ?? 16) + 2 * goals.length + Math.floor(blockers / 6));
  const perMove = glasses === 4 ? 90 : glasses === 5 ? 70 : 55;
  const rate = glasses === 4 ? 1.5 : glasses === 5 ? 1.2 : 1;
  const objectives: Objective[] = goals.map((goal): Objective => {
    switch (goal) {
      case 'score': return { kind: 'score', target: roundTo(moves * perMove, 50) };
      case 'collect': return { kind: 'collect', glass: dice.int(glasses), count: roundTo(moves * rate, 5) };
      case 'clear-sand': return { kind: 'clear-sand' };
      case 'sink-anchors': return { kind: 'sink-anchors', count: anchors.length };
      case 'crack-barnacles':
        return { kind: 'crack-barnacles', count: Math.max(1, barnacles.length - 2 * dice.int(Math.floor(barnacles.length / 4) + 1)) };
    }
  });

  const level: LevelDef = {
    id: `g-${index}-${(seed >>> 0).toString(36)}`, index, glasses, ...encodeLayout(holes, codes), moves, objectives,
    specials: row.specials, stars: [0, 0, 0], band: bandFor(index),
  };
  if (current) level.current = current;
  return level;
}

/**
 * A level for a place on the voyage. Deterministic; re-rolls itself until the result is valid. Its move count
 * is a first guess and its stars are placeholders (`[0, 0, 0]`) until it is calibrated. Any index is accepted:
 * past the bundled set the last row of the ramp applies.
 */
export function generateLevel(index: number, seed: number): LevelDef {
  const place = Math.max(0, Math.floor(index));
  const base = seed >>> 0;
  let problems: string[] = [];
  for (let roll = 0; roll < 20; roll++) {
    const level = buildLevel(place, (base + roll) >>> 0);
    level.id = `g-${place}-${base.toString(36)}`;
    problems = validateLevel(level);
    if (problems.length === 0) return level;
  }
  throw new Error(`arcade-seaglass-kit: no valid level for index ${place}, seed ${base}: ${problems.join('; ')}`);
}

/** An open board with a current and no goals, for duels and the daily: a score run of `moves` swaps. */
export function freePlayLevel(seed: number, moves: number): LevelDef {
  const s = seed >>> 0;
  return {
    id: `f-${s.toString(36)}-${moves}`, index: 0, glasses: 5, mask: '', moves, objectives: [],
    current: { row: 2 + (s % 4), dir: s & 4 ? 1 : -1, every: 4 }, specials: 3,
    stars: [moves * 60, moves * 90, moves * 130], band: 'rolling',
  };
}

// ---------- validation ----------

export function validateLevel(level: LevelDef): string[] {
  const out: string[] = [];
  const int = (v: unknown, lo: number, hi: number): boolean => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
  if (!/^[a-z0-9-]{1,24}$/.test(level.id)) out.push(`id "${level.id}" must be 1 to 24 of a-z, 0-9 and -`);
  if (!int(level.glasses, 4, 6)) out.push('glasses must be 4 to 6');
  if (!int(level.moves, 5, 60)) out.push('moves must be 5 to 60');
  if (level.specials !== undefined && !int(level.specials, 0, 3)) out.push('specials must be 0 to 3');
  if (!level.stars.every((s, i) => s >= 0 && (i === 0 || s >= level.stars[i - 1]))) out.push('stars must be non-negative and ascending');

  let holes: ArrayLike<number> = new Uint8Array(SG_CELLS);
  let codes: ArrayLike<number> = new Uint8Array(SG_CELLS);
  try { if (level.mask) holes = unpackCells(level.mask, 1, SG_CELLS); } catch { return [...out, 'mask cannot be read']; }
  try { if (level.presets) codes = unpackCells(level.presets, 6, SG_CELLS); } catch { return [...out, 'presets cannot be read']; }

  let holeCount = 0;
  let sand = 0;
  let barnacles = 0;
  let tangles = 0;
  let anchors = 0;
  for (let i = 0; i < SG_CELLS; i++) {
    const code = codes[i];
    if (holes[i]) {
      holeCount++;
      if (code) out.push(`cell ${i} is a hole and cannot hold presets`);
      continue;
    }
    if ((code & 3) === 3) out.push(`cell ${i} has more than two layers of sand`);
    if (code & 3) sand++;
    if (code & 0x0c) {
      barnacles++;
      if (code & 0x30) out.push(`cell ${i} stacks a barnacle with a tangle or an anchor`);
    }
    if (code & PRESET_TANGLE) tangles++;
    if (code & PRESET_ANCHOR) {
      anchors++;
      if (code & PRESET_TANGLE) out.push(`cell ${i} is a tangled anchor`);
      if (rowOf(i) > 3) out.push(`the anchor at cell ${i} starts below row 3`);
    }
  }
  if (holeCount > 10) out.push('more than 10 holes');
  if (SG_CELLS - holeCount < 44) out.push('fewer than 44 board cells');
  for (let col = 0; col < SG_COLS; col++) {
    let open = 0;
    for (let row = 0; row < SG_ROWS; row++) if (!holes[row * SG_COLS + col]) open++;
    if (open < 4) out.push(`column ${col} has fewer than 4 cells`);
  }
  if (barnacles > 12) out.push('more than 12 barnacles');
  if (tangles > 8) out.push('more than 8 tangles');
  if (anchors > 4) out.push('more than 4 anchors');
  if (SG_CELLS - holeCount - barnacles - tangles - anchors < 30) out.push('fewer than 30 free glass cells');

  if (level.objectives.length > 3) out.push('more than 3 objectives');
  const seen = new Set<string>();
  for (const o of level.objectives) {
    const key = o.kind === 'collect' ? `collect ${o.glass}` : o.kind;
    if (seen.has(key)) out.push(`objective "${key}" appears twice`);
    seen.add(key);
    if (o.kind === 'score' && !(o.target > 0)) out.push('the score target must be positive');
    if (o.kind === 'collect' && !int(o.glass, 0, level.glasses - 1)) out.push(`glass ${o.glass} is not on this board`);
    if (o.kind === 'collect' && !int(o.count, 1, 99)) out.push('collect counts must be 1 to 99');
    if (o.kind === 'clear-sand' && sand === 0) out.push('clear-sand needs sand');
    if (o.kind === 'sink-anchors' && (o.count !== anchors || anchors === 0)) out.push('sink-anchors must count every anchor');
    if (o.kind === 'crack-barnacles' && !int(o.count, 1, barnacles)) out.push('crack-barnacles asks for more barnacles than there are');
  }
  if (out.length > 0) return out;

  const start = layoutOf(level);
  for (let col = 0; col < SG_COLS; col++) {
    const bed = seabedOf(start.b, col);
    if (bed >= 0 && isAnchor(start.b[bed])) out.push(`the anchor in column ${col} starts on the seabed`);
  }
  if (level.current) {
    const { row, every, dir } = level.current;
    if (!int(row, 0, SG_ROWS - 1) || !int(every, 2, 9) || (dir !== 1 && dir !== -1)) return [...out, 'the current is malformed'];
    for (let col = 0; col < SG_COLS; col++) if (isHole(start.b[row * SG_COLS + col])) out.push('the current crosses a hole');
  }
  const { sim, washed } = startSim(level, 1);
  if (washed) out.push('the opening board needs a washed-in Moonstone');
  if (level.current && movableCells(sim.b, level.current.row).length < 5) out.push('fewer than 5 cells can move in the current');
  for (let i = 0; i < SG_CELLS; i++) {
    const c = sim.b[i];
    if (!hasTile(c) && !isHole(c) && !isBarnacle(c) && !isFreeTile(c)) out.push(`cell ${i} starts empty`);
  }
  return out;
}
