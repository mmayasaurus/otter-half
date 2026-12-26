// One shape for the game screen, whether the game lives in a match or in my private solo document.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { db, newId, now, useConnection, useDoc, useMe, usePartner } from '@/core/sdk';
import type { OtterLook } from '@/core/sdk';
import { BOT_LEVELS, botMove, decodeMove, isSupported } from '@/kits/word-tiles-kit';
import type { Seat } from '@/kits/word-tiles-kit';
import { BOT_LOOK, COLL, TIMING } from '../config';
import { copy } from '../data/copy';
import type { Who } from '../data/copy';
import { replayCached } from '../game/defs';
import type { RaftMove, RaftStored } from '../game/defs';
import { giveUp, newSolo, rngFor, soloMove, soloOutcome } from '../game/solo';
import type { SoloDoc } from '../game/solo';
import { BOT, other } from '../game/view';
import type { GameKind, GameView } from '../game/view';
import type { TileWords } from '../platform/lexicon';
import { gamePath, usePartnerGame } from '../platform/match';
import type { PartnerGame, PartnerKind } from '../platform/match';
import { settleSolo } from '../platform/report';

export interface Player extends Who {
  look: OtterLook | undefined;
  /** null for a visiting otter */
  memberId: string | null;
}
export type GamePhase = 'loading' | 'missing' | 'abandoned' | 'unsupported' | 'tangled' | 'ready';
export interface GameHandle {
  kind: GameKind;
  id: string;
  phase: GamePhase;
  view: GameView | null;
  /** By seat. */
  players: readonly [Player, Player];
  busy: boolean;
  /** Always true in Solo: nothing there waits for a connection. */
  online: boolean;
  thinking: boolean;
  play(move: RaftMove): Promise<boolean>;
  resign(): Promise<boolean>;
  /** Rematch or play again. Resolves with where to go, or null when it did not work out. */
  again(): Promise<string | null>;
  /** My partner has already started the rematch. */
  againWaits: boolean;
  paid: { shells: number; pearls: number; xp: number } | null;
  message: string | null;
  clearMessage(): void;
}

const botName = (level: SoloDoc['level']): string => BOT_LEVELS.find((b) => b.level === level)!.name;

/** The members of a game by seat, in the words of whoever is looking. */
export function usePlayers(): (seats: readonly [string, string], level?: SoloDoc['level']) => readonly [Player, Player] {
  const me = useMe();
  const partner = usePartner();
  return useCallback(
    (seats, level) => {
      const one = (id: string): Player => {
        if (id === BOT && level) return { name: botName(level), me: false, look: BOT_LOOK[level], memberId: null };
        if (id === me.id) return { name: me.name, me: true, look: me.otter, memberId: me.id };
        return { name: partner?.name ?? 'Your partner', me: false, look: partner?.otter, memberId: id };
      };
      return [one(seats[0]), one(seats[1])];
    },
    [me, partner],
  );
}

/** Replays a stored game, or says why it cannot be shown. */
export function openStored(stored: RaftStored): { state: GameView['state'] } | { trouble: 'unsupported' | 'tangled' } {
  if (!isSupported(stored.rulesVersion)) return { trouble: 'unsupported' };
  try {
    return { state: replayCached(stored) };
  } catch {
    return { trouble: 'tangled' };
  }
}

export function viewOfPartnerGame(game: PartnerGame, meId: string): GameView | 'unsupported' | 'tangled' {
  const opened = openStored(game.stored);
  if ('trouble' in opened) return opened.trouble;
  const { state } = opened;
  const mySeat: Seat = game.mySeat ?? (game.players[1] === meId ? 1 : 0);
  const finished = game.status === 'finished';
  const { winner } = game.result ?? {};
  const resignedBy = finished && game.result?.reason === 'resign' && (winner === 0 || winner === 1) ? other(winner) : null;
  return {
    kind: game.kind, id: game.id, name: game.name, stored: game.stored, state, mySeat, myTurn: game.myTurn, finished, resignedBy,
    result: game.result, players: game.players, seriesGame: game.seriesGame, lastMoveAt: game.lastMoveAt,
  };
}

export function viewOfSolo(doc: SoloDoc, meId: string): GameView | 'unsupported' | 'tangled' {
  const opened = openStored(doc.game);
  if ('trouble' in opened) return opened.trouble;
  const { state } = opened;
  const finished = doc.status === 'finished';
  const { outcome, scores } = finished ? soloOutcome(doc) : { outcome: null, scores: state.scores };
  return {
    kind: 'solo', id: doc.gameId, name: doc.name, stored: doc.game, state, mySeat: doc.humanSeat, finished,
    myTurn: doc.status === 'active' && state.phase !== 'over' && state.turn === doc.humanSeat,
    resignedBy: doc.resigned ? doc.humanSeat : null,
    result: outcome === null ? null : {
      winner: outcome === 'draw' ? 'draw' : outcome === 'win' ? doc.humanSeat : other(doc.humanSeat), scores, reason: doc.resigned ? 'resign' : (state.endReason ?? undefined),
    },
    players: doc.humanSeat === 0 ? [meId, BOT] : [BOT, meId], level: doc.level, seriesGame: 1, lastMoveAt: doc.updatedAt,
  };
}

export function usePartnerHandle(kind: PartnerKind, id: string): GameHandle {
  const me = useMe();
  const m = usePartnerGame(kind, id);
  const { game } = m;
  const nameSeats = usePlayers();
  const view = useMemo(() => (game ? viewOfPartnerGame(game, me.id) : null), [game, me.id]);
  const phase: GamePhase = m.missing ? 'missing' : !game || !view ? 'loading' : game.status === 'abandoned' ? 'abandoned' : typeof view === 'string' ? view : 'ready';
  return {
    kind, id, phase, view: typeof view === 'string' ? null : view,
    players: useMemo(() => nameSeats(game?.players ?? [me.id, '']), [nameSeats, game?.players, me.id]),
    busy: m.busy, online: m.online, thinking: false, play: m.play, resign: m.resign,
    again: async () => {
      const next = m.rematchId ?? (await m.rematch());
      return next === null ? null : gamePath(kind, next);
    },
    againWaits: m.rematchId !== null, paid: m.granted, message: m.message, clearMessage: m.clearMessage,
  };
}

export function useSoloDoc(): { doc: SoloDoc | undefined; loading: boolean } {
  const me = useMe();
  const { data, loading } = useDoc<SoloDoc>(COLL.solo, me.id);
  return { doc: data, loading };
}
/** Plain and private: a solo game never waits for the server. */
const saveSolo = (meId: string, doc: SoloDoc): void => {
  db.set(COLL.solo, meId, doc, { private: true }).catch((error: unknown) => console.warn('word-raft-tiles: the solo game was not saved', error));
};

export function useStartSolo(): (o: Pick<SoloDoc, 'name' | 'level' | 'humanSeat'> & { start?: { seed: number; log: string[] } }) => void {
  const me = useMe();
  return useCallback(
    ({ start, ...o }) => {
      const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
      const old = db.get<SoloDoc>(COLL.solo, me.id)?.data;
      // A game far enough along counts before it makes room.
      if (old?.status === 'active') void settleSolo(giveUp(old, now()));
      saveSolo(me.id, newSolo({ ...o, gameId: newId(), start: start ?? { seed, log: [] }, at: now() }));
    },
    [me.id],
  );
}

const settling = new Set<string>();

export function useSoloHandle(words: TileWords): GameHandle {
  const me = useMe();
  const { online } = useConnection();
  const { doc, loading } = useSoloDoc();
  const nameSeats = usePlayers();
  const start = useStartSolo();
  const [message, setMessage] = useState<string | null>(null);
  const [paid, setPaid] = useState<GameHandle['paid']>(null);
  const view = useMemo(() => (doc ? viewOfSolo(doc, me.id) : null), [doc, me.id]);

  const step = useCallback(
    (run: (doc: SoloDoc) => SoloDoc): boolean => {
      const current = db.get<SoloDoc>(COLL.solo, me.id)?.data;
      if (!current) return false;
      try {
        saveSolo(me.id, run(current));
        return true;
      } catch (error) {
        setMessage(error instanceof Error ? error.message : copy.trouble.generic);
        return false;
      }
    },
    [me.id],
  );

  // The otter's turn: a pause to be seen thinking, one frame of breath, then the search.
  const { lex } = words;
  const ready = view !== null && typeof view === 'object';
  const botToMove = Boolean(doc && ready && doc.status === 'active' && !view.finished && view.state.phase !== 'over' && !view.myTurn);
  const turn = doc ? `${doc.gameId}/${doc.game.log.length}` : '';
  const ran = useRef('');
  useEffect(() => {
    if (!botToMove || !lex || !doc || ran.current === turn) return;
    const timer = setTimeout(() => {
      requestAnimationFrame(() => {
        if (ran.current === turn) return;
        ran.current = turn;
        const move = botMove(replayCached(doc.game), lex, doc.level, rngFor(doc.game.seed, doc.game.log.length));
        step((current) => (current.gameId === doc.gameId && current.game.log.length === doc.game.log.length ? soloMove(current, move, now()) : current));
      });
    }, TIMING.botThinks);
    return () => clearTimeout(timer);
  }, [botToMove, lex, doc, turn, step]);

  // Rewards once, also for a game that ended while the app was closing.
  useEffect(() => {
    if (!doc || doc.status !== 'finished' || doc.reported || settling.has(doc.gameId)) return;
    settling.add(doc.gameId);
    void settleSolo(doc).then((got) => got && setPaid(got));
  }, [doc, online]);

  const phase: GamePhase = !doc ? (loading ? 'loading' : 'missing') : doc.status === 'abandoned' ? 'abandoned' : typeof view === 'string' ? view : 'ready';
  const humanSeat = doc?.humanSeat ?? 0;
  const level = doc?.level ?? 1;
  return {
    kind: 'solo', id: doc?.gameId ?? '', phase, view: ready ? view : null,
    players: useMemo(() => nameSeats(humanSeat === 0 ? [me.id, BOT] : [BOT, me.id], level), [nameSeats, humanSeat, level, me.id]),
    busy: false, online: true, thinking: botToMove,
    play: async ({ code }) => step((current) => soloMove(current, decodeMove(code), now())),
    resign: async () => step((current) => giveUp(current, now())),
    again: async () => {
      if (doc) start({ name: doc.name, level: doc.level, humanSeat: other(doc.humanSeat) });
      return '/solo';
    },
    againWaits: false, paid, message, clearMessage: () => setMessage(null),
  };
}
