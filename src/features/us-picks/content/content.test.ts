import { describe, expect, it } from 'vitest';
import { AFTER_TIDE, BEFORE_TIDE, DRUM_ROLL, ERRORS, MY_HALF, NOTHING_CROSSED, QUESTIONS, STRIKE, THEIR_HALF } from '../copy';
import { norm } from '../logic/options';
import { decks } from './index';

const COUNTS = { food: 40, takeaway: 24, film: 30, cozy: 40, weekend: 36, chores: 24 };
const nums = (deck: string, list: number[]): string[] => list.map((n) => `${deck}-${String(n).padStart(3, '0')}`);

describe('validateDecks', () => {
  it('ships every deck in full', () => {
    expect(Object.fromEntries(decks.map((d) => [d.id, d.cards.length]))).toEqual(COUNTS);
  });
  it.each(decks)('$id: ids, titles, emoji and hints are sound', (deck) => {
    expect(new Set(deck.cards.map((c) => c.id)).size).toBe(deck.cards.length);
    expect(new Set(deck.cards.map((c) => norm(c.title))).size).toBe(deck.cards.length);
    expect(new Set(deck.cards.map((c) => norm(c.hint))).size).toBe(deck.cards.length);
    for (const c of deck.cards) {
      expect(c.id).toMatch(new RegExp(`^${deck.id}-\\d{3}$`));
      expect(norm(c.title), c.id).not.toBe('');
      expect(c.title.length, c.title).toBeLessThanOrEqual(28);
      expect(c.hint.trim().length, c.id).toBeGreaterThan(5);
      expect(c.hint.length, c.hint).toBeLessThanOrEqual(60);
      expect(c.emoji, c.id).toMatch(/\p{Extended_Pictographic}/u);
    }
  });
  it('has enough for people who are apart', () => {
    const cozy = decks.find((d) => d.id === 'cozy')!.cards;
    expect(cozy.filter((c) => c.apart).length).toBeGreaterThanOrEqual(24);
    expect(decks.find((d) => d.id === 'chores')!.cards.every((c) => c.apart === false)).toBe(true);
    for (const d of decks.filter((x) => ['cozy', 'weekend', 'chores'].includes(x.id))) for (const c of d.cards) expect(c.apart, c.id).toBeDefined();
  });
  it('has dinners without meat and dinners without patience', () => {
    const food = new Set(decks[0]!.cards.map((c) => c.id));
    const meatFree = nums('food', [3, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15, 16, 20, 25, 30, 31, 32, 33, 36, 39]);
    const quick = nums('food', [3, 6, 7, 8, 18, 20, 21, 25, 31, 35, 38]);
    expect(meatFree.length).toBeGreaterThanOrEqual(14);
    expect(quick.length).toBeGreaterThanOrEqual(8);
    for (const id of [...meatFree, ...quick]) expect(food.has(id), id).toBe(true);
  });
});

describe('the small talk', () => {
  it('has the promised number of lines, all different', () => {
    const lists = [QUESTIONS, MY_HALF, THEIR_HALF, BEFORE_TIDE, AFTER_TIDE, DRUM_ROLL, NOTHING_CROSSED];
    expect(lists.map((l) => l.length)).toEqual([10, 6, 4, 5, 6, 6, 4]);
    for (const l of lists) expect(new Set(l).size).toBe(l.length);
  });
  it('never nags, never keeps score, never says "shell"', () => {
    const all = [
      QUESTIONS, MY_HALF, THEIR_HALF, BEFORE_TIDE, AFTER_TIDE, DRUM_ROLL, NOTHING_CROSSED, Object.values(STRIKE), Object.values(ERRORS),
      decks.flatMap((d) => d.cards.flatMap((c) => [c.title, c.hint])),
    ].flat();
    for (const line of all) expect(line).not.toMatch(/waiting on|hasn['’]t|\bloser|\bwinner|\bshell/i);
  });
});
