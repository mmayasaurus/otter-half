// The only file that touches the Match kit. Everything above it sees RoundView (spec 11.1).
import { useCallback, useMemo } from 'react';
import { matchActions } from '@/core/match';
import type { MatchDoc } from '@/core/match';
import { db, useCollection, useConnection, useMe } from '@/core/sdk';
import type { Doc } from '@/core/sdk';
import { notify } from '@/core/services';
import { deleteDrawing } from '@/kits/party-canvas-kit';
import { COLL, ID } from '../config';
import { DRAWER, GUESSER, doodleGame } from '../logic/game';
import type { MemberId, RoundConfig, RoundMove, RoundState, RoundView } from '../logic/types';

type RoundDoc = MatchDoc<RoundState, RoundMove, RoundConfig>;
const actions = matchActions(doodleGame);

function readRound(doc: Doc<RoundDoc>, me: MemberId): RoundView | null {
  const m = doc.data;
  if (doc.locked || !m || m.game !== ID || !Array.isArray(m.players) || !m.state || !m.config?.rid) return null;
  const guesserId = m.players[GUESSER];
  const drawerId = m.players[DRAWER];
  if (!guesserId || !drawerId || (guesserId !== me && drawerId !== me)) return null;
  const iDraw = drawerId === me;
  return {
    id: doc.id, config: m.config, state: m.state, drawerId, guesserId, iDraw,
    myTurn: !iDraw && m.status === 'active', status: m.status, moveCount: m.moveCount,
    startedAt: m.startedAt, updatedAt: m.updatedAt, finishedAt: m.finishedAt, pending: doc.pending,
  };
}

const readAll = (docs: Doc<RoundDoc>[], me: MemberId): RoundView[] =>
  docs.flatMap((d) => readRound(d, me) ?? []);

/** Every round on this phone, straight from the cache. */
export const roundsNow = (me: MemberId): RoundView[] => readAll(db.list<RoundDoc>(COLL.matches), me);
export async function loadRounds(me: MemberId): Promise<RoundView[]> {
  await db.load(COLL.matches);
  return roundsNow(me);
}

export function useRounds(): { loading: boolean; rounds: RoundView[] } {
  const me = useMe();
  const { docs, loading } = useCollection<RoundDoc>(COLL.matches);
  const rounds = useMemo(() => readAll(docs, me.id), [docs, me.id]);
  return useMemo(() => ({ loading, rounds }), [loading, rounds]);
}

export type PlayResult = { ok: true } | { ok: false; reason: 'conflict' | 'offline' | 'illegal' | 'error'; message: string };

export async function playRound(id: string, move: RoundMove): Promise<PlayResult> {
  const r = await actions.play(id, move);
  if (r.ok) return { ok: true };
  const reason = r.reason === 'offline' || r.reason === 'illegal' ? r.reason
    : r.reason === 'error' || r.reason === 'unpaired' || r.reason === 'no-ai' ? 'error'
      : 'conflict'; // this phone was behind; the view follows the document
  return { ok: false, reason, message: r.message };
}

export interface UseRound {
  status: 'loading' | 'ready' | 'missing';
  round?: RoundView;
  play(move: RoundMove): Promise<PlayResult>;
  takeBack(): Promise<boolean>;
}
export function useRound(id: string): UseRound {
  const { rounds, loading } = useRounds();
  const { online, syncing } = useConnection();
  const round = rounds.find((r) => r.id === id);
  const status = round ? 'ready' : loading || (online && syncing) ? 'loading' : 'missing';
  const play = useCallback((move: RoundMove) => playRound(id, move), [id]);
  const takeBack = useCallback(() => takeBackRound(id), [id]);
  return useMemo(() => ({ status, round, play, takeBack }), [status, round, play, takeBack]);
}

export type CreateResult = { ok: true; id: string } | { ok: false; reason: 'offline' | 'unpaired' | 'error' };
export async function createRound(config: RoundConfig): Promise<CreateResult> {
  const r = await actions.create({ vs: 'partner', first: 'partner', config });
  if (r.ok) return { ok: true, id: r.id };
  return { ok: false, reason: r.reason === 'offline' || r.reason === 'unpaired' ? r.reason : 'error' };
}

async function takeBackRound(id: string): Promise<boolean> {
  const { ink } = db.get<RoundDoc>(COLL.matches, id)?.data.config ?? {};
  const r = await actions.callOff(id);
  if (!r.ok) return false;
  if (ink) await deleteDrawing(ink.coll, ink.id);
  return true;
}

/** Housekeeping only: puts a round away for good, with its notice and (unless the gallery shows it) its ink. */
export async function forgetRound(r: RoundView, opts: { ink: boolean }): Promise<void> {
  await db.del(COLL.matches, r.id);
  if (r.status === 'active') await notify.clear(`turn:${r.id}`);
  if (opts.ink && r.config.ink) await deleteDrawing(r.config.ink.coll, r.config.ink.id);
}
