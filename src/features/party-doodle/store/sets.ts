// Live sets: one small shared document that orders live rounds (spec 4.7).
import { useMemo } from 'react';
import { ConflictError, db, newId, now, useCollection, useConnection } from '@/core/sdk';
import type { PartyLaunch } from '@/kits/party-play-kit';
import { COLL } from '../config';
import { advance, endEarly, isIdle, isOpen, newSet, withRound } from '../logic/set';
import type { LiveSet, MemberId, RoundView } from '../logic/types';

export interface SetRow { id: string; set: LiveSet }

export const setsNow = (): SetRow[] =>
  db.list<LiveSet>(COLL.sets).filter((d) => d.data?.v === 1).map((d) => ({ id: d.id, set: d.data }));

export function useSets(): { loading: boolean; sets: SetRow[] } {
  const { docs, loading } = useCollection<LiveSet>(COLL.sets);
  return useMemo(() => ({
    loading, sets: docs.filter((d) => d.data?.v === 1).map((d) => ({ id: d.id, set: d.data })),
  }), [docs, loading]);
}
export function useSet(id: string): { status: 'loading' | 'ready' | 'missing'; set?: LiveSet } {
  const { sets, loading } = useSets();
  const { online, syncing } = useConnection();
  const set = sets.find((s) => s.id === id)?.set;
  return { status: set ? 'ready' : loading || (online && syncing) ? 'loading' : 'missing', set };
}
export const openSetOf = (sets: readonly SetRow[]): SetRow | undefined =>
  sets.filter((s) => isOpen(s.set, now())).sort((a, b) => b.set.createdAt - a.set.createdAt)[0];

/** Creates a set, or resolves with the id of the one that is already there. `created` tells which. */
export async function createSet(p: {
  me: MemberId; partner: MemberId; first: MemberId; rounds: number; id?: string; launch?: PartyLaunch;
}): Promise<{ id: string; created: boolean }> {
  await db.load(COLL.sets);
  if (!p.id) {
    const open = openSetOf(setsNow().filter((s) => !s.set.launch));
    if (open) return { id: open.id, created: false };
  }
  const id = p.id ?? newId();
  if (db.get(COLL.sets, id)) return { id, created: false };
  try {
    await db.set(COLL.sets, id, newSet({
      first: p.first, second: p.first === p.me ? p.partner : p.me, createdBy: p.me, rounds: p.rounds, now: now(), launch: p.launch,
    }), { ifRev: 0 });
    return { id, created: true };
  } catch (e) {
    if (e instanceof ConflictError) return { id, created: false };
    throw e;
  }
}

export const joinSet = (id: string, me: MemberId): Promise<unknown> => db.merge(COLL.sets, id, { joined: { [me]: now() } });

const update = (id: string, fn: (s: LiveSet) => LiveSet): Promise<unknown> =>
  db.update<LiveSet>(COLL.sets, id, (s) => (s ? fn(s) : s));

export const linkRound = (id: string, index: number, roundId: string): Promise<unknown> =>
  update(id, (s) => (s.roundIds[index] ? s : withRound(s, index, roundId, now())));
export const nextRound = (id: string, index: number): Promise<unknown> => update(id, (s) => advance(s, index, now()));
export const endSet = (id: string): Promise<unknown> => update(id, (s) => endEarly(s, now()));

/** The round of a set slot, even when the set does not know it yet (a reply that got lost on the way). */
export const roundOfSlot = (rounds: readonly RoundView[], setId: string, index: number): RoundView | undefined =>
  rounds.find((r) => r.config.set?.id === setId && r.config.set.index === index && r.status !== 'abandoned');

export { isIdle, isOpen };
