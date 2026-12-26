import { describe, expect, it } from 'vitest';
import { FIXTURE } from './fixture';
import { resolveFork, voteOf } from './resolve';
import { canLeave, longestRemaining, nodeOf, progress, skipTo, walk } from './walk';
import type { ChoiceId, Pair, Seat, StopAnswer, TaleNode } from '../types';

const gate = nodeOf(FIXTURE, 'gate');
const fork = nodeOf(FIXTURE, 'fork');
const vote = (n: string, v: ChoiceId | 'easy'): StopAnswer => ({ n, v });
const told = (n: string): StopAnswer => ({ n, s: 'told' });
const three: TaleNode = { id: 'tri', text: ['x'], choices: (['a', 'b', 'c'] as const).map((id) => ({ id, label: id, did: id, to: `to-${id}` })) };
const run = (node: TaleNode, a: ChoiceId | 'easy', b: ChoiceId | 'easy', tide: Seat = 'a') =>
  resolveFork(node, vote(node.id, a), vote(node.id, b), tide, 'seed', 0);

describe('resolveFork', () => {
  it('goes with an agreed choice and leaves the tide', () => {
    for (const tide of ['a', 'b'] as const) expect(run(fork, 'b', 'b', tide)).toEqual({ how: 'sync', to: 'down', pick: 'b', tideAfter: tide });
    expect(run(three, 'c', 'c')).toMatchObject({ how: 'sync', to: 'to-c' });
  });
  it('follows the only opinion', () => {
    expect(run(fork, 'easy', 'b')).toEqual({ how: 'easy', to: 'down', pick: 'b', tideAfter: 'a' });
    expect(run(gate, 'a', 'easy', 'b')).toEqual({ how: 'easy', to: 'left', pick: 'a', tideAfter: 'b' });
  });
  it('drifts by the seed when both are happy, the same every time, over every choice', () => {
    const picks = Array.from({ length: 40 }, (_, slot) => resolveFork(three, vote('tri', 'easy'), vote('tri', 'easy'), 'b', 's', slot));
    expect(new Set(picks.map((p) => p.pick))).toEqual(new Set(['a', 'b', 'c']));
    expect(picks[3]).toEqual(resolveFork(three, vote('tri', 'easy'), vote('tri', 'easy'), 'b', 's', 3));
    expect(picks.every((p) => p.how === 'drift' && p.tideAfter === 'b')).toBe(true);
  });
  it('finds the third way, whoever holds the tide', () => {
    expect(run(gate, 'a', 'b')).toEqual({ how: 'compromise', to: 'over', tideAfter: 'a' });
    expect(run(gate, 'b', 'a', 'b')).toEqual({ how: 'compromise', to: 'over', tideAfter: 'b' });
  });
  it('lets the tide decide, then passes it over', () => {
    expect(run(fork, 'a', 'b', 'a')).toEqual({ how: 'tide', to: 'up', pick: 'a', tideAfter: 'b' });
    expect(run(fork, 'a', 'b', 'b')).toEqual({ how: 'tide', to: 'down', pick: 'b', tideAfter: 'a' });
    expect(run(three, 'c', 'b', 'a')).toEqual({ how: 'tide', to: 'to-c', pick: 'c', tideAfter: 'b' });
  });
  it('reads anything that does not belong here as happy either way', () => {
    expect(voteOf(fork, null)).toBe('easy');
    expect(voteOf(fork, vote('gate', 'a'))).toBe('easy');
    expect(voteOf(fork, vote('fork', 'c'))).toBe('easy');
    expect(voteOf(fork, told('fork'))).toBe('easy');
    expect(resolveFork(fork, null, vote('fork', 'a'), 'b', 's', 0)).toMatchObject({ how: 'easy', to: 'up' });
  });
});

const pair = (a: StopAnswer | null, b: StopAnswer | null): Pair => ({ a, b });
const answers = {
  gate: (a: ChoiceId, b: ChoiceId) => pair(vote('gate', a), vote('gate', b)),
  dark: pair(told('dark'), { n: 'dark', s: 1 }),
  fork: (a: ChoiceId, b: ChoiceId) => pair(vote('fork', a), vote('fork', b)),
};

describe('walk', () => {
  it('waits at the first stop', () => {
    expect(walk(FIXTURE, 'b', [], 's')).toEqual({ path: ['one', 'gate'], stops: [], open: { slot: 0, page: 1, kind: 'fork' }, tide: 'b' });
  });
  it('waits at a split scene, and does not look past a gap', () => {
    const w = walk(FIXTURE, 'a', [answers.gate('a', 'a'), undefined, answers.fork('a', 'a')], 's');
    expect(w.path).toEqual(['one', 'gate', 'left', 'dark']);
    expect(w.open).toEqual({ slot: 1, page: 3, kind: 'split' });
    expect(w.stops).toEqual([{ slot: 0, page: 1, kind: 'fork', how: 'sync', pick: 'a' }]);
  });
  it('reaches each ending', () => {
    const down = walk(FIXTURE, 'a', [answers.gate('a', 'b'), answers.dark, answers.fork('b', 'b')], 's');
    expect(down).toMatchObject({ ending: 'cheese', tide: 'a', path: ['one', 'gate', 'over', 'dark', 'hall', 'fork', 'down'] });
    expect(down.stops.map((s) => s.how)).toEqual(['compromise', undefined, 'sync']);
    const up = walk(FIXTURE, 'a', [answers.gate('b', 'b'), answers.dark, answers.fork('a', 'b')], 's');
    expect(up).toMatchObject({ ending: 'stars', tide: 'b' });
  });
  it('gives the tide back when it is used a second time', () => {
    const chain: TaleNode[] = [1, 2].map((i) => ({ id: `f${i}`, text: ['x'], choices: [
      { id: 'a', label: 'a', did: 'a', to: i === 1 ? 'f2' : 'end' }, { id: 'b', label: 'b', did: 'b', to: i === 1 ? 'x' : 'y' }] }));
    const end = (id: string): TaleNode => ({ id, text: ['x'], ending: { id, title: 'End', tone: 'quiet', glyph: 'x', line: 'x', ask: 'x' } });
    const tale = { id: 'tale-9998', rev: 1, start: 'f1', nodes: [...chain, end('end'), end('x'), end('y')] };
    const both = (n: string) => pair(vote(n, 'a'), vote(n, 'b'));
    expect(walk(tale, 'a', [both('f1')], 's').tide).toBe('b');
    expect(walk(tale, 'a', [both('f1'), both('f2')], 's')).toMatchObject({ tide: 'a', ending: 'y' });
  });
  it('comes out the same with the seats swapped, as long as the tide sits with the same person', () => {
    const one = walk(FIXTURE, 'a', [answers.gate('b', 'b'), answers.dark, answers.fork('a', 'b')], 's');
    const two = walk(FIXTURE, 'b', [answers.gate('b', 'b'), answers.dark, answers.fork('b', 'a')], 's');
    expect(two.path).toEqual(one.path);
  });
  it('gives up on a tale that runs in a circle', () => {
    const loop = { ...FIXTURE, nodes: FIXTURE.nodes.map((n) => (n.id === 'left' ? { ...n, next: 'left' } : n)) };
    expect(() => walk(loop, 'a', [answers.gate('a', 'a')], 's')).toThrow(/does not end/);
  });
});

describe('along the way', () => {
  const w = walk(FIXTURE, 'a', [answers.gate('a', 'a'), answers.dark], 's'); // one gate left dark hall fork
  it('knows how much is left at most', () => {
    expect(longestRemaining(FIXTURE, 'end-up')).toBe(0);
    expect(longestRemaining(FIXTURE, 'fork')).toBe(2);
    expect(longestRemaining(FIXTURE, 'one')).toBe(7);
    expect(progress(FIXTURE, w.path, 0)).toBe(0);
    expect(progress(FIXTURE, [...w.path, 'down'], 6)).toBe(1);
  });
  it('leaves a stop only after its reveal', () => {
    expect(canLeave(w, 0, 0)).toBe(true);
    expect(canLeave(w, 1, 0)).toBe(false);
    expect(canLeave(w, 1, 1)).toBe(true);
    expect(canLeave(w, 5, 2)).toBe(false);
  });
  it('skips known pages, never a stop, an ending or a new page', () => {
    expect(skipTo(FIXTURE, w.path, 1, new Set(['left']))).toBe(3);
    expect(skipTo(FIXTURE, w.path, 1, new Set())).toBe(2);
    expect(skipTo(FIXTURE, w.path, 3, new Set(['hall']))).toBe(5);
    expect(skipTo(FIXTURE, [...w.path, 'up', 'end-up'], 5, new Set(['up', 'end-up']))).toBe(7);
    expect(skipTo(FIXTURE, w.path, 5, new Set())).toBe(5);
  });
});
