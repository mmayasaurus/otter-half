import { describe, expect, it } from 'vitest';
import type { CalEvent } from '../model';
import { backFromTrip, needsTripKeepsake, outcomeView, tripPhase } from './outcome';
import { ME, YOU, occ } from './testkit';

const at = (iso: string): number => Date.parse(iso);
const date = (d: Partial<CalEvent> = {}) => occ('a', { kind: 'date', day: '2026-06-13', start: '19:00', end: '22:00', tz: 'UTC', ...d });
const after = at('2026-06-14T09:00Z');

describe('outcomeView', () => {
  it('asks both once the date has ended', () => {
    expect(outcomeView(date(), ME, at('2026-06-13T21:59Z'), 'UTC').card).toBeNull();
    expect([ME, YOU].map((m) => outcomeView(date(), m, after, 'UTC').card)).toEqual(['ask', 'ask']);
  });
  it('after my yes: I am done, my partner may add theirs', () => {
    const o = date({ outcome: { yes: { [ME]: 5 } } });
    expect(outcomeView(o, ME, after, 'UTC')).toMatchObject({ card: null, happened: true, mine: true });
    expect(outcomeView(o, YOU, after, 'UTC')).toMatchObject({ card: 'confirm', happened: true, mine: false, saidBy: ME });
  });
  it('after a no the card goes for both, and a yes wins over a no', () => {
    const no = date({ outcome: { no: { by: ME, at: 5 } } });
    expect([ME, YOU].map((m) => outcomeView(no, m, after, 'UTC'))).toMatchObject([{ card: null, declined: true }, { card: null, declined: true }]);
    expect(outcomeView(date({ outcome: { yes: { [YOU]: 6 }, no: { by: ME, at: 5 } } }), ME, after, 'UTC')).toMatchObject({ declined: false, happened: true });
  });
  it('stops asking after two weeks', () => {
    expect(outcomeView(date(), ME, at('2026-06-27T21:59Z'), 'UTC').card).toBe('ask');
    expect(outcomeView(date(), ME, at('2026-06-27T22:00Z'), 'UTC').card).toBeNull();
  });
  it('never asks about a plain plan or a wrapped surprise', () => {
    expect(outcomeView(date({ kind: 'plain' }), ME, after, 'UTC').card).toBeNull();
    expect(outcomeView(date({ surprise: { by: ME, keep: 'day' } }), ME, after, 'UTC').card).toBeNull();
    expect(outcomeView(date({ surprise: { by: ME, keep: 'day', revealedAt: 1 } }), ME, after, 'UTC').card).toBe('ask');
  });
});

describe('trips', () => {
  const trip = occ('t', { kind: 'trip', day: '2026-06-10', endDay: '2026-06-12' });
  it('knows where it stands', () => {
    expect(tripPhase(trip, '2026-06-07')).toEqual({ phase: 'before', days: 3 });
    expect(tripPhase(trip, '2026-06-11')).toEqual({ phase: 'during', day: 2, of: 3, last: false });
    expect(tripPhase(trip, '2026-06-12')).toMatchObject({ last: true });
    expect(tripPhase(trip, '2026-06-13')).toEqual({ phase: 'after' });
  });
  it('welcomes you back for two weeks, until closed', () => {
    expect(backFromTrip(trip, ME, at('2026-06-12T20:00Z'), 'UTC')).toBe(false);
    expect(backFromTrip(trip, ME, at('2026-06-13T08:00Z'), 'UTC')).toBe(true);
    expect(backFromTrip({ ...trip, state: { dismissed: { [ME]: true } } }, ME, at('2026-06-13T08:00Z'), 'UTC')).toBe(false);
    expect(backFromTrip(trip, ME, at('2026-06-28T08:00Z'), 'UTC')).toBe(false);
  });
  it('is kept once, after its last day', () => {
    expect(needsTripKeepsake(trip, at('2026-06-12T23:00Z'), 'UTC')).toBe(false);
    expect(needsTripKeepsake(trip, at('2026-06-13T00:00Z'), 'UTC')).toBe(true);
    expect(needsTripKeepsake({ ...trip, state: { keptAt: 4 } }, at('2026-06-13T00:00Z'), 'UTC')).toBe(false);
  });
});
