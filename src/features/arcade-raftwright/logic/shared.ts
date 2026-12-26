// The Shared Deck: one deck, a tray split two and two, alternating placements, one-step undo and the launch.
// Pure functions from document to document; data/store.ts writes the results with compare-and-set.
import type { ComfortLevel } from '@/kits/arcade-kit';
import { unpackBoard, type Board } from './deck';
import { deal } from './pile';
import { RULES_VERSION, RuleError, blankCore, layBundle, trayFits, type PlaceInfo } from './rules';
import { coveredMarkKeys, type MarkOwner } from './marks';
import { otherSeat, type CoreState, type LaunchedDeck, type Seat, type SharedDeckDoc } from './types';

/** Each partner needs this many bundles on a deck before its launch counts as a joint win. */
export const COUNTS_FROM = 5;

/** The calmer of the two levels: calm if either is calm, choppy only if both are. */
export function mergeComfort(a: ComfortLevel, b: ComfortLevel): ComfortLevel {
  if (a === 'calm' || b === 'calm') return 'calm';
  return a === 'choppy' && b === 'choppy' ? 'choppy' : 'rolling';
}

export function newSharedDeck(opts: {
  deckNo: number; seed: number; seats: [string, string]; comfort: ComfortLevel; at: number; prev?: LaunchedDeck;
}): SharedDeckDoc {
  const core = blankCore({
    seed: opts.seed, recipe: opts.comfort === 'choppy' ? 'choppy' : 'standard',
    rotation: opts.comfort === 'calm', limit: null,
  });
  deal(core, unpackBoard(core.board), 0);
  return {
    v: 1, rulesVersion: RULES_VERSION, deckNo: opts.deckNo, comfort: opts.comfort, seats: opts.seats, turn: 0, core,
    placedBy: [0, 0], lashesBy: [0, 0], moveNo: 0, last: null, undo: null, startedAt: opts.at,
    ...(opts.prev ? { prev: opts.prev } : {}),
  };
}

export function seatOf(doc: SharedDeckDoc, memberId: string | undefined): Seat | null {
  if (memberId === undefined) return null;
  return doc.seats[0] === memberId ? 0 : doc.seats[1] === memberId ? 1 : null;
}

/** The two tray places of a seat and of the other one; a used bundle leaves its place empty instead of moving things. */
export function traySplit(core: CoreState, seat: Seat): { mine: number[]; theirs: number[] } {
  const [a, b, c, d] = core.tray.map((slot) => slot?.owner);
  const front = a ?? b;
  const back = c ?? d;
  const first: Seat = front ?? (back === undefined ? 0 : otherSeat(back));
  return first === seat ? { mine: [0, 1], theirs: [2, 3] } : { mine: [2, 3], theirs: [0, 1] };
}

/** Whether this seat still owns a bundle that fits somewhere. */
export function seatCanMove(core: CoreState, board: Board, seat: Seat): boolean {
  const fits = trayFits(core, board);
  return core.tray.some((slot, i) => slot !== null && slot.owner === seat && fits[i] === true);
}

function bump(pair: [number, number], seat: Seat, by: number): [number, number] {
  return seat === 0 ? [pair[0] + by, pair[1]] : [pair[0], pair[1] + by];
}

/** Whether `seat` may lay the bundle in `slot` now. Null means yes. */
export function whyNot(doc: SharedDeckDoc, seat: Seat, slot: number): RuleError['reason'] | null {
  if (doc.rulesVersion !== RULES_VERSION) return 'rules-version';
  if (doc.core.status !== 'playing') return 'not-playing';
  const held = doc.core.tray[slot];
  if (!held) return 'no-bundle';
  if (held.owner !== seat) return 'not-yours';
  if (doc.turn !== seat) return 'not-your-turn';
  return null;
}

export function placeShared(
  doc: SharedDeckDoc, seat: Seat, slot: number, col: number, row: number,
  opts: { at: number; asCode?: number; marks?: readonly MarkOwner[] },
): { doc: SharedDeckDoc; info: PlaceInfo } {
  const reason = whyNot(doc, seat, slot);
  if (reason) throw new RuleError(reason);
  const { draft, board, info } = layBundle(doc.core, slot, col, row, opts.asCode);
  const other = otherSeat(seat);
  if (draft.tray.every((s) => s === null)) {
    info.dealt = deal(draft, board, other);
    info.swapped = draft.swaps > doc.core.swaps;
  }
  let turn: Seat | null = null;
  if (seatCanMove(draft, board, other)) turn = other;
  else if (seatCanMove(draft, board, seat)) turn = seat;
  else draft.status = 'stuck';

  const moveNo = doc.moveNo + 1;
  const next: SharedDeckDoc = {
    ...doc,
    turn,
    core: draft,
    placedBy: bump(doc.placedBy, seat, 1),
    lashesBy: info.lash ? bump(doc.lashesBy, seat, 1) : doc.lashesBy,
    moveNo,
    last: {
      kind: 'place', moveNo, seat, code: info.code, col, row, rows: info.rows, cols: info.cols,
      points: info.points, lash: info.lash, at: opts.at,
    },
    undo: { by: seat, core: doc.core, turn: doc.turn, placedBy: doc.placedBy, lashesBy: doc.lashesBy },
  };
  const swept = coveredMarkKeys(opts.marks ?? [], doc, info.cells);
  if (swept.length > 0) next.swept = swept;
  else delete next.swept;
  return { doc: next, info };
}

export function canUndoShared(doc: SharedDeckDoc, seat: Seat | null): boolean {
  return seat !== null && doc.undo?.by === seat && doc.rulesVersion === RULES_VERSION
    && (doc.core.status === 'playing' || doc.core.status === 'stuck');
}

/** Restores everything from before the latest placement. `lashed`: the undone move had launched a section. */
export function undoShared(doc: SharedDeckDoc, seat: Seat, at: number): { doc: SharedDeckDoc; lashed: boolean } {
  if (!canUndoShared(doc, seat) || !doc.undo) throw new RuleError('no-undo');
  const { undo, last } = doc;
  const moveNo = doc.moveNo + 1;
  return {
    lashed: doc.core.lashes > undo.core.lashes,
    doc: {
      ...doc,
      core: undo.core,
      turn: undo.turn,
      placedBy: undo.placedBy,
      lashesBy: undo.lashesBy,
      moveNo,
      undo: null,
      last: last && {
        ...last, kind: 'undo', moveNo, seat, rows: [], cols: [], points: undo.core.score - doc.core.score, lash: false, at,
      },
    },
  };
}

/** "Launch our deck". Any rules version may be launched as it stands, except one newer than this build. */
export function launchShared(doc: SharedDeckDoc, at: number, record: boolean): SharedDeckDoc {
  if (doc.core.status === 'finished') throw new RuleError('not-playing');
  if (doc.rulesVersion > RULES_VERSION) throw new RuleError('rules-version');
  const next: SharedDeckDoc = {
    ...doc, core: { ...doc.core, status: 'finished' }, turn: null, undo: null, finishedAt: at,
  };
  if (record) next.record = true;
  return next;
}

export function countsAsJointWin(doc: SharedDeckDoc): boolean {
  return doc.placedBy[0] >= COUNTS_FROM && doc.placedBy[1] >= COUNTS_FROM;
}

/** The short record a new deck keeps of the launched one it replaces. */
export function launchedDeck(doc: SharedDeckDoc): LaunchedDeck {
  const { core, seats, placedBy } = doc;
  return {
    deckNo: doc.deckNo, score: core.score, counts: countsAsJointWin(doc),
    facts: { seats, placedBy, lashes: core.lashes, bestChain: core.bestChain, board: core.board, ...(doc.record ? { record: true as const } : {}) },
  };
}

/** The launch this member never saw, because the next deck was begun first (`seen`: the newest launch they have seen). */
export function missedLaunch(doc: SharedDeckDoc, seen: number): LaunchedDeck | null {
  return doc.prev?.facts && doc.prev.deckNo > seen ? doc.prev : null;
}

/** Whether opening the deck should replay its latest placement: the partner's, and one I have not watched yet. */
export function isUnseenMove(doc: SharedDeckDoc, seat: Seat, seen: { deckNo: number; moveNo: number }): boolean {
  const { last } = doc;
  if (!last || last.moveNo !== doc.moveNo || last.kind !== 'place' || last.seat === seat) return false;
  return seen.deckNo !== doc.deckNo || seen.moveNo < doc.moveNo;
}

/** Launched decks this member has not had their share of yet (`settled`: the last deck number they have), oldest first. */
export function unsettledLaunches(doc: SharedDeckDoc | undefined, settled: number): LaunchedDeck[] {
  if (!doc) return [];
  const launched = [...(doc.prev ? [doc.prev] : []), ...(doc.core.status === 'finished' ? [launchedDeck(doc)] : [])];
  return launched.filter((d) => d.deckNo > settled);
}
