import { describe, expect, it } from 'vitest';
import { doneFor, foldTrail, joinedPath, meetProblem, meetState, trailId, trailOf } from './meet';
import type { TrailDoc } from './meet';
import { MEET_SIDE_MAX } from './rules';
import type { Crossing } from './rules';

const X: Crossing = { v: 1, len: 4, tier: 'middle', start: 'wave', target: 'sand', par: 3, route: [], dictVersion: '', genVersion: 1 };
const lay = (...words: string[]): TrailDoc[] => words.map((w) => ({ w }));

it('folds a trail', () => {
  expect(foldTrail([...lay('save', 'sane'), { b: 1, e: 1 }, { w: 'cave' }])).toEqual({ path: ['save', 'cave'], steps: 4, backs: 1, ears: true });
  expect(foldTrail([])).toEqual({ path: [], steps: 0, backs: 0, ears: false });
});

it('reads a side in order and stops at a gap', () => {
  const docs = new Map<string, TrailDoc>([[trailId('m', 'n', 0), { w: 'save' }], [trailId('m', 'n', 2), { w: 'sane' }], [trailId('m', 'f', 0), { w: 'band' }]]);
  expect(trailId('m', 'n', 2)).toBe('m.n.02');
  expect(trailOf(docs, 'm', 'n')).toEqual([{ w: 'save' }]);
  expect(trailOf(docs, 'm', 'f')).toEqual([{ w: 'band' }]);
});

describe('meeting', () => {
  it('needs a stone from each', () => {
    expect(meetState(X, lay('save', 'sane'), [])).toMatchObject({ met: false, nearTip: 'sane', farTip: 'sand', total: 2 });
  });
  it('adds the paw link for tips one letter apart, and nothing for the same stone', () => {
    expect(meetState(X, lay('save'), lay('sane'))).toMatchObject({ met: true, total: 3 });
    expect(meetState(X, lay('save', 'sane'), lay('sane'))).toMatchObject({ met: true, total: 3 });
    expect(meetState(X, lay('save'), lay('band'))).toMatchObject({ met: false });
  });
  it('is spent when both have used every stone', () => {
    const idle: TrailDoc[] = Array.from({ length: MEET_SIDE_MAX }, (_, i) => (i % 2 ? { b: 1 } : { w: 'wane' }));
    expect(meetState(X, idle, idle)).toMatchObject({ met: false, spent: true });
    expect(meetState(X, idle, lay('band'))).toMatchObject({ spent: false });
  });
  it('writes the end once there is one', () => {
    expect(doneFor(X, lay('save'), [], 1, 'a')).toBeNull();
    expect(doneFor(X, lay('save'), [], 1, 'a', true)).toMatchObject({ kind: 'swam', n: 1, f: 0, total: 1 });
    const done = doneFor(X, lay('save'), [{ w: 'sane', e: 1 }], 9, 'a');
    expect(done).toEqual({ kind: 'met', n: 1, f: 1, total: 3, nearPath: ['save'], farPath: ['sane'], ears: true, at: 9, by: 'a' });
    expect(done && joinedPath(X, done)).toEqual(['save', 'sane', 'sand']);
    expect(joinedPath(X, { nearPath: ['save', 'sane'], farPath: ['sane'] })).toEqual(['save', 'sane', 'sand']);
  });
});

it('knows where a walker may not step', () => {
  const at = { myBank: 'wave', theirBank: 'sand', myPath: ['save', 'sane'] };
  expect(meetProblem('sand', at)).toBe('their-bank');
  expect(meetProblem('save', at)).toBe('repeat');
  expect(meetProblem('wave', at)).toBe('repeat');
  expect(meetProblem('band', at)).toBe('step');
  expect(meetProblem('same', at)).toBeNull();
});
