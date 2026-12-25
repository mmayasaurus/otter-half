import { describe, expect, it } from 'vitest';
import { keyBox, keyboardHeight, LAYOUTS, nearestKey } from './keyboard';
import type { KeyboardLayout } from './types';

const rows = (layout: KeyboardLayout) => {
  const out: string[][] = [];
  for (const key of LAYOUTS[layout].keys) (out[key.row] ??= []).push(key.id);
  return out;
};

describe('layouts', () => {
  it('has every letter once plus enter and backspace', () => {
    for (const layout of ['qwerty', 'abc'] as const) {
      const ids = LAYOUTS[layout].keys.map((k) => k.id);
      expect([...ids].filter((id) => id.length === 1).sort().join('')).toBe('abcdefghijklmnopqrstuvwxyz');
      expect(ids).toContain('enter');
      expect(ids).toContain('backspace');
      expect(ids).toHaveLength(28);
    }
    expect(rows('qwerty').map((r) => r.length)).toEqual([10, 9, 9]);
    expect(rows('abc').map((r) => r.length)).toEqual([7, 7, 7, 7]);
  });
  it('fits 360 px with tall enough keys; abc keys are at least 44 px both ways', () => {
    for (const layout of ['qwerty', 'abc'] as const) {
      for (const key of LAYOUTS[layout].keys) {
        const box = keyBox(layout, 360, key);
        expect(box.left).toBeGreaterThanOrEqual(6);
        expect(box.left + box.width).toBeLessThanOrEqual(354.001);
        expect(box.height).toBeGreaterThanOrEqual(44);
        if (layout === 'abc') expect(box.width).toBeGreaterThanOrEqual(44);
      }
    }
    expect(keyboardHeight('qwerty')).toBe(180);
    expect(keyboardHeight('abc')).toBe(230);
  });
});

describe('nearestKey', () => {
  it('finds each key at its own centre at several widths', () => {
    for (const layout of ['qwerty', 'abc'] as const) {
      for (const width of [320, 360, 430]) {
        for (const key of LAYOUTS[layout].keys) {
          const b = keyBox(layout, width, key);
          expect(nearestKey(layout, width, b.left + b.width / 2, b.top + b.height / 2).id).toBe(key.id);
          // The visible edges belong to the key too, wide ones included.
          expect(nearestKey(layout, width, b.left + 0.5, b.top + 1).id).toBe(key.id);
          expect(nearestKey(layout, width, b.left + b.width - 0.5, b.top + b.height - 1).id).toBe(key.id);
        }
      }
    }
  });
  it('gives gaps to the closer key and the margins to the edge keys', () => {
    const q = keyBox('qwerty', 360, LAYOUTS.qwerty.keys[0]);
    const right = q.left + q.width;
    expect(nearestKey('qwerty', 360, right + 1, 30).id).toBe('q');
    expect(nearestKey('qwerty', 360, right + 3, 30).id).toBe('w');
    // The half-key margins beside the middle row.
    expect(nearestKey('qwerty', 360, 2, 85).id).toBe('a');
    expect(nearestKey('qwerty', 360, 358, 85).id).toBe('l');
  });
  it('splits the space between rows and clamps outside the box', () => {
    // Row one ends at 58, row two starts at 64.
    expect(nearestKey('qwerty', 360, 180, 60).row).toBe(0);
    expect(nearestKey('qwerty', 360, 180, 62).row).toBe(1);
    expect(nearestKey('qwerty', 360, 0, -20).id).toBe('q');
    expect(nearestKey('qwerty', 360, 400, 400).id).toBe('backspace');
    expect(nearestKey('abc', 360, 400, 400).id).toBe('enter');
  });
});
