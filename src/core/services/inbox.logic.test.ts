import { describe, expect, it } from 'vitest';
import {
  MAX_ITEMS,
  NUDGE_INTERVAL_MS,
  READ_TTL_MS,
  UNREAD_TTL_MS,
  canNudgeAt,
  clip,
  collapseId,
  expiredIds,
  nextNudgeAt,
  sortInbox,
  unreadCounts,
} from './inbox.logic';

const DAY = 86_400_000;
const now = Date.parse('2026-12-25T12:00:00Z');

describe('collapse ids', () => {
  it('gives one slot per recipient and key', () => {
    expect(collapseId('m1', 'table-chess:42')).toBe(collapseId('m1', 'table-chess:42'));
    expect(collapseId('m1', 'table-chess:42')).not.toBe(collapseId('m2', 'table-chess:42'));
    expect(collapseId('m1', 'table-chess:42')).not.toBe(collapseId('m1', 'table-chess:43'));
    expect(collapseId('m1', 'table-chess:42')).toMatch(/^[A-Za-z0-9._-]{1,80}$/);
  });
});

describe('sortInbox', () => {
  it('puts the newest first and is stable for equal times', () => {
    const sorted = sortInbox([
      { id: 'a', at: 10 },
      { id: 'c', at: 30 },
      { id: 'b', at: 30 },
      { id: 'd', at: 20 },
    ]);
    expect(sorted.map((i) => i.id)).toEqual(['c', 'b', 'd', 'a']);
  });
});

describe('unreadCounts', () => {
  it('counts unread overall and per feature', () => {
    const counts = unreadCounts([
      { feature: 'table-chess', readAt: null },
      { feature: 'table-chess', readAt: null },
      { feature: 'us-notes', readAt: null },
      { feature: 'us-notes', readAt: now },
      { feature: 'pet-cove', readAt: now },
    ]);
    expect(counts).toEqual({ total: 3, byFeature: { 'table-chess': 2, 'us-notes': 1 } });
    expect(unreadCounts([])).toEqual({ total: 0, byFeature: {} });
  });
});

describe('expiredIds', () => {
  it('expires read items a week after reading', () => {
    const items = [
      { id: 'fresh-read', at: now - 20 * DAY, readAt: now - READ_TTL_MS + 1 },
      { id: 'old-read', at: now - 20 * DAY, readAt: now - READ_TTL_MS },
      { id: 'unread', at: now - 20 * DAY, readAt: null },
    ];
    expect(expiredIds(items, now)).toEqual(['old-read']);
  });

  it('expires unread items after thirty days', () => {
    const items = [
      { id: 'waiting', at: now - UNREAD_TTL_MS + 1, readAt: null },
      { id: 'forgotten', at: now - UNREAD_TTL_MS, readAt: null },
    ];
    expect(expiredIds(items, now)).toEqual(['forgotten']);
  });

  it('keeps the newest items when over the limit, dropping read ones first', () => {
    const items = [];
    for (let i = 0; i < MAX_ITEMS; i++) items.push({ id: `u${i}`, at: now - i * 1000, readAt: null });
    items.push({ id: 'r-new', at: now, readAt: now });
    items.push({ id: 'r-old', at: now - DAY, readAt: now });
    expect(expiredIds(items, now).sort()).toEqual(['r-new', 'r-old']);
    const three = [
      { id: 'a', at: 1, readAt: null },
      { id: 'b', at: 2, readAt: null },
      { id: 'c', at: 3, readAt: 3 },
      { id: 'd', at: 4, readAt: null },
    ];
    expect(expiredIds(three, 5, { max: 3 })).toEqual(['c']);
    expect(expiredIds(three, 5, { max: 2 })).toEqual(['a', 'c']);
  });

  it('returns nothing for a tidy inbox', () => {
    expect(expiredIds([{ id: 'a', at: now, readAt: null }], now)).toEqual([]);
  });
});

describe('nudge throttle', () => {
  it('allows the first nudge and then one per hour', () => {
    expect(canNudgeAt(undefined, now)).toBe(true);
    expect(canNudgeAt(null, now)).toBe(true);
    expect(canNudgeAt(now - 1, now)).toBe(false);
    expect(canNudgeAt(now - NUDGE_INTERVAL_MS + 1, now)).toBe(false);
    expect(canNudgeAt(now - NUDGE_INTERVAL_MS, now)).toBe(true);
  });

  it('says when the next one is allowed', () => {
    expect(nextNudgeAt(undefined, now)).toBe(0);
    expect(nextNudgeAt(now - 60_000, now)).toBe(now - 60_000 + NUDGE_INTERVAL_MS);
    expect(nextNudgeAt(now - NUDGE_INTERVAL_MS, now)).toBe(0);
  });

  it('does not lock forever if a clock was badly wrong', () => {
    expect(canNudgeAt(now + 10 * NUDGE_INTERVAL_MS, now)).toBe(true);
    expect(canNudgeAt(now + 60_000, now)).toBe(false);
  });
});

describe('clip', () => {
  it('trims, bounds and nulls empty text', () => {
    expect(clip('  hello  ', 20)).toBe('hello');
    expect(clip('', 20)).toBeNull();
    expect(clip('   ', 20)).toBeNull();
    expect(clip(undefined, 20)).toBeNull();
    const long = clip('abcdefghij', 6);
    expect(long).toBe('abcde…');
    expect(long?.length).toBe(6);
  });
});
