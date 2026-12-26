import { describe, expect, it } from 'vitest';
import { cardCode } from '@/kits/table-cards-kit';
import { VECTORS, play, readyToKnock } from './dev/positions';
import type { GinState, HandLine } from './rules';
import { featsOf, itemise, luckOf, scoreLinesOf } from './summary';

const NAMES = ['Sam', 'Robin'] as const;
const show = (id: (typeof VECTORS)[number]['id']) => {
  const s = readyToKnock(id);
  return play(s, `k:${cardCode(s.hands[0].at(-1)!)}`).last!;
};
const rows = (id: (typeof VECTORS)[number]['id']): string[] => itemise(show(id)).map((r) => `${r.label}: ${r.values.join(' | ')}`);
const over = (lines: [HandLine['how'], 0 | 1, number][], o: Partial<GinState> = {}): GinState => {
  const s = readyToKnock('S1');
  const score: [number, number] = [0, 0];
  for (const [, to, points] of lines) score[to] += points;
  return {
    ...s, phase: 'over', score, end: { winner: score[0] >= score[1] ? 0 : 1, reason: 'target' }, last: show('S1'),
    lines: lines.map(([how, to, points], i) => ({ no: i + 1, how, by: to, to, points })), ...o,
  };
};
const ids = (s: GinState): string[] => featsOf(s).map((f) => f.id);

describe('the itemised score', () => {
  it('shows every step of a plain knock with a lay-off', () => {
    expect(rows('S1')).toEqual([
      'Unmatched cards: 4 | 19', 'Laid off: – | 9♦ (−9)', 'Left: 4 | 10', 'Difference: 6 | –', 'Points: 6 | –',
    ]);
  });
  it('shows an undercut on level totals', () => {
    expect(rows('S3')).toEqual([
      'Unmatched cards: 8 | 23', 'Laid off: – | 7♥ 8♥ (−15)', 'Left: 8 | 8', 'Difference: – | 0', 'Undercut bonus: – | 25', 'Points: – | 25',
    ]);
  });
  it('shows a gin without lay-offs', () => {
    expect(rows('S5')).toEqual(['Unmatched cards: 0 | 21', 'Difference: 21 | –', 'Gin bonus: 25 | –', 'Points: 46 | –']);
  });
  it('adds up for every vector', () => {
    for (const v of VECTORS) {
      const s = show(v.id);
      const sum = itemise(s).filter((r) => ['diff', 'undercut', 'gin'].includes(r.key)).reduce((n, r) => n + Number(r.values[s.to]), 0);
      expect(sum).toBe(v.points);
      expect(itemise(s).at(-1)!.values[s.to]).toBe(String(v.points));
    }
  });
});

describe('the result card', () => {
  it('has a row per scored hand and leaves washed-out ones out', () => {
    const s = over([['knock', 0, 40], ['gin', 1, 30], ['undercut', 0, 60]]);
    s.lines.splice(1, 0, { no: 9, how: 'void', by: null, to: null, points: 0 });
    expect(scoreLinesOf(s)).toEqual([
      { label: 'Hand 1 · knock', values: [40, '–'] }, { label: 'Hand 2 · gin', values: ['–', 30] }, { label: 'Hand 3 · undercut', values: [60, '–'] },
    ]);
  });
  it('merges the oldest beyond eight rows, and shows a Head Start first', () => {
    const lines = Array.from({ length: 10 }, (_, i): [HandLine['how'], 0 | 1, number] => ['knock', (i % 2) as 0 | 1, 10]);
    expect(scoreLinesOf(over(lines.slice(0, 8)))).toHaveLength(8);
    const s = over(lines, { score: [50, 70] });
    const out = scoreLinesOf(s);
    expect(out.slice(0, 2)).toEqual([{ label: 'Head Start', values: ['–', 20] }, { label: 'Hands 1–3', values: [20, 10] }]);
    expect(out).toHaveLength(9);
    const sum = (i: 0 | 1): number => out.reduce((n, l) => n + (typeof l.values[i] === 'number' ? l.values[i] : 0), 0);
    expect([sum(0), sum(1)]).toEqual([50, 70]);
  });
  it('shows the itemised hand for One hand', () => {
    const s = play(readyToKnock('S1', { rules: { target: 1 } }), 'k:KH');
    expect(scoreLinesOf(s).map((l) => l.label)).toEqual(['Unmatched cards', 'Laid off', 'Left', 'Difference', 'Points']);
  });
});

describe('feats', () => {
  it('names the first gin of the winner, or both', () => {
    expect(featsOf(over([['knock', 0, 40], ['gin', 0, 60]]))[0]).toEqual({ id: 'gin', line: 'Gin in hand 2', seat: 0, feed: true });
    expect(ids(over([['gin', 1, 30], ['knock', 0, 100]]))).toEqual([]);
    expect(ids(over([['gin', 1, 30], ['gin', 1, 30], ['knock', 0, 100]]))).toContain('double-gin');
  });
  it('counts a comeback from forty', () => {
    expect(ids(over([['knock', 1, 39], ['knock', 0, 100]]))).toEqual([]);
    expect(featsOf(over([['knock', 1, 40], ['knock', 0, 100]]))[0]!.line).toBe('Came back from 40 behind');
    // a Head Start is part of the way behind, or of the way ahead
    expect(ids(over([['knock', 1, 20], ['knock', 0, 100]], { score: [100, 40] }))).toEqual(['comeback']);
    expect(ids(over([['knock', 1, 45], ['knock', 0, 80]], { score: [100, 45] }))).toEqual([]);
  });
  it('knows a photo finish, a whisker and an undercut', () => {
    expect(featsOf(over([['knock', 1, 35], ['knock', 0, 40]]))[0]!.line).toBe('Five points in it');
    expect(ids(over([['knock', 1, 34], ['knock', 0, 40]]))).toEqual([]);
    expect(ids(over([['knock', 0, 1]], { rules: { ...readyToKnock('S1').rules, target: 1 } }))).toEqual(['whisker']);
    expect(featsOf(over([['knock', 0, 70], ['undercut', 1, 30], ['knock', 0, 40]]))[0]).toMatchObject({ line: 'Undercut in hand 2', feed: false });
  });
  it('stays quiet about a match that was put down', () => {
    expect(ids(readyToKnock('S1'))).toEqual([]);
  });
});

describe('luck', () => {
  const tally = (a: [number, number, number, number], b: [number, number, number, number]): GinState['tally'] =>
    [a, b].map(([open, deals, draws, helped]) => ({ open, deals, draws, helped })) as GinState['tally'];
  it('compares the dealt hands', () => {
    const s = over([['knock', 0, 100]], { tally: tally([120, 2, 18, 11], [100, 2, 9, 3]) });
    expect(luckOf(s, NAMES)).toEqual({
      headline: 'The deck was kinder to Robin.',
      lines: [
        { label: 'Unmatched when dealt, average', values: ['60', '50'], expected: 'about 57' },
        { label: 'Stock draws that helped', values: ['11 of 18', '3 of 9'] },
      ],
    });
    expect(luckOf({ ...s, tally: tally([110, 2, 1, 1], [100, 2, 1, 1]) }, NAMES)!.headline).toBe('The deck was even-handed.');
  });
  it('says nothing without a scored hand, or while a tally is hidden', () => {
    expect(luckOf({ ...over([]), last: null }, NAMES)).toBeNull();
    expect(luckOf(over([['knock', 0, 9]], { tally: tally([60, 1, 1, 1], [-1, -1, -1, -1]) }), NAMES)).toBeNull();
  });
});
