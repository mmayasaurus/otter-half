# `table-dice-kit` — Dice Kit

Kind: kit · Size: M · Priority 1 · Depends on: `table-core-kit` (types `Seat`, `SeedCursor`, `TableEvent`,
`LuckReport`, `Comfort`, the constant `HIDDEN`, the functions `nextInts`, `fork`, and the hook `useComfort`) and
the platform (`@/core/ui`, `@/core/fx`, `@/core/services`). Lives in `src/kits/table-dice-kit/`, public entry
`index.ts`. No manifest, no route, no collections of its own in production.

Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/table/_overview.md` (sections 3.2, 3.4, 3.5,
3.7, 4.1, 4.6, 5.2, 8). Where the sketch in overview 4.6 and this file differ, this file is the refined
contract: every export and prop in the sketch is kept with the same name and meaning, and everything added
here is optional.

Alignment notes for the builder:

- "Synthesized rattle and a light haptic through the Game kit" means the platform FX layer: `sfx` and `haptics`
  from `@/core/fx` (PLATFORM section 10). The kit never touches WebAudio or `navigator.vibrate` directly, and
  never calls `Math.random` or `Date.now`.
- `table-core-kit` is built. Its `index.ts` and `README.md` are the reference for names.
- Read `docs/api/ui.md` and `docs/api/fx.md` (when present) for the exact props of `Button`, `Sheet`, `Chip`,
  `Switch`, `Avatar`, `sfx.tone` and `useReducedMotion`.
- Consumers: `table-yacht`, `table-ten-thousand`, `table-backgammon`, `table-liars-dice`,
  `table-shut-the-box`, `table-deciders`, `table-race`, and `table-dominoes` (for `PipFace` only).

---

## 1. Summary and fantasy

A handful of sea-worn dice that live in the drawer of the Driftwood Table: pebbles, shells or sea glass, a
tray to tumble them in, and a small lock that clicks onto the ones you want to keep. Every dice game in the
app is built from these parts, so a roll looks, sounds and feels the same in Yacht Dice, Backgammon and a
one-minute Decider, and either partner can pick up any of them without relearning how dice work here.

The kit exists to answer one complaint before anyone makes it. "The dice are rigged" is the most common thing
people say about dice games on a phone, and "we use a random number generator" has never convinced anybody.
Here a roll is a pure function of the match's Fair Shake seed and a counter, it lands the same on both phones,
refreshing cannot change it, every roll is listed in order, and the result screen says in plain words how the
luck actually fell ("the dice loved you tonight"). For two people who will tease each other about it for
years, that is worth more than any animation.

---

## 2. Modes and two-player model

The kit has no modes of its own. It is the dice inside whatever session the game runs
(overview 3.3), and its contract is the same in all four.

### 2.1 What the kit does in each session mode

| Session mode | Where the cursor lives | What both partners see |
|---|---|---|
| `partner` | In the game state inside the match document; advanced by the same compare-and-set commit that records the roll. | The roller sees the tumble as soon as the commit is confirmed. The partner sees the same dice tumble when the document arrives (live) or in Catch-up (later). Same values, same order, same holds. |
| `team` (Us vs the Tide) | As `partner`. The Tide's rolls come from the same cursor. | Both see the couple's rolls and the Tide's rolls replayed through the same tray. |
| `solo` | In the member's private solo document (also cached offline). | Only the player. Works with no connection: the roll is still `f(seed, counter)`, so closing and reopening shows the same dice. |
| `tabletop` (one phone) | Local session state. | Both look at one screen. The tray is identical; hidden dice stay face down until the core curtain hands over. |

### 2.2 One roll on two phones (the reference sequence)

Sam and Robin are playing Yacht Dice. It is Sam's turn; Robin is on the sofa with the match open.

1. Sam taps **Roll · 3 left**. The button locks itself, Sam's phone gives a medium haptic, and the dice in
   Sam's tray start a small in-place wobble (`shaking`). No values are shown.
2. The View calls `propose({ t: 'roll' }, { direct: true })` and the shell hands the move to core. Core runs the game's pure `apply`, which calls
   `rollDice(state.cur, 5)` and stores the new dice **and the advanced cursor** in the next state, then writes
   that state with compare-and-set.
3. The write is confirmed. Core hands Sam's view the roll event; the view sets `rolling` with the new values
   and a new `rollId`. Sam's dice tumble for 500 to 700 ms with a rattle and settle one after another.
4. About a second later the document reaches Robin's phone. Core hands Robin's view the same event; Robin's
   tray tumbles the same five values into the same five slots. The two tumbles are not frame-synchronised and
   do not need to be: the values were fixed by the commit, the animation is only the reveal.
5. Sam taps two dice to hold them. Holds are local steps (overview 3.4): nothing is written. If both are
   present, the game may send them as the session's ghost move, and Robin's tray shows a dashed ring on the
   dice Sam is thinking of keeping (`ghostHeld`).
6. Sam taps **Roll · 2 left**. `apply` calls `rerollUnheld`, which draws exactly three new values. On both
   phones only the three free dice tumble; the two held dice sit still with their locks on.

What cannot happen:

- **A re-roll by refreshing.** If Sam force-quits between steps 1 and 2 nothing was written, and tapping Roll
  again computes the same values from the same `(seed, n)`. If Sam quits after step 2 the roll is in the
  document, and reopening shows it settled.
- **Different dice on the two phones.** Both phones render values read from the document, never values they
  generated for display.
- **A peek before the commit.** The tray only ever receives committed values (law 2 in section 4.1), so a
  rejected or retried commit never flashes dice that then change.

### 2.3 When the partner is away

Nothing in the kit waits for the partner. A roll in a `partner` match needs the server because it is a
compare-and-set write (PLATFORM section 7); if the phone is offline, core answers
`{ ok: false, reason: 'offline' }`, `session.busy` clears and with it `shaking`, the tray returns to rest and the game shows the
kit's line `DICE_COPY.offline` ("No signal just now. The dice will wait right here."). No dice values were
shown, so nothing is lost. Solo and one-phone sessions roll with no connection at all.

When the partner comes back hours later, the core Catch-up replays the roll events through the same
`DiceTray`, so they watch your dice tumble exactly as you did, then see which ones you kept.

### 2.4 Hidden dice

Games with cupped dice (Liar's Dice) follow the honour table (overview 3.5): the full values live in sealed
state, and `viewFor` replaces the partner's dice with `HIDDEN`. `Die` draws `HIDDEN` as a face-down die with
no pips, so a component can never leak a value it was not given. When a value changes from `HIDDEN` to a real
face while the tray is at rest (a challenge is called), the die flips over in place (section 4.7). Each seat's
hidden dice should come from its own forked stream, `fork(cur, 'cup-' + round + '-' + seat)`, so one seat's
dice say nothing about the other's.

---

## 3. Public API

Everything below is exported from `src/kits/table-dice-kit/index.ts`. Nothing else is public.

### 3.1 Constants and types

```ts
import type { Seat, SeedCursor, TableEvent, LuckReport, Comfort } from '@/kits/table-core-kit';

export const BLANK = 0;                       // an empty slot (dice not rolled yet); also a blank domino half
export { HIDDEN } from '@/kits/table-core-kit';   // -1: a face-down die. Re-exported for convenience.

export const MAX_DICE = 12;                   // most dice one rollDice call may draw
export const MIN_SIDES = 2; export const MAX_SIDES = 20;

/** One roll as the players saw it. Shape fixed by overview 4.6. */
export interface RollRecord {
  seat: Seat;
  dice: number[];        // the whole tray after this roll, in slot order
  kept?: boolean[];      // kept[i] true: slot i was NOT rolled this time (carried over from an earlier roll)
  commitNo: number;      // the commit that made the roll (TurnRecord.n)
}

/** The event shape dice games are asked to emit for a roll, so collectRolls and Catch-up work unchanged. */
export interface DiceRollEvent extends TableEvent {
  t: 'roll'; seat: Seat; dice: number[]; kept?: boolean[];
}

export type DiceSkinId = 'pebble' | 'shell' | 'seaglass';
export interface DiceSkin {
  id: DiceSkinId; name: string; blurb: string;
  body: string; shade: string; edge: string; pip: string;   // artwork colours (hex), same in both themes
  texture: 'speckle' | 'ridges' | 'frost';
}
```

### 3.2 Rolling (pure)

```ts
/** `count` dice with `sides` faces (default 6). Values are 1..sides. Pure: same cursor in, same dice out. */
export function rollDice(cur: SeedCursor, count: number, sides?: number): [number[], SeedCursor];

/** Re-roll every slot that is not held. Fresh values fill the unheld slots in ascending slot order. */
export function rerollUnheld(cur: SeedCursor, dice: readonly number[], held: readonly boolean[], sides?: number):
  { dice: number[]; kept: boolean[]; rolled: number; cur: SeedCursor };

/** Small arithmetic shared by every dice game. No game rules. */
export function sumDice(dice: readonly number[]): number;                    // ignores BLANK and HIDDEN
export function countFaces(dice: readonly number[], sides?: number): number[];   // result[f] = how many show f; index 0 unused
export function isDoubles(dice: readonly number[]): boolean;                 // exactly two real dice, equal
```

### 3.3 Records and text

```ts
export function rollEvent(seat: Seat, dice: readonly number[], kept?: readonly boolean[]): DiceRollEvent;

/** Build the roll list for luckReport / RollHistory from a match's turn records. */
export function collectRolls(
  turns: readonly { n: number; seat: Seat; events: readonly TableEvent[] }[],
  pick?: (e: TableEvent, turn: { n: number; seat: Seat }) => { seat?: Seat; dice: number[]; kept?: boolean[] } | null,
): RollRecord[];                               // default pick: every event with t === 'roll' and an array `dice`

export function diceText(dice: readonly number[], sep?: string): string;     // "6·6·3"; HIDDEN "?", BLANK "–"
export function describeRoll(name: string, dice: readonly number[], kept?: readonly boolean[]): string;
// "Sam rolled 6, 6, 3, 2 and 1."   /   "Sam kept 6 and 6, and rolled 4, 1 and 5."
export function rollLabel(left?: number, label?: string): string;            // "Roll" · "Roll · 2 left" · "No rolls left"
export const DICE_COPY: {
  rollCaption: string;       // "A roll can't be taken back."
  offline: string;           // "No signal just now. The dice will wait right here."
  held: string;              // "held"
  kept: string;              // "kept"
  noRolls: string;           // "No rolls yet. The dice are warming up."
  historyTitle: string;      // "Every roll so far"
};
```

### 3.4 Luck

```ts
export interface LuckOptions {
  sides?: number;                    // default 6
  countDoubles?: boolean;            // default: true only when every counted roll is a pair roll (section 4.10)
  names?: [string, string];          // seat names for the headline; without them the headline names nobody
  highIsGood?: boolean;              // default true. false: neutral wording ("ran high"), for games where high pips are not better
  rate?(roll: RollRecord, fresh: number[]): number;   // game's own "how good was this roll"; higher is luckier
  lines?: LuckLineId[];              // override which lines appear and in what order
}
export type LuckLineId = 'dice' | 'mean' | 'doubles' | 'hot' | 'cold' | 'top' | 'best';

export interface SeatLuck {
  rolls: number;                     // counted rolls (at least one fresh die)
  dice: number;                      // fresh dice
  sum: number;                       // pips on fresh dice
  mean: number | null;               // sum / dice; null when dice is 0
  z: number;                         // (sum - dice*mu) / sqrt(dice*variance); 0 when dice is 0
  pairRolls: number; doubles: number;
  top: number;                       // fresh dice showing the highest face
  hotRun: number; coldRun: number;   // longest runs of high / low rolls
  typicalRun: number;                // run length a fair die usually produces over this many rolls
  faces: number[];                   // faces[f] = fresh dice showing f; index 0 unused
  best: { roll: RollRecord; ordinal: number; fresh: number[]; rarity: number } | null;
}
export interface LuckStats {
  sides: number; expectedMean: number;
  seats: [SeatLuck, SeatLuck];
  lean: number;                      // standardised difference of the two means; positive favours seat 0
  band: 'thin' | 'even' | 'leaned' | 'loved';
  favoured: Seat | null;             // null for 'thin' and 'even'
}

export function luckStats(rolls: readonly RollRecord[], o?: LuckOptions): LuckStats;     // numbers only
export function luckReport(rolls: readonly RollRecord[], o?: LuckOptions): LuckReport;   // friendly lines (core type)
export function ofAKindChance(dice: number, atLeast: number, sides?: number): number;    // exact; used for `rarity`
```

### 3.5 Components

```ts
export interface DieProps {
  value: number;                     // 1..sides · BLANK (0) empty slot · HIDDEN (-1) face down
  held?: boolean;                    // lock badge + ring + drop
  locked?: boolean;                  // set aside for good this turn: lock badge, dimmed, not tappable
  rolling?: boolean;                 // true: tumble in place until it goes false, then settle on `value`
  size?: number;                     // px, default 56 (the tray sizes its dice itself)
  skin?: DiceSkinId;                 // default: the viewing member's comfort skin
  dimmed?: boolean; glow?: boolean;  // glow: a soft highlight (a scoring die, the luckiest roll)
  ghostHeld?: boolean;               // dashed ring: the partner is considering holding this one
  label?: string;                    // replaces the generated aria-label
  onTap?(): void;                    // present: rendered as a real <button>
}
export function Die(p: DieProps): JSX.Element;

export interface DiceTrayProps {
  dice: number[];                    // committed values only; 1 to 6 in one row, up to 12 in two
  held?: boolean[]; locked?: boolean[]; selectable?: boolean[]; glow?: boolean[]; ghostHeld?: boolean[];
  rolling?: boolean;                 // true: tumble the free dice to `dice`, then call onSettled
  rollId?: string | number;          // identity of the roll being shown: the match's roll count (example B)
  shaking?: boolean;                 // the roll's commit is in flight: wobble, show no new values
  onToggle?(i: number): void;        // tap on a free, selectable die
  onWhy?(i: number): void;           // tap on a die that cannot be toggled right now
  onSettled?(): void;                // exactly once per tumble
  heldLabel?: string;                // caption under a held die, default DICE_COPY.held
  skin?: DiceSkinId; size?: number;  // size: fixed die size in px instead of fitting the width
  speed?: Comfort['speed'];          // default: the viewing member's comfort speed
  sound?: boolean;                   // default true; device sound and haptic preferences still apply
  announce?: boolean;                // default false: also announce the settled roll in a polite live region
  label?: string;                    // aria-label of the group, default "Dice"
}
export function DiceTray(p: DiceTrayProps): JSX.Element;

export interface RollButtonProps {
  label?: string;                    // default "Roll"
  left?: number;                     // rolls left this turn; 0 disables the button
  disabled?: boolean; busy?: boolean;
  caption?: string | false;          // default DICE_COPY.rollCaption; false hides it
  onRoll(): void;
}
export function RollButton(p: RollButtonProps): JSX.Element;

/** Pips only, no die body. Draws in `color` (default currentColor). Also the two halves of a domino. */
export function PipFace(p: { value: number; size: number; color?: string; decorative?: boolean }): JSX.Element;

export function RollHistory(p: { rolls: RollRecord[]; names: [string, string]; order?: 'newest' | 'oldest';
                                 max?: number; highlight?: number[] }): JSX.Element;
/** A chip ("Rolls · 14") that opens a sheet with RollHistory and DiceSkinPicker. */
export function RollsButton(p: { rolls: RollRecord[]; names: [string, string] }): JSX.Element;

/** Three skin swatches and the "Show numbers on dice" switch, bound to the member's own settings. */
export function DiceSkinPicker(): JSX.Element;
```

### 3.6 Skins and settings

```ts
export const DICE_SKINS: readonly DiceSkin[];                 // pebble (default), shell, seaglass
export function diceSkin(id: string | undefined): DiceSkin;   // unknown or missing id: pebble
export function useMyDiceSkin(): DiceSkinId;                  // from core Comfort.diceSkin, validated
export function useDiceNumerals(): [boolean, (on: boolean) => void];   // "Show numbers on dice"
```

### 3.7 Usage examples

**A. Rolling inside a rules engine** (the only place values are created):

```ts
import { rollDice, rerollUnheld, rollEvent } from '@/kits/table-dice-kit';

// state: { cur: SeedCursor; dice: number[]; held: boolean[]; rollsLeft: number; rollNo: number; ... }
function applyRoll(s: State, seat: Seat): Applied<State, Event> {
  if (s.rollsLeft === 3) {
    const [dice, cur] = rollDice(s.cur, 5);
    return { state: { ...s, cur, dice, held: [false, false, false, false, false], rollsLeft: 2, rollNo: s.rollNo + 1 },
             events: [rollEvent(seat, dice)] };
  }
  const r = rerollUnheld(s.cur, s.dice, s.held);
  return { state: { ...s, cur: r.cur, dice: r.dice, rollsLeft: s.rollsLeft - 1, rollNo: s.rollNo + 1 },
           events: [rollEvent(seat, r.dice, r.kept)] };
}
// reveals(state, { t: 'roll' }) must return true: a roll is never undoable.
```

**B. A tray with holds in a game view** (values come only from `view` and `playing`; the tumble is driven by events):

```tsx
function DiceArea({ view, session, interactive, playing, onPlayed, propose, ghost }: Props) {
  const [held, setHeld] = useState(view.held);                 // local step until the next commit
  const roll = playing?.find((e): e is DiceRollEvent => e.t === 'roll') ?? null;
  const canHold = interactive && view.rollsLeft < 3 && view.rollsLeft > 0;
  useEffect(() => setHeld(view.held), [view]);                 // a new position, or one that was taken back
  // a batch without a roll (a score, a pass) must be finished by the View too, or the shell waits for its watchdog
  useEffect(() => { if (playing && !roll) onPlayed(); }, [playing, roll, onPlayed]);

  return (
    <>
      <DiceTray dice={roll ? roll.dice : view.dice} held={roll ? roll.kept : held}
                rolling={roll !== null} rollId={view.rollNo + (roll ? 1 : 0)} shaking={session.busy && !roll}
                selectable={view.dice.map(() => canHold)} ghostHeld={ghost?.held}
                onToggle={(i) => setHeld(toggleAt(held, i))} onSettled={onPlayed} />
      <RollButton left={view.rollsLeft} busy={session.busy} disabled={!interactive}
                  onRoll={() => propose({ t: 'roll', held }, { direct: true })} />
    </>
  );
}
```

`propose` returns nothing: the shell says it when the phone is offline. While `session.busy` is true the shell keeps `view`
at the old position, so the tray cannot show the new roll early. `rollNo` counts the rolls of the match in the game's state (plus one
while a roll plays, because `view` is still the position before it). It names the same roll on both phones. Do not use
`session.commitNo`: it runs ahead when a further move arrives during a tumble, and would restart it.

**C. The luck panel on the result card** (three lines in a game's `def.ts`; the shell passes the two names):

```ts
luck: (turns, _final, names) => luckReport(collectRolls(turns), { names }),
// backgammon: luckReport(collectRolls(turns), { names, countDoubles: true })
// shut the box: luckReport(collectRolls(turns), { names, highIsGood: false })
```

**D. Domino halves and a single die** (`table-dominoes`, `table-deciders`):

```tsx
<div className="domino"><PipFace value={5} size={36} /><hr /><PipFace value={0} size={36} /></div>
<Die value={view.die} rolling={rolling} size={96} />
```

**E. Hidden dice** (`table-liars-dice`): `dice={view.cups[1 - me]}` is `[-1, -1, -1, -1, -1]` until the
challenge; the same prop then carries real values and the tray flips them over.

---

## 4. Rules and mechanics

### 4.1 The five laws (binding for the kit and for every game that uses it)

1. **Values are born in `apply`.** The only source of a die value is `rollDice` or `rerollUnheld`, called
   inside a game's pure `apply` (or `setup`) with the cursor from game state. The returned cursor must be
   stored in the next state. One roll is one commit and one cursor advance.
2. **Components only show committed values.** `Die` and `DiceTray` never generate a value and are never given
   one that has not been committed. Before the commit is confirmed the tray may only wobble.
3. **Cosmetic motion never touches the cursor.** Faces that flicker during a tumble come from a fixed local
   pattern (section 4.7), not from `SeedCursor`, `rng`, or `Math.random`.
4. **No balancing, ever.** Nothing in the kit looks at scores, seats, streaks or who is winning when producing
   or presenting a value. The Tide rolls from the same cursor through the same function.
5. **The record is complete.** Every roll is an event in a turn record, so `collectRolls` can list all of them
   and the Fair Shake card can re-run them.

### 4.2 `rollDice`

- `sides` defaults to 6. It must be an integer from 2 to 20; otherwise throw
  `RangeError('rollDice: sides must be a whole number from 2 to 20')`.
- `count` must be an integer from 0 to 12; otherwise throw
  `RangeError('rollDice: count must be a whole number from 0 to 12')`.
- `count === 0` returns `[[], cur]` with the **same** cursor and draws nothing.
- Otherwise: `const [ints, next] = nextInts(cur, count, sides); return [ints.map((v) => v + 1), next];`
  The kit does no cursor arithmetic of its own, never reads `cur.n`, and never mutates `cur`.
- Required of core's `nextInts` (asserted by this kit's tests): pure; unbiased (rejection sampling, never a
  bare modulo of a 32-bit value); values in `0 .. maxExclusive - 1`; the returned cursor differs from the
  input when `count > 0`; drawing `a` then `b` values gives the same values as drawing `a + b` at once.

### 4.3 `rerollUnheld`

- `held` is normalised to the length of `dice`: missing entries are `false`, extra entries are ignored.
- `rolled` is the number of slots with `held[i] === false`. Draw exactly `rolled` values with one
  `rollDice(cur, rolled, sides)` call and place them into the unheld slots in ascending slot order.
- `kept` is the normalised `held`. `dice` is a new array; the inputs are not mutated.
- `rolled === 0` returns the dice unchanged with the same cursor. Whether "roll with everything held" is a
  legal move is the game's decision, not the kit's.
- Throws the `rollDice` errors when `dice.length > 12`.

Consequence to state in each game's Fair Shake text only if asked: the next values in the stream do not
depend on which dice are held; holding only decides which slots receive them.

### 4.4 Helpers

- `sumDice`: sum of entries `>= 1`. `countFaces(dice, sides = 6)`: array of length `sides + 1`, index 0 always
  0, entries outside `1..sides` ignored. `isDoubles`: true when exactly two entries are `>= 1` and they are
  equal (a tray of `[4, 4]` or `[4, 0, 4]`); false otherwise.
- `rollEvent`: returns `{ t: 'roll', seat, dice: [...dice], kept: kept ? [...kept] : undefined }`; omit the
  `kept` key entirely when not given (keeps turn documents small).
- `collectRolls`: walks turns in ascending `n`, events in order; for each picked event adds
  `{ seat: picked.seat ?? event.seat ?? turn.seat, dice, kept, commitNo: turn.n }`. Events whose `dice` is
  empty are skipped.
- `diceText`: values joined with `sep` (default `'·'`); `HIDDEN` becomes `?`, `BLANK` becomes `–`.
- `describeRoll(name, dice, kept)`: with no kept dice, `"<name> rolled a, b and c."` (one die:
  `"<name> rolled a 4."`). With kept dice, `"<name> kept a and b, and rolled c, d and e."` Lists use commas and
  a final "and". Hidden dice are described by count: `"<name> rolled 5 hidden dice."`
- `rollLabel(left, label = 'Roll')`: `left === undefined` gives `label`; `left >= 1` gives
  `"<label> · <left> left"`; `left <= 0` gives `"No rolls left"`.

### 4.5 Drawing a die

All art is inline SVG, `viewBox="0 0 100 100"`, sized by the `size` prop in CSS pixels.

- **Body.** Rounded square `x=4 y=4 width=92 height=92 rx=20`, filled with a top-to-bottom linear gradient
  from the skin's `body` to its `shade`, stroke `edge` 2 units. Gradient ids come from `useId()` so several
  dice on one screen never share one.
- **Pips.** Circles of radius 8.5 on a 3 × 3 grid at 26, 50 and 74 units, filled with the skin's `pip`.
  Naming the grid TL TC TR / ML C MR / BL BC BR:

  | Value | Pips |
  |---|---|
  | 0 | none |
  | 1 | C |
  | 2 | TL, BR |
  | 3 | TL, C, BR |
  | 4 | TL, TR, BL, BR |
  | 5 | TL, TR, C, BL, BR |
  | 6 | TL, ML, BL, TR, MR, BR |
  | 7 | the six of 6, plus C |
  | 8 | the six of 6, plus TC, BC |
  | 9 | all nine |

  Values above 9 (dice with more than nine faces) draw the numeral in `font-display`, 46 units tall, centred,
  in the pip colour. `PipFace` uses the same table and draws nothing else: no body, transparent background.
- **Texture** (behind the pips, never reducing pip contrast): `speckle` is five dots of radius 1.5 in `shade`
  at (18, 30), (80, 22), (38, 84), (70, 66), (86, 48); `ridges` is five straight lines from (50, 96) to the
  top edge at x = 14, 32, 50, 68, 86, stroke `shade`, width 1.5, opacity 0.5; `frost` is an inner rounded
  square inset by 10 units, stroke white, width 2, opacity 0.35.
- **Highlight.** One ellipse at (30, 22), radii 16 × 7, white, opacity 0.3.
- **Shadow.** A soft drop shadow under each resting die (CSS `filter: drop-shadow(0 2px 2px rgb(0 0 0 / 0.18))`),
  removed while the die is in the air.

States:

| State | Looks like | Notes |
|---|---|---|
| resting | body + pips, turned by a small fixed tilt (section 4.6) | |
| `held` | tilt 0, dropped 8 px, a 3 px ring in `primary`, a round lock badge on the top-right corner, and the caption under the die | Three signals besides colour: position, badge, word. |
| `locked` | as held but the badge is `ink-3` on `surface-2`, the die is at 70 % opacity (below that the pips fall under 3 : 1), caption `DICE_COPY.kept` | Not tappable. |
| `ghostHeld` | a dashed 2 px ring in `accent` | Decorative; hidden from assistive tech. |
| `glow` | a 2 px ring in `shell` just outside the body, a soft halo of the same token and a 1.04 scale | `accent-soft` is 1.04 : 1 on the light page: too faint for a line that says "the glowing dice score". |
| `dimmed` | 45 % opacity | |
| `rolling` | tumbling (section 4.7) | Not tappable. |
| `HIDDEN` | body with three wavy lines in `edge` (paths across the face at y = 34, 50, 66, amplitude 4), no pips | aria-label "hidden die". |
| `BLANK` | no body: a dashed rounded outline in `line`, 2 px, dash 6 4 | aria-label "empty". |

The lock badge is a circle of diameter `max(16, round(size × 0.32))` px, `bg-primary text-primary-ink`, centred
on the die's top-right corner, holding a padlock drawn as an SVG path (a rounded body and a closed shackle).
It is drawn by the kit, not an emoji, so it looks the same on every phone.

When "Show numbers on dice" is on, every real face also shows its numeral in a small disc at the bottom-right
(diameter `size × 0.34`, disc in `body`, numeral in `pip`, weight 700).

### 4.6 `DiceTray` layout and interaction

- **Order is slot order, always.** Dice are never re-sorted or moved between rows when held. Slot `i` on Sam's
  phone is slot `i` on Robin's.
- **Fit.** One row for 1 to 6 dice: CSS grid, `grid-template-columns: repeat(n, minmax(44px, 72px))`, gap
  10 px, centred, each die `width: 100%; aspect-ratio: 1`. In a 328 px container this gives 72 px dice for up
  to 4, 57 px for 5 and 46 px for 6. For 7 to 12 dice, or when the container is narrower than
  `44n + 10(n − 1)` px, use two rows with `ceil(n / 2)` dice in the first. A `size` prop replaces the fitting
  with fixed columns of that size. No JavaScript measuring.
- **Stable height.** The tray reserves die height + 8 px (hold drop) + 18 px (caption) so nothing below it
  jumps when a hold is toggled.
- **Tilt.** A free resting die is turned by `TILTS[(i * 3 + hash(rollId)) % 7]` degrees with
  `TILTS = [-6, 4, -3, 7, -5, 2, 5]` and `hash` = the sum of the character codes of `String(rollId ?? 0)`.
  Held, locked, hidden and blank dice sit square. The tilt is cosmetic and identical on both phones because
  both use the match's roll count as `rollId`.
- **Tapping.** A die is a button when `onToggle` or `onWhy` is given. A tap calls `onToggle(i)` when all of
  these hold: the tray is not rolling or shaking, `locked[i]` is not true, `selectable?.[i] !== false`, and
  the value is a real face. The tap plays `sfx.play('tap')` and `haptics.tap()`, and the die slides to or
  from the held position in 150 ms. Any other tap calls `onWhy?.(i)` and gives the die a 2 px side-to-side
  nudge (120 ms, skipped under reduced motion) with no sound. The tray holds no selection state: `held` is
  controlled by the parent.
- **Captions.** Under a held die: `heldLabel` (default "held"), 11 px, `text-ink-2`, centred, one line,
  truncated. Under a locked die: "kept".
- **Empty.** `dice.length === 0` renders the reserved height and nothing else. Before the first roll, games
  pass `BLANK` values so the tray shows empty slots where the dice will land.
- **Bad input.** Non-integer or out-of-range values are drawn as `BLANK`; in development builds the tray logs
  one `console.warn`. More than 12 dice: the first 12 are drawn and a development warning is logged.

### 4.7 The tumble

**When it starts.** A tumble starts when `rolling` is true and either the tray has just mounted, `rolling` has
just changed from false to true, or `rollId` has changed since the last tumble started. One tumble per
distinct start; re-renders with unchanged `rolling` and `rollId` never restart it.

**Which dice.** The free dice: slots where neither `held[i]` nor `locked[i]` is true and the value is not
`BLANK`. Held and locked dice do not move. If there are no free dice, `onSettled` is called on the next
animation frame and nothing else happens. `HIDDEN` free dice tumble as face-down bodies (no faces flicker).

**Timeline at speed 1×**, for the `j`-th free die (j = 0, 1, 2 …):

| Time | What happens |
|---|---|
| 0 ms | `haptics.light()`; the rattle starts (below); every free die lifts: shadow off, scale 1 → 1.06. |
| 0 → `T_j` | The die spins from its old tilt through `dir × (360 + 90 × (j % 3))` degrees (`dir` = +1 for even j, −1 for odd), ease-out, while hopping: translateY 0 → −14 → 0 → −6 → 0 px. Its face changes every 70 ms to `cosmeticFace(j, tick)`. |
| `T_j = min(500 + 40 × j, 700)` ms | The die shows its real value, lands with a pop (scale 1.12 → 1 over 120 ms), takes its new resting tilt, and plays `sfx.play('place', { volume: 0.35, pitch: 0.9 + 0.06 × j })`. |
| `max(T_j) + 120` ms | `haptics.tap()`; `onSettled()` is called once. With `announce`, the live region reads the roll. |

So one die takes 620 ms in all, five dice 780 ms, six dice 820 ms, with the dice themselves settling between
500 and 700 ms.

- `cosmeticFace(j, tick) = ((j * 7 + tick * 5 + 3) % sides) + 1`, where `sides` is 6 unless a value above 6 is
  on the tray. If it equals the face shown on the previous tick, or it is the last tick and equals the real
  value, add 1 (wrapping to 1). This is a fixed pattern on purpose (law 3).
- **Speed.** All durations are divided by the speed: 2× gives a 250 to 350 ms settle, 0.5× gives 1000 to
  1400 ms. The 70 ms face tick is not scaled.
- **Reduced motion** (`useReducedMotion()` is true): no spin, no hop, no flicker. Free dice cross-fade from
  the old face to the new over 180 ms; `onSettled` at 200 ms; one `sfx.play('place', { volume: 0.3 })`; the
  start haptic only.
- **Speed `'off'`:** the new faces appear at once, no sound, `onSettled` on the next animation frame.
- **Interruptions.** If `rolling` becomes false mid-tumble (Catch-up was skipped), every die jumps to its
  real value, pending sounds are cancelled, and `onSettled` is called if it has not been. If `rollId` changes
  mid-tumble, the current tumble is cancelled without `onSettled` and a new one starts with the new values.
  On unmount all timers are cleared and nothing is called.
- **Implementation.** Use the `motion` package for the transforms (transform and opacity only, so the
  compositor does the work) and `setTimeout` handles kept in a ref for the timeline. No canvas, no game loop.

**`shaking`.** While true and not rolling, free dice wobble in place: rotate ±3° around their tilt, 240 ms
per cycle, faces unchanged. Reduced motion: no wobble; the dice pulse to 70 % opacity and back, 600 ms per
cycle. Taps are ignored while shaking, and so are new `dice`: the tray keeps showing the values it had. This is the only feedback between the tap on Roll and the confirmed
commit.

**The rattle** (`sound.ts`, `playRattle(durationMs, freeDice)`, returns a cancel function). The platform has
no dice sound, so the kit builds one from `sfx.tone`: `ticks = min(4 + 2 × freeDice, 14)` short clicks, click
`k` at time `durationMs × (k / ticks)^0.8 + JITTER[k % 5]` ms with `JITTER = [0, 9, -7, 12, -4]`, frequency
`1700 + 130 × ((k × 5) % 7)` Hz, length 0.02 s, volume 0.18, using the noisiest waveform and shortest decay
`sfx.tone` offers. `durationMs` is the last `T_j` after speed scaling. `sound={false}` skips the rattle and
the landing clicks; haptics are separate and stay. Landing clicks are never closer than 32 ms, whatever the speed: `sfx`
drops a sound that follows the same one within 28 ms.

**The flip** (hidden dice revealed). When a slot's value changes from `HIDDEN` to a real face while the tray
is not rolling, that die flips: scaleX 1 → 0 (110 ms), swap to the face, 0 → 1 (110 ms), slots staggered by
60 ms, one `sfx.play('flip', { volume: 0.4 })` per die. Reduced motion: a 180 ms cross-fade. `onSettled` is
not called for flips.

### 4.8 `RollButton`

- Built from the UI kit: `Button variant="primary" size="lg" block` with a small die glyph (`PipFace value={5}
  size={18}` in the button's text colour) before the text.
- Text is `rollLabel(left, label)`. `left <= 0` disables the button regardless of `disabled`.
- Under the button, the caption (12 px, `text-ink-3`, centred): "A roll can't be taken back." It is part of
  the control on purpose (overview 3.7: reveal actions are labelled as not undoable). `caption={false}` is for
  screens that state it elsewhere in view.
- Accessible name: `"<text>. <caption>"`, for example "Roll · 2 left. A roll can't be taken back."
- On press: `haptics.medium()`, `sfx.play('tap')`, then `onRoll()` once. The button then ignores presses
  until `busy` or `disabled` changes value or 1500 ms pass, whichever is first, so a double tap cannot ask
  for two rolls. (Core's compare-and-set would reject the second commit anyway; this stops the flicker.)
- `busy` shows the Button's `loading` state and keeps the text.
- Games that put the roll on the shell's `TurnBar` primary button instead use `rollLabel()` for its label and
  render `DICE_COPY.rollCaption` next to the tray.

### 4.9 `RollHistory`, `RollsButton`, `DiceSkinPicker`

- **`RollHistory`.** A plain list, one row per roll, `order` default `'newest'`, at most `max` rows (default
  60; when there are more, a last row reads "and N earlier rolls"). Row, left to right: the seat's name
  (`names[seat]`) with the seat marker the UI kit's `Chip` gives it; the ordinal `#n` counted from the first
  roll of the match; the dice as 22 px `Die`s in slot order, kept dice at 70 % opacity with a 10 px lock; and,
  if `highlight` contains the row's `commitNo`, a small "luckiest" tag. Rows are at least 44 px tall. Empty
  list: `DICE_COPY.noRolls` in `text-ink-3`. Each row's accessible text is `describeRoll(...)`.
- **`RollsButton`.** A `Chip` reading `"Rolls · <count>"` (hidden when the count is 0). Opens a `Sheet`
  titled `DICE_COPY.historyTitle` containing `RollHistory` and, below a divider, `DiceSkinPicker`. This sheet
  is the one place in v1 where a member is guaranteed to find the dice style choice.
- **`DiceSkinPicker`.** Heading "Dice style"; three buttons in a row, each a 48 px `Die value={5}` in that
  skin over its name, the current one ringed in `primary` with `aria-pressed`; tapping writes
  `Comfort.diceSkin` through `useComfort()` and plays one 300 ms sample tumble of that die. Below: a `Switch`
  labelled "Show numbers on dice", bound to `useDiceNumerals()`. The choice is the member's own and applies to
  every die that member sees.

### 4.10 Luck arithmetic (`luckStats`)

Definitions, with `s = sides`, `mu = (s + 1) / 2`, `variance = (s² − 1) / 12` (3.5 and 35/12 for six sides):

- **Fresh dice** of a roll: the values at slots where `kept?.[i]` is not true and the value is `>= 1`. Held,
  blank and hidden dice are never counted: they are not new outcomes.
- **Counted roll**: a roll with at least one fresh die. Everything below is per seat over that seat's counted
  rolls, in commit order. The other seat's rolls in between do not interrupt anything.
- `rolls`, `dice`, `sum`, `mean = sum / dice` (null when `dice` is 0), `faces`, and
  `top = faces[s]`.
- `z = (sum − dice × mu) / sqrt(dice × variance)`, or 0 when `dice` is 0.
- **Pair roll**: a counted roll with exactly two fresh dice. `doubles` counts pair rolls whose two fresh dice
  are equal. Expected doubles are `pairRolls / s`.
- **High roll**: fresh sum × 2 > fresh count × (s + 1). **Low roll**: the same with `<`. A roll exactly on the
  middle is neither and ends both kinds of run. `hotRun` is the longest run of consecutive high rolls,
  `coldRun` of low rolls.
- `typicalRun`: let `p` be the mean over the seat's counted rolls of `pHigh(k)`, where `k` is the roll's fresh
  count and `pHigh(k) = (1 − pMid(k)) / 2`, `pMid(k)` being the exact chance that `k` dice sum to exactly
  `k × mu` (0 when `k × (s + 1)` is odd; computed by convolving the single-die distribution). Then
  `typicalRun = rolls` when `rolls < 2`, else `max(1, round(ln(rolls × (1 − p)) / ln(1 / p)))`.
- **Best roll.** With no `rate` option: for each counted roll with 2 to 6 fresh dice, `rarity =
  ofAKindChance(k, m, s)` where `m` is the size of the largest group of equal fresh faces; rolls with one
  fresh die or more than six have `rarity = 1`. The best roll has the lowest rarity; ties go to the higher
  fresh sum, then to the earlier roll. With a `rate` option: the best roll has the highest
  `rate(roll, fresh)`; ties go to the earlier roll; `rarity` is still reported. `ordinal` is the roll's
  1-based position among that seat's counted rolls. `best` is null when the seat has no counted rolls.
- `ofAKindChance(k, m, s)`: the exact chance that at least `m` of `k` dice show the same face. Compute by
  enumerating all `s^k` outcomes when `s^k <= 50 000` (memoised per `k, s`), otherwise return 1.
- `lean = (mean0 − mean1) / sqrt(variance × (1 / dice0 + 1 / dice1))`, or 0 if either seat has no fresh dice.
- `band`: `'thin'` when either seat has fewer than 6 fresh dice; else by `|lean|`: below 0.7 `'even'`, below
  1.6 `'leaned'`, otherwise `'loved'`. `favoured` is the seat with the higher mean for `'leaned'` and
  `'loved'`, else null. (With fair dice about half of all games come out even, about four in ten leaned and
  about one in nine loved.)
- **One-seat games.** If exactly one seat has no counted rolls and the other has at least 6 fresh dice, use
  that seat's `z` in place of `lean` with the same thresholds: `favoured` is that seat when `z >= 0.7`; when
  `z <= −0.7` the band is still `'leaned'` or `'loved'` with `favoured = null`, which the report words as the
  dice being stingy (section 4.11).

Golden values (six sides) for the unit tests:

| Quantity | Value |
|---|---|
| `ofAKindChance(2, 2)` | 6 / 36 |
| `ofAKindChance(3, 2)`, `(3, 3)` | 96 / 216, 6 / 216 |
| `ofAKindChance(4, 2)`, `(4, 3)`, `(4, 4)` | 936 / 1296, 126 / 1296, 6 / 1296 |
| `ofAKindChance(5, 2)` … `(5, 5)` | 7056, 1656, 156, 6, each / 7776 |
| `ofAKindChance(6, 2)` … `(6, 6)` | 45936, 17136, 2436, 186, 6, each / 46656 |
| `pHigh(1)` … `pHigh(6)` | 1/2, 15/36, 1/2, 575/1296, 1/2, 21162/46656 |

Worked example. Seat 0 rolls `[6,6]`, `[5,2]`, `[4,4]`, `[1,3]`; seat 1 rolls `[1,2]`, `[3,3]`, `[2,6]`,
`[1,1]`; no kept dice.

| | Seat 0 | Seat 1 |
|---|---|---|
| rolls / dice / sum | 4 / 8 / 31 | 4 / 8 / 19 |
| mean | 3.875 | 2.375 |
| z | +0.6211 | −1.8632 |
| pairRolls / doubles | 4 / 2 | 4 / 2 |
| high, low pattern | high, middle, high, low | low, low, high, low |
| hotRun / coldRun | 1 / 1 | 1 / 2 |
| typicalRun (p = 15/36) | 1 | 1 |
| best | `[6,6]`, ordinal 1, rarity 1/6 | `[3,3]`, ordinal 2, rarity 1/6 |

`lean = 1.5 / sqrt((35/12) × (1/8 + 1/8)) = 1.7566`, band `'loved'`, favoured seat 0. For thirty single-die
rolls `typicalRun` is 4 (`ln 15 / ln 2 = 3.91`).

### 4.11 The report (`luckReport`)

`luckReport` is formatting over `luckStats`. It returns the core type
`{ headline, lines: { label, values: [string, string], expected? }[] }`, values in seat order.

Default lines, in order:

| Id | Label | Value per seat | `expected` | Shown by default when |
|---|---|---|---|---|
| `dice` | "Dice rolled" | `"<dice>"` | none | always |
| `mean` | "Average pips" | mean rounded to two decimals (`Math.round(mean × 100) / 100`, always two decimal places), or "–" | `mu` with two decimals ("3.50") | always |
| `doubles` | "Doubles" | `"<doubles> of <pairRolls>"`, or "–" with no pair rolls | `"about 1 in <s>"` | `countDoubles` is true, or it is unset and every counted roll of both seats is a pair roll |
| `top` | "Sixes rolled" (six sides) or "Top faces rolled" | `"<top> of <dice>"` | `"about 1 in <s>"` | every counted roll has exactly one fresh die |
| `hot` | "Longest hot run" (`highIsGood`) or "Longest high run" | `"1 roll"` / `"<n> rolls"` | `"<t> or so is normal"`, `t` = the larger `typicalRun` of the two seats | always |
| `cold` | "Longest cold run" / "Longest low run" | as `hot` | as `hot` | only when asked for in `lines` |
| `best` | "Luckiest roll" (`highIsGood` or `rate` given) or "Standout roll" | `diceText(fresh sorted high to low) + " (#<number in the match>)"`, the number `RollHistory` shows, or "–" | none | at least one counted roll has two or more fresh dice, or `rate` is given |

`lines` given: exactly those ids in that order, each still skipped if it has no data for either seat.
With no rolls at all the report is `{ headline: <a 'thin' headline>, lines: [] }`.

Headline: pick the bank by band and options, then the variant
`(dice0 + dice1 + sum0 + sum1) % bank.length`, so both phones always show the same sentence. Substitute
`{name}` with the favoured seat's name; capitalise the first letter of the result (a seat named "the Tide"
may start the sentence). Without `names`, use the bank's nameless variants.

| Bank | Used when |
|---|---|
| `loved` | band `'loved'`, `highIsGood`, a favoured seat, names given |
| `leaned` | band `'leaned'`, `highIsGood`, a favoured seat, names given |
| `even` | band `'even'` |
| `thin` | band `'thin'` |
| `lovedNameless`, `leanedNameless` | as `loved` / `leaned` without names |
| `higher` | the favoured seat's printed average is at or below the expected one, and the bank would be `loved`, `lovedNameless` or `highNeutral` |
| `highNeutral` | `highIsGood` false and band `'leaned'` or `'loved'` (names given: "{name}'s dice ran high tonight.") |
| `stingy` | a one-seat game with `z <= −0.7` |

Tone rules for every headline (section 6 has the examples): luck is something the dice did, never a trait of
a person; no headline says who won or lost, and none uses "unlucky", "cursed", "robbed" or "deserved".

### 4.12 Edge cases

- A roll whose dice are all kept or hidden is not a counted roll; it still appears in `RollHistory`.
- `luckStats([])` returns zeros, null means, `band: 'thin'`, `favoured: null`.
- Mixed dice sizes in one match are not supported in v1: `sides` applies to every roll.
- `kept` shorter than `dice`: missing entries are false.
- A `RollRecord` with seat values other than 0 or 1 is ignored by `luckStats` (development warning).
- `Die` with `held` and `rolling` both true: `rolling` wins visually; the tray never produces this.
- `DiceTray` with `rolling` true and `shaking` true: `rolling` wins.
- Theme change or skin change mid-tumble: the tumble continues; colours update on the next frame.
- Text at 200 % scale: captions wrap is prevented by truncation; the button text may wrap to two lines.

---

## 5. Data model

The kit owns **no production collections** and writes no documents during play. What it defines are shapes
that live inside documents owned by core and the games:

```ts
// Inside a game's engine state (which core stores, sealed when the game has viewFor):
//   cur:  SeedCursor      the Fair Shake cursor; replaced by the one rollDice returns, in the same commit
//   dice: number[]        current tray; BLANK before the first roll; HIDDEN only ever appears in viewFor output
//   held: boolean[]       only if the game commits holds with its roll move
// Inside <game>.turns/{matchId}.{commitNo} (core TurnDoc.move / replayed events):
//   DiceRollEvent         { t: 'roll', seat, dice, kept? }   under 80 bytes for five dice
```

- **Compare-and-set:** every roll, because a roll is a commit made by core's session
  (through the shell's `propose`). The kit itself never writes.
- **Private documents:** none of its own. Solo practice state (with its cursor) is core's private `SoloDoc`.
- **Ephemeral channel traffic:** none of its own. `ghostHeld` is fed from the session's `ghost` move, which
  core carries on `table-core-kit.live.<matchId>` and which is never needed for correctness.
- **Member settings (not private, tiny):**
  - Dice skin: `Comfort.diceSkin` in core's `table-core-kit.comfort/{memberId}`, written only through
    `useComfort()`. Stored value is a `DiceSkinId`; anything else reads as `'pebble'`.
  - Numerals: `useMySetting('table-dice-kit.numerals', false)` from `@/core/services`.
- **Demo only:** the dev bench (section 11.3) uses one document `table-dice-kit.bench/{benchId}` of shape
  `{ cur: SeedCursor; dice: number[]; held: boolean[]; rollNo: number; rolls: RollRecord[] }` (the last 12
  rolls), written with `db.set(..., { ifRev })`. It exists to prove the two-phone behaviour without any game
  and is never read by the app.

---

## 6. Content needed

The kit ships a small amount of copy in `copy.ts`. All of it is freshly written, second person or name-based,
gender-neutral, and follows overview section 8.

**Headline banks** for `luckReport`: 9 banks, 39 lines in total: `loved` 6, `leaned` 6, `even` 6, `thin` 3,
`lovedNameless` 3, `leanedNameless` 3, `higher` 5 (three with `{name}`, two nameless), `highNeutral` 4 (two with
`{name}`, two nameless), `stingy` 3. Each
line is one sentence of at most 60 characters after a ten-character name is substituted, so it fits one or
two lines on a 360 px result card. Examples (the builder writes the rest in the same voice):

| Bank | Example |
|---|---|
| `loved` | "The dice loved {name} tonight." |
| `loved` | "The dice had a favourite, and it was {name}." |
| `loved` | "{name} and the dice were thick as thieves." |
| `leaned` | "The dice leaned {name}'s way, just a little." |
| `leaned` | "A small nod from the dice to {name}." |
| `even` | "The dice were even-handed tonight." |
| `even` | "Level dice. Nobody can blame the pebbles." |
| `thin` | "Too few rolls to gossip about the dice." |
| `lovedNameless` | "The dice played favourites tonight." |
| `higher` | "{name} had the higher dice of the two." |
| `stingy` | "The dice were in a mood tonight. It happens." |

**Fixed strings** (final wording): the six `DICE_COPY` entries in section 3.3; the line labels and expected
phrases in section 4.11; "Dice style"; "Show numbers on dice"; "luckiest" (history tag); "and N earlier
rolls"; "Rolls · N".

**Skins** (three, final):

| Id | Name | Blurb | body | shade | edge | pip | Texture |
|---|---|---|---|---|---|---|---|
| `pebble` | Pebble | "Smooth stones from the shallows. The house dice." | `#ECE5D8` | `#D8CFBF` | `#B8AD99` | `#2F3A40` | speckle |
| `shell` | Shell | "Cream scallop with coral pips." | `#FBEFE3` | `#F1D8C3` | `#D9B79C` | `#9A332B` | ridges |
| `seaglass` | Sea glass | "Tumbled green glass, frosted at the edges." | `#C4E8DD` | `#9ED4C6` | `#6FB5A5` | `#14484A` | frost |

These are artwork colours (like an otter's fur), not interface chrome, so they are literal values and the
same in both themes; everything around the dice (rings, badges, captions, the tray) uses semantic tokens. The
values are starting points: a unit test requires a contrast ratio of at least 4.5 : 1 between `pip` and both
`body` and `shade` for every skin, and the builder adjusts a colour if the test says so.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

The kit grants nothing, notifies nobody, posts nothing and records no stats. Rewards, the feed and stats for
a finished match belong to core's result pipeline (overview 5.2), and feats such as "five of a kind" belong
to the game that knows what they mean.

What the kit contributes to that pipeline:

- `luckReport` is the `luck` panel of the shell's `ResultCard` for every dice game (`TableGameDef.luck`).
- `collectRolls` and `RollHistory` give the shell's Fair Shake card its roll list (the `children` of
  `FairShakeCard`), with the luckiest rolls marked through `highlight`.
- `countFaces`, `sumDice` and `isDoubles` are what games use to detect their own feats.

Rolling is never rewarded by itself and the kit must not add anything that would make extra rolls worth
currency.

---

## 8. Juice and delight

- **The tumble** is the kit's signature moment: dice lift, spin opposite ways, hop twice and land one after
  another, left to right, each with its own slightly higher click, like dice coming to rest on wood.
- **The rattle** gets busier with more dice (6 clicks for one die, 14 for five or more) and thins out toward
  the end, so you can hear a roll settling without looking.
- **Haptics:** medium on the Roll press, light as the dice lift, a tap as the last one lands, a tap for each
  hold. Watching your partner's roll in Catch-up gives the same light pair, so their roll is felt too.
- **Holds click.** A held die straightens, drops into the groove, and its lock badge scales in from 0 to 1 in
  150 ms with `sfx.play('tap', { pitch: 1.2 })`; releasing plays the same at pitch 0.9.
- **Askew on purpose.** Free dice rest a few degrees off square, different for every roll, the same on both
  phones. Kept dice line up neatly. At a glance the tray reads "these are settled, those are still in play".
- **Partner ghost.** While both are present, the dashed ring on the dice your partner is thinking of keeping
  makes a slow turn feel shared rather than hidden.
- **The reveal.** Hidden dice flip over one by one, 60 ms apart.
- **Skins feel different:** pebble is matte and speckled, shell has fan ridges and coral pips, sea glass has a
  frosted inner edge. Picking one tumbles a sample die so the choice is felt, not read.
- **Otter cameos** stay with the shell (the roller's otter sits in the turn bar and Catch-up); the kit's
  `RollHistory` shows who rolled each line by name and seat marker. The kit adds no mascot of its own.
- **Restraint:** no confetti, no screen shake and no celebration from the kit, whatever was rolled. A game
  decides what a roll means and celebrates through the platform's `celebrate`.

---

## 9. Accessibility and settings

- **Never colour alone.** Held is position + lock badge + ring + the word "held". Locked adds dimming and the
  word "kept". Hidden and blank dice have their own shapes.
- **Real buttons.** A tappable die is a `<button>` with `aria-pressed={held}`, at least 44 px square (the
  layout guarantees it for up to six dice at 314 px and wider), with a visible focus ring. Space and Enter
  toggle it.
- **Labels.** Die: `"die <i + 1>, showing <value>"` plus `", held"` or `", kept"`; hidden: `"die <i + 1>,
  hidden"`; blank: `"die <i + 1>, empty"`. The tray is a `role="group"` named by `label`. `PipFace` is
  `role="img"` named `"<value> pips"` or `"blank"`, or `aria-hidden` with `decorative`.
- **Announcements.** Inside the table shell the move log already announces each roll from the game's
  `describe` (use `describeRoll`), so the tray's own live region is off by default. With `announce`, it reads
  `"Rolled 6, 6, 3. Held: 6, 6."` once per settle.
- **Reduced motion** (device or in-app preference): cross-fades instead of tumbles, flips and nudges, as
  specified in 4.7. **Animation speed** follows the member's comfort setting (0.5×, 1×, 2×, off).
- **Sound and haptics** go only through `@/core/fx`, so each follows its own device preference independently.
- **Show numbers on dice** (off by default): a numeral on every face, for anyone who finds pips slow to read.
- **Contrast.** Pips against the die body pass 4.5 : 1 for every skin (tested). Rings and badges use
  `primary` and `accent` tokens, which the design system keeps legible in both themes.
- **Text scale.** Captions and labels use relative units and survive 200 % text; the dice themselves are sized
  by the layout, and the numerals option covers low vision.
- **Left-handed layout** does not change the tray (dice stay in slot order); the roll button is full width.
- **No time pressure** anywhere in the kit: nothing expires, auto-rolls or auto-holds.

Settings owned or used by the kit: dice skin (per member, core comfort), numerals (per member, kit setting).
Both are reached through `DiceSkinPicker`.

---

## 10. Acceptance checklist

1. `rollDice(cur, 5)` called twice with the same cursor returns identical dice and identical next cursors,
   and never mutates its argument.
2. Rolling 2 then 3 dice from a cursor gives the same five values as rolling 5 at once.
3. `rollDice` returns only whole numbers in `1..sides`; `count` 0 returns `[]` and the same cursor; bad
   `count` or `sides` throw `RangeError` with the messages in 4.2.
4. Distribution: over 60 000 six-sided dice from one fixed seed the chi-square statistic against uniform is
   below 20.52 (5 degrees of freedom); over 36 000 pairs the doubles count is within 6000 ± 220; the
   chi-square of consecutive-value pairs is below 66.62 (35 degrees of freedom); the first five dice of 200
   different seeds are uniform by the same 20.52 bound.
5. `rerollUnheld` draws exactly as many values as there are unheld slots, fills them in ascending slot order,
   leaves held values untouched, and returns the same cursor when everything is held.
6. `luckStats` reproduces every number of the worked example in 4.10, and `ofAKindChance` and `pHigh` match
   the golden table exactly.
7. `luckReport` for the worked example with `names: ['Sam', 'Robin']` has a `loved` headline containing
   "Sam", and the lines "Dice rolled 8 | 8", "Average pips 3.88 | 2.38 (expected 3.50)", "Doubles 2 of 4 |
   2 of 4", "Longest hot run 1 roll | 1 roll", "Luckiest roll 6·6 (#1) | 3·3 (#4)". The same call
   on the same rolls returns the same headline every time.
8. Kept, blank and hidden dice are excluded from every luck number; a match with fewer than six fresh dice
   for either seat gets a `thin` headline.
9. Every skin passes the 4.5 : 1 pip contrast test against body and shade.
10. `Die` renders the pip layouts of 4.5 for 0 to 9, a numeral above 9, a face-down body for `HIDDEN`, and a
    dashed slot for `BLANK`; `PipFace` renders pips only, in `currentColor`.
11. A held die shows the lock badge, the ring, the 8 px drop and the caption, and exposes `aria-pressed`; the
    tray's height does not change when holds are toggled; dice never change slot.
12. At 360 px wide, trays of 1 to 6 dice fit on one row with every die at least 44 px and no horizontal
    scroll, in both themes and all three skins (checked in screenshots).
13. A tumble moves only free dice, settles them between 500 and 700 ms at speed 1×, calls `onSettled` exactly
    once, and never restarts on re-render. Skipping (`rolling` → false) jumps to the final faces and still
    calls `onSettled` once.
14. With reduced motion the tumble is a cross-fade of at most 200 ms; with speed `'off'` it is instant; with
    device sound off there is no rattle; with haptics off there is no vibration.
15. `RollButton` shows "Roll · 2 left", the caption "A roll can't be taken back.", disables itself at 0
    left, and calls `onRoll` once for a rapid double tap.
16. No file in the kit references `Math.random`, `Date.now`, `AudioContext` or `navigator.vibrate` (checked
    by a test that scans the kit's source files).
17. **Two phones (dev bench, `e2e.play.mjs`):** A taps Roll; A's dice settle; B's tray shows the same five
    values in the same slots. A holds dice 1 and 3 and rolls again: on both phones slots 1 and 3 keep their
    values and locks, and the other three match between phones. B reloads the page and sees the same dice and
    holds without a new roll. A and B tap Roll at the same moment on a fresh bench: exactly one roll is
    recorded, both phones show it, and the roll count rises by one.
18. **Skin and numerals:** A opens Rolls, picks Sea glass and switches numbers on; A's dice change at once; B's
    dice do not change; after A reloads, A's choices are still there.
19. `RollHistory` lists the bench's rolls newest first with kept dice dimmed, and shows the empty line before
    the first roll.
20. `node scripts/check.mjs table-dice-kit` is clean and the kit's `README.md` documents every export with an
    example.

---

## 11. Build notes

### 11.1 Size and files

M, about 1 200 lines without tests.

```
src/kits/table-dice-kit/
  index.ts            the public exports of section 3, nothing else
  types.ts            RollRecord, DiceRollEvent, DiceSkin, LuckOptions, LuckStats, constants     (land first)
  dice.ts             rollDice, rerollUnheld, sumDice, countFaces, isDoubles                      ~90
  records.ts          rollEvent, collectRolls, diceText, describeRoll, rollLabel                 ~110
  luck.ts             ofAKindChance, pHigh, luckStats                                            ~220
  report.ts           luckReport (formatting only)                                               ~110
  copy.ts             DICE_COPY, headline banks, labels                                           ~80
  skins.ts            DICE_SKINS, diceSkin, contrast helper, useMyDiceSkin, useDiceNumerals        ~80
  PipFace.tsx         pip table + SVG                                                             ~60
  Die.tsx             body, textures, states, badge, numerals                                    ~170
  DiceTray.tsx        layout, taps, tumble timeline, flip, live region                           ~260
  sound.ts            playRattle and the landing clicks over @/core/fx                            ~50
  RollButton.tsx                                                                                  ~60
  RollHistory.tsx     RollHistory, RollsButton                                                   ~120
  DiceSkinPicker.tsx                                                                              ~60
  dice.test.ts  records.test.ts  luck.test.ts  report.test.ts  skins.test.ts  source.test.ts
  dev/demo.html, dev/bench.tsx    the two-phone bench (11.3)
  e2e.play.mjs        checklist items 17 to 19
  README.md
```

Wave 0 rule (overview section 7): land `types.ts` and an `index.ts` that exports every name in section 3 on
day one, so dice games compile against the kit while it is being finished. Build order after that: `dice.ts`
with tests, `PipFace` and `Die`, `DiceTray` at rest, the tumble, `RollButton`, `luck.ts` and `report.ts`,
skins and picker, history, bench.

### 11.2 Pure units that need unit tests

- `dice.ts`: checklist 1 to 5. The distribution tests use fixed seeds, so they are deterministic, not flaky;
  if a chosen seed fails a bound that a fair generator fails once in a thousand tries, try three other seeds
  before suspecting `nextInts`, then report it to the core owner.
- `luck.ts`: the golden table, the worked example, empty input, all-kept rolls, one-seat games, a single-die
  game (`top` line data, `rarity` 1), `rate` override, eight-sided dice (`pHigh(2, 8) = 7/16`).
- `report.ts`: line selection rules, rounding ("3.88", "3.50"), headline bank choice for every band with and
  without names and with `highIsGood: false`, determinism, capitalisation when the name is "the Tide".
- `records.ts`: `collectRolls` default and custom pick, seat fallback order, `describeRoll` grammar for 1, 2
  and 5 dice with and without kept dice and with hidden dice, `rollLabel` for undefined, 2, 0.
- `skins.ts`: contrast of every skin; `diceSkin('nonsense')` is pebble.
- `source.test.ts`: checklist 16.
- The tumble timeline is worth one test with fake timers: free dice only, `onSettled` once, skip path.

### 11.3 The dev bench

Kits have no route, so the kit ships a small standalone page (as other kits with UI do; read
`scripts/play.mjs` for how a kit's `dev/demo.html` is opened on two phones). The bench is one screen: a title,
a `DiceTray` of five dice, a `RollButton` with three rolls per "turn" and a "New turn" button, a
`RollsButton`, and the `luckReport` of the bench's rolls rendered as plain text. Its state is the single
document in section 5, created with `newSeed(benchId)` from core and advanced with `rollDice` /
`rerollUnheld` under `ifRev`; on `ConflictError` it re-reads and does nothing (the other phone's roll stands).
Rolls are attributed to seat 0 for the first member and seat 1 for the second. This is the whole two-phone
proof for the kit and the fastest way to look at the dice at phone size in both themes.

### 11.4 Dependencies that may not be ready

None any more. `table-core-kit` is built with `nextInts` and `useComfort`; checklist 1 to 4 run against the real one.

### 11.5 Requests to other owners (none block v1; file them under `docs/requests/` when building)

1. **Shell:** names for `luck`. Answered: `luck(turns, final, names)`.
2. **Shell:** a slot in `ComfortSheet` for `DiceSkinPicker`. Answered: `comfort.extra`; the picker also stays in `RollsButton`'s sheet.
3. **FX owner:** a built-in `sfx.play('dice')` rattle. **Open.** Until then the kit synthesises one from `sfx.tone`.
4. **Core:** `nextInts` uses rejection sampling, and splitting a draw does not change the values (4.2). Confirmed.
5. **Core:** a roll must not be in `session.view` before the server has it. Specified in Core 4.5 step 8; until core's code
   follows, the shell's gate and the tray's `shaking` rule give the same picture.

### 11.6 Risks

- **A view shows a roll before its commit lands.** This would bring back the "I saw a six and then it
  changed" complaint. Core 4.5 step 8, the shell's gate, law 2 and usage example B are the guard; reviewers of dice games should check that
  `DiceTray.dice` is fed only from the session view or from played events.
- **Tumble restarts.** React re-renders during a tumble must not restart it; key the effect on `rollId` and
  the rising edge of `rolling` only, and keep timers in a ref.
- **Six dice on a 360 px screen** leave 46 px per die. Check holds, badges and captions at that size first.
- **Rattle quality** depends on what `sfx.tone` can do. If it sounds like beeps rather than clicks, lower the
  volume to 0.1 and rely on the landing clicks; do not reach for WebAudio.
- **Luck wording in games where high pips are not good.** Those games must pass `highIsGood: false` or a
  `rate` function; the default assumes more pips is luckier.
- **Honesty limit.** Sealed is not secret (overview 3.5): a partner with developer tools could compute the
  next values. The kit makes rolls consistent, unrepeatable and checkable; it does not make them
  unpredictable to someone who goes looking, and no copy in the kit may claim that it does.

### 11.7 v1 and later

**v1 (must ship):** `rollDice`, `rerollUnheld`, the small helpers, `rollEvent`, `collectRolls`, text helpers,
`Die` (all states, three skins, numerals), `PipFace` (0 to 9), `DiceTray` (layout, holds, locked, ghost ring,
shaking, tumble, flip, reduced-motion and speed variants, rattle and haptics), `RollButton`, `luckStats`,
`luckReport`, `DICE_SKINS`, `DiceSkinPicker`, and the plain `RollHistory` with `RollsButton`.

One deliberate difference from the architect's brief: it lists `RollHistory` under "later". A plain list
version is in v1 here because overview 4.6 exports it for games to compile against, the Fair Shake card needs
a roll list, and the sheet it lives in is where the skin picker is found. It is about 120 lines. If time runs
out, cut in this order: the ghost ring, the flip, the `cold` and `top` lines.

**Later:**

- `RollHistory` extras: per-seat filter, tap a row to jump the match replay to that commit, reactions on a
  roll, a face-count bar chart per seat ("how many of each face").
- More skins (driftwood, coral, moonstone) and skins as Cove goods (overview 5.4); an emblem in place of the
  single pip on the one face (paw, scallop, star).
- A cup-lift reveal for Liar's Dice: a woven cup covers each seat's dice, rattles during the roll, and lifts
  on a challenge; the flip in 4.7 is the v1 stand-in.
- Showing each roll in the roller's own skin on both phones ("Robin's shell dice"), once core exposes the
  partner's comfort settings.
- Mixed dice sizes in one match, and a per-roll `sides` on `RollRecord`.
- "Luck versus choices": compare each roll's outcome with what the Tide would have done with it (overview
  section 9, analysis).
- Two-party seed shaking and any server-stamped randomness, which arrive behind core's `SeedCursor` with no
  change to this kit's API.

### 11.8 Changes

**26 December 2026 (review; the kit is built, and its code needs no change).**

1. Usage example B goes through the shell (`propose`, `session.busy`, the `ghost` prop), uses the match's roll count as `rollId`, and finishes batches that hold no
   roll. The old one called `session.play`, which a View must not do. Example C passes the names.
2. The fork label is `'cup-' + round + '-' + seat` (2.4). A game that already deals with another label keeps it: changing
   the label changes the dice of running matches.
3. While `shaking`, the tray ignores new `dice` (4.7), as built.
4. 11.4 and 11.5 say what is answered. Only the `dice` sound is open.
