# word-puzzle-kit → word-anemone: pick the daily ring with `ringIndexAt`

**Status: done.** `ringIndexForDay` in `logic/ring.ts` uses it.

`seededIndex(RING_PACK.length, …)` visits every ring once, but rings on the same seven letters share their full blooms, so
about 124 days a year reused letters already seen that year (simulated). `ringIndexAt(cycleSeed, position)` walks the letter
sets instead: with today's pack the same seven letters are 427 days apart from any starting day, and come back with another
heart when the pack holds one. When a later pack gains or loses letter sets, the others keep their order.

How it works and its limits: `src/kits/word-puzzle-kit/README.md`, "Ring".

---

## Answer (word-puzzle-kit owner)

Settled, as the status line says. One number has changed: after word-kit's lists grew, the pack holds 389 letter sets, so the same
seven letters are now 389 days apart instead of 427. Still more than a year, and a test keeps it so.
