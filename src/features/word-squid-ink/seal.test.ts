import { describe, expect, it } from 'vitest';
import { forgeRng } from '@/kits/word-puzzle-kit';
import { cipherEase, forecast, tideForecast } from './forecast';
import { buildCipher, buildTide, capsOf, headStart, rebuildCipher, rebuildTide, withCaps } from './seal';
import { solution } from './cipher';
import { tidyText } from './rules';

const normal = (text: string) => text.toLowerCase().replace(/[^a-z]/g, '');

describe('Tideline round trip', () => {
  it.each(['You were right about the shelf.', 'Meet me at the cove, 7pm!', 'NASA called. They want YOUR socks 🧦', "It's a don't-know, isn't it?"])('%s', (text) => {
    const { pub, secret } = buildTide(text, 1, 'salt');
    expect(rebuildTide(pub)).toBe(text);
    expect(pub.accents).toBeUndefined();
    expect(secret).toEqual({ text });
    expect(JSON.stringify(pub).toLowerCase()).not.toContain('shelf');
  });
  it('drops accents, says so, and keeps capitals', () => {
    const { pub } = buildTide('Émile loves the café', 0, 'salt');
    expect(pub.accents).toBe(true);
    expect(rebuildTide(pub)).toBe('Emile loves the cafe');
  });
  it('gives up on capitals when the letters do not line up', () => {
    // the Kelvin sign folds to a plain k only when it is lowercased
    expect(capsOf('A warm \u212Aettle')).toEqual([0, 5]);
    expect(withCaps('abc', [])).toBe('abc');
  });
  it('always leaves three letters hidden', () => {
    expect(headStart('You were right about the shelf.', 2)).toEqual(['e', 'h']);
    expect(headStart('aaabbbccdd', 3)).toEqual(['a']);
    expect(headStart('aaaaaaaa', 3)).toEqual([]);
  });
});

describe('Cipher round trip', () => {
  const text = 'The kettle is on and the good blanket is warm. Come home whenever you like.';
  it('rebuilds the note from the right guess, and shares neither key nor text', () => {
    const { pub, secret } = buildCipher(text, 2, forgeRng(7));
    expect(rebuildCipher(pub, solution(pub.puzzle.cipherText, secret.key!))).toBe(text);
    expect(Object.keys(pub.puzzle.starters)).toHaveLength(2);
    expect(JSON.stringify(pub)).not.toContain(secret.key);
    expect(JSON.stringify(pub)).not.toContain('kettle');
  });
  it('gives as many starters as asked, within the range', () => {
    expect(Object.keys(buildCipher(text, 4, forgeRng(7)).pub.puzzle.starters)).toHaveLength(4);
    expect(Object.keys(buildCipher(text, 9, forgeRng(7)).pub.puzzle.starters)).toHaveLength(4);
    expect(Object.keys(buildCipher(text, 0, forgeRng(7)).pub.puzzle.starters)).toHaveLength(2);
  });
  it('flags accents', () => {
    expect(buildCipher('Un café très chaud pour nous deux ce soir', 3, forgeRng(1)).pub.accents).toBe(true);
  });
});

// Golden values: spec 4.6.
describe('the forecast', () => {
  it.each([
    ['Good luck today', [6, 6, 6, 6], 5, 5.33],
    ['Fuzzy pyjamas', [11, 11, 11, 10], 5, 5.3],
    ['Meet me at the cove, 7pm!', [7, 7, 0, 0], 5, 6.63],
    ['You were right about the shelf.', [2, 2, 2, 2], 4, 5.22],
    ['The kettle is on and the good blanket is warm. Come home whenever you like.', [0, 0, 0, 0], 2, 5.57],
    ['Our raft, our rules: whoever finds the last sock does not have to fold the laundry this week.', [0, 0, 0, 0], 0, 3.63],
  ] as const)('%s', (text, marks, starters, ease) => {
    expect([0, 1, 2, 3].map((n) => tideForecast(normal(text), headStart(text, n)))).toEqual(marks);
    const { pub } = buildCipher(text, 0, forgeRng(3));
    expect(Object.keys(pub.puzzle.starters)).toHaveLength(starters);
    expect(cipherEase(text, starters)).toBeCloseTo(ease, 1);
  });
  it('names every level', () => {
    expect(forecast('Good luck today', 'tide', 0)).toBe('choppy');
    expect(forecast('Fuzzy pyjamas', 'tide', 0)).toBe('fancied');
    expect(forecast('You were right about the shelf.', 'tide', 0)).toBe('fair');
    expect(forecast('Meet me at the cove, 7pm!', 'tide', 2)).toBe('gentle');
    expect(forecast('Meet me at the cove, 7pm!', 'cipher', 5)).toBe('gentle');
    expect(forecast('Good luck today', 'cipher', 5)).toBe('fair');
    expect(forecast(tidyText('Our raft, our rules: whoever finds the last sock does not have to fold the laundry this week.'), 'cipher', 0)).toBe('knotty');
  });
});
