import { describe, expect, it } from 'vitest';
import type { HeadToHead, Outcome, ResultRecord } from '@/kits/table-core-kit';
import { finishedLine, nextStarter, recordLine, resultHeadline, rulesBlocks, teamLine, trackLayout } from './result';
import type { ResultCopyInput } from './types';

const win = (winner: 0 | 1, reason = 'line', margin?: number): Outcome => ({ kind: 'win', winner, reason, ...(margin === undefined ? {} : { margin }) });
const words = (o: Partial<ResultCopyInput>) => resultHeadline({ matchId: 'm1', mode: 'partner', outcome: win(0), calledOff: false, names: ['Sam', 'Robin'], ...o });
const many = Array.from({ length: 200 }, (_, i) => `match-${i}`);

describe('resultHeadline', () => {
  it('is the same every time for the same match, and varies between matches', () => {
    expect(words({})).toEqual(words({}));
    expect(new Set(many.map((matchId) => words({ matchId }).headline)).size).toBe(6);
  });
  it('names people, never "you", in a partner match, and fills every slot', () => {
    for (const matchId of many) {
      for (const outcome of [win(0), win(1), win(1, 'called'), { kind: 'draw', reason: 'full' } as const]) {
        const { headline, sub, short } = words({ matchId, outcome });
        expect(`${headline} ${sub} ${short}`).not.toMatch(/[{}]|\b[Yy]ou\b(?! too)/);
      }
    }
  });
  it.each([
    [{ outcome: win(1) }, 'win', 'Went to Robin'],
    [{ outcome: win(1, 'called') }, 'called', 'Went to Robin'],
    [{ outcome: { kind: 'draw', reason: 'full' } }, 'draw', 'Drawn'],
    [{ outcome: { kind: 'together', reason: 'x', tier: 1, score: 48 } }, 'together', 'Together · 48'],
    [{ outcome: { kind: 'together', reason: 'x', tier: 1 }, scores: [20, 28] }, 'together', 'Together · 48'],
    [{ outcome: win(0), mode: 'team', tideSeat: 1 }, 'win', 'You two won'],
    [{ outcome: win(1), mode: 'team', tideSeat: 1 }, 'tide', "The Tide's"],
    [{ outcome: win(0), mode: 'solo', tideSeat: 1 }, 'win', 'Yours'],
    [{ outcome: null, calledOff: true }, 'off', 'Put away'],
  ] as [Partial<ResultCopyInput>, string, string][])('%j', (input, tone, short) => {
    expect(words(input)).toMatchObject({ tone, short });
  });
  it('an agreed draw is a handshake', () => {
    expect(words({ outcome: { kind: 'draw', reason: 'agreed' } }).headline).toBe('You shook on a draw.');
  });
  it('mentions a close finish only when it was one', () => {
    const subs = (margin: number) => many.map((matchId) => words({ matchId, outcome: win(0, 'x', margin), scores: [40, 38] }).sub);
    expect(subs(2)).toContain('Close enough to argue about over dinner.');
    expect(subs(12)).not.toContain('Close enough to argue about over dinner.');
  });
  it('names the level only when it is known', () => {
    const subs = (botLevel?: 'surge') => many.map((matchId) => words({ matchId, mode: 'solo', tideSeat: 1, botLevel }).sub).join();
    expect(subs('surge')).toContain('On Surge, no less.');
    expect(subs()).not.toMatch(/level|no less/);
  });
});

it('nextStarter: whoever did not take the last one, else the other starter', () => {
  expect(nextStarter({ outcome: win(0), firstSeat: 0 })).toBe(1);
  expect(nextStarter({ outcome: win(1), firstSeat: 0 })).toBe(0);
  expect(nextStarter({ outcome: { kind: 'draw', reason: '' }, firstSeat: 0 })).toBe(1);
});

it('recordLine', () => {
  const h: HeadToHead = { played: 41, wins: { a: 22, b: 17 }, draws: 2, form: [], byFirstSeat: [0, 0], headStart: { played: 0, wins: {}, draws: 0 } };
  const names = { a: 'Sam', b: 'Robin' };
  expect(recordLine(h, names)).toBe('Played 41 · Sam 22 · Robin 17 · 2 drawn');
  expect(recordLine({ ...h, draws: 0, headStart: { ...h.headStart, played: 3 } }, names)).toBe('Played 41 · Sam 22 · Robin 17 (+3 with a Head Start)');
  expect(recordLine({ ...h, played: 0 }, names)).toBe('');
});

it('one line per finished match, the winner first', () => {
  const nameOf = (id: string) => ({ a: 'Sam', b: 'Robin', tide: 'The Tide' })[id]!;
  const line = (r: Partial<ResultRecord>) => finishedLine({ outcome: win(1), seats: ['a', 'b'], mode: 'partner', ...r }, nameOf);
  expect(line({ scores: [17, 21] })).toBe('Went to Robin · 21–17');
  expect(line({ outcome: { kind: 'draw', reason: '' }, scores: [32, 32] })).toBe('Drawn · 32–32');
  expect(line({ called: true })).toBe('Sam called it');
  expect(line({ outcome: { kind: 'together', reason: '', tier: 2, score: 48 } })).toBe('Together · 48');
  expect(line({ mode: 'team', seats: ['a', 'tide'] })).toBe('The Tide took it');
  const team = (winner: 0 | 1) => ({ mode: 'team', seats: ['a', 'tide'], outcome: win(winner) }) as ResultRecord;
  expect(teamLine([team(0), team(1), team(0)])).toBe('Us vs the Tide · won 2 of 3');
  expect(teamLine([])).toBe('');
});

describe('rulesBlocks', () => {
  it('splits paragraphs, bullets and bold', () => {
    expect(rulesBlocks('Take **one** pebble.\nOr two.\n\n• first\n• **second**\n\nDone.')).toEqual([
      { kind: 'p', spans: [{ text: 'Take ', bold: false }, { text: 'one', bold: true }, { text: ' pebble. Or two.', bold: false }] },
      { kind: 'li', spans: [{ text: 'first', bold: false }] },
      { kind: 'li', spans: [{ text: 'second', bold: true }] },
      { kind: 'p', spans: [{ text: 'Done.', bold: false }] },
    ]);
  });
  it('leaves odd stars alone', () => {
    expect(rulesBlocks('2 ** 3 and **').map((b) => b.spans.map((s) => s.text).join(''))).toEqual(['2 ** 3 and **']);
    expect(rulesBlocks('  \n\n ')).toEqual([]);
  });
});

it('trackLayout keeps the markers on the track and the lanes apart', () => {
  const t = trackLayout(121, [-5, 400], [0, 91, 121, 200], 328);
  expect(t.lanes[0].x).toBe(14);
  expect(t.lanes[1].x).toBe(328 - 14 - 70);
  expect(t.lanes[0].y).not.toBe(t.lanes[1].y);
  expect(t.ticks.map((x) => x.label)).toEqual(['91']);
  // "2,850 / 2,500" ends 2 px from the edge and needs some 8 px a character; a marker reaches 9 px past its place
  const long = trackLayout(2500, [2850, 0], [], 328);
  expect(328 - 2 - 8 * '2,850 / 2,500'.length - (long.lanes[0].x + 9)).toBeGreaterThanOrEqual(-1);
  expect(trackLayout(0, [0, Number.NaN], [], 0).lanes.map((l) => l.x)).toEqual([14, 14]);
});
