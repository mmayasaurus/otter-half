import { describe, expect, it } from 'vitest';
import { CLOSING, COPY } from './copy';
import { PANES } from './panes';
import { REPLIES } from './replies';
import { STARTERS } from './starters';

const say = (v: unknown): string[] => {
  if (typeof v === 'string') return [v];
  if (typeof v === 'function') return [String((v as (...a: unknown[]) => unknown)('Robin', 'Tuesday'))];
  return v && typeof v === 'object' ? Object.values(v).flatMap(say) : [];
};
const everything = [...CLOSING, ...REPLIES, ...say(COPY), ...PANES.map((p) => p.title), ...STARTERS.flatMap((s) => [s.chip, s.stem])];

describe('the words of the jar', () => {
  it('never turn into a tally, a debt or a reminder', () => {
    for (const line of everything) expect(line).not.toMatch(/shells|streak|score|\bowe|haven't|waiting on|should|remember to/i);
  });
  it('keep to their lengths', () => {
    expect(CLOSING).toHaveLength(8);
    expect(REPLIES).toHaveLength(12);
    expect(new Set([...CLOSING, ...REPLIES]).size).toBe(20);
    for (const line of CLOSING) expect(line.length, line).toBeLessThanOrEqual(60);
    for (const line of REPLIES) expect(line.length, line).toBeLessThanOrEqual(32);
  });
  it('say when a held note opens in plain words', () => {
    expect(COPY.opens('Sunday', 'Sunday')).toBe('Opens Sunday');
    expect(COPY.opens('Sunday', 'Tomorrow')).toBe('Opens tomorrow, Sunday');
    expect(COPY.newPieces(1)).toBe('1 new piece in the mosaic');
  });
});
