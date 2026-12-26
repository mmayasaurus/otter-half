// The rhythm of one item: a gentle score and a string of beads (spec 4.11). Maths in logic/due.ts.
import { useMemo } from 'react';
import { useSession } from '@/core/sdk';
import { day } from '@/core/services';
import { COLL, COVE } from './constants';
import { useDayKey, useEngine, useLists } from './hooks';
import { addDays, monthsBetween } from './logic/dates';
import { beadsFor, pausedDays, restDaySet, rhythm, rhythmLabel } from './logic/due';
import { careOf, crewOrNull, memberOf, shownItems } from './store';
import type { DueCtx } from './logic/due';
import type { Bead, CareEntry, CareItem, LocalDay, MemberId } from './types';

const monthsFor = (today: LocalDay): string[] => monthsBetween(addDays(today, -COVE.rhythmLookbackDays), today);

function read(itemId: string, me: MemberId, today: LocalDay): { item: CareItem; entries: CareEntry[]; rest: Set<LocalDay>; ctx: DueCtx } | null {
  const item = shownItems(me).find((i) => i.id === itemId || i.prevIds?.includes(itemId));
  if (!item) return null;
  // A shared "either" or side-by-side item has one rhythm; everything else is that person's own.
  const both = item.mode === 'either' || item.mode === 'side-by-side';
  const who = item.owner === 'raft' ? me : item.owner;
  const entries = monthsFor(today).flatMap(careOf).filter((e) => (both ? e.by === me || e.share === 'full' : e.by === who));
  const from = addDays(today, -COVE.rhythmLookbackDays);
  return { item, entries, rest: restDaySet(memberOf(me), from, today), ctx: { viewer: me, paused: pausedDays(item, me, from, today) } };
}

/** Beads from whatever is in the local cache right now. Components use `useRhythm`, which also loads history. */
export function rhythmBeads(itemId: string, days: number = COVE.beadsDefault): Bead[] {
  const c = crewOrNull();
  const today = day.today();
  const r = c ? read(itemId, c.me.id, today) : null;
  return r ? beadsFor(r.item, r.entries, today, days, r.rest, r.ctx) : [];
}

export function useRhythm(itemId: string, days: number = COVE.beadsDefault): { score: number; label: string; beads: Bead[] } {
  useEngine();
  const today = useDayKey();
  const names = useMemo(() => [COLL.items, COLL.cards, COLL.members, ...monthsFor(today).map(COLL.care)], [today]);
  const lists = useLists(names);
  const meId = useSession().me?.id;
  return useMemo(() => {
    const r = meId ? read(itemId, meId, today) : null;
    if (!r) return { score: 0, label: rhythmLabel(0), beads: [] };
    const score = rhythm(r.entries, r.item, today, r.rest, r.ctx);
    return { score, label: rhythmLabel(score), beads: beadsFor(r.item, r.entries, today, days, r.rest, r.ctx) };
  }, [itemId, days, meId, today, lists]);
}
