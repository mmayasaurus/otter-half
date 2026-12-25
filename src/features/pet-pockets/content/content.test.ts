import { describe, expect, it } from 'vitest';
import { OTTER_CALLS } from '@/kits/pet-otter-kit';
import { COUPON_MAX, MEANING_MAX, NOTE_MAX } from '../limits';
import { textLength } from '../logic/text';
import { JAR_PROMPTS, OTTER_IDS, OTTER_LINES } from './jar';
import { MEANING_IDEAS } from './meanings';
import { COUPON_IDEAS, NOTE_OPENERS } from './paper';
import { S } from './strings';

const flat = (v: unknown): string[] => (typeof v === 'string' ? [v] : typeof v === 'function' ? [String((v as (...a: string[]) => string)('Robin', 'Kombu', 'note'))]
  : v && typeof v === 'object' ? Object.values(v).flatMap(flat) : []);
const BANNED = /\b(streaks?|missed|failed|lapsed|forgot|overdue|lonely|come back|should|must|pets?)\b/i;

describe('content', () => {
  it('three short meanings for each of the ten calls, all different', () => {
    expect(Object.keys(MEANING_IDEAS).sort()).toEqual(OTTER_CALLS.map((c) => c.id).sort());
    const all = Object.values(MEANING_IDEAS).flat();
    expect(new Set(all).size).toBe(30);
    for (const m of all) expect(textLength(m)).toBeLessThanOrEqual(MEANING_MAX);
  });
  it('twelve openers with room left to finish them, sixteen coupons', () => {
    expect(new Set(NOTE_OPENERS).size).toBe(12);
    for (const o of NOTE_OPENERS) expect(textLength(o)).toBeLessThan(NOTE_MAX / 2);
    expect(new Set(COUPON_IDEAS).size).toBe(16);
    for (const c of COUPON_IDEAS) expect(textLength(c)).toBeLessThanOrEqual(Math.min(60, COUPON_MAX));
  });
  it('twenty-four otter lines with stable ids, twelve prompts', () => {
    expect(OTTER_IDS).toEqual(Array.from({ length: 24 }, (_, i) => `o${String(i + 1).padStart(2, '0')}`));
    expect(new Set(OTTER_LINES.map((l) => l.text)).size).toBe(24);
    for (const l of OTTER_LINES) expect(textLength(l.text)).toBeLessThanOrEqual(110);
    expect(new Set(JAR_PROMPTS).size).toBe(12);
  });
  it('keeps to the voice of the Cove', () => {
    const everything = [...Object.values(MEANING_IDEAS).flat(), ...NOTE_OPENERS, ...COUPON_IDEAS, ...OTTER_LINES.map((l) => l.text), ...JAR_PROMPTS, ...flat(S)];
    expect(everything.filter((t) => BANNED.test(t))).toEqual([]);
  });
});
