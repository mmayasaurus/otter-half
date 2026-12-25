// The Daily Dip state machine: a pure function of facts about one Raft day, as seen from one phone.
// Spec section 4.2 — the table is evaluated top to bottom, the first match wins.

export type Seen = 'none' | 'solo' | 'pair';

export interface DipFacts {
  /** day.diff(today, raftDay): 0 today, 1 yesterday, 2+ older, negative when the label has not started for me. */
  age: number;
  /** I have a result for the day. */
  mineIn: boolean;
  /** The partner has written a result (it may still be sealed). */
  theirsIn: boolean;
  /** The partner's result is readable on this phone. */
  theirsVisible: boolean;
  /** My seen level for this day; a day older than 14 days counts as 'pair'. */
  seen: Seen;
  /** The day's game is installed on this phone. */
  playable: boolean;
}

export type DipState =
  | 'open' | 'open-partner-in' | 'sealed' | 'unavailable'
  | 'pair-ready' | 'pair-seen' | 'solo-ready' | 'solo-seen'
  | 'catch-up' | 'closed' | 'not-yet';

export function dipState(f: DipFacts): DipState {
  // 1. Both results readable: a pair reveal at any age. `seen === 'solo'` here means a late pair reveal.
  if (f.mineIn && f.theirsVisible) return f.seen === 'pair' ? 'pair-seen' : 'pair-ready';
  // 2. The partner is ahead of me on the calendar; this label has not started here.
  if (f.age < 0) return 'not-yet';
  // 3. I dipped today; the result waits under a shell (also during the seal lag after the partner's write).
  if (f.mineIn && f.age === 0) return 'sealed';
  // 4. I dipped, my day ended, the partner's result is not readable: a solo reveal.
  if (f.mineIn && f.age >= 1) return f.seen === 'none' ? 'solo-ready' : 'solo-seen';
  // 5. Too old to dip.
  if (f.age >= 2) return 'closed';
  // 6. The day's game is not on this phone.
  if (!f.playable) return 'unavailable';
  // 7. Yesterday stays open for one more Raft day.
  if (f.age === 1) return 'catch-up';
  // 8. Today, not dipped yet.
  return f.theirsIn ? 'open-partner-in' : 'open';
}

/** States in which the day's reveal screen shows a ceremony. */
export function isPairState(s: DipState): boolean {
  return s === 'pair-ready' || s === 'pair-seen';
}
export function isSoloState(s: DipState): boolean {
  return s === 'solo-ready' || s === 'solo-seen';
}
/** States in which I may still play the day's dip. */
export function canDip(s: DipState): boolean {
  return s === 'open' || s === 'open-partner-in' || s === 'catch-up';
}
