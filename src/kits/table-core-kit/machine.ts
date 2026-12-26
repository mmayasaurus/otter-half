// The commit machine (spec 4.4 to 4.9): every change to a match as a pure function from one document to the next.
// Nothing here writes, reads a clock or knows the network; session.ts and matches.ts perform the plans.
import { payFor } from './catalog';
import { MESSAGES } from './copy';
import { isSealed, jsonProblem, seal, unseal } from './seal';
import { nextInt, newSeed } from './seed';
import { STATE_LIMIT_BYTES, encodeMove } from './testing';
import { IllegalMoveError, otherSeat } from './types';
import type {
  Ask, BackSnapshot, BotLevel, Chore, Chores, EnvelopeResult, HeadStart, IndexDoc, LastRun, MemberId, ModuleId, NewMatchOptions, Outcome,
  PlayFailReason, ResultRecord, Seat, ServerTime, TableEvent, TableGame, TableMatchDoc, TableMatchPayload, ToMove, TurnDoc,
} from './types';

export type AnyTableGame = TableGame<any, any, any, any>;

export const RUN_EVENTS_MAX = 60;
export const NOTE_MAX = 80;
export const STAKE_MAX = 60;
export const NAME_MAX = 24;
export const FOLLOW_UPS_MAX = 8;
export const LIVE_UNDO_MS = 3000;
const ID_MAX = 74;

// ---- ids ---------------------------------------------------------------------------------------------------

/** A legal document id that leaves room for the turn suffix. Long ids keep a readable head and a hash. */
export function fitId(text: string): string {
  const clean = text.replace(/[^A-Za-z0-9._-]/g, '-');
  if (clean.length <= ID_MAX) return clean;
  let a = 0x811c9dc5;
  let b = 0x1000193;
  for (let i = 0; i < clean.length; i++) {
    a = Math.imul(a ^ clean.charCodeAt(i), 0x01000193) >>> 0;
    b = Math.imul(b + clean.charCodeAt(i), 0x85ebca6b) >>> 0;
  }
  return `${clean.slice(0, 58)}.${a.toString(36)}${b.toString(36)}`;
}

export const turnId = (matchId: string, n: number): string => `${matchId}.${String(n).padStart(4, '0')}`;
export const matchesColl = (game: ModuleId): string => `${game}.matches`;
export const turnsColl = (game: ModuleId): string => `${game}.turns`;
export const soloColl = (game: ModuleId): string => `${game}.solo`;

// ---- reading a match ---------------------------------------------------------------------------------------

export const isHidden = (game: Pick<AnyTableGame, 'viewFor'>): boolean => typeof game.viewFor === 'function';

/** Is this a document this kit can work with? Anything else opens in the 'corrupt' error phase. */
export function isTableMatch(x: unknown): x is TableMatchDoc {
  if (typeof x !== 'object' || x === null) return false;
  const doc = x as Partial<TableMatchDoc>;
  const t = doc.table as Partial<TableMatchPayload> | undefined;
  return (
    Array.isArray(doc.players) && doc.players.length === 2 && typeof doc.status === 'string' &&
    typeof t === 'object' && t !== null && typeof t.v === 'number' && typeof t.commitNo === 'number' &&
    typeof t.seed === 'string' && typeof t.seen === 'object' && t.seen !== null &&
    typeof t.liveBy === 'object' && t.liveBy !== null && 'game' in t
  );
}

export function seatOf(doc: TableMatchDoc, member: MemberId): Seat | null {
  const at = doc.players.indexOf(member);
  return at === 0 || at === 1 ? at : null;
}

export const otherMember = (doc: TableMatchDoc, member: MemberId): MemberId =>
  doc.players[0] === member ? doc.players[1] : doc.players[0];

/** The members who can act now. */
export function awaiting(doc: Pick<TableMatchDoc, 'players' | 'turn' | 'status' | 'table'>): MemberId[] {
  if (doc.status !== 'active' || doc.table.shelvedBy || doc.turn === null) return [];
  return doc.turn === 'both' ? [doc.players[0], doc.players[1]] : [doc.players[doc.turn]];
}

/** The unmasked engine state. Callers mask it before it leaves the kit. */
export function readState(game: AnyTableGame, doc: TableMatchDoc, matchId: string): unknown {
  return isHidden(game) || isSealed(doc.table.game) ? unseal(doc.table.game as never, matchId) : doc.table.game;
}

export function readRunEvents(run: LastRun, matchId: string): TableEvent[] {
  return isSealed(run.events) ? (unseal(run.events, matchId) as TableEvent[]) : run.events;
}

const storeState = (game: AnyTableGame, state: unknown, matchId: string): unknown => (isHidden(game) ? seal(state, matchId) : state);

// ---- lastRun -----------------------------------------------------------------------------------------------

export interface RunStep {
  n: number;
  events: TableEvent[];
}

/** Adds steps to the open run of `by`, or starts a new run. Works on plain events; sealing happens in the plan. */
export function buildLastRun(
  prev: (Omit<LastRun, 'events'> & { events: TableEvent[] }) | null,
  add: { seat: Seat; by: MemberId | 'tide'; steps: RunStep[]; at: ServerTime; note?: string },
): Omit<LastRun, 'events'> & { events: TableEvent[] } {
  const first = add.steps[0]!.n;
  const last = add.steps[add.steps.length - 1]!.n;
  const same = prev !== null && prev.by === add.by;
  let events = add.steps.flatMap((s) => s.events);
  let steps: [number, number][] = add.steps.map((s) => [s.n, s.events.length]);
  if (same) {
    events = [...prev.events, ...events];
    steps = [...prev.steps, ...steps];
  }
  let truncated = same && prev.truncated === true;
  let drop = events.length - RUN_EVENTS_MAX;
  if (drop > 0) {
    truncated = true;
    events = events.slice(drop);
    const kept: [number, number][] = [];
    for (const [n, count] of steps) {
      const gone = Math.min(drop, count);
      drop -= gone;
      if (count - gone > 0 || gone === 0) kept.push([n, count - gone]);
    }
    steps = kept;
  }
  const note = add.note ?? (same ? prev.note : undefined);
  return {
    seat: add.seat, by: add.by, from: same ? prev.from : first, to: last, at: add.at, events, steps,
    ...(note ? { note } : {}), ...(truncated ? { truncated: true } : {}),
  };
}

/** The part of a run that comes after commit `seen`: its events and its first commit number. */
export function unseenPart(run: LastRun, events: TableEvent[], seen: number): { from: number; events: TableEvent[] } {
  let skip = 0;
  let from = run.from;
  for (const [n, count] of run.steps ?? []) {
    if (n <= seen) skip += count;
    else {
      from = n;
      break;
    }
  }
  return { from, events: events.slice(skip) };
}

// ---- results of a match, in envelope form ------------------------------------------------------------------

export function envelopeResult(outcome: Outcome, scores?: [number, number]): EnvelopeResult {
  const winner = outcome.kind === 'win' ? outcome.winner : outcome.kind === 'draw' ? 'draw' : outcome.tier >= 1 ? 'both' : 'nobody';
  return { winner, reason: outcome.reason, ...(scores ? { scores } : {}) };
}

/** The outcome of a finished match: what the engine says, or what was agreed when the position is unfinished. */
export function outcomeOf(game: AnyTableGame, doc: TableMatchDoc, state: unknown): Outcome | null {
  if (doc.status !== 'finished') return null;
  return game.outcome(state) ?? storedOutcome(doc);
}

/** The outcome as the envelope remembers it, without asking the rules: for a match this version cannot replay. */
export function storedOutcome(doc: Pick<TableMatchDoc, 'status' | 'result'>): Outcome | null {
  if (doc.status !== 'finished') return null;
  const result = doc.result;
  if (!result) return { kind: 'draw', reason: 'no-moves' };
  const reason = result.reason ?? 'finished';
  if (result.winner === 0 || result.winner === 1) return { kind: 'win', winner: result.winner, reason };
  if (result.winner === 'draw') return { kind: 'draw', reason };
  return { kind: 'together', reason, tier: result.winner === 'both' ? 1 : 0 };
}

// ---- plans -------------------------------------------------------------------------------------------------

export interface MatchPlan {
  doc: TableMatchDoc;
  /** Turn documents to write. */
  turns: TurnDoc[];
  /** Commit numbers whose turn documents go away (undo). */
  removed: number[];
  /** Unmasked events of the steps, in order. */
  events: TableEvent[];
  /** Members who can act now and could not before. */
  flippedTo: MemberId[];
  /** Shows something its player could not know before: it may only appear once the server has it. */
  reveals: boolean;
  /** Set when this plan finishes the match with a result. */
  outcome: Outcome | null;
  finished: boolean;
}

export interface PlanError {
  error: PlayFailReason;
  message: string;
}

export const isPlanError = (p: MatchPlan | PlanError): p is PlanError => 'error' in p;

function flips(prev: TableMatchDoc | null, next: TableMatchDoc): MemberId[] {
  const before = prev ? awaiting(prev) : [];
  return awaiting(next).filter((m) => !before.includes(m));
}

function plan(prev: TableMatchDoc | null, doc: TableMatchDoc, extra: Partial<MatchPlan> = {}): MatchPlan {
  return {
    doc, turns: [], removed: [], events: [], reveals: false, outcome: null, finished: doc.status === 'finished', flippedTo: flips(prev, doc), ...extra,
  };
}

function withoutKeys<T extends object>(source: T, ...keys: (keyof T)[]): T {
  const out = { ...source };
  for (const key of keys) delete out[key];
  return out;
}

const cleanNote = (note: string | undefined): string | undefined => {
  const text = [...(note ?? '').trim()].slice(0, NOTE_MAX).join('').trim();
  return text || undefined;
};

export interface CommitContext {
  matchId: string;
  now: ServerTime;
  note?: string;
  /** This move is one the table plays for the member. */
  auto?: boolean;
  /** Does this member let the table play their forced moves? */
  autoForced(member: MemberId): boolean;
  /** Development checks on every step (state size, JSON safety, forced ∈ legal). */
  strict?: boolean;
}

/** Throws when a step breaks a contract law; development builds only. */
export function assertStep(game: AnyTableGame, state: unknown, events: unknown): void {
  const bad = jsonProblem(state, 'state') ?? jsonProblem(events, 'events');
  if (bad) throw new Error(`[table] ${game.id}: ${bad}; states and events must be plain JSON`);
  const size = JSON.stringify(state).length;
  if (size > STATE_LIMIT_BYTES) throw new Error(`[table] ${game.id}: the state is ${size} characters of JSON (limit ${STATE_LIMIT_BYTES})`);
}

/** Everything one move does to a match, including the forced steps that follow it. */
export function planCommit(
  prev: TableMatchDoc,
  game: AnyTableGame,
  me: MemberId,
  move: unknown,
  ctx: CommitContext,
  names?: { partner?: string },
): MatchPlan | PlanError {
  const t = prev.table;
  if (prev.status !== 'active') return { error: 'over', message: MESSAGES.over };
  if (t.shelvedBy) return { error: 'shelved', message: MESSAGES.shelved };
  const mySeat = seatOf(prev, me);
  if (mySeat === null || (t.toMove !== mySeat && t.toMove !== 'both')) {
    return { error: 'not-your-turn', message: MESSAGES.notYourTurn(names?.partner ?? 'your partner') };
  }

  const start = readState(game, prev, ctx.matchId);
  let state: any = start;
  let revealed = false;
  let commitNo = t.commitNo;
  const steps: RunStep[] = [];
  const turns: TurnDoc[] = [];
  const liveBy = { ...t.liveBy };
  const note = cleanNote(ctx.note);

  const step = (seat: Seat, by: MemberId, m: unknown, auto: boolean): void => {
    const reveals = game.reveals?.(state, m) ?? false;
    const applied = game.apply(state, m, seat);
    if (ctx.strict) assertStep(game, applied.state, applied.events);
    revealed ||= reveals;
    state = applied.state;
    commitNo += 1;
    steps.push({ n: commitNo, events: applied.events });
    turns.push({
      matchId: ctx.matchId, n: commitNo, seat, by, move: encodeMove(game, m), at: ctx.now,
      ...(auto ? { auto: true as const } : {}), ...(note && turns.length === 0 ? { note } : {}),
    });
    if (!auto) liveBy[by] = (liveBy[by] ?? 0) + 1;
  };

  try {
    step(mySeat, me, move, ctx.auto === true);
  } catch (err) {
    if (err instanceof IllegalMoveError) return { error: 'illegal', message: err.reason || MESSAGES.illegal };
    throw err;
  }

  // the forced steps that need nobody's decision travel in the same write
  for (let i = 0; i < FOLLOW_UPS_MAX && game.outcome(state) === null; i++) {
    const seat = game.toMove(state);
    if (seat !== 0 && seat !== 1) break;
    const owner = prev.players[seat];
    if (!ctx.autoForced(owner)) break;
    const forced = game.forced?.(state, seat) ?? null;
    if (forced === null) break;
    step(seat, owner, forced, true);
  }

  const toMove: ToMove = game.toMove(state);
  let outcome = game.outcome(state);
  if (!outcome && toMove === null) {
    outcome = { kind: 'draw', reason: 'no-moves' };
    console.error(`[table] ${game.id}: nobody is to move and there is no outcome (commit ${commitNo}); recorded as a draw`);
  }

  const scores = game.scores?.(state);
  const open = t.lastRun ? { ...t.lastRun, events: t.lastRun.by === me ? readRunEvents(t.lastRun, ctx.matchId) : [] } : null;
  const run = buildLastRun(open, { seat: mySeat, by: me, steps, at: ctx.now, ...(note ? { note } : {}) });
  const back: BackSnapshot | undefined =
    revealed || outcome
      ? undefined
      : {
          from: t.commitNo + 1, to: commitNo, by: me, at: ctx.now, game: t.game, toMove: t.toMove, turn: prev.turn,
          lastRun: t.lastRun, liveBy: t.liveBy, ...(t.scores ? { scores: t.scores } : {}),
        };

  const table: TableMatchPayload = {
    ...withoutKeys(t, 'back', 'ask', 'scores'),
    game: storeState(game, state, ctx.matchId),
    commitNo, toMove: outcome ? null : toMove, liveBy,
    lastRun: { ...run, events: isHidden(game) ? seal(run.events, ctx.matchId) : run.events },
    seen: { ...t.seen, [me]: commitNo },
    ...(scores ? { scores } : {}),
    ...(back ? { back } : {}),
  };
  const doc: TableMatchDoc = {
    ...prev,
    turn: outcome ? null : toMove,
    state: scores ? { line: `${scores[0]} – ${scores[1]}` } : {},
    moveCount: commitNo,
    updatedAt: ctx.now,
    status: outcome ? 'finished' : 'active',
    result: outcome ? envelopeResult(outcome, scores) : null,
    finishedAt: outcome ? ctx.now : null,
    table,
  };
  // the end of a hidden game opens every hand, whatever the last move was
  return plan(prev, doc, { turns, events: steps.flatMap((s) => s.events), reveals: revealed || (outcome !== null && isHidden(game)), outcome });
}

// ---- undo --------------------------------------------------------------------------------------------------

export function undoEligibility(
  doc: TableMatchDoc, me: MemberId, now: ServerTime, partnerHere: boolean, oops: boolean,
): 'free' | 'live' | 'ask' | 'no' {
  const { back, commitNo, seen, shelvedBy } = doc.table;
  if (!back || back.by !== me || commitNo !== back.to || doc.status !== 'active' || shelvedBy) return 'no';
  if ((seen[otherMember(doc, me)] ?? 0) < back.from) return partnerHere && now - back.at < LIVE_UNDO_MS ? 'live' : 'free';
  return oops ? 'ask' : 'no';
}

/** Puts the position before the last plan back. `commitNo` stays, so numbers are never reused. */
export function planUndo(prev: TableMatchDoc, now: ServerTime): MatchPlan | null {
  const back = prev.table.back;
  if (!back) return null;
  const removed: number[] = [];
  for (let n = back.from; n <= back.to; n++) removed.push(n);
  const table: TableMatchPayload = {
    ...withoutKeys(prev.table, 'back', 'ask', 'scores'),
    game: back.game, toMove: back.toMove, lastRun: back.lastRun, liveBy: back.liveBy, ...(back.scores ? { scores: back.scores } : {}),
  };
  const doc: TableMatchDoc = {
    ...prev, turn: back.turn, state: back.scores ? { line: `${back.scores[0]} – ${back.scores[1]}` } : {}, updatedAt: now, table,
  };
  return plan(prev, doc, { removed });
}

// ---- requests, calling it, shelving ------------------------------------------------------------------------

const isOpen = (doc: TableMatchDoc): boolean => doc.status === 'active' && !doc.table.shelvedBy;

export function canOfferDraw(doc: TableMatchDoc, me: MemberId): boolean {
  return isOpen(doc) && !doc.table.ask && doc.table.commitNo > (doc.table.drawAsked?.[me] ?? -1);
}

function withAsk(prev: TableMatchDoc, ask: Ask, now: ServerTime, extra: Partial<TableMatchPayload> = {}): MatchPlan {
  return plan(prev, { ...prev, updatedAt: now, table: { ...prev.table, ask, ...extra } });
}

export function planOfferDraw(prev: TableMatchDoc, me: MemberId, now: ServerTime): MatchPlan | null {
  if (!canOfferDraw(prev, me)) return null;
  const n = prev.table.commitNo;
  return withAsk(prev, { kind: 'draw', by: me, at: now, n }, now, { drawAsked: { ...prev.table.drawAsked, [me]: n } });
}

export function planAskTakeback(prev: TableMatchDoc, me: MemberId, now: ServerTime): MatchPlan | null {
  if (!isOpen(prev) || prev.table.ask || undoEligibility(prev, me, now, false, true) !== 'ask') return null;
  return withAsk(prev, { kind: 'takeback', by: me, at: now, n: prev.table.back!.to }, now);
}

/** Finishes a match for a reason the engine does not know: an agreed draw or "Call it". */
export function planFinish(prev: TableMatchDoc, outcome: Outcome, now: ServerTime): MatchPlan {
  const doc: TableMatchDoc = {
    ...prev, status: 'finished', turn: null, finishedAt: now, updatedAt: now, result: envelopeResult(outcome, prev.table.scores),
    table: { ...withoutKeys(prev.table, 'back', 'ask', 'shelvedBy'), toMove: null },
  };
  return plan(prev, doc, { outcome });
}

/** Ends a match without a result. */
export function planCallOff(prev: TableMatchDoc, now: ServerTime): MatchPlan {
  const damaged = !isTableMatch(prev as unknown);
  const doc: TableMatchDoc = {
    ...prev, status: 'abandoned', turn: null, finishedAt: now, updatedAt: now, result: { winner: 'nobody', reason: 'called-off' },
    table: damaged ? prev.table : { ...withoutKeys(prev.table, 'back', 'ask', 'shelvedBy'), toMove: null },
  };
  return { doc, turns: [], removed: [], events: [], reveals: false, flippedTo: [], outcome: null, finished: false };
}

/** Yes finishes the match (draw) or takes the move back; no, from either side, just closes the request. */
export function planAnswer(prev: TableMatchDoc, me: MemberId, kind: Ask['kind'], yes: boolean, now: ServerTime): MatchPlan | null {
  const ask = prev.table.ask;
  if (!isOpen(prev) || !ask || ask.kind !== kind) return null;
  if (!yes) return plan(prev, { ...prev, updatedAt: now, table: withoutKeys(prev.table, 'ask') });
  if (ask.by === me) return null;
  if (kind === 'draw') return planFinish(prev, { kind: 'draw', reason: 'agreed' }, now);
  if (prev.table.commitNo !== ask.n) return null;
  const undone = planUndo(prev, now);
  if (!undone) return null;
  const oops = { ...prev.table.oops, [ask.by]: (prev.table.oops?.[ask.by] ?? 0) + 1 };
  return { ...undone, doc: { ...undone.doc, table: { ...undone.doc.table, oops } } };
}

/** Commits each member must make themselves before a match counts. */
export function commitFloor(game: ModuleId, mode: 'partner' | 'team', presetId?: string): number {
  const floor = payFor(game, presetId).minCommitsEach;
  return mode === 'team' ? Math.ceil(floor / 2) : floor;
}

export function floorMet(doc: TableMatchDoc): boolean {
  const floor = commitFloor(doc.game, doc.table.mode, doc.table.presetId);
  return doc.players.every((m) => (doc.table.liveBy[m] ?? 0) >= floor);
}

/** "Call it": the other side takes it once both have played enough, otherwise the match is put away. */
export function planResign(prev: TableMatchDoc, me: MemberId, now: ServerTime): MatchPlan | null {
  const seat = seatOf(prev, me);
  if (prev.status !== 'active' || seat === null) return null;
  if (!floorMet(prev)) return planCallOff(prev, now);
  return planFinish(prev, { kind: 'win', winner: otherSeat(seat), reason: 'called' }, now);
}

export function planShelve(prev: TableMatchDoc, me: MemberId, now: ServerTime): MatchPlan | null {
  if (!isOpen(prev)) return null;
  return plan(prev, { ...prev, updatedAt: now, table: { ...prev.table, shelvedBy: me } });
}

export function planUnshelve(prev: TableMatchDoc, now: ServerTime): MatchPlan | null {
  if (prev.status !== 'active' || !prev.table.shelvedBy) return null;
  return plan(prev, { ...prev, updatedAt: now, table: withoutKeys(prev.table, 'shelvedBy') });
}

// ---- conflicts ---------------------------------------------------------------------------------------------

/** What to do when somebody else wrote first: 'retry' the same move on the fresh document, or give up. */
export function classifyConflict(base: TableMatchDoc, fresh: TableMatchDoc | undefined): 'benign' | 'simultaneous' | 'stale' {
  if (!fresh) return 'stale';
  const a = base.table;
  const b = fresh.table;
  const same =
    a.commitNo === b.commitNo && base.status === fresh.status && a.shelvedBy === b.shelvedBy && a.toMove === b.toMove &&
    a.lastRun?.to === b.lastRun?.to && a.ask?.kind === b.ask?.kind && a.ask?.by === b.ask?.by && a.ask?.n === b.ask?.n;
  if (same) return 'benign';
  return a.toMove === 'both' && fresh.status === 'active' && !b.shelvedBy ? 'simultaneous' : 'stale';
}

// ---- inbox upkeep -------------------------------------------------------------------------------------------

/**
 * What a write of mine owes the two inboxes, in order (spec 4.6). Withdrawing an item empties both inboxes, so when only
 * mine has to go and my partner can still act, theirs is sent again.
 */
export function choresOf(prev: TableMatchDoc | null, next: TableMatchDoc, me: MemberId): Chore[] {
  const out: Chore[] = [];
  const partner = otherMember(next, me);
  const asked = prev?.table.ask;
  const ask = next.table.ask;
  if (asked && (asked !== ask || next.table.shelvedBy)) out.push('drop-ask');
  if (next.status !== 'active') {
    if (prev?.status === 'active') out.push('drop-turn', 'over');
    return out;
  }
  const before = prev ? awaiting(prev) : [];
  const after = awaiting(next);
  const mineGoes = before.includes(me) && !after.includes(me);
  const theirsGoes = before.includes(partner) && !after.includes(partner);
  if (mineGoes || theirsGoes) out.push('drop-turn');
  if (after.includes(partner) && (mineGoes || !before.includes(partner))) out.push('turn');
  if (ask && ask !== asked && ask.by === me) out.push('ask');
  return out;
}

/** The chores for the index row. Ones an earlier write of mine still owes are kept while they still apply. */
export function noteChores(
  prev: TableMatchDoc | null, next: TableMatchDoc, me: MemberId, now: ServerTime, open: Chores | undefined,
): Chores | undefined {
  const fresh = choresOf(prev, next, me);
  const partner = otherMember(next, me);
  const still = (c: Chore): boolean =>
    c === 'over' ? next.status !== 'active' : c === 'turn' ? awaiting(next).includes(partner) : c === 'ask' ? next.table.ask?.by === me : true;
  const old = open?.by === me ? open.do.filter((c) => still(c) && !fresh.includes(c)) : [];
  const all = [...old, ...fresh];
  const order: Chore[] = ['drop-ask', 'drop-turn', 'turn', 'over', 'ask'];
  // an old "withdraw" is followed by whatever it would take away
  if (all.includes('drop-turn') && !all.includes('turn') && awaiting(next).includes(partner)) all.push('turn');
  return all.length ? { by: me, n: next.table.commitNo, at: now, do: order.filter((c) => all.includes(c)) } : undefined;
}

// ---- creating ----------------------------------------------------------------------------------------------

const AI_LEVEL: Record<BotLevel, 'easy' | 'medium' | 'hard'> = { ripple: 'easy', swell: 'medium', surge: 'hard' };

/** Who starts: a seat, the loser of the newest counted result (the other starter after a draw), or a coin flip. */
export function pickFirstSeat(first: Seat | 'loser-starts' | 'random' | undefined, seed: string, last?: Pick<ResultRecord, 'outcome' | 'firstSeat'>): Seat {
  if (first === 0 || first === 1) return first;
  if (first !== 'random' && last) {
    if (last.outcome.kind === 'win') return otherSeat(last.outcome.winner);
    return otherSeat(last.firstSeat);
  }
  return nextInt({ seed: `${seed}/first`, n: 0 }, 2)[0] as Seat;
}

const trimmed = (text: string | undefined, max: number): string | undefined => {
  const out = [...(text ?? '').trim()].slice(0, max).join('').trim();
  return out || undefined;
};

export interface NewMatchContext {
  matchId: string;
  players: [MemberId, MemberId];
  me: MemberId;
  now: ServerTime;
  last?: Pick<ResultRecord, 'outcome' | 'firstSeat'>;
  /** The rematch chain; a fresh match starts its own. */
  chain?: { root: string; index: number };
  strict?: boolean;
}

/** The first document of a match. Throws whatever `game.setup` throws. */
export function planNewMatch(game: AnyTableGame, o: NewMatchOptions<any>, ctx: NewMatchContext): MatchPlan {
  const seed = newSeed(ctx.matchId);
  const firstSeat = pickFirstSeat(o.first, seed, ctx.last);
  const headStart: HeadStart | undefined = o.headStart;
  const rules = (o.rules ?? {}) as Record<string, unknown>;
  const state = game.setup(rules, { seed, n: 0 }, headStart ? { firstSeat, headStart } : { firstSeat });
  if (ctx.strict) assertStep(game, state, []);
  const toMove = game.toMove(state);
  if (toMove === null) throw new Error(`${game.id}: setup() returned a finished game`);
  const scores = game.scores?.(state);
  const rulesName = trimmed(o.rulesName, NAME_MAX);
  const stake = trimmed(o.stake, STAKE_MAX);
  const table: TableMatchPayload = {
    v: game.version,
    mode: 'partner',
    rules,
    ...(rulesName ? { rulesName } : {}),
    ...(o.presetId ? { presetId: o.presetId } : {}),
    seed, firstSeat,
    game: storeState(game, state, ctx.matchId),
    commitNo: 0, toMove, liveBy: {}, lastRun: null, seen: {},
    ...(scores ? { scores } : {}),
    ...(stake ? { stake } : {}),
    ...(headStart ? { headStart } : {}),
    ...(o.botLevel ? { botLevel: o.botLevel } : {}),
    ...(o.seriesId ? { seriesId: o.seriesId } : {}),
    ...(o.tags && Object.keys(o.tags).length ? { tags: o.tags } : {}),
  };
  const doc: TableMatchDoc = {
    v: 1, game: game.id, players: ctx.players, state: scores ? { line: `${scores[0]} – ${scores[1]}` } : {}, turn: toMove, moveCount: 0,
    status: 'active', result: null, config: rules, seed, aiLevel: o.botLevel ? AI_LEVEL[o.botLevel] : null,
    startedAt: ctx.now, startedBy: ctx.me, updatedAt: ctx.now, finishedAt: null, lastMove: null, history: [],
    seriesId: ctx.chain?.root ?? ctx.matchId, seriesGame: ctx.chain?.index ?? 1, rematchId: null, table,
  };
  return plan(null, doc);
}

// ---- the index row -----------------------------------------------------------------------------------------

/** The hub's row for a match. Rewritten with every commit so `movedAt` is always the last commit. */
export function buildIndex(doc: TableMatchDoc, outcome: Outcome | null, keptAt?: ServerTime, chores?: Chores): IndexDoc {
  const t = doc.table;
  return {
    game: doc.game, mode: t.mode, players: doc.players, awaiting: awaiting(doc), status: doc.status,
    ...(t.shelvedBy ? { shelvedBy: t.shelvedBy } : {}),
    ...(t.scores ? { scores: t.scores } : {}),
    ...(outcome ? { outcome } : {}),
    ...(t.rulesName ? { rulesName: t.rulesName } : {}),
    ...(t.presetId ? { presetId: t.presetId } : {}),
    ...(t.stake ? { stake: t.stake } : {}),
    ...(t.seriesId ? { seriesId: t.seriesId } : {}),
    ...(t.tags ? { tags: t.tags } : {}),
    startedAt: doc.startedAt,
    movedAt: t.lastRun?.at ?? doc.startedAt,
    ...(doc.finishedAt !== null ? { finishedAt: doc.finishedAt } : {}),
    ...(keptAt ? { keptAt } : {}),
    commitNo: t.commitNo,
    ...(t.ask ? { ask: { kind: t.ask.kind, by: t.ask.by } } : {}),
    ...(t.botLevel ? { botLevel: t.botLevel } : {}),
    ...(chores ? { chores } : {}),
  };
}
