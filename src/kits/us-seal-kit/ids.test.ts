import { describe, expect, it } from 'vitest';
import { SealError, sealErrorMessage } from './errors';
import {
  assertBodySize, assertCollection, assertSealId, cleanTeaser, cyrb53, draftId, gateId, isSealId, jsonBytes, latchId,
  parsePairDocId, partId, privateVotesId, safeKey, shortHash, slipId, stampId, strictId, yesId,
} from './ids';

const code = (fn: () => unknown): string | undefined => {
  try { fn(); } catch (e) { return e instanceof SealError ? e.code : 'other'; }
  return undefined;
};

describe('ids', () => {
  it('accepts 1–40 chars of [A-Za-z0-9_-] starting with a letter or digit', () => {
    for (const ok of ['a', '2026-12-25', 'main', 'A_b-9', 'x'.repeat(40)]) expect(isSealId(ok)).toBe(true);
    for (const bad of ['', 'has.dot', '_lead', '-lead', 'x'.repeat(41), 'sp ace', 'é', 'a/b', 5, null, undefined]) expect(isSealId(bad)).toBe(false);
  });
  it('throws bad-id for over-long or dotted ids and bad collections', () => {
    expect(code(() => assertSealId('2026.12.25'))).toBe('bad-id');
    expect(code(() => assertSealId('y'.repeat(41)))).toBe('bad-id');
    expect(code(() => assertSealId('fine-id'))).toBeUndefined();
    expect(code(() => assertCollection('us-tide-question.answers'))).toBeUndefined();
    expect(code(() => assertCollection('bad coll'))).toBe('bad-id');
    expect(code(() => assertCollection('x'.repeat(81)))).toBe('bad-id');
  });
  it('builds the document ids of section 5 and keeps them inside the platform limit', () => {
    expect(partId('p1', 'm1')).toBe('p1.p.m1');
    expect(gateId('p1')).toBe('p1.g');
    expect(slipId('p1', 'm1')).toBe('p1.s.m1');
    expect(draftId('k', 'm1')).toBe('_draft.k.m1');
    expect(strictId('e1')).toBe('e1.p');
    expect(stampId('e1')).toBe('e1.o');
    expect(yesId('d', 'm1')).toBe('d.y.m1');
    expect(privateVotesId('d', 'm1')).toBe('d.n.m1');
    expect(latchId('d')).toBe('d.m');
    const longest = [partId('x'.repeat(40), 'm'.repeat(32)), draftId('x'.repeat(40), 'm'.repeat(32))];
    for (const id of longest) expect(id.length).toBeLessThanOrEqual(80);
  });
  it('parses pair document ids back, including member ids with dots', () => {
    expect(parsePairDocId('p1.p.m.1')).toEqual({ pairId: 'p1', role: 'part', member: 'm.1' });
    expect(parsePairDocId('2026-12-25.s.abc')).toEqual({ pairId: '2026-12-25', role: 'slip', member: 'abc' });
    expect(parsePairDocId('p1.g')).toEqual({ pairId: 'p1', role: 'gate' });
    for (const other of ['_draft.k.m1', 'p1', 'p1.x.m', 'p1.p.', '.g']) expect(parsePairDocId(other)).toBeNull();
  });
  it('safeKey keeps short safe strings and hashes everything else, stably and in the id charset', () => {
    expect(safeKey('us-calendar.event.01JG3Z8QK4')).toBe('us-calendar.event.01JG3Z8QK4');
    const hashed = safeKey('us-lists.item.groceries/oat milk');
    expect(hashed).toMatch(/^h_[0-9a-z]{1,11}$/);
    expect(safeKey('us-lists.item.groceries/oat milk')).toBe(hashed);
    expect(safeKey('x'.repeat(61))).toMatch(/^h_[0-9a-z]+$/);
    expect(safeKey('x'.repeat(60))).toBe('x'.repeat(60));
    expect(safeKey('')).toMatch(/^h_/);
    expect(safeKey('a b')).not.toBe(safeKey('a c'));
  });
  it('cyrb53 is frozen', () => {
    expect(cyrb53('otter')).toBe(cyrb53('otter'));
    expect(cyrb53('')).toBe(3338908027751811);
    expect(cyrb53('a')).toBe(7929297801672961);
    expect(Number.isSafeInteger(cyrb53('some longer text with ünïcode'))).toBe(true);
    expect(shortHash('abc')).toBe(cyrb53('abc').toString(36));
  });
  it('measures bodies in UTF-8 bytes', () => {
    expect(jsonBytes('abc')).toBe(5);
    expect(jsonBytes('é')).toBe(4);
    expect(jsonBytes('🦦')).toBe(6);
    expect(jsonBytes({ a: 1 })).toBe(7);
    expect(code(() => assertBodySize('x'.repeat(48 * 1024)))).toBe('too-big'); // the quotes tip it over
    expect(code(() => assertBodySize('x'.repeat(48 * 1024 - 2)))).toBeUndefined();
  });
  it('teasers are one word of at most 24 characters', () => {
    expect(cleanTeaser('  soup  ')).toBe('soup');
    expect(cleanTeaser('two words')).toBe('two');
    expect(cleanTeaser('x'.repeat(30))).toBe('x'.repeat(24));
    expect(cleanTeaser('')).toBeUndefined();
    expect(cleanTeaser('   ')).toBeUndefined();
    expect(cleanTeaser(undefined)).toBeUndefined();
  });
});

describe('sealErrorMessage', () => {
  it('has the spec copy for every listed code and a calm fallback', () => {
    expect(sealErrorMessage(new SealError('offline'))).toBe("You're out of range. That one needs a connection; your words are saved as a draft.");
    expect(sealErrorMessage(new SealError('already-open'))).toBe("Too late to change: it's already open on their side.");
    expect(sealErrorMessage(new SealError('nothing-sealed'))).toBe("There's nothing sealed here yet.");
    expect(sealErrorMessage(new SealError('removed'))).toBe("You took this one back, so it's closed.");
    expect(sealErrorMessage(new SealError('not-open-yet'))).toBe('Not yet. It opens when its moment comes.');
    expect(sealErrorMessage(new SealError('too-big'))).toBe("That's a bit too long to seal. Trim it a little?");
    expect(sealErrorMessage(new SealError('busy'))).toBe("The tide's choppy. Try that once more.");
    for (const other of [new SealError('bad-id'), new SealError('bad-rule'), new SealError('not-yours'), new Error('x'), 'nope', null]) {
      expect(sealErrorMessage(other)).toBe("That didn't work. Nothing was lost.");
    }
    const offline = new Error('x'); offline.name = 'OfflineError';
    expect(sealErrorMessage(offline)).toContain('out of range');
  });
  it('SealError carries its code', () => {
    const e = new SealError('busy');
    expect(e).toBeInstanceOf(Error);
    expect(e.code).toBe('busy');
    expect(e.name).toBe('SealError');
  });
});
