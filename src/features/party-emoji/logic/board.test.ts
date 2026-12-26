import { describe, expect, it } from 'vitest';
import { blanksLabel, boardOf } from './board';
import { toConfig } from './compose';
import type { GlyphState } from './types';

const state = (guesses: string[]): GlyphState => ({
  ...toConfig({ rid: 'r1', glyph: ['🤫', '➡️', '😱'], spares: ['🌊'], pick: { text: 'spilling the beans', tier: 3, cat: 'idioms', src: 'card' } }),
  guesses: guesses.map((t) => ({ t, at: 1 })), spares: [], outcome: null, points: 0,
});

describe('boardOf', () => {
  it('shows the shape and nothing else before a guess', () => {
    const b = boardOf(state([]));
    expect(b.blanks).toEqual([{ n: 8 }, { w: 'the' }, { n: 5 }]);
    expect(JSON.stringify(b)).not.toMatch(/beans|spilling/);
  });
  it('fills in found words only', () => {
    const b = boardOf(state(['cold beans']));
    expect(b.blanks[2]).toEqual({ n: 5, found: 'beans' });
    expect(b.warm).toEqual([['beans']]);
    expect(JSON.stringify(b)).not.toContain('spilling');
  });
  it('keeps the shape when the veil cannot be read', () => {
    const b = boardOf({ ...state(['beans']), veil: 'v1.%%%' });
    expect(b).toEqual({ blanks: [{ n: 8 }, { w: 'the' }, { n: 5 }], warm: [[]], readable: false });
  });
  it('reads as one sentence', () => {
    expect(blanksLabel(boardOf(state(['cold beans'])).blanks)).toBe('word 1, 8 letters; the; word 3, found: beans');
  });
});
