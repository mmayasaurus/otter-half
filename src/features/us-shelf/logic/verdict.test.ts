import { describe, expect, it } from 'vitest';
import { LINES } from '../copy';
import { lapseFor, lineFor, verdictBand } from './verdict';

const COUNTS = [1, 2, 3, 4, 5];
describe('verdicts', () => {
  it('has a band for all twenty-five pairs, both ways round', () => {
    const want = ['twin', 'near', 'split', 'split', 'shores'];
    for (const a of COUNTS) for (const b of COUNTS) {
      expect(verdictBand(a, b)).toBe(want[Math.abs(a - b)]);
      expect(verdictBand(a, b)).toBe(verdictBand(b, a));
      expect(lineFor('p-r1', a, b)).toBe(lineFor('p-r1', b, a));
      expect(LINES[verdictBand(a, b)]).toContain(lineFor('p-r1', a, b));
    }
  });
  it('waits a month while the other one is still on it', () => {
    expect(lapseFor(true)).toBe(72);
    expect(lapseFor(false)).toBe(720);
  });
});
