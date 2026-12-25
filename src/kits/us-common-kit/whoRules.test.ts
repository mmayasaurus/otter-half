import { describe, expect, it } from 'vitest';
import { colorFor, possessive, whoLabel, whoName, whoOptions } from './whoRules';

const me = { id: 'a', name: 'Robin', color: 'teal' };
const partner = { id: 'b', name: 'Sam', color: 'coral' };

describe('who', () => {
  it('labels from the viewer\'s side', () => {
    expect(whoLabel('a', 'a')).toBe('mine');
    expect(whoLabel('b', 'a')).toBe('yours');
    expect(whoLabel('both', 'a')).toBe('ours');
    expect(whoLabel('stale-id', 'a')).toBe('yours');
  });

  it('names mine, theirs and ours', () => {
    expect(whoName('a', me, partner)).toBe('Mine');
    expect(whoName('b', me, partner)).toBe("Sam's");
    expect(whoName('both', me, partner)).toBe('Ours');
    expect(whoName('b', me, null)).toBe("Partner's");
    expect(whoName('a', partner, me)).toBe("Robin's");
    expect(possessive('  ')).toBe("Partner's");
  });

  it('colours a member, and blends for ours', () => {
    expect(colorFor('a', me, partner)).toBe('teal');
    expect(colorFor('b', me, partner)).toBe('coral');
    expect(colorFor('both', me, partner)).toBe('color-mix(in oklab, teal 50%, coral 50%)');
    expect(colorFor('both', me, null)).toBe('teal');
    expect(colorFor('b', me, null)).toBe('teal');
  });

  it('never offers a value the caller cannot store', () => {
    expect(whoOptions(me, partner, true)).toEqual(['a', 'b', 'both']);
    expect(whoOptions(me, partner, false)).toEqual(['a', 'b']);
    expect(whoOptions(me, null, true)).toEqual(['a', 'both']);
    expect(whoOptions(me, null, false)).toEqual(['a']);
  });
});
