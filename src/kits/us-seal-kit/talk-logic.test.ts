import { describe, expect, it } from 'vitest';
import { TALKED_KEEP_MS, TALK_TEXT_MAX, cleanTalkText, copiesOf, findOpen, selectTalkLater } from './talk-logic';
import type { TalkLaterDoc } from './types';

const NOW = 100 * 86_400_000;
const row = (id: string, over: Partial<TalkLaterDoc> = {}) => ({
  id,
  data: { v: 1 as const, target: { module: 'us-decks', kind: 'card', id, title: id }, key: `k-${id}`, text: id, by: 'a',
    where: 'in-person' as const, at: 10, ...over },
});

describe('talk-later selection', () => {
  const rows = [
    row('new', { at: 30 }), row('old', { at: 5 }), row('raft', { where: 'raft-check', at: 1 }),
    row('talked', { doneAt: NOW - 1000, doneBy: 'b' }), row('talkedLater', { doneAt: NOW - 10 }),
    row('ancient', { doneAt: NOW - TALKED_KEEP_MS - 1 }), row('gone', { deletedAt: 9 }),
  ];
  it('open items only, oldest first, optionally in one place', () => {
    expect(selectTalkLater(rows, { now: NOW }).map((i) => i.id)).toEqual(['raft', 'old', 'new']);
    expect(selectTalkLater(rows, { now: NOW, where: 'in-person' }).map((i) => i.id)).toEqual(['old', 'new']);
  });
  it('includeDone adds the last 30 days, newest first, and nothing older or removed', () => {
    expect(selectTalkLater(rows, { now: NOW, where: 'in-person', includeDone: true }).map((i) => i.id))
      .toEqual(['old', 'new', 'talkedLater', 'talked']);
  });
  it('de-duplicates by target and place, ignoring talked and removed items', () => {
    expect(findOpen(rows, 'k-new', 'in-person')?.id).toBe('new');
    expect(findOpen(rows, 'k-new', 'raft-check')).toBeUndefined();
    expect(findOpen(rows, 'k-talked', 'in-person')).toBeUndefined();
    expect(findOpen(rows, 'k-gone', 'in-person')).toBeUndefined();
  });
  it('the same topic saved by both of us at once shows once, the earliest; the copies are known, so they go with it', () => {
    const twice = [row('b', { key: 'k', at: 21 }), row('a', { key: 'k', at: 20 }), row('raft', { key: 'k', where: 'raft-check' }), row('was', { key: 'k', at: 1, doneAt: NOW })];
    expect(selectTalkLater(twice, { now: NOW, where: 'in-person' }).map((i) => i.id)).toEqual(['a']);
    expect(selectTalkLater(twice, { now: NOW }).map((i) => i.id)).toEqual(['raft', 'a']);
    expect(copiesOf(twice, 'a')).toEqual(['b']);
    expect(copiesOf(twice, 'was')).toEqual([]);
    expect(copiesOf(twice, 'nope')).toEqual([]);
  });
  it('keeps the summary to one line of 140 characters', () => {
    expect(cleanTalkText('  two\n lines ')).toBe('two lines');
    expect(Array.from(cleanTalkText('é'.repeat(200)))).toHaveLength(TALK_TEXT_MAX);
    expect(cleanTalkText('x'.repeat(140))).toBe('x'.repeat(140));
  });
});
