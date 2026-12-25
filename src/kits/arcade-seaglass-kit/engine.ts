// The rules engine: createState, applyMove and everything that happens inside a move (spec 4.4).
//
// The rules run on a small mutable `Sim` over the byte board. `applyMove` copies a state into a Sim, records
// steps while it resolves, and decodes the result; the calibrating bot drives a Sim directly with no recorder,
// which is what makes thousands of simulated games affordable.
import { unpackCells } from './deps';
import {
  type Bytes, bytesOf, countSand, decodeCells, isAnchor, isPlainGlass, rememberBytes, SAND_BITS, seabedOf, HOLE,
  ANCHOR, glassByte, WAVE_H, WAVE_V,
} from './board';
import { SAFETY_PASS, SG_CELLS, SG_COLS, SG_POINTS } from './constants';
import { shiftRow } from './current';
import { compact, refill } from './gravity';
import { findGroups } from './matches';
import { anyLegalMove, fillCells, listLegalMoves, moveReason, reshuffle, washIn } from './moves';
import { clearPhase, firstSeed, type PassSeed, seedFromGroups } from './pass';
import { sgSeed, Stream } from './prng';
import type { LevelDef, Move, MoveTally, Objective, ObjectiveStatus, SgState, Special, Step } from './types';

// ---------- the mutable simulation ----------

export interface Sim {
  level: LevelDef;
  b: Bytes;
  movesLeft: number;
  movesMade: number;
  score: number;
  progress: number[];
  currentIn: number;
  rng: Stream;
  status: SgState['status'];
}

export function simOf(state: SgState): Sim {
  return {
    level: state.level, b: bytesOf(state).slice(), movesLeft: state.movesLeft, movesMade: state.movesMade,
    score: state.score, progress: state.progress.slice(), currentIn: state.currentIn, rng: new Stream(state.rng),
    status: state.status,
  };
}

export function stateOf(sim: Sim): SgState {
  const state: SgState = {
    level: sim.level, cells: decodeCells(sim.b), movesLeft: sim.movesLeft, movesMade: sim.movesMade, score: sim.score,
    progress: sim.progress, currentIn: sim.currentIn, rng: sim.rng.s, status: sim.status,
  };
  rememberBytes(state, sim.b);
  return state;
}

export function emptyTally(valid: boolean): MoveTally {
  return {
    valid, points: 0, cleared: [], byGlass: [0, 0, 0, 0, 0, 0], pointsByGlass: [0, 0, 0, 0, 0, 0], chains: 0,
    specialsMade: [], specialsUsed: [], sand: 0, barnacles: 0, untangled: 0, anchors: 0,
    currentShifted: false, reshuffled: false,
  };
}

// ---------- starting a level ----------

/** The level's empty floor: holes, sand and barnacles in place, plus which cells start tangled. */
export function layoutOf(level: LevelDef): { b: Bytes; tangled: Uint8Array } {
  const b = new Uint8Array(SG_CELLS);
  const tangled = new Uint8Array(SG_CELLS);
  const codes = level.presets ? unpackCells(level.presets, 6, SG_CELLS) : null;
  const holes = level.mask ? unpackCells(level.mask, 1, SG_CELLS) : null;
  for (let i = 0; i < SG_CELLS; i++) {
    if (holes && holes[i]) { b[i] = HOLE; continue; }
    const code = codes ? codes[i] : 0;
    const sand = Math.min(2, code & 3) << 6;
    const barnacle = (code >> 2) & 3;
    if (barnacle > 0) b[i] = sand | (barnacle << 3);
    else if (code & 0x20) b[i] = sand | ANCHOR;
    else {
      b[i] = sand;
      if (code & 0x10) tangled[i] = 1;
    }
  }
  return { b, tangled };
}

/** A fresh Sim, plus whether the opening board needed a washed-in Moonstone to have a legal move. */
export function startSim(level: LevelDef, seed: number): { sim: Sim; washed: boolean } {
  const { b, tangled } = layoutOf(level);
  const rng = new Stream(sgSeed('sg', seed, level.id));
  const open: number[] = [];
  for (let i = 0; i < SG_CELLS; i++) if ((b[i] & 0x3f) === 0) open.push(i);
  let ok = false;
  for (let attempt = 0; attempt < 50 && !ok; attempt++) {
    fillCells(b, open, rng, level.glasses, tangled);
    ok = anyLegalMove(b);
  }
  if (!ok) washIn(b, rng);
  return {
    washed: !ok,
    sim: {
      level, b, movesLeft: level.moves, movesMade: 0, score: 0, progress: level.objectives.map(() => 0),
      currentIn: level.current?.every ?? 0, rng, status: 'playing',
    },
  };
}

export function createState(level: LevelDef, seed: number): SgState { return stateOf(startSim(level, seed).sim); }

// ---------- resolving a move ----------

class Resolver {
  readonly tally = emptyTally(true);
  private passes = 0;
  private frozen = false;
  constructor(readonly sim: Sim, readonly steps: Step[] | null) {}

  /** Gravity and refill; from pass 30 of a move on, new glass avoids lining up as it enters. */
  private drop(): void {
    const { b, rng, level } = this.sim;
    const falls = compact(b);
    const drawn = refill(b, rng, level.glasses, this.passes >= SAFETY_PASS);
    if (!this.steps) return;
    if (falls.length) this.steps.push({ t: 'fall', falls });
    if (drawn.cells.length) this.steps.push({ t: 'refill', cells: drawn.cells, glasses: drawn.glasses });
  }

  /** Anchors resting on the seabed leave; the column settles again (repeated for stacked anchors). */
  private sinkAnchors(): void {
    const { b } = this.sim;
    for (;;) {
      const cells: number[] = [];
      for (let col = 0; col < SG_COLS; col++) {
        const i = seabedOf(b, col);
        if (i >= 0 && isAnchor(b[i])) cells.push(i);
      }
      if (cells.length === 0) return;
      cells.sort((x, y) => x - y);
      for (const i of cells) b[i] &= SAND_BITS;
      const points = cells.length * SG_POINTS.anchor;
      this.sim.score += points;
      this.tally.points += points;
      this.tally.anchors += cells.length;
      this.count('sink-anchors', cells.length);
      this.steps?.push({ t: 'sink', cells, points });
      this.drop();
    }
  }

  private count(kind: Objective['kind'], n: number): void {
    if (this.frozen || n === 0) return;
    const { level, progress } = this.sim;
    for (let i = 0; i < level.objectives.length; i++) if (level.objectives[i].kind === kind) progress[i] += n;
  }

  runPass(seed: PassSeed, chain: number): void {
    const { sim, tally, steps } = this;
    this.passes++;
    const r = clearPhase(sim.b, seed, sim.level.specials ?? 3);
    const mult = Math.min(chain, SG_POINTS.chainCap);
    let points = 0;
    for (let g = 0; g < 6; g++) {
      const p = r.byGlass[g] * SG_POINTS.tile * mult;
      points += p;
      tally.byGlass[g] += r.byGlass[g];
      tally.pointsByGlass[g] += p;
    }
    for (const made of r.made) {
      points += SG_POINTS[made.kind];
      tally.specialsMade.push(made.special);
    }
    if (seed.combo) points += SG_POINTS.combo;
    points += r.sand.length * SG_POINTS.sandLayer + r.barnacleHits.length * SG_POINTS.barnacleHit
      + r.barnaclesGone.length * SG_POINTS.barnacleGone + r.untangled.length * SG_POINTS.untangle;

    sim.score += points;
    tally.points += points;
    for (const cell of r.removed) tally.cleared.push(cell);
    for (const special of r.used) tally.specialsUsed.push(special);
    tally.sand += r.sand.length;
    tally.barnacles += r.barnaclesGone.length;
    tally.untangled += r.untangled.length;
    if (chain > tally.chains) tally.chains = chain;
    if (!this.frozen) {
      sim.level.objectives.forEach((o, i) => { if (o.kind === 'collect') sim.progress[i] += r.byGlass[o.glass] ?? 0; });
      this.count('clear-sand', r.sand.length);
      this.count('crack-barnacles', r.barnaclesGone.length);
    }
    if (steps) {
      for (const a of r.activations) {
        steps.push(a.combo ? { t: 'activate', at: a.at, special: a.special, cells: a.cells, combo: a.combo }
          : { t: 'activate', at: a.at, special: a.special, cells: a.cells });
      }
      steps.push({
        t: 'clear', chain, points, cells: r.removed, groups: seed.groups.map((g) => ({ glass: g.glass, cells: g.cells })),
        sand: r.sand, barnacleHits: r.barnacleHits, barnaclesGone: r.barnaclesGone, untangled: r.untangled,
      });
      for (const made of r.made) steps.push({ t: 'special', at: made.at, special: made.special, glass: made.glass, from: made.from });
    }
    this.drop();
    this.sinkAnchors();
  }

  /** Clears matches until the board settles. `chain` is the number of the last pass already run. */
  cascade(chain: number): void {
    for (;;) {
      const groups = findGroups(this.sim.b);
      if (groups.length === 0) return;
      chain++;
      this.runPass(seedFromGroups(groups, null), chain);
    }
  }

  tickCurrent(): void {
    const { sim } = this;
    const spec = sim.level.current;
    if (!spec) return;
    sim.currentIn -= 1;
    if (sim.currentIn > 0) return;
    const moves = shiftRow(sim.b, spec);
    if (moves.length > 0) {
      this.tally.currentShifted = true;
      this.steps?.push({ t: 'current', row: spec.row, dir: spec.dir, moves });
      this.sinkAnchors();
      this.cascade(0);
    }
    sim.currentIn = spec.every;
  }

  judge(): void {
    const { sim } = this;
    syncScoreProgress(sim);
    const { objectives } = sim.level;
    if (objectives.length === 0) {
      if (sim.movesLeft <= 0) sim.status = 'won';
    } else if (objectives.every((o, i) => objectiveMet(o, sim.progress[i], sim.b))) sim.status = 'won';
    else if (sim.movesLeft <= 0) sim.status = 'lost';
    if (sim.status !== 'playing') this.steps?.push({ t: 'end', status: sim.status });
  }

  ensureMove(): void {
    const { sim } = this;
    if (anyLegalMove(sim.b)) return;
    const r = reshuffle(sim.b, sim.rng, sim.level.glasses);
    this.tally.reshuffled = true;
    this.steps?.push(r.washedIn === undefined ? { t: 'reshuffle', reason: 'no-moves', moves: r.moves }
      : { t: 'reshuffle', reason: 'no-moves', moves: r.moves, washedIn: r.washedIn });
  }

  finale(): void {
    const { sim } = this;
    const left = sim.movesLeft;
    if (left <= 0 || sim.level.objectives.length === 0) return;
    this.frozen = true;
    const points = left * SG_POINTS.leftoverMove;
    sim.score += points;
    this.tally.points += points;
    const pool: number[] = [];
    for (let i = 0; i < SG_CELLS; i++) if (isPlainGlass(sim.b[i])) pool.push(i);
    const cells: number[] = [];
    const specials: Special[] = [];
    const want = Math.min(left, 12, pool.length);
    for (let k = 0; k < want; k++) {
      const cell = pool.splice(sim.rng.int(pool.length), 1)[0];
      const code = k % 2 === 0 ? WAVE_H : WAVE_V;
      sim.b[cell] = (sim.b[cell] & SAND_BITS) | glassByte((sim.b[cell] & 7) - 1, code);
      cells.push(cell);
      specials.push(code === WAVE_H ? 'wave-h' : 'wave-v');
    }
    this.steps?.push({ t: 'finale', cells, specials, points });
    sim.movesLeft = 0;
    if (cells.length > 0) {
      this.runPass({ cells: cells.slice().sort((x, y) => x - y), groups: [], swap: null }, 1);
      this.cascade(1);
    }
  }
}

function syncScoreProgress(sim: Sim): void {
  sim.level.objectives.forEach((o, i) => { if (o.kind === 'score') sim.progress[i] = sim.score; });
}

function objectiveMet(o: Objective, done: number, b: Bytes): boolean {
  switch (o.kind) {
    case 'score': return done >= o.target;
    case 'clear-sand': return countSand(b) === 0;
    case 'collect': case 'sink-anchors': case 'crack-barnacles': return done >= o.count;
  }
}

/** Plays one move that is known to be legal. `steps` is null when nobody will watch. */
export function playSim(sim: Sim, move: Move, steps: Step[] | null): MoveTally {
  const run = new Resolver(sim, steps);
  sim.movesLeft -= 1;
  sim.movesMade += 1;
  steps?.push({ t: 'swap', a: move.a, b: move.b });
  run.runPass(firstSeed(sim.b, move.a, move.b), 1);
  run.cascade(1);
  run.tickCurrent();
  run.judge();
  if (sim.status === 'playing') run.ensureMove();
  else if (sim.status === 'won') run.finale();
  return run.tally;
}

/** Resolves one swap completely. An invalid move returns the same state object and spends nothing. */
export function applyMove(state: SgState, move: Move): { state: SgState; steps: Step[]; tally: MoveTally } {
  const why = moveReason(bytesOf(state), state.status === 'playing', move);
  if (why) return { state, steps: [{ t: 'invalid', a: move.a, b: move.b, why }], tally: emptyTally(false) };
  const sim = simOf(state);
  const steps: Step[] = [];
  const tally = playSim(sim, move, steps);
  return { state: stateOf(sim), steps, tally };
}

export function isLegalMove(state: SgState, move: Move): boolean {
  return moveReason(bytesOf(state), state.status === 'playing', move) === null;
}

/** Each unordered legal pair once, a < b, sorted by a then b. Empty when the state is not 'playing'. */
export function legalMoves(state: SgState): Move[] {
  return state.status === 'playing' ? listLegalMoves(bytesOf(state)) : [];
}

export function objectiveStatus(state: SgState): ObjectiveStatus[] {
  const b = bytesOf(state);
  return state.level.objectives.map((objective, i) => {
    const done = state.progress[i] ?? 0;
    const goal = objective.kind === 'score' ? objective.target
      : objective.kind === 'clear-sand' ? done + countSand(b) : objective.count;
    // Once a level is won its goals stay ticked, whatever the finale does to the board afterwards.
    return { objective, done, goal, met: state.status === 'won' || objectiveMet(objective, done, b) };
  });
}

export function starsFor(level: LevelDef, score: number): 0 | 1 | 2 | 3 {
  return level.stars.filter((threshold) => threshold <= score).length as 0 | 1 | 2 | 3;
}

/** The state reached from a seed by a list of moves. Throws on an invalid move. */
export function replay(level: LevelDef, seed: number, moves: readonly Move[]): SgState {
  const { sim } = startSim(level, seed);
  moves.forEach((move, i) => {
    const why = moveReason(sim.b, sim.status === 'playing', move);
    if (why) throw new Error(`arcade-seaglass-kit: replay move ${i} (${move.a} to ${move.b}) is invalid: ${why}`);
    playSim(sim, move, null);
  });
  return stateOf(sim);
}

/**
 * Adds moves to a board: the rescue gift, or one lent move. A 'lost' board comes back to life, with a legal
 * move guaranteed (the last move of a lost game skips that check). A won board is returned unchanged.
 */
export function withExtraMoves(state: SgState, extra: number): SgState {
  const add = Math.max(0, Math.floor(extra));
  if (add === 0 || state.status === 'won') return state;
  const sim = simOf(state);
  sim.movesLeft += add;
  if (sim.status === 'lost') {
    sim.status = 'playing';
    if (!anyLegalMove(sim.b)) reshuffle(sim.b, sim.rng, sim.level.glasses);
  }
  return stateOf(sim);
}
