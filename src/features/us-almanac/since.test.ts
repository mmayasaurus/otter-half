import { describe, expect, it } from 'vitest';
import { changeLine, noteFor, recentlyMoved, reconcileNote, sinceProblem, type SinceNote } from './since';

const TODAY = '2026-12-25';
const DAY = 86_400_000;
const names = { meId: 'a', partnerId: 'b', partnerName: 'Sam' };
const note = (patch: Partial<SinceNote> = {}): SinceNote => ({ from: '2021-03-03', to: '2021-03-12', by: 'b', at: 0, n: 2, ...patch });

describe('sinceProblem', () => {
  it('accepts today and exactly 80 years back', () => {
    expect(sinceProblem(TODAY, TODAY)).toBeNull();
    expect(sinceProblem('1946-12-25', TODAY)).toBeNull();
  });
  it('turns away the rest', () => {
    expect(sinceProblem('', TODAY)).toBe('empty');
    expect(sinceProblem('2023-02-29', TODAY)).toBe('unreal');
    expect(sinceProblem('2026-12-26', TODAY)).toBe('future');
    expect(sinceProblem('1946-12-24', TODAY)).toBe('too-far');
  });
});

describe('reconcileNote', () => {
  it('has nothing to do while the note agrees', () => {
    expect(reconcileNote(null, null, 5)).toBeNull();
    expect(reconcileNote('2021-03-12', note(), 5)).toBeNull();
  });
  it('records a first set, a change and a clear made elsewhere, without a name', () => {
    expect(reconcileNote('2021-03-12', null, 5)).toEqual({ from: null, to: '2021-03-12', by: null, at: 5, n: 1 });
    expect(reconcileNote('2021-04-01', note(), 5)).toEqual({ from: '2021-03-12', to: '2021-04-01', by: null, at: 5, n: 3 });
    expect(reconcileNote(null, note(), 5)).toEqual({ from: '2021-03-12', to: null, by: null, at: 5, n: 3 });
  });
});

describe('changeLine', () => {
  it('names who changed it, or nobody', () => {
    expect(changeLine(note(), '2021-03-12', names, DAY)?.text).toMatch(/^Sam changed this from .*2021/);
    expect(changeLine(note({ by: 'a' }), '2021-03-12', names, DAY)?.text).toMatch(/^You changed this from/);
    expect(changeLine(note({ by: null }), '2021-03-12', names, DAY)?.text).toMatch(/^Changed from/);
  });
  it('shows for 14 days', () => {
    expect(changeLine(note(), '2021-03-12', names, 13 * DAY)).not.toBeNull();
    expect(changeLine(note(), '2021-03-12', names, 15 * DAY)).toBeNull();
  });
  it('is quiet about a first set, and about a note that is behind the date', () => {
    expect(changeLine(noteFor(null, '2021-03-12', 'b', null, 0), '2021-03-12', names, 1)).toBeNull();
    expect(changeLine(note(), '2022-01-01', names, 1)).toBeNull();
    expect(changeLine(null, null, names, 1)).toBeNull();
  });
  it('says when the date was cleared', () => {
    expect(changeLine(note({ to: null }), null, names, 1)?.text).toBe('Sam cleared the date');
    expect(changeLine(note({ to: null, by: null }), null, names, 1)?.text).toBe('The date was cleared');
  });
});

describe('recentlyMoved', () => {
  it('is about changes, not the first set, and lasts a week', () => {
    expect(recentlyMoved(null, 0)).toBe(false);
    expect(recentlyMoved(note({ n: 1 }), DAY)).toBe(false);
    expect(recentlyMoved(note(), 6 * DAY)).toBe(true);
    expect(recentlyMoved(note(), 7 * DAY)).toBe(false);
  });
});
