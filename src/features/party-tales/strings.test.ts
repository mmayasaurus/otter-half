// The words on the screens keep to the house tone, and a split half is read in one place only (spec 11.3 and 11.6).
import { describe, expect, it } from 'vitest';
import { checkCopy } from '@/kits/party-play-kit';
import * as strings from './strings';

const files = import.meta.glob<string>(['./*.{ts,tsx}', './hooks/*.ts', './logic/*.ts', './screens/*.tsx', './ui/*.tsx', './art/*.tsx', '!./**/*.test.ts'], { query: '?raw', import: 'default', eager: true });
const BANNED = /\b(wrong|fail(ed|s)?|lose|loses|lost|should|must|overdue|streak|score|still waiting)\b/i;

function* everyString(value: unknown): Generator<string> {
  if (typeof value === 'string') yield value;
  else if (Array.isArray(value)) for (const v of value) yield* everyString(v);
  else if (value && typeof value === 'object') for (const v of Object.values(value)) yield* everyString(v);
}

const HOWS = ['sync', 'easy', 'drift', 'compromise', 'tide'] as const;
const made = [
  ...HOWS.flatMap((how) => [true, false].flatMap((mineEasy) => (['a', 'b'] as const).map((tide) =>
    strings.outcomeLine({ how, seat: 'a', tide, partner: 'Sam', mineEasy, line: 'So you two do both.', seed: 's' })))),
  strings.tideLine(true, 'Sam'), strings.tideLine(false, 'Sam'), strings.notice.reveal('A Tale'), strings.notice.waiting('A Tale'),
  strings.lanternLine.invited('Sam'), strings.lanternLine.asked('Sam'), strings.lanternLine.ready('Sam'), strings.tell.title('Sam'),
  strings.chartText(1, 2, 4), strings.chartText(3, 4, 4), strings.endingAt(2, 4, 'A Tale'), strings.sawTitle('Sam'),
  strings.feedLine('An End', 'A Tale'), strings.summaryLine('An End', 'A Tale'),
];

describe('copy', () => {
  it('has a good number of lines to check', () => expect([...everyString(strings)].length).toBeGreaterThan(80));
  it.each([...everyString(strings), ...made])('%s', (line) => {
    expect(BANNED.test(line)).toBe(false);
    expect(checkCopy(line)).toEqual([]);
  });
  it('keeps to the lengths its readers allow', () => {
    const long = 'A Very Long Title For An Ending, Thirty Two Chars And Then Some More';
    expect(strings.summaryLine(long, long).length).toBeLessThanOrEqual(80);
    expect(strings.feedLine('E'.repeat(32), 'T'.repeat(28)).length).toBeLessThanOrEqual(100);
    expect(strings.notice.waiting('T'.repeat(28)).length).toBeLessThanOrEqual(100);
  });
  it('is not written into the screens', () => {
    for (const [name, source] of Object.entries(files)) {
      if (!name.endsWith('.tsx')) continue;
      const text = [...source.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/>\s*([A-Z][a-z][^<>{}=;()]*[a-z.!?])\s*</g)].map((m) => m[1]);
      expect(text, name).toEqual([]);
    }
  });
});

describe('the other half', () => {
  it('is read only by the text helper, the book and the checks', () => {
    // `walk` only asks whether there is a split; every other mention of a page's halves has to be one of these.
    const readers = Object.entries(files).filter(([, source]) => /\.split\b(?!\()/.test(source)).map(([name]) => name).sort();
    expect(readers).toEqual(['./logic/book.ts', './logic/text.ts', './logic/validate.ts', './logic/walk.ts']);
  });
  it('is asked for with my own seat on every screen', () => {
    for (const [name, source] of Object.entries(files)) {
      if (name.startsWith('./logic/')) continue;
      for (const [, seat] of source.matchAll(/visibleHalf\([^,]+,\s*([^)]+)\)/g)) expect(seat, name).toBe('model.seat');
    }
  });
});
