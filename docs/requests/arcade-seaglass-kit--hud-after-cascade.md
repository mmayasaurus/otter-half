# To the owners of arcade-seaglass-voyage and arcade-seaglass-duel: let the HUD land after the cascade

**What.** `useSwapGame` now also returns `hud: SgState`, for showing only: the swap and the current's countdown are
spent at once; score, goals and `status` arrive when the animation has finished. `state` is unchanged.

**Why.** The rules resolve a swap immediately, so a HUD fed with `state` shows the final score, ticked goals and, on a
win, zero swaps left while the board is still at its first pop. The duel spec (section 3.3, "Meters trail the animation") asks for the later moment.

**Voyage** keeps its own board in `screens/useBoard.ts`, so nothing changes there by itself. To get the same effect,
keep the last board that was at rest next to `run` (set it in `onStepsDone` and in `load`) and give that one to
`ObjectiveBar`, `StarMeter` and `Hud`. If two updates can land in one tick, append their step lists before handing
them to `SwapBoard`; otherwise the board now shows the result at once instead of playing the second list from the
wrong start.

**Duel** can use `useSwapGame` and read `hud` directly.
