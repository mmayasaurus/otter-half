const utf8 = new TextEncoder();

/**
 * Unsigned 32-bit FNV-1a over the UTF-8 bytes of the parts joined with '|'. The same on every phone.
 * A seed mixer, not a security primitive.
 */
export function hashSeed(...parts: string[]): number {
  let h = 0x811c9dc5;
  for (const byte of utf8.encode(parts.join('|'))) {
    h ^= byte;
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
