import { describe, expect, it } from 'vitest';
import { nextCoach, nextFloat, nextRollover, normalizeFloat, normalizeMe, seaState, seenPresence, staleTouchDays } from '../logic';
import type { FloatInput } from '../logic';
import type { FloatDoc } from '../types';

const NOW = 1_800_000_000_000;
const base: FloatInput = { nowMs: NOW, quietUntil: null, lastQuietUntil: null, presenceShared: true, napShare: null, chosenNapUntil: null };
const doc = (nap: FloatDoc['nap'], veil = false): FloatDoc => ({ memberId: 'a', nap, veil, updatedAt: 1 });

describe('nextFloat', () => {
  it('writes nothing when nothing changed', () => {
    expect(nextFloat(null, base)).toBeNull();
    expect(nextFloat(doc(null, true), { ...base, quietUntil: NOW + 5 })).toBeNull();
  });
  it('veils during a quiet tide and naps only with my permission', () => {
    expect(nextFloat(null, { ...base, quietUntil: NOW + 5 })).toEqual({ nap: null, veil: true });
    expect(nextFloat(null, { ...base, quietUntil: NOW + 5, napShare: true })).toEqual({ nap: { on: true, until: NOW + 5 }, veil: true });
  });
  it('an elapsed quiet tide lifts the veil and ends its nap', () => {
    expect(nextFloat(doc({ on: true, until: NOW }, true), { ...base, quietUntil: NOW, napShare: true })).toEqual({ nap: null, veil: false });
  });
  it('a quiet tide ended early ends the nap it set, not a chosen one', () => {
    const quiet = { ...base, napShare: true, lastQuietUntil: NOW + 50 };
    expect(nextFloat(doc({ on: true, until: NOW + 50 }, true), quiet)).toEqual({ nap: null, veil: false });
    expect(nextFloat(doc({ on: true, until: NOW + 99 }), quiet)).toBeNull();
  });
  it('a longer quiet tide or a stay out of sight gives a chosen nap back when it ends early', () => {
    const quiet = { ...base, napShare: true, chosenNapUntil: NOW + 30 };
    expect(nextFloat(doc({ on: true, until: NOW + 30 }), { ...quiet, quietUntil: NOW + 50 })).toEqual({ nap: { on: true, until: NOW + 50 }, veil: true });
    expect(nextFloat(doc({ on: true, until: NOW + 50 }, true), { ...quiet, lastQuietUntil: NOW + 50 })).toEqual({ nap: { on: true, until: NOW + 30 }, veil: false });
    expect(nextFloat(doc({ on: true, until: null }, true), quiet)).toEqual({ nap: { on: true, until: NOW + 30 }, veil: false });
    expect(nextFloat(doc({ on: true, until: NOW + 50 }, true), { ...quiet, lastQuietUntil: NOW + 50, chosenNapUntil: NOW })).toEqual({ nap: null, veil: false });
  });
  it('keeps the longer of a chosen nap and the quiet tide', () => {
    expect(nextFloat(doc({ on: true, until: NOW + 99 }, true), { ...base, napShare: true, quietUntil: NOW + 50 })).toBeNull();
  });
  it('the private presence level veils and naps until it is left', () => {
    const priv = nextFloat(null, { ...base, presenceShared: false });
    expect(priv).toEqual({ nap: { on: true, until: null }, veil: true });
    expect(nextFloat(doc({ on: true, until: null }, true), { ...base, napShare: true })).toEqual({ nap: null, veil: false });
  });
  it('a level that is not known yet changes nothing I published', () => {
    const unknown = { ...base, presenceShared: null };
    expect(nextFloat(null, unknown)).toBeNull();
    expect(nextFloat(doc({ on: true, until: null }, true), unknown)).toBeNull();
    expect(nextFloat(doc(null, true), { ...unknown, quietUntil: NOW + 5 })).toBeNull();
    // a quiet tide that ended while the app was closed is still lifted
    expect(nextFloat(doc(null, true), unknown)).toEqual({ nap: null, veil: false });
  });
  it('taking the permission back clears the nap', () => {
    expect(nextFloat(doc({ on: true, until: NOW + 99 }), { ...base, napShare: false })).toEqual({ nap: null, veil: false });
  });
});

describe('normalising merged documents', () => {
  it('fills what a merge patch removed', () => {
    expect(normalizeMe({ dismissed: { a: '2026-12-01' } })).toMatchObject({ dock: null, touchCursor: null, napShare: null, coach: {}, dismissed: { a: '2026-12-01' } });
    expect(normalizeMe(undefined).tuck).toBeNull();
    expect(normalizeFloat('a', { nap: { on: true } as never, veil: true })).toMatchObject({ nap: { on: true, until: null }, veil: true });
    expect(normalizeFloat('a', undefined)).toBeNull();
  });
});

it('someone who chose not to be seen is not here', () => {
  expect(seenPresence({ online: true, at: 'unseen' })).toEqual({ online: false, route: null });
  expect(seenPresence({ online: true, at: '/' })).toEqual({ online: true, route: '/' });
  expect(seenPresence({ online: true, at: null })).toEqual({ online: true, route: null });
  expect(seenPresence({ online: false, at: '/' })).toEqual({ online: false, route: null });
});

it('deletes only my own old touch days', () => {
  const diff = (a: string, b: string): number => Math.round((Date.parse(a) - Date.parse(b)) / 86_400_000);
  const docs = [
    { id: '1', data: { from: 'a', day: '2026-12-01' } }, { id: '2', data: { from: 'a', day: '2026-12-10' } },
    { id: '3', data: { from: 'b', day: '2026-11-01' } },
  ];
  expect(staleTouchDays(docs, 'a', '2026-12-24', diff, 14)).toEqual(['1']);
});

describe('coach lines', () => {
  const i = { firstDay: true, cleared: {}, hasPartner: true, hasToday: true };
  it('come one at a time, in order', () => {
    expect(nextCoach(i)).toBe('otters');
    expect(nextCoach({ ...i, cleared: { otters: 'd' } })).toBe('touch');
    expect(nextCoach({ ...i, cleared: { otters: 'd', touch: 'd' } })).toBe('today');
    expect(nextCoach({ ...i, cleared: { otters: 'd', touch: 'd', today: 'd' } })).toBeNull();
  });
  it('skip the touch line alone, and stop after the first day', () => {
    expect(nextCoach({ ...i, hasPartner: false, cleared: { otters: 'd' } })).toBe('today');
    expect(nextCoach({ ...i, firstDay: false })).toBeNull();
  });
});

it('the next rollover is 04:00', () => {
  const at = (h: number, m: number): number => new Date(2026, 5, 10, h, m).getTime();
  expect(nextRollover(at(3, 59))).toBe(at(4, 0));
  expect(nextRollover(at(4, 0))).toBe(new Date(2026, 5, 11, 4).getTime());
});

it('the at-sea chip', () => {
  const s = { online: true, pending: 0, lost: false, wasLost: false, slow: false, justCaughtUp: false };
  expect(seaState(s)).toBeNull();
  expect(seaState({ ...s, online: false })).toBeNull(); // the first moment without signal is no news
  expect(seaState({ ...s, online: false, lost: true })).toBe('offline');
  expect(seaState({ ...s, online: false, lost: true, pending: 2 })).toBe('offlinePending');
  expect(seaState({ ...s, pending: 2 })).toBeNull();
  expect(seaState({ ...s, pending: 2, wasLost: true })).toBe('sending');
  expect(seaState({ ...s, pending: 2, slow: true })).toBe('slow'); // never "back in signal" to someone who had it all along
  expect(seaState({ ...s, justCaughtUp: true })).toBe('caught');
});
