import { describe, expect, it } from 'vitest';
import type { Seat } from '@/kits/table-core-kit';
import { DAILY_SHAPE, dailyCode, docId, draftRows, isDone, marked, resultDoc, tideRows } from './daily';
import { CLASSIC, digits, feedback, fromDigits, game } from './rules';
import type { CbMove, CbState, Row } from './rules';
import { agrees, candidates, codesLeft, contradicted, featsOf, sharpest } from './solve';
import { codeOf, emptyTray, isEmpty, nextSlot, trayReducer } from './tray';
import type { TrayAction } from './tray';

const rowsOf = (secret: string, guesses: string[]): Row[] => guesses.map((g) => ({ c: fromDigits(g), ...feedback(fromDigits(secret), fromDigits(g)) }));
const FIRST = rowsOf('0012', ['0123', '0145', '0014', '0012']);
const SECOND = rowsOf('4225', ['0011', '2233', '4252', '4225']);

describe('reading the guesses', () => {
  it('counts the codes that are left', () => {
    expect(codesLeft(DAILY_SHAPE, FIRST)).toEqual([132, 32, 1, 1]);
    expect(codesLeft(DAILY_SHAPE, SECOND)).toEqual([256, 56, 3, 1]);
    expect(candidates(DAILY_SHAPE, [])).toHaveLength(1296);
    expect(candidates(DAILY_SHAPE, FIRST.slice(0, 3)).map(digits)).toEqual(['0012']);
    expect(agrees(FIRST, fromDigits('0012'))).toBe(true);
  });
  it('names the first guess that rules a code out', () => {
    expect(contradicted(FIRST, fromDigits('0012'))).toBe(0);
    expect(contradicted(FIRST, fromDigits('5555'))).toBe(1);
    expect(contradicted([], fromDigits('5555'))).toBe(0);
  });
  it('finds the sharpest guess', () => {
    expect(sharpest(DAILY_SHAPE, [FIRST, SECOND])).toEqual({ seat: 0, guess: 3, before: 32, after: 1 });
    expect(sharpest(DAILY_SHAPE, [FIRST.slice(0, 1), SECOND.slice(0, 1)])).toEqual({ seat: 0, guess: 1, before: 1296, after: 132 });
    expect(sharpest(DAILY_SHAPE, [SECOND.slice(0, 1), SECOND.slice(0, 1)])!.seat).toBe(0);
    expect(sharpest(DAILY_SHAPE, [rowsOf('0012', ['0012']), []])).toBeNull();
  });
});

describe('feats', () => {
  const play = (lanes: [string, string[]][][], called = false): CbState => {
    let s = game.setup({ ...CLASSIC, rounds: lanes.length === 1 ? 1 : 3 }, { seed: 'f', n: 0 }, { firstSeat: 0 });
    const go = (m: CbMove, seat: Seat): void => void (s = game.apply(s, m, seat).state);
    for (const [zero, one] of lanes as [[string, string[]], [string, string[]]][]) {
      go({ t: 'set', code: fromDigits(one[0]) }, 0);
      go({ t: 'set', code: fromDigits(zero[0]) }, 1);
      for (const g of zero[1]) go({ t: 'guess', code: fromDigits(g) }, 0);
      for (const g of called ? [] : one[1]) go({ t: 'guess', code: fromDigits(g) }, 1);
    }
    return s;
  };
  const held: [string, string[]] = ['0012', ['3333', '3334', '3335', '3343', '3344', '3345', '3353', '3354', '3355', '3433']];
  it('names them in order, with whose they are', () => {
    expect(featsOf(play([[['2305', ['0235', '2305']], ['5310', ['0123', '1350', '5310']]]])).map((f) => [f.id, f.seat, f.line])).toEqual([
      ['both-sharp', undefined, 'Both cracked in four or fewer, same round'], ['swift', 0, 'Cracked a code in two'],
    ]);
    expect(featsOf(play([[['2305', ['2305']], held]])).map((f) => [f.id, f.seat, f.line, f.feed])).toEqual([
      ['swift', 0, 'First guess. Suspicious.', true], ['safe-code', 0, 'Hid a code that never cracked', false],
    ]);
    expect(featsOf(play([[held, held]])).map((f) => [f.id, f.seat])).toEqual([['safe-code', undefined]]);
    const both = featsOf(play([[['2305', ['0235', '2305']], ['0530', ['0011', '0530']]]]));
    expect(both.map((f) => [f.id, f.seat])).toEqual([['both-sharp', undefined], ['swift', undefined]]);
  });
  it('has none for a match that never ended', () => {
    expect(featsOf(play([[['2305', ['2305']], held]], true))).toEqual([]);
  });
});

describe('the daily code', () => {
  it.each([
    ['raft-1', '2027-01-01', '3330', [['5035', 1, 1], ['2155', 0, 0], ['0333', 2, 2], ['3330', 4, 0]]],
    ['raft-1', '2027-01-02', '2422', [['3022', 2, 0], ['3054', 0, 1], ['5522', 2, 0], ['4422', 3, 0], ['2422', 4, 0]]],
    ['raft-1', '2027-01-03', '1550', [['0130', 1, 1], ['0024', 0, 1], ['3112', 0, 1], ['1550', 4, 0]]],
    ['raft-2', '2027-01-01', '0210', [['4151', 0, 1], ['5335', 0, 0], ['0402', 1, 2], ['1200', 2, 2], ['0210', 4, 0]]],
  ])('%s on %s', (raft, day, code, tide) => {
    expect(digits(dailyCode(raft, day))).toBe(code);
    expect(tideRows(raft, day).map((r) => [digits(r.c), r.e, r.n])).toEqual(tide);
  });
  it('drops a draft from another day', () => {
    const draft = { v: 1, day: '2027-01-01', rows: ['0123'] } as const;
    expect(draftRows({ ...draft, rows: [...draft.rows] }, '2027-01-01')).toEqual(['0123']);
    expect(draftRows({ ...draft, rows: [...draft.rows] }, '2027-01-02')).toEqual([]);
    expect(draftRows(undefined, '2027-01-01')).toEqual([]);
  });
  it('works the marks out again and ignores what is no guess', () => {
    const rows = marked(fromDigits('0012'), ['0123', 'what', '0987', '0012']);
    expect(rows).toEqual([FIRST[0], FIRST[3]]);
    expect([isDone([]), isDone(rows.slice(0, 1)), isDone(rows)]).toEqual([false, false, true]);
    expect(isDone(marked(fromDigits('0012'), Array.from({ length: 12 }, () => '5555')))).toBe(true);
    expect(resultDoc('2027-01-01', 'm1', rows, 5)).toEqual({ v: 1, day: '2027-01-01', by: 'm1', rows: ['0123', '0012'], solved: true, used: 2, at: 5 });
    expect(docId('2027-01-01', 'm1')).toBe('2027-01-01.m1');
  });
});

describe('the tray', () => {
  const run = (...actions: TrayAction[]): ReturnType<typeof emptyTray> => actions.reduce(trayReducer, emptyTray(4));
  it('fills from the left, and stops when it is full', () => {
    expect(isEmpty(emptyTray(4))).toBe(true);
    const three = run({ t: 'place', sym: 0 }, { t: 'place', sym: 3 }, { t: 'place', sym: 4 });
    expect([three.slots, codeOf(three), nextSlot(three)]).toEqual([[0, 3, 4, null], null, 3]);
    const full = trayReducer(three, { t: 'place', sym: 4 });
    expect([codeOf(full), nextSlot(full)]).toEqual([[0, 3, 4, 4], -1]);
    expect(trayReducer(full, { t: 'place', sym: 1 })).toBe(full);
  });
  it('a tapped slot is emptied and filled next', () => {
    const full: TrayAction = { t: 'fill', code: [0, 1, 2, 3] };
    expect(run(full, { t: 'tap', slot: 1 })).toEqual({ slots: [0, null, 2, 3], at: 1 });
    expect(run(full, { t: 'tap', slot: 1 }, { t: 'place', sym: 5 })).toEqual({ slots: [0, 5, 2, 3], at: null });
    expect(run({ t: 'tap', slot: 2 }, { t: 'place', sym: 5 }, { t: 'place', sym: 4 }).slots).toEqual([4, null, 5, null]);
  });
  it('clears the last one, or all', () => {
    expect(run({ t: 'tap', slot: 2 }, { t: 'place', sym: 5 }, { t: 'place', sym: 4 }, { t: 'back' }).slots).toEqual([4, null, null, null]);
    expect(run({ t: 'back' })).toEqual(emptyTray(4));
    expect(run({ t: 'fill', code: [0, 1, 2, 3] }, { t: 'clear' })).toEqual(emptyTray(4));
  });
});
