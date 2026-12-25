// Bottled touches: the per-day sequence, and what to replay on the receiver (spec 4.4, 5.2).
import { HOME } from '../config';
import type { DayKey, TouchCode, TouchDayDoc, TouchId, TouchSeqEntry } from '../types';

export const TOUCH_CODE: Readonly<Record<TouchId, TouchCode>> = { chirp: 'c', coo: 'o', chuckle: 'k', whistle: 'w' };
export const CODE_TOUCH: Readonly<Record<TouchCode, TouchId>> = { c: 'chirp', o: 'coo', k: 'chuckle', w: 'whistle' };

export function touchDayId(memberId: string, day: DayKey): string {
  return `${memberId}_${day}`;
}

/** The previous sequence plus one entry, keeping the newest SEQ_CAP. */
export function appendSeq(prev: readonly TouchSeqEntry[] | null | undefined, entry: TouchSeqEntry): TouchSeqEntry[] {
  const list = [...(prev ?? []).filter((e) => e.i !== entry.i), entry];
  return list.slice(Math.max(0, list.length - HOME.SEQ_CAP));
}

/** The cursor only moves forward. */
export function advanceCursor(cursor: string | null | undefined, newest: string | null | undefined): string | null {
  if (!newest) return cursor ?? null;
  if (!cursor) return newest;
  return newest > cursor ? newest : cursor;
}

export interface ReplayPlan {
  /** Entries to play now, oldest first (at most `max`). */
  play: { id: string; touch: TouchId }[];
  /** Unplayed entries left out because of the cap. */
  skipped: number;
  /** Newest unplayed id (the cursor moves here after the replay), or null when nothing is unplayed. */
  newest: string | null;
}

/**
 * Which bottled touches to replay: the partner's two most recent touch-day docs, entries in id order, minus
 * everything at or before the cursor or already played on this device; the newest `max` are played.
 */
export function unplayedTouches(
  partnerDocs: readonly Pick<TouchDayDoc, 'day' | 'seq'>[],
  cursor: string | null | undefined,
  playedIds: ReadonlySet<string> | readonly string[],
  o: { max?: number } = {},
): ReplayPlan {
  const max = o.max ?? HOME.REPLAY_MAX;
  const played = playedIds instanceof Set ? playedIds : new Set(playedIds as readonly string[]);
  const recent = [...partnerDocs]
    .filter((d) => d && typeof d.day === 'string')
    .sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0))
    .slice(0, HOME.REPLAY_DOC_DAYS);
  const seen = new Set<string>();
  const entries: TouchSeqEntry[] = [];
  for (const doc of recent) {
    for (const e of doc.seq ?? []) {
      if (!e || typeof e.i !== 'string' || !(e.t in CODE_TOUCH)) continue;
      if (seen.has(e.i)) continue;
      seen.add(e.i);
      if (cursor && e.i <= cursor) continue;
      if (played.has(e.i)) continue;
      entries.push(e);
    }
  }
  entries.sort((a, b) => (a.i < b.i ? -1 : a.i > b.i ? 1 : 0));
  if (entries.length === 0) return { play: [], skipped: 0, newest: null };
  const chosen = entries.slice(Math.max(0, entries.length - max));
  return {
    play: chosen.map((e) => ({ id: e.i, touch: CODE_TOUCH[e.t] })),
    skipped: entries.length - chosen.length,
    newest: entries[entries.length - 1].i,
  };
}
