import { describe, expect, it } from 'vitest';
import { CARD_BACKS } from './index';
import { backId, backSvg } from './art/backs';
import { CARD_PALETTE, contrast } from './palette';

describe('card colours', () => {
  it('computes WCAG contrast', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21);
    expect(contrast('#777777', '#777777')).toBe(1);
  });
  it.each(['light', 'dark'] as const)('every suit colour reads on the %s face', (theme) => {
    const { face, edge: _edge, ...suits } = CARD_PALETTE[theme];
    for (const [name, colour] of Object.entries(suits)) expect(contrast(colour, face), name).toBeGreaterThanOrEqual(4.5);
  });
});

describe('card backs', () => {
  it('ships three, and falls back to the house deck', () => {
    expect(CARD_BACKS.map((b) => b.id)).toEqual(['kelp-weave', 'scallop', 'night-swell']);
    expect(['default', undefined, 'gone', 'scallop'].map(backId)).toEqual(['kelp-weave', 'kelp-weave', 'kelp-weave', 'scallop']);
    expect(new Set(CARD_BACKS.map((b) => backSvg(b.id))).size).toBe(3);
    for (const b of CARD_BACKS) expect(backSvg(b.id)).not.toMatch(/<pattern|id=|NaN|undefined/);
  });
});
