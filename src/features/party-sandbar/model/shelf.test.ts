import { describe, expect, it } from 'vitest';
import { feedTextFor, heartState, keepsakesOfKind, sectionLabel, shelfRows, shelfSections, stickerAngle, titlesByHolder } from './shelf';
import { keep } from './fixtures';

const both = (a: number, b: number) => ({ by: { a, b } });

describe('heartState', () => {
  it('reads each side and ignores removed hearts', () => {
    expect(heartState(undefined, 'a', 'b')).toEqual({ mine: false, theirs: false, both: false, count: 0, bothAt: 0 });
    expect(heartState({ by: { a: 3 } }, 'a', 'b')).toMatchObject({ mine: true, theirs: false, count: 1 });
    expect(heartState({ by: { a: null, b: 3 } }, 'a', 'b')).toMatchObject({ mine: false, theirs: true, count: 1 });
    expect(heartState(both(3, 8), 'a', 'b')).toMatchObject({ both: true, count: 2, bothAt: 8 });
    expect(heartState({ by: { a: 3, someoneElse: 4 } }, 'a', null)).toMatchObject({ both: false, count: 1 });
  });
});

describe('sections and rows', () => {
  const list = [
    ...Array.from({ length: 8 }, (_, i) => keep(`d${i}`, { createdAt: i })),
    keep('book', { kind: 'book' }), keep('odd', { kind: 'whatever' }), keep('t', { kind: 'title' }), keep('fake', { kind: 'ours' }),
  ];
  const hearts = { d1: both(1, 50), d2: both(60, 2), d3: { by: { a: 1 } }, t: both(1, 1), ghost: both(1, 1) };
  const sections = shelfSections(list, hearts, 'a', 'b');

  it('puts what both hearted first, then the kinds in order, then odds and ends', () => {
    expect(sections.map((s) => [s.kind.key, s.total])).toEqual([['ours', 2], ['doodle', 8], ['book', 1], ['other', 2]]);
    expect(sections[0]!.items.map((k) => k.id)).toEqual(['d2', 'd1']);
    expect(sections[1]!.items.map((k) => k.id)).toEqual(['d7', 'd6', 'd5', 'd4', 'd3', 'd2']);
    expect(sections.slice(1, 3).map(sectionLabel)).toEqual(['Doodles', '1 book']);
  });
  it('breaks ties by id, newest first', () => {
    expect(keepsakesOfKind('doodle', [keep('a'), keep('b')], {}, 'a', 'b').map((k) => k.id)).toEqual(['b', 'a']);
  });
  it('flattens to a header and rows of two', () => {
    const rows = shelfRows(sections);
    expect(rows.map((r) => (r.type === 'header' ? 'h' : r.items.length))).toEqual(['h', 2, 'h', 2, 2, 2, 'h', 1, 'h', 2]);
    expect(new Set(rows.map((r) => r.key)).size).toBe(rows.length);
    expect(rows.slice(0, 2).map((r) => r.height)).toEqual([48, 196]);
  });
});

describe('titles, tilt and the feed line', () => {
  it('sorts titles by holder', () => {
    const t = (id: string, by: string[]) => keep(id, { kind: 'title', by });
    const g = titlesByHolder([t('1', ['a']), t('2', ['b']), t('3', ['a', 'b']), t('4', []), keep('x')], 'a', 'b');
    expect([g.mine, g.theirs, g.shared].map((l) => l.map((k) => k.id))).toEqual([['1'], ['2'], ['4', '3']]);
    expect(titlesByHolder([t('2', ['b'])], 'a', null).shared).toHaveLength(1);
  });
  it('tilts by at most six degrees, always the same way', () => {
    const all = Array.from({ length: 40 }, (_, i) => stickerAngle(1_700_000_000_000 + i));
    expect(Math.min(...all)).toBe(-6);
    expect(Math.max(...all)).toBe(6);
    expect(stickerAngle(13)).toBe(-6);
  });
  it('names what was made, and never repeats an answer', () => {
    expect(feedTextFor({ kind: 'doodle', title: 'Moody kettle' })).toBe('hearted the same keepsake, “Moody kettle”');
    for (const kind of ['discovery', 'card', 'brand-new']) expect(feedTextFor({ kind, title: 'A secret' })).toBe('hearted the same keepsake');
    const long = feedTextFor({ kind: 'book', title: 'x'.repeat(60) });
    expect(long).toBe(`hearted the same keepsake, “${'x'.repeat(39)}…”`);
    expect(feedTextFor({ kind: 'book', title: 'y'.repeat(40) })).toContain('y'.repeat(40));
  });
});
