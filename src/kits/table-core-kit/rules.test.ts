import { describe, expect, it } from 'vitest';
import { applyPreset, defaultRules, matchPreset, normalizeRules, ruleChips } from './rules';
import type { RulePreset, RuleSpec } from './types';

interface O {
  fly: boolean;
  size: number;
  mode: string;
}
const specs: RuleSpec<O>[] = [
  { key: 'fly', kind: 'toggle', label: 'Flying', help: '', default: true },
  { key: 'size', kind: 'choice', label: 'Board', help: '', default: 8, options: [{ value: 6, label: 'Small' }, { value: 8, label: 'Classic' }] },
  { key: 'mode', kind: 'choice', label: 'Goal', help: '', default: 'most', options: [{ value: 'most', label: 'Most' }, { value: 'least', label: 'Fewest' }] },
];
const presets: RulePreset<O>[] = [
  { id: 'classic', title: 'Classic', blurb: '', kind: 'classic', rules: {} },
  { id: 'quick', title: 'Small', blurb: '', kind: 'quick', rules: { size: 6 } },
];

describe('Our Rules', () => {
  it('starts from the defaults', () => expect(defaultRules(specs)).toEqual({ fly: true, size: 8, mode: 'most' }));
  it('drops unknown keys and repairs bad values', () => {
    expect(normalizeRules(specs, { fly: 'yes', size: 7, mode: 'least', extra: 1 })).toEqual({ fly: true, size: 8, mode: 'least' });
    for (const raw of [null, undefined, 3, 'x']) expect(normalizeRules(specs, raw)).toEqual(defaultRules(specs));
  });
  it('applies and recognises presets', () => {
    expect(applyPreset(specs, presets[1]!)).toEqual({ fly: true, size: 6, mode: 'most' });
    expect(matchPreset(specs, presets, { fly: true, size: 6, mode: 'most' })).toBe('quick');
    expect(matchPreset(specs, presets, defaultRules(specs))).toBe('classic');
    expect(matchPreset(specs, presets, { fly: false, size: 6, mode: 'most' })).toBeUndefined();
  });
  it('lists only the choices that differ', () => {
    expect(ruleChips(specs, defaultRules(specs))).toEqual([]);
    expect(ruleChips(specs, { mode: 'least', fly: false, size: 6 })).toEqual(['Flying', 'Board: Small', 'Goal: Fewest']);
  });
});
