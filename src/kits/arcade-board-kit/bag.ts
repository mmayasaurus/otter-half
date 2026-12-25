// The fair bag ("lumber pile"): draw without replacement, refill, visible. A bag deals CYCLES — every entry
// of `items` exactly once per cycle, in a shuffled order — without end. The shuffle below is exact so both
// phones agree; it is a wire contract (bag.test.ts pins it) and must never change in place:
//
//   positions = [0 .. n-1]; for i = n-1 down to 1: j = min(i, floor(rng.next() * (i + 1))); swap(i, j)
//
// Each cycle consumes exactly n - 1 values from the rng, cycles are generated strictly in order and only
// when needed, so peeking never changes what will be drawn.

/** Anything with a seeded `next()` returning a float in [0, 1). The platform `rng(seed)` object fits. */
export interface RngLike {
  next(): number;
}

export interface FairBag<T> {
  /** Draw the next item. Never runs out: a new cycle is shuffled when the current one is used up. */
  next(): T;
  /** The next `count` items in draw order without drawing them. May look past the current cycle. */
  peek(count: number): T[];
  /** What is still in the current cycle, in the ORIGINAL `items` order (it reveals contents, not order). */
  remaining(): T[];
  /** Total items drawn so far (including skipped ones). */
  readonly drawn: number;
  /** items.length. */
  readonly cycleSize: number;
}

/**
 * Draw without replacement, refill, visible. `skip` fast-forwards a fresh bag by that many draws —
 * `makeBag(items, rng(seed).fork('pieces'), { skip: drawn })` restores a bag on another phone.
 * The rng must be a fresh stream created for this bag alone; the bag owns it from then on.
 */
export function makeBag<T>(items: readonly T[], rng: RngLike, opts?: { skip?: number }): FairBag<T> {
  const pool = items.slice();
  const n = pool.length;
  if (n === 0) throw new RangeError('makeBag: the item list is empty');
  const skip = opts?.skip ?? 0;
  if (!Number.isInteger(skip) || skip < 0) throw new RangeError('makeBag: skip must be a non-negative integer');

  let drawn = 0;
  let firstCycle = 0; // index of cycles[0]
  const cycles: number[][] = [];

  function shuffleCycle(): number[] {
    const order: number[] = new Array(n);
    for (let i = 0; i < n; i++) order[i] = i;
    for (let i = n - 1; i >= 1; i--) {
      const j = Math.min(i, Math.floor(rng.next() * (i + 1)));
      const tmp = order[i]!;
      order[i] = order[j]!;
      order[j] = tmp;
    }
    return order;
  }

  function cycle(index: number): number[] {
    while (firstCycle + cycles.length <= index) cycles.push(shuffleCycle());
    return cycles[index - firstCycle]!;
  }

  function itemAt(position: number): T {
    return pool[cycle(Math.floor(position / n))![position % n]!] as T;
  }

  function advance(): void {
    drawn++;
    // Cycles that are fully drawn are discarded.
    while (cycles.length > 0 && (firstCycle + 1) * n <= drawn) {
      cycles.shift();
      firstCycle++;
    }
  }

  for (let i = 0; i < skip; i++) {
    cycle(Math.floor(drawn / n));
    advance();
  }

  return {
    next(): T {
      const item = itemAt(drawn);
      advance();
      return item;
    },
    peek(count: number): T[] {
      const out: T[] = [];
      const wanted = Number.isFinite(count) ? Math.floor(count) : 0;
      for (let i = 0; i < wanted; i++) out.push(itemAt(drawn + i));
      return out;
    },
    remaining(): T[] {
      const offset = drawn % n;
      if (offset === 0) return pool.slice(); // a full fresh pile (its order is not decided or revealed)
      const order = cycle(Math.floor(drawn / n));
      const left = new Uint8Array(n);
      for (let i = offset; i < n; i++) left[order[i]!] = 1;
      const out: T[] = [];
      for (let i = 0; i < n; i++) if (left[i]) out.push(pool[i] as T);
      return out;
    },
    get drawn(): number {
      return drawn;
    },
    cycleSize: n,
  };
}
