import { describe, expect, it } from 'vitest';
import {
  CODE_ALPHABET, cleanColor, cleanMember, cleanName, cleanOtter, formatCode, isAllowedOrigin, isDeviceToken,
  newDeviceToken, normalizeCode, randomCode, rateSubject, sha256Hex, sniffImage,
} from '../src/util';

const bytes = (...parts: Array<string | number[]>) =>
  Uint8Array.from(parts.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)));

describe('codes and tokens', () => {
  it('codes survive how people type them', () => {
    for (let i = 0; i < 50; i++) {
      const code = randomCode();
      expect([...code].every((c) => CODE_ALPHABET.includes(c))).toBe(true);
      expect(normalizeCode(` ${formatCode(code).toLowerCase()} `)).toBe(code);
    }
    for (const bad of ['', 'ABCD', 'ABCD-EFG0', 'ABCD-EFGHJ', 5, null, 'A'.repeat(500)]) expect(normalizeCode(bad)).toBeNull();
    for (const confusing of '01OILU') expect(CODE_ALPHABET).not.toContain(confusing);
  });
  it('tokens are recognisable and hashed', async () => {
    const token = newDeviceToken();
    expect(isDeviceToken(token)).toBe(true);
    expect(isDeviceToken(token + 'x')).toBe(false);
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});

describe('member input', () => {
  const otter = { fur: '#112233', belly: '#445566' };
  it('cleans names, colours and looks', () => {
    expect(cleanName('  Sam \n Lee ')).toBe('Sam Lee');
    expect(cleanName('   ')).toBeNull();
    expect(cleanName('x'.repeat(41))).toBeNull();
    expect(cleanColor('#ABCDEF')).toBe('#abcdef');
    expect(cleanColor('red')).toBeNull();
    expect(cleanOtter({ ...otter, hat: 'x' })).toEqual({ ...otter, hat: 'x' });
    expect(cleanOtter({ ...otter, hat: 'x'.repeat(3000) })).toBeNull();
    expect(cleanOtter({ fur: '#112233' })).toBeNull();
    expect(cleanMember({ name: 'A', color: '#112233', otter })).toEqual({ name: 'A', color: '#112233', otter });
    expect(cleanMember({ name: 'A', color: '#112233' })).toBeNull();
  });
});

it('sniffs images by magic bytes only', () => {
  expect(sniffImage(bytes([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
  expect(sniffImage(bytes([0x89], 'PNG', [13, 10, 26, 10]))).toBe('image/png');
  expect(sniffImage(bytes('RIFF', [0, 0, 0, 0], 'WEBP'))).toBe('image/webp');
  expect(sniffImage(bytes('GIF89a'))).toBe('image/gif');
  expect(sniffImage(bytes([0, 0, 0, 32], 'ftypavif'))).toBe('image/avif');
  for (const bad of ['<svg xmlns="http://www.w3.org/2000/svg"/>', '<!doctype html>', 'RIFFxxxxWAVE', '']) expect(sniffImage(bytes(bad))).toBeNull();
});

it('allows exactly our origins', () => {
  const list = 'https://otter-half.netlify.app';
  for (const ok of [list, 'https://deploy-preview-7--otter-half.netlify.app', 'https://main--otter-half.netlify.app']) {
    expect(isAllowedOrigin(ok, list, false)).toBe(true);
  }
  for (const bad of [
    'https://evil.example', 'https://otter-half.netlify.app.evil.example', 'http://otter-half.netlify.app', 'null', '',
    'https://a.b--otter-half.netlify.app', 'https://--otter-half.netlify.app', 'https://x--not-otter-half.netlify.app', 'http://localhost:5173',
  ]) expect(isAllowedOrigin(bad, list, false)).toBe(false);
  expect(isAllowedOrigin('http://localhost:5173', list, true)).toBe(true);
  expect(isAllowedOrigin('http://127.0.0.1:5173', list, true)).toBe(true);
  expect(isAllowedOrigin('http://localhost.evil.example', list, true)).toBe(false);
});

it('counts one IPv6 network as one address', () => {
  expect(rateSubject('203.0.113.9')).toBe('203.0.113.9');
  expect(rateSubject(undefined)).toBe('unknown');
  const one = rateSubject('2001:db8:0:7:aaaa:bbbb:cccc:dddd');
  expect(one).toBe('2001:db8:0:7::/64');
  for (const same of ['2001:db8:0:7::1', '2001:0DB8:0000:0007::', '2001:db8:0:7:0:0:0:2']) expect(rateSubject(same)).toBe(one);
  expect(rateSubject('2001:db8::8:0:0:0:1')).not.toBe(one);
  expect(rateSubject('::1')).toBe('0:0:0:0::/64');
  expect(rateSubject('::ffff:203.0.113.9')).toBe('::ffff:203.0.113.9');
});
