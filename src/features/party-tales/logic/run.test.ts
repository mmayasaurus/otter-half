// What a finished tale leaves behind, and the tale read with Barnacle.
import { describe, expect, it } from 'vitest';
import { barnacle } from '@/kits/party-play-kit';
import { FIXTURE } from './fixture';
import { runOf } from './run';
import { foundFirst } from './shelf';
import { barnacleAnswer, soloSeat, soloWalk } from './solo';
import { advanceTo, nodeOf, phaseAt, walk } from './walk';
import type { Pair, RunRecord, StopAnswer } from '../types';

/** Agrees at every fork on the choice at `pick`, and says everything out loud. */
function agree(pick: number): Pair[] {
  const pairs: Pair[] = [];
  for (let w = walk(FIXTURE, 'a', pairs, 's'); w.open; w = walk(FIXTURE, 'a', pairs, 's')) {
    const node = nodeOf(FIXTURE, w.path[w.open.page] as string);
    const c = node.choices?.[Math.min(pick, node.choices.length - 1)];
    const x: StopAnswer = c ? { n: node.id, v: c.id } : { n: node.id, s: 'told' };
    pairs.push({ a: x, b: x });
  }
  return pairs;
}

describe('runOf', () => {
  it('is nothing before the ending', () => expect(runOf(FIXTURE, walk(FIXTURE, 'a', [], 's'), [], { a: 'm1', b: 'm2' }, 5)).toBeNull());
  it('is the same on both phones, whatever the time', () => {
    const pairs = agree(0);
    const w = walk(FIXTURE, 'a', pairs, 's');
    const one = runOf(FIXTURE, w, pairs, { a: 'm1', b: 'm2' }, 5);
    const two = runOf(FIXTURE, walk(FIXTURE, 'a', [...pairs], 's'), [...pairs], { a: 'm1', b: 'm2' }, 9);
    expect({ ...two, at: 5 }).toEqual(one);
    expect(one?.path).toEqual(w.path);
    expect(one?.stops.every((s) => s.a.n === s.n && s.b.n === s.n)).toBe(true);
    expect(one?.tideNext).toBe('m1');
  });
});

describe('an ending found', () => {
  const at = (id: string, when: number, endingId = 'cheese'): RunRecord => ({ ...(runOf(FIXTURE, walk(FIXTURE, 'a', agree(0), 's'), agree(0), { a: 'm1', b: 'm2' }, when) as RunRecord), id, endingId });
  it('belongs to the earliest run, and to one run only when two finish at once', () => {
    const runs = [at('s2', 10), at('s1', 10), at('s3', 4, 'stars')];
    expect(runs.filter((r) => foundFirst(runs, r)).map((r) => r.id)).toEqual(['s1', 's3']);
    expect(runs.filter((r) => foundFirst(runs, r)).map((r) => r.id)).toEqual(['s1', 's3']); // asked again
  });
});

describe('with Barnacle', () => {
  const answers = (seat: 'a' | 'b', seed: string): StopAnswer[] => {
    const mine: StopAnswer[] = [];
    for (let w = soloWalk(FIXTURE, { seat, seed, answers: mine }, barnacle.pick).walk; w.open; w = soloWalk(FIXTURE, { seat, seed, answers: mine }, barnacle.pick).walk) {
      const node = nodeOf(FIXTURE, w.path[w.open.page] as string);
      mine.push(node.choices ? { n: node.id, v: 'a' } : { n: node.id, s: 0 });
    }
    return mine;
  };
  it('walks to an ending from my answers alone, and the same way every time', () => {
    for (const seed of ['x', 'y', 'z']) {
      const run = { seat: 'b' as const, seed, answers: answers('b', seed) };
      const { walk: w } = soloWalk(FIXTURE, run, barnacle.pick);
      expect(w.ending).toBeTruthy();
      expect(soloWalk(FIXTURE, run, barnacle.pick).walk).toEqual(w);
    }
  });
  it('never says "either", and tells the dramatic version', () => {
    const fork = FIXTURE.nodes.find((n) => n.choices)!;
    for (let slot = 0; slot < 20; slot++) expect(barnacleAnswer(fork, 's', slot, barnacle.pick)).toMatchObject({ v: expect.stringMatching(/^[abc]$/) });
    expect(barnacleAnswer(FIXTURE.nodes.find((n) => n.split)!, 's', 1, barnacle.pick)).toMatchObject({ s: 1 });
  });
  it('gives me the other half every second time', () => {
    expect(soloSeat([], 't')).toBe('a');
    expect(soloSeat([{ taleId: 't' }, { taleId: 'u' }], 't')).toBe('b');
    expect(soloSeat([{ taleId: 't' }, { taleId: 't' }], 't')).toBe('a');
  });
});

describe('where I am', () => {
  const pairs = agree(0);
  const w = walk(FIXTURE, 'a', pairs, 's');
  it('knows what a page asks for', () => {
    const open = walk(FIXTURE, 'a', [], 's');
    const p = open.open?.page as number;
    expect(phaseAt(open, 0, 0, false).phase).toBe('page');
    expect(phaseAt(open, p, 0, false)).toEqual({ phase: 'vote', slot: 0 });
    expect(phaseAt(open, p, 0, true).phase).toBe('sealed');
    expect(phaseAt(w, p, 0, true).phase).toBe('reveal');
    expect(phaseAt(w, p, 1, true).phase).toBe('after');
    expect(phaseAt(w, w.path.length - 1, 9, true).phase).toBe('ending');
  });
  it('goes no further than the reveals I have seen', () => {
    const p = w.stops[0]?.page as number;
    expect(advanceTo(w, 0, 99, 0)).toBe(p);
    expect(advanceTo(w, 0, 99, 1)).toBe(w.stops[1]?.page);
    expect(advanceTo(w, 0, 99, 99)).toBe(w.path.length - 1);
    expect(advanceTo(w, p, p, 1)).toBe(p);
  });
});
