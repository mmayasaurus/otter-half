import { describe, expect, it } from 'vitest';
import { checkWord, echoKey, matchSeed, nearSpelling } from './echo';

describe('echoKey', () => {
  it.each([
    ['Waves', 'wave'], ['wave', 'wave'], ['beaches', 'beach'], ['berries', 'berry'], ['glass', 'glass'], ['bus', 'bus'], ['The sea', 'sea'],
    ['cafés', 'cafe'], ['ice cream', 'icecream'], ['ice-cream', 'icecream'], ['icecream', 'icecream'], ['boxes', 'box'], ['glasses', 'glass'],
    ['tennis', 'tennis'], ['octopus', 'octopus'], ['pies', 'pie'], ['  Rain ', 'rain'],
  ])('%s → %s', (raw, key) => { expect(echoKey(raw)).toBe(key); });
  it('falls back to the text itself for emoji and other scripts', () => {
    expect(echoKey(' 🌊 ')).toBe('🌊');
    expect(echoKey('МОРЕ')).toBe('море');
    expect(echoKey('🌊')).not.toBe(echoKey('🔥'));
  });
});

describe('nearSpelling', () => {
  it('forgives one typo in a longer word', () => {
    expect(nearSpelling('ballon', 'balloon')).toBe(true);
    expect(nearSpelling('umberela', 'umbrella')).toBe(false); // two apart
    expect(nearSpelling('umbrlela', 'umbrella')).toBe(true); // neighbours swapped
    expect(nearSpelling('winter', 'winner')).toBe(true);
  });
  it('never joins short words, other first letters or equal keys', () => {
    expect(nearSpelling('storm', 'stork')).toBe(false);
    expect(nearSpelling('winter', 'hinter')).toBe(false);
    expect(nearSpelling('winter', 'winter')).toBe(false);
    expect(nearSpelling('thunder', 'thunderous')).toBe(false);
  });
});

describe('checkWord', () => {
  it('accepts words and empty fields', () => {
    expect(checkWord('salt', 'sea', ['wind', ''])).toBeUndefined();
    expect(checkWord('  ', 'sea', ['', ''])).toBeUndefined();
    expect(checkWord('a day out', 'sea', [])).toBeUndefined();
  });
  it('names the problem', () => {
    expect(checkWord('x'.repeat(25), 'sea', [])).toBe('tooLong');
    expect(checkWord('a day out there', 'sea', [])).toBe('tooLong');
    expect(checkWord('The Seas', 'sea', [])).toBe('seed');
    expect(checkWord('Waves', 'sea', ['wave'])).toBe('repeat');
  });
});

describe('matchSeed', () => {
  it('pairs equal words in typed order, each once', () => {
    expect(matchSeed(['Waves', 'salt', 'wind'], ['gulls', 'wave', 'the wind'])).toEqual([[0, 1, false], [2, 2, false]]);
    expect(matchSeed(['sand'], ['Sand', 'sands'])).toEqual([[0, 0, false]]);
    expect(matchSeed([], ['sand'])).toEqual([]);
  });
  it('prefers an exact echo to a near one', () => {
    expect(matchSeed(['ballon', 'balloon'], ['balloon', 'string'])).toEqual([[1, 0, false]]);
    expect(matchSeed(['ballon', 'string'], ['string', 'balloon'])).toEqual([[1, 0, false], [0, 1, true]]);
  });
});
