# Mancala — `table-mancala`

Kind: feature · Size: S · Priority: 1 · Depends on: `table-core-kit`, `table-shell-kit`, `table-bot-kit`,
`table-board-kit`
Route: `/f/table-mancala` · Folder: `src/features/table-mancala/` · Domain overview:
`docs/specs/table/_overview.md` (cited as **Overview §n**) · Layout to copy: `table-four-in-a-row.md` 11.2.

Precedence: where this file and a kit's own spec or `docs/PLATFORM.md` disagree on a call name or a prop, the kit
and the platform win; the rules, shapes, numbers and copy here still hold. Section 11.5 lists every kit assumption
with its fallback, so nothing here blocks on a question.

Originality: Mancala is a very old family of sowing games and we use only that generic name. Never use the brand
names attached to the modern six-house version, and never copy a commercial board. Ours is a driftwood plank with
twelve water-worn hollows and a tide pool at each end. All text below is freshly written.

Words used throughout. **House**: one of the six small hollows in your row. **Store**: your tide pool, at your
right hand. **Pebble**: a playing piece (other rule books say "seed"; our copy never does). **Visit**: everything
one player does before the turn passes, which may be several sowings. Sample names: **Sam** (phone A, seat 0) and
**Robin** (phone B, seat 1).

---

## 1. Summary and fantasy

The otters have been moving pebbles round this plank for longer than anyone remembers. Pick up everything in one of
your houses and drop the pebbles one by one round the board. End in your store and you go again. End in one of your
own empty houses and you scoop up the partner's pebbles opposite. When a row runs dry, the most pebbles wins.

**First thirty seconds.** The whole lesson is one tap: hold a house and the board shows where the last pebble will
land. On an opening board house 3 reads "Again", so a new player's first move is a pattering run of four pebbles, a
chime, and a second go. Nobody needs the rules page to feel clever.

**After a month.** The pull is the chain. Three or four sowings lined up in one visit is a small puzzle solved in
front of your partner, who later watches every step of it replayed with your otter's paw on the pebbles. Matches take
5 to 10 minutes live or a few days in passing, no two boards look alike after ten sowings, and the late game turns
into a quiet argument about who gets caught with pebbles still in their row.

It suits a couple because it is the friendliest kind of clever: one decision from at most six, no luck to blame, and
swings big enough that being behind is rarely the end.

---

## 2. Modes and two-player model

Versus, turn-based, perfect information, no randomness, no hidden state. A visit may contain several commits.

| Mode (`TableMode`) | Seats | v1 | When the partner is away |
|---|---|---|---|
| `partner` | Sam vs Robin, two phones | yes | Async: finish your visit, leave, get a nudge when it comes back. Live behaviour switches on by itself while both are in the match. |
| `solo` | me vs the Tide | yes | Fully offline, three levels, never posted to the feed. |
| `tabletop` (one phone) | Sam vs Robin on one device | when the kits ship it; no rules change | Not applicable. |
| `team` (Us vs the Tide) | the couple alternates visits against the Tide | later (4.12) | You wait for your partner's visit, never for the Tide. |

No clocks, no forfeits. Either partner may put a match on the Back Shelf.

### 2.1 Partner match, moment by moment

| Moment | The mover's phone | The other phone |
|---|---|---|
| Choosing, async | Tap a house: it is ringed, the landing pit shows a ghost pebble and a chip ("Again", "+7"), **Play** appears. | Nothing. No notification. |
| Sowing commits | Pebbles hop round the board. | If the match is open: the same sowing within about a second. If not: still no notification while the visit continues. |
| Last pebble in my store | Chime, "Go again". It is still my turn; the next sowing is a **separate commit**. | If open: sees it happen; the turn bar still shows the mover. |
| Visit ends | "Sown. You'll get a nudge when it's your go." Free Undo of the **latest sowing** until Robin has seen it. | One "your turn" notification for the whole visit. Opening it replays every sowing of the visit in order. |
| Both present | A tap sows at once, with a 3-second undo chip. | Sees the house the mover is holding or previewing as a ghost, then the sowing. |
| Row runs dry | The other row is swept into its owner's store, result card. | The same, after Catch-up if away. |

### 2.2 Extra turns and sync

This is the only structural difference from the simpler table games, so the rules are explicit.

1. **One sowing = one commit** = one compare-and-set write of the match document plus one turn document. A chain is
   not batched into one move: the partner may be watching, and a half-finished chain must survive closing the app.
2. `toMove` keeps returning the same seat after an extra turn. Core sends the "your turn" notification only when the
   seat finally flips, and never to the mover.
3. **Leaving mid-chain** is fine. The match stays "your move" in the hub. Robin, opening it, sees everything sown so
   far, and the shell's turn bar still names Sam. Nothing pushes Sam to hurry.
4. **Undo** takes back one sowing, the newest, under core's ladder (free until seen, 3-second chip live, Oops request
   after). After an undo in the middle of a chain it is still my turn, with the board as before that sowing.
5. **Stale write** (for example the same member on two devices): core refuses the second write, the shell rolls the
   animation back and shows its "table moved on" line. No pebble is ever counted twice, because the position is only
   ever replaced whole.
6. **Offline, partner match**: nothing is written. The sowing rolls back, the house stays lined up, and the shell's
   offline banner holds it until the connection returns. Solo is unaffected.
7. **Catch-up** plays up to the last 8 commits. Longer visits are rare (none in 400 Ripple games) and
   begin with the shell's "Earlier: n more moves".

### 2.3 Partner absent or not paired

The lobby always offers practice against the Tide, the rules, finished matches, and a new match that waits. Waiting
copy talks about you, not them. With no partner (`usePartner() === null`) solo works and partner entries sit behind
the shell's `PartnerGate`.

---

## 3. Screens and flows

`TableGameScreen` (shell kit) owns the lobby, new-match sheet, match frame, Catch-up, move log, rules sheet and result
card. This module supplies one visual component, `View`, plus data in `def.ts`.

### 3.1 Lobby and new-match sheet (shell)

- Lobby: catalog blurb "Sow pebbles round the board. Last one home goes again." Empty state: "Twelve houses, all
  waiting. Start a match?"
- New-match sheet: mode, preset row (**Classic**, **Three pebbles**), Our Rules (one choice, "Pebbles per house"),
  optional stake line, Head Start when the shell offers it (4.9).
- Practice asks only for the level: Ripple, Swell, Surge.
- An unknown `preset` in a deep link opens Classic.

### 3.2 Match screen: the `View`

360 px phone, 328 px content width. The shell draws the header, chip row, caption strip and turn bar; the two seats in
the turn bar show the **store totals** from `game.scores`.

```
┌──────────────────────────────────────────────┐
│ ‹  Mancala                                 ⋯ │  shell header
│                                              │
│              Robin's row                     │  row label, 20 px (ours)
│   5    4    4    4    5    5    5            │  ┐ numerals, always visible
│ ┌──┐ ┌──┐ ┌──┐ ┌──┐ ┌──┐ ┌──┐ ┌──┐ ┌──┐     │  │
│ │  │ │∴ │ │∴ │ │∴ │ │∴ │ │∴ │ │∴ │ │  │     │  │ <Board>: 328 × 212 px
│ │  │ └──┘ └──┘ └──┘ └──┘ └──┘ └──┘ │  │     │  │ houses 44 × 106 px targets
│ │  │ ┌──┐ ┌──┐ ┌──┐ ┌──┐ ┌──┐ ┌──┐ │∴ │     │  │ Robin's store left,
│ │  │ │∴ │ │∴ │ │  │ │∴ │ │∴ │ │∴ │ │  │     │  │ mine right
│ └──┘ └──┘ └──┘ └──┘ └──┘ └──┘ └──┘ └──┘     │  │
│        4    4    0    5    5    5    1       │  ┘
│               Your row                       │  row label, 20 px (ours)
│  4 pebbles. Last one lands in your store.    │  preview line, 28 px (ours)
│                                              │
│  (caption strip: coach and why-lines)        │  shell
│ [ Undo ]                         [  Play  ]  │  shell turn bar
└──────────────────────────────────────────────┘
```

The View area is full width with no gutters: the root is `w-full px-4`.

Total 280 px, under the shell's 328 px guarantee, so nothing scrolls at 360 × 640. Pass `reserve={68}` to `<Board>`.
On wider phones the board grows with the width.

| Element | Details |
|---|---|
| **Board** | `<Board geometry={PITS} flip={me === 1} … />` with `PITS = pitBoard(6)`, a module constant. Pit ids equal engine indexes (4.1). My row is always at the bottom and my store always at my right hand. |
| **Tokens** | Fourteen, one per pit, empty ones included: `{ id: 'pit' + i, cell: i, side: 'neutral', kind: 'pebbles', count: view.pits[i] }`. Always derived from `view`; no display copy is needed because the shell holds `view` at the pre-commit position while `playing`, and the kit holds the last frame until the counts change. |
| **Underlay** | A soft band (my row plus my store, 8 % of the theme's `mark` colour) so "mine" is visible before reading anything. Decorative. |
| **Row labels** | "Robin's row" above, "Your row" below, 13 px `ink-2`. In a finished match they stay. |
| **Chips on the board** | An HTML `overlay` positioned in percentages from `cellCenter(PITS, id, flip)`: see preview, below. |
| **Preview line** | One line, `aria-live="polite"`, reserved height so nothing jumps. Shows the proposal or peek summary (6.3); empty otherwise. |

### 3.3 Interaction

| Gesture | Result |
|---|---|
| Tap one of my houses | `propose({ t: 'sow', house })`. The shell checks legality, then previews (async) or commits (both present, solo). An empty house gives the shell's why-line from `explainIllegal`. |
| Tap another house while one is previewed | The preview moves there. |
| Tap the previewed house again | Commits after the shell's 350 ms guard, unless the member chose "always confirm". |
| Tap a partner house or either store, my turn | `why(...)` with the matching line in 6.4. |
| Tap anything when it is not my turn | My houses go through `propose`, which makes the shell say whose go it is. Other pits: nothing. |
| **Hold** any non-empty house, either row (250 ms) | **Peek**: shows the preview for that house as if its owner sowed it now, commits nothing, and disappears on release. Works at any time while no animation runs, including the partner's turn. |

**Preview** (proposal or peek), computed by `preview(view, house, seat)` in `rules.ts`:

- `selected` mark on the source house; `ghost` mark on the landing pit with `token: { kind: 'pebbles', count: 1 }`.
- Landing in the store: chip **"Again"** over the store.
- Capture: `capture` marks on the landing and opposite houses, chip **"+n"** over the landing house (`n` includes the
  capturing pebble).
- Sowing that ends the match: chip **"Ends it"** instead, and the preview line adds the final totals.
- A dotted `mark`-coloured trail is not drawn; the landing pit is what people need.

**Peek implementation.** `Board` reports clicks only, so the View wraps it in a `div` with pointer handlers: on
`pointerdown` convert the point to units, resolve with `cellAt(PITS, x, y, flip)`, start a 250 ms timer; cancel it on
10 px of movement, `pointerup` or `pointercancel`. When it fires, set `peek`, call `haptics.tap()`, and swallow the next
click in the capture phase so a peek never sows. A house reached by keyboard shows the same text through its spoken
label, so nothing is pointer-only.

**Marks at rest**

| Mark | When |
|---|---|
| `last-from`, `last-to` | From `view.last`: the source house and the landing pit of the newest sowing. |
| `legal` | `hints` is on, my turn, nothing previewed: every non-empty house of mine. |
| `hint` | `hints` is on, same moment: a star on each of my houses whose sowing would end in my store. This is the coach for the one idea new players miss. |
| `hint`, from `p.hint` | Solo, the shell's "What would the Tide do?": only the suggested house has the star, and the learner stars and `legal` marks are hidden until `p.hint` is null. |

**Ghost from the partner.** `ghost` (a `MancalaMove`) draws `selected` on their house and the ghost pebble where it would
land, without chips. The shell already sends proposals when both are present; this module sends nothing itself.

### 3.4 Animation of one commit

`usePlayEvents(playing, onPlayed, run)` where `run` maps the events of 4.3 to kit steps, in order, in **one**
`anim.run` call:

| Event | Step |
|---|---|
| `sow` | `{ t: 'sow', from, path }` |
| `capture` | `{ t: 'scoop', from: [pit, opposite] (or [pit] when it was a dry capture), to: store(seat) }` |
| `again` | `{ t: 'pulse', cell: store(seat), sfx: { name: 'combo', pitch: semitones(2 × min(chain − 1, 6)), volume: 0.6 } }` |
| `sweep` | `{ t: 'scoop', from: e.from, to: store(e.seat) }` |
| `swap`, `end` | none (`swap` lets the kit's cross-fade run) |

Options: `{ paw }` with the mover's otter colours when the mover is not me, `'tide'` for the Tide, `null` for me. The
animator is created with `{ until: playing }`. Longest case: sow 1,310 + scoop 340 + sweep 340 + two 60 ms gaps =
2,110 ms, inside the shell's watchdog for that batch (1,500 + 4 × 350 = 2,900 ms). Counts tick up as each pebble lands,
so a partner can count along.

### 3.5 Screen states

| State | What the View shows |
|---|---|
| Fresh match, my turn | Four pebbles everywhere, `legal` and `hint` marks for learners. |
| Fresh match, their turn | The same board with no marks; Peek works. |
| Go again | The shell shows my turn; the View's preview line reads "Go again." until I touch a house. |
| Playing (Catch-up, live arrival, Tide) | Input ignored; one tap skips (shell). |
| Offline hold, stale, rollback | Shell. The View follows `view` and `proposed`. |
| Over | All houses empty, both stores full, no marks except `last-to`; preview line reads the `end` line of 6.2. |
| Called off or agreed draw | The board exactly as it stood. `view.over` is null: read `session.outcome`, not `view.over`, to know the match ended. |
| Shelved | Non-interactive, dimmed by the shell. Peek off. |
| Loading, missing, error | Shell screens; the View is not mounted. |

### 3.6 Result card (shell, with our data)

`scoreLines`, both columns by seat, a line omitted when both values are 0:

| Label | Values |
|---|---|
| "Sown home" | `tally.dropped` |
| "Scooped" | `tally.scooped` |
| "Swept up at the end" | `tally.swept` |
| "Head Start" | `tally.head` |

The four lines always add up to the final stores. Feats are in 4.10. No luck report: there is no luck.

### 3.7 Flows

**A. Async.** Sam opens the match, taps house 3 ("Again"), presses Play, four pebbles hop home, a chime. Sam taps
house 6, presses Play; the turn passes. Robin gets one nudge. That evening Robin opens it, watches both sowings with
Sam's paw, sees "Your go", holds two houses to compare them, and sows.

**B. Both present.** Robin sees Sam's ghost pebble jump between landing spots while Sam thinks, then the sowing. A chain
of three arrives as three sowings with a rising chime, about a second each.

**C. Solo.** Practise against the Tide, pick a level. My taps sow at once; the Tide waits at least 350 ms per sowing,
its pebbles carried by a small wave. Undo returns to my previous decision, including the Tide's whole visit.

---

## 4. Rules and mechanics

### 4.1 The board

Fourteen pits in one ring; the index is the kit's cell id and the sowing order is `(i + 1) % 14`.

| Pits | Owner | |
|---|---|---|
| 0–5 | seat 0 | houses 1–6, counted from the owner's left |
| 6 | seat 0 | store |
| 7–12 | seat 1 | houses 1–6, counted from the owner's left |
| 13 | seat 1 | store |

`base(seat) = 7 × seat`, `store(seat) = 7 × seat + 6`, `pit(seat, house) = 7 × seat + house` with `house` 0–5,
`opposite(i) = 12 − i` for houses. People always see houses as 1–6 from their owner's left. "Counter-clockwise" is true
on both phones because the kit rotates the drawing.

### 4.2 Types

```ts
import type { Seat, TableEvent } from '@/kits/table-core-kit';

export interface MancalaRules {
  seeds: 3 | 4 | 6;               // pebbles in each house at the start
  emptyCapture: boolean;          // rider twist (4.11)
  swapFirst: boolean;             // later twist (4.11)
}
export const CLASSIC: MancalaRules = { seeds: 4, emptyCapture: false, swapFirst: false };

export type MancalaMove = { t: 'sow'; house: 0 | 1 | 2 | 3 | 4 | 5 } | { t: 'swap' };

export interface MancalaState {
  pits: number[];                                      // length 14
  total: number;                                       // 12 × seeds + Head Start pebbles; never changes
  emptyCapture: boolean;
  swap: 'off' | 'armed';                               // 'armed' until the second player's first decision
  turn: Seat;                                          // unchanged by the move that ends the match
  first: Seat;
  ply: number;                                         // commits so far
  sown: [number, number];                              // sowings by each seat
  chain: number;                                       // extra turns earned so far in the current visit
  bestChain: [number, number];
  bestScoop: [number, number];                         // largest single capture
  laps: [number, number];                              // 13-pebble round trips
  tally: { dropped: [number, number]; scooped: [number, number]; swept: [number, number]; head: [number, number] };
  last: { seat: Seat; from: number; to: number } | null;
  over: null | { kind: 'win'; winner: Seat; margin: number } | { kind: 'draw' };
}

export type MancalaEvent = TableEvent & (
  | { t: 'sow'; seat: Seat; from: number; path: number[] }        // every pit that received a pebble, in order
  | { t: 'capture'; seat: Seat; pit: number; opposite: number; count: number }   // count includes the capturing pebble
  | { t: 'again'; seat: Seat; chain: number }                     // chain = 1 for the first extra turn of a visit
  | { t: 'sweep'; seat: Seat; from: number[]; count: number }     // seat = the owner who receives them
  | { t: 'swap'; seat: Seat }
  | { t: 'end'; totals: [number, number] });
```

Under 600 bytes of JSON. All fields exist from version 1, so shipping the twists does not change the shape. `apply`
never mutates its input.

### 4.3 The engine (`rules.ts`), `TableGame<MancalaState, MancalaMove, MancalaEvent, MancalaRules>`

| Member | Behaviour |
|---|---|
| `id`, `version` | `'table-mancala'`, `1` |
| `setup(rules, seed, ctx)` | Every house gets `seeds`; stores 0. A Head Start adds 2 or 4 **extra** pebbles to that seat's store and to `total` and `tally.head`. `turn = first = ctx.firstSeat`. `swap` is `'armed'` when `swapFirst` is on and there is no Head Start, else `'off'`. The seed is not used. |
| `toMove(s)` | `s.over ? null : s.turn` |
| `legalMoves(s, seat)` | `[]` if over or not this seat's turn. Otherwise `sow` for each non-empty house, ascending; then `{ t: 'swap' }` when `swap === 'armed'` and `seat !== first`. Never empty for the seat to move (proved by the end check). |
| `apply(s, m, seat)` | 4.4. Throws `IllegalMoveError` for: match over, wrong seat, house outside 0–5, empty house, swap not on offer. |
| `outcome(s)` | `null`; `{ kind: 'win', winner, reason: 'most-pebbles', margin }`; or `{ kind: 'draw', reason: 'level' }` |
| `scores(s)` | `[s.pits[6], s.pits[13]]` |
| `forced(s, seat)` | The single legal move when there is exactly one, else `null`. Core plays it if the member allows auto-moves. |
| `encode` / `decode` | A sowing is the house as people count it, `'1'`–`'6'`; a swap is `'s'`. `decode` throws on anything else. |
| `describe`, `explainIllegal` | 6.2, 6.4 |
| `viewFor`, `reveals` | Not implemented: nothing is hidden and nothing is random. |

### 4.4 One sowing, exactly

Let `me = seat`, `n = pits[from]`.

1. Reject illegal moves. Set `pits[from] = 0`, `ply += 1`, `sown[me] += 1`.
2. **Sow.** Starting from the pit after `from`, drop one pebble in each pit round the ring, **skipping the partner's
   store**, until all `n` are placed. Your own store gets one each time you pass, and with 13 or more you also drop one
   in the house you started from. `path` records every pit; `last.to` is its final entry. Pebbles dropped in my store
   add to `tally.dropped[me]`. Emit `sow`.
3. **Extra turn?** If the last pebble fell in my store, remember `again = true`.
4. **Capture?** Otherwise, if the last pebble fell in one of **my** houses, that house now holds **exactly 1** (so it was
   empty when the pebble arrived), and the opposite house holds **at least 1**, move both into my store.
   `count = 1 + opposite`. Update `tally.scooped`, `bestScoop`. Emit `capture`. If the opposite house is empty,
   nothing happens and the pebble stays (unless `emptyCapture`, 4.11).
5. **End check, after every sowing, whoever moved and even if `again`.** If all six houses of **either** seat are empty:
   each seat's remaining house pebbles go into **that seat's own** store. Emit one `sweep` for the seat that had any (at
   most one seat can), with `from` = its non-empty houses in ascending order. Set `over` from the totals. Emit `end`.
   No `again` event is emitted, `chain` becomes 0 and `turn` stays with the mover. Stop.
6. If `again`: `chain += 1`, update `bestChain[me]`, emit `again` with the new `chain`; `turn` does not change.
7. Otherwise `chain = 0`, `turn = other(me)`.

Whoever has more pebbles wins; equal is a draw. A capture never gives an extra turn.

### 4.5 The traps, stated once

| Situation | Correct result |
|---|---|
| Exactly 13 pebbles | The sowing visits every pit but the partner's store and ends in the starting house, which was emptied. The opposite house has just received a pebble, so this **always captures** (at least 2). `laps[me] += 1`. |
| 14 or more pebbles | The last pit already received a pebble on this sowing, so there is never a capture. An extra turn is still possible. |
| Quick test for an extra turn | House `h` (0–5) with `n` pebbles ends in my store exactly when `(h + n) % 13 === 6`. |
| Last pebble in an empty **partner** house | No capture. Captures happen only in your own row. |
| Last pebble goes home and my row is now empty | The match ends. There is no second go. |
| My capture empties the partner's row | The match ends and I sweep what is left in **my** row. |
| I still have pebbles, the partner's row is empty after my move | The match ends; you cannot "feed" them. |
| Someone passes half of all pebbles | Play continues. Either partner may "Call it" from the shell menu. |

### 4.6 Invariants (checked in tests after every commit)

- `sum(pits) === total`. All counts are whole numbers ≥ 0.
- `pits[store(z)] === tally.dropped[z] + tally.scooped[z] + tally.swept[z] + tally.head[z]` for both seats (a swap
  exchanges the two columns of `tally` along with the stores).
- `over !== null` exactly when all twelve houses are empty.
- If not over, both rows hold at least one pebble, so `legalMoves` is never empty.
- A match always ends: pebbles only move forward, and none crosses to the partner's side without another being dropped in
  a store first. Longest seen in 30,000 random games each: Classic 92 commits, Three pebbles 72, Six pebbles 117.

### 4.7 Interaction policy

`layout = { flipForSeat1: true, multiStep: false, cellPx: 44, minViewPx: 328, ownSounds: true }`. Core's
`confirmPolicy` then gives preview-then-Play in async partner matches and instant-with-undo when both are present and in
solo. Comfort "always confirm" previews everywhere. This module adds no policy of its own.

### 4.8 Who starts

Default `first: 'loser-starts'`, decided by core. It matters here. In bot matches between equal levels the starter won
about half of the decided games at Ripple, 74 % at Swell and 85 % at Surge. Letting the loser start is therefore a real,
gentle leveller that grows as you both improve, and the rules page says so.

### 4.9 Presets and Head Start

| Preset id | Title | Kind | Rules | Ships |
|---|---|---|---|---|
| `classic` | Classic | classic | 4 pebbles | v1 |
| `quick` | Three pebbles | quick | `seeds: 3` | v1 (about 30 % fewer sowings; no 13-pebble laps in practice) |
| `six-seeds` | Six pebbles | twist | `seeds: 6` | rider |
| `empty-capture` | Empty capture | twist | `emptyCapture: true` | rider |
| `swap-first` | Swap after the first move | twist | `swapFirst: true` | later |

`ruleSpecs` in v1: `seeds`, kind `choice`, label "Pebbles per house", help "Three is quick, four is the usual game.",
default 4, options 3 and 4. The riders add option 6 and the toggle `emptyCapture`, label "Empty capture", help "Landing in
your own empty house always pockets your pebble, even with nothing opposite."

Head Start options (the shell offers them only to the trailing partner, never in a series):

| Id | Label | Effect | Measured, equal Ripple players |
|---|---|---|---|
| `plus-2` | "Starts with 2 in the store" | +2 extra pebbles | wins 57 % of decided games |
| `plus-4` | "Starts with 4 in the store" | +4 extra pebbles | wins 65 % of decided games |

`apply` returns `{}` for both; `setup` reads `ctx.headStart`. Any other id is ignored.

### 4.10 Feats

`featsOf(final)` in `rules.ts`, pure, from state alone. One entry per id; if both seats qualify, the larger value wins, and
a tie goes to the match winner (or to `first` in a draw). Return them in table order; the card shows three. No feats
unless `final.over` is set, so called matches have none.

| Id | Condition | Line (N = name) | `feed` | Seen in Ripple games |
|---|---|---|---|---|
| `long-chain` | `bestChain ≥ 5` | "N went again five times in one visit" (use the real number, in words) | true | 3 % |
| `great-scoop` | `bestScoop ≥ 12` | "N scooped 14 in one go" | true | 6 % |
| `round-trip` | `laps ≥ 1` | "N sowed all the way round and home" | true | 9 % |
| `triple-chain` | `bestChain` 3 or 4 | "N chained three extra turns" | false | 40 % |
| `big-scoop` | `bestScoop` 8–11 | "N scooped 9 in one go" | false | 40 % |
| `level` | draw | "24 each. Not a pebble in it." (real number, seat omitted) | true | 5 % |
| `by-a-whisker` | win by 1 or 2 | "N by a single pebble" / "N by two pebbles" | false | 12 % |

### 4.11 Twists

**Six pebbles** and **Empty capture** are riders: the engine and its tests support them from day one, and shipping them
means adding the preset, the rule spec entry and the catalog flag. Empty capture changes step 4 only: when the opposite
house is empty the capturing pebble alone goes to my store (`count: 1`).

**Swap after the first move** (later, it needs a button and copy). When the second player first comes to move, after the
starter's whole opening visit, they may answer with `{ t: 'swap' }` instead of sowing.

1. Seats never change; the contents do: `pits[i] = old[(i + 7) % 14]`, and the two columns of `tally` swap.
2. `swap = 'off'`, `ply += 1`, `chain = 0`, `turn = first`. `last = null`. Emit `swap`.
3. If the second player sows instead, `swap` becomes `'off'` with that sowing.
4. View: a labelled button "Swap sides" above the preview line, `propose({ t: 'swap' }, { direct: true })`.

### 4.12 Us vs the Tide (later)

Seat 0 is the couple. Partners alternate **visits**, not sowings: whoever earned the extra turn sows again. The Tide's
visit is played by the client that ended ours, in the same plan. No engine change.

### 4.13 The Tide (`bot.ts`)

```ts
const evaluate = (s, seat) => 100 * (s.pits[store(seat)] - s.pits[store(other(seat))]);   // integer, antisymmetric
const order = (s, moves) => /* extra-turn sowings first, then captures by size, then higher house first; swap last */;
export const botSpec: BotSpec<MancalaState, MancalaMove> = {
  game, strategy: alphaBeta({ evaluate, order }),
  levels: tuneLevels({ ripple: { depth: 2 }, swell: { depth: 6 }, surge: { depth: 10 } }),
};
```

An extra turn is one more ply by the same side; the bot kit handles consecutive plies. Measured with a reference search
using the kit's default slips and noise:

| Level | Mean / largest positions per decision | Result |
|---|---|---|
| Ripple | 25 / 48 | beats random play 94 %; a new player starts winning within a few games |
| Swell | 1,100 / 4,100 | beats Ripple 97 % |
| Surge | 10,000 / 106,000 (about 0.25 s on a laptop) | beats Swell 78 % |

Do not raise a level's time box above the kit's limits; iterative deepening returns the deepest finished pass. The Tide
sees what you see, never taunts, and there is no hidden handicap.

---

## 5. Data model

This module **writes no documents of its own**. Core stores everything:

| Collection / channel | Contents for this game | Private | Write mode |
|---|---|---|---|
| `table-mancala.matches/{matchId}` | core's `TableMatchDoc`; `game: MancalaState` stored plain (no `viewFor`), `rules: MancalaRules`, `scores` = stores | no | **compare-and-set** on every commit, undo, shelve and agreement |
| `table-mancala.turns/{matchId}.{nnnn}` | core's `TurnDoc`, `move` = `'1'`–`'6'` or `'s'` | no | created in the same batch as the match write |
| `table-mancala.solo/{memberId}.{slot}` | core's `SoloDoc` with the state and move codes | **yes**, cached offline | plain set |
| `table-core-kit.results`, `.index`, `.rules`, `.comfort` | core's own | no | core |
| core's live channel for the match | the previewed `MancalaMove` or `null`, sent by the shell | n/a | best effort, never stored |

State after the moves `5 1 1` (Classic, seat 0 first; seat 0 has just scooped 7):

```json
{ "pits": [0,5,5,5,0,5,8, 0,0,5,5,5,5,0], "total": 48, "emptyCapture": false, "swap": "off",
  "turn": 1, "first": 0, "ply": 3, "sown": [2,1], "chain": 0,
  "bestChain": [0,0], "bestScoop": [7,0], "laps": [0,0],
  "tally": { "dropped": [1,0], "scooped": [7,0], "swept": [0,0], "head": [0,0] },
  "last": { "seat": 0, "from": 0, "to": 4 }, "over": null }
```

Not stored: previews, peeks, the animator's scene, the bot's search.

---

## 6. Content needed

All strings live in `content.ts`. Tone: warm, plain, a little dry; names rather than "you" where both phones show the
same line; never a scolding, never "your partner forgot".

### 6.1 Rules pages (4; title ≤ 32 characters, body ≤ 320), final text

1. **Sow** — "Pick up every pebble from one of your six houses and drop them one at a time, moving to the right and on
   round the board. Your store gets one as you pass. Your partner's store is always skipped." Demo: house 3 selected,
   ghost pebble in the store.
2. **Go again** — "If your last pebble lands in your own store, sow again. There's no limit, so look for the house that
   leads to another. **Hold** any house to see where it ends." Demo: chip "Again".
3. **Scoop** — "If your last pebble lands in one of your own houses and that house was empty, you scoop it up along with
   everything in the house opposite. If there's nothing opposite, it just stays put." Demo: capture marks and "+7".
4. **The last row** — "When either row is empty, the match ends at once. Pebbles still on the board go to whoever's row
   they're in. Most pebbles wins, and level is a draw. The loser starts the next one, which is worth having." Demo: one
   empty row, one with pebbles.

Demos are static `<Board>` pictures (no `onCell`) with fixed counts and marks, `look` omitted so they follow comfort.

### 6.2 `describe` lines (final; `N` is the name, `H` the house number 1–6)

| Event | Line |
|---|---|
| `sow` | "N sows 4 from house H." |
| `capture` | "N scoops 7." · count 1: "N pockets the lone pebble." |
| `again` | "Last one home. N goes again." · chain ≥ 3: "Home again. That's three in a row for N." |
| `sweep` | "N sweeps up the last 17." · count 1: "N picks up the last pebble." |
| `swap` | "N swaps sides." |
| `end` | "33 to 15, N takes it." · draw: "24 each. Nobody minds." |

`end` carries no seat; take the winner and every number from `totals` (a level Three pebbles match is 18 each).

### 6.3 Preview line (viewer's own phone, so "you" is fine)

| Case | Line |
|---|---|
| Extra turn | "4 pebbles. The last one lands in your store: go again." |
| Capture | "4 pebbles. Lands in an empty house and scoops 7." |
| Plain | "5 pebbles. The last one lands in your house 6." / "…in Robin's house 2." |
| Own empty house, nothing opposite | "2 pebbles. Lands in an empty house, but there's nothing opposite." |
| Ends the match | "1 pebble. That empties your row and ends it, 21 to 27." |
| Peek at a partner house | the same with their name: "If Robin sows this: lands in their store, and they go again." |

Singular and plural through one helper: "1 pebble", "4 pebbles".

### 6.4 Why-not lines

| Case | Line |
|---|---|
| My empty house | "House 3 is empty. Try one with pebbles in it." |
| Partner's house | "That's Robin's row. Yours is the one nearest you." |
| My store | "Pebbles in your store are yours to keep." |
| Partner's store | "Robin's store. Hands off, sadly." |
| Not this seat's turn | "Not your turn just yet." |
| Match over | "This one's finished. The pebbles are resting." |
| Swap not on offer | "Swapping is only for the very first reply." |

### 6.5 Coach lines

`def.coach(view, me)`, pure, returns the first of 1, 2, 4 and 5 that applies. The shell decides when to ask and only while
hints are on. Line 3 needs to know the mode, so the View says it with `p.say`, once per position, when
`p.session.mode === 'solo'` and `p.hints`.

1. Some house gives an extra turn: "One of your houses ends exactly in your store. It has a star."
2. Some house captures: "There's a scoop on the board. Hold a house to see where it ends."
3. The partner could scoop 5 or more next turn (solo only): "The Tide has its eye on house 2."
4. My row holds 3 pebbles or fewer: "Careful, an empty row ends the match."
5. Otherwise: "Hold a house to see where its last pebble lands."

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

The module calls no platform service. `scoreLines` and `feats` are its only inputs to core's result pipeline.

- **Rewards** (weight 1): partner match finished with each seat at or past 5 commits: 4 Shells each and 5 Bond XP, the
  same for both, whoever won. First finished partner match: Table Passport stamp "Sowing Shoals", 10 Shells each,
  1 Pearl, 20 XP. Solo: 1 Shell, at most 5 a day across the table. A chain counts as that many commits. In our test games
  between players who were trying, nobody finished with fewer than 5, so the catalog's floor of 5 is right.
- **Notifications:** one "your turn" per **visit**, sent and cleared by core. Nothing for extra turns, peeks or previews.
  Requests (take-back, draw, rematch) are core's.
- **Feed:** one line per finished partner match with the first `feed: true` feat. Never for solo, called or shelved
  matches, never for a single sowing.
- **Stats** (core): played, wins each, draws, record by who started, Head Start matches apart, solo per level. No
  streaks, no ratings.

---

## 8. Juice and delight

| Moment | Look | Sound | Haptic |
|---|---|---|---|
| Tap a house | ring, ghost pebble and chip fade in, 120 ms | none | `tap` |
| Peek opens | the same, chip slides up 4 px | none | `tap` |
| Sowing | pebbles hop pit to pit, counts tick up | kit's soft `tick` per pebble, climbing in pitch | shell's `light` on commit |
| Last one home | store gives two beats | `combo`, two semitones higher for each extra turn of the visit | none |
| Scoop | both heaps slide into the store | `splash`, volume 0.4 + 0.03 × count, at most 0.8 | `medium` for 8 or more, on my own scoop only |
| Final sweep | the row slides home together | `splash` | none |
| Result | shell's celebration | shell | shell |

- **The rising chime is the signature.** A visit of four sowings plays a small climbing tune, on both phones and again in
  Catch-up. It needs no text to say "that was good".
- **Your partner's paw** carries the pebbles when you replay their visit, so a chain feels performed for you.
- **Chain flourish:** from the third extra turn a small "×3" in the display font floats off the store for 600 ms.
- **Dry humour stays in the copy**, one line at a time, never at the loser's expense.
- **Restraint:** nothing idles. A board at rest is still, so two people can count.

---

## 9. Accessibility and settings

- Every pit always shows its count as a numeral outside the pebbles. Pebble colours mean nothing. Mine and theirs differ by
  position, row label and band, never by colour alone.
- House targets are 44 × 106 px at 360 px. Stores are buttons only so that a tap can explain itself.
- `describeCell` gives, for my houses, "Your house 3: 4 pebbles. Ends in your store, go again"; for theirs, "Robin's house 2:
  5 pebbles"; for stores, "Your store: 7". The landing text matches the preview, so everything Peek shows is available
  without holding.
- Keyboard and switch: the kit's roving focus follows the board as drawn; Enter previews or sows as a tap does.
- Screen readers hear each commit once, from the shell's log. The preview line is polite and changes only on input.
- Reduced motion or speed "off": counts change together with a 150 ms fade and the "×3" does not float. The chime stays.
- Text at 200 %: row labels and preview line wrap to two lines; the board shrinks through `reserve`.
- Settings are core's comfort sheet: confirm moves, learner hints, auto-play forced moves, speed, left-handed bar, board
  theme (`comfort: { looks: BOARD_LOOKS }`, board picker only, since pebbles ignore piece styles). The module adds none.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs table-mancala` is clean; every vector in 11.4 passes.
2. At 360 × 640 in both themes the whole board, both row labels, the preview line and the turn bar are visible with no scroll
   in either direction.
3. On both phones my row is at the bottom, my store on the right, and house 1 is my leftmost house; the same pit ids carry the
   same counts on both.
4. Async: tapping house 3 on a fresh board rings it, shows a ghost pebble and "Again" on the store, and commits nothing until
   Play (or a second tap).
5. Holding a house for 250 ms shows its landing and releasing commits nothing, on my row, the partner's row, and during the
   partner's turn.
6. Pebbles land one at a time and counts tick up with them; the partner's store is never touched by my sowing.
7. An extra turn keeps the turn with the mover; the partner gets no notification until the visit ends, then exactly one.
8. Closing the app after an extra turn and reopening it shows my turn with the board as I left it.
9. After an unseen chain of three, the partner's Catch-up plays three sowings in order with the mover's paw and a rising chime.
10. Undo in a chain removes only the newest sowing and leaves it my turn.
11. A 13-pebble house laps the board, skips the partner's store and scoops from its own starting house.
12. An extra-turn sowing that empties my row ends the match with no second go, and the partner receives their own row.
13. The result card's lines add up to the two stores; a Head Start shows its own line; 24–24 shows as a draw on both phones.
14. Solo works in airplane mode at all three levels; Surge answers within the kit's time box on a mid-range phone; undo returns
    to my previous decision.
15. Offline in a partner match: the sowing is held, not lost, and nothing is written until the connection returns.
16. With reduced motion no pebble travels and every count is still correct.
17. **Two phones.** A and B play the 11-sowing match in 11.3 to the end with both present. After every sowing the fourteen counts
    are equal on both phones; both show 33 to 15 with the same winner; the rematch gives the first move to the loser.
18. The app contains no brand name for the game, and no user-facing string says "seed".

---

## 11. Build notes

### 11.1 Size

About 520 lines of module code, 230 of tests, 70 of `e2e.play.mjs`. One engineer, one focused session, once the four kits exist.

### 11.2 Files

```
src/features/table-mancala/
  feature.ts       manifest: id, title 'Mancala', tagline 'Sow pebbles. Last one home goes again.', icon '🫘',
                   load, keywords ['pebbles','sow','stones','board'], shelf 'board', soloPlay, offlineSolo        ~14
  App.tsx          <TableGameScreen def={def} />                                                                    ~5
  def.ts           wiring: game, ruleSpecs, presets, headStarts, rulesPages, View, bot (+ card, lines), coach,
                   scoreLines, feats, layout, comfort                                                                            ~60
  rules.ts         engine, index helpers, preview(), featsOf(); no React, only core types                          ~190
  rules.test.ts    vectors, traps, invariants, fuzz                                                                ~180
  View.tsx         board, marks, chips, peek, preview line, animation mapping, demos                               ~200
  bot.ts           evaluate, order, botSpec                                                                         ~30
  bot.test.ts                                                                                                       ~50
  bot.worker.ts    import { botSpec }; serveBot(botSpec)                                                             ~3
  content.ts       every string                                                                                     ~90
  e2e.play.mjs     two-phone scenario                                                                               ~70
  README.md        what is built, deviations, gaps
```

`preview(s, house, seat)` returns `{ from, to, count, again, scoop, ends, totals? }` by calling `apply` on
`{ ...s, turn: seat }`, so preview, spoken labels, coach lines and stars can never disagree with the rules. It is cheap enough
to compute for all twelve houses on each render of a new position (memoise on `view`).

Build order: `rules.ts` with tests → `bot.ts` → `content.ts`, `def.ts` → View with taps and marks → animation → peek and chips →
e2e and screenshots.

### 11.3 `e2e.play.mjs`

1. A: New match → Partner → Classic → Start. `shot('fresh')`. Whoever's turn bar says it is their turn is M, the other is O.
2. Play `6 3 2 2 4 1 2 6 2 3 1` (houses 1–6 of whoever is to move). With M as the starter the movers are
   `M O M O O M M O M O M`; the repeated letters are extra turns, so the script asserts that the turn did **not** pass there.
   To commit: tap the house by its label, then press Play if it is showing.
3. After each sowing read the counts from the fourteen `[data-tb-cell]` labels on both pages and expect them equal.
   After sowing 3 M's store is 7 (a scoop of 6); after sowing 10 O's store is 15 (a scoop of 11).
4. After sowing 11 expect 33 for M and 15 for O and the result card on both. `shot('result')`.
5. O taps Rematch; expect O to move first.
6. A: back to the lobby → Practise → Ripple → sow house 3, then house 6; expect the Tide to answer within 3 s. `shot('solo')`.

### 11.4 Tests

Codes are 4.3's; seat 0 starts unless stated. Pits are listed 0–13. All were checked against a reference implementation.

| # | Rules | Moves | Expected |
|---|---|---|---|
| V1 extra turn | 4 | `3` | `4 4 0 5 5 5 1 · 4 4 4 4 4 4 0`; turn 0, chain 1 |
| V2 scoop | 4 | `511` | capture pit 4, opposite 8, count 7 → `0 5 5 5 0 5 8 · 0 0 5 5 5 5 0`; turn 1 |
| V3 scoop, seat 1 | 4 | `1511` | capture pit 11, opposite 1, count 8 → `0 0 5 5 5 4 0 · 0 5 5 5 0 5 9`; turn 0 |
| V4 nothing opposite | 4 | `612` | no capture → `4 0 5 5 5 1 1 · 0 6 6 5 5 5 0`; turn 1 |
| V5 same, empty capture | 4, on | `612` | capture count 1 → `4 0 5 5 5 0 2 · 0 6 6 5 5 5 0` |
| V6 three extra turns | 4 | `55325` | movers `0 1 0 0 0`, chain 3 → `5 0 1 6 0 8 4 · 5 5 4 4 0 5 1`; turn 0 |
| V7 skips their store | 4 | `553256` | path `6 7 8 9 10 11 12 0` → `6 0 1 6 0 0 5 · 6 6 5 5 1 6 1`; turn 1 |
| V8 whole match | 4 | `63224126231` | movers `0 1 0 1 1 0 0 1 0 1 0`; 33–15; sown `[6,5]`; dropped `[2,4]`, scooped `[14,11]`, swept `[17,0]`; bestScoop `[8,11]` |
| V9 same, seat 1 starts | 4 | `63224126231` | 15–33, every pair in V8 reversed |
| V10 same, Head Start +4 to seat 1 | 4 | `63224126231` | 33–19, total 52, head `[0,4]` |
| V11 draw | 4 | `1421353145536` | 24–24; last sowing runs round into seat 0's empty house 1 and scoops 13, then seat 1 is swept 22; feats `great-scoop`, `level` |
| V12 home, but the row is empty | 4 | `412542426256` | the last sowing is one pebble into seat 1's store; no `again`; seat 0 is swept 26; 34–14 |
| V13 quick match | 3 | `6632235361` | movers `0 1 0 1 0 1 1 0 1 0`; 27–9; sown `[5,5]` |

Single positions (build a state with these pits, `total` = their sum, seat 0 to move unless stated):

| # | Pits | Move | Expected |
|---|---|---|---|
| P1 13 pebbles | `13 1 0 2 0 1 5 · 3 2 4 1 0 6 10` | `1` | ends in pit 0, scoop 8 → `0 2 1 3 1 2 14 · 4 3 5 2 1 0 10`; laps `[1,0]` |
| P2 14 pebbles | `1 14 0 2 0 1 5 · 3 2 4 1 0 5 10` | `2` | ends in pit 2 holding 2, no scoop → `2 1 2 3 1 2 6 · 4 3 5 2 1 6 10` |
| P3 13 pebbles, seat 1 | `3 2 4 1 0 6 10 · 13 1 0 2 0 1 5` | `1` by seat 1 | scoop 8 → `4 3 5 2 1 0 10 · 0 2 1 3 1 2 14` |
| P4 scoop empties their row | `1 0 0 2 0 0 20 · 0 0 0 0 5 0 20` | `1` | scoop 6, then seat 0 is swept 2; 28–20 |
| P5 my row empties without going home | `0 0 0 0 0 3 20 · 0 0 0 0 0 0 25` | `6` | seat 1 is swept 2; 21–27 |
| P6 home and empty | `0 0 0 0 0 1 20 · 2 0 3 0 1 1 20` | `6` | seat 1 is swept 7; 21–27; turn stays 0; `toMove` null |

(P5 starts with an empty seat 1 row, which cannot arise in play; it isolates the sweep.)

Also test:

- Illegal: empty house, wrong seat, any move after the end, `swap` when off, `decode('0')`, `decode('7')`, `decode('')`.
- `apply` on a deep-frozen state; `encode`/`decode` round trip for every legal move; `forced` with one and with two moves.
- `(h + n) % 13 === 6` agrees with `apply` for every house and `n` from 1 to 40.
- Folding events with the kit's `applyAnim` over the tokens gives the next state's counts, for 200 random positions.
- `preview` agrees with `apply` for both seats; `describe` and `explainIllegal` for every row of 6.2 and 6.4.
- `featsOf`: V6-style state with `over` set → `triple-chain`; V8 → `big-scoop` for seat 1; a called match → none.
- **Fuzz** with the invariants of 4.6: 500 games each for seeds 3, 4 and 6 and for `emptyCapture`,
  `maxCommits` 150, 200, 300, 200; every game finishes.
- Swap (with the twist, engine only): `31s` with `swapFirst` → `4 4 4 4 4 4 0 · 0 5 1 6 6 5 1`, turn 0, swap `'off'`; not
  offered with a Head Start or after the second player has sown.
- `bot.test.ts`: `evaluate(s, 0) === −evaluate(s, 1)`; legal over 200 random positions per level; with slips and noise at 0,
  depth 10 on a fresh Classic board plays house 6 or 3 (equal scores), and after `3` plays house 6;
  Swell beats Ripple in at least 16 of 20 seeded games.

### 11.5 Kit assumptions and fallbacks

| # | Assumption | If it does not hold |
|---|---|---|
| A1 | `pitBoard(6)` numbers pits as in 4.1 and `sow`, `scoop` and `pulse` steps exist. | Hand-build the geometry with the kit's published coordinates; run captures and sweeps as count changes with a fade. |
| A2 | The board holds its last frame until token counts change, and accepts `until`. | Keep a local `shown` array and fold the events into it while they play. |
| A3 | `view` is the pre-commit position while `playing` is set. | Same fallback as A2. |
| A4 | The shell commits a second tap on the same proposal, sends ghosts, and shows store totals from `scores`. | Taps still work through Play; put totals in the row labels ("Your row · 7"). |
| A5 | Core allows several commits in a row by one seat and notifies only when the seat flips. | Required. Do not work around it here; file `docs/requests/table-mancala--extra-turns.md` and report it. |
| A6 | The shell offers the presets in `def.presets`, not the catalog's, and opens Classic for others. The catalog already lists `six-seeds`, `empty-capture` and `swap-first`. | Leave them out of `def.presets` until shipped. Our titles say "pebbles"; the catalog's still say "seeds" (reported to core). |
| A7 | `semitones` is exported from `@/core/fx`. | `Math.pow(2, n / 12)`. |

### 11.6 Risks

- **Rule slips in the corners.** Laps, home-and-empty and who gets the sweep are where versions of this game disagree and where
  bugs hide. The vectors cover each; write them before the View.
- **A chain feeling slow in Catch-up.** Each sowing is under 1.4 s and Skip is always there. Do not add pauses between steps.
- **Hold against tap.** Peek must never sow and a quick tap must never peek. Test on a real touch emulation at 4× CPU throttle.
- **Auto-played single moves** can surprise. The shell captions them; leave the choice to the member's comfort setting.
- **Starter's edge at high skill** (4.8). Loser-starts is enough for v1; the swap twist is the full answer later.

### 11.7 v1 and later

**v1 (must have):** Classic and Three pebbles; partner mode, async and live, with chained commits; solo at three levels, offline;
extra turns, scoops, sweep, draw; sow, scoop and sweep animation; preview with landing pebble and chips; Head Start; four rules
pages; learner marks and coach lines; the shell's hint drawn on the board; seven feats; all tests above except swap; the two-phone script.
If time runs short cut in this order: "×3" flourish, underlay band, Peek on the partner's row, then Peek.

**Riders, if the session allows:** `six-seeds`, then `empty-capture` (each: preset, rule spec, catalog flag, one screenshot).

**Later:** swap after the first move; Us vs the Tide; one phone when the shell supports it, with the row of the player to move
turned towards the holder; a finished-match step-through with the largest scoop marked.

Never: clocks, ratings, wagered Shells, a hidden bot handicap, or a brand name.

---

## Changes (after the kits were built)

1. `def`: `coach`, `bot.card`, `bot.lines` and `layout.ownSounds` added; `primaryLabel` removed. No coach text in the
   preview line.
2. `p.hint` is drawn in v1 and hides the learner stars while it is set.
3. The View root is `w-full` with its own 16 px gutters.
