// The sessions as hooks: a store per match (or practice slot), followed with useSyncExternalStore.
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { MESSAGES } from './copy';
import { soloColl } from './machine';
import type { AnyTableGame } from './machine';
import { getPort, useMyId, usePortCollection, usePortEnv } from './port';
import { MatchSession } from './session';
import { SoloStore, isSoloDoc } from './solo';
import type { SoloOptions } from './solo';
import { TableError } from './types';
import type { BotChooser, BotLevel, ModuleId, NewMatchOptions, SessionOptions, SoloSession, TableEvent, TableGame, TableSession } from './types';

const NO_OPTIONS = {};

/** One partner match, live. Everything the shell needs; the view is already masked for me. */
export function useTableSession<S, M, E extends TableEvent>(
  game: TableGame<S, M, E, any>, matchId: string, opts?: SessionOptions<S, M, E>,
): TableSession<S, M, E> {
  usePortEnv();
  const port = getPort();
  const store = useMemo(() => new MatchSession(port, game as AnyTableGame, matchId), [port, game, matchId]);
  useEffect(() => store.setOptions(opts ?? NO_OPTIONS), [store, opts]);
  useEffect(() => store.mount(), [store]);
  return useSyncExternalStore(store.subscribe, store.getSnapshot) as TableSession<S, M, E>;
}

/** Practice against the Tide in a private slot; works without a connection. */
export function useSoloSession<S, M, E extends TableEvent>(
  game: TableGame<S, M, E, any>, slot: string, opts: SessionOptions<S, M, E> & { bot: BotChooser<S, M> },
): SoloSession<S, M, E> {
  usePortEnv();
  const port = getPort();
  // the first options are needed before the first effect; later ones arrive through setOptions
  const store = useMemo(() => new SoloStore(port, game as AnyTableGame, slot, opts as SoloOptions), [port, game, slot]);
  useEffect(() => store.setOptions(opts as SoloOptions), [store, opts]);
  useEffect(() => store.mount(), [store]);
  return useSyncExternalStore(store.subscribe, store.getSnapshot) as SoloSession<S, M, E>;
}

export interface SoloSummary {
  loading: boolean;
  /** Nothing to go back to: no game, or a finished one whose result has been looked at. */
  empty: boolean;
  finished: boolean;
  commitNo: number;
  botLevel?: BotLevel;
}

/** A look at a practice slot without opening it: nothing is played, by nobody. */
export function useSoloSummary(game: ModuleId, slot: string): SoloSummary {
  const me = useMyId();
  const { docs, loading } = usePortCollection<unknown>(soloColl(game));
  const d = me ? docs.find((x) => x.id === `${me}.${slot}`)?.data : undefined;
  return useMemo(() => {
    if (!isSoloDoc(d)) return { loading, empty: !loading, finished: false, commitNo: 0 };
    const finished = Boolean(d.over) || d.calledOff === true;
    return { loading, empty: finished && d.ack === true, finished, commitNo: d.moves.length, botLevel: d.botLevel };
  }, [d, loading]);
}

/**
 * One phone passed between two. Not built yet (`TABLE_CAPS.tabletop` is false): the session stays in phase
 * 'missing' and every action rejects with TableError('unavailable').
 */
export function useTabletopSession<S, M, E extends TableEvent>(
  game: TableGame<S, M, E, any>, _o: NewMatchOptions<unknown>,
): TableSession<S, M, E> {
  return useMemo(() => {
    const no = (): Promise<never> => Promise.reject(new TableError('unavailable', MESSAGES.unavailable));
    const idle = (): void => undefined;
    const seat = { who: '', name: 'Player', color: 'var(--color-muted)', otter: null, isMe: false };
    return {
      phase: 'missing', matchId: '', game: game.id, mode: 'tabletop', rules: undefined, tags: {},
      seats: [{ ...seat, seat: 0 }, { ...seat, seat: 1 }], me: 0, view: undefined as never, toMove: null, myTurn: false, legal: [], commitNo: 0,
      outcome: null, calledOff: false, online: true, busy: false, catchUp: null, markSeen: idle, justPlayed: null, play: no, canUndo: 'no',
      undo: no, takebacks: [0, 0], asking: null, askTakeback: no, answerTakeback: no, canOfferDraw: false, offerDraw: no, answerDraw: no, resign: no, shelve: no,
      unshelve: no, react: no, history: no, stateAt: no, describe: (e) => game.describe(e, ['Player one', 'Player two']), partnerHere: false,
      ghost: null, sendGhost: idle, notice: null, dismissNotice: idle, fair: { words: [], verify: no }, rematch: no,
    } satisfies TableSession<S, M, E>;
  }, [game]);
}
