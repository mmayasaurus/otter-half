// First run as a pure state machine, plus the pure halves of founding and the welcome parcel (spec 4.7).
//
//   new ──meet──> met ──tiny──> tiny-done ──launch──> paddling ──(now >= backAt)──> returned ──keep──> done
//    └────────────── skip (from any state before paddling) ──> skipped ──resume──> (where it was)
import { PADDLE_MS } from '../types';
import type { CoveDoc, FirstRun, ItemId, MemberId, TinyId, Welcome } from '../types';

export const NEW_FIRST_RUN: FirstRun = { state: 'new' };

export type FirstEvent =
  | { type: 'meet' }
  | { type: 'tiny'; tiny?: TinyId } // no `tiny` = "you've already done a small thing" (one tap)
  | { type: 'launch'; now: number; storyId: number; findItemId: ItemId | 'shells' }
  | { type: 'launch-skipped'; now: number } // a real voyage is already out: no First Paddle
  | { type: 'tick'; now: number }
  | { type: 'keep'; now: number }
  | { type: 'skip' }
  | { type: 'resume' }
  | { type: 'found-pending'; value: boolean };

function without<K extends keyof FirstRun>(fr: FirstRun, key: K): FirstRun {
  const next = { ...fr };
  delete next[key];
  return next;
}

export function firstRunReducer(prev: FirstRun | undefined, ev: FirstEvent): FirstRun {
  const fr: FirstRun = prev ?? NEW_FIRST_RUN;
  switch (ev.type) {
    case 'meet':
      return fr.state === 'new' ? { ...fr, state: 'met' } : fr;
    case 'tiny':
      if (fr.state !== 'met') return fr;
      return ev.tiny ? { ...fr, state: 'tiny-done', tiny: ev.tiny } : { ...fr, state: 'tiny-done' };
    case 'launch':
      if (fr.state !== 'tiny-done') return fr;
      return {
        ...fr, state: 'paddling',
        paddle: { leftAt: ev.now, backAt: ev.now + PADDLE_MS, storyId: ev.storyId, findItemId: ev.findItemId },
      };
    case 'launch-skipped':
      return fr.state === 'tiny-done' ? { ...fr, state: 'done', doneAt: ev.now } : fr;
    case 'tick':
      return fr.state === 'paddling' && fr.paddle && ev.now >= fr.paddle.backAt ? { ...fr, state: 'returned' } : fr;
    case 'keep': {
      const back = fr.state === 'returned' || (fr.state === 'paddling' && Boolean(fr.paddle) && ev.now >= (fr.paddle?.backAt ?? Infinity));
      if (!back || !fr.paddle || fr.paddle.openedAt) return fr;
      return { ...fr, state: 'done', doneAt: ev.now, paddle: { ...fr.paddle, openedAt: ev.now } };
    }
    case 'skip':
      if (fr.state === 'new' || fr.state === 'met' || fr.state === 'tiny-done') {
        return { ...fr, state: 'skipped', resumeFrom: fr.state };
      }
      return fr;
    case 'resume':
      return fr.state === 'skipped' ? without({ ...fr, state: fr.resumeFrom ?? 'new' }, 'resumeFrom') : fr;
    case 'found-pending':
      return ev.value ? { ...fr, foundPending: true } : without(fr, 'foundPending');
  }
}

/** A JSON merge patch that turns the stored firstRun into `next` (keys that went away become null). */
export function firstRunPatch(next: FirstRun): Record<string, unknown> {
  return {
    state: next.state,
    resumeFrom: next.resumeFrom ?? null,
    foundPending: next.foundPending ?? null,
    tiny: next.tiny ?? null,
    paddle: next.paddle ? { ...next.paddle, openedAt: next.paddle.openedAt ?? null } : null,
    doneAt: next.doneAt ?? null,
  };
}

export type Role = 'founder' | 'arriving' | 'settled';

/**
 * Who am I to this Cove? 'founder' when nobody founded it yet or I did; 'arriving' when my partner founded it and
 * my welcome parcel is still wrapped; 'settled' once I have opened it.
 */
export function roleOf(cove: CoveDoc | undefined, me: MemberId): Role {
  if (!cove || cove.foundedBy === me) return 'founder';
  return cove.welcome?.claimedBy ? 'settled' : 'arriving';
}

/**
 * Does `/` hand over to first run? For someone who has not started it, and for someone who left half-way, by closing
 * the app after naming their otter for example. "Skip for now" is the way out at every step.
 */
export function needsFirstRun(fr: FirstRun | undefined): boolean {
  return firstRoute(fr, 'settled') !== '/';
}

/** Where "Hello" leads: on with first run, or first to the Cove my partner turned out to have founded meanwhile. */
export function helloRoute(fr: FirstRun, i: { theirs: boolean; parcelWaiting: boolean; arrived: boolean }): string {
  return i.theirs && i.parcelWaiting && !i.arrived ? '/first/arrive' : firstRoute(fr, 'settled');
}

/** The first-run step a person belongs on, as a route inside the feature. '/' = first run is not in the way. */
export function firstRoute(fr: FirstRun | undefined, role: Role): string {
  const state = fr?.state ?? 'new';
  switch (state) {
    case 'new': return role === 'arriving' ? '/first/arrive' : '/first/meet';
    case 'met': return '/first/tiny';
    case 'tiny-done': return '/first/off';
    default: return '/';
  }
}

/** Is there a welcome parcel in my tray? Never for the founder; always for the second partner until opened. */
export function welcomeWaiting(cove: CoveDoc | undefined, me: MemberId): boolean {
  return Boolean(cove) && cove?.foundedBy !== me && !cove?.welcome?.claimedBy;
}

/** May the founder still set or change the parcel? */
export function canLeaveWelcome(cove: CoveDoc | undefined, me: MemberId): boolean {
  return Boolean(cove) && cove?.foundedBy === me && !cove?.welcome?.claimedBy;
}

/** Founder leaves (or replaces) the parcel. Returns the doc unchanged when it is no longer theirs to change. */
export function leaveWelcome(cove: CoveDoc, me: MemberId, itemId: ItemId, note?: string): CoveDoc {
  if (!canLeaveWelcome(cove, me)) return cove;
  const text = note?.trim().slice(0, 140);
  const welcome: Welcome = text ? { from: me, itemId, note: text } : { from: me, itemId };
  return { ...cove, welcome };
}

/**
 * The second partner opens the parcel. If the founder left nothing, the neighbours' pick is filled in by the same
 * write, so the receiver always gets one and cannot tell which it was. Returns null when there is nothing to
 * claim (I am the founder, or it is already claimed).
 */
export function claimWelcome(
  cove: CoveDoc, me: MemberId, now: number, fallback: { itemId: ItemId; note: string },
): CoveDoc | null {
  if (!welcomeWaiting(cove, me)) return null;
  const base: Welcome = cove.welcome ?? { from: 'neighbours', itemId: fallback.itemId, note: fallback.note };
  return { ...cove, welcome: { ...base, claimedBy: me, claimedAt: now } };
}

/** The three keepsakes a founder may pick from: the first three of a shuffle seeded by the Raft. */
export function welcomeCandidates(pool: readonly ItemId[], shuffle: (items: readonly ItemId[]) => ItemId[]): ItemId[] {
  return shuffle([...new Set(pool)].sort()).slice(0, 3);
}
