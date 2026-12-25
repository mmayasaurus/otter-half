import { describe, expect, it } from 'vitest';
import {
  WAVE_CAP, incomingWaves, myWavesOn, nextHeldRelease, pickWaveSlot, planWave, slotOf, staleWaveIds, wavesLeft,
  type WaveDoc, type WaveRow,
} from './waveRules';
import { zoneClock } from './zones';
import type { UsRef } from './types';

const TAG = '17q8sej';
const DAY = '2026-12-25';
const NOON = Date.UTC(2026, 11, 25, 12, 0);
const lisbon = { tz: 'Europe/Lisbon' };
const ref: UsRef = { module: 'us-lists', kind: 'list', id: 'l1', title: 'Groceries' };
const row = (slot: number, data: Partial<WaveDoc> = {}, day = DAY): WaveRow => ({
  id: `w.${TAG}.${day}.${slot}`, data: { from: 'a', to: 'b', preset: 'wave', day, at: NOON, ...data },
});
const plan = (rows: WaveRow[], extra: Partial<Parameters<typeof planWave>[0]> = {}) =>
  planWave({ preset: 'wave', me: 'a', partner: 'b', tag: TAG, today: DAY, at: NOON, rows, partnerPlace: lisbon, ...extra });

describe('slots', () => {
  it('picks the lowest free slot and stops at three', () => {
    expect(WAVE_CAP).toBe(3);
    expect(pickWaveSlot([])).toBe(1);
    expect(pickWaveSlot([row(1)])).toBe(2);
    expect(pickWaveSlot([row(1), row(3)])).toBe(2);
    expect(pickWaveSlot([row(2), row(3)])).toBe(1);
    expect(pickWaveSlot([row(1), row(2), row(3)])).toBeNull();
    expect(slotOf('w.x.2026-12-25.3')).toBe(3);
    expect(slotOf('w.x.2026-12-25.9')).toBe(0);
    expect(slotOf('garbage')).toBe(0);
  });

  it('counts only my waves for that local day', () => {
    const rows = [row(1), row(2, {}, '2026-12-24'), { ...row(1), id: `w.other00.${DAY}.1` }];
    expect(myWavesOn(rows, TAG, DAY).map((r) => r.id)).toEqual([`w.${TAG}.${DAY}.1`]);
    expect(wavesLeft(myWavesOn(rows, TAG, DAY))).toBe(2);
    expect(wavesLeft([row(1), row(2), row(3)])).toBe(0);
    expect(wavesLeft([])).toBe(3);
  });
});

describe('planWave', () => {
  it('sends in the first free slot', () => {
    const p = plan([]);
    expect(p).toEqual({ result: 'sent', id: `w.${TAG}.${DAY}.1`, doc: { from: 'a', to: 'b', preset: 'wave', day: DAY, at: NOON } });
    expect(plan([row(1)]).id).toBe(`w.${TAG}.${DAY}.2`);
  });

  it('refuses the fourth wave of the day and writes nothing', () => {
    const p = plan([row(1), row(2), row(3)]);
    expect(p).toEqual({ result: 'cap-reached' });
    // yesterday's waves do not count
    expect(plan([row(1, {}, '2026-12-24'), row(2, {}, '2026-12-24'), row(3, {}, '2026-12-24')]).result).toBe('sent');
  });

  it('is too soon for the same subject within the hour, whatever module asks', () => {
    const sent = plan([], { about: ref });
    expect(sent.doc?.aboutKey).toBe('us-lists.list.l1');
    expect(sent.doc?.about).toEqual(ref);
    const rows = [{ id: sent.id!, data: sent.doc! }];
    expect(plan(rows, { about: { ...ref, title: 'Renamed list' }, at: NOON + 59 * 60_000 })).toEqual({ result: 'too-soon' });
    expect(plan(rows, { about: ref, at: NOON + 60 * 60_000 }).result).toBe('sent');
    expect(plan(rows, { about: { ...ref, id: 'l2' }, at: NOON + 60_000 }).result).toBe('sent');
    expect(plan(rows, { at: NOON + 60_000 }).result).toBe('sent');
    // the partner's wave about the same thing does not block mine
    expect(plan([{ id: 'w.other00.2026-12-25.1', data: { ...sent.doc!, from: 'b', to: 'a' } }], { about: ref, at: NOON + 60_000 }).result).toBe('sent');
  });

  it('holds a wave that would land in the partner\'s quiet hours until their 08:00', () => {
    const at = Date.UTC(2026, 11, 25, 23, 10, 30); // 23:10 in Lisbon
    const p = plan([], { at });
    expect(p.result).toBe('held-for-quiet-hours');
    expect(p.doc?.heldUntil).toBe(Date.UTC(2026, 11, 26, 8, 0));
    expect(zoneClock(p.doc!.heldUntil!, 'Europe/Lisbon')).toMatchObject({ hour: 8, minute: 0 });
    // a held wave still uses a slot
    expect(p.id).toBe(`w.${TAG}.${DAY}.1`);
  });

  it('follows the partner\'s own window, including never-quiet', () => {
    const at = Date.UTC(2026, 11, 25, 23, 10);
    expect(plan([], { at, partnerPlace: { tz: 'Europe/Lisbon', quiet: { from: '10:00', to: '10:00' } } }).result).toBe('sent');
    expect(plan([], { at: NOON, partnerPlace: { tz: 'Europe/Lisbon', quiet: { from: '11:30', to: '12:30' } } }).doc?.heldUntil).toBe(NOON + 30 * 60_000);
    expect(plan([], { at, partnerPlace: { tz: 'Pacific/Auckland' } }).result).toBe('sent');
  });

  it('does nothing without a partner', () => {
    expect(plan([], { partner: null })).toEqual({ result: 'no-partner' });
  });
});

describe('receiving', () => {
  const mine = (id: string, data: Partial<WaveDoc>): WaveRow => ({ id, data: { from: 'a', to: 'b', preset: 'wave', day: DAY, at: NOON, ...data } });

  it('lists the partner\'s landed, unseen waves oldest first', () => {
    const rows = [
      mine('w2', { at: NOON + 2000, preset: 'splash', about: ref }), mine('w1', { at: NOON + 1000 }),
      mine('seen', { at: NOON - 1 }), { id: 'own', data: { from: 'b', to: 'a', preset: 'wave', day: DAY, at: NOON + 5 } as WaveDoc },
    ];
    expect(incomingWaves(rows, 'b', NOON, NOON + 5000)).toEqual([
      { id: 'w1', preset: 'wave', at: NOON + 1000, quiet: false },
      { id: 'w2', preset: 'splash', at: NOON + 2000, quiet: false, about: ref },
    ]);
    expect(incomingWaves(rows, 'b', NOON + 2000, NOON + 5000)).toEqual([]);
  });

  it('hides a held wave until its time, then reports it as quiet', () => {
    const until = NOON + 3_600_000;
    const rows = [mine('held', { at: NOON + 10, heldUntil: until })];
    expect(incomingWaves(rows, 'b', 0, until - 1)).toEqual([]);
    expect(nextHeldRelease(rows, 'b', 0, until - 1)).toBe(until);
    expect(incomingWaves(rows, 'b', 0, until)).toEqual([{ id: 'held', preset: 'wave', at: NOON + 10, quiet: true }]);
    expect(nextHeldRelease(rows, 'b', 0, until)).toBeNull();
  });

  it('finds my week-old waves for housekeeping', () => {
    const DAY_MS = 86_400_000;
    const rows = [mine('old', { at: NOON - 8 * DAY_MS }), mine('fresh', { at: NOON - 6 * DAY_MS }), mine('theirs', { from: 'b', to: 'a', at: NOON - 9 * DAY_MS })];
    expect(staleWaveIds(rows, 'a', NOON)).toEqual(['old']);
  });
});
