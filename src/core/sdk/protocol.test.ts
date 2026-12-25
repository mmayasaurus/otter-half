import { describe, expect, it } from 'vitest';
import { fitWithin } from './blobs';
import {
  LIMITS, OpError, applyData, checkDocSize, incPath, isJson, isValidBlobId, isValidName, mergePatch, needsServer,
  validateBatch, validateOp,
} from './protocol';
import type { Json } from './types';

describe('mergePatch', () => {
  it('sets, replaces, removes and nests', () => {
    expect(mergePatch({ a: 1, b: { c: 2, d: 3 }, e: [1, 2] }, { a: null, b: { c: 9 }, e: [3], f: 'x' })).toEqual({
      b: { c: 9, d: 3 }, e: [3], f: 'x',
    });
  });
  it('creates from nothing and strips nulls inside new objects', () => {
    expect(mergePatch(undefined, { a: { b: null, c: 1 }, d: null })).toEqual({ a: { c: 1 } });
  });
  it('replaces non-objects whole', () => {
    expect(mergePatch({ a: 1 }, [1])).toEqual([1]);
    expect(mergePatch([1, 2], { a: 1 })).toEqual({ a: 1 });
    expect(mergePatch({ a: 'text' }, { a: { b: 1 } })).toEqual({ a: { b: 1 } });
  });
  it('never mutates its arguments', () => {
    const target = { a: { b: 1 } };
    const patch = { a: { c: [1] } };
    const out = mergePatch(target, patch) as { a: { c: number[] } };
    out.a.c.push(2);
    expect(target).toEqual({ a: { b: 1 } });
    expect(patch).toEqual({ a: { c: [1] } });
  });
  it('treats names from Object.prototype as ordinary keys', () => {
    expect(mergePatch({}, { constructor: { x: 1 } })).toEqual({ constructor: { x: 1 } });
  });
});

describe('incPath', () => {
  it('adds, starting from 0 and creating parents', () => {
    expect(incPath(undefined, 'n', 2)).toEqual({ n: 2 });
    expect(incPath({ a: { b: 1, z: 1 } }, 'a.b', -3)).toEqual({ a: { b: -2, z: 1 } });
    expect(incPath({}, 'a.b.c', 1)).toEqual({ a: { b: { c: 1 } } });
    expect(incPath({}, 'constructor', 1)).toEqual({ constructor: 1 });
  });
  it('does not mutate', () => {
    const doc = { a: { b: 1 } };
    incPath(doc, 'a.b', 1);
    expect(doc).toEqual({ a: { b: 1 } });
  });
  it('refuses what is not a number, not an object, or a bad path', () => {
    for (const run of [
      () => incPath({ n: 'x' }, 'n', 1),
      () => incPath({ a: 1 }, 'a.b', 1),
      () => incPath([1], 'a', 1),
      () => incPath({}, '', 1),
      () => incPath({}, 'a..b', 1),
      () => incPath({}, '__proto__.x', 1),
      () => incPath({}, 'n', NaN),
      () => incPath({ n: Number.MAX_VALUE }, 'n', Number.MAX_VALUE),
    ]) expect(run).toThrow(OpError);
  });
});

describe('validators', () => {
  it('names', () => {
    for (const ok of ['us-lists.items', 'a', 'A_b-1.2', 'x'.repeat(80)]) expect(isValidName(ok)).toBe(true);
    for (const bad of ['', 'x'.repeat(81), 'a b', 'a/b', 'é', 'a\n', 5, null, undefined]) expect(isValidName(bad)).toBe(false);
  });
  it('blob ids', () => {
    expect(isValidBlobId('a'.repeat(32))).toBe(true);
    for (const bad of ['a'.repeat(31), 'a'.repeat(33), '-'.repeat(32), '../' + 'a'.repeat(29)]) expect(isValidBlobId(bad)).toBe(false);
  });
  it('plain JSON only', () => {
    expect(isJson({ a: [1, 'x', null, true, { b: {} }] })).toBe(true);
    for (const bad of [undefined, NaN, Infinity, () => 1, new Date(), new Map(), { a: undefined }, JSON.parse('{"__proto__":{}}')]) {
      expect(isJson(bad)).toBe(false);
    }
    let deep: Json = 1;
    for (let i = 0; i < LIMITS.depth; i++) deep = [deep];
    expect(isJson(deep)).toBe(true);
    expect(isJson([deep])).toBe(false);
  });
  it('document size counts UTF-8 bytes', () => {
    expect(() => checkDocSize('x'.repeat(LIMITS.docBytes - 2))).not.toThrow();
    expect(() => checkDocSize('x'.repeat(LIMITS.docBytes - 1))).toThrow(OpError);
    expect(() => checkDocSize('é'.repeat(LIMITS.docBytes / 2))).toThrow(OpError);
  });
  it('operations', () => {
    const at = { coll: 'c', id: 'i' };
    for (const ok of [
      { op: 'set', ...at, data: null }, { op: 'set', ...at, data: 1, ifRev: 0, private: true, sealed: 'k' },
      { op: 'merge', ...at, patch: {} }, { op: 'inc', ...at, field: 'a.b', by: 1 }, { op: 'del', ...at, ifRev: 3 }, { op: 'reveal', ...at },
    ]) expect(() => validateOp(ok)).not.toThrow();
    for (const bad of [
      null, [], {}, { op: 'drop', ...at }, { op: 'set', ...at }, { op: 'set', coll: 'a b', id: 'i', data: 1 },
      { op: 'set', ...at, data: 1, ifRev: -1 }, { op: 'set', ...at, data: 1, ifRev: 1.5 }, { op: 'set', ...at, data: 1, private: 'yes' },
      { op: 'set', ...at, data: 1, sealed: 'a b' }, { op: 'inc', ...at, field: 'a', by: '1' }, { op: 'del', ...at, ifRev: '1' },
    ]) expect(() => validateOp(bad)).toThrow(OpError);
  });
  it('batches', () => {
    const op = { op: 'del', coll: 'c', id: 'i' };
    expect(() => validateBatch({ id: 'b', ops: Array(100).fill(op) })).not.toThrow();
    for (const bad of [{ id: 'b', ops: Array(101).fill(op) }, { id: 'b', ops: [] }, { ops: [op] }, { id: 'b', ops: [op, { op: 'x' }] }, 'x']) {
      expect(() => validateBatch(bad)).toThrow(OpError);
    }
  });
  it('knows which writes need the server', () => {
    const at = { coll: 'c', id: 'i' };
    expect(needsServer([{ op: 'set', ...at, data: 1 }, { op: 'inc', ...at, field: 'n', by: 1 }])).toBe(false);
    expect(needsServer([{ op: 'set', ...at, data: 1, ifRev: 0 }])).toBe(true);
    expect(needsServer([{ op: 'reveal', ...at }])).toBe(true);
  });
  it('applyData refuses results over the limit', () => {
    const half = 'x'.repeat(LIMITS.docBytes / 2);
    expect(() => applyData({ a: half }, { op: 'merge', coll: 'c', id: 'i', patch: { b: half } })).toThrow(OpError);
  });
});

describe('fitWithin', () => {
  it('scales the longest edge down and never up', () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(300, 200, 1600)).toEqual({ width: 300, height: 200 });
    expect(fitWithin(10_000, 1, 100)).toEqual({ width: 100, height: 1 });
  });
});
