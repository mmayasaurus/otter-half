import { describe, expect, it } from 'vitest';
import { weekKeyOf } from '@/core/services/day';
import { DAY, ME, NOW, WEEK, YOU, own, room } from './fixtures';
import { WEEK_MS, answerable, byNewest, mondayOf, nextRoomId, ownId, parseId, parseTopicId, roomId, targetOwnId, topicIdOf } from './ids';

const target = (checks: Parameters<typeof targetOwnId>[0], wanted?: string) => targetOwnId(checks, ME, YOU, WEEK, NOW, wanted);

describe('ids', () => {
  it('round-trips both kinds and refuses everything else', () => {
    expect(parseId(ownId(WEEK, 3))).toEqual({ week: WEEK, n: 3, mode: 'own' });
    expect(parseId(roomId(WEEK, 1))).toEqual({ week: WEEK, n: 1, mode: 'room' });
    for (const bad of ['', '2026-W52', '2026-W54-1', '2026-W00-1', '2026-W52-0', '2026-W52-l1', '2026-W52-1.x', '../x']) expect(parseId(bad)).toBeNull();
    expect(parseTopicId(topicIdOf('2026-W52-1', ME))).toEqual({ checkId: '2026-W52-1', member: ME });
    expect(parseTopicId('2026-W52-1')).toBeNull();
    expect(parseTopicId('2026-W52-1.')).toBeNull();
  });
  it('finds the Monday of a week, around New Year and in 53-week years', () => {
    expect(mondayOf('2026-W01')).toBe('2025-12-29');
    expect(mondayOf('2026-W52')).toBe('2026-12-21');
    expect(mondayOf('2026-W53')).toBe('2026-12-28');
    expect(mondayOf('2027-W01')).toBe('2027-01-04');
    expect(mondayOf('2020-W53')).toBe('2020-12-28');
    for (let i = 0; i < 700; i++) {
      const key = new Date(Date.UTC(2025, 0, 1) + i * DAY).toISOString().slice(0, 10);
      const monday = mondayOf(weekKeyOf(key));
      expect(Date.parse(key) - Date.parse(monday)).toBeGreaterThanOrEqual(0);
      expect(Date.parse(key) - Date.parse(monday)).toBeLessThan(WEEK_MS);
    }
  });
  it('sorts by week, then number', () => {
    const ids = ['2026-W51-2', '2026-W52-1', '2026-W52-10', '2026-W52-2'].map((id) => own(id)).sort(byNewest).map((c) => c.id);
    expect(ids).toEqual(['2026-W52-10', '2026-W52-2', '2026-W52-1', '2026-W51-2']);
  });
});

describe('targetOwnId', () => {
  it('starts the first check of the week, the same id on two offline phones', () => {
    expect(target([])).toBe('2026-W52-1');
    expect(targetOwnId([], YOU, ME, WEEK, NOW)).toBe('2026-W52-1');
  });
  it("joins the half the partner tucked in on Sunday when it is Monday", () => {
    const sunday = own('2026-W51-1', undefined, NOW - DAY);
    expect(target([sunday])).toBe('2026-W51-1');
  });
  it('holds that door open for exactly seven days', () => {
    expect(target([own('2026-W51-1', undefined, NOW - WEEK_MS)])).toBe('2026-W51-1');
    expect(target([own('2026-W51-1', undefined, NOW - WEEK_MS - 1)])).toBe('2026-W52-1');
  });
  it('prefers the newest of two waiting halves', () => {
    expect(target([own('2026-W51-1', undefined, NOW - DAY), own('2026-W52-1', undefined, NOW - 1)])).toBe('2026-W52-1');
  });
  it('reuses a check that was taken back, but only from this week', () => {
    expect(target([own('2026-W52-1')])).toBe('2026-W52-1');
    expect(target([own('2026-W51-1')])).toBe('2026-W52-1');
  });
  it('counts deleted checks so an id is never used twice', () => {
    expect(target([own('2026-W52-1', NOW, NOW, { deletedAt: NOW })])).toBe('2026-W52-2');
    expect(target([own('2026-W52-1', undefined, NOW, { deletedAt: NOW })])).toBe('2026-W52-2');
  });
  it('moves on after a finished one, and does not count side-by-side sessions', () => {
    expect(target([own('2026-W52-1', NOW, NOW), room('2026-W52-r4')])).toBe('2026-W52-2');
    expect(nextRoomId([own('2026-W52-1', NOW, NOW), room('2026-W52-r4')], WEEK)).toBe('2026-W52-r5');
  });
  it('honours ?for= however old, unless my half is already there', () => {
    const old = own('2026-W30-1', undefined, NOW - 100 * DAY);
    expect(target([old], old.id)).toBe(old.id);
    expect(target([own('2026-W30-1', NOW)], '2026-W30-1')).toBe('2026-W52-1');
    expect(target([], '2026-W30-1')).toBe('2026-W52-1');
  });
  it('has nobody to answer while unpaired', () => {
    expect(answerable([own('2026-W52-1', undefined, NOW)], ME, undefined, NOW)).toBeNull();
  });
});
