// Last-write-wins ordering for a shared ephemeral value. Pure.

/** When and by whom a value was written. Later `at` wins; on a tie the higher member id wins — on both phones. */
export interface LwwStamp {
  /** Server-clock time of the write (epoch ms). 0 = never written (the initial value). */
  at: number;
  /** Member id of the writer; '' for the initial value. */
  by: string;
}

export const NEVER: LwwStamp = Object.freeze({ at: 0, by: '' });

/** Is `candidate` a later write than `current`? */
export function isNewer(candidate: LwwStamp, current: LwwStamp): boolean {
  if (candidate.at !== current.at) return candidate.at > current.at;
  return candidate.by > current.by;
}

/** The stamp for a local write: never earlier than the value it replaces, even if the clock stepped back. */
export function nextStamp(current: LwwStamp, nowMs: number, me: string): LwwStamp {
  return { at: Math.max(Math.floor(nowMs), current.at + 1), by: me };
}

export interface LwwValue<T> {
  value: T;
  stamp: LwwStamp;
}

/** Merge an incoming write: keep whichever is newer. Returns the same object when nothing changes. */
export function mergeLww<T>(current: LwwValue<T>, incoming: LwwValue<T>): LwwValue<T> {
  return isNewer(incoming.stamp, current.stamp) ? incoming : current;
}

/** Validate a stamp that came off the wire. */
export function readStamp(at: unknown, by: unknown): LwwStamp | null {
  if (typeof at !== 'number' || !Number.isFinite(at) || at <= 0 || typeof by !== 'string' || by === '') return null;
  return { at, by };
}
