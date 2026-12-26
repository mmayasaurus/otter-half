import { describe, expect, it } from 'vitest';
import type { FloatAnswer } from '../types';
import { EMPTY, answerFrom, rawFrom, toggleThree } from './input';
import type { InputForm } from './input';

describe('when an answer is good enough', () => {
  it.each<[InputForm, Parameters<typeof answerFrom>[1], FloatAnswer | null]>([
    ['pick', EMPTY, null], ['pick', { ...EMPTY, opt: 'a' }, { k: 'pick', opt: 'a' }], ['pick', { ...EMPTY, other: '   ' }, null],
    ['pick', { ...EMPTY, opt: 'a', other: ' a kite ' }, { k: 'pick', other: 'a kite' }],
    ['slide', EMPTY, null], ['slide', { ...EMPTY, v: 0 }, { k: 'slide', v: 0 }], ['slide', { ...EMPTY, v: 50 }, { k: 'slide', v: 50 }],
    ['rank', { ...EMPTY, top: ['a', 'b'] }, null], ['rank', { ...EMPTY, top: ['c', 'a', 'b'] }, { k: 'rank', top: ['c', 'a', 'b'] }],
    ['toss', { ...EMPTY, opt: 'c' }, null], ['toss', { ...EMPTY, opt: 'b' }, { k: 'toss', opt: 'b' }],
    ['rate', { ...EMPTY, rates: { ears: 0, note: 3 } }, null],
    ['rate', { ...EMPTY, rates: { ears: 0, note: 3, room: 1 }, own: ' ' }, { k: 'rate', r: { ears: 0, note: 3, room: 1 } }],
    ['guess', { ...EMPTY, top: ['ears', 'note', 'room'] }, { k: 'guess', top: ['ears', 'note', 'room'] }],
  ])('%s %o', (form, raw, expected) => { expect(answerFrom(form, raw)).toEqual(expected); });

  it('comes back the way it was given', () => {
    const all: [InputForm, FloatAnswer][] = [['pick', { k: 'pick', opt: 'd' }], ['pick', { k: 'pick', other: 'a kite' }], ['slide', { k: 'slide', v: 35 }],
      ['rank', { k: 'rank', top: ['a', 'b', 'c'] }], ['toss', { k: 'toss', opt: 'a' }], ['guess', { k: 'guess', top: ['a', 'b', 'c'] }],
      ['rate', { k: 'rate', r: { ears: 1, note: 2, room: 3 }, own: 'soup' }]];
    for (const [form, a] of all) expect(answerFrom(form, rawFrom(a))).toEqual(a);
    expect(rawFrom(null)).toEqual(EMPTY);
  });
});

describe('ranking three', () => {
  it('fills, closes gaps and stops at three', () => {
    expect(['a', 'b', 'c', 'd'].reduce<string[]>(toggleThree, [])).toEqual(['a', 'b', 'c']);
    expect(toggleThree(['a', 'b', 'c'], 'a')).toEqual(['b', 'c']);
  });
});
