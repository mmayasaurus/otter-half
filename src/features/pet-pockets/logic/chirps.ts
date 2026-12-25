// Calls across the water: what may be sent, what is waiting to be heard, what a call is called. Pure.
import { OTTER_CALLS } from '@/kits/pet-otter-kit';
import {
  ANSWER_WINDOW_MS, CHIRPS_PER_MINUTE, CHIRP_DELETE_BATCH, CHIRP_DELETE_MS, CHIRP_KEEP_MS, CHIRP_WINDOW_MS, FAV_MAX,
  LIVE_AGE_MS, REEL_MAX,
} from '../limits';
import type { ChirpDoc, MeaningDoc, MemberId, OtterCall, Row } from '../types';

const DEFAULTS = new Map(OTTER_CALLS.map((c) => [c.id, c.label]));
export const isCall = (value: unknown): value is OtterCall => typeof value === 'string' && DEFAULTS.has(value as OtterCall);
export const defaultLabel = (call: OtterCall): string => DEFAULTS.get(call) ?? call;

export type Meanings = ReadonlyMap<string, MeaningDoc>;
/** The couple's own meaning, or the otter kit's label. */
export const labelFor = (call: OtterCall, meanings: Meanings): string => meanings.get(call)?.text || defaultLabel(call);

export interface PendingChirp { id: string; call: OtterCall; at: number; re?: string }

/** Unheard calls to me, oldest first. Only the newest five; anything older is skipped without a word. */
export function pendingChirps(chirps: readonly Row<ChirpDoc>[], meId: MemberId, heard: string | undefined, nowMs: number): PendingChirp[] {
  return chirps
    .filter(({ id, data: c }) => c.to === meId && isCall(c.call) && (heard === undefined || id > heard) && nowMs - c.at <= CHIRP_KEEP_MS)
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .slice(-REEL_MAX)
    .map(({ id, data: c }) => ({ id, call: c.call, at: c.at, ...(c.re ? { re: c.re } : {}) }));
}

/** Calls old enough to tidy away. Age only, so the clean-up says nothing about who heard what. */
export function staleChirpIds(chirps: readonly Row<ChirpDoc>[], nowMs: number): string[] {
  return chirps.filter((c) => nowMs - c.data.at > CHIRP_DELETE_MS).map((c) => c.id).slice(0, CHIRP_DELETE_BATCH);
}

/** Six calls in any rolling minute. `waitMs` is how long until the next one is possible. */
export function canChirp(sentAts: readonly number[], nowMs: number): { ok: boolean; waitMs: number } {
  const recent = sentAts.filter((at) => nowMs - at < CHIRP_WINDOW_MS).sort((a, b) => a - b);
  if (recent.length < CHIRPS_PER_MINUTE) return { ok: true, waitMs: 0 };
  // With more than six in the window (two devices), all but five have to age out first.
  const gate = recent[recent.length - CHIRPS_PER_MINUTE] as number;
  return { ok: false, waitMs: Math.max(1, gate + CHIRP_WINDOW_MS - nowMs) };
}

export interface HeardLive { id: string; finishedAt: number }
export const wasLive = (at: number, startedAt: number): boolean => startedAt - at <= LIVE_AGE_MS;
/** The call an outgoing one answers, if any. */
export const answerTo = (heard: HeardLive | null, nowMs: number): string | undefined =>
  heard && nowMs - heard.finishedAt <= ANSWER_WINDOW_MS ? heard.id : undefined;
/** Is this incoming call an answer to one I sent moments ago? */
export function answersMine(re: string | undefined, chirps: readonly Row<ChirpDoc>[], meId: MemberId, nowMs: number): boolean {
  if (!re) return false;
  const mine = chirps.find((c) => c.id === re);
  return mine !== undefined && mine.data.from === meId && nowMs - mine.data.at <= LIVE_AGE_MS;
}

/** Most recent first, no repeats, three kept. */
export const nextFav = (fav: readonly OtterCall[] | undefined, call: OtterCall): OtterCall[] =>
  [call, ...(fav ?? []).filter((c) => c !== call && isCall(c))].slice(0, FAV_MAX);
const FIRST_FAVS: OtterCall[] = ['chirp', 'coo', 'hum'];
/** The widget's three quick calls: my own, topped up with the defaults. */
export const quickCalls = (fav: readonly OtterCall[] | undefined): OtterCall[] =>
  [...new Set([...(fav ?? []).filter(isCall), ...FIRST_FAVS])].slice(0, FAV_MAX);

export const isQuiet = (quietUntil: number | null | undefined, nowMs: number): boolean => typeof quietUntil === 'number' && quietUntil > nowMs;
