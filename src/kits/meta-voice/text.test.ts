import { afterEach, describe, expect, it } from 'vitest';
import { setDeviceForTests } from './env';
import { LABEL, LIMITS, SEALED } from './labels';
import { cap, clip, CopyError, fill, fnv1a, joinList, num, pick, plural, pluralWord, possessive, shortName } from './text';

afterEach(() => setDeviceForTests({ dev: null }));

describe('fill', () => {
  it('fills names, capitalised names, numbers and inline plurals', () => {
    expect(fill('Over to {partner}.', { partner: 'Alex' })).toBe('Over to Alex.');
    expect(fill('{Raft} has two now.', { raft: 'the Raft' })).toBe('The Raft has two now.');
    expect(fill('{n} days', { n: 1250 })).toBe('1,250 days');
    const queue = '{n} {n|thing is|things are} waiting to sail.';
    expect(fill(queue, { n: 1 })).toBe('1 thing is waiting to sail.');
    expect(fill(queue, { n: 3 })).toBe('3 things are waiting to sail.');
    expect(fill('{n|day|days}', { n: -1 })).toBe('day');
    expect(fill('{n} {n|day|days}', { n: 0 })).toBe('0 days');
  });

  it('defaults the object and possessive pronouns, and lets a caller set them', () => {
    expect(fill('on {their} back, {them}, {theirs}, {themself}')).toBe('on their back, them, theirs, themself');
    expect(fill('on {their} back', { their: 'its' })).toBe('on its back');
  });

  it('never scans an inserted value again', () => {
    expect(fill('{a} and {b}', { a: '{b}', b: '{a}' })).toBe('{b} and {a}');
    expect(fill('Hi {name}', { name: '$& $1' })).toBe('Hi $& $1');
  });

  it('does not read inherited properties as values', () => {
    expect(() => fill('{constructor}', {})).toThrow(CopyError);
  });

  it.each([undefined, null, ''])('throws in dev when a value is %s', (value) => {
    expect(() => fill('Hello, {name}.', { name: value })).toThrow('missing {name} in "Hello, {name}."');
  });

  it('tidies the sentence in production', () => {
    setDeviceForTests({ dev: false });
    expect(fill('Hello, {name}. Fine day.')).toBe('Hello,. Fine day.');
    expect(fill('Over to {name} .')).toBe('Over to.');
    expect(fill('{n} {n|Shell|Shells} for {name} today')).toBe('for today');
  });
});

describe('numbers', () => {
  it.each([
    [0, '0'], [1250, '1,250'], [1234567, '1,234,567'], [999, '999'], [2.5, '2.5'], [3.04, '3'], [-4, '\u22124'],
    [-0.01, '0'], [999.96, '1,000'], [Number.NaN, '0'],
  ])('num(%s) is %s', (n, text) => expect(num(n)).toBe(text));

  it('is singular only for exactly one', () => {
    expect(plural(0, 'Shell', 'Shells')).toBe('0 Shells');
    expect(plural(1, 'Shell', 'Shells')).toBe('1 Shell');
    expect(plural(3, 'Shell', 'Shells')).toBe('3 Shells');
    expect(pluralWord(-1, 'Shell', 'Shells')).toBe('Shell');
    expect(pluralWord(1.5, 'Shell', 'Shells')).toBe('Shells');
  });
});

describe('joinList', () => {
  it('joins without a comma before "and"', () => {
    expect(joinList([])).toBe('');
    expect(joinList(['a'])).toBe('a');
    expect(joinList(['a', 'b'])).toBe('a and b');
    expect(joinList(['a', ' b ', '', 'c'])).toBe('a, b and c');
  });
  it('counts the rest past max', () => {
    expect(joinList(['a', 'b', 'c', 'd', 'e'], { max: 3 })).toBe('a, b, c and 2 more');
    expect(joinList(['a', 'b', 'c'], { max: 3 })).toBe('a, b and c');
  });
});

describe('clip, cap, possessive, shortName', () => {
  it('clips at a word where it can', () => {
    expect(clip('Fetching it from the Raft', 12)).toBe('Fetching it\u2026');
    expect(clip('Untangling the kelp', 12)).toBe('Untangling\u2026');
    expect(clip('Short', 12)).toBe('Short');
    expect(clip('Anemonefisharium', 8)).toBe('Anemone\u2026');
    expect(clip('Bread, milk, eggs', 7)).toBe('Bread\u2026');
  });
  it('counts code points, not halves of an emoji', () => {
    expect(clip('🦦🦦🦦', 3)).toBe('🦦🦦🦦');
    expect(clip('🦦🦦🦦🦦', 3)).toBe('🦦🦦\u2026');
  });
  it.each([1, 5, 12, 40])('never exceeds %i', (max) => {
    expect(Array.from(clip('A long line about a very small wave, and more', max)).length).toBeLessThanOrEqual(max);
  });
  it('handles names', () => {
    expect(cap('the Raft')).toBe('The Raft');
    expect(cap('')).toBe('');
    expect(possessive('Jess')).toBe("Jess's");
    expect(possessive('')).toBe('');
    expect(shortName('Sam')).toBe('Sam');
    expect(shortName('Alexandra Winterbourne')).toBe('Alexandra');
    expect(shortName('Bartholomewson Lee')).toBe('Bartholomew\u2026');
  });
});

describe('fnv1a and pick', () => {
  it('matches the reference vectors', () => {
    expect(fnv1a('')).toBe(2166136261);
    expect(fnv1a('a')).toBe(3826002220);
    expect(fnv1a('foobar')).toBe(3214735720);
    expect(pick(['a', 'b', 'c', 'd'], 'greet.morning|2026-03-14')).toBe('c');
  });
  it('refuses an empty list', () => expect(() => pick([], 'x')).toThrow(CopyError));
});

describe('constants', () => {
  it('has the exact labels, frozen', () => {
    expect(LABEL).toEqual({
      notNow: 'Not now', done: 'Done', undo: 'Undo', save: 'Save', skip: 'Skip', tryAgain: 'Try again',
      gotIt: 'Got it', maybe: 'Maybe', close: 'Close', cancel: 'Cancel', keep: 'Keep it', del: 'Delete',
      back: 'Back', next: 'Next', send: 'Send', add: 'Add', edit: 'Edit', open: 'Open', share: 'Share',
      playAgain: 'Play again', rematch: 'Rematch',
    });
    expect(Object.isFrozen(LABEL) && Object.isFrozen(SEALED) && Object.isFrozen(LIMITS.noticeTitle)).toBe(true);
    for (const label of Object.values(LABEL)) expect(label.length).toBeLessThanOrEqual(LIMITS.button);
  });
});
