// The match engine: every write the kit makes, behind an injectable set of dependencies so the whole flow
// (compare-and-set moves, conflicts, the AI seat, sealed simultaneous turns, finishing, rematch, cleanup) is
// unit-tested with an in-memory database in engine.test.ts. runtime.ts binds it to the real SDK and services.
import { AI_PLAYER, isIllegalMove, type AiLevel, type AnyGame, type Game, type MatchDoc, type NoticeContext, type NoticeText, type Seat } from './game';
import {
  abandonMatch,
  activityPost,
  aiSeat,
  applyBoth,
  applyMove,
  arrangePlayers,
  checkSealedMove,
  cleanupPlan,
  clone,
  createMatch,
  isMatchDoc,
  markId,
  matchPath,
  mayMove,
  otherSeat,
  outcomeFor,
  overKey,
  rematchSpec,
  resignMatch,
  rewardGrants,
  sealKey,
  sealedId,
  seatOf,
  statsEntry,
  turnKey,
  type FirstPlayer,
  type RewardGrant,
  type StatsEntry,
} from './logic';
import { createRng, hashString, matchRng } from './rng';

// ---- dependencies ------------------------------------------------------------------------------------------

export interface DbDocLike<T = unknown> {
  id: string;
  data: T;
  rev: number;
  pending?: boolean;
  locked?: boolean;
}
/** The part of `db` from '@/core/sdk' the engine uses. */
export interface MatchDb {
  get(coll: string, id: string): DbDocLike | undefined;
  list(coll: string): DbDocLike[];
  load(coll: string): Promise<void>;
  /** Ask the server now; false when it could not be asked. */
  refresh(coll: string): Promise<boolean>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  set(coll: string, id: string, data: any, opts?: { ifRev?: number; sealed?: string }): Promise<DbDocLike>;
  del(coll: string, id: string, opts?: { ifRev?: number }): Promise<void>;
}
export interface TurnNotice {
  feature: string;
  title: string;
  body?: string;
  link?: string;
  kind?: 'turn' | 'nudge' | 'gift' | 'info';
  key?: string;
}
export interface EngineDeps {
  db: MatchDb;
  now(): number;
  newId(): string;
  isConflict(err: unknown): boolean;
  isOffline(err: unknown): boolean;
  notify: { partner(n: TurnNotice): unknown; clear(key: string): unknown; me?(n: TurnNotice): unknown };
  /** Display name of a member, for an item about the partner that this phone puts in its own inbox. */
  nameOf?(memberId: string): string | undefined;
  stats: { record(feature: string, entry: StatsEntry & { key?: string }): unknown };
  rewards: { grant(g: RewardGrant): unknown };
  activity: {
    post(p: { feature: string; text: string; icon?: string; link?: string; together?: boolean; key?: string }): unknown;
  };
  /** Absolute in-app link of a feature screen (from '@/core/nav'). */
  link(feature: string, sub: string): string;
}

/** A player as the engine needs them. */
export interface Who {
  id: string;
  name: string;
}

export type FailReason =
  | 'missing'
  | 'not-player'
  | 'finished'
  | 'not-your-turn'
  | 'illegal'
  | 'conflict'
  | 'offline'
  | 'unpaired'
  | 'no-ai'
  | 'error';

export type ActionResult =
  | {
      ok: true;
      /** The match the action ended on (for create / rematch: the new match). */
      id: string;
      match: MatchDoc;
      /** A sealed move was stored and the other seat has not moved yet. */
      waiting?: boolean;
    }
  | { ok: false; reason: FailReason; message: string };

export interface CreateOptions<C = unknown> {
  vs: 'partner' | 'ai';
  aiLevel?: AiLevel;
  config?: C;
  /** Who sits in seat 0 (moves first in most games). Default 'me'. */
  first?: FirstPlayer;
}

export interface SettleResult {
  status: 'settled' | 'already' | 'offline' | 'skipped';
  /** What this phone granted, as far as the rewards service reported it. */
  granted: { shells: number; pearls: number; xp: number };
}

export const MESSAGES: Record<FailReason, string> = {
  missing: 'This game has drifted away — it is no longer here.',
  'not-player': 'You are watching this one from the shore.',
  finished: 'This game is already over.',
  'not-your-turn': 'Hold on — it is not your turn yet.',
  illegal: 'That move is not allowed.',
  conflict: 'The board changed while you were moving — here is the latest. Have another look.',
  offline: 'You are offline. Moves need a connection — try again when you are back.',
  unpaired: 'Your partner has not joined the Raft yet — play the otter in the meantime.',
  'no-ai': 'This game has no otter opponent.',
  error: 'Something went sideways. Give it another go.',
};

function fail(reason: FailReason, message?: string): ActionResult {
  return { ok: false, reason, message: message || MESSAGES[reason] };
}

export function sealedCollection(game: AnyGame): string {
  return `${game.id}.match-sealed`;
}
export function marksCollection(game: AnyGame): string {
  return `${game.id}.match-marks`;
}

export interface SealedMove<M = unknown> {
  match: string;
  n: number;
  seat: Seat;
  move: M;
}

/** One member's "I have recorded this result" marker in `<game.id>.match-marks`. */
export interface ResultMark {
  match: string;
  member: string;
  at: number;
  /** false while (or if a phone died before) the stats, rewards and feed item are written. */
  done: boolean;
}

const MARK_RETRY = 2 * 60 * 1000;

/** How long after its end a match is still recorded for a partner who was away. */
export const SETTLE_WINDOW = 60 * 24 * 60 * 60 * 1000;

/** The result still has to be recorded: a marker that was claimed but not completed within two minutes. */
export function markIsOpen(mark: ResultMark | null | undefined, now: number): boolean {
  return !mark || (mark.done === false && now - mark.at > MARK_RETRY);
}

export type Engine = ReturnType<typeof createEngine>;

/** How often, and for how long at most, to look whether an unconfirmed write has been answered. */
const SETTLE_POLL_MS = 40;
const SETTLE_LIMIT_MS = 15_000;

export function createEngine(deps: EngineDeps) {
  const { db } = deps;
  const settling = new Map<string, { run: Promise<SettleResult>; listeners: Set<(granted: SettleResult['granted']) => void> }>();
  const aiBusy = new Set<string>();

  /**
   * A match as the server has it. A move is drawn before the server has answered, but it still carries the old
   * revision then: building on it (the otter's reply, the payout for a win) would be refused or, worse, count
   * something that never happened. So wait for the answer; the SDK settles every compare-and-set within 10 s.
   */
  async function read<S, M, C>(game: Game<S, M, C>, id: string): Promise<DbDocLike<MatchDoc<S, M, C>> | undefined> {
    let doc = db.get(game.collection, id);
    if (!doc) {
      await db.load(game.collection).catch(() => undefined);
      doc = db.get(game.collection, id);
    }
    for (let waited = 0; doc?.pending; waited += SETTLE_POLL_MS) {
      if (waited > SETTLE_LIMIT_MS) return undefined;
      await new Promise((resolve) => setTimeout(resolve, SETTLE_POLL_MS));
      doc = db.get(game.collection, id);
    }
    return doc && isMatchDoc(doc.data, game.id) ? (doc as DbDocLike<MatchDoc<S, M, C>>) : undefined;
  }

  /** Pull the newest version of a collection after a conflict. */
  async function refresh(coll: string): Promise<void> {
    await db.load(coll).catch(() => undefined);
  }

  /** Why `read` came back empty: the server has not answered yet, or there is no such match. */
  function unreadable(game: AnyGame, id: string): ActionResult {
    return fail(db.get(game.collection, id)?.pending ? 'offline' : 'missing');
  }

  function matchLink(game: AnyGame, id: string): string {
    return deps.link(game.feature, `${game.basePath}${matchPath(id)}`);
  }

  function quietly(fn: () => unknown): void {
    try {
      const out = fn();
      if (out && typeof (out as Promise<unknown>).then === 'function') {
        (out as Promise<unknown>).then(undefined, (err) => console.warn('[match] side effect failed', err));
      }
    } catch (err) {
      console.warn('[match] side effect failed', err);
    }
  }

  /**
   * Notifications that follow a successful write of `next` by `me`. `notify.clear` removes a key from both
   * inboxes, so the old turn item is cleared first and the partner's new one is sent after it.
   */
  function announce(game: AnyGame, id: string, next: MatchDoc, me: Who): void {
    const mySeat = seatOf(next.players, me.id);
    if (mySeat === null) return;
    const partnerSeat = next.players[otherSeat(mySeat)] === AI_PLAYER ? null : otherSeat(mySeat);
    const link = matchLink(game, id);
    const key = turnKey(id);
    quietly(async () => {
      if (next.status === 'active') {
        const theirTurn = partnerSeat !== null && mayMove(next.turn, partnerSeat);
        if (theirTurn || !mayMove(next.turn, mySeat)) await deps.notify.clear(key);
        if (!theirTurn) return;
        const detail = safeSummary(game, next);
        const body =
          next.moveCount === 0 ? `${me.name} set up a new game.` : detail ? `${me.name} moved · ${detail}` : `${me.name} made a move.`;
        const words = worded(game, id, next, me, partnerSeat, next.moveCount === 0 ? 'start' : 'turn', { title: `Your turn in ${game.name}`, body, link });
        if (words) await deps.notify.partner({ feature: game.feature, ...words, kind: 'turn', key });
        return;
      }
      await deps.notify.clear(key);
      if (partnerSeat === null) return;
      const words = overWords(game, id, next, me, partnerSeat);
      if (words) await deps.notify.partner({ feature: game.feature, ...words, kind: 'info', key: overKey(id) });
    });
  }

  /** The item that says how a match ended, written for the member in `toSeat`; `from` is the other one. */
  function overWords(game: AnyGame, id: string, next: MatchDoc, from: Who, toSeat: Seat): (NoticeText & { link: string }) | null {
    let title: string;
    let body = 'Fancy a rematch?';
    if (next.status === 'abandoned') {
      title = `${from.name} called off ${game.name}`;
      body = 'No harm done — start a fresh one whenever you like.';
    } else {
      const theirs = outcomeFor(next.result, toSeat);
      const resigned = next.result?.reason === 'resign';
      if (game.coop) title = theirs === 'win' ? `You two finished ${game.name}!` : `${game.name} got away this time`;
      else if (theirs === 'draw') title = `${game.name} ended in a tie`;
      else if (theirs === 'win') title = resigned ? `${from.name} bowed out — ${game.name} is yours` : `You won ${game.name}!`;
      else title = `${from.name} won ${game.name}`;
    }
    return worded(game, id, next, from, toSeat, 'over', { title, body, link: matchLink(game, id) });
  }

  /** An inbox item in the game's own words when it has any; null: the game wants none. */
  function worded(
    game: AnyGame,
    id: string,
    match: MatchDoc,
    me: Who,
    toSeat: Seat,
    event: NoticeContext<unknown, unknown>['event'],
    standard: NoticeText & { link: string },
  ): (NoticeText & { link: string }) | null {
    if (!game.notice) return standard;
    try {
      const own = game.notice({
        event,
        matchId: id,
        from: { id: me.id, name: me.name },
        toSeat,
        state: clone(match.state),
        config: clone(match.config),
        status: match.status,
        result: clone(match.result),
        standard: { ...standard },
      });
      return own ? { title: own.title, body: own.body, link: own.link ?? standard.link } : null;
    } catch (err) {
      console.error(`[match] ${game.id}: notice() threw`, err);
      return standard;
    }
  }

  function safeSummary(game: AnyGame, match: MatchDoc): string {
    try {
      return game.summary ? String(game.summary(match.state) ?? '') : '';
    } catch {
      return '';
    }
  }

  /** Compare-and-set write of the next match document, then the notifications. */
  async function commit(game: AnyGame, id: string, rev: number, next: MatchDoc, me: Who): Promise<ActionResult> {
    try {
      await db.set(game.collection, id, next, { ifRev: rev });
    } catch (err) {
      if (deps.isConflict(err)) {
        await refresh(game.collection);
        return fail('conflict');
      }
      if (deps.isOffline(err)) return fail('offline');
      console.error('[match] write failed', err);
      return fail('error');
    }
    announce(game, id, next, me);
    return { ok: true, id, match: next };
  }

  /** The AI's move for the current state, checked against the rules (falls back to a random legal move). */
  function computeAi<S, M, C>(game: Game<S, M, C>, match: MatchDoc<S, M, C>, seat: Seat): M {
    if (!game.ai) throw new Error(`${game.id}: this game has no ai()`);
    const rng = matchRng(match.seed, match.moveCount).fork(`ai${seat}`);
    const level = match.aiLevel ?? 'medium';
    const legal = (move: M): boolean => {
      try {
        if (match.turn === 'both') checkSealedMove(game, match, move, seat, match.updatedAt);
        else applyMove(game, match, move, seat, { now: match.updatedAt, by: AI_PLAYER });
        return true;
      } catch (err) {
        if (isIllegalMove(err)) return false;
        throw err;
      }
    };
    let move: M | undefined;
    try {
      move = game.ai(clone(match.state), seat, level, rng);
    } catch (err) {
      console.error(`[match] ${game.id}: ai() threw`, err);
    }
    if (move !== undefined && legal(move)) return move;
    const options = game.moves ? game.moves(clone(match.state), seat).filter(legal) : [];
    if (options.length === 0) throw new Error(`${game.id}: ai() gave an illegal move and no legal move is known`);
    console.warn(`[match] ${game.id}: ai() gave an illegal move — playing a random legal one instead`);
    return rng.pick(options);
  }

  // ---- public operations -----------------------------------------------------------------------------------

  /** Start a match. Needs the server (the match is created with create-if-absent). */
  async function create<S, M, C>(game: Game<S, M, C>, me: Who, partner: Who | null, opts: CreateOptions<C>): Promise<ActionResult> {
    if (opts.vs === 'partner' && !partner) return fail('unpaired');
    if (opts.vs === 'ai' && !game.ai) return fail('no-ai');
    const id = deps.newId();
    const seed = hashString(`${id}/${deps.now()}/${deps.newId()}`);
    const other = opts.vs === 'ai' ? AI_PLAYER : (partner as Who).id;
    const players = arrangePlayers(me.id, other, opts.first ?? 'me', createRng(`${seed}/seats`));
    let match: MatchDoc<S, M, C>;
    try {
      match = createMatch(game, {
        players,
        config: (opts.config ?? game.defaultConfig ?? {}) as C,
        seed,
        now: deps.now(),
        by: me.id,
        aiLevel: opts.vs === 'ai' ? (opts.aiLevel ?? game.aiLevels[Math.min(1, game.aiLevels.length - 1)] ?? 'medium') : null,
        seriesId: id,
      });
    } catch (err) {
      console.error('[match] setup failed', err);
      return fail('error');
    }
    try {
      await db.set(game.collection, id, match, { ifRev: 0 });
    } catch (err) {
      if (deps.isOffline(err)) return fail('offline', 'You are offline. Starting a game needs a connection — try again when you are back.');
      console.error('[match] create failed', err);
      return fail('error');
    }
    announce(game, id, match as MatchDoc, me);
    return { ok: true, id, match: match as MatchDoc };
  }

  /** Play a move for `me`. Validates locally, then writes with compare-and-set. Never throws for expected problems. */
  async function play<S, M, C>(game: Game<S, M, C>, id: string, me: Who, move: M): Promise<ActionResult> {
    const doc = await read(game, id);
    if (!doc) return unreadable(game, id);
    const match = doc.data;
    const seat = seatOf(match.players, me.id);
    if (seat === null) return fail('not-player');
    if (match.status !== 'active') return fail('finished');
    if (!mayMove(match.turn, seat)) return fail('not-your-turn');
    try {
      if (match.turn === 'both') return await playSealed(game, id, doc, me, seat, move);
      const next = applyMove(game, match, move, seat, { now: deps.now(), by: me.id });
      return await commit(game, id, doc.rev, next as MatchDoc, me);
    } catch (err) {
      if (isIllegalMove(err)) return fail('illegal', err.message);
      console.error(`[match] ${game.id}: move failed`, err);
      return fail('error');
    }
  }

  async function playSealed<S, M, C>(
    game: Game<S, M, C>,
    id: string,
    doc: DbDocLike<MatchDoc<S, M, C>>,
    me: Who,
    seat: Seat,
    move: M,
  ): Promise<ActionResult> {
    const match = doc.data;
    checkSealedMove(game, match, move, seat, deps.now());
    const ai = aiSeat(match.players);
    if (ai !== null) {
      // The AI chooses from the same pre-move state, without looking at the human's choice.
      const aiMove = computeAi(game, match, ai);
      const moves: [M, M] = seat === 0 ? [move, aiMove] : [aiMove, move];
      const next = applyBoth(game, match, moves, { now: deps.now(), by: me.id });
      return commit(game, id, doc.rev, next as MatchDoc, me);
    }
    const coll = sealedCollection(game);
    await db.load(coll).catch(() => undefined);
    const mine = sealedId(id, match.moveCount, seat);
    if (db.get(coll, mine)) return fail('not-your-turn', 'Your move is already locked in.');
    const theirs = db.get(coll, sealedId(id, match.moveCount, otherSeat(seat)));
    const payload: SealedMove<M> = { match: id, n: match.moveCount, seat, move: clone(move) };
    try {
      await db.set(coll, mine, payload, { sealed: sealKey(id, match.moveCount) });
    } catch (err) {
      if (deps.isOffline(err)) return fail('offline');
      console.error('[match] sealed write failed', err);
      return fail('error');
    }
    quietly(async () => {
      await deps.notify.clear(turnKey(id));
      if (theirs) return;
      const words = worded(game, id, match as MatchDoc, me, otherSeat(seat), 'half', {
        title: `Your turn in ${game.name}`,
        body: `${me.name} has locked in a move — your turn to choose.`,
        link: matchLink(game, id),
      });
      if (words) await deps.notify.partner({ feature: game.feature, ...words, kind: 'turn', key: turnKey(id) });
    });
    const resolved = await resolveSealed(game, id, me);
    if (resolved.ok && resolved.match.moveCount > match.moveCount) return resolved;
    return { ok: true, id, match: match as MatchDoc, waiting: true };
  }

  /**
   * Finish a simultaneous step once both sealed moves are revealed: apply seat 0's, then seat 1's, with
   * compare-and-set (so two phones doing this at once produce one step). Safe to call at any time.
   *
   * `away`: this phone does it in the background, from the lobby. When that ends the match, nobody else would tell me:
   * `announce` writes to the partner only. So the same item goes into my own inbox.
   */
  async function resolveSealed<S, M, C>(game: Game<S, M, C>, id: string, me: Who, opts: { away?: boolean } = {}): Promise<ActionResult> {
    const doc = await read(game, id);
    if (!doc) return unreadable(game, id);
    const match = doc.data;
    if (match.status !== 'active' || match.turn !== 'both') return { ok: true, id, match: match as MatchDoc };
    if (seatOf(match.players, me.id) === null) return fail('not-player');
    const coll = sealedCollection(game);
    const ids: [string, string] = [sealedId(id, match.moveCount, 0), sealedId(id, match.moveCount, 1)];
    const sealed = ids.map((sid) => db.get(coll, sid) as DbDocLike<SealedMove<M> | null> | undefined);
    const [s0, s1] = sealed;
    if (!s0 || !s1 || s0.locked || s1.locked || !s0.data || !s1.data) {
      return { ok: true, id, match: match as MatchDoc, waiting: true };
    }
    let next: MatchDoc<S, M, C>;
    try {
      next = applyBoth(game, match, [s0.data.move, s1.data.move], { now: deps.now(), by: me.id });
    } catch (err) {
      // The two halves do not fit together: clear the step so both seats choose again.
      console.error(`[match] ${game.id}: sealed moves could not be applied`, err);
      for (const sid of ids) await db.del(coll, sid).catch(() => undefined);
      return fail('illegal', 'Those two moves did not fit together — please both choose again.');
    }
    const done = await commit(game, id, doc.rev, next as MatchDoc, me);
    if (done.ok) {
      for (const sid of ids) void db.del(coll, sid).catch(() => undefined);
      if (opts.away) tellMyself(game, id, next as MatchDoc, me);
    } else if (done.reason === 'conflict') {
      const latest = await read(game, id);
      if (latest) return { ok: true, id, match: latest.data as MatchDoc };
    }
    return done;
  }

  function tellMyself(game: AnyGame, id: string, next: MatchDoc, me: Who): void {
    const seat = seatOf(next.players, me.id);
    if (next.status === 'active' || seat === null || !deps.notify.me) return;
    const partner = next.players[otherSeat(seat)];
    const words = overWords(game, id, next, { id: partner, name: deps.nameOf?.(partner) ?? 'Your partner' }, seat);
    if (words) quietly(() => deps.notify.me?.({ feature: game.feature, ...words, kind: 'info', key: overKey(id) }));
  }

  /** My sealed move for the current simultaneous step, if I have locked one in. */
  function mySealedMove<M>(game: AnyGame, id: string, match: MatchDoc, seat: Seat | null): M | undefined {
    if (seat === null || match.turn !== 'both') return undefined;
    const doc = db.get(sealedCollection(game), sealedId(id, match.moveCount, seat)) as DbDocLike<SealedMove<M> | null> | undefined;
    return doc?.data ? doc.data.move : undefined;
  }

  /**
   * Let the AI seat move if it is its turn. Only a human player of the match drives it; compare-and-set makes
   * sure the AI never moves twice when the match is open on two devices. Quiet no-op otherwise.
   */
  async function aiTurn<S, M, C>(game: Game<S, M, C>, id: string, me: Who): Promise<ActionResult> {
    const key = `${game.collection}/${id}`;
    if (aiBusy.has(key)) return fail('conflict');
    aiBusy.add(key);
    try {
      const doc = await read(game, id);
      if (!doc) return unreadable(game, id);
      const match = doc.data;
      const seat = aiSeat(match.players);
      if (match.status !== 'active' || seat === null || match.turn !== seat) return { ok: true, id, match: match as MatchDoc };
      if (seatOf(match.players, me.id) === null) return fail('not-player');
      let next: MatchDoc<S, M, C>;
      try {
        next = applyMove(game, match, computeAi(game, match, seat), seat, { now: deps.now(), by: me.id });
      } catch (err) {
        console.error(`[match] ${game.id}: the AI could not move`, err);
        return fail('error', 'The otter got stuck on its move. You can resign this game and start a new one.');
      }
      const done = await commit(game, id, doc.rev, next as MatchDoc, me);
      // A conflict here means another device already moved for the AI: nothing to tell the player.
      if (!done.ok && done.reason === 'conflict') {
        const latest = await read(game, id);
        if (latest) return { ok: true, id, match: latest.data as MatchDoc };
      }
      return done;
    } finally {
      aiBusy.delete(key);
    }
  }

  /** Give up (or call the match off when it has barely started). Retries over a concurrent move. */
  async function resign<S, M, C>(game: Game<S, M, C>, id: string, me: Who): Promise<ActionResult> {
    return close(game, id, me, (match, seat) => resignMatch(game, match, seat, deps.now()));
  }

  async function close<S, M, C>(
    game: Game<S, M, C>,
    id: string,
    me: Who,
    end: (match: MatchDoc<S, M, C>, seat: Seat) => MatchDoc<S, M, C>,
  ): Promise<ActionResult> {
    for (let attempt = 0; attempt < 3; attempt++) {
      const doc = await read(game, id);
      if (!doc) return unreadable(game, id);
      const match = doc.data;
      const seat = seatOf(match.players, me.id);
      if (seat === null) return fail('not-player');
      if (match.status !== 'active') return fail('finished');
      const done = await commit(game, id, doc.rev, end(match, seat) as MatchDoc, me);
      if (done.ok || done.reason !== 'conflict') return done;
    }
    return fail('conflict');
  }

  /**
   * Start (or join) the rematch of a finished match. The new match has a deterministic id, so both phones
   * tapping "Rematch" end up in the same one; seats are swapped, so the other player starts.
   */
  async function rematch<S, M, C>(game: Game<S, M, C>, id: string, me: Who): Promise<ActionResult> {
    let doc = await read(game, id);
    if (!doc) return unreadable(game, id);
    if (seatOf(doc.data.players, me.id) === null) return fail('not-player');
    if (doc.data.status === 'active') return fail('error', 'Finish this game first — then a rematch is one tap away.');
    // Asked from an older game: follow the series to its running game, or start the one after its last.
    let spec = rematchSpec(id, doc.data);
    for (let later = await read(game, spec.id); later; later = await read(game, spec.id)) {
      if (later.data.status === 'active') return { ok: true, id: spec.id, match: later.data as MatchDoc };
      doc = later;
      spec = rematchSpec(later.id, later.data);
    }
    const last = doc;
    const match = last.data;
    let next: MatchDoc<S, M, C>;
    try {
      next = createMatch(game, {
        players: spec.players,
        config: match.config,
        seed: spec.seed,
        now: deps.now(),
        by: me.id,
        aiLevel: match.aiLevel,
        seriesId: spec.seriesId,
        seriesGame: spec.seriesGame,
      });
    } catch (err) {
      console.error('[match] rematch setup failed', err);
      return fail('error');
    }
    try {
      await db.set(game.collection, spec.id, next, { ifRev: 0 });
    } catch (err) {
      if (deps.isConflict(err)) {
        // The other phone created it a moment ago: join that one.
        await refresh(game.collection);
        const theirs = await read(game, spec.id);
        return theirs ? { ok: true, id: spec.id, match: theirs.data as MatchDoc } : fail('conflict');
      }
      if (deps.isOffline(err)) return fail('offline', 'You are offline. A rematch needs a connection — try again when you are back.');
      console.error('[match] rematch failed', err);
      return fail('error');
    }
    // Point the old match at its rematch (best effort — the id is derivable anyway).
    void db.set(game.collection, last.id, { ...match, rematchId: spec.id }, { ifRev: last.rev }).catch(() => undefined);
    announce(game, spec.id, next as MatchDoc, me);
    return { ok: true, id: spec.id, match: next as MatchDoc };
  }

  /** Close a running match without a winner: status 'abandoned', no stats, no rewards, no feed item. */
  async function callOff<S, M, C>(game: Game<S, M, C>, id: string, me: Who): Promise<ActionResult> {
    return close(game, id, me, (match) => abandonMatch(match, deps.now()));
  }

  /**
   * Record a finished match for `me`, exactly once per member however many devices or reloads see it: claim a
   * marker document with create-if-absent, then record stats, grant rewards and post the feed item (all keyed),
   * then complete the marker. A phone that died halfway leaves an incomplete marker, which a later visit picks up;
   * the keys make sure nothing counts twice. Simultaneous calls on one phone share one run and one answer.
   */
  function settle<S, M, C>(
    game: Game<S, M, C>,
    id: string,
    me: Who,
    opponentName: string,
    /** Told what was earned as soon as it is known, before the rest is finished. */
    onGranted?: (granted: SettleResult['granted']) => void,
  ): Promise<SettleResult> {
    const key = `${game.collection}/${id}/${me.id}`;
    let running = settling.get(key);
    if (!running) {
      const listeners = new Set<(granted: SettleResult['granted']) => void>();
      const run = settleOnce(game, id, me, opponentName, (g) => listeners.forEach((fn) => fn({ ...g }))).finally(() => settling.delete(key));
      running = { run, listeners };
      settling.set(key, running);
    }
    if (onGranted) running.listeners.add(onGranted);
    return running.run;
  }

  async function settleOnce<S, M, C>(
    game: Game<S, M, C>,
    id: string,
    me: Who,
    opponentName: string,
    onGranted?: (granted: SettleResult['granted']) => void,
  ): Promise<SettleResult> {
    const none = { shells: 0, pearls: 0, xp: 0 };
    const doc = await read(game, id);
    if (!doc) return { status: 'skipped', granted: none };
    const match = doc.data;
    const seat = seatOf(match.players, me.id);
    if (match.status !== 'finished' || seat === null || !match.result) return { status: 'skipped', granted: none };
    const marks = marksCollection(game);
    const mark = markId(id, me.id);
    if (!db.get(marks, mark)) await db.load(marks).catch(() => undefined);
    const known = db.get(marks, mark) as DbDocLike<ResultMark | null> | undefined;
    if (known && !markIsOpen(known.data, deps.now())) return { status: 'already', granted: none };
    const claim: ResultMark = { match: id, member: me.id, at: deps.now(), done: false };
    try {
      await db.set(marks, mark, claim, { ifRev: known?.rev ?? 0 });
    } catch (err) {
      if (deps.isConflict(err)) return { status: 'already', granted: none };
      if (!deps.isOffline(err)) console.error('[match] could not claim the result marker', err);
      return { status: 'offline', granted: none };
    }

    let complete = true;
    const attempt = async (fn: () => unknown): Promise<unknown> => {
      try {
        return await fn();
      } catch (err) {
        complete = false;
        console.warn('[match] recording a result will be retried later', err);
        return undefined;
      }
    };
    // Side by side, so the "+10" on the result banner does not wait for the statistics and the feed.
    const entry = statsEntry(game, match, seat);
    const post = activityPost(game, id, match, seat, opponentName);
    const others = Promise.all([
      entry && attempt(() => deps.stats.record(game.feature, { ...entry, key: `match:${game.id}:${id}` })),
      post && attempt(() => deps.activity.post({ ...post, link: matchLink(game, id) })),
    ]);
    const granted = { ...none };
    await Promise.all(
      rewardGrants(game, id, match, seat).map(async (grant) => {
        const paid = (await attempt(() => deps.rewards.grant(grant))) as Partial<typeof none> | undefined | null;
        if (paid && typeof paid === 'object') {
          granted.shells += Number(paid.shells) || 0;
          granted.pearls += Number(paid.pearls) || 0;
          granted.xp += Number(paid.xp) || 0;
        }
      }),
    );
    onGranted?.(granted);
    await others;
    if (complete) await db.set(marks, mark, { ...claim, done: true }).catch(() => undefined);
    return { status: 'settled', granted };
  }

  /**
   * Housekeeping for a game's collections: put stale matches away as abandoned, delete old finished matches
   * with their markers, and remove left-over sealed moves. Best effort; never throws.
   */
  async function cleanup<S, M, C>(game: Game<S, M, C>, me: Who): Promise<{ abandoned: number; removed: number }> {
    const out = { abandoned: 0, removed: 0 };
    try {
      // Only tidy up with the whole truth at hand: a half-loaded cache makes live things look orphaned.
      const [marks, sealed] = [marksCollection(game), sealedCollection(game)];
      for (const coll of [game.collection, marks, sealed]) {
        await db.load(coll);
        if (!(await db.refresh(coll))) return out;
      }
      const recorded = new Set(
        db
          .list(marks)
          .filter((m) => (m.data as ResultMark | null)?.done !== false)
          .map((m) => m.id),
      );
      const docs = db.list(game.collection).filter((d) => isMatchDoc(d.data, game.id)) as DbDocLike<MatchDoc<S, M, C>>[];
      const plan = cleanupPlan(game, docs, deps.now());
      for (const id of plan.abandon) {
        const doc = docs.find((d) => d.id === id);
        if (!doc) continue;
        try {
          await db.set(game.collection, id, abandonMatch(doc.data, deps.now()), { ifRev: doc.rev });
          out.abandoned++;
          if (seatOf(doc.data.players, me.id) !== null) quietly(() => deps.notify.clear(turnKey(id)));
        } catch {
          /* changed meanwhile or offline: the next visit tries again */
        }
      }
      const byId = new Map(docs.map((d) => [d.id, d.data]));
      for (const id of plan.remove) {
        const match = byId.get(id);
        if (match && awaitsRecording(match, id, recorded)) continue;
        await db.del(game.collection, id).catch(() => undefined);
        out.removed++;
      }
      // Looked up one by one at this very moment: a match may have been started since the list was read.
      const current = (id: string): MatchDoc | undefined => {
        const data = db.get(game.collection, id)?.data;
        return isMatchDoc(data) ? data : undefined;
      };
      for (const mark of db.list(marks)) {
        const of = (mark.data as { match?: string } | null)?.match;
        if (of && !current(of)) await db.del(marks, mark.id).catch(() => undefined);
      }
      for (const s of db.list(sealed)) {
        const data = s.data as SealedMove | null;
        if (!data) continue; // the partner's still-sealed move
        const match = current(data.match);
        if (!match || match.status !== 'active' || data.n < match.moveCount) await db.del(sealed, s.id).catch(() => undefined);
      }
    } catch (err) {
      console.warn('[match] cleanup skipped', err);
    }
    return out;
  }

  /** A finished match that a partner has yet to record (they were away when it ended): keep it until they have. */
  function awaitsRecording(match: MatchDoc, id: string, recorded: ReadonlySet<string>): boolean {
    if (match.status !== 'finished' || deps.now() - (match.finishedAt ?? match.updatedAt) > SETTLE_WINDOW) return false;
    return match.players.some((player) => player !== AI_PLAYER && !recorded.has(markId(id, player)));
  }

  /** The words of a gentle "your move" reminder, ready for `useNudge(nudgeKey(id)).send(…)` (throttled there). */
  function nudgeNotice(game: AnyGame, id: string, me: Who): { feature: string; title: string; body: string; link: string } {
    return {
      feature: game.feature,
      title: `${me.name} waves from ${game.name}`,
      body: 'Your move — whenever you are ready.',
      link: matchLink(game, id),
    };
  }

  return { create, play, resolveSealed, mySealedMove, aiTurn, resign, callOff, rematch, settle, cleanup, nudgeNotice, matchLink };
}
