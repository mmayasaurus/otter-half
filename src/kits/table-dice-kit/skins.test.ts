/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DICE_SKINS, GLOW_TOKEN, KEPT_OPACITY, contrast, diceSkin } from './skins';

// Read from disk: the test runner leaves imported style sheets empty.
const css = readFileSync(fileURLToPath(new URL('../../core/ui/theme.css', import.meta.url)), 'utf8');
/** The first `--oh-<name>` is the light theme's, the second the dark one's. */
const token = (name: string, theme: 0 | 1): string => [...css.matchAll(new RegExp(`--oh-${name}: (#[0-9a-f]{6});`, 'g'))][theme]![1]!;
const themes = [['light', 0], ['dark', 1]] as const;

/** `top` at `alpha` over `under`, as #RRGGBB. */
const over = (top: string, under: string, alpha: number): string =>
  `#${[1, 3, 5].map((i) => {
    const [t, u] = [top, under].map((c) => parseInt(c.slice(i, i + 2), 16)) as [number, number];
    return Math.round(t * alpha + u * (1 - alpha)).toString(16).padStart(2, '0');
  }).join('')}`;

describe('dice skins', () => {
  it('has three, pebble first', () => {
    expect(DICE_SKINS.map((s) => s.id)).toEqual(['pebble', 'shell', 'seaglass']);
  });

  it('measures contrast the WCAG way', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#767676', '#ffffff')).toBeCloseTo(4.54, 2);
  });

  it.each(DICE_SKINS.map((s) => [s.id, s] as const))('%s pips are readable on its body and its shade', (_, s) => {
    expect(contrast(s.pip, s.body)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(s.pip, s.shade)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(themes)('kept dice stay readable in the %s theme', (_, theme) => {
    for (const s of DICE_SKINS) {
      for (const page of ['bg', 'surface', 'surface-2'].map((n) => token(n, theme))) {
        for (const body of [s.body, s.shade]) {
          expect(contrast(over(s.pip, page, KEPT_OPACITY), over(body, page, KEPT_OPACITY)), `${s.id} on ${page}`).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });

  it.each(themes)('the glow can be seen in the %s theme', (_, theme) => {
    for (const page of ['bg', 'surface', 'surface-2']) {
      expect(contrast(token(GLOW_TOKEN, theme), token(page, theme)), page).toBeGreaterThanOrEqual(3);
    }
  });

  it('falls back to pebble', () => {
    expect(diceSkin('nonsense').id).toBe('pebble');
    expect(diceSkin('default').id).toBe('pebble');
    expect(diceSkin(undefined).id).toBe('pebble');
    expect(diceSkin('seaglass').name).toBe('Sea glass');
  });
});
