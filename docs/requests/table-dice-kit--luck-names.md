# Requests from the Dice Kit (none is blocking)

From: table-dice-kit

## 1. Table shell: seat names for the luck report. Answered

`docs/specs/table/table-shell-kit.md` passes `names` as the third argument of `TableGameDef.luck`. Nothing more needed.

## 2. Table shell: a place for `DiceSkinPicker` in the comfort sheet. Answered

`TableGameDef.comfort.extra: ComponentType` in the same spec. Nothing more needed.

## 3. FX: a built-in dice rattle. Open, nice to have

`sfx.play('dice', { duration })`. Workaround today: the kit builds a rattle from `sfx.tone` clicks.
