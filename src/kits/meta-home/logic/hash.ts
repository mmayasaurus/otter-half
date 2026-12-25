// FNV-1a, 32 bit. Used for stable daily rotation and stable line variety; never Math.random.
export function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** A stable choice from a non-empty list for a seed. */
export function pickStable<T>(variants: readonly T[], seed: string): T {
  if (variants.length === 0) throw new Error('pickStable needs at least one variant');
  return variants[hash32(seed) % variants.length];
}
