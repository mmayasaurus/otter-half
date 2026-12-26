import { describe, expect, it } from 'vitest';
import {
  addDays, CONFIG_COLL, CONFIG_ID, configFor, currentConfig, dayKeyAt, dayStartAt, ensureConfigCore, offsetMinutes, pastDayKey, seedFor,
  setZoneCore, storedConfig, zoneEndsDay, type RaftDayDoc,
} from './raft-day';
import { pair, solo } from './testing/fake-io';
import type { RaftDayConfig } from './types';

const utc = (text: string): number => Date.parse(`${text.replace(' ', 'T')}Z`);
const cfg = (zone: string, offsetMin = 0): RaftDayConfig => ({ zone, offsetMin, rolloverHour: 4 });

describe('Raft day', () => {
  it.each([
    ['2026-12-25 03:59:59', 'Europe/Lisbon', '2026-12-24', '2026-12-25 04:00'],
    ['2026-12-25 04:00:00', 'Europe/Lisbon', '2026-12-25', '2026-12-26 04:00'],
    ['2026-12-24 18:59:59', 'Asia/Tokyo', '2026-12-24', '2026-12-24 19:00'],
    ['2026-12-24 19:00:00', 'Asia/Tokyo', '2026-12-25', '2026-12-25 19:00'],
    ['2026-12-25 11:59:59', 'America/Los_Angeles', '2026-12-24', '2026-12-25 12:00'],
    ['2027-03-14 08:59:59', 'America/New_York', '2027-03-13', '2027-03-14 09:00'],
    ['2027-03-14 09:00:00', 'America/New_York', '2027-03-14', '2027-03-15 08:00'],
    ['2027-11-07 07:59:59', 'America/New_York', '2027-11-06', '2027-11-07 08:00'],
    ['2027-11-07 08:00:00', 'America/New_York', '2027-11-07', '2027-11-08 09:00'],
    ['2026-12-31 23:30:00', 'Pacific/Kiritimati', '2027-01-01', '2027-01-01 14:00'],
  ])('%s UTC in %s is %s, until %s', (instant, zone, key, next) => {
    expect(dayKeyAt(utc(instant), cfg(zone))).toBe(key);
    expect(dayStartAt(addDays(key, 1), cfg(zone))).toBe(utc(`${next}:00`));
    expect(dayStartAt(key, cfg(zone))).toBeLessThanOrEqual(utc(instant));
  });

  it('is the same for two phones in different device zones', () => {
    const { raft, robin, sam } = pair();
    raft.apply([{ op: 'set', coll: CONFIG_COLL, id: CONFIG_ID, data: { v: 1, zone: 'Europe/Lisbon', offsetMin: 0, rolloverHour: 4 } }], 'm_robin');
    raft.deliver();
    raft.clock = utc('2026-12-25 03:00:00');
    expect(dayKeyAt(raft.clock, currentConfig(robin, 'America/Los_Angeles'))).toBe('2026-12-24');
    expect(dayKeyAt(raft.clock, currentConfig(sam, 'Asia/Tokyo'))).toBe('2026-12-24');
  });

  it('falls back to the stored offset when the device does not know the zone', () => {
    const odd = cfg('Moon/Tranquility', 540);
    expect(dayKeyAt(utc('2026-12-24 18:59:59'), odd)).toBe('2026-12-24');
    expect(dayKeyAt(utc('2026-12-24 19:00:00'), odd)).toBe('2026-12-25');
  });

  it('never goes below the floor key', () => {
    expect(dayKeyAt(utc('2026-12-25 12:00:00'), { ...cfg('UTC'), floorKey: '2026-12-26' })).toBe('2026-12-26');
    expect(dayKeyAt(utc('2026-12-27 12:00:00'), { ...cfg('UTC'), floorKey: '2026-12-26' })).toBe('2026-12-27');
  });

  it('knows zone offsets', () => {
    expect(offsetMinutes('Asia/Kolkata', utc('2026-12-25 00:00:00'))).toBe(330);
    expect(offsetMinutes('America/New_York', utc('2026-07-01 00:00:00'))).toBe(-240);
    expect(offsetMinutes('Nope/Nope', 0)).toBe(0);
  });

  it.each([['Asia/Tokyo', 540], ['America/New_York', -300], ['Asia/Kolkata', 330], ['UTC', 0]])('knows the offset of %s at any second', (zone, minutes) => {
    for (const second of ['00', '29', '31', '59']) expect(offsetMinutes(zone, utc(`2026-12-25 10:00:${second}`) + 999)).toBe(minutes);
  });

  it('finds the day of a past moment, whatever the floor says about today', () => {
    const at = utc('2026-12-25 12:00:00');
    const moved = { ...cfg('UTC'), floorKey: '2026-12-26' };
    expect(pastDayKey(at - 60_000, at, moved)).toBe('2026-12-26'); // the same day as now
    expect(pastDayKey(utc('2026-12-21 21:00:00'), at, moved)).toBe('2026-12-21');
    expect(pastDayKey(utc('2026-12-25 03:59:00'), at, cfg('UTC'))).toBe('2026-12-24');
    expect(pastDayKey(at + 86_400_000, at, cfg('UTC'))).toBe('2026-12-25');
    expect(pastDayKey(Number.NaN, at, cfg('UTC'))).toBe('2026-12-25');
  });

  it('knows when a new zone would end the day at once', async () => {
    const { raft, robin } = solo();
    raft.clock = utc('2026-12-26 01:55:00');
    await ensureConfigCore(robin, 'UTC');
    for (const zone of ['Asia/Tokyo', 'America/Los_Angeles', 'Europe/Paris']) {
      const before = currentConfig(robin);
      const said = zoneEndsDay(zone, raft.clock, before);
      expect(said).toBe(zone === 'Asia/Tokyo');
      await setZoneCore(robin, zone);
      expect(dayKeyAt(raft.clock, currentConfig(robin)) > dayKeyAt(raft.clock, before)).toBe(said);
      await setZoneCore(robin, 'UTC');
      raft.clock = utc('2026-12-27 12:00:00');
    }
  });

  it('rejects something that is not a day key', () => {
    expect(() => dayStartAt('yesterday', cfg('UTC'))).toThrow(/day key/);
  });
});

describe('config document', () => {
  it('is created once, whoever is first; the other phone adopts it', async () => {
    const { raft, robin, sam } = pair();
    await Promise.all([ensureConfigCore(robin, 'Asia/Tokyo'), ensureConfigCore(sam, 'Europe/Lisbon')]);
    expect(raft.docs.size).toBe(1);
    expect(storedConfig(robin)?.zone).toBe('Asia/Tokyo');
    expect(storedConfig(sam)).toEqual(storedConfig(robin));
    expect(storedConfig(robin)?.offsetMin).toBe(540);
  });

  it('stays provisional offline and does not trust an unconfirmed document', async () => {
    const { robin } = solo();
    robin.online(false);
    await expect(ensureConfigCore(robin, 'Asia/Tokyo')).rejects.toThrow('connection');
    expect(storedConfig(robin)).toBeNull();
    expect(currentConfig(robin, 'Asia/Tokyo').zone).toBe('Asia/Tokyo');
  });

  it('refuses an unknown zone', async () => {
    await expect(setZoneCore(solo().robin, 'Moon/Tranquility')).rejects.toMatchObject({ code: 'invalid' });
  });

  it('never moves the day backwards, over 200 random zone changes', async () => {
    const zones = ['Europe/Lisbon', 'Asia/Tokyo', 'America/Los_Angeles', 'America/New_York', 'Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Asia/Kolkata', 'UTC'];
    let s = 20261225;
    const random = (n: number): number => {
      s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5;
      return ((s ^ (s >>> 13)) >>> 0) % n;
    };
    for (let i = 0; i < 200; i++) {
      const { raft, robin } = solo();
      raft.clock = utc('2026-01-01 00:00:00') + random(700 * 24 * 60) * 60_000;
      await ensureConfigCore(robin, zones[random(zones.length)]);
      const before = dayKeyAt(raft.clock, currentConfig(robin));
      const target = zones[random(zones.length)];
      await setZoneCore(robin, target);
      expect(storedConfig(robin)?.zone).toBe(target);
      let last = dayKeyAt(raft.clock, currentConfig(robin));
      expect(last >= before).toBe(true);
      for (let h = 0; h < 60; h += 6) {
        const key = dayKeyAt(raft.clock + h * 3_600_000, currentConfig(robin));
        expect(key >= last).toBe(true);
        last = key;
      }
    }
  }, 30_000);

  it('keeps the document in its documented shape', async () => {
    const { raft, robin } = solo();
    await ensureConfigCore(robin, 'Europe/Lisbon');
    await setZoneCore(robin, 'Asia/Tokyo');
    const doc = robin.db.get<RaftDayDoc>(CONFIG_COLL, CONFIG_ID)?.data;
    expect(doc).toEqual({ v: 1, zone: 'Asia/Tokyo', offsetMin: 540, rolloverHour: 4, floorKey: dayKeyAt(raft.clock, configFor('Europe/Lisbon', raft.clock)) });
  });
});

describe('seeds', () => {
  it('matches the vectors', () => {
    expect(seedFor('raft_demo', 'word-tide-table', 'daily', '2026-12-25')).toBe(2034535991);
    expect(seedFor('raft_demo', 'word-tide-table', 'practice', '2026-12-25')).toBe(297943033);
    expect(seedFor('raft_demo', 'word-tidepool', 'daily', '2026-12-25')).toBe(2041782302);
  });
});
