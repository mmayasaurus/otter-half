import { describe, expect, it } from 'vitest';
import { clip, cut, oneEmoji, shorten } from './text';

const FAMILY = '👨‍👩‍👧‍👦';
const KISS = '👩🏽‍❤️‍💋‍👨🏿';

describe('shortening text', () => {
  it('never splits an emoji, a joined emoji or an accent', () => {
    expect(clip(`${'x'.repeat(499)}🦦`, 500)).toBe('x'.repeat(499));
    expect(clip(`${'x'.repeat(5)}${FAMILY}`, 10)).toBe('xxxxx');
    expect(clip('cafe\u0301', 4)).toBe('caf');
    expect(clip(`ab${FAMILY}c`, 2 + FAMILY.length)).toBe(`ab${FAMILY}`);
  });
  it('trims, and leaves what fits alone', () => {
    expect(cut('  hello  ', 5)).toBe('hello');
    expect(cut('hello  there', 7)).toBe('hello');
    expect(shorten(' Tide Songs ', 10)).toBe('Tide Songs');
  });
  it('shows that something was left out, inside the limit', () => {
    expect(shorten('A long walk by the sea', 12)).toBe('A long walk…');
    expect(shorten(`${'x'.repeat(38)}🦦 end`, 40)).toBe(`${'x'.repeat(38)}…`);
  });
  it('keeps a whole emoji however many parts it has', () => expect(oneEmoji(KISS)).toBe(KISS));
});
