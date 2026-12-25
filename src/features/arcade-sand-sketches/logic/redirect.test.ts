import { describe, expect, it } from 'vitest';
import { redirectOf } from './redirect';

const to = (q: string): string | null => redirectOf(new URLSearchParams(q));
describe('front door links', () => {
  it('leads every documented parameter to its screen', () => {
    expect(to('daily=2026-05-01')).toBe('/pattern?daily=2026-05-01');
    expect(to('challenge=ab.c&mode=pack')).toBe('/pattern?challenge=ab.c');
    expect(to('mode=split')).toBe('/together?split=1');
    expect(to('mode=gift')).toBe('/draw');
    expect(to('mode=pattern10')).toBe('/pattern');
    expect(to('match=x')).toBeNull();
    expect(to('')).toBeNull();
  });
});
