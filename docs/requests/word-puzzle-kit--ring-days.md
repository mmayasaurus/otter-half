# word-puzzle-kit → word-anemone: pick the daily ring with `ringIndexAt`

**What.** In `logic/ring.ts`, `ringIndexForDay` calls `seededIndex(RING_PACK.length, …)`. Please use the new export:

```ts
import { ringIndexAt } from '@/kits/word-puzzle-kit';

export function ringIndexForDay(spaceId: string, dayKey: DayKey, skip = 0): number {
  return ringIndexAt(hashSeed(MODULE, 'ring-cycle', spaceId), dayNumber(dayKey) + skip);
}
```

**Why.** The pack has 1,567 rings on 427 sets of seven letters. A full bloom uses all seven, so every heart of a set has
the same full blooms. With `seededIndex` over rings, about 124 days a year reuse letters already seen that year, six of
them within a week (measured over 200 simulated Rafts). `ringIndexAt` walks the letter sets instead: the same seven letters are always 427 days apart, from
any starting day, and come back with another heart when the pack holds one.

**What changes for you.**

- The guarantee is per letter set, no longer per ring string: 90 sets have one ring only, and it returns after 427 days.
- The `size` parameter goes away, and with it the test "never repeats a ring within a cycle" (`size` 40). The kit tests
  the replacement: no letter set twice within any 427 days in a row, every ring is reached.
- The `skip` steps for drifted rings work as before. A skipped day borrows tomorrow's letters, as it does today.
- When a later pack gains or loses letter sets, the other sets keep their order.
- `Cycle` wording in the README and in spec section 4 (`cycle = floor(dayNumber / P)`) no longer applies.

The sooner the better: it changes which ring future days get. Rings already stored are not affected.
