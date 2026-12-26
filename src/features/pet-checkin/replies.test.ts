import { describe, expect, it } from 'vitest';
import { earlierReply, isCurrentReply, replyTarget } from './replies';
import type { Reaction } from './types';

const ask = (contentId: string, at: number, reply?: Reaction['reply']): Reaction => ({ v: 1, entryId: 'e', from: 'b', kind: 'ask', contentId, at, ...(reply ? { reply } : {}) });

describe('replies and what they answer', () => {
  it('ties an answer to the question on my screen', () => {
    const q = ask('ask-g7', 100);
    const reply = { kind: 'answer' as const, text: 'By the sea', at: 200, to: 'ask-g7', toAt: 100 };
    expect(replyTarget(q)).toEqual({ to: 'ask-g7', toAt: 100 });
    expect(isCurrentReply(ask('ask-g7', 100, reply))).toBe(true);
    // asked again later: the words are the same, so the answer still fits
    expect(isCurrentReply(ask('ask-g7', 150, reply))).toBe(true);
  });
  it('never shows an answer under a question that arrived in between', () => {
    const swapped = ask('ask-sp4', 150, { kind: 'answer', text: 'By the sea', at: 200, to: 'ask-g7', toAt: 100 });
    expect(isCurrentReply(swapped)).toBe(false);
    expect(earlierReply(swapped)).toEqual({ asked: 'Where did it start going well?', kind: 'answer' });
  });
  it('does the same for an offer', () => {
    const swapped: Reaction = { ...ask('offer-d5', 150, { kind: 'yes', at: 200, to: 'offer-d2', toAt: 100 }), kind: 'offer' };
    expect(isCurrentReply(swapped)).toBe(false);
    expect(earlierReply(swapped)?.asked).toBe('Walk and talk about anything else?');
  });
  it('lets a thank-you for replaced words go', () => {
    const own: Reaction = { v: 1, entryId: 'e', from: 'b', kind: 'line', text: 'New words', at: 150, reply: { kind: 'thanks', at: 200, toAt: 100 } };
    expect(isCurrentReply(own)).toBe(false);
    expect(earlierReply(own)).toBeNull();
    expect(isCurrentReply({ ...own, at: 100 })).toBe(true);
    // a bank line replaced by own words
    expect(isCurrentReply({ ...own, reply: { kind: 'thanks', at: 200, to: 'cheer-1', toAt: 100 } })).toBe(false);
    // own words replaced by a bank line
    expect(isCurrentReply({ ...own, contentId: 'cheer-1' })).toBe(false);
  });
  it('reads replies written before they carried a target, and none at all', () => {
    expect(isCurrentReply(ask('ask-g7', 100, { kind: 'answer', text: 'x', at: 200 }))).toBe(true);
    expect(isCurrentReply(ask('ask-g7', 300, { kind: 'answer', text: 'x', at: 200 }))).toBe(false);
    expect(isCurrentReply(ask('ask-g7', 100))).toBe(false);
    expect(earlierReply(ask('ask-g7', 100))).toBeNull();
  });
});
