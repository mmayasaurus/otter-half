# arcade-seaglass-kit: the Sea Glass Engine

A 7 by 8 match-three with a drifting row, as a pure engine plus the board that shows it. Used by
`arcade-seaglass-voyage`, `arcade-seaglass-duel` (Tug of Tides) and the Daily Dip's score run. The kit has no collections, posts
nothing and grants nothing. Import only from `@/kits/arcade-seaglass-kit`.

- Rules, levels, bot and codec load in plain Node (no `@/core` at run time).
- Board index is `row * 7 + col`, row 0 at the top.
- Everything is deterministic: the same level, seed and moves give the same board, score and steps everywhere.

## Quick start: a solo level

```tsx
import {
  comfortMoves, CurrentMarker, MovesPill, ObjectiveBar, serializeState, sgSeed, starsFor, SwapBoard, useSwapGame, VOYAGE_LEVELS,
} from '@/kits/arcade-seaglass-kit';

// Render as <Level key={`${n}:${attempt}`} … /> so that a new level or attempt starts a new game.
function Level({ n, attempt }: { n: number; attempt: string }) {
  const base = VOYAGE_LEVELS[n - 1];
  const level = useMemo(() => ({ ...base, moves: comfortMoves(base, 'calm') }), [base]);
  const game = useSwapGame(level, sgSeed(base.id, attempt), {
    onResolved: ({ state }) => save(serializeState(state)),   // at once; the animation is still to come
  });
  const { hud } = game;                                       // what to show; `game.state` is what to save
  return (
    <>
      <ObjectiveBar state={hud} />
      <MovesPill movesLeft={hud.movesLeft} />
      {level.current && <CurrentMarker spec={level.current} movesUntil={hud.currentIn} />}
      <SwapBoard {...game.boardProps} onBeat={cheer} />
      {hud.status === 'won' && <Result stars={Math.max(1, starsFor(level, hud.score))} />}
    </>
  );
}
```

**`state` or `hud`.** The rules are done the moment a swap is made, so `game.state` already holds the final score
while the cascade is still playing. `game.hud` is the same board as a player should hear about it: the swap and the
current's countdown are spent at once, but score, goals and `status` land when the animation has finished. Show
`hud`; save, send and play `state`. Since those numbers land while the player may already be on the next swap, keep
the HUD's height fixed (give `CurrentMarker` a line of its own): a line that wraps moves the board under the finger.

A win always shows at least one star, hence the `Math.max`. Never pass your own `onStepsDone` after spreading
`boardProps`: it replaces the hook's, and `game.animating` stays `true` for ever. Watch `game.animating` instead.

Give the board the full screen width (`<Screen padded={false}>`): cells are then 49 px on a 360 px phone. It
sizes itself from its width, 7 by 8 cells plus a 6 px frame.

## Quick start: a board shared by two phones

Send `{ move, packed }`. The other phone resolves the move itself, so it can animate, and trusts `packed`.

```ts
const result = applyMove(state, move);
if (!result.tally.valid) return;                               // costs nothing, sends nothing
publish({ move, packed: serializeState(result.state) });

// on the other phone
const again = applyMove(mine, move);
if (serializeState(again.state) === packed) game.load(again.state, again.steps);   // same cascade
else game.load(packed);                                        // drifted or missed a move: adopt, no animation
```

`deserializeState` throws `SgCodecError` (`reason`: `'format' | 'rules-version' | 'level'`) for a damaged string or
another rules version. `'format'` covers cells the level cannot have (an empty cell, a hole in the wrong place, a
colour too many), but there is no checksum: damage that spells another possible board is not noticed. Catch it and close that board kindly. `useSwapGame({ initial })` and `game.load` throw the same
error when given a string, so unpack a stored string yourself first when it may be old.

## API

### Engine

```ts
createState(level: LevelDef, seed: number): SgState
applyMove(state: SgState, move: Move): { state: SgState; steps: Step[]; tally: MoveTally }
isLegalMove(state: SgState, move: Move): boolean
legalMoves(state: SgState): Move[]
hintMove(state: SgState): Move | null
objectiveStatus(state: SgState): ObjectiveStatus[]             // { objective, done, goal, met }
starsFor(level: LevelDef, score: number): 0 | 1 | 2 | 3
replay(level: LevelDef, seed: number, moves: readonly Move[]): SgState   // throws on an invalid move
withExtraMoves(state: SgState, extra: number): SgState         // a rescue; reopens a lost board
sgSeed(...parts: Array<string | number>): number               // uint32
sgRng(seed: number): BotRng
```

`applyMove` never changes its input. An invalid move returns the same `state` object, one `invalid` step and
`tally.valid === false`. Constants: `SG_SIZE`, `SG_CELLS`, `SG_GLASS`, `SG_POINTS`, `NO_GLASS`,
`SG_RULES_VERSION`, `SG_LEVELS_VERSION`.

```ts
import { applyMove, freePlayLevel, createState, legalMoves } from '@/kits/arcade-seaglass-kit';
const start = createState(freePlayLevel(33, 15), 33);
const { state, tally } = applyMove(start, legalMoves(start)[0]);
state.movesMade;                                  // 1
tally.points === state.score - start.score;       // true
```

### Stored boards

```ts
serializeState(state: SgState): string            // under 1,000 characters, safe in a document field
deserializeState(packed: string, level?: LevelDef): SgState   // a supplied level must match the stored one
```

An unchanged bundled, generated or free-play level is stored by id. Any other level, comfort-adjusted moves
included, is stored inline, so the string always rebuilds the exact level.

### Levels and the bot

```ts
VOYAGE_LEVELS: readonly LevelDef[]                             // 120, 'v-001' to 'v-120', calibrated
generateLevel(index: number, seed: number): LevelDef           // beyond 120; moves and stars are first guesses
freePlayLevel(seed: number, moves: number): LevelDef           // five glasses, a current, no goals; ends as 'won'
comfortMoves(level: LevelDef, comfort: 'calm' | 'rolling' | 'choppy'): number
validateLevel(level: LevelDef): string[]                       // [] when valid
calibrateLevel(level, runs?, { skill?, seedBase?, moveCap? }?): Calibration   // slow; builds and tests only
botMove(state, rng: BotRng, skill: number, { glassWeight? }?): Move           // skill 0 to 1; throws when not playing
parseLevelArt(rows, rest): LevelDef
stateFromArt(rows, { level?, floor?, movesLeft?, rng? }?): SgState
```

`glassWeight` is one number per glass: positive to collect it, negative to avoid it.

### Components

```tsx
<SwapBoard state onMove
  steps? stepsKey? disabled? hintAfterMs? hintMove? tintFor? tintColors? onStepsDone? onBeat? className? />
<ObjectiveBar state compact? />      // counts down and ticks; on a score run it shows the score
<MovesPill movesLeft label? />       // '12 swaps', '3 swaps left', 'last swap made'
<CurrentMarker spec movesUntil />    // 'Row 5', arrow, pips; amber at 1, and at 0 while the row is about to go
<SgSettingsRows />                   // 'Show hints', 'Bigger glyphs', for the pause sheet
useSgPrefs(): { hints: boolean; bigGlyphs: boolean }
useSwapGame(level, seed, { initial?, onResolved? }?): SwapGame
```

`SwapGame`: `state, hud, moves, lastTally, totals, animating, play(move), load(next, steps?), restart(seed?),
boardProps`. `load` clears `moves` (the log no longer starts at the seed) and keeps `totals`; `restart` clears both.

What the board does by itself:

- **Input.** Swipe, tap then tap, or keyboard (arrows, Enter or Space, Escape). It only reports a gesture through
  `onMove`; call `applyMove` (or use `useSwapGame`, which does).
- **Steps.** `steps` play once per `stepsKey`, from the board the last ones ended on. `useSwapGame` joins moves
  that land in one tick into one list, so none is skipped; if you keep the board yourself, do the same (append the
  lists) or the board shows the result without acting it out. A new `state` without new steps is shown at once. A touch during a
  cascade finishes it within 150 ms, and the swipe counts.
- **Feedback.** Sounds, haptics, score pops, shake, hints and the spoken result of each move. `onBeat` reports
  `chain3, chain5, special, combo, current, reshuffle, won, lost` for the HUD otter.
- **Hint.** After `hintAfterMs` (7000; `null` turns it off) `hintMove(state)` leans together. Pass `hintMove` to
  show another pair, or `null` for none. The member's "Show hints" preference always wins.
- **Ownership rims.** `tintFor(glass)` returns `'mine'` (solid ring, notch), `'theirs'` (dashed) or `null`.
  `tintColors` takes any CSS colour, `var(--…)` included.

Copy: `SG_HOWTO` (seven steps), `objectiveLabel(objective)`, `describeCell(state, index)`.

## Do and don't

- Don't show stars for a score run: random play passes all three thresholds. Compare scores.
- Do save from `onResolved`, and show results when `animating` turns false.
- Do memoise a `level` you build in render, and give `useSwapGame` a `key` when the level changes: it reads
  `level` and `seed` at mount and on `restart()`.
- Don't adjust `freePlayLevel` moves for comfort: score runs are the same for both partners.
- Don't build an `SgState` by hand; use `createState`, `stateFromArt` or `deserializeState`.
- Don't change rules, the generator, the ramp or the bot without rebuilding the levels. After release, bump
  `SG_RULES_VERSION` when a seed plus moves would give a different result, and only append levels.

## Tests

`node scripts/check.mjs arcade-seaglass-kit` plays a sample of bot games, because the machine is shared. After
touching rules, levels, the bot or the timeline, play the counts the spec asks for (200 settled games, 100 replays,
500 oracle boards, the 0.07 band check):

```bash
SG_FULL=1 ./node_modules/.bin/vitest run src/kits/arcade-seaglass-kit/
```

## Rebuilding the levels

```bash
SG_BUILD=1 ./node_modules/.bin/vitest run src/kits/arcade-seaglass-kit/levels/build-levels.test.ts
```

Writes `levels/levels.generated.ts` (about 12 minutes on a busy machine). `SG_QUICK=1` as well plays 60 games
a level and only writes the table, `.tmp/arcade-seaglass-kit/levels-table.txt`.

## Looking at it

- `/src/kits/arcade-seaglass-kit/dev/demo.html` on the Vite server (`sandbox.html` is the same page). Query:
  `level=1..120|free|zoo`, `seed`, `theme`, `tint=1`, `calm=1`, `bare=1`, `at=due|last|win|end`, `hint=<ms>`.
- `node scripts/play.mjs arcade-seaglass-kit` runs `dev/two-phones.play.mjs` on two phones.

## Where this differs from the spec

- `useSwapGame` also returns `hud`, which the spec's example does not use yet (see above).
- `stateFromArt` takes the level's `mask` from the holes drawn, so a drawn board can be packed and unpacked.
- The current's row stays lit until it has drifted, and lights up only when the cascade before it is over.
- `stepsKey` defaults to `state.movesMade`, and also replays for each new list that starts with an `invalid` step,
  because an invalid move does not change `movesMade`.
- At `currentIn === 1` the row's end tabs pulse twice and stay highlighted, and the row stays leaned 2 px. The
  Moonstone shimmers only while something else moves. Endless motion would break "zero frames at rest".
- Under calm effects a hint rings the two pieces instead of leaning them.
- Levels 1 to 5 use smaller first-guess move counts than the ramp's formula; the formula made them too long.
- The board draws on demand through `GameCanvas`'s surface instead of its frame loop, for the same zero-frame rule.
- A blocker or anchor level guarantees its new piece on its introduction level (14, 25, 35) and may skip it later.

Built from the "next" list as well: kelp, anchors, special pairs, the finale, keyboard and screen reader. Not
built (the spec's "later"): new blockers, timed levels, colour weights, a bot that sees the current coming, a
partner's finger, a level editor.
