import { createElement, Fragment } from 'react';
import { describe, expect, it } from 'vitest';
import { countdownAnnouncement, nodeText, pageAnnouncement, revealAnnouncement } from './a11y';
import { DEFAULT_LABELS, mergeLabels } from './labels';
import { BANNED_LABEL_WORDS, BANNED_PHRASES } from './logic';
import type { StageLabels, Who } from './types';

const me: Who = { id: 'a', name: 'Alex', color: '#0f5f5c' };
const partner: Who = { id: 'b', name: 'Sam', color: '#b6372a' };

describe('revealAnnouncement — the spec vectors', () => {
  it('twin with a caption', () => {
    expect(revealAnnouncement({ me, partner, answers: { me: 'Tea', partner: 'Tea' }, verdict: 'twin', caption: 'Morning drink' }))
      .toBe('Morning drink. Alex: Tea. Sam: Tea. Twin Tide.');
  });
  it('discovery', () => {
    expect(revealAnnouncement({ me, partner, answers: { me: 'The window seat', partner: 'The aisle seat' }, verdict: 'discovery' }))
      .toBe('Alex: The window seat. Sam: The aisle seat. New discovery.');
  });
  it('a skipped answer with split', () => {
    expect(revealAnnouncement({ me, partner, answers: { me: null, partner: 'Mountains' }, verdict: 'split' }))
      .toBe('Alex: skipped this one. Sam: Mountains. Two different answers.');
  });
  it('no answers, node text fallback, none', () => {
    expect(revealAnnouncement({ me, partner, leftText: 'Kitchen', rightText: '', verdict: 'none' }))
      .toBe('Alex: Kitchen. Sam: answer shown.');
  });
  it('keeps existing end punctuation, verdict undefined', () => {
    expect(revealAnnouncement({ me, partner, answers: { me: 'Really?', partner: 'Yes!' } })).toBe('Alex: Really? Sam: Yes!');
  });
  it('collapses whitespace', () => {
    expect(revealAnnouncement({ me, partner, answers: { me: '  two\n lines ', partner: 'ok' }, verdict: 'none' }))
      .toBe('Alex: two lines. Sam: ok.');
  });
  it('cuts a 260-character answer to 200 code points plus an ellipsis, with no extra full stop', () => {
    const long = 'a'.repeat(260);
    const out = revealAnnouncement({ me, partner, answers: { me: long, partner: 'ok' } });
    expect(out).toBe(`Alex: ${'a'.repeat(200)}… Sam: ok.`);
  });
});

describe('revealAnnouncement — edges', () => {
  it('prefers answers over node text and falls back when an answer is blank', () => {
    expect(revealAnnouncement({ me, partner, answers: { me: '   ', partner: 'B' }, leftText: 'From node', rightText: 'ignored' }))
      .toBe('Alex: From node. Sam: B.');
    expect(revealAnnouncement({ me, partner, answers: { me: '', partner: '' } })).toBe('Alex: answer shown. Sam: answer shown.');
  });
  it('cuts emoji answers by code point', () => {
    const out = revealAnnouncement({ me, partner, answers: { me: '🦦'.repeat(210), partner: 'ok' } });
    expect(out.startsWith(`Alex: ${'🦦'.repeat(200)}… `)).toBe(true);
  });
  it('tidies names with stray whitespace and keeps names that end in punctuation', () => {
    const odd: Who = { id: 'x', name: '  Dr.  Kelp ', color: '#123' };
    expect(revealAnnouncement({ me: odd, partner, answers: { me: 'Yes', partner: 'No' } })).toBe('Dr. Kelp: Yes. Sam: No.');
  });
  it('uses overridden labels', () => {
    const labels: StageLabels = mergeLabels(DEFAULT_LABELS, { reveal: { skipped: 'passed', verdict: { twin: 'Same wave' } } });
    expect(revealAnnouncement({ me, partner, answers: { me: null, partner: null }, verdict: 'twin' }, labels))
      .toBe('Alex: passed. Sam: passed. Same wave.');
  });
  it('does not double the ellipsis sentence end for a cut caption', () => {
    const out = revealAnnouncement({ me, partner, answers: { me: 'A', partner: 'B' }, caption: 'c'.repeat(300) });
    expect(out.startsWith(`${'c'.repeat(200)}… Alex: A.`)).toBe(true);
  });
});

describe('nodeText', () => {
  it('reads strings, numbers, arrays and nested host elements', () => {
    expect(nodeText('Kitchen')).toBe('Kitchen');
    expect(nodeText(42)).toBe('42');
    expect(nodeText(['a ', 1, null, false, ' b'])).toBe('a 1 b');
    expect(nodeText(createElement('div', null, createElement('b', null, 'Window'), ' seat'))).toBe('Window seat');
  });
  it('keeps inline pieces together and sets blocks apart', () => {
    expect(nodeText(createElement('p', null, 'Sam', "'s pick"))).toBe("Sam's pick");
    expect(nodeText(createElement('p', null, 3, '/', 5))).toBe('3/5');
    expect(nodeText(createElement('p', null, 'un', createElement('b', null, 'sink'), 'able'))).toBe('unsinkable');
    expect(nodeText(createElement('div', null, createElement('p', null, 'Tea'), createElement('p', null, 'because fog')))).toBe('Tea because fog');
    expect(nodeText(createElement('p', null, 'one', createElement('br'), 'two'))).toBe('one two');
    expect(nodeText(createElement('span', null, createElement('span', { className: 'mt-1 block' }, 'Tea'), 'hot'))).toBe('Tea hot');
  });
  it('walks fragments', () => {
    expect(nodeText(createElement(Fragment, null, 'one ', createElement('span', null, 'two')))).toBe('one two');
  });
  it('does not call function components', () => {
    let called = false;
    const Rich = () => { called = true; return createElement('span', null, 'secret'); };
    expect(nodeText(createElement(Rich))).toBe('');
    expect(nodeText(createElement('div', null, createElement(Rich), 'plain'))).toBe('plain');
    expect(called).toBe(false);
  });
  it('returns empty text for nothing', () => {
    expect(nodeText(null)).toBe('');
    expect(nodeText(undefined)).toBe('');
    expect(nodeText(true)).toBe('');
  });
});

describe('pageAnnouncement', () => {
  it('matches the documented format', () => {
    expect(pageAnnouncement({ text: 'The gull kept watch from the lighthouse in a soggy hat.', by: partner,
      highlights: [{ word: 'lighthouse', by: me }, { word: 'soggy', by: me }] }, 1, 4))
      .toBe('Page 2 of 4. Written by Sam. The gull kept watch from the lighthouse in a soggy hat. Words from Alex: lighthouse, soggy.');
  });
  it('omits the author and word sentences without data', () => {
    expect(pageAnnouncement({ text: 'Just text' }, 0, 1)).toBe('Page 1 of 1. Just text.');
  });
  it('groups words per author in first-appearance order', () => {
    const host: Who = { id: 'h', name: 'Barnacle', color: '#000' };
    expect(pageAnnouncement({ text: 'A b c d!', highlights: [{ word: 'b', by: host }, { word: 'c', by: me }, { word: 'd', by: host }] }, 2, 3))
      .toBe('Page 3 of 3. A b c d! Words from Barnacle: b, d. Words from Alex: c.');
  });
  it('credits only words that are on the page', () => {
    expect(pageAnnouncement({ text: 'A soggy hat.', highlights: [{ word: 'lantern', by: me }, { word: 'Soggy', by: me }] }, 0, 1))
      .toBe('Page 1 of 1. A soggy hat. Words from Alex: soggy.');
  });
  it('ignores empty highlight words', () => {
    expect(pageAnnouncement({ text: 'Hi.', highlights: [{ word: ' ', by: me }] }, 0, 2)).toBe('Page 1 of 2. Hi.');
  });
});

describe('countdownAnnouncement', () => {
  it('announces 30, 10 and 5 seconds on a downward crossing only', () => {
    expect(countdownAnnouncement(30_500, 30_000)).toBe('30 seconds left');
    expect(countdownAnnouncement(10_250, 10_000)).toBe('10 seconds left');
    expect(countdownAnnouncement(5_250, 5_000)).toBe('5 seconds left');
    expect(countdownAnnouncement(29_000, 28_750)).toBeNull();
    expect(countdownAnnouncement(5_000, 4_750)).toBeNull();
    expect(countdownAnnouncement(4_000, 40_000)).toBeNull();
  });
  it('announces only the smallest threshold when several are crossed', () => {
    expect(countdownAnnouncement(60_000, 3_000)).toBe('5 seconds left');
  });
  it('announces exactly three times over a full run', () => {
    const said: string[] = [];
    for (let ms = 45_000; ms > 0; ms -= 250) {
      const a = countdownAnnouncement(ms, ms - 250);
      if (a) said.push(a);
    }
    expect(said).toEqual(['30 seconds left', '10 seconds left', '5 seconds left']);
  });
});

describe('labels', () => {
  function collect(value: unknown, path: string, out: { path: string; text: string }[]): void {
    if (typeof value === 'string') out.push({ path, text: value });
    else if (typeof value === 'function') {
      const fn = value as (...a: unknown[]) => unknown;
      const samples: unknown[][] = [['Sam', 3, 'a subtitle'], ['Sam', 1], [5, 12], ['Sam', ['lighthouse', 'soggy']], [2], [30]];
      for (const args of samples) {
        try {
          const r = fn(...args);
          if (typeof r === 'string') out.push({ path: `${path}(${JSON.stringify(args)})`, text: r });
        } catch { /* a sample that does not fit this label's arguments */ }
      }
    } else if (Array.isArray(value)) value.forEach((v, i) => collect(v, `${path}[${i}]`, out));
    else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) collect(v, path ? `${path}.${k}` : k, out);
  }

  it('none of the default labels uses a banned phrase or word', () => {
    const all: { path: string; text: string }[] = [];
    collect(DEFAULT_LABELS, '', all);
    expect(all.length).toBeGreaterThan(80);
    for (const { path, text } of all) {
      expect(BANNED_PHRASES.test(text), `${path}: ${text}`).toBe(false);
      expect(BANNED_LABEL_WORDS.test(text), `${path}: ${text}`).toBe(false);
      expect(/not answered|waiting on|still waiting|hasn't/i.test(text), `${path}: ${text}`).toBe(false);
    }
  });
  it('ships the documented strings', () => {
    expect(DEFAULT_LABELS.bubble.theirs('Sam')).toBe('A bubble from Sam is ready for you');
    expect(DEFAULT_LABELS.bubble.theirs('Sam', 3)).toBe('3 bubbles from Sam are ready for you');
    expect(DEFAULT_LABELS.bubble.theirsAnon(2)).toBe('2 bubbles are ready for you');
    expect(DEFAULT_LABELS.bubble.theirsAnon()).toBe('A bubble is ready for you');
    expect(DEFAULT_LABELS.depth).toEqual(['Splash', 'Wade', 'Swim', 'Dive']);
    expect(DEFAULT_LABELS.keepsake.name('Kettle', 'book', undefined)).toBe('Kettle, book');
    expect(DEFAULT_LABELS.keepsake.name('Kettle', 'book', '4 pages')).toBe('Kettle, book, 4 pages');
    expect(DEFAULT_LABELS.reveal.verdict).toEqual({ twin: 'Twin Tide', split: 'Two different answers', discovery: 'New discovery' });
  });
  it('deep-merges overrides without touching the defaults', () => {
    const merged = mergeLabels(DEFAULT_LABELS, { seal: 'Lock it in', bubble: { mine: 'Yours is in' }, depth: ['A', 'B', 'C', 'D'] });
    expect(merged.seal).toBe('Lock it in');
    expect(merged.bubble.mine).toBe('Yours is in');
    expect(merged.bubble.both).toBe(DEFAULT_LABELS.bubble.both);
    expect(merged.depth).toEqual(['A', 'B', 'C', 'D']);
    expect(DEFAULT_LABELS.seal).toBe('Seal it');
    expect(mergeLabels(DEFAULT_LABELS, undefined)).toBe(DEFAULT_LABELS);
    expect(mergeLabels(DEFAULT_LABELS, { sealed: undefined }).sealed).toBe('Sealed');
  });
});
