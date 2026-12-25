import { describe, expect, it } from 'vitest';
import type { PartySession } from '@/kits/party-play-kit';
import { bucketOf, nextView, sameView } from './flow';
import type { FlowInput } from './flow';

const base: FlowInput = { steps: 7, reveal: 'per-session', live: false, mine: [], theirs: [], revealed: [], watched: [], finished: false };
const all = [0, 1, 2, 3, 4, 5, 6];

describe('nextView, per session', () => {
  it('asks for the lowest unsealed step whatever the partner did', () => {
    expect(nextView(base)).toEqual({ kind: 'answer', step: 0 });
    expect(nextView({ ...base, mine: [0, 2], theirs: all })).toEqual({ kind: 'answer', step: 1 });
    expect(nextView({ ...base, mine: all.slice(0, 6), theirs: all, revealed: all.slice(0, 6) })).toEqual({ kind: 'answer', step: 6 });
  });
  it('waits, reveals in order, then sums up', () => {
    expect(nextView({ ...base, mine: all })).toEqual({ kind: 'waiting', canContinue: false });
    expect(nextView({ ...base, mine: all, revealed: [0, 1] })).toEqual({ kind: 'waiting', canContinue: false });
    expect(nextView({ ...base, mine: all, theirs: all, revealed: all, watched: [0, 2] })).toEqual({ kind: 'reveal', step: 1 });
    expect(nextView({ ...base, mine: all, theirs: all, revealed: all, watched: all })).toEqual({ kind: 'summary' });
    expect(nextView({ ...base, finished: true })).toEqual({ kind: 'summary' });
  });
  it('treats Split Second as one step', () => {
    const one = { ...base, steps: 1 };
    expect(nextView(one)).toEqual({ kind: 'answer', step: 0 });
    expect(nextView({ ...one, mine: [0] })).toEqual({ kind: 'waiting', canContinue: false });
    expect(nextView({ ...one, mine: [0], theirs: [0], revealed: [0], watched: [0] })).toEqual({ kind: 'summary' });
  });
});

describe('nextView, per step', () => {
  const step: FlowInput = { ...base, reveal: 'per-step' };
  it('shows a reveal at once to the second to seal, even if the first sealed all seven yesterday', () => {
    expect(nextView({ ...step, mine: [0], theirs: all, revealed: [0] })).toEqual({ kind: 'reveal', step: 0 });
    expect(nextView({ ...step, mine: [0], theirs: all, revealed: [0], watched: [0] })).toEqual({ kind: 'answer', step: 1 });
  });
  it('holds a live player at the last sealed step until they choose to go on', () => {
    const live = { ...step, live: true, mine: [0] };
    expect(nextView(live)).toEqual({ kind: 'waiting', step: 0, canContinue: true });
    expect(nextView({ ...live, keptGoing: [0] })).toEqual({ kind: 'answer', step: 1 });
    expect(nextView({ ...live, live: false })).toEqual({ kind: 'answer', step: 1 });
    // both halves are in and the server is about to open them: stay for the pop
    expect(nextView({ ...live, live: false, theirs: [0] })).toEqual({ kind: 'waiting', step: 0, canContinue: true });
    expect(nextView({ ...live, theirs: [0], keptGoing: [0] })).toEqual({ kind: 'answer', step: 1 });
    expect(nextView({ ...live, theirs: [0], revealed: [0], watched: [0] })).toEqual({ kind: 'answer', step: 1 });
    expect(nextView({ ...live, mine: [] })).toEqual({ kind: 'answer', step: 0 });
  });
  it('plays queued reveals in order, and never one beyond the card I am on', () => {
    expect(nextView({ ...step, mine: [0, 1, 2], theirs: [0, 1], revealed: [0, 1] })).toEqual({ kind: 'reveal', step: 0 });
    expect(nextView({ ...step, mine: [0, 2], revealed: [2] })).toEqual({ kind: 'answer', step: 1 });
  });
  it('waits for the rest, then sums up', () => {
    expect(nextView({ ...step, mine: all, revealed: [0], watched: [0] })).toEqual({ kind: 'waiting', canContinue: false });
    expect(nextView({ ...step, mine: all, revealed: all, watched: all })).toEqual({ kind: 'summary' });
  });
  it('compares views', () => {
    expect(sameView({ kind: 'answer', step: 1 }, { kind: 'answer', step: 1 })).toBe(true);
    expect(sameView({ kind: 'answer', step: 1 }, { kind: 'reveal', step: 1 })).toBe(false);
    expect(sameView({ kind: 'waiting', canContinue: false }, { kind: 'summary' })).toBe(false);
  });
});

describe('bucketOf', () => {
  const s = (over: Partial<PartySession>): PartySession => ({
    status: 'collecting', steps: [1, 2], sealed: {}, watched: {}, revealedSteps: [], ...over,
  } as unknown as PartySession);
  const of = (over: Partial<PartySession>, view?: { finishedAt?: number }) => bucketOf(s(over), 'me', 'you', view);
  it('sorts the lobby', () => {
    expect(of({ status: 'archived' })).toBe('done');
    expect(of({ sealed: { me: [0, 1], you: [0, 1] }, revealedSteps: [0, 1] }, { finishedAt: 1 })).toBe('done');
    expect(of({ sealed: { me: [0, 1], you: [0, 1] }, revealedSteps: [0, 1] })).toBe('toReveal');
    expect(of({ sealed: { you: [0] } })).toBe('forMe');
    expect(of({})).toBe('resume');
    expect(of({ sealed: { me: [0] } })).toBe('resume');
    expect(of({ sealed: { me: [0, 1], you: [0] } })).toBe('floating');
    expect(bucketOf(s({ sealed: { me: [0, 1] } }), 'me', null, undefined)).toBe('floating');
  });
  it('keeps a reveal the partner finished without me, and one whose summary I never reached', () => {
    const full = { sealed: { me: [0, 1], you: [0, 1] }, revealedSteps: [0, 1] };
    expect(of({ ...full, status: 'finished' })).toBe('toReveal');
    expect(of({ ...full, status: 'finished', watched: { me: [0, 1] } })).toBe('done');
    expect(of({ ...full, watched: { me: [0, 1] } })).toBe('toReveal');
  });
});
