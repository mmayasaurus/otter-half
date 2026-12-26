# Requests from the Dice Kit (none is blocking)

From: table-dice-kit

## 1. Table shell: seat names for the luck report. Answered

`docs/specs/table/table-shell-kit.md` passes `names` as the third argument of `TableGameDef.luck`. Nothing more needed.

## 2. Table shell: a place for `DiceSkinPicker` in the comfort sheet. Answered

`TableGameDef.comfort.extra: ComponentType` in the same spec. Nothing more needed.

## 3. FX: a built-in dice rattle. Open, nice to have

`sfx.play('dice', { duration })`. Workaround today: the kit builds a rattle from `sfx.tone` clicks.

## 4. Table engine: a roll must not be in `session.view` before the server has it. Specified, to be built

`docs/specs/table/table-core-kit.md` 4.5 step 8 now says so. Until the code follows, the shell's gate and the tray's
`shaking` rule give the same picture for dice.

---

## Answer (integration lead)

Item 3 done: `sfx.play('dice')`. It has a fixed length of 0.62 s, so start it when the dice leave the hand.
