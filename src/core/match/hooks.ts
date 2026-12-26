// React hooks of the match kit: useMatches (a game's lobby data) and useMatch (one match, ready to play).
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { link } from '@/core/nav';
import { db, now, useCollection, useConnection, useDoc, useMe, usePartner } from '@/core/sdk';
import type { Doc, Member, OtterLook } from '@/core/sdk';
import { lastMoveInfo, type LastMoveInfo } from './board';
import { SETTLE_WINDOW, markIsOpen, marksCollection, sealedCollection, type CreateOptions, type ResultMark, type SealedMove, type SettleResult } from './engine';
import { AI_PLAYER, type AiLevel, type Game, type MatchDoc, type MatchResult, type MatchStatus, type Seat, type Turn } from './game';
import {
  aiSeat,
  isMatchDoc,
  isSealedTurn,
  lockedIn,
  markId,
  matchPath,
  otherSeat,
  rematchSpec,
  sealedId,
  sortActive,
  sortFinished,
  toView,
  type MatchView,
  type Outcome,
} from './logic';
import { engine } from './runtime';

// ---- the otter opponent --------------------------------------------------------------------------------------

export const AI_NAMES: Record<AiLevel, string> = { easy: 'Sleepy Otter', medium: 'Clever Otter', hard: 'Wise Old Otter' };
export const AI_LEVEL_LABELS: Record<AiLevel, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const AI_LOOKS: Record<AiLevel, OtterLook> = {
  easy: { fur: '#b98a5e', belly: '#f1dcc0', eyes: 'sleepy' },
  medium: { fur: '#8a6a52', belly: '#ead7bd', eyes: 'round' },
  hard: { fur: '#6f7f8c', belly: '#e6e9ec', eyes: 'sparkle' },
};

/** The look of the built-in opponent at a level (for OtterAvatar). */
export function aiLook(level: AiLevel | null | undefined): OtterLook {
  return AI_LOOKS[level ?? 'medium'];
}

export interface MatchPlayer {
  seat: Seat;
  kind: 'me' | 'partner' | 'ai';
  /** Member id, or 'ai'. */
  id: string;
  name: string;
  /** null for the AI (and for a member who has left the Raft). */
  member: Member | null;
  look: OtterLook | null;
  /** Difficulty when this is the AI. */
  level: AiLevel | null;
}

function describePlayer(seat: Seat, id: string, me: Member, partner: Member | null, level: AiLevel | null): MatchPlayer {
  if (id === AI_PLAYER) {
    const lvl = level ?? 'medium';
    return { seat, kind: 'ai', id, name: AI_NAMES[lvl], member: null, look: aiLook(lvl), level: lvl };
  }
  if (id === me.id) return { seat, kind: 'me', id, name: me.name, member: me, look: me.otter, level: null };
  const member = partner && partner.id === id ? partner : null;
  return { seat, kind: 'partner', id, name: member?.name ?? 'Your partner', member, look: member?.otter ?? null, level: null };
}

/** Both seats of a match as people (or the otter AI), seat 0 first. */
export function matchPlayers(match: Pick<MatchDoc, 'players' | 'aiLevel'>, me: Member, partner: Member | null): [MatchPlayer, MatchPlayer] {
  return [
    describePlayer(0, match.players[0], me, partner, match.aiLevel),
    describePlayer(1, match.players[1], me, partner, match.aiLevel),
  ];
}

/** The player across the table from `mySeat` (from seat 0's side when I am only watching). */
export function opponentOf(view: Pick<MatchView, 'data' | 'mySeat'>, me: Member, partner: Member | null): MatchPlayer {
  return matchPlayers(view.data, me, partner)[view.mySeat === null ? 1 : otherSeat(view.mySeat)];
}

// ---- useMatches ----------------------------------------------------------------------------------------------

export interface UseMatches<S, M, C> {
  /** True only until the local cache has been read. */
  loading: boolean;
  /** My running matches: my turn first, then the most recently played. */
  active: MatchView<S, M, C>[];
  /** My finished matches, newest first (at most 20). */
  finished: MatchView<S, M, C>[];
  /** How many of `active` are waiting for me. */
  myTurnCount: number;
  /**
   * Start a match and resolve with its id, or with null when it could not be started (not paired, offline …) —
   * `error` then holds a friendly sentence.
   */
  create(opts: CreateOptions<C>): Promise<string | null>;
  /** True while `create` is talking to the server. */
  creating: boolean;
  error: string | null;
  clearError(): void;
  /** The other partner; null until they have joined (only matches against the AI can be started then). */
  partner: Member | null;
}

const cleanedThisSession = new Set<string>();

const noSubscribe = (): (() => void) => () => {};
const NO_DOCS: Doc<SealedMove | null>[] = [];

/** The sealed-move documents of a game — only subscribed while a simultaneous turn is on. */
function useSealedDocs(coll: string, enabled: boolean): Doc<SealedMove | null>[] {
  const subscribe = useCallback((cb: () => void) => (enabled ? db.subscribe(coll, cb) : noSubscribe()), [coll, enabled]);
  const docs = useSyncExternalStore(
    subscribe,
    () => (enabled ? db.list<SealedMove | null>(coll) : NO_DOCS),
    () => NO_DOCS,
  );
  useEffect(() => {
    if (enabled) void db.load(coll).catch(() => undefined);
  }, [coll, enabled]);
  return docs;
}

function useViews<S, M, C>(
  game: Game<S, M, C>,
  meId: string,
): { views: MatchView<S, M, C>[]; loading: boolean; sealedDocs: Doc<SealedMove | null>[] } {
  const { docs, loading } = useCollection<MatchDoc<S, M, C>>(game.collection);
  const all = useMemo(
    () => docs.filter((d) => !d.locked && isMatchDoc(d.data, game.id)).map((d) => toView(d, meId)).filter((v) => v.mySeat !== null),
    [docs, game.id, meId],
  );
  const sealedDocs = useSealedDocs(sealedCollection(game), useMemo(() => all.some((v) => isSealedTurn(v.data)), [all]));
  const views = useMemo(() => {
    if (sealedDocs.length === 0) return all;
    const ids = new Set(sealedDocs.map((d) => d.id));
    return all.map((v) => lockedIn(v, ids));
  }, [all, sealedDocs]);
  return { views, loading, sealedDocs };
}

/**
 * A game's matches for the lobby. Also does the kit's background chores while mounted: records finished matches
 * this member has not recorded yet (so a game the partner ended while I was away still counts), plays the otter's
 * move and finishes simultaneous turns in games I have left open, and tidies up stale and very old matches.
 */
export function useMatches<S, M, C>(game: Game<S, M, C>): UseMatches<S, M, C> {
  const me = useMe();
  const partner = usePartner();
  const { online } = useConnection();
  const { views, loading, sealedDocs } = useViews(game, me.id);
  const { docs: marks, loading: marksLoading } = useCollection<ResultMark>(marksCollection(game));
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const active = useMemo(() => sortActive(views), [views]);
  const finished = useMemo(() => sortFinished(views), [views]);
  const myTurnCount = useMemo(() => active.filter((v) => v.myTurn).length, [active]);

  // Record finished matches I have not recorded yet.
  const tried = useRef(new Set<string>());
  const partnerName = partner?.name ?? 'your partner';
  useEffect(() => {
    if (loading || marksLoading || !online) return;
    const marked = new Set(marks.filter((m) => !markIsOpen(m.data, now())).map((m) => m.id));
    const cutoff = now() - SETTLE_WINDOW;
    const due = views.filter(
      (v) => v.data.status === 'finished' && (v.data.finishedAt ?? 0) > cutoff && !marked.has(markId(v.id, me.id)) && !tried.current.has(v.id),
    );
    if (due.length === 0) return;
    let alive = true;
    void (async () => {
      for (const v of due) {
        if (!alive) return;
        tried.current.add(v.id);
        const other = v.opponentId === AI_PLAYER ? 'the otter' : partnerName;
        const res = await engine.settle(game, v.id, { id: me.id, name: me.name }, other);
        if (res.status === 'offline') tried.current.delete(v.id);
      }
    })();
    return () => {
      alive = false;
    };
  }, [views, marks, loading, marksLoading, online, game, me.id, me.name, partnerName]);

  // Games I left before the otter had answered, or before both halves of a simultaneous turn were put together.
  const nudged = useRef(new Set<string>());
  useEffect(() => {
    if (loading || !online) return;
    const open = new Set(sealedDocs.filter((d) => !d.locked && d.data).map((d) => d.id));
    const due = views.filter((v) => {
      const { status, turn, players, moveCount } = v.data;
      if (status !== 'active' || v.pending || nudged.current.has(`${v.id}/${v.rev}/${moveCount}`)) return false;
      if (turn === 'both') return open.has(sealedId(v.id, moveCount, 0)) && open.has(sealedId(v.id, moveCount, 1));
      return turn !== null && turn === aiSeat(players);
    });
    if (due.length === 0) return;
    const timer = setTimeout(async () => {
      for (const v of due) {
        const step = `${v.id}/${v.rev}/${v.data.moveCount}`;
        if (nudged.current.has(step)) continue;
        nudged.current.add(step);
        const who = { id: me.id, name: me.name };
        const res = await (v.data.turn === 'both' ? engine.resolveSealed(game, v.id, who, { away: true }) : engine.aiTurn(game, v.id, who));
        if (!res.ok && res.reason === 'offline') nudged.current.delete(step);
      }
    }, 900);
    return () => clearTimeout(timer);
  }, [views, sealedDocs, loading, online, game, me.id, me.name]);

  // Housekeeping, once per app session and game.
  useEffect(() => {
    if (loading || !online || cleanedThisSession.has(game.collection)) return;
    cleanedThisSession.add(game.collection);
    const timer = setTimeout(() => void engine.cleanup(game, { id: me.id, name: me.name }), 2500);
    return () => clearTimeout(timer);
  }, [loading, online, game, me.id, me.name]);

  const create = useCallback(
    async (opts: CreateOptions<C>): Promise<string | null> => {
      setCreating(true);
      setError(null);
      try {
        const res = await engine.create(game, { id: me.id, name: me.name }, partner ? { id: partner.id, name: partner.name } : null, opts);
        if (res.ok) return res.id;
        setError(res.message);
        return null;
      } finally {
        setCreating(false);
      }
    },
    [game, me.id, me.name, partner],
  );
  const clearError = useCallback(() => setError(null), []);

  return { loading, active, finished, myTurnCount, create, creating, error, clearError, partner };
}

// ---- useMatch ------------------------------------------------------------------------------------------------

export interface UseMatch<S, M, C> {
  /** True only until the local cache has been read. */
  loading: boolean;
  /** The match does not exist (deleted, wrong link) — only true once the server has been asked, or we are offline. */
  missing: boolean;
  id: string;
  /** The match document; undefined while loading or missing. */
  match: MatchDoc<S, M, C> | undefined;
  state: S | undefined;
  status: MatchStatus | undefined;
  turn: Turn;
  /** My seat; null when I am watching my partner's game against the otter. */
  mySeat: Seat | null;
  /** The match is running and my seat may move (in a simultaneous turn: I have not locked in yet). */
  myTurn: boolean;
  /** The player across the table. */
  opponent: MatchPlayer;
  /** Both seats, seat 0 first. */
  players: [MatchPlayer, MatchPlayer] | undefined;
  result: MatchResult | null;
  /** The result from my seat. */
  outcome: Outcome | null;
  lastMove: LastMoveInfo<M> | null;
  /** A move of mine is being written. */
  busy: boolean;
  /** The otter is "thinking" (its move is on the way). */
  thinking: boolean;
  /** Simultaneous turns: the move I have locked in for this step, if any. */
  sealedMove: M | undefined;
  /** Simultaneous turns: the other seat has locked in. */
  opponentSealed: boolean;
  /** A friendly sentence about the last thing that went wrong (illegal move, conflict, offline); null otherwise. */
  message: string | null;
  clearMessage(): void;
  /** What this phone was granted when it recorded the result (for a "+5 Shells" line); null if nothing. */
  granted: SettleResult['granted'] | null;
  /** The rematch of this match while it is running (either partner may have started it). */
  rematchId: string | null;
  online: boolean;
  /**
   * Play a move. Validates with `game.move`, writes with compare-and-set, notifies the partner. Resolves true
   * when the move is in; false otherwise (see `message`). Never rejects.
   */
  play(move: M): Promise<boolean>;
  /** Give up (a match that has barely started is simply called off). */
  resign(): Promise<boolean>;
  /** Close a running match without a winner, whatever the score: no stats, no rewards. */
  callOff(): Promise<boolean>;
  /** Start or join the rematch; resolves with the new match id, or null (see `message`). */
  rematch(): Promise<string | null>;
}

/** One match, live, with everything a board needs to play it. */
export function useMatch<S, M, C>(game: Game<S, M, C>, matchId: string): UseMatch<S, M, C> {
  const me = useMe();
  const partner = usePartner();
  const { online } = useConnection();
  const { doc, loading } = useDoc<MatchDoc<S, M, C>>(game.collection, matchId);
  const view = useMemo(() => (doc && !doc.locked && isMatchDoc(doc.data, game.id) ? toView(doc, me.id) : undefined), [doc, game.id, me.id]);
  const match = view?.data;
  const mySeat = view?.mySeat ?? null;
  const who = useMemo(() => ({ id: me.id, name: me.name }), [me.id, me.name]);

  const [busy, setBusy] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [granted, setGranted] = useState<SettleResult['granted'] | null>(null);
  const busyRef = useRef(false);

  // A fresh deep link: the cache may not know the match yet, so ask the server before calling it missing.
  const [askedServer, setAskedServer] = useState(false);
  useEffect(() => {
    let alive = true;
    const done = () => alive && setAskedServer(true);
    db.load(game.collection).then(done, done);
    return () => {
      alive = false;
    };
  }, [game.collection]);

  const shownId = useRef(matchId);
  useEffect(() => {
    shownId.current = matchId;
    setMessage(null);
    setGranted(null);
    setThinking(false);
  }, [matchId]);

  const players = useMemo(() => (match ? matchPlayers(match, me, partner) : undefined), [match, me, partner]);
  const opponent = useMemo<MatchPlayer>(() => {
    if (players) return players[mySeat === null ? 1 : otherSeat(mySeat)];
    return describePlayer(1, partner?.id ?? 'partner', me, partner, null);
  }, [players, mySeat, me, partner]);

  // ---- simultaneous turns: my sealed move, the partner's, and resolving the step once both are revealed ----
  const both = match?.status === 'active' && match.turn === 'both';
  const sealedDocs = useSealedDocs(sealedCollection(game), Boolean(both) && aiSeat(match?.players ?? ['', '']) === null);
  const moveCount = match?.moveCount ?? 0;
  const sealed = useMemo(() => {
    if (!both || mySeat === null) return { mine: undefined as M | undefined, theirs: false, ready: false };
    const find = (seat: Seat) => sealedDocs.find((d) => d.id === sealedId(matchId, moveCount, seat));
    const mineDoc = find(mySeat);
    const theirDoc = find(otherSeat(mySeat));
    const open = (d: Doc<SealedMove | null> | undefined) => Boolean(d && !d.locked && d.data);
    return {
      mine: mineDoc?.data ? (mineDoc.data.move as M) : undefined,
      theirs: Boolean(theirDoc),
      ready: open(mineDoc) && open(theirDoc),
    };
  }, [both, mySeat, sealedDocs, matchId, moveCount]);

  useEffect(() => {
    if (!sealed.ready || !online || mySeat === null) return;
    // Seat 0's phone goes first; seat 1's follows if the step is still open a moment later.
    const timer = setTimeout(
      () => {
        void engine.resolveSealed(game, matchId, who).then((res) => {
          if (!res.ok && res.reason !== 'conflict') setMessage(res.message);
        });
      },
      mySeat === 0 ? 0 : 700,
    );
    return () => clearTimeout(timer);
  }, [sealed.ready, online, mySeat, game, matchId, who, moveCount]);

  // ---- the AI seat: a short, natural pause, then its move (compare-and-set keeps two devices from both moving) --
  const rev = view?.rev ?? 0;
  const [aiRetry, setAiRetry] = useState(0);
  const aiToMove = Boolean(match && match.status === 'active' && mySeat !== null && aiSeat(match.players) !== null && match.turn === aiSeat(match.players));
  useEffect(() => {
    if (!aiToMove || !online) {
      setThinking(false);
      return;
    }
    setThinking(true);
    let alive = true;
    let again: ReturnType<typeof setTimeout> | undefined;
    const pause = 650 + ((rev * 137 + matchId.length * 53) % 500);
    const timer = setTimeout(() => {
      void engine.aiTurn(game, matchId, who).then((res) => {
        if (!alive || res.ok || res.reason === 'conflict') return;
        if (res.reason === 'offline') {
          // No answer from the server although we look connected: the otter simply tries again.
          again = setTimeout(() => setAiRetry((n) => n + 1), 3000);
          return;
        }
        setThinking(false);
        setMessage(res.message);
      });
    }, pause);
    return () => {
      alive = false;
      clearTimeout(timer);
      clearTimeout(again);
    };
  }, [aiToMove, online, rev, aiRetry, game, matchId, who]);

  // ---- finishing: record my side of the result exactly once ------------------------------------------------
  const finished = match?.status === 'finished' && mySeat !== null;
  const opponentLabel = opponent.kind === 'ai' ? 'the otter' : opponent.name;
  useEffect(() => {
    if (!finished || !online) return;
    // Told once, ever: keep the answer even if this effect has restarted meanwhile (the connection flickered).
    void engine.settle(game, matchId, who, opponentLabel, (paid) => {
      if (shownId.current === matchId && (paid.shells > 0 || paid.pearls > 0)) setGranted(paid);
    });
  }, [finished, online, game, matchId, who, opponentLabel]);

  // ---- the rematch, as soon as either phone has created it ---------------------------------------------------
  const over = match && match.status !== 'active';
  const nextId = useMemo(() => (over && match ? rematchSpec(matchId, match).id : null), [over, match, matchId]);
  const { doc: nextDoc } = useDoc<MatchDoc>(game.collection, nextId);
  const rematchId = nextDoc && isMatchDoc(nextDoc.data, game.id) && nextDoc.data.status === 'active' ? nextDoc.id : null;

  // ---- actions -----------------------------------------------------------------------------------------------
  const run = useCallback(async <T,>(fn: () => Promise<T>, fallback: T): Promise<T> => {
    if (busyRef.current) return fallback;
    busyRef.current = true;
    setBusy(true);
    try {
      return await fn();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  const play = useCallback(
    (move: M) =>
      run(async () => {
        const res = await engine.play(game, matchId, who, move);
        setMessage(res.ok ? null : res.message);
        return res.ok;
      }, false),
    [run, game, matchId, who],
  );
  const resign = useCallback(
    () =>
      run(async () => {
        const res = await engine.resign(game, matchId, who);
        setMessage(res.ok ? null : res.message);
        return res.ok;
      }, false),
    [run, game, matchId, who],
  );
  const callOff = useCallback(
    () =>
      run(async () => {
        const res = await engine.callOff(game, matchId, who);
        setMessage(res.ok ? null : res.message);
        return res.ok;
      }, false),
    [run, game, matchId, who],
  );
  const rematch = useCallback(
    () =>
      run<string | null>(async () => {
        const res = await engine.rematch(game, matchId, who);
        setMessage(res.ok ? null : res.message);
        return res.ok ? res.id : null;
      }, null),
    [run, game, matchId, who],
  );
  const clearMessage = useCallback(() => setMessage(null), []);

  const lastMove = useMemo(() => (match ? lastMoveInfo(match, mySeat) : null), [match, mySeat]);
  const myTurn = Boolean(view?.myTurn) && !(both && sealed.mine !== undefined);

  return {
    loading: !view && (loading || !askedServer),
    missing: !view && !loading && askedServer,
    id: matchId,
    match,
    state: match?.state,
    status: match?.status,
    turn: match?.turn ?? null,
    mySeat,
    myTurn,
    opponent,
    players,
    result: match?.result ?? null,
    outcome: view?.outcome ?? null,
    lastMove,
    busy,
    thinking: thinking && aiToMove,
    sealedMove: sealed.mine,
    opponentSealed: sealed.theirs,
    message,
    clearMessage,
    granted,
    rematchId,
    online,
    play,
    resign,
    callOff,
    rematch,
  };
}

/** How many of a game's matches are waiting for me — for badges outside the lobby. */
export function useMyTurnCount<S, M, C>(game: Game<S, M, C>): number {
  const me = useMe();
  const { views } = useViews(game, me.id);
  return useMemo(() => views.filter((v) => v.myTurn).length, [views]);
}

export interface OpenTurn {
  /** The game's id, as passed in. */
  gameId: string;
  /** The feature that owns the game. */
  feature: string;
  matchId: string;
  /** When the match was last touched — how long this turn has been waiting (epoch ms). */
  at: number;
  /** Absolute in-app link of the match, for games on this kit (table-core-kit games have their own address). */
  link: string;
}

/**
 * Running matches of several games in which it is my move, longest waiting first — for a screen of another module.
 * Read-only: it takes game ids ('table-reversi', 'party-trivia.climb'), needs none of their code and changes nothing.
 * It loads each game's match collection, so pass the handful you show, not every game there is.
 */
export function useMyTurns(gameIds: readonly string[]): OpenTurn[] {
  const { id: meId } = useMe();
  const key = [...new Set(gameIds)].sort().join(' ');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = () => setVersion((n) => n + 1);
    const colls = key === '' ? [] : key.split(' ').flatMap((id) => [`${id}.matches`, `${id}.match-sealed`]);
    const offs = colls.map((coll) => db.subscribe(coll, bump));
    for (const coll of colls) void db.load(coll).then(bump, () => undefined);
    return () => offs.forEach((off) => off());
  }, [key]);
  return useMemo(() => {
    const out: OpenTurn[] = [];
    for (const gameId of key === '' ? [] : key.split(' ')) {
      const feature = gameId.split('.')[0];
      const base = gameId.includes('.') ? `/${gameId.slice(feature.length + 1)}` : '';
      const sealed = new Set(db.list(`${gameId}.match-sealed`).map((d) => d.id));
      for (const doc of db.list<MatchDoc>(`${gameId}.matches`)) {
        if (doc.locked || !isMatchDoc(doc.data, gameId) || !lockedIn(toView(doc, meId), sealed).myTurn) continue;
        out.push({ gameId, feature, matchId: doc.id, at: doc.data.updatedAt, link: link(feature, `${base}${matchPath(doc.id)}`) });
      }
    }
    return out.sort((a, b) => a.at - b.at || (a.matchId < b.matchId ? -1 : 1));
    // `version` stands for the documents read above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, meId, version]);
}
