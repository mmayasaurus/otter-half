# Four in a Row — `table-four-in-a-row`

Kind: feature · Size: S (upper end) · Priority: 1 · Depends on: `table-core-kit`, `table-shell-kit`,
`table-bot-kit`, `table-board-kit`
Route: `/f/table-four-in-a-row` · Folder: `src/features/table-four-in-a-row/` · Domain overview:
`docs/specs/table/_overview.md` (cited as **Overview §n**) · Research: Catalog §2.4, UX §1.3, §2, §6.

This is the **reference module of the table domain**. It is the smallest complete game, it is built together
with the kits, and every other `table-*` game copies its file layout and its `def.ts` wiring. Section 11.2 is
the part other builders copy.

Precedence: where this file and a kit's own spec or `docs/PLATFORM.md` disagree on a call name or a prop, the
kit and the platform win; the rules, shapes, numbers and copy here still hold. Section 11.5 lists every kit
assumption with its fallback, so nothing here blocks on a question.

Originality: this is the traditional line-up-four game under its generic name. We never use the commercial
name, its colour scheme (no red against yellow, no blue grid), or its rack shape. Ours is a driftwood rack
holding patterned sea-glass discs. All rules text and copy below is freshly written.

Sample names used throughout: **Sam** (phone A) and **Robin** (phone B).

---

## 1. Summary and fantasy

A rack the otters lashed together from driftwood stands at the water's edge. You and your partner take turns
dropping sea-glass discs into it; each disc slides down to rest on the pile, and the first to line up four wins.
A match is seven to forty-two taps long, so it fits anywhere: one disc with your coffee, their reply at lunch,
or a whole best-of-three on the sofa.

It works for two because every move is small and visible. Opening the app shows you exactly one new thing, the
disc your partner dropped, and one decision to make in return. When your partner is away, the Tide (the house
opponent) plays a full game with you, fully offline.

---

## 2. Modes and two-player model

Versus, turn-based, perfect information, no randomness, no hidden state.

| Mode (`TableMode`) | Seats | Who can play | v1 | When the partner is away |
|---|---|---|---|---|
| `partner` | Sam vs Robin | both partners, two phones | yes | Async turns: drop, leave, get a "your turn" nudge later. Live behaviours switch on by themselves while both are in the match. |
| `solo` | me vs the Tide | one partner | yes | Fully offline. Three levels. Never posted to the feed. |
| `tabletop` (one phone) | Sam vs Robin on one device | both, same room | later: `TABLE_CAPS.tabletop` is false today and the shell hides the entry; no game code changes when it turns on | Not applicable. |
| `team` (Us vs the Tide) | Sam and Robin share one side, alternating, vs the Tide | both partners, two phones | later | Each visit is "my drop, then the Tide's reply", so nobody waits for the bot; you do wait for your partner's alternate drop, like any async turn. |

Rules common to all modes:

- **No clocks.** A match never times out. Either partner may put it on the Back Shelf.
- **Who drops first.** The first player has an edge, so the default is `first: 'loser-starts'` (4.9).
- **Same match, two tempos.** A partner match does not have a "live mode". While `session.partnerHere` is
  true the commit policy becomes instant-with-undo and each partner sees the other's previewed move; when one
  leaves it falls back to preview-then-Play. Nothing is lost either way.

What each partner sees in a partner match:

| Moment | The mover's phone | The other phone |
|---|---|---|
| Mover is choosing (async) | Ghost disc in the chosen column, **Play** in the thumb zone. | Nothing yet; no notification. |
| Mover commits | Disc drops with a click; status "Robin's drop. You'll get a nudge." A free **Undo** stays until Robin has looked. | One "your turn" notification. On opening: Catch-up replays the drop, then the shell says "Your go". |
| Both in the match (live) | Tap drops at once; a 3-second undo chip. | The disc drops within about a second, no Catch-up overlay. If the mover previews first (Comfort "Always confirm"), a faint disc hovers over their column. |
| Line of four | Winning line glows, result card. | Same, after Catch-up if they were away. |

**When the partner is away** the lobby always offers: practise against the Tide (Ripple, Swell or Surge), read
the rules, look through finished matches, and start a new partner match that waits for them (if it is their
drop first they get one nudge, otherwise you drop and they get one nudge). Waiting copy talks about you, never
about them: "Disc dropped. You'll get a nudge when it's your go."

**Not paired yet** (`usePartner() === null`): solo and one-phone work; partner and team entries are wrapped in
the platform's `PartnerGate` by the shell.

---

## 3. Screens and flows

`TableGameScreen` (shell kit) owns every screen: lobby, new-match sheet, match frame, Catch-up, move log, rules
sheet, result card. This module supplies exactly one visual component, `View`, plus data in `def.ts`. The
subsections say what this game puts into each shell screen and specify `View` in full.

The shell owns the header, seats, turn text, caption strip, Play, Undo and the postcard link. The View renders none of
them.

### 3.1 Lobby (shell `TableLobby`)

- Purpose: every Four in a Row match in one place, and the ways to start one.
- From this module: the catalog blurb ("Drop sea-glass discs into a driftwood rack; four in a line wins."), the
  rules pages, the bot levels, and the head-to-head line the shell derives from results
  ("Played 12 · Sam 6 · Robin 5 · 1 drawn").
- Entry points shown: **New game**, **Practise against the Tide**, **Rules**.
- Empty state: the shell's own, with the New game button.
- Loading and error states are the shell's. This module adds none.

### 3.2 New-match sheet (shell `NewMatchSheet`)

- v1 choices for this game: partner or practice, an optional friendly stake line, and the Head Start switch when the
  shell offers it (4.9). There is one preset, **Classic**, so the preset row and the Our Rules
  row are hidden (`ruleSpecs` is empty in v1).
- Practice (solo) asks only for the level: Ripple / Swell / Surge. Default Ripple the first time, then the
  level used last.
- A deep link with an unknown `preset` (for example `pop-out` before twists ship) opens Classic.

### 3.3 Match screen: the `View`

Layout inside the shell frame, portrait, top to bottom. Numbers are for a 360 px wide phone (328 px content).

```
┌──────────────────────────────────────────────┐
│ ‹  Four in a Row        [Head Start] [stake] ⋯ │  shell header: title, chips, menu
│ 🦦 Sam                          Robin 🦦      │  shell seats (no numbers: this game has no score)
│                                              │
│  ▽    ▽    ▽    ◉    ▽    ▽    ▽             │  aim row: 7 buttons, 48 px tall (ours)
│ ╔══════════════════════════════════════════╗ │
│ ║ ○    ○    ○    ○    ○    ○    ○          ║ │
│ ║ ○    ○    ○    ○    ○    ○    ○          ║ │  rack: 328 × 281 px, 7 × 6 holes,
│ ║ ○    ○    ○    ◎    ○    ○    ○          ║ │  hole pitch 46.9 px (ours + board kit)
│ ║ ○    ○    ◉    ◉    ○    ○    ○          ║ │
│ ║ ○    ◎    ◎    ◉    ○    ○    ○          ║ │
│ ║ ◉    ◎    ◉    ◎    ◉    ○    ○          ║ │
│ ╚═╤══════════════════════════════════════╤═╝ │  driftwood feet, 14 px (ours, decorative)
│   1    2    3    4    5    6    7            │  column numerals, 12 px, muted
│ (caption strip: why, say, coach, postcard)   │  shell
│ Your go          [ Undo ]        [  Play  ]  │  shell turn bar, thumb zone
└──────────────────────────────────────────────┘
```

The View area is full width with no gutters: the root is `w-full px-4`, so `contentWidth` is 328 px at 360. The height
is `--table-view-h` (about 436 px at 360 × 640).

Sizing: `rackWidth = min(contentWidth, floor((availableHeight − 48 − 14 − 20) × cols / rows))`,
`rackHeight = rackWidth × rows / cols`. The aim row and the numeral row are CSS grids of `cols` equal columns
exactly as wide as the rack, so they line up with the holes by construction. No horizontal scroll at 360 px.

Elements the `View` owns:

| Element | Details |
|---|---|
| **Aim row** | One real `<button>` per column, 48 px tall, full column width. Idle: a small down-chevron in `ink-3`. Column full: `aria-disabled` (not `disabled`, so a tap can still explain), chevron replaced by a short bar. My proposed column: the chevron is replaced by my disc at 80 % of hole size, bobbing 3 px. Partner's live aim: their disc as a dashed outline at 45 % opacity. Hidden with `visibility: hidden` (height kept) when `interactive` is false, except while a Catch-up or bot drop is hovering there. |
| **Rack** | Wrapper `div` (`relative`, fixed aspect `cols / rows`) holding, in z-order: (1) the board kit's `<Board>` with our `rackGeometry` (4.1), tokens and marks; (2) the **rack face**: an absolutely positioned, pointer-transparent `<svg viewBox="0 0 {cols×100} {rows×100}">` drawn above the board: one rounded rectangle in the driftwood tone with a mask that punches a circle of radius 40 at every cell centre, plus faint wood-grain strokes. Discs (radius 42) therefore fall *behind* the face and show through the holes. (3) The **win stroke** layer on the face (section 8). |
| **Feet and numerals** | Two short driftwood feet under the rack (decorative, `aria-hidden`). Column numerals 1 to `cols` in `text-ink-3`, 12 px. |
| **Lines** | None of our own. `why(line)` for an illegal tap, `say(line)` for a neutral remark, `def.coach` for learner lines (6.2). The shell shows them in its caption strip and announces them. |

Interactions (all go through `propose`; the View never calls `session.play` itself):

| Gesture | Result |
|---|---|
| Tap an aim button, or any cell of a column (`Board.onCell`) | `propose({ t: 'drop', col })`. Under the `preview` policy the shell sets `proposed`, we draw the ghost (aim-row disc + `ghost` mark on the landing cell) and the shell's **Play** commits. Under `instant` or `instant-undo` the shell commits at once. |
| Tap another column while one is proposed | The proposal moves there. |
| Tap the proposed column again | Call `propose` with the same move. The shell commits it (after its double-tap guard) unless Comfort says always confirm. |
| Press, slide sideways, release ("slide to aim") | While the finger is down on the rack or aim row, the aim disc follows the finger from column to column (snapping, with a soft tick per column); releasing inside the rack proposes that column; sliding more than 24 px above the aim row or below the rack, or `pointercancel`, clears the aim with no proposal. A plain tap is the degenerate case. |
| Tap a full column | No proposal. `why("Column 3 is full, six discs high. Pick another.")`; the top disc of that column pulses once. |
| Tap the rack when it is not my turn | `say("It's Robin's drop.")` with the name from `p.names`, at most once every 2 s. Never a buzz. |
| Tap the rack when the match is over or shelved | Nothing. |

Live aim sharing: the shell sends my previewed move to the partner and clears it on cancel and commit. The partner's
value arrives as the `ghost` prop. The View never calls `session.sendGhost`. The sliding aim before release stays on my
phone. The ghost is decoration: never required for correctness.

Display and playback (every table game does it this way):

- Tokens come straight from `p.view`: one per non-empty cell, `id = "<col>.<row>"`, `side = value − 1`. There is no second
  copy of the cells. While `playing` is set, `view` is the position **before** those events; when `onPlayed` has been
  called the shell passes the position after them.
- `const anim = useBoardAnimator(p.comfort.speed, { until: p.playing })` and
  `usePlayEvents(p.playing, p.onPlayed, run)` from the shell kit. `run(events)` awaits the hover (if the disc is not
  mine), `anim.run([{ t: 'drop', … }])` and, after a win, the `line` step. `usePlayEvents` calls `onPlayed` exactly once.
  `until` holds the animated end position until the new `view` arrives, so a disc never blinks.
- The shell's watchdog moves on after 1500 + 350 ms per event at 1×. Keep one commit's animation under 1.8 s.
- An undo is a new `view` without `playing`: the disc is simply gone (a 150 ms fade if it is cheap).

Marks passed to `<Board>` (all inside the hole, so the face never covers them):

| Mark | When |
|---|---|
| `ghost` (my side) on the landing cell | I have a proposal. |
| `last-to` on the newest disc | Always while the match is active, on `view.last`. |
| `win` on every cell of `view.over.lines` | The match ended with a line. |
| `legal` on each non-full column's landing cell | `hints` is true and it is my turn and nothing is proposed. |
| `threat` on a landing cell | Solo only, `hints` true: the Tide would complete a line there next turn (4.11). |
| `hint` on the landing cell of `p.hint` | Whenever `p.hint` is set (solo: the shell's "What would the Tide do?"). The chevron of that column is also ringed. It is a mark, never a proposal. |

Screen states:

| State | What the View shows |
|---|---|
| Fresh match, my drop | Empty rack, aim row live. |
| Fresh match, their drop | Empty rack, aim row hidden. |
| Catch-up or bot reply (`playing` set, `interactive` false) | The mover's disc hovers in the aim row for 300 ms, then drops. Input ignored. One tap anywhere skips (shell). |
| Offline when committing a partner move | The shell reports it and keeps the proposal, so the disc stays ghosted. Solo is unaffected. |
| Stale commit (the match moved on) | Shell notice; the View simply draws the new `view`. |
| Over | Aim row hidden; win marks and stroke, or the full-rack shimmer. For a match that was called off there is no line to draw. |
| Shelved | Non-interactive; the shell dims the frame and shows its Back Shelf ribbon. |
| Loading, missing, error | Shell screens. The View is mounted only for `active`, `over` and `shelved`. |

### 3.4 Catch-up, move log, result card, rules sheet (shell)

- **Catch-up** plays `session.catchUp.events` through our View (one `drop`, plus `line` or `draw` if that drop
  ended the match). In team mode it is the partner's drop, then the Tide's.
- **Move log** lines come from `describe` (4.8).
- **Result card** gets `feats` (4.12), no `scoreLines` (this game has no score) and no luck report. Rematch defaults to loser-starts.
- **Fair Shake card**: this game has no shuffle and no roll. If the shell shows the card, the only seeded fact
  is the coin flip for the very first match.
- **Rules sheet** shows the five pages of section 6.1 with their demo racks. No honour line (nothing hidden).

### 3.5 Flows

**A. Async partner match.** Sam taps New game, Partner, Start. Core picks the first seat (4.9). Say it is
Sam: Sam taps column 4 (ghost), presses Play; the disc drops; core commits with compare-and-set, writes one
turn doc, and Robin gets one "your turn" notification (core's wording). Hours
later Robin taps it, lands in the match, watches Sam's disc hover and fall (Catch-up), and sees "Your go".
Until Robin opened it, Sam could undo freely; after, Sam's undo is an Oops request.

**B. Both present.** Same match. Sam's tap
drops at once with a 3-second undo chip; Robin's phone plays the drop within about a second.

**C. Solo.** Lobby, Practise against the Tide, pick a level. My taps drop at once; the Tide "thinks" for
450–900 ms (a small wave ripples in its seat), hovers its disc and drops. Undo takes back my last drop and
the Tide's reply, as often as I like. Works with no connection.

**D. One phone (later, when `TABLE_CAPS.tabletop` is true).** New game, One phone. The rack is upright and symmetric, so nothing rotates and there is no
curtain. The aim disc switches sides each turn. Instant commit with undo chip.

**E. Us vs the Tide (later).** See 4.13.

---

## 4. Rules and mechanics

### 4.1 Rack and coordinates

- Classic rack: **7 columns × 6 rows**, line length **4**. Each side has as many discs as needed (21 each).
- `col` runs 0…cols−1 left to right; `row` runs 0…rows−1 with **row 0 at the bottom**.
- Cell id: `cell = col × rows + row`. Classic: column 4 from the left is `col 3`, its bottom cell is 18.
- People see columns as 1…7. Rows are never named in copy.
- `rackGeometry(cols, rows): Geometry` (exported from `rules.ts`, pure data for the board kit): `kind: 'cells'`,
  `width = cols × 100`, `height = rows × 100`; each cell `{ id, x: col × 100 + 50, y: (rows − 1 − row) × 100 + 50,
  r: 42, shape: 'circle', label: "<col+1>-<row+1>" }`; `neighbours` returns the up-to-eight adjacent cells.

### 4.2 Types

```ts
import type { Seat, TableEvent } from '@/kits/table-core-kit';

export interface FourRules {
  shape: 'four' | 'five';        // 'four' = 7×6, line of 4 · 'five' = 9×6, line of 5 (later preset)
  popOut: boolean;               // later twist
}
export const CLASSIC: FourRules = { shape: 'four', popOut: false };

export type FourMove = { t: 'drop'; col: number } | { t: 'pop'; col: number };

export interface FourState {
  cols: 7 | 9; rows: 6; need: 4 | 5; popOut: boolean;
  cells: number[];               // length cols×rows, index = col×rows+row; 0 empty, 1 = seat 0, 2 = seat 1
  turn: Seat;                    // seat to move; unchanged by the move that ends the match
  first: Seat;                   // seat that made (or will make) the first move
  ply: number;                   // moves made so far (drops + pops)
  made: [number, number];        // moves made by each seat
  pops: number;                  // pops so far; always 0 unless popOut
  last: { t: 'drop' | 'pop'; col: number; row: number; seat: Seat } | null;
  over: null
    | { kind: 'win'; winner: Seat; reason: 'line' | 'pop-line' | 'gift'; lines: number[][] }
    | { kind: 'draw'; reason: 'full' | 'stuck' | 'tide' };
}

export type FourEvent = TableEvent & (
  | { t: 'drop'; seat: Seat; col: number; row: number }
  | { t: 'pop';  seat: Seat; col: number; fell: number }          // fell = discs that slid down one cell
  | { t: 'line'; seat: Seat; lines: number[][]; by: 'drop' | 'pop' | 'gift' }
  | { t: 'draw'; reason: 'full' | 'stuck' | 'tide' });
```

The whole state is under 400 bytes of JSON. The engine never mutates its input: `apply` copies `cells` and
`made`. All fields exist from version 1, so shipping the twists later does not change the state shape and
`version` stays `1`.

### 4.3 The engine (`rules.ts`), `TableGame<FourState, FourMove, FourEvent, FourRules>`

| Member | Behaviour |
|---|---|
| `id`, `version` | `'table-four-in-a-row'`, `1`. |
| `setup(rules, seed, ctx)` | Empty rack sized from `rules.shape`; `popOut` from rules; `first = turn = ctx.headStart?.optionId === 'first-move' ? ctx.headStart.forSeat : ctx.firstSeat`; `ply 0`, `made [0,0]`, `pops 0`, `last null`, `over null`. The seed is not used. |
| `toMove(s)` | `s.over ? null : s.turn`. Never `'both'`. |
| `legalMoves(s, seat)` | `[]` if `s.over` or `seat !== s.turn`. Otherwise drops for every column whose top cell is empty, in ascending `col`; then, if `popOut`, pops for every column whose bottom cell holds `seat`'s disc, ascending. |
| `apply(s, m, seat)` | Section 4.4 (drop) and 4.10 (pop). An illegal move throws `new IllegalMoveError(line)` where `line` is the sentence from `explainIllegal` (4.8): a player may read it, so never a code. A column outside the rack: "There is no such column." |
| `outcome(s)` | `null`, or `{ kind: 'win', winner, reason }`, or `{ kind: 'draw', reason }` from `s.over`. |
| `forced(s, seat)` | The single legal move when `legalMoves` has exactly one entry, else `null` (the last open column). The session may auto-play it with a toast if the member's comfort allows. |
| `explainIllegal`, `describe`, `encode`, `decode` | Section 4.8. |
| `scores`, `viewFor`, `reveals` | Not implemented: no score, nothing hidden, nothing revealed. Every move is undoable under the shared undo ladder (Overview §3.4). |

### 4.4 A drop

1. Reject if over, not this seat's turn, `col` outside `0…cols−1`, or the column is full.
2. `row` = number of discs already in the column (the lowest empty cell). Write `seat + 1` there.
3. `ply += 1`, `made[seat] += 1`, `last = { t: 'drop', col, row, seat }`. Emit `{ t: 'drop', seat, col, row }`.
4. **Win check.** For each of the four directions `(dc, dr)` = across `(1, 0)`, up `(0, 1)`, rising `(1, 1)`,
   falling `(1, −1)`: walk both ways from the new disc while cells hold the mover's disc. If the run (including
   the new disc) has **`need` or more** discs, it is a winning line. Each winning run is stored as cell ids in
   ascending order; runs are listed in the direction order above. More than one run can win at once.
5. If any run won: `over = { kind: 'win', winner: seat, reason: 'line', lines }`; emit
   `{ t: 'line', seat, lines, by: 'drop' }`. `turn` stays on the winner.
6. Otherwise, if the rack is now full (`ply === cols × rows` when `popOut` is false):
   `over = { kind: 'draw', reason: 'full' }`; emit `{ t: 'draw', reason: 'full' }`.
7. Otherwise `turn = other seat`.

Notes: a line longer than `need` wins exactly the same (five, six or seven in a line on the classic rack). A
drop can never give the opponent a line, so only the mover is checked.

### 4.5 Outcomes

| Outcome | `reason` | When |
|---|---|---|
| Win | `line` | A drop completed a line of `need` or more. |
| Draw | `full` | All cells filled, no line (classic and five). |
| Win | `pop-line`, `gift` | Pop Out only (4.10). |
| Draw | `stuck`, `tide` | Pop Out only (4.10). |
| Win for the other seat ("called") and agreed draws | set by core | "Call it" and draw offers are core features; `s.over` stays `null`, so the View must read `session.outcome` to know the match has ended and must not expect `lines`. |

There is no score, no margin and no tie-break.

### 4.6 Events and state

Events are enough to redraw a commit. Invariant (unit tested with a small `foldEvent` helper in `rules.test.ts`, not
exported): a `drop` writes `seat + 1` at `col × rows + row`, a `pop` shifts column `col` down one cell and empties its
top cell, `line` and `draw` change nothing; folding `apply(s, m).events` over `s.cells` gives `apply(s, m).state.cells`.

### 4.7 Interaction policy and undo

- `layout = { flipForSeat1: false, multiStep: false, cellPx: 46, minViewPx: 364, ownSounds: true }`. `ownSounds` stops the
  shell's own `place` sound, because the animator already clicks. The button label stays the shell's "Play".
- Resulting defaults from core's `confirmPolicy`: async partner match → `preview` (ghost, then Play); both
  present, solo, one phone → `instant-undo`; comfort `always` → `preview` everywhere; comfort `never` → instant.
  To ask what a tap would do now, call `p.policyFor(move)`; do not work it out again.
- Undo follows the shared ladder with no game-specific exceptions: free until seen, 3-second chip when live,
  Oops request after it is seen. Solo undo removes my last drop and the Tide's reply.
- No timers anywhere.

### 4.8 Text, move codes and why-not lines

`describe(e, names)` (final copy; `N` is `names[e.seat]`, `C` is `col + 1`, `K` is "four" or "five" by `need`):

| Event | Line |
|---|---|
| `drop` | "N drops in column C." |
| `pop` | "N pops the bottom disc out of column C." |
| `line`, `by: 'drop'` | "N lines up K. That's the match." |
| `line`, `by: 'pop'` | "The pop lines up K for N. That's the match." |
| `line`, `by: 'gift'` | "That pop lined up K for N. A generous one." |
| `draw`, `full` | "The rack is full and nobody has K. A draw, and a proper one." |
| `draw`, `stuck` | "No moves left on a full rack. A draw." |
| `draw`, `tide` | "Twenty pops and still no line. The tide takes the rack: a draw." |

`encode` / `decode`: a drop is the column digit (`"3"`), a pop is `p` plus the digit (`"p3"`). `decode` throws
on anything else. Turn docs therefore hold one or two characters per move, and a whole match is a short string
(the test vectors in 11.4 are written this way).

`explainIllegal(s, attempt, seat)` takes a `FourMove`-shaped attempt and returns the first matching line, or
`null` when the move is legal:

| Case | Line |
|---|---|
| Match over | "This one's finished. The rack is resting." |
| Not this seat's turn | "Not your drop yet." |
| Column full | "Column C is full, six discs high. Pick another." |
| Pop while `popOut` is off | "Popping isn't in these rules." |
| Pop, bottom cell empty | "Nothing to pop in column C yet." |
| Pop, bottom disc is the partner's | "You can only pop your own disc from the bottom row." |

### 4.9 Who drops first, and Head Start

- The shell creates matches with `first: 'loser-starts'` (core's default). Expected behaviour from core: the
  loser of the couple's previous finished partner match of this game drops first; for a first match the seat is
  drawn from the match seed; after a draw, the partner who dropped second in the drawn match drops first. Called
  matches count as losses for the partner who called it. Solo: I drop first in my first practice game, then
  loser-starts between me and the Tide. A series passes an explicit seat and the engine obeys it.
- **Head Start** has one option: `{ id: 'first-move', label: 'Always drops first', apply: () => ({}) }`. While
  it is on for a partner, that partner drops first in every match, including after a win or a draw. The engine
  enforces this in `setup` (4.3), so it holds whatever seat core proposes. Header chip: "Head Start: Robin drops
  first". The shell offers it only when `headToHead(...).lopsided` names the trailing partner and never inside
  a series. Results with a Head Start are recorded separately by core.

### 4.10 Twists (later; fully specified so they are a preset-and-view change, not a redesign)

**Five in a Row** (preset `five-wide`, `shape: 'five'`): 9 × 6 rack, line of five or more. Everything in 4.4 applies with
`cols 9`, `need 5`. Holes are about 36 px at 360 px wide; the tap target is still the whole column.

**Pop Out** (preset `pop-out`, `popOut: true`): on your turn you either drop as usual, or **pop**: remove one of *your own* discs
from the bottom row; every disc above it slides down one cell.

1. Reject if the bottom cell of `col` is not the mover's disc.
2. Shift the column down; `fell` = discs that moved. `ply += 1`, `made[seat] += 1`, `pops += 1`,
   `last = { t: 'pop', col, row: 0, seat }`. Emit `pop`.
3. Scan the whole rack for runs of `need` or more for each seat (maximal runs, each listed once).
   - The mover has a run: mover wins, `reason: 'pop-line'`, `lines` = the mover's runs. This holds even if the
     pop also made a run for the other seat (**the mover wins a double**).
   - Only the other seat has a run: the other seat wins, `reason: 'gift'`, event `by: 'gift'`.
4. Draws: after any non-winning move, if `pops ≥ 20` the match is a draw with reason `tide` (our own cap; it
   bounds a match at 82 moves). If the player now to move has no legal move (rack full and none of their discs
   on the bottom row) the match is a draw with reason `stuck`. A full rack alone does not end a Pop Out match:
   the player to move must pop.
5. View: tapping your own bottom-row disc proposes a pop (the disc gets a dashed ring and a small down arrow);
   a row of "Pop column C" buttons under the rack mirrors this for assistive tech. Animation in section 8.

Any combination of the two rule keys is legal for the engine.

### 4.11 The Tide (`bot.ts`)

Search: the bot kit's `alphaBeta` (iterative deepening, time-boxed) with our evaluation and move order. The kit always
takes a win on the board, scores finished games itself (sooner wins first), and makes the slips from `blunderRate` and
`evalNoise`, so there is no tactical guard here: a missed block is one of those slips, and the level card describes them
truthfully from the same numbers.

```ts
export const botSpec: BotSpec<FourState, FourMove> = {
  game,
  strategy: alphaBeta<FourState, FourMove>({ evaluate, order }),
  levels: tuneLevels({ ripple: { … }, swell: { … }, surge: { … } }),   // the table below
};
```

- `winsNow(s, m, seat)` (in `rules.ts`, for the threat marks and the coach): would `seat` playing `m` in `s` (as if it
  were their turn) complete a line?
- `order(s, moves)`: centre first: ascending `|col − (cols − 1) / 2|`, ties to the lower column; drops before pops.
- `evaluate(s, seat)` from `seat`'s point of view, on the kit's scale (100 = one clear unit), only for unfinished
  positions:
  - Over every window of `need` consecutive cells in the four directions (69 windows on the classic
    rack, 68 on 9 × 6; precomputed once per rack shape): a window holding `k` of my discs and none of theirs
    adds `W[k]`; `k` of theirs and none of mine subtracts `W[k]`; mixed windows count nothing.
    `W = [0, 3, 18, 120]` for need 4 and `[0, 3, 12, 48, 270]` for need 5.
  - Plus 9 for each of my discs in the centre column and minus 9 for each of theirs.
  - It is antisymmetric: `evaluate(s, 0) === −evaluate(s, 1)`.

Levels (`LevelTuning`; starting values):

| Level | depth | timeBoxMs | blunderRate | evalNoise | thinkMs | Character |
|---|---|---|---|---|---|---|
| Ripple | 2 | 150 | 0.25 | 36 | [450, 900] | Takes a win, slips about one move in four, drifts to the middle. |
| Swell | 5 | 400 | 0.06 | 12 | [450, 900] | Blocks nearly always, sets simple traps. |
| Surge | 8 | 1200 | 0 | 0 | [500, 900] | No deliberate slips. Reaches depth 8 in most positions inside the box and plays the deepest finished pass otherwise. |

Measured with a plain array engine: depth 8 visits 12,000–220,000 positions per move, so it fits the time box
on a mid-range phone in a worker. Surge is strong, not perfect, and we never call it unbeatable. The Tide uses
the same `legalMoves` as the players, sees the same rack, and never taunts: its log lines are plain `describe`
lines with the name "The Tide".

Coach threats (solo only, `hints` true): after the Tide's reply, for each legal drop `m` where
`winsNow(view, m, tideSeat)`, mark its landing cell `threat` and show the coach line "The Tide is one disc from
a line. Column C stops it." The marks need `p.session.mode === 'solo'`; `def.coach` does not know the mode, so the View says
the line itself with `p.say`, once per position. Never shown in partner matches: a partner's threat is theirs to spot.

### 4.12 Feats (`def.feats(final, turns)`)

Returned in this order; the first with `feed: true` is the one core may append to the match's feed line. Feats
are never separate posts. A called-off match has no feats.

| id | Condition | Line | seat | feed |
|---|---|---|---|---|
| `last-disc` | Win with `ply === cols × rows` (the final disc made the line) | "Won on the very last disc" | winner | true |
| `full-rack` | Draw with reason `full` | "Full rack: all 42 spots and no line" (54 on the long rack) | none | true |
| `quick-win` | Win by `line` or `pop-line` with `made[winner] ≤ 7` | "Swift four: done in N drops" (N = `made[winner]`; "Swift five" on the long rack) | winner | true |
| `two-lines` | Win whose `lines` has two or more runs | "Two lines with one disc" | winner | false |

### 4.13 Us vs the Tide (later)

- Seats: the couple is seat 0, the Tide seat 1. First team match: the couple drops first; afterwards
  loser-starts. If the Tide starts, its opening drop is computed and committed on the creator's phone.
- The partners alternate strictly: the creator makes the team's first drop; from then on the partner who did
  not make the team's previous drop makes the next. Core's session exposes this as `myTurn`.
- A visit is: Catch-up (my partner's drop and the Tide's reply), my drop, the Tide's reply computed on my phone
  by the same worker and committed with my move. Then my partner gets the "your turn" nudge.
- Level is chosen at creation and shown as a chip. `quick-win` counts the team's drops. No Head Start.

### 4.14 Numbers in one place

| Thing | Value |
|---|---|
| Classic rack | 7 × 6, line of 4, 42 cells, 69 windows |
| Shortest match | 7 moves (4 by the winner) |
| Longest classic match | 42 moves |
| Long rack (later) | 9 × 6, line of 5, 54 cells, 68 windows |
| Pop Out cap (later) | draw at 20 pops; at most 82 moves |
| Bot depth | 2 / 5 / 8 |
| Catalog | family `board`, flavour `skill`, 3–8 minutes, async fit A, weight 1, `minCommitsEach` 4 (see 7.1) |

---

## 5. Data model

This module **writes no documents of its own**. Everything is stored by `table-core-kit` in collections
namespaced to this module, with the shapes in Overview §3.6. Listed here so the builder knows what to expect
in the data and what the engine state looks like inside it.

| Collection / channel | Owner (writer) | Shape | Private | Write mode |
|---|---|---|---|---|
| Match kit match doc for `table-four-in-a-row` | core | `TableMatchPayload` with `game: FourState` stored plain (no `viewFor`, so not sealed), `rules: FourRules`, `presetId: 'classic'` | no | **compare-and-set** on every commit, undo, take-back grant, draw agreement and shelve |
| `table-four-in-a-row.turns/{matchId}.{nnnn}` | core | `TurnDoc` with `move` = the code from 4.8 (`"3"`, `"p3"`) | no | plain create; reactions are merge writes |
| `table-four-in-a-row.solo/{memberId}.main` | core | `SoloDoc` with `game: FourState`, `moves: string[]`, `botLevel` | **yes**, private to its author, cached offline | plain set |
| `table-core-kit.results/{matchId}` | core | `ResultRecord`; `feats` are the ids from 4.12 | no | written once by the result pipeline |
| `table-core-kit.rules/table-four-in-a-row` | core | Our Rules; unused in v1 (no rule specs) | no | merge |
| core's match channel (ephemeral) | the shell, through core | `FourMove \| null` (my previewed move) | n/a | best-effort channel message, never stored |

Example of the engine state after the moves `3 4 3`:

```json
{ "cols": 7, "rows": 6, "need": 4, "popOut": false,
  "cells": [0,0,0,0,0,0, 0,0,0,0,0,0, 0,0,0,0,0,0, 1,1,0,0,0,0, 2,0,0,0,0,0, 0,0,0,0,0,0, 0,0,0,0,0,0],
  "turn": 1, "first": 0, "ply": 3, "made": [2, 1], "pops": 0,
  "last": { "t": "drop", "col": 3, "row": 1, "seat": 0 }, "over": null }
```

Not stored anywhere: the aim position, the proposal, the bot worker's search state.
Device preferences (sound, haptics, reduced motion) and comfort settings are read through the platform and
core; this module adds no settings documents.

---

## 6. Content needed

All in `content.ts` as plain data (no JSX). Small: about 60 strings. Tone: a cozy game night, second person,
gender-neutral, never gloating, the Tide never taunts (Overview §8). Everything below is final copy unless
marked "builder writes".

### 6.1 Rules pages (`PAGES`: `{ title, body, demo }[]`, five in v1)

| # | Title | Body | Demo id (component in `View.tsx`) |
|---|---|---|---|
| 1 | The rack | "A driftwood rack, seven columns wide and six high. Take turns: tap a column and your sea-glass disc slides down to the lowest empty spot. A full column is closed." | `drop`: discs fall into columns 4, 4, 3, 5 in turn, then the rack clears and it loops |
| 2 | Four in a line | "Line up four of your discs and the match is yours. Across, straight up, or on either slant all count. So do five or more." | `lines`: cycles an across line, an upright line and both slants, each glowing for a moment |
| 3 | A full rack | "If all 42 spots fill and nobody has four, it's a draw. It doesn't happen often, so enjoy it when it does." | `full`: the drawn rack from test vector V6, static |
| 4 | Who drops first | "Dropping first is a small edge, so whoever lost last time drops first. Your very first match is decided by a flip of a shell, and after a draw you swap." | `first`: both otters with a sample disc each; an arrow points at the one who drops first |
| 5 | The Tide | "Fancy a game on your own? The Tide plays at three strengths. Ripple is gentle and misses things, on purpose. Swell pays attention. Surge thinks eight moves ahead. It follows the same rules and sees the same rack as you." | none |

Later, one more page (keeps the sheet at six): **Twists** — "Pop Out: instead of dropping, you may pull one of
your own discs out of the bottom row; everything above slides down. If that lines up four for both of you, the
one who popped wins. Twenty pops with no line is a draw. Five in a Row: nine columns, and it takes five in a line."

Demo racks use `MiniRack({ script, loop })`: a 200 px non-interactive `<Board>` that replays a move string with
the same animator, pauses 1.2 s, and loops; with reduced motion it shows the final position only.

### 6.2 Coach lines (`COACH`)

Turn, waiting and offline lines are the shell's ("Your go"); this module has none.

`def.coach(view, me)` returns one line or null. The shell asks once per position while I hesitate and `hints` is on, and
shows its own general line on null. Return the first line whose situation fits: 1 at `ply < 2`; 3 at `ply < 4` with the
middle column open; 2 when I have three discs on one slant with the fourth cell empty; 6 when I have three of any line
whose empty cell is not yet reachable; 8 when a column has one spot left; otherwise null. 4 and 5 rotate by `ply % 8`
(3 and 7) when nothing else fits. `coach` is pure: no memory of what was shown.

1. "Discs always slide to the lowest empty spot in a column."
2. "Slants count too. Keep an eye on the diagonals."
3. "The middle column touches the most lines."
4. "Slide your finger along the rack to aim before you let go."
5. "Changed your mind? Look for Undo in the bar below."
6. "A disc can set up the spot above it, for either of you."
7. "The Tide is one disc from a line. Column C stops it." (solo only, said by the View, 4.11)
8. "Column C has room for one more disc."

### 6.3 Presets, Head Start, catalog text

- Preset `classic`: title "Classic", blurb "Seven by six, four in a line. Whoever lost last drops first."
- Later presets: `pop-out`, title "Pop Out", blurb "Drop a disc, or pull one of yours from the bottom row.";
  `five-wide`, title "Five in a Row", blurb "Nine columns wide, and it takes five in a line."
  Ids and titles are the ones the catalog already has.
- Head Start label: "Always drops first".
- Catalog (authored in core; this is the text it should carry): title "Four in a Row"; blurb "Drop sea-glass
  discs into a driftwood rack; four in a line wins." The def's `presets` list only what has shipped (`classic` in v1).
- `feature.ts`: title "Four in a Row", tagline "Drop sea-glass discs. Four in a line wins.", icon "🪵",
  keywords `['four', 'line', 'discs', 'rack', 'board']`.

### 6.4 Lines other owners compose (for reference; core and the shell write them from our data)

- Notification: core's "your turn" wording.
- Feed, partner match: "won Four in a Row against Robin" / "drew a full rack with Robin", plus one feat line.
- Result card headline is the shell's ("This one goes to Sam. Well played, both.").

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

This module calls **no platform service directly**. `feats` is its only input to core's
result pipeline (Overview §5.2), which pays out once per match with idempotency keys.

### 7.1 Rewards (weight 1)

| Event | Shells (each partner) | Pearls (couple) | Bond XP |
|---|---|---|---|
| Partner match finished, any result, each seat at or past the commit floor | 4 | none | 5 |
| First finished partner match of this game (Table Passport stamp) | 10 | 1 | 20 |
| Solo practice game finished | 1, at most 5 a day across the table | none | none |
| Us vs the Tide won (later) | 4 | 1, first team win of the day | 8 |

The winner earns nothing extra. A match called off below the floor earns nothing.

Catalog note for core: the seed value `minCommitsEach: 4` means the fastest natural win (4 drops against 3)
pays no Shells, because the loser made only 3 commits. That is acceptable as an anti-farming floor, but a floor
of **3** pays every match that ends on the rack and still blocks instant call-offs; we recommend 3. The module
behaves the same either way, and the result card never mentions an unpaid match.

### 7.2 Notifications

- One "your turn" per seat flip, sent and cleared by core. In this game every commit flips the seat, so it is
  one per drop, bundled by the platform when several matches are waiting.
- Take-back, draw, rematch and Head Start requests are inbox items from core. Nothing is sent for aiming,
  reactions, or a quiet match.

### 7.3 Activity feed

- One line when a partner match finishes, with the first `feed: true` feat if any (4.12).
- Never for solo practice, called-off matches, shelving, or individual drops.
- Later: a team win at Surge.

### 7.4 Stats (kept by core from result records)

Core stores result records and counts under the feature `table-core-kit`; this module records nothing itself. From the
records: played, wins per member, draws, record by who dropped first (useful here: it shows the first-move edge), Head
Start matches counted separately, team wins (later), solo record per level kept apart from head-to-head. Feat
ids are stored on the result record. No streaks, no ratings.

---

## 8. Juice and delight

All sound and haptics go through `@/core/fx`, so device preferences apply. Durations are multiplied by the
member's speed setting (0.5× / 1× / 2×); "off" and reduced motion use the cross-fade variants.

| Moment | Motion | Sound | Haptic |
|---|---|---|---|
| Aim disc changes column | Slides 46 px in 90 ms with a 2° tilt | `sfx.play('tick', { volume: 0.3 })` | none |
| Ghost shown | Aim disc bobs 3 px on a 1.6 s loop; landing cell shows a 45 % disc | none | `haptics.tap()` |
| Drop | Disc enters from the aim row and falls behind the rack face: `90 + 55 × cellsFallen` ms (cap 420), ease-in; lands with a bounce of 12 % of a hole (90 ms up, 60 ms settle). Kit animation `{ t: 'drop', token, to }`. | `sfx.play('place', { pitch: 1 + row × 0.04 })` on landing: higher piles click higher | `haptics.light()` for my own drop only |
| Partner's or the Tide's drop (Catch-up, live, bot) | Their disc hovers in the aim row for 300 ms with a small wiggle, then drops as above | same click | none |
| Full column tapped | Top disc of the column pulses once (kit `pulse`) | none (never `error`) | none |
| Undo | The disc lifts one cell and fades, 150 ms | `sfx.play('whoosh', { volume: 0.4 })` | none |
| Line of four | 250 ms after landing: the winning discs brighten one by one, 80 ms apart, along the line (kit `{ t: 'line', cells, side }` plus `win` marks); a rounded stroke in the winner's colour is drawn across the rack face through the hole centres over 300 ms and stays; discs breathe at 1.5 s | `sfx.play('win')` for the winner, a soft `sfx.play('pop', { pitch: 0.8 })` for the other side | `haptics.success()` for the winner only |
| Full-rack draw | A shimmer sweeps the rack left to right, 600 ms | `sfx.play('match')` | `haptics.medium()` |
| Result | `onPlayed()` is called 700 ms after the line starts so the result card never covers the moment; `celebrate('shells')` is the shell's call | shell | shell |
| Pop (later) | The popped disc slides out through the rack's foot (120 ms) and fades; the column settles one cell (160 ms) with one bounce | `sfx.play('pop')` then the click | `haptics.light()` |

Reduced motion or speed "off": a drop is a 150 ms fade-in at the landing cell plus the `last-to` ring; the win
line appears at once with no breathing; no shimmer, no bob.

Look:

- **Discs**: frosted sea-glass from the board kit's `Disc`, in the member's piece style. Each side is a colour
  **and** a pattern (for example concentric ripple rings against pebble dots). The Tide's disc carries a wave.
  Never a red and yellow pair.
- **Rack**: warm weathered wood from semantic tokens (`surface-2` face, `line` edges, grain strokes at low
  opacity), rounded corners, two stubby feet; the holes show the darker "water" behind. Works in Night Cove.
- **Otter cameos**: the shell's turn bar shows both otters. We ask for no new otter art; the winner's otter mood
  on the result card is the shell's.

---

## 9. Accessibility and settings

- **Colour is never the only signal.** Sides differ by pattern; the newest disc has a ring; winning discs get
  the kit's `win` mark (a shape, not only a glow) and the stroke; full columns show a bar and an `aria-disabled` button.
- **Real controls.** Seven real buttons in the aim row. Labels: "Column 4, 2 of 6 filled", "Column 4, full"
  (`aria-disabled`), `aria-pressed` on the proposed column. Enter or Space on a button proposes; the shell's Play
  button commits. Everything can be played without the slide gesture and without tapping the rack itself.
- **Rack description.** `<Board describeCell>` returns "Column 4, row 2: Sam's disc" or "…: empty". The rack
  wrapper has `aria-label="Rack, 7 columns by 6 rows, 9 discs"`.
- **Spoken moves.** Every committed event's `describe` line goes to the shell's move log (a polite live
  region). Captions are the shell's and never steal focus.
- **Targets.** Aim buttons are 46.9 × 48 px at 360 px wide; the whole column is also a target. Shell buttons are
  at least 44 px.
- **Text scaling.** At 200 % text the rack shrinks through the sizing formula in 3.3; nothing overlaps.
- **Motion, speed, sound, haptics.** As in section 8, each independent.
- **Settings.** No game-specific settings. The shell's comfort sheet applies: confirm policy, speed, learner
  hints, piece style, board theme, left-handed (moves the shell's Play button). In v1 the Our Rules sheet has
  nothing to show for this game.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs table-four-in-a-row` is clean: no type errors in the module's files and every test
   in 11.4 passes, including the 500-game fuzz run.
2. Golden vectors V1–V4 end with a win for the right seat and exactly the listed line cells, one for each
   direction (across, upright, rising slant, falling slant).
3. A seventh drop into one column throws `IllegalMoveError` carrying the "Column C is full" sentence, `legalMoves` omits that column, the
   aim button is `aria-disabled`, and tapping the column shows the why-not line instead of a buzz.
4. V6 fills all 42 cells with no line and ends as a draw with reason `full`; the result card says draw and the
   `full-rack` feat is attached.
5. The first match between two partners picks the first seat from the seed; a rematch gives the first drop to
   the previous loser; after a draw the other partner drops first.
6. Async default: a tap shows a ghost disc (aim row and landing cell) and nothing is committed until **Play**;
   tapping another column moves the ghost.
7. With both partners in the match, a tap commits at once, a 3-second undo chip appears, and the other phone
   shows the drop within about a second without a Catch-up overlay.
8. **Two-phone scenario.** Sam starts a partner match while Robin's app is closed. The first mover drops; the
   other phone receives exactly one "your turn" notification whose link opens the match on Catch-up, which
   replays that one drop; after it the bar reads "Your go". They play V8 (`0 1 0 1 0 1 6 1`): both phones
   show the same rack after every move, the upright line in column 2 glows on both, both see the same result
   card, each partner is granted the same Shells exactly once, one result record exists, and the head-to-head
   shows one win for the second mover.
9. Free undo: Sam drops, undoes before Robin has opened the match, drops elsewhere; Robin's Catch-up shows only
   the final drop. Once Robin has opened it, Sam's undo is an Oops request.
10. Solo practice (with the shell's hint, drawn as the `hint` mark) works in airplane mode at all three levels: the Tide replies within 2.5 s at Surge on a
    mid-range phone, never plays an illegal move, takes an immediate win, and at Surge always blocks a single
    immediate threat. Finishing a practice game grants 1 Shell (within the daily cap) and posts nothing.
11. The winning line is marked on the rack (marks and stroke) for both partners, survives a reload, and is
    correct for lines longer than four (V5 marks all seven cells) and for two lines at once (V7).
12. A match that is called off or shelved leaves the rack non-interactive, draws no win line, and does not crash
    the View (`session.outcome` set while `view.over` is null).
13. Later, one-phone mode (when `TABLE_CAPS.tabletop` is true): the aim disc alternates sides, commits are
    instant with an undo chip, nothing is posted until the match ends, and the result is recorded once.
14. The rules sheet shows five pages with working demo racks; reduced motion shows static demos.
15. With reduced motion on, drops and the win line appear without flight or bounce; with sound and haptics off
    nothing plays or vibrates.
16. The aim row is fully operable by keyboard and screen reader: seven labelled buttons, Enter proposes, Play
    commits, each committed move is announced once.
17. At 360 px width, in both themes, there is no horizontal scroll, the rack and aim row line up to the pixel,
    and the Play button sits in the thumb zone. Checked on screenshots from `scripts/play.mjs`.
18. No disc pairing is red against yellow, the rack is not a blue grid, and the commercial name appears nowhere
    in code, copy or comments.
19. The module writes no documents itself, calls no platform service directly, imports only `@/core/*`, the four
    declared kits and its own files, and makes no network request other than `/api`.
20. `README.md` lists what is built, any deviation from this spec, and the "later" list from 11.7.

---

## 11. Build notes

### 11.1 Size

About 650 lines of module code plus about 250 lines of tests and 70 of `e2e.play.mjs`. One engineer, one
focused session, assuming the four kits exist.

### 11.2 Standard file layout — the reference every table game copies

```
src/features/table-four-in-a-row/
  feature.ts       manifest (PLATFORM §5): id, title, tagline, icon, load: () => import('./App')          ~12
  App.tsx          default export: <TableGameScreen def={def} />. Nothing else.                           ~6
  def.ts           TableGameDef: game, ruleSpecs, presets, headStarts, rulesPages, View, bot,
                   coach, feats, layout. The only file that knows about every other file.           ~70
  rules.ts         the pure engine (TableGame) + rackGeometry + winsNow + line helpers.   
                   No React, no platform imports except types from table-core-kit.                      ~190
  rules.test.ts    golden vectors, illegal moves, draw, invariants, fuzzSelfPlay                         ~190
  View.tsx         the rack: aim row, <Board>, rack face, playback, MiniRack demos                       ~220
  bot.ts           evaluate, order, level table → export botSpec                                         ~70
  bot.test.ts      takes wins, blocks threats, antisymmetry, legality                                    ~60
  bot.worker.ts    two lines: import { botSpec } from './bot'; serveBot(botSpec);                         ~3
  content.ts       every string and the rules pages as data (no JSX)                                    ~110
  e2e.play.mjs     two-phone scenario for scripts/play.mjs                                               ~70
  README.md        what is built, deviations, known gaps, later list
```

Rules for the layout, the same in every table game:

- `rules.ts` is the only place a rule lives. The View, the bot and the tests all call it; nothing re-implements
  win detection or legality.
- `View.tsx` receives a view and events and draws them. It never writes documents, never calls
  `session.play` directly (it calls `propose`), and never decides whose turn it is.
- `def.ts` is the single wiring point; `App.tsx` and `feature.ts` stay trivial so that the registry loads
  nothing heavy at app start.
- `content.ts` holds all user-facing text, so copy review is one file.

`feature.ts`:

```ts
import { defineFeature } from '@/core/registry';
export default defineFeature({
  id: 'table-four-in-a-row',
  title: 'Four in a Row',
  tagline: 'Drop sea-glass discs. Four in a line wins.',
  icon: '🪵',
  load: () => import('./App'),
  keywords: ['four', 'line', 'discs', 'rack', 'board'],
  order: 20,
  needsPartner: false,            // solo practice works unpaired
});
```

`App.tsx`:

```tsx
import { TableGameScreen } from '@/kits/table-shell-kit';
import { def } from './def';
export default function FourInARow() { return <TableGameScreen def={def} />; }
```

`def.ts` (complete wiring; this is the file to copy):

```ts
import type { TableGameDef } from '@/kits/table-shell-kit';
import { BOT_LEVELS, connectBot, levelCard, TIDE_LINES } from '@/kits/table-bot-kit';
import { featsOf, game, type FourState, type FourMove, type FourEvent, type FourRules, CLASSIC } from './rules';
import { View, demos } from './View';
import { botSpec } from './bot';
import { coachLine, PAGES, PRESETS, HEAD_START_LABEL } from './content';

export const def: TableGameDef<FourState, FourMove, FourEvent, FourRules> = {
  game,
  ruleSpecs: [],                                              // v1: nothing to argue about in Classic
  presets: [{ id: 'classic', kind: 'classic', rules: CLASSIC, ...PRESETS.classic }],
  headStarts: [{ id: 'first-move', label: HEAD_START_LABEL, apply: () => ({}) }],
  rulesPages: PAGES.map((p) => ({ title: p.title, body: p.body, demo: p.demo ? demos[p.demo] : undefined })),
  View,
  bot: {
    connect: () => connectBot(
      () => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
    levels: [...BOT_LEVELS],
    card: (level) => levelCard(botSpec, level),
    lines: TIDE_LINES,
  },
  coach: coachLine,                                           // 6.2; pure
  feats: (final) => featsOf(final),                           // 4.12; pure, lives in rules.ts, text from FEATS
  layout: { flipForSeat1: false, multiStep: false, cellPx: 46, minViewPx: 364, ownSounds: true },
};
```

`bot.worker.ts`:

```ts
import { serveBot } from '@/kits/table-bot-kit';
import { botSpec } from './bot';
serveBot(botSpec);
```

`bot.ts` exports `botSpec: BotSpec<FourState, FourMove> = { game, strategy, levels }` with `strategy` and the
level table from 4.11. It imports no React, so it loads in the worker and in node tests. `connectBot` falls back
to a time-sliced search on the main thread if the worker cannot start.

What the shell does with the def, in order: reads the route (`?m`, `?new`, `?mode`, `?preset`, …); shows the
lobby or the new-match sheet; creates the match through core with `game`, the preset's rules and
`first: 'loser-starts'`; opens the partner or the solo session;
mounts `View` inside its frame with `ViewProps`; runs Catch-up through the same `View` by setting `playing`;
turns `propose` into a ghost-plus-Play or an instant commit through `confirmPolicy`; and, when `outcome` is
set, shows the result card with `feats` while core's pipeline records and rewards.

`View.tsx` skeleton (the shape, not the full code):

```tsx
export function View(p: ViewProps<FourState, FourMove, FourEvent>) {
  const { view } = p;
  const geometry = useMemo(() => rackGeometry(view.cols, view.rows), [view.cols, view.rows]);
  const anim = useBoardAnimator(p.comfort.speed, { until: p.playing });
  usePlayEvents(p.playing, p.onPlayed, async (events) => {
    // for each event: hover in the aim row if it is not mine, then await anim.run([...])
  });
  // local state: aimedCol only (pointer down / move / up); releasing calls p.propose({ t: 'drop', col })
  const tokens = toTokens(view);                             // straight from the view; id "<col>.<row>", side
  const marks  = marksFor(p);                                // 3.3, including p.hint and p.ghost
  return (
    <div className="flex w-full flex-col items-center px-4">
      <AimRow … />                                           {/* 7 buttons */}
      <div className="relative" style={{ aspectRatio: `${view.cols} / ${view.rows}` }} data-testid="rack">
        <Board geometry={geometry} tokens={tokens} marks={marks} onCell={(id) => tapColumn(colOf(id))}
               describeCell={describe} renderToken={discWithTestId} />
        {anim.layer}
        <RackFace cols={view.cols} rows={view.rows} lines={view.over?.kind === 'win' ? view.over.lines : null} />
      </div>
      <Numerals … />
    </div>
  );
}
```

Discs carry `data-disc="<col>.<row>"` and `data-side="0|1"` (through `renderToken`) for the e2e script.

### 11.3 `e2e.play.mjs` outline

1. A opens New game → Partner → Start. `shot('new-match')`.
2. Find the mover: the page whose turn bar says "Your go". Call them M, the other O.
3. M taps the "Column 1" aim button; expect one ghost and no `[data-disc]`; `shot('ghost')`; M presses Play;
   expect `[data-disc="0.0"]` on both pages and "Your go" on O.
4. Play the rest of V8 alternately (`1 0 1 0 1 6 1`), asserting the disc count on both pages after each move.
5. Expect the win marks on four discs of column 2 on both pages and the result card on both; `shot('win-line')`.
6. Rematch from O; expect "Your go" on M's phone (M lost). `shot('rematch')`.
7. On A: back to the lobby → Practise against the Tide → Ripple → drop column 4; expect two discs within 3 s.
   `shot('solo')`.

Selectors use roles and the labels in section 9; adjust the shell-owned labels to what the shell kit ships.

### 11.4 Pure-logic units and their tests

Move strings use the codes from 4.8, first mover is seat 0 unless stated, cells are ids from 4.1. All vectors
below were checked against a reference implementation of section 4.

| # | Rules | Moves | Expected |
|---|---|---|---|
| V1 upright | classic | `3434343` | seat 0 wins at ply 7, `made [4,3]`, lines `[[18,19,20,21]]` |
| V2 across | classic | `0011223` | seat 0 wins at ply 7, lines `[[0,6,12,18]]` |
| V3 rising slant | classic | `01122323363` | seat 0 wins at ply 11, lines `[[0,7,14,21]]` |
| V4 falling slant | classic | `65544343303` | seat 0 wins at ply 11, lines `[[21,26,31,36]]` |
| V5 longer than four | classic | `0011224455663` | seat 0 wins at ply 13, lines `[[0,6,12,18,24,30,36]]` |
| V6 full-rack draw | classic | `232361421345350156264516616522050440304103` | ply 42, `made [21,21]`, draw `full`, no line anywhere |
| V7 two lines | classic | `3465503444303` | seat 0 wins at ply 13, lines `[[18,19,20,21],[21,26,31,36]]`; feat `two-lines` |
| V8 second player wins | classic | `01010161` | seat 1 wins at ply 8, `made [4,4]`, lines `[[6,7,8,9]]` |
| V9 last disc | classic | `562124655115512116433225633663230404440000` | seat 1 wins at ply 42, lines `[[5,10,15,20]]`; feat `last-disc`, not `full-rack` |
| V10 full column | classic | `333333` then `3` | first six legal with no result; the seventh throws the "is full" sentence; `legalMoves` has six drops without column 3 |
| V11 five needs five | `five-wide` | `0011223` | no result after ply 7 (four is not enough); adding `3`, `4` → seat 0 wins at ply 9, lines `[[0,6,12,18,24]]` |
| V12 pop, both line up | pop out | `3 0 0 1 1 2 2 3 3 6 p3` | seat 0 (the popper) wins, reason `pop-line`, lines `[[1,7,13,19]]` |
| V13 pop gift | pop out | `3 0 5 1 5 2 6 3 p3` | seat 1 wins, reason `gift`, lines `[[0,6,12,18]]` |
| V14 pop not yours | pop out | `3` then `p3` by seat 1; `3 4` then `p0` | both throw "You can only pop your own disc from the bottom row." |
| V15 pop when off | classic | `3 4 p3` | throws "Popping isn't in these rules." |

Further unit tests:

- `setup`: sizes for both shapes; `first` and `turn` follow `ctx.firstSeat`; Head Start `first-move` overrides it.
- Turn order: `apply` with the wrong seat and any move after `over` throw their sentence from 4.8;
  `legalMoves` is empty for the seat not to move and after the end; `toMove` is `null` exactly when `over`.
- `forced` returns the only legal drop when one column is open, else `null`.
- Purity: `apply` on a deep-frozen state does not throw and returns new `cells` and `made` arrays.
- The event invariant from 4.6 over 200 random positions.
- `encode` / `decode` round-trip for every legal move; `decode('x')` throws.
- `describe` for each event kind and both `need` values; `explainIllegal` for each row of its table and `null`
  for a legal move.
- `featsOf`: V9 → `last-disc`; V6 → `full-rack`; V1 → `quick-win` with N = 4; V7 → `quick-win` and `two-lines`;
  a win with 8 own drops → no `quick-win`.
- `rackGeometry(7, 6)`: 42 cells, cell 18 at `(350, 550)`, cell 23 at `(350, 50)`.
- **Fuzz**: `fuzzSelfPlay(game, { games: 500, rules: CLASSIC, seed: 'four-fuzz', maxCommits: 42, invariant })`
  finishes all 500. The invariant checks after every move: no disc sits above an empty cell; the number of
  discs equals `ply`; the first seat has the same number of discs as the second or one more; `over` is a win if
  and only if a full scan finds a run of `need`, and then every listed cell belongs to the winner. When the
  twists ship: the same run for `five-wide` (`maxCommits: 54`) and Pop Out (`maxCommits: 82`, dropping the two
  disc-count checks).
- `bot.test.ts` (the kit's `decide(botSpec, view, seat, level, seed)` is synchronous, so no worker is needed): takes the winning drop in V1 after six
  moves (`343434` → column 4); at Surge blocks the open three in `34343` (seat 1 must play column 4); never
  returns an illegal move over 200 random positions per level; `evaluate(s, 0) === −evaluate(s, 1)` over 200
  random positions; `order` on an empty rack is `3, 2, 4, 1, 5, 0, 6`.

### 11.5 Kit assumptions and fallbacks

| # | Assumption | If it does not hold |
|---|---|---|
| A1 | Kit exports match Overview §4 (`TableGame`, `ViewProps`, `TableGameDef`, `alphaBeta`, `connectBot`, `serveBot`, `Board`, `useBoardAnimator`, `Disc`, `fuzzSelfPlay`). | Follow the kit's README names; shapes and behaviour here still hold. Report differences in the module README. |
| A2 | `<Board>` accepts a hand-built `Geometry` with `shape: 'circle'` cells. | Use `squareGrid(rows, cols)` with an adapter `cell(col, row) = at(g, rows − 1 − row, col)`; the rack face still supplies the round holes. |
| A3 | The `<Board>` element fills its wrapper and maps the geometry's viewBox edge to edge, so the aim row, the rack face and the holes align. | Read the padding the kit exports (or measure the first and last cell with `getBoundingClientRect` once on mount) and inset the aim row and face by it. |
| A4 | The animator supports `{ t: 'drop', token, to }` entering from above the top edge with a landing bounce, and `anim.layer` renders the moving piece. | Animate the drop in the View with `motion` on our own disc element placed in the wrapper under the face; keep the kit for static tokens. |
| A5 | During playback `view` is the position before the events (true in the shell's types). | Nothing to do. |
| A6 | `propose` implements the confirm policy, shows Play and shares the ghost (true in the shell's code). | Nothing to do. |
| A7 | Core implements `first: 'loser-starts'` as described in 4.9 and records the first seat from the initial state (`game.toMove(setup(...))`), so a Head Start is reflected in "record by who dropped first". | The engine still enforces Head Start. If core records `ctx.firstSeat` instead, that one stat is off for Head Start matches only; note it in the README. |
| A8 | The shell ignores a `preset` id that is not in `def.presets` and opens Classic. The catalog already lists `pop-out` and `five-wide`. | No game change; mention in the README. |
| A9 | The Match kit allows core's payload and compare-and-set commits (Overview §5.5). | Core's fallback to plain synced documents is invisible to this module. |
| A10 | One-phone and solo sessions report as "live" to `confirmPolicy`. | The View needs no change; the member just sees preview-then-Play there too. |

If a kit piece this module needs is still missing at the end of the session, follow PLATFORM §3 rule 10: build
and test `rules.ts`, `bot.ts` and `content.ts` first (they need only core types), never stub files in a kit's
folder, and report exactly what could not be verified.

### 11.6 Risks

- **Reference-module pressure.** Kit gaps surface here first. Keep workarounds inside this folder and write
  them down; other games will copy whatever this module does.
- **Animation and data out of step** (a disc drawn twice, or popping in before it falls). Tokens from `view` plus
  `until: p.playing` prevent this; do not add a second copy of the cells. Test Catch-up, live arrival and undo by hand on two phones.
- **Surge on slow phones.** Depth 8 may not finish in 1200 ms; iterative deepening returns the deepest finished
  pass. Do not raise the time box above 1500 ms; lower the depth instead.
- **Alignment of aim row, face and holes** at fractional pixel widths. Use one CSS width for all three and let
  the grid divide it; check screenshots at 360, 390 and 430 px.
- **Reward floor** (7.1): confirm with core which floor shipped before writing the e2e reward assertion; V8 has
  four commits each and passes either way.

### 11.7 v1 and later

**v1 (must have):** classic 7 × 6 rules; partner mode with async turns and live behaviours; solo practice at
three levels, offline, with the shell's hint; aim row, slide to aim, ghost and Play; drop animation
with bounce and click; Catch-up of the partner's drop; win marks and stroke; full-rack draw; loser-starts and
Head Start; five rules pages with demos; learner hints (legal dots, coach lines, solo threat marks); four feats;
all tests in 11.4 for classic; the two-phone e2e script; this file layout.

**Later, in this order:**

1. Twists: **Five in a Row** (`five-wide`, 9 × 6; a preset and one rule spec, the engine already handles it),
   then **Pop Out** (engine section 4.10, pop buttons, pop animation, the Twists rules page, V12–V15 and the
   extra fuzz runs). Both ids are already in the catalog; add them to `def.presets` with these exact ids.
2. **Us vs the Tide** team mode (4.13) once core's team sessions land (`TABLE_CAPS.team`).
3. **One phone** once `TABLE_CAPS.tabletop` is true.
4. An 8 × 7 rack preset, a finished-match step-through using `session.stateAt`, and a "threat count" line on the
   result card.

Never: clocks, ratings, wagered Shells, a hidden bot handicap, or any use of the commercial name or look.

---

## Changes (after the kits were built)

1. The View has no status line, turn text or `sendGhost` call; the shell has them. Learner lines go through `def.coach`.
2. No `shown` cells and no exported `applyEvent`: tokens come from `p.view`, playback from `usePlayEvents` and
   `useBoardAnimator(speed, { until: p.playing })`. The root is `w-full px-4`.
3. `IllegalMoveError` carries the sentence from 4.8, not a code.
4. Bot: plain `alphaBeta` without the tactical guard; weights and noise are three times larger (kit scale).
5. `def.ts`: `ownSounds`, `minViewPx`, `card`, `lines`, `coach` added; `scoreLines` and `primaryLabel` removed.
6. `p.hint` is drawn in v1. One phone is later. Root file is `App.tsx`.
7. Later presets are `five-wide` "Five in a Row" and `pop-out` "Pop Out", as in the catalog. The solo slot is `main`.

