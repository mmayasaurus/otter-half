# Go 9×9 and First Catch — `table-go`

Kind: feature · Size: L · Priority: 3 · Depends on: `table-core-kit`, `table-shell-kit`, `table-bot-kit`,
`table-board-kit`
Route: `/f/table-go` · Folder: `src/features/table-go/` · Domain overview: `docs/specs/table/_overview.md`
(cited as **Overview §n**) · Reference modules: `table-four-in-a-row.md` (cited as **Four §n**; copy its file layout
and wiring) and `table-reversi.md`.

Precedence: where this file and a kit's spec or `docs/PLATFORM.md` disagree on a call name or a prop, the kit and the
platform win; the rules, shapes, numbers and copy here still hold. Section 11.4 lists every kit assumption with its
fallback, so nothing here blocks on a question.

Originality: Go is a traditional game and this is its generic name. The capture-only teaching game is ours to name:
**First Catch**. No wooden board with black and white stones, no server's or app's look, no rank names, no problem
collections, no published game records. Ours is a tide pool at dusk with domed stones, a **dark** one with a ring and
a **light** one with a dot. Say "dark" and "light", never "black" and "white". All text below is freshly written.

Words: a liberty is a **breath**, a group in atari has **one breath left**, prisoners are **stones caught**, komi is
**light's head start**, superko is **the no-repeats rule**, dead stones are **caught stones left on the board**. The
rules sheet names the traditional word once, in brackets, so a member can look it up elsewhere.

Sample names: **Sam** (phone A, seat 0) and **Robin** (phone B, seat 1). "The Tide" is the domain's house opponent.

---

## 1. Summary and fantasy

A still pool, eighty-one crossings, and a handful of stones each. You take turns setting one down. Nothing moves
again, but stones breathe through the empty water beside them, and a group with no breath left is lifted off the
board. By the end the pool is divided between you, and it is hard to say when that happened.

It suits two because it is quiet, a move takes one tap, and it can carry very unequal players: extra stones make a
fair game without anyone pretending. Go also has a famous problem, which is that nobody knows how to start or when it
is over. This module treats that as the main design job:

- **First Catch** comes first. Whoever catches a stone wins. It takes three minutes, needs one rule, and teaches the
  whole of capturing. Its bigger sibling plays to three stones caught.
- **The full board** then adds only "who has more of the pool", with passing, a marking step that both of you confirm,
  and a count drawn on the board so the result explains itself.

---

## 2. Modes and two-player model

Versus, turn-based, perfect information. No hidden state and no randomness inside a match.

| Mode (`TableMode`) | Seats | v1 | When the partner is away |
|---|---|---|---|
| `partner` | Sam vs Robin, two phones | yes | Async turns: play, leave, one nudge when it is your turn. Live behaviour switches on by itself while both have the match open. |
| `solo` | me vs the Tide | yes | Fully offline, three levels, never posted to the feed. |
| `team` (Us vs the Tide) | Sam and Robin share a side and alternate | later, when `TABLE_CAPS.team` is on | As any async turn; the Tide answers at once. |
| `tabletop` (one phone) | Sam vs Robin on one device | later, when `TABLE_CAPS.tabletop` is on | Not applicable. |

Common to all modes:

- **No clocks.** A match never times out; either partner can put it on the Back Shelf.
- **Who starts:** core's default `first: 'loser-starts'`. Without a Head Start the seat that starts is **dark**. With
  a Head Start the helped seat is dark, already has its stones, and **light plays first**. Seats belong to members and
  never change; tone can change from match to match.
- **Always preview, then confirm,** apart or together. Crossings are 36 px apart, so a slip is easy and one misplaced
  stone can lose a group. A second tap on the same crossing confirms, so a live game still flows (3.4).

What each partner sees in a partner match:

| Moment | The mover's phone | The other phone |
|---|---|---|
| Choosing | A tap shows a translucent stone, the stones it would lift are ringed, and the strip says "Lifts 2 stones". **Play** confirms. | Apart: nothing. Both here: the considered stone as a ghost, when core carries it. Decoration only. |
| Commit | The stone lands; caught stones fade up and out; the catch count rises. | Open: the same within about a second, with the mover's paw. Closed: one "your turn" notification. |
| First pass | Strip: "You passed. If Robin passes too, you count." | "Sam passed. Play on, or pass to count up." and one notification. |
| Second pass | The passer **keeps the turn** and marks caught stones at once (4.6). | Open: "Robin is marking caught stones." Closed: no notification yet, because there is nothing to do. |
| Marking sent | "Sent. Sam checks it next." | One notification. Marked stones have a cross, the pool is shaded, the count is shown, with **Agree** and **Play on**. |
| Play on | The match resumes on both phones. The partner who said it plays next. | "Sam would rather play it out." No notification until it is really their turn. |
| Agree | Count animation, result card. | The same, live or in Catch-up. |
| Coming back later | — | Catch-up plays every unseen commit in order, then "Your turn". |

**Two phones at once.** Only one seat can ever move, so a conflict comes only from a double tap, one member with two
devices, or an undo crossing a reply. Core's compare-and-set on the match document settles it: the second write is
stale, the shell retries silently or says the table moved on. This module writes nothing itself.

**Partner offline or phone closed.** The move is stored and the turn waits. If the mover's own phone is offline the
board stays readable and the shell holds the move until the connection returns.

---

## 3. Screens and flows

The lobby, new-match sheet, frame, turn bar, Catch-up, move log, result card, rules sheet and Comfort sheet are the
shell's. This module supplies data for them (section 6), one `View`, and one small lobby card.

### 3.1 Lobby and new-match sheet (shell)

- **`lobbyTop`: `FirstCatchDoor`.** Shown until the couple has a finished `table-go` result or the member dismisses
  it. Title "New to Go? Start with First Catch". Body "One rule, three minutes. First to catch a stone wins." Buttons
  **Play Robin** (link `?new=1&mode=partner&preset=quick`) and **Try the Tide** (`?new=1&mode=solo&preset=quick`), and
  a 44 px close button. Unpaired: only **Try the Tide**. Dismissal is a member preference (section 5). It renders
  nothing while results are loading, so it never flashes.
- **New-match sheet:** mode (Partner or Solo), three presets (Classic, First Catch, First to three captures), Our
  Rules, who starts, Head Start (2, 3 or 4 stones), stake, Tide level for Solo.
- **Empty, loading, unpaired, error:** shell-owned. An unpaired member can use Solo at once (`needsPartner: false`).

### 3.2 Match screen: the `View`

Purpose: read the whole pool at a glance, try a stone, see what it does, commit. And at the end, agree who has what.

```
  ┌───────────── shell header ─────────────┐
  │ Sam 2         turn bar         0 Robin │   shell: names, avatars, stones caught as numerals
  ├────────────────────────────────────────┤
  │  ◉ You're dark          2 breaths      │   PoolStrip, 32 px (ours)
  │  ┌──────────────────────────────────┐  │
  │  │  9 × 9 crossings, 328 px wide    │  │   36.4 px between crossings at 360 px
  │  │  ghost · ring on newest stone    │  │
  │  │  triangle on "one breath left"   │  │
  │  └──────────────────────────────────┘  │
  │  [ Pass ]               [ Rough count ]│   ActionRow, 44 px (ours; changes by phase)
  │  caption strip (shell)                 │
  │               [ Play ]                 │   shell, thumb zone
  └────────────────────────────────────────┘
```

Height: 32 + 4 + 328 + 8 + 44 = **416 px**, inside the 436 px the shell gives at 360 × 640. `reserve={88}`.

**`Board`** (board kit): `squareGrid(9, 9, { on: 'points', stars: [20, 24, 40, 56, 60] })`, `piece="stone"`,
`tones={view.dark === 0 ? ['dark','light'] : ['light','dark']}`, `label="Go board"`. No flip: both phones share one
orientation, so "the corner by my thumb" is the same corner for both. One token per stone:
`{ id: 's' + cell, cell, side, kind: 'stone' }`.

**Marks:**

| What | Drawn with | When |
|---|---|---|
| Newest stone | mark `last-to` | `view.last` has a cell |
| Where stones were just lifted | mark `last-from` on `view.last.taken` | until the next commit |
| My considered stone | mark `ghost`, `side: me` | a stone is proposed |
| Stones it would lift | `LiftRings`: a broken ring, radius 46 units, theme `mark` colour, in `overlay`'s SVG layer above the stones | a stone is proposed and nothing is animating |
| Groups with one breath left, both sides | mark `threat` on every stone of the group | `p.hints`, phase `play`, nothing proposed |
| Partner's considered stone | mark `ghost`, partner's side | `p.ghost && !p.proposed` |
| Stones marked as caught | `CaughtCross`: a cross with a contrasting outline, stone at 45 % opacity | phases `mark`, `agree`, `over` |
| Whose water | `WaterShade` in `underlay` (below) | phases `mark` (preview), `agree`, `over` |
| Tide's suggestion | mark `hint` | `p.hint` is a stone. For a pass, Agree or Play on, ring that button; for marks, put `hint` on those groups. Never copy it into my proposal or my marks |

There are **no legal-move dots**. Nearly every crossing is legal, so dots would hide the board. The few illegal ones
explain themselves when tapped.

**`WaterShade`:** a 34-unit rounded square on each empty crossing (or crossing under a marked stone) that belongs to
one side. Dark's squares are filled in the dark piece colour with a small ring cut out; light's are filled in the light
piece colour with an outline and a dot. Neutral crossings get a 10-unit dash. Shape differs as well as colour.

**`PoolStrip`** (32 px). Left: a 20 px stone in my tone and one line. It must not repeat names or the catch numerals.
The first matching row supplies the text:

| Condition | Text |
|---|---|
| over, full board | "Dark {d}, light {l}" |
| over, First Catch | "{winner} caught the first stone" / "{winner} got to three" / "Nobody could move. All square." |
| `agree`, my decision | "Does this look right?" |
| `agree`, not mine | "{name} is checking your marks" |
| `mark`, mine | "Tap any stones that can't get away" |
| `mark`, not mine | "{name} is marking caught stones" |
| stone proposed, lifts `n` | "Lifts 1 stone" / "Lifts {n} stones" |
| stone proposed, lifts none | "1 breath" (with the alert triangle) / "{n} breaths" for the group it joins |
| one pass standing, my turn | "{name} passed. Play on, or pass to count" |
| one pass standing, not mine | "You passed. If {name} does too, you count" |
| Rough count on and ready | "Roughly dark by 6" / "Roughly light by 6" / "Very close" |
| First Catch, target 3 | "First to three. You have {n}." |
| First Catch, target 1 | "First to catch a stone" |
| 20 or fewer turns before the turn cap | "{n} turns until the count" |
| otherwise | "You're dark" / "You're light" |

**`ActionRow`** (44 px), by phase. Buttons whose label is the action use `propose(m, { direct: true })`; the shell
commits those at once.

| Phase | Left | Right |
|---|---|---|
| `play`, full board, my turn | **Pass** (direct) | **Rough count** toggle |
| `play`, full board, not my turn | — | **Rough count** toggle |
| `play`, First Catch | hidden; the row keeps its height so the board does not jump | hidden |
| `mark`, mine | **None are caught** (direct, `dead: []`), replaced by **Clear** once a group is marked | **Suggest** (4.7) |
| `agree`, mine | **Play on** (direct) | **Agree** (direct, primary style) |
| not mine in `mark`/`agree`, or over | — | — |

**Rough count** (full board only) is **off by default and off again on every visit**. When on, it shades each empty
crossing at one of three opacities by how often my own phone's what-ifs gave it to one side, and the strip says who is
ahead. It is local, never synced, and both partners have it. It is marked as a guess everywhere: the button is
"Rough count", the text starts "Roughly".

### 3.3 Shell buttons

`layout: { multiStep: true, cellPx: 36, minViewPx: 416, ownSounds: true, primaryLabel }` where (`ownSounds` because the board
kit plays the landing sounds)

```ts
primaryLabel: (v: GoState) => (v.phase === 'mark' ? 'These are caught' : 'Play')
```

`multiStep` is needed because marks are a set the player builds, and `legalMoves` can only list a sample of the sets.
It has two effects to design around: the shell does not check `legal` for us, and it always previews. So **the View
must check a tap itself** with `explainIllegal(view, move, me)` and call `p.why(line)`, and never propose a move it
knows is illegal. Core's `apply` still refuses anything wrong.

### 3.4 Playing a stone

1. Tap an open crossing. Illegal: `why(line)`, nothing else changes. Legal: `propose({ t: 'stone', cell })`.
2. Ghost, lift rings and the strip line appear. Tapping another crossing moves the ghost. The shell's **Undo** clears it.
3. **Play**, or a second tap on the same crossing at least 350 ms later, commits (shell rule; the second tap is off
   when the member's Comfort says "always confirm").
4. Playback from events (4.8): stone lands (200 ms, `place`); then lifted stones rise and fade (200 ms each, spreading
   outward from the new stone, all within 500 ms); then the catch count in the turn bar changes.

### 3.5 The end of a full game

1. Two passes in a row open the **marking step** on the second passer's phone. Nothing is marked yet.
2. Tapping a stone marks its whole group, either colour; tapping again unmarks it. Each change re-proposes
   `{ t: 'mark', dead }` with the new set. The shade and the strip preview the result: the strip gains
   "Dark {d}, light {l}" on its right side. If the set becomes empty again the View calls `cancel()`.
3. **Suggest** marks the groups my phone thinks are caught (4.7). It takes up to about 200 ms, shows a small spinner,
   and says `say("Just a guess. Change anything.")`, or `say("Nothing looks caught to me.")`.
4. **These are caught** or **None are caught** sends the marks. The turn passes to the partner.
5. The partner sees the crosses, the shade, a two-row count ("Stones + water + head start") and two buttons. There is
   no way to edit someone else's marks: **any disagreement is settled by playing**, which costs nothing here (4.5).
   Under the buttons, one line: "Not sure? Play on and catch them. Filling your own water costs nothing."
6. After **Play on** the pool is as it was before the passes, and the partner who chose it moves next.
7. A match allows two Play ons. The third double pass counts every stone on the board as it stands, with no marking.
   While `playOns === 2` the pass line in the strip reads "{name} passed. Pass now and it's counted as it stands".

Undo of a pass, of the second pass, or of sent marks follows core's normal ladder: free until the partner has seen it.
**Agree** ends the match, so it cannot be taken back.

### 3.6 Other states

- **Catch-up:** a pass plays a 500 ms ripple across the pool and the log line. Marks fade in over 300 ms. Play on
  fades them out.
- **Called, drawn by agreement, shelved, missing, error, offline:** shell-owned. A called match shows the board as it
  was, with no shade and no count (`session.outcome` is set while `view.over` is `null`; do not read `view.over`
  without checking).
- **Over:** crosses and shade stay on the board behind the result card and when the match is opened later.

---

## 4. Rules and mechanics

`rules.ts` is pure: no React, no clock, no random. Its only imports are from `@/kits/table-core-kit`.

### 4.1 Board, groups, breaths

- 81 crossings, `cell = row * 9 + col`, row 0 at the top. Names are `a`–`i` left to right (the letter i **is** used)
  and `9`–`1` top to bottom: `a9` = 0, `e5` = 40, `i1` = 80.
- Neighbours are the up to four crossings directly up, left, right and down. Slants never count.
- A **group** is a maximal set of same-side stones joined by neighbours. Its **breaths** are the different empty
  crossings next to any of its stones.

### 4.2 Placing a stone: the order matters

`place(board, cell, seat)`:

1. Put the stone down on an empty crossing.
2. For each neighbouring enemy group **with no breaths**, lift all of it. Several groups can go at once.
3. Now look at the new stone's own group. If it has no breaths, the move is illegal (`breathless`).
4. Full board only, and only when step 2 lifted something: if the resulting whole board equals **any** earlier position
   of this match, the move is illegal (`repeat`). Whose turn it is does not matter. Handicap stones form the first
   recorded position. A move that lifts nothing adds a stone, so it can never repeat.
5. Otherwise commit: record the position, add the lifted stones to `caught[seat]`, pass the turn.

Step 2 before step 3 is the rule most often coded wrongly; vectors G5 and G6 fail if they are swapped.

### 4.3 First Catch (`game: 'catch'`)

- Steps 1–3 and 5 only. **No repeats rule**, no water, no count. Repetition cannot go on, because every catch moves a
  total towards the target.
- The first seat whose `caught` reaches `target` (1 or 3 **stones**, not events) wins at once, reason `'catch'`. A catch
  of three stones on one move wins a game to three.
- A stone must be placed if any legal crossing exists. If there is none, the only move is a pass; `forced` returns it
  so the session can play it with core's notice. Two passes in a row end the match (reason `'still'`): more caught
  wins, equal is a draw. This is legal but extremely rare: one forced pass in 1,500 random games.
- Head Start stones work here too.

### 4.4 The full board (`game: 'area'`)

- On your turn: place a legal stone or pass. Passing is always allowed.
- A placed stone resets `passes` to 0. The second pass in a row opens the marking step (4.6), except after two Play
  ons, when it counts at once with nothing marked.
- **Turn cap.** `ply` counts stones and passes. When it reaches **243** (three per crossing) and the match is not
  otherwise over, the board is counted as it stands, reason `'long'`. Real games on this board take roughly 40 to 80
  turns, so nobody should meet it. It exists because every table game must end within a stated bound.

Commit bound: 243 turns + 2 × 2 (marks and answer, for each Play on) + 2 (the last marks and answer) = **249**.

### 4.5 The count: area, with light's head start

`count(state, dead)`:

1. Remove every stone in `dead`.
2. Each stone left counts 1 for its side.
3. Each connected empty region that touches stones of exactly one side counts all its crossings for that side. A region
   touching both, or none, is neutral.
4. Light adds `komi`.

Higher total wins; equal is a draw. `margin` is the absolute difference. `komi` defaults to 7, so draws are possible;
6.5 and 7.5 make them impossible; with Head Start stones it is 0. Stones caught during play are **not** added.

Under this count, filling your own water changes a point of water into a point of stone, so playing on to prove a
capture costs nothing. That is why every disagreement can be settled by playing.

### 4.6 Marking and agreeing

| Phase | Seat to move | Moves | Next |
|---|---|---|---|
| `mark` | the seat that passed second | `{ t: 'mark', dead }` | `agree`, other seat |
| `agree` | the seat that passed first | `{ t: 'agree' }` | over, reason `'count'` |
| | | `{ t: 'on' }` | `play`, **same seat to move**, `passes: 0`, marks cleared, `playOns + 1` |

Letting the second passer mark avoids an extra turn flip, so a finished game needs one visit from each partner, not
two. The seat that passed first moves next after Play on, which is also the natural turn order.

`dead` names groups, not stones. `apply` expands each listed cell to its whole group, removes duplicates and stores the
sorted cells. A listed cell that is empty or off the board throws. Any set of groups is accepted, of either side,
because the other partner always has the last word.

### 4.7 `settle.ts`: what my phone thinks

Shared by **Suggest**, **Rough count** and the Tide. Pure, with the random source passed in.

`ownership(board, turn, n, rng) → number[81]`: play `n` quick games to the end from this position (4.10), alternating
which side starts, and average who ends up with each crossing: +1 always seat 0, −1 always seat 1.

`likelyCaught(board, n = 120, rng) → number[]`: the groups whose average ownership is at least 0.6 **against** them.
Seed the random source from the board string (`fnv1a(board)`), so two taps on Suggest always agree.

`roughCount`: `n = 120`; dark's lead is the sum over all crossings of dark's ownership, minus `komi`, rounded. Under 3
in size it reads "Very close". Shade opacity: below 0.35 none, 0.35–0.6 light, 0.6–0.85 medium, above that full.

In the View, both run in slices of at most 8 ms between frames, stop when the board changes, and are cached by board
string. This is a hint and never a rule: `rules.ts` must not import it.

### 4.8 Types

```ts
export interface GoRules { game: 'area' | 'catch'; target: 1 | 3; komi: 0 | 6.5 | 7 | 7.5 }

export type GoMove =
  | { t: 'stone'; cell: number }
  | { t: 'pass' }
  | { t: 'mark'; dead: number[] }        // one cell per group is enough
  | { t: 'agree' }
  | { t: 'on' };

export interface GoTally {
  tot: [number, number];                 // by seat, head start included
  stones: [number, number]; water: [number, number]; neutral: number;
}

export interface GoState {
  v: 1;
  rules: GoRules;                        // komi already 0 with Head Start stones
  dark: Seat;
  given: number;                         // Head Start stones, 0 | 2 | 3 | 4
  board: string;                         // 81 characters by cell: '.', '0' or '1' (the seat)
  seen: string;                          // every position so far, 21 characters each (4.9); '' in First Catch
  phase: 'play' | 'mark' | 'agree' | 'over';
  turn: Seat;                            // meaningless when over
  passes: 0 | 1 | 2;
  ply: number;                           // stones and passes
  playOns: 0 | 1 | 2;
  caught: [number, number];              // stones lifted by each seat
  best: [number, number];                // most stones lifted by one move, by seat
  sprung: [boolean, boolean];            // see the `sprung` feat
  last: { cell: number | null; seat: Seat; taken: number[] } | null;   // cell null = a pass
  marks: number[] | null;                // whole groups, sorted; set in 'agree' and kept when over
  over: {
    winner: Seat | null; reason: 'catch' | 'still' | 'count' | 'long';
    margin: number; tally: GoTally | null;     // null in First Catch
  } | null;
}

export type GoEvent =
  | { t: 'stone'; seat: Seat; cell: number }
  | { t: 'lift'; seat: Seat; cells: number[]; total: number }      // seat = who caught them
  | { t: 'pass'; seat: Seat; forced?: true }
  | { t: 'settle'; seat: Seat }                                    // marking begins; seat = the marker
  | { t: 'mark'; seat: Seat; cells: number[] }
  | { t: 'agree'; seat: Seat }
  | { t: 'on'; seat: Seat; left: number }
  | { t: 'count'; tally: GoTally; reason: 'count' | 'long' };
```

`apply` never changes its input and never stores `undefined`.

### 4.9 The engine, member by member

| Member | Behaviour |
|---|---|
| `id`, `version` | `'table-go'`, `1` |
| `setup(rules, seed, { firstSeat, headStart })` | Empty board; `dark = headStart ? headStart.forSeat : firstSeat`. Head Start puts stones on g7 c3 (2), plus g3 (3), plus c7 (4); `rules.komi` becomes 0; **light is to move**. Otherwise dark is to move. The seed is not used. |
| `toMove` | `null` when over, else `turn`. |
| `legalMoves(s, seat)` | `[]` off turn or when over. `play`: every legal stone by ascending cell, then a pass (always on the full board; in First Catch only if there is no legal stone). `mark`: `dead: []`, then one move per group with that single group, by lowest cell. **This list is a sample**; `apply` takes any set. `agree`: `agree`, then `on`. |
| `apply` | 4.2–4.6. Throws `IllegalMoveError` with a line from the table below. |
| `outcome` | From `over`: `{ kind: 'win', winner, reason, margin }` or `{ kind: 'draw', reason }`. |
| `scores` | Before the end: `caught`. When over on the full board: `tally.tot`. In First Catch: `caught`. The rough count never feeds this. |
| `forced` | The pass in First Catch when nothing can be placed. Otherwise `null`. |
| `viewFor`, `eventFor`, `reveals` | Not defined: nothing is hidden. |
| `encode` / `decode` | Stone `"40"`; pass `"-"`; marks `"m"` or `"m12.40"`; agree `"y"`; play on `"n"`. `encode` sees only the move, not the board, and core requires `decode(encode(m))` to equal `m`, so it writes `dead` exactly as given. The **canonical** form is built before that, by `canonDead(state, cells)` in `rules.ts`: the lowest cell of each marked group, ascending, no repeats. The View, the bot and `legalMoves` only ever propose canonical moves; `apply` accepts any cells and expands them to whole groups. |

**Position keys** (`posKey(board)`, 21 characters). Take cells in fours; the last block has one cell. A cell is 0 empty,
1 seat 0, 2 seat 1; missing cells are 0. `v = ((a*3 + b)*3 + c)*3 + d`, so 0–80. The character code is `v + 35`, plus 1
more if that is 92 or higher. The quote and the backslash are therefore never used and JSON stays small. The key is
exact, so there are no false repeats. The empty board is 21 × `#`. Search `seen` in steps of 21, never with
`indexOf` alone: a match across a boundary is not a match.

State size: 5.2 KB of JSON at the turn cap, and about double in the match document because core keeps an undo
snapshot. Both are well inside core's 16 KB aim.

**`explainIllegal(s, attempt, seat)`**, also the text of every thrown error:

| Case | Line |
|---|---|
| Off turn | "Not your turn just yet." |
| Occupied | "There's a stone there already." |
| `breathless` | "No room to breathe there. It would need to catch something." |
| `repeat` | "That would bring back an earlier board. Play somewhere else first." |
| Pass in First Catch with a legal stone | "In First Catch you always place a stone." |
| Stone or pass while marking | "You've both passed. Mark any caught stones first." |
| Stone or pass while agreeing | "Agree with the marks, or choose Play on." |
| Mark on an empty crossing | "Tap a stone, and its whole group goes with it." |
| `mark`, `agree` or `on` in the wrong phase, or garbage | "That doesn't fit here." |
| After the end | "This one's finished." |

**`describe(event, names)`** (seat → name; cells by name): stone "Sam plays e5"; lift "Sam catches 1 stone" / "Sam
catches 3 stones"; pass "Sam passes" / forced "Sam has nowhere to play"; settle "Both passed. Robin marks caught
stones"; mark "Robin says none are caught" / "Robin marks 4 stones as caught"; agree "Sam agrees"; on "Sam would rather
play on"; count "Dark 44, light 44" with ", counted as it stood" for `long`.

### 4.10 The Tide

The bot kit plans a `monteCarlo` strategy but does not export one today. This module therefore ships its own
`Strategy`, built only from the kit's exported types. If the kit's version exists when you build this, keep ours unless
it reaches the same results in the pairings below.

**Quick game** (`playout.ts`, a typed-array board, no allocation in the loop):

- Follow-ups first, with probability 0.9 (always in First Catch): if the stone just played has one breath, take it; else
  if a neighbour of mine is down to one breath and extending gives it two or more, extend.
- Otherwise a random empty crossing that is legal, is not the immediate single-stone retake, and is not my own **eye**:
  all neighbours mine, and at most one slanted neighbour enemy (none on an edge or in a corner).
- Avoid leaving a group of two or more on one breath (any stone in First Catch) while other choices remain.
- Two passes or 130 turns end it. Area result, or who reached the target in First Catch.

**Search:** every root candidate, chosen each round by
`(1 − b)·q + b·a + 0.25·sqrt(ln(T + 2) / (v + 1))`, where `v`, `q` are its visits and win rate, `n`, `a` the count and win
rate of all quick games in which I was first to play that crossing at any time, `b = n / (n + v + n·v/300)`, and `T` is
the total. The shared statistic `a` matters: without it, the same bot lost 0–8 to the version with it. The result is
`Ranked` with `scored: true` and `score = round((rate − 0.5) × 2000)`, keeping only candidates with at least a fifth of
the top visit count. `step` runs quick games until the slice deadline, at least one per call, and stops at `rollouts` or
`ctx.deadline`.

**Candidates.** Full board: legal and not my own eye. First Catch: also drop stones that would have one breath and catch
nothing (unless that is all there is), and keep only crossings within two steps of a stone, or the middle 5 × 5 on an
empty board. A catch that reaches the target is played at once.

**Policy around the search** (full board), returning a one-element list so that no deliberate slip can turn into a pass:

1. `mark` phase: nothing is caught. `agree` phase: agree if every marked group of the Tide's own has ownership of at
   least 0.5 against it, else play on.
2. My partner has just passed and the Tide wins the count as the board stands: pass.
3. Every crossing's ownership is 0.75 or more one way: if some enemy group is caught by the 0.6 test, play the best
   candidate that is a breath of such a group; otherwise pass.
4. My partner has just passed and the best rate is under 0.02: pass.
5. No candidates: pass. Otherwise the search result.

So the Tide **plays it out**: it picks up caught stones before it passes, and never argues at the marking step.

| Level | `rollouts` | `timeBoxMs` | `blunderRate` / `blunderSpan` | `evalNoise` |
|---|---|---|---|---|
| Ripple | 40 | 300 | 0.20 / 300 | 60 |
| Swell | 150 | 600 | 0.08 / 200 | 25 |
| Surge | 600 | 900 | 0 / — | 0 |

Measured with a throwaway reference bot, **without** slips or noise (wins–losses; no draws occurred):

| Pairing | Full board | First Catch, to 1 | First Catch, to 3 |
|---|---|---|---|
| Ripple vs random sensible moves | 10–0 | 19–1 | — |
| Swell vs Ripple | 10–0 | 17–3 (200 quick games) | 18–2 |
| Surge vs Swell | 8–0 | 16–4 (vs 200) | 7–3 |

These samples are small; they show that the levels are ordered, not by how much. The First Catch columns were measured
before the "within two steps" filter was added; at equal quick games the filtered bot beat the unfiltered one 17–13 (to 1)
and 12–8 (to 3), and its stones look far more natural. The reference bot played its most-visited candidate. The slip and noise numbers are a
starting point and have not been tested. One quick game cost about 0.09 ms of processor time on the development
machine; a phone will be several times slower, so on an old phone Surge may meet its time box.

`disclosures`: `all: ['Plays out quick what-ifs instead of reading ahead, so it misses long fights.', "Always plays to
the end and never argues about caught stones."]`. The rules sheet says it too (6.1): a keen player will outgrow it.

### 4.11 Feats (`featsOf(final)`)

In this order; the shell shows three. All need `final.over`; a called match returns `[]`.

| id | Condition | Line | Seat | Feed |
|---|---|---|---|---|
| `sprung` | `sprung[winner]` | "Gave one up, then caught the lot" | winner | yes |
| `netful` | `max(best) ≥ 5` | "Caught {n} stones in one go" | that seat; if tied, the winner, else dark | only if `n ≥ 8` |
| `half-pool` | full board, reason `count`, `margin > 40` | "Won by half the pool" | winner | yes |
| `whisker` | full board, a win with `margin ≤ 1.5` | "By a whisker" | winner | no |
| `untouched` | full board win, `ply ≥ 30`, the other seat's `caught` is 0 | "Kept every stone" | winner | no |
| `clean-three` | First Catch to 3, the other seat's `caught` is 0 | "Three to nothing" | winner | no |
| `all-square` | full board draw by count | "Shared the pool exactly" | none | yes |

`sprung[seat]` becomes true when a move lifts three or more stones, one of which is the stone the partner just played to
catch something (vector G7).

---

## 5. Data model

This module defines no collection of its own beyond those core creates for it.

| Document | Written by | Privacy | Contents from this game |
|---|---|---|---|
| `table-go.matches/{matchId}` | core, compare-and-set on every commit | shared | `GoState`, rules, seats, status, undo snapshot |
| `table-go.turns/{matchId}.{nnnn}` | core | shared | one per commit: encoded move and events, for Catch-up and the log |
| `table-go.solo/{memberId}.{slot}` | core | **private** to the member | practice game |
| `table-core-kit.index`, `.rules`, `.comfort`, `.results`, `.series` | core | as core defines | summary, Our Rules, comfort, results |
| member setting `table-go.door-closed`: `true` | this module, through `useMySetting` | the member's own | the First Catch card was dismissed |

- **Channel:** only core's `table-core-kit.live.<matchId>`, carrying the considered stone. The shell sends it. Marks
  being built are **not** sent: the partner sees them once, finished. Losing the channel costs nothing.
- **Private documents in partner play:** none; there are no secrets.
- **Compare-and-set:** the match document only. Both phones compute the same next state from the same move, so a retry
  after a stale write re-validates through `apply`.
- **Local only:** Rough count on or off, its cache, and the marks being built. No `localStorage`.
- **Changing the rules later:** bump `version`; `v: 1` states are never migrated in place.

Example. After `b8 c8 a8 d8 e5 d9 e4 b9 - a9`, seat 0 (dark) plays c9 and lifts two stones:

```json
{ "move": "2",
  "events": [
    { "t": "stone", "seat": 0, "cell": 2 },
    { "t": "lift", "seat": 0, "cells": [0, 1], "total": 2 }
  ] }
```

After it: `turn: 1`, `passes: 0`, `ply: 11`, `caught: [2,0]`, `best: [2,0]`,
`last: { cell: 2, seat: 0, taken: [0,1] }`, and `seen` is 11 × 21 characters long (the empty start plus ten
stones; a pass records nothing).

---

## 6. Content needed

All in `content.ts`, no JSX. Tone: calm, dry, short. No "you lost", no taunts at a real person, no streaks, no ranks.

### 6.1 Rules pages (six; title ≤ 32 characters, body ≤ 320)

Demos are `Board` pictures without `onCell`, cropped 5 × 4 grids about 200 px tall, built with a
`position(rows: string[])` helper (`D`, `L`, `.`). Pages 1 and 2 loop once through their move, unless speed is off or
motion is reduced.

1. **"Stones breathe"** — "Take turns placing a stone where lines cross. Empty crossings right beside a stone are its
   breaths (liberties). Joined stones share theirs. Take a group's last breath and the whole group is lifted off."
   Demo: one light stone with three dark around it; the fourth lands and it lifts.
2. **"Start with First Catch"** — "The first to catch a stone wins. That's the whole game, and the best way in. When it
   feels easy, play to three. When that feels easy, take on the full pool."
   Demo: vector C1's last move.
3. **"Two things you can't do"** — "You can't place a stone with no breath, unless it catches something as it lands. And
   you can't bring back an earlier board (the ko rule): play elsewhere first, then return."
   Demo: vector G4's shape with the refused crossing hatched.
4. **"Whose water is it?"** — "Surround empty water and it's yours. At the end, count your stones plus your water. Light
   adds 7, because dark went first (komi). Stones you caught aren't added; the space they left is."
   Demo: a small finished corner with the shade on.
5. **"How it ends"** — "Pass when nothing is worth playing. After two passes, one of you marks stones that can't get away
   and the other agrees. Not sure? Play on. Filling your own water costs nothing, so there's no harm in proving it."
   Demo: a caught stone gaining its cross.
6. **"Uneven? Good."** — "Give the newer player two, three or four stones to start with, and drop light's 7. The Tide plays
   by quick what-ifs. It's fine company and no master. A keen player will outgrow it."
   Demo: four Head Start stones.

### 6.2 Coach lines

`coach(view, me)` returns the first that applies, else `null`:

| When | Line |
|---|---|
| A group of mine has one breath | "One of your groups is down to its last breath." |
| An enemy group has one breath | "Something of theirs is down to its last breath." |
| First Catch, first two turns each | "Stay close. You can't catch what you can't touch." |
| Full board, `ply < 6` | "Corners are the easiest water to keep. Try near one." |
| Full board, `ply < 20` | "Two stones side by side are hard to split." |
| Partner passed | "Passing too? You'll mark caught stones together next." |
| Full board, `ply ≥ 50` | "Look along the edges where dark meets light." |

### 6.3 Presets, rule choices, Head Start, catalog text

| Item | Text and value |
|---|---|
| Preset `classic`, kind `classic` | "Classic" — "The whole pool. Most stones and water wins." `{ game: 'area', komi: 7 }` |
| Preset `quick`, kind `quick` | "First Catch" — "First to catch a stone. Three minutes." `{ game: 'catch', target: 1 }` |
| Preset `first-three`, kind `twist` | "First to three captures" — "A longer chase. Three stones caught wins." `{ game: 'catch', target: 3 }` |
| Choice `game`, default `area` | "Game" — "Full pool" / "First Catch". Help: "First Catch has no counting at the end." |
| Choice `target`, default 1 | "Stones to catch" — "One" / "Three". Help: "Only for First Catch." |
| Choice `komi`, default 7 | "Light's head start" — "7 (a draw is possible)" / "6½" / "7½" / "None". Help: "Only for the full pool. Makes up for dark going first." |
| Head Start `stones-2`, `-3`, `-4` | "2 stones down", "3 stones down", "4 stones down"; each `apply: () => ({ komi: 0 })` |
| Title and tagline | "Go 9×9" — "Eighty-one crossings, one quiet argument." |
| Primary buttons | "Play"; while marking "These are caught" |

Result reasons for the shell's card: `catch` "caught it first" / to three "got to three"; `still` "nobody could move";
`count` "by {margin}"; `long` "counted at the turn limit". Show halves as "½", not ".5".

After a First Catch win the strip under the card says "Ready for three?", and after a game to three "Ready for the full
pool?". Plain text, no button, shown to both.

### 6.4 Accessible names

`describeCell`: `"e5, open"`, `"e5, Robin's light stone, group of 4, 2 breaths"`; append ", would be lifted" while
previewing, ", marked as caught" in `mark`/`agree`, ", dark's water" / ", light's water" / ", nobody's" on open
crossings when shaded. The kit adds "in danger" and "last move". Board label: "Go board, 9 by 9".

---

## 7. Rewards, notifications, activity-feed moments, stats

Everything here is core's pipeline. This module calls no reward, feed, stats or notification API.

| Event | Shells each | Bond XP | Notes |
|---|---|---|---|
| Partner match finished, any result, both at the commit floor | 12 (4 × weight 3) | 15 (5 × weight 3) | Win, draw or lose, the same. |
| Below the floor | 0 | 0 | Result card, but no head-to-head entry. |
| Solo game finished | 1, first few a day | 0 | Core's shared practice limit. |

**Floor problem to fix in core.** The catalog floor is 10 commits each. That is right for the full board but wrong for
First Catch: reference games to one lasted a median of 13 turns **in total** (shortest 5), and to three a median of 27 to
30 (shortest 12). Almost no First Catch would count, and those are the games beginners play first. Ask core for
optional per-preset values on the catalog row:

| Preset | Weight | Floor | Pays each |
|---|---|---|---|
| `classic` | 3 | 10 | 12 Shells, 15 XP |
| `first-three` | 1 | 5 | 4 Shells, 5 XP |
| `quick` | 1 | 2 | 4 Shells, 5 XP |

File it as `docs/requests/table-core-kit--preset-weight-and-floor.md`. **Until it lands**, ship with the row unchanged:
First Catch then works fully and pays nothing below ten commits each. Do not lower the shared floor to 2, because two
quick passes would then pay out as a full game.

- **Notifications (core):** "your turn" on a seat flip only. The second pass flips nothing, so the partner hears once,
  when marks are ready to check.
- **Feed (core):** one line per finished, rewarded partner match, using the final scores, in core's own words: "finished Go
  9×9 — this one goes to Sam, 45 – 36". Feats with `feed: true` may join it. Solo never posts.
- **Stats (core):** games, wins, draws, best margin, by preset and by who started, Head Start matches counted apart,
  solo by level.
- **`scoreLines`,** full board only: `Stones`, `Water`, and `Light's head start` (`komi` for light, 0 for dark; omitted
  when 0). The card adds the totals row. First Catch: one line, `Stones caught`.

---

## 8. Juice and delight

| Moment | Look | Sound and haptics |
|---|---|---|
| A stone lands | kit `place`, plus one ring of ripple from the crossing, 320 ms; the mover's paw for the partner | `place`, light tap |
| One stone lifted | rises 12 units and fades, leaving a bubble ring | `pop` |
| Several lifted | outward from the new stone, spread over at most 300 ms, each `pop` a touch higher, silent after the sixth; `floatText('+5')` from five up | `pop` run; `splash` and a medium tap from five up |
| A group reaches one breath | its triangle mark appears with one 300 ms swell. Never repeats | none |
| A pass | one slow ripple over the whole pool, 500 ms | `whoosh`, soft |
| Marking a group | cross draws in 120 ms and the water shade changes at once | `tap` |
| The count | shade sweeps in from the corners, 900 ms, while the strip's two totals count up together | soft `tick` each tenth crossing |
| First Catch won | the caught stone lifts slowly (400 ms) with a bubble | `success`; `win` only on the winner's phone |

- **First 30 seconds.** Tapping **Try the Tide** on the First Catch card starts a game with an empty pool. The first tap
  shows a ghost and "4 breaths", which teaches the idea before a rule has been read. The first time any group reaches one
  breath, the triangles appear. Most first games end inside three minutes with one satisfying lift.
- **After a month.** The Head Start row moves with the couple's skill; the pool shade makes close games feel close;
  sprung traps and exact draws are rare enough to be told about in the feed; the move log lets either partner scroll
  back to where it turned.
- **Restraint.** Nothing idles on the board. No comment on a bad move, no sound for a ghost, no alarm when a group is in
  danger. The rough count is never offered, only available.

Catch-up budget: a commit has at most three events. The longest is a stone, a large lift and the count: under 1.7 s, and
the shell's watchdog allows 2.55 s.

---

## 9. Accessibility and settings

- **Never by colour alone.** Dark has a ring, light has a dot, in every piece style. Danger is a triangle, caught is a
  cross, water is a ring-square or a dot-square, the newest stone has a solid diamond.
- **Targets.** 36.4 px between crossings at 360 px, larger on wider phones. That is under the domain's 40 px, so every
  stone is previewed and none is ever placed by one tap. All buttons are 44 px.
- **Fits.** 416 px of 436 px at 360 × 640. No horizontal scroll at 360 px. With large text the strip may wrap to two
  lines; the action row then keeps its height and the board shrinks by at most 12 px.
- **Keyboard and screen reader.** The board kit's cell buttons and arrow keys. Labels from 6.4. The shell's live region
  reads each `describe` line. On entering `mark` or `agree`, focus moves to the first ActionRow button, and the count is
  announced once.
- **Reduced motion.** No ripple, rise or sweep: stones and shade cross-fade in 150 ms and totals appear at once.
- **Comfort (shell):** animation speed, learner hints, play forced moves, board and piece looks
  (`comfort: { looks: BOARD_LOOKS }`). "Never confirm" has no effect in this game; the double tap is the fast way. This
  module adds no setting of its own.
- **Both themes.** Strip, buttons and dashes use semantic tokens. Water shade uses the current piece style's body
  colours at 40 % with a `line` outline, and must be told apart on all three board looks.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs table-go` is clean and every vector in 11.3 passes.
2. Enemy stones are lifted before the new stone's own breaths are checked (G5, G6); a breathless stone that catches
   nothing is refused with its line and changes nothing.
3. Simple ko (G4) and the longer three-move cycle (G8) are both refused on the full board, and G4's crossing is allowed
   again after a move elsewhere.
4. Tapping a crossing shows a ghost, a ring on exactly the stones that will be lifted, and the right breath count.
   Nothing is stored until **Play** or a second tap.
5. The first pass offers the partner a choice; the second opens marking on the same phone with no notification to the
   other.
6. In marking, a tap takes a whole group, the shade and totals follow at once, and sending passes the turn. The partner
   can agree or play on, and cannot edit.
7. **Play on** restores the position with the partner who chose it to move. After two of them the next double pass
   counts every stone as it stands.
8. The final count shows stones, water and light's head start, and they add up to the scores on the card, in the move
   log and in the feed (G9: 44 – 44, a draw).
9. First Catch ends on the first lifted stone (or the third), never shows Pass, Rough count or a marking step.
10. Head Start 2, 3 and 4 put stones on the listed crossings, light moves first, and light's head start is 0.
11. Rough count is off when a match opens, is never sent to the partner, starts its text with "Roughly", and never
    blocks a frame for more than about 8 ms per slice.
12. Solo works in flight mode at all three levels in all three presets. The Tide passes when the pool is settled and
    never passes while it can still pick up a clearly caught group.
13. Dark, light, caught, danger and both kinds of water can be told apart in a greyscale screenshot, in both themes.
14. At 360 × 640 strip, board, action row and primary button are all visible with no scrolling, in every phase.
15. A full game of 243 turns ends by itself; 200 random games end within 249 commits; the state stays under 6 KB.
16. Reduced motion and speed Off show final positions at once and never leave the screen stuck.
17. **Two phones, First Catch.** Sam starts First Catch while Robin's app is closed. Robin gets one "your turn" item,
    opens it, sees the stone land in Catch-up. They play C1. Both phones show the same winner within a second and the
    word "lost" appears on neither.
18. **Two phones, full board.** They play G10 in a Classic match. After the second pass only Robin's phone can mark.
    Robin marks e8 and sends. Sam sees the cross, the shade and 44 – 44, and chooses Play on; Sam is to move and Robin's
    phone shows no marks. Both pass again, Robin marks e8 again, Sam agrees. Both phones show the same draw card with
    "Shared the pool exactly" and equal totals, also after a reload.

---

## 11. Build notes

### 11.1 Size and files (about 1,000 lines without tests)

```
src/features/table-go/
  feature.ts       manifest                                                             ~20
  App.tsx          <TableGameScreen def={def} />                                         ~4
  def.ts           wiring; the only file that knows every other file                    ~55
  rules.ts         groups, place, posKey, count, engine, explain, describe, codec      ~290
  feats.ts         featsOf, scoreLines, coach                                           ~60
  playout.ts       fast board, quick game, first-to-play record                        ~140
  settle.ts        ownership, likelyCaught, roughCount, sliced runner                   ~70
  bot.ts           candidates, search job, policy, botSpec                             ~130
  bot.worker.ts    serveBot(botSpec)                                                     ~3
  View.tsx         Board, marks, tap handling, playback                                ~150
  parts.tsx        PoolStrip, ActionRow, WaterShade, LiftRings, CaughtCross, door      ~160
  content.ts       every string and the rules pages as data                            ~110
  rules.test.ts, settle.test.ts, bot.test.ts, e2e.play.mjs, README.md
```

```ts
export default defineFeature({
  id: 'table-go', title: 'Go 9×9',
  tagline: 'Eighty-one crossings, one quiet argument.',
  icon: '⚫', load: () => import('./App'),
  keywords: ['go', 'stones', 'capture', 'territory', 'first catch', 'board', 'strategy'],
  order: 230, needsPartner: false,
  shelf: 'board', models: ['versus', 'async-turns', 'realtime'], minutes: [10, 20],
  soloPlay: 'full', offlineSolo: true,
});
```

`def.ts` follows Four §11.2 with: `ruleSpecs` = the three choices; `presets` = all three; `headStarts` = three;
`rulesPages`, `View`, `lobbyTop: FirstCatchDoor`, `coach`, `scoreLines`, `feats: (final) => featsOf(final)`;
`bot: { connect, levels: ['ripple','swell','surge'], card: (l) => levelCard(botSpec, l), lines: TIDE_LINES }`; `comfort: { looks: BOARD_LOOKS }`; `layout` from 3.3. The worker
is created only here.

Build order: `rules.ts` with G and C vectors → `feats.ts` → `playout.ts`, `settle.ts`, `bot.ts` with tests →
`content.ts` → `parts.tsx`, `View.tsx`, `def.ts` → two-phone script. First Catch is playable as soon as `rules.ts` and
the plain View exist; get it onto two phones before building the marking step.

### 11.2 Easy to get wrong

- Lift, then check own breaths, then check repeats. In that order.
- A repeat is compared with **every** earlier position, including the starting one, and does not consider whose turn it is.
- An empty board belongs to nobody: 81 neutral crossings, light wins 7 – 0 (G12). A region touching no stones is not
  "touching only one side".
- `marks` are cells of whole groups **on the current board**. Clear them on Play on.
- `turn` does not change on the second pass, and does not change on Play on.
- The same proposal sent twice commits (shell rule). In marking, call `propose` only when the set really changed, never
  from an effect that can run twice.
- Seat is not tone. Everything stored is by seat; only the View, the count's `komi` and the words "dark" and "light" use
  `dark`.

### 11.3 Pure-logic tests

Seat 0 starts and is dark unless stated. `-` is a pass. A test helper `play('a9 b9 -')` converts names to moves. All
vectors were produced by a reference implementation of section 4.

| # | Moves | Expected |
|---|---|---|
| G1 corner | `a9 b9 e5 a8` | light lifts a9; `caught [0,1]` |
| G2 middle | `e6 e5 d5 a1 f5 b1 e4` | dark lifts e5; `caught [1,0]`, seat 1 to move |
| G3 breathless | `b9 e5 a8`, then light a9 | refused, `breathless` |
| G4 ko | `d6 e6 c5 f5 d4 e4 e5 d5` | light's d5 lifts e5; dark e5 is refused, `repeat`. After `a1 a2`, e5 is legal and lifts d5: ply 11, `caught [1,1]`. After `- a2` instead, e5 is legal too |
| G7 sprung trap | `a7 a8 b7 b8 c8 e5 c9 e4 a9 b9 a9` | light's b9 lifts a9; dark's a9 then lifts a8, b8, b9; `caught [3,1]`, `sprung [true,false]` |
| G8 longer cycle | `b8 c8 a8 d8 e5 d9 e4 b9 - a9 c9` | dark's c9 lifts a9, b9; light b9 is refused, `repeat`: it would bring back the board after turn 8, three boards ago |
| G9 draw | `WALL - -`, mark none, agree | dark 44 (9 stones, 35 water), light 44 (9 + 28 + 7); draw, reason `count` |
| G9 variants | the same with komi 6.5, 7.5, 0 | dark by 0.5; light by 0.5; dark by 7 |
| G10 caught stone | `WALL - e8 - -` | phase `mark`, seat 1. None caught, agreed: light wins 45 – 9 with 34 neutral. e8 marked, agreed: 44 – 44 |
| G10 play on | after marks, `on` | seat 0 to move, `passes 0`, `marks null`, `playOns 1`, ply still 22. Then `- -`, mark, `on`, `- -`: over at ply 26 with no marking step, light 45 – 9 |
| G12 empty | `- -`, mark none, agree | light wins 7 – 0, 81 neutral |
| G13 one stone | `e5 - -`, mark none, agree | dark wins 81 – 7, margin 74, feat `half-pool` |
| C1 | First Catch to 1: `e5 e6 d6 a1 f6 a2 e7` | dark wins on turn 7, reason `catch`, margin 1 |
| C2 | First Catch to 3: G7's moves | dark wins on turn 11, `caught [3,1]`, margin 2, feat `sprung` |
| C3 | First Catch to 3: `e1c6i3c1f5e2a1g1a5b2d1d7b1f1c2c3i6d2b3c1` (two characters a move) | light wins on turn 20 by lifting three at once, `caught [1,3]` |

`WALL` = `a5 a4 b5 b4 c5 c4 d5 d4 e5 e4 f5 f4 g5 g4 h5 h4 i6 i5`.

- **G14, a whole game** (two characters a move, `-` a pass), then mark none, agree:
  `f6f5e8d4d6b3e4e6e5e3g3f4d5c5f3e7d3g6e2d7f7i6g5f8g7g4h4c6c8c7c4b4g8f9h9g9e9g2i8f9f1f2h2g1e1a9a2h1b9i3b7f8d8h5c9c3b5i1d4a7a8h8g9f9b6c7i9d7b8e7f8h7i7a6c6h6e6c7d7a5f5i5a4a7a6--`
  → ply 87, `caught [26,0]`, `best [6,0]`; stones 43 and 16, water 11 and 0, 11 neutral; dark wins 54 – 23, margin 31;
  feats `netful` (6) and `untouched`.
- **G5, catching beats breathless** (hand-set; dark on c9, b8, a7; light on b9, a8): dark a9 is legal and lifts both.
  Light a9 in the same position is refused.
- **G6, two groups at once** (hand-set; dark on d7 e7 f7, c6 g6, d5 e5 f5; light on d6 and f6): dark e6 lifts both light
  stones though it had no empty neighbour.
- **Head Start:** `{ forSeat: 1 }` with 2, 3, 4 → stones on g7 c3; + g3; + c7. `dark 1`, seat 0 to move, komi 0. Two
  stones, then `- -`, none caught, agreed: seat 1 wins 81 – 0.
- **Forced pass** (First Catch to 3; light on every crossing except a9 and i1; dark to move): the only legal move is a
  pass and `forced` returns it. Light can then play only a9 or i1. After light a9, dark i1 lifts all 80. The same board
  with `passes: 1` and `caught [2,2]`: dark's forced pass ends it in a draw, reason `still`; with `[2,1]` dark wins.
- **Position key:** empty board is 21 × `#`; changing any one cell changes the key; no key contains `"` or `\`; a match
  that straddles two keys in `seen` is not a repeat.
- **Marks:** listing two cells of one group gives the same state as listing one; order does not matter; `canonDead` returns
  the lowest cell of each group, ascending; `decode(encode(m))` equals `m` for every canonical move; an empty crossing throws.
- **Contract:** wrong seat, wrong phase, occupied, off-board, fractional and after-the-end moves throw the lines in 4.9;
  `explainIllegal` is `null` exactly for moves `apply` accepts; `apply` works on a deep-frozen state; `describe` is
  never empty.
- **Fuzz:** `fuzzSelfPlay` with 200 Classic games, 100 with 4 stones, `maxCommits: 249`; and 300 each of First Catch to 1
  and to 3, `maxCommits: 180` (the longest reference games took 247, 247, 73 and 82 commits; about one Classic game in ten
  hit the turn cap, which exercises `long`). After every commit: stones on the board = Head Start stones + stones
  placed − stones caught; every group has a breath; in Classic no two recorded positions are equal; `toMove` is null
  exactly when `over`; when counted, stones + water + neutral = 81.
- **`settle`:** dark on all of row 7, light on all of row 6 and on e8 → `likelyCaught` returns exactly e8 for five
  different seeds. Same board and same seed → same answer.
- **Bot:** every level returns a legal move in 200 random positions of each preset; takes a winning catch in First Catch;
  never fills its own eye on the full board; passes after my pass when it wins as the board stands; `agree` is refused
  when I mark a clearly living group of the Tide's. Swell beats Ripple in at least 8 of 10 seeded full games.

### 11.4 Kit assumptions and fallbacks

| # | Assumption | If it does not hold |
|---|---|---|
| A1 | With `layout.multiStep` the shell skips its `legal` check, because `legal` may be a sample (Shell §4.6). | List `dead: []`, each single group and the `likelyCaught` set as the only marks, and drop free marking. |
| A2 | `primaryLabel` may be a function of the view. | Use the fixed label "Confirm". |
| A3 | `propose(m, { direct: true })` commits at once under every policy. | Propose normally; the primary button then confirms Pass, Agree and Play on. |
| A4 | Core notifies only when the seat to move changes. | Core's stated behaviour. File a request; do not change the marking order. |
| A5 | `Board` takes `tones`, `piece`, `underlay`, `overlay`, `reserve`, `anim`, and points as cells. | Draw stones with `renderToken`; put shade, rings and crosses in one absolutely placed SVG over the board. |
| A6 | `lobbyTop` and `coach` exist on the def. | Drop the door; put its two lines first on rules page 2. |
| A7 | The bot kit's exported types are enough for a custom `Strategy`. | Return the whole search from `ruleBased` as a scored list. It then runs in one step, so keep `rollouts` at 150 or less for the on-page fallback. |
| A8 | Per-preset weight and floor in the catalog (section 7). | First Catch is unpaid below ten commits each. Everything else works. |
| A9 | Core uses `toMove(setup(…))`, so Head Start may override who starts. | The shell's "Who starts" is ignored with Head Start; say "Light goes first" in the option's caption. |

### 11.5 Risks

- **Marking confuses people.** It is the hardest screen in the game. Watch someone who has never played use it. If they
  stall, open it with Suggest already applied before adding any explanation.
- **Suggest can be wrong,** above all about lone stones in large open water, where quick games cannot tell. The words
  "just a guess", the partner's check and Play on are the safety net. Never apply it silently.
- **The Tide is weak at long fights** and says so. Do not spend the session on strength; the three levels are ordered
  and that is enough.
- **Search time on phones** is unmeasured. Check Surge on a slow phone early. If it always hits the box, lower
  `rollouts` for all levels together rather than raising the box.
- **36 px crossings.** If previews are often moved before Play, turn on the kit's loupe for this board when it ships.
- **Marks on top of marks.** Danger triangles, the newest-stone diamond and lift rings can meet in a busy corner. Check a
  dense midgame at 360 px in all three looks; drop triangles from the enemy's groups first.

### 11.6 v1 and later

**v1:** Classic, First Catch and First to three; partner (apart and together) and solo at three levels; Head Start;
marking, agreeing, playing on; the drawn count; Rough count and Suggest; First Catch door; feats; six rules pages; all
tests in 11.3.

**Later, in this order:**

1. Us vs the Tide and one-phone, when core and shell switch those modes on; only the strip words differ.
2. "Set a snare": small original capture puzzles, one a day, made for this board. Needs its own content pass.
3. Stepping through a finished game with stone numbers, using core's `stateAt`.
4. An Our Rules toggle to switch Rough count off for both.
5. 13×13, which needs the kit's loupe and larger position keys; bump `version`.
6. Territory counting, for couples who learned that way. Playing on is no longer free there, so 4.6 needs rework.

`e2e.play.mjs` outline: A opens the lobby, `shot('door')` → First Catch with B while B is on the home screen → whichever
phone has the turn plays C1 through `data-tb-cell`, asserting one ghost and "4 breaths" on the first tap → the same
winner on both, `shot('first-catch')` → new Classic match → play G10, asserting after the second pass that only the
marker has **None are caught** → tap e8, `shot('marking')`, send → the other phone asserts 44 – 44 and both buttons,
`shot('agree')` → Play on, assert no crosses on either → `- -`, mark e8, Agree → the same draw card on both,
`shot('count')` → on A, First Catch against Ripple, one move, expect a reply within 3 s, `shot('solo')`.

---

## Changes

After the first version, 26 December:

- `encode` writes `dead` as given; `canonDead` makes marks canonical before they are proposed (4.9, 11.3). The old rule broke
  core's round-trip law.
- Feat `untouched` reads "Kept every stone"; its id is unchanged.
- Presets have kinds; `layout.ownSounds`; bot `card` and `lines`; hints for moves that are not stones (3.2, 3.3, 6.3, 11.1).
- Feed wording is core's (7).
