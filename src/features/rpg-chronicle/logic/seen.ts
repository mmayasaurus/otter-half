// The bookmark and the window it opens (spec 4.3). Pure: the clock and the stored document come in.
import type { MemberId } from '@/kits/rpg-engine';

export const SEEN_V = 1;
export interface SeenDoc { v: 1; memberId: MemberId; cursor: number; prev: number }
/** A page of the recap: everything after `from`, up to and including `to`. */
export interface Window { from: number; to: number; state: 'first' | 'new' | 'quiet' }

export const FIRST_MAX = 60;
export const READ_AFTER_MS = 6000;

/** `ats` are the times of all entries, in any order. null: there is nothing in the book. */
export function openWindow(ats: readonly number[], seen: Pick<SeenDoc, 'cursor' | 'prev'> | undefined): Window | null {
  if (ats.length === 0) return null;
  const down = [...ats].sort((x, y) => y - x);
  const top = down[0]!;
  // the oldest of the newest sixty is inside, so the window begins just before it
  const start = down.length > FIRST_MAX ? down[FIRST_MAX - 1]! - 1 : 0;
  if (!seen) return { from: start, to: top, state: 'first' };
  if (top > seen.cursor) return { from: seen.cursor, to: top, state: 'new' };
  const back = down.some((at) => at > seen.prev && at <= seen.cursor) ? seen.prev : start;
  return { from: back, to: Math.min(seen.cursor, top), state: 'quiet' };
}
export const within = (at: number, w: Pick<Window, 'from' | 'to'>): boolean => at > w.from && at <= w.to;

/** The bookmark after a page was read, or null when nothing is to be written. */
export function nextSeen(current: (Omit<SeenDoc, 'v'> & { v: number }) | undefined, w: Window, memberId: MemberId, now: number): SeenDoc | null {
  if (current && current.v > SEEN_V) return null;
  const cursor = Math.min(w.to, now); // an entry from a phone with a fast clock stays new until its time has come
  if (current && current.cursor >= cursor) return null;
  return { v: SEEN_V, memberId, cursor, prev: Math.min(w.from, cursor) };
}
