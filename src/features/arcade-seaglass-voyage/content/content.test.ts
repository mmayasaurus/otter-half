import { describe, expect, it } from 'vitest';
import { ELEMENTS } from '../logic/levels';
import { CHAPTERS, OPEN_SEA_INFO, chapterInfo } from './chapters';
import {
  COMFORT_LINES, HOW_TO, MOORED_LINES, OUTRO_LINES, OUT_OF_MOVES, PASS_PRESETS, RETURN_PRESETS, TIPS, WHEEL_PRESETS, copy, pick,
} from './copy';
import { NOTE_MAX } from '../logic/constants';

const lines = [
  ...OUT_OF_MOVES, ...OUTRO_LINES[1], ...OUTRO_LINES[2], ...OUTRO_LINES[3], ...WHEEL_PRESETS, ...RETURN_PRESETS, ...PASS_PRESETS,
  ...MOORED_LINES.map((f) => f('Sam')), ...HOW_TO.flatMap((h) => [h.title, h.body]), ...Object.values(TIPS).flatMap((t) => [t.title, t.body]),
  ...[...CHAPTERS, OPEN_SEA_INFO, chapterInfo(14)].flatMap((c) => [c.name, c.blurb, c.arrival]), ...Object.values(COMFORT_LINES).flat(),
  ...Object.values(copy).flatMap((v) => (typeof v === 'string' ? [v] : [])),
];

describe('content', () => {
  it('has every set at the size the design asks for', () => {
    expect(CHAPTERS).toHaveLength(10);
    expect(Object.keys(TIPS).sort()).toEqual([...ELEMENTS, 'wave', 'whirlpool', 'moonstone'].sort());
    expect(OUT_OF_MOVES).toHaveLength(10);
    for (const s of [1, 2, 3] as const) expect(OUTRO_LINES[s]).toHaveLength(6);
    expect([WHEEL_PRESETS.length, RETURN_PRESETS.length, PASS_PRESETS.length, MOORED_LINES.length, HOW_TO.length]).toEqual([6, 6, 4, 4, 6]);
  });
  it('keeps to its length limits', () => {
    for (const c of [...CHAPTERS, OPEN_SEA_INFO, chapterInfo(10)]) {
      expect(c.blurb.length, c.name).toBeLessThanOrEqual(70);
      expect(c.arrival.length, c.name).toBeLessThanOrEqual(110);
    }
    for (const t of Object.values(TIPS)) expect(t.body.length, t.title).toBeLessThanOrEqual(140);
    for (const p of [...WHEEL_PRESETS, ...RETURN_PRESETS, ...PASS_PRESETS]) expect(p.length).toBeLessThanOrEqual(NOTE_MAX);
  });
  it('never repeats itself and avoids unkind words', () => {
    expect(new Set(lines).size).toBe(lines.length);
    for (const l of lines) expect(l).not.toMatch(/\b(lives|game over|los(e|es|ing|t)|fail\w*|streak\w*)\b/i);
  });
  it('names extra islands by number', () => expect(chapterInfo(10).name).toBe('Uncharted Isle 11'));
  it('picks lines steadily', () => {
    expect(pick(['a', 'b'], 3)).toBe('b');
    expect(pick(['a', 'b'], -1)).toBe('b');
  });
});
