// Warm Fuzzies: what melts each of you (spec 4.7). Pure. Low ratings and guesses that missed never leave this file.
import { seeded } from '@/kits/party-play-kit';
import type { FloatAnswer, Gesture, Rating, Warm } from '../types';

export const MAX_SHOWN = 5;
export const MAX_DISCOVERIES = 2;
export const MIN_RATED = 3;

export type WarmMap = Record<string, Warm>;

/** Items rated at least as high as the third-highest rating, and never below "Lovely". */
export function topSet(gestures: readonly Gesture[], r: Record<string, Rating>): string[] {
  const rated = gestures.filter((g) => r[g.id] !== undefined);
  const third = rated.map((g) => r[g.id]!).sort((a, b) => b - a)[2] ?? 0;
  const bar = Math.max(2, third);
  return rated.filter((g) => r[g.id]! >= bar).sort((a, b) => r[b.id]! - r[a.id]!).map((g) => g.id);
}

export const shownOf = (w: Warm): string[] => w.top.slice(0, MAX_SHOWN);

/** Shown warmers the partner did not name. Nothing when the partner made no guess. */
export function discoveriesOf(w: Warm, partner: Warm): string[] {
  if (!partner.guess) return [];
  return shownOf(w).filter((id) => !partner.guess!.includes(id)).slice(0, MAX_DISCOVERIES);
}

export interface WarmAnswers { rate: FloatAnswer | null | undefined; guess: FloatAnswer | null | undefined }

export function buildWarm(gestures: readonly Gesture[], answers: Record<string, WarmAnswers>, seed: string): WarmMap {
  const ids = Object.keys(answers).sort();
  const warm: WarmMap = {};
  for (const id of ids) {
    const { rate } = answers[id]!;
    const own = rate?.k === 'rate' ? rate.own?.trim() : undefined;
    warm[id] = { top: rate?.k === 'rate' ? topSet(gestures, rate.r) : [], ...(own ? { own } : {}) };
  }
  for (const id of ids) {
    const other = warm[ids.find((x) => x !== id)!];
    const { guess } = answers[id]!;
    if (other && guess?.k === 'guess') warm[id]!.guess = guess.top.filter((g) => other.top.includes(g));
  }
  for (const id of ids) {
    const other = warm[ids.find((x) => x !== id)!];
    if (!other) continue;
    const fresh = discoveriesOf(other, warm[id]!);
    const list = fresh.length ? fresh : shownOf(other);
    if (list.length) warm[id]!.tryId = list[seeded(`${seed}:${id}`).int(0, list.length - 1)]!;
  }
  return warm;
}

export interface FuzzyChat { gesture: string; whose: string }

/** Up to three: new discoveries first, taking turns, then what sits on top for each. */
export function fuzzyChats(warm: WarmMap, max = 3): FuzzyChat[] {
  const [a, b] = Object.keys(warm).sort();
  if (!a || !b) return [];
  const fresh: Record<string, string[]> = { [a]: discoveriesOf(warm[a]!, warm[b]!), [b]: discoveriesOf(warm[b]!, warm[a]!) };
  const all: FuzzyChat[] = [];
  for (let i = 0; i < MAX_DISCOVERIES; i++) for (const whose of [a, b]) if (fresh[whose]![i]) all.push({ gesture: fresh[whose]![i]!, whose });
  for (const whose of [a, b]) if (warm[whose]!.top[0]) all.push({ gesture: warm[whose]!.top[0]!, whose });
  return all.filter((c, i) => all.findIndex((x) => x.gesture === c.gesture) === i).slice(0, max);
}
