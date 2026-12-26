import { describe, expect, it } from 'vitest';
import { quiz as fuzzies } from '../content/fuzzies';
import { quiz as trips } from '../content/trips';
import { GUESS_STEP, RATE_STEP } from '../types';
import type { StoredReading } from '../types';
import { pack, pick, rank, slide, stepsOf, toss } from './fixtures';
import { BLANK, buildReading, earlierOf, needsBlanking, visibleReadings } from './reading';
import type { SavedReading } from './reading';

const steps = stepsOf(trips);
const session = { config: { v: 1 as const, quizId: 'float-0002', quizRev: 1 }, steps, seed: 'seed' };
const a = pack(steps, 'ma', { 'trips.q02': slide(80), 'trips.q07': toss('a'), 'trips.q10': [pick('b'), 'always'], 'trips.q01': pick('a') }, 500);
const b = pack(steps, 'mb', { 'trips.q02': slide(30), 'trips.q07': toss('b'), 'trips.q10': pick('a'), 'trips.q04': rank('a', 'c', 'd') }, 900);

describe('buildReading', () => {
  const r = buildReading(trips, session, a, b);
  it('is the same whoever builds it, in any order', () => {
    expect(buildReading(trips, session, b, a)).toEqual(r);
    expect(JSON.stringify(buildReading(trips, session, [...b].reverse(), [...a].reverse()))).toBe(JSON.stringify(r));
  });
  it('stores facts only: both-sided answers, placed lines, the idea', () => {
    expect(Object.keys(r.answers)).toEqual(['trips.q02', 'trips.q07', 'trips.q10']);
    expect(r.answers['trips.q10']!.ma).toEqual({ a: pick('b'), note: 'always' });
    expect(r.places).toEqual({ plan: { ma: 77, mb: 17 } });
    expect(r).toMatchObject({ v: 1, quizId: 'float-0002', quizRev: 1, at: 900, tryId: 'trips.t1' });
    expect('warm' in r || 'tried' in r || 'removed' in r).toBe(false);
  });
  it('works when both skipped everything', () => {
    const none = buildReading(trips, session, pack(steps, 'ma', {}), pack(steps, 'mb', {}));
    expect(none.answers).toEqual({});
    expect(none.places).toEqual({});
    expect(['trips.t4', 'trips.t5', 'trips.t6']).toContain(none.tryId);
  });
  it('never copies raw ratings or a missed guess', () => {
    const fs = [RATE_STEP, GUESS_STEP];
    const one = pack(fs, 'ma', { [RATE_STEP]: { k: 'rate', r: { drink: 3, ears: 0, told: 1 } }, [GUESS_STEP]: { k: 'guess', top: ['room', 'note', 'silly'] } });
    const two = pack(fs, 'mb', { [RATE_STEP]: { k: 'rate', r: { room: 2, hands: 1 } }, [GUESS_STEP]: null });
    const f = buildReading(fuzzies, { config: { v: 1, quizId: 'float-0012', quizRev: 1 }, steps: fs, seed: 's' }, one, two);
    expect(f.answers).toEqual({});
    expect(f.warm).toEqual({ ma: { top: ['drink'], guess: ['room'], tryId: 'room' }, mb: { top: ['room'], tryId: 'drink' } });
    expect(buildReading(fuzzies, { config: { v: 1, quizId: 'float-0012', quizRev: 1 }, steps: fs, seed: 's' }, two, one)).toEqual(f);
  });
});

describe('the list of cards', () => {
  const card = (id: string, at: number, extra: Partial<StoredReading> = {}): { id: string; data: StoredReading } =>
    ({ id, data: { v: 1, quizId: 'float-0002', quizRev: 1, at, answers: {}, places: {}, ...extra } });
  const all = [card('old', 1), card('gone', 2, { ...(BLANK as unknown as Partial<StoredReading>) }), card('mid', 3), card('coins', 4, { quizId: 'float-0011' }), card('unseen', 5), card('new', 6)];
  const seen = visibleReadings(all, new Set(['float-0002']), new Set(['unseen']));
  it('hides removed, resting and not yet watched ones, newest first', () => { expect(seen.map((r) => r.id)).toEqual(['new', 'mid', 'old']); });
  it('finds the card before', () => {
    expect(earlierOf(seen, seen[0]!)!.id).toBe('mid');
    expect(earlierOf(visibleReadings(all, new Set(['float-0002', 'float-0011']), new Set()), { id: 'mid', data: all[2]!.data } as SavedReading)!.id).toBe('old');
    expect(earlierOf(seen, seen[2]!)).toBeUndefined();
  });
  it('notices a removed card that got its content back', () => {
    expect(needsBlanking(all[1]!.data)).toBe(false);
    expect(needsBlanking({ ...all[0]!.data, removed: true })).toBe(true);
    expect(needsBlanking(all[0]!.data)).toBe(false);
  });
});
