# Requests from the Dice Kit (none is blocking)

From: table-dice-kit

## 1. Table shell: seat names for the luck report. Answered

`docs/specs/table/table-shell-kit.md` passes `names` as the third argument of `TableGameDef.luck`. Nothing more needed.

## 2. Table shell: a place for `DiceSkinPicker` in the comfort sheet. Answered

`TableGameDef.comfort.extra: ComponentType` in the same spec. Nothing more needed.

## 3. FX: a built-in dice rattle. Open, nice to have

`sfx.play('dice', { duration })`. Workaround today: the kit builds a rattle from `sfx.tone` clicks.

## 4. Table engine: do not show a revealing move before it is committed. Open, worked around

`session.view` and `justPlayed` include my own move from the tap on, also when `game.reveals(state, move)` is true. A
roll could then be seen and still be refused, and a player who sees it can change their holds with knowledge of the
next dice. Wanted, in `TableSession.play`: when the plan reveals something, set `busy` but leave the overlay and
`justPlayed` out until the batch has been accepted. `table-yacht` (A1) and `table-deciders` (A1) ask for the same.
Workaround today: `DiceTray` keeps its old faces while `shaking`, and the kit's README tells games to pass
`shaking={session.busy}` and to start `rolling` only after it. Draws and shots in other games are not covered by that.
