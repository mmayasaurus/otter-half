// /go/<blob>: a quick start from the Sandbar, or a stage of an evening. Never a stop of its own.
import { useEffect, useRef } from 'react';
import { roomCollection, createRoom, type RoomData } from '@/core/live';
import { useNav } from '@/core/nav';
import { ConflictError, db, now, useCollection, useMe, usePartner } from '@/core/sdk';
import { toast } from '@/core/ui';
import { handoffSessionId, usePartyEntry, type PartyLaunch } from '@/kits/party-play-kit';
import { MODULE_ID } from '../config';
import { useBank } from '../hooks/useBank';
import { useStart } from '../hooks/useStart';
import { useTriviaSessions } from '../hooks/useTriviaSessions';
import { seatsOf } from '../logic/score';
import type { RoomState } from '../logic/types';
import { Loading } from './SessionScreen';

/** Both phones arrive with the same id; whoever is second finds the room already there. */
async function joinClimb(launch: PartyLaunch, me: string, partner: string): Promise<string> {
  const id = handoffSessionId(launch);
  const coll = roomCollection(MODULE_ID);
  await db.load(coll);
  if (db.get(coll, id)) return id;
  try {
    const state: RoomState = { v: 1, kind: 'climb', phase: 'setup', seats: seatsOf(me, partner), touchedAt: now(), launch };
    await db.set<RoomData<RoomState>>(coll, id, createRoom<RoomState>(state), { ifRev: 0 });
  } catch (error) {
    if (!(error instanceof ConflictError)) throw error;
  }
  return id;
}

export function Entry() {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const entry = usePartyEntry();
  const trivia = useTriviaSessions();
  const bank = useBank();
  const { openDaily } = useStart(trivia, bank);
  const { loading } = useCollection('party-trivia.views');
  const begun = useRef(false);
  useEffect(() => {
    if (begun.current || loading) return;
    begun.current = true;
    const to = (path: string): void => nav.go(path, { replace: true });
    if (!entry) { to('/'); return; }
    if (entry.launch) {
      if (!partner) { to('/'); return; }
      joinClimb(entry.launch, me.id, partner.id).then((id) => to(`/r/${id}`), (error: unknown) => {
        console.error(`[${MODULE_ID}] could not join the climb`, error);
        toast('That climb needs a connection. Try again in a moment.');
        to('/');
      });
      return;
    }
    const pop = trivia.stack.find((row) => row.kind === 'pop');
    if (pop) to(pop.path);
    else if (trivia.buckets.daily === 'both-done' || trivia.buckets.daily === 'mine-done') to('/');
    else void openDaily(true).then((opened) => { if (!opened) to('/'); });
    // Runs once, with whatever this phone knows when the cache has been read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);
  return <Loading title="Trivia Tides" />;
}
