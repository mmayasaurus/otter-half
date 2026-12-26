import { describe, expect, it } from 'vitest';
import { SHELF_TITLE_MAX } from '../config';
import { clip, len } from './text';
import { isNewTitle, titleId, titleText } from './titles';

describe('titles', () => {
  it('uses the card\'s own title, or makes one', () => {
    expect(titleText({ text: 'bow to a magpie just in case' })).toBe('Most likely to bow to a magpie just in case');
    expect(titleText({ text: 'win a staring contest with a cat', title: 'Undefeated by Cats' })).toBe('Undefeated by Cats');
  });
  it('has one id per card and holder', () => {
    expect(titleId('wch-0001', 'ada')).toBe('wch-0001.ada');
    expect(titleId('wch-0001', 'both')).toBe('wch-0001.both');
    expect(titleId('btl_01hxyz', 'bo')).toBe('btl_01hxyz.bo');
    expect(titleId(`btl_${'x'.repeat(26)}`, 'm'.repeat(40)).length).toBeLessThanOrEqual(80);
  });
  it('knows new from held', () => {
    expect(isNewTitle(undefined, 's1')).toBe(true);
    expect(isNewTitle({}, 's1')).toBe(true);
    expect(isNewTitle({ firstSessionId: 's1' }, 's1')).toBe(true);
    expect(isNewTitle({ firstSessionId: 's0' }, 's1')).toBe(false);
  });
  it('clips the longest bottle to a title the shelf takes', () => {
    const t = clip(titleText({ text: 'é'.repeat(100) }), SHELF_TITLE_MAX);
    expect(len(t)).toBe(60);
    expect(t.endsWith('…')).toBe(true);
  });
});
