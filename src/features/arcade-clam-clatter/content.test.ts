import { describe, expect, it } from 'vitest';
import { COMFORT_TEXT, FINDS, HOW_TO, LINES, copy, inWords, line, myLine, theirLine, turnLine, type LineKey } from './content';
import type { Spot } from './logic/aim';

describe('finds', () => {
  it('are 24 different things with short names and lines', () => {
    expect(FINDS).toHaveLength(24);
    for (const key of ['id', 'emoji', 'name', 'line'] as const) expect(new Set(FINDS.map((f) => f[key])).size, key).toBe(24);
    for (const f of FINDS) {
      const words = f.name.split(' ').length;
      expect(words >= 2 && words <= 5, f.name).toBe(true);
      expect(f.line.length, f.id).toBeLessThanOrEqual(90);
    }
  });
});

const SPOT_IDS: Spot[] = ['left-bank', 'left', 'centre', 'right', 'right-bank'];
const everyLine = (): string[] => [
  ...Object.values(LINES).flatMap((list) => list.flatMap((make) => [1, 3, 12, 34].map((n) => make('Jo', n)))),
  ...SPOT_IDS.flatMap((spot) => Array.from({ length: 20 }, (_, i) => turnLine(5, i, 'Jo', spot))),
];

describe('captions', () => {
  it('have three to five variants each', () => {
    for (const [key, list] of Object.entries(LINES)) expect(list.length >= 3 && list.length <= 5, key).toBe(true);
  });
  it('fit on the strip', () => {
    for (const text of everyLine()) expect(text.length, text).toBeLessThanOrEqual(62);
  });
  it('are the same on both phones and vary with the launch', () => {
    for (const key of Object.keys(LINES) as LineKey[]) expect(line(key, 7, 3, 5, 'Jo')).toBe(line(key, 7, 3, 5, 'Jo'));
    expect(new Set(Array.from({ length: 30 }, (_, i) => line('nothing', 7, i))).size).toBeGreaterThan(2);
  });
  it('say what happened', () => {
    expect(theirLine(1, 1, 'Jo', { opened: 4, bubbles: 1 })).toBe('Jo opened 4 and caught a bubble.');
    expect(theirLine(1, 1, 'Jo', { opened: 0, bubbles: 2 })).toBe('Jo caught two bubbles.');
    expect(LINES.clatter.map((make) => make('', 6))).toContain(myLine(1, 1, { opened: 6, bubbles: 0 }));
    expect(LINES.sweep.map((make) => make('', 0))).toContain(myLine(1, 1, { opened: 6, bubbles: 0, sweep: true }));
    expect([inWords(0), inWords(7), inWords(17), inWords(34), inWords(60), inWords(104)]).toEqual(['none', 'seven', 'seventeen', 'thirty-four', 'sixty', '104']);
  });
});

it('nothing the game says scolds or hurries anybody', () => {
  const strings: string[] = [...everyLine(), ...HOW_TO.flatMap((s) => [s.title, s.body]), ...FINDS.flatMap((f) => [f.name, f.line]), ...Object.values(COMFORT_TEXT).flat()];
  const walk = (value: unknown): void => {
    if (typeof value === 'string') strings.push(value);
    else if (value && typeof value === 'object') Object.values(value).forEach(walk);
  };
  walk(copy);
  for (const text of strings) expect(text).not.toMatch(/\b(los(e|es|er|ing|t)|fail\w*|game over|streaks?|wait\w*|your fault)\b/i);
});
