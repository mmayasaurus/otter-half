# Raftwright (`arcade-raftwright`)

Kind: feature · Size: M (upper edge) · Priority 1 · Depends on: `arcade-kit`, `arcade-board-kit`
Binding references: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/arcade/_overview.md`.

Catalog entry this spec must match (owned by `arcade-kit`): genre label "block-fitting"; variants
`deck20` (points, higher is better, daily yes, duel yes, no ghost) and `endless` (points, higher, daily no,
duel yes, no ghost); play models `solo`, `async-duel`, `async-turns`.

---

## 1. Summary and fantasy

You are building a raft out of driftwood. Plank bundles arrive in a tray of four; you drag each onto a 7×9 deck
with no timer and no gravity. A filled row of 7 is a finished **plank**, a filled column of 9 is a raised
**mast**, and one bundle that finishes both at once is a **cross-lash**: the lashed piece floats off as a raft
section and joins the couple's little fleet. The lumber pile is open for inspection at all times, so nobody ever
wonders whether the game dealt them a bad hand on purpose.

For two, it is the arcade's gentlest shared project: a **Shared Deck** that lives for days, where each partner
holds half of every tray, places one bundle when they have a minute, and leaves a paw print where they hope the
other will build. For the competitive mood there is the **Deck of 20**: the same pile, twenty bundles each,
compare scores.

---

## 2. Modes and two-player model

| Mode id | Title | Model | Variant | What it is |
|---|---|---|---|---|
| `endless` | Endless | solo | `endless` | Play until nothing in the tray fits. Piles restock forever. |
| `deck20` | Deck of 20 | solo, async same-seed duel | `deck20` | Exactly 20 bundles from one seed. Used by the Daily Dip and by blind or chase challenges. |
| `shared` | Shared Deck | async alternating turns, co-op | none (joint record) | One persistent deck for the couple. Each tray of four is split two and two. Partners alternate single placements. |
| `fleet` | The Fleet | shared gallery | none | Every cross-lash in any mode launches one raft section. Five sections make a raft. |

**Same-seed duels (`deck20`, and `endless` by challenge).** Both partners get the identical lumber pile: same
bundles, same orientations, same order. The pile is always the standard recipe in any run started from the
Daily Dip or a challenge, whatever each partner's comfort level is (section 4.10). Scores are sealed or chased
through the `arcade-kit` challenge and daily machinery; this module only plays the run and calls `submitRun`.

**Shared Deck.** One document holds the deck. Seat 0 is whoever started it. Each tray gives two bundles to each
seat. On your turn you place exactly one of your own bundles; the turn then passes with a compare-and-set write
and a "your turn" notification. Both partners always see both halves of the tray, the whole pile and the next
tray. Either partner can drop a one-tap emote on an empty cell at any time, including when it is not their
turn. Score, chain and records are joint.

**When the partner is away.**

- Endless and Deck of 20 are fully playable offline and alone.
- On the Shared Deck, place your bundle and leave. The deck waits for days without complaint. There is no
  nudge button and no "waiting on you" escalation; the only message is the single turn notification.
- If it is the partner's turn, the Shared Deck screen offers the emote bar plus two buttons: "Play a Deck of 20"
  and "Play Endless".
- If the partner's remaining bundles do not fit anywhere, the turn stays with you (section 4.8), so an absent
  partner can never deadlock a deck that still has a legal placement for the present one.
- Not paired yet (`usePartner() === null`): Endless and Deck of 20 work; the Shared Deck card shows `PartnerGate`.

**Both online at once.** No special live mode in v1. The deck document reaches the other phone in about a
second, so turns simply flow quickly and each phone animates the other's placement. Live drag cursors are
"later".

---

## 3. Screens and flows

Routes inside the feature (all restorable from the URL):

| Path | Screen |
|---|---|
| `/` | Lobby |
| `/play/endless`, `/play/deck20` | Play screen (free run, or daily / challenge when the query says so) |
| `/shared` | Shared Deck |
| `/fleet` | Fleet gallery |

Deep-link parameters are read with `useArcadeLaunch('arcade-raftwright', RULES_VERSION)`; a daily or challenge launch
whose `state` is not `play` renders the kit's `<LaunchNotice>`, which replaces any notice card described below.
Parameters honoured at `/` (redirect with `replace`): `?daily=<raftDay>` → `/play/deck20?daily=…`;
`?challenge=<id>` → `/play/<variant of that challenge>?challenge=<id>`; `?mode=endless|deck20|shared|fleet` →
the matching route; `?match=<anything>` → `/shared` (this module has only one turn-based board).

### 3.1 Lobby (`/`)

`<ArcadeLobby gameId="arcade-raftwright" modes hero extras howTo describeComfort />`. The kit renders bests, the rivalry line, open
challenges, today's dip entry, the comfort picker and how-to-play.

- **Hero:** a code-drawn strip: a half-built deck on water, both otters floating beside it.
- **Mode cards, in this order:**
  1. *Shared Deck* (`async-turns`). Blurb: "One deck, two bundles each. Build it a bit at a time." Badge is one
     of: "Start one" (no deck), "Your turn", "<Name>'s turn", "Deck's full: launch it". If the partner has
     active emotes on the deck, the badge adds the emote and count ("Your turn · 🐾 2").
  2. *Deck of 20* (`async-duel`). Blurb: "Twenty bundles, one pile. Send it as a challenge." Badge "Resume
     (7/20)" when a free run is saved.
  3. *Endless* (`solo`). Blurb: "No clock. Build until nothing fits." Badge "Resume" when a run is saved.
- **Extras:** the fleet strip: up to five mini rafts, then "Fleet: 4 rafts · 3 of 5 sections on the next".
  Tapping opens `/fleet`. With zero sections the strip reads "No rafts yet. Lash a row and a column together to
  launch your first section."
- **Comfort picker text** (`describeComfort` on `ArcadeLobby`):
  - calm: "Tap a bundle to turn it" · "A tick marks the bundles that still fit" · "Standard lumber pile"
  - rolling: "Bundles stay the way they are tied" · "Standard lumber pile"
  - choppy: "Five-cell beams, knees, thwarts and crossbraces join the pile in Endless and on the Shared Deck" ·
    "Deck of 20, the Daily Dip and challenges always use the standard pile, so you both get the same lumber"
- States: the lobby shows cached data immediately (no spinners). Unpaired: Shared Deck card shows the gate.

### 3.2 Play screen (`/play/:variant`)

Inside `<ArcadeShell gameId hud paused onPausedChange onQuit howTo settings>`.

Layout, top to bottom (portrait, 360–430 px wide):

1. **HUD** (`<Hud>`): `score`, `best` (my best for the variant from `useBests`), `moves` (bundles placed; in
   Deck of 20 the objective slot shows "7 / 20"), objective slot: chain pill ("Chain 3", hidden at 0) and the
   section counter ("⛵ 2"). No timer. The player's otter sits in the HUD corner.
2. **Challenge or daily strip** (only in those contexts): drawn by `ArcadeShell` itself from its `context` prop; do not add another.
3. **Deck:** the 7×9 board, sized by `fitBoard({cols:7, rows:9}, area)`. At 360×640 the cell is about 44 px;
   minimum supported cell is 32 px. Water shows in the margins.
4. **Pile strip** (44 px tall): left, "Next up" with the next tray's four bundles drawn small (6 px cells);
   right, a pile button "Pile · 14" that opens the pile sheet. An "Undo" button sits at the far right when undo
   is available.
5. **Tray:** four slots of equal width. Bundles are drawn at `trayCell = min(18, floor(72 / max(w, h)))` px per
   cell. Each slot is a real `<button>` overlaid on the canvas with an accessible label, for example "Spar,
   4 cells, lying flat. Fits." A slot filled by the fit promise carries a small rope-knot badge.
6. **Action row** (only when needed): "Place here" (primary, tap-to-place flow), "Turn" (calm only).

Interactions:

- **Drag.** Pointer down on a tray bundle and move more than 8 px: the bundle scales to deck cell size in 90 ms
  and floats so that its bottom edge is `DRAG_LIFT_PX` (48 px, or 72 px with "Lift bundles higher") above the
  finger, horizontally centred on it. A ghost shows where it will land (snap rule in 4.4); rows and columns that
  the drop would complete glow. Release with a ghost: place. Release without one, or `pointercancel`: the bundle
  glides back to its slot in 150 ms. Nothing is ever lost by a stray release.
- **Tap-to-place** (always available; the non-drag alternative). Tap a tray bundle to select it (it lifts in
  its slot). Tap a deck cell: the ghost appears there (anchor rule in 4.4). Tap the ghost again or "Place here"
  to confirm. Tap another cell to move the ghost. Tap the selected slot again to deselect (rolling, choppy) or
  to turn it a quarter turn clockwise (calm); in calm a tap on empty tray space deselects.
- **Turn (calm only).** The "Turn" button rotates the selected bundle clockwise; with nothing selected it
  selects the first bundle.
- **Undo.** One step (4.9).
- **Pile sheet** (`Sheet`): title "Lumber pile 2". Remaining bundles drawn at 10 px cells, grouped by family
  with a count each ("Slat ×2"). Below: "Every pile is the same 18 bundles, shuffled by this deck's seed.
  Bundles only leave the pile for your tray." and "Fit promise: if nothing in a fresh tray fits but something in
  the pile would, the first one that fits swaps in. Look for the knot." and "Swaps this deck: 1". In Deck of 20
  an extra group "Final delivery" shows the last two bundles.
- **Pause sheet rows** (`settings`): "Start over" (free runs only; confirm when the score is above 0), "Lift
  bundles higher", "Ask before placing", "Show next tray". Comfort changes apply to the next deck and the row
  says so.

End of a run:

- When a placement leaves nothing that fits, or the twentieth bundle lands, a banner slides over the tray:
  title ("The deck is full." or "All twenty aboard!"), the score, and two buttons: "See how you did" and, when
  undo is available, "Take it back". Nothing is submitted until "See how you did" is tapped.
- Then `submitRun` and `<ResultsScreen result outcome onRetry onExit canChallenge extra>`. `extra` lists bundles
  placed, planks, masts, cross-lashes and best chain. `canChallenge` is true for free runs when paired. In a
  challenge that reveals on this run, `<ChallengeReveal>` plays before the results. "Dip again" starts a new
  free run within 300 ms.

Daily and challenge specifics:

- **Daily.** Another game's day, a past day and a day I have already dipped are `<LaunchNotice>` states. Otherwise
  play; there is no "Start over", and Quit says "Your deck is kept.
  Come back any time today."
- **Challenge.** Loading, drifted, spent, unknown and other-rules challenges are `<LaunchNotice>` states. Otherwise
  play with the challenge seed.

States: loading is a deck-shaped `Skeleton` (milliseconds). A saved run whose `rulesVersion` differs is
discarded and a toast says "Fresh deck after an update." Offline: free runs are unaffected; a small "offline"
dot appears only in daily or challenge contexts with "We'll send your score when you're back."

### 3.3 Shared Deck (`/shared`)

Uses `<ArcadeShell>` with a header row instead of a solo HUD: both avatars with presence dots, a turn pill
("Your turn" / "<Name>'s turn"), joint score, chain pill, section counter, and "Joint best 2,340".

- **No deck yet / last deck launched.** Art of an empty deck on the water. Text: "One deck, built by both of
  you, a bundle at a time." Button "Start a Shared Deck". After a launched deck the same screen shows its
  summary (score, bundles each, sections, best chain, record flag) above "Build another".
- **Active deck.** Deck and pile strip as in 3.2, plus an emote bar between them and a split tray:
  - "Yours": my two slots, full size, on the thumb side (bottom).
  - "<Name>'s": the partner's two slots above them at 70% scale, visibly not mine (dashed frame, their avatar).
    Tapping one says "That one's <Name>'s."
  - On my turn my bundles are live. Off my turn they are visible but locked; trying to drag one gives a small
    wobble and "It's <Name>'s go. Leave a 🐾 to suggest a spot?"
  - **Emote bar** (four chips, one armed, default 🐾): with no bundle selected, one tap on an empty cell drops
    the armed emote there. Tapping my own emote removes it. Rules in 4.11.
  - **Catch-up.** On opening, if the deck holds a move I have not seen, its placement animates once (thunk,
    clears, lash) with a caption "<Name> laid a spar. Mast raised!".
  - **Undo.** "Take it back" appears for the partner who made the latest placement until the next placement.
- **Deck is full** (`status: 'stuck'`): banner "The deck is full. Launch it?" with "Launch our deck" (either
  partner) and "Take it back" (last placer only).
- **Older rules.** Deck `rulesVersion` lower than this build: "This deck was built before an update." with
  "Launch it as it stands". Higher than this build: "Your partner's app is newer. Reload to keep building."
- **Pause sheet extra row:** "Launch this deck now" (either partner, confirm dialog stating the joint score).
- **Offline.** The cached deck is shown. A placement needs the server; the bundle returns to the tray and a
  banner reads "You're offline. The Shared Deck needs a connection to pass the turn. Solo decks work anywhere."
  Emotes still work and send later.
- **Conflict.** If my write loses a compare-and-set, the screen re-reads and says "The deck changed while you
  were placing. Have another look."

### 3.4 Fleet (`/fleet`)

`Screen` titled "The Fleet". A two-column grid of launched rafts, newest first: each card is a code-drawn raft
(five plank sections, a mast, a pennant), its name and its number. The first card is the raft under
construction with k of 5 sections filled and the rest outlined. A footer line: "<A> lashed 14 · <B> lashed 9".
Empty state: `EmptyState` "No rafts yet" / "Finish a row and a column with one bundle. That's a cross-lash, and
each one launches a section."

---

## 4. Rules and mechanics

All of this is pure, seeded and unit-tested. `RULES_VERSION = 1`; bump it for any change to the bundle table,
recipes, pile generation, dealing or scoring.

### 4.1 Deck

- Grid `DECK = { cols: 7, rows: 9 }`, 63 cells, index `row * 7 + col`, row 0 at the top.
- A cell is empty (0) or holds a plank tone 1–7 (cosmetic only; tones never affect rules).
- No gravity. Cells never move. Nothing is pre-placed in v1.

### 4.2 Bundles

Thirteen families. Each family is one base shape; its **orientations** are the distinct results of quarter
turns and, where the mirror image differs, mirrored quarter turns. Without rotation (rolling, choppy) each
orientation is a different bundle, so the table has 39 bundles.

Cells are `[col, row]`. One quarter turn clockwise maps `(c, r)` in a shape of height `h` to `(h − 1 − r, c)`.
Mirror maps `(c, r)` in a shape of width `w` to `(w − 1 − c, r)`. Normalise so the minimum col and row are 0 and
sort cells by row, then col. Enumerate orientations in this order: turns 0, 1, 2, 3 of the base, then turns
0, 1, 2, 3 of the mirrored base; keep the first occurrence of each distinct cell set.

| Family | Name | Cells | Base cells | Orientations | Tone |
|---|---|---|---|---|---|
| `peg` | Peg | 1 | `[0,0]` | 1 | pearl |
| `twig` | Twig | 2 | `[0,0] [1,0]` | 2 | pale |
| `slat` | Slat | 3 | `[0,0] [1,0] [2,0]` | 2 | honey |
| `elbow` | Elbow | 3 | `[0,0] [0,1] [1,1]` | 4 | russet |
| `spar` | Spar | 4 | `[0,0] [1,0] [2,0] [3,0]` | 2 | drift |
| `crate` | Crate | 4 | `[0,0] [1,0] [0,1] [1,1]` | 1 | moss |
| `hook` | Hook | 4 | `[0,0] [0,1] [0,2] [1,2]` | 8 | tar |
| `tiller` | Tiller | 4 | `[0,0] [1,0] [2,0] [1,1]` | 4 | pale |
| `zig` | Zig | 4 | `[1,0] [2,0] [0,1] [1,1]` | 4 | russet |
| `beam` | Beam | 5 | five in a row | 2 | drift |
| `knee` | Knee | 5 | `[0,0] [0,1] [0,2] [1,2] [2,2]` | 4 | moss |
| `thwart` | Thwart | 5 | `[0,0] [2,0] [0,1] [1,1] [2,1]` | 4 | honey |
| `crossbrace` | Crossbrace | 5 | `[1,0] [0,1] [1,1] [2,1] [1,2]` | 1 | pearl |

**Bundle codes.** Codes 1–39 are assigned in table order, then orientation order (peg 1; twig 2–3; slat 4–5;
elbow 6–9; spar 10–11; crate 12; hook 13–20; tiller 21–24; zig 25–28; beam 29–30; knee 31–34; thwart 35–38;
crossbrace 39). Code 0 means "no bundle". Codes are stored in documents, so a unit test freezes the table.

**Turning (calm).** `turnCode(code)` returns the code of the same shape after one clockwise quarter turn.
Turning never mirrors: a Hook cycles through four of its eight orientations.

Each bundle is exposed to the board kit as a `Shape` (`{ id, name, cells }`) so `fitsAt` and `shapeCellsAt`
apply. The feature builds its own `Shape` objects from this table (it does not depend on which ids
`DRIFTWOOD_SHAPES` happens to contain or on the kit's rotation direction).

### 4.3 Lumber pile and dealing

**Recipes** (18 bundles each):

| Recipe | Contents | Cells |
|---|---|---|
| `standard` | peg ×1, twig ×2, slat ×3, elbow ×3, spar ×2, crate ×2, hook ×2, tiller ×2, zig ×1 | 59 |
| `choppy` | peg ×1, twig ×1, slat ×2, elbow ×2, spar ×2, crate ×2, hook ×2, tiller ×1, zig ×1, beam ×1, knee ×1, thwart ×1, crossbrace ×1 | 67 |

**Pile generation** is a pure function of `(seed, pileNo, recipe)`:

```ts
function makePile(seed: Seed, pileNo: number, recipe: RecipeId): number[] {
  const r = rng(seed).fork('pieces').fork('pile-' + pileNo);
  const out: number[] = [];
  for (const [family, count] of RECIPES[recipe])          // in the table order above
    for (let i = 0; i < count; i++) out.push(r.pick(ORIENTATIONS[family]));   // a bundle code
  return r.shuffle(out);                                   // use the returned array
}
```

Index 0 of the pile is dealt first. The pile is stored in state as an explicit array of codes (it must be
serialisable and re-orderable), so the board kit's `makeBag` is not used.

**Limit.** A run has `limit: number | null`: 20 for Deck of 20, `null` otherwise. `dealt` counts bundles that
have reached the tray.

**Restock.** When the pile is empty and `limit === null || dealt < limit`: `pileNo += 1`,
`pile = makePile(seed, pileNo, recipe)`, and when a limit applies, truncate to `limit − dealt` bundles. A run
starts with `pileNo = 0` and `pile = makePile(seed, 0, recipe)` (truncated likewise), then a deal.

**Deal** (only when all four tray slots are empty):

1. `need = limit === null ? 4 : min(4, limit − dealt)`. If `need` is 0 there is no deal.
2. For slot `i` from 0 to `need − 1`: restock if the pile is empty; move `pile[0]` into slot `i`; `dealt += 1`.
3. Restock if the pile is now empty (so the pile panel is never blank while lumber remains).
4. **Fit promise.** If none of the dealt bundles fits anywhere on the deck *as dealt* (no turning, whatever the
   comfort level), find the first index `j` in the pile whose bundle fits as dealt. If one exists, swap it with
   slot 0, mark slot 0 `swapped`, and add 1 to `swaps`. The displaced bundle sits at pile index `j`. One swap
   at most per deal. The scan covers the current pile only.

Consequences worth stating in tests: after any deal, either some tray bundle fits or no bundle in the pile
fits; the multiset of bundles a seed produces never changes, only their order; Deck of 20 always deals exactly
18 from pile 0 and 2 from pile 1 (the "final delivery").

**Next tray preview.** `peekNextTray(state)` returns the next `need` codes without mutating: the pile's front,
continued from `makePile(seed, pileNo + 1, recipe)` (with the limit applied) when the pile is shorter than the
need. A fit-promise swap can change the first of them at deal time; the knot badge makes that visible.

### 4.4 Placement and snapping

A bundle may be placed at origin `(col, row)` when every one of its cells is in bounds and empty (`fitsAt`).

**Drag snap.** With the bundle's bounding box `w × h` cells and deck cell size `s`: top-left in pixels
`bx = fingerX − w·s/2`, `by = fingerY − lift − h·s`. Candidate origin `c0 = round((bx − layout.x)/s)`,
`r0 = round((by − layout.y)/s)`. If the bundle's centre is more than 1.5 cells outside the deck rectangle there
is no ghost. Otherwise test `(c0, r0)` and its eight neighbours; among those that fit, pick the one whose
pixel top-left is nearest `(bx, by)` (ties: `(c0, r0)` first, then lower row, then lower col). No candidate: no
ghost, and the floating bundle is drawn hatched at 60% alpha.

**Tap anchor.** The anchor cell of a bundle is the cell nearest its bounding-box centre (ties: topmost, then
leftmost). Tapping deck cell `(c, r)` puts the anchor there, then applies the same nine-candidate search.

Snap maths lives in a pure module with tests.

### 4.5 Clears

After a placement, compute full rows (`fullRows`) and full columns (`fullCols`) on the deck *including* the new
cells, all at once. Empty every cell in their union. `R` = rows cleared, `C` = columns cleared, `L = R + C`.

- A cleared row is a **plank** (7 cells). A cleared column is a **mast** (9 cells).
- A placement with `R ≥ 1` and `C ≥ 1` is a **cross-lash**: one raft section is launched (exactly one per
  placement, however many lines crossed).

### 4.6 Scoring

For a placement of `n` cells, with `chain` already updated (4.7):

| Part | Points |
|---|---|
| Laying | `n` |
| Lines (only if `L ≥ 1`) | `(70·R + 120·C) × (L + 1) / 2` (always an integer) |
| Cross-lash (if `R ≥ 1` and `C ≥ 1`) | `+150` |
| Chain (if `L ≥ 1`) | `+20 × min(chain − 1, 5)` |
| Clear sailing (deck completely empty after the clear) | `+200` |
| Full order (Deck of 20 only, once, when the 20th bundle lands) | `+100` |

Worked examples (tests assert these):

- A slat finishes one row, first clear in a while: `3 + 70 = 73`.
- Next bundle, a standing spar, finishes one column (chain 2): `4 + 120 + 20 = 144`.
- A crate finishes one row and one column (chain 1): `4 + 285 + 150 = 439`, one section launched.
- A standing spar finishes two rows (chain 1): `4 + 210 = 214`.
- Two rows and one column at chain 3: lines `260 × 4 / 2 = 520`, lash `150`, chain `40`.

There is no penalty of any kind. Scores are integers.

### 4.7 Chain

`chain` starts at 0. A placement that clears at least one line sets `chain += 1`; one that clears nothing sets
`chain = 0`. `bestChain` is the run's maximum. On the Shared Deck the chain is joint: it runs across both
partners' placements.

### 4.8 Turn order, tray split and the end of a run

After every placement (clears resolved):

1. If the tray is empty: if a limit applies and `dealt === limit`, status becomes `complete`. Otherwise deal.
2. Decide who can move, using `fitsAnywhere(board, code, rotation)` (any origin; with `rotation` true, any of
   the bundle's quarter turns):
   - **Solo.** If no tray bundle fits, status becomes `stuck`.
   - **Shared Deck.** Check seats in the order `[other(lastPlacer), lastPlacer]`. The first seat that owns at
     least one tray bundle that fits gets the turn. If neither does, `turn = null` and status becomes `stuck`.

**Split tray.** On every Shared Deck deal, slots 0 and 1 belong to the seat that moves first on that tray,
`other(lastPlacer)`, and slots 2 and 3 to the other seat. On the very first tray, seat 0 (the starter) owns
slots 0 and 1 and moves first. A partner can only place bundles they own. Because the fit promise swaps into
slot 0, the partner who moves first on a fresh tray is the one guaranteed a fit whenever the pile has one.

With no blocked bundles the order is strictly A, B, A, B, deal, A, B … A partner whose bundles do not fit is
skipped without any action on their part; the other keeps placing until the skipped partner fits again or the
tray empties.

**Status values.** `playing` → `stuck` or `complete` (a banner state; undo still allowed) → `over` (solo, after
"See how you did") or `finished` (Shared Deck, after "Launch our deck"). The deck is never auto-submitted.

### 4.9 Undo

One step. The state keeps one snapshot of everything before the latest placement (deck, pile, tray, counters,
turn). Undo restores it exactly, including a deal, a fit-promise swap and the chain. A launched section from
the undone placement is taken back out of the fleet.

- **Solo:** available after a placement until the next bundle is picked up (a drag passes the 8 px slop, or a
  bundle is selected for tap-to-place). Turning a bundle does not close it. The next tray is already visible in
  "Next up", so undoing across a deal reveals nothing new.
- **Shared Deck:** available to the partner who made the latest placement until anyone makes the next one. It
  is a compare-and-set write like a move; on success the partner's turn notification is cleared.
- Undo after undo is not possible. Undo is not available once a run is `over` or `finished`.

### 4.10 Comfort levels

| Level | Turning | Fit ticks | Pile recipe |
|---|---|---|---|
| calm | yes | yes: each tray slot shows a tick and "fits", or a dashed frame and "no room yet" | standard |
| rolling | no | no | standard |
| choppy | no | no | choppy in free Endless and on a Shared Deck where both chose choppy; standard elsewhere |

- Deck of 20 (free, daily or challenge) and any run started from a challenge always use the **standard**
  recipe. Calm's turning and ticks still apply to the player who chose calm; the comfort level is recorded on
  the run and shown openly by the kit.
- A solo run fixes its comfort when it starts. Changing comfort mid-run applies to the next deck.
- A Shared Deck fixes one comfort for its whole life at creation, the calmer of the two partners' levels: calm
  if either is on calm, choppy only if both are on choppy, otherwise rolling. The header shows it ("Calm deck:
  turning on").

### 4.11 Emotes (Shared Deck only)

| Id | Emoji | Meaning shown in the chip's label |
|---|---|---|
| `paw` | 🐾 | "Try here" |
| `clear` | ✋ | "Keep this clear" |
| `star` | ⭐ | "Lash spot" |
| `heart` | 💛 | "Nice one" |

- Each partner has at most 3 emotes on the deck; a fourth replaces their oldest.
- One emote per partner per cell. Tapping my emote with the same chip armed removes it; with a different chip
  armed it changes.
- An emote on a cell that becomes filled disappears for good (it does not return when the line clears).
- Emotes belong to one deck (`deckNo`) and vanish when the next deck starts.
- Drawn in a small badge ringed in the author's member colour with their initial in the corner.
- Emotes never notify. They are a note on the board, not a message.

### 4.12 Fleet

- Every cross-lash, in any mode, adds one section to the couple's fleet at once (and undo removes it).
- Five sections make a raft. `rafts = floor(sections / 5)`; the remainder is the raft under construction.
- Raft `k` (0-based) has name `RAFT_NAMES[k mod 40]`, with " II", " III" … appended on later laps; hull style
  `k mod 4`; pennant token `tokenSet(6)[k mod 6]`.
- Fleet milestones at 1, 5, 10, 25 and 50 rafts (section 7).

---

## 5. Data model

Collections (all namespaced `arcade-raftwright.*`):

| Collection | Doc id | Private | Writer | Write style |
|---|---|---|---|---|
| `arcade-raftwright.runs` | `<memberId>.<slot>` | yes (`private: true`) | that member | plain `set` (optimistic, offline-safe) |
| `arcade-raftwright.decks` | `shared` | no | both | **compare-and-set** on every write |
| `arcade-raftwright.marks` | `<memberId>` | no | that member | plain `set` |
| `arcade-raftwright.fleet` | `total`, `milestones` | no | both | `total`: atomic `inc` only · `milestones`: `db.update` (compare-and-set) |

`slot` is `endless`, `deck20`, `daily`, or `c-<challengeId>`. No realtime channel traffic in v1. Presence is
read with `usePresence()` for the avatar dots only.

```ts
export const RULES_VERSION = 1;
type RecipeId = 'standard' | 'choppy';
type Seat = 0 | 1;

interface TraySlot { code: number; owner?: Seat; swapped?: true }     // owner only on the Shared Deck

/** Everything the rules read or write. Board is packed for storage, a Uint8Array in memory. */
interface CoreState {
  seed: number;
  recipe: RecipeId;
  rotation: boolean;                 // turning allowed
  limit: number | null;              // 20 for deck20
  board: string;                     // packCells(63 values 0..7, 3 bits) – about 32 characters
  pile: number[];                    // remaining bundle codes, index 0 next
  pileNo: number;
  dealt: number;
  tray: Array<TraySlot | null>;      // length 4
  score: number;
  chain: number; bestChain: number;
  placed: number; planks: number; masts: number; lashes: number; swaps: number;
  status: 'playing' | 'stuck' | 'complete' | 'over' | 'finished';
}

/** arcade-raftwright.runs/<memberId>.<slot> — private to its author */
interface RunDoc {
  v: 1; rulesVersion: number;
  variant: 'endless' | 'deck20';
  context: RunContext;               // from arcade-kit
  comfort: ComfortLevel;
  core: CoreState;
  undo: CoreState | null;
  activeMs: number;                  // play time; each gap between placements counts at most 60 s
  startedAt: number;                 // now()
    submitted?: true;                  // submitRun has resolved; results screen is restorable
  runId: string;                     // newId() at the start; passed to submitRun, which counts it once
}

/** arcade-raftwright.decks/shared — the one Shared Deck */
interface SharedDeckDoc {
  v: 1; rulesVersion: number;
  deckNo: number;                    // 1, 2, 3 … one per deck started
  comfort: ComfortLevel;             // fixed at creation (4.10)
  seats: [string, string];           // member ids; seat 0 started the deck
  turn: Seat | null;
  core: CoreState;                   // limit: null
  placedBy: [number, number];
  lashesBy: [number, number];
  moveNo: number;                    // +1 on every placement and every undo
  last: null | {
    kind: 'place' | 'undo';
    moveNo: number; seat: Seat;
    code: number; col: number; row: number;
    rows: number[]; cols: number[];  // cleared lines
    points: number; lash: boolean; at: number;
  };
  undo: null | { by: Seat; core: CoreState; turn: Seat | null;
                 placedBy: [number, number]; lashesBy: [number, number] };
    startedAt: number; finishedAt?: number;
  record?: true;                     // set at launch when the score beat the joint best
  swept?: string[];                  // emotes the latest placement covered (4.11)
  prev?: { deckNo: number; score: number; counts: boolean };   // the launched deck this one replaced (section 7)
}

/** arcade-raftwright.marks/<memberId> */
interface MarksDoc {
  deckNo: number;
  marks: Array<{ cell: number; e: 'paw' | 'clear' | 'star' | 'heart'; at: number }>;   // at most 3
}

/** arcade-raftwright.fleet/total — written only with db.inc */
interface FleetTotalDoc { sections: number; by: Record<string, number> }   // by.<memberId>
/** arcade-raftwright.fleet/milestones */
interface FleetMilestonesDoc { claimed: number[] }                         // raft counts already celebrated
```

Per-member device-synced settings through `useMySetting`: `arcade-raftwright.liftHigh` (false),
`arcade-raftwright.confirm` (false), `arcade-raftwright.nextUp` (true), `arcade-raftwright.armed` (`'paw'`),
`arcade-raftwright.sharedSeen` (`{ deckNo, moveNo }`, for the catch-up animation),
`arcade-raftwright.statsDeck` (last `deckNo` this member recorded stats for).

**Shared Deck writes.** The Match kit is not used: its matches are seat-versus-seat with a winner, while this
is a joint board with emotes, undo and a persistent single deck. Per the overview's fallback, the deck is one
packed document guarded by compare-and-set, plus platform notifications.

- **Start:** `db.set(decks, 'shared', fresh, { ifRev: 0 })`, or `ifRev: <rev of the finished deck>` when
  replacing a launched one. If both partners tap at once, the loser's `ConflictError` is swallowed and the
  winner's deck appears. When replacing a launched deck, the new document carries
  `prev = { deckNo, score, counts }` of the old one (`counts`: each partner placed at least 5 bundles), so a partner
  who has not opened the app since the launch still gets their share.
- **Place:** compute `next` with the pure rules, then
  `db.batch([{ op: 'set', coll, id: 'shared', data: next, opts: { ifRev: doc.rev } }, …fleetIncs])`, where
  `fleetIncs` are `{ op: 'inc', coll: fleet, id: 'total', field: 'sections', by: 1 }` and the same for
  `by.<memberId>` when the placement lashed. Input is disabled while the write is in flight.
  `ConflictError` → re-read, toast, no retry of the stale move. `OfflineError` → bundle returns to the tray.
- **Undo:** same shape, restoring `undo` (with `moveNo + 1`, `last.kind = 'undo'`, `undo: null`) and `inc` by
  −1 if the undone move lashed.
- **Launch:** compare-and-set `core.status` from `stuck` (or `playing`, for "Launch this deck now") to
  `finished`, `turn: null`, `finishedAt: now()`. The phone whose write succeeds runs the once-only effects in
  section 7.
- A client writes moves only when `doc.rulesVersion === RULES_VERSION`.

**Solo writes.** After every placement, undo or turn: `db.set(runs, id, runDoc, { private: true })`. Sections
are banked with plain `db.inc` on `fleet/total` (works offline). On "Dip again" the slot is overwritten.

Sizes: a run or deck document stays under 2 KB.

---

## 6. Content needed

All content lives in `content.ts`; nothing is fetched.

**Bundle names** (13, final): Peg, Twig, Slat, Elbow, Spar, Crate, Hook, Tiller, Zig, Beam, Knee, Thwart,
Crossbrace. Orientation words for labels: "lying flat", "standing", "turned once / twice / three times",
"mirrored".

**How-to steps** (6; these are the final texts, each with a small code-drawn illustration):

1. "Drag a bundle onto the deck. It floats above your thumb so you can see where it lands."
2. "Fill a row of 7 and that plank is finished. Fill a column of 9 and you've raised a mast. Finished lines
   lift away and leave room."
3. "Finish a row and a column with one bundle for a cross-lash. A raft section floats off to join your fleet."
4. "Clear lines with back-to-back bundles to build a chain."
5. "The lumber pile hides nothing. Tap it to see every bundle still to come."
6. "On the Shared Deck you each hold two bundles and take turns. Leave a paw print where you'd like the other
   to build."

**Raft names** (40 needed). Tone: gently silly, self-deprecating, cosy; two to four words; no real ship names,
no brands, no innuendo. Examples:

- The Soggy Biscuit
- Unsinkable-ish
- Second Breakfast
- Slow Tuesday
- Barnacle's Regret
- The Long Nap
- Mostly Rope
- Kelp Yourself
- Good Enough II (yes, the first one)
- Whisker and Tide

**Banner and caption lines.** Three to five variants per situation, picked with the `cosmetic` rng stream.
Never use "lose", "fail", "game over" or "streak". Examples:

| Situation | Examples |
|---|---|
| Deck full (solo) | "The deck is full." · "Not a gap left. That's a raft." · "No room for what's left. Good building." |
| Deck of 20 complete | "All twenty aboard!" · "Full order, neatly stowed." |
| Deck full (shared) | "The deck is full. Launch it?" · "You two filled every corner. Ready to launch?" |
| Plank | "Plank!" · "Row's done." |
| Mast | "Mast raised!" · "Up she goes." |
| Cross-lash | "Cross-lash! A section's away." · "Lashed and launched." |
| Clear sailing | "Clear sailing. Nothing but deck." |
| Fit-promise swap | "Swapped one in so something fits." |
| Not my turn | "It's <Name>'s go. Leave a 🐾 to suggest a spot?" |
| Catch-up | "<Name> laid a spar. Mast raised!" · "<Name> tucked a peg in. Chain's at 3." |

**Notification and feed texts** are in section 7.

No levels, word lists or item catalogs. Piles are generated; nothing is hand-authored.

---

## 7. Rewards, notifications, activity-feed moments, stats

**Rewards** (amounts and caps belong to the platform; all grants go through `arcade-kit`):

| Moment | When | Call |
|---|---|---|
| First dip of the day, personal best, daily done, daily both, challenge both played | any solo, daily or challenge run | handled inside `submitRun` |
| First Shared Deck placement of my day | my first successful placement there on a Raft day | `rewardMoment('run.first-of-day', { gameId })` |
| Shared Deck launched | at launch, if each partner placed at least 5 bundles on it | `recordOutcome({ gameId, kind: 'coop', key })` by the launching phone; `rewardMoment('coop.win', { gameId, key })` by **each** partner's phone; `key = 'arcade-raftwright:deck:<deckNo>'` |
| Fleet milestone (1, 5, 10, 25, 50 rafts) | when the raft count first reaches it | `rewardMoment('coop.milestone', { gameId, key: 'arcade-raftwright:fleet:<n>', big: n >= 25 })` |

`coop.win` pays 5 Shells to the phone that calls it. Each phone therefore claims its own share together with its own
stats: the first time it sees a finished deck, or a `prev`, with a `deckNo` above its `arcade-raftwright.statsDeck`
setting and enough bundles from both, it calls `rewardMoment` and `stats.record`, then stores the `deckNo`. Check this
on the lobby as well as on `/shared`, `prev` before the current deck.

Once-only guards: the other launch effects run only on the phone whose compare-and-set launch succeeded. A fleet
milestone is claimed with `db.update(fleet, 'milestones', …)`: when `n` is already in `claimed` return the list
unchanged, otherwise return it with `n` added; only a phone whose update added `n` grants and posts. **Never return
`undefined` from `db.update`: that deletes the document.** The claim
needs the server, so it is attempted after banking a section and again on lobby mount, and an `OfflineError` is
ignored. Claim from the counter as it stood **before** the latest section, or after undo has closed: a section that
can still be taken back must never trigger a milestone.

**Notifications** (event-driven only):

| Event | Call |
|---|---|
| The turn passes to the partner on the Shared Deck | `notify.partner({ feature: 'arcade-raftwright', kind: 'turn', title: 'Your bundle on the Shared Deck', body: '<Name> laid a spar. Two of yours are waiting.', link: link('arcade-raftwright', '/shared'), key: 'arcade-raftwright:turn:<partnerId>' })` |
| I place, or I undo | `notify.clear('arcade-raftwright:turn:<myId>')` on placing; `notify.clear('arcade-raftwright:turn:<partnerId>')` on undo |
| The deck becomes full | `notify.partner({ kind: 'info', title: 'The Shared Deck is full', body: 'Have a look, then launch it together.', link, key: 'arcade-raftwright:full:<deckNo>' })` |

Nothing is sent when the turn stays with the same partner, when a deck is started, or for emotes. Challenge,
daily and "beat your best" notifications belong to the kit.

**Activity feed:**

- Shared Deck launched: `activity.post({ feature, text: 'launched a Shared Deck: 2,340 points and 3 raft
  sections', icon: '🛶', link: link('arcade-raftwright', '/shared'), together: true,
  key: 'arcade-raftwright:deck:<deckNo>' })`. If it is a joint record the text ends "a new joint best".
- Fleet milestone: `'the fleet grew to 5 rafts'`, link to `/fleet`, `together: true`,
  key `'arcade-raftwright:fleet:5'`.
- Raft bests, challenge reveals and daily reveals are posted by the kit.

**Stats and records:**

- Solo runs: `RunResult.detail = { bundles, planks, masts, lashes, chain }` (chain = best chain);
  `durationMs = activeMs`.
- Shared Deck at launch: `submitCoopRecord(gameId, 'shared-deck', score, 'higher')` and
  `submitCoopRecord(gameId, 'shared-chain', bestChain, 'higher')`.
- Each member's phone, once per launched deck (rule above): `stats.record('arcade-raftwright', { result: 'done',
  score, vs: 'partner', mode: 'shared', key: 'arcade-raftwright:deck:<deckNo>' })`.
- Fleet totals per member in `fleet/total`.
- The kit's catalog uses par 400 to 2,000 for `deck20` and 600 to 5,000 for `endless`.

---

## 8. Juice and delight

- **Pick-up:** the bundle grows from tray scale to deck scale in 90 ms with a soft shadow; `sfx.play('tap')`.
- **Thunk:** on placement, `sfx.play('place')` plus `sfx.tone(110, 0.06)`, `haptics.light()`, the placed cells
  squash 8% for 90 ms and a ripple runs along the nearest deck edge.
- **Row sweep (plank):** the row's cells lift 4 px, then slide off to the right one after another, 18 ms apart,
  with `playChainPop(chain)` so later links of a chain rise in pitch. A column (mast) slides upward as if being
  raised, then fades. The whole clear lasts at most 420 ms and never blocks input: the rules state is already
  final and the animation is an overlay.
- **Lashing rope (cross-lash):** a rope line draws along the row, then the column (300 ms), a knot pops at
  the crossing, the crossing cells gather into a small raft sprite that bobs up to the section counter along a
  curve (600 ms) and the counter ticks; `sfx.play('splash')` then `sfx.play('success')`; `haptics.success()`;
  `<ScorePop>` "+439 Cross-lash!".
- **Score pops:** `<ScorePop x y value chain>` at the placement for every clear; laying points tick the HUD
  silently.
- **Clear sailing:** the water shimmers across the whole deck once and the caption drifts by.
- **Fit-promise swap:** the knot badge ties itself onto slot 0 (200 ms) with the caption.
- **Otter cameos:** my otter in the HUD corner: `float` idle, `cheer` on a clear, `leap` on a cross-lash. On
  the Shared Deck the partner's otter shows `sleep` when it is their turn and they are offline. A full deck
  never shows `ouch`.
- **Shared catch-up:** the partner's last move replays once with its sounds, so an async turn still feels like
  watching them play.
- **Fleet screen:** rafts bob slightly out of phase; a newly completed raft slides in from the left the first
  time the screen opens after it was finished.
- **Calm effects** (`useCalmEffects()`): no squash or ripple; sweeps and the raft launch become 150 ms fades;
  rafts on the fleet screen are still.
- **Render on demand:** the canvas redraws only when the state changes, a drag moves or an animation is
  running. An idle deck costs nothing.

---

## 9. Accessibility and settings

- **No timers anywhere.** No reaction, no precision under pressure.
- **Drag alternative:** tap-to-place works for every placement, including on the Shared Deck. "Ask before
  placing" makes a drag drop leave a ghost that needs "Place here".
- **Tray slots are real buttons** with labels (name, cell count, orientation, and in calm "fits" or "no room
  yet"). Undo, Turn, Place here, the pile button and emote chips are real buttons with labels. The deck canvas
  has `role="img"` and a live label: "Deck, 7 by 9. 23 cells filled. Score 412."
- **Colour is never the only signal:** plank tones are cosmetic; fit state is a tick or dashed frame plus text;
  bundle ownership on the Shared Deck is position, frame style and avatar; emote authors show an initial;
  would-complete lines glow *and* get end-cap arrows.
- **Every sound has a visual twin**; haptics carry no information.
- **Thumb reach:** the tray and all actions sit in the bottom third. "Lift bundles higher" raises the float
  from 48 to 72 px for larger thumbs. Minimum touch target 44 px (tray slots are about 80 × 96 px).
- **Text** scales to 200% in all DOM chrome; the pile sheet scrolls.
- **Reduced motion and calm effects** honoured as in section 8.
- **Both themes** through semantic tokens for chrome; canvas art from board-kit drawing functions.
- **Settings** (pause sheet): Lift bundles higher · Ask before placing · Show next tray · comfort level (via
  the kit) · Start over (free runs) · Launch this deck now (Shared Deck). Sound, haptics and reduced motion are
  device preferences owned by the platform.
- **Pause** on `visibilitychange`. Since nothing moves, pausing only stops `activeMs`.

---

## 10. Acceptance checklist

1. The deck is 7 columns by 9 rows; a full row of 7 clears as a plank and a full column of 9 as a mast; rows
   and columns completed by one placement clear together.
2. A placement that completes a row and a column scores the cross-lash bonus, launches exactly one section, and
   the fleet counter in `arcade-raftwright.fleet/total` rises by one.
3. Scores match the worked examples in 4.6 exactly, including chain and clear-sailing bonuses.
4. The tray holds four bundles, refills only when empty, and the pile sheet always lists exactly the bundles
   not yet dealt. The sheet plus the tray plus placed bundles always equals the lumber delivered so far:
   18 per pile (in Deck of 20: 18, then 20 once the final delivery of two arrives).
5. The same seed produces the same piles on two devices (frozen test vector), and two Deck of 20 runs on one
   seed receive the same 20 bundles.
6. After any deal, at least one tray bundle fits whenever any bundle in the pile fits; a swap shows the knot
   badge and increments "Swaps this deck".
7. A run ends only when no tray bundle fits (or 20 bundles are placed), shows the banner first, and submits
   only after "See how you did". "Dip again" starts a new run within 300 ms.
8. Undo restores the exact prior state (deck, tray, pile, score, chain, fleet section) and is unavailable after
   the next bundle is picked up.
9. Dragging shows the bundle above the finger with a ghost; releasing with no ghost returns the bundle to its
   slot; every placement can also be made with taps only.
10. Calm allows turning and shows fit ticks; rolling does neither; choppy adds five-cell bundles in Endless and
    on a both-choppy Shared Deck; Deck of 20 always uses the standard recipe.
11. Closing the app mid-run and reopening resumes the same deck, in every context; a daily or blind-challenge
    run cannot be restarted.
12. `?daily=<raftDay>` and `?challenge=<id>` open the right run with the right seed, call `submitRun` with the
    right context, and show the sealed, revealed or drifted state correctly.
13. **Two phones, Shared Deck.** A starts a deck: A holds slots 0–1, B holds 2–3, both see all four. A places
    one bundle; within about two seconds B's deck animates the placement, B's pill reads "Your turn" and B has
    an inbox item. B cannot move A's bundle and A cannot move while it is B's turn.
14. **Two phones, emotes.** While it is B's turn, A drops a 🐾 on an empty cell; B sees it ringed in A's colour.
    B places a bundle over it and it disappears on both phones.
15. **Two phones, undo and conflict.** B places, then takes it back: A's deck reverts with a toast and A's turn
    notification is cleared. If both phones write at once, exactly one wins and the other re-reads without
    corrupting the deck.
16. If the partner whose turn it would be has no bundle that fits, the turn stays with the other partner; when
    neither can place, the deck shows "The deck is full. Launch it?" and either partner can launch it, which
    records the joint score once, posts one feed entry and frees "Build another". Each partner's wallet gets the
    launch Shells once, also when the other partner starts the next deck before they look.
17. Offline: Endless and free Deck of 20 play normally and sync later; a Shared Deck placement is refused
    kindly and the bundle returns to the tray.
18. Unpaired: solo modes work; the Shared Deck card shows the partner gate.
19. No horizontal scroll at 360 px; the whole play screen fits 360×640 without scrolling; both themes look
    right; no console errors.
20. `node scripts/check.mjs arcade-raftwright` and `node scripts/play.mjs arcade-raftwright` pass.

---

## 11. Build notes

**Size.** M at the upper edge: about 1,500 lines excluding tests. If time runs short, cut in this order: the
fleet gallery screen (keep the counter and lobby strip), Shared Deck undo, the "Ask before placing" setting.
Never cut: the pile sheet, the fit promise, Deck of 20 with daily and challenge, the Shared Deck.

**Suggested files** (`src/features/arcade-raftwright/`):

| File | Contents |
|---|---|
| `feature.ts` | manifest: id, title "Raftwright", tagline "Fit plank bundles, raise masts, launch a fleet", icon 🛶 |
| `App.tsx` | routes and deep-link redirects |
| `logic/bundles.ts` | families, orientation generation, codes, `turnCode`, recipes, tones, `Shape` objects |
| `logic/pile.ts` | `makePile`, restock, `deal` with the fit promise, `peekNextTray` |
| `logic/rules.ts` | `newRun`, `canPlace`, `fitsAnywhere`, `place` (clears, scoring, chain, status), `undo`, pack and unpack |
| `logic/shared.ts` | `newSharedDeck`, `placeShared`, `undoShared`, seat and turn logic, comfort merge |
| `logic/snap.ts` | drag and tap snapping maths |
| `logic/*.test.ts` | unit tests below |
| `data/store.ts` | run documents, Shared Deck writes, marks, fleet, milestones |
| `view/DeckCanvas.tsx`, `view/draw.ts`, `view/anim.ts` | canvas playfield (deck, pile strip, tray), pointer handling, animation queue |
| `view/PileSheet.tsx`, `view/EmoteBar.tsx`, `view/EndBanner.tsx` | DOM chrome |
| `screens/Lobby.tsx`, `PlayScreen.tsx`, `SharedScreen.tsx`, `FleetScreen.tsx` | screens |
| `content.ts` | names, copy, how-to, raft names |
| `e2e.play.mjs`, `README.md` | two-phone scenario, notes |

**Pure-logic units that need tests:**

- **Bundle table:** 39 codes; frozen snapshot of code → cells; `turnCode` cycles (1, 2 or 4 long) and never
  mirrors.
- **Pile determinism:** `makePile` for fixed `(seed, pileNo, recipe)` equals a frozen vector; each pile matches
  its recipe's family counts; different `pileNo` gives a different order.
- **Fit and clear detection:** in-bounds and overlap cases; single row; single column; two rows; row plus
  column; clears computed simultaneously.
- **Cross-lash:** detection, one section per placement, bonus applied once.
- **Scoring:** every worked example in 4.6; chain increments and resets; chain cap; clear sailing; full order.
- **Guaranteed-fit dealing:** property test over a few hundred random decks: after `deal`, some tray bundle
  fits or no pile bundle fits; the swap lands in slot 0; the bundle multiset is unchanged; at most one swap.
- **Limit and restock:** Deck of 20 deals 18 + 2 and then stops; Endless restocks with `pileNo + 1`;
  `peekNextTray` equals what the next deal produces when no swap is needed.
- **End-of-run detection:** stuck with bundles left; complete at 20; calm rescued by turning; not stuck when
  only a fresh tray fits.
- **Turn order and split tray:** A, B, A, B, deal, A …; slot ownership after each deal; skip when a seat cannot
  fit; both blocked gives `stuck`; a partner cannot place the other's bundle; the first mover owns slot 0.
- **Undo:** exact round trip across a clear, across a deal and across a fit-promise swap; Shared Deck undo
  restores the turn and the per-seat counters.
- **Codec:** pack and unpack round trip for a full `CoreState`.
- **Snap maths:** rounding, the nine-candidate search, tie-breaks, the out-of-deck cutoff, the tap anchor.
- **Calibration (loose):** a 30-line greedy bot (best immediate score, ties to the lowest row) plays 100 Deck
  of 20 seeds; assert it places all 20 on at least half and log the score spread to tune the par band.

**Two-phone script (`e2e.play.mjs`).** The playfield is a canvas, so in dev builds expose
`window.__raftwright = { cellPoint(col, row), state() }` (guarded by `import.meta.env.DEV`). Scenario: A opens
the Shared Deck and starts one; A selects a tray button, taps `cellPoint`, taps "Place here"; expect B's "Your
turn" pill; B arms 🐾 and taps a cell, expect it on A; B places; expect A's pill. Then A opens Deck of 20, makes
three placements, opens the pile sheet and checks the count dropped. Take a screenshot at each stage and look
at it.

**Binding notes and risks.**

- `fullRows`, `fullCols`, `fitsAt`, `shapeCellsAt` and `packCells` exist in the board kit as used here; keep them
  behind thin wrappers. Bundles are this module's own table: several kit shape ids share a name with a bundle but not
  its cells, and kit shapes have no mirror images. Do not use the kit's `rotateShape` or `makeBag` for anything stored.
- `submitRun` may be called twice if the app dies between the call and the `submitted` flag. Call it again on
  reload when `core.status === 'over' && !submitted`, with the same `runId`; the kit counts a `runId` once.
- Launch effects have a small crash window after the compare-and-set. Feed and reward keys keep repeats
  harmless; a missed Kelp Tug tick is accepted.
- Touch feel is the main product risk: test the lift, the snap radius and the tray slot size on a real 360 px
  phone early. If thumbs hide the ghost, raise the default lift before adding features.
- Height budget at 360×640 is tight (HUD 52, deck about 400, pile strip 44, tray 104). If the action row is
  showing, the deck gives up one notch of cell size rather than scrolling.
- Balance numbers (70 and 120 per line, 150 lash, recipes) are first guesses; change them only with a
  `RULES_VERSION` bump.

**v1** (must ship): Endless; Deck of 20 as free run, Daily Dip and blind or chase challenge; visible pile with
next tray, pile sheet and fit promise; Shared Deck with split tray, compare-and-set turns, turn notification,
emotes and catch-up replay; one-step undo; three comfort levels; tap-to-place; fleet counter and gallery.

**Later:** live co-op cursors and drag ghosts over a realtime channel; themed decks with pre-placed rocks;
weekly fleet goals; a home-screen widget showing whose turn it is; couples naming their own rafts; a history of
launched Shared Decks with thumbnails (`<PackedBoardPreview>`); a screen-reader cell grid for the deck; an
optional "otter points at a spot" hint in calm.

---

## 12. Changes

Corrections made after the kits landed; check these against code already written.

1. **A launched Shared Deck pays both partners (7, acceptance 16).** Before, only the launching phone was paid. Move the
   `coop.win` call next to the per-member stats call, with the same key.
2. **`prev` on the new deck (5).** New optional field, so a partner who missed the launch still gets their share. Decks
   without it are fine.
3. **Launches (3, 3.2)** use `useArcadeLaunch` and `<LaunchNotice>`.
4. **Fields now written down (5):** `runId` on runs; `record`, `swept` on the deck.
5. **Milestones (7)** never fire from a section that can still be undone.
6. **Milestone claim (7)** no longer returns `undefined` from `db.update`, which would have deleted the list.
7. **Balance check, no rule changed** (scripted players on the coded rules, 20 runs per setting). Deck of 20: ignoring
   cross-lashes gave none at all and about 780 points; aiming hard for them gave about 1.4 a deck and about 1,040. So the
   signature move must be taught: how-to step 3 and the row-and-column glow while dragging are not optional polish.
   Endless: median runs of 159 to 367 bundles on the standard pile (about 7,000 to 16,000 points, above the catalog par of
   5,000) and 47 to 103 on the choppy one. If real couples last that long too, ask the `arcade-kit` owner for a higher par.
