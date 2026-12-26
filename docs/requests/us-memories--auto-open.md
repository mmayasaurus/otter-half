# us-seal-kit: let SealedPairView open by itself

**What.** When I am the second to seal, both parts are in and I am looking at the pair. Driftwood's spec (4.6) wants the
clams to open by themselves there, after a short beat. `SealedPairView` has no way to ask for that.

**Now.** `src/features/us-memories/SideBlock.tsx` finds the "Open together" button inside the view and presses it. It works,
but it hangs on the button's words.

**Wanted.** One optional prop on `SealedPairView`:

```ts
/** Start the opening ceremony by itself once the pair is ready, after this many ms. Default: wait for the tap. */
autoOpenMs?: number;
```

It should do exactly what the tap does (including `markSeen` and `onRevealed`), once per mount, and not while offline.
