import { describe, expect, it } from 'vitest';
import { careRetryPlan, todayCount } from './store';
import type { EntryRow } from './types';

const NOW = 1_800_000_000_000;
const row = (id: string, over: Partial<EntryRow> = {}): EntryRow =>
  ({ id, v: 1, day: '2027-01-15', at: NOW - 60_000, x: 0.6, y: 0.6, state: 'sparkling', tags: [], share: 'me', ...over });

describe('careRetryPlan', () => {
  const plan = (rows: EntryRow[]) => {
    const p = careRetryPlan(rows, '2027-01-15', NOW);
    return { retry: p.retry.map((e) => e.id), skip: p.skip.map((e) => e.id) };
  };
  it('retries only today\'s entries that never reached the care log', () => {
    expect(plan([row('open'), row('done', { careId: 'c' }), row('skipped', { careId: 'skipped' })])).toEqual({ retry: ['open'], skip: [] });
  });
  it('leaves a fresh entry to the save that is still running', () => {
    expect(plan([row('young', { at: NOW - 14_000 })])).toEqual({ retry: [], skip: [] });
  });
  it('leaves an entry alone while another device is on it, and picks it up two minutes later', () => {
    expect(plan([row('busy', { careTry: NOW - 119_000 }), row('free', { careTry: NOW - 120_000 })])).toEqual({ retry: ['free'], skip: [] });
  });
  it('never logs an earlier day late', () => {
    expect(plan([row('old', { day: '2027-01-14' })])).toEqual({ retry: [], skip: ['old'] });
  });
});

it('counts only the entries of the asked day', () => {
  expect(todayCount([row('a'), row('b', { day: '2027-01-14' })], '2027-01-15')).toBe(1);
});
