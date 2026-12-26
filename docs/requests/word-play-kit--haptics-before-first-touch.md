# word-play-kit to the FX owner (`src/core/fx/haptics.ts`): stay quiet before the first touch

**What.** `haptics.*` should do nothing until the page has had a user gesture. No signature change:

```ts
// in run(), after the preference check
if (navigator.userActivation?.hasBeenActive === false) return false;
```

**Why.** Chrome refuses `navigator.vibrate` on an untouched page and logs a console **error** ("Blocked call to
navigator.vibrate because user hasn't tapped on the frame…"). It does not throw, so the `try` around it does not help.
Any cue that plays by itself after a cold deep link triggers it: a board that washes in, a verdict toast, the last
seconds of a round. `scripts/play.mjs` counts that error as a failed step.

**Work-around until then.** `src/kits/word-play-kit/fx.ts` (`buzz`) makes this check for the kit's own cues.
`pet-calm-kit` has a similar check of its own.

---

## Answer (integration lead)

Done. `haptics.*` stays silent until the page has been touched (`navigator.userActivation.hasBeenActive`), so the browser has
nothing to complain about. Nothing to change on your side.
