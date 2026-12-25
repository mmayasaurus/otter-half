import { describe, expect, it } from 'vitest';
import { canonicalJson, isSealed, jsonProblem, maskEvents, maskFor, seal, unseal } from './seal';
import type { TableEvent } from './types';

describe('seal', () => {
  it('matches the golden vector', () => {
    expect(seal({ hand: [3, 17, 42], name: 'Zoë' }, 'm1')).toEqual({ $sealed: 'aP9dNOR5jMFi9m5l2tI9Qck6jdLmZwG0gNm0ZgII4bug' });
  });
  it('round-trips any JSON', () => {
    const values = [null, 0, '', 'ünïcode 🦦', [], {}, [1, [2, [3]]], { a: { b: [true, false, null] }, name: 'Søren' }, 'x'.repeat(5000)];
    for (const v of values) for (const key of ['m1', 'another-id']) expect(unseal(seal(v, key), key)).toEqual(v);
  });
  it('gives different text for different keys, and never the plain numbers', () => {
    const deal = { hand: Array.from({ length: 52 }, (_, i) => 700 + i) };
    const a = seal(deal, 'm1').$sealed;
    expect(a).not.toBe(seal(deal, 'm2').$sealed);
    expect(a).not.toContain('hand');
    expect(deal.hand.filter((n) => a.includes(String(n))).length).toBeLessThan(3);
  });
  it('refuses damaged text and wrong keys', () => {
    const box = seal({ a: 1 }, 'm1');
    expect(() => unseal(box, 'm2')).toThrow('unseal');
    for (const text of ['', 'a', 'aA', 'b123', 'a!!!!', `${box.$sealed}*`]) expect(() => unseal({ $sealed: text }, 'm1')).toThrow('unseal');
    expect(() => unseal(null as never, 'm1')).toThrow('unseal');
  });
  it('recognises sealed values', () => {
    expect(isSealed(seal(1, 'k'))).toBe(true);
    for (const v of [null, 1, 'a', {}, { $sealed: 3 }]) expect(isSealed(v)).toBe(false);
  });
});

describe('masking', () => {
  const events: TableEvent[] = [{ t: 'draw', seat: 0, secret: { card: 9 } }, { t: 'draw', seat: 1, secret: { card: 5 } }, { t: 'stop', seat: 0 }];
  const hidden = { viewFor: (s: { hand: number }) => ({ ...s, hand: -1 }) };

  it('leaves open games alone', () => {
    expect(maskEvents({}, events, 0)).toEqual(events);
    expect(maskFor({}, { hand: 3 }, 1)).toEqual({ hand: 3 });
  });
  it('strips secrets for everyone but their owner', () => {
    expect(maskEvents(hidden, events, 0)).toEqual([events[0], { t: 'draw', seat: 1 }, events[2]]);
    expect(maskEvents(hidden, events, 'spectator')).toEqual([{ t: 'draw', seat: 0 }, { t: 'draw', seat: 1 }, events[2]]);
    expect(events[1]).toHaveProperty('secret');
    expect(maskFor(hidden, { hand: 3 }, 1)).toEqual({ hand: -1 });
  });
  it('uses the game’s own rule when it has one', () => {
    const game = { ...hidden, eventFor: (e: TableEvent, viewer: unknown) => (e.t === 'stop' ? null : { ...e, secret: undefined, viewer }) };
    expect(maskEvents(game, events, 1).map((e) => e.viewer)).toEqual([1, 1]);
  });
});

describe('JSON helpers', () => {
  it('sorts keys at every depth', () => {
    expect(canonicalJson({ b: [{ d: 1, c: 2 }], a: null })).toBe('{"a":null,"b":[{"c":2,"d":1}]}');
  });
  it('names what JSON cannot hold', () => {
    expect(jsonProblem({ a: [1, 'x', null, { b: true }] })).toBeNull();
    expect(jsonProblem({ a: { b: undefined } })).toBe('$.a.b is undefined');
    expect(jsonProblem([NaN])).toBe('$[0] is NaN');
    expect(jsonProblem({ when: new Date(0) })).toContain('$.when');
    expect(jsonProblem(new Map())).toContain('not a plain object');
  });
});
