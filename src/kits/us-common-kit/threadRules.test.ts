import { describe, expect, it } from 'vitest';
import { canEditComment, commentBody, hasNew, indexComments, indexReactions, markSeen, type CommentDoc } from './threadRules';

const target = { module: 'us-chat', kind: 'x', id: '1', title: 'T' } as const;
const doc = (id: string, data: Partial<CommentDoc>, pending = false) =>
  ({ id, pending, data: { key: 'k1', target, by: 'a', at: 1, text: 'hi', ...data } }) as never;

describe('commentBody', () => {
  it('takes text or a sticker, never both, never nothing', () => {
    expect(commentBody({ text: '  hello ' })).toEqual({ text: 'hello' });
    expect(commentBody({ text: 'hello', sticker: 'clam-yes' })).toEqual({ sticker: 'clam-yes' });
    expect(commentBody({ text: '   ' })).toBeNull();
    expect(commentBody({})).toBeNull();
    expect(commentBody({ text: 'x'.repeat(900) })).toEqual({ text: 'x'.repeat(500) });
  });
});

describe('indexComments', () => {
  it('groups by thread, oldest first, without removed ones', () => {
    const index = indexComments([doc('3', { at: 3 }, true), doc('1', { at: 1 }), doc('2', { at: 2, deletedAt: 9 }), doc('9', { key: 'k2' })]);
    expect(index.get('k1')?.map((c) => [c.id, c.pending])).toEqual([['1', false], ['3', true]]);
    expect(index.get('k2')).toHaveLength(1);
  });
});

describe('canEditComment', () => {
  it('is my own words for fifteen minutes', () => {
    const c = { by: 'a', at: 1000, text: 'hi' };
    expect(canEditComment(c, 'a', 1000 + 15 * 60_000 - 1)).toBe(true);
    expect(canEditComment(c, 'a', 1000 + 15 * 60_000)).toBe(false);
    expect(canEditComment(c, 'b', 1001)).toBe(false);
    expect(canEditComment({ by: 'a', at: 1000 }, 'a', 1001)).toBe(false);
  });
});

describe('seen', () => {
  it('is new only when the newest is theirs and later than my last look', () => {
    const c = (by: string, at: number) => ({ id: String(at), key: 'k', by, at, pending: false });
    expect(hasNew([], 'a', 0)).toBe(false);
    expect(hasNew([c('b', 5)], 'a', 0)).toBe(true);
    expect(hasNew([c('b', 5)], 'a', 5)).toBe(false);
    expect(hasNew([c('b', 5), c('a', 6)], 'a', 0)).toBe(false);
  });
  it('never moves back and keeps the 200 latest', () => {
    expect(markSeen({ k: 9 }, 'k', 5)).toEqual({ k: 9 });
    const many = Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`t${i}`, i + 1]));
    const next = markSeen(many, 'new', 1000);
    expect(Object.keys(next)).toHaveLength(200);
    expect(next.new).toBe(1000);
    expect(next.t0).toBeUndefined();
  });
});

describe('indexReactions', () => {
  it('keeps one emoji per person per thread', () => {
    const index = indexReactions([{ data: { key: 'k', by: 'a', emoji: '🔥', at: 1 } }, { data: { key: 'k', by: 'b', emoji: '🦦', at: 1 } }, { data: null }]);
    expect(index.get('k')).toEqual({ a: '🔥', b: '🦦' });
  });
});
