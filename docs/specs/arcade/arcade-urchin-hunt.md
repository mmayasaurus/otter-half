# Urchin Hunt — `arcade-urchin-hunt`

Kind: feature · Size: M (upper end) · Priority: 1 · Depends on: `arcade-kit`, `arcade-board-kit`
Platform: `@/core/sdk`, `@/core/ui`, `@/core/fx`, `@/core/gamekit`, `@/core/services`, `@/core/match`, `@/core/nav`
Genre word in UI: **sweeper**. `RULES_VERSION = 1`.

Binding references: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/arcade/_overview.md`. Where a kit or core
API named here differs from the owner's reference in `docs/api/*.md` or a kit `README.md`, the reference wins;
the behaviour described here does not change.

Vocabulary used throughout (ours; keep it in UI and in code): **pool** (a board), **dip** (reveal a cell),
**kelp** (a marker planted on a suspected urchin), **ouch** (dipping on an urchin in a pool mode), **tide time**
(co-op clock), **sonar ping**, **low-tide patch** and **second splash** (the two free openings in The Hunt).
Never use the words mine, bomb, flag-as-in-war, explode, lives, game over, lose. In code the hazard is `urchin`
(the identifier `mine` is reserved for "mine versus theirs").

---

## 1. Summary and fantasy

A tide pool at low water, covered in sand. Somewhere under it, sleepy urchins are napping, and numbers on the
pool floor say how many are dozing next door. Two otters work it out together: in the **Shared Pool** they open
one board side by side or hours apart, with three shared "ouches" before the tide comes back in; in **The Hunt**
the goal flips and they take tiny turns trying to *find* urchins before the other does, each with one sonar
ping. Nobody explodes and nothing is ever a coin flip: every pool is generated so that it can be finished by
reasoning alone.

---

## 2. Modes and two-player model

| Mode (id) | Model | Board | Goal | Where state lives |
|---|---|---|---|---|
| **Solo pool** (`solo`) | solo | Puddle 8×10 · Lagoon 10×12 · Deep Pool 12×14 | Open every safe cell | Local, with a private save document |
| **Quick Dip** (`quick`, variant `solo10`) | solo, async duel, Daily Dip | Seeded 10×10 | Lowest time | Local + `submitRun` |
| **Shared Pool** (`pool`) | async co-op, live co-op when both are in | Same three sizes | Open every safe cell together within 3 ouches | Pool document + append-only move log |
| **The Hunt** (`hunt`) | async alternating turns (Match kit), versus the otter bot | 10×12, 29 urchins | First to find 15 urchins | One Match kit document |

Exactly what each partner sees and does:

- **Shared Pool, both in the pool.** Both phones show the same board. Either partner dips or plants kelp at any
  moment; there are no turns. A move is written as one small log document, appears instantly on the tapping
  phone and within about a second on the other, where the newly opened cells ripple in the mover's colour and
  a paw print sits on their last cell for two seconds. A chip in the HUD says "Sam is here". Kelp markers carry
  their planter's colour. (Finger-following live cursors are the first "next" item, section 11.)
- **Shared Pool, apart.** The pool persists indefinitely. Whoever opens it sees the current board, a toast such
  as "Sam opened 14 cells while you were away", and those cells tinted for three seconds. They can make any
  number of moves, online or offline; offline moves are queued by the SDK and merge when the phone reconnects.
- **The Hunt.** One partner at a time. On your turn you dip one cell; a found urchin scores and you dip again,
  a safe cell shows its number and passes the turn. The Match kit sends "your turn" and stores everything, so
  turns can be seconds or days apart. The waiting partner sees the board read-only, with a recap of the last
  turn when it comes back to them.
- **Partner away or not yet paired.** Solo pools and Quick Dip are always available and work offline. An open
  Shared Pool can be advanced alone. A hunt turn can be taken whenever it is yours; otherwise start a hunt
  against the otter bot (three levels). With `usePartner() === null`, the Shared Pool and "Hunt with partner"
  cards render inside `PartnerGate`; solo, Quick Dip and the bot hunt work.
- **No connection.** Solo, Quick Dip and moves on an already-open Shared Pool work offline. Hunt moves use
  compare-and-set and need the server: the board stays viewable and a banner says "You're offline. Your turn
  will keep."

Comfort levels are per member and openly shown (section 4.9). In the Shared Pool each partner's comfort level
affects only their own phone's helpers; the board and the team's ouch allowance are the same for both.

---

## 3. Screens and flows

Routes (all below `/f/arcade-urchin-hunt`):

| Path | Screen |
|---|---|
| `/` | Lobby. Launch parameters are read with `useArcadeLaunch('arcade-urchin-hunt', RULES_VERSION)`. Redirects with `replace` when one is present: `?daily=<raftDay>` → `/run?daily=…`; `?challenge=<id>` → `/run?challenge=…`; `?match=<id>` → `/hunt/m/<id>`; `?mode=solo\|quick\|pool\|hunt` → `/solo`, `/run`, `/pools`, `/hunt` |
| `/solo` | Size picker; `/solo/:size` (`s`, `m`, `l`) a solo pool |
| `/run` | Quick Dip. No parameter = free run with a new seed; `?daily=`, `?challenge=` use the kit's seed |
| `/pools` | Shared pools list; `/pool/new/:size` an unfilled pool; `/pool/:poolId` a shared pool |
| `/hunt` | Hunt lobby (Match kit); `/hunt/m/:matchId` a hunt |

### 3.1 Lobby (`/`)

`<ArcadeLobby gameId="arcade-urchin-hunt" modes={…} hero={…} extras={…} howTo={…} describeComfort={…} />`.

- Hero strip: a code-drawn tide pool with two urchins asleep and both otters peering in (member colours).
- Mode cards, in this order:
  1. **Shared Pool** (`async-coop`): blurb "One pool, two otters. Open it together, now or later."
     Badge: "Sam is here" when the partner is inside a pool, else "N open" when pools are open. → `/pools`.
  2. **The Hunt** (`async-turns`): blurb "Take turns. Find an urchin, dip again. First to 15."
     Badge: "Your turn" when any hunt waits on me. → `/hunt`.
  3. **Solo pool** (`solo`): blurb "A quiet pool of your own, three sizes." → `/solo`.
  4. **Quick Dip** (`solo`): blurb "A timed 10×10. Send it as a challenge." → `/run`.
- `extras`: a "Joint best" row with three `useCoopRecord` values (Puddle, Lagoon, Deep Pool; "—" when none)
  and a "Hunts" line from `useRivalry` ("Mara 4 · Sam 3").
- The lobby itself (kit) shows bests for `solo10`, open challenges, today's dip entry, comfort picker, how-to.
- Empty state: nothing special, the cards are the invitation. Loading: cards render immediately from cache.

### 3.2 The board component (`PoolBoard`, shared by all modes)

A single canvas (platform `GameCanvas`, render on demand) laid out with `fitBoard(size, area, { pad: 8 })`,
centred, inside `<ArcadeShell>`. On a 390 px wide phone the cell is about 46 px (8 columns), 37 px (10) or
31 px (12); on 360 px about 43, 34 and 28 px.

Cell looks (drawn in `art.ts` on top of board-kit primitives):

| State | Look |
|---|---|
| Covered | `drawSandCell(…, 'covered')`: raised sand tile |
| Open, 0 | `drawSandCell(…, 'open')`: wet pool floor, empty |
| Open, 1–8 | Pool floor with the digit in Fraunces; eight digit colours read from theme tokens (1 primary, 2 good, 3 accent, 4 adventure, 5 warn, 6 together, 7 ink, 8 ink-2); the digit is the glyph |
| Kelp | `drawSandCell(…, 'marked')` plus a kelp sprig tinted with the planter's colour; my sprig is solid, my partner's has a ring around its base |
| Ouched urchin | Pool floor, a round spiky urchin with one eye open and a coral blush |
| Found urchin (hunt) | Urchin asleep in a little bucket ring of the finder's colour, finder's initial in the corner |
| Hidden urchin shown at the end | Urchin asleep under a kelp blanket (cleared) or asleep with "z" (washed) |

Input (pointer events on the canvas; use `createInput` if it exposes hold time and slop, otherwise handle
pointers directly). `HOLD_MS` and `SLOP_PX` come from the comfort level (section 4.9).

- **Tap** (down and up within `HOLD_MS`, moved less than `SLOP_PX`): primary action on that cell.
- **Long-press** (held `HOLD_MS` within `SLOP_PX`): secondary action, fired at the threshold with
  `haptics.medium()`; the release that follows does nothing.
- **Aim slide** (moved more than `SLOP_PX` before the threshold): the cell under the finger is highlighted and
  two guide lines (its row and its column) are drawn across the whole board so the target is visible past the
  finger. Releasing on the board performs the primary action on the highlighted cell; releasing outside the
  board cancels.
- **Tap on an open number**: chord (pool modes only), in either toolbar mode.
- A second pointer is ignored. Input is disabled while paused, while a hunt move is in flight, and after the end.

Toolbar in the thumb zone, 56 px tall, two styles:

- **Quick taps** (default in pool modes): a two-segment toggle **Dip | Kelp**. In Dip mode primary = dip and
  secondary = kelp; in Kelp mode they swap. The active mode is also drawn as a small icon on the highlighted cell.
- **Careful taps** (default in The Hunt; optional in pool modes): a tap or aim-release *selects* a cell (ring
  plus guide lines). The toolbar shows two action buttons, **Dip** and **Kelp** (in The Hunt: **Dip** and
  **Note**), enabled while a cell is selected. Tapping the selected cell again equals the primary button.
  Long-press still performs the secondary action directly.

Left of the toolbar: **Hint** (calm comfort, pool modes) or **Sonar** (hunt). A visually hidden
`aria-live="polite"` line under the board announces every change (section 9).

### 3.3 Solo pool (`/solo`, `/solo/:size`)

- Picker: three cards (Puddle 8×10 · 11 urchins, Lagoon 10×12 · 19, Deep Pool 12×14 · 30), each with my best
  time for that size and a "Continue" badge when a save exists. Selecting a size with a save asks
  "Continue your Lagoon?" (Continue / Start fresh).
- Play: `<ArcadeShell hud={<Hud timerMs objective={…} />}>`. Objective area: urchin counter
  (`urchins − kelp − ouches`, floor 0), ouch pads (three paw pads; one pad under choppy), comfort badge.
  The board starts fully covered with the line "Dip anywhere. Your first dip is always safe."
- End: a results panel (own component, same layout as `ResultsScreen`): pool name, outcome line, time, ouches,
  personal best marker, **Dip again** (same size, new seed, available within 300 ms) and **Back**.
- Pause (shell button or `visibilitychange`): the board is replaced by a sleeping-otter card so the clock
  cannot be paused to think.

### 3.4 Quick Dip (`/run`)

- Intro card over a covered 10×10: variant title, the challenge or daily banner (drawn by `ArcadeShell` from `context`), my best,
  a **Dip** button. Pressing it opens the seeded start area and starts the clock at the same moment.
- A daily or challenge launch whose `state` is not `play` (already dipped, past, another game, spent, closed, older
  rules, unknown) shows no board: render the kit's `<LaunchNotice launch onBack onFreeRun>`.
- End: `submitRun(result)` then `<ResultsScreen result outcome onRetry onExit canChallenge />`; retry is
  hidden for daily and for a spent blind challenge. `extra` shows ouches, hints used and cells opened.

### 3.5 Shared pools (`/pools`, `/pool/new/:size`, `/pool/:poolId`)

- **List**: three size cards. A size with an open pool shows it (name, a `PackedBoardPreview`-style thumbnail
  drawn from the replayed log, "62% open", ouch pads, "Sam opened 14 since your last visit") and the button
  **Hop in**; otherwise **Fill a new pool**. If a race produced two open pools of one size, both are listed.
  Below: joint best per size and the last five finished pools (name, outcome, tide time, a two-tone bar of who
  opened how much, no numbers). Empty state (`EmptyState`): "No pools yet. Fill one and dip a toe in."
- **Unfilled pool** (`/pool/new/:size`): a covered board with the line "Dip anywhere to fill this pool. Your
  first dip is always safe." Nothing is written until the first dip; that dip creates the pool document and
  the first log entry, then the route is replaced by `/pool/<id>`. Leaving before the first dip leaves no trace.
- **Pool**: HUD shows pool name, urchin counter, the team's three ouch pads, the tide clock, and the partner
  chip (avatar with presence dot; "Sam is here" when their presence state names this pool). Overflow menu:
  How to play, comfort, careful taps, **Drain this pool** (`confirmDialog`: "Drain “Mossy Hollow”? It will be
  gone for you both.").
- **End**: an in-place results card over the finished board: outcome line, tide time, joint-best marker,
  the two-tone "paws in" bar, rewards granted, **Fill another** and **Back to pools**. The partner, if present,
  sees the same card within about a second; if absent, they get one inbox item.
- Errors: unknown `poolId` → `EmptyState` "That pool has drained away." with a button to the list. A pool whose
  `rulesVersion` differs from the build's → read-only board, "Filled under older tide rules", **Drain** button.

### 3.6 The Hunt (`/hunt`, `/hunt/m/:matchId`)

- **Lobby**: the Match kit lobby (your-turn first, new hunt with partner, new hunt against the otter bot with
  a level, history). New hunts are created through our `startHunt()` helper (section 4.8) so the starter
  alternates. Empty state copy: "No hunts yet. Twenty-nine urchins are napping somewhere."
- **Match screen**: the Match kit frame (both otters, whose turn, resign, rematch) around `HuntBoard`:
  - Score row: two buckets with counts "7 · 5", a thin track to 15 for each, and "17 urchins still hidden".
  - Board: `PoolBoard` in careful-tap style by default.
  - Toolbar: **Sonar** (shows "used" when spent, and "Sam's is spent" as a small note when theirs is),
    **Dip**, **Note** (a private kelp note, visible only to me).
  - My turn: banner "Your dip." After a find: "Found one! Dip again." After a safe dip: the number appears,
    banner "Sam's turn. They'll get a nudge." and the board becomes read-only.
  - Not my turn: board read-only, notes still editable, banner "Sam is hunting."
  - Returning to my turn: a recap plays once, pulsing each cell the opponent dipped in order (150 ms each),
    then the line "Sam found 2, then opened a 3."
  - First view of the match for the second player: the second-splash patch ripples open with the line
    "A second splash, just for you."
  - End: the kit's result frame with our summary: "Mara fills the bucket, 15 to 11. Same Shells for you both."
    and **Hunt again** (calls `startHunt()`).
- Errors: `ConflictError` on a move → re-read and toast "The pool moved on. Have another look.";
  `OfflineError` → toast "No connection. Your turn will keep." Neither consumes anything.

### 3.7 How to play

`howTo` steps passed to `ArcadeShell`; pool modes and The Hunt have separate sets (section 6).

---

## 4. Rules and mechanics

All of section 4 is pure logic in `logic/*.ts`, deterministic, unit-tested, with no `Math.random`,
`Date.now` or floating-point transcendental functions.

### 4.1 Boards and constants

```ts
export const RULES_VERSION = 1;
export interface BoardSpec { cols: number; rows: number; urchins: number; }
export const SPECS = {
  s:    { cols:  8, rows: 10, urchins: 11 },   // Puddle     13.8 %
  m:    { cols: 10, rows: 12, urchins: 19 },   // Lagoon     15.8 %
  l:    { cols: 12, rows: 14, urchins: 30 },   // Deep Pool  17.9 %
  q:    { cols: 10, rows: 10, urchins: 15 },   // Quick Dip  15.0 %
  hunt: { cols: 10, rows: 12, urchins: 29 },   // The Hunt   24.2 %
} as const;
export const OUCH_LIMIT = 3;            // the pool washes out on the third ouch
export const HUNT_TARGET = 15;          // majority of 29, so a hunt can never be drawn
export const PATCH_TARGET = 12;         // preferred size of each free opening in The Hunt
export const TIDE_GAP_CAP_MS = 20_000;
```

Cell index = `row * cols + col`, row 0 at the top (`cellIndex` from the board kit). "Neighbours" always means
`neighbors8`. `count(c)` = number of urchins among the neighbours of `c`.

### 4.2 Layouts

The urchin layout is never stored per cell; it is a pure function of four small values.

```ts
/** 1 = urchin. first = the first dipped cell, or null for The Hunt. */
export function layoutFor(spec: BoardSpec, seed: number, first: number | null, gen: number): Uint8Array;
```

1. `n = max(spec.urchins − 4, spec.urchins − floor(gen / 200))`.
2. Candidates = all cell indices ascending, minus the **safe zone**: `first` and its neighbours (nothing is
   removed when `first` is null).
3. `r = rng(seed).fork('urchins:' + gen)`. Shuffle the candidates with our own Fisher–Yates loop
   (`for i = len − 1 … 1: j = r.int(0, i); swap`), written in this module so it never depends on a kit helper.
4. The first `n` candidates are urchins.

**Pool generation (solo, Shared Pool, Quick Dip)** — run after the first dip at `first`:

```ts
export function generatePool(spec: BoardSpec, seed: number, first: number): { gen: number };
```

Try `gen = 0, 1, 2 …`; accept the first layout for which `solvesFrom(spec, layout, first)` is true
(section 4.3). Stop at `gen = 799` and accept it regardless (unreachable in practice: a prototype needed a
median of 2 and at most 15 attempts over 400 boards of the largest size, about 0.15 ms per attempt). The UI
runs the loop in slices of at most 8 ms so the first-dip ripple never stutters.

Consequences: the first dip is always safe, always has count 0 and always floods open an area; from that
opening the whole pool can be finished without a guess.

**Quick Dip start cell.** A seeded board must be identical for both partners, so the first dip is chosen by
the seed: `r = rng(seed).fork('start')`, `col = r.int(2, 7)`, `row = r.int(2, 7)`, then
`generatePool(SPECS.q, seed, first)`. The start area is opened automatically when the player presses **Dip**.

**Hunt layout.** `first = null`; try `gen = 0 …` and accept the first layout that has a zero-count safe cell
whose flood opening is at least 8 cells (99.9 % of layouts pass at `gen = 0`; stop at 50 and accept).

### 4.3 The no-guess solver

```ts
export interface View {            // what a player can know
  spec: BoardSpec; counts: Uint8Array;
  open: Uint8Array;                // 1 = safe cell revealed (its count is visible)
  shown: Uint8Array;               // 1 = urchin already exposed (ouched or found)
  total: number;                   // urchins in this layout
}
export interface Deduction { safe: number[]; urchins: number[]; because: Map<number, number[]>; }
export function deduce(view: View): Deduction;
export function solvesFrom(spec: BoardSpec, layout: Uint8Array, first: number): boolean;
export function hintCell(view: View, near: number): { cell: number; because: number[] } | null;
```

Kelp markers are ignored: they are a player's opinion, not knowledge.

`deduce` keeps two working sets, *known-safe* and *known-urchin* (starting from `shown`), and repeats until a
pass changes nothing:

1. Build constraints. For every open cell `c` with at least one covered neighbour that is in neither set:
   `S` = those neighbours, `n = count(c)` − (neighbours in known-urchin). Add the global constraint: `S` = all
   covered cells in neither set, `n = total` − |known-urchin| (it takes part in rule R2 only when |S| ≤ 14).
2. **R1, single constraint.** `n = 0` → every cell of `S` is safe. `n = |S|` → every cell of `S` is an urchin.
3. **R2, pair of constraints** `A`, `B` that share a cell: let `onlyA = A.S \ B.S`, `onlyB = B.S \ A.S`.
   If `A.n − B.n = |onlyA|` then every cell of `onlyA` is an urchin and every cell of `onlyB` is safe.
   (This covers the subset cases in both directions.) Apply one R2 deduction, then rebuild constraints.

`because` records, for each deduced cell, the open number cell or cells whose constraints produced it (empty
for the global constraint).

`solvesFrom`: flood-open `first`, then loop: `deduce`; open every deduced-safe cell (with flood, which exposes
new numbers); repeat until no new cell opens. True when every safe cell is open.

Because `deduce` only ever gains power from extra open cells and exposed urchins, any pool accepted by
`solvesFrom` always has at least one deducible safe cell while it is unfinished, whatever order the players
actually open things in. That is what lets the calm-comfort hint be honest.

`hintCell`: run `deduce`; among safe cells pick the one with the smallest Chebyshev distance to `near` (the
last dipped cell, or the first cell), ties by lowest index; return it with its `because` cells.

### 4.4 Actions in pool modes (solo, Quick Dip, Shared Pool)

```ts
export interface PoolState {
  spec: BoardSpec; layout: Uint8Array; counts: Uint8Array;
  open: Uint8Array;      // 1 = safe cell revealed
  ouch: Uint8Array;      // 1 = urchin exposed by a dip
  kelp: Uint8Array;      // 0 none, 1 mine or seat 0, 2 partner or seat 1
  openedBy: Uint8Array;  // 0 unopened, 1, 2: who opened it (Shared Pool tint and "paws in" bar)
}
export function dip(s: PoolState, cells: number[], who: 1 | 2): { state: PoolState; opened: number[]; ouched: number[] };
export function setKelp(s: PoolState, cell: number, on: boolean, who: 1 | 2): PoolState;
export function chordCells(s: PoolState, cell: number): number[];       // [] when the chord does nothing
export function poolStatus(s: PoolState, ouchLimit: number): 'open' | 'cleared' | 'washed';
```

- **Dip** a covered cell. On a kelp-marked cell a dip does nothing (the sprig wiggles); the kelp must be
  removed first. On an urchin: the cell becomes *ouched* (one ouch). On a safe cell: it opens and shows
  `count`; if `count = 0`, every neighbour opens too, recursively (**flood**). A flood passes through
  kelp-marked cells, opens them and removes the kelp (those cells are proven safe; the sprig floats away).
  A flood can never reach an urchin. Dipping an open or ouched cell is a no-op.
- **Kelp** toggles a marker on a covered cell. Open and ouched cells cannot be marked. There is no limit and
  no penalty for a wrong marker. Kelp is never required to finish.
- **Chord**: tapping an open cell with `count ≥ 1`. Let `K` = its kelp-marked neighbours plus its ouched
  neighbours. If `K = count` and it has at least one covered, unmarked neighbour, all of those are dipped as
  one action (`chordCells` returns them); every urchin among them is one ouch each. Otherwise nothing happens
  and the number does a small "not yet" shake.
- **Status**, from the state alone: `washed` when the number of ouched cells ≥ `ouchLimit`; otherwise
  `cleared` when every safe cell is open; otherwise `open`. `washed` wins if both hold.
- After the end no action is accepted. On `cleared`, hidden urchins are shown tucked under kelp; on `washed`,
  they are shown asleep.

### 4.5 Clocks and scores

- **Solo pool.** `activeMs` runs from the first dip, pauses while the shell is paused or the page is hidden.
  A cleared pool records `{ ms: activeMs, ouches, comfort }` as a personal best for that size if lower than
  the stored one. Washed pools record nothing.
- **Quick Dip (`solo10`, unit ms, lower is better).** The clock starts when the start area opens.

  ```
  score = min(3_599_000, activeMs + 15_000 × ouches + 10_000 × hints + 6_000 × safeCellsLeft)
  ```

  `safeCellsLeft` is 0 for a cleared pool and the number of unopened safe cells for a washed one, so every
  attempt yields one comparable number and a clear always beats a wash-out of similar length.
  `RunResult`: `variantId: 'solo10'`, `durationMs: activeMs`, `comfort`,
  `detail: { ouches, hints, cleared: 'yes' | 'no', opened: '<percent>%' }`, no ghost.
- **Shared Pool tide time.** Every log move carries `at` (server-synchronised `now()` at the tap). Sort moves
  by `at`, ties by id: `tideMs = Σ min(atᵢ − atᵢ₋₁, TIDE_GAP_CAP_MS)` for `i ≥ 1`. Long thinks and whole days
  apart cost at most 20 seconds each, and two partners tapping at once do not count double. The HUD shows
  `tideMs + min(now() − lastAt, TIDE_GAP_CAP_MS)`, so the clock visibly parks after 20 idle seconds; the line
  "The tide clock naps while you think" is in the how-to. Joint best per size: lowest `tideMs` of a pool that
  was cleared with **both** partners having opened at least one cell.

### 4.6 Shared Pool: creation, log, replay, settlement

**Creation.** On the first dip at `first` in `/pool/new/:size`: `seed = newSeed()`,
`gen = generatePool(spec, seed, first).gen`, then two plain optimistic writes (they work offline):
the pool document (section 5) under a fresh `newId()`, and the first log entry `{ t: 'd', c: [first], at }`.
No compare-and-set is involved, and a pool is never visible to the partner in an unfilled state, so there is
no "who dipped first" race. If both partners fill a pool of the same size at the same moment, two pools exist;
both are listed and either can be drained.

**Moves.** Each action appends one document to `arcade-urchin-hunt.log.<poolId>` with `db.add` (plain,
optimistic, offline-safe):

```ts
type PoolMove =
  | { t: 'd'; c: number[]; at: number }             // dip: one cell, or the cells of a chord
  | { t: 'k'; c: number; on: boolean; at: number }; // kelp planted or removed
```

A chord is resolved to its cell list on the tapping phone *before* it is written, so replay never depends on
kelp. The author is the document's `createdBy`. A client appends only while the derived status is `open` and
the pool document has no `done`.

**Replay** (`replayPool(spec, layout, moves)`; moves sorted by id, which is the same order on both phones):

1. For each `d` move in order, for each cell: an urchin becomes ouched; a safe cell opens with flood.
   `openedBy` of a newly opened cell is that move's author. Already open or ouched cells are no-ops.
2. Kelp: for each cell the `k` move with the highest id decides `{ on, by }`; kelp on a cell that is open or
   ouched is dropped.
3. Status from section 4.4 with `OUCH_LIMIT`.

Properties the tests pin down: the `open` and `ouch` sets are the union of all dips closed under flood, so
they are identical for any arrival order and unchanged by duplicate dips (two partners tapping the same cell
at once simply produce one no-op). Replay recomputes from scratch on every log change (at most a few hundred
tiny moves; well under a millisecond).

Consequence when partners play apart and offline: both sets of moves merge. If the merged pool holds three or
more ouches it is washed, even if each partner saw fewer; the end card then says "You both woke urchins while
apart, and the tide came in."

**Settlement** (once, by whichever phone gets there first). When the derived status is terminal and the pool
document has no `done`:

1. `db.merge(pools, id, { done }, { ifRev: pool.rev })` — compare-and-set. `done` holds the outcome, the
   finishing move's `at`, `tideMs`, the ouch count, cells opened per member, `both`, and a packed snapshot of
   the final board.
2. Only on success, run the once-only effects in this order: `submitCoopRecord` (cleared and `both`),
   `recordOutcome({ gameId, kind: 'coop', key: 'arcade-urchin-hunt:pool:<poolId>' })` (cleared and `both`), `activity.post`,
   `notify.partner` (if they are not in this pool), `notify.clear` of the pool-open key, then merge
   `jointBest` into `done`, then delete the log documents in `db.batch` groups of 100 and this member's `seen`
   document (best effort).
   Personal Shells and stats are **not** in this list: each phone claims its own (section 7).
3. `ConflictError` → the other phone settled; re-read and show the card. `OfflineError` → show the card from
   the derived state and retry the settlement when `useConnection().online` turns true.

Once `done` exists it is final: every screen draws the pool from `done`, and late-arriving queued moves are
ignored. **Drain** is the same compare-and-set with `outcome: 'drained'` and no effects other than the cleanup.

**While you were away.** On leaving a pool (and every 10 s inside it) the phone stores the highest log id it
has shown in a private `seen` document. On entering, cells whose opening move has a higher id and another
author are tinted for 3 s and counted in the toast.

### 4.7 Presence in the Shared Pool

On mount `setPresence({ uhPool: poolId })`, on unmount `setPresence({ uhPool: null })`. The partner chip reads
"Sam is here" when `usePresence().state.uhPool === poolId` and `online` is true.

### 4.8 The Hunt

Built on the Match kit: `defineGame<HuntState, HuntMove, HuntConfig>` with `id: 'arcade-urchin-hunt'`. The kit
owns the match document, compare-and-set, turn notifications, the bot seat, resign, stats and result posting.

```ts
interface HuntConfig { seed: number; starter: 0 | 1; }
type HuntMove = { k: 'dip'; c: number } | { k: 'ping' };
interface HuntState {
  v: 1; rulesVersion: number;
  seed: number; gen: number;
  cells: string;                       // packCells, 2 bits: 0 covered · 1 open · 2 found by seat 0 · 3 found by seat 1
  scores: [number, number];
  starter: 0 | 1;
  turn: 0 | 1;
  phase: 'opening' | 'play' | 'over';  // 'opening' until the starter's first turn has ended
  pingUsed: [boolean, boolean];
  splash: number[];                    // cells the second splash opened (for its one-time animation)
  recap: { seat: 0 | 1; dips: Array<{ c: number; hit: boolean }> };   // the current or last turn, max 30 entries
  passes: number;                      // completed turns
}
```

**Setup.** `seed = config.seed`; find `gen` (section 4.2); all cells covered; then the **low-tide patch**:
`flood(openingCell(…, PATCH_TARGET))`. `turn = starter = config.starter`, `phase = 'opening'`, scores 0.

```ts
/** The covered zero-count safe cell whose flood would newly open the number of cells closest to `target`
 *  (ties: lowest index). If there is none: the covered safe cell with the lowest count (ties: lowest index).
 *  -1 when no covered safe cell exists. */
export function openingCell(spec, layout, counts, cells, target: number): number;
```

**A turn.** The seat whose turn it is may, in any order:

- **Ping once per match** (`{ k: 'ping' }`): legal when it is your turn, the match is not over and
  `pingUsed[seat]` is false. Sets `pingUsed[seat]`. Does not end the turn. See "Sonar" below.
- **Dip one covered cell** (`{ k: 'dip', c }`):
  - **Urchin**: the cell becomes "found by seat"; `scores[seat] += 1`; the entry is added to `recap`. If the
    score reaches `HUNT_TARGET` the match is over and that seat wins. Otherwise **the same seat dips again**.
  - **Safe**: the cell opens and shows its count; a zero floods exactly as in pool modes. `passes += 1`.
    If `phase === 'opening'` (this was the starter's first safe dip): apply the **second splash**,
    `flood(openingCell(…, PATCH_TARGET))` evaluated on the board as it now stands, store those cells in
    `splash`, and set `phase = 'play'`. The turn passes to the other seat. `recap` is kept until
     that seat's first dip, which starts a new one, so the arriving player always sees the turn that just ended.
- Illegal (throw `IllegalMove`): not your turn, cell not covered, cell out of range, ping already used, match over.

There is no ouch in The Hunt, no kelp on the shared state, no chord and no solver guarantee: reading the
numbers better than your partner is the game. The match always ends, because every dip uncovers at least one
cell and all 29 urchins cannot be found without someone reaching 15. `result`: `{ winner, scores }`.

**Why two free openings.** A blank board makes the first move a blind poke; a board with an opening hands the
first mover its easy deductions. A bot-versus-bot prototype over 6,000 hunts gave the starter 48.5 % on a blank
board, 64.6 % with only the low-tide patch, and 48.3 % with the patch plus a 12-cell second splash (50.3 % with
a 9-cell one), with a hunt lasting about 39 dips over 14 or 15 turns. Hence: one patch so nobody starts blind,
and the second player begins their first turn with a fresh patch of their own. The starter also alternates.

**Starter.** `startHunt(opponent: 'partner' | 'bot', level?)`:

- Against the partner: look at the most recent partner hunt in `useMatches()` (any status, by id). None → the
  partner who did **not** create this hunt starts. Otherwise → the member who was not the starter last time.
  Map that member to its seat index and pass `{ seed: newSeed(), starter }` as the config.
- Against the bot: the human starts; the bot receives the second splash.
- The kit's own rematch must go through `startHunt` (pass it as the rematch handler if the kit takes one;
  otherwise hide the kit's rematch button and render **Hunt again**).

**Sonar.** Placing the ping: tap **Sonar**, the board enters placement mode (a 3×3 footprint follows the
selection; any in-range cell may be the centre, the footprint is clipped at the edges), tap **Listen here**.
The phone then (1) plays `{ k: 'ping' }` through the kit, and on success (2) writes the private document
`pings/<matchId>.<memberId>` = `{ cell }` with `{ private: true }`. The centre is stored only there, so the
partner sees that the sonar is spent but never where it listened.

- `pingValue(spec, layout, cell)` = number of urchins in the clipped 3×3 block, found or not. It is computed
  from the layout when drawn, never stored.
- On the owner's board, for the rest of the match: a dashed ring around the block and a badge with the value,
  captioned live from public state, for example "3 here · 1 found · 2 hidden".
- If `pingUsed[mySeat]` is true and my private document is missing (the app closed between the two writes),
  the Sonar button reads "Sonar charged" and placement opens without playing a move, at any time.
- If step 1 fails (conflict or offline) nothing is consumed and placement mode closes with a toast.

**Private notes.** Long-press (or **Note**) toggles a private kelp sprig on a covered cell. Stored packed in
the private document `notes/<matchId>.<memberId>`, written with `db.merge` debounced by 800 ms; editable on
either turn; a note on a cell that later opens is dropped at draw time.

**Hidden information** follows the platform's honour system: the layout is derivable from the seed in the
shared match document and is simply never drawn. Only the sonar centre and the notes use private documents.

**The otter bot** (`ai(state, seat, level, rng)`), cheap and deterministic. It never pings.

1. Run `deduce` on the public view. `sure` = deduced urchins; `safe` = deduced safe cells.
2. Estimate `p(c)` for every other covered cell: the maximum over adjacent open numbers of
   `remaining ÷ unknownNeighbours`; for cells touching no open number, `(urchins still hidden − |sure|) ÷
   (covered cells − |sure| − |safe|)`.
3. Choice: **hard** takes a `sure` cell if any (lowest index), else the highest `p` (ties broken by
   `rng`). **medium** does the same but 25 % of the time dips a uniformly random covered cell. **easy** dips a
   random covered cell 50 % of the time and otherwise plays as hard.

**Settling a hunt.** The kit records stats and head-to-head, grants its standard rewards and posts the result
once. In addition, for partner hunts only, the board calls
`recordOutcome({ gameId, kind: 'versus', winner, key: 'arcade-urchin-hunt:hunt:<matchId>' })` when it shows a finished
hunt; `winner` is a member id. The call is idempotent on its key, safe from both phones, and waits for a connection
by itself, so it needs no guard document of its own. A resigned hunt counts for the other partner.

### 4.9 Comfort levels

| Lever | calm | rolling (default) | choppy |
|---|---|---|---|
| Hint button in pool modes | yes, unlimited | no | no |
| Ouch limit, solo pool and Quick Dip | 3 | 3 | 1 (the first ouch ends the pool) |
| Ouch limit, Shared Pool | 3 for the team | 3 for the team | 3 for the team |
| `HOLD_MS` (long-press threshold) | 550 | 380 | 380 |
| `SLOP_PX` (movement still counted as a tap) | 14 | 10 | 10 |
| Quick Dip cost of a hint | +10 s each | — | — |
| The Hunt | careful taps cannot be switched off | — | — |

`describeComfort` strings: calm → "Ask for a hint: a safe cell lights up, with the numbers that prove
it", "Long-presses wait a little longer, so a slow tap never plants kelp by accident", "Three ouches before the
tide comes in". rolling → "No hints", "Three ouches before the tide comes in". choppy → "No hints",
"Solo pools end on the first ouch", "Shared pools keep the team's three".

**Hint** (calm): highlights the `hintCell` with a pulsing ring for 4 s and its `because` number cells with a
softer ring. It does not dip. If `because` is empty the caption reads "Count the urchins left: this one must be
safe." In the Shared Pool the highlight shows only on the asking phone.

### 4.10 Edge cases

- First dip while generation runs: further taps are ignored until the layout exists (at most a few frames).
- Kelp cannot be planted on an unfilled pool (the toolbar's Kelp segment is disabled until the first dip).
- Solo saves: the run is saved to a private document on every pause and at most every 2 s; reopening restores
  board, clock, ouches and hints. Finishing or starting fresh deletes the save. A save with another
  `rulesVersion` is discarded silently.
- Quick Dip closed mid-run: the save restores it with the clock where it stopped; a blind challenge attempt is
  not consumed until `submitRun`.
- Backgrounding never ends or penalises anything; hunts and shared pools have no running process at all.
- Partner drains or finishes the pool while I am pressing: my action is not written; the end card appears.
- A hunt found in history under another `rulesVersion`: still drawn (version 1 layouts stay supported in code
  for as long as such documents exist); new moves are refused with "This hunt was started under older tide
  rules" and a **Hunt again** button.
- Screen resize or rotation: `fitBoard` again and redraw; the game is portrait-first and merely letterboxes.

---

## 5. Data model

All collections belong to this module. `MemberId` is the platform member id.

| Collection | Visibility | Document id | Writes |
|---|---|---|---|
| `arcade-urchin-hunt.pools` | shared | `newId()` | create: plain `db.set`; `done`: `db.merge` with `ifRev` (compare-and-set) |
| `arcade-urchin-hunt.log.<poolId>` | shared | `newId()` | append-only plain `db.add`; deleted in batches after settlement |
| `arcade-urchin-hunt.matches` | shared | Match kit | Match kit, compare-and-set per move |
| `arcade-urchin-hunt.settled` | shared | (optional) `<matchId>`, `first-clear-l` | not needed: the kit's keys already make both moments once-only. Code that has these guards may keep them |
| `arcade-urchin-hunt.records` | shared | `<memberId>.solo-s\|solo-m\|solo-l\|chain` | plain `db.set` by its owner only |
| `arcade-urchin-hunt.pings` | **private** | `<matchId>.<memberId>` | plain `db.set` once |
| `arcade-urchin-hunt.notes` | **private** | `<matchId>.<memberId>` | plain `db.merge`, debounced |
| `arcade-urchin-hunt.solo` | **private** | `<memberId>.<slot>` | plain `db.set` / `db.del` |
| `arcade-urchin-hunt.seen` | **private** | `<memberId>.<poolId>` | plain `db.set` / `db.del` |

```ts
interface PoolDoc {
  v: 1; rulesVersion: number;
  size: 's' | 'm' | 'l';
  seed: number; first: number; gen: number;     // the whole layout
  startedAt: number;                            // now() at the first dip
  done?: {
    outcome: 'cleared' | 'washed' | 'drained';
    at: number; tideMs: number; ouches: number;
    opened: Record<MemberId, number>;           // cells opened per member
    both: boolean;                              // each member opened at least one cell
    open: string;                               // packCells(open, 1): final board for thumbnails and the end view
    ouchCells: number[];
    jointBest?: boolean;
  };
}
// log documents: PoolMove (section 4.6). About 60 bytes each; a Deep Pool needs at most a few hundred.

interface RecordDoc { ms?: number; ouches?: number; comfort?: ComfortLevel; n?: number; at: number; }
//  solo-<size>: best cleared time · chain: most urchins found in a single hunt turn (n)

interface PingDoc  { cell: number; }
interface NotesDoc { marks: string; }           // packCells(marks, 1), 120 cells
interface SeenDoc  { last: string; }            // highest log id already shown to me
interface SoloSave {
  v: 1; rulesVersion: number;
  slot: 'free-s' | 'free-m' | 'free-l' | 'quick' | `daily-${string}` | `ch-${string}`;
  spec: 's' | 'm' | 'l' | 'q';
  seed: number; first: number; gen: number;
  open: string; kelp: string; ouchCells: number[];   // packed 1-bit boards
  activeMs: number; hints: number; savedAt: number;
}
```

The hunt state (`HuntState`, section 4.8) lives inside the Match kit's match document, about 300 bytes.

Kit-owned data reached only through `arcade-kit` functions: bests and challenge or daily entries (`submitRun`),
joint records (`submitCoopRecord`, keys `pool-s`, `pool-m`, `pool-l`, better `'lower'`), comfort, the weekly
rope (`recordOutcome`).

Device and member settings (`useMySetting`): `arcade-urchin-hunt.careful` (boolean, default false),
`arcade-urchin-hunt.carefulHunt` (boolean, default true), `arcade-urchin-hunt.guides` (boolean, default true).

Ephemeral traffic in v1: presence state `uhPool` only. The live-cursor channel is specified in section 11.

---

## 6. Content needed

All copy is original, warm and short. The builder writes the full sets in `content/copy.ts`; lines are picked
with the `cosmetic` RNG stream so they never affect game state.

| Set | Quantity | Structure | Examples |
|---|---|---|---|
| Pool names | 24 adjectives × 24 nouns; `name = ADJ[seed % 24] + ' ' + NOUN[(seed >>> 8) % 24]` | two words, title case | "Mossy Hollow", "Quiet Basin", "Amber Shallows", "Drowsy Ledge", "Pebble Nook", "Moonlit Shelf", "Salty Cradle" |
| Ouch lines (the otter's speech bubble) | 14 | ≤ 40 characters, never blaming | "Ouch! Sorry, little one.", "Prickly. Noted.", "Oof. That one was napping.", "Paw, meet spikes.", "Shh, back to sleep.", "Well, now we know." |
| Clear lines | 10 | one sentence; `{name}` optional | "Every urchin still snoring. Lovely work.", "{name} is clear, and nobody woke up.", "Clean paws, clear pool.", "Not a spike out of place." |
| Wash-out lines | 8 | one sentence, kind, forward-looking | "Three ouches and the tide rolls in. Fresh pool?", "The urchins are grumbling. Let them nap.", "Tide's in. The next pool will keep." |
| Hunt, found | 10 | ≤ 30 characters | "Found one! Dip again.", "Into the bucket.", "Still asleep. Impressive.", "Another! You have a nose for this." |
| Hunt, safe dip | 8 | ≤ 40 characters, with `{n}` | "A {n}. Over to {partner}.", "Just sand and a {n}.", "Nothing there but a clue." |
| Hunt, result | 6 winner-neutral templates | credits both, same-Shells line | "{winner} fills the bucket, {a} to {b}. Same Shells for you both.", "{a} to {b}. A close tide, well hunted." |
| Away toasts | 4 | `{partner}`, `{n}` | "{partner} opened {n} cells while you were away.", "{partner} planted {n} kelp for you to check." |
| How to play, pools | 5 steps | title + ≤ 2 sentences + small art | "Numbers are neighbours: a 2 means two sleepy urchins touch that cell.", "Dip to open, kelp to mark. Hold a cell to do the other one.", "Tap a number that already has its kelp and the rest opens for you.", "Three ouches and the tide comes in. No pool ever needs a guess.", "The tide clock naps while you think." |
| How to play, The Hunt | 5 steps | same | "Here you want the urchins. Find one: a point, and you dip again.", "Open plain sand and your turn ends, leaving a clue for both of you.", "First to 15 fills the bucket.", "One sonar ping each: the urchin count in a 3×3 patch, for your eyes only.", "Whoever goes second gets a fresh splash of open sand to start from." |

Notification and feed templates are in section 7.

---

## 7. Rewards, notifications, activity-feed moments, stats

Amounts and daily caps belong to the platform; calls go through `arcade-kit`.

| Event | Call | Once-only guard |
|---|---|---|
| Quick Dip finished | `submitRun` (covers first-of-day, personal best, daily, challenge) | the kit |
| Solo pool cleared | `rewardMoment('run.first-of-day', { gameId })` | the kit's per-day cap |
| Shared Pool cleared, both took part | `submitCoopRecord`, `recordOutcome({ kind: 'coop', key })` | settlement compare-and-set (section 4.6) |
| … and each partner's share of it | `rewardMoment('coop.win', { gameId, key })` on **each** phone, the first time it shows the finished pool (at the settlement, on `/pool/:id` or on `/pools`); `key = 'arcade-urchin-hunt:pool:<poolId>'` | the key |
| Shared Pool cleared by one partner alone | `rewardMoment('run.first-of-day')` for the settling member | settlement compare-and-set |
| First Deep Pool ever cleared together | `rewardMoment('coop.milestone', { gameId, key: 'first-clear-l' })` | the key |
| Shared Pool washed or drained | nothing | — |
| Hunt finished | Match kit standard grant with `rewards: { win: 0 }` in `defineGame`, so both hunters get the same, and `recordOutcome({ kind: 'versus', winner, key })` for partner hunts. No `versus.played` on top | Match kit; the key |

Notifications (event-driven only, never a reminder):

- Hunt: "your turn" sent and cleared by the Match kit. Title "Your dip in The Hunt", body "{partner} left you
  a {n}." or "{partner} found {k} and left you a {n}."
- Pool filled, when the partner is not inside the feature: `notify.partner({ kind: 'info', title: '{me} filled
  a tide pool', body: '{size} “{name}” is open. Hop in whenever.', link: link('arcade-urchin-hunt',
  '/pool/<id>'), key: 'arcade-urchin-hunt:pool-open:<id>' })`.
- Pool finished while the partner is not in it: cleared → "“{name}” is clear!" with the tide time; washed →
  "The tide came in on “{name}”." with "A fresh pool is one dip away." Key `…:pool-done:<id>`.
- Nothing is sent for individual pool moves, and nothing ever says the partner is waiting.

Activity feed:

- Shared Pool cleared with both: `activity.post({ text: 'cleared the {size} “{name}” together in {m:ss}',
  icon: '🌊', together: true, link, key: 'arcade-urchin-hunt:pool:<id>' })`; append ", a new joint best" when
  it is one. Solo-cleared shared pools and wash-outs do not post.
- Hunt results: posted by the Match kit. Quick Dip bests, challenge and daily reveals: posted by `arcade-kit`.

Stats:

- `stats.record('arcade-urchin-hunt', { result: 'done', vs: 'solo', mode: 'solo-<size>' })` on a solo clear;
  `{ result: 'done', vs: 'partner', mode: 'pool-<size>', key: 'pool:<poolId>:<memberId>' }` by each member's own phone,
  together with its `coop.win` claim.
- Hunts: plays, wins and head-to-head by the Match kit.
- `records` documents: best solo time per size per member; longest single-turn find chain in a hunt.
- Joint bests per size through `submitCoopRecord`. Rivalry line through `useRivalry`.
- Never stored or shown: which partner caused an ouch, attempt counts, time of day, time spent.

---

## 8. Juice and delight

- **Flood**: cells open in rings by distance from the dipped cell, 18 ms per ring, capped at 400 ms in total,
  each ring one step up the kit's `playChainPop` ladder; a soft water shimmer (`drawWater`) crosses the opened
  area once. Under calm effects or reduced motion the area opens at once with a single `sfx.play('pop')`.
- **Single dip**: sand puffs away (6 particles), `sfx.play('tap')`, `haptics.light()`.
- **Kelp**: the sprig springs up with a squash, `sfx.play('place')`; removed kelp drifts upward and fades.
- **Ouch**: the urchin pops one eye open, blushes, then settles; the HUD otter switches to the `ouch` pose
  with a speech bubble; one paw pad turns coral; `sfx.play('fail', { volume: 0.5 })`, `haptics.error()`,
  `shakeSpec('small')`. Never a red flash or a harsh buzz.
- **Chord**: the number does a quick nod before its neighbours open; "not yet" is a two-frame shake.
- **Cleared**: every hidden urchin gets a kelp blanket in a wave from top-left, `celebrate('shells')`,
  `sfx.play('win')`, both otters `cheer` in the HUD (the partner's is drawn asleep when they are away).
- **Washed**: a slow blue wash rises over the board from the bottom (600 ms), `sfx.play('splash')`, the otter
  shrugs. The board stays readable underneath the end card.
- **Partner's moves arriving**: their cells ripple with a rim in their colour; a paw print in their colour
  rests on their last cell for 2 s.
- **Hunt, found**: the urchin hops in an arc into the finder's bucket, the count ticks up with `floatText('+1')`,
  `sfx.play('coin')`, `haptics.success()`; each further find in the same turn raises the pitch one step.
  A turn of three or more finds shows "On a roll!".
- **Hunt, safe**: the number fades in, `sfx.play('flip')`, the turn banner slides to the partner.
- **Sonar**: three concentric rings expand from the centre over 700 ms with two `sfx.tone` blips
  (660 Hz then 990 Hz, 90 ms each); the badge counts up to the value.
- **Second splash**: the patch opens ring by ring with a droplet arc from the top of the screen.
- **Idle**: every 6 to 10 s one random covered cell shows a tiny "z" for a second (cosmetic stream, any cell,
  so it tells nothing); off under reduced motion.
- Every sound has a visual twin, and haptics never carry information on their own.

---

## 9. Accessibility and settings

- Digits are the glyphs; their colours are a bonus. Kelp ownership is solid versus ringed as well as coloured.
  Found urchins in The Hunt carry the finder's initial as well as their colour.
- Small cells: aim slide with guide lines everywhere, careful taps on request (and by default in The Hunt),
  comfort-based long-press timing. Toolbar buttons and every sheet control are at least 44 px.
- No time pressure outside Quick Dip; the tide clock forgives pauses over 20 s; hunts have no clock at all.
- Screen readers: the canvas has `role="img"` and a label summarising the board ("Lagoon, 62 percent open,
  1 ouch, 14 urchins unmarked"). The `aria-live` line announces each change: "Opened 9 cells.", "Kelp planted,
  row 4, column 7.", "Ouch. 2 left.", "Sam opened 3 cells.", "Found one. 8 to 5. Dip again.". Full cell-by-cell
  keyboard or switch navigation is a "later" item.
- Reduced motion and calm effects (`useCalmEffects()`): no shake, instant floods, no idle "z", no wash
  animation (a still tint instead).
- Text in chrome scales to 200 %; the board keeps its fitted size.
- Settings rows in the pause sheet: **Careful taps** (pools), **Careful taps in The Hunt** (locked on under
  calm), **Guide lines when sliding**, plus the kit's comfort picker, mute and how-to. Sound, haptics and
  motion follow the device preferences through `@/core/fx`.

---

## 10. Acceptance checklist

1. `layoutFor` returns the same layout for the same `(spec, seed, first, gen)` on every run; a golden test
   pins one layout per spec for `RULES_VERSION = 1`.
2. For 200 seeds per pool spec and random first cells (corners and edges included): the first cell and all its
   neighbours are urchin-free, the first dip opens at least 4 cells, and `solvesFrom` is true for the accepted
   `gen`.
3. A solver-driven playthrough (dip only `deduce`-safe cells) clears every generated pool with zero ouches.
4. Flood opens exactly the zero-connected region plus its numbered rim, passes through kelp and removes it,
   and never opens an urchin.
5. Chord opens the unmarked covered neighbours only when kelp plus ouched neighbours equal the number; a
   chord with a wrong kelp marker ouches once per urchin dipped; a dip on a kelp-marked cell does nothing.
6. Solo: three ouches wash the pool under calm and rolling, one under choppy; the clock pauses when the page is
   hidden and the board is not visible while paused; a reload mid-pool restores board, clock and ouches.
7. Quick Dip: two phones with the same seed show the identical start area and layout; the score follows the
   formula in section 4.5; `submitRun` is called once; daily and challenge deep links open the right seed and
   cannot be replayed once spent.
8. Calm comfort shows a hint that is always a safe cell, with its reason cells highlighted; rolling and choppy
   show no hint button.
9. **Two phones, Shared Pool**: A fills a Lagoon; within about a second B sees it listed and gets one inbox
   item; B hops in and sees the same open area; A dips, B's phone ripples the cells in A's colour; B plants
   kelp and A sees it in B's colour with the ring; both tapping the same cell in the same moment yields one
   opened cell, one state, no error.
10. **Two phones, apart**: B goes offline, opens five cells, comes back; both phones converge on the same
    board, and A's next visit shows the "while you were away" tint and count.
11. `replayPool` gives an identical state for the log in id order, for any shuffled arrival order, and with
    every dip duplicated. `tideMs` caps each gap at 20 s.
12. Clearing a shared pool settles exactly once across both phones: 5 Shells once in **each** wallet (the absent
    partner's when they next open the pools), one feed post, one Kelp Tug "together" tick, and a joint best only when both partners opened cells. A washed pool grants nothing
    and shows the kind end card on both phones.
13. **Two phones, The Hunt**: A starts a hunt; the low-tide patch is open for both; the starter is the right
    member (alternating on the next hunt); a found urchin scores and keeps the turn; a safe dip passes it,
    triggers the second splash exactly once, and B gets a "your turn" item; B sees the recap, then plays.
14. The hunt ends the moment a score reaches 15, with the kit's result, the same Shells for both, one Kelp Tug
    knot, and no further moves accepted. A dip out of turn or on a cell that is not covered throws `IllegalMove`.
15. Sonar: usable once per member on their own turn without ending it; the value equals the urchins in the
    clipped 3×3 block; the ring and badge persist for the owner across reloads; the partner's phone shows only
    that the sonar is spent. Killing the app between the two writes leaves a "charged" sonar that can still be
    placed.
16. A hunt against the otter bot is playable from start to finish without the partner, at all three levels;
    over 400 seeded hard-versus-hard hunts the starter wins between 40 % and 60 %.
17. Not paired: solo, Quick Dip and the bot hunt work; Shared Pool and partner hunt show `PartnerGate`.
    Offline: solo modes and moves on an open shared pool work; a hunt move shows the friendly offline toast.
18. Both themes; no horizontal scroll at 360 px; the 12×14 board fits above the toolbar on a 360×640 viewport;
    no console errors; no writes outside this module's collections.
19. `node scripts/check.mjs arcade-urchin-hunt` is clean and `node scripts/play.mjs arcade-urchin-hunt` passes
    a scenario covering items 9 and 13; the screenshots have been looked at.

---

## 11. Build notes

**Size.** Upper M, about 1,500 lines of feature code plus about 500 lines of tests. Roughly: logic 550,
board and art 350, screens 500, content 100. It stays in budget only if the kits carry the lobby, shell,
results, match frame and cell art as described; anything missing there is a request, not a local rebuild.

**Files.**

```
src/features/arcade-urchin-hunt/
  feature.ts               manifest (title 'Urchin Hunt', icon '🌊', needsPartner false)
  App.tsx                  routes, deep-link redirects
  logic/spec.ts            constants, BoardSpec, RULES_VERSION
  logic/layout.ts          layoutFor, counts, generatePool, quick start cell, hunt gen
  logic/solver.ts          deduce, solvesFrom, hintCell
  logic/pool.ts            PoolState, dip, flood, setKelp, chordCells, poolStatus
  logic/log.ts             PoolMove, replayPool, tideMs, openedSince
  logic/score.ts           quickScore
  logic/hunt.ts            defineGame: setup, turn, move, result, openingCell, pingValue
  logic/huntBot.ts         the otter bot
  logic/names.ts           poolName
  logic/*.test.ts
  ui/PoolBoard.tsx         canvas, layout, gestures, guide lines, selection
  ui/art.ts                urchin, kelp, bucket, digit and ring drawing
  ui/Toolbar.tsx           Dip/Kelp toggle or action buttons, Hint, Sonar
  screens/Lobby.tsx  SoloPicker.tsx  SoloPool.tsx  QuickDip.tsx
  screens/Pools.tsx  SharedPool.tsx  HuntLobby.tsx  HuntBoard.tsx
  data/usePool.ts          pool document + log subscription + replay + settlement
  data/useSoloSave.ts      private save slot
  content/copy.ts  content/howto.ts
  e2e.play.mjs  README.md
```

**Unit tests required** (pure logic):

- Generation: safe zone around the first dip, urchin count, determinism, golden layouts, corner first dips.
- No-guess solver: R1 and R2 on hand-built positions (including a 1-2-1 wall and a subset pair), the global
  count rule on an end-game position, `solvesFrom` false on a hand-built forced guess, the solver-driven
  playthrough of acceptance item 3, `hintCell` always safe.
- Flood open, chord rule, kelp rules, status precedence (`washed` over `cleared`).
- Quick Dip score formula, including the cap and the wash-out term.
- Log replay: order independence, duplicate dips, kelp last-writer-wins by id, `openedBy` attribution,
  tide time with capped gaps.
- Hunt: scoring and the extra-turn rule, turn pass on a safe dip, second splash exactly once and correct when
  the starter already opened part of the preferred patch, `openingCell` fallback when no zero cell is covered,
  win at 15, every `IllegalMove` case, ping legality and `pingValue` at corners and edges.
- Bot: always returns a legal move; the 400-hunt balance band of acceptance item 16.

**Bindings (checked against `docs/api/*.md` and the kits).**

1. *Match kit mounting.* `ArcadeLobby` is at `/`; mount the Match kit under `/hunt` and `/hunt/m/:id` with
   `MatchLobby`, `MatchShell`, `useMatch` and `useMatches`, not with `createMatchFeature`. The kit's default match links
   point at `/m/<id>`, so `/m/:matchId` must redirect (replace) to `/hunt/m/<matchId>`.
2. *Equal rewards.* `rewards: { win: 0 }` in `defineGame`.
3. *Setup inputs.* `setup` receives our `config` (seed and starter).
4. *Launch parameters.* `useArcadeLaunch`.
5. *RNG.* `rng(seed).fork(label).int(min, max)` is inclusive at both ends. The golden layout test is
   what protects seeds if that ever changes; bump `RULES_VERSION` if it must.
6. *Gestures.* If `createInput` cannot take a per-call hold time and slop, handle pointer events directly.
7. *Catalog.* The kit's entry has other words today (see `docs/requests/arcade-urchin-hunt--catalog.md`); it must read: variant `solo10`, title "Quick Dip", unit `ms`, better `lower`,
   `approxSeconds: 120`, `daily: true`, `duel: true`, `ghost: false`; models `solo`, `async-duel`,
   `async-coop`, `live-coop`, `async-turns`.

**Risks.**

- *Fat fingers on 12 columns* (28 to 31 px cells). Mitigated by aim slide, guide lines and careful taps; test
  on a 360 px viewport early. If it still frustrates, cap the Deep Pool at 11×14 with 27 urchins and bump
  nothing else (pool specs are not part of any shared seed contract except through `RULES_VERSION`).
- *Offline merges* can wash a shared pool that neither partner saw as close to the limit. Accepted; the end
  card explains it. Do not try to "fix" it with ordering rules, which would break order independence.
- *Settlement effects after a crash*: if the app dies between the compare-and-set and the effects, that pool's
  reward and feed post are lost. Accepted for v1 (rare, small).
- *Chase-style challenges* give three attempts on an identical board, so the chaser learns it. That is the
  kit's rule for every seeded puzzle; nothing to do here.
- *Prototype numbers* in sections 4.2 and 4.8 came from a throwaway script with a different random generator;
  treat them as expectations and let the tests in this module be the proof.

**v1 (must ship).** Solo pools in three sizes with saves and personal bests; Quick Dip with `submitRun`,
daily and challenge links; Shared Pool with offline-safe log, replay, presence chip, away summary, settlement,
joint bests and drain; The Hunt on the Match kit with both free openings, sonar, private notes, recap,
alternating starter and the three-level bot; comfort levers and hints; all content in section 6.

**Next (first follow-up, same module).** Live cursors in the Shared Pool:

- Channel `arcade-urchin-hunt.cursor`, message `{ p: poolId, c: number, m: 'd' | 'k' }` where `c` is the cell
  under the partner's finger or `-1` on lift; sent on pointer down, on cell change during an aim slide and on
  lift, throttled to 8 per second; never stored.
- The receiving phone draws a ring in the partner's colour with a small otter paw on that cell, eased between
  cells over 80 ms, fading out 2.5 s after the last message or at once on `-1` or when presence drops.
- Cursor traffic is cosmetic only: all state still flows through the log.
- Also next: a "wave" button that sends a one-shot paw wave to the partner's board, and hint explanations in
  words ("this 1 already touches its urchin").

**Later.** Hex pools (`hexNeighbors`, new specs and digit range 0 to 6); the split-view co-op where each
partner sees only half the numbers and may only dip the other half; cell-by-cell screen-reader and switch
navigation; a magnifier lens during aim slide; hunt variants (first to 8 on 8×10, team hunt against the bot);
custom pool sizes and densities; replay of a finished shared pool as a time-lapse card for the feed.

---

## 12. Changes

Corrections made after the kits landed; check these against code already written.

1. **A cleared Shared Pool pays both partners (4.6, 7, acceptance 12):** each phone claims its own keyed `coop.win` and
   stats; the settling phone does the rest. `/pools` must also claim for recently finished pools, or a partner who never
   reopens that pool gets nothing.
2. **Keys everywhere:** `recordOutcome` and `rewardMoment` calls carry keys; the `settled` guards are now optional.
3. **The Hunt** uses `rewards: { win: 0 }` and redirects `/m/:matchId` to `/hunt/m/:matchId`.
4. **Launches (3, 3.4)** use `useArcadeLaunch` and `<LaunchNotice>`.
