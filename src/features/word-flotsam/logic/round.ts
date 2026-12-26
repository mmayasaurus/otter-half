// One player's haul: taking words in, keeping them on this phone, and turning them into a sealed entry and a ghost.
import type { GhostEvent, GhostRun } from '@/kits/word-duo-kit';
import { ENTRY_BYTES, SUBMIT_GRACE_MS } from '../config';
import { isCatch } from './rack';
import { points, rawScore } from './score';
import type { FlotsamEntry, Haul, MemberId } from './types';

export const EMPTY_HAUL: Haul = { words: [], raw: 0, catchAt: null, ghost: [] };

/** Is a word handed in at this moment still in time? */
export const inTime = (at: number, startedAt: number, endsAt: number | null): boolean =>
  at >= startedAt && (endsAt === null || at <= endsAt + SUBMIT_GRACE_MS);

export interface Accepted {
  haul: Haul;
  points: number;
  /** 'first' plays the big moment; 'more' is a further whole word on the same rack. */
  caught: 'first' | 'more' | null;
}

/** Adds an accepted word. A word that is already in changes nothing. */
export function accept(haul: Haul, word: string, elapsedMs: number): Accepted {
  if (haul.words.includes(word)) return { haul, points: 0, caught: null };
  const last = haul.ghost.at(-1)?.t ?? 0;
  const t = Math.max(last, Math.round(elapsedMs), 0);
  const worth = points(word);
  const raw = haul.raw + worth;
  const caught = !isCatch(word) ? null : haul.catchAt === null ? 'first' : 'more';
  const ghost: GhostEvent[] = [...haul.ghost, { t, k: 'w', v: worth, s: raw }];
  if (caught === 'first') ghost.push({ t, k: 'c', s: raw });
  return { haul: { words: [...haul.words, word], raw, catchAt: caught === 'first' ? t : haul.catchAt, ghost }, points: worth, caught };
}

const isEvent = (e: unknown): e is GhostEvent => typeof e === 'object' && e !== null && typeof (e as GhostEvent).t === 'number' && typeof (e as GhostEvent).k === 'string';

/** Reads a stored haul. The words are what counts; the rest is worked out again where it does not fit. */
export function readHaul(value: unknown): Haul | null {
  if (typeof value !== 'object' || value === null) return null;
  const { words, catchAt, ghost } = value as Partial<Record<keyof Haul, unknown>>;
  if (!Array.isArray(words)) return null;
  const list = [...new Set(words.filter((w): w is string => typeof w === 'string' && /^[a-z]+$/.test(w)))];
  const events = Array.isArray(ghost) ? ghost.filter(isEvent) : [];
  return { words: list, raw: rawScore(list), catchAt: typeof catchAt === 'number' ? catchAt : list.some(isCatch) ? (events.at(-1)?.t ?? 0) : null, ghost: events };
}

const bytes = (value: unknown): number => new TextEncoder().encode(JSON.stringify(value)).length;

export function buildEntry(haul: Haul, meta: Pick<FlotsamEntry, 'startedAt' | 'endedAt' | 'endedBy' | 'dictVersion'>): FlotsamEntry {
  const entry: FlotsamEntry = { v: 1, words: [...haul.words], raw: haul.raw, catchAt: haul.catchAt, ...meta };
  // Beyond roughly 220 words the kit's envelope is full: the cheapest finds make way.
  while (bytes(entry) > ENTRY_BYTES && entry.words.length > 0) {
    const shortest = Math.min(...entry.words.map((w) => w.length));
    entry.words.splice(entry.words.map((w) => w.length).lastIndexOf(shortest), 1);
    entry.raw = rawScore(entry.words);
  }
  return entry;
}

/** The run as times and running totals, never words, so it may be raced before the reveal. */
export function buildGhost(haul: Haul, by: MemberId, durationMs: number): GhostRun {
  const last = haul.ghost.at(-1)?.t ?? 0;
  return { by, events: [...haul.ghost], durationMs: Math.max(last, Math.round(durationMs)), finalScore: haul.raw };
}
