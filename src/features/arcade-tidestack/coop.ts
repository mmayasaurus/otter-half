// One Well, Two Paws: the shared co-op well as a pure reducer. No clock, no points, no comfort levels.
// A turn is three placements; the whole turn is kept as a short list of actions, so a draft, a pass and the
// partner's replay are all the same data run through the same function.

import { packCells, tryUnpackCells } from '@/kits/arcade-board-kit';
import { createStream, type PieceStream } from './bag';
import {
  PEARL_TONE, fits, isGrounded, isPieceKind, pieceIndices, spawnPiece, toneOf, type Piece, type PieceKind, type Rot,
} from './pieces';
import {
  CELL_COUNT, COLS, COOP_RISE_EVERY, NEED, PIECES_PER_TURN, ROWS, RULES_VERSION, STAGE_COUNT, TIDE_MAX, coopRise,
} from './rules';
import { overTopLine, pieceRng, removeRows } from './sim';

export type CoopAction =
  | { t: 'place'; kind: PieceKind; rot: Rot; x: number; y: number }
  | { t: 'pocket' };

/** The numbers a voyage carries from turn to turn, apart from the grid. */
interface VoyageCounters {
  stage: number;
  stageRows: number;
  totalRows: number;
  placed: number;
  drawn: number;
  current: PieceKind;
  pocket: PieceKind | null;
  bails: number;
}

export interface CoopState extends VoyageCounters {
  seed: number;
  status: 'sailing' | 'arrived';
  cells: Uint8Array;
  tide: number;
  /** The pocket was already used for the current piece. */
  pocketUsed: boolean;
}

/** `arcade-tidestack.wells/voyage-<n>`: one document per voyage, only ever written with compare-and-set. */
export interface WellDoc extends VoyageCounters {
  v: 1;
  rulesVersion: number;
  seed: number;
  status: 'sailing' | 'arrived';
  cells: string;
  tide: number;
  turn: string;
  turnNo: number;
  last?: {
    by: string;
    cells: string;
    tide: number;
    actions: CoopAction[];
    rows: number;
    stageBefore: number;
    /** The other counters before that turn, so the replay runs through the real reducer. */
    before: Omit<VoyageCounters, 'stage'>;
  };
  startedBy: string;
}

/** `arcade-tidestack.drafts/draft.<memberId>`: my unfinished turn, private to me. */
export interface DraftDoc {
  wellId: string;
  baseRev: number;
  actions: CoopAction[];
}

export const WELLS = 'arcade-tidestack.wells';
export const DRAFTS = 'arcade-tidestack.drafts';

export class IllegalPlacement extends Error {}

/** What one action did, for animation, sound and the once-only effects of a pass. */
export interface CoopOutcome {
  /** Grid indices the piece covered before any clear (empty for a pocket action). */
  covered: number[];
  tone: number;
  cleared: number[];
  pearlRows: number;
  /** The stage that was completed by this action, or 0. */
  stageDone: number;
  bailed: boolean;
  tideFrom: number;
  tideTo: number;
}

const streams = new Map<number, PieceStream>();
/** The piece stream of a voyage, memoised: the same seed always gives the same pieces. */
export function voyageStream(seed: number): PieceStream {
  let stream = streams.get(seed);
  if (!stream) {
    if (streams.size > 8) streams.clear();
    stream = createStream(pieceRng(seed));
    streams.set(seed, stream);
  }
  return stream;
}

export function newVoyage(seed: number): CoopState {
  return {
    seed, status: 'sailing', cells: new Uint8Array(CELL_COUNT), tide: 0, stage: 1, stageRows: 0, totalRows: 0,
    placed: 0, drawn: 1, current: voyageStream(seed).at(0), pocket: null, bails: 0, pocketUsed: false,
  };
}

function bailOut(s: CoopState): void {
  s.cells.fill(0);
  s.tide = 0;
  s.stageRows = 0;
  s.bails += 1;
}

/** Take the next piece off the stream; a piece that cannot spawn bails the well out first. */
function draw(s: CoopState): boolean {
  s.current = voyageStream(s.seed).at(s.drawn);
  s.drawn += 1;
  s.pocketUsed = false;
  if (spawnPiece(s.cells, s.current, s.tide)) return false;
  bailOut(s);
  return true;
}

/** Pure: returns a new state. Throws IllegalPlacement and leaves the input untouched when the action is not legal. */
export function applyCoop(prev: CoopState, action: CoopAction): { state: CoopState; outcome: CoopOutcome } {
  if (prev.status !== 'sailing') throw new IllegalPlacement('this voyage has arrived');
  const s: CoopState = { ...prev, cells: prev.cells.slice() };
  const outcome: CoopOutcome = {
    covered: [], tone: 0, cleared: [], pearlRows: 0, stageDone: 0, bailed: false, tideFrom: prev.tide, tideTo: prev.tide,
  };

  if (action.t === 'pocket') {
    if (s.pocketUsed) throw new IllegalPlacement('the pocket was already used for this piece');
    const held = s.pocket;
    s.pocket = s.current;
    if (held) {
      s.current = held;
      if (!spawnPiece(s.cells, held, s.tide)) {
        bailOut(s);
        outcome.bailed = true;
      }
    } else {
      outcome.bailed = draw(s);
    }
    s.pocketUsed = true;
    outcome.tideTo = s.tide;
    return { state: s, outcome };
  }

  const piece: Piece = { kind: action.kind, rot: action.rot, x: action.x, y: action.y };
  if (action.kind !== s.current) throw new IllegalPlacement(`the current piece is ${s.current}`);
  if (!fits(s.cells, piece.kind, piece.rot, piece.x, piece.y)) throw new IllegalPlacement('that spot is taken');
  if (!isGrounded(s.cells, piece)) throw new IllegalPlacement('the piece is still floating');

  // 1. Write.
  const covered = pieceIndices(piece);
  const tone = toneOf(piece.kind);
  for (const i of covered) s.cells[i] = tone;
  s.placed += 1;
  outcome.covered = covered;
  outcome.tone = tone;

  // 2. Clear and recede.
  for (let row = 0; row < ROWS; row++) {
    const line = s.cells.subarray(row * COLS, row * COLS + COLS);
    if (line.includes(0)) continue;
    outcome.cleared.push(row);
    if (line.includes(PEARL_TONE)) outcome.pearlRows += 1;
  }
  const k = outcome.cleared.length;
  if (k > 0) {
    removeRows(s.cells, outcome.cleared);
    s.tide = Math.max(0, s.tide - k - outcome.pearlRows);
    s.stageRows += k;
    s.totalRows += k;
  }

  // 3. Top line.
  if (overTopLine(covered, outcome.cleared, s.tide)) {
    bailOut(s);
    outcome.bailed = true;
  } else if (s.stageRows >= NEED[s.stage]) {
    // 4. Stage complete: extra rows carry over and the water goes slack for a moment.
    s.stageRows -= NEED[s.stage];
    s.tide = Math.max(0, s.tide - 2);
    outcome.stageDone = s.stage;
    if (s.stage === STAGE_COUNT) {
      s.status = 'arrived';
      outcome.tideTo = s.tide;
      return { state: s, outcome };
    }
    s.stage += 1;
  }

  // 5. The tide, every six pieces.
  if (s.placed % COOP_RISE_EVERY === 0) s.tide = Math.min(TIDE_MAX, s.tide + coopRise(s.stage));

  // 6. Next piece.
  if (draw(s)) outcome.bailed = true;
  outcome.tideTo = s.tide;
  return { state: s, outcome };
}

/** Run a list of actions. Throws on the first illegal one. */
export function playCoop(start: CoopState, actions: readonly CoopAction[]): { state: CoopState; outcomes: CoopOutcome[] } {
  let state = start;
  const outcomes: CoopOutcome[] = [];
  for (const action of actions) {
    const next = applyCoop(state, action);
    state = next.state;
    outcomes.push(next.outcome);
  }
  return { state, outcomes };
}

export function placements(actions: readonly CoopAction[]): number {
  return actions.reduce((n, a) => n + (a.t === 'place' ? 1 : 0), 0);
}

/** A turn is over after three pieces, or as soon as the voyage arrives. */
export function turnComplete(state: CoopState, actions: readonly CoopAction[]): boolean {
  return state.status === 'arrived' || placements(actions) >= PIECES_PER_TURN;
}

/** Pieces until the tide rises next. */
export function piecesToRise(state: Pick<CoopState, 'placed'>): number {
  return COOP_RISE_EVERY - (state.placed % COOP_RISE_EVERY);
}

// ---------------------------------------------------------------- documents

export function encodeCells(cells: Uint8Array): string {
  return packCells(cells, 4);
}
export function decodeCells(packed: unknown): Uint8Array | null {
  return typeof packed === 'string' ? tryUnpackCells(packed, 4, CELL_COUNT) : null;
}

export function firstDoc(seed: number, starter: string): WellDoc {
  const s = newVoyage(seed);
  return {
    v: 1, rulesVersion: RULES_VERSION, seed, status: 'sailing', cells: encodeCells(s.cells), tide: 0, stage: 1,
    stageRows: 0, totalRows: 0, placed: 0, drawn: s.drawn, current: s.current, pocket: null, bails: 0,
    turn: starter, turnNo: 1, startedBy: starter,
  };
}

/** The state in a document, or null when it cannot be read (damaged, or from other rules). */
export function readWell(doc: WellDoc | undefined): CoopState | null {
  if (!doc || doc.v !== 1 || doc.rulesVersion !== RULES_VERSION || !isPieceKind(doc.current)) return null;
  const cells = decodeCells(doc.cells);
  if (!cells) return null;
  return {
    seed: doc.seed, status: doc.status, cells, tide: doc.tide, stage: doc.stage, stageRows: doc.stageRows,
    totalRows: doc.totalRows, placed: doc.placed, drawn: doc.drawn, current: doc.current, pocket: doc.pocket ?? null,
    bails: doc.bails, pocketUsed: false,
  };
}

/** The document after my turn. Throws IllegalPlacement when the actions do not fit the well. */
export function passDoc(doc: WellDoc, actions: readonly CoopAction[], me: string, partner: string): {
  next: WellDoc; state: CoopState; outcomes: CoopOutcome[];
} {
  const start = readWell(doc);
  if (!start) throw new IllegalPlacement('this well cannot be read');
  const { state, outcomes } = playCoop(start, actions);
  if (!turnComplete(state, actions)) throw new IllegalPlacement('the turn is not finished');
  const next: WellDoc = {
    ...doc,
    status: state.status, cells: encodeCells(state.cells), tide: state.tide, stage: state.stage,
    stageRows: state.stageRows, totalRows: state.totalRows, placed: state.placed, drawn: state.drawn,
    current: state.current, pocket: state.pocket, bails: state.bails,
    turn: partner, turnNo: doc.turnNo + 1,
    last: {
      by: me, cells: doc.cells, tide: doc.tide, actions: [...actions],
      rows: outcomes.reduce((n, o) => n + o.cleared.length, 0), stageBefore: doc.stage,
      before: {
        stageRows: doc.stageRows, totalRows: doc.totalRows, placed: doc.placed, drawn: doc.drawn,
        current: doc.current, pocket: doc.pocket ?? null, bails: doc.bails,
      },
    },
  };
  return { next, state, outcomes };
}

/** The state the last turn started from, for the replay. Null when there is none or it cannot be read. */
export function beforeLast(doc: WellDoc | undefined): CoopState | null {
  const last = doc?.last;
  if (!doc || !last?.before || doc.rulesVersion !== RULES_VERSION) return null;
  const cells = decodeCells(last.cells);
  if (!cells) return null;
  return {
    ...last.before, seed: doc.seed, status: 'sailing', cells, tide: last.tide, stage: last.stageBefore, pocketUsed: false,
  };
}
