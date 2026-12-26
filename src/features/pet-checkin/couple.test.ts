import { describe, expect, it } from 'vitest';
import { coupleView } from './couple';
import { addDays } from './days';
import type { SeaState, SharedRow } from './types';

const TODAY = '2026-06-20';
let n = 0;
const s = (by: string, ago: number, state: SeaState, word?: string): SharedRow => {
  const id = `e${String(++n).padStart(3, '0')}`;
  return { v: 1, id, by, day: addDays(TODAY, -ago), at: 1_000_000 - ago * 1000 + n, state, tags: [], wish: 'nothing', ...(word ? { word } : {}) };
};
const view = (rows: SharedRow[]) => coupleView(rows, TODAY, ['b', 'a']);

describe('coupleView', () => {
  it('needs three recent shares from each', () => {
    const a = [s('a', 1, 'still'), s('a', 2, 'still'), s('a', 3, 'still')];
    expect(view([...a, s('b', 1, 'still'), s('b', 2, 'still')])).toBeNull();
    expect(view([...a, s('b', 1, 'still'), s('b', 2, 'still'), s('b', 28, 'still')])).toBeNull();
    expect(view([...a, s('b', 1, 'still'), s('b', 2, 'still'), s('b', 27, 'still')])).not.toBeNull();
  });
  it('reads the same on both phones and names nobody', () => {
    const rows = [s('a', 1, 'still'), s('a', 2, 'foggy'), s('a', 3, 'still'), s('b', 1, 'choppy'), s('b', 2, 'still'), s('b', 4, 'still')];
    const one = coupleView(rows, TODAY, ['a', 'b']);
    expect(coupleView(rows, TODAY, ['b', 'a'])).toEqual(one);
    expect(one?.days).toEqual([{ day: '2026-06-19', states: ['still', 'choppy'] }, { day: '2026-06-18', states: ['foggy', 'still'] }]);
    expect(one?.sentence).toBe('Between you, the shared water has been mostly still.');
    expect(JSON.stringify(one)).not.toContain('"by"');
  });
  it('caps the ribbon at the sixteen newest, oldest first', () => {
    const rows = Array.from({ length: 20 }, (_, i) => s(i % 2 ? 'a' : 'b', 20 - i, i < 4 ? 'foggy' : 'still'));
    const out = view(rows);
    expect(out?.ribbon.map((r) => r.id)).toEqual(rows.slice(4).map((r) => r.id));
  });
  it('a tie for the lead is a mix', () => {
    const rows = [s('a', 1, 'still'), s('a', 2, 'still'), s('a', 3, 'still'), s('b', 1, 'foggy'), s('b', 2, 'foggy'), s('b', 3, 'foggy')];
    expect(view(rows)?.sentence).toContain('a real mix');
  });
  it('names the latest word both reached for, own words included', () => {
    const rows = [s('a', 1, 'still', 'at-ease'), s('a', 2, 'still', 'Wobbly'), s('a', 3, 'still', 'calm'), s('b', 1, 'still', 'wobbly'), s('b', 5, 'still', 'at-ease'), s('b', 6, 'still')];
    expect(view(rows)?.word).toBe('wobbly');
    expect(view(rows.slice(0, 3).concat(s('b', 1, 'still', 'low'), s('b', 5, 'still'), s('b', 6, 'still')))?.word).toBeNull();
  });
});
