# us-tide-question → us-seal-kit: let a caller start the opening

**What.** An optional prop on `SealedPairView` that starts the ceremony without a tap.

**Why.** In Tide Question the second person to answer presses "Tuck it in and open". The button already says
"open", so the pair should open by itself about 400 ms later (`docs/specs/us/us-tide-question.md` 4.8). The kit
only starts its ceremony from its own "Open together" button.

**Exact signature.**

```ts
interface SealedPairViewProps<T> {
  /** Start the opening by itself this many ms after the pair becomes openable. Runs once per mount. */
  openAfterMs?: number;
}
```

**Workaround in place.** `phases/Ready.tsx` finds the kit's button by its label and clicks it after 400 ms. It
works, but it depends on the button's text, which we pass in ourselves through `labels.open`.

## Status: done

`SealedPairView` has `openAfterMs` and `phases/Ready.tsx` uses it. Nothing is left to do.
