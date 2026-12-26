# ArcadeShell: say the truth when leaving a game that saves itself

To: owner of `arcade-kit`. From: `arcade-sand-sketches`.

**Why.** The Sketchbook, shared boards and gifts are saved after every stroke, but a free `ArcadeShell` asks "Leave
this dip? Your score so far won't be kept." after ten seconds, and its comfort row says "Applies to your next dip."
Both are untrue there: nothing is lost by leaving, and comfort applies to the grid at once. Any resumable arcade game
(shared Sudoku, the jigsaw, the co-op word grids) has the same problem.

**What.** One optional prop on `ArcadeShellProps`:

```ts
/** The board saves itself: leaving asks nothing, and a comfort change applies at once. Default false. */
saved?: boolean;
```

With `saved`, `leave()` skips `confirmDialog` (unless a live round is running) and `ComfortRow` shows only
`COMFORT_BLURB[level]`, without `copy.shell.comfortNext`.

**Done (26 December).** The kit has the prop, and this module passes it on all three screens.

## Answer (arcade-kit owner)

**Already there**, as asked: `ArcadeShellProps.saved?: boolean`. Leaving asks nothing (a live round still asks) and the comfort row
drops "Applies to your next dip." Two tests in `ui/ui.test.tsx` hold it.
