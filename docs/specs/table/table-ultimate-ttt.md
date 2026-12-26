# Ultimate Tic-Tac-Toe — `table-ultimate-ttt`

Kind: feature · Size: S · Priority: 2 · Depends on: `table-core-kit`, `table-shell-kit`, `table-bot-kit`,
`table-board-kit`
Route: `/f/table-ultimate-ttt` · Folder: `src/features/table-ultimate-ttt/` · Domain overview:
`docs/specs/table/_overview.md` (cited as **Overview §n**) · Reference module: `table-four-in-a-row.md`
(cited as **Four §n**; copy its file layout and wiring).

Precedence: where this file and a kit's spec or `docs/PLATFORM.md` disagree on a call name or a prop, the kit and
the platform win; the rules, shapes, numbers and copy here still hold. Section 11.4 lists every kit assumption with
its fallback, so nothing here blocks on a question.

Originality: this is a traditional pencil game under its generic name. The picnic blanket, the stitched marks, the
art and all text below are ours. Never draw it as black X and O on white paper.

Words. **Square**: one of the 81 places. **Board**: one of the nine small 3 × 3 boards. **Blanket**: all nine boards
together. **Closed board**: one that is won or full. **Send**: the rule that your square decides the board your partner
plays in next. **Free choice**: your partner was sent to a closed board, so any open board will do. Players only ever
read "square", "board", "blanket" and "closed". Sample names: **Sam** (phone A, seat 0) and **Robin** (phone B, seat 1).

Numbers marked *measured* come from a throwaway reference engine of section 4, checked with the core kit's
`fuzzSelfPlay` and played with the bot kit's real `alphaBeta`. They describe computer play, not people.

---

## 1. Summary and fantasy

A picnic blanket with nine patches is spread on the Driftwood Table, and each patch is a little game of three in a row.
You take turns stitching your mark. The catch is lovely and mean: **the square you choose is the board your partner must
play in next.** Stitch the top right square of any board, and Robin has to play in the top right board. Win a board and
your mark is embroidered across the whole patch. Win three boards in a row and the blanket is yours.

It works for two because every move is a small act of hospitality or mischief. You are never only asking "where do I
want to go?" but "where am I sending you?" The most painful moment is a winning square that hands your partner
something better, and both of you see it at once.

- **First thirty seconds.** One bright board, eight dimmed. Tap a square: your mark appears as a loose thread, and a
  dotted line runs to the board it would send Robin to, with the words "Sends Robin to the top right board". The whole
  rule is taught by that one line. Press Play and the thread pulls tight.
- **After a month.** You stop playing for boards and start playing for tempo: starving a corner, making a board
  poisonous to be sent to, giving away a patch that no longer matters. The Tide at Surge punishes careless sends. A game
  that fills all 81 squares is possible and very rare; you will both remember it. Six blankets keep the table fresh.

---

## 2. Modes and two-player model

Versus, turn-based, perfect information, no luck. The seed chooses only the blanket's pattern.

| Mode (`TableMode`) | Seats | v1 | When the partner is away |
|---|---|---|---|
| `partner` | Sam vs Robin, two phones | yes | Async turns: play, leave, get one "your turn" later. |
| `solo` | me vs the Tide | yes | Fully offline, three levels. Never posted to the feed. |
| `tabletop` | Sam and Robin on one phone | when core's `TABLE_CAPS.tabletop` turns on; no code here | Not applicable. |
| `team` | Sam and Robin share a side against the Tide | when `TABLE_CAPS.team` turns on; text only (11.6) | Each visit is one of our moves and the Tide's reply. |

### 2.1 What each partner sees and does

| Moment | Sam (just played) | Robin |
|---|---|---|
| Choosing | Sam's board is bright. A tap shows a loose mark, the dotted send line and the strip's sentence. Play commits. | App closed: nothing. App open: the turn bar says it is Sam's go; the board Sam must play in is outlined. |
| Sent | Mark pulled tight. The strip says "Robin is playing in the top right board". | Closed: exactly one "your turn" notification. Open: the mark is stitched in within about a second, the destination lights up, the squares go live. |
| Coming back | — | Catch-up plays Sam's one move, the send line draws, "You're playing in the top right board". |
| A board is won | The big mark is embroidered on both phones. | Same. |
| End | The same result card on both phones. | Same. |

- **One square is one commit**, and every commit passes the turn. Core writes it with compare-and-set on
  `table-ultimate-ttt.matches/{id}` plus one turn document. This module writes nothing itself.
- **No hidden state**: no private or sealed documents and no `viewFor`. If core later switches on ghosts, the partner's
  loose mark is shown as decoration and nothing depends on it.
- **Two phones at once.** Only one seat can ever move, so a clash is a double tap, two devices of one member, or an undo
  crossing a reply. Core's compare-and-set settles it and the shell says the table moved on.
- **Partner offline.** The move is stored and the turn waits. Mover offline: the shell keeps the move as a proposal and
  sends it on reconnect. No clocks anywhere.
- **Length, honestly.** Bot games ran about 50 to 60 marks in total (*measured*: average 53 to 58, from 39 to 73), so
  about 25 to 30 turns each. Together that is one cup of tea. One move per visit makes it a slow letter game, which is
  fine: the board you must play in is always stated, so nobody has to remember where they were.

---

## 3. Screens and flows

Lobby, new-match sheet, frame, turn bar, caption strip, Catch-up, move log, result card, rules sheet and Comfort sheet
are the shell's. This module supplies their data (section 6) and one component, `View`.

### 3.1 Lobby and new-match sheet (shell)

- **Lobby:** matches in progress, head-to-head, New game, Practise against the Tide, rules card.
- **New-match sheet:** mode (Partner or Solo), preset (Classic, Most Boards), Our Rules with one toggle ("Most boards
  breaks a tie"), who starts, an optional friendly stake, and the level for Solo.
- **Empty, loading, unpaired, error:** shell-owned. An unpaired member can use Solo at once (`needsPartner: false`).

### 3.2 Match screen: the `View`

Purpose: know at a glance where I may play, pick a square, see where it sends my partner, commit.

```
  ┌───────────── shell header ─────────────┐
  │ Sam 2         turn bar         1 Robin │   shell: boards won, from `scores`
  ├────────────────────────────────────────┤
  │ [+] You're playing in the         ▫▫▪  │   SendStrip, 36 px (ours): my mark, one sentence,
  │     top right board               ▫▫▫  │   and a 27 px mini blanket with the board lit
  │ ┌──────────╥──────────╥──────────┐     │
  │ │ dimmed   ║ dimmed   ║  BRIGHT  │     │   9 × 9 Board, 328 px wide, 34.7 px squares
  │ │          ║          ║  · + ·   │     │   three-by-three seams between boards
  │ ╞══════════╬══════════╬══════════╡     │
  │ │  won: a  ║ dimmed   ║ dimmed   │     │
  │ │ big mark ║          ║          │     │
  │ ╞══════════╬══════════╬══════════╡     │
  │ │ dimmed   ║ dimmed   ║ full, no │     │
  │ │          ║          ║ winner   │     │
  │ └──────────╨──────────╨──────────┘     │
  │ caption strip (shell)                  │
  │                [ Play ]                │   shell, thumb zone
  └────────────────────────────────────────┘
```

Heights at 360 × 640: strip 36 + gap 4 + board 328 = 368 px, inside the shell's View area of about 436 px. Pass
`reserve={40}` to `Board`.

**Geometry** (`blanketGeometry()` in `geometry.ts`, built once at module level). Units are the board kit's (100 per
square); the outer margin is 8 and each seam is 14:

- `width = height = 8 + 300 + 14 + 300 + 14 + 300 + 8 = 944`. At 328 px a square is `100 / 944 × 328 = 34.7 px`.
- Square id = `board × 9 + cell` (4.1). Its grid position: `col = (board % 3) × 3 + cell % 3`,
  `row = floor(board / 3) × 3 + floor(cell / 3)`. Centre: `x = 8 + 100 × col + 14 × floor(col / 3) + 50`, same for `y`
  with `row`. So columns 0, 3 and 8 are centred on 58, 372 and 886.
- `kind: 'cells'`, each cell `shape: 'square'`, `r: 38`, `w: 100`, `h: 100`, `label` from 6.5, `alt: false`.
- `lines`: inside each board two upright and two level lines, inset 8 units from the board's edge (36 segments). The
  seams are drawn by us.
- `neighbours(id)`: the up-to-eight squares around it on the 9 × 9 grid, across seams.
- No `flip`: "top right" must mean the same thing to both of you.

**Tokens.** One per mark: `{ id: 'm' + id, cell: id, side, kind: side === 0 ? 'twigs' : 'loop' }`, drawn by our
`renderToken`:

| Side | Mark | Drawing in the 100-unit box |
|---|---|---|
| 0 | **Twigs** | Two crossed driftwood twigs, 13 units wide with round ends, 58 units long, a small knot where they cross. Kit ink `dark`. |
| 1 | **Loop** | A ring of rope, radius 27, 13 units wide, with four short diagonal rope ticks. Kit ink `light`. |

A mark belongs to a seat for good, so Sam is always Twigs. `body` and `edge` colours come from `useBoardLook().style`,
so the member's piece style applies. Shape alone tells them apart in greyscale. `MarkArt({ side, px })` is shared by
tokens, big marks, strip and demos; under 30 px it drops the knot and ticks.

**Zones.** Everything about whole boards is ours, because the board kit has no zones:

| Board is | `underlay` (below marks) | `overlay` (one pointer-transparent SVG with the same viewBox) |
|---|---|---|
| Bright: open, and the seat to move may play there | theme ground, plus a dashed stitch border 5 units wide in theme `mark`, inset 5 | — |
| Dimmed: open, not playable now | theme ground | a `ground` wash at 45 % while it is my turn, 20 % while it is not |
| Won | the blanket's patch pattern at 30 % | a `ground` wash at 70 %, then the winner's mark 230 units wide; the winning three squares keep a 6-unit thread through them |
| Full, no winner | diagonal hatching at 15 % in theme `line` | a `ground` wash at 60 % and a small grey button in the middle, 60 units wide |
| Destination of the square I am considering | — | see "Send preview" |

Seams are 14-unit gaps filled with theme `alt` and a running stitch in `line`.

**Send preview**, whenever `p.proposed` is set and nothing is animating. Compute `sendOf(view, move)` (4.6):

- **To an open board:** a dotted line from the considered square to the centre of the destination board, ending in a
  small paw print, and a solid 7-unit outline round that board in the *partner's* tone.
- **To the same board I am in:** no line, only the outline and the paw print.
- **Free choice:** no line. Every board that would be open gets the outline in a 1.2 s slow pulse (static under reduced
  motion).
- **This move ends the match:** no outline. The three boards get a thread through them.

**Marks** passed to `Board`: `last-to` on the newest mark; `ghost` with `side: me` and the token on the considered
square; `ghost` with the partner's side for `p.ghost` when I have no proposal; `hint` on the square of `p.hint` (the shell's lamp in
practice; draw no send line for it); `legal` on playable squares only when
`p.hints && p.interactive && !p.proposed` and there are at most 9 of them (dots on 81 squares are noise). Pass
`loupe={BOARD_CAPS.loupe}` so a finger does not cover a 35 px square.

**`SendStrip`** (36 px, up to two lines of 14 px text). It must not repeat names or the score as numerals. Left: a 20 px
mark in my shape. Middle: the text. Right: a 27 px mini blanket of nine 7 px tiles, `aria-hidden`: lit tiles for where
play goes next, my or partner's tone for won boards, a hollow tile for full ones. The first matching row wins; `{board}`
is a name from 6.5:

| # | Condition | Text |
|---|---|---|
| 1 | `view.over`, reason `line` | "Three boards in a row" |
| 2 | `view.over`, reason `most` | "No three in a row, so most boards wins" |
| 3 | `view.over`, reason `full` or `even` | "Every board is closed and nobody has three" |
| 4 | match ended without `view.over` (called, agreed draw, shelved) | "The blanket's folded for now" |
| 5 | `p.proposed` ends the match by a line | "That's three boards in a row" |
| 6 | `p.proposed` ends the match any other way | "That closes the last board" |
| 7 | `p.proposed`, free choice | "The {board} board is closed, so {partner} can play anywhere" |
| 8 | `p.proposed`, solo, `hints`, and the Tide could win the destination at once | "Sends {partner} to the {board} board, with two in a row waiting" |
| 9 | `p.proposed`, to an open board | "Sends {partner} to the {board} board" |
| 10 | my turn, `ply` 0 | "Start in any square you like" |
| 11 | my turn, `target` set | "You're playing in the {board} board" |
| 12 | my turn, free choice | "Your choice: any open board" |
| 13 | not my turn, `ply` 0 | "{partner} starts anywhere" |
| 14 | not my turn, `target` set | "{partner} is playing in the {board} board" |
| 15 | not my turn, free choice | "{partner} can pick any open board" |

When rows 5 to 9 apply and the move also wins the board it is in, prefix "Takes this board. " except in row 5. Row 8
is never shown in partner matches: spotting it is the game. In `tabletop`, "You're playing" becomes "{turn} is playing".

### 3.3 Interactions

| Input | Result |
|---|---|
| Tap a playable square | `p.propose({ board, cell })`. The shell previews; **Play** commits. |
| Tap another playable square | The preview moves there. |
| Tap the previewed square again | `p.propose` again; the shell treats it as Play. |
| Tap a square in a dimmed or closed board, or a taken square | `p.propose` as well; the shell calls `explainIllegal` and shows the why-line. A preview already showing stays. On `'elsewhere'` the bright board also pulses once. |
| Tap when it is not my turn, or after the end | Same path; the shell owns the line. |
| Keyboard | Arrow keys move the focus, Enter or Space taps (board kit). |

`layout.cellPx` is 34, so core's `confirmPolicy` previews in every mode, also when both of you are present and in solo.
Only a member who chose "never" in Comfort commits on the first tap; for them the send line still draws during playback.

### 3.4 Playing a commit

`usePlayEvents(p.playing, p.onPlayed, run)` with `useBoardAnimator(p.comfort.speed, { until: p.playing })`. While
`p.playing` is set, `p.view` is still the position before the commit. The View keeps `fx`, a small state of which zone
effects have been reached, and clears it when `p.playing` becomes null.

1. `mark`: kit step `{ t: 'place', token, cell, side, kind }`, 200 ms.
2. `board`: kit step `{ t: 'line', cells, side }` for the first line (460 ms), any second line `with: true`; then our
   big mark is stitched in over 350 ms. `tied`: the hatching and the button fade in, 250 ms.
3. `send`: the dotted line runs to the destination and the board lights up, 300 ms. Free choice: all open boards light
   up together. Skipped for a move whose preview I was already looking at (my own commit): only the lights change, 150 ms.
4. `end`: with a line, a thread runs through the centres of the three boards, 460 ms (a second line together with it);
   without one, all the buttons and big marks give one soft pulse. Then hold 250 ms.

`paw` follows board-kit usage A: the partner's otter colours, `'tide'`, or `null` for my own move. The longest batch
(`mark`, `board`, `end`) takes about 1.8 s, inside the shell's watchdog of 2.55 s for three events.

**View states**

| State | Shown |
|---|---|
| `playing` set | The kit's held scene and `fx`. No dots, ghost or preview. |
| Partner's or the Tide's turn | Their board has the stitch border, others the light wash. The newest mark stays ringed. |
| Over | The final blanket with the winning thread, no wash on open boards. The shell's card rises over the lower part. |
| Shelved, called, agreed draw | The position with no bright board and no thread. `view.over` is null here; use `session.outcome`. |
| Loading, missing, error | Shell screens. |

### 3.5 Flows

**A. Apart.** Sam opens New game, Partner, Start. Core picks who starts; say Sam. All nine boards are bright. Sam taps
the middle square of the middle board, sees "Sends Robin to the middle board", thinks again, taps its top right square,
presses Play. Robin gets one notification, later opens it, watches the twigs cross and the line run to the top right
board, and reads "You're playing in the top right board". Until Robin has seen it, Sam may take it back freely.

**B. On the sofa.** Same match, both open. Taps still preview, so the groan arrives before the commit does.

**C. Free choice.** Robin's square points at a board that is already won. The preview outlines every open board and the
strip says why. After Play, Sam's phone shows them all bright: "Your choice: any open board".

**D. Solo.** Practise against the Tide, choose a level. Undo takes back my move and the Tide's reply. Works offline.

**E. After the end.** Result card, feats, Rematch (the previous loser starts). "Look at the board" returns to the
blanket.

---

## 4. Rules and mechanics

### 4.1 Boards, squares, codes

Boards and the squares inside them are numbered the same way, 0 to 8 in reading order. That is the entire trick of the
game: **square `c` points at board `c`.**

```
 0 | 1 | 2
---+---+---
 3 | 4 | 5
---+---+---
 6 | 7 | 8
```

- Global square id: `at = board × 9 + cell`, 0 to 80.
- Move code: two digits, board then square, each plus one: `"53"` is the middle board's top right square.
- `LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]`, used for the small boards and for the
  blanket. Tests rely on this order.

### 4.2 Types

```ts
import type { Seat } from '@/kits/table-core-kit';

export interface UtRules { mostBoards?: boolean }
export interface UtMove { board: number; cell: number }

export interface UtState {
  cells: number[];                   // 81; 0 empty, otherwise seat + 1
  boards: number[];                  // 9; 0 open, 1 or 2 = won by seat 0 or 1, 3 = full with no winner
  target: number | null;             // the board the seat to move must play in; null = any open board
  turn: Seat;                        // after the end it stays on the seat that made the last move
  first: Seat;
  ply: number;                       // marks so far, 0–81
  made: [number, number];
  won: [number, number];             // small boards won, by seat
  behind: [number, number];          // the most boards each seat has ever trailed by
  last: { board: number; cell: number; seat: Seat } | null;
  blanket: number;                   // 0–5, looks only
  mostBoards: boolean;
  over: null | { winner: Seat | null; reason: 'line' | 'most' | 'full' | 'even'; lines: number[][] };
}

export type UtEvent =
  | { t: 'mark';  seat: Seat; board: number; cell: number }
  | { t: 'board'; seat: Seat; board: number; lines: number[][] }                   // lines of squares 0–8
  | { t: 'tied';  board: number }
  | { t: 'send';  seat: Seat; board: number | null; closed: number | null }        // seat = who plays next
  | { t: 'end';   winner: Seat | null; reason: 'line' | 'most' | 'full' | 'even'; lines: number[][];
                  won: [number, number] };
```

The state is well under 1 KB of JSON. `apply` copies every array it changes and never mutates its input.

### 4.3 The engine (`rules.ts`), `TableGame<UtState, UtMove, UtEvent, UtRules>`

| Member | Behaviour |
|---|---|
| `id`, `version` | `'table-ultimate-ttt'`, `1` |
| `setup(rules, seed, ctx)` | Empty arrays, `target null`, `turn = first = ctx.firstSeat`, `blanket = nextInt(seed, 6)[0]`, `mostBoards = rules?.mostBoards ?? false`. |
| `toMove(s)` | `s.over ? null : s.turn` |
| `legalMoves(s, seat)` | `[]` if over or not this seat's turn. Otherwise every empty square of `target`, or of every open board when `target` is null, in ascending global id. |
| `apply(s, m, seat)` | 4.4 |
| `outcome(s)` | from `s.over`: `{ kind: 'win', winner, reason }` (with `margin: |won[0] − won[1]|` when the reason is `most`) or `{ kind: 'draw', reason }` |
| `scores(s)` | `s.won`, so the turn bar and the notification show boards won |
| `forced(s, seat)` | the only legal move when there is exactly one, else `null` |
| `explainIllegal`, `describe`, `encode`, `decode` | 4.7. `decode` throws on anything but two digits 1–9. |

### 4.4 A move, step by step

1. **Reject** in this order: match over; not this seat's turn; not a whole-number board and square from 0 to 8;
   `target` set and the board is another one (`elsewhere`); the board is closed (`closed`); the square is taken
   (`taken`). Throw `IllegalMoveError` with the sentence from 4.7.
2. Write `seat + 1`. `ply += 1`, `made[seat] += 1`, `last = { board, cell, seat }`. Emit `mark`.
3. **Small board.** `lines` = every entry of `LINES` that contains `cell` and is all this seat's. If there is at least
   one: `boards[board] = seat + 1`, `won[seat] += 1`, update `behind` for the other seat with
   `max(behind, won[seat] − won[other])`, emit `board`. The board is closed for good, even with empty squares.
   Otherwise, if its nine squares are taken: `boards[board] = 3`, emit `tied`.
4. **Blanket.** Only if step 3 won a board: `lines` = every entry of `LINES` that contains `board` and is all this
   seat's. If there is at least one, `over = { winner: seat, reason: 'line', lines }`. Full boards count for nobody.
5. **Everything closed.** If not over and no board is open: with `mostBoards` and unequal `won`, the seat with more
   boards wins (`most`); with `mostBoards` and equal `won`, a draw (`even`); without it, a draw (`full`). `lines` is `[]`.
6. If over: emit `end`; `target = null`; `turn` stays. Stop.
7. **Send.** `turn = other`. `target = boards[cell] === 0 ? cell : null`, read **after** step 3. Emit
   `send { seat: other, board: target, closed: target === null ? cell : null }`.

Every commit therefore has two or three events: `mark`, perhaps `board` or `tied`, then `send` or `end`.

### 4.5 Edge cases, decided

| Case | Rule |
|---|---|
| First move | Anywhere on the blanket, including the middle of the middle board. |
| My move wins or fills the very board it points at | That board is now closed, so my partner has free choice (vectors U4, U6). |
| Sent to a board won long ago, with empty squares left | Free choice. Nobody ever plays in a won board. |
| One mark completes two lines in a small board | One board won; both lines are drawn. |
| One won board completes two lines of boards | One win; both threads are drawn; feat `two-ways`. |
| The last open board is won and makes a line | `line` wins before the "everything closed" check, also under Most Boards. |
| Free choice with one board open | `target` is null and every legal square is in that board. The strip still says "any open board". |
| Exactly one legal square | `forced` returns it; core plays it after 600 ms if the member allows auto-play. |
| Neither side can make three in a row any more | Play on. It is rare and short: in 5,000 random games it happened in 391, with 1.8 marks left on average (*measured*). Partners can agree a draw from the menu. |

Shortest possible match: 17 marks, 9 by the winner (U1). Longest: 81.

### 4.6 Pure helpers the View and bot use (exported from `rules.ts`)

- `sendOf(s, m)`: `{ kind: 'board', board } | { kind: 'free', closed } | { kind: 'end', reason, lines }` plus
  `takes: boolean` (this move wins its board). Implemented by calling `apply` and reading the events, so the preview can
  never disagree with the rules. Returns `null` for an illegal move.
- `canTakeAt(s, board, seat)`: does `seat` have two in a line with the third square empty in that open board?
- `lineThrough(values, value, index)`: the entries of `LINES` containing `index` that hold only `value`.
- `featsOf(final)` (4.9).

### 4.7 Text (`content.ts`, called from `rules.ts`)

`describe(e, names)`; `N` = `names[e.seat]`, board and square names from 6.5:

| Event | Line |
|---|---|
| `mark` | "N marks the {square} square of the {board} board." |
| `board`, one line | "N takes the {board} board." |
| `board`, two lines | "N takes the {board} board with two lines at once." |
| `tied` | "The {board} board is full. Nobody takes it." |
| `send`, to a board | "N plays next in the {board} board." |
| `send`, free choice | "The {closed} board is closed, so N can play anywhere open." |
| `end`, `line` | "Three boards in a row for {winner}." |
| `end`, `most` | "No three in a row, and {winner} has more boards, {a} to {b}." |
| `end`, `full` | "Every board is closed and nobody has three in a row. A draw." |
| `end`, `even` | "No three in a row, and the boards are level. A draw." |

`explainIllegal(s, attempt, seat)`, `null` exactly for legal moves:

| Reason | Line |
|---|---|
| `elsewhere` | "The last mark went in a {target} square, so this turn is in the {target} board." |
| `closed`, won | "That board is already won. Any glowing board will do." |
| `closed`, full | "That board is full. Any glowing board will do." |
| `taken` | "There's already a mark in that square." |
| `turn` / `over` | "Not your go just yet." / "This one's finished." |
| anything else | "That isn't a square on the blanket." |

### 4.8 The Tide (`bot.ts`)

The catalog suggests Monte Carlo. The bot kit does not export it yet, and the brief allows a shallow alpha-beta, which
turned out to be strong enough. Use the kit's `alphaBeta({ evaluate, order })`.

`evaluate(s, seat)`, whole numbers, exactly antisymmetric:

```ts
const PLACE = [12, 9, 12, 9, 16, 9, 12, 9, 12];   // how much a board matters
const CELL  = [ 3, 2,  3, 2,  4, 2,  3, 2,  3];
const SMALL = [0, 2, 12, 0];                      // 0, 1, 2 of mine in a small line with none of theirs
const BIG   = [0, 30, 130, 0];                    // the same for lines of boards
```

- Won board `b`: ± `PLACE[b] × 8`. Full board: 0.
- Open board `b`: `p` = Σ ± `CELL` over its marks + Σ ± `SMALL[k]` over its unmixed lines; add
  `Math.trunc(p × PLACE[b] / 12)`. Use `trunc`: `Math.round` breaks the antisymmetry on halves.
- Lines of boards: skip a line that holds a full board; otherwise ± `BIG[k]` for unmixed lines.
- Free choice is worth 25 to the seat that has it (`target === null && ply > 0 && !over`).

`order(s, moves)`: on the empty blanket return only `55 51 52 11 12 13 15 16 19 21 22 24 25 27 28`, which covers every
opening up to symmetry (the first search pass cannot be interrupted). Otherwise score each move and sort, highest
first: `CELL[cell]`, +100 if it wins its board, +40 for each of their two-in-a-lines it blocks, +4 for each line with
one of mine and none of theirs, −30 if it points at a closed board. Ties keep ascending id.

| Level | depth | timeBoxMs | other fields | Character |
|---|---|---|---|---|
| Ripple | 2 | 250 | kit defaults | Sees what you could do next, slips about one move in four. |
| Swell | 3 | 500 | kit defaults | Takes boards and blocks, careless about where it sends you later. |
| Surge | 6 | 900 | kit defaults | Plans its sends three moves of yours ahead. |

*Measured* with these numbers and slips and noise at the kit's defaults: Swell beat Ripple 51–3 with 6 draws, Surge beat
Ripple 19–0 with 1 draw, Surge beat Swell 24–1 with 5 draws. Surge's search took about 130 ms on average and 660 ms at
worst on a busy development machine and always finished. A phone is slower, so it will sometimes stop at its box and
play depth 5; that is fine. No `disclosures` are needed: every weakness is in the tuning.

### 4.9 Feats (`featsOf(final)`), rarest first

None for a match that ended without `over`. The result card shows at most three; core may post the first with
`feed: true`.

| id | Condition | Line | seat | feed | Seen in bot games (*measured*) |
|---|---|---|---|---|---|
| `every-square` | `ply === 81`, any result | "All 81 squares stitched" | none | true | 0 of 900 |
| `two-ways` | reason `line`, two or more lines | "Two rows of boards with one stitch" | winner | true | 2–3 % of wins |
| `shut-out` | reason `line`, the other seat won no board | "Not one board given away" | winner | false | 0–4 % |
| `comeback` | has a winner and `behind[winner] ≥ 2` | "Won it from {n} boards behind" | winner | true | 10–14 % |
| `slant` | reason `line`, a line is `[0,4,8]` or `[2,4,6]` | "Right across the blanket, corner to corner" | winner | false | 17–21 % |

"Not one board given away" praises the winner and never names the other player.

### 4.10 Undo, draws, calling it

Core's ladder with no exceptions: free until seen, the live chip, then an Oops request where core offers it. Solo undo
takes back my move and the Tide's reply. Draw offers, "Call it" and the Back Shelf are core's.

---

## 5. Data model

This module **writes no documents of its own**. Core stores everything in collections named for this module.

| Collection / channel | Writer | Shape | Private | Write mode |
|---|---|---|---|---|
| `table-ultimate-ttt.matches/{id}` | core | core's match payload with `game: UtState`, `rules: UtRules`, `presetId: 'classic' \| 'most-boards'` | no | compare-and-set |
| `table-ultimate-ttt.turns/{id}.{nnnn}` | core | turn document; the move is the two-digit code | no | create |
| `table-ultimate-ttt.solo/{member}.{slot}` | core | solo document with `UtState`, move codes and the level | **yes**, cached offline | set |
| `table-core-kit.results/{id}` | core | result record; `feats` are ids from 4.9, `scores` are boards won | no | once |
| `table-core-kit.rules/table-ultimate-ttt` | core | Our Rules: `{ mostBoards }` | no | merge |
| core's live channel | core, only when ghosts are on | `UtMove \| null` | n/a | never stored |

The engine state after `53 34` (Sam starts; Robin was sent to the top right board and played its left square, which
sends Sam to the left board), arrays shortened:

```json
{ "cells": ["… index 21 is 2, index 38 is 1, all others 0 …"], "boards": [0,0,0,0,0,0,0,0,0], "target": 3,
  "turn": 0, "first": 0, "ply": 2, "made": [1,1], "won": [0,0], "behind": [0,0],
  "last": { "board": 2, "cell": 3, "seat": 1 }, "blanket": 4, "mostBoards": false, "over": null }
```

Not stored: the considered square, `fx`, the warm-up board, the bot's search. No settings of our own.

---

## 6. Content needed

All in `content.ts` as plain data: about 60 strings. Tone: a cosy game night; second person; never gloating.

### 6.1 Rules pages (five; title ≤ 32 characters, body ≤ 320)

Demos are small components in `demos.tsx`, 328 × 200 px or less.

1. **"Warm up: three in a row"** — "Tap a square to stitch your mark. Three in a row, across, down or on the slant, wins
   a board. If it fills up first, nobody takes it. Have a go: here you can play both sides."
   Demo **`WarmUp`** (live): one 3 × 3 board with 56 px squares. Taps alternate Twigs and Loop. A line pulls tight and the
   board clears after 1.2 s; a full board clears too.
2. **"Your square sends them"** — "Now put nine boards on one blanket. The square you pick decides where your partner
   plays next. Pick a top right square and they must play in the top right board. Then their square sends you."
   Demo **`SendDemo`** (live): a 180 px blanket. Tapping any square of the middle board draws the line and lights the board
   it points at. Untouched, it steps through three squares by itself every 1.6 s.
3. **"Closed boards"** — "A board closes when somebody wins it or it fills up. Nobody plays there again. If you are sent
   to a closed board, lucky you: play in any open board you like." Demo: the position after U3 (11.3), all open boards
   bright.
4. **"Three boards take the blanket"** — "Win three boards in a row and the match is yours. A full board counts for
   nobody. If every board closes without three in a row, it's a draw. With Most Boards switched on, whoever won more
   boards takes it instead." Demo: U1's final position with its thread.
5. **"Think one square ahead"** — "The best square is not always the one that wins a board. Look at where it sends your
   partner first. Sending them somewhere closed is generous, because then they choose. The dotted line shows you before
   you play." Demo: a winning square whose dotted line leads to a board with two Loops in a row.

### 6.2 Coach lines (six)

The shell calls `def.coach(view, me)` when I hesitate, so it needs a rule. First match: over → null; I have won no board, the partner
has none, and `ply < 2` → line 1; `ply < 4` → line 2; `target` is null and `ply > 0` → line 5; one of my legal squares takes a board →
line 4; otherwise line 3 when `ply % 4 < 2`, else line 6.

"The dotted line shows where you'd send them." · "Try a few squares before you press Play. Looking is free." · "The
middle board touches four lines of boards." · "Before you take a board, check where it sends them." · "A closed board is
a gift: whoever is sent there plays anywhere." · "A board can matter to only one of you. Those are good places to send
people."

### 6.3 Presets, toggle, catalog text

| Item | Text |
|---|---|
| Preset `classic` | "Classic" — "Three boards in a row, or it's a draw." `{ mostBoards: false }`, kind classic |
| Preset `most-boards` | "Most Boards" — "Nobody gets three in a row? More boards wins." `{ mostBoards: true }`, kind twist |
| Toggle `mostBoards`, default off | "Most boards breaks a tie" — help: "Only used when every board is closed and nobody has three in a row." |
| Catalog (core's row; do not edit it) | "Nine small boards in one; your move chooses where your partner must play." |
| Tagline (`feature.ts`) | "Nine little boards. Your square picks their next one." |
| Primary button | "Play" |
| Head Start | none |

What the twist does (*measured*): draws fell from 21 % to 7 % between two Ripples and from 15 % to 4 % between two Swells.

### 6.4 Blankets (six, chosen by the seed; looks only)

A blanket is one small repeating SVG motif plus a seam stitch, drawn in theme colours at low opacity on **won boards and
in the seams only**, so it never competes with the marks. Data shape: `{ id, name, motif: string (path d in a 100-unit
tile), stitch: 'running' | 'cross' | 'chain' }`. Names appear in the result card's sub-line ("Played on Gull Check").

"Gull Check" (tiny V birds, running) · "Kelp Stripe" (wavy uprights, chain) · "Pebble Dot" (uneven dots, running) ·
"Sandpiper Tracks" (three-toed prints, cross) · "Net Weave" (diamond mesh, chain) · "Sunday Shells" (scallop rows, cross).

### 6.5 Names

`PLACES = ['top left', 'top', 'top right', 'left', 'middle', 'right', 'bottom left', 'bottom', 'bottom right']`, used for
boards and squares alike. Square label for `describeCell`:

- empty: "top right board, left square: open"
- marked: "top right board, left square: Robin's loop" / "your twigs"
- in a closed board, append ", board won by Sam" or ", board full"
- playable: the kit adds its own "you can go here" from the `legal` mark; when that mark is not drawn (more than nine
  squares, or hints off), append ", you can play here" ourselves.

`Board label`: "Blanket of nine boards. {strip text}".

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

Everything goes through core's result pipeline. This module calls no rewards, notify, feed or stats service.

- **Rewards (weight 1, floor 8 commits each):** 4 Shells each and 5 Bond XP for a finished partner match, the same for
  both whatever the result; the Table Passport's first-time bonus (10 Shells each, 1 Pearl, 20 XP); 1 Shell for a
  finished solo game, at most 5 a day across the table. The shortest possible match has 9 and 8 marks, so every match
  that ends on the blanket meets the floor.
- **Notifications:** one "your turn" per commit, with core's running score ("Sam made a move · 2 – 1"). No reminders.
  Nothing is sent for previews, a taken board or a free choice.
- **Feed:** core's finished line plus the first feat with `feed: true`. Solo games and called matches post nothing.
- **Stats (core):** games, wins, draws, by who started and by preset, solo by level. No streaks and no ratings.
- **`scoreLines`:** one line, `{ label: 'Boards won', values: final.won }`.

---

## 8. Juice and delight

Sound and haptics go through the board kit or `@/core/fx`, so device preferences apply. Durations are at speed 1×.

| Moment | Motion | Sound | Haptic |
|---|---|---|---|
| Considering a square | The mark appears as loose thread (60 % opacity, slack curves); the dotted line runs out in 180 ms and the paw print lands | `sfx.play('tick', { volume: 0.3 })` | `haptics.tap()` |
| Moving the preview | The line swings to its new board in 120 ms | same, at most one per 80 ms | none |
| Play | The thread pulls tight: scale 1.12 to 1, 200 ms | kit's `place` | `haptics.light()`, my own move only |
| Partner's or Tide's move | Paw or wave brings the mark; then the send line, then the board lights up | kit | none |
| Board won | Thread through the three squares, then the big mark is embroidered stroke by stroke, 350 ms; the patch pattern shows through | `sfx.play('match')` | `haptics.medium()` for the winner of the board |
| Board full | A button drops onto the patch with one small bounce | `sfx.play('pop', { volume: 0.5 })` | none |
| Free choice | All open boards light up in a ripple from the closed one, 40 ms apart | `sfx.play('whoosh', { volume: 0.4 })` | none |
| Three boards | A thick thread is pulled through the three big marks; the blanket's corners lift 4 px and settle | the shell's result sound | shell |
| Draw | The blanket gives one slow ripple | none | none |

**Charm.** At a free choice, a small crab scuttles once along the seam from the closed board (600 ms, decorative,
`aria-hidden`, only on the phone of the player who gets to choose, and only the first time in a match). After a match,
the winning big marks stay embroidered on "Look at the board", which makes a nice screenshot.

**Reduced motion or speed "off":** marks, big marks, the dotted line and the lights appear at once or cross-fade in
150 ms. No crab, bounce, ripple or pulse.

**Look.** Woven cloth, thread and driftwood in semantic and board-theme tokens, warm in both themes. No paper, no grid of
hard black lines. The bright board must be the first thing the eye finds; check it by squinting at a screenshot.

---

## 9. Accessibility and settings

- **Colour is never the only signal.** Marks differ by shape. The playable board has a stitched border as well as being
  brighter, and the strip names it. Won and full boards differ by a big mark against hatching and a button.
- **Contrast.** Marks under the 45 % wash keep at least 3 : 1 against the ground in all three board themes. If one theme
  fails, lighten its wash rather than changing the mark.
- **Targets.** Squares are 34.7 px at 360 px wide, below the usual 44 px: accepted for a board of 81, because nothing is
  committed by a tap and the loupe shows the square under the finger. Every other control is at least 44 px.
- **Screen reader and keyboard.** Labels from 6.5. The strip is a polite live region, so moving the preview reads "Sends
  Robin to the top right board". Each committed line of 4.7 goes through the shell's move log once. The whole game can be
  played without seeing the dimming.
- **Text at 200 %.** The strip grows to three lines and the board shrinks through `reserve`; nothing overlaps.
- **One-phone mode (later):** nothing rotates; the strip names whose turn it is.
- **Settings.** None of our own. The shell's Comfort sheet applies: confirm, speed, hints, auto-play of forced moves,
  pieces, board theme, left hand. `comfort: { looks: BOARD_LOOKS }`.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs table-ultimate-ttt` is clean: types, all vectors in 11.3, and 500 fuzz games per rule set.
2. On a new match all nine boards are bright. After the first move exactly one is, and it is the one the square points at.
3. Tapping a playable square commits nothing. It shows the loose mark, the dotted line, the outlined destination and the
   sentence "Sends Robin to the … board". Tapping another square moves all four. Play commits.
4. Tapping a dimmed board shows the why-line naming the right board, and the bright board pulses. No buzz, no commit.
5. U3, U4, U5 and U6 give free choice: every open board is bright, closed ones are not, and the strip says so.
6. A won board shows one large mark in the winner's shape and refuses all further moves, even with empty squares.
7. Three boards in a row end the match at once with a thread through them (two threads for U12), also after a reload.
8. U10 is a draw under Classic and a win for seat 0 under Most Boards; U11 is a draw under both.
9. **Two-phone scenario** (`e2e.play.mjs`). A starts a partner match. The first mover plays U1's first mark; the other
   phone, on another screen, gets exactly one "your turn" whose link opens Catch-up, replays that mark and lights the
   named board. They play the remaining 16 marks of U1 and both blankets are identical after each. Both see the same
   result card with "Not one board given away" and "Right across the blanket, corner to corner". Each partner is granted
   4 Shells (plus the first-time stamp) once, and one result record exists.
10. The mover can undo freely until the partner has seen the move; the partner's Catch-up then shows only the final move.
11. A move made while the phone is offline is kept, shown as waiting, and sent on reconnect. If the match moved on, the
    shell says so and the View shows the new position without a crash.
12. Solo works in airplane mode at all three levels. The Tide always answers with a legal move, within 2.5 s at Surge on a
    mid-range phone, and takes a match-winning square when it has one.
13. The strip's "two in a row waiting" warning appears only in solo with hints on, never in a partner match.
14. A match that was called, agreed as a draw or shelved shows no bright board and no thread, and does not crash the View
    although `view.over` is null.
15. Rules page 1 has a playable warm-up board and page 2 a tappable send demo; both work by keyboard.
16. In greyscale it is still obvious whose mark is whose, who won each board and where to play next.
17. With reduced motion on, nothing flies, bounces, pulses or scuttles; with sound and haptics off nothing plays.
18. At 360 × 640, in both app themes and all three board themes: no horizontal scroll, the whole blanket and the Play
    button are visible together, and the strip text is not cut off with 12-letter names.
19. The module writes no documents, calls no platform service, imports only `@/core/*`, the four kits and its own files,
    and `README.md` lists deviations and the "later" list.

---

## 11. Build notes

### 11.1 Size and files (about 700 lines without tests)

```
src/features/table-ultimate-ttt/
  feature.ts        manifest                                                         ~18
  App.tsx           <TableGameScreen def={def} />                                     ~5
  def.ts            wiring, and the only `new Worker(...)`                           ~40
  rules.ts          engine, LINES, sendOf, canTakeAt, featsOf                       ~170
  geometry.ts       blanketGeometry, board rectangles and centres                    ~40
  View.tsx          strip, Board, playback, state                                   ~170
  zones.tsx         Zones (underlay), BigMarks + SendPreview (overlay), MarkArt     ~150
  demos.tsx         WarmUp, SendDemo, two static pictures                            ~80
  bot.ts            evaluate, order, spec                                            ~70
  bot.worker.ts     serveBot(spec)                                                    ~3
  content.ts        every string, pages, presets, blankets                          ~120
  rules.test.ts, bot.test.ts                                                        ~230
  e2e.play.mjs      two-phone scenario                                               ~80
  README.md
```

`feature.ts`:

```ts
import { defineFeature } from '@/core/registry';
export default defineFeature({
  id: 'table-ultimate-ttt',
  title: 'Ultimate Tic-Tac-Toe',
  tagline: 'Nine little boards. Your square picks their next one.',
  icon: '🧺', load: () => import('./App'),
  keywords: ['tic', 'tac', 'toe', 'noughts', 'crosses', 'three', 'board', 'strategy'],
  order: 260, needsPartner: false,
  shelf: 'board', models: ['versus', 'async-turns', 'realtime'], minutes: [5, 10],
  soloPlay: 'full', offlineSolo: true,
});
```

`def.ts` follows Four §11.2 with: `ruleSpecs` = the one toggle; the two presets of 6.3; no `headStarts`;
`bot: { connect, levels: ['ripple', 'swell', 'surge'], card: (level) => levelCard(spec, level), lines: TIDE_LINES }`; `coach` (6.2);
`scoreLines` and `feats` from sections 7 and 4.9;
`layout: { flipForSeat1: false, multiStep: false, cellPx: 34, minViewPx: 368, ownSounds: true }`; `comfort: { looks: BOARD_LOOKS }`.
Leave `primaryLabel` out: "Play" is the shell's default, and setting it keeps a disabled button on screen between moves.

`rules.ts` imports only `nextInt`, `IllegalMoveError`, types and `content.ts`, because the bot's worker loads it.

Build order: `rules.ts` with tests, `bot.ts` with tests, `geometry.ts`, `content.ts`, `zones.tsx`, `View.tsx`, `def.ts`,
`demos.tsx`, two-phone script. Commands: `node scripts/check.mjs table-ultimate-ttt`,
`node scripts/play.mjs table-ultimate-ttt`.

### 11.2 `e2e.play.mjs` outline

1. A: New game, Partner, Start. `shot('new-match')`. The mover M is the page whose strip starts with "Start in any
   square"; the other is O.
2. M taps `[data-tb-cell="37"]` (code `52`): expect one ghost, "Sends … to the top board", no committed token.
   `shot('send-preview')`. Play. O opens the notification, waits for Catch-up, expects "You're playing in the top board".
3. O taps a square of the middle board: expect the why-line. Then play U1 alternately from its second code. Tap id =
   `(first digit − 1) × 9 + second digit − 1`.
4. Free choice happens once in U1: O's 16th mark, `45`, points at the middle board, which is already won. Expect every
   open board bright on M's page and "Your choice: any open board"; `shot('free-choice')`.
5. After the last mark expect the result card on both pages. `shot('win')`. Rematch from O; O starts.
6. A: Practise against the Tide, Ripple, play `55`; expect two tokens within 3 s. `shot('solo')`.

### 11.3 Pure-logic tests

Seat 0 starts unless stated. All vectors were produced by the reference engine. `boards` is written as nine digits.

| # | Moves | Expected |
|---|---|---|
| U1 shortest win | `52 25 53 31 17 71 19 99 96 65 51 11 18 89 94 45 95` | ply 17, seat 0 wins, `line`, lines `[[0,4,8]]`, `made [9,8]`, `won [3,0]`, boards `100010001`; last events `mark`, `board` (lines `[[3,4,5]]`), `end`; feats `shut-out`, `slant`. With `firstSeat: 1`: seat 1 wins, boards `200020002`. |
| U2 first board | `81 18 89 98 85` | board 7 won with `[[0,4,8]]`, `won [1,0]`, `target 4`, seat 1 to move |
| U3 sent to a won board | `95 59 98 89 92 29` | board 8 is seat 0's; last event `send { seat: 0, board: null, closed: 8 }`, `target null` |
| U4 wins the board it points at | `57 75 53 35 55` | board 4 won with `[[2,4,6]]`; `send { seat: 1, board: null, closed: 4 }` |
| U5 sent to a full board | `33 34 41 17 79 91 13 39 93 32 25 53 38 83 31 19 92 23 35 55 51 18 84 49 94 46 63 36 65 54 43 37 73` | ply 33, boards `203000000`, `closed: 2`, `target null` |
| U6 fills the board it points at | `59 98 82 26 67 77 75 58 84 46 68 81 17 76 69 95 52 25 57 71 18 86 19 99 96 24 47 74 41 48 87 91 44 53 36 51 35 56 34 83 89 54 55` | ply 43, `won [4,3]`, boards `121131202`; last events `mark`, `tied { board: 4 }`, `send` with `closed: 4` |
| U7 one legal square | `55 56 65 58 89 95 52 21 16 68 84 45 53 35 59 92 25 51 12 22 24 49 91 11 15 57 75` | `forced` returns `54`; `legalMoves` has one entry |
| U8 all 81, no line | `59 98 87 78 82 24 42 28 86 62 27 74 47 73 39 96 68 81 13 36 65 52 21 17 71 15 54 45 58 83 33 37 72 29 99 93 38 84 46 66 64 48 85 57 77 75 51 16 63 32 26 67 76 69 97 79 92 23 35 55 53 31 14 43 34 44 41 11 19 91 12 25 56 61 18 88 89 95 94 49 22` | ply 81, `made [41,40]`, `won [1,0]`, boards `333313333`; Classic: draw `full`; Most Boards: seat 0 wins `most`, margin 1; feat `every-square` in both |
| U9 all 81, won by the last square | `76 69 98 84 44 43 37 79 96 64 49 97 73 36 63 38 88 82 21 11 19 99 93 31 15 58 85 53 34 46 66 62 26 65 52 24 42 25 51 16 61 18 86 67 78 89 91 13 39 92 27 77 71 17 74 41 14 48 81 12 22 23 35 54 45 55 57 75 56 68 83 33 32 29 95 59 94 47 72 28 87` | ply 81, seat 0 wins `line` `[[6,7,8]]`, `won [3,2]`, boards `233332111`, `behind [2,1]`, never a free choice after the first move; feats `every-square`, `comeback` (2) |
| U10 no line, unequal | `65 55 58 88 89 99 97 79 95 52 27 72 29 98 83 37 71 19 93 36 67 74 43 32 28 84 49 42 86 68 63 31 17 77 73 38 46 14 13 34 15 59 76 57 75 56 78 54` | ply 48, `won [6,2]`, boards `112121311`; Classic: draw `full`; Most Boards: seat 0 wins `most`, margin 4, although seat 1 made the last mark; no feats |
| U11 no line, level | `98 89 92 27 75 54 48 88 86 69 95 52 28 82 29 66 63 35 58 83 33 36 65 57 73 32 25 53 31 18 81 12 21 14 46 64 42 19 16 67 71 17 72 55 45 68 87 34 85 84` | ply 50, `won [4,4]`, boards `212122131`; Classic: draw `full`; Most Boards: draw `even` |
| U12 two lines of boards | `14 41 16 66 69 97 77 79 92 21 15 51 61 87 75 56 65 58 82 28 81 33 39 96 83 36 73 38 31 48 35 57 91 26 93` | ply 35, seat 0 wins, lines `[[6,7,8],[2,5,8]]`, `won [6,0]`, boards `101001111`; feats `two-ways`, `shut-out` |
| U13 two small lines | `41 17 78 82 23 31 13 38 89 95 58 87 77 74 48 85 54 44 49 91 12 27 72 22 21 14 43 34 47 79 93 32 25 51 11 81 83 37 73 57 75` | ply 41, last `board` event has lines `[[1,4,7],[2,4,6]]`; seat 0 wins `[[0,3,6]]`, `won [3,1]` (counted once) |
| U14 second player | `95 56 63 32 25 59 97 79 96 61 13 33 34 47 74 44 43 31 14 41 18 84 54 53 87 77 73 78` | ply 28, seat 1 wins `[[2,4,6]]`, `won [0,4]`, boards `002220200`; feats `shut-out`, `slant` |

- **Move-tree counts** from the start, depths 1–4: 81, 720, 6336, 55080.
- **Contract:** wrong seat, another board, closed board, taken, out-of-range, fractional and after-the-end moves throw the
  sentences of 4.7, in the order of 4.4; `explainIllegal` is `null` exactly for legal moves; `apply` works on a deep-frozen
  state; all 81 codes round-trip and `decode('05')` throws; `describe` is never empty.
- **`sendOf`** agrees with `apply` for every legal move in 200 random positions.
- **Fuzz:** `fuzzSelfPlay(game, { games: 500, rules, seed: 'uttt-fuzz', maxCommits: 81, invariant })` for both rule sets;
  all games finish. After every commit: marks on the blanket equal `ply` and the sum of `made`; `made` differs by at most
  one; `boards` equals a fresh scan (won if a line exists, 3 if full without one, else 0); no board holds lines of both
  seats; `won` matches `boards`; `target` is null or an open board, and equals `last.cell` unless that board is closed;
  `over` is `line` exactly when a fresh scan of `boards` finds a line.
- **Geometry:** 81 cells with ids in order; square 0 at (58, 58), square 80 at (886, 886), square 27 (left board, top left)
  at (58, 372); 36 lines.
- **Bot:** `evaluate(s, 0) + evaluate(s, 1) === 0` over 300 random positions that are not over. `order` on the empty
  blanket gives the 15 moves of 4.8. With U1's first 16 marks played, every level plays `95`. After
  `58 82 24 47 79 92 26 62 25 53 33 32 56 68 88 87 76 67 73 38 84 46 66 65 57 35 59 98` seat 0 may play `81 83 85 86 89`,
  and only `81` does not let seat 1 win the match at once: all levels must play it with slips and noise set to 0. Every
  level returns a legal move in 100 random positions. Swell beats Ripple in at least 20 of 30 `selfPlay` games (depth 3
  is quick). Do not self-play Surge in unit tests; it takes minutes.

### 11.4 Kit assumptions and fallbacks

| # | Assumption | If it does not hold |
|---|---|---|
| A1 | `Board` accepts a hand-built `Geometry` with seams, and `lines` on `kind: 'cells'`. | Draw the 36 lines in `underlay`. |
| A2 | `Board` does not paint the seams or margins itself. | Our `underlay` paints over them; it covers the full viewBox. |
| A3 | `underlay` is SVG in geometry units; `overlay` is HTML on the same box and ignores touches. | Put our overlay SVG beside `Board` in one `relative` wrapper with `pointer-events: none`. |
| A4 | The kit's `line` step accepts any three squares and its own thread disappears at the end of the batch. | Draw the thread ourselves in the overlay. |
| A5 | `renderToken` is also used for `ghost` marks and moving tokens. | Draw the loose mark in the overlay at the considered square. |
| A6 | `BOARD_CAPS.loupe` is true in the current kit. | Without it the preview policy is enough. |
| A7 | `cellPx < 36` makes core preview in every mode. | Set comfort-independent `confirm: 'preview'` if the shell offers it; otherwise report it. |
| A8 | `ViewProps.ghost` is null while core's ghost capability is off. | Nothing to do. |
| A9 | The bot kit has no `monteCarlo`. | If it ships later, compare it with 4.8 by `selfPlay` before switching. |
| A10 | The catalog lists `classic` and `most-boards` for this game. | Same ids here; report a mismatch, do not edit core. |

The shell exists in code now; if it differs from this file, the shell wins.

### 11.5 Risks

- **The bright board does not stand out.** This is the one thing that ruins the game for a beginner. Look at the
  screenshots in both app themes and three board themes before polishing anything else.
- **Too many signals at once.** Ring, border, line, outline, ghost and dots can pile up. Order of importance: bright
  board, considered mark, send line, last mark, dots. Remove from the end.
- **Reading `boards[cell]` too early.** The send must be worked out after the small board has been judged. U4 and U6 fail
  otherwise.
- **SVG cost.** 81 squares plus patterns: draw each patch pattern as one `<pattern>` fill, no filters, and memoise the
  zones on `boards`, `target` and the preview.
- **Surge on slow phones.** Lower the depth to 5 rather than raising the time box.

### 11.6 v1 and later

**v1:** Classic and Most Boards; partner play apart and together; solo with three levels, offline; preview with the send
line, strip and mini blanket; zones, big marks, threads; why-lines; five feats; six blankets; five rules pages with two
live demos; all tests in 11.3 and the two-phone script. If time runs short, cut in this order: the crab, four of the six
blankets, the mini blanket in the strip.

**Later, in this order:**

1. One-phone and Us vs the Tide, when core and shell switch those modes on; only the strip's words change.
2. Rule toggle "Full boards count for both", from the wider family of variants: a full board completes a line for either
   side. It needs a decision for the case where one stitch completes a line for both, so it is not in v1.
3. Rule "The winner chooses": sent to a board that somebody won, the winner of that board picks where play goes. It needs
   a new move kind, a second step in one turn, and a state version bump.
4. Stepping through a finished game with core's `stateAt`, ideally as a shell feature.
5. A short game for a quick evening: first to win any two boards that touch. Needs playtesting and a balance check.

Never: letting marks go on in a won board (it makes the first player's win trivial), clocks, ratings, or a hidden bot
handicap.

### 11.7 Changes (review of 26 December 2026)

Rules, state and codes are unchanged; vectors U1 to U14 were replayed by a separate small engine and hold (feats and event lists were not
part of that run). Changed: `def.layout` (`ownSounds`, `minViewPx`, no `primaryLabel`), bot `card` and `lines`, `coach` as a rule instead
of a list (6.2), and a `hint` mark for practice.
