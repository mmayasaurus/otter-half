import { describe, expect, it } from 'vitest';
import { scoreGuess } from '@/kits/word-kit';
import {
  cleanTease, clock, closingResult, codeDrops, codeGuesses, codeLengthFor, dayShort, dayTitle, isDayKey, openTable,
  practiceCodeLength, previousDay, readPayload, stonesDrops, syncMoments, tangleDrops, threeWays, tideFor, unveil,
  veil, weekdayOf,
} from './rules';
import type { BiteProgress, DayResult, OpenTable } from './types';

const table: OpenTable = {
  code: { len: 5, answer: 'marsh' },
  tangle: { letters: 'ntralen', answer: 'lantern', lockIndex: 3 },
  stones: { start: 'sand', target: 'reef', par: 4, commonPath: ['send', 'seed', 'reed', 'reef'] },
};
const done: BiteProgress = {
  code: { guesses: ['stone', 'marsh'], startedAt: 1, endedAt: 2, solved: true },
  tangle: { startedAt: 3, calm: false, nudges: ['lock'], tries: 2, endedAt: 9, ms: 31_000, solved: true },
  stones: { startedAt: 10, path: ['send', 'seed', 'reed', 'reef'], laid: ['send', 'seed', 'reed', 'reef'], lifts: 0, otter: false, endedAt: 11, solved: true },
};
const close = (p: BiteProgress | null) => closingResult('2027-01-12', 'me', p, table, 99);

describe('days', () => {
  it('knows the weekday, across a month boundary too', () => {
    expect(weekdayOf('2026-12-25')).toBe(5);
    expect(weekdayOf('2027-01-31')).toBe(0);
    expect(weekdayOf('2027-02-01')).toBe(1);
  });
  it('gives each weekday its Code', () => {
    const week = ['2027-02-01', '2027-02-02', '2027-02-03', '2027-02-04', '2027-02-05', '2027-02-06', '2027-02-07'];
    expect(week.map(codeLengthFor)).toEqual([4, 5, 6, 4, 5, 6, 5]);
    expect(week.map((d) => codeGuesses(codeLengthFor(d)))).toEqual([6, 7, 8, 6, 7, 8, 7]);
    expect([0, 1, 2, 3].map(practiceCodeLength)).toEqual([4, 5, 6, 4]);
  });
  it('names and steps days', () => {
    expect(dayTitle('2025-01-14')).toBe('Tuesday 14 January');
    expect(dayShort('2025-01-03')).toBe('Fri 3 Jan');
    expect(previousDay('2027-03-01')).toBe('2027-02-28');
    expect(previousDay('2027-01-01')).toBe('2026-12-31');
    expect(isDayKey('2027-02-29')).toBe(false);
    expect(isDayKey('2028-02-29')).toBe(true);
    expect(isDayKey('today')).toBe(false);
  });
});

describe('drops', () => {
  it('scores Code for every length and guess count', () => {
    const row = (len: number) => Array.from({ length: len + 2 }, (_, i) => codeDrops(len, i + 1, true));
    expect(row(4)).toEqual([3, 3, 3, 2, 2, 1]);
    expect(row(5)).toEqual([3, 3, 3, 3, 2, 2, 1]);
    expect(row(6)).toEqual([3, 3, 3, 3, 3, 2, 2, 1]);
    expect(codeDrops(5, 7, false)).toBe(0);
  });
  it('scores Tangle by the clock', () => {
    const at = (seconds: number, nudges = 0) => tangleDrops({ ms: seconds * 1000, calm: false, nudges, solved: true });
    expect([at(40), at(41), at(90), at(91)]).toEqual([3, 2, 2, 1]);
    expect(tangleDrops({ ms: 40_999, calm: false, nudges: 0, solved: true })).toBe(3);
    expect([at(20, 1), at(21, 1), at(70, 1), at(71, 1)]).toEqual([3, 2, 2, 1]);
    expect([at(0, 2), at(1, 2), at(50, 2), at(51, 2)]).toEqual([3, 2, 2, 1]);
    expect(at(180)).toBe(1);
    expect(at(4000, 2)).toBe(1);
    expect(tangleDrops({ ms: 5000, calm: false, nudges: 0, solved: false })).toBe(0);
  });
  it('scores calm Tangle by nudges only', () => {
    const calm = (nudges: number, solved = true) => tangleDrops({ ms: 170_000, calm: true, nudges, solved });
    expect([calm(0), calm(1), calm(2), calm(0, false)]).toEqual([3, 2, 1, 0]);
  });
  it('scores Stones against par', () => {
    expect([3, 4, 5, 6, 7, 14].map((n) => stonesDrops(4, n, true))).toEqual([3, 3, 2, 2, 1, 1]);
    expect(stonesDrops(4, 4, false)).toBe(0);
  });
  it('names the tide at every boundary', () => {
    expect([0, 2, 3, 6, 7, 10, 11, 14, 15, 17, 18].map(tideFor)).toEqual([
      'low', 'low', 'slack', 'slack', 'turning', 'turning', 'flood', 'flood', 'spring', 'spring', 'king',
    ]);
  });
  it('shows a clock', () => {
    expect([0, 59_999, 67_000, 180_000].map(clock)).toEqual(['0:00', '0:59', '1:07', '3:00']);
  });
});

describe('veil', () => {
  it('round-trips and hides the word', () => {
    for (const word of ['marsh', 'lantern', 'send,seed,reed,reef', 'zzzz', 'aaaa']) {
      const hidden = veil(word, '2027-01-12');
      expect(hidden).not.toBe(word);
      expect(unveil(hidden, '2027-01-12')).toBe(word);
      expect([...hidden].every((ch, i) => (/[a-z]/.test(word[i]!) ? ch !== word[i] : ch === word[i]))).toBe(true);
    }
    expect(veil('marsh', '2027-01-12')).not.toBe(veil('marsh', '2027-01-13'));
    expect(veil('a-b, C!', 'k').replace(/[a-z]/g, '')).toBe('-, C!');
  });
  it('reads a stored table and spots a newer one', () => {
    const payload = {
      v: 1, code: { len: 5, veiled: veil('marsh', 'k') },
      tangle: { letters: 'ntralen', veiled: veil('lantern', 'k'), lockIndex: 3 },
      stones: { start: 'sand', target: 'reef', par: 4, veiledPath: veil('send,seed,reed,reef', 'k') },
    };
    const read = readPayload(payload);
    expect(read).toBe(payload);
    expect(openTable(read as Exclude<typeof read, 'newer' | null>, 'k')).toEqual(table);
    expect(readPayload({ ...payload, v: 2 })).toBe('newer');
    expect(readPayload({ v: 1 })).toBeNull();
    expect(readPayload(null)).toBeNull();
  });
});

describe('closingResult', () => {
  it('nothing played', () => {
    expect(close(null)).toEqual({
      v: 1, dayKey: '2027-01-12', member: 'me', complete: false, finishedAt: 99, code: null, tangle: null, stones: null, total: 0,
    });
  });
  it('one bite done', () => {
    const r = close({ code: done.code });
    expect(r).toMatchObject({ complete: false, total: 3, tangle: null, stones: null });
  });
  it('bites left half-way count nothing but keep what was done', () => {
    const r = close({
      code: { guesses: ['stone'], startedAt: 1 },
      tangle: { startedAt: 1, calm: false, nudges: ['first'], tries: 4 },
      stones: { startedAt: 1, path: ['send'], laid: ['send', 'seed'], lifts: 1, otter: true, otterWord: 'send' },
    });
    expect(r.complete).toBe(false);
    expect(r.total).toBe(0);
    expect(r.code).toEqual({ guesses: ['stone'], solved: false, drops: 0 });
    expect(r.tangle).toEqual({ ms: 180_000, calm: false, nudges: 1, tries: 4, solved: false, drops: 0 });
    expect(r.stones).toEqual({ path: ['send'], laid: 2, lifts: 1, otter: true, otterWord: 'send', solved: false, drops: 0 });
  });
  it('all three done but never submitted is still a complete day', () => {
    expect(close(done)).toMatchObject({ complete: true, total: 8, tangle: { drops: 2 } });
  });
  it('is plain JSON', () => {
    const r = close(done);
    expect(JSON.parse(JSON.stringify(r))).toStrictEqual(r);
  });
});

describe('syncMoments', () => {
  const mine = close(done);
  const with_ = (patch: Partial<DayResult>): DayResult => ({ ...mine, member: 'you', total: 1, code: null, tangle: null, stones: null, ...patch });
  const kinds = (theirs: DayResult) => syncMoments(mine, theirs).map((m) => m.kind);
  it('finds each kind', () => {
    expect(kinds(with_({ code: { guesses: ['stone', 'a', 'b'], solved: false, drops: 0 } }))).toEqual(['same-opener']);
    expect(kinds(with_({ stones: mine.stones }))).toEqual(['same-path']);
    expect(syncMoments(mine, with_({ tangle: { ...mine.tangle!, ms: 34_000 } }))).toEqual([{ kind: 'close-clock', n: 3 }]);
    expect(kinds(with_({ tangle: { ...mine.tangle!, ms: 34_001 } }))).toEqual([]);
    expect(kinds(with_({ tangle: { ...mine.tangle!, calm: true } }))).toEqual([]);
    expect(syncMoments(mine, with_({ code: { guesses: ['crane', 'marsh'], solved: true, drops: 3 } }))).toEqual([{ kind: 'same-count', n: 2 }]);
    expect(kinds(with_({ total: 8 }))).toEqual(['level']);
    expect(kinds(with_({}))).toEqual([]);
  });
  it('keeps the two best, in order', () => {
    expect(kinds({ ...mine, member: 'you' })).toEqual(['same-opener', 'same-path']);
    expect(kinds({ ...mine, member: 'you', code: { guesses: ['crane', 'marsh'], solved: true, drops: 3 }, stones: null })).toEqual([
      'close-clock', 'same-count',
    ]);
  });
});

describe('small rules', () => {
  it('cleans a tease', () => {
    expect(cleanTease('  so \n  smug  ')).toBe('so smug');
    expect(cleanTease('   ')).toBe('');
    expect(cleanTease('x'.repeat(80))).toHaveLength(60);
  });
  it('always offers practice among three ways', () => {
    const w = (id: string) => ({ id, label: id, href: '/' });
    expect(threeWays([w('a'), w('b'), w('c'), w('practice')]).map((x) => x.id)).toEqual(['practice', 'a', 'b']);
    expect(threeWays([w('a'), w('practice'), w('c'), w('d')]).map((x) => x.id)).toEqual(['practice', 'a', 'c']);
  });
  it('marks repeated letters correctly', () => {
    expect(scoreGuess('marsh', 'sassy')).toEqual(['gone', 'anchored', 'gone', 'anchored', 'gone']);
  });
});
