import { describe, expect, it } from 'vitest';
import type { SessionSummary } from '../types';
import { deckInit, deckIsLast, deckReduce, deckSummary, emptyDeckSummary, timelineAt, timelineTotalMs, type DeckAction } from './deck';

const steps = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
const run = (...types: DeckAction['type'][]) => types.reduce((s, type) => deckReduce(s, { type }), deckInit(steps));
const session: SessionSummary = {
  elapsedSec: 50, plannedSec: 0, completed: true, counted: true, minutes: 1, endedBy: 'finished', startedAt: 0, endedAt: 50_000,
};

describe('deck', () => {
  it('walks to the end and keeps done and skipped apart', () => {
    const s = run('next', 'skip', 'next');
    expect(s).toMatchObject({ index: 3, passedLast: true, stepsDone: ['a', 'c'], stepsSkipped: ['b'] });
    expect(deckReduce(s, { type: 'next' })).toBe(s);
    expect(deckSummary(s, session)).toMatchObject({ completed: true, stepsDone: ['a', 'c'], stepsSkipped: ['b'], minutes: 1 });
  });

  it('takes a step back out of both lists, and lets it be decided again', () => {
    expect(run('next', 'next', 'back')).toMatchObject({ index: 1, stepsDone: ['a'], stepsSkipped: [] });
    expect(run('skip', 'back', 'next')).toMatchObject({ index: 1, stepsDone: ['a'], stepsSkipped: [] });
    expect(run('next', 'back', 'skip')).toMatchObject({ stepsDone: [], stepsSkipped: ['a'] });
    const first = deckInit(steps);
    expect(deckReduce(first, { type: 'back' })).toBe(first);
  });

  it('is not completed when everything was skipped or when it stopped early', () => {
    expect(deckSummary(run('skip', 'skip', 'skip'), session).completed).toBe(false);
    expect(deckSummary(run('next', 'next'), session).completed).toBe(false);
    expect(deckIsLast(run('next', 'next'))).toBe(true);
    expect(deckIsLast(run('next'))).toBe(false);
  });

  it('reports a deck without steps as nothing done', () => {
    expect(emptyDeckSummary(7)).toMatchObject({ completed: false, counted: false, minutes: 0, stepsDone: [], startedAt: 7, endedAt: 7 });
  });
});

describe('timeline', () => {
  const segments = [{ seconds: 5 }, { seconds: 0 }, { seconds: 15 }];
  it('moves through its segments and counts whole seconds down', () => {
    expect(timelineTotalMs(segments)).toBe(20_000);
    expect(timelineAt(segments, 0)).toEqual({ segment: 0, progress: 0, secondsLeft: 5, finished: false });
    expect(timelineAt(segments, 4_001)).toMatchObject({ segment: 0, secondsLeft: 1 });
    expect(timelineAt(segments, 5_000)).toEqual({ segment: 2, progress: 0, secondsLeft: 15, finished: false });
    expect(timelineAt(segments, 20_000)).toEqual({ segment: 2, progress: 1, secondsLeft: 0, finished: true });
    expect(timelineAt([], 0).finished).toBe(true);
  });
});
