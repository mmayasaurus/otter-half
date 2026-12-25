# arcade-tide-tables — Tide Tables

Kind: feature · Size: L · Priority: 2 · Depends on: `arcade-kit`, `arcade-board-kit`
Route: `/f/arcade-tide-tables` · Catalog variants hosted here: `quick6`, `full9` (both ms, lower is better)
Binding references: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/arcade/_overview.md`, `arcade-kit.md`,
`arcade-board-kit.md`.

Originality: sudoku is a traditional public-domain puzzle and keeps its generic name in the UI. Everything around
it is ours: two inks, tide charts, the territory race, the Navigator's Notebook, the copy. Every grid is generated
by our own code; no puzzle is copied from a book, site or app. Never name or imitate another product.

Vocabulary used strictly throughout:

- **Grid** — the puzzle. `n` is 6 or 9; a grid has `n × n` **cells**, index `i = row × n + col`, from 0.
- **Unit** — one row, one column or one box. **Peers** of a cell — every other cell sharing a unit with it.
- **Symbol** — a value `1 … n`, drawn as a digit or as a shell. **Given** — a value printed at the start.
- **Entry** — a value a player wrote. **Note** — a small pencil mark. **Candidate** — a value no peer holds.
- **Clash** — the same symbol twice in one unit. **Slip** — an entry that differs from the solution. Every clash
  between entries contains a slip, but a slip need not clash yet.
- **Ink** — a member's colour and stroke pattern on the cells they filled.
- **Comfort** — the player's own openly shown `arcade-kit` setting (`calm` · `rolling` · `choppy`).
- **Assist** — a Check or a hint used in a timed dip; each adds 10 seconds.

---

## 1. Summary and fantasy

A tide table is a page of numbers that turns out to be the sea. This one is a sudoku you fill in together, each in
your own ink. One of you settles a corner at breakfast, the other finishes the row at midnight, and when the last
number lands the page washes over and becomes a **tide chart**: a little woven picture, in two colours, of who was
where. It goes on the wall with the others.

It suits two people because sudoku is normally the loneliest puzzle there is. Here the grid stays open for both,
live or days apart; a 6×6 is small enough for a kettle's worth of time; a race for the same cells has you both
laughing at one empty square; and when either of you is stuck, the otter explains *why* a number goes there, so
you get better at it rather than being handed the answer.

**First thirty seconds.** The lobby's main button opens a 6×6 with a symbol already picked and every place it
already sits lit up. One tap writes it with a wet-ink flourish. On a shared grid the partner's entries are
already there in their colour, shimmering if they are new since the last visit.

**After a month.** Every grid is new; four 9×9 grades that keep their word; a wall of tide charts; the Notebook
filling with techniques you have really used; the daily and blind duels; a joint territory par to beat.

---

## 2. Modes and two-player model

| Mode (mode id) | Model | Grids | State lives in |
|---|---|---|---|
| **Solo** (`solo`) | solo | 6×6 gentle, easy · 9×9 gentle, easy, medium, hard | my private work document |
| **Shared Grid** (`together`) | async persistent co-op, live co-op when both are on it | same six | one shared board document |
| **Quick Six** (`quick6`) | solo, blind or chase duel, Daily Dip | seeded 6×6 easy | private work + `submitRun` |
| **Full Nine** (`full9`) | solo, blind or chase duel | seeded 9×9 easy | private work + `submitRun` |
| **Territory** (`territory`) | live versus with a joint goal | seeded 6×6 easy or 9×9 easy | one shared board document + the kit's versus link |

No mode uses the platform Match kit. Territory is tier "next" (section 11.6) and its card is hidden while
`KIT_CAPS.versusLink` is `false`.

**What each partner sees and does**

- **Solo.** Only my phone is involved. My unfinished grids are private; my partner sees nothing about them.
- **Shared Grid.** Both phones show the same grid. There are no turns: either of us writes in any empty cell at any
  moment. An entry appears at once on my phone and within about a second on my partner's, in my ink. While we are
  both on the grid I see a small paw on the cell my partner last touched. Notes are each our own: my partner's
  notes never clutter my grid. Comfort is also our own, so my phone may underline a slip that my partner's does
  not. When the last cell is right, both phones turn the grid into its tide chart.
- **Quick Six, Full Nine.** Each phone solves the identical grid by itself. `arcade-kit` seals and compares the
  times.
- **Territory.** We both tap ready, both see 3-2-1, and the same grid opens on both phones. A correct entry claims
  the cell for whoever got there first (the server decides); a wrong one costs only me four seconds of not writing.
  Claimed cells fill with the claimer's ink on both phones. A shared par ring runs beside the counts: beating par pays us both,
  whoever claimed more.

**When the partner is away, offline, or not yet joined**

- Solo, Quick Six and Full Nine work with no partner and no network. Generation runs on the phone.
- A Shared Grid never waits. Entries are plain optimistic merges; offline ones are queued and merge cell by cell on
  reconnect (4.8). On opening it I see what changed: "Sam inked 7 cells" and those cells shimmer once.
- Territory needs both phones. If one drops, the kit holds the spot for 45 seconds; if the round is then void, the
  grid **becomes a Shared Grid** with every claimed cell kept (4.9). Nobody loses and nothing is wasted.
- If the partner is not online, the Territory card offers a nudge and "Start a Shared Grid instead".
- Not paired (`usePartner() === null`): solo and timed dips work; Shared Grid and Territory render `PartnerGate`.

---

## 3. Screens and flows

| Path | Screen |
|---|---|
| `/` | Lobby (`<ArcadeLobby>`) |
| `/solo` | Solo picker. `/solo/:size/:grade` plays (`size` is `6` or `9`) |
| `/together` | Shared grids: open ones, start one |
| `/board/:boardId` | One shared grid, or its tide chart once finished |
| `/dip/:variant` | A timed dip (`quick6` or `full9`), optionally with `?daily=<raftDay>` or `?challenge=<id>` |
| `/territory` | Size choice and live lobby. `/territory/:variant` is the ready check, the round and its result |
| `/charts` | The wall of tide charts |
| `/notebook` | The Navigator's Notebook. `/notebook/:techniqueId` opens one card |

At the root, `useArcadeLaunch('arcade-tide-tables', RULES_VERSION)` handles deep links. `daily` and `challenge`
redirect with `replace` to `/dip/<variantId>` keeping the parameter; a non-playable state renders `<LaunchNotice>`.
`?mode=solo` → `/solo`, `together` → `/together`, `quick6` / `full9` → `/dip/…`, `territory` → `/territory`.
`?match=` is ignored.

### 3.1 Lobby (`/`)

`<ArcadeLobby gameId="arcade-tide-tables" modes hero extras howTo describeComfort />`.

- **Hero**: a 96 px strip holding the latest tide chart (or, before the first, a plain page with two pens) and one
  primary button, by precedence: "Back to our grid" (an open shared grid; the most recently updated) · "Keep going"
  (my newest solo work) · "Quick 6×6" (solo, easy).
- **Mode cards**, in order:
  1. `together`, model `async-coop`: "One page, two inks. Fill it now or over days." Badge "Sam is here" when the
     partner is on a grid, else "2 open".
  2. `solo`: "Six by six for a kettle, nine by nine for a sofa."
  3. `quick6`, model `async-duel`, `variantId: 'quick6'`: "A fresh 6×6 on the clock."
  4. `full9`, model `async-duel`, `variantId: 'full9'`: "The long one, timed."
  5. `territory`, model `live-versus`, `needsPartnerOnline: true`: "Same grid, same moment. Claim cells, beat par."
- **Extras**: a "Tide charts" row (the last six as 48 px thumbnails → `/charts`) and a "Navigator's Notebook" row
  ("5 of 8 stamped" → `/notebook`).
- `describeComfort`: calm "Clashes and slips are marked for you" · "Hints that explain, as many as you like";
  rolling "Check when you want to" · "Three explained hints a grid"; choppy "No checking, no hints, no clock on
  show". Shared footer: "In timed dips, a check or a hint adds 10 seconds."
- The kit adds bests, rivalry, open challenges, today's dip, the comfort picker and how-to.

States: cached data renders at once. A new Raft shows no extras except the Notebook row. No error state.

### 3.2 The grid (`<TideGrid>`, shared by all modes)

DOM only: a CSS grid of real `<button>` cells, no canvas and no loop. Memoise each cell on its own props.

```tsx
<TideGrid
  geo={Geo} values={Uint8Array} givens={Uint8Array}
  owners?={Uint8Array}                 // shared and territory: 0 none, 1 seat 0, 2 seat 1
  notes={Uint16Array}                  // bit d-1 set = note d; already cleaned (4.4)
  active={number}                      // active symbol, 0 = none
  cursor={number}                      // focused cell, -1 = none
  marks={{ clash: Set<number>; slip: Set<number> }}
  hint?={HintView}                     // highlighted unit, cells, struck candidates
  partnerCursor?={{ cell: number; color: string }}
  fresh?={ReadonlySet<number>}         // shimmer once
  symbols={'digits' | 'shells'} disabled?={boolean}
  onCell={(i: number, how: 'tap' | 'hold') => void}
/>
```

- **Size**: `cell = floor(min((W − 16 − 4) / n, 56))` with `W` the container width. At 360 px that is 37 px for 9×9
  and 56 px for 6×6. Box borders are 2 px, inner lines 1 px. The 37 px cell is above the board kit's
  `MIN_TOUCH_CELL` (32), and no tap in the grid is destructive without the Eraser.
- **Looks.** Given: bold `ink` on `surface-2`. My entry and my partner's: the symbol on a 14% wash of the owner's
  colour, with a 2 px stroke along the bottom edge: solid for seat 0, dashed for seat 1. In solo there is no wash
  and no stroke. Digits use `color-mix(in oklab, <member colour> 45%, <ink>)`; if that gives under 4.5:1 against the
  cell, use plain `ink` (the wash and stroke still carry the owner). Shells are `<SeaTokenIcon>` at 72% of the cell.
- **Highlights**, strongest first: focused cell (2 px `primary` ring); same symbol as active (`primary-soft` fill, and
  notes of that symbol bold); peers of the focused cell (faint tint). Both highlight kinds can be switched off.
- **Clash**: a wavy underline plus a small `!` in the corner. **Slip**: a double ripple ring plus a dot. Never colour
  alone; `warn` tokens, not `bad`.
- **Notes**: a fixed 3-column mini-grid (3×2 or 3×3), 9 px at 37 px cells. With shells the notes stay digits (a
  shell at 9 px is noise) and the keypad shows which digit each shell is.

### 3.3 Controls under the grid (thumb zone)

- **Keypad.** 6×6: six keys in one row (at least 48 × 56 px). 9×9: two rows of five, `1–5` and `6–9` plus the
  **Eraser** (at least 60 × 48). On 6×6 the Eraser sits in the tool row. Each key shows the symbol and how many are
  left to place (`n` minus the count on the grid, never below 0); at 0 it dims and gets a tick but stays usable.
- **Tool row**: a `SegmentedControl` **Pen | Pencil**, **Undo**, and up to two comfort buttons: **Check** (calm and
  rolling) and **Hint** (calm: unlimited; rolling: "Hint · 3" counting down). Choppy shows neither. In timed dips both
  carry a "+10s" tag. Territory shows neither.
- **Hint panel** replaces the keypad while open (it never covers the grid), section 3.4.
- With `arcade.leftHanded` on, the tool row mirrors.

### 3.4 Hint panel

A card in the keypad's place. It never writes into the grid.

1. **Where to look**: the unit glows, the technique is named: "Look at the top-left box. Something has only one
   home." Buttons **Show me why**, **I see it** (closes).
2. **Why**: one page per reasoning step (4.6), usually one; with more, "1 of 2" and **Next**. Each page highlights
   its cells and strikes the candidates it rules out. Final page: "So this cell is 4." Buttons **Got it** (closes and
   makes that symbol active, so the next tap writes it) and **About this trick** (opens the Notebook card in a `Sheet`).

If the grid has a slip, the hint is instead "Before that: this one doesn't fit" with the earliest-index slip marked.

### 3.5 Solo (`/solo`, `/solo/:size/:grade`)

- Picker: a size switch (6×6 · 9×9) and grade cards. Each card: name, one line, usual time, "Keep going" if I have work there,
  and my own best (from my private log). "Start fresh" on a card with work asks for confirmation.
- Play: `<ArcadeShell gameId hud howTo settings>`; HUD objective "9×9 · Easy" and "31 to go"; the timer shows except
  under choppy or when the "Show solo timer" setting is off (default off: solo is not a race).
- Medium may take a moment to generate: "Drawing your grid…" over an empty grid, at most about 0.7 s (4.3).
- **Finished**: the page washes, then a card with grade, time (if shown), "Tricks this grid needed: locked rows,
  pairs" with Notebook links, Shells granted, and **Another one** (same size and grade), **Lobby**.
- Pause-sheet rows: symbols, input order, highlights, note clean-up, solo timer, `<CalmEffectsRow>`, and **Save and
  leave** (leaves at once; the work document keeps everything).
- Unknown size or grade in the URL → replace with `/solo`.

### 3.6 Shared grids (`/together`, `/board/:boardId`)

- **Hub**: open grids (at most 3) as rows: thumbnail in both inks, "9×9 · Medium · 22 to go", partner presence dot,
  row menu **Wash it away** (deletes for both, with confirm). Below, **Start one**: size, grade, **Start**. With 3 open:
  "Three pages are on the table already. Finish or wash one away first." Empty state: two otters, one pen: "Nothing
  on the table. Start a page and leave it open for each other."
- **Board**: `<ArcadeShell>` with objective "Our grid · 22 to go", `AvatarPair` with presence, and "Sam is here"
  when they are on this grid. No timer, ever. Same controls as solo.
- **Tell Sam** in the pause sheet: a manual nudge ("Your tide: our 6×6 has 9 to go"), at most once an hour per grid.
- **Finished**: both phones play the wash; the tide chart appears with date and size, rewards, and **Another
  together**, **Charts**. A finished grid opened later goes straight to its chart, with a **Show the numbers** toggle.
- Missing or deleted → "This page was washed away." with a button to `/together`. Offline → the
  `useConnection()` chip "Offline. Your ink will dry when you're back."; writing continues.

### 3.7 Timed dip (`/dip/:variant`)

- **Cover**: the grid is hidden: "Tap to turn the page. The clock starts when you do." On resume: "Tap to keep
  going · 1:12 so far". The grid is covered whenever the clock is stopped (pause sheet, app hidden).
- **Play**: `<ArcadeShell context wakeLock>` with `<Hud timerMs>` (omitted under choppy). `<ChallengeBanner>` and the
  daily tag come from the shell.
- **Finished**: `<ResultsScreen result outcome onRetry onExit canChallenge extra>` in the same frame; `extra` shows
  assists ("Two assists, +0:20") and technique links. `onRetry` starts a free dip on a new seed.

### 3.8 Territory (`/territory`, `/territory/:variant`)

- Size choice: "Quick 6×6, about 2 minutes" and "Full 9×9, about 10". If the partner is at the other table
  (presence), a chip says "Sam is at the 6×6 table" and tapping it goes there. Then `<LiveLobby link onSolo>`.
- During the 3-2-1 the grid is generated and shown covered.
- **Round**: HUD with both counts beside each otter ("Mara 11 · 9 Sam") and a par ring; the grid; the keypad;
  Pen | Pencil. No Undo for claims, no Eraser for claims, no Check, no Hint.
- An entry of mine shows wet (outlined, pulsing) until confirmed, then fills. Beaten to it: the cell fills with their
  ink and "Sam got there a whisker sooner." No cooldown for that.
- **Cooldown**: the keypad sinks under a small water line that drains for 4 seconds; Pencil still works.
- **Result**: the tide chart, both counts, the par line ("Par 2:24, you two took 1:58"), equal Shells, **Rematch**, **Lobby**.

### 3.9 Tide charts (`/charts`) and Notebook (`/notebook`)

- Charts: a 3-column wall, newest first, each opening `/board/:id`. Filter **All · 6×6 · 9×9**. Empty: "Finish a grid
  together and its chart hangs here."
- Notebook: eight technique cards, all readable from the start. A card gets a wave stamp with a date once I have
  finished a grid that needed it or had a hint explain it. Each card: name, two or three sentences, one small diagram.

---

## 4. Rules and mechanics

Constants (`logic/constants.ts`):

| Name | Value | Meaning |
|---|---|---|
| `RULES_VERSION` | `1` | Bump when a seed would give a different grid, or the timing or assist rules change |
| `GEN_ATTEMPTS` | `20` | Attempts for seeded grids; **never** a wall-clock limit |
| `MEDIUM_BUDGET_MS`, `MEDIUM_ROUNDS` | `600`, `25` | On-phone medium generation before the bank is used |
| `ASSIST_MS` | `10000` | Added per Check or hint in a timed dip |
| `ROLLING_HINTS` | `3` | Per grid, per member |
| `COOLDOWN_MS` | `4000` | Territory wrong entry |
| `PAR_MS_PER_CELL` | 6×6: `6000` · 9×9: `12000` | Territory par = empties × this |
| `OPEN_BOARDS_MAX` | `3` | |
| `TOGETHER_MIN` | `3` | Cells each partner must have inked for a shared grid to count as together |
| `UNDO_MAX` | `200` | |
| `SAVE_DEBOUNCE_MS` | `2000` | Private saves |
| `CURSOR_MIN_MS`, `CURSOR_FADE_MS` | `150`, `4000` | Live cursor send rate and fade |
| `CHECK_SHOW_MS` | `2500` | |
| `HOLD_MS` | `350` | Long press |

### 4.1 Geometry

`geo(6)` has boxes **3 columns wide and 2 rows tall**; `geo(9)` has 3 × 3. Box index is
`floor(row / boxH) × (n / 3) + floor(col / 3)`. Units are numbered rows `0 … n−1`, columns `n … 2n−1`, boxes
`2n … 3n−1`. Cells inside a unit are listed by ascending index. Candidates are bitmasks (bit `d − 1` = symbol `d`).

A grid is **solved** when every cell equals the stored solution. Every puzzle has exactly one solution, so this is the
same as "full with no clash"; a test asserts that.

### 4.2 Solver, counter and grader

**`countSolutions(geo, values, limit = 2)`**: depth-first search with row, column and box masks. Each step takes the
first cell in index order with 0 or 1 candidates; if there is none, the cell with the fewest, lowest index on ties.
Stops at `limit`. A starting clash returns 0.

**Techniques**, cheapest first. The rank is the array position.

| Rank | Id | Finds | Player name |
|---|---|---|---|
| 0 | `box` | a symbol with one possible cell in a box | Only home |
| 1 | `line` | the same in a row or column | Only gap |
| 2 | `only` | a cell with one candidate | Last one standing |
| 3 | `point` | in a box, a symbol's cells all share one row or column → remove it from the rest of that line | Locked line |
| 4 | `claim` | in a line, a symbol's cells all share one box → remove it from the rest of that box | Locked box |
| 5 | `npair` | two cells of a unit holding the same two candidates between them → remove those from the unit | Twins |
| 6 | `hpair` | two symbols of a unit confined to the same two cells → remove everything else there | Hidden twins |
| 7 | `ntrip` | three cells sharing three candidates | Triplets |
| 8 | `htrip` | three symbols confined to three cells | Hidden triplets |

`point` and `claim` share one Notebook card, "Locked in", which makes eight cards.

- `findSingles(values, cands)` returns every available placement, one per cell, in the order: `box` by unit then
  symbol; `line` by unit then symbol; `only` by cell index. A cell already listed is not listed again.
- `findElimination(cands, maxRank)` returns the **first** elimination that removes at least one candidate, scanning
  by rank, then unit index, then symbol (or cell/symbol combinations in lexicographic order). `point` and `claim` need
  at least two cells. Pairs and triples need every member cell to be unsolved.

**`rate(geo, givens, maxRank = 8)`** repeats until full or stuck: if there are singles, apply **all** of them (that
is one *wave*; recompute candidates as each is placed) and record the wave's size; otherwise apply one
elimination; if neither exists, it is stuck. It returns
`{ ok, hardest, waves, necks, eliminations, used, solution }`, where `hardest` is the highest elimination rank used
(0 when only singles were needed) and `necks` counts bottleneck waves: waves of at most 2 (6×6) or 3 (9×9) placements
made while more than `n` cells were still empty.

Because a harder technique runs only when nothing cheaper remains, `hardest` is the least powerful toolbox that can
finish the grid. It does not depend on scan order and is unchanged by the relabelling and permutations in 4.3. A grid that `rate`
finishes has exactly one solution, since every step was forced.

**Grades** are a promise about technique, never a clue count:

| Grade | Key | Needs | Extra limits | Clues | Usual time |
|---|---|---|---|---|---|
| Gentle 6×6 | `g6` | singles | waves 1–3, necks 0 | 18 | 2 min |
| Easy 6×6 | `e6` | singles | waves 3–6, necks ≤ 1 | 12–16 | 3–5 min |
| Gentle 9×9 | `g9` | singles | waves 1–5, necks 0 | 38–39 | 8 min |
| Easy 9×9 | `e9` | singles | waves 5–10, necks ≤ 2 | 30–33 | 12 min |
| Medium 9×9 | `m9` | `hardest` 3–5 | | about 27 | 20 min |
| Hard 9×9 | `h9` | `hardest` 6–8 | | about 26 | 30 min |

6×6 stops at easy on purpose: in the prototype 15 of 4,000 fully dug 6×6 grids needed more than singles.

### 4.3 Generation

`rng`, `fork` and `shuffle` are the platform game kit's. Draw order matters for seeded grids; follow it exactly.

**`generateSeeded(key, seed)`** for `g6 e6 g9 e9`. Pure, synchronous and identical on every phone. For attempt
`a = 0 … GEN_ATTEMPTS − 1`, with `A = rng(seed).fork('tt.' + key).fork(a)`:

1. **Fill.** The search of 4.2 on an empty grid, limit 1, with `R = A.fork('full')`; at every node the candidates in
   ascending order are passed through `R.shuffle`.
2. **Dig.** `order = A.fork('dig').shuffle([0 … n²−1])`. For each `i` still filled: the pair is `i` and
   `n² − 1 − i` (one cell if equal). Skip it if removing it would leave fewer clues than the floor (`g6` 18,
   `e6` 12, `g9` 38, `e9` 30). Otherwise remove it and keep the removal only if `rate(…, maxRank 2).ok`.
3. **Accept** if the waves and necks fit the grade table.

If no attempt is accepted, use the last one: it is still unique and singles-only. As a last check the accepted grid
must have `countSolutions === 1`; a failure throws in development.

**Never use elapsed time to choose a seeded grid.** Two phones run at different speeds and would get different puzzles.

Reference vectors (rows top to bottom, `.` empty):

| Key, seed | Givens | Solution |
|---|---|---|
| `e6`, 1 | `.3.6.. .1.3.5 4..... .....2 1.2.3. ..3.4.` | `235614 614325 426153 351462 142536 563241` |
| `e6`, 7 | `.1.... .25.3. ...5.2 6.2... .3.42. ....1.` | `316254 425631 143562 652143 531426 264315` |
| `e9`, 3 | `..37.4..8 54.8...76 ........4 98...2.1. .3.....9. .2.5...87 3........ 69...1.45 2..4.73..` | `163794258 542813976 879265134 985672413 736148592 421539687 354986721 697321845 218457369` |

**`generateMedium(seed)`** is used only where the grid is then stored (solo and Shared Grid), so a time budget is safe:

1. Fill as above, then dig single cells (no pairs, no floor) with `maxRank 5`.
2. If `hardest ≥ 3`, go to 4. Otherwise put back 8 random removed cells, dig again in a fresh random order, and repeat.
3. Run one round per task (`setTimeout 0` between rounds). After `MEDIUM_BUDGET_MS` or `MEDIUM_ROUNDS`, use the bank.
4. **Soften**: in random order, put clues back one at a time while `hardest` stays at least 3, up to 27 clues.

**Hard grids always come from the bank** (6.1): on-phone search took seconds and sometimes failed. A bank grid is never served as stored.
`transformGrid(givens, solution, geo, rng)` disguises it with a random relabelling of symbols, a shuffle of rows
within bands, of bands, of columns within stacks and of stacks, and for 9×9 a coin-flip transpose. This keeps both uniqueness and
grade. Pick the base with a device-local rotation so the same one does not return until all have been used.

Prototype measurements (this algorithm, Node on a desktop; expect a phone to be several times slower):

| Key | Seeds | Fell back | Most attempts | Median / 99th percentile |
|---|---|---|---|---|
| `g6` | 20,000 | 0 | 3 | 0.2 / 23 ms |
| `e6` | 20,000 | 0 | 5 | 0.5 / 23 ms |
| `g9` | 4,000 | 0 | 4 | 2 / 25 ms |
| `e9` | 4,000 | 0 | 4 | 12 / 41 ms |
| medium | 60 | 0 | | 0.1 s, worst 0.5 s |
| hard | 60 | 5 | | 0.7 s, worst 3.8 s |

Uniqueness was confirmed with the counter on the first 500 seeds of each seeded key, and the transform kept the grade on all
medium and hard grids tried (up to 30 each).

### 4.4 Entering symbols

Two input orders, chosen in settings: **Symbol first** (default) and **Cell first**.

| Symbol first: tap on | Pen | Pencil | Eraser |
|---|---|---|---|
| empty cell, a symbol active | write it | toggle that note | clear my notes there |
| empty cell, nothing active | focus the cell; the next key writes there | same, as a note | clear my notes there |
| my entry holding the active symbol | erase it | nothing | erase it |
| any other filled cell | make its symbol active | make its symbol active | erase it (never a given) |

- A **long press** (`HOLD_MS`) on an empty cell uses the other of Pen and Pencil for that one tap.
- Tapping the active key again makes nothing active. Choosing any symbol leaves Eraser mode.
- **Cell first**: a tap focuses a cell; a key writes there or toggles a note; Eraser acts on the focused cell. Writing
  over my own entry replaces it. Writing over my partner's needs Eraser first, in both orders.
- **Automatic note clean-up is a view, not an edit**: `visibleNotes(i) = notes[i] & ~symbolsHeldByPeers(i)`. Raw notes
  stay stored, so undoing an entry brings its notes back. Filled cells show no notes. The setting turns the filter off.
- **Undo** reverts my own last entry, erase or note change, newest first, for this screen visit. For entries on a
  shared grid it applies only if the cell still holds what I left there; otherwise that step is dropped silently.
- **Full but not solved**: calm and rolling, "Full, but something's off. Check?" with the Check button pulsing;
  choppy, "Full, but something's off." and no location. This message is free at every level.

### 4.5 Comfort levels

| | calm | rolling | choppy |
|---|---|---|---|
| Clashes | marked at once | shown by Check | never |
| Slips, solo and shared | marked at once | shown by Check | never |
| Slips, timed dip | shown by Check | shown by Check | never |
| Check | yes, unlimited | yes, unlimited | no |
| Explained hints | unlimited | 3 per grid | no |
| Timer on screen | yes | yes | no (still recorded) |
| Notes, highlights, undo | yes | yes | yes |

- **Check** marks every current clash and slip for `CHECK_SHOW_MS`, or says "All dry so far." It changes nothing.
- On a shared grid each phone uses its owner's level. The rolling hint count is per member per grid.
- Territory ignores comfort except that choppy hides the clock.
- Changing comfort never changes a seed, a grid or a reward. In a sealed dip the kit locks the level.

### 4.6 Hints that explain

`explain(geo, values, solution): HintChain | { slip: number }` is pure and uses only what is on the grid:

1. If any entry is a slip, return the lowest such index.
2. Candidates come from the visible values, not from the player's notes.
3. If `findSingles` is non-empty, the hint is its first item: one step.
4. Otherwise apply `findElimination` repeatedly, collecting steps, until a single appears. Take the first one.
5. **Prune**: from the last collected elimination back to the first, drop a step if every remaining step's pattern
   still holds and the target single is still available without it. A pattern holds when: for `point`, `claim` and
   hidden sets, the unit has no candidate of those symbols outside the listed cells; for naked sets, no listed cell
   has another candidate.
6. Return the kept eliminations followed by the placement. Every step has `technique`, `unit`, `cells`, `symbols`,
   `removes` and, for the last, `place`.

It is stateless, so a player who takes no notes never gets the same elimination twice as a "new" hint. In the
prototype, following hints from start to end solved every grid tried; on hard grids 95% of hints were one step and the longest was five.

Worked example. From this medium position (row 1 first)
`32.54.7.. .8.623..9 ...71.... 1923.68.. .....1... 6....4.1. 9..862473 ..3195... ...437...`:

- Step 1, `point`, box 1, symbol 1: "In the top-left box, 1 can only go in these two cells, and both are in column 3.
  So no other cell in column 3 can be a 1." Strikes 1 from row 7 column 3 and row 9 column 3.
- Step 2, `line`, row 7: "Now row 7 has only one place left for a 1: here."

### 4.7 Timed dips

- `quick6` uses key `e6`, `full9` uses `e9`. Both are singles-only on purpose: a race should test flow, not whether
  someone has met a hidden twin.
- Seed: free `newSeed()`; daily `launch.daily.seed`; challenge `launch.challenge.seed`.
- **Chase challenges** give the answerer up to three dips, which on one fixed grid would be a memory test. So the
  answerer's dip number `k = 3 − attemptsLeft` (0, 1, 2) plays the grid itself for `k = 0` and
  `transformGrid(…, rng(seed).fork('chase').fork(k))` after that: same grade and same reasoning, new look.
- The clock counts active milliseconds with a monotonic timer. It starts when the cover is tapped and stops whenever
  the cover is up. It ends at the entry that solves the grid.
- `score = floor(activeMs) + ASSIST_MS × assists`; `durationMs = floor(activeMs)`. The HUD shows the score, and a small
  "+10" floats off the clock at each assist. A hint counts once, when opened. A Check counts even if it finds nothing.
- `submitRun({ gameId: 'arcade-tide-tables', variantId, seed, rulesVersion: RULES_VERSION, score, durationMs, comfort,
  context, runId, detail: { clues, assists } })`. No ghost.
- The dip is saved, so leaving never costs time or an attempt. A saved dip with another `rv` is discarded.
- Nothing times out and nothing is ever recorded as a loss.

### 4.8 Shared Grid: merge rules

Entries live in **one document as a sparse map**, so two phones writing at once merge cell by cell.

- `cellKey(i) = i.toString(36).padStart(2, '0')`. Value `code = seat × 10 + symbol` (1–9 for seat 0, 11–19 for seat 1).
  No key means empty. `seat` is the member's index in `useSpace().members`.
- Write: `db.merge(BOARDS, id, { cells: { [key]: code } })`. Erase: the same with `null`. Both are plain optimistic
  writes, instant locally and queued offline. Each tap is its own merge.
- Consequences, pinned by tests on a pure `applyPatch`: different cells always both survive, in either order; for the
  same cell the one the server applies last wins, for that cell only; an erase removes only that cell.
- If my partner's write replaces mine, the cell swaps with a small swirl. No message.
- **Finishing** is a compare-and-set so its effects happen once:
  `db.update(BOARDS, id, cur => cur?.status === 'open' && isSolved(cur) ? finish(cur) : undefined)`. `finish` sets
  `status: 'done'`, `doneAt: now()`, `by` (owner per cell, packed) and empties `cells`. The phone whose update made
  the change runs section 7. Any phone that opens a solved but open grid tries again.
- **Offline finish**: my phone plays the wash at once and settles on reconnect. If merging leaves the grid unsolved, it
  reopens with "The tide moved a few numbers while you were apart. Nearly there."
- **Together** means each partner owns at least `TOGETHER_MIN` cells in `by`. If not, the grid is still finished and
  charted, but pays only the finisher's first-of-day Shells.
- **What changed**: the device keeps the last seen `cells` keys per grid; on opening, partner-owned keys not in it shimmer.

### 4.9 Territory

**Start.** `link = useVersusLink<never, never>({ gameId, variantId, bestOf: 1, rulesVersion: RULES_VERSION })`, where
`variantId` is `quick6` or `full9`. When `link.status` becomes `countdown`, both phones generate the grid from
`link.seed` and create board `v.<seed base 36>` with `db.update(…, cur => cur ? undefined : fresh)`; the first wins and
the contents are identical anyway; the board's `startAt` is the link's **first** start time and never changes. Input
opens at `link.startAt`. After a hold the same round goes on with the same seed and board, and the kit moves
`link.startAt`: keep input closed until the new one, and touch nothing on the board.

**Writing a symbol** `d` in empty cell `i`:

1. If I am cooling down, ignore it (the water line bumps).
2. If `d` is not the solution, start my cooldown: `coolUntil = t + COOLDOWN_MS` on a monotonic clock. The entry shows for
   400 ms and is never sent. A cooldown cannot stack or be extended.
3. If it is right, show it wet and queue a claim. Claims leave my phone one at a time, in order.

**Claim**, one `db.update` on the board:

```ts
(cur) => {
  if (!cur || cur.mode !== 'territory' || cur.status !== 'open' || cur.cells[key]) return undefined;
  const next = { ...cur, cells: { ...cur.cells, [key]: code } };
  return isFull(next) ? finish(next) : next;
}
```

The server applies writes in order, so exactly one partner gets each cell. On `ConflictError` after the SDK's retries,
requeue once. On `OfflineError`, drop the wet entry; the link's away handling takes over.

**End.** When the board is `done`: `mine` and `theirs` are counts from `by`, `took = doneAt − startAt` with the
board's own `startAt` (both phones get the same number; a hold counts against par), and
`par = empties × PAR_MS_PER_CELL` (24 empties on 6×6 → 2:24). Each phone calls
`link.finishRound({ score: 0, survived: mine >= theirs })`. Exactly one survivor wins; both surviving with
equal scores is a tie. Do **not** pass the claim count as the score: these variants are "lower is better" and the kit would crown
the wrong otter. The kit settles the rope, rivalry, stats and `versus.played`.

If `took <= par`, the phone whose claim finished the board also reports the joint win (section 7). Winning by claims
pays nothing extra.

**Broken round.** `ArcadeShell` with `link` shows `HoldingYourSpot`. When the round is void
(`awayReason === 'round-void'`, or I chose to continue or save), first call `link.leave()` (otherwise "continue" puts
the kit in solo mode and the race would be kept as a timed dip), then either phone runs `db.update` to change
`mode: 'territory'` to `'shared'` if the board is open and has at least one claim; an untouched board is deleted.
Both then go to `/board/<id>` with "The race drifted off, so the grid is yours to finish together." This may exceed
`OPEN_BOARDS_MAX`, which only blocks starting new ones.

### 4.10 Edge cases

- **Two phones start a shared grid at once**: two grids; harmless.
- **Grid washed away while I am on it**: the "washed away" state; my notes for it are deleted.
- **A late offline write to a finished grid**: `cells` is ignored once `done`.
- **Daily rollover mid-dip**: submit with its own `raftDay`; the kit decides whether it counts.
- **Two of my own devices**: private work is last write wins.
- **Unpaired then paired**: seat 0 is the first member; nothing migrates.

---

## 5. Data model

All collections are `arcade-tide-tables.*`. "CAS" means compare-and-set.

| Collection | Id | Visibility | Writes |
|---|---|---|---|
| `.boards` | `newId()`, or `v.<seed36>` for territory | shared | create: plain set (territory: CAS); entries: plain merge; claims, finishing, mode change: CAS; remove: delete |
| `.notes` | `<boardId>.<memberId>` | **private** | plain set, debounced; deleted when the grid is done or gone |
| `.work` | `<memberId>.<workKey>` | **private** | plain set, debounced; deleted when finished |
| `.log` | `<memberId>` | **private** | plain merge |

```ts
type Size = 6 | 9;
type Grade = 'gentle' | 'easy' | 'medium' | 'hard';

interface BoardDoc {
  v: 1;
  mode: 'shared' | 'territory';
  n: Size; grade: Grade;
  givens: string;                    // packCells(values, 4): 0 empty
  sol: string;                       // packCells(solution, 4); shown to nobody (honour system)
  cells: Record<string, number>;     // cellKey -> seat * 10 + symbol; {} once done
  status: 'open' | 'done';
  startedBy: string; startedAt: number;
  startAt?: number;                  // territory: the link's start time
  doneAt?: number;
  by?: string;                       // packCells(owner, 2): 0 given, 1 seat 0, 2 seat 1
}

interface NotesDoc {
  notes: string;                     // packCells(bits, 1), n*n*n bits: cell i, symbol d at i*n + d - 1
  hints: number;                     // rolling hints used on this grid
}

type WorkKey = `s-${Size}-${Grade}` | `f-${'quick6' | 'full9'}` | `d-${string}` | `c-${string}`;
                                     // solo · free dip · daily <raftDay> · challenge <id>
interface WorkDoc {
  key: WorkKey; n: Size; grade: Grade;
  givens: string; sol: string; values: string; notes: string;
  activeMs: number; hints: number; assists: number;
  seed?: number; rv?: number; runId?: string; dip?: number;      // timed dips
  updatedAt: number;
}

interface LogDoc {
  solo?: Record<string, { done: number; bestMs?: number }>;      // key '9-medium'
  stamps?: Record<string, number>;                               // technique id -> first time
  paid?: string[];                                               // boards whose coop.win I have claimed, newest 30
}
```

- Storing `givens` and `sol` makes every saved grid independent of the generator version.
- A 9×9 board document stays under 1.5 KB.
- Private documents are created with `{ private: true }`. Saves happen at most every `SAVE_DEBOUNCE_MS` and are flushed on
  pause, `visibilitychange` and route change. `d-*` work older than two Raft days is deleted when the lobby mounts.
- Bests, challenges, daily results, comfort and the versus link live in `arcade-kit`.

**Ephemeral.** Channel `arcade-tide-tables.live`: `{ b: boardId, c: cell }`, `c = −1` on leaving; sent at most every
`CURSOR_MIN_MS`, only while the partner's presence says they are on the same shared grid. Presence:
`setPresence({ ttBoard: id | null, ttTable: 6 | 9 | null })`. Nothing here affects correctness.

**Settings** (`useMySetting`, prefix `arcade-tide-tables.`): `symbols` (`'digits'`), `inputOrder` (`'symbol'`),
`peers` (`true`), `sameSymbol` (`true`), `cleanNotes` (`true`), `soloTimer` (`false`).
**Device-local** (`setPref`): `arcade-tide-tables.seen` (last seen keys per open grid), `arcade-tide-tables.bankTurn`.

---

## 6. Content needed

### 6.1 Puzzle bank (`content/bank.ts`): 40 hard, 20 medium

Two arrays of 81-character strings (`.` for empty). The solution is computed when a grid is used. Produce them once by running
`generateMedium`'s method offline from fresh seeds, with `maxRank 8`, `hardest ≥ 6` and softening to 26 clues for hard. Aim for at least 5
hard grids that need a triple. The transform turns each base into a practically endless supply. `bank.test.ts` checks
every entry: length, exactly one solution, `rate` grade as labelled, no duplicates. Never paste a puzzle from
anywhere else. Two valid examples:

- medium (`point`): `.2.5..7...8......9...71.....92..68...........6....4.1.9...6247...31..........7...`
- hard (`hpair`): `3....9....8....5...4.....36.....6.........9.7.57....129.5.6..7..73.9...8...43...5`

### 6.2 Hint sentences (`content/hints.ts`): two "where" and two "why" lines per technique (36)

Templates over `{unit}`, `{line}`, `{sym}`, `{syms}`, `{cells}`. Unit names in words: "row 4", "column 7", "the top-left box"
(6×6: "top-left", "middle-right" and so on). Shell players read "Teal", from `SEA_TOKENS[id].name`. Tone: a calm friend pointing at the page.

| Technique | Where | Why |
|---|---|---|
| `box` | "Look at {unit}. Something there has only one home." | "{sym} is blocked everywhere else in {unit}. It has to go here." |
| `line` | "{unit} has a gap only one number wants." | "This is the last place in {unit} that can take a {sym}." |
| `only` | "One cell is nearly out of options." | "Its row, column and box already use everything else. Only {sym} is left." |
| `point` | "In {unit}, watch where {sym} can go." | "In {unit}, {sym} only fits in these cells, and they share {line}. So the rest of {line} can't have it." |
| `npair` | "Two cells in {unit} are thinking the same thing." | "These two can only be {syms}. One each, so nobody else in {unit} gets them." |
| `hpair` | "Two numbers in {unit} are sharing a hiding place." | "{syms} fit only in these two cells of {unit}, so nothing else can live there." |

### 6.3 Notebook cards (`content/notebook.ts`): 8

`{ id, title, body (40–60 words), diagram }`. A diagram is one 9-cell or 3×3 strip with values, candidates and
highlights, drawn by `<MiniDiagram>`. Example, **Twins**: "Two cells in the same row, column or box, and the same two
numbers left in both. You don't know which is which yet, and it doesn't matter: between them they use up both numbers. Cross
those two off everywhere else nearby and see what falls out."

### 6.4 Short copy (`content/copy.ts`): about 50 lines

- Solo finished: "Every number in its place." · "High water, right on time."
- Shared finished: "Two inks, one page." · "Hung on the wall with the others."
- Check, clean: "All dry so far." Check, slips: "Two to look at again."
- New ink: "Sam inked 7 cells while you were out."
- Territory, ahead: "Mara holds 14, Sam 10. Same Shells for you both." Tie: "Twelve each. The tide can't decide."
- Par beaten: "Under par together, with 26 seconds to spare."
- Wash away confirm: "Wash this page away? It goes for both of you."
- Hints used up (rolling): "That's your three. Check still works, and so does asking Sam."

### 6.5 How-to: 4 steps

"One of each" (every row, column and box holds each symbol once) · "Pick, then tap" · "Pen and pencil" (notes tidy
themselves; long-press to swap) · "Two inks" (the page is shared; notes are your own).

---

## 7. Rewards, notifications, activity-feed moments, stats

**Rewards** go through `rewardMoment` or are paid inside the kit.

| When | Call | By |
|---|---|---|
| Solo grid finished, or a shared one that was not "together" | `rewardMoment('run.first-of-day', { gameId })` | the finishing phone |
| Timed dip | inside `submitRun` | kit |
| Shared grid finished together | `rewardMoment('coop.win', { gameId, key: 'arcade-tide-tables:' + boardId })` | **each** member once, when they first see `done` (then add the id to `paid` in my log) |
| Territory finished | `versus.played`, inside the link | kit |
| Territory at or under par | `rewardMoment('coop.win', { gameId, key: 'arcade-tide-tables:' + boardId })` | each member once, same `paid` list |
| Every 10th shared grid finished together | `rewardMoment('coop.milestone', { gameId, key: 'charts-' + count })` | settling phone |

Never repeat a `coop.win` on a later day: the kit's first-of-the-day Pearl is keyed by the calling day, so an old key
would mint a new Pearl. That is what `paid` prevents.

The settling phone also calls `recordOutcome({ gameId, kind: 'coop', key: 'arcade-tide-tables:' + boardId })` for a together finish and for
a round under par (same key with `':par'` added), and `submitCoopRecord(gameId, key, value, better)` for `charts` (higher), `territory6` and
`territory9` (ms, lower). Grade, speed and claims never change a reward.

**Notifications** (keys prefixed `arcade-tide-tables:`)

| Event | Kind, key | Text | Cleared |
|---|---|---|---|
| Shared grid started | `info`, `board:<id>` | "Mara started a 6×6 for two" / "Add your ink whenever you like." | partner opens it, or it is done or deleted |
| Finished while the partner is not on it | `info`, `done:<id>` | "Your shared grid is finished" / "Its tide chart is on the wall." | opened |
| **Tell Sam** (manual) | `nudge`, `board:<id>` | "Your tide: our 6×6 has 9 to go" | as the first row |

The start note is `info` on purpose: `notify` refuses a second `nudge` on one key within an hour, so a `nudge` here would
block **Tell Sam**.

Nothing is sent for individual entries, unfinished grids or long silences. Challenge and daily notices come from the kit.

**Activity feed**: shared grid finished together, `together: true`, key `arcade-tide-tables:done:<id>`, "finished a
9×9 in two inks with Sam", linked to the chart; at most one per Raft day unless it is a 10th-chart milestone. Territory
under par, key `arcade-tide-tables:par:<day>`: "beat par in Territory with Sam". Never mention who inked more, assists
or solo play.

**Stats**: solo `{ result: 'done', vs: 'solo', mode: 'solo-9-medium' }`; shared `{ result: 'done', vs: 'partner',
mode: 'together' }`, recorded once by each phone for itself. Solo times stay in my private log.

---

## 8. Juice and delight

- **Writing**: the symbol draws in with a 120 ms wet-ink bloom that dries to its wash; `sfx.play('place')`, `haptics.light()`.
  Notes tick softly (`sfx.play('tap', { volume: 0.4 })`).
- **Unit complete**: a 300 ms ripple runs along it; `playChainPop(k)`, `k` counting units finished by that entry. An
  entry that closes a row, a column and a box at once gets all three ripples and an otter cheer. On calm this fires only when the
  unit is right; on other levels it fires whenever the unit has one of each, which reveals nothing.
- **Last of a symbol**: its key bobs under and surfaces with a tick.
- **The wash** (finish): input locks; a wave crosses corner to corner, 35 ms per diagonal; numbers dissolve; each cell
  becomes a small wave tile in its owner's colour, crests up for seat 0 and down for seat 1, givens as sand. Then
  `sfx.play('success')`, `celebrate('shells')`, or `'pearls'` when a Pearl was granted.
- **Live**: the partner's paw pads from cell to cell. If both of us rest on the same cell for a second, the two paws
  hold and a heart floats up, at most once a minute.
- **Territory**: a claim splashes; my cooldown is an otter blowing bubbles over the keypad; a beaten-to-it cell gives a comic
  shrug. The par ring turns `pearl-soft` in the last fifteen seconds.
- **Otter**: leans toward the highlighted unit during a hint, dozes after 60 seconds idle in solo. It never hurries anyone.
- Every sound has a visual twin. `useCalmEffects()` or reduced motion replaces the wash, ripples and splashes with a 150 ms fade.

---

## 9. Accessibility and settings

- The grid is `role="grid"` with roving focus. Labels: "Row 3, column 5, empty, notes 2 and 7" · "Row 1, column 2, 3,
  given" · "Row 4, column 4, 6, Sam's ink" · "… clash".
- Keyboard: arrows move, digits write, Shift+digit toggles a note, Backspace erases, `P` swaps pen and pencil, `Z` undoes, `H` opens a hint.
- A polite live region announces Check results, hint text, partner entries (batched, at most every 5 seconds) and claims.
- Owner is wash plus solid or dashed stroke; clash, slip and highlight differ in shape. Shells carry glyphs.
- Everything outside the 9×9 cells is at least 44 px. Cell-first order needs no precise second tap in the grid.
- Hint panel, cards and copy reflow at 200% text; grid symbols scale with the cell, not the font setting.
- No drag anywhere. Only Territory and timed dips have a clock, and the dip clock stops whenever you do.
- Settings: listed in section 5, all in the pause sheet. Sound, haptics and motion follow the device preferences.
- Copy never comments on speed, slips or who did more.

---

## 10. Acceptance checklist

1. `countSolutions` returns 1 for every fixture in this spec, 2 for a grid with several solutions and 0 for a clashing one.
2. `generateSeeded` reproduces the three vectors in 4.3 and, for 1,000 seeds of `e6` and 200 of `e9`, gives unique,
   singles-only grids inside the grade limits. It never reads a clock.
3. `rate` grades the two bank examples medium and hard with the listed technique; the bank test passes for all 60, and
   20 random transforms of each keep the grade.
4. `explain` returns the two steps of the 4.6 example, and following hints from the start solves every bank grid without a wrong placement.
5. Solo: every size and grade opens; closing the app mid-grid restores values, notes and time; the partner can see none of it.
6. Tap rules match the table in 4.4; undoing an entry brings back the notes it had hidden.
7. Calm marks a slip at once in solo; rolling only on Check and stops at three hints; choppy shows no Check, Hint or timer.
8. A hint shows where, then why, never writes a symbol, and "Got it" activates the right one.
9. **Two phones, shared, live**: A starts a 6×6; B is notified and opens it; each sees the other's paw; an entry by A appears
   on B within about a second in A's ink; both write in different cells at the same moment and both survive; B's notes
   never appear on A.
10. **Two phones, offline merge**: A goes offline and writes three cells while B writes three others; after reconnecting both
    phones show all six. Reopening shows B's cells shimmering on A.
11. **Two phones, finish**: the last entry plays the wash on both; `coop.win` pays each member once and the Pearl once; the same
    chart is on both walls; the grid leaves both open lists.
12. A shared grid finished by one partner alone is charted but pays no Pearl.
13. **Two phones, blind duel**: A sends a `quick6` challenge; B gets the identical grid and no hint of A's time; both see
    the reveal afterwards. In a chase, B's second dip is a different-looking grid of the same grade.
14. In a timed dip the grid is covered while the clock is stopped; a hint and a Check add exactly 20,000 to the score.
15. **Two phones, Territory**: both start on the same 3-2-1; simultaneous claims of one cell give it to exactly one partner,
    the same one on both phones; a wrong entry blocks only that phone's pen for 4 seconds; counts and winner agree.
16. Territory with one phone closed: after "continue", the grid opens as a Shared Grid with all claims; no knot, loss or stat is recorded.
17. Unpaired: solo and timed dips work; two-player cards show `PartnerGate`.
18. At 360 px in both themes a 9×9 with keypad and tool row fits a 640 px tall screen without scrolling.
19. `check.mjs` and `play.mjs` pass; no console errors; nothing written outside this module's and the kit's collections.

---

## 11. Build notes

### 11.1 Size and order

L, roughly 2,400–2,900 lines with tests. Build in this order and stop cleanly after any step:

1. Pure logic with tests: geometry, counter, techniques, rate, seeded generation, `explain`, notes, merge, claims.
2. `<TideGrid>`, keypad and solo for the four singles grades.
3. Hint panel and hint copy, then the bank, medium generation and the transform.
4. Shared grids: document, entries, notes, finish, chart, hub; then the live cursor.
5. Timed dips with `submitRun`, daily and challenge links.
6. Lobby, charts, Notebook, rewards, notifications, feed, stats.
7. Territory.

### 11.2 Suggested files

```
src/features/arcade-tide-tables/
  feature.ts                 title 'Tide Tables', tagline 'Sudoku in two inks', icon '🔢', shelf 'puzzle',
                             models ['coop','versus','realtime','shared-state'], minutes [2, 30],
                             soloPlay 'full', offlineSolo true
  App.tsx  README.md  e2e.play.mjs
  logic/constants.ts  geo.ts  count.ts  techniques.ts  rate.ts  generate.ts  transform.ts
  logic/explain.ts    notes.ts  play.ts (tap rules, undo)  marks.ts (clashes, slips)
  logic/shared.ts     cellKey, applyPatch, isSolved, finish, claim, territoryResult, freshKeys
  logic/*.test.ts     next to each file
  data/store.ts       collections, hooks, writes, settle     data/live.ts   cursor, presence
  content/bank.ts     (lazy import)  hints.ts  notebook.ts  copy.ts  bank.test.ts
  board/TideGrid.tsx  Cell.tsx  Keypad.tsx  ToolRow.tsx  HintPanel.tsx  TideChart.tsx  MiniDiagram.tsx  usePlay.ts
  screens/Lobby.tsx  SoloPicker.tsx  SoloPlay.tsx  Together.tsx  Board.tsx  Dip.tsx  Territory.tsx
          Charts.tsx  Notebook.tsx
```

### 11.3 Unit tests

- **Counter**: 0, 1 and "2 or more"; the solution matches the vectors.
- **Techniques**: one small fixture per technique showing exactly which candidates go; nothing found on a grid where it does not apply.
- **Grading**: each grade's fixtures; `hardest` unchanged under `transformGrid`; `waves` and `necks` on the `e6` seed 1 grid (4 and 0).
- **Generator**: checklist item 2; same seed twice gives the same grid; medium falls back to the bank when its budget is zero.
- **Explain**: the worked example; pruning leaves no removable step; slip first; full-solve property on the bank.
- **Tap rules and undo**: every cell of the 4.4 table; undo skipped when the partner has since changed the cell.
- **Merge**: different cells commute; same cell, last wins; erase against write; `finish` packs `by`; `together` at 2 and 3 cells.
- **Claims and cooldown**: second claim on a cell returns `undefined`; wrong symbol never produces a write; blocked at 3,999 ms, free at
  4,000 ms; a wrong tap while cooling does not extend it; the last claim sets `done`; claims are refused after the mode changes; win, tie and par.
- **Timing**: `score` with 0, 1 and 3 assists; paused time excluded.

**Dev-only seam** for `e2e.play.mjs`: under `import.meta.env.DEV`, play screens set
`window.__tt = { fill(leave: number): Promise<void>, peek(): { left: number, solved: boolean }, cell(k: number): { i: number; d: number } }`.
`fill` writes correct entries through the normal path; `cell(k)` returns the `k`-th empty cell and its symbol.

### 11.4 Assumptions and requests

1. Solo and Shared Grid are not catalog variants, so they skip `submitRun` and `<ResultsScreen>`; the wash and chart
   replace them. This is the only departure from module contract rule 1.
2. `ArcadeShell`'s **Leave** warns that a free run will not be kept, which is untrue for saved grids. The `saved`
   prop that leaves without the dialog is already requested (`docs/requests/arcade-sand-sketches--shell-saved-play.md`); check
   the kit README before filing another. Until then use the "Save and leave" row (3.5) on
   solo, shared and free-dip screens.
3. `useVersusLink` accepts `quick6` and `full9`, and `finishRound` decides by `survived` first: checked in the kit's code.
4. `db.merge` follows JSON merge patch on nested keys (it does in `src/core/sdk/protocol.ts` today), and `db.update` writes nothing
   when its function returns `undefined`.
5. Several `docs/specs` names were still being built when this was written: check the kits' `index.ts` before starting.
6. The kit's `par` values for `quick6` (480000 → 120000) and `full9` (1800000 → 480000) are confirmed as reasonable for these grids.

### 11.5 Risks

- **Seeded drift.** Any change to draw order, technique order or floors changes every seeded grid. The vectors catch it; bump `RULES_VERSION`.
- **Slow phones.** Test `e9` on a real mid-range phone. If generation takes over 200 ms, show the cover first and generate behind it.
- **37 px cells.** Mis-taps are the likeliest complaint. The no-overwrite tap rules and Undo are the defence; keep them.
- **Claim latency.** Wet entries hide the round trip. If contention is common on real phones, keep the board document minimal before considering another design.
- **Wrong hints destroy trust.** Every hint comes from the solver on the current grid, and the full-solve test is not optional.

### 11.6 v1 versus later

**v1, must have**: generator, grader, bank, explained hints; solo at all six size-and-grade pairs; Shared Grid with live
cursors, notes, charts; both timed variants with daily, blind and chase; comfort; digits and shells; Notebook; rewards,
notifications, feed, stats.

**v1, next**: Territory (fully specified above; the kit's versus link is on); the held-paws moment; a home
`Widget` ("Our 6×6 · 9 to go").

**Later**: expert techniques (X-wing, simple chains) and an expert grade · relay sudoku, a few numbers per visit with a
note attached · split-givens co-op, where each partner sees half the givens · peeking at each other's notes · fill all
notes in one tap · best-of-three Territory · a medium 6×6 from a bank · ghost pace line in timed dips.

---

## Changes

- Territory (4.9): the board keeps the first `startAt`; input stays closed after a hold until the new `link.startAt`; call
  `link.leave()` before turning a broken round into a Shared Grid.
- Section 7: "Shared grid started" is `info`, not `nudge`; `coop.win` and outcome keys carry the game id, and
  a `paid` list in the private log keeps each claim to once.
- 11.4: the link rule is confirmed and the `saved` shell prop is already requested by another game.
- The seeded grids in 4.3 were re-made from the rules here by a second implementation; all three match, with one solution each.
