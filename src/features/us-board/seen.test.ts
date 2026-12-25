import { describe, expect, it } from 'vitest';
import { NO_SEEN, isNew, isUnopened, markSeen, mergeSeen, sameSeen } from './seen';
import { doodle, note } from './testkit';

const me = 'sam';

describe('isNew', () => {
  it('is the partner’s change since I last looked', () => {
    expect(isNew(note('a', 'ari', 10), NO_SEEN, me)).toBe(true);
    expect(isNew(note('a', me, 10), NO_SEEN, me)).toBe(false);
    expect(isNew(note('a', me, 10, { freshAt: 20, freshBy: 'ari' }), NO_SEEN, me)).toBe(true);
    expect(isNew(note('a', 'ari', 10), { upTo: 10, at: {} }, me)).toBe(false);
    expect(isNew(note('a', 'ari', 10), { upTo: 0, at: { a: 10 } }, me)).toBe(false);
    expect(isNew(note('a', 'ari', 10, { freshAt: 11 }), { upTo: 0, at: { a: 10 } }, me)).toBe(true);
  });
  it('is never true off the board', () => {
    for (const off of [{ washId: 'w' }, { deletedAt: 5 }, { off: true as const }]) expect(isNew(note('a', 'ari', 10, off), NO_SEEN, me)).toBe(false);
  });
});

const DAY = 86_400_000;
const NOW = 100 * DAY;

describe('markSeen', () => {
  it('folds what is older than 30 days and keeps the rest by name', () => {
    const items = [note('old', 'ari', 60 * DAY), note('recent', 'ari', 90 * DAY)];
    const both = markSeen(markSeen(NO_SEEN, items, 'old', me, NOW), items, 'recent', me, NOW);
    expect(both).toEqual({ upTo: 70 * DAY, at: { recent: 90 * DAY } });
  });
  it('stops below an older pin that is still new', () => {
    const items = [note('old', 'ari', 50 * DAY), note('b', 'ari', 60 * DAY)];
    expect(markSeen(NO_SEEN, items, 'b', me, NOW)).toEqual({ upTo: 50 * DAY - 1, at: { b: 60 * DAY } });
  });
  it('lets a pin made offline a day earlier still arrive as new', () => {
    const seen = markSeen(NO_SEEN, [note('b', 'ari', 99 * DAY)], 'b', me, NOW);
    expect(isNew(note('late', 'ari', 98 * DAY), seen, me)).toBe(true);
    expect(isUnopened(doodle('gift', 'ari', 98 * DAY, { gift: { to: me } }), seen, me)).toBe(true);
  });
  it('forgets pins that are gone and never moves backwards', () => {
    const items = [note('b', 'ari', 90 * DAY)];
    expect(markSeen({ upTo: 80 * DAY, at: { ghost: 95 * DAY } }, items, 'b', me, NOW)).toEqual({ upTo: 80 * DAY, at: { b: 90 * DAY } });
  });
  it('ignores an unknown id', () => {
    expect(markSeen(NO_SEEN, [], 'x', me, NOW)).toBe(NO_SEEN);
  });
});

describe('doodle notes', () => {
  const gift = doodle('g', 'ari', 10, { gift: { to: me } });
  it('are wrapped for the reader only, until opened', () => {
    expect(isUnopened(gift, NO_SEEN, me)).toBe(true);
    expect(isUnopened(gift, NO_SEEN, 'ari')).toBe(false);
    const opened = markSeen(NO_SEEN, [gift], 'g', me, NOW);
    expect(isUnopened(gift, opened, me)).toBe(false);
  });
  it('do not wrap again when more ink arrives', () => {
    const older = note('a', 'ari', 5);
    const opened = markSeen(NO_SEEN, [older, gift], 'g', me, NOW);
    const inked = { ...gift, freshAt: 50 };
    expect(isUnopened(inked, opened, me)).toBe(false);
    expect(isNew(inked, opened, me)).toBe(true);
  });
  it('stay wrapped when other pins are seen, even with later ink on them', () => {
    const inked = { ...gift, freshAt: 50 };
    const next = markSeen(NO_SEEN, [inked, note('b', 'ari', 60)], 'b', me, NOW);
    expect(isUnopened(inked, next, me)).toBe(true);
  });
});

it('merges two devices towards seen', () => {
  const m = mergeSeen({ upTo: 5, at: { a: 9 } }, { upTo: 7, at: { a: 8, b: 12 } });
  expect(m).toEqual({ upTo: 7, at: { a: 9, b: 12 } });
  expect(sameSeen(m, { upTo: 7, at: { b: 12, a: 9 } })).toBe(true);
  expect(sameSeen(m, NO_SEEN)).toBe(false);
});
