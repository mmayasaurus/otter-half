import { describe, expect, it } from 'vitest';
import {
  authorMark, bookAuthors, bookGesture, bookStart, bubbleState, choiceLayout, clampNote, clampOtterSize, countBadge, countdownCrossed,
  countdownView, derivePartnerState, hasBannedPhrase, initialOf, isStampId, keepsakeKind, meterView, noteCounter,
  popDelay, promptStep, readableInk, relativeLuminance, revealDelay, revealTimeline, safeColor,
  segmentHighlights, snapOtterSize, stepRow, toggleFilter, DARK_INK, LIGHT_INK,
} from './logic';
import type { Who } from './types';

const alex: Who = { id: 'a', name: 'Alex', color: '#0f5f5c' };
const sam: Who = { id: 'b', name: 'Sam', color: '#b6372a' };
const host: Who = { id: 'h', name: 'Barnacle', color: '#7e5b00' };

describe('bubbleState', () => {
  it('covers all four combinations', () => {
    expect(bubbleState(false, false)).toBe('empty');
    expect(bubbleState(true, false)).toBe('mine');
    expect(bubbleState(false, true)).toBe('theirs');
    expect(bubbleState(true, true)).toBe('both');
  });
});

describe('derivePartnerState', () => {
  it('returns the documented value for every input combination', () => {
    for (const online of [true, false]) for (const inThisGame of [true, false])
      for (const typing of [true, false, undefined]) for (const sealed of [true, false, undefined]) {
        const got = derivePartnerState({ online, inThisGame, typing, sealed });
        const want = sealed ? 'sealed' : !online || !inThisGame ? 'away' : typing ? 'thinking' : 'here';
        expect(got).toBe(want);
      }
  });
  it('sealed wins even when the partner is offline', () => {
    expect(derivePartnerState({ online: false, inThisGame: false, sealed: true })).toBe('sealed');
  });
  it('never produces a state outside the vocabulary', () => {
    const all = new Set<string>();
    for (const online of [true, false]) for (const inThisGame of [true, false])
      for (const typing of [true, false]) for (const sealed of [true, false])
        all.add(derivePartnerState({ online, inThisGame, typing, sealed }));
    expect([...all].sort()).toEqual(['away', 'here', 'sealed', 'thinking']);
  });
});

describe('popDelay', () => {
  it('targets revealAt + 1500 inside the window', () => {
    expect(popDelay(10_000, 10_000)).toBe(1500);
    expect(popDelay(10_000, 10_700)).toBe(800);
    expect(popDelay(10_000, 9_000)).toBe(2500);
  });
  it('is inclusive at both bounds', () => {
    expect(popDelay(10_000, 11_200)).toBe(300);
    expect(popDelay(10_000, 8_500)).toBe(3000);
  });
  it('falls back to 900 when too late or too early', () => {
    expect(popDelay(10_000, 11_201)).toBe(900);
    expect(popDelay(10_000, 8_499)).toBe(900);
    expect(popDelay(10_000, 10_000 + 3_600_000)).toBe(900);
    expect(popDelay(Number.NaN, 5)).toBe(900);
  });
  it('gives two phones the same absolute moment', () => {
    const revealAt = 1_000_000;
    const nowA = revealAt + 40; const nowB = revealAt + 310;
    expect(nowA + popDelay(revealAt, nowA)).toBe(nowB + popDelay(revealAt, nowB));
  });
});

describe('revealTimeline', () => {
  it('uses the default delay and the normal offsets', () => {
    expect(revealTimeline(undefined, false)).toEqual({ swellAt: 600, popAt: 900, verdictSoundAt: 1020, bannerAt: 1320, doneAt: 2100 });
  });
  it('uses 300 ms and the short tail with reduced motion', () => {
    expect(revealTimeline(undefined, true)).toEqual({ swellAt: null, popAt: 300, verdictSoundAt: 420, bannerAt: 300, doneAt: 600 });
  });
  it('clamps the delay to 0..5000 and never swells before mount', () => {
    expect(revealTimeline(-50, false).popAt).toBe(0);
    expect(revealTimeline(100, false).swellAt).toBe(0);
    expect(revealTimeline(99_999, false)).toMatchObject({ popAt: 5000, doneAt: 6200 });
    expect(revealTimeline(1500, true)).toMatchObject({ popAt: 1500, doneAt: 1800 });
    expect(revealDelay(Number.NaN, false)).toBe(900);
  });
});

describe('clampNote', () => {
  it('turns pasted line breaks into spaces', () => {
    expect(clampNote('because\ncrumbs\r\nare my enemy', 80)).toBe('because crumbs are my enemy');
  });
  it('removes leading whitespace but keeps trailing space while typing', () => {
    expect(clampNote('   hello ', 80)).toBe('hello ');
  });
  it('cuts by code points, not UTF-16 units', () => {
    const otters = '🦦'.repeat(100);
    const out = clampNote(otters, 80);
    expect(Array.from(out)).toHaveLength(80);
    expect(out.endsWith('🦦')).toBe(true);
  });
  it('keeps combining marks attached as long as they fit', () => {
    const e = 'e\u0301';
    expect(Array.from(clampNote(e.repeat(50), 80))).toHaveLength(80);
    expect(clampNote('cafe\u0301', 80)).toBe('cafe\u0301');
  });
  it('handles zero and odd limits', () => {
    expect(clampNote('abc', 0)).toBe('');
    expect(clampNote('abc', Number.NaN)).toBe('');
    expect(clampNote('abcdef', 3.9)).toBe('abc');
  });
  it('never returns a line break or more than max code points', () => {
    const nasty = 'a\u2028b\u2029c\n\n\n' + 'x'.repeat(200);
    const out = clampNote(nasty, 80);
    expect(out).not.toMatch(/[\r\n\u2028\u2029]/);
    expect(Array.from(out).length).toBeLessThanOrEqual(80);
  });
});

describe('noteCounter', () => {
  it('appears from max − 20 and is full at max', () => {
    expect(noteCounter('x'.repeat(59), 80)).toMatchObject({ n: 59, show: false, full: false, left: 21 });
    expect(noteCounter('x'.repeat(60), 80)).toMatchObject({ n: 60, show: true, full: false, left: 20 });
    expect(noteCounter('x'.repeat(80), 80)).toMatchObject({ n: 80, show: true, full: true, left: 0 });
  });
  it('counts emoji as one', () => {
    expect(noteCounter('🦦🦦', 80).n).toBe(2);
  });
});

describe('segmentHighlights', () => {
  const join = (s: { text: string }[]) => s.map((x) => x.text).join('');
  it('marks a whole word and concatenates back to the text', () => {
    const text = 'So on Thursday it packed a single teabag, left a note.';
    const segs = segmentHighlights(text, [{ word: 'teabag', by: alex }]);
    expect(join(segs)).toBe(text);
    expect(segs.filter((s) => s.by)).toEqual([{ text: 'teabag', by: alex }]);
  });
  it('matches case-insensitively and keeps the original casing', () => {
    const segs = segmentHighlights('A Suspicious gull.', [{ word: 'suspicious', by: sam }]);
    expect(segs).toEqual([{ text: 'A ' }, { text: 'Suspicious', by: sam }, { text: ' gull.' }]);
  });
  it('does not match inside a longer word', () => {
    const text = 'The teabags were steaming; one teabag sat alone.';
    const segs = segmentHighlights(text, [{ word: 'teabag', by: alex }]);
    expect(join(segs)).toBe(text);
    const marked = segs.filter((s) => s.by);
    expect(marked).toHaveLength(1);
    expect(text.indexOf('teabag sat')).toBe(segs.slice(0, segs.indexOf(marked[0]!)).reduce((n, s) => n + s.text.length, 0));
  });
  it('respects punctuation boundaries and string edges', () => {
    expect(segmentHighlights('"soggy," said the gull', [{ word: 'soggy', by: sam }])[1]).toEqual({ text: 'soggy', by: sam });
    expect(segmentHighlights('lighthouse', [{ word: 'lighthouse', by: sam }])).toEqual([{ text: 'lighthouse', by: sam }]);
    expect(segmentHighlights('ends with kelp', [{ word: 'kelp', by: sam }]).at(-1)).toEqual({ text: 'kelp', by: sam });
  });
  it('treats digits and accented letters as word characters', () => {
    expect(segmentHighlights('room 42b', [{ word: '42', by: sam }]).some((s) => s.by)).toBe(false);
    expect(segmentHighlights('décafé time', [{ word: 'caf', by: sam }]).some((s) => s.by)).toBe(false);
  });
  it('gives a repeated word to successive highlights without overlap', () => {
    const text = 'gull after gull after gull';
    const segs = segmentHighlights(text, [{ word: 'gull', by: alex }, { word: 'gull', by: sam }]);
    expect(join(segs)).toBe(text);
    expect(segs.filter((s) => s.by).map((s) => s.by!.id)).toEqual(['a', 'b']);
  });
  it('skips an overlapping later highlight and missing or empty words', () => {
    const text = 'the early bus to the harbour';
    const segs = segmentHighlights(text, [
      { word: 'early bus', by: alex }, { word: 'bus', by: sam }, { word: 'submarine', by: sam }, { word: '', by: sam },
    ]);
    expect(join(segs)).toBe(text);
    expect(segs.filter((s) => s.by)).toEqual([{ text: 'early bus', by: alex }]);
  });
  it('returns segments in text order whatever the highlight order', () => {
    const segs = segmentHighlights('one two three', [{ word: 'three', by: alex }, { word: 'one', by: sam }]);
    expect(segs.map((s) => s.text)).toEqual(['one', ' two ', 'three']);
  });
  it('handles no highlights, empty text and emoji around words', () => {
    expect(segmentHighlights('plain', undefined)).toEqual([{ text: 'plain' }]);
    expect(segmentHighlights('', [{ word: 'x', by: alex }])).toEqual([]);
    const text = '🦦otter🦦';
    const segs = segmentHighlights(text, [{ word: 'otter', by: alex }]);
    expect(join(segs)).toBe(text);
    expect(segs[1]).toEqual({ text: 'otter', by: alex });
  });
});

describe('bookAuthors and authorMark', () => {
  const pages = [
    { text: 'one', by: alex, highlights: [{ word: 'one', by: host }] },
    { text: 'two', by: sam, highlights: [{ word: 'two', by: alex }] },
    { text: 'three' },
  ];
  it('lists authors in order of first appearance, page author before its highlights', () => {
    expect(bookAuthors(pages).map((w) => w.id)).toEqual(['a', 'h', 'b']);
    expect(bookAuthors([])).toEqual([]);
  });
  it('gives solid, dotted, then wavy', () => {
    const authors = [alex, sam, host];
    expect(authorMark(authors, alex)).toBe('solid');
    expect(authorMark(authors, sam)).toBe('dotted');
    expect(authorMark(authors, host)).toBe('wavy');
    expect(authorMark(authors, undefined)).toBe('wavy');
  });
});

describe('promptStep', () => {
  it('steps down with length for lg', () => {
    expect(promptStep('x'.repeat(60))).toEqual({ rem: 1.75, align: 'center' });
    expect(promptStep('x'.repeat(61))).toEqual({ rem: 1.5, align: 'left' });
    expect(promptStep('x'.repeat(100))).toEqual({ rem: 1.5, align: 'left' });
    expect(promptStep('x'.repeat(101))).toEqual({ rem: 1.3125, align: 'left' });
  });
  it('steps down with length for md', () => {
    expect(promptStep('short', 'md').rem).toBe(1.375);
    expect(promptStep('x'.repeat(80), 'md').rem).toBe(1.25);
    expect(promptStep('x'.repeat(117), 'md').rem).toBe(1.125);
  });
  it('counts code points', () => {
    expect(promptStep('🦦'.repeat(60)).rem).toBe(1.75);
  });
});

describe('stepRow', () => {
  it('renders nothing below two steps', () => {
    expect(stepRow(0, undefined)).toEqual({ kind: 'none' });
    expect(stepRow(0, 1)).toEqual({ kind: 'none' });
    expect(stepRow(3, 0)).toEqual({ kind: 'none' });
  });
  it('renders dots for 2..12 steps', () => {
    expect(stepRow(1, 4)).toEqual({ kind: 'dots', step: 1, steps: 4, dots: ['done', 'current', 'todo', 'todo'] });
    expect(stepRow(0, 12)).toMatchObject({ kind: 'dots', steps: 12 });
  });
  it('renders a counter above 12 steps', () => {
    expect(stepRow(4, 20)).toEqual({ kind: 'counter', step: 4, steps: 20, text: '5 / 20', fraction: 0.25 });
  });
  it('clamps the step and treats undefined as 0', () => {
    expect(stepRow(undefined, 3)).toMatchObject({ step: 0 });
    expect(stepRow(-4, 3)).toMatchObject({ step: 0 });
    expect(stepRow(99, 3)).toMatchObject({ step: 2, dots: ['done', 'done', 'current'] });
    expect(stepRow(99, 30)).toMatchObject({ text: '30 / 30', fraction: 1 });
  });
});

describe('identity colour', () => {
  it('accepts 3, 4, 6 and 8 digit hex only', () => {
    for (const ok of ['#abc', '#abcd', '#a1b2c3', '#a1b2c3d4', ' #ABC ']) expect(safeColor(ok)).toBe(ok.trim());
    for (const bad of ['red', '#ab', '#abcde', 'rgb(1,2,3)', 'url(x)', '', '#ggg', undefined, null]) expect(safeColor(bad)).toBeNull();
  });
  it('computes relative luminance', () => {
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 5);
    expect(relativeLuminance('#000')).toBe(0);
    expect(relativeLuminance('#808080')).toBeCloseTo(0.2159, 3);
    expect(relativeLuminance('nonsense')).toBe(0);
  });
  it('picks dark ink on light colours and white on dark ones', () => {
    expect(readableInk('#fffaf0')).toBe(DARK_INK);
    expect(readableInk('#f6c75a')).toBe(DARK_INK);
    expect(readableInk('#0f5f5c')).toBe(LIGHT_INK);
    expect(readableInk('#1c3432')).toBe(LIGHT_INK);
    expect(readableInk('not-a-colour')).toBe(LIGHT_INK);
  });
  it('always clears 3:1 (AA for large glyphs) against the chosen ink, for any colour', () => {
    for (let i = 0; i < 4096; i += 7) {
      const hex = `#${i.toString(16).padStart(3, '0')}`;
      const l = relativeLuminance(hex);
      const ink = relativeLuminance(readableInk(hex));
      const ratio = (Math.max(l, ink) + 0.05) / (Math.min(l, ink) + 0.05);
      expect(ratio).toBeGreaterThanOrEqual(3.8);
    }
  });
});

describe('initialOf', () => {
  it('upper-cases the first grapheme', () => {
    expect(initialOf('alex')).toBe('A');
    expect(initialOf('  sam ')).toBe('S');
    expect(initialOf('émile')).toBe('É');
  });
  it('keeps a whole emoji or combined character', () => {
    expect(initialOf('🧜‍♀️ Marina')).toBe('🧜‍♀️');
    expect(initialOf('e\u0301va')).toBe('E\u0301');
  });
  it('falls back to the otter for an empty name', () => {
    expect(initialOf('')).toBe('🦦');
    expect(initialOf('   ')).toBe('🦦');
    expect(initialOf(undefined)).toBe('🦦');
  });
});

describe('otter sizes', () => {
  it('snaps to the nearest kit size, ties up', () => {
    expect(snapOtterSize(24)).toBe(24);
    expect(snapOtterSize(28)).toBe(32);
    expect(snapOtterSize(36)).toBe(40);
    expect(snapOtterSize(44)).toBe(40);
    expect(snapOtterSize(48)).toBe(56);
    expect(snapOtterSize(64)).toBe(72);
    expect(snapOtterSize(96)).toBe(72);
    expect(snapOtterSize(1)).toBe(24);
  });
  it('clamps the requested size to 24..96 with a default of 40', () => {
    expect(clampOtterSize(undefined)).toBe(40);
    expect(clampOtterSize(8)).toBe(24);
    expect(clampOtterSize(400)).toBe(96);
    expect(clampOtterSize(Number.NaN)).toBe(40);
  });
});

describe('meterView', () => {
  it('clamps the value into 0..of', () => {
    expect(meterView(3, 10)).toMatchObject({ value: 3, of: 10, fraction: 0.3, text: '3 / 10' });
    expect(meterView(14, 10)).toMatchObject({ value: 10, fraction: 1, text: '10 / 10' });
    expect(meterView(-2, 10)).toMatchObject({ value: 0, fraction: 0 });
  });
  it('renders an empty bar for a non-positive or non-finite total', () => {
    expect(meterView(4, 0)).toMatchObject({ value: 0, of: 0, fraction: 0, text: '0 / 0' });
    expect(meterView(4, -3).text).toBe('0 / 0');
    expect(meterView(Number.NaN, 5)).toMatchObject({ value: 0, text: '0 / 5' });
    expect(meterView(2, Number.POSITIVE_INFINITY).text).toBe('0 / 0');
  });
  it('keeps stars null when not given and clamps them otherwise', () => {
    expect(meterView(1, 2).stars).toBeNull();
    expect(meterView(1, 2, 0).stars).toBe(0);
    expect(meterView(1, 2, 7).stars).toBe(3);
  });
});

describe('countdown', () => {
  it('computes the fraction, the seconds and the urgent flag', () => {
    expect(countdownView(30_000, 60_000)).toEqual({ fraction: 0.5, seconds: 30, urgent: false });
    expect(countdownView(4_200, 60_000)).toEqual({ fraction: 0.07, seconds: 5, urgent: true });
    expect(countdownView(5_000, 60_000).urgent).toBe(true);
    expect(countdownView(5_001, 60_000).urgent).toBe(false);
  });
  it('holds at zero and survives odd input', () => {
    expect(countdownView(-500, 60_000)).toEqual({ fraction: 0, seconds: 0, urgent: true });
    expect(countdownView(10_000, 0).fraction).toBe(0);
    expect(countdownView(90_000, 60_000).fraction).toBe(1);
    expect(countdownView(Number.NaN, 60_000).seconds).toBe(0);
  });
  it('detects downward crossings of 30, 10 and 5 seconds', () => {
    expect(countdownCrossed(30_200, 30_000)).toBe(30);
    expect(countdownCrossed(30_000, 29_800)).toBeNull();
    expect(countdownCrossed(10_100, 9_900)).toBe(10);
    expect(countdownCrossed(5_100, 5_000)).toBe(5);
    expect(countdownCrossed(20_000, 19_000)).toBeNull();
  });
  it('announces only the smallest when several are crossed at once, and nothing going up', () => {
    expect(countdownCrossed(45_000, 4_000)).toBe(5);
    expect(countdownCrossed(31_000, 9_000)).toBe(10);
    expect(countdownCrossed(4_000, 45_000)).toBeNull();
    expect(countdownCrossed(Number.NaN, 4_000)).toBeNull();
  });
});

describe('small helpers', () => {
  it('recognises stamp ids', () => {
    expect(isStampId('funniest')).toBe(true);
    expect(isStampId('sweetest')).toBe(true);
    expect(isStampId('unhinged')).toBe(true);
    expect(isStampId('best')).toBe(false);
    expect(isStampId(undefined)).toBe(false);
  });
  it('maps unknown keepsake kinds to other', () => {
    expect(keepsakeKind('doodle')).toBe('doodle');
    expect(keepsakeKind('night')).toBe('night');
    expect(keepsakeKind('trophy')).toBe('other');
  });
  it('formats the stack badge', () => {
    expect(countBadge(undefined)).toBeNull();
    expect(countBadge(1)).toBeNull();
    expect(countBadge(0)).toBeNull();
    expect(countBadge(2)).toBe('2');
    expect(countBadge(9)).toBe('9');
    expect(countBadge(10)).toBe('9+');
  });
  it('chooses the choice layout', () => {
    expect(choiceLayout(2)).toBe('two');
    expect(choiceLayout(4)).toBe('four');
    expect(choiceLayout(3)).toBe('stack');
    expect(choiceLayout(3, 'two')).toBe('two');
    expect(choiceLayout(5, 'two')).toBe('stack');
    expect(choiceLayout(6, 'four')).toBe('stack');
  });
  it('toggles filter chips in option order and drops unknown ids', () => {
    const options = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(toggleFilter(options, ['c'], 'a')).toEqual(['a', 'c']);
    expect(toggleFilter(options, ['a', 'c'], 'a')).toEqual(['c']);
    expect(toggleFilter(options, ['zzz', 'b'], 'c')).toEqual(['b', 'c']);
    expect(toggleFilter(options, ['a'], 'b', true)).toEqual(['b']);
    expect(toggleFilter(options, ['b'], 'b', true)).toEqual([]);
  });
  it('flags banned phrases and lets warm copy through', () => {
    for (const bad of ['70% compatible', 'You lose this round', 'Sam has not answered', "Sam hasn't answered", 'Still waiting on Sam', 'That failed', 'An overdue answer', 'Your love language'])
      expect(hasBannedPhrase(bad)).toBe(true);
    for (const ok of ['Sealed. It pops when you are both in.', 'New discovery.', 'Three bubbles are ready for you.', 'A closer look', 'Lots of fun'])
      expect(hasBannedPhrase(ok)).toBe(false);
  });
});

describe('book navigation', () => {
  it('opens on the cover unless asked for a later page', () => {
    expect([undefined, 0, -2, NaN].map((s) => bookStart(s, 4))).toEqual([-1, -1, -1, -1]);
    expect(bookStart(2, 4)).toBe(2);
    expect(bookStart(9, 4)).toBe(3);
    expect(bookStart(2, 0)).toBe(-1);
  });
  it('reads swipes and tap zones, and ignores vertical drags and the middle', () => {
    const at = (dx: number, dy: number, x = 200) => bookGesture({ dx, dy, x, width: 400 });
    expect(at(-60, 10)).toBe('next');
    expect(at(60, 10)).toBe('prev');
    expect(at(-60, 90)).toBeNull();
    expect(at(-30, 0)).toBeNull();
    expect([at(0, 0, 10), at(0, 0, 200), at(0, 0, 390)]).toEqual(['prev', null, 'next']);
  });
});
