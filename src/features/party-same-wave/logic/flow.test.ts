import { describe, expect, it } from 'vitest';
import type { PartySession } from '@/kits/party-play-kit';
import { bucketOf, buoyView, echoView } from './flow';
import type { BuoyFlowInput, EchoFlowInput } from './flow';

const LINES = Array.from({ length: 6 }, (_, i) => ({ giver: (i % 2) as 0 | 1 }));
const ALL = { 0: 'a', 1: 'b', 2: 'c', 3: 'd', 4: 'e', 5: 'f' };
const base: BuoyFlowInput = {
  lines: LINES, mySeat: 0, pace: 'async', mine: [], theirs: [], revealed: [], open: {}, draft: { c: {}, m: {} }, watched: [], ahead: false,
};
const buoy = (over: Partial<BuoyFlowInput>) => buoyView({ ...base, ...over });

describe('buoyView, clues', () => {
  it('walks through my own lines', () => {
    expect(buoy({})).toEqual({ kind: 'clue', line: 0, last: false });
    expect(buoy({ mySeat: 1 })).toEqual({ kind: 'clue', line: 1, last: false });
    expect(buoy({ draft: { c: { 0: 'x', 2: null }, m: {} } })).toEqual({ kind: 'clue', line: 4, last: true });
    expect(buoy({ draft: { c: { 0: 'x', 2: null, 4: 'y' }, m: {} } })).toEqual({ kind: 'clue', line: 4, last: true });
  });
  it('waits once sealed, and shows none of theirs until both are in and open on this phone', () => {
    expect(buoy({ mine: [0] })).toEqual({ kind: 'cluesSealed' });
    expect(buoy({ mine: [0], theirs: [0], revealed: [0] })).toEqual({ kind: 'cluesSealed' }); // offline: their sheet is not here yet
    expect(buoy({ theirs: [0] })).toEqual({ kind: 'clue', line: 0, last: false });
  });
  it('seals an empty sheet by itself when all my cards rest', () => {
    expect(buoy({ resting: new Set([0, 2, 4]) })).toEqual({ kind: 'autoSeal', step: 0 });
    expect(buoy({ resting: new Set([0, 4]) })).toEqual({ kind: 'clue', line: 2, last: true });
  });
});

describe('buoyView, async markers', () => {
  const two: Partial<BuoyFlowInput> = { mine: [0], theirs: [0], revealed: [0], clues: ALL };
  it('takes the second sealer straight to their partner\'s clues', () => {
    expect(buoy(two)).toEqual({ kind: 'guess', line: 1, last: false });
    expect(buoy({ ...two, mySeat: 1 })).toEqual({ kind: 'guess', line: 0, last: false });
    expect(buoy({ ...two, draft: { c: {}, m: { 1: 4, 3: null } } })).toEqual({ kind: 'guess', line: 5, last: true });
    expect(buoy({ ...two, draft: { c: {}, m: { 1: 4, 3: null, 5: 0 } } })).toEqual({ kind: 'guess', line: 5, last: true });
  });
  it('skips passed and resting lines, and an empty set entirely', () => {
    expect(buoy({ ...two, clues: { ...ALL, 1: null }, resting: new Set([5]) })).toEqual({ kind: 'guess', line: 3, last: true });
    expect(buoy({ ...two, clues: { 0: 'a', 1: null, 2: 'c', 3: null, 4: 'e', 5: null } })).toEqual({ kind: 'autoSeal', step: 1 });
  });
  const three: Partial<BuoyFlowInput> = { ...two, mine: [0, 1], theirs: [0] };
  it('waits, then reveals line by line and ends in the summary', () => {
    expect(buoy(three)).toEqual({ kind: 'marksSealed' });
    const done = { ...three, theirs: [0, 1], revealed: [0, 1], marks: { 0: 1, 1: null, 2: 3, 3: 4, 4: 5, 5: 6 } };
    expect(buoy(done)).toEqual({ kind: 'reveal', line: 0 });
    expect(buoy({ ...done, watched: [0] })).toEqual({ kind: 'reveal', line: 2 });
    expect(buoy({ ...done, watched: [0, 2, 3], resting: new Set([4]) })).toEqual({ kind: 'reveal', line: 5 });
    expect(buoy({ ...done, watched: [0, 2, 3, 4, 5] })).toEqual({ kind: 'summary' });
    expect(buoy({ ...done, marks: undefined })).toEqual({ kind: 'marksSealed' });
  });
});

describe('buoyView, live markers', () => {
  const live: Partial<BuoyFlowInput> = { pace: 'live', mine: [0], theirs: [0], revealed: [0], clues: ALL };
  it('alternates between watching and guessing', () => {
    expect(buoy(live)).toEqual({ kind: 'watch', line: 0, canSkipAhead: true });
    expect(buoy({ ...live, mySeat: 1 })).toEqual({ kind: 'guess', line: 0, last: false });
    expect(buoy({ ...live, open: { 0: 12 } })).toEqual({ kind: 'reveal', line: 0 });
    expect(buoy({ ...live, open: { 0: 12 }, watched: [0] })).toEqual({ kind: 'guess', line: 1, last: false });
    expect(buoy({ ...live, open: { 0: null } })).toEqual({ kind: 'guess', line: 1, last: false });
  });
  it('lets a giver skip ahead through every marker of their own', () => {
    expect(buoy({ ...live, ahead: true })).toEqual({ kind: 'guess', line: 1, last: false });
    expect(buoy({ ...live, ahead: true, open: { 1: 5, 3: 6 }, watched: [1, 3] })).toEqual({ kind: 'guess', line: 5, last: true });
    expect(buoy({ ...live, ahead: true, open: { 1: 5, 3: 6, 5: 7 }, watched: [1, 3, 5] })).toEqual({ kind: 'watch', line: 0, canSkipAhead: false });
  });
  it('seals the markers by itself once every line has one', () => {
    const open = { 0: 1, 1: 2, 2: 3, 3: null, 4: 5, 5: 6 };
    const watched = [0, 1, 2, 4, 5];
    expect(buoy({ ...live, open, watched })).toEqual({ kind: 'autoSeal', step: 1 });
    expect(buoy({ ...live, open, watched, mine: [0, 1] })).toEqual({ kind: 'marksSealed' });
    expect(buoy({ ...live, open, watched, mine: [0, 1], theirs: [0, 1], revealed: [0, 1], marks: open })).toEqual({ kind: 'summary' });
  });
  it('still shows what I have not seen after both sheets are open', () => {
    const open = { 0: 1, 1: 2, 2: 3, 3: 4, 4: 5, 5: 6 };
    const end = { ...live, open, mine: [0, 1], theirs: [0, 1], revealed: [0, 1], marks: open };
    expect(buoy({ ...end, watched: [0, 1, 2] })).toEqual({ kind: 'reveal', line: 3 });
    expect(buoy({ ...end, open: {}, watched: [0, 1, 2, 3, 4] })).toEqual({ kind: 'reveal', line: 5 });
  });
  it('never asks for a marker after its sheet is sealed', () => {
    // A card came back after I had sealed without it.
    expect(buoy({ ...live, open: { 0: 1, 2: 1, 4: 1, 1: 1, 3: 1 }, watched: [0, 1, 2, 3, 4], mine: [0, 1] })).toEqual({ kind: 'marksSealed' });
  });
  it('ends at once when every clue was passed', () => {
    expect(buoy({ ...live, clues: { 0: null, 1: null, 2: null, 3: null, 4: null, 5: null } })).toEqual({ kind: 'autoSeal', step: 1 });
  });
});

const echoBase: EchoFlowInput = { steps: 5, reveal: 'per-session', live: false, mine: [], theirs: [], revealed: [], watched: [] };
const echo = (over: Partial<EchoFlowInput>) => echoView({ ...echoBase, ...over });
const FIVE = [0, 1, 2, 3, 4];

describe('echoView', () => {
  it('per session: all five, then all the reveals', () => {
    expect(echo({})).toEqual({ kind: 'answer', step: 0 });
    expect(echo({ mine: [0, 1], theirs: FIVE })).toEqual({ kind: 'answer', step: 2 });
    expect(echo({ mine: FIVE })).toEqual({ kind: 'waiting', canContinue: false });
    expect(echo({ mine: FIVE, theirs: FIVE, revealed: FIVE, watched: [0] })).toEqual({ kind: 'reveal', step: 1 });
    expect(echo({ mine: FIVE, theirs: FIVE, revealed: FIVE, watched: FIVE })).toEqual({ kind: 'summary' });
  });
  const step: Partial<EchoFlowInput> = { reveal: 'per-step' };
  it('per step: each seed pops when both are in', () => {
    expect(echo({ ...step, live: true, mine: [0] })).toEqual({ kind: 'waiting', step: 0, canContinue: true });
    expect(echo({ ...step, live: true, mine: [0], keptGoing: [0] })).toEqual({ kind: 'answer', step: 1 });
    expect(echo({ ...step, live: false, mine: [0] })).toEqual({ kind: 'answer', step: 1 });
    expect(echo({ ...step, mine: [0], theirs: [0] })).toEqual({ kind: 'waiting', step: 0, canContinue: true }); // about to pop
    expect(echo({ ...step, mine: [0], theirs: [0], revealed: [0] })).toEqual({ kind: 'reveal', step: 0 });
    expect(echo({ ...step, mine: [0], theirs: [0], revealed: [0], watched: [0] })).toEqual({ kind: 'answer', step: 1 });
  });
  it('per step: an open answer before a later reveal, and the end', () => {
    expect(echo({ ...step, mine: [1], theirs: [1], revealed: [1] })).toEqual({ kind: 'answer', step: 0 });
    expect(echo({ ...step, live: true, mine: FIVE, theirs: [0], revealed: [0], watched: [0] })).toEqual({ kind: 'waiting', canContinue: false });
    expect(echo({ ...step, mine: FIVE, theirs: FIVE, revealed: FIVE, watched: FIVE })).toEqual({ kind: 'summary' });
  });
});

describe('bucketOf', () => {
  const session = (over: Partial<PartySession>): PartySession => ({
    id: 's', moduleId: 'party-same-wave', mode: 'buoy', createdBy: 'a', createdAt: 0, updatedAt: 0, pace: 'async', reveal: 'per-step', setting: 'apart',
    seed: 'x', config: {}, steps: [{}, {}], sealed: {}, watched: {}, revealedSteps: [], status: 'collecting', ...over,
  });
  const of = (over: Partial<PartySession>, view?: Parameters<typeof bucketOf>[3], open?: Parameters<typeof bucketOf>[4], me = 'a') =>
    bucketOf(session(over), me, me === 'a' ? 'b' : 'a', view, open);
  it('sorts a Buoy run by whose move it is', () => {
    expect(of({})).toBe('resume');
    expect(of({ sealed: { a: [0] } })).toBe('floating');
    expect(of({ sealed: { a: [0] } }, undefined, undefined, 'b')).toBe('forMe');
    expect(of({ sealed: { a: [0], b: [0] }, revealedSteps: [0] })).toBe('forMe');
    expect(of({ sealed: { a: [0, 1], b: [0] }, revealedSteps: [0] })).toBe('floating');
    expect(of({ sealed: { a: [0, 1], b: [0, 1] }, revealedSteps: [0, 1], status: 'revealed' })).toBe('toReveal');
  });
  it('keeps the reveal for the one who has not seen it after the other finished', () => {
    const end = { sealed: { a: [0, 1], b: [0, 1] }, revealedSteps: [0, 1], status: 'finished' as const };
    expect(of(end)).toBe('toReveal');
    expect(of(end, { finishedAt: 5 })).toBe('done');
    expect(of({ status: 'archived' })).toBe('done');
  });
  it('sees a locked marker of a live run', () => {
    const live = { pace: 'live' as const, sealed: { a: [0], b: [0] }, revealedSteps: [0] };
    expect(of(live, {}, { 0: 40 })).toBe('toReveal');
    expect(of(live, { watched: [0] }, { 0: 40, 1: null })).toBe('forMe');
  });
  it('sorts an Echo round', () => {
    const e = { mode: 'echo', steps: [{}, {}, {}] };
    expect(of(e)).toBe('resume');
    expect(of({ ...e, sealed: { b: [0, 1, 2] } })).toBe('forMe');
    expect(of({ ...e, sealed: { a: [0, 1, 2] } })).toBe('floating');
    expect(of({ ...e, sealed: { a: [0], b: [0] }, revealedSteps: [0] })).toBe('toReveal');
    expect(of({ ...e, sealed: { a: [0], b: [0] }, revealedSteps: [0] }, { watched: [0] })).toBe('forMe');
    expect(of({ ...e, sealed: { a: [0, 1, 2], b: [0, 1, 2] }, revealedSteps: [0, 1, 2] }, { watched: [0, 1, 2] })).toBe('toReveal');
  });
});
