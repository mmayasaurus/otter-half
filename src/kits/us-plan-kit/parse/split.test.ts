import { describe, expect, it } from 'vitest';
import { countQuickAdd, splitQuickAdd } from './split';

describe('splitQuickAdd', () => {
  const rows: [string, string[]][] = [
    ['milk, eggs; bread', ['milk', 'eggs', 'bread']],
    ['- milk\n- [ ] eggs\n• bread\n1. jam\n2) tea', ['milk', 'eggs', 'bread', 'jam', 'tea']],
    ['1,5 kg flour, sugar', ['1,5 kg flour', 'sugar']],
    ['lemons (unwaxed, big), limes', ['lemons (unwaxed, big)', 'limes']],
    ['bins every mon, wed & fri', ['bins every mon, wed & fri']],
    ['milk (2%, big, eggs', ['milk (2%', 'big', 'eggs']],
    ['eggs :( , milk', ['eggs :(', 'milk']],
    ['eggs :), milk', ['eggs :)', 'milk']],
    ['eggs :( , lemons (unwaxed, big), milk', ['eggs :(', 'lemons (unwaxed, big)', 'milk']],
    ['cake (a, (b, c), d), tea', ['cake (a, (b, c), d)', 'tea']],
    ['mac and cheese', ['mac and cheese']],
    ['2 lemons', ['2 lemons']],
    ['1. jam\r\n[x] tea\r[X] rice\n☐ oats\n☑ figs\n– dates\n* nuts', ['jam', 'tea', 'rice', 'oats', 'figs', 'dates', 'nuts']],
    ['milk\teggs', ['milk', 'eggs']],
    ['   ', []],
    [',,;', []],
  ];
  it.each(rows)('%j', (input, want) => expect(splitQuickAdd(input)).toEqual(want));

  it('leaves commas alone when asked', () => {
    expect(splitQuickAdd('Dinner, then movie', { commas: false })).toEqual(['Dinner, then movie']);
    expect(splitQuickAdd('a, b\nc', { commas: false })).toEqual(['a, b', 'c']);
  });

  it('stops at 100 pieces but counts them all', () => {
    const block = Array.from({ length: 130 }, (_, i) => `thing ${i}`).join('\n');
    expect(splitQuickAdd(block)).toHaveLength(100);
    expect(splitQuickAdd(block)[99]).toBe('thing 99');
    expect(countQuickAdd(block)).toBe(130);
  });
});
