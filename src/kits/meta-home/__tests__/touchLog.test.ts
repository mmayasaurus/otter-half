import { describe, expect, it } from 'vitest';
import { advanceCursor, appendSeq, heardCursor, replayCaption, unplayedTouches } from '../logic';

const doc = (day: string, ...ids: string[]) => ({ day, seq: ids.map((i) => ({ i, t: 'c' as const })) });

describe('unplayedTouches', () => {
  it('drops everything at or before the cursor', () => {
    const r = unplayedTouches([doc('2026-12-24', '01', '02', '03')], '02', []);
    expect(r.play.map((p) => p.id)).toEqual(['03']);
    expect(r).toMatchObject({ skipped: 0, newest: '03' });
  });
  it('merges the two newest day docs in id order and ignores older ones', () => {
    const r = unplayedTouches([doc('2026-12-24', '05'), doc('2026-12-20', '01'), doc('2026-12-23', '03', '04')], null, []);
    expect(r.play.map((p) => p.id)).toEqual(['03', '04', '05']);
  });
  it('plays the newest five, or three', () => {
    const d = [doc('2026-12-24', '1', '2', '3', '4', '5', '6', '7')];
    expect(unplayedTouches(d, null, []).play.map((p) => p.id)).toEqual(['3', '4', '5', '6', '7']);
    expect(unplayedTouches(d, null, [], { max: 3 })).toMatchObject({ skipped: 4, newest: '7' });
  });
  it('skips what this phone already played', () => {
    expect(unplayedTouches([doc('2026-12-24', '1', '2')], null, new Set(['2'])).play.map((p) => p.id)).toEqual(['1']);
  });
  it('is quiet when there is nothing', () => {
    expect(unplayedTouches([], 'x', [])).toEqual({ play: [], skipped: 0, newest: null });
  });
});

it('the cursor never moves back', () => {
  expect(advanceCursor('05', '03')).toBe('05');
  expect(advanceCursor('05', null)).toBe('05');
  expect(advanceCursor(null, '03')).toBe('03');
});

it('keeps the newest twelve entries', () => {
  let seq = appendSeq(undefined, { i: '00', t: 'c' });
  for (let i = 1; i < 15; i += 1) seq = appendSeq(seq, { i: String(i).padStart(2, '0'), t: 'o' });
  expect(seq).toHaveLength(12);
  expect(seq[0].i).toBe('03');
});

it('writes one caption for a run', () => {
  expect(replayCaption(['chirp', 'chirp', 'coo'], 'Sam', 0)).toBe('2 chirps and a coo from Sam');
  expect(replayCaption(['whistle'], 'Sam', 2)).toBe('A whistle from Sam, and a few more');
});

describe('heardCursor', () => {
  const day = (...ids: string[]) => ({ day: '2026-06-10', seq: ids.map((i) => ({ i, t: 'c' as const })) });
  it('passes what was heard live, but never a bottle nobody heard', () => {
    expect(heardCursor([day('1', '2', '3')], null, new Set(['1', '2', '3']))).toBe('3');
    expect(heardCursor([day('1', '2', '3')], '1', new Set(['2']))).toBe('2');
    expect(heardCursor([day('1', '2', '3')], null, new Set(['2', '3']))).toBeNull();
    expect(heardCursor([day('1')], '1', new Set(['1']))).toBeNull();
    expect(heardCursor([], null, new Set())).toBeNull();
  });
});
