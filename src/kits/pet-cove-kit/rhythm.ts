// The rhythm of one item: a gentle score and a string of beads (spec 4.11). Maths in logic/due.ts.
import { useMemo } from 'react';
import { useSession } from '@/core/sdk';
import { day, useToday as useDayKey } from '@/core/services';
import { COLL, COVE } from './constants';
import { useEngine, useLists } from './hooks';
import { addDays, monthsBetween } from './logic/dates';
import { beadsFor, restDaySet, rhythm, rhythmLabel } from './logic/due';
import { careOf, crewOrNull, items, memberOf } from './store';
import type { Bead, CareEntry, CareItem, LocalDay, MemberId } from './types';

const monthsFor = (today: LocalDay): string[] => monthsBetween(addDays(today, -COVE.rhythmLookbackDays), today);

function read(itemId: string, me: MemberId, today: LocalDay): { item: CareItem; entries: CareEntry[]; rest: Set<LocalDay> } | null {
  const item = items().find((i) => i.id === itemId || i.prevIds?.includes(itemId));
  if (!item) return null;
  // A shared "either" or side-by-side item has one rhythm; everything else is that person's own.
  const both = item.mode === 'either' || item.mode === 'side-by-side';
  const who = item.owner === 'raft' ? me : item.owner;
  const entries = monthsFor(today).flatMap(careOf).filter((e) => (both ? e.by === me || e.share === 'full' : e.by === who));
  return { item, entries, rest: restDaySet(memberOf(me), addDays(today, -COVE.rhythmLookbackDays), today) };
}

/** Beads from whatever is in the local cache right now. Components use `useRhythm`, which also loads history. */
export function rhythmBeads(itemId: string, days: number = COVE.beadsDefault): Bead[] {
  const c = crewOrNull();
  const today = day.today();
  const r = c ? read(itemId, c.me.id, today) : null;
  return r && c ? beadsFor(r.item, r.entries, today, days, r.rest, { viewer: c.me.id }) : [];
}

export function useRhythm(itemId: string, days: number = COVE.beadsDefault): { score: number; label: string; beads: Bead[] } {
  useEngine();
  const today = useDayKey();
  const names = useMemo(() => [COLL.items, COLL.members, ...monthsFor(today).map(COLL.care)], [today]);
  const lists = useLists(names);
  const meId = useSession().me?.id;
  return useMemo(() => {
    const r = meId ? read(itemId, meId, today) : null;
    if (!r || !meId) return { score: 0, label: rhythmLabel(0), beads: [] };
    const ctx = { viewer: meId };
    const score = rhythm(r.entries, r.item, today, r.rest, ctx);
    return { score, label: rhythmLabel(score), beads: beadsFor(r.item, r.entries, today, days, r.rest, ctx) };
  }, [itemId, days, meId, today, lists]);
}
