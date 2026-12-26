import { describe, expect, it } from 'vitest';
import { FIXTURE, FIXTURE_LIMITS } from './fixture';
import { endingsByAgreeing, measure, validateTale } from './validate';
import type { Limits } from './validate';
import type { Tale, TaleMeta, TaleNode } from '../types';

const edit = (id: string, patch: Partial<TaleNode>): Tale =>
  ({ ...FIXTURE, nodes: FIXTURE.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)) });
const codes = (tale: Tale, limits: Partial<Limits> = {}, meta?: TaleMeta): string[] =>
  [...new Set(validateTale(tale, { ...FIXTURE_LIMITS, ...limits }, meta).map((i) => i.code))];
const node = (id: string): TaleNode => FIXTURE.nodes.find((n) => n.id === id) as TaleNode;
const gate = node('gate');
const META: TaleMeta = { text: 'x', title: 'x', slug: 'x', cover: 'gull', endings: 2, maxStops: 3, words: [0, 0] };

describe('validateTale', () => {
  it('passes the fixture', () => expect(validateTale(FIXTURE, FIXTURE_LIMITS)).toEqual([]));
  it('measures every path', () => {
    expect(measure(FIXTURE)).toMatchObject({ pages: [7, 8], forks: [2, 2], splits: [1, 1], stops: [3, 3], stakes: 1, paths: 6 });
    expect(endingsByAgreeing(FIXTURE)).toEqual(['cheese', 'stars']);
  });
  it('id', () => {
    expect(codes(edit('one', { next: 'nowhere' }))).toEqual(['id']);
    expect(codes({ ...FIXTURE, nodes: [...FIXTURE.nodes, node('one')] })).toEqual(['id']);
    expect(codes({ ...FIXTURE, start: 'zero' })).toEqual(['id']);
    expect(codes({ ...FIXTURE, nodes: [...FIXTURE.nodes, { ...node('up'), id: 'Up There' }] })).toEqual(['id']);
  });
  it('shape', () => {
    expect(codes(edit('one', { ending: node('down').ending }))).toEqual(['shape']);
    expect(codes(edit('gate', { split: node('dark').split }))).toEqual(['shape']);
    expect(codes(edit('gate', { choices: [...(gate.choices ?? [])].reverse() }))).toEqual(['shape']);
    expect(codes(edit('gate', { choices: [...(gate.choices ?? []), { id: 'c', label: 'Wait here', did: 'waited', to: 'dark' }] }))).toEqual(['shape']);
  });
  it('cycle', () => expect(codes(edit('hall', { next: 'one' }))).toEqual(['cycle']));
  it('reach', () => {
    const lonely: TaleNode = { id: 'lonely', text: ['Nobody comes here at all.'], next: 'up' };
    expect(codes({ ...FIXTURE, nodes: [...FIXTURE.nodes, lonely] })).toEqual(['reach']);
  });
  it('size', () => {
    expect(codes(FIXTURE, { nodes: [25, 40] })).toEqual(['size']);
    expect(codes(edit('end-up', { ending: { ...node('end-up').ending!, id: 'cheese' } }))).toContain('size');
  });
  it('path', () => {
    for (const key of ['pages', 'forks', 'splits', 'words'] as const) expect(codes(FIXTURE, { [key]: [300, 400] })).toEqual(['path']);
  });
  it('fork', () => {
    expect(codes(edit('left', { next: 'right' }))).toEqual(['fork']);
    expect(codes(edit('gate', { compromise: { to: 'left', line: 'x' } }))).toContain('fork');
  });
  it('stakes', () => {
    const same = edit('fork', { choices: [
      { id: 'a', label: 'Go up', did: 'went up', to: 'up' }, { id: 'b', label: 'Go up slowly', did: 'crept up', to: 'down' }] });
    const tale = { ...same, nodes: same.nodes.map((n) => (n.id === 'down' ? { id: 'down', text: ['And up again after all.'], next: 'end-up' } : n)) };
    expect(codes(tale, { endings: [1, 3] })).toEqual(['stakes']);
  });
  it('third-way', () => {
    expect(codes(FIXTURE, { thirdWays: 2 })).toEqual(['third-way']);
    expect(codes(FIXTURE, { plainForks: 2 })).toEqual(['third-way']);
  });
  it('split', () => expect(codes(FIXTURE, { splitReach: 1 })).toEqual(['split']));
  it('text', () => {
    expect(codes(edit('one', { text: ['Short.'] }))).toEqual(['text']);
    expect(codes(edit('one', { text: ['One here.', 'Two here.', 'Three here.'] }))).toEqual(['text']);
    expect(codes(edit('gate', { compromise: { to: 'over', line: 'x'.repeat(81) } }))).toEqual(['text']);
    expect(codes(edit('down', { ending: { ...node('down').ending!, title: 'x'.repeat(33) } }))).toEqual(['text']);
    const split = node('dark').split!;
    expect(codes(edit('dark', { split: { ...split, b: { text: 'Too few.', gists: split.b.gists } } }))).toContain('text');
    expect(codes(edit('dark', { split: { ...split, a: { text: split.a.text, gists: ['x'.repeat(81), 'y'] } } }))).toEqual(['text']);
  });
  it('token', () => {
    expect(codes(edit('one', { text: ['Hello there {name}, says the door.'] }))).toEqual(['token']);
    expect(codes(edit('one', { text: ['Hello there {a, says the door.'] }))).toEqual(['token']);
  });
  it('meta', () => {
    const words = [...measure(FIXTURE).words] as [number, number];
    expect(codes(FIXTURE, {}, { ...META, words })).toEqual([]);
    expect(codes(FIXTURE, {}, META)).toEqual(['meta']);
    expect(codes(FIXTURE, {}, { ...META, words, maxStops: 4 })).toEqual(['meta']);
    expect(codes(FIXTURE, {}, { ...META, words, endings: 3 })).toEqual(['meta']);
  });
});
