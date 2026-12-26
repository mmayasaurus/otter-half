import { describe, expect, it } from 'vitest';
import { sealPhrase } from '@/kits/word-kit';
import {
  KEEP_HIDDEN, TIDE_MARKS, autoSeal, fillLevel, findSwaps, guessLetter, letterCount, otterLetter, refusal, snippet, starterRange, swapDone, swapOf,
  swapVerdict, textNotices, tideState, tidyText, wrapLines,
} from './rules';
import type { TideInput } from './rules';
import type { InkMail, InkPub, InkResult } from './types';

const board = (text: string, over: Partial<TideInput> = {}): TideInput =>
  ({ sealed: sealPhrase(text, 'salt'), shown: [], tries: {}, gifts: [], otter: [], ...over });
const tries = (letters: string) => Object.fromEntries([...letters].map((ch, i) => [ch, i + 1]));

describe('tidyText', () => {
  it('makes one paragraph without underscores', () => {
    expect(tidyText('  Hello\r\n\r\n there_you \t go  ')).toBe('Hello there-you go');
    expect(tidyText(' \n ')).toBe('');
  });
});

describe('what each seal carries', () => {
  const words = (letters: number) => 'the cat sat on a mild rug '.repeat(40).replace(/[^a-z ]/g, '').split('').reduce((s, ch) => (letterCount(s) < letters ? s + ch : s), '').trim();
  it('counts letters after folding, not characters', () => {
    expect(letterCount('Café, 7pm! 🦑')).toBe(6);
    expect(letterCount(words(81))).toBe(81);
  });
  it('refuses in the right order and at the boundaries', () => {
    expect(refusal('123 !', 'tide')).toBe('no-letters');
    expect(refusal(words(7), 'tide')).toBe('tide-short');
    expect(refusal(words(8), 'tide')).toBeNull();
    expect(refusal(words(80), 'tide')).toBeNull();
    expect(refusal(words(81), 'tide')).toBe('tide-long');
    expect(refusal(words(280), 'cipher')).toBeNull();
    expect(refusal(words(281), 'cipher')).toBe('cipher-long');
    expect(refusal(`${'!'.repeat(378)}i love you too all day`, 'cipher')).toBeNull();
    expect(refusal(`${'!'.repeat(379)}i love you too all day`, 'cipher')).toBe('too-many-chars');
    expect(refusal('I love you.', 'tide')).toBeNull();
    expect(refusal('I love you.', 'cipher')).toBe('cipher-short');
  });
  it('follows the length until the writer chooses', () => {
    expect(autoSeal(words(60))).toBe('tide');
    expect(autoSeal(words(61))).toBe('cipher');
  });
  it('knows how many letters may be given', () => {
    expect(starterRange('Good luck today', 'tide')).toEqual({ min: 0, max: 3 });
    expect(starterRange('Good luck today', 'cipher')).toEqual({ min: 5, max: 7 });
  });
  it('notices what stays visible', () => {
    expect(textNotices('Meet at the cove')).toEqual({ visible: false, accents: false, foreign: false });
    expect(textNotices('Café at 7')).toEqual({ visible: true, accents: true, foreign: false });
    expect(textNotices('Привет 🦑')).toEqual({ visible: true, accents: false, foreign: true });
  });
});

describe('tideState', () => {
  const text = 'You were right about the shelf.';
  it('opens every copy of a found letter', () => {
    const s = tideState(board(text, { tries: tries('etk') }));
    expect([...s.open].sort()).toEqual(['e', 't']);
    expect(s.misses).toEqual(['k']);
    expect(s).toMatchObject({ marks: 1, status: 'playing' });
    expect(s.fill).toBeCloseTo(7 / 25);
  });
  it('loses at the seventh miss, not the sixth', () => {
    expect(tideState(board(text, { tries: tries('kjzxqv') }))).toMatchObject({ marks: 6, status: 'playing' });
    expect(tideState(board(text, { tries: tries('kjzxqvm') }))).toMatchObject({ marks: TIDE_MARKS, status: 'lost' });
  });
  it('counts solved before lost, as two merged devices may produce', () => {
    expect(tideState(board('abababab', { tries: tries('kjzxqvmab') })).status).toBe('solved');
  });
  it('never raises the tide for gifts, otter letters or the head start', () => {
    const s = tideState(board(text, { shown: ['e'], gifts: ['r', 'z'], otter: ['t'] }));
    expect(s.marks).toBe(0);
    expect([...s.open].sort()).toEqual(['e', 'r', 't']);
  });
  it('orders tries by number, then a to z', () => {
    expect(tideState(board(text, { tries: { z: 2, k: 1, j: 2 } })).misses).toEqual(['k', 'j', 'z']);
  });
});

describe('guessing and the otter', () => {
  it('ignores letters tried or showing, and numbers the rest', () => {
    const b = board('You were right', { shown: ['e'], tries: { k: 1, r: 4 } });
    expect(guessLetter(b, 'e')).toBeNull();
    expect(guessLetter(b, 'k')).toBeNull();
    expect(guessLetter(b, '1')).toBeNull();
    expect(guessLetter(b, 't')).toEqual({ t: 5 });
    expect(guessLetter(board('You were right', { tries: tries('kjzxqvm') }), 't')).toBeNull();
  });
  it('offers the most frequent hidden letter, a first, and keeps some hidden', () => {
    expect(otterLetter(board('bananas bob'))).toBe('a');
    expect(otterLetter(board('bananas bob', { tries: { a: 1 } }))).toBe('b');
    const nearly = board('bananas bob', { tries: { a: 1, b: 2, n: 3 } });
    expect(tideState(nearly).hiddenLetters).toBeLessThan(KEEP_HIDDEN);
    expect(otterLetter(nearly)).toBeNull();
  });
});

describe('swaps', () => {
  const result = (over: Partial<InkResult>): InkResult => ({ v: 1, seal: 'tide', marks: 0, ms: 0, gifts: 0, otter: 0, ideas: 0, ...over });
  const mail = (id: string, from: string, status: InkMail['status'], r?: Partial<InkResult>, swap?: InkPub['swap'], sentAt = 0): InkMail => ({
    id, from, to: from === 'rob' ? 'sam' : 'rob', kind: 'tide', status, hasSecret: true, revealOn: 'solved', secretOpen: false, sentAt,
    pub: { v: 1, seal: 'tide', letters: 9, swap } as InkPub, ...(r ? { result: result(r) as unknown as InkMail['result'] } : {}),
  });
  it('covers every verdict, whichever way round', () => {
    const cases: [InkMail, InkMail, object][] = [
      [mail('a', 'rob', 'solved', { marks: 1 }), mail('b', 'sam', 'solved', { marks: 3 }), { kind: 'marks', winner: 'sam', by: 2 }],
      [mail('a', 'rob', 'solved', { marks: 2 }), mail('b', 'sam', 'solved', { marks: 2 }), { kind: 'level' }],
      [mail('a', 'rob', 'solved', { seal: 'cipher', ms: 60_000 }), mail('b', 'sam', 'solved', { seal: 'cipher', ms: 20_000 }), { kind: 'time', winner: 'rob', by: 40_000 }],
      [mail('a', 'rob', 'solved', { seal: 'cipher', ms: 25_000 }), mail('b', 'sam', 'solved', { seal: 'cipher', ms: 20_000 }), { kind: 'level' }],
      [mail('a', 'rob', 'solved', { marks: 6 }), mail('b', 'sam', 'gave-up', { marks: 7 }), { kind: 'finished', winner: 'sam' }],
      [mail('a', 'rob', 'gave-up'), mail('b', 'sam', 'gave-up'), { kind: 'sea' }],
    ];
    for (const [a, b, want] of cases) {
      expect(swapVerdict(a, b)).toEqual(want);
      expect(swapVerdict(b, a)).toEqual(want);
    }
  });
  it('pairs the first note with the earliest reply of the other', () => {
    const first = mail('a', 'rob', 'solved', {}, { id: 's', first: true }, 1);
    const late = mail('c', 'sam', 'sent', {}, { id: 's', first: false }, 9);
    const reply = mail('b', 'sam', 'opened', {}, { id: 's', first: false }, 5);
    const own = mail('d', 'rob', 'sent', {}, { id: 's', first: false }, 2);
    const lone = mail('e', 'sam', 'sent', {}, { id: 'gone', first: false }, 2);
    const swaps = findSwaps([late, own, reply, first, lone]);
    expect(swaps.get('s')?.reply?.id).toBe('b');
    expect(swaps.has('gone')).toBe(false);
    expect(swapOf(first, swaps)?.id).toBe('s');
    expect(swapOf(late, swaps)).toBeNull();
    expect(swapOf(lone, swaps)).toBeNull();
    expect(swapDone(swaps.get('s')!)).toBe(false);
    expect(swapOf(first, findSwaps([first]))).toBeNull();
  });
});

describe('small text helpers', () => {
  it('wraps a keepsake into at most five lines of 96', () => {
    const spaced = 'word and more words '.repeat(20).trim();
    for (const text of [spaced, 'x'.repeat(400), `${'🦑'.repeat(150)} end`]) {
      const lines = wrapLines(text);
      expect(lines.length).toBeLessThanOrEqual(5);
      for (const line of lines) expect(line.length).toBeLessThanOrEqual(96);
      expect(lines.join('')).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
    }
    expect(wrapLines(spaced).join(' ')).toContain('word and more words');
    expect(wrapLines('Short one.')).toEqual(['Short one.']);
    expect(wrapLines('a '.repeat(400).trim()).at(-1)).toMatch(/…$/);
  });
  it('cuts a snippet to forty characters', () => {
    expect(snippet('Short one.')).toBe('Short one.');
    expect([...snippet('The kettle is on and the good blanket is warm.')].length).toBeLessThanOrEqual(40);
  });
  it('stays vague about the fill', () => {
    expect([0, 0.5, 0.9].map(fillLevel)).toEqual(['start', 'half', 'near']);
  });
});
