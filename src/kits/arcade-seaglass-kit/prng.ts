// The kit's own serialisable generator: one uint32 of state, integer mixing only (spec 4.9, "The refill
// stream"). Nothing in the engine reads the clock, Math.random or the platform RNG.
import type { BotRng } from './types';

/** A mutable view over one uint32 of generator state. `s` is what SgState.rng stores. */
export class Stream {
  s: number;
  constructor(state: number) { this.s = state >>> 0; }
  /** Next uint32. */
  u32(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  }
  /** Uniform integer in 0..n-1. Exact in doubles for n < 2^21. */
  int(n: number): number { return Math.floor((this.u32() * n) / 4294967296); }
}

/** Stable 32-bit hash of the parts (FNV-1a). Each part is hashed as its String() form plus a separator. */
export function sgSeed(...parts: Array<string | number>): number {
  let h = 0x811c9dc5;
  for (const part of parts) {
    const text = String(part);
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i);
      h = Math.imul(h ^ (code & 0xff), 0x01000193);
      if (code > 0xff) h = Math.imul(h ^ (code >>> 8), 0x01000193);
    }
    h = Math.imul(h ^ 0x1f, 0x01000193);
  }
  return h >>> 0;
}

/** The kit's generator as a float source, for the bot, tests and build scripts. */
export function sgRng(seed: number): BotRng {
  const stream = new Stream(sgSeed('rng', seed));
  return { next: () => stream.u32() / 4294967296 };
}
