// The only file that talks to the Match kit. Both partner games come out of here in one plain shape.
import { useMemo } from 'react';
import { link } from '@/core/nav';
import { matchPath, useMatch, useMatches, useMyTurns } from '@/core/match';
import type { MatchDoc, MatchResult, MatchView } from '@/core/match';
import { db } from '@/core/sdk';
import type { Seat } from '@/kits/word-tiles-kit';
import { MODULE } from '../config';
import { buildGame, versusGame } from '../game/defs';
import type { RaftConfig, RaftMove, RaftStored } from '../game/defs';

export type PartnerKind = 'versus' | 'coop';
export interface PartnerGame {
  kind: PartnerKind;
  id: string;
  name: string;
  stored: RaftStored;
  status: 'active' | 'finished' | 'abandoned';
  mySeat: Seat | null;
  myTurn: boolean;
  players: [string, string];
  result: MatchResult | null;
  lastMoveAt: number | null;
  lastMoveBy: string | null;
  startedAt: number;
  updatedAt: number;
  finishedAt: number | null;
  seriesGame: number;
}

type Data = MatchDoc<RaftStored, RaftMove, RaftConfig>;
const gameOf = (kind: PartnerKind) => (kind === 'coop' ? buildGame : versusGame);

function toGame(kind: PartnerKind, id: string, d: Data, mySeat: Seat | null, myTurn: boolean): PartnerGame {
  return {
    kind, id, name: d.config?.name || 'The Nameless Raft', stored: d.state, status: d.status, mySeat, myTurn, players: d.players,
    result: d.result, lastMoveAt: d.lastMove?.at ?? null, lastMoveBy: d.lastMove?.by ?? null,
    startedAt: d.startedAt, updatedAt: d.updatedAt, finishedAt: d.finishedAt, seriesGame: d.seriesGame,
  };
}
const fromView = (kind: PartnerKind) => (v: MatchView<RaftStored, RaftMove, RaftConfig>) =>
  toGame(kind, v.id, v.data, v.mySeat, v.myTurn);

/** Both collections in one list. The kit's hooks also settle games that ended while I was away and tidy up old ones. */
export function usePartnerGames(): {
  active: PartnerGame[];
  finished: PartnerGame[];
  loading: boolean;
  create(kind: PartnerKind, name: string, late?: boolean): Promise<string | null>;
  creating: boolean;
  error: string | null;
  clearError(): void;
} {
  const versus = useMatches(versusGame);
  const build = useMatches(buildGame);
  const active = useMemo(
    () => [...versus.active.map(fromView('versus')), ...build.active.map(fromView('coop'))],
    [versus.active, build.active],
  );
  const finished = useMemo(
    () => [...versus.finished.map(fromView('versus')), ...build.finished.map(fromView('coop'))]
      .sort((a, b) => (b.finishedAt ?? b.updatedAt) - (a.finishedAt ?? a.updatedAt)),
    [versus.finished, build.finished],
  );
  return {
    active, finished,
    loading: versus.loading || build.loading,
    create: (kind, name, late) =>
      (kind === 'coop' ? build : versus).create({ vs: 'partner', first: 'me', config: { mode: kind, name, ...(late ? { late: true as const } : {}) } }),
    creating: versus.creating || build.creating,
    error: versus.error ?? build.error,
    clearError: () => {
      versus.clearError();
      build.clearError();
    },
  };
}

export interface PartnerHandle {
  game: PartnerGame | undefined;
  loading: boolean;
  missing: boolean;
  busy: boolean;
  online: boolean;
  play(move: RaftMove): Promise<boolean>;
  resign(): Promise<boolean>;
  rematch(): Promise<string | null>;
  message: string | null;
  clearMessage(): void;
  rematchId: string | null;
  granted: { shells: number; pearls: number; xp: number } | null;
}

export function usePartnerGame(kind: PartnerKind, id: string): PartnerHandle {
  const m = useMatch(gameOf(kind), id);
  const { match, mySeat, myTurn } = m;
  const game = useMemo(() => (match ? toGame(kind, id, match, mySeat, myTurn) : undefined), [kind, id, match, mySeat, myTurn]);
  return {
    game, loading: m.loading, missing: m.missing, busy: m.busy, online: m.online, play: m.play, resign: m.resign, rematch: m.rematch,
    message: m.message, clearMessage: m.clearMessage, rematchId: m.rematchId, granted: m.granted,
  };
}

/** Path inside this feature. */
export const gamePath = (kind: PartnerKind, id: string): string => `${gameOf(kind).basePath}${matchPath(id)}`;
/** Path inside the app, for feed items. */
export const gameLink = (kind: PartnerKind, id: string): string => link(MODULE, gamePath(kind, id));
/** The Match kit's own key for the "how it ended" feed item, so that there is only ever one. */
export const resultKey = (kind: PartnerKind, id: string): string => `${gameOf(kind).id}:match:${id}:result`;

const BOTH = [versusGame.id, buildGame.id];
/** Another partner game that waits for me, as an in-app link. */
export function useOtherTurn(notThis: string): string | null {
  return useMyTurns(BOTH).find((t) => t.matchId !== notThis)?.link ?? null;
}

/** Every partner game the server still has, whatever its status; null when the server did not answer. */
export async function knownMatchIds(): Promise<Set<string> | null> {
  const colls = [versusGame.collection, buildGame.collection];
  const fresh = await Promise.all(colls.map((coll) => db.refresh(coll)));
  return fresh.every(Boolean) ? new Set(colls.flatMap((coll) => db.list(coll).map((d) => d.id))) : null;
}
