import { describe, expect, it } from 'vitest';
import { countFor, factsBucket, nextFactsView, sameView } from './flow';
import type { FactsFlowInput } from './flow';

/** Three facts: writes are 0 1 2, picks are 3 4 5. */
const at = (over: Partial<FactsFlowInput> = {}): FactsFlowInput => ({
  n: 3, flow: 'batch', mine: [], theirs: [], watched: [], keepGoing: false, finished: false, ...over,
});
const ALL = [0, 1, 2, 3, 4, 5];

describe('batch flow', () => {
  it('writes every fake before it shows anything of the partner\'s', () => {
    expect(nextFactsView(at())).toEqual({ kind: 'write', f: 0 });
    expect(nextFactsView(at({ mine: [0, 1], theirs: [0, 1, 2] }))).toEqual({ kind: 'write', f: 2 });
  });
  it('waits for fakes, then picks, then waits for picks', () => {
    expect(nextFactsView(at({ mine: [0, 1, 2], theirs: [] }))).toEqual({ kind: 'waiting', canContinue: false, on: 'fakes' });
    expect(nextFactsView(at({ mine: [0, 1, 2], theirs: [0, 1, 2] }))).toEqual({ kind: 'pick', f: 0 });
    expect(nextFactsView(at({ mine: ALL, theirs: [0, 1, 2] }))).toEqual({ kind: 'waiting', canContinue: false, on: 'picks' });
  });
  it('shows reveal 1 at once to whoever seals the last pick', () => {
    expect(nextFactsView(at({ mine: ALL, theirs: ALL, watched: [0, 1, 2] }))).toEqual({ kind: 'reveal', f: 0 });
    expect(nextFactsView(at({ mine: ALL, theirs: ALL, watched: [0, 1, 2, 3] }))).toEqual({ kind: 'reveal', f: 1 });
    expect(nextFactsView(at({ mine: ALL, theirs: ALL, watched: ALL }))).toEqual({ kind: 'summary' });
  });
  it('picks what is ready before it reveals', () => {
    expect(nextFactsView(at({ mine: [0, 1, 2, 3], theirs: ALL }))).toEqual({ kind: 'pick', f: 1 });
  });
});

describe('fact by fact', () => {
  const live = (over: Partial<FactsFlowInput>) => at({ flow: 'fact', ...over });
  it('finishes one fact before the next', () => {
    expect(nextFactsView(live({}))).toEqual({ kind: 'write', f: 0 });
    expect(nextFactsView(live({ mine: [0], theirs: [0] }))).toEqual({ kind: 'pick', f: 0 });
    expect(nextFactsView(live({ mine: [0, 3], theirs: [0, 3] }))).toEqual({ kind: 'reveal', f: 0 });
    expect(nextFactsView(live({ mine: [0, 3], theirs: [0, 3], watched: [3] }))).toEqual({ kind: 'write', f: 1 });
    expect(nextFactsView(live({ mine: ALL, theirs: ALL, watched: [3, 4, 5] }))).toEqual({ kind: 'summary' });
  });
  it('waits, or lets me keep going, and comes back when the fact opens', () => {
    expect(nextFactsView(live({ mine: [0] }))).toEqual({ kind: 'waiting', f: 0, canContinue: true, on: 'fakes' });
    expect(nextFactsView(live({ mine: [0], keepGoing: true }))).toEqual({ kind: 'write', f: 1 });
    expect(nextFactsView(live({ mine: [0, 1, 2], keepGoing: true }))).toEqual({ kind: 'waiting', f: 0, canContinue: false, on: 'fakes' });
    expect(nextFactsView(live({ mine: [0, 1], theirs: [0], keepGoing: true }))).toEqual({ kind: 'pick', f: 0 });
    expect(nextFactsView(live({ mine: [0, 3], theirs: [0] }))).toEqual({ kind: 'waiting', f: 0, canContinue: true, on: 'picks' });
  });
});

describe('endings and resting facts', () => {
  it('goes to the summary once I am done', () => {
    expect(nextFactsView(at({ finished: true }))).toEqual({ kind: 'summary' });
  });
  it('after the round has closed for both only the reveals are left', () => {
    expect(nextFactsView(at({ ended: true, mine: [0, 1, 2, 3], theirs: [0, 1, 2, 3] }))).toEqual({ kind: 'reveal', f: 0 });
    expect(nextFactsView(at({ ended: true, mine: [0, 1, 2, 3], theirs: [0, 1, 2, 3], watched: [3] }))).toEqual({ kind: 'summary' });
  });
  it('never visits a resting fact and never waits for one', () => {
    expect(nextFactsView(at({ resting: [0] }))).toEqual({ kind: 'write', f: 1 });
    expect(nextFactsView(at({ resting: [0], mine: [1, 2, 4, 5], theirs: [1, 2, 4, 5], watched: [4, 5] }))).toEqual({ kind: 'summary' });
    expect(nextFactsView(at({ resting: [0, 1, 2] }))).toEqual({ kind: 'summary' });
  });
});

it('sameView compares what is on screen', () => {
  expect(sameView({ kind: 'write', f: 1 }, { kind: 'write', f: 1 })).toBe(true);
  expect(sameView({ kind: 'write', f: 1 }, { kind: 'pick', f: 1 })).toBe(false);
  expect(sameView({ kind: 'write', f: 1 }, { kind: 'write', f: 2 })).toBe(false);
  expect(sameView({ kind: 'summary' }, { kind: 'summary' })).toBe(true);
  expect(sameView({ kind: 'waiting', canContinue: false, on: 'fakes' }, { kind: 'waiting', canContinue: false, on: 'picks' })).toBe(false);
});

describe('lobby buckets', () => {
  it('names what the round leads to', () => {
    expect(factsBucket(at({ finished: true }))).toBe('done');
    expect(factsBucket({ ...at(), archived: true })).toBe('done');
    expect(factsBucket(at({ mine: ALL, theirs: ALL, watched: [0, 1, 2] }))).toBe('reveal');
    expect(factsBucket(at({ mine: ALL, theirs: ALL, watched: ALL }))).toBe('reveal');
    expect(factsBucket(at({ mine: [0, 1, 2], theirs: [0, 1, 2] }))).toBe('lineup');
    expect(factsBucket(at({ mine: [0], theirs: [0, 1, 2] }))).toBe('write');
    expect(factsBucket(at({ mine: [0] }))).toBe('resume');
    expect(factsBucket(at({ mine: [0, 1, 2] }))).toBe('floating');
    expect(factsBucket(at({ mine: ALL, theirs: [0, 1, 2] }))).toBe('floating');
  });
  it('counts what is ready', () => {
    expect(countFor('write', at({ mine: [0], theirs: [0, 1, 2] }))).toBe(2);
    expect(countFor('pick', at({ mine: [0, 1, 2, 3], theirs: [0, 1, 2] }))).toBe(2);
    expect(countFor('pick', at({ mine: [0, 1, 2], theirs: [0, 1, 2], resting: [2] }))).toBe(2);
  });
});
