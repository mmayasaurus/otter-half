# Dice Kit (`table-dice-kit`)

The dice of the Driftwood Table: rolling from the match seed, the tray with holds and the tumble, the roll
button, pips for dominoes, the roll list and the luck report. Spec: `docs/specs/table/table-dice-kit.md`.

Import only from `@/kits/table-dice-kit`. The kit has no route, writes no documents during play and grants
nothing. Look at all of it at `http://127.0.0.1:5173/src/kits/table-dice-kit/dev/demo.html`
(`?theme=dark`, `?skin=shell`).

## Five laws for a dice game

1. Create values only in `apply` or `setup`, with `rollDice` / `rerollUnheld` and the cursor from game state.
   **Store the returned cursor in the next state.** One roll is one commit.
2. Show committed values only. The table shell keeps `view` at the old position while `session.busy`; pass `shaking`
   for that time and the tray keeps its old faces too, whatever `dice` says. Never read a die value from
   `session.view` yourself, and write none elsewhere on the screen (a total, a caption) while a roll is in flight.
3. A roll is never undoable: `reveals(state, move)` returns true for it.
4. Nothing looks at scores or seats when making or showing a value. The Tide rolls through the same functions.
5. Emit every roll as a `rollEvent`, so the roll list and the luck report are complete.

## Rolling (pure)

```ts
rollDice(cur: SeedCursor, count: number, sides = 6): [number[], SeedCursor]
rerollUnheld(cur, dice, held, sides = 6): { dice: number[]; kept: boolean[]; rolled: number; cur: SeedCursor }
sumDice(dice): number                 // ignores BLANK and HIDDEN
countFaces(dice, sides = 6): number[] // [f] = how many show f; index 0 unused
isDoubles(dice): boolean              // exactly two real dice, equal
```

`count` is 0–12 (`MAX_DICE`), `sides` 2–20 (`MIN_SIDES`, `MAX_SIDES`); anything else throws `RangeError`.
Nothing to roll returns the same cursor. Fresh values fill free slots left to right.

```ts
import { rerollUnheld, rollDice, rollEvent } from '@/kits/table-dice-kit';

function applyRoll(s: State, held: boolean[], seat: Seat): Applied<State, DiceRollEvent> {
  const rollNo = s.rollNo + 1; // rolls of the whole match: the tray's rollId
  if (s.rollsLeft === 3) {
    const [dice, cur] = rollDice(s.cur, 5);
    return { state: { ...s, cur, dice, rollNo, rollsLeft: 2 }, events: [rollEvent(seat, dice)] };
  }
  const r = rerollUnheld(s.cur, s.dice, held);
  return { state: { ...s, cur: r.cur, dice: r.dice, rollNo, rollsLeft: s.rollsLeft - 1 }, events: [rollEvent(seat, r.dice, r.kept)] };
}
```

Hidden dice: give each seat its own stream, `rollDice(fork(cur, `cup-${round}-${seat}`), 5)`, and return
`HIDDEN` for the partner's dice from `viewFor`.

Values: `1..sides`, `BLANK` (0, an empty slot) and `HIDDEN` (-1, face down).

## Records and text

```ts
rollEvent(seat, dice, kept?): DiceRollEvent            // { t: 'roll', seat, dice, kept? }
collectRolls(turns, pick?): RollRecord[]               // from TurnRecord[]; pick reads other event shapes
diceText(dice, sep = '·'): string                      // "6·6·3"
describeRoll(name, dice, kept?): string                // "Sam kept 6 and 6, and rolled 4, 1 and 5."
rollLabel(left?, label = 'Roll'): string               // "Roll · 2 left" · "No rolls left"
DICE_COPY                                              // rollCaption, offline, held, kept, noRolls, historyTitle
```

```ts
const rolls = collectRolls(turns);                                               // every 'roll' event, in order
collectRolls(turns, (e) => (e.t === 'throw' ? { seat: e.by as Seat, dice: [e.pips as number] } : null));
countFaces([6, 6, 3])[6];        // 2
isDoubles([4, 4]);               // true
sumDice([6, 0, 3]);              // 9
```

Use `describeRoll` in the game's `describe`: the shell's move log announces it, so leave the tray's
`announce` off inside the shell.

## Components

```tsx
<DiceTray dice held? locked? selectable? glow? ghostHeld? rolling? rollId? shaking? onToggle? onWhy? onSettled?
          heldLabel? skin? size? speed? sound? announce? label? />
<Die value held? locked? rolling? size? skin? dimmed? glow? ghostHeld? label? onTap? />
<RollButton label? left? disabled? busy? caption? onRoll />
<PipFace value size color? decorative? />
<RollHistory rolls names order? max? highlight? />
<RollsButton rolls names />
<DiceSkinPicker />
```

A tray with holds, in a table game's View (`view`, `playing`, `onPlayed`, `propose`, `ghost` and `interactive` are the
shell's `ViewProps`):

```tsx
const roll = playing?.find((e): e is DiceRollEvent => e.t === 'roll') ?? null;
useEffect(() => setHeld(view.held), [view]);                                             // a new position, or one taken back
useEffect(() => { if (playing && !roll) onPlayed(); }, [playing, roll, onPlayed]);       // a batch without a roll

<DiceTray
  dice={roll ? roll.dice : view.dice}
  held={roll ? roll.kept : held}
  rolling={roll !== null} rollId={view.rollNo + (roll ? 1 : 0)} shaking={session.busy && !roll}
  selectable={view.dice.map(() => canHold)} ghostHeld={ghost?.held}
  onToggle={(i) => setHeld(held.map((h, k) => (k === i ? !h : h)))}
  onSettled={onPlayed}
/>
<RollButton
  left={view.rollsLeft} busy={session.busy} disabled={!interactive}
  onRoll={() => propose({ t: 'roll', held }, { direct: true })}
/>
```

A refused or offline roll needs no code: the shell says it, `busy` clears, and the tray rests as it was.

- **`rollId` is the match's roll count**, kept in the game's state, plus one while a roll plays (`view` is still the
  position before it). It is the same on both phones, and so is the resting tilt made from it. Do not use
  `session.commitNo`: it runs ahead when another move arrives during a tumble and would restart it.
- A tumble starts when `rolling` turns true or `rollId` changes, and never restarts on a re-render.
- **`onSettled`** is called once per tumble, also when it is skipped (`rolling` → false), when nothing can move,
  and with animation off. It is not called when a newer roll replaces the tumble or the tray unmounts.
- `held` is controlled by you; the tray keeps no selection. `locked` is for dice set aside for good this turn.
- A tap goes to `onToggle` when the die is free, selectable and shows a face; any other tap goes to `onWhy`.
  Taps are ignored while `shaking`.
- Dice fit the width of the tray's parent (44–72 px, one row up to 6, two rows up to 12). The parent needs a
  width of its own: a tray in a shrink-to-fit box gets 44 px dice. `size` fixes the die size instead.
- Turning `HIDDEN` into a face while the tray is at rest flips the die over.
- `sound={false}` silences the whole tray; haptics stay. Device sound, haptic and motion preferences and the
  member's comfort speed are followed by themselves.
- `Die` alone tumbles silently for as long as `rolling` is true and has no settled callback. For a real roll,
  even of one die, use `<DiceTray dice={[v]} size={96} … />`.
- If the roll lives on the shell's turn bar, label it with `rollLabel()` and show `DICE_COPY.rollCaption`
  near the tray.

Pips for a domino, in the text colour: `<PipFace value={5} size={36} /><hr /><PipFace value={0} size={36} />`.

In a game's `def.ts`, two more things belong to the dice:

```ts
comfort: { extra: DiceSkinPicker },   // the three skins and the numbers switch, in the shell's comfort sheet
layout: { ownSounds: true },          // the tray plays its own landing sounds; the shell adds none
```

## Luck

```ts
luckReport(rolls, options?): LuckReport                // headline + lines, for TableGameDef.luck
luckStats(rolls, options?): LuckStats                  // the numbers behind it
ofAKindChance(dice, atLeast, sides = 6): number        // exact
```

Options: `sides`, `countDoubles`, `names`, `highIsGood`, `rate`, `lines`.

The table shell passes the seat names as the third argument of `luck`. Hand them on, so the headline can say who
the dice loved; without them it names nobody and still reads correctly.

```ts
luck: (turns, _final, names) => luckReport(collectRolls(turns), { names }),                       // race, deciders
luck: (turns, _final, names) => luckReport(collectRolls(turns), { names, countDoubles: true }),   // backgammon
luck: (turns, _final, names) => luckReport(collectRolls(turns), { names, highIsGood: false }),    // shut the box
```

```ts
const { seats, lean, band, favoured } = luckStats(collectRolls(turns)); // seats[0].mean, .z, .doubles, .best …
ofAKindChance(5, 3);             // 1656 / 7776, about 0.21
```

`RollRecord` is `{ seat, dice, kept?, commitNo }`; `LuckReport` is the table engine's `{ headline, lines }`.

`best` names the roll by its number in the whole match, `6·6 (#5)`, the same number `RollHistory` prints beside it.
Pass every roll of the match to both, or the numbers will not agree. `SeatLuck.best.ordinal` still counts per seat.

When the favoured seat's own average is at or below the expected one, the headline only compares the two seats: "ran
high" or "loved" would contradict the average printed under it.

Kept, blank and hidden dice never count. With fewer than six fresh dice for a seat the headline says there is
too little to go on. Pass `highIsGood: false` or a `rate` function when more pips are not better. The same
rolls always give the same sentence, on both phones.

## Skins and settings

`DICE_SKINS` (pebble, shell, seaglass), `diceSkin(id)` (unknown → pebble), `useMyDiceSkin()`,
`useDiceNumerals(): [on, setOn]`. The skin is `Comfort.diceSkin` of the table engine; the numerals are the
member setting `table-dice-kit.numerals`. Both hooks need nothing around them:

```tsx
const skin = useMyDiceSkin();                    // 'pebble' | 'shell' | 'seaglass'
<span style={{ color: diceSkin(skin).pip }}>…</span>
```

Both belong to the viewer: a partner's dice never change.

## Do not

- show a value before its commit, or use `rolling` to mean "waiting" (that is `shaking`);
- call `rollDice` in a component;
- celebrate inside the kit's callbacks for a roll itself; a game decides what a roll means;
- claim in copy that rolls are secret. They are consistent, unrepeatable and checkable, not unguessable.

## Differences from the spec

- The tray is a centred, wrapping flex row sized with container query units, not a CSS grid. Sizes and row
  counts are the spec's; the gain is that a short second row is centred.
- The numeral disc hangs over the die's bottom-right corner so it never covers a pip. In the 22 px dice of
  `RollHistory` the numeral replaces the pips, since both would not be readable.
- `sound={false}` also silences the hold clicks and the flip.
- Empty slots wobble too while `shaking`, so the first roll of a turn has the same feedback as the others.
- The rings sit just outside the body and behind it, so they never cross the numeral disc. Numerals are left off
  while a die is in the air.
- `glow` is a 2 px ring in the `shell` token with a soft halo of the same colour, not a halo in `accent-soft`, which
  could not be told from the light page (1.04:1). Gold and solid, it is not the dashed coral partner ring or the
  green held ring.
- Set-aside (`locked`) dice and kept dice in `RollHistory` are at 70 % opacity, not 55 % and 45 %, so their pips keep
  3:1 in both themes with every skin (`skins.test.ts`).
- The "luckiest" tag of `RollHistory` sits under the dice, so five dice stay on one line at 360 px.
- The luck report prints "(#4)", the roll's number in the match, instead of "(roll 2)", its number within the seat:
  the roll list shows match numbers, and the two did not agree.
- A ninth headline bank, `higher` (five lines), for a favoured seat whose own average is not above normal.
- Landing clicks are at least 32 ms apart. At 2× the dice land 20 ms apart, and the platform drops a repeat of the
  same sound within 28 ms. At 1× nothing changes for up to six dice.
- In `RollHistory` the names take all the width the dice leave.
- The slot outline of an empty die uses `line-strong` instead of `line`, which was too faint on the page.
- `RollHistory` with a `max` always keeps the newest rolls; in `'oldest'` order "and N earlier rolls" comes first.

## Later

Per-seat filter and replay jumps in the history, more skins, a cup-lift reveal, showing rolls in the roller's
own skin, mixed dice sizes in one match.

## Tests

`dice.test.ts` also pins the dice streams that the deciders and shut-the-box specs were written against.

`./node_modules/.bin/vitest run src/kits/table-dice-kit` · `node scripts/play.mjs table-dice-kit` runs the
two-phone bench (`dev/bench.tsx`, one document in `table-dice-kit.bench`, development only).
