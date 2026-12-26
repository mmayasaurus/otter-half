import { describe, expect, it } from 'vitest';
import type { Seat } from '@/kits/table-core-kit';
import { HEADLINES, type HeadlineBank } from './copy';
import { WORKED, roll, singles } from './fixtures';
import { luckReport } from './report';
import type { LuckOptions, RollRecord } from './types';

const names: [string, string] = ['Sam', 'Robin'];

/** Which bank a headline came from, with `name` put in. */
function bankOf(headline: string, name = ''): HeadlineBank | undefined {
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  return (Object.keys(HEADLINES) as HeadlineBank[]).find((k) => HEADLINES[k].some((l) => cap(l.replace('{name}', name)) === headline));
}
const said = (rolls: RollRecord[], o?: LuckOptions, name?: string) => bankOf(luckReport(rolls, o).headline, name);

const leaning = singles([5, 4, 4, 3, 5, 4], [3, 3, 4, 2, 4, 3]); // means 4.17 and 3.17
const even = singles([1, 6, 3, 4, 2, 5], [6, 1, 4, 3, 5, 2]);

describe('luckReport', () => {
  it('words the worked example', () => {
    const r = luckReport(WORKED, { names });
    expect(bankOf(r.headline, 'Sam')).toBe('loved');
    expect(r.headline).toContain('Sam');
    expect(r.lines).toEqual([
      { label: 'Dice rolled', values: ['8', '8'] },
      { label: 'Average pips', values: ['3.88', '2.38'], expected: '3.50' },
      { label: 'Doubles', values: ['2 of 4', '2 of 4'], expected: 'about 1 in 6' },
      { label: 'Longest hot run', values: ['1 roll', '1 roll'], expected: '1 or so is normal' },
      { label: 'Luckiest roll', values: ['6·6 (#1)', '3·3 (#4)'] },
    ]);
    expect(luckReport([...WORKED], { names })).toEqual(r);
  });

  it('picks the bank from the band, the names and the options', () => {
    expect(said(WORKED)).toBe('lovedNameless');
    expect(said(leaning, { names }, 'Sam')).toBe('leaned');
    expect(said(leaning)).toBe('leanedNameless');
    expect(said(even, { names })).toBe('even');
    expect(said([], { names })).toBe('thin');
    expect(said(singles([1, 1, 1, 2, 1, 1], []), { names })).toBe('stingy');
    expect(said(WORKED, { names, highIsGood: false }, 'Sam')).toBe('highNeutral');
    expect(luckReport(WORKED, { names, highIsGood: false }).headline).toContain('Sam');
    expect(said(WORKED, { highIsGood: false })).toBe('highNeutral');
    expect(luckReport(WORKED, { highIsGood: false }).headline).not.toMatch(/[{}]/);
  });

  it('only compares the seats when the favoured one was not above average either', () => {
    // Averages 3.29 and 2.50, the case a review found: "the big faces kept turning up" would contradict the panel.
    const low = singles([5, 3, 3, 4, 2, 4, 2, 5, 3, 3, 4, 2, 4, 2], [1, 4, 2, 3, 2, 3, 1, 4, 2, 3, 2, 3, 1, 4]);
    const r = luckReport(low, { names, highIsGood: false });
    expect(r.lines[1]!.values).toEqual(['3.29', '2.50']);
    expect(bankOf(r.headline, 'Sam')).toBe('higher');
    expect(said(low, { highIsGood: false })).toBe('higher');
    // Twice as many of the same dice: now 'loved', and still no claim of plenty.
    const loved = [...low, ...low, ...low].map((x, i) => ({ ...x, commitNo: i }));
    expect(said(loved, { names }, 'Sam')).toBe('higher');
    expect(said(loved)).toBe('higher');
    // A printed average equal to the expected one is not "high".
    const level = singles([1, 6, 2, 5, 3, 4], [1, 2, 3, 2, 3, 1]);
    expect(luckReport(level, { names, highIsGood: false }).lines[1]!.values[0]).toBe('3.50');
    expect(said(level, { names, highIsGood: false }, 'Sam')).toBe('higher');
  });

  it('numbers the luckiest roll as the roll list does', () => {
    const rolls = [roll(1, 1, [1, 2]), roll(2, 1, [3, 4], [true, true]), roll(3, 0, [2, 5]), roll(4, 1, [5, 5]), roll(5, 0, [6, 6])];
    const best = luckReport(rolls).lines.at(-1)!;
    expect(best).toEqual({ label: 'Luckiest roll', values: ['6·6 (#5)', '5·5 (#4)'] });
  });

  it('starts with a capital whatever the seat is called, and takes names literally', () => {
    const seen = new Set<string>();
    for (let extra = 0; extra < 12; extra++) {
      const rolls = [...WORKED, ...Array.from({ length: extra }, (_, i) => roll(20 + i, 0, [6]))];
      const { headline } = luckReport(rolls, { names: ['the Tide', 'Robin'] });
      expect(headline.charAt(0)).toBe(headline.charAt(0).toUpperCase());
      seen.add(headline);
    }
    expect([...seen].some((h) => h.startsWith('The Tide'))).toBe(true);
    expect(luckReport(WORKED, { names: ['$&', 'Robin'] }).headline).toContain('$&');
  });

  it('is empty but polite with no rolls', () => {
    const r = luckReport([]);
    expect(r.lines).toEqual([]);
    expect(bankOf(r.headline)).toBe('thin');
  });

  it('shows sixes instead of a best roll in single-die games', () => {
    const r = luckReport(singles([6, 2, 6], [1, 3, 6]));
    expect(r.lines.map((l) => l.label)).toEqual(['Dice rolled', 'Average pips', 'Sixes rolled', 'Longest hot run']);
    expect(r.lines[2]).toEqual({ label: 'Sixes rolled', values: ['2 of 3', '1 of 3'], expected: 'about 1 in 6' });
    expect(luckReport(singles([8], [1]), { sides: 8 }).lines[2]!.label).toBe('Top faces rolled');
    expect(luckReport(singles([6], [1]), { rate: () => 1 }).lines.at(-1)!.label).toBe('Luckiest roll');
  });

  it('leaves doubles out of games that do not always roll two dice, unless asked', () => {
    const mixed = [roll(1, 0, [6, 6]), roll(2, 1, [1, 2, 3])];
    expect(luckReport(mixed).lines.some((l) => l.label === 'Doubles')).toBe(false);
    expect(luckReport(mixed, { countDoubles: true }).lines[2]).toEqual({ label: 'Doubles', values: ['1 of 1', '–'], expected: 'about 1 in 6' });
    expect(luckReport(WORKED, { countDoubles: false }).lines.some((l) => l.label === 'Doubles')).toBe(false);
  });

  it('shows exactly the lines asked for, minus those without data', () => {
    const r = luckReport(singles([6, 6, 1], [2, 1, 1]), { lines: ['cold', 'doubles', 'dice'], highIsGood: false });
    expect(r.lines).toEqual([
      { label: 'Longest low run', values: ['1 roll', '3 rolls'], expected: '1 or so is normal' },
      { label: 'Dice rolled', values: ['3', '3'] },
    ]);
  });

  it('uses neutral labels when high is not good', () => {
    const labels = luckReport(WORKED, { highIsGood: false }).lines.map((l) => l.label);
    expect(labels).toContain('Longest high run');
    expect(labels).toContain('Standout roll');
    expect(luckReport(WORKED, { highIsGood: false, rate: () => 1 }).lines.map((l) => l.label)).toContain('Luckiest roll');
  });

  it('marks an absent seat with a dash', () => {
    const r = luckReport(singles([4, 5], []));
    expect(r.lines.slice(0, 4).map((l) => l.values[1])).toEqual(['0', '–', '–', '–']);
  });
});

describe('headline banks', () => {
  it('have the promised number of lines, each short enough and none unkind', () => {
    const sizes = Object.fromEntries(Object.entries(HEADLINES).map(([k, v]) => [k, v.length]));
    expect(sizes).toEqual({ loved: 6, leaned: 6, even: 6, thin: 3, lovedNameless: 3, leanedNameless: 3, highNeutral: 4, higher: 5, stingy: 3 });
    const all = Object.values(HEADLINES).flat();
    expect(new Set(all).size).toBe(39);
    for (const line of all) {
      expect(line.replace('{name}', 'Evangeline').length, line).toBeLessThanOrEqual(60);
      expect(line).not.toMatch(/unlucky|cursed|robbed|deserved|\bwon\b|\blost\b/i);
    }
    for (const bank of ['loved', 'leaned'] as const) expect(HEADLINES[bank].every((l) => l.includes('{name}'))).toBe(true);
    for (const bank of ['even', 'thin', 'lovedNameless', 'leanedNameless', 'stingy'] as const) {
      expect(HEADLINES[bank].some((l) => l.includes('{name}'))).toBe(false);
    }
    expect(HEADLINES.highNeutral.filter((l) => l.includes('{name}'))).toHaveLength(2);
    expect(HEADLINES.higher.filter((l) => l.includes('{name}'))).toHaveLength(3);
  });

  it('every line can come up', () => {
    const heard = new Set<string>();
    for (let v = 1; v <= 6; v++) {
      const { headline } = luckReport([...WORKED, roll(9, 0, [6, 6, 6, 6, v])], { names });
      expect(bankOf(headline, 'Sam')).toBe('loved');
      heard.add(headline);
    }
    expect(heard.size).toBe(6);
  });
});
