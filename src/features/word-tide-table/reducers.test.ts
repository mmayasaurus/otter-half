import { describe, expect, it } from 'vitest';
import { makeTestDictionary } from '@/kits/word-kit/testing';
import { ladderDistances } from '@/kits/word-puzzle-kit';
import {
  arrangement, codeGiveUp, codeStep, isFull, lockedSlots, openTangle, otterStone, stonesStep, tangleStep,
} from './reducers';
import type { TangleState } from './reducers';
import type { CodeProgress, StonesProgress } from './types';

describe('codeStep', () => {
  const table = { len: 4 as const, answer: 'cove' };
  const play = (...words: string[]) => {
    let state: CodeProgress | undefined;
    let event = '';
    words.forEach((w, i) => ({ state, event } = codeStep(state, w, 100 + i, table)));
    return { state, event };
  };
  it('accepts a guess and remembers when it began', () => {
    expect(play('sand', 'reef')).toEqual({ event: 'accepted', state: { guesses: ['sand', 'reef'], startedAt: 100 } });
  });
  it('refuses short words and repeats without using a row', () => {
    expect(codeStep(undefined, 'cov', 1, table)).toEqual({ state: undefined, event: 'short' });
    expect(play('sand', 'sand')).toEqual({ event: 'repeat', state: { guesses: ['sand'], startedAt: 100 } });
  });
  it('ends on a solve', () => {
    const { state, event } = play('sand', 'cove');
    expect(event).toBe('solved');
    expect(state).toMatchObject({ solved: true, endedAt: 101 });
    expect(codeStep(state, 'reef', 200, table)).toEqual({ state, event: 'over' });
  });
  it('ends on the last guess, solved or not', () => {
    expect(play('sand', 'reef', 'tide', 'pool', 'mist', 'cove')).toMatchObject({ event: 'solved', state: { solved: true } });
    expect(play('sand', 'reef', 'tide', 'pool', 'mist')).toMatchObject({ event: 'accepted' });
    expect(play('sand', 'reef', 'tide', 'pool', 'mist', 'wave')).toMatchObject({ event: 'out', state: { solved: false, endedAt: 105 } });
  });
  it('can be shown the answer', () => {
    expect(codeGiveUp(undefined, 5)).toEqual({ guesses: [], startedAt: 5, endedAt: 5, solved: false });
    expect(codeGiveUp(play('sand').state, 5)).toEqual({ guesses: ['sand'], startedAt: 100, endedAt: 5, solved: false });
  });
});

describe('tangleStep', () => {
  // Tiles by index: e0 t1 a2 l3 p4 e5 r6, so the answer is 6 0 4 3 2 1 5.
  const table = { letters: 'etalper', answer: 'replate', lockIndex: 6 };
  const start = () => tangleStep(openTangle(undefined, table), { type: 'start', calm: false, at: 1000 }, table);
  const put = (state: TangleState, ...tiles: number[]) =>
    tiles.reduce((s, tile) => tangleStep(s, { type: 'place', tile }, table), state);
  const nudge = (state: TangleState, which: 'first' | 'lock') => tangleStep(state, { type: 'nudge', nudge: which }, table);
  const check = (state: TangleState, at: number, words: string[] = []) =>
    tangleStep(state, { type: 'check', at, isWord: (w) => words.includes(w) }, table);

  it('does nothing before Start, and starts once', () => {
    const idle = openTangle(undefined, table);
    expect(put(idle, 0)).toBe(idle);
    const s = start();
    expect(s.run).toEqual({ startedAt: 1000, calm: false, nudges: [], tries: 0 });
    expect(tangleStep(s, { type: 'start', calm: true, at: 5 }, table)).toBe(s);
  });
  it('fills the first gap, lifts, and refuses a letter twice', () => {
    let s = put(start(), 6, 0, 0, 4);
    expect(arrangement(s, table)).toBe('rep');
    s = tangleStep(s, { type: 'lift', slot: 1 }, table);
    expect(s.slots.slice(0, 3)).toEqual([6, null, 4]);
    expect(put(s, 5).slots.slice(0, 3)).toEqual([6, 5, 4]);
  });
  it('nudges in either order land on the same board', () => {
    const a = nudge(nudge(start(), 'first'), 'lock');
    const b = nudge(nudge(start(), 'lock'), 'first');
    expect(a.slots).toEqual(b.slots);
    expect(table.letters[a.slots[0]!]).toBe('r');
    expect(table.letters[a.slots[6]!]).toBe('e');
    expect(lockedSlots(a.run, table)).toEqual([0, 6]);
    expect(nudge(a, 'first')).toBe(a);
  });
  it('sends a wrong letter back to the rack', () => {
    const s = nudge(put(start(), 1), 'first');
    expect(s.slots).toEqual([6, null, null, null, null, null, null]);
  });
  it('takes the letter from another slot when the rack has none', () => {
    const s = nudge(put(start(), 1, 6), 'first');
    expect(s.slots.slice(0, 2)).toEqual([6, null]);
  });
  it('counts a nudge even when the letter was already right', () => {
    const s = nudge(put(start(), 6), 'first');
    expect(s.slots[0]).toBe(6);
    expect(s.run!.nudges).toEqual(['first']);
  });
  it('never robs a locked slot of a doubled letter', () => {
    const twins = { letters: 'eabcdfe', answer: 'eabcdef', lockIndex: 5 };
    let s = tangleStep(openTangle(undefined, twins), { type: 'start', calm: true, at: 0 }, twins);
    for (const tile of [6, 0]) s = tangleStep(s, { type: 'place', tile }, twins); // both e's are on the board
    s = tangleStep(s, { type: 'nudge', nudge: 'first' }, twins);
    s = tangleStep(s, { type: 'nudge', nudge: 'lock' }, twins);
    expect(s.slots[0]).toBe(6);
    expect(s.slots[5]).toBe(0);
    expect(s.slots[1]).toBeNull();
  });
  it('keeps locked letters through lift and clear', () => {
    let s = put(nudge(start(), 'first'), 1, 2);
    expect(tangleStep(s, { type: 'lift', slot: 0 }, table)).toBe(s);
    s = tangleStep(s, { type: 'clear' }, table);
    expect(s.slots).toEqual([6, null, null, null, null, null, null]);
  });
  it('costs only a try when wrong', () => {
    const s = put(start(), 0, 1, 2, 3, 4, 5, 6);
    expect(isFull(s)).toBe(true);
    const after = check(s, 3000);
    expect(after.run).toEqual({ startedAt: 1000, calm: false, nudges: [], tries: 1 });
    expect(after.slots).toEqual(s.slots);
  });
  it('solves with the answer', () => {
    const s = check(put(start(), 6, 0, 4, 3, 2, 1, 5), 32_500);
    expect(s.run).toMatchObject({ solved: true, ms: 31_500, endedAt: 32_500 });
    expect(s.run).not.toHaveProperty('found');
  });
  it('solves with any other real word, and records it', () => {
    const s = check(put(start(), 4, 0, 1, 3, 2, 5, 6), 2000, ['petlaer']);
    expect(arrangement(s, table)).toBe('petlaer');
    expect(s.run).toMatchObject({ solved: true, found: 'petlaer' });
    expect(arrangement(openTangle(s.run, table), table)).toBe('petlaer');
  });
  it('stops the clock at three minutes and lets you go on', () => {
    const late = check(put(start(), 6, 0, 4, 3, 2, 1, 5), 900_000);
    expect(late.run).toMatchObject({ solved: true, ms: 180_000 });
  });
  it('gives up', () => {
    const s = tangleStep(start(), { type: 'give-up', at: 6000 }, table);
    expect(s.run).toMatchObject({ solved: false, ms: 5000, endedAt: 6000 });
    expect(put(s, 0)).toBe(s);
  });
  it('comes back after a reload with its nudges in place', () => {
    const s = put(nudge(start(), 'lock'), 6, 4);
    const back = openTangle(s.run, table);
    expect(back.slots.slice(0, 6)).toEqual([null, null, null, null, null, null]);
    expect(table.letters[back.slots[6]!]).toBe('e');
    expect(back.order).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});

describe('stonesStep', () => {
  const table = { start: 'sand', target: 'reef' };
  const play = (...words: string[]) => {
    let state: StonesProgress | undefined;
    let event = '';
    words.forEach((word, i) => ({ state, event } = stonesStep(state, word === '-' ? { type: 'lift' } : { type: 'lay', word, at: i }, table)));
    return { state, event };
  };
  it('takes one-letter steps only', () => {
    expect(play('seed')).toEqual({ state: undefined, event: 'not-a-step' });
    expect(play('sand')).toEqual({ state: undefined, event: 'not-a-step' });
    expect(play('send', 'seed')).toMatchObject({ event: 'laid', state: { path: ['send', 'seed'] } });
  });
  it('refuses a stone already standing, and the start', () => {
    expect(play('send', 'sand').event).toBe('repeat');
    expect(play('send', 'bend', 'send').event).toBe('repeat');
  });
  it('keeps the laid count when a stone is lifted', () => {
    expect(play('band', '-', 'send').state).toMatchObject({ path: ['send'], laid: ['band', 'send'], lifts: 1 });
    expect(play('-')).toEqual({ state: undefined, event: 'nothing' });
    expect(play('band', '-', '-')).toMatchObject({ event: 'nothing', state: { lifts: 1 } });
  });
  it('solves at the target', () => {
    const { state, event } = play('send', 'seed', 'reed', 'reef');
    expect(event).toBe('solved');
    expect(state).toMatchObject({ solved: true, endedAt: 3 });
    expect(stonesStep(state, { type: 'lift' }, table).event).toBe('over');
  });
  const wander = Array.from({ length: 10 }, (_, i) => (i % 2 ? '-' : 'band')); // 5 laid, 5 lifted
  it('stops at fourteen stones', () => {
    const many = [...wander, ...wander, 'band', '-', 'band', '-', 'band'];
    expect(play(...many)).toMatchObject({ event: 'laid', state: { laid: { length: 13 } } });
    expect(play(...many, 'bend')).toMatchObject({ event: 'capped', state: { solved: false, laid: { length: 14 } } });
  });
  it('still solves on the fourteenth', () => {
    const { state, event } = play(...wander, ...wander, 'send', 'seed', 'reed', 'reef');
    expect(event).toBe('solved');
    expect(state!.laid).toHaveLength(14);
  });
  it('can be shown a path, and signs the otter stone', () => {
    expect(stonesStep(undefined, { type: 'give-up', at: 4 }, table)).toMatchObject({ event: 'ended', state: { solved: false, endedAt: 4 } });
    expect(stonesStep(undefined, { type: 'lay', word: 'send', at: 4, otter: true }, table).state).toMatchObject({ otter: true, otterWord: 'send' });
  });
});

describe('otterStone', () => {
  const words = ['sand', 'send', 'seed', 'reed', 'reef', 'bend', 'band', 'zend'];
  const table = { start: 'sand', target: 'reef' };
  const at = (path: string[]): StonesProgress => ({ startedAt: 0, path, laid: path, lifts: 0, otter: false });
  it('steps closer, everyday words first', () => {
    const dict = makeTestDictionary({ words, common: ['send', 'seed', 'reed', 'reef'] });
    const near = ladderDistances(dict, 'reef');
    expect(otterStone(dict, near, undefined, table)).toBe('send');
    expect(otterStone(dict, near, at(['send', 'seed']), table)).toBe('reed');
  });
  it('is stumped when the only way on is already standing', () => {
    const dict = makeTestDictionary({ words, common: words });
    const near = ladderDistances(dict, 'reef');
    expect(otterStone(dict, near, at(['send', 'bend']), table)).toBeNull();
  });
  it('finds its way from a vouched word', () => {
    const dict = makeTestDictionary({ words, common: words, vouched: ['seeb'] });
    expect(otterStone(dict, ladderDistances(dict, 'reef'), at(['send', 'seeb']), table)).toBe('seed');
  });
});
