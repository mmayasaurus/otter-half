// Closing a day: what is still open, the stored summary, and everything a day card shows. Pure.
import { GRACE_MS, SUMMARY_DAYS } from '../config';
import type { DayDoc, DayFinal, DayKey, FinalWord, FoundDoc, MemberId, Rank, Word } from '../types';
import { addDays } from './ring';
import { legalFinds, tideOf } from './score';

/** The Raft's first ring day. A changed time zone can move the founding past a day that was already played. */
export const firstDay = (founded: DayKey, played: readonly DayKey[]): DayKey => played.reduce((a, b) => (b < a ? b : a), founded);

export const FLAG = { req: 1, bloom: 2, deep: 4, raft: 8, assist: 16 } as const;

/** `keyAt` is the Raft's own day clock (raftDayKey). */
export function isClosed(dayKey: DayKey, at: number, keyAt: (ms: number) => DayKey): boolean {
  return keyAt(at) !== dayKey;
}
/** A claim already on its way at the rollover is still honoured. */
export function acceptsClaims(dayKey: DayKey, at: number, keyAt: (ms: number) => DayKey): boolean {
  return !isClosed(dayKey, at, keyAt) || !isClosed(dayKey, at - GRACE_MS, keyAt);
}

function flagsOf(f: FoundDoc): number {
  return (f.req ? FLAG.req : 0) | (f.bloom ? FLAG.bloom : 0) | (f.deep ? FLAG.deep : 0) | (f.raft ? FLAG.raft : 0) | (f.assist ? FLAG.assist : 0);
}

export function summarise(input: {
  letters: string;
  max: number;
  requiredCount: number;
  finds: readonly FoundDoc[];
  members: readonly MemberId[];
  soundings: boolean;
  closedAt: number;
  closedBy: MemberId;
}): DayDoc {
  const finds = legalFinds(input.finds, input.letters);
  // Everyone who found something, the known members first so that the order is the same on both phones.
  const members = [...new Set([...input.members, ...finds.map((f) => f.by)])].slice(0, 2);
  const joint = [members[0], members[1] ?? null] as const;
  const tide = tideOf(finds, input.max, { joint });
  const words = finds
    .filter((f) => members.includes(f.by))
    .map((f): FinalWord => [f.w, members.indexOf(f.by) as 0 | 1, flagsOf(f)]);
  return {
    v: 1, letters: input.letters, max: input.max, requiredCount: input.requiredCount,
    final: {
      n: input.finds.length, score: tide.score, pct: tide.pct, rank: tide.rank, members,
      counts: members.map((m) => tide.counts[m] ?? 0), points: members.map((m) => tide.points[m] ?? 0),
      words, soundings: input.soundings, closedAt: input.closedAt, closedBy: input.closedBy,
    },
  };
}

/** The found list as it was, rebuilt from a summary (times are gone; the order is kept). */
export function findsOf(final: DayFinal, score: (word: Word, bloom: boolean) => number): FoundDoc[] {
  return final.words.map(([w, finder, flags], i) => {
    const bloom = (flags & FLAG.bloom) !== 0;
    const by = final.members[finder];
    const other = final.members[1 - finder];
    return {
      w, by, at: i, pts: score(w, bloom), req: (flags & FLAG.req) !== 0,
      ...(bloom ? { bloom: true as const } : {}),
      ...(flags & FLAG.deep ? { deep: true as const } : {}),
      ...(flags & FLAG.raft ? { raft: true as const } : {}),
      ...(flags & FLAG.assist && other ? { assist: other } : {}),
    };
  });
}

export const longestFirst = (a: Word, b: Word): number => b.length - a.length || (a < b ? -1 : a > b ? 1 : 0);

/** Everyday words nobody found, longest first. */
export function unfound(required: readonly Word[], found: ReadonlySet<Word>): Word[] {
  return required.filter((w) => !found.has(w)).sort(longestFirst);
}

/** Closed days worth checking: the most recent ones always, older ones only while they lack a summary. */
export function daysToClose(today: DayKey, stored: readonly DayKey[], summarised: ReadonlySet<DayKey>, reach: number): DayKey[] {
  const recent = addDays(today, -SUMMARY_DAYS);
  const oldest = addDays(today, -reach);
  return stored
    .filter((d) => d < today && d >= oldest && (d >= recent || !summarised.has(d)))
    .sort((a, b) => (a < b ? 1 : -1));
}

/** Days whose found documents can go: long summarised and not yet tidied. */
export function daysToSweep(today: DayKey, days: readonly { id: DayKey; data: Pick<DayDoc, 'final' | 'swept'> | null }[], keepDays: number): DayKey[] {
  const limit = addDays(today, -keepDays);
  return days.filter((d) => d.id < limit && d.data?.final && !d.data.swept).map((d) => d.id).sort();
}

export interface CatchUp {
  words: number;
  /** set when the rank rose while I was away */
  rank: Rank | null;
}
/** What the partner did since this phone last showed the list. Null when there is nothing to tell. */
export function catchUp(finds: readonly FoundDoc[], seen: { rank: number; at: number } | null, partnerId: MemberId | null, rank: Rank): CatchUp | null {
  if (!partnerId) return null;
  const words = finds.filter((f) => f.by === partnerId && f.at > (seen?.at ?? 0)).length;
  if (words === 0) return null;
  return { words, rank: rank > Math.max(1, seen?.rank ?? 1) ? rank : null };
}
