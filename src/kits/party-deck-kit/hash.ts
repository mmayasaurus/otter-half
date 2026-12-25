/** Frozen 32-bit string hash. Changing it reshuffles every couple's decks: never touch it. */
export function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}

/** Which seen document a card id lives in. */
export function bucketOf(cardId: string, buckets: number): number {
  const b = Math.max(1, Math.floor(buckets) || 1);
  return hash32(cardId) % b;
}
