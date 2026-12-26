import { describe, expect, it } from 'vitest';
import {
  NEW_FIRST_RUN, canLeaveWelcome, claimWelcome, firstRoute, firstRunPatch, firstRunReducer, helloRoute, leaveWelcome,
  needsFirstRun, roleOf, welcomeCandidates, welcomeWaiting,
} from './firstRun';
import type { FirstEvent } from './firstRun';
import type { CoveDoc, FirstRun } from '../types';

const NOW = 1_800_000_000_000;
const run = (start: FirstRun | undefined, ...events: FirstEvent[]) => events.reduce<FirstRun>((s, e) => firstRunReducer(s, e), start ?? NEW_FIRST_RUN);
const launch: FirstEvent = { type: 'launch', now: NOW, storyId: 2, findItemId: 'keep-x' };

describe('firstRunReducer', () => {
  it('walks the happy path', () => {
    let s = run(undefined, { type: 'meet' });
    expect(s.state).toBe('met');
    s = run(s, { type: 'tiny', tiny: 'sip' });
    expect(s).toMatchObject({ state: 'tiny-done', tiny: 'sip' });
    s = run(s, launch);
    expect(s).toMatchObject({ state: 'paddling', paddle: { leftAt: NOW, backAt: NOW + 300_000, storyId: 2, findItemId: 'keep-x' } });
    expect(run(s, { type: 'tick', now: NOW + 299_999 }).state).toBe('paddling');
    s = run(s, { type: 'tick', now: NOW + 300_000 });
    expect(s.state).toBe('returned');
    s = run(s, { type: 'keep', now: NOW + 400_000 });
    expect(s).toMatchObject({ state: 'done', doneAt: NOW + 400_000, paddle: { openedAt: NOW + 400_000 } });
  });
  it('ignores events that do not belong to the current state', () => {
    expect(run(undefined, { type: 'tiny', tiny: 'sip' }).state).toBe('new');
    expect(run(undefined, launch).state).toBe('new');
    expect(run({ state: 'met' }, { type: 'meet' }).state).toBe('met');
    expect(run({ state: 'met' }, launch).state).toBe('met');
    expect(run({ state: 'done' }, { type: 'meet' }, { type: 'tiny' }, launch, { type: 'skip' }).state).toBe('done');
    expect(run({ state: 'tiny-done' }, { type: 'keep', now: NOW }).state).toBe('tiny-done');
  });
  it('collapses the tiny step when care already exists', () => {
    const s = run({ state: 'met' }, { type: 'tiny' });
    expect(s.state).toBe('tiny-done');
    expect(s.tiny).toBeUndefined();
  });
  it('goes straight to done when a real voyage is already out', () => {
    const s = run({ state: 'tiny-done' }, { type: 'launch-skipped', now: NOW });
    expect(s).toEqual({ state: 'done', doneAt: NOW });
    expect(s.paddle).toBeUndefined();
  });
  it('keep works straight from paddling once the paddle is back, and only once', () => {
    const paddling = run({ state: 'tiny-done' }, launch);
    expect(run(paddling, { type: 'keep', now: NOW + 10 }).state).toBe('paddling');
    const kept = run(paddling, { type: 'keep', now: NOW + 300_001 });
    expect(kept.state).toBe('done');
    expect(run(kept, { type: 'keep', now: NOW + 999_999 })).toBe(kept);
  });
  it('skips from any state before paddling and resumes where it was', () => {
    for (const state of ['new', 'met', 'tiny-done'] as const) {
      const skipped = run({ state }, { type: 'skip' });
      expect(skipped).toMatchObject({ state: 'skipped', resumeFrom: state });
      const resumed = run(skipped, { type: 'resume' });
      expect(resumed.state).toBe(state);
      expect(resumed.resumeFrom).toBeUndefined();
    }
    const paddling = run({ state: 'tiny-done' }, launch);
    expect(run(paddling, { type: 'skip' })).toBe(paddling);
    expect(run({ state: 'returned', paddle: paddling.paddle }, { type: 'skip' }).state).toBe('returned');
  });
  it('keeps what was done across a skip', () => {
    const s = run({ state: 'met' }, { type: 'tiny', tiny: 'notice' }, { type: 'skip' }, { type: 'resume' });
    expect(s).toEqual({ state: 'tiny-done', tiny: 'notice' });
  });
  it('tracks a founding that still has to reach the server', () => {
    const s = run(undefined, { type: 'found-pending', value: true });
    expect(s.foundPending).toBe(true);
    expect('foundPending' in run(s, { type: 'found-pending', value: false })).toBe(false);
  });
  it('builds a merge patch that clears removed keys', () => {
    expect(firstRunPatch({ state: 'met' })).toEqual({ state: 'met', resumeFrom: null, foundPending: null, tiny: null, paddle: null, doneAt: null });
    const p = firstRunPatch(run({ state: 'tiny-done' }, launch));
    expect(p.paddle).toMatchObject({ backAt: NOW + 300_000, openedAt: null });
  });
});

describe('routes', () => {
  it('keeps a person in first run until their otter has paddled off, or they skip', () => {
    expect(needsFirstRun(undefined)).toBe(true);
    for (const state of ['new', 'met', 'tiny-done'] as const) expect(needsFirstRun({ state })).toBe(true);
    for (const state of ['paddling', 'returned', 'done', 'skipped'] as const) expect(needsFirstRun({ state })).toBe(false);
  });
  it('shows the arrival once to someone whose partner founded the Cove a moment before', () => {
    const met: FirstRun = { state: 'met' };
    const theirs = { theirs: true, parcelWaiting: true, arrived: false };
    expect(helloRoute(met, theirs)).toBe('/first/arrive');
    expect(helloRoute(met, { ...theirs, arrived: true })).toBe('/first/tiny');
    expect(helloRoute(met, { ...theirs, parcelWaiting: false })).toBe('/first/tiny');
    expect(helloRoute(met, { theirs: false, parcelWaiting: false, arrived: false })).toBe('/first/tiny');
  });
  it('maps a state to its step', () => {
    expect(firstRoute(undefined, 'founder')).toBe('/first/meet');
    expect(firstRoute({ state: 'new' }, 'arriving')).toBe('/first/arrive');
    expect(firstRoute({ state: 'new' }, 'settled')).toBe('/first/meet');
    expect(firstRoute({ state: 'met' }, 'founder')).toBe('/first/tiny');
    expect(firstRoute({ state: 'tiny-done' }, 'arriving')).toBe('/first/off');
    expect(firstRoute({ state: 'paddling' }, 'founder')).toBe('/');
    expect(firstRoute({ state: 'done' }, 'founder')).toBe('/');
  });
});

describe('founding and the welcome parcel', () => {
  const cove: CoveDoc = { foundedBy: 'a', foundedAt: NOW, welcome: null };
  const fallback = { itemId: 'keep-n', note: 'House rule.' };
  it('knows who is who', () => {
    expect(roleOf(undefined, 'a')).toBe('founder');
    expect(roleOf(cove, 'a')).toBe('founder');
    expect(roleOf(cove, 'b')).toBe('arriving');
    expect(roleOf({ ...cove, welcome: { from: 'a', itemId: 'k', claimedBy: 'b' } }, 'b')).toBe('settled');
  });
  it('a founder never sees a parcel addressed to themselves; the second partner always does', () => {
    expect(welcomeWaiting(cove, 'a')).toBe(false);
    expect(welcomeWaiting(cove, 'b')).toBe(true);
    expect(welcomeWaiting({ ...cove, welcome: { from: 'a', itemId: 'k' } }, 'b')).toBe(true);
    expect(welcomeWaiting({ ...cove, welcome: { from: 'a', itemId: 'k', claimedBy: 'b' } }, 'b')).toBe(false);
    expect(welcomeWaiting(undefined, 'b')).toBe(false);
  });
  it('lets only the founder leave a parcel, trims the note, and stops once claimed', () => {
    const left = leaveWelcome(cove, 'a', 'keep-1', '  hello  ');
    expect(left.welcome).toEqual({ from: 'a', itemId: 'keep-1', note: 'hello' });
    expect(leaveWelcome(cove, 'a', 'keep-1').welcome).toEqual({ from: 'a', itemId: 'keep-1' });
    expect(leaveWelcome(cove, 'a', 'keep-1', 'x'.repeat(200)).welcome?.note).toHaveLength(140);
    expect(leaveWelcome(cove, 'b', 'keep-1')).toBe(cove);
    const claimed: CoveDoc = { ...cove, welcome: { from: 'a', itemId: 'k', claimedBy: 'b' } };
    expect(leaveWelcome(claimed, 'a', 'keep-2')).toBe(claimed);
    expect(canLeaveWelcome(claimed, 'a')).toBe(false);
    expect(canLeaveWelcome(left, 'a')).toBe(true);
  });
  it('claims the founder\'s parcel as left', () => {
    const left = leaveWelcome(cove, 'a', 'keep-1', 'for you');
    expect(claimWelcome(left, 'b', NOW + 5, fallback)?.welcome).toEqual({ from: 'a', itemId: 'keep-1', note: 'for you', claimedBy: 'b', claimedAt: NOW + 5 });
  });
  it('fills in the neighbours\' pick in the same write when nothing was left', () => {
    expect(claimWelcome(cove, 'b', NOW + 5, fallback)?.welcome).toEqual({ from: 'neighbours', itemId: 'keep-n', note: 'House rule.', claimedBy: 'b', claimedAt: NOW + 5 });
  });
  it('cannot be claimed twice or by the founder', () => {
    const once = claimWelcome(cove, 'b', NOW, fallback);
    expect(once).not.toBeNull();
    expect(claimWelcome(once as CoveDoc, 'b', NOW + 1, fallback)).toBeNull();
    expect(claimWelcome(cove, 'a', NOW, fallback)).toBeNull();
  });
  it('offers the first three of a seeded shuffle, without duplicates', () => {
    const reversed = (items: readonly string[]) => [...items].reverse();
    expect(welcomeCandidates(['b', 'a', 'd', 'c', 'a'], reversed)).toEqual(['d', 'c', 'b']);
    expect(welcomeCandidates(['x'], reversed)).toEqual(['x']);
    expect(welcomeCandidates([], reversed)).toEqual([]);
  });
});
