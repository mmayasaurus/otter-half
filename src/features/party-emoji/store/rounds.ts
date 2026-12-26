// The only file that touches the Match kit. Everything above it sees GlyphRound (spec 4.5).
import { useCallback, useMemo } from 'react';
import { matchActions } from '@/core/match';
import type { MatchDoc } from '@/core/match';
import { db, useCollection, useConnection, useMe } from '@/core/sdk';
import type { Doc } from '@/core/sdk';
import { notify } from '@/core/services';
import { COLL, ID } from '../config';
import { GUESSER, MAKER, glyphGame } from '../logic/game';
import type { GlyphConfig, GlyphMove, GlyphRound, GlyphState, MemberId } from '../logic/types';

type GlyphDoc = MatchDoc<GlyphState, GlyphMove, GlyphConfig>;
const actions = matchActions(glyphGame);

function read(doc: Doc<GlyphDoc>, me: MemberId): GlyphRound | null {
  const m = doc.data;
  if (doc.locked || !m || m.game !== ID || !Array.isArray(m.players) || !m.state || !m.config?.rid) return null;
  const guesserId = m.players[GUESSER];
  const makerId = m.players[MAKER];
  if (!guesserId || !makerId || (guesserId !== me && makerId !== me)) return null;
  return {
    id: doc.id, config: m.config, state: m.state, makerId, guesserId, iMade: makerId === me, status: m.status,
    moveCount: m.moveCount, startedAt: m.startedAt, updatedAt: m.updatedAt, finishedAt: m.finishedAt, pending: doc.pending,
  };
}
const readAll = (docs: Doc<GlyphDoc>[], me: MemberId): GlyphRound[] => docs.flatMap((d) => read(d, me) ?? []);

/** Every glyph on this phone, straight from the cache. */
export const roundsNow = (me: MemberId): GlyphRound[] => readAll(db.list<GlyphDoc>(COLL.matches), me);
export async function loadRounds(me: MemberId): Promise<GlyphRound[]> {
  await db.load(COLL.matches);
  return roundsNow(me);
}

export function useRounds(): { loading: boolean; rounds: GlyphRound[] } {
  const me = useMe();
  const { docs, loading } = useCollection<GlyphDoc>(COLL.matches);
  const rounds = useMemo(() => readAll(docs, me.id), [docs, me.id]);
  return useMemo(() => ({ loading, rounds }), [loading, rounds]);
}

export type PlayResult = { ok: true } | { ok: false; reason: 'conflict' | 'offline' | 'illegal' | 'error'; message: string };
export async function playGlyph(id: string, move: GlyphMove): Promise<PlayResult> {
  const r = await actions.play(id, move);
  if (r.ok) return { ok: true };
  const { reason, message } = r;
  if (reason === 'offline' || reason === 'illegal' || reason === 'error') return { ok: false, reason, message };
  // this phone was behind (my other phone moved, or the glyph is over): the view follows the document
  return { ok: false, reason: reason === 'unpaired' || reason === 'no-ai' ? 'error' : 'conflict', message };
}

export interface UseGlyph {
  status: 'loading' | 'ready' | 'missing';
  round?: GlyphRound;
  play(move: GlyphMove): Promise<PlayResult>;
}
export function useGlyph(id: string): UseGlyph {
  const { rounds, loading } = useRounds();
  const { online, syncing } = useConnection();
  const round = rounds.find((r) => r.id === id);
  const status = round ? 'ready' : loading || (online && syncing) ? 'loading' : 'missing';
  const play = useCallback((move: GlyphMove) => playGlyph(id, move), [id]);
  return useMemo(() => ({ status, round, play }), [status, round, play]);
}

export type CreateResult = { ok: true; id: string } | { ok: false; reason: 'offline' | 'unpaired' | 'error' };
export async function createGlyph(config: GlyphConfig): Promise<CreateResult> {
  const r = await actions.create({ vs: 'partner', first: 'partner', config });
  if (r.ok) return { ok: true, id: r.id };
  return { ok: false, reason: r.reason === 'offline' || r.reason === 'unpaired' ? r.reason : 'error' };
}

export type TakeBack = 'done' | 'finished' | 'offline' | 'error';
export async function takeBack(id: string): Promise<TakeBack> {
  const r = await actions.callOff(id);
  if (r.ok) return 'done';
  return r.reason === 'finished' || r.reason === 'offline' ? r.reason : 'error';
}

/** Housekeeping only: puts a glyph away for good, with its notice. */
export async function forgetGlyph(r: GlyphRound): Promise<void> {
  await db.del(COLL.matches, r.id);
  if (r.status === 'active') await notify.clear(`turn:${r.id}`);
}

/** Finished glyphs that count: not dropped, not called off. Oldest first. */
export const countable = (rounds: readonly GlyphRound[]): GlyphRound[] => rounds
  .filter((r) => r.status === 'finished' && r.finishedAt !== null && r.state.outcome !== null && r.state.outcome !== 'dropped')
  .sort((a, b) => a.finishedAt! - b.finishedAt! || a.id.localeCompare(b.id));
