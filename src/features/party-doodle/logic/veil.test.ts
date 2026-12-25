import { describe, expect, it } from 'vitest';
import { unveil, unveilAlts, veil, veilAlts } from './veil';

describe('veil', () => {
  it.each(['kite', "writer's block", 'café crème', 'déjà vu', '船', ''])('round-trips %j', (text) => {
    const v = veil(text, 'round-1');
    expect(unveil(v, 'round-1')).toBe(text);
    expect(v).toMatch(/^v1\.[A-Za-z0-9_-]*$/);
    if (text) expect(v).not.toContain(text);
  });
  it('depends on the key', () => {
    expect(veil('kite', 'a')).not.toBe(veil('kite', 'b'));
    expect(unveil(veil('kite', 'a'), 'b')).not.toBe('kite');
  });
  it('reads nothing from text that is not veiled', () => {
    expect(unveil('kite', 'a')).toBe('');
    expect(unveil('v1.***', 'a')).toBe('');
  });
  it('carries alternates', () => {
    expect(unveilAlts(veilAlts(['couch', 'settee'], 'k'), 'k')).toEqual(['couch', 'settee']);
    expect(unveilAlts(veilAlts([], 'k'), 'k')).toEqual([]);
  });
});
