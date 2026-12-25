/** FNV-1a, 32 bit, over UTF-16 code units. Same answer on every phone, so both partners agree on seeded picks. */
export function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  // one avalanche round so that near-identical inputs (…:41 / …:42) do not give near-identical outputs
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return h >>> 0;
}
