// The words on the bait: cleaning a typed fake, the truth check, and making every option look alike (spec 4.2, 4.3).
import { closeEnough, normalizeGuess } from '@/kits/party-play-kit';
import { FAKE_MAX } from '../config';
import type { FactSnap } from './types';

export type FakeCheck = 'ok' | 'empty' | 'long' | 'taken';
export type CheckedFact = Pick<FactSnap, 'answer' | 'alts' | 'decoys'>;
export type StyledFact = Pick<FactSnap, 'style' | 'kind'>;

export const lengthOf = (text: string): number => Array.from(text).length;

/** Whitespace in order, no control characters. */
export function tidy(text: string): string {
  return text.replace(/\s+/gu, ' ').replace(/\p{Cc}/gu, '').trim();
}

export function cleanFake(text: string): string {
  return tidy(text).replace(/[.!?,;:]+$/u, '').trim();
}

/** Never says what it collided with, and the screen does not either: that would give the truth away. */
export function checkFake(text: string, fact: CheckedFact): FakeCheck {
  const clean = cleanFake(text);
  if (clean === '') return 'empty';
  if (lengthOf(clean) > FAKE_MAX) return 'long';
  if (closeEnough(clean, fact.answer, fact.alts) || fact.decoys.some((d) => closeEnough(clean, d))) return 'taken';
  return 'ok';
}

const key = (text: string): string => normalizeGuess(text).replace(/ /g, '') || text.trim();

export function sameText(a: string | null, b: string | null): boolean {
  return a !== null && b !== null && key(a) === key(b);
}

/** Typed fakes and house options in one letter case, so nothing betrays who wrote what. */
export function styleOption(raw: string, fact: StyledFact): string {
  const text = cleanFake(raw);
  if (fact.kind === 'number') {
    const digits = normalizeGuess(text);
    if (/^\d+$/.test(digits)) return digits;
  }
  const lower = text.toLowerCase();
  if (fact.style === 'lower') return lower;
  return lower.replace(/(^|[\s-])(\p{L})/gu, (_, gap: string, letter: string) => gap + letter.toUpperCase());
}
