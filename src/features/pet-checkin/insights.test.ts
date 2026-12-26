import { describe, expect, it } from 'vitest';
import { PLAIN_CLOSINGS, SOFT_CLOSINGS, WEEK_OPENINGS } from './content/insightCopy';
import { addDays } from './days';
import { brighterWith, buildRows, composeWeekly, dayTone, factorSentence, inWindow, isReady, ribbon, stateMix } from './insights';
import type { DayRow } from './insights';
import type { Entry, SeaState } from './types';

const row = (i: number, bright: boolean, tags: string[] = [], care: string[] = []): DayRow =>
  ({ day: addDays('2026-01-01', i), tone: bright ? 'bright' : 'rough', tags: new Set(tags), care: new Set(care) });
/** `w` days with the tag (`bw` bright), `o` without (`bo` bright). */
const rows = (tag: string, w: number, bw: number, o: number, bo: number): DayRow[] => [
  ...Array.from({ length: w }, (_, i) => row(i, i < bw, [tag])),
  ...Array.from({ length: o }, (_, i) => row(w + i, i < bo)),
];
const e = (day: string, state: SeaState, over: Partial<Entry> = {}): Entry => ({
  v: 1, day, at: Date.parse(`${day}T10:00:00Z`), x: state === 'sparkling' || state === 'still' ? 0.6 : -0.6, y: 0.5, state, tags: [], share: 'me', ...over,
});

describe('dayTone', () => {
  it('switches at 0.15 on both sides', () => {
    expect(dayTone([0.15])).toBe('bright');
    expect(dayTone([0.14])).toBe('mixed');
    expect(dayTone([-0.14])).toBe('mixed');
    expect(dayTone([-0.15])).toBe('rough');
    expect(dayTone([0.6, -0.6])).toBe('mixed');
  });
});

describe('window and threshold', () => {
  it('holds sixty days including today', () => {
    const list = [e('2026-03-10', 'still'), e(addDays('2026-03-10', -59), 'still'), e(addDays('2026-03-10', -60), 'still'), e('2026-03-11', 'still')];
    expect(inWindow(list, '2026-03-10')).toHaveLength(2);
  });
  it('needs 14 entries on 7 days', () => {
    const make = (n: number, days: number) => Array.from({ length: n }, (_, i) => ({ day: addDays('2026-01-01', i % days) }));
    expect(isReady(make(14, 7))).toBe(true);
    expect(isReady(make(13, 7))).toBe(false);
    expect(isReady(make(14, 6))).toBe(false);
  });
});

describe('brighterWith', () => {
  it('reproduces the worked example', () => {
    const [stat, ...rest] = brighterWith(rows('outside', 9, 7, 14, 6));
    expect(rest).toEqual([]);
    expect(stat).toMatchObject({ id: 'outside', kind: 'tag', withDays: 9, brightWith: 7, withoutDays: 14, brightWithout: 6, strength: 'a-bit' });
    expect(stat.lift).toBeCloseTo(0.349, 3);
    expect(factorSentence(stat)).toBe('Days with **Got outside** leaned a little brighter: 7 of 9, against 6 of 14 without.');
  });
  it('says nothing when any single minimum is not met', () => {
    expect(brighterWith(rows('outside', 5, 5, 4, 0), { minWithout: 4 })).toEqual([]); // 9 rows in all
    expect(brighterWith(rows('outside', 4, 4, 10, 0))).toEqual([]); // with
    expect(brighterWith(rows('outside', 10, 10, 4, 0))).toEqual([]); // without
    expect(brighterWith(rows('outside', 5, 3, 10, 0))).toEqual([]); // bright with
    expect(brighterWith(rows('outside', 10, 6, 10, 5))).toEqual([]); // lift 0.10
  });
  it('calls a strong lift "often"', () => {
    expect(brighterWith(rows('made', 6, 6, 6, 1))[0].strength).toBe('often');
  });
  it('sorts by lift, then days, then id, and stops at three', () => {
    const days = Array.from({ length: 20 }, (_, i) => row(i, i < 8, i < 8 ? ['b', 'a', 'c', 'd'] : i === 8 ? ['d'] : []));
    expect(brighterWith(days).map((s) => s.id)).toEqual(['a', 'b', 'c']);
  });
  it('never counts the check-in itself as a companion', () => {
    const care = new Map(Array.from({ length: 12 }, (_, i) => [addDays('2026-01-01', i), new Set(i < 6 ? ['checkin', 'breath'] : ['checkin'])] as const));
    const built = buildRows(Array.from({ length: 12 }, (_, i) => e(addDays('2026-01-01', i), i < 6 ? 'still' : 'foggy')), care);
    expect(built[0].care.has('checkin')).toBe(false);
    expect(brighterWith(built).map((s) => s.id)).toEqual(['breath']);
    expect(brighterWith(Array.from({ length: 12 }, (_, i) => row(i, i < 6, [], i < 6 ? ['checkin'] : [])))).toEqual([]);
  });
});

describe('stateMix and ribbon', () => {
  const mix = (...states: SeaState[]) => stateMix(states.map((state) => ({ state }))).sentence;
  it('names the dominant water', () => {
    expect(mix('still', 'still', 'still', 'sparkling')).toBe('Mostly still water, with some sparkle.');
    expect(mix('still', 'still', 'still', 'still', 'still', 'foggy')).toBe('Mostly still water lately.');
    expect(mix('still', 'foggy')).toBe('A real mix lately.');
  });
  it('draws only days with entries, oldest first', () => {
    const list = [e('2026-03-10', 'foggy'), e('2026-03-01', 'still'), e('2026-01-01', 'still')];
    expect(ribbon(list, '2026-03-10')).toEqual([{ day: '2026-03-01', state: 'still' }, { day: '2026-03-10', state: 'foggy' }]);
  });
});

describe('composeWeekly', () => {
  const week = (states: SeaState[], over: Partial<Entry> = {}) => states.map((s, i) => e(addDays('2026-03-02', i), s, over));
  it('stays quiet under three entries', () => {
    expect(composeWeekly({ weekKey: '2026-W10', memberId: 'a', entries: week(['still', 'still']) })).toBeNull();
  });
  it('prints the same words on both devices', () => {
    const input = { weekKey: '2026-W10', memberId: 'a', entries: week(['still', 'still', 'foggy'], { word: 'at-ease', tags: ['outside'] }) };
    const out = composeWeekly(input);
    expect(out).toEqual(composeWeekly(input));
    expect(WEEK_OPENINGS.still).toContain(out?.sentences[0]);
    expect(out?.sentences[1]).toContain('at ease');
    expect(out?.sentences[1]).toContain('3');
    expect(out?.sentences[2]).toMatch(/got outside/i);
    expect(PLAIN_CLOSINGS).toContain(out?.sentences.at(-1));
  });
  it('closes softly after a rough week and calls a tie mixed', () => {
    const rough = composeWeekly({ weekKey: '2026-W10', memberId: 'a', entries: week(['choppy', 'foggy', 'choppy']) });
    expect(rough?.soft).toBe(true);
    expect(SOFT_CLOSINGS).toContain(rough?.sentences.at(-1));
    const tie = composeWeekly({ weekKey: '2026-W10', memberId: 'a', entries: week(['choppy', 'still', 'foggy']) });
    expect(WEEK_OPENINGS.mixed).toContain(tie?.sentences[0]);
  });
});

describe('factorSentence', () => {
  const stat = (brightWith: number, withDays: number, brightWithout: number, withoutDays: number, strength: 'often' | 'a-bit' = 'often') =>
    factorSentence({ id: 'work', kind: 'tag', brightWith, withDays, brightWithout, withoutDays, lift: 0.4, strength });
  it('says "more often than not" only when that is true', () => {
    expect(stat(8, 11, 2, 9)).toBe('Days with **Work** were brighter more often than not: 8 of 11, against 2 of 9 without.');
    expect(stat(4, 11, 0, 9)).toBe('Days with **Work** were brighter more often than the others: 4 of 11, against 0 of 9 without.');
    expect(stat(5, 10, 0, 9)).not.toContain('than not');
    expect(stat(7, 9, 6, 14, 'a-bit')).toContain('leaned a little brighter: 7 of 9');
  });
});
