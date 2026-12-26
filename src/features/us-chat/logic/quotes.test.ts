import { describe, expect, it } from 'vitest';
import type { Msg, ReplyRef } from '../model';
import { honestQuote, staleQuotes } from './quotes';
import { A, B, MIN, T0, msg } from './testkit';

const quoting = (m: Msg, patch: Partial<ReplyRef> = {}): ReplyRef => ({ m: m.m, id: m.id, by: m.by, kind: m.d.kind, snippet: 'secret', ...patch });
const gone = msg(A, T0, { text: null, unsentAt: T0 + MIN });
const kept = msg(A, T0 + 1);

describe('honestQuote', () => {
  it('drops the words and the picture of something unsent, and keeps where it was', () => {
    expect(honestQuote(quoting(gone, { thumb: 'pic' }), gone.d)).toEqual({ m: gone.m, id: gone.id, by: A, kind: 'text', snippet: null, thumb: null });
  });
  it('leaves every other quote as it is', () => {
    const r = quoting(kept);
    expect(honestQuote(r, kept.d)).toBe(r);
    expect(honestQuote(r, undefined)).toBe(r);
    expect(honestQuote(null, gone.d)).toBeNull();
    expect(honestQuote(undefined, undefined)).toBeUndefined();
  });
});

describe('staleQuotes', () => {
  it('finds replies that still hold unsent words, whoever wrote them, and nothing else', () => {
    const list = [
      gone, kept,
      msg(B, T0 + 10, { replyTo: quoting(gone) }),
      msg(A, T0 + 20, { replyTo: quoting(gone, { snippet: null, thumb: 'pic' }) }),
      msg(B, T0 + 30, { replyTo: quoting(gone, { snippet: null }) }),
      msg(B, T0 + 40, { replyTo: quoting(kept) }),
      msg(B, T0 + 50, { replyTo: quoting(msg(A, T0 - MIN)) }),
      msg(B, T0 + 60, { replyTo: quoting(gone), unsentAt: T0 + 70 }),
    ];
    const byId = new Map(list.map((m) => [m.id, m]));
    expect(staleQuotes(list, (id) => byId.get(id)).map((m) => m.id)).toEqual([list[2]!.id, list[3]!.id]);
  });
});
