import { describe, expect, it } from 'vitest';
import { STROKE_CAP, bothDrewToday, hasInk, roomLeft, signature, staleInk, undoTarget, visible } from './strokes';
import { clear, stroke } from './testkit';

const ids = (rows: { id: string }[]) => rows.map((r) => r.id);

describe('visible', () => {
  it('orders by id and slots a late stroke underneath', () => {
    const early = [stroke('c', 'ari'), stroke('d', 'sam')];
    expect(ids(visible([...early, stroke('a', 'sam')]))).toEqual(['a', 'c', 'd']);
  });
  it('skips hidden strokes', () => {
    expect(ids(visible([stroke('a', 'ari'), stroke('b', 'ari', { h: true })]))).toEqual(['a']);
  });
  it('starts after the last clear, and hiding the clear brings everything back', () => {
    const rows = [stroke('a', 'ari'), stroke('b', 'sam'), clear('c', 'ari'), stroke('d', 'sam')];
    expect(ids(visible(rows))).toEqual(['d']);
    expect(ids(visible([rows[0], rows[1], clear('c', 'ari', { h: true }), rows[3]]))).toEqual(['a', 'b', 'd']);
  });
});

describe('room', () => {
  const many = (n: number) => Array.from({ length: n }, (_, i) => stroke(String(i).padStart(4, '0'), 'ari'));
  it('counts down to the cap, erasers included, and undo frees a place', () => {
    const full = many(STROKE_CAP);
    full[5] = stroke('0005', 'ari', { pen: 'eraser' });
    expect(roomLeft(full)).toBe(0);
    full[9] = { ...full[9], h: true };
    expect(roomLeft(full)).toBe(1);
    expect(roomLeft(many(270))).toBe(30);
  });
  it('stops at 900 documents even when almost none are visible', () => {
    expect(roomLeft([...many(899), clear('9999', 'ari')])).toBe(0);
  });
});

describe('undoTarget', () => {
  it('is my newest, never the partner’s', () => {
    expect(undoTarget([stroke('a', 'ari'), stroke('b', 'sam')], 'ari')).toBe('a');
    expect(undoTarget([stroke('b', 'sam')], 'ari')).toBeNull();
  });
  it('can be my clear, but nothing behind an active one', () => {
    expect(undoTarget([stroke('a', 'ari'), clear('b', 'ari')], 'ari')).toBe('b');
    expect(undoTarget([stroke('a', 'ari'), clear('b', 'sam')], 'ari')).toBeNull();
    expect(undoTarget([stroke('a', 'ari'), clear('b', 'ari', { h: true })], 'ari')).toBe('a');
  });
  it('hiding my eraser brings the ink under it back', () => {
    const rows = [stroke('a', 'sam'), stroke('b', 'ari', { pen: 'eraser' })];
    const target = undoTarget(rows, 'ari');
    expect(ids(visible(rows.map((r) => (r.id === target ? { ...r, h: true as const } : r))))).toEqual(['a']);
  });
});

describe('bothDrewToday', () => {
  const dayOf = (at: number) => (at >= 1000 ? 'today' : 'before');
  const both = (rows: Parameters<typeof visible>[0]) => bothDrewToday(rows, 'ari', 'sam', 'today', dayOf);
  it('needs a pen stroke from each, today, still on the page', () => {
    expect(both([stroke('a', 'ari'), stroke('b', 'sam')])).toBe(true);
    expect(both([stroke('a', 'ari')])).toBe(false);
    expect(both([stroke('a', 'ari'), stroke('b', 'sam', { pen: 'eraser' })])).toBe(false);
    expect(both([stroke('a', 'ari'), stroke('b', 'sam', { h: true })])).toBe(false);
    expect(both([stroke('a', 'ari'), stroke('b', 'sam', { at: 5 })])).toBe(false);
    expect(bothDrewToday([stroke('a', 'ari'), stroke('b', 'sam')], 'ari', null, 'today', dayOf)).toBe(false);
  });
});

it('hasInk ignores a page of erasers', () => {
  expect(hasInk([stroke('a', 'ari', { pen: 'eraser' })])).toBe(false);
  expect(hasInk([stroke('a', 'ari')])).toBe(true);
});

it('signature follows the picture', () => {
  expect(signature([])).toBe('0:');
  expect(signature([stroke('a', 'ari'), stroke('b', 'sam')])).toBe('2:b');
});

describe('staleInk', () => {
  it('drops my old hidden strokes and everything behind an old clear, marker last', () => {
    const rows = [stroke('a', 'sam', { at: 1 }), stroke('b', 'ari', { at: 1, h: true }), clear('c', 'sam', { at: 1 }), stroke('d', 'ari', { at: 1, h: true }), stroke('e', 'sam', { at: 1, h: true }), stroke('f', 'ari', { at: 1 })];
    const out = staleInk(rows, 'ari', 100);
    expect(out).toEqual(['d', 'a', 'b', 'c']);
  });
  it('leaves everything younger alone', () => {
    expect(staleInk([stroke('a', 'ari', { at: 200, h: true }), clear('b', 'ari', { at: 200 })], 'ari', 100)).toEqual([]);
  });
});
