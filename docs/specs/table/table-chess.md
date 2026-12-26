# Chess — `table-chess`

Kind: feature · Size: M · Priority: 1 · Depends on: `table-core-kit`, `table-shell-kit`, `table-bot-kit`, `table-board-kit`
Route: `/f/table-chess` · Folder: `src/features/table-chess/` · Package: `chess.js` 1.4.0 (installed; add nothing)
Domain overview: `docs/specs/table/_overview.md` (cited as **Overview §n**) · Reference module:
`docs/specs/table/table-four-in-a-row.md` (its file layout and `def.ts` wiring are copied here).

Precedence: where this file and a kit's code, a kit's spec or `docs/PLATFORM.md` disagree on a call name or a prop, they
win; the rules, shapes, numbers and copy here still hold. Section 11.5 lists every kit assumption with its fallback, so
nothing here blocks on a question.

Originality: chess is a traditional game under its generic name. The piece set is the board kit's own (a seahorse, a
lighthouse, a sail). No other product's name, look, puzzles, ratings, bot characters or coach phrases are used.

Sample names: **Sam** (phone A) and **Robin** (phone B). "Light" and "dark" name the two chess sides. Never write only
"white" or "black" in copy; name the partner first ("Robin, playing dark").

Evidence: everything marked **(run)** was executed against the installed `chess.js` 1.4.0 with a prototype of the wrapper
and search described here, on a server in Node 22. Nothing was run on a phone or in a browser.

---

## 1. Summary and fantasy

A long letter, one move at a time. Sam slides a seahorse forward over breakfast and writes "He looked lonely back there"
on a postcard; Robin opens it at lunch, watches Sam's otter paw make the move, laughs, and thinks about the reply all
afternoon. The intended rhythm is about one move a day, with no clock and no rating, and when both of you happen to be at
the board it quietly becomes a normal game on the sofa.

It is the complete, correct game: every rule, every kind of draw. If one of you is much stronger, that partner can start
without a knight, a rook or the queen. When your partner is away, the Tide (the house opponent) plays at three honest
strengths, fully offline.

---

## 2. Modes and two-player model

Versus, turn-based, perfect information, no randomness, no hidden state.

| Mode (`TableMode`) | Seats | v1 | When the partner is away |
|---|---|---|---|
| `partner` | Sam vs Robin, two phones | yes | The normal case. Move, optionally add a postcard, leave. They get one nudge. Live behaviour switches on by itself while both are in the match. |
| `solo` | me vs the Tide | yes | Fully offline, three levels, never posted to the feed. |
| `team` (Us vs the Tide) | the couple shares one side, alternating moves | when core and shell enable it; **no change in this module** | You wait for your partner's alternate move as in any async turn. The Tide answers in the same visit. |
| `tabletop` (one phone) | Sam vs Robin on one device | when core and shell enable it; the View already supports it (3.3) | Not applicable. |

Rules common to all modes:

- **Light moves first, and light is the first seat.** Seats are stable (seat 0 is always the same partner), so who is
  light changes from match to match: `light = ctx.firstSeat`. First match: random. Later: core's `loser-starts` (after a
  draw, the other partner).
- **No clocks.** A match never times out. Either partner may put it on the Back Shelf.
- **One match, two tempos.** Away from each other: preview, then **Play**. Both in the match: one tap commits and a
  3-second Undo chip appears. This is core's `confirmPolicy`; the module does not decide it.
- **Undo** follows core's ladder with no exceptions here, because no chess move reveals hidden information: free until the
  partner has seen it, 3 seconds when live, otherwise a request.

### 2.1 What each partner sees in a partner match

| Moment | Sam's phone (to move) | Robin's phone |
|---|---|---|
| Sam opens the match | Catch-up: Robin's paw makes the last move, then the postcard slides in. Then the board, Sam's side at the bottom. | Nothing new. |
| Sam taps a piece | The square tints; dots on empty targets, notched rings on captures. | Nothing. Selection is never sent. |
| Sam taps a target (async) | A translucent piece stands there. **Play** and **Undo** in the thumb zone, and the shell's **Add a postcard** link in the caption strip. | If Robin is in the match: the same faint piece, "thinking about it". Otherwise nothing. |
| Sam plays | The piece slides, one click. "Robin's move. You'll get a nudge." Free **Undo** until Robin looks. | One "your turn" notification. On opening: Catch-up, postcard, the shell's "Your go". |
| Both in the match | One tap on a target commits; 3-second Undo chip. | The piece slides within about a second, with Sam's paw, no overlay. |
| Check | The checked king's square shows the `threat` mark and that side's tray says **Check**. | Same. |
| Checkmate | The mated king lies down, 700 ms later the result card. | Same, after Catch-up if away. |

### 2.2 Partner offline, unpaired, or me offline

- Partner offline changes nothing: moves are documents, and they see them later.
- I am offline: the cached position is readable; a move I try is held by the shell and played on reconnect if nothing
  changed. Solo works completely.
- `usePartner() === null`: solo works; partner mode sits behind the shell's `PartnerGate`.
- Waiting copy talks about me, never about them: "Posted. You'll get a nudge when it's your move."

---

## 3. Screens and flows

The shell (`TableGameScreen`) owns every screen. This module supplies the `View` and content.

### 3.1 Lobby and new match (shell)

Standard lobby. Because chess matches last weeks, several may run at once; no limit is added. New-match sheet: mode,
level for solo, optional friendly stake, and the Head Start row when the head-to-head is lopsided. One preset
(`classic`), so no preset picker and no Our Rules chips.

### 3.2 Match screen at 360 × 640

```
┌──────────────────────────── 360 ────────────────────────────┐
│ shell header · chips · turn bar (both otters, whose move)   │
├─────────────────────────────────────────────────────────────┤ ← View area, about 436 px
│  Robin's tray   ♟♟♞            +2            [Check]        │ 28 px
│ ┌─────────────────── 352 × 352 ─────────────────────┐ 4 gap │
│ │ 8 × 8 cells of 44 px, coordinates in the corners  │       │
│ │ far side: Robin · near side: always mine          │       │
│ └───────────────────────────────────────────────────┘ 4 gap │
│  My tray  ♙♝                    [ Call it a draw ]          │ 44 px  "row B"
├─────────────────────────────────────────────────────────────┤
│ shell caption strip · Undo · PLAY                           │
└─────────────────────────────────────────────────────────────┘
```

(The glyphs above are only for this diagram. The app draws the board kit's art.)

- Total height 28 + 4 + 352 + 4 + 44 = **432 px**: `layout.minViewPx = 432`, `layout.cellPx = 44`.
- Width: the View area is already the full screen width with no gutters, so no negative margins. The root is
  `flex w-full flex-col items-center`; the board wrapper is `width: min(100% − 8px, 430px)`, the trays have their own
  16 px side padding, and `<Board reserve={80}>` shrinks the board when the area is shorter. No horizontal scroll.
- Large text: row B may wrap to two lines; the board shrinks through `reserve`, measured from the two rows with a
  `ResizeObserver` (minimum 80).

**Trays.** `PieceRow` with `size={22}`: pieces captured *by* that player (from `state.taken`), grouped P N B R Q with
numerals, then the material lead as `+n` beside whoever is ahead (4.8), then the word **Check** when that player's king is
in check. The far tray belongs to the other seat, the near tray to `me`.

**Row B, right side**, first match wins:

| Condition | Shows |
|---|---|
| `session.outcome` is set | the reason line from 6.3, e.g. "Checkmate, move 31." |
| a promotion is proposed | "Becomes" and four 44 px buttons Q R B N (3.4) |
| `legal` contains the claim move | button **Call it a draw** (4.6) |
| otherwise | nothing |

### 3.3 The View

```tsx
const G = squareGrid(8, 8, { checkered: true, coords: true });    // cell 0 = a8 … 63 = h1, same order as chess.js SQUARES
const myTone = p.me === p.view.light ? 'light' : 'dark';
const tabletop = p.session.mode === 'tabletop';
<Board geometry={G} tokens={tokensOf(p.view)} marks={marks} anim={anim} label="Chess board"
       tones={p.view.light === 0 ? ['light', 'dark'] : ['dark', 'light']}
       flip={!tabletop && myTone === 'dark'} rotateSide={tabletop ? otherSeat(p.view.light) : null}
       renderToken={mated ? lyingKing : undefined}
       onCell={sel.onCell} onDrag={sel.onDrag} onDragStart={sel.onDragStart}
       canDrag={(c) => p.comfort.drag && movable.has(c)} describeCell={describe} reserve={reserve} />
```

- **Tokens**: `{ id: squareName, cell, side: seatOfColour, kind: 'K' | 'Q' | 'R' | 'B' | 'N' | 'P' }`, from the FEN placement.
- **Marks**: `last-from` and `last-to` from `view.last`; `threat` on the king in check; `sel.marks`; `ghost` for
  `p.proposed` (my tone) or `p.ghost` (the other tone) with `token: { kind }`, `kind` being the promoted piece if any.
  While proposing, the origin square keeps the `selected` mark. `p.hint` (solo, the shell's "What would the Tide do?"):
  `hint` marks on its `from` and `to` squares; for a claim move, a ring on the **Call it a draw** button. Never a proposal.
- **Selection** through `useSelectMove`: `canSelect` = cells with at least one entry in `p.legal`; `targets` = its distinct
  destinations (four promotions are one target), `capture: true` when the move takes something, en passant included;
  `enabled: p.interactive`; `hints: p.comfort.learnerHints !== 'off'` (dots stay on for everyone unless hints are switched
  off, because they also answer "is this piece pinned?"; coach lines follow `p.hints`); `say: p.why`.
- After a proposal, tapping another target of the same piece moves the ghost; tapping another own piece calls `p.cancel()`
  and selects it.
- **Drag** works today (`BOARD_CAPS.drag` is true and cells are 44 px). Tap-tap is always enough.
- **Never** in the View: Play, Undo, whose turn, names or scores (shell); any rule (only `rules.ts` knows legality); any
  document write.

**Animation** (`usePlayEvents` + `useBoardAnimator(comfort.speed, { until: p.playing })`), from the event of 4.4:

| Move | `BoardAnim[]` |
|---|---|
| Quiet | `move` |
| Capture | `move`, then `{ t: 'remove', cell: captured.cell, token: captured square name, with: true, delay: 180 }` |
| En passant | the same; `captured.cell` differs from `to` |
| Castling | king `move`, rook `move` with `with: true, delay: 80` |
| Promotion | `move` (and `remove`), then `{ t: 'promote', token, cell: to, kind }` |
| Gives check | add `{ t: 'pulse', cell: checked king }` |
| Checkmate | add the `pulse`, then hold 700 ms before `onPlayed()` |
| Claim | no board motion; resolve at once |

`paw` is the mover's otter colours, `'tide'` for the bot, `null` for my own move.

### 3.4 Promotion

`policy = p.policyFor({ t: 'move', from, to, promo: 'q' })` from ViewProps. Never work the policy out again.

- **`preview`**: tapping the last-rank target proposes a **queen** at once. Row B shows "Becomes" and four buttons, queen
  pressed; tapping another re-proposes with that piece. **Play** commits. Tapping the pressed button again does nothing (the
  same proposal twice would commit). So a queen costs no extra tap.
- **`instant` or `instant-undo`**: nothing is committed on the target tap. A picker opens over the board (`Dialog`): four 64 px
  buttons in the order queen, rook, bishop, knight, queen focused, and **Not yet**. Choosing commits; Not yet, a tap outside
  or Escape returns to the selection.

Labels: "Queen", "Rook", "Bishop", "Knight".

### 3.5 Postcard

The shell ships it: once a move is proposed in a partner match and the partner is not there, its caption strip offers **Add
a postcard** (80 characters), sends the text with the move and shows it in Catch-up. This module builds no button, sheet
or draft. With both present a move commits at once, so there is no postcard; hearts and chat are there for that.

Known limit: the shell ties the text to the proposed move, so changing the move (another target or another promotion piece)
drops a postcard already written. This is reported to the shell; do not work around it here.

### 3.6 Flows

1. **First match.** Open Chess → New game → Partner → Deal. If I am light: the board, "Your go" and, with hints on, "Tap a
   piece to see where it can go." If not: the shell says it is Robin's move.
2. **A daily move.** Notification → match → Catch-up (about 2 s) → tap, tap, Play → close. Under 20 seconds plus thinking.
3. **Draw by agreement.** Shell menu → Offer a draw. The other phone: "Sam suggests a draw." Accept or play on. Core.
4. **Claimable draw.** Section 4.6.
5. **Call it.** Shell menu, with its confirmation. Below the commit floor the match is called off with no result; otherwise the
   other partner wins with reason `called`. `view.over` stays null, so the View must read `session.outcome`.
6. **Practice.** Lobby practice card → level → I am light in the first game, then alternate through `loser-starts`.

### 3.7 Edge states

| State | Behaviour |
|---|---|
| Match shelved, called off or agreed | Board drawn, not interactive, row B shows the reason line. |
| Move becomes stale | The shell rolls back; the View clears selection because `useSelectMove` derives it from `legal`. |
| Picker open when the turn changes (undo, rematch, shelve) | Close it. |
| Watchdog or skip during animation | The board falls back to `view`; no local display state exists to go wrong. |
| A stored position chess.js cannot load | Shell error boundary; `apply` and `legalMoves` let the error through. |

---

## 4. Rules and mechanics

All legality comes from `chess.js`. `rules.ts` adds seats, repetition, the draw thresholds, Head Start and words.

### 4.1 Types

```ts
export type Piece = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type Promo = 'q' | 'r' | 'b' | 'n';
export type ChessRules = Record<string, never>;                 // v1 has no options

export type ChessMove =
  | { t: 'move'; from: number; to: number; promo?: Promo }      // cells 0–63, a8 = 0, h1 = 63
  | { t: 'claim' };                                             // threefold or fifty-move draw

export interface ChessState {
  fen: string;                                                  // full six-field FEN from chess.js
  light: Seat;
  odds: { giver: Seat; piece: 'knight' | 'rook' | 'queen' } | null;
  ply: number;                                                  // half-moves played in this match
  reps: string[];                                               // position keys since the last capture or pawn move, newest last
  last: { from: number; to: number } | null;
  check: boolean;                                               // the side to move is in check
  taken: [string, string];                                      // letters captured BY each seat, in order, e.g. 'pnp'
  over: Outcome | null;
}

export type ChessEvent = TableEvent & (
  | { t: 'move'; seat: Seat; no: number; light: boolean; from: number; to: number; piece: Piece; san: string;
      captured?: { piece: Piece; cell: number }; rook?: { from: number; to: number }; promo?: Promo; ep?: true;
      check?: true; mate?: true; kingCell?: number }            // kingCell: the king now in check
  | { t: 'claim'; seat: Seat; reason: 'threefold' | 'fifty' }
  | { t: 'end'; seat: Seat; reason: string });                  // draws the table declares; not sent for checkmate
```

Never store `undefined`; omit the key. The state is under 1.8 KB in random play **(run: 200 games, largest 1,757 characters)** and
cannot exceed about 3 KB, since `reps` holds at most 151 keys.

### 4.2 The engine

| Function | Behaviour |
|---|---|
| `setup(rules, seed, ctx)` | `light = ctx.firstSeat`; starting FEN, changed by Head Start (4.7); `reps = [key(fen)]`; seed unused. |
| `toMove(s)` | `null` if `over`; else the seat of the FEN's side to move. |
| `legalMoves(s, seat)` | `[]` if not to move; else all legal moves in chess.js order, promotions as four moves, then `{ t: 'claim' }` last if claimable. |
| `apply(s, m, seat)` | 4.4. Throws `IllegalMoveError(friendly line)`. |
| `outcome(s)` | `s.over`. |
| `explainIllegal(s, attempt, seat)` | 4.9. |
| `describe(e, names)` | 4.10. |
| `encode` / `decode` | `e2e4`, `e7e8n`, and `=` for a claim. `decode` throws on anything else. |

Omitted on purpose: `viewFor`, `reveals`, `eventFor` (nothing hidden), `scores` (material is not a score), `forced` (a single legal move
in chess is still a moment to look at; never auto-play it). `version: 1`.

**Speed.** `moves({ verbose: true })` is slow (about 3.3 ms per call in a busy middlegame, against 0.04 ms for the internal
generator **(run)**), because it builds two FENs and a SAN per move. `legalMoves` therefore uses the raw generator in `engine.ts`
(4.3) and keeps a small module-level cache keyed by FEN (64 entries, oldest dropped). The cache is an optimisation only: functions
stay pure in result. `apply` uses the public `move()` once, about 0.2 ms **(run)**.

### 4.3 `engine.ts`: the only file that touches chess.js internals

chess.js 1.4.0 has internal methods that its own `perft` uses: `_moves({ legal })`, `_makeMove(m)`, `_undoMove()`,
`_isKingAttacked(colour)`, and fields `_board` (0x88 array), `_turn`, `_halfMoves`. `engine.ts` exposes them once as a typed interface:

```ts
export interface RawMove { from: number; to: number; piece: Piece; captured?: Piece; promotion?: Promo; flags: number }  // 0x88 squares
export interface Raw { /* the members above */ }
export function open(fen: string): { chess: Chess; raw: Raw };          // throws a clear error if a member is missing
export const cellOf = (sq0x88: number) => (sq0x88 >> 4) * 8 + (sq0x88 & 7);
```

`engine.test.ts` checks that each member exists and that raw perft equals the public `perft`. If a future upgrade removes them, that
test fails before anything ships. Do not write a second move generator, and do not use `isDraw()`, `isGameOver()` or
`isThreefoldRepetition()`: they mix claimable and automatic draws and forget history when a FEN is loaded.

### 4.4 Applying a move

1. If `s.over` is set or `seat` is not to move: throw.
2. `claim`: allowed only when `claimable(s)` (4.6) is non-null. State: same position, `over = { kind: 'draw', reason }`. Event `claim`.
3. `move`: load the FEN, call `chess.move({ from, to, promotion })`. On its exception throw `IllegalMoveError(explainIllegal(...))`. A pawn
   reaching the last rank without `promo`, or any other move with `promo`, is illegal (check before calling; chess.js is lenient).
4. New state: `fen = chess.fen()`; `half` = its fifth field; `reps = half === 0 ? [key] : [...s.reps, key]`; `ply + 1`; `last`; `check`;
   append the captured letter to `taken[seat]`.
5. Decide the end, **first match wins**:

| # | Condition | `over` |
|---|---|---|
| 1 | `isCheckmate()` | `{ kind: 'win', winner: seat, reason: 'checkmate' }` |
| 2 | `isStalemate()` | draw, `stalemate` |
| 3 | `isInsufficientMaterial()` | draw, `material` |
| 4 | the newest key occurs 5 times in `reps` | draw, `fivefold` |
| 5 | `half >= 150` | draw, `seventy-five` |

6. Events: the `move` event, then `end` for rows 2–5. A mating move wins even when it is also the 150th half-move.

Insufficient material is what chess.js calls it: king against king; plus one bishop or one knight in total; or only bishops all on one
square colour. Two knights against a king is **not** an automatic draw. Positions that are dead for other reasons end by agreement, claim or the
75-move rule; the README says so.

### 4.5 Position keys

Two positions repeat when placement, side to move, castling rights and a *usable* en passant square agree. The first four FEN fields already
say exactly that: chess.js writes the en passant square only when a legal capture exists **(run: `… b KQkq -` after 1. e4; `… b - e3` with an
enemy pawn on d4; `-` when that capture would expose the king)**. To keep documents small, store a 53-bit hash in base 36:

```ts
export function keyOf(fen: string): string {
  const t = fen.split(' ').slice(0, 4).join(' ');
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
```

`keyOf(start position) === '1zrufmh543o'` **(run)**.

### 4.6 Claiming a draw

`claimable(s)` returns `'threefold'` when the newest key occurs at least 3 times in `reps`, else `'fifty'` when the half-move clock is at least
100, else null. The **player to move** may claim, instead of moving. Nobody has to: play continues until row 4 or 5 of 4.4.

Deliberate simplification: over the board one may also claim by announcing a move that *would* repeat. Here you play the move, and
your partner sees the button first; if they play on and the position repeats, you get it too.

Interface: **Call it a draw** in row B, with a caption the first time in a match: "This position has come up three times. Either of you can call
it a draw." or "Fifty quiet moves each. Either of you can call it a draw." Tapping:

- policy `preview`: `propose({ t: 'claim' })`; caption "Play will call it a draw."; **Play** commits.
- other policies: `confirmDialog({ title: 'Call it a draw?', body: 'The match ends level.', confirmLabel: 'Call it a draw', cancelLabel: 'Play on' })`
  first, then `propose`.

### 4.7 Head Start

`headStarts` for the def, `apply: () => ({})` (they change the setup, not the rules):

| `id` | Label | The stronger partner starts without |
|---|---|---|
| `knight` | A knight | the b-file knight |
| `rook` | A rook | the a-file rook, and the castling right on that side |
| `queen` | The queen | the queen |

`ctx.headStart.forSeat` is the partner being helped, so `giver = otherSeat(forSeat)` and `odds = { giver, piece }`. An unknown `optionId`
means no odds. It does not change who moves first, and is offered again rather than carried over on a rematch (core). Starting positions and
the number of legal first moves for light **(run)**:

| | giver is light | giver is dark |
|---|---|---|
| knight | `rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/R1BQKBNR w KQkq - 0 1` (19 moves) | `r1bqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1` (20) |
| rook | `rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/1NBQKBNR w Kkq - 0 1` (20) | `1nbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQk - 0 1` (20) |
| queen | `rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR w KQkq - 0 1` (21) | `rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1` (20) |

### 4.8 Material lead

`p 1, n 3, b 3, r 5, q 9`, counted **from the board**, not from `taken`, so promotions and Head Start are included. The leader's tray shows
`+n`; at zero, nothing. It is information, not a score, and never appears on the result card as one.

### 4.9 Why-not lines

`explainIllegal(s, { from, to? }, seat)`, first match wins. The View uses it in `useSelectMove.why`; `{ line, pulse }` pulses the cells named.

| # | Situation | Line | Pulse |
|---|---|---|---|
| 1 | not my turn | null (the shell speaks) | |
| 2 | nothing selected, the partner's piece tapped | "That one belongs to {name}." | |
| 3 | nothing selected, empty square | null | |
| 4 | in check, and this piece or move does not answer it | "Your king is in check. That comes first." | my king |
| 5 | king to an attacked square | "The king can't step onto a watched square." | |
| 6 | king two files sideways, castling not legal | see below | |
| 7 | the move fits the piece but exposes my king (pinned) | "That piece is shielding your king. It has to stay in line." | my king |
| 8 | target holds my own piece (only reachable by drag) | "You already have a piece there." | |
| 9 | a slider is blocked | "Something is in the way." | first blocker |
| 10 | piece has no move at all | "No way out for that one yet." | |
| 11 | shape is wrong | one line per kind (6.2) | |

Castling, in this order: rights gone → "Castling needs a king and rook that haven't moved."; pieces between → "The squares between king and rook
have to be empty."; in check → "No castling out of check."; passing or landing square attacked → "The king can't castle through a watched
square." Row 7 is found with the pseudo-legal generator (`raw._moves({ legal: false })`): present there but absent from the legal list means the king
would be exposed. A pinned piece with no legal moves gets row 7, not row 10.

### 4.10 Words for moves

`describe` returns one line with plain words and standard notation, so the log teaches the notation:

- `"{no}. {name}: {piece} to {square} ({san})"` for light, `"{no}… {name}: …"` for dark.
- Capture: `"{piece} takes {captured} on {square}"`. En passant adds ", in passing". Castling: "castles short" / "castles long".
- Promotion: `", becomes a queen"`. Then ", check" or ", checkmate".
- Claim: "{name} calls it a draw: the same position three times." / "…: fifty quiet moves each."
- `end`: the reason line of 6.3.

Examples: "1. Sam: pawn to e4 (e4)" · "7… Robin: knight takes bishop on e4 (Nxe4), check" · "12. Sam: castles short (O-O)" ·
"3. Sam: pawn takes pawn on d6, in passing (exd6)". `no` is the FEN move number **before** the move.

### 4.11 Us vs the Tide

No code here. Core alternates the partners within the couple's seat. `names[seat]` is then "You two"; lines read "14. You two: rook to d1 (Rd1)".
Until capability flags allow it, the shell does not offer it.

### 4.12 The Tide (`bot.ts`)

The kit's generic `alphaBeta` calls `game.apply` at every node, which costs about 0.2 ms here; a four-ply search would take many seconds.
Write one custom `Strategy` that searches on a single mutable chess.js board through `engine.ts`. The kit still does levels, slips, noise, thinking
time, the worker and the level cards, because the strategy returns an ordinary `Ranked`.

```ts
export const chessSearch = (o: { quiesce: number }): Strategy<ChessState, ChessMove> => ({ name: 'chessSearch', describe, begin, pick });
export const botSpec: BotSpec<ChessState, ChessMove> = {
  game: chessGame,
  strategy: { ripple: chessSearch({ quiesce: 0 }), swell: chessSearch({ quiesce: 4 }), surge: chessSearch({ quiesce: 6 }) },
  levels: tuneLevels({
    ripple: { depth: 2, timeBoxMs: 300,  blunderRate: 0.25, blunderSpan: BLUNDER_ANY, evalNoise: 60, thinkMs: [600, 1100] },
    swell:  { depth: 2, timeBoxMs: 700,  blunderRate: 0.10, blunderSpan: 250,         evalNoise: 30, thinkMs: [600, 1200] },
    surge:  { depth: 4, timeBoxMs: 1400, blunderRate: 0.02, blunderSpan: 80,          evalNoise: 6,  thinkMs: [500, 1100] },
  }),
  disclosures: { all: ['Suits beginners up to casual players. A strong player will find it easy.'] },
};
```

`pick` is not used by the kit's decision pipeline; return the first move of a completed `begin`.

**Search.** Iterative deepening, depth 1 to `tune.depth`, negamax with alpha-beta, scores from the side to move, 100 = one pawn.

- Generate **pseudo-legal** moves, make each, and skip it if the mover's king is attacked. No legal move: `-(WIN - ply)` in check, else 0.
- Order: `10 × value(captured) − value(mover) + 5 × value(promotion)`, then one killer move per ply. Between iterations the root is re-sorted by
  score, stable.
- Draw nodes: half-move clock ≥ 100 or insufficient material → 0.
- Leaf: `evaluate`, or with `quiesce > 0` a quiescence search of captures and queen promotions up to that many plies, with stand-pat, skipping a
  capture when `stand + value(captured) + 150 < alpha`.
- **Root.** Window lower bound `best − margin`, `margin = max(blunderSpan, 4 × evalNoise)`; a move that does not beat it gets that bound and
  `exact: false`.
- Repetition at the root only: if the resulting key is already in `reps` twice, the score is 0; if once, subtract 25. So a winning Tide does
  not shuffle.
- The claim move, when legal, scores −150 and is `exact` only if it is the best candidate. So the Tide calls a draw only when clearly worse, and
  the humanizer can never pick it as a "slip".
- `step()` handles one root move of the current depth, so the main-thread fallback can yield. Look at `ctx.now()` every 256 nodes; past
  `ctx.deadline`, abandon the unfinished iteration and return the last complete one with `timedOut: true`. Depth 1 is never abandoned. Restore the
  board by re-opening the FEN. Stop early on `|score| ≥ DECISIVE`.

**Evaluation** (light minus dark, negated for dark). Values: p 100, n 310, b 325, r 500, q 930. `mid(x) = 3.5 − |x − 3.5|` for file `f` and rank `r`
counted from the owner's home (0–7), `c = mid(f) + mid(r)`. "Endgame" when all pieces except pawns and kings total 2,600 or less.

| Piece | Bonus |
|---|---|
| pawn | middlegame: `[0,0,2,6,12,22,40,0][r]`, plus `round(mid(f) × 2 × (r − 1))` for `r` 2–4, minus 12 for an unmoved d or e pawn; endgame: `3r²` |
| knight | `round(8c − 24)`, minus 6 on the home rank |
| bishop | `round(4c − 8)`, minus 8 on the home rank |
| rook | 18 on the seventh; on the home rank `round(3 × mid(f))` |
| queen | `round(2c − 4)` |
| king | middlegame: home rank 24 on files a–c and g–h, else −6; off it `−16r`; endgame `round(8c − 20)` |
| pair of bishops | 30 |

Finishing term, when one side is at least 300 ahead in material and non-pawn material on the board totals at most 1,500: the stronger
side gains `3 × (12 × edge + 5 × (14 − distance))`, `edge = 6 − c` of the weaker king and `distance` the file-plus-rank distance between the kings.
Without it the Tide cannot mate with a lone queen or rook.

**What the prototype did (run).** With this evaluation and these levels, imitating the kit's humanizer (and claiming every claimable draw instead of using the −150 rule, which is untested) and capping Surge at 40,000 nodes to stand in
for a phone: Swell beat Ripple 12–0; Surge beat Swell 12–0. From a queen-and-king ending every level mated every time (3 tries each, 11–71 half-moves). With
a rook, Surge mated 3 of 3, Swell 2 of 3, Ripple 1 of 3, which suits them. Speed on the server, processor time: a depth-4 Surge search took 118–816 ms in
four full positions (26,000–220,000 nodes, about 200,000 nodes a second). A mid-range phone may be several times slower, so expect Surge to finish depth 3
within its box and depth 4 in simpler positions. These are small samples between bots; how each level feels to a person has to be judged by playing it.

**Honest description** (`describe(tune)`): Ripple "Looks one reply ahead and often misses what happens next."; Swell "Looks one reply ahead and follows captures
through."; Surge "Looks about two moves ahead for each side and follows captures through." No opening book in v1.

Time-box: if the bot is not good enough after a third of the session, ship these numbers and move on. Never raise `timeBoxMs` above 1500.

### 4.13 Feats (`def.feats(final, turns)`)

Order as listed; at most four are returned. Work from `turns[].events` and `final`.

| `id` | When | `line` | `feed` |
|---|---|---|---|
| `checkmate` | `final.over.reason === 'checkmate'` | "Checkmate on move {no}" | yes |
| `odds-win` | the odds giver wins by checkmate | "Won without a {piece}" | yes |
| `underpromotion` | a pawn became a rook, bishop or knight | "Chose a {piece} over a queen" | yes |
| `pawn-mate` | the mating move was made by a pawn (not promoting) | "Checkmate by a pawn" | no |
| `in-passing` | an en passant capture was played | "Took one in passing" | no |
| `long-letter` | `final.ply >= 120` | "A letter of {moves} moves" | no |

`seat` is the mover's, or absent for `long-letter`. After "Call it" or an agreed draw `final.over` is null: the first two cannot apply.

### 4.14 Numbers in one place

Board 8 × 8, cells 44 px at 360 px · claim at 3 repeats or 100 half-moves · automatic draw at 5 repeats or 150 half-moves · commit floor 8 each (core) ·
postcard 80 characters · mate hold 700 ms · promotion buttons 44 px (row) or 64 px (picker) · bot depths 2 / 2 / 4, quiescence 0 / 4 / 6, boxes 300 / 700 / 1400 ms.

### 4.15 Golden vectors

All **(run)** against chess.js 1.4.0 through the prototype wrapper. Moves are in our encoding.

| # | From | Moves | Expect |
|---|---|---|---|
| G1 | start | perft through `legalMoves`/`apply`, depth 1–3 | 20 / 400 / 8,902 |
| G2 | `r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1` | perft depth 1–2 through the wrapper; depth 3 through `chess.perft` | 48 / 2,039; 97,862 |
| G3 | start | `f2f3 e7e5 g2g4 d8h4` | dark's seat wins, `checkmate`, SAN `Qh4#` |
| G4 | start | `e2e4 a7a6 e4e5 d7d5 e5d6` | SAN `exd6`; `captured.cell` = d5, not d6 |
| G5 | start | `e2e4 a7a6 e4e5 d7d5 h2h3 h7h6`, then `e5d6` | illegal: the chance has passed |
| G6 | `8/8/8/8/k3p2Q/8/3P4/3K4 w - - 0 1` | `d2d4`, then `e4d3` | illegal (it would expose the king along the rank); FEN en passant field `-` |
| G7 | `r3k2r/8/8/8/8/8/6B1/4K2R w Kkq - 0 1` | `g2a8` | castling field becomes `Kk` |
| G8 | `r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1` | `e1g1 e8c8` | both castle; the event's `rook` is h1→f1, then a8→d8; FEN `2kr3r/8/8/8/8/8/8/R4RK1 w - - 2 2` |
| G9 | `4kr2/8/8/8/8/8/8/R3K2R w KQ - 0 1` | — | `e1c1` legal, `e1g1` not |
| G10 | `1r2k3/8/8/8/8/8/8/R3K2R w KQ - 0 1` | — | `e1c1` legal: only the king's squares matter, not b1 |
| G11 | `7k/5Q2/8/8/8/8/8/K7 w - - 0 1` | `f7g6` | draw, `stalemate` |
| G12 | `7k/8/6K1/8/8/8/8/5Q2 w - - 0 1` | `f1f8` / `f1f7` | `checkmate` / `stalemate` |
| G13 | start | `g1f3 g8f6 f3g1 f6g8` × 2 | not over; claim `threefold`; 21 legal moves, `=` last; playing `=` draws |
| G14 | start | the same four moves × 4 | draw, `fivefold`, after 16 half-moves |
| G15 | `r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1` | `a1b1 a8b8 b1a1 b8a8` × 2 | position looks the same three times, but **no** claim: the first had other castling rights |
| G16 | `4k3/8/8/8/8/8/8/R3K3 w - - 99 80` | `a1a2` | claim `fifty`, not over |
| G17 | the same with half-move 149 | `a1a2` | draw, `seventy-five` |
| G18 | `4k3/8/4K3/8/8/8/8/R7 w - - 149 80` | `a1a8` | `checkmate` wins over the 75-move rule |
| G19 | `4k3/8/8/8/8/8/3n4/4K3 w - - 0 1` | `e1d2` | draw, `material` |
| G20 | `4k3/8/8/2b5/8/8/3pB3/4K3 w - - 0 1` | `e1d2` | not over: bishops on different colours |
| G21 | `4k3/8/8/8/8/8/8/3NKN2 w - - 0 1` | — | two knights: not insufficient |
| G22 | `7k/P7/8/8/8/8/8/K7 w - - 0 1` | — | 7 legal moves, four of them `a7a8` with q, r, b, n |
| G23 | `6br/5Ppk/6pp/8/8/8/8/K7 w - - 0 1` | `f7f8n` | `checkmate`; feats `checkmate` and `underpromotion` |
| G24 | start | `a2a3 a7a6 b2b3 b7b6 c2c3 c7c5 h2h3 h7h6 a3a4 a6a5 e2e4 e7e5 f1c4 b8c6 d1h5 g8f6 h5f7` | light wins by checkmate after 17 half-moves; 9 and 8 commits, so it passes the commit floor. Used by the e2e. |

For vectors from a FEN, tests build a state with a helper `fromFen(fen, light)` exported from `rules.test-util.ts`, not from `rules.ts`.

---

## 5. Data model

The module writes **no documents itself**. Core stores everything under the module's id.

| Collection | Contents | Written by | Privacy |
|---|---|---|---|
| `table-chess.matches/{matchId}` | match envelope with `table.game: ChessState` | core, compare-and-set on every commit | both partners |
| `table-chess.turns/{matchId}.{nnnn}` | `move` as text (`e2e4`), `note` (postcard), reactions | core | both partners |
| `table-chess.solo/{memberId}.{slot}` | practice game | core | private to its author |
| `table-core-kit.index`, `.results`, `.comfort` | lobby rows, results, preferences | core and shell | as in core's spec |

- **Turn safety**: two writers cannot both win; core's compare-and-set refuses the second and the shell says "The table moved on a moment ago."
- **Channel**: the considered move travels as a ghost on core's channel only while both are present. Never stored. Selections and drafts are not sent.
- **Version**: any change to `ChessState`, the move text or a rule bumps `version`. Weeks-long matches exist, so prefer additive changes; a version change strands
  matches in progress with core's friendly "older set of rules" message.

Example `game` after 1. e4 in a first match where seat 1 is light:

```json
{ "fen": "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1", "light": 1, "odds": null, "ply": 1,
  "reps": ["<key>"], "last": { "from": 52, "to": 36 }, "check": false, "taken": ["", ""], "over": null }
```

---

## 6. Content needed

All strings live in `content.ts`. Tone: warm, brief, a little dry. Never "You lost", "forfeit", "blunder", "waiting on you", or anything about speed.

### 6.1 Rules pages (six, final text; the builder adds demos)

Demos are static boards in the 328 × 200 box: `squareGrid(4, 8, { checkered: true })`, 328 × 164 px, no buttons, one 2-second loop at most.

| # | Title | Body | Demo |
|---|---|---|---|
| 1 | The point of it | "Trap the other king. When a king is attacked, that's **check**, and it must be answered at once. When there is no answer, that's **checkmate** and the match is over.\n\nLight moves first. Who plays light changes from match to match." | a rook mate on the back rank |
| 2 | How they move | "• **Rook**: straight lines\n• **Bishop**: diagonals\n• **Queen**: both\n• **King**: one step any way\n• **Knight**: an L, and it can jump\n• **Pawn**: one step ahead (two from home), but it captures one step diagonally\n\nTap a piece to see its squares." | a knight with its dots |
| 3 | The king's hiding place | "**Castling** tucks the king away. Move the king two squares towards a rook and the rook hops over.\n\nIt works if neither has moved, nothing stands between them, and the king isn't in check, passing through a watched square or landing on one." | castling loop |
| 4 | Two pawn surprises | "A pawn that reaches the far side becomes a **queen, rook, bishop or knight**. You choose.\n\n**In passing**: if a pawn jumps two squares and lands beside yours, you may capture it as if it had moved one. Only on your very next move." | en passant loop |
| 5 | When it's a draw | "• No legal move, but not in check\n• Too few pieces left to mate\n• You both agree\n• The same position three times, or fifty quiet moves each: either of you **may** call it\n• Five times, or seventy-five: the table calls it" | a stalemate |
| 6 | A long letter | "There's no clock. One move a day with a postcard is a lovely pace.\n\nMuch stronger? Give a **Head Start**: play without a knight, a rook or your queen.\n\nThe Tide suits beginners up to casual players. It sees only the board, and it slips on purpose. Its level card says how often." | a postcard sliding in |

Keep each body within 320 characters; a unit test checks it.

### 6.2 Piece-shape lines

Pawn "Pawns step forward and capture diagonally." · Knight "Knights move in an L: two and one." · Bishop "Bishops keep to their diagonals." · Rook "Rooks go
in straight lines." · Queen "Queens go straight or diagonally, any distance." · King "Kings go one step at a time."

### 6.3 Reason lines (row B, log, result card)

| Reason | Line |
|---|---|
| `checkmate` | "Checkmate, move {no}." |
| `stalemate` | "Stalemate. No legal move, no check, nobody wins." |
| `material` | "Not enough pieces left to finish it. A draw." |
| `threefold` | "The same position three times. Called a draw." |
| `fivefold` | "The same position five times. The table calls it a draw." |
| `fifty` | "Fifty quiet moves each. Called a draw." |
| `seventy-five` | "Seventy-five quiet moves each. The table calls it a draw." |
| `agreed` (core) | "You agreed on a draw." |
| `called` (core) | "{loser} called it. A good place to stop." |

### 6.4 Postcard openers (later; ten are enough)

The shell shows its own ideas today. These are kept for the day its postcard sheet accepts a game's list; do not build UI
for them and leave them out of `content.ts` in v1. At most 60 characters, playful, never about how long someone took, no chess jargon needed.

1. "I have a plan. It is mostly this."
2. "Thinking of you, and also of that bishop."
3. "Please admire this one for a moment."
4. "I regret nothing (yet)."
5. "The seahorse insisted."
6. "This looked better in the bath."
7. "Your move, my love."
8. "Tea later? Winner pours."
9. "I saw what you did there."
10. "He looked lonely back there."

### 6.5 Coach lines

`def.coach(view, me)`: the first that applies, else null. In check · a pawn of mine can promote now · the current position key is
in `reps` twice · I have a capture · `ply < 4`. In that order the lines are the 2nd, 3rd, 4th, 5th and 1st below. The shell decides when to
ask and only while hints are on.

"Tap a piece to see where it can go." · "You're in check. Move the king, block, or take the attacker." · "That pawn can become a new piece." · "This position has come up twice
now." (at two repeats) · "The rings are pieces you can take."

### 6.6 Manifest

`title: 'Chess'` · `tagline: 'A long letter, one move at a time.'` · `icon: '♟️'` · keywords `chess, board, correspondence, strategy, king, queen, postcard,
classic` · `shelf: 'board'`, `minutes: [20, 60]`, `soloPlay: 'stand-in'` (the Tide), `offlineSolo: true`, `needsPartner: false`, `models: ['versus', 'async-turns', 'realtime']`.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

Core and the meta layer do all of this from the result record. The module calls nothing.

- **Rewards (weight 3)**: finished partner match 12 Shells each and 15 Bond XP; a team win adds Overview §6's team bonus; a finished practice game 1 Shell (daily cap 5); first
  rewarded partner result earns the passport stamp **Castle Rock Light**. Winning and losing pay the same.
- **Commit floor: 8 moves each.** A checkmate before both have made 8 still ends the match and shows the result card, but core marks it unrewarded. The result card must not scold;
  copy is the shell's.
- **Notifications**: core's `turn:<matchId>`, one per turn, replaced not stacked; with a postcard, "{name} made a move and left a postcard." The text of the postcard is not in the
  notification. Draw offers use core's request notification. Nothing reminds anyone about an unanswered move.
- **Feed**: result post by core; the feats marked `feed` in 4.13 add a line. Solo never posts.
- **Stats**: core's head-to-head, draws, record as first mover (which here means "as light"), Head Start matches kept apart. No rating, streak, accuracy or average thinking time.
- **Result card `scoreLines`**: "Pieces taken" `[taken[0].length, taken[1].length]`. One line only.

---

## 8. Juice and delight

**The first thirty seconds.** The partner's otter paw makes the move, then a postcard slides in with one sentence from someone you love. The board already shows where
each piece may go, so nobody needs to know the notation. That is the whole pitch.

**After a month.** The game is as deep as you want; Head Start keeps an uneven pair honest; light and dark alternate; the log is a real record of a conversation; and there is
always one live letter on the table.

| Moment | Motion | Sound | Haptic |
|---|---|---|---|
| Select | square tint, dots fade in 80 ms | none | `tap` (kit) |
| Ghost | 45 % piece, dashed ring | none | none |
| Move | kit `move` 210–350 ms, partner's paw | kit `slide`, `place` | `light` (shell, on commit) |
| Capture | captured piece lifts and fades as the mover lands; the tray numeral pops 1 → 1.2 → 1 in 160 ms | kit `pop` | none |
| Castling | king glides, rook 80 ms behind | two clicks | none |
| Promotion | pawn pops into its new piece, 320 ms | kit `levelup` | `medium` on my own |
| Check | king pulses twice, `threat` mark, **Check** chip fades in | `sfx.play('tick', { pitch: 0.8 })` | `light` for the side in check |
| Checkmate | the mated king lies down: rotates 78° about its base in 420 ms with one 4° rebound, then rests | `sfx.play('place', { pitch: 0.7 })` | `medium` |
| Result | 700 ms after the king lies down | shell | shell |
| Draw | nothing falls over; both kings pulse once | `sfx.play('match', { volume: 0.5 })` | `light` |

`lyingKing` is a `renderToken` that wraps `ChessPiece` in a rotated `<g>` for the mated king only and returns the normal piece for the rest. It is static after the animation and is
drawn the same way when a finished match is reopened.

Reduced motion or speed off: kit cross-fades; the king is simply drawn lying down; no pulses.

---

## 9. Accessibility and settings

- **Not by colour alone.** Tone differs in lightness and collar pattern (kit). Check is a mark, a pulse and the word. Legal squares are dots, captures are notched rings.
- **Spoken cells.** `describeCell`: "f3: light knight, Sam's", "e5: empty". The kit adds "you can go here", "you can capture here", "last move", "in danger".
- **Spoken moves.** The `describe` line goes to the shell's polite live region once per move. Tray changes are not announced separately.
- **Keyboard and switch access.** One tab stop, arrows as drawn, Enter selects and moves. The promotion strip is a labelled `radiogroup`; the picker traps focus and starts on the queen.
- **Targets.** Cells 44 px at 360 px width; all buttons at least 44 px.
- **Text at 200 %.** Row B wraps and the board shrinks; nothing overlaps or scrolls sideways.
- **Settings.** None of its own. `comfort: { looks: BOARD_LOOKS }` shows board and piece pickers; confirm policy, drag, speed, hints and left-handed layout are the shell's.
- **One phone.** The far side's pieces are upright for the person opposite (`rotateSide`); the board never spins between turns.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs table-chess` is clean: types, all vectors of 4.15, bot tests and the fuzz run.
2. Perft through `legalMoves` and `apply` gives 20, 400 and 8,902, and raw perft equals `chess.perft` for G2 at depth 3.
3. En passant works, expires after one move, and is refused when it would expose the king; castling is refused through an attacked square and after the rook was captured at home.
4. Stalemate, insufficient material, fivefold and 75-move draws end the match by themselves with the right reason. A mate on the 150th half-move is a win.
5. Threefold and fifty-move draws do **not** end the match: **Call it a draw** appears for the player to move, works, and may be ignored.
6. Whoever moves first is light and sees light at the bottom; the other phone is flipped. This holds when the first mover is seat 1, and after a rematch swaps sides.
7. Async: tapping a target shows a ghost and commits nothing until **Play**. With both present, one tap commits and shows the Undo chip.
8. Promotion: async proposes a queen and lets me change it in one tap; live and solo open the picker; "Not yet" commits nothing. A knight promotion plays as a knight on both phones.
9. **Two-phone scenario.** Sam starts a partner match while Robin's app is closed. The light player moves with a postcard; the other phone gets exactly one notification whose link opens
   Catch-up, which plays that one move and then shows the postcard. They play G24. Both phones show the same position after every move, checkmate is shown on both with the king lying
   down, both see the same result card, each partner is granted the same Shells once, one result record exists, and the head-to-head shows one win for light.
10. Free undo: a move taken back before the partner opened the match never appears in their Catch-up. After they have seen it, Undo is a request.
11. Both partners tap **Play** and **Call it a draw** or two different moves at the same moment (reload race): one commit is stored, the other phone gets the "moved on" line and the shared position.
12. Head Start: with "The queen" the stronger partner starts without it, the tray shows +9 for the other from move one, and a win by checkmate gives the `odds-win` feat.
13. Solo in airplane mode at all three levels: legal moves only, mate in one is always taken, the answer arrives within 2.5 s at Surge on a mid-range phone, and the page stays responsive
    while it thinks.
14. The level cards show the real slip rates, and rules page 6 says who the Tide suits.
15. Every row of 4.9 produces its line, and none plays an error sound.
16. A match ended by "Call it" or an agreed draw shows its reason line and a still board; the View does not crash with `view.over === null`.
17. At 360 × 640 in both themes: no horizontal scroll, no vertical scroll in the play surface, 44 px cells, trays and row B fully visible. Checked on screenshots.
18. Keyboard only: select, move, promote and claim are all possible; each move is announced once.
19. Reduced motion: no piece travels; the mated king is drawn lying down.
20. The module writes no documents, imports only `@/core/*`, the four kits, `chess.js` and its own files; `chess.js` is not in the app's start-up bundle; only `engine.ts` mentions a name starting with `_`.

---

## 11. Build notes

### 11.1 Size and files

Size M: about 1,000 lines of code plus 450 of tests. One engineer, one session, assuming the kits.

| File | Contents | Lines |
|---|---|---|
| `feature.ts` | manifest | 15 |
| `App.tsx` | `<TableGameScreen def={def} />`, loaded by `feature.ts` with `load: () => import('./App')` (PLATFORM's name) | 6 |
| `def.ts` | wiring: game, `ruleSpecs: []`, preset `classic`, head starts, pages, `View`, bot, `scoreLines`, `feats`, `coach`, `bot.card: (l) => levelCard(botSpec, l)`, `bot.lines: TIDE_LINES`, `layout: { flipForSeat1: false, cellPx: 44, minViewPx: 432, ownSounds: true }`, looks | 80 |
| `engine.ts` | chess.js adapter (4.3) | 60 |
| `rules.ts` | state, setup, legal moves, apply, claims, keys, material, encode and decode | 230 |
| `explain.ts` | why-not lines and `describe` | 150 |
| `View.tsx` | board, trays, row B, animation mapping | 240 |
| `Promotion.tsx` | strip and picker | 80 |
| `bot.ts`, `bot.worker.ts` | search, evaluation, levels; `serveBot(botSpec)` | 230 |
| `content.ts` | all strings, pages without JSX | 130 |
| `demos.tsx` | six rule demos | 90 |
| `*.test.ts`, `rules.test-util.ts` | 11.2 | 450 |
| `e2e.play.mjs`, `README.md` | two-phone scenario; notes | 120 |

`rules.ts`, `explain.ts`, `engine.ts` and `bot.ts` run in the worker: no React, no SDK, only type imports from the kits except `IllegalMoveError`, `otherSeat` and the bot kit's own helpers.
`connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec)` appears only in `def.ts`.

Build order: `engine`, `rules`, vectors → `explain` → `def` with a static `View` → selection and animation → promotion, claim, trays → bot → demos, e2e, screenshots.

### 11.2 Pure units that need tests

- `engine`: members exist; raw perft equals public perft; `cellOf`.
- `rules`: all of 4.15; `keyOf` golden value; `encode`/`decode` round trip over every legal move of G2; missing or needless `promo` refused; `claim` refused when not claimable; both values of
  `firstSeat`; the six Head Start positions and move counts; material lead with odds and after promotion; `taken` for en passant.
- `rules` fuzz: `fuzzSelfPlay(chessGame, { games: 40, rules: {}, seed: 'chess', maxCommits: 700, invariant })`. Invariant: `reps.length === halfMoveClock + 1` for matches from the normal start, `reps.length ≤ 151`, exactly one
  king per colour, JSON under 4 KB. Random games ran 46 to 496 half-moves, half of them over 314 **(run: 200 games)**, so give the test a 60 s timeout and expect several seconds. Report the finished count; do not
  require every random game to finish.
- `explain`: one position per row of 4.9 and each castling reason; the examples of 4.10.
- `bot`: takes mate in one at every level on `6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1` (`d1d8`), `r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4` (`h5f7`) and
  `rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2` (`d8h4`) **(all found at Ripple's depth, run)**; captures the hanging queen in `4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1` (`c3d5`) with noise and slips off;
  evaluation of a colour-mirrored position is equal and opposite; board is unchanged after a timed-out search; claims only when worse than −150; `selfPlay` of two Ripple games finishes legally with `maxNodes` set.
- `feats` on G23, an odds win, and a called match. `content`: page lengths. `coach`: one position per line and null.

### 11.3 `e2e.play.mjs` outline

1. A opens `/f/table-chess`, starts a partner match. Find which phone shows "Your go": that phone is light.
2. On the light phone play the first move of G24 (`a2a3`), adding a postcard through the shell's link before **Play**. That phone shows no Catch-up for its own move.
3. The other phone opens the match: Catch-up, the postcard text, then "Your go". Screenshot both boards (one is flipped).
4. Play the rest of G24, tapping `[data-tb-cell]` with `row × 8 + column`. Press **Play** when it is shown; it is absent while both phones are present.
5. After each move compare the token lists of both phones.
6. Expect checkmate and the same result on both. Screenshots at 360 px in both themes.
7. Start a practice game, set the browser offline, make one move, expect a reply.

### 11.4 Decisions other owners may want to know

1. Light is the first mover, not seat 0. Core's "record by who moved first" is therefore the record as light.
2. Draw claims are ordinary moves, so undo, replay, team mode and the Tide need nothing special.
3. `chess.js` stays wrapped in one file. A later shuffled back-rank variant can use its FEN support plus our own castling for unusual king and rook files, which chess.js does not provide.

### 11.5 Kit assumptions and fallbacks

Checked against the code present on the day of writing: `table-core-kit` and `table-bot-kit` types; `table-board-kit` spec. `table-shell-kit` had a specification (without its sections 5–11) and no code.

| # | Assumption | If it does not hold |
|---|---|---|
| A1 | `Board` takes `tones`, `flip`, `rotateSide`, `anim`, `reserve`; `PieceRow` exists; `useSelectMove` accepts `say` and `hints`. | Draw through `renderToken` with `ChessPiece tone`; rotate in `renderToken`; build the tray from standalone `ChessPiece size={22}`. |
| A2 | Drag (`BOARD_CAPS.drag`, true today). | Nothing to do; tap-tap is complete. |
| A3 | The View area is full width and gets about 436 px of height at 360 × 640. | Keep the board inside 328 px (41 px cells, still above the 36 px preview limit); set `cellPx: 41`, `minViewPx: 408`. |
| A4 | `p.policyFor(move)` answers what a tap would do; solo counts as live. | If a move is proposed rather than committed, the promotion strip still works, because it depends only on `proposed`. |
| A5 | The shell compares moves by `encode` against `session.legal`, so `=` is accepted like any move. | Ask the shell owner; do not bypass `propose`. |
| A6 | The shell has the postcard link (it does). | Nothing to do. |
| A7 | The mode list follows `availableModes`; the shell's spec names team mode in v1 while core's capability is off. | No change here either way. |
| A8 | Result copy can show our reason line. | It is visible in row B and the log anyway. |

If a kit is missing at the end of the session: finish and test `engine`, `rules`, `explain`, `bot` and `content`, which need only types, and report exactly what could not be verified. Never create files in a kit's folder.

### 11.6 Risks

| Risk | Mitigation |
|---|---|
| Bot strength and speed on mid-range phones | Fixed node-friendly design, time boxes, three levels that differ in kind (quiescence) and not only in depth. Time-boxed (4.12). Test under 4× CPU throttling. |
| chess.js internals change | One adapter, one guard test, version locked in the lockfile; upgrades need the owner's say-so. |
| Slow `legalMoves` freezing taps | Raw generator plus cache; never call `moves({ verbose: true })` in a render. |
| Repetition or 50-move counts drift | Never trust chess.js history after a FEN load; `reps` and the FEN clock are the only sources. The fuzz invariant ties them together. |
| Seat and colour mixed up | Convert in two helpers only (`seatOf(colour, light)`, `colourOf(seat, light)`); every vector also runs with `firstSeat: 1`. |
| A wrong promotion committed by habit | Preview by default; picker when instant; Undo. |

### 11.7 v1 and later

**v1 (must ship):** full legal play through chess.js; all draws, claims and agreement; promotion; partner mode async and live; solo at three levels, offline; Catch-up; Head Start; trays, check and mate presentation; why-not lines; readable
move log; the shell's hint drawn on the board; six rules pages; feats; tests and the two-phone scenario.

**Later, in this order:**

1. **The whole letter**: step through a finished match move by move with its postcards, from `session.history()` and `stateAt`, as a keepsake.
2. Us vs the Tide and one-phone mode when core and shell enable them (test only).
3. Chess postcard openers (6.4) in the shell's sheet, once it accepts a game's own ideas.
4. A shuffled back-rank preset, then a small quick board.
5. "If they play this, I'll answer that": one conditional reply, kept in a private document until used.
6. Key-moment review after the match, phrased kindly and only on request.
7. An optional sand timer for sofa games. Off by default.

Never: ratings, streaks, accuracy scores, countdown clocks by default, wagered Shells, hidden bot handicaps, or copy that scolds a move or a slow reply.

---

## Changes (after the kits were built)

1. No postcard UI here: the shell ships it. Row B, 3.5, 6.4, the file list and the tests follow.
2. Promotion asks `p.policyFor(move)` instead of `confirmPolicy`.
3. The View area is full width: root `w-full`, no negative margins.
4. `def` gains `coach`, `bot.card`, `bot.lines` and `layout.ownSounds`. `ChessEvent` extends `TableEvent`.
5. `p.hint` is drawn in v1; drag works in v1.

