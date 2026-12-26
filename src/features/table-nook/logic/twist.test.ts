import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import { CATALOG, entry } from './fixtures';
import { isoWeekUTC, twistFor, twistList, twistTag, weekIndex } from './twist';
import type { Shuffle, Twist } from './twist';

const real: Shuffle = (items, seed) => rng(seed).shuffle([...items]);
/** Rotates by the cycle number: easy to follow by hand. */
const rotate: Shuffle = (items, seed) => {
  const n = items.length;
  const by = ((Number(seed.split(':')[1]) % n) + n) % n;
  return [...items.slice(by), ...items.slice(0, by)];
};
const twists = (...games: string[]): Twist[] => games.map((game, i) => ({ game, presetId: `p${i}`, presetTitle: `P${i}` }));

describe('weeks', () => {
  it('names ISO weeks in UTC', () => {
    expect(isoWeekUTC(Date.UTC(2026, 11, 25))).toBe('2026-W52');
    expect(isoWeekUTC(Date.UTC(2027, 0, 1))).toBe('2026-W53');
    expect(isoWeekUTC(Date.UTC(2027, 0, 4))).toBe('2027-W01');
    expect(isoWeekUTC(Date.UTC(2027, 0, 18))).toBe('2027-W03');
    expect(twistTag(Date.UTC(2027, 0, 18))).toBe('twist:2027-W03');
  });

  it('turns exactly at Monday midnight UTC', () => {
    const monday = Date.UTC(2027, 0, 4);
    expect(weekIndex(monday) - weekIndex(monday - 1)).toBe(1);
    expect(weekIndex(monday + 7 * 86_400_000 - 1)).toBe(weekIndex(monday));
    expect(weekIndex(Date.UTC(1970, 0, 5))).toBe(0);
  });
});

describe('the twist', () => {
  it('lists twist presets by game and id', () => {
    const e = [
      entry('table-b', { presets: [{ id: 'z', title: 'Z', kind: 'twist' }, { id: 'q', title: 'Q', kind: 'quick' }, { id: 'a', title: 'A', kind: 'twist' }] }),
      entry('table-a', { presets: [{ id: 'm', title: 'M', kind: 'twist' }] }),
    ];
    expect(twistList(e).map((t) => `${t.game}/${t.presetId}`)).toEqual(['table-a/m', 'table-b/a', 'table-b/z']);
    expect(twistList(CATALOG).length).toBeGreaterThan(2);
  });

  it('none without twists, always the same one with one', () => {
    expect(twistFor(5, [], real)).toBeNull();
    const [only] = twists('table-a');
    expect([0, 1, 2, 99].map((i) => twistFor(i, [only!], real))).toEqual([only, only, only, only]);
  });

  it.each([['real', real], ['rotating', rotate]])('%s shuffle: every twist once per cycle, never the same game twice running', (_, shuffle) => {
    for (const list of [twists('a', 'b'), twists('a', 'b', 'c'), twists('a', 'b', 'c', 'd', 'e', 'f', 'g'), twistList(CATALOG)]) {
      const games = new Set(list.map((t) => t.game));
      const weeks = Array.from({ length: list.length * 30 }, (_x, i) => twistFor(i, list, shuffle)!);
      for (let c = 0; c < 30; c++) expect(new Set(weeks.slice(c * list.length, (c + 1) * list.length)).size).toBe(list.length);
      if (games.size === list.length) weeks.forEach((w, i) => i > 0 && expect(w.game).not.toBe(weeks[i - 1]!.game));
      expect(weeks).toEqual(weeks.map((_w, i) => twistFor(i, list, shuffle)));
    }
  });
});
