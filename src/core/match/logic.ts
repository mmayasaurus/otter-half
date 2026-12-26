// Pure match logic: seats and turns, creating and advancing match documents, results → stats / rewards / feed,
// ordering and housekeeping rules. No React, no SDK — everything here is unit-tested in logic.test.ts.
import {
  AI_PLAYER,
  IllegalMove,
  type AiLevel,
  type Game,
  type MatchDoc,
  type MatchResult,
  type MoveRecord,
  type Players,
  type Seat,
  type Turn,
} from './game';
import { hashString, matchRng, type MatchRng } from './rng';

export type Outcome = 'win' | 'loss' | 'draw';
export type FirstPlayer = 'me' | 'partner' | 'random';

// ---- seats and turns ---------------------------------------------------------------------------------------

export function otherSeat(seat: Seat): Seat {
  return seat === 0 ? 1 : 0;
}

/** The seat a member sits in, or null when they are not a player of this match. */
export function seatOf(players: Players, memberId: string | null | undefined): Seat | null {
  if (!memberId || memberId === AI_PLAYER) return null;
  if (players[0] === memberId) return 0;
  if (players[1] === memberId) return 1;
  return null;
}

export function isAiSeat(players: Players, seat: Seat): boolean {
  return players[seat] === AI_PLAYER;
}

export function hasAi(players: Players): boolean {
  return players[0] === AI_PLAYER || players[1] === AI_PLAYER;
}

/** The AI's seat, or null in a match between partners. */
export function aiSeat(players: Players): Seat | null {
  return players[0] === AI_PLAYER ? 0 : players[1] === AI_PLAYER ? 1 : null;
}

/** May this seat move now? (null seat = spectator.) */
export function mayMove(turn: Turn, seat: Seat | null): boolean {
  return seat !== null && (turn === seat || turn === 'both');
}

/** Seat order for a new match: `first` decides who sits in seat 0. */
export function arrangePlayers(me: string, other: string, first: FirstPlayer, rng: MatchRng): Players {
  const meFirst = first === 'me' ? true : first === 'partner' ? false : rng.chance(0.5);
  return meFirst ? [me, other] : [other, me];
}

// ---- small helpers -----------------------------------------------------------------------------------------

/** Deep copy of JSON-like data. */
export function clone<T>(value: T): T {
  if (value === undefined || value === null) return value;
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value)) as T;
}

/** Keep the newest `limit` records (records of one simultaneous step are kept or dropped together). */
export function capHistory<M>(history: MoveRecord<M>[], limit: number): MoveRecord<M>[] {
  if (history.length <= limit) return history;
  let start = history.length - limit;
  while (start < history.length && start > 0 && history[start].n === history[start - 1].n) start++;
  return history.slice(start);
}

// ---- creating and advancing a match ------------------------------------------------------------------------

export interface NewMatchInput<C> {
  players: Players;
  config: C;
  seed: string;
  now: number;
  by: string;
  aiLevel: AiLevel | null;
  /** The match's own id for a fresh match; the first match's id for a rematch. */
  seriesId: string;
  seriesGame?: number;
}

/** A fresh match document: runs `game.setup` with the setup generator of the seed. */
export function createMatch<S, M, C>(game: Game<S, M, C>, input: NewMatchInput<C>): MatchDoc<S, M, C> {
  const config = clone(input.config);
  const state = game.setup({ players: [...input.players] as Players, rng: matchRng(input.seed, 'setup'), config });
  if (state === undefined) throw new Error(`${game.id}: setup() returned nothing`);
  const result = game.result(state);
  const turn = result ? null : game.turn(state);
  if (!result && turn === null) throw new Error(`${game.id}: setup() produced a game that is already over`);
  return {
    v: 1,
    game: game.id,
    players: [...input.players] as Players,
    state,
    turn,
    moveCount: 0,
    status: result ? 'finished' : 'active',
    result,
    config,
    seed: input.seed,
    aiLevel: hasAi(input.players) ? (input.aiLevel ?? 'medium') : null,
    startedAt: input.now,
    startedBy: input.by,
    updatedAt: input.now,
    finishedAt: result ? input.now : null,
    lastMove: null,
    history: [],
    seriesId: input.seriesId,
    seriesGame: input.seriesGame ?? 1,
    rematchId: null,
  };
}

function advance<S, M, C>(
  game: Game<S, M, C>,
  match: MatchDoc<S, M, C>,
  state: S,
  moved: { seat: Seat; move: M }[],
  ctx: { now: number; by: string },
): MatchDoc<S, M, C> {
  if (state === undefined) throw new Error(`${game.id}: move() returned nothing`);
  const n = match.moveCount + 1;
  const records: MoveRecord<M>[] = moved.map(({ seat, move }) => ({ n, seat, move, at: ctx.now, by: ctx.by }));
  let result = game.result(state);
  const turn = result ? null : game.turn(state);
  // A game with nobody to move and no result would hang forever: close it as a draw.
  if (!result && turn === null) result = { winner: game.coop ? 'nobody' : 'draw', reason: 'no-moves' };
  return {
    ...match,
    state,
    turn: result ? null : turn,
    moveCount: n,
    status: result ? 'finished' : 'active',
    result: result ? clone(result) : null,
    updatedAt: ctx.now,
    finishedAt: result ? ctx.now : null,
    lastMove: records[records.length - 1],
    history: capHistory([...match.history, ...records], game.historyLimit),
  };
}

/** Apply one seat's move. Throws IllegalMove when the match is over, it is not that seat's turn, or the game refuses. */
export function applyMove<S, M, C>(
  game: Game<S, M, C>,
  match: MatchDoc<S, M, C>,
  move: M,
  seat: Seat,
  ctx: { now: number; by: string },
): MatchDoc<S, M, C> {
  if (match.status !== 'active') throw new IllegalMove('This game is already over');
  if (match.turn === 'both') throw new IllegalMove('Both players move at the same time here');
  if (match.turn !== seat) throw new IllegalMove('It is not your turn yet');
  const rng = matchRng(match.seed, match.moveCount);
  const state = game.move(clone(match.state), clone(move), seat, { rng, now: ctx.now });
  return advance(game, match, state, [{ seat, move: clone(move) }], ctx);
}

/**
 * Apply a simultaneous step: seat 0's move, then seat 1's, sharing the step's generator. Counts as one move.
 * After seat 0's half the game must still expect seat 1 (`turn` is 1 or 'both').
 */
export function applyBoth<S, M, C>(
  game: Game<S, M, C>,
  match: MatchDoc<S, M, C>,
  moves: [M, M],
  ctx: { now: number; by: string },
): MatchDoc<S, M, C> {
  if (match.status !== 'active') throw new IllegalMove('This game is already over');
  if (match.turn !== 'both') throw new IllegalMove('This is not a simultaneous turn');
  const rng = matchRng(match.seed, match.moveCount);
  const half = game.move(clone(match.state), clone(moves[0]), 0, { rng, now: ctx.now });
  if (half === undefined) throw new Error(`${game.id}: move() returned nothing`);
  const between = game.result(half) ? null : game.turn(half);
  if (between !== 1 && between !== 'both') {
    throw new Error(`${game.id}: after seat 0's half of a simultaneous turn the game must wait for seat 1`);
  }
  const state = game.move(half, clone(moves[1]), 1, { rng, now: ctx.now });
  return advance(
    game,
    match,
    state,
    [
      { seat: 0, move: clone(moves[0]) },
      { seat: 1, move: clone(moves[1]) },
    ],
    ctx,
  );
}

/**
 * Check one seat's half of a simultaneous turn without applying it (throws IllegalMove). Each half must be
 * valid on its own: the other seat's sealed move is unknown when this runs.
 */
export function checkSealedMove<S, M, C>(
  game: Game<S, M, C>,
  match: MatchDoc<S, M, C>,
  move: M,
  seat: Seat,
  now: number,
): void {
  if (match.status !== 'active') throw new IllegalMove('This game is already over');
  if (match.turn !== 'both') throw new IllegalMove('It is not your turn yet');
  game.move(clone(match.state), clone(move), seat, { rng: matchRng(match.seed, match.moveCount), now });
}

/**
 * A seat gives up. Before `game.minMoves` moves the match is simply called off (status 'abandoned': no stats,
 * no rewards); after that the other seat wins (co-op: the pair loses) with reason 'resign'.
 */
export function resignMatch<S, M, C>(
  game: Game<S, M, C>,
  match: MatchDoc<S, M, C>,
  seat: Seat,
  now: number,
): MatchDoc<S, M, C> {
  if (match.status !== 'active') throw new IllegalMove('This game is already over');
  if (match.moveCount < game.minMoves) return abandonMatch(match, now);
  const result: MatchResult = { winner: game.coop ? 'nobody' : otherSeat(seat), reason: 'resign' };
  return { ...match, status: 'finished', turn: null, result, updatedAt: now, finishedAt: now };
}

/** Put an unfinished match away without a result. */
export function abandonMatch<S, M, C>(match: MatchDoc<S, M, C>, now: number): MatchDoc<S, M, C> {
  return { ...match, status: 'abandoned', turn: null, result: null, updatedAt: now, finishedAt: now };
}

// ---- results -----------------------------------------------------------------------------------------------

/** A result seen from one seat. null while the match has no result (running or abandoned). */
export function outcomeFor(result: MatchResult | null, seat: Seat | null): Outcome | null {
  if (!result || seat === null) return null;
  if (result.winner === 'draw') return 'draw';
  if (result.winner === 'both') return 'win';
  if (result.winner === 'nobody') return 'loss';
  return result.winner === seat ? 'win' : 'loss';
}

export interface StatsEntry {
  result: 'win' | 'loss' | 'draw' | 'done';
  vs: 'partner' | 'ai';
  score?: number;
  mode?: string;
}

/**
 * What one seat records with `stats.record` for a finished match (null: nothing to record).
 * Versus: win / loss / draw, so head-to-head counts it. Co-op: 'done' with mode 'coop-win' or 'coop-loss'.
 * Against the AI the mode is the difficulty.
 */
export function statsEntry<S, M, C>(game: Game<S, M, C>, match: MatchDoc<S, M, C>, seat: Seat | null): StatsEntry | null {
  const outcome = match.status === 'finished' ? outcomeFor(match.result, seat) : null;
  if (!outcome || seat === null || !game.stats) return null;
  const vsAi = hasAi(match.players);
  const entry: StatsEntry = { result: outcome, vs: vsAi ? 'ai' : 'partner' };
  if (game.coop) {
    entry.result = 'done';
    entry.mode = outcome === 'win' ? 'coop-win' : 'coop-loss';
  } else if (vsAi && match.aiLevel) {
    entry.mode = match.aiLevel;
  }
  const score = match.result?.scores?.[seat];
  if (typeof score === 'number' && Number.isFinite(score)) entry.score = score;
  return entry;
}

export interface RewardGrant {
  feature: string;
  reason: string;
  shells?: number;
  pearls?: number;
  xp?: number;
  /** Idempotency key: pays out once per Raft, ever. */
  key: string;
}

/**
 * The grants one seat's phone makes for a finished match. Every grant carries a deterministic key, so asking
 * twice (two devices, a reload) never pays twice. Matches shorter than `game.minMoves` pay nothing.
 */
export function rewardGrants<S, M, C>(
  game: Game<S, M, C>,
  matchId: string,
  match: MatchDoc<S, M, C>,
  seat: Seat | null,
): RewardGrant[] {
  const outcome = match.status === 'finished' ? outcomeFor(match.result, seat) : null;
  if (!outcome || seat === null || match.moveCount < game.minMoves) return [];
  const rules = game.rewardRules;
  const feature = game.feature;
  const base = `${game.id}:match:${matchId}`;
  const member = match.players[seat];
  const grants: RewardGrant[] = [];
  const add = (g: Omit<RewardGrant, 'feature'>) => {
    if ((g.shells ?? 0) > 0 || (g.pearls ?? 0) > 0 || (g.xp ?? 0) > 0) grants.push({ feature, ...g });
  };
  // One line per member (finish and win together): one toast, one ledger entry. The words are shown to people.
  const vsAi = hasAi(match.players);
  const won = outcome === 'win' && !game.coop;
  const win = !won ? 0 : vsAi ? rules.aiWin[match.aiLevel ?? 'medium'] : rules.win;
  add({
    reason: won ? 'Won a game' : 'Finished a game',
    shells: (vsAi ? rules.aiFinish : rules.finish) + win,
    ...(vsAi ? {} : { xp: rules.xp }),
    key: `${base}:finish:${member}`,
  });
  if (game.coop && outcome === 'win' && !vsAi) {
    add({ reason: 'Did it together', pearls: rules.coopWinPearls, key: `${base}:coop` });
  }
  return grants;
}

export interface ActivityPost {
  feature: string;
  /** A predicate that follows the poster's name: "won Four in a Row against Sam". */
  text: string;
  icon: string;
  together: boolean;
  /** Shared by both phones, so a match is posted once. */
  key: string;
}

/**
 * The single activity-feed item of a finished match, written from the point of view of the seat whose phone
 * posts it (null: not worth telling — losses to the AI, easy AI wins, called-off matches).
 */
export function activityPost<S, M, C>(
  game: Game<S, M, C>,
  matchId: string,
  match: MatchDoc<S, M, C>,
  seat: Seat | null,
  opponentName: string,
): ActivityPost | null {
  const post = kitPost(game, matchId, match, seat, opponentName);
  if (!post || seat === null || !game.feedText || match.result?.reason === 'resign') return post;
  try {
    return { ...post, text: game.feedText(match, seat, opponentName).trim() || post.text };
  } catch (err) {
    console.warn(`[match] feedText of ${game.id} failed`, err);
    return post;
  }
}

function kitPost<S, M, C>(
  game: Game<S, M, C>,
  matchId: string,
  match: MatchDoc<S, M, C>,
  seat: Seat | null,
  opponentName: string,
): ActivityPost | null {
  const outcome = match.status === 'finished' ? outcomeFor(match.result, seat) : null;
  if (!outcome || seat === null || !game.feed || match.moveCount < game.minMoves) return null;
  const base = { feature: game.feature, icon: game.icon, key: `${game.id}:match:${matchId}:result` };
  const resigned = match.result?.reason === 'resign';
  if (hasAi(match.players)) {
    if (outcome !== 'win' || match.aiLevel !== 'hard') return null;
    return { ...base, text: `beat the otter at ${game.name} on hard`, together: false };
  }
  if (game.coop) {
    if (outcome !== 'win') return null;
    return { ...base, text: `finished ${game.name} together with ${opponentName}`, together: true };
  }
  if (outcome === 'draw') return { ...base, text: `tied a game of ${game.name} with ${opponentName}`, together: true };
  if (outcome === 'win') {
    const how = resigned ? ` — ${opponentName} waved the white flag` : '';
    return { ...base, text: `won ${game.name} against ${opponentName}${how}`, together: false };
  }
  const text = resigned
    ? `bowed out of ${game.name} — this one goes to ${opponentName}`
    : `played ${game.name} — ${opponentName} took this one`;
  return { ...base, text, together: false };
}

// ---- views, ordering, housekeeping -------------------------------------------------------------------------

export interface MatchView<S = unknown, M = unknown, C = unknown> {
  id: string;
  /** Server revision of the document (the compare-and-set token). */
  rev: number;
  /** The document has local writes the server has not confirmed. */
  pending: boolean;
  data: MatchDoc<S, M, C>;
  /** My seat, or null when I am watching my partner's game against the AI. */
  mySeat: Seat | null;
  /** The match is active and my seat may move. */
  myTurn: boolean;
  /** The result from my seat; null while running, abandoned or when I am not a player. */
  outcome: Outcome | null;
  /** The other player's id from my seat ('ai' or a member id). */
  opponentId: string;
}

export function toView<S, M, C>(
  doc: { id: string; rev: number; pending?: boolean; data: MatchDoc<S, M, C> },
  meId: string,
): MatchView<S, M, C> {
  const data = doc.data;
  const mySeat = seatOf(data.players, meId);
  return {
    id: doc.id,
    rev: doc.rev,
    pending: Boolean(doc.pending),
    data,
    mySeat,
    myTurn: data.status === 'active' && mayMove(data.turn, mySeat),
    outcome: data.status === 'finished' ? outcomeFor(data.result, mySeat) : null,
    opponentId: mySeat === null ? data.players[1] : data.players[otherSeat(mySeat)],
  };
}

/** In a simultaneous turn my turn is over once my half is locked in: `sealed` holds the ids of the sealed moves. */
export function lockedIn<V extends MatchView>(view: V, sealed: ReadonlySet<string>): V {
  if (!view.myTurn || view.data.turn !== 'both' || view.mySeat === null) return view;
  return sealed.has(sealedId(view.id, view.data.moveCount, view.mySeat)) ? { ...view, myTurn: false } : view;
}

/** Active matches between partners that are in a simultaneous turn (the ones that have sealed moves). */
export function isSealedTurn(match: MatchDoc): boolean {
  return match.status === 'active' && match.turn === 'both' && !hasAi(match.players);
}

/** A document that looks like a match of this game (guards against half-written or foreign data). */
export function isMatchDoc(data: unknown, gameId?: string): data is MatchDoc {
  if (!data || typeof data !== 'object') return false;
  const d = data as Partial<MatchDoc>;
  return (
    d.v === 1 &&
    Array.isArray(d.players) &&
    d.players.length === 2 &&
    typeof d.moveCount === 'number' &&
    typeof d.seed === 'string' &&
    (d.status === 'active' || d.status === 'finished' || d.status === 'abandoned') &&
    (gameId === undefined || d.game === gameId)
  );
}

/** Active matches: my turn first, then the most recently touched. */
export function sortActive<V extends MatchView>(views: V[]): V[] {
  return views
    .filter((v) => v.data.status === 'active')
    .sort((a, b) => Number(b.myTurn) - Number(a.myTurn) || b.data.updatedAt - a.data.updatedAt || (a.id < b.id ? 1 : -1));
}

/** Finished matches (not the called-off ones), most recent first. */
export function sortFinished<V extends MatchView>(views: V[], limit = 20): V[] {
  return views
    .filter((v) => v.data.status === 'finished')
    .sort((a, b) => (b.data.finishedAt ?? b.data.updatedAt) - (a.data.finishedAt ?? a.data.updatedAt) || (a.id < b.id ? 1 : -1))
    .slice(0, limit);
}

const DAY = 24 * 60 * 60 * 1000;

/** An active match nobody has touched for `game.staleDays` days. */
export function isStale<S, M, C>(game: Game<S, M, C>, match: MatchDoc<S, M, C>, now: number): boolean {
  return match.status === 'active' && now - match.updatedAt > game.staleDays * DAY;
}

/**
 * Housekeeping plan for a match collection: which active matches to put away as abandoned, and which old
 * finished / abandoned documents to delete. Keeps the newest `game.keepFinished` finished matches; called-off
 * matches go after a week.
 */
export function cleanupPlan<S, M, C>(
  game: Game<S, M, C>,
  docs: { id: string; data: MatchDoc<S, M, C> }[],
  now: number,
  keepFinished = game.keepFinished,
): { abandon: string[]; remove: string[] } {
  const abandon = docs.filter((d) => isStale(game, d.data, now)).map((d) => d.id);
  const finished = docs
    .filter((d) => d.data.status === 'finished')
    .sort((a, b) => (b.data.finishedAt ?? b.data.updatedAt) - (a.data.finishedAt ?? a.data.updatedAt));
  const remove = finished.slice(keepFinished).map((d) => d.id);
  for (const d of docs) {
    if (d.data.status === 'abandoned' && now - (d.data.finishedAt ?? d.data.updatedAt) > 7 * DAY) remove.push(d.id);
  }
  return { abandon, remove };
}

// ---- ids and derived values --------------------------------------------------------------------------------

/**
 * The rematch of a match: a deterministic id and seed (both phones compute the same ones, so tapping "Rematch"
 * on both lands in one match) and swapped seats, so the other player starts.
 */
export function rematchSpec(matchId: string, match: Pick<MatchDoc, 'players' | 'seed' | 'seriesId' | 'seriesGame'>): {
  id: string;
  seed: string;
  players: Players;
  seriesId: string;
  seriesGame: number;
} {
  const seriesId = match.seriesId || matchId;
  const seriesGame = (match.seriesGame || 1) + 1;
  return {
    id: fitId(`${seriesId}-r${seriesGame}`),
    seed: hashString(`${match.seed}/rematch/${seriesGame}`),
    players: [match.players[1], match.players[0]],
    seriesId,
    seriesGame,
  };
}

/** Document ids may be at most 80 characters of [A-Za-z0-9._-]. */
export function fitId(id: string): string {
  const clean = id.replace(/[^A-Za-z0-9._-]/g, '_');
  return clean.length <= 80 ? clean : `${clean.slice(0, 64)}.${hashString(clean)}`;
}

/** Seal key of a simultaneous step: both seats' sealed documents share it. */
export function sealKey(matchId: string, moveCount: number): string {
  return fitId(`${matchId}.${moveCount}`);
}

/** Id of one seat's sealed move document in `<game.id>.match-sealed`. */
export function sealedId(matchId: string, moveCount: number, seat: Seat): string {
  return fitId(`${matchId}.${moveCount}.s${seat}`);
}

/** Id of a member's "I have recorded this result" marker in `<game.id>.match-marks`. */
export function markId(matchId: string, memberId: string): string {
  return fitId(`${matchId}.${memberId}`);
}

export function matchPath(matchId: string): string {
  return `/m/${matchId}`;
}

/** Throttle and collapse key of the nudge for a match. */
export function nudgeKey(matchId: string): string {
  return `nudge:${matchId}`;
}

/** Key of the "this game is over" inbox item of a match. */
export function overKey(matchId: string): string {
  return `over:${matchId}`;
}

/** Notification key shared by the kit and the inbox: one "your turn" item per match. */
export function turnKey(matchId: string): string {
  return `turn:${matchId}`;
}
