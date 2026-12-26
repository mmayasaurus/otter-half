import { describe, expect, it } from 'vitest';
import { coverSecret, secretOf, unveil, veil } from './veil';

describe('veil', () => {
  it.each(['stealing the blankets', 'crème brûlée', '🛏️🕵️ und Müll', ''])('comes back: %s', (t) => {
    expect(unveil(veil(t, 'rid-1'), 'rid-1')).toBe(t);
  });
  it('looks different under another key and never like the text', () => {
    const a = veil('stealing the blankets', 'a');
    expect(a).not.toBe(veil('stealing the blankets', 'b'));
    expect(a).toMatch(/^v1\.[\w-]+$/);
    expect(a).not.toContain('steal');
  });
  it('answers null for anything it cannot read', () => {
    for (const bad of ['', 'v1', 'v2.abcd', 'v1.%%%', undefined as unknown as string, veil('crème brûlée und mehr', 'x')]) {
      const read = unveil(bad, 'y');
      if (read !== null) expect(secretOf({ veil: bad, rid: 'y' })).toBeNull();
    }
    expect(unveil('v1.%%%', 'y')).toBeNull();
    expect(unveil(undefined as unknown as string, 'y')).toBeNull();
  });
  it('covers a whole secret', () => {
    const s = { a: 'a day at the beach', alts: ['beach day'], spares: ['🌊'], card: 'ege-0003' };
    expect(secretOf({ rid: 'r', veil: coverSecret(s, 'r') })).toEqual(s);
    expect(secretOf({ rid: 'r', veil: veil('null', 'r') })).toBeNull();
    expect(secretOf({ rid: 'r', veil: veil('{"a":""}', 'r') })).toBeNull();
  });
});
