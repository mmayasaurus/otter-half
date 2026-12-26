import { describe, expect, it } from 'vitest';
import type { PartySession } from '@/kits/party-play-kit';
import { bucketOf, nextView, sameView } from './flow';
import type { FlowInput } from './flow';

const base: FlowInput = { steps: 3, reveal: 'per-session', live: false, mine: [], theirs: [], revealed: [], watched: [], kept: [] };
const view = (p: Partial<FlowInput>) => nextView({ ...base, ...p });
const all = [0, 1, 2];

describe('a stack that reveals at the end', () => {
  it('asks for the lowest open card, whatever the partner has done', () => {
    expect(view({})).toEqual({ kind: 'answer', step: 0 });
    expect(view({ mine: [0, 2], theirs: all })).toEqual({ kind: 'answer', step: 1 });
  });
  it('shows no reveal at nine of ten even if the other sealed all ten', () => {
    const ten = Array.from({ length: 10 }, (_, i) => i);
    expect(view({ steps: 10, mine: ten.slice(0, 9), theirs: ten })).toEqual({ kind: 'answer', step: 9 });
  });
  it('waits, reveals in order, then sums up', () => {
    expect(view({ mine: all })).toEqual({ kind: 'waiting', canContinue: false });
    expect(view({ mine: all, theirs: all, revealed: all, watched: [1] })).toEqual({ kind: 'reveal', step: 0 });
    expect(view({ mine: all, theirs: all, revealed: all, watched: [0, 1] })).toEqual({ kind: 'reveal', step: 2 });
    expect(view({ mine: all, theirs: all, revealed: all, watched: all })).toEqual({ kind: 'summary' });
  });
  it('goes straight to the summary once finished', () => {
    expect(view({ mine: all, theirs: all, revealed: all, finished: true })).toEqual({ kind: 'summary' });
  });
});

describe('a stack that reveals card by card', () => {
  const step = (p: Partial<FlowInput>) => view({ reveal: 'per-step', ...p });
  it('pops at once for whoever seals second, even if the first sealed everything yesterday', () => {
    expect(step({ mine: [0], theirs: all, revealed: [0] })).toEqual({ kind: 'reveal', step: 0 });
    expect(step({ mine: [0], theirs: all, revealed: [0], watched: [0] })).toEqual({ kind: 'answer', step: 1 });
  });
  it('waits for a partner who is here, unless I keep going', () => {
    expect(step({ mine: [0], live: true })).toEqual({ kind: 'waiting', step: 0, canContinue: true });
    expect(step({ mine: [0], live: true, kept: [0] })).toEqual({ kind: 'answer', step: 1 });
    expect(step({ mine: [0] })).toEqual({ kind: 'answer', step: 1 });
    expect(step({ live: true })).toEqual({ kind: 'answer', step: 0 });
  });
  it('plays queued reveals in order after keeping going', () => {
    expect(step({ mine: [0, 1], theirs: [0, 1], revealed: [0, 1], live: true, kept: [0] })).toEqual({ kind: 'reveal', step: 0 });
    expect(step({ mine: [0, 1], theirs: [0, 1], revealed: [0, 1], watched: [0], live: true })).toEqual({ kind: 'reveal', step: 1 });
  });
  it('holds on for a pair the server has not opened yet', () => {
    expect(step({ mine: [0], theirs: [0] })).toEqual({ kind: 'waiting', step: 0, canContinue: true });
    expect(step({ mine: [0], theirs: [0], kept: [0] })).toEqual({ kind: 'answer', step: 1 });
  });
  it('waits at the end, then sums up', () => {
    expect(step({ mine: all, revealed: [0], watched: [0] })).toEqual({ kind: 'waiting', canContinue: false });
    expect(step({ mine: all, revealed: all, watched: [0, 1] })).toEqual({ kind: 'reveal', step: 2 });
    expect(step({ mine: all, revealed: all, watched: all })).toEqual({ kind: 'summary' });
  });
  it('compares views by kind and card', () => {
    expect(sameView({ kind: 'answer', step: 1 }, { kind: 'answer', step: 1 })).toBe(true);
    expect(sameView({ kind: 'answer', step: 1 }, { kind: 'answer', step: 2 })).toBe(false);
    expect(sameView({ kind: 'waiting', canContinue: false }, { kind: 'summary' })).toBe(false);
  });
});

describe('lobby buckets', () => {
  const s = (p: Partial<PartySession>): PartySession => ({ steps: all, sealed: {}, watched: {}, revealedSteps: [], status: 'collecting', ...p } as PartySession);
  const bucket = (p: Partial<PartySession>, v?: { finishedAt?: number }) => bucketOf(s(p), 'ada', 'bo', v);
  it('sorts every session into one list', () => {
    expect(bucket({ status: 'archived' })).toBe('done');
    expect(bucket({ status: 'finished' })).toBe('done');
    expect(bucket({ status: 'revealed', revealedSteps: all }, { finishedAt: 1 })).toBe('done');
    expect(bucket({ status: 'revealed', revealedSteps: all, watched: { ada: [0] } })).toBe('toReveal');
    expect(bucket({ revealedSteps: [0], sealed: { ada: [0], bo: [0] } })).toBe('toReveal');
    expect(bucket({ sealed: { bo: [0] } })).toBe('forMe');
    expect(bucket({ sealed: { ada: [0], bo: [0] }, revealedSteps: [0], watched: { ada: [0] } })).toBe('forMe');
    expect(bucket({ sealed: { ada: [0] } })).toBe('resume');
    expect(bucket({})).toBe('resume');
    expect(bucket({ sealed: { ada: all } })).toBe('floating');
    expect(bucketOf(s({ sealed: { ada: all } }), 'ada', null, undefined)).toBe('floating');
  });
  it('keeps a stack the partner has already finished until I have seen it', () => {
    expect(bucket({ status: 'finished', revealedSteps: all, watched: { ada: [0, 1] } })).toBe('toReveal');
    expect(bucket({ status: 'finished', revealedSteps: all, watched: { ada: all } })).toBe('done');
  });
});
