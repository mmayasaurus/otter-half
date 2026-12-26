# Sea Battle — `table-sea-battle`

Kind: feature · Size: M · Priority: 1 · Depends on: `table-core-kit`, `table-shell-kit`, `table-bot-kit`,
`table-board-kit`
Route: `/f/table-sea-battle` · Folder: `src/features/table-sea-battle/` · Domain overview:
`docs/specs/table/_overview.md` · File layout and wiring to copy: `docs/specs/table/table-four-in-a-row.md` 11.2

Precedence: where this file and a kit's own spec disagree on a call name or a prop, the kit wins. The rules,
state shapes, numbers and copy here still hold. Section 11.4 lists every kit assumption with its fallback.

Originality: this is the traditional pencil-and-paper game of hidden boats, under a generic name. Ours is a
foggy, hand-inked tide chart; otters lob pebbles and splash marks and buoys record them. Never use a commercial
name, a grid of pegs, grey warships, or the usual warship class names. Our boats are ketch, sloop and skiff.

Sample names used throughout: **Sam** (phone A) and **Robin** (phone B).

---

## 1. Summary and fantasy

Two little coves, one bank of fog. You each anchor five boats on your own tide chart, then take turns lobbing three
pebbles into the mist and listening: *splash*, *splash*, *plonk*. When every deck space of a boat has been plonked it
settles gently onto the sand, its crew paddles ashore with the teapot, and you finally learn its name. First to find
the whole fleet wins.

It suits two busy people because one visit is one complete, satisfying go: open the app, see where your partner's
pebbles landed, throw three of your own, and know the answer at once, even if they are asleep. Hiding boats from
somebody who knows how you think is the part that lasts.

**First thirty seconds.** Your fleet is already anchored when the chart opens, so a new match is one tap from ready.
The first volley lifts three patches of fog, one after another, and one may go *plonk*.

**After a month.** The mind game (does Robin still never use the edges?), forty silly boat names to collect by
sinking them, the Last Reply finish that turns a sure loss into a shared one, three levels of the Tide, and later the
twists in 4.11.

---

## 2. Modes and two-player model

Versus, turn-based, hidden information. The only randomness is the boat names and suggested fleets.

| Mode (`TableMode`) | Seats | v1 | When the partner is away |
|---|---|---|---|
| `partner` | Sam vs Robin, two phones | yes | Fully async. Your volley resolves immediately; they see it land next time. |
| `solo` | me vs the Tide | yes | Fully offline, three levels, never posted to the feed. |
| `tabletop` (one phone) | both, same room | when `TABLE_CAPS.tabletop` is true | The shell's `Curtain` hides the screen between goes. No game code changes. |
| `team` | — | never | One shared fleet would leave nothing to hide from each other. |

### 2.1 Who knows what

The full match, both fleets included, is stored sealed in the shared match document by `table-core-kit`, because this
game defines `viewFor`. Components only ever receive `viewFor(state, me)`. That is why a volley resolves at once while
the partner is away. It is an honour table, not encryption against a determined partner; the shell adds the
domain's honour line to the rules sheet. **No private documents and no custom channel messages are used.**

### 2.2 A match on two phones

| Step | Sam's phone | Robin's phone |
|---|---|---|
| 1. Sam starts a match | Sam's chart with a suggested fleet, already valid. Sam moves two boats and confirms. "Your fleet is anchored. Robin's is still to come." | One "your turn" item when Sam confirms. |
| 2. Robin opens it | "Robin's fleet is anchored" plays if Sam is watching. | Robin sees only that Sam is ready, never where. Robin confirms a fleet. If Robin starts, the first volley follows in the same visit. |
| 3. Robin throws | Nothing until the commit lands. | Three taps, **Fire**, and the three results appear one by one. The turn passes. |
| 4. Sam comes back | Catch-up on **My waters**: three pebbles arrive on Sam's own chart. Then **Their waters** opens for Sam's go. | Nothing. |
| 5. Both are in the match | Each volley plays on both phones within a second of the commit: thrower on *Their waters*, receiver on *My waters*. | Same. |
| 6. The starter finds the last boat | "That's the whole fleet. Robin has one last reply." | One final volley if it could still level the match (4.6). |
| 7. The end | Both charts can be opened, all fog lifted. | Same. |

### 2.3 Turns, sync and conflicts

- **Anchoring** is a simultaneous phase: `toMove` is `'both'` until one seat has anchored, then the other seat, then
  `firstSeat`. Anchoring never depends on the other fleet, so if both confirm in the same second core's
  simultaneous rule re-reads and retries; neither player sees an error.
- **A volley is one commit**, written by core with compare-and-set. Only the seat to move can fire. The same member
  firing from two devices gets one success and one `stale`; the second device then shows the new position.
- **Undo.** Anchoring reveals nothing, so core's free take-back applies until the partner has looked or another
  commit lands. A volley reveals information and can never be taken back. The button says so.
- **Aiming is private.** Hidden games send no ghosts, so the partner sees "Robin's here" but never the aim.
- **Offline.** A volley or fleet confirmed offline is held by the shell and sent on reconnect if nothing changed. No
  result is shown for a held volley: nothing is resolved on the phone before the commit succeeds.
- **No clocks.** A match can sit for weeks, go on the Back Shelf, or be called off with "Call it".

---

## 3. Screens and flows

`App.tsx` is `<TableGameScreen def={def} />`. Lobby, new-match sheet, Our Rules, Catch-up bar, turn bar, menu, result
card and rules sheet belong to the shell. This module supplies `View`, which has four faces.

### 3.1 Layout at 360 × 640

The shell gives the View about 436 px of height and 328 px of width. The View needs **428 px**:

```
┌──────────────────────────────┐
│ [ Robin's waters | Mine  • ] │  44   top row
│                              │   6
│        8 × 8 chart           │ 328   <Board>, 41 px cells, coords on
│                              │   6
│ ▬▬▬▬ ▬▬▬ ▬▬▬ ▬▬ ▬▬   ● ● ○   │  44   fleet strip · pebbles left
└──────────────────────────────┘
  shell caption strip, turn bar: [Undo] [   Fire   ]
```

`<Board reserve={100}>` keeps the board clear of both rows. On taller phones the board stays full width and the spare
height goes above the top row. There is never a page scroll.

### 3.2 Anchor (`!view.sides[me].placed`)

**Purpose:** hide five boats, in one tap or with care.

- **Opening fleet.** The View makes a valid random fleet with `randomFleet` and `Math.random`, **not** the match
  seed, so a fleet can never be worked out from the seed.
- **Draft.** The arrangement lives in a module-level `Map<matchId, Fleet>`, so leaving the screen and coming back keeps
  it. A full reload deals a new suggestion.
- **Top row:** "This fleet is ready. Drag a boat to move it, or tap it and then the water." Once the partner is ready:
  "Robin's fleet is anchored. Take your time." (The shell's coach line never shows here, because a fleet is always proposed.)
- **Bottom row:** **Shuffle** (new random fleet) and **Turn** (enabled when a boat is selected), both 44 px tall.
- **Turn bar:** primary **Drop anchor**, always enabled because the fleet is always valid.

| Gesture | Result |
|---|---|
| Tap a boat | Select it: rope outline, `haptics.tap()`. |
| Tap the selected boat, or **Turn** | `turnBoat` (4.4). If it cannot turn: "No room to turn here. Try it further out." |
| Tap open water with a boat selected | `moveBoat` puts its bow there, clamped to the chart. If a boat is in the way: "The sloop is moored there already." |
| Tap open water with nothing selected | "Tap a boat first, then the water." |
| Drag a boat (10 px threshold, `comfort.drag` on) | It follows the finger, held by the cell that was grabbed. A dashed outline shows where it would land. |
| Release a drag | Snaps to the outline. Over another boat or off the chart it glides home in 140 ms. |

The View owns this drag. Each boat has one absolutely positioned hit area in `Board`'s `overlay` with
`pointer-events: auto; touch-action: none`; a press that never passes 10 px is passed on as a tap on the cell beneath.
The cell buttons underneath give the same abilities to the keyboard and screen readers.

**Proposing.** Whenever `interactive` is true, my side is not placed, and the draft's code differs from the code of
`proposed` (or `proposed` is null), call `propose({ t: 'place', fleet })`. **Compare codes first**, or the effect proposes on
every render. (With `multiStep` a second identical proposal never commits; only the button does.) **Undo** in the turn bar
clears `proposed`; the View answers by restoring the fleet the chart opened with, then proposes that. It counts as Undo only
when `proposed` went from a fleet to null while `interactive` was true before and after and `session.busy` is false. The shell
also clears `proposed` when a commit starts, when a move is refused and when a Catch-up begins; then keep the draft.

### 3.3 Waiting for the other fleet

My chart with my boats, no controls. Top row: "Your fleet is anchored. Robin's is still to come." The bottom row shows
my boats' names in small type, for example "Damp Biscuit · Mild Peril · Aunt Tide · Soup Weather · Nearly There".

### 3.4 Aim and watch (both fleets anchored)

**Top row:** a `SegmentedControl` with "Robin's waters" and "My waters". A dot marks *My waters* when new pebbles
landed there and I have not opened it since. During playback the control follows the action and is disabled.

| Moment | Chart shown |
|---|---|
| My go begins | Robin's waters |
| My volley plays | Robin's waters, and it stays there while I wait |
| Robin's volley plays, live or in Catch-up | My waters; when it ends and it is my go, switch to Robin's waters after 500 ms |
| Any other time | whichever I chose last |

**Robin's waters** draws fog on every open cell, a splash mark, a hit mark, and the full drawing of each sunk boat
under its hit marks. Boats still afloat are never drawn, not even as a hint.

**My waters** draws all my boats, plus Robin's splashes and hits. Tapping there does nothing except show, on a boat, its
name in the caption: "That's the Damp Biscuit. One plonk so far."

**Aiming**, on Robin's waters, when `interactive`:

| Tap | Result |
|---|---|
| Open cell, pebbles left | Place a pebble (`ghost` mark), `haptics.tap()`, `sfx.play('tap', { pitch: 1 + 0.08 × placed })` |
| A cell holding my pebble | Pick it back up |
| Open cell, no pebbles left | "Your pebbles are all out. Tap one to pick it back up." With one-pebble volleys the pebble simply moves. |
| A splash, a hit or a cleared cell | "Already looked there." / "You've hit that one already." / "Nothing can be moored there." |
| Any cell when it is not my go | The shell's own line |

- When exactly `pebbles(view, me)` cells are chosen, call `propose({ t: 'fire', cells })`, cells sorted ascending. With
  fewer, call `cancel()` if something was proposed. All pebbles must be used: a volley cannot be repeated, so a
  half-empty one by accident would sting.
- **Pebbles and `proposed`.** The shell sets `proposed` to null the moment **Fire** is pressed, before the server answers, and
  puts the volley back if the phone turned out to be offline. So:
  - while `session.busy` or not `interactive`, leave the local pebbles alone; clear them when my own volley
    count (`view.volleys[me]`) has grown, or when it is no longer my go;
  - `proposed` null while still `interactive`, and not through the View's own `cancel()` (keep a ref), is **Undo**: clear them.
    The ref is what lets one pebble be picked up without dropping the other two;
  - `proposed` is a volley that differs from the local pebbles (offline hold): adopt its cells.
- **Hint** (practice, the shell's lamp): draw `p.hint`. A `fire` hint puts a `hint` mark on its cells and places no pebble; a
  `place` hint replaces the draft fleet, exactly like **Shuffle**.
- **Fleet strip:** five silhouettes of the fleet on the shown chart, at their true relative lengths. Sunk ones are
  tilted, dimmed and struck through; tapping one says "The Damp Biscuit, a sloop. Found." To the right on my go: one dot
  per pebble, filled while still in hand.
- **Policy.** `reveals` is true for a volley, so the shell uses `explicit`: only **Fire** commits, with the note "Can't be
  taken back".

### 3.5 Over

The top row offers both charts, starting with the one that ended the match. All boats are drawn: found ones settled,
others riding at anchor with their names. The source is `view`; when a match was called off, `view` is still masked, so
use `session.fair.finalState ?? view`. If neither shows the other fleet, keep the fog and say nothing. The shell's
result card opens over this; closing it leaves the charts explorable.

### 3.6 Empty, loading and error states

| State | What is shown |
|---|---|
| `phase === 'loading'` | The empty chart at 40 % with fog, no text; the shell owns the loader. |
| `phase === 'shelved'` | The chart as it stands, no input. |
| A view that fails its shape check | The shell's error card. Never a half-drawn chart. |
| Unpaired member | The shell offers solo only. |

---

## 4. Rules and mechanics

### 4.1 Chart and fleet

- Cells are numbered `row × size + col`, row 0 at the top, `size = 8`. Names follow `squareGrid`: cell 0 is `a8`,
  cell 63 is `h1`. `rules.ts` has its own `cellName(cell, size)`: letter `a…` plus `size − row`.
- Fleet, in this fixed order: **ketch 4, sloop 3, sloop 3, skiff 2, skiff 2**. 14 cells of 64.
- Boats lie straight, along a row (`dir 0`) or down a column (`dir 1`). `at` is the top or left cell (the bow).
  They may touch, even side by side. They may not overlap or leave the chart.

### 4.2 Types (`rules.ts`)

```ts
import type { Outcome, Seat, SeedCursor, TableEvent, TableGame } from '@/kits/table-core-kit';

export interface SeaRules { lastReply: boolean }                        // v1; 4.11 adds four more keys
export const CLASSIC: SeaRules = { lastReply: true };
export const FLEET = [4, 3, 3, 2, 2] as const;

export interface Mooring { at: number; dir: 0 | 1 }
export type Fleet = Mooring[];                                         // same order as FLEET

export interface Boat { len: number; at: number; dir: number; sunk: boolean; name: number }   // HIDDEN (-1) when masked
export type CellMark = 0 | 1 | 2 | 3;                                  // open · splash · hit · cleared (4.11 only)
export interface Side { placed: boolean; boats: Boat[]; marks: CellMark[] }   // marks: pebbles thrown AT this side

export interface SeaState {
  cur: SeedCursor; rules: SeaRules; size: number;
  first: Seat; turn: Seat;                                             // turn is meaningful once both have placed
  sides: [Side, Side];                                                 // by owner seat
  light: [number, number];                                             // two-pebble volleys left (Head Start)
  reply: number | null;                                                // pebbles in the Last Reply once offered
  volleys: [number, number]; best: [number, number];                   // by thrower; best = most hits in one volley
  over: Outcome | null;
}
export type SeaMove = { t: 'place'; fleet: Fleet } | { t: 'fire'; cells: number[] };

export type SeaEvent = TableEvent & (
  | { t: 'placed'; seat: Seat }
  | { t: 'volley'; seat: Seat; cells: number[] }
  | { t: 'shot'; seat: Seat; cell: number; hit: boolean }
  | { t: 'sunk'; seat: Seat; boat: number; len: number; at: number; dir: 0 | 1; name: number }
  | { t: 'reply'; seat: Seat; pebbles: number }                        // seat = the one who may reply
  | { t: 'over'; seat: Seat; how: 'fleet' | 'held' | 'double' });      // seat = winner; the replier when 'double'
```

In every event except `reply` and `over`, `seat` is the thrower (or the one anchoring). `placed` carries no layout, not
even as `secret`. Every other field is public the moment it happens, so `eventFor` is not needed.

### 4.3 The engine (`TableGame<SeaState, SeaMove, SeaEvent, SeaRules>`)

| Member | Behaviour |
|---|---|
| `id`, `version` | `'table-sea-battle'`, `1` |
| `setup(rules, seed, ctx)` | Missing keys come from `CLASSIC`. Marks all 0; boats have `at` and `dir` `HIDDEN`, `sunk: false`. `first = turn = ctx.firstSeat`. Names: shuffle `0…39` with `fork(seed, 'names')`; seat 0 gets the first five, seat 1 the next five. Head Start: `light[otherSeat(forSeat)]` = 4 or 6 (4.9). |
| `toMove(s)` | `over` → `null`; neither placed → `'both'`; one placed → the other seat; else `turn`. |
| `legalMoves(s, seat)` | `[]` if the seat may not act. Anchoring: 4 fleets (4.5). Firing: `sampleVolleys` (4.5). **A sample, not the full list**; `apply` is the authority. |
| `apply(s, m, seat)` | 4.4 and 4.6. Pure. |
| `outcome(s)` | `s.over` |
| `scores(s)` | Boats found by each seat: `[sunk on side 1, sunk on side 0]` |
| `viewFor(s, v)` | 4.7 |
| `reveals(s, m)` | `m.t === 'fire'` |
| `forced` | Omitted. A volley is always the player's own tap. |
| `explainIllegal(s, attempt, seat)` | Runs the same checks as `apply` and returns the sentence, else `null`. |
| `encode` / `decode` | 4.8 |

### 4.4 Anchoring

`apply` for `place`, checks in order (each throws `IllegalMoveError` with the sentence):

1. Match over: "This one's finished." Seat already placed: "Your fleet is already anchored."
2. `fleet` is not five entries: "All five boats need a mooring."
3. A boat leaves the chart, or `dir` is not 0 or 1: "That boat is hanging off the chart."
4. Two boats share a cell: "Two boats can't share a mooring."

Then copy `at` and `dir` into the boats, set `placed`, emit `placed`.

Pure helpers used by the View (in `fleet.ts`):

- `cellsOf(at, dir, len, size)`, `fits(at, dir, len, size)`, `fleetProblem(fleet, lens, size): string | null`.
- `moveBoat(fleet, i, cell, grab = 0)`: puts the boat's `grab`-th cell on `cell`, sliding it back along its own line until
  it fits the chart. Returns the new fleet, or the index of the boat in the way.
- `turnBoat(fleet, i)`: the boat turns around its bow cell `p`. Try `at = p − k × step` for `k = 0 … len − 1` (`step` is
  `size` going down, 1 going across; stay in the same row or column). The first that fits and overlaps nothing wins.
  None: return `null` and leave the fleet alone.

### 4.5 Random fleets and sampled moves

`randomFleet(draw, lens, size)`, with `draw(max)` returning an integer in `[0, max)`: for each length in order, list every
free mooring (all `dir 0` with `at` ascending, then all `dir 1`), and take `options[draw(options.length)]`. If a list is
empty, start the fleet again. The View passes `Math.random`; the engine passes a cursor.

- `legalMoves` while anchoring: fleets for `i = 0 … 3` drawn from `fork(s.cur, 'fleet-' + seat + '-' + i)`.
- `sampleVolleys(open, n)` while firing. `open` is the ascending list of open cells, `L` its length, `n = pebbles`. If
  `L === n` return `[open]`. Otherwise, for `i = 0 … L − 1`, take the cells `open[(i + floor(k × L / n)) mod L]` for
  `k = 0 … n − 1`, sort them, and drop duplicates. Every open cell appears in at least one volley, so random self-play
  reaches the whole chart.

Because only public marks are used, `legalMoves(viewFor(s, seat), seat)` equals `legalMoves(s, seat)`.

### 4.6 A volley

`open(s, seat)` counts the 0 marks on the **other** side. `base = light[seat] > 0 ? 2 : 3`.
**`pebbles(s, seat) = min(s.reply ?? base, open)`.**

Checks, in order: over: "This one's finished." · not both placed: "Both fleets need to be anchored first." · not my turn:
"It isn't your go just yet." · wrong number of cells: "Use all three pebbles." (or "Use both pebbles." / "One pebble
to throw.") · a repeated cell or one off the chart: "Each pebble needs its own patch of water." · a mark that is not
open: "Already looked there."

Then, with `q` the thrower and `t` the other seat:

1. Sort the cells ascending; the order never changes the result. Emit `volley`.
2. For each cell set the mark to 2 if a boat of `t` covers it, else 1. Emit `shot`. If that was the boat's last open
   cell, set `sunk` and emit `sunk` straight after the shot.
3. `volleys[q] += 1`; `best[q] = max(best[q], hits)`; if `reply` is null and `light[q] > 0`, `light[q] −= 1`.
4. **All of `t`'s boats are sunk:**
   - `reply` is set (`q` is replying): draw, `{ kind: 'draw', reason: 'double' }`, emit `over` `double`.
   - `q === first`, `rules.lastReply` is on, and `t` still has to hit **3 cells or fewer** on `q`'s side: offer the
     **Last Reply**. `reply = 3`, `turn = t`, emit `reply`.
   - Otherwise `q` wins, reason `'fleet'`, emit `over` `fleet`.
5. **Not all sunk:** if `reply` is set, the reply fell short and `first` wins with reason `'held'`; emit `over` `held` with
   `seat = first`. Otherwise `turn = t`.

Why it works this way:

- If the second player finishes first, both have thrown the same number of volleys, so no reply is due.
- The reply is only offered when three pebbles could level the match. The cells still to hit are 14 minus the hits, which
  both players can already count, so skipping a hopeless reply leaks nothing and saves a pointless visit.
- The Last Reply is always three pebbles, also with a Head Start.

### 4.7 `viewFor(s, viewer)`

- `over` is set: return `s` unchanged.
- Otherwise, for each side the viewer does not own (both, for `'spectator'`): every boat with `sunk: false` gets
  `at`, `dir` and `name` set to `HIDDEN`. `len`, `sunk`, `placed` and all `marks` stay.
- All other fields are public. Applying it twice changes nothing.
- A hit on a boat that is still afloat does **not** say which boat it was. The View must not imply it either: two
  touching boats are a fair trick.

### 4.8 Move codes and text

Numbers are two base-36 digits. Place: `p` then `at × 2 + dir` for each of the five boats (11 characters). Fire: `f` then each
cell ascending (7 characters for three pebbles). `decode` throws on anything else.

`describe(e, names)`, with `A` the event's seat and `B` the other:

| Event | Line |
|---|---|
| `placed` | "Sam's fleet is anchored." |
| `volley` | "Sam throws at c5, d2 and g7." |
| `shot` | hit: "Plonk! A hit at c5." · miss: "Splash. Just water at d2." |
| `sunk` | "That's the Damp Biscuit, a sloop. Sam found it." |
| `reply` | "The whole fleet is found. Robin has one last reply." |
| `over` | `fleet`: "Sam found the whole fleet." · `held`: "Close, but not quite. Sam found the fleet first." · `double`: "Both fleets found. Call it a draw and put the kettle on." |

### 4.9 Who starts, and Head Start

- Core's default `first: 'loser-starts'` is used as it is.
- **Head Start** makes the leader throw two pebbles instead of three for their first few volleys. Two options:
  `light-4` "Two pebbles for four volleys" and `light-6` "Two pebbles for six volleys". `apply: () => ({})`; `setup`
  reads `ctx.headStart`.
- The architect's note gives the leader two pebbles all match. That is far too strong: in simulation an equally skilled
  leader who starts wins about 7 % and loses 90 %. Limited to the opening volleys (300 simulated games each, leader
  starting, leader / other / draw):

| Head Start | Equal skill | Clearly stronger leader (Surge vs Ripple) |
|---|---|---|
| none | 44 / 45 / 11 | 79 / 14 / 7 |
| `light-4` | 31 / 58 / 11 | 63 / 29 / 8 |
| `light-6` | 23 / 66 / 10 | 55 / 34 / 11 |

### 4.10 The Tide (`bot.ts`)

The Tide sees only `viewFor(state, its seat)`. It anchors with `randomFleet` and throws one pebble at a time in its head,
three times, then commits the volley.

**Score of an open cell.**

- *Swell and Surge*, `heat(view)`: for every boat length still afloat (each boat counted, so two sloops count twice), every
  direction and every mooring that covers no splash, no cleared cell and no cell of a sunk boat: let `k` be the number
  of loose hits it covers (hits not belonging to a sunk boat). Skip it if `k` equals its length. Add `10^k` to each open
  cell it covers.
- *Ripple*, `follow(view)`: 0 everywhere, except open cells directly beside a loose hit, which score 1, or 2 if the cell on
  the opposite side of that hit is also a loose hit. Take the highest when several apply.

**Choosing one volley** (`ruleBased`, returns a bare move). Copy the marks and repeat `pebbles` times:

1. Rank the open cells by `100 × score`.
2. With chance `blunderRate`, slip: among cells after the first that score lower than it but within `blunderSpan`, take the
   first four and pick with weights 4, 3, 2, 1. No such cell: carry on.
3. Otherwise add noise `g × evalNoise` to each score (`g` as in bot-kit 4.7) and take the highest, ties at random.
4. Mark the chosen cell as a splash in the copy, so the next pebble spreads out.

All randomness comes from the policy's `rng`.

| Level | Score | `blunderRate` | `blunderSpan` | `evalNoise` | Volleys to find a random fleet |
|---|---|---|---|---|---|
| Ripple | `follow` | 0.25 | `BLUNDER_ANY` | 30 | about 15.8 |
| Swell | `heat` | 0.10 | 250 | 500 | about 14.1 |
| Surge | `heat` | 0 | 80 | 0 | about 12.8 |

Purely random throwing needs about 20.6. `thinkMs` stays at the kit's defaults; `timeBoxMs` is irrelevant, as the work
takes a few milliseconds. Bot-kit's suggested default tuning for Swell made it almost as strong as Surge, hence 500.

`disclosures`: `ripple`: "At Ripple, the Tide throws at random until something goes plonk, then tries next door."
`all`: "The Tide picks its pebbles one at a time and may slip on any of them."

**Membership.** The kit replaces a move whose key is not among `legalMoves`, and our `legalMoves` is a sample. Pass the bot a
thin wrapper, `const botGame = { ...game, encode: (m) => m.t }`: every volley then has the key `'fire'` and every fleet
`'place'`. Moves travel to the worker as plain objects, not codes, so nothing else is affected. A test must prove that
the real `apply` accepts every move the bot makes.

### 4.11 Twists (later; specified so they are data and small branches, not a redesign)

Extra rule keys: `chart: 8 | 10`, `volley: 'three' | 'one' | 'afloat'`, `again: boolean`, `touching: boolean`. Bump `version`
when they are added.

| Preset | Rules | Notes | Simulated, Swell vs Swell (starter / second / draw) |
|---|---|---|---|
| `single-shots` "Big chart, single shots" | chart 10, volley `one`, `again` on | Fleet 5-4-3-3-2, 17 cells; the 5 is a **schooner**. A hit throws again as a new commit by the same seat (event `again`; `volleys` counts visits). Finding the whole fleet never throws again. The Last Reply is always offered, since a streak could level it. 32 px cells: use the board's loupe (needs `BOARD_CAPS.loupe`). | 49 / 48 / 3 |
| `salvo` "Salvo" | volley `afloat` | Pebbles = your own boats afloat, except that the starter's very first volley is **two**. The reply size is the number of boats the replier had afloat before the final volley. | 48 / 50 / 1 (61 / 38 / 1 without the smaller opening) |
| `no-touching` "No touching" | `touching` off | Boats may not touch, even at corners. After a volley, every open cell around a boat it sank becomes 3 and one event `clear { cells }` follows. | 40 / 42 / 18 |

### 4.12 Golden vectors

Use these verbatim. Seeds follow `table-core-kit` 4.2.

- `randomFleet` from `fork({ seed: 'otter', n: 0 }, 'fleet-0-' + i)`: `i=0` → `p0b250z1102`, `i=1` → `p0m2n043e03`,
  `i=2` → `p0y1d1p1f2v`.
- `heat` on an empty chart: cell 0 → 10, cell 8 → 15, cells 27, 28, 35, 36 → 28 (the maximum), sum 1344.
- `heat` with one hit at 27: cells 26, 19 → 108; 28, 35 → 109; cell 0 → 10. With hits at 27 and 28: 26 and 29 → 468; 25
  and 30 → 150; 19 → 108; 35 → 109.
- `sampleVolleys` on an empty chart, `n = 3`: 64 volleys, the first is `[0, 21, 42]`.

Matches. Both sides use the tidy fleet `p000g0w1c1s`; seat 0 starts. `P1…P5` = `f000102 f030809 f0a0g0h f0i0o0p f0w0x1r`
finds it in five volleys. `M1…M5` = `f141516 f171819 f1a1b1c f1d1e1f f1g1h1i` all miss.

| # | Volleys, seat 0 / seat 1 alternating | Result |
|---|---|---|
| V1 | P1–P5 / P1–P5 | After seat 0's fifth: `reply`. After seat 1's fifth: draw `double`; volleys `[5, 5]` |
| V2 | P1–P5 / P1–P4 then `f1p1q1r` | Seat 0 wins, `held`; volleys `[5, 5]` |
| V3 | P1–P5 / M1–M4 | Seat 0 wins at once, `fleet`, no `reply`; volleys `[5, 4]` |
| V4 | M1–M5 / P1–P5 | Seat 1 wins, `fleet`, no `reply` |
| V5 | as V1 with `lastReply: false` | Seat 0 wins after its fifth volley, `fleet` |
| V6 | P1–P5 / P1, P2, P3, then cells 18, 24, 60 | Three cells to go: `reply` is offered |
| V7 | P1–P5 / P1, P2, P3, then cells 18, 59, 60 | Four cells to go: no `reply`, seat 0 wins |
| V8 | seat 0 on `light`: cells 0, 1 / cells 0, 1, 2 | Both accepted; a three-cell volley by seat 0 is refused with "Use both pebbles." |

Event order of the fifth `P` volley in V1: `volley`, `shot` hit 32, `shot` hit 33, `sunk` (length 2), `shot` miss 63, `reply`.

The simulation figures in this file come from a small throwaway model written for this spec (300 to 1,500 games per
row), not from the finished module. The twist figures in 4.11, except Salvo's smaller opening, used a slightly sharper Swell (`evalNoise` 150). Expect a few points of drift and re-measure with `selfPlay`.

### 4.13 Edge cases

| Case | Behaviour |
|---|---|
| Fewer open cells than pebbles | `pebbles` shrinks to the number of open cells; the only volley is all of them. |
| One volley sinks two or three boats | One `sunk` event each, directly after the finishing shot. |
| Both confirm fleets in the same second | Core retries; both are kept. |
| Partner anchors while I am still arranging | My draft is untouched; only the top row changes. |
| Partner calls it off while I aim | The shell shows the result; local pebbles are dropped. |
| Screen closed between Fire and the animation | The volley is committed. On return the chart shows the result and *Watch that again* replays it. |

---

## 5. Data model

This module creates **no collections of its own**. `table-core-kit` writes everything under this game's id:

| Collection | Content | Visibility | Write |
|---|---|---|---|
| `table-sea-battle.matches/{matchId}` | Envelope plus `SeaState`, stored `Sealed` because the game defines `viewFor` | shared, sealed | compare-and-set (`ifRev`) batch per commit |
| `table-sea-battle.turns/{matchId}.{nnnn}` | Move code, events, note, reactions | shared, sealed | set in the same batch |
| `table-sea-battle.solo/{memberId}.{slot}` | Practice game against the Tide | private to the member | plain set, works offline |
| `table-core-kit.index`, `.results`, `.rules`, `.comfort`, `.series` | Lobby rows, results, Our Rules, comfort | as core defines | as core defines |

- **Local only:** the draft fleet (module-level `Map`), chosen pebbles, the selected boat and the visible chart.
- **Channel traffic:** only what core and the shell already send (presence, reactions). Never an aim, a draft, or a
  "still arranging" signal.
- **Size.** A state is under 1.5 KB; a match has at most 50 commits.

---

## 6. Content needed

All text lives in `content.ts`, no JSX. Tone: dry, kind, slightly damp. Never military, never gloating. "Found" and
"settles", not "destroyed"; "Call it", never "surrender".

### 6.1 Boat names: 40

One to three words, at most 16 characters, original, no real vessels, brands, people or pop-culture references. No name may be
rude, and none may refer to sinking, drowning or death. "The" is added by the sentence, so names do not include it. Examples:

Damp Biscuit · Mild Peril · Aunt Tide · Soup Weather · Nearly There · Left Sock · Polite Cough · Borrowed Jumper ·
Two Teaspoons · Wobbly Plank

### 6.2 Rules pages: five

| # | Title | Body | Demo |
|---|---|---|---|
| 1 | Two coves, one fog | "You each hide five boats on your own chart: a ketch of four, two sloops of three and two skiffs of two. They lie straight, never overlap, and may touch." | my chart, five boats |
| 2 | Three pebbles a go | "On your go, pick three patches of fog and press **Fire**. You find out straight away: a splash is water, a plonk is a boat. A volley can't be taken back." | three results |
| 3 | Finding a boat | "Plonk every part of a boat and it settles on the sand. You learn its name and see where it lay. Until then you won't know which boat you hit." | sunk sloop beside a loose hit |
| 4 | The last reply | "Whoever starts gets a small edge. So if they find the whole fleet first, and three pebbles could still level it, the other player gets **one last volley**. Both fleets found is a draw." | none |
| 5 | Hiding well | "• Edges are easy to forget.\n• Boats side by side look like one big one.\n• Try something you never do. Your partner has noticed what you always do." | two touching boats |

Demos are `<Board>` without `onCell`, 200 px high, from fixed data. The shell adds the honour line and, for solo, the Tide's.

### 6.3 Labels and lines

| Key | Text |
|---|---|
| Our Rules toggle `lastReply` | "Last reply" · help: "If the starter finds the fleet first, the other player gets one final volley when it could level things." |
| Preset `classic` | "Classic" · "An 8 by 8 chart, five boats each, three pebbles a go." |
| Coach, first aim | "Pick three patches of fog, then Fire." |
| Coach, first loose hit | "Something's there. Try the water next to it." |
| Coach, last reply (thrower) | "One last volley. Find what's left and it's a draw." |

After my own volley the caption shows one line by number of hits. Write four variants for each; pick with
`(volleys + first cell) mod 4`, so both a replay and a reload show the same one. Examples:

- 0 hits: "Three splashes. The fog is keeping quiet." · "Very wet. Very empty."
- 1 hit: "One plonk. Somebody spilled their tea."
- 2 hits: "Two plonks. You're onto something."
- 3 hits: "Three out of three. Were you peeking?"

### 6.4 Manifest

Title "Sea Battle"; tagline "Hide five boats. Lob three pebbles into the fog."; icon ⛵; keywords `boats`, `ships`, `fleet`,
`grid`, `hidden`, `guess`, `board`.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

The module calls **no platform service directly**. `scoreLines` and `feats` are its only inputs to core's result pipeline.

**Rewards** (weight 2, paid by core, idempotent):

| Event | Each partner | Couple |
|---|---|---|
| Finished partner match, any result, both past the floor of 4 commits | 8 Shells | 10 Bond XP |
| First finished partner match (passport stamp "Foghorn Reach") | 10 Shells | 1 Pearl, 20 Bond XP |
| Practice game finished | 1 Shell, at most 5 a day across the table | none |

The winner earns nothing extra. The shortest possible match is six commits by the winner and five by the other seat, so every
naturally finished match clears the floor.

**Notifications.** One "your turn" per seat flip, from core. The Last Reply is an ordinary seat flip. Nothing is sent about hits,
boats found, or a quiet match, and no notification names a result.

**Activity feed.** One line per finished partner match, with the first `feed: true` feat. Never for practice, called-off
matches or single volleys.

**Score lines** on the result card, in seat order: "Boats found" (`scores`), "Volleys" (`volleys`), "Pebbles on target"
("14 of 33": hits and hits plus splashes on the other side), "Best volley" (`best`).

**Feats** (`featsOf(final)`, at most three, in this order):

| id | Condition | Line | seat | feed |
|---|---|---|---|---|
| `double-find` | draw `double` | "Both fleets found in the very same round" | none | true |
| `dry-fleet` | winner has all five boats afloat | "Found the lot without losing a boat" | winner | true |
| `quick-find` | winner used 8 volleys or fewer | "Found five boats in {n} volleys" | winner | true |
| `three-plonks` | `best` is 3 | "Three plonks in one volley" | that seat; none if both | false |

Called-off matches have no feats. **Stats** kept by core: played, wins, draws, record by starter, Head Start matches apart,
practice results by level. No streaks, ratings or accuracy league.

---

## 8. Juice and delight

**Look.** The board uses the member's board theme; `BOARD_LOOKS` offers "tidechart", which suits this game best. On top, in
`underlay`: fog puffs on open cells of the partner's chart (three fixed shapes, chosen by `cell mod 3`, no animation at
rest), hand-inked boats with a round bow, one mast per two cells and a small flag in the owner's colour. Found boats sit
lower, tilted 4°, with two bubbles. Every drawing is inline SVG.

**Playback of one commit** (times at 1×, divided by the speed setting):

| Event | Time | Motion | Sound and haptics |
|---|---|---|---|
| `placed` | 500 ms | Five small anchor ripples along the edge of the fog. Never at boat positions. | `place` |
| `volley` | 250 ms | The right chart slides in; pebble dots gather at the edge nearest the thrower | `whoosh`, volume 0.5 |
| `shot` | 420 ms each | A pebble arcs in for 260 ms, the fog puff parts, then the mark appears | miss: `splash`; hit: `pop` at pitch 0.7, `haptics.medium()` |
| `sunk` | 700 ms, then 350 ms for further ones in the same volley | The outline inks itself in, the boat settles, a tiny otter crew paddles off with a teapot | `success`, `haptics.success()` for the thrower, `haptics.light()` for the owner |
| `reply` | 600 ms | A lantern swings across the fog | `notify` |
| `over` | 600 ms | All fog lifts in a diagonal wave | `win` when I won or drew, otherwise `whoosh`; `celebrate` belongs to the shell |

The longest normal commit (three shots, three boats, `over`) is about 3.5 s, inside the shell's watchdog. Use
`usePlayEvents`; keep a display state `shown`, advanced with `applyEvent(shown, e)` after each step and reset to `view` when
`playing` becomes null. Do not read results from `view` during playback: it is still the position before the commit.

**Otters.** During my wait, my partner's `OtterAvatar` (28 px) peeks over the top edge of their chart. It ducks when a pebble
splashes beside it and looks `worried` for a second after a hit. In practice a small wave stands in for the Tide.

**Restraint.** The owner of a hit boat gets a soft sound and the funny crew, never a red flash, a shake or `lose`.

---

## 9. Accessibility and settings

- **Not colour alone.** Splash is two open rings, hit is an eight-pointed burst, a chosen pebble has a dashed ring, a found boat
  has an outline and a strike-through in the strip. All are board-kit marks except the boats.
- **Touch.** Cells are 41 px at 360 px width, under the 44 px guideline. That is acceptable because aiming is always
  reversible until **Fire**, a separate 48 px button.
- **Spoken cells** through `describeCell`: "c5, fog" · "c5, pebble ready" · "c5, splash" · "c5, hit" · "c5, hit, Damp Biscuit, found" ·
  on my chart "c5, your sloop Mild Peril, hit". A loose hit on the partner's chart never names a boat.
- **Announcements.** Playback uses the shell's live region with `describe` lines. Do not add a second live region.
- **Keyboard.** Arrow keys move, Enter or Space chooses. While anchoring, `R` turns the selected boat, as does **Turn**.
- **Reduced motion.** No arcs, slides, settling or fog wave: each event is a 150 ms fade, and each shot still gets its own
  step so the results can be followed. Speed `off` shows all results at once.
- **Sound off** loses nothing: every sound has a mark and a line.
- **Comfort settings used:** speed, drag, learner hints, left-handed (shell), board theme. No settings of its own.
- Text and strip icons reach 4.5:1 in both app themes. The board looks the same in light and dark mode, as the kit defines.

---

## 10. Acceptance checklist

1. **Two phones, full match.** Sam starts a match and anchors. Robin, with the app closed until then, gets one "your turn",
   opens it, anchors, and the starter throws. Volleys alternate until one fleet is found. Both phones show the same
   result card, the same volley counts, and 8 Shells each, once, also after a reload.
2. **Async.** With Robin's phone closed, Sam's volley shows its three results immediately. When Robin opens the match, those
   three pebbles land one by one on *My waters*, then *Sam's waters* opens for Robin's go.
3. **Live.** With both in the match, a volley appears on the other phone within about a second, on the correct chart.
4. A new match can be made ready with one tap on **Drop anchor**; the suggested fleet is always valid.
5. Boats can be moved and turned by drag, by taps alone, and by keyboard alone. No sequence produces an overlapping or
   overhanging fleet.
6. Moving a boat away and back does not commit the fleet. Only the button does.
7. Both phones press **Drop anchor** at the same moment: both fleets are kept and no error appears.
8. **Fire** is unavailable with fewer than three pebbles, shows "Can't be taken back", and no Undo is offered afterwards.
   Picking up one pebble leaves the other two in place.
9. **Nothing leaks.** On Robin's phone, before the end, no DOM attribute, accessible name, log line or `session.view` value contains
   the position or name of a boat of Sam's that is still afloat, nor which boat a loose hit belongs to.
10. The Last Reply appears in V1 and V6, not in V3, V4, V5 or V7, and a double find is shown as a draw on both phones.
11. After the end, and after "Call it", both charts can be opened with all boats and names.
12. Practice works in airplane mode at all three levels, survives a reload mid-game, and never reaches the feed.
13. The bot's worker receives only a masked view, and the real `apply` accepts 1,000 consecutive bot moves.
14. In `selfPlay` with alternating starters, 200 games: Surge beats Ripple in at least 65 %, and Swell beats Ripple in at least 52 %.
15. With `light-4` the leader has two pebbles for exactly four volleys, and the strip and coach line say so.
16. At 360 × 640, in both themes: chart, top row, strip, caption and turn bar are visible with no page scroll in any direction.
17. With reduced motion there are no moving pebbles, and each of the three results can still be followed.
18. A volley fired offline shows the shell's "Your move is safe here" banner and no result until it has been sent.
19. All vectors in 4.12 pass; `fuzzSelfPlay` finishes 300 games within 50 commits each, with and without Head Start.
20. The catalog entry has `hidden: true`, matching the presence of `viewFor`.

---

## 11. Build notes

### 11.1 Files (about 1,050 lines of code, 330 of tests, 100 of e2e)

```
src/features/table-sea-battle/
  feature.ts        manifest                                                                 20
  App.tsx           <TableGameScreen def={def} />                                             6
  def.ts            wiring (below)                                                           50
  fleet.ts          cellsOf, fits, fleetProblem, moveBoat, turnBoat, randomFleet             110
  rules.ts          types, engine, sampleVolleys, viewFor, applyEvent, codes, featsOf        260
  bot.ts            heat, follow, pickVolley, botGame, botSpec                                110
  bot.worker.ts     serveBot(botSpec)                                                          3
  View.tsx          face choice, chart switch, playback, proposing                           190
  Anchor.tsx        arranging: selection, drag layer, Shuffle, Turn                          130
  Waters.tsx        one chart: fog, boats, marks, describeCell; fleet strip; demos           170
  content.ts        every string, names, rules pages                                         130
  fleet.test.ts, rules.test.ts, bot.test.ts, e2e.play.mjs, README.md
```

`rules.ts`, `fleet.ts`, `bot.ts` and `content.ts` import no React and no board kit, because they run in the worker and in node.

```ts
export const def: TableGameDef<SeaState, SeaMove, SeaEvent, SeaRules> = {
  game,
  ruleSpecs: [{ key: 'lastReply', kind: 'toggle', default: true, ...TEXT.lastReply }],
  presets: [{ id: 'classic', kind: 'classic', rules: CLASSIC, ...TEXT.classic }],
  headStarts: [{ id: 'light-4', label: 'Two pebbles for four volleys', apply: () => ({}) },
               { id: 'light-6', label: 'Two pebbles for six volleys', apply: () => ({}) }],
  rulesPages, View,
  bot: { connect: () => connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
         levels: ['ripple', 'swell', 'surge'], card: (level) => levelCard(botSpec, level), lines: TIDE_LINES },
  scoreLines, feats: (final) => featsOf(final), coach,
  layout: { multiStep: true, cellPx: 41, minViewPx: 428, ownSounds: true,
            primaryLabel: (view, me) => (view.sides[me].placed ? 'Fire' : 'Drop anchor'),
            bothStatus: 'Anchor your fleet. {name} can do it at the same time.' },
  comfort: { looks: BOARD_LOOKS },
};
```

`coach(view, me)`: null while my side is not anchored; `reply !== null` → the last-reply line; no volley of mine yet → the first-aim
line; a hit on the other side that belongs to no found boat → the loose-hit line; else null. It reads the masked view only.

`multiStep: true` makes the shell skip its own legality check, which this game needs because `legalMoves` is a sample.

Build order: `fleet` and `rules` with tests; `bot` with tests; `Waters` from fixed data; `Anchor`; `View` with playback; e2e;
otters and polish last.

### 11.2 `e2e.play.mjs` outline

Test hooks: each of **my own** boats, and any boat visible after it is found, has `data-boat="<len>,<at>,<dir>"`. The chart root has
`data-waters="mine|theirs"`. Cells are the board kit's `data-tb-cell`. Boats that must stay hidden have no element at all.

1. A: New game, Classic, **Shuffle**, move one boat by taps. Read A's five `data-boat` values. `shot('anchor')`. Confirm.
2. B: open the match; expect no `data-boat` that belongs to A. Read B's boats. Confirm.
3. Whoever has the go throws first. A always throws at B's cells in order, three at a time; B always throws at water, computed from
   A's values. After A's first volley: expect three hits on A, and the same three on B's *My waters*. `shot('aim')`, `shot('incoming')`.
4. After the volley that finds the first boat, expect its name on both phones.
5. Finish. A needs five volleys. Expect the same winner on both phones, both charts fully visible on both, and 8 Shells each.
   `shot('over')`.
6. A: practice at Ripple with the network off; one full exchange of volleys.

### 11.3 Unit tests

- `fleet`: `fits` at every edge; `moveBoat` clamping, `grab` and blocking; `turnBoat` at all four edges and when boxed in; 2,000 random
  fleets are valid; the three seeded vectors.
- `rules`: V1–V8 with exact event order; each illegal case with its sentence; one volley sinking three boats; fewer open cells than
  pebbles; anchoring in either order gives the same state; `encode` / `decode` round trip and rejection; purity on a frozen state;
  `describe` non-empty for every event; `applyEvent` over a commit's events equals the new view for both seats.
- `viewFor`: idempotent; for 300 random mid-match states, change the hidden boats of the other side to another layout consistent with
  the marks and assert that the masked views are **identical**. This catches any leak, not only the obvious fields.
- `legalMoves` is equal on state and view; every sampled volley is legal; the samples cover every open cell for `L = 1 … 64`, `n = 1 … 3`.
- `fuzzSelfPlay`: 300 games, `maxCommits: 50`, for Classic, last reply off, and both Head Starts.
- `bot`: the `heat` vectors; Surge with hits at 27 and 28 always includes 26 or 29; every move is accepted by `apply`; the win rates in
  acceptance item 14.
- `content`: 40 unique names within the length limit; page and title limits. Catalog: `hidden` equals `!!game.viewFor`.

### 11.4 Kit assumptions, asks and fallbacks

| # | Assumption or ask | Fallback |
|---|---|---|
| A1 | `layout.primaryLabel` as a function `(view, me) => string`. **Built** in the shell; no request needed. | – |
| A2 | With `multiStep` and no proposal, the disabled primary shows `primaryLabel`. **Built.** | – |
| A3 | Views show charts after the end themselves, because `TableGameDef` has no slot for the result or Fair Shake card. | None needed. |
| A4 | Board-kit drag and loupe are both built (`BOARD_CAPS`). v1 needs neither: the kit drags a token from cell to cell, a boat spans several cells, so the View's own layer (3.2) stays. | – |
| A5 | `Board` supports `underlay`, `overlay`, `describeCell` and `reserve` from day one, as its spec says. | Position boats and fog in a sibling `<svg>` with the same viewBox under a transparent board. |
| A6 | The bot kit compares moves only through `moveKey`, which uses `encode` (4.10). | Hand the shell a small `ShellBotHandle` that calls `pickVolley` on `viewFor(view, seat)` on the main thread and waits 600 ms. |
| A7 | After a `stale` commit the shell retries once only if `moveKey(m)` is in `session.legal`; our sampled list may not contain the volley. | The pebbles are cleared and the member aims again. Rare, since only one seat can fire. |
| A8 | "Call it" leaves `view` masked and fills `session.fair.finalState`. | The fog stays; nothing breaks. |

Two more facts from the shell's code. My own volley reaches `playing` only after the server has accepted it, so no result can be
peeked at; between **Fire** and that moment show the pebbles hovering while `session.busy`. While I am still anchoring, my partner's
`placed` commit arrives without `playing` (the view just changes), so the top row must read `view.sides[other].placed`.

### 11.5 Risks

- **A leak through the interface**, not the engine: a hit drawn differently at a boat's end, an aria-label, a test attribute, an animation at
  a hidden position. The "swap the hidden fleet" test covers data; check the DOM by hand on two real screens.
- **A propose loop while anchoring** if codes are not compared first (3.2). Guard it and test it.
- **Lost pebbles** when `cancel()` clears `proposed` (3.4). Use the ref.
- **Drag against page gestures** on iOS. The tap route must be complete, so drag can be cut without losing anything.
- **Scope.** Cut in this order: otter peeking, crew with teapot, fog wave, drag. Never cut masking, the Last Reply, or tests.

### 11.6 v1 and later

**v1:** Classic; anchoring by suggestion, taps and drag; three-pebble volleys; found boats with names; Last Reply with its toggle; both
charts with automatic switching; Catch-up and live playback; Head Start (moved up from the architect's "later" list: it is one counter
in the engine and no new interface); the Tide at three levels, offline; end reveal; score lines, feats, five rules pages; all tests.

**Later, in this order:**

1. **No touching**, then **Salvo** (4.11): small engine branches, no new layout.
2. **Big chart, single shots**, with the board kit's loupe.
3. **One-phone mode**, when core and the shell enable `tabletop`. Check that nothing hidden is mounted behind the curtain.
4. **Harbour log:** after ten matches together, a shared card with habits both can already see in finished matches ("Robin's ketch likes the
   left edge"), and a list of boat names found so far.
5. **Name your own fleet:** five names per member, used instead of the drawn ones.

Never: a throwing timer, "your partner is waiting" reminders, a sign that shows how long someone took to anchor, or warship styling.

### 11.7 Changes (review of 26 December 2026)

Rules, state, codes, vectors and presets are unchanged. Checked against the kits' code:

1. `def`: `primaryLabel` is now the function form ("Drop anchor" / "Fire"); added `ownSounds`, `bothStatus`, `coach`, and the bot's
   `card` and `lines`. Drop the request file of the old A1.
2. 3.2 and 3.4: when `proposed` becomes null, and when the draft or the pebbles are kept, cleared or adopted.
3. The practice hint is in v1, because the shell always offers its lamp when a bot is connected.
4. The first-anchoring coach line moved into the top row.
