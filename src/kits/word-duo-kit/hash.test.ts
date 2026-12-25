import { describe, expect, it } from 'vitest';
import { fnv1a32, fromBase64Url, jsonBytes, toBase64Url, xorshiftMask } from './hash';

describe('fnv1a32', () => {
  it('matches the published values', () => {
    expect(fnv1a32('')).toBe(2166136261);
    expect(fnv1a32('a')).toBe(3826002220);
  });
  it('hashes UTF-8 bytes, not UTF-16 units', () => {
    expect(fnv1a32('é')).not.toBe(fnv1a32('e'));
    expect(fnv1a32('🦦')).toBeGreaterThan(0);
  });
});

describe('byte codecs', () => {
  it('masking twice restores the input, for any seed including 0', () => {
    const bytes = Uint8Array.from({ length: 300 }, (_, i) => (i * 37) & 255);
    for (const seed of [0, 1, 0xffffffff, 123456789]) {
      const masked = xorshiftMask(bytes, seed);
      expect(masked).not.toEqual(bytes);
      expect(xorshiftMask(masked, seed)).toEqual(bytes);
    }
  });
  it('base64url round-trips every length without padding or unsafe characters', () => {
    for (let n = 0; n < 40; n++) {
      const bytes = Uint8Array.from({ length: n }, (_, i) => 255 - i * 5);
      const text = toBase64Url(bytes);
      expect(text).toMatch(/^[A-Za-z0-9_-]*$/);
      expect(fromBase64Url(text)).toEqual(bytes);
    }
  });
  it('rejects text that is not base64url', () => {
    expect(fromBase64Url('a+b/')).toBeNull();
    expect(fromBase64Url('a')).toBeNull();
  });
  it('measures stored size in bytes', () => {
    expect(jsonBytes({ a: 'é' })).toBe(10);
    expect(jsonBytes(undefined)).toBe(0);
  });
});
