// The state of one bed row (spec 3.6), and the order of the beds (3.1). Pure.
import { COVE, isDue } from '@/kits/pet-cove-kit';
import type { CareEntry, CareItem, LocalDay, MemberId, ServerTime } from '@/kits/pet-cove-kit';
import type { StalkDoc } from './types';

export type BedState =
  | 'join'       // not on my list
  | 'open'       // Twin or Either: an empty shell to tick
  | 'done'       // Twin: done by me. Either: done by one of us
  | 'mark'       // Side by side: "We did it"
  | 'marked'     // Side by side: my mark, half lit
  | 'paw'        // Side by side: my partner's mark, waiting for my paw
  | 'lit';       // Side by side: done today, confirmed or stood

export interface Bed {
  item: CareItem;
  state: BedState;
  joined: boolean;
  /** Twin with my times a day above 1 */
  pips?: { done: number; target: number };
  /** present only when true: a present, never a gap */
  partnerDone?: true;
  doneBy?: MemberId;
  /** my last entry of today while the kit can still take it back */
  undo?: string;
  tiny?: string;
  /** 0 awaiting my paw · 1 due and not done · 2 other, not done · 3 done today */
  rank: 0 | 1 | 2 | 3;
}

export interface BedInput {
  item: CareItem;
  live: StalkDoc;
  entries: readonly CareEntry[];
  me: MemberId;
  today: LocalDay;
  now: ServerTime;
}

/** A paw added after midnight belongs to the day it was asked for, as the kit counts it: my new day stays open. */
const counted = (e: CareEntry): LocalDay => e.confirmsDay ?? e.day;

export function bedOf({ item, live, entries, me, today, now }: BedInput): Bed {
  const own = entries.filter((e) => e.refId === item.id);
  const joined = (item.acceptedBy ?? []).includes(me);
  const todays = own.filter((e) => e.day === today);
  const mine = todays.filter((e) => e.by === me).sort((a, b) => a.at - b.at);
  const twin = item.mode === 'parallel';
  const target = twin ? Math.min(COVE.perDayMax, Math.max(1, item.per?.[me]?.perDay ?? item.schedule.perDay ?? 1)) : 1;
  const together = own.filter((e) => e.together && counted(e) === today);
  // One of these a day each: with mine done, an older mark of my partner's settles by itself.
  const paw = item.mode === 'side-by-side' && live.open.some((o) => o.by !== me) && !together.some((e) => e.by === me);

  const state = ((): BedState => {
    if (paw) return 'paw';
    if (!joined) return 'join';
    if (item.mode === 'side-by-side') {
      if (live.open.some((o) => o.by === me && o.day === today)) return 'marked';
      return together.length > 0 ? 'lit' : 'mark';
    }
    return (twin ? mine.length >= target : todays.length > 0) ? 'done' : 'open';
  })();

  const last = mine.at(-1);
  const counting = twin ? own.filter((e) => e.by === me) : own;
  const finished = state === 'done' || state === 'marked' || state === 'lit';
  const due = joined && isDue(item, today, counting as CareEntry[], { viewer: me });
  const doneBy = item.mode === 'either' && state === 'done' ? todays[todays.length - 1].by : undefined;
  const tiny = (twin ? item.per?.[me]?.tiny : undefined) ?? item.tiny;
  return {
    item, state, joined,
    ...(joined && target > 1 ? { pips: { done: Math.min(mine.length, target), target } } : {}),
    ...(twin && todays.some((e) => e.by !== me) ? { partnerDone: true as const } : {}),
    ...(doneBy ? { doneBy } : {}),
    ...(joined && last && now < last.at + COVE.undoMs ? { undo: last.id } : {}),
    ...(joined && tiny ? { tiny } : {}),
    rank: state === 'paw' ? 0 : finished ? 3 : due ? 1 : 2,
  };
}

export const byBed = (a: Bed, b: Bed): number => a.rank - b.rank || (a.item.id < b.item.id ? -1 : 1);
