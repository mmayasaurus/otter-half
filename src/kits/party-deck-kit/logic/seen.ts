// Seen state of a tide: encoding, merging buckets, the current tide, completion and what progress looks like.
import { GUARD } from '../constants';
import type { Card, DealContext } from '../types';
import { eligible } from './eligible';

/** 1 dealt · 2 skipped, waiting to return · 3 returned (dealt again after a skip) */
export type SeenState = 1 | 2 | 3;

export function encodeSeen(n: number, state: SeenState): number { return n * 4 + state; }
export function seenState(value: number): SeenState { return (value % 4) as SeenState; }
export function seenAt(value: number): number { return Math.floor(value / 4); }

/** State after a card is dealt (again). A card that came back after a skip stays "returned" for this tide. */
export function dealtState(prev: number | undefined): SeenState {
  return prev !== undefined && seenState(prev) >= 2 ? 3 : 1;
}

/** Merge every bucket of a tide. If an id is in two documents the later deal wins. */
export function mergeSeen(docs: Iterable<{ ids?: Record<string, number | null> | null }>): Map<string, number> {
  const out = new Map<string, number>();
  for (const d of docs) {
    for (const [id, v] of Object.entries(d.ids ?? {})) {
      if (typeof v !== 'number') continue;
      const cur = out.get(id);
      if (cur === undefined || v > cur) out.set(id, v);
    }
  }
  return out;
}

/** 1 + the highest finished tide, so a stale offline write can never move a deck backwards. */
export function currentCycle(done: Record<string, number | null> | null | undefined): number {
  let max = 0;
  for (const [k, v] of Object.entries(done ?? {})) {
    const c = Number(k);
    if (v !== null && Number.isInteger(c) && c > max) max = c;
  }
  return max + 1;
}

/** The last cards of a finished tide, newest first: the reshuffle guard of the next one. Read from the
 *  finished tide itself rather than the moving trail, so the order stays the same for the whole new tide. */
export function guardFrom(prev: ReadonlyMap<string, number>): string[] {
  return [...prev].sort((a, b) => (b[1] - a[1]) || (a[0] < b[0] ? -1 : 1)).slice(0, GUARD).map(([id]) => id);
}

/** The cards that hold a tide open: everything dealable in the current context up to Swim. */
export function tideUniverse<P>(cards: Iterable<Card<P>>, ctx: DealContext): Card<P>[] {
  const out: Card<P>[] = [];
  for (const c of cards) if (c.depth <= 3 && eligible(c, undefined, ctx)) out.push(c);
  return out;
}

function isDone(entries: ReadonlyMap<string, number>, id: string): boolean {
  const v = entries.get(id);
  return v !== undefined && seenState(v) !== 2;
}

export function tideComplete(universe: readonly { id: string }[], entries: ReadonlyMap<string, number>): boolean {
  return universe.length > 0 && universe.every((c) => isDone(entries, c.id));
}

export function tideProgress(universe: readonly { id: string }[], entries: ReadonlyMap<string, number>): number {
  if (universe.length === 0) return 0;
  let n = 0;
  for (const c of universe) if (isDone(entries, c.id)) n++;
  return n / universe.length;
}

/** The scaled "seen" figure: never a real count, so a fence cannot be read off it. */
export function shownSeen(total: number, progress: number): number {
  if (progress >= 1) return total;
  const lo = progress > 0 ? 1 : 0;
  return Math.max(0, Math.min(Math.max(Math.round(progress * total), lo), total - 1));
}

export function progressPhrase(progress: number): string {
  if (progress <= 0) return 'fresh deck';
  if (progress <= 0.15) return 'just dipped in';
  if (progress <= 0.4) return 'wading in';
  if (progress <= 0.6) return 'about halfway';
  if (progress <= 0.85) return 'well past halfway';
  return 'nearly through';
}
