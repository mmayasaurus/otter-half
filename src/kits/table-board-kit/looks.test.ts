import { describe, expect, it } from 'vitest';
import { BOARD_THEMES, PEBBLE_EDGE, PEBBLE_TINTS, PIECE_STYLES, boardTheme, contrast, pieceStyle } from './looks';

it('has three of each, with ids the comfort settings use', () => {
  expect(BOARD_THEMES.map((t) => t.id)).toEqual(['driftwood', 'tidechart', 'nightwater']);
  expect(PIECE_STYLES.map((t) => t.id)).toEqual(['seaglass', 'pebble', 'shellwork']);
});

it('falls back to the house look for an id it does not know', () => {
  expect(boardTheme('gone').id).toBe('driftwood');
  expect(pieceStyle(undefined as unknown as string).id).toBe('seaglass');
});

it('measures contrast', () => {
  expect(contrast(BOARD_THEMES[0]?.ground ?? '', BOARD_THEMES[0]?.ground ?? '')).toBeCloseTo(1);
  expect(contrast('#FFFFFF', '#000000')).toBeCloseTo(21);
});

describe.each(BOARD_THEMES.map((t) => [t.id, t] as const))('%s', (_, t) => {
  it('lines and marks stand out from both squares', () => {
    for (const ink of [t.line, t.mark, t.alert]) for (const under of [t.ground, t.alt]) expect(contrast(ink, under)).toBeGreaterThanOrEqual(3);
    expect(contrast(t.wellMark, t.well)).toBeGreaterThanOrEqual(4);
  });
  it.each(PIECE_STYLES.map((s) => [s.id, s] as const))('%s pieces stand out on every surface', (__, s) => {
    for (const ink of [s.dark, s.light]) for (const under of [t.ground, t.alt, t.well]) {
      expect(Math.max(contrast(ink.body, under), contrast(ink.edge, under))).toBeGreaterThanOrEqual(3);
    }
  });
});

it.each(PIECE_STYLES.map((s) => [s.id, s] as const))('%s: patterns are readable and the tones differ in lightness', (_, s) => {
  for (const ink of [s.dark, s.light]) expect(contrast(ink.edge, ink.body)).toBeGreaterThanOrEqual(5.8);
  expect(contrast(s.dark.body, s.light.body)).toBeGreaterThanOrEqual(4.5);
});

it('pebbles have a visible outline', () => {
  for (const tint of PEBBLE_TINTS) expect(contrast(tint, PEBBLE_EDGE)).toBeGreaterThanOrEqual(3);
});
