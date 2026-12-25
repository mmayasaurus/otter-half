// A tiny deterministic generator for content picks (toast variants, status lines, ripples). Not for gameplay.
/** 32-bit string hash (FNV-1a with a final avalanche). */
export function hashString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}
/** Seeded stream of numbers in [0, 1). The same seed gives the same stream on both phones. */
export function seeded(seed: string): () => number {
  let a = hashString(seed) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** One stable pick from a list for a seed. */
export function pickBy<T>(list: readonly T[], seed: string): T {
  return list[hashString(seed) % list.length];
}
/** A seeded shuffle (new array). */
export function shuffled<T>(list: readonly T[], seed: string): T[] {
  const out = [...list];
  const next = seeded(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
