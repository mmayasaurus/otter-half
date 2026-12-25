import { describe, expect, it } from 'vitest';
import { emojiOnly, emojiSize } from './emoji';

describe('emojiOnly', () => {
  it('counts plain emoji and ignores whitespace', () => {
    expect(emojiOnly('🦦')).toBe(1);
    expect(emojiOnly('🦦🦦🦦')).toBe(3);
    expect(emojiOnly(' 🦦 \n 🌊 ')).toBe(2);
  });
  it('returns 0 for mixed or empty text', () => {
    expect(emojiOnly('ok 🦦')).toBe(0);
    expect(emojiOnly('🦦!')).toBe(0);
    expect(emojiOnly('')).toBe(0);
    expect(emojiOnly('   ')).toBe(0);
    expect(emojiOnly(null)).toBe(0);
    expect(emojiOnly('123')).toBe(0);
    expect(emojiOnly('#')).toBe(0);
  });
  it('treats ZWJ families and skin tones as one emoji', () => {
    expect(emojiOnly('👨‍👩‍👧‍👦')).toBe(1);
    expect(emojiOnly('👍🏽')).toBe(1);
    expect(emojiOnly('🧑🏾‍🤝‍🧑🏻👋🏿')).toBe(2);
    expect(emojiOnly('❤️')).toBe(1);
    expect(emojiOnly('🏳️‍🌈')).toBe(1);
  });
  it('counts flags and keycaps', () => {
    expect(emojiOnly('🇵🇹')).toBe(1);
    expect(emojiOnly('🇵🇹🇳🇿')).toBe(2);
    expect(emojiOnly('1️⃣')).toBe(1);
    expect(emojiOnly('#️⃣*️⃣')).toBe(2);
  });
  it('maps counts to sizes', () => {
    expect(emojiSize(1)).toBe(48);
    expect(emojiSize(2)).toBe(40);
    expect(emojiSize(3)).toBe(40);
    expect(emojiSize(4)).toBe(30);
    expect(emojiSize(6)).toBe(30);
    expect(emojiSize(7)).toBe(0);
    expect(emojiSize(0)).toBe(0);
  });
});
