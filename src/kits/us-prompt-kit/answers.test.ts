import { describe, expect, it } from 'vitest';
import { compareGuess, emptyAnswer, formOf, isComplete, noteOf, sliderWords, summarize } from './answers';
import { prompt } from './fixtures';
import type { AnswerForm, AnswerValue } from './types';

const text = prompt('t');
const finish = prompt('f', { form: 'finish', text: 'The best sound is…' });
const one = prompt('o', { form: 'pick-one', options: ['Tea', 'Toast', 'Nap'] });
const many = prompt('m', { form: 'pick-many', options: ['A', 'B', 'C', 'D'] });
const two = prompt('x', { form: 'this-or-that', options: ['Left', 'Right'] });
const slide = prompt('s', { form: 'slider', slider: { left: 'fog', right: 'sun' } });
const emoji = prompt('e', { form: 'emoji' });

describe('isComplete', () => {
  it('follows the table in the spec', () => {
    expect(isComplete(text, undefined)).toBe(false);
    expect(isComplete(text, { form: 'text', text: '  ' })).toBe(false);
    expect(isComplete(text, { form: 'text', text: 'Yes' })).toBe(true);
    expect(isComplete(text, { form: 'text', text: 'x'.repeat(2001) })).toBe(false);
    expect(isComplete(finish, { form: 'finish', text: 'x'.repeat(300) })).toBe(true);
    expect(isComplete(finish, { form: 'finish', text: 'x'.repeat(301) })).toBe(false);
    expect(isComplete(one, { form: 'pick-one', pick: 2 })).toBe(true);
    expect(isComplete(one, { form: 'pick-one', pick: 3 })).toBe(false);
    expect(isComplete(two, { form: 'this-or-that', pick: 1 })).toBe(true);
    expect(isComplete(many, { form: 'pick-many', picks: [] })).toBe(false);
    expect(isComplete(many, { form: 'pick-many', picks: [0, 1, 3] })).toBe(true);
    expect(isComplete(many, { form: 'pick-many', picks: [0, 1, 2, 3] })).toBe(false);
    expect(isComplete(many, { form: 'pick-many', picks: [1, 1] })).toBe(false);
    expect(isComplete(slide, { form: 'slider', at: 0 })).toBe(true);
    expect(isComplete(slide, { form: 'slider', at: 50.5 })).toBe(false);
    expect(isComplete(slide, { form: 'slider', at: 101 })).toBe(false);
    expect(isComplete(emoji, { form: 'emoji', emoji: ['🦦'] })).toBe(true);
    expect(isComplete(emoji, { form: 'emoji', emoji: ['a', 'b', 'c', 'd'] })).toBe(false);
    expect(isComplete(text, { form: 'echo', still: 'mostly' })).toBe(true);
  });
  it('is false for every starting value', () => {
    for (const p of [text, finish, one, many, two, slide, emoji]) {
      expect(isComplete(p, emptyAnswer(p))).toBe(false);
      expect(emptyAnswer(p, true)).toBeUndefined();
    }
  });
});

describe('summarize', () => {
  it('says each form in one short line', () => {
    expect(summarize(text, { form: 'text', text: ' two\n lines ' })).toBe('two lines');
    const long = summarize(text, { form: 'text', text: 'word '.repeat(40) });
    expect(long.length).toBeLessThanOrEqual(80);
    expect(long.endsWith('…')).toBe(true);
    expect(summarize(finish, { form: 'finish', text: 'rain' })).toBe('The best sound is rain');
    expect(summarize(one, { form: 'pick-one', pick: 1 })).toBe('Toast');
    expect(summarize(many, { form: 'pick-many', picks: [0, 2] })).toBe('A, C');
    expect(summarize(emoji, { form: 'emoji', emoji: ['🌧️', '🦦'] })).toBe('🌧️ 🦦');
    expect(summarize(text, { form: 'echo', still: 'changed' })).toBe("It's changed");
  });
  it('words the slider in five bands', () => {
    const w = (at: number) => sliderWords(at, slide.slider);
    expect([w(0), w(20), w(21), w(40), w(41), w(59), w(60), w(79), w(80), w(100)]).toEqual([
      'all the way fog', 'all the way fog', 'leaning fog', 'leaning fog', 'right in the middle', 'right in the middle',
      'leaning sun', 'leaning sun', 'all the way sun', 'all the way sun',
    ]);
  });
  it('fills in the names, and never leaves a token when there are none', () => {
    const q = { ...one, options: ['After {partner}', 'Before {partner}', 'With {me}'] };
    expect(summarize(q, { form: 'pick-one', pick: 0 }, { me: 'Ann', partner: 'Ben' })).toBe('After Ben');
    expect(summarize(q, { form: 'pick-one', pick: 0 })).toBe('After your partner');
    expect(summarize({ ...finish, text: 'A sound that tells me {partner} is happy is…' }, { form: 'finish', text: 'humming {me}' }, { me: 'Ann', partner: 'Ben' }))
      .toBe('A sound that tells me Ben is happy is humming {me}');
    expect(summarize({ ...slide, slider: { left: 'all {partner}', right: 'all me' } }, { form: 'slider', at: 5 }, { me: 'Ann', partner: 'Ben' })).toBe('all the way all Ben');
  });
  it('never throws on data from a newer app', () => {
    expect(formOf({ form: 'hologram' as AnswerForm })).toBe('text');
    expect(formOf({ form: 'photo' })).toBe('text');
    expect(summarize(text, { form: 'hologram', text: 'hi' } as unknown as AnswerValue)).toBe('hi');
    expect(summarize(text, { form: 'hologram' } as unknown as AnswerValue)).toBe('');
    expect(isComplete(text, { form: 'hologram' } as unknown as AnswerValue)).toBe(false);
  });
});

describe('compareGuess and noteOf', () => {
  it('compares picks and sliders', () => {
    expect(compareGuess(one, { form: 'pick-one', pick: 1 }, { form: 'pick-one', pick: 1 })).toBe('spot-on');
    expect(compareGuess(one, { form: 'pick-one', pick: 1 }, { form: 'pick-one', pick: 0 })).toBe('surprise');
    const at = (a: number, b: number) => compareGuess(slide, { form: 'slider', at: a }, { form: 'slider', at: b });
    expect([at(40, 50), at(40, 51), at(25, 50), at(24, 50)]).toEqual(['spot-on', 'close', 'close', 'surprise']);
    expect(compareGuess(text, { form: 'text', text: 'a' }, { form: 'text', text: 'a' })).toBe('surprise');
  });
  it('trims notes', () => {
    expect(noteOf({ form: 'pick-one', pick: 0, note: '  hm ' })).toBe('hm');
    expect(noteOf({ form: 'pick-one', pick: 0, note: ' ' })).toBeUndefined();
    expect(noteOf({ form: 'text', text: 'x' })).toBeUndefined();
  });
});
