// The Tidestack simulation: pure, integer-only, stepped 60 times a second. A run is fully determined by
// { seed, RULES_VERSION, mode, comfort, inputs }, which is what makes echoes and same-seed duels fair.
// No floats, no clocks and no random numbers other than the bag's.

import { rng } from '@/core/gamekit';
import { bagOf, bagSize, makeBag, type IntRng } from './bag';
import {
  BAG_KINDS, PEARL_TONE, dropY, isGrounded, kindIndex, pieceIndices, spawnPiece, toneOf, tryRotate, tryShift,
  tryStepDown, type Piece, type PieceKind,
} from './pieces';
import {
  CELL_COUNT, CLEAN_RAFT_POINTS, CLEARING_STEPS, COLS, COMFORT, COMFORT_ORDER, ENTRY_STEPS, IN, LOW_TIDE_POINTS,
  MODES, PEARL_ROW_POINTS, ROWS, ROW_POINTS, TIDE_MAX, VISIBLE_ROWS, chainPoints, riseAmount, riseInterval,
  type Comfort, type Mode,
} from './rules';
import { resolveSwells, swellOut, type SwellEntry } from './swell';

export type Phase = 'entry' | 'falling' | 'clearing' | 'bailing' | 'over';
export type OverReason = 'washed' | 'time';

export interface SimState {
  readonly mode: Mode;
  readonly comfort: Comfort;
  readonly seed: number;
  step: number;
  phase: Phase;
  phaseTimer: number;
  overReason?: OverReason;
  /** 128 cells in stack coordinates: index = row * 8 + col, row 0 floats on the water. */
  readonly cells: Uint8Array;
  tide: number;
  tideClock: number;
  tideRises: number;
  pendingRises: number;
  tideMax: number;
  piece: Piece | null;
  gravTimer: number;
  lockTimer: number;
  resetsLeft: number;
  /** Upcoming pieces, always at least six. */
  readonly queue: PieceKind[];
  /** The bag the latest piece came from, and what is still to come out of it (for the bag tray). */
  bagNo: number;
  readonly bagLeft: PieceKind[];
  pocket: PieceKind | null;
  pocketUsed: boolean;
  score: number;
  rows: number;
  chain: number;
  bestChain: number;
  bails: number;
  piecesLocked: number;
  readonly swellQueue: SwellEntry[];
  swellCarry: 0 | 1;
  /** Rows of swell to send; the duel screen drains it after each step. */
  outbox: number;
  /** Steps since the latest spawn; the input layer's drop guard reads it. */
  sinceSpawn: number;
  /** Pieces dealt from the stream so far, bags shuffled so far, and the stream itself. */
  dealt: number;
  bagsMade: number;
  readonly stream: IntRng;
}

export type TideCause = 'timer' | 'swell' | 'clear' | 'bail';

export type SimEvent =
  | { t: 'spawn'; kind: PieceKind }
  | { t: 'move' }
  | { t: 'rotate'; nudged: boolean }
  | { t: 'pocket' }
  | { t: 'lock'; cells: number[]; tone: number; dropped: number }
  | {
    t: 'clear'; rows: number[]; chain: number; points: number; pearlRows: number; lowTide: number; cleanRaft: boolean;
  }
  | { t: 'tide'; from: number; to: number; cause: TideCause }
  | { t: 'swell-out'; rows: number }
  | { t: 'swell-cancel'; rows: number }
  | { t: 'swell-in'; rows: number }
  | { t: 'bail' }
  | { t: 'over'; reason: OverReason };

const QUEUE_MIN = 6;
/** Returned by steps where nothing happened, so a quiet step allocates nothing. */
const QUIET: SimEvent[] = [];
Object.freeze(QUIET);

/** The piece stream of a seed. Its own named fork, so cosmetic draws can never shift it. */
export function pieceRng(seed: number): IntRng {
  return rng(seed).fork('pieces');
}

export function createSim(opts: { mode: Mode; seed: number; comfort: Comfort }): SimState {
  const s: SimState = {
    mode: opts.mode, comfort: opts.comfort, seed: opts.seed,
    step: 0, phase: 'entry', phaseTimer: 1,
    cells: new Uint8Array(CELL_COUNT),
    tide: 0, tideClock: riseInterval(0), tideRises: 0, pendingRises: 0, tideMax: 0,
    piece: null, gravTimer: 0, lockTimer: 0, resetsLeft: 0,
    queue: [], bagNo: 0, bagLeft: BAG_KINDS.slice(),
    pocket: null, pocketUsed: false,
    score: 0, rows: 0, chain: 0, bestChain: 0, bails: 0, piecesLocked: 0,
    swellQueue: [], swellCarry: 0, outbox: 0, sinceSpawn: 0,
    dealt: 0, bagsMade: 0, stream: pieceRng(opts.seed),
  };
  fillQueue(s);
  return s;
}

function fillQueue(s: SimState): void {
  while (s.queue.length < QUEUE_MIN) {
    const bag = makeBag(s.bagsMade, s.stream);
    s.bagsMade += 1;
    for (let i = 0; i < bag.length; i++) s.queue.push(bag[i]);
  }
}

/** Take the next piece off the queue and keep the bag tray in step. */
function deal(s: SimState): PieceKind {
  const { bagNo, offset } = bagOf(s.dealt);
  if (offset === 0) {
    // Bags are queued whole, so everything in the new bag is already at the front of the queue.
    s.bagNo = bagNo;
    s.bagLeft.length = 0;
    const size = bagSize(bagNo);
    for (let i = 0; i < size; i++) s.bagLeft.push(s.queue[i]);
  }
  const kind = s.queue.shift() as PieceKind;
  s.dealt += 1;
  const at = s.bagLeft.indexOf(kind);
  if (at >= 0) s.bagLeft.splice(at, 1);
  fillQueue(s);
  return kind;
}

/** Put a kind at the spawn position with fresh timers. False when it does not fit (a wash-over). */
function place(s: SimState, kind: PieceKind, out: SimEvent[]): boolean {
  s.piece = spawnPiece(s.cells, kind, s.tide);
  s.gravTimer = 0;
  s.lockTimer = 0;
  s.resetsLeft = COMFORT[s.comfort].lockResets;
  s.sinceSpawn = 0;
  if (!s.piece) return false;
  s.phase = 'falling';
  s.phaseTimer = 0;
  out.push({ t: 'spawn', kind });
  return true;
}

function points(s: SimState, n: number): void {
  if (MODES[s.mode].scored) s.score += n;
}

function moveTide(s: SimState, to: number, cause: TideCause, out: SimEvent[]): void {
  const from = s.tide;
  if (to === from) return;
  s.tide = to;
  if (to > s.tideMax) s.tideMax = to;
  out.push({ t: 'tide', from, to, cause });
}

function finish(s: SimState, reason: OverReason, out: SimEvent[]): void {
  s.phase = 'over';
  s.phaseTimer = 0;
  s.overReason = reason;
  s.piece = null;
  out.push({ t: 'over', reason });
}

/** A piece settled over the top line or could not spawn. */
function washOver(s: SimState, out: SimEvent[]): void {
  const mode = MODES[s.mode];
  if (mode.washOver === 'over') {
    finish(s, 'washed', out);
    return;
  }
  s.cells.fill(0);
  s.piece = null;
  s.pendingRises = 0;
  s.chain = 0;
  s.pocketUsed = false;
  s.score = Math.max(0, s.score - mode.bailPenalty);
  s.bails += 1;
  s.phase = 'bailing';
  s.phaseTimer = mode.bailFreeze;
  out.push({ t: 'bail' });
  moveTide(s, 0, 'bail', out);
}

/** Section 4.7: write, clear, recede, top-line check, swells, pending rises, next phase. */
function lock(s: SimState, dropped: number, out: SimEvent[]): void {
  const p = s.piece as Piece;
  const covered = pieceIndices(p);
  const tone = toneOf(p.kind);
  const { cells } = s;
  for (let i = 0; i < covered.length; i++) cells[covered[i]] = tone;
  s.piece = null;
  s.piecesLocked += 1;
  out.push({ t: 'lock', cells: covered, tone, dropped });

  const rows: number[] = [];
  let pearlRows = 0;
  for (let row = 0; row < ROWS; row++) {
    let full = true;
    let pearl = false;
    for (let col = 0; col < COLS; col++) {
      const v = cells[row * COLS + col];
      if (v === 0) {
        full = false;
        break;
      }
      if (v === PEARL_TONE) pearl = true;
    }
    if (full) {
      rows.push(row);
      if (pearl) pearlRows += 1;
    }
  }

  const k = rows.length;
  let cleanRaft = false;
  if (k > 0) {
    removeRows(cells, rows);
    s.rows += k;
    s.chain += 1;
    if (s.chain > s.bestChain) s.bestChain = s.chain;
    const recede = k + pearlRows;
    const unused = Math.max(0, recede - s.tide);
    cleanRaft = isEmpty(cells);
    const gained = ROW_POINTS[Math.min(k, 4)] + chainPoints(s.chain) + pearlRows * PEARL_ROW_POINTS
      + unused * LOW_TIDE_POINTS + (cleanRaft ? CLEAN_RAFT_POINTS : 0);
    points(s, gained);
    out.push({
      t: 'clear', rows, chain: s.chain, points: gained, pearlRows, lowTide: unused * LOW_TIDE_POINTS, cleanRaft,
    });
    moveTide(s, Math.max(0, s.tide - recede), 'clear', out);
  } else {
    s.chain = 0;
  }

  if (overTopLine(covered, rows, s.tide)) {
    washOver(s, out);
    return;
  }

  let swellRises = 0;
  if (MODES[s.mode].swells) {
    const r = resolveSwells(s.swellQueue, swellOut(k, s.chain, cleanRaft), s.swellCarry, COMFORT[s.comfort].swellHalves);
    s.swellCarry = r.carry;
    if (r.cancelled > 0) out.push({ t: 'swell-cancel', rows: r.cancelled });
    if (r.sent > 0) {
      s.outbox += r.sent;
      out.push({ t: 'swell-out', rows: r.sent });
    }
    if (r.landed > 0) out.push({ t: 'swell-in', rows: r.rises });
    swellRises = r.rises;
    s.pendingRises += r.rises;
  }

  if (s.pendingRises > 0) {
    const cause: TideCause = swellRises > 0 ? 'swell' : 'timer';
    const to = Math.min(TIDE_MAX, s.tide + s.pendingRises);
    s.pendingRises = 0;
    moveTide(s, to, cause, out);
  }

  s.pocketUsed = false;
  s.phase = k > 0 ? 'clearing' : 'entry';
  s.phaseTimer = k > 0 ? CLEARING_STEPS : ENTRY_STEPS;
}

/** Remove full rows (ascending) and let everything above them move down. Mutates the grid. */
export function removeRows(cells: Uint8Array, rows: readonly number[]): void {
  let write = 0;
  let next = 0;
  for (let row = 0; row < ROWS; row++) {
    if (next < rows.length && rows[next] === row) {
      next += 1;
      continue;
    }
    if (write !== row) cells.copyWithin(write * COLS, row * COLS, row * COLS + COLS);
    write += 1;
  }
  cells.fill(0, write * COLS);
}

export function isEmpty(cells: Uint8Array): boolean {
  for (let i = 0; i < cells.length; i++) if (cells[i] !== 0) return false;
  return true;
}

/** True when a cell of the piece that survived the clear sits on or above the top line. */
export function overTopLine(covered: readonly number[], cleared: readonly number[], tide: number): boolean {
  for (let i = 0; i < covered.length; i++) {
    const row = Math.floor(covered[i] / COLS);
    let below = 0;
    let gone = false;
    for (let j = 0; j < cleared.length; j++) {
      if (cleared[j] === row) gone = true;
      else if (cleared[j] < row) below += 1;
    }
    if (!gone && row - below + tide >= VISIBLE_ROWS) return true;
  }
  return false;
}

/** A shift or rotation that touched the ground before or after the move spends a reset. */
function spendReset(s: SimState, groundedBefore: boolean): void {
  const p = s.piece as Piece;
  if (!groundedBefore && !isGrounded(s.cells, p)) return;
  if (s.resetsLeft > 0) {
    s.resetsLeft -= 1;
    s.lockTimer = 0;
  }
}

function applyInput(s: SimState, code: number, out: SimEvent[]): void {
  const p = s.piece as Piece;
  switch (code) {
    case IN.LEFT:
    case IN.RIGHT: {
      const before = isGrounded(s.cells, p);
      if (!tryShift(s.cells, p, code === IN.LEFT ? -1 : 1)) return;
      spendReset(s, before);
      out.push({ t: 'move' });
      return;
    }
    case IN.CW:
    case IN.CCW: {
      const before = isGrounded(s.cells, p);
      const turned = tryRotate(s.cells, p, code === IN.CW ? 1 : -1, s.resetsLeft > 0);
      if (turned === 'none') return;
      // A floor nudge always spends a reset, even when it leaves the piece hanging.
      spendReset(s, before || turned === 'floor');
      out.push({ t: 'rotate', nudged: turned !== 'plain' });
      return;
    }
    case IN.DOWN:
      if (!tryStepDown(s.cells, p)) return;
      points(s, 1);
      s.gravTimer = 0;
      out.push({ t: 'move' });
      return;
    case IN.DROP: {
      const y = dropY(s.cells, p);
      const fell = p.y - y;
      p.y = y;
      points(s, fell);
      lock(s, fell, out);
      return;
    }
    case IN.POCKET: {
      if (s.pocketUsed) return;
      const held = s.pocket;
      s.pocket = p.kind;
      s.pocketUsed = true;
      out.push({ t: 'pocket' });
      if (!place(s, held ?? deal(s), out)) washOver(s, out);
      return;
    }
    default:
  }
}

function fall(s: SimState, out: SimEvent[]): void {
  const p = s.piece as Piece;
  const levers = COMFORT[s.comfort];
  if (isGrounded(s.cells, p)) {
    s.lockTimer += 1;
    if (s.lockTimer >= levers.lockDelay) lock(s, 0, out);
    return;
  }
  s.lockTimer = 0;
  s.gravTimer += 1;
  if (s.gravTimer >= levers.gravity) {
    s.gravTimer = 0;
    tryStepDown(s.cells, p);
  }
}

/** Advance one step (1/60 s) with this step's inputs, in order. Mutates `s`; returns what happened. */
export function stepSim(s: SimState, inputs: readonly number[]): SimEvent[] {
  if (s.phase === 'over') return QUIET;
  const mode = MODES[s.mode];
  scratch.length = 0;
  const out = scratch;
  s.step += 1;
  s.sinceSpawn += 1;

  if (mode.tideTimer && s.phase !== 'bailing') {
    s.tideClock -= 1;
    if (s.tideClock <= 0) {
      s.pendingRises += riseAmount(s.tideRises);
      s.tideRises += 1;
      s.tideClock = riseInterval(s.tideRises);
    }
  }

  if (s.phase === 'falling') {
    for (let i = 0; i < inputs.length && s.phase === 'falling'; i++) applyInput(s, inputs[i], out);
    if (s.phase === 'falling') fall(s, out);
  } else {
    s.phaseTimer -= 1;
    if (s.phaseTimer <= 0 && !place(s, deal(s), out)) washOver(s, out);
  }

  // `lock` and `place` narrow the phase behind the compiler's back, hence the widening read.
  if (mode.timeLimit > 0 && s.step >= mode.timeLimit && (s.phase as Phase) !== 'over') finish(s, 'time', out);
  return out.length > 0 ? out.slice() : QUIET;
}
const scratch: SimEvent[] = [];

/** Duel only: a swell from the partner joins the incoming queue. Call between steps. */
export function receiveSwell(s: SimState, rows: number): void {
  if (s.phase === 'over' || !Number.isInteger(rows) || rows <= 0) return;
  s.swellQueue.push({ rows: Math.min(8, rows), armed: false });
}

/** The rival has gone: what was on its way in or out no longer lands. */
export function dropSwells(s: SimState): void {
  s.swellQueue.length = 0;
  s.swellCarry = 0;
  s.outbox = 0;
}

/** Where the falling piece would rest, for the ripple outline (its own y when nothing falls). */
export function landingY(s: SimState): number {
  return s.piece ? dropY(s.cells, s.piece) : 0;
}

/** Active play time of a run in milliseconds. */
export function durationOf(step: number): number {
  return Math.round((step * 1000) / 60);
}

/** FNV-1a over everything that matters. Two phones that agree on this agree on the whole run. */
export function hashState(s: SimState): string {
  let h = 0x811c9dc5;
  const add = (n: number): void => {
    for (let shift = 0; shift < 32; shift += 8) {
      h ^= (n >>> shift) & 0xff;
      h = Math.imul(h, 0x01000193) >>> 0;
    }
  };
  add(s.seed);
  add(COMFORT_ORDER.indexOf(s.comfort));
  add(s.step);
  add(['entry', 'falling', 'clearing', 'bailing', 'over'].indexOf(s.phase));
  add(s.phaseTimer);
  for (let i = 0; i < s.cells.length; i++) add(s.cells[i]);
  add(s.tide);
  add(s.tideClock);
  add(s.tideRises);
  add(s.pendingRises);
  add(s.tideMax);
  if (s.piece) {
    add(kindIndex(s.piece.kind) + 1);
    add(s.piece.rot);
    add(s.piece.x);
    add(s.piece.y);
  } else add(0);
  add(s.gravTimer);
  add(s.lockTimer);
  add(s.resetsLeft);
  for (let i = 0; i < s.queue.length; i++) add(kindIndex(s.queue[i]));
  add(s.pocket ? kindIndex(s.pocket) + 1 : 0);
  add(s.pocketUsed ? 1 : 0);
  add(s.score);
  add(s.rows);
  add(s.chain);
  add(s.bestChain);
  add(s.bails);
  add(s.piecesLocked);
  for (let i = 0; i < s.swellQueue.length; i++) add(s.swellQueue[i].rows * 2 + (s.swellQueue[i].armed ? 1 : 0));
  add(s.swellCarry);
  return h.toString(16).padStart(8, '0');
}
