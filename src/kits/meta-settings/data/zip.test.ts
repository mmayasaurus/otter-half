import { describe, expect, it } from 'vitest';
import { ZipWriter, crc32, dosTime } from './zip';

const bytes = (s: string) => new TextEncoder().encode(s);
const hex = async (b: Blob) => Buffer.from(await b.arrayBuffer()).toString('hex');

/** The same two files written by Python's zipfile (ZIP_STORED, create_system 0, external_attr 0x20). */
const FIXTURE =
  '504b03041400000000004470a35cafac1b56070000000700000009000000726166742e6a736f6e7b2261223a317d' +
  '504b03041400000800004470a35caca24bbe05000000050000000e00000070686f746f732fc3a92e77656270000102faff' +
  '504b010214001400000000004470a35cafac1b560700000007000000090000000000000000002000000000000000726166742e6a736f6e' +
  '504b010214001400000800004470a35caca24bbe05000000050000000e000000000000000000200000002e00000070686f746f732fc3a92e77656270' +
  '504b05060000000002000200730000005f0000000000';

describe('zip', () => {
  it('matches known CRC-32 vectors', () => {
    expect(crc32(bytes(''))).toBe(0);
    expect(crc32(bytes('123456789'))).toBe(0xcbf43926);
    expect(crc32(bytes('The quick brown fox jumps over the lazy dog'))).toBe(0x414fa339);
    expect(crc32(new Uint8Array(32))).toBe(0x190a55ad);
  });

  it('writes a two-file archive byte for byte like a reference tool', async () => {
    const zip = new ZipWriter(new Date(2026, 4, 3, 14, 2, 8));
    zip.add('raft.json', bytes('{"a":1}'));
    zip.add('photos/é.webp', new Uint8Array([0, 1, 2, 250, 255]));
    const file = zip.finish();
    expect(file.type).toBe('application/zip');
    expect(await hex(file)).toBe(FIXTURE);
    expect(zip.size).toBe(0x5f);
  });

  it('writes a valid empty archive and clamps dates to what the format can hold', async () => {
    expect(await hex(new ZipWriter(new Date(2026, 0, 1)).finish())).toBe('504b0506' + '00'.repeat(18));
    expect(dosTime(new Date(1970, 0, 1)).date).toBe((1 << 5) | 1);
  });
});
