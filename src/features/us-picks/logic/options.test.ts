import { describe, expect, it } from 'vitest';
import { addTitles, cleanTitle, defaultMode, defaultTool, fits, need, MODE_RANGE, norm, numberOptions, splitTitles, titleKey, toolFits } from './options';

describe('titles', () => {
  it('trims, collapses and cuts between whole characters', () => {
    expect(cleanTitle('  big \n  curry ')).toBe('big curry');
    expect(cleanTitle('x'.repeat(80))).toHaveLength(60);
    expect(cleanTitle(`${'x'.repeat(59)}👩‍🍳`)).toBe('x'.repeat(59));
  });
  it('ignores case, accents, punctuation and spacing when comparing', () => {
    expect(norm('Crème  Brûlée!')).toBe('creme brulee');
    expect(norm("Mum's soup")).toBe(norm('MUMS SOUP'));
  });
  it('compares emoji-only titles by their raw text', () => {
    expect(norm('🍕')).toBe('');
    expect(titleKey('🍕')).not.toBe(titleKey('🍣'));
    expect(numberOptions([{ title: '🍕' }, { title: '🍣' }, { title: '🍕' }]).order).toEqual(['o01', 'o02']);
  });
  it('splits on commas and new lines and drops repeats', () => {
    expect(splitTitles('tacos, soup\ntoast,, Tacos ')).toEqual(['tacos', 'soup', 'toast']);
    expect(addTitles([{ title: 'Soup' }], 'soup, tacos')).toEqual({ added: ['tacos'], repeats: 1 });
  });
  it('numbers at most sixteen, in chip order', () => {
    const { options, order } = numberOptions(Array.from({ length: 20 }, (_, i) => ({ title: `Thing ${i}` })));
    expect(order).toHaveLength(16);
    expect(order[15]).toBe('o16');
    expect(options.o01?.title).toBe('Thing 0');
  });
});

describe('what fits how many', () => {
  const at = [1, 2, 3, 5, 6, 8, 12, 13, 16, 17];
  it('knows every boundary', () => {
    const list = (f: (n: number) => boolean): number[] => at.filter(f);
    expect(list((n) => fits('swipe', n, true))).toEqual([3, 5, 6, 8, 12, 13, 16]);
    expect(list((n) => fits('strike', n, true))).toEqual([3, 5]);
    expect(list((n) => fits('tide', n, true))).toEqual([2, 3, 5, 6, 8, 12]);
    expect(list((n) => toolFits('coin', n))).toEqual([2]);
    expect(list((n) => toolFits('clams', n))).toEqual([3, 5]);
    expect(list((n) => toolFits('wheel', n))).toEqual([2, 3, 5, 6, 8, 12]);
  });
  it('needs a partner for everything but the tide', () => {
    expect(fits('swipe', 5, false)).toBe(false);
    expect(fits('strike', 4, false)).toBe(false);
    expect(fits('tide', 5, false)).toBe(true);
    expect(fits('strike', 0, true, true)).toBe(true);
  });
  it('picks a default from the wish, the count and the pairing', () => {
    expect(defaultMode(4, 'strike', true)).toBe('strike');
    expect(defaultMode(8, 'strike', true)).toBe('swipe');
    expect(defaultMode(2, 'swipe', true)).toBe('tide');
    expect(defaultMode(13, 'tide', true)).toBe('swipe');
    expect(defaultMode(8, 'swipe', false)).toBe('tide');
    expect([2, 3, 5, 6, 12].map(defaultTool)).toEqual(['coin', 'clams', 'clams', 'wheel', 'wheel']);
  });
  it('says what is missing and how to fix it', () => {
    expect(need(MODE_RANGE.strike, 8)).toEqual({ line: 'Needs 3 to 5. You have 8.', trimTo: 5 });
    expect(need(MODE_RANGE.strike, 2)).toEqual({ line: 'Needs 3 to 5. You have 2.' });
    expect(need(MODE_RANGE.strike, 4)).toBeNull();
  });
});
