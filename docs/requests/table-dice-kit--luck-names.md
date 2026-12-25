# Requests from the Dice Kit (none is blocking)

From: table-dice-kit

## 1. Table engine and shell: seat names for the luck report

```ts
// TableGameDef
luck?(turns: TurnRecord<M, E>[], final: S, ctx: { names: [string, string] }): LuckReport | null;
```

`luckReport(rolls, { names })` can say "The dice loved Sam tonight." Without names it falls back to lines that
name nobody. The third argument matches what `scoreLines` already receives.
Workaround today: games call `luckReport` without `names`.

## 2. Shell: a place for `DiceSkinPicker` in `ComfortSheet`

`ComfortLook` with key `'diceSkin'` covers the three skins (see the kit's README), but not the "Show numbers on
dice" switch, which only `DiceSkinPicker` has. A `ReactNode` slot at the end of the sheet would do.
Workaround today: the picker is in the sheet behind `RollsButton`.

## 3. FX: a built-in dice rattle

`sfx.play('dice', { duration })`. Workaround today: the kit builds a rattle from `sfx.tone` clicks.
