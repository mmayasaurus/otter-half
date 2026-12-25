/** FNV-1a, 32 bit, with a final stir so neighbouring inputs do not share their low bits. */
export function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x45d9f3b);
  h ^= h >>> 15;
  return h >>> 0;
}

export function pickBy<T>(items: readonly T[], seed: string): T {
  return items[hash32(seed) % items.length] as T;
}
