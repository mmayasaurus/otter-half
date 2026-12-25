import { describe, expect, it } from 'vitest';
import { SET_IDLE_MS } from '../config';
import { advance, endEarly, isOpen, launchRounds, newSet, setView, withRound } from './set';
import type { RoundView } from './types';

const fresh = () => newSet({ first: 'a', second: 'b', createdBy: 'a', rounds: 4, now: 100 });
const both = () => ({ ...fresh(), joined: { a: 101, b: 102 } });
const rounds = (status: RoundView['status']) => new Map([['m1', { status }]]);

describe('launchRounds', () => {
  it('is even, two to six, four by default', () => {
    expect([undefined, 0, 1, 3, 4, 9].map(launchRounds)).toEqual([4, 2, 2, 4, 4, 6]);
  });
});

describe('a live set', () => {
  it('alternates the drawer', () => {
    expect(fresh().drawers).toEqual(['a', 'b', 'a', 'b']);
    expect(fresh().roundIds).toEqual([null, null, null, null]);
  });
  it('shows the right view', () => {
    const none = new Map<string, RoundView>();
    expect(setView(fresh(), none, 'a', 200)).toBe('gather');
    expect(setView({ ...fresh(), joined: { a: 1 } }, none, 'a', 200)).toBe('gather');
    expect(setView(both(), none, 'a', 200)).toBe('choose');
    expect(setView(both(), none, 'b', 200)).toBe('picking');
    const started = withRound(both(), 0, 'm1', 200);
    expect(setView(started, none, 'b', 200)).toBe('play');
    expect(setView(started, rounds('active'), 'a', 200)).toBe('play');
    expect(setView(started, rounds('finished'), 'a', 200)).toBe('between');
    expect(setView(started, rounds('abandoned'), 'a', 200)).toBe('between');
    expect(setView(endEarly(started, 300), rounds('active'), 'a', 300)).toBe('summary');
    expect(setView(both(), none, 'a', 101 + SET_IDLE_MS)).toBe('summary');
  });
  it('moves on once per round, whoever taps', () => {
    const one = advance(both(), 0, 300);
    expect(one).toMatchObject({ cursor: 1, status: 'open', updatedAt: 300 });
    expect(advance(one, 0, 400)).toBe(one);
    const last = advance({ ...one, cursor: 3 }, 3, 500);
    expect(last).toMatchObject({ cursor: 4, status: 'done' });
    expect(advance(last, 4, 600)).toBe(last);
    expect(isOpen(last, 600)).toBe(false);
  });
  it('can end early, once', () => {
    const end = endEarly(both(), 300);
    expect(end).toMatchObject({ status: 'done', endedEarly: true });
    expect(endEarly(end, 400)).toBe(end);
  });
});
