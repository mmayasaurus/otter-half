import { describe, expect, it } from 'vitest';
import { SKY_TTL_MS, liveSky, sameSky, skyFor } from './sky';

const H = 3_600_000;
const NOW = 100 * H;

describe('skyFor', () => {
  it('is null with no entries or only private ones', () => {
    expect(skyFor([], NOW)).toBeNull();
    expect(skyFor([{ share: 'me', at: NOW - H, state: 'choppy' }], NOW)).toBeNull();
  });
  it('takes the newest shared candidate', () => {
    const sky = skyFor(
      [
        { share: 'sky', at: NOW - 5 * H, state: 'still' },
        { share: 'full', at: NOW - 2 * H, state: 'sparkling' },
        { share: 'sky', at: NOW - 8 * H, state: 'foggy' },
      ],
      NOW,
    );
    expect(sky).toEqual({ v: 1, state: 'sparkling', at: NOW - 2 * H, until: NOW - 2 * H + SKY_TTL_MS });
  });
  it('ignores a newer private entry (a private entry must not move the sky)', () => {
    const sky = skyFor(
      [
        { share: 'sky', at: NOW - 3 * H, state: 'sparkling' },
        { share: 'me', at: NOW - H, state: 'choppy' },
      ],
      NOW,
    );
    expect(sky?.state).toBe('sparkling');
  });
  it('expires at exactly twelve hours', () => {
    expect(skyFor([{ share: 'sky', at: NOW - SKY_TTL_MS, state: 'still' }], NOW)).toBeNull();
    expect(skyFor([{ share: 'sky', at: NOW - SKY_TTL_MS + 1, state: 'still' }], NOW)?.state).toBe('still');
  });
});

describe('readers', () => {
  it('render a sky only while now < until', () => {
    const sky = { v: 1 as const, state: 'still' as const, at: 0, until: 10 };
    expect(liveSky(sky, 9)).toBe(sky);
    expect(liveSky(sky, 10)).toBeNull();
    expect(liveSky(undefined, 0)).toBeNull();
  });
  it('sameSky compares by value', () => {
    const a = { v: 1 as const, state: 'still' as const, at: 1, until: 2 };
    expect(sameSky(a, { ...a })).toBe(true);
    expect(sameSky(a, { ...a, state: 'foggy' })).toBe(false);
    expect(sameSky(null, undefined)).toBe(true);
    expect(sameSky(a, null)).toBe(false);
  });
});
