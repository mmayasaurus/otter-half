// Raft Up state machine (spec 4.6). Pure.
import { COVE } from '../constants';
import type { LocalDay, MemberId, NightDoc, RaftState, ServerTime } from '../types';
import { localDayOf, wallClock } from './dates';

/** A night runs 05:00–05:00 local and is named for the evening's date. */
export function nightKeyIn(at: ServerTime, zone?: string): LocalDay {
  return localDayOf(at - COVE.nightShiftHours * 3_600_000, zone);
}
/** Whether the evening has started: local hour >= eveningHour, or before 05:00. */
export function inEveningWindow(at: ServerTime, eveningHour: number, zone?: string): boolean {
  const { hour } = wallClock(at, zone);
  return hour >= eveningHour || hour < COVE.nightShiftHours;
}

/** Add a member's hold to a night. A repeated hold keeps the first one. */
export function raftHold(doc: NightDoc | undefined, night: LocalDay, by: MemberId, at: ServerTime, live: boolean): NightDoc {
  const holds = { ...(doc?.holds ?? {}) };
  if (!holds[by]) holds[by] = live ? { at, live: true } : { at };
  return { ...(doc ?? {}), night: doc?.night ?? night, holds };
}

export function raftState(doc: NightDoc | undefined, members: MemberId[], currentNight: LocalDay): RaftState {
  const holders = Object.keys(doc?.holds ?? {});
  if (!doc || holders.length === 0) return 'open';
  const known = members.filter((m) => holders.includes(m));
  if (members.length >= 2 ? known.length >= 2 : holders.length >= 2) return 'rafted';
  return doc.night >= currentNight ? 'kelp-solo' : 'anchored';
}

/** Whose hold made the night a rafted one: the later of the two (ties broken by id, the same on both phones). */
export function lastHolder(doc: NightDoc): MemberId | undefined {
  return Object.entries(doc.holds).sort(([a, x], [b, y]) => x.at - y.at || (a < b ? -1 : 1)).pop()?.[0];
}
