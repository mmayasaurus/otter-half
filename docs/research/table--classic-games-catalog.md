# Classic board, card and dice games for two — rules catalog

Research domain: `table-` (tabletop classics) · Angle: catalog of traditional two-player games with complete rules.

**How to read this file.** Section 1 is the ranked master table (55 games). Sections 2–5 give complete rules per
game (boards, tiles, cards, dice). Section 6 collects the rules that are hard to implement correctly, with test
vectors. Section 7 is the trademark / naming sheet. Sections 8–10 are sentiment, ideas and sources.

**Confidence notes.**
- Rules below combine this session's web searches with long-established public-domain rules. pagat.com (the
  best single reference for card rules) could be *searched* but not *fetched* from this session (host not on the
  network allowlist), so a few card-game numbers that vary by source are marked **VERIFY** with the variant spread.
- "Fun for couples" scores (1–5) and effort sizes are the researcher's judgment, not measured data.
- Effort uses the brief's scale: S ≈ 300–600 lines, M ≈ 600–1500, L ≈ 1500–3000 (assuming shared kits exist).
- Game *rules* are not protectable; *names, art, board trade dress and rulebook text* can be. Every entry lists
  the generic name to ship under. All rule text here is freshly written.

---

## 1. Master ranking

Fun = fun for a couple on phones (teachable in 2 minutes, tension/laughs, tolerant of skill mismatch, right
length). Async = how well it survives "one plays now, the other tonight" (A great · B fine · C awkward · RT =
needs both online). Hidden = needs private documents.

| # | Ship under this name | Family | Fun | Effort | Async | Length | Hidden | Biggest implementation risk |
|---|---|---|---|---|---|---|---|---|
| 1 | Yacht dice | dice | 5 | S | A | 8–12 min | no | joker rule for extra five-of-a-kind |
| 2 | Sea Battle | pencil/board | 5 | M | B | 10–15 min | yes | resolving shots against a private board |
| 3 | Four in a Row | board | 4.5 | S | A | 3–8 min | no | none (first-player advantage → alternate) |
| 4 | Gin Rummy | cards | 5 | M–L | B | 15–30 min | yes | optimal meld/deadwood split, lay-offs |
| 5 | Cribbage | cards | 5 | L | C | 15–30 min | yes | pegging runs, go/31, hand counting |
| 6 | Mancala (Kalah rules) | board | 4.5 | S | A | 5–10 min | no | lap sowing, end sweep, extra-turn chains |
| 7 | Ten Thousand (hot-dice game) | dice | 4.5 | S | A | 10–15 min | no | validating a scoring selection |
| 8 | Backgammon | board+dice | 5 | L | B | 10–25 min | no | forced-move rules, bearing off |
| 9 | Dots and Boxes | pencil | 4 | S | A | 5–10 min | no | touch targets for edges |
| 10 | Golf (six-card) | cards | 4.5 | M | A | 8–30 min | partly | end-of-round extra turn |
| 11 | Crazy Eights | cards | 4 | M | B | 5–10 min/hand | yes | stock reshuffle, action-card stacking |
| 12 | Reversi | board | 4 | S | A | 10–20 min | no | forced pass, end detection |
| 13 | Speed | cards | 4.5 | M | RT | 1–3 min | yes | simultaneous-play conflict resolution |
| 14 | Checkers | board | 4 | M | A | 10–20 min | no | mandatory multi-jump enumeration |
| 15 | Code Breaker (bulls & cows) | pencil | 4 | S | A | 5–10 min | yes | feedback with duplicate symbols |
| 16 | Pairs (concentration) | cards | 4 | S | A | 5–8 min | no | none |
| 17 | Dominoes (Draw / Block) | tiles | 4 | M | B | 15–25 min | yes | laying out the chain on a narrow screen |
| 18 | Liar's Dice | dice | 4 | M | B | 5–10 min | yes | reveal handshake, wild-ones bid ladder |
| 19 | Chess | board | 4 | L | A | 20–60 min | no | legality, draws, promotion UX |
| 20 | Royal Game of Ur | race | 4 | M | B | 10–15 min | no | path geometry |
| 21 | Ultimate Tic-Tac-Toe | pencil | 3.5 | S | A | 5–10 min | no | "sent to a closed board" rule |
| 22 | Pig | dice | 3.5 | S | A | 3–5 min | no | none |
| 23 | Shut the Box | dice | 3.5 | S | A | 3–6 min | no | subset-sum move validation |
| 24 | Sixty-Six | cards | 4 | M–L | C | 15–20 min | yes | two-phase follow rules, closing, marriages |
| 25 | Rummy 500 | cards | 4 | L | B | 20–40 min | yes | multi-card discard pickup |
| 26 | Gomoku (Five in a Row) | board | 3.5 | S | A | 5–15 min | no | 15×15 board on a 360 px screen |
| 27 | German Whist | cards | 3.5 | M | C | 10–15 min | yes | none (cleanest trick-taker for two) |
| 28 | Nine Men's Morris | board | 3.5 | M | A | 10–20 min | no | mill/removal edge cases, blocked = loss |
| 29 | Thirty-One | cards | 3.5 | S–M | B | 5–10 min | yes | knock sequencing |
| 30 | Scopa | cards | 3.5 | M | B | 10–15 min | yes | capture choice, primiera scoring |
| 31 | Go 9×9 | board | 3.5 | L | A | 10–20 min | no | ko/superko, dead stones, scoring |
| 32 | Capture Go (first capture) | board | 3.5 | S | A | 3–8 min | no | none (teaching ramp for Go) |
| 33 | Ludo-style race | race | 3.5 | M | C | 20–40 min | no | length; many no-choice turns |
| 34 | Dominoes — All Fives | tiles | 3.5 | M | B | 15–25 min | yes | spinner, end-sum scoring |
| 35 | Hex | board | 3 | S | A | 5–15 min | no | hex grid touch + swap UX |
| 36 | Durak (two-player) | cards | 3.5 | M | C | 8–12 min | yes | attack/defend state machine |
| 37 | Spite and Malice | cards | 3.5 | M–L | B | 15–25 min | yes | many piles on a phone |
| 38 | Go Fish (pairs variant) | cards | 3 | S–M | C | 5–10 min | yes | ask/answer handshake |
| 39 | Fox and Geese | board | 3 | S–M | A | 5–10 min | no | balance (choose variant by self-play) |
| 40 | Tablut (hnefatafl family) | board | 3 | M | A | 10–20 min | no | rule-set choice, king capture |
| 41 | Oware | board | 3 | S–M | A | 10–15 min | no | grand-slam and must-feed rules |
| 42 | Bezique *or* two-hand Pinochle | cards | 3 | L | C | 30–45 min | yes | meld bookkeeping |
| 43 | Cassino | cards | 3 | L | B | 15–20 min | yes | builds |
| 44 | Chinese Checkers (2 players) | board | 3 | M | A | 15–25 min | no | hop-chain pathfinding, star board |
| 45 | Ship, Captain, Crew | dice | 3 | S | A | 2 min | no | none |
| 46 | Midnight (1-4-24) | dice | 3 | S | A | 2 min | no | none |
| 47 | Beetle (draw-a-creature) | dice | 3 | S | A | 5 min | no | none |
| 48 | Snap / Slapjack | cards | 3 | S–M | RT | 2–5 min | no | latency fairness |
| 49 | SOS | pencil | 2.5 | S | A | 5–10 min | no | none |
| 50 | Konane | board | 2.5 | S | A | 5–10 min | no | none |
| 51 | Hasami Shogi | board | 2.5 | S | A | 10 min | no | none |
| 52 | Threes / Mexico / Poker Dice | dice | 2.5 | S | A | 2–5 min | no | none |
| 53 | War | cards | 2.5 | S | A | 2 min (auto) | no | can loop forever — needs a cap |
| 54 | Nim | pencil | 2 | S | A | 1–2 min | no | none |
| 55 | Connect6 / Breakthrough (modern, free rules) | board | 2.5 | S | A | 5–15 min | no | not "traditional" — see §7 |

### Suggested build tiers

- **Tier 1 (highest fun per line of code, all S):** Yacht dice, Four in a Row, Mancala, Ten Thousand, Dots and
  Boxes, Reversi, Pig, Shut the Box, Code Breaker, Pairs, Ultimate Tic-Tac-Toe, Gomoku, Capture Go.
- **Tier 2 (the "evening ritual" games, M–L):** Sea Battle, Gin Rummy, Cribbage, Backgammon, Golf, Crazy Eights,
  Checkers, Dominoes, Speed, Liar's Dice, Chess.
- **Tier 3 (depth and variety):** Royal Game of Ur, Sixty-Six, German Whist, Rummy 500, Nine Men's Morris,
  Go 9×9, Scopa, Thirty-One, Ludo-style race, Hex, Durak.
- **Later:** Bezique/Pinochle, Cassino, Spite and Malice, Tablut, Oware, Chinese Checkers, minis.

### Kits these imply

| Kit (suggested id) | Used by | Must provide |
|---|---|---|
| `table-kit-board` | every grid game | square/hex/graph boards as SVG, tap-to-select + tap-to-move, legal-move dots, last-move highlight, piece slide/flip/capture animation, coordinate helpers, win-line highlight |
| `table-kit-cards` | every card game | 52-card (+jokers, 24/32/36/40-card subsets) model, seeded shuffle, hand fan with drag/tap, piles, meld rows, card-flip animation, suit glyphs drawn in SVG, sort hand, large-index accessibility deck |
| `table-kit-dice` | dice games, backgammon, race games | seeded committed dice stream, tumble animation, hold/keep toggles, roll history, luck stats |
| AI helpers (inside each feature) | solo / partner away | generic minimax + alpha-beta for boards; heuristic bots for cards/dice; run in a Web Worker |

---

## 2. Board and pencil games — complete rules

Format per game: **Setup · Turn · Win · Variants (default in bold) · Length · Name · Effort · Tricky**.

### 2.1 Chess

- **Setup.** 8×8, light square at each player's right. Back rank R N B Q K B N R (queen on her own colour),
  eight pawns in front. White moves first.
- **Moves.** King 1 any direction; queen any distance any line; rook orthogonal; bishop diagonal; knight L-jump
  (2+1), may leap; pawn 1 forward (2 from its start rank if both squares empty), captures 1 diagonally forward.
  - *Castling:* king moves two toward a rook, rook hops over. Legal only if neither piece has moved, squares
    between are empty, king is not in check, and the king does not pass through or land on an attacked square
    (the rook may be attacked or pass an attacked square).
  - *En passant:* a pawn that just advanced two squares may be captured, on the very next move only, by an
    enemy pawn on an adjacent file as if it had moved one.
  - *Promotion:* a pawn reaching the last rank must become Q, R, B or N of its colour.
  - A move that leaves your own king in check is illegal.
- **Win.** Checkmate; resignation. (Timeouts only if clocks are on.)
- **Draws.** Stalemate; dead position (no mate possible by any legal sequence — at minimum K v K, K+B v K,
  K+N v K, K+B v K+B with same-coloured bishops); agreement; threefold repetition and 50-move rule (claimable);
  fivefold repetition and 75-move rule (automatic under FIDE Article 9.6).
- **Variants.** **Standard, no clock, draw prompt at threefold / 50 moves, automatic at fivefold / 75.**
  Options: correspondence pace (default) vs live clock (5+3, 10+0); Chess960 (shuffled back rank, generic name);
  mini boards (5×6, 6×6 "Los Alamos" without bishops) for 5-minute games; piece-odds handicap for mismatched
  couples (stronger player starts without a knight / rook / queen).
- **Length.** 20–60 min live; days async (30–40 moves each).
- **Name.** "Chess" is generic.
- **Effort.** L (rules ~600 lines + UI + bot). Bot: alpha-beta depth 3–4 with piece-square tables in a worker.
- **Tricky.** Pinned-piece legality, castling through check, en passant discovered check, underpromotion picker,
  repetition key (see §6.1), insufficient-material detection, stalemate vs checkmate.

### 2.2 Checkers (English draughts / American checkers)

- **Setup.** 8×8, play on the 32 dark squares, 12 men each on the three nearest rows. Dark moves first.
- **Turn.** A man moves one square diagonally forward to an empty square. Capture by jumping an adjacent enemy
  piece diagonally forward into the empty square beyond; the jumped piece is removed. If the same piece can jump
  again it must continue (multi-jump, may change direction). **Capturing is mandatory**; with several capture
  options you choose freely (no "take the most" rule in English draughts), but a started multi-jump must be
  completed.
- **Kings.** A man reaching the far row is crowned and its move ends there (even mid-jump). Kings move and
  capture one square diagonally in all four directions (no flying kings).
- **Win.** Opponent has no pieces or no legal move. Draw by agreement, by threefold repetition, or (app
  convention; tournament rule **VERIFY**) 40 moves each with no capture and no man advanced.
- **Variants.** **English rules with forced capture**; toggle "relaxed jumps" (capture optional — common kitchen
  rule, weaker strategically). International draughts: 10×10, 20 men, men capture backward too, flying kings,
  must take the maximum number. Russian/Brazilian: 8×8 with backward capture and flying kings. Giveaway
  checkers: first to lose all pieces (or be blocked) wins.
- **Length.** 10–20 min. **Name.** generic. **Effort.** M.
- **Tricky.** Enumerating all jump sequences; UI for picking between branching multi-jumps (tap each landing
  square); explaining "you must jump" (highlight the forced pieces); crowning ends the move.

### 2.3 Reversi

- **Setup.** 8×8. Four discs in the centre, same colours on a diagonal (light on d4/e5, dark on d5/e4). Dark first.
- **Turn.** Place a disc so that at least one straight line (8 directions) runs from the new disc through one
  or more contiguous enemy discs to another of your discs; flip every enemy disc bracketed in every such
  direction. If you have no legal placement you must pass; if you have one you must play.
- **Win.** When neither player can move (usually a full board), most discs wins; equal = draw.
- **Variants.** **Fixed modern opening.** Historic Reversi: the first four discs are placed freely in the
  centre and each player has only 32 discs. Scoring option: empty squares go to the winner. Handicap: weaker
  player is pre-given 1–4 corners. 6×6 quick board.
- **Length.** 10–20 min (max 60 placements). **Name.** "Reversi" (the common alternative name is a trademark, §7).
- **Effort.** S. **Tricky.** Auto-pass with a clear toast; ending when both must pass before the board is full.

### 2.4 Four in a Row

- **Setup.** Vertical grid, 7 columns × 6 rows, 21 discs each.
- **Turn.** Drop one disc into a non-full column; it falls to the lowest empty cell.
- **Win.** Four of your discs in a line (horizontal, vertical or diagonal). Full grid (42) with no line = draw.
- **Variants.** **7×6 classic, loser of the previous game starts.** "Pop out" (instead of dropping, remove your
  own disc from a bottom cell so the column shifts down); five-in-a-row on 9×6; 8×7 board.
- **Length.** 3–8 min. **Name.** "Four in a Row" (never the Hasbro mark). **Effort.** S.
- **Tricky.** Nothing; note the first player wins with perfect play (centre column), so alternate starts.

### 2.5 Gomoku (Five in a Row)

- **Setup.** Empty 15×15 grid (stones on intersections or cells). Dark first.
- **Turn.** Place one stone on any empty point. No captures, no moving.
- **Win.** Five in an unbroken line (horizontal, vertical, diagonal). Full board = draw.
- **Variants.** **Freestyle (five or more wins) on 13×13 for phone legibility, with a one-time swap offer after
  the third stone.** Standard gomoku: exactly five (six or more does not win). Renju: extra restrictions on
  dark (no double-three, double-four, overline). Swap2 opening: first player places 2 dark + 1 light; second
  player chooses dark, light, or places 2 more and hands the choice back. Related modern free game: Connect6
  (first move one stone, then two stones per turn, six in a row wins) — very fair.
- **Length.** 5–15 min. **Name.** generic ("Gomoku", "Five in a Row"). The capture variant sold commercially is
  a trademark — do not use that name. **Effort.** S.
- **Tricky.** 15 columns at 360 px is ~22 px per cell: needs tap-then-confirm or a magnifier loupe.

### 2.6 Dots and Boxes

- **Setup.** A grid of dots; **6×6 dots = 5×5 boxes (25, so no ties)**.
- **Turn.** Draw one horizontal or vertical line between two adjacent unjoined dots. If the line completes the
  fourth side of one or two boxes you claim them and **must** move again; otherwise the turn passes.
- **Win.** When every line is drawn, most boxes wins.
- **Variants.** 3×3 boxes (2 min), 4×4 (16 boxes, ties possible), 7×7; "Swedish" (outer border pre-drawn);
  "Icelandic" (two borders pre-drawn); mini-prompt or reward hidden under some boxes (see ideas).
- **Length.** 5–10 min. **Name.** generic. **Effort.** S.
- **Tricky.** Edge hit-areas need to be ≥ 40 px; one line can complete two boxes (2 points, still one bonus
  move); chains of forced captures are the whole strategy, so animate them quickly.

### 2.7 Sea Battle

- **Setup.** Each player privately places a fleet on their own 10×10 grid, ships straight (horizontal or
  vertical), no overlap. Fleet options: (a) five ships of length 5, 4, 3, 3, 2 = 17 cells; (b) European
  pencil-and-paper fleet 1×4, 2×3, 3×2, 4×1 = 20 cells with ships not allowed to touch, even diagonally.
- **Turn.** Name a cell on the enemy grid. Owner answers miss or hit, and announces "sunk" when a ship's last
  cell is hit. Mark the result.
- **Win.** First to sink the whole enemy fleet.
- **Variants.** **10×10, fleet (a), ships may touch, "fire again on a hit" ON (shortens the game), sunk ships
  revealed.** Salvo: fire as many shots per turn as you have ships afloat. Quick 8×8 with 4, 3, 3, 2, 2.
  No-touching rule (then sinking a ship auto-marks its surrounding cells as misses).
- **Length.** 10–15 min live; ~35–60 shots each, so async play should use Salvo ("fire 3–5 shots per visit").
- **Name.** "Sea Battle". Theme the vessels yourselves (rafts, kelp boats); do not copy the commercial board look.
- **Effort.** M. **Tricky.** Hidden boards with no server logic — see §6.9; placement UX (drag, rotate,
  randomise); auto-marking around sunk ships if no-touch is on.

### 2.8 Mancala (Kalah rules)

- **Setup.** Two rows of six houses, one store at each end (yours is on your right). **4 seeds per house** (48).
- **Turn.** Pick up all seeds from one of your houses and sow them one per pit counter-clockwise, including
  your own store, skipping the opponent's store.
  - Last seed in your store → take another turn.
  - Last seed in one of your own houses that was empty → capture that seed plus everything in the opposite
    house into your store (**only if the opposite house is non-empty**).
- **End / win.** When all six houses on one side are empty, the other player moves the seeds left on their side
  into their own store. Most seeds wins; 24–24 is a draw.
- **Variants.** 3 seeds (beginner), 5 or 6 seeds (longer); "empty capture" (capture even when the opposite house
  is empty); leftover seeds not counted; pie rule (second player may swap sides after the first move) — useful
  because the first player has a proven edge with 4 seeds.
- **Length.** 5–10 min. **Name.** "Mancala" (family name, generic). **Effort.** S.
- **Tricky.** Laps (13+ seeds wrap round and can land in the starting house, triggering a capture — see §6.6),
  chained extra turns, end-of-game sweep animation.

### 2.9 Oware (second mancala, different feel)

- **Setup.** 2×6 houses, 4 seeds each; no sowing into stores (captures are kept aside).
- **Turn.** Sow one house counter-clockwise, one per house, skipping the origin house if you lap it (12+ seeds).
  If the last seed makes an **opponent's** house contain exactly 2 or 3, capture them, then keep capturing
  backwards through consecutive opponent houses that also hold 2 or 3.
- **Rules of courtesy.** If the opponent has no seeds you must make a move that gives them some if possible.
  A move that would capture *all* the opponent's seeds ("grand slam") is **played but captures nothing**
  (most common ruling; variants exist).
- **Win.** First to capture 25+ of the 48. 24–24 draw. If a player cannot be fed, the mover takes the remaining seeds.
- **Length.** 10–15 min. **Name.** generic. **Effort.** S–M.

### 2.10 Nine Men's Morris

- **Setup.** Board of 24 points: three concentric squares joined at the midpoints of their sides. 9 men each.
- **Phase 1 – placing.** Alternately place one man on any empty point. Completing a **mill** (three of yours
  along one marked line) lets you remove one enemy man from the board — not one inside a mill unless all
  enemy men are in mills.
- **Phase 2 – moving.** With all men placed, slide one man along a line to an adjacent empty point. Forming a
  mill removes an enemy man as above. Opening and re-closing the same mill is legal.
- **Phase 3 – flying (default on).** A player reduced to three men may move a man to any empty point.
- **Win.** Opponent is reduced to two men, or cannot make a legal move.
- **Draw.** Threefold repetition, or (app convention) 50 moves with no mill. The game is a proven draw.
- **Variants.** No flying; two mills formed at once in placing removes two; Three / Six / Twelve Men's Morris
  (twelve adds diagonals).
- **Length.** 10–20 min. **Name.** generic ("Mills", "Merels"). **Effort.** M.
- **Tricky.** Board is a graph, not a grid (24 nodes, 16 mill lines as data); "blocked = loss" also applies the
  moment placing ends; removal rule when all enemy men are in mills.

### 2.11 Backgammon

- **Setup.** 24 points, 15 checkers each, moving in opposite directions toward each player's home board
  (points 1–6). From each player's own numbering: 2 on the 24-point, 5 on the 13-point, 3 on the 8-point, 5 on
  the 6-point. Two dice each (or shared), optional doubling cube.
- **Start.** Each rolls one die; higher moves first using those two numbers (re-roll ties).
- **Turn.** Roll two dice; move one checker per die (the same checker may take both). A checker may land on any
  point not held by two or more enemy checkers. Doubles are played four times.
  - **You must use both numbers (all four of a double) if any legal sequence allows it.** If only one number
    can be played you must play it; if either can be played but not both, you must play the higher.
  - Landing on a single enemy checker (a blot) **hits** it to the bar. A player with checkers on the bar must
    enter them (into the opponent's home board, on the point matching a die) before any other move; if entry
    is impossible the turn is lost.
- **Bearing off.** Only when all 15 of your checkers are in your home board. A die bears off a checker from the
  matching point; if that point is empty you must make a legal move from a higher point; if there are no
  checkers on higher points you must bear off from the highest occupied point. If a checker is hit during
  bear-off it must re-enter and come home before bearing off resumes.
- **Win.** First to bear off all 15. Value: single = 1; gammon (loser bore off none) = 2; backgammon (loser bore
  off none and still has a checker on the bar or in the winner's home board) = 3.
- **Doubling cube.** Before rolling, the player with access to the cube may offer to double the stakes; the
  opponent accepts (and now owns the cube) or concedes at the current value. Match play adds the Crawford rule
  (when a player first reaches match point minus one, the next single game is played without doubling).
- **Variants.** **Single games, cube off; optional "match to 3/5 with cube and Crawford".** Jacoby rule (money
  play: gammons count only after a double); Nackgammon and Hypergammon (3 checkers, 3-minute games);
  Acey-deucey; Tavli trio.
- **Length.** 10–25 min (~25–30 rolls each). **Name.** generic. **Effort.** L.
- **Tricky.** Full legal-play generation (§6.3), bar entry, overshoot bear-off, partial doubles, undo before
  confirm, perceived dice fairness (§8).

### 2.12 Go on 9×9

- **Setup.** Empty 9×9 grid (81 points). Dark plays first.
- **Turn.** Place a stone on an empty point, or pass. Stones of one colour connected along lines form a group;
  a group's liberties are the empty points adjacent to it. After placing, remove every enemy group with no
  liberties. A move that would leave your own group with no liberties after that removal is illegal (no suicide).
- **Ko.** A move may not recreate a previous whole-board position (**positional superko — simplest to
  implement and covers basic ko**).
- **End.** Two consecutive passes. Players then agree which stones are dead and remove them.
- **Scoring.** **Area scoring**: your stones on the board + empty points that reach only your colour. Light
  receives komi; **7 points on 9×9 under area scoring** (draws possible), or 6.5 / 7.5 to force a result.
  Territory (Japanese) scoring is the alternative: surrounded empty points + prisoners, komi ~6.
- **Variants.** 13×13 later; handicap = weaker player takes dark with 2–4 pre-placed stones and no komi.
- **Length.** 10–20 min. **Name.** generic. **Effort.** L (scoring phase + a bot are the cost).
- **Tricky.** Capture-before-suicide ordering, superko hashing, dead-stone agreement (§6.5).

### 2.13 Capture Go (teaching ramp)

- Same placement and capture rules as Go; **the first player to capture any stone wins** (or first to 3 / 5).
  No ko or scoring needed. 3–8 min. Effort S. A good "learn Go together" first rung.

### 2.14 Hex

- **Setup.** Rhombus of hexagonal cells, **11×11** standard (9×9 or 7×7 for phones). Each player owns two
  opposite edges.
- **Turn.** Place one stone of your colour on any empty cell. Stones never move.
- **Swap rule (default on).** After the very first stone, the second player may choose to take that move as
  their own (swap sides) instead of replying.
- **Win.** Connect your two edges with an unbroken chain. Draws are impossible.
- **Length.** 5–15 min. **Name.** generic. **Effort.** S (hex rendering + flood-fill / union-find).

### 2.15 Ultimate Tic-Tac-Toe

- **Setup.** A 3×3 arrangement of nine small 3×3 boards.
- **Turn.** The first player marks any cell. Thereafter the *cell position* just played dictates the *small
  board* the opponent must play in (top-right cell → top-right board).
- **Small boards.** Three in a row wins that small board for good; no further moves are made there.
- **If you are sent to a board that is already won or full → play in any open board.**
- **Win.** Three small boards in a row. If all boards are decided without that, draw (tie-break option: most
  small boards).
- **Variants.** Drawn small boards count for neither (**default**) or for both; play continues in won boards
  (weaker — allows a forced win); "winner of that board chooses" rule.
- **Length.** 5–10 min. **Name.** generic. **Effort.** S.

### 2.16 Ludo-style race game

- **Setup.** Cross-shaped track: 52-square shared loop, a coloured home column (5 squares + home) per player,
  4 tokens each starting in a yard. One die. Two players take opposite corners.
- **Turn.** Roll. A 6 lets you bring a token from the yard onto your start square, and always grants another
  roll (three 6s in a row forfeit the turn). Otherwise move one token forward by the roll; if no token can
  move, pass.
- **Capture.** Landing on a square with a single enemy token sends it back to its yard. Start squares (and
  marked star squares in the South-Asian variant) are safe. Two of your own tokens on a square form a block
  (variant: cannot be passed or captured).
- **Home.** A token turns into its home column after a full lap and needs an exact roll to reach home.
- **Win.** First to bring all four tokens home.
- **Variants for two.** **Each player runs two colours (8 tokens) or a quick mode with 2 tokens each**; bonus
  move for captures/home; enter on 1 or 6; doubling tokens.
- **Length.** 20–40 min (too long — default to quick mode ≈ 10 min). **Name.** "Ludo" is treated as generic
  in most places, but several sibling race games are trademarks (§7) — safest is an original name.
- **Effort.** M. **Tricky.** Auto-play no-choice turns so async play is not 100 trivial taps.

### 2.17 Royal Game of Ur (ancient race game, better for two than Ludo)

- **Setup.** 20-square board: each player has a private lane of 4 squares, then both share a middle lane of 8,
  then each exits through 2 more private squares. 7 pieces each. Four two-sided dice (count 0–4).
- **Turn.** Roll; move one piece forward by the total (0 = lose turn). You may not land on your own piece.
  Landing on an enemy piece in the shared lane sends it back to the start. **Rosette squares** (three per side
  path, one of them in the middle of the shared lane) give an extra roll, and a piece on the central rosette
  cannot be captured. Exact roll to bear off. No legal move = pass.
- **Win.** First to bear off all seven.
- **Length.** 10–15 min. **Name.** generic (ancient). **Effort.** M. Rule set is the modern reconstruction in
  common use; alternatives exist.

### 2.18 Fox and Geese

- **Setup.** 33-point cross board (the peg-solitaire shape). One fox on the centre; **13 geese** filling one
  arm plus the adjacent full row.
- **Turn.** Geese side moves one goose one step along a line (forward or sideways, not backward). The fox moves
  one step in any direction along a line, or captures by jumping an adjacent goose to the empty point directly
  beyond; multiple jumps allowed; capturing is optional. Geese cannot capture.
- **Win.** Geese win by leaving the fox with no legal move. The fox wins when too few geese remain to trap it
  (convention: 5 or fewer) or when it slips behind them.
- **Variants.** 15 or 17 geese (usually paired with "no diagonal moves" for geese); geese may move backward;
  diagonal lines on/off; fox may choose its start point.
- **Balance warning.** Sources disagree: 13 geese is reported to favour the fox, 17 to favour the geese. **Pick
  the default by bot self-play and always play a two-leg match with sides swapped.**
- **Length.** 5–10 min per leg. **Name.** generic. **Effort.** S–M.

### 2.19 Tablut (hnefatafl family, asymmetric)

- **Setup.** 9×9. King on the centre "throne" with 8 defenders in a cross around it; 16 attackers in four
  T-shaped groups at the edge midpoints. Attackers move first.
- **Turn.** Every piece moves like a chess rook (any distance orthogonally, no jumping). Only the king may
  stand on the throne.
- **Capture.** Sandwich an enemy piece between two of yours on opposite orthogonal sides by *moving into*
  position (moving between two enemies yourself is safe). The king is captured when surrounded on all four
  sides (or three sides plus the throne).
- **Win.** King reaches any edge square → defenders win. King captured → attackers win.
- **Variants.** Corner-escape on 11×11 ("Copenhagen" rules), 7×7 Brandubh; king captured by two.
- **Length.** 10–20 min. **Effort.** M. Rule sets vary widely — choose one, document it, test balance.

### 2.20 Chinese Checkers (two players)

- Star board of 121 holes; each player fills one point with **15 pegs (two-player convention; 10 also played)**,
  opposite each other. A move is one step to an adjacent hole, or a chain of hops over single adjacent pegs
  (any colour) into the hole beyond; no captures. First to occupy the whole opposite point wins. Anti-blocking
  rule: if a target hole is held by an enemy peg that refuses to leave, you win when all *other* target holes
  are filled. 15–25 min. Name is generic. Effort M.

### 2.21 Code Breaker (bulls and cows)

- **Setup.** Each player secretly sets a code. **Colour version: 4 positions from 6 symbols, repeats allowed.**
  Number version: 4 distinct digits.
- **Turn.** Guess the opponent's code. Feedback: number of symbols correct in the correct position ("bulls"),
  and number correct but misplaced ("cows").
- **Win.** Duel format: both guess in parallel rounds; whoever cracks the code in fewer guesses wins (tie if
  equal). Cap at 10 guesses.
- **Variants.** 5 positions / 8 symbols (hard); no repeats (easy); feedback per position (kids' mode).
- **Length.** 5–10 min. **Name.** "Code Breaker" / "Bulls and Cows" (the 1970s peg-board brand is a trademark).
- **Effort.** S. **Tricky.** Duplicate handling in feedback (§6.8); code is a private document.

### 2.22 Pairs (concentration)

- Lay **20 cards (10 pairs)** face down (options 12 / 24 / 36). On your turn flip two: a match is kept and you
  go again; otherwise both turn back. Most pairs wins. 5–8 min. Use "Pairs" or "Concentration" — the obvious
  one-word name is a registered mark for this game in several countries. Effort S.

### 2.23 Small extras (each S)

- **SOS.** On a 6×6+ grid, write S or O in any empty cell; each S-O-S line you complete scores 1 and grants
  another turn; most points when full.
- **Konane.** Fill an 8×8 board with alternating dark/light stones; remove one dark and one adjacent light
  stone; then players alternately make an orthogonal jump over an adjacent enemy stone into an empty cell
  (multi-jumps in the same direction allowed), removing it. A player who cannot jump loses.
- **Hasami Shogi.** 9×9, nine pieces each on the home row, rook moves, custodial capture (one or a line of
  enemies sandwiched orthogonally). Reduce the opponent to one piece.
- **Nim.** Heaps of 3, 4, 5 (or 1-3-5-7); take any number from one heap; taking the last object wins (or
  loses, in misère). A one-minute "decider".
- **Connect6 / Breakthrough.** Modern (2003 / 2000) abstracts with freely usable rules; great bots-per-line
  ratio but not "traditional" — list them under their generic names only if the catalog needs more abstracts.

---

## 3. Tile games

### 3.1 Dominoes — Draw and Block

- **Setup.** Double-six set (28 tiles). Shuffle face down; **each player takes 7**; the other 14 form the boneyard.
- **Lead.** Highest double leads the first round (if none, highest tile); afterwards the previous winner leads.
- **Turn.** Add a tile to either open end of the line so touching ends match. Doubles sit crosswise but, in
  these basic games, do not open extra arms.
  - **Draw game:** if you cannot play, draw from the boneyard until you can (leave the last two tiles); if the
    boneyard is exhausted, pass.
  - **Block game:** no drawing; if you cannot play, pass.
- **Round end.** A player plays their last tile ("domino"), or the line is blocked (nobody can play). Blocked:
  lower pip total in hand wins the round.
- **Scoring.** Winner scores the opponent's remaining pips (blocked: the difference, or the opponent's total —
  pick one; **default: opponent's total minus own**). **Game to 100** (50 quick).
- **Length.** 3–5 min per round, 15–25 min per game. **Name.** generic. **Effort.** M.
- **Tricky.** Auto-layout of a snaking chain in portrait (bend at screen edges, scale down as it grows); blocked
  detection; choice of end when a tile fits both.

### 3.2 Dominoes — All Fives (Muggins)

- As the Draw game, plus: after each play, if the pips on all open ends sum to a multiple of 5 you score that
  sum (a crosswise double at an end counts both halves). The first double played is the **spinner** and can be
  built on all four sides. Round winner also scores the opponent's remaining pips rounded to the nearest 5.
  Play to 150 (**VERIFY** target; 100–250 seen). Effort M (shares 3.1's layout engine).

---

## 4. Card games — complete rules

Standard 52-card deck unless stated. "Deal alternates" in every multi-hand game. Card-point shorthand:
A-10-K-Q-J-9 = ace, ten, king, queen, jack, nine.

### 4.1 Cribbage (six-card, two players)

- **Values.** Ace = 1, 2–10 = pip, J/Q/K = 10. Rank order for runs: A-2-…-10-J-Q-K (ace always low).
- **Deal.** Cut for first deal (low card deals). 6 cards each. Each player discards 2 face down to form the
  **crib**, which belongs to the dealer. Non-dealer cuts; dealer turns the **starter**. Starter is a jack →
  dealer pegs 2 ("his heels").
- **The play (pegging).** Non-dealer leads. Players alternately lay one card face up in front of themselves,
  announcing the running total, which may never exceed 31. A player who cannot play without passing 31 says
  "go"; the other must keep playing while able, then pegs **1 for the go** (or **2 for exactly 31**). The count
  restarts at 0 and the player who did *not* play the last card leads. Playing the very last card of the hand
  pegs 1 (2 if it makes 31).
  - Pegging scores as cards fall: total of **15 → 2**; **31 → 2**; **pair → 2**, three of a rank in a row → 6,
    four → 12; **run** of three or more ranks formed by the most recent consecutive cards in any order → 1 per
    card. Pairs and runs cannot span a reset.
- **The show.** Count in strict order: **non-dealer's hand, dealer's hand, dealer's crib** — each using the
  starter as a fifth card:
  - each distinct combination of cards totalling 15 → 2;
  - each pair → 2 (three of a kind = 3 pairs = 6; four = 12);
  - each maximal run of 3+ → 1 per card, counted once per distinct combination (double run of three = 8 with
    its pair, etc.);
  - flush: four hand cards of one suit → 4, plus starter also that suit → 5; **a crib scores a flush only with
    all five**;
  - "nobs": jack in hand matching the starter's suit → 1.
- **Win.** First to **121** wins instantly, at any moment, including mid-pegging — which is why counting order
  matters. Optional skunk: loser below 91 counts as a double loss (below 61 triple).
- **Variants.** **121, automatic counting with an explain-the-score breakdown; toggle "count it yourself".**
  61-point short game; five-card cribbage (historic); muggins (claim points your opponent undercounts);
  lowball (first to 121 loses).
- **Length.** 15–30 min (≈ 9–10 deals). **Name.** generic. **Effort.** L.
- **Tricky.** §6.2. Async cost: up to eight alternating micro-plays per hand → auto-"go", auto-play of a
  forced last card, and show both hands' count in one screen.

### 4.2 Gin Rummy

- **Values.** Ace = 1 (low only: A-2-3 is a run, Q-K-A is not), 2–10 = pip, face cards = 10.
- **Deal.** 10 cards each; next card face up starts the discard pile; rest is the stock.
- **First turn.** Non-dealer may take the upcard or pass; if they pass, dealer may take it or pass; if both
  pass, non-dealer draws from the stock.
- **Turn.** Draw the top stock card or the top discard, then discard one card (not the discard just taken).
- **Melds.** Set: 3–4 cards of one rank. Run: 3+ consecutive cards of one suit. A card belongs to one meld only.
- **Knocking.** After drawing, if your unmatched cards (deadwood) would total **10 or less** after your discard,
  you may knock: discard, lay out melds and deadwood. The opponent lays out their melds and may **lay off**
  unmatched cards onto the knocker's melds (not allowed if the knocker has gin).
- **Scoring a hand.**
  - Knocker's deadwood lower → knocker scores the difference.
  - Opponent's deadwood equal or lower → **undercut**: opponent scores the difference + bonus.
  - **Gin** (no deadwood): gin bonus + opponent's deadwood; cannot be undercut.
  - Bonus values vary by source: gin 20 or 25; undercut 10, 20 or 25. **Default: gin 25, undercut 25** (a
    common app convention); pagat lists 20 / 10 as its base with 25 / 20 and 25 / 25 as common alternatives.
- **Dead hand.** If only two cards remain in the stock after a discard and nobody has knocked, the hand is void
  and re-dealt.
- **Game.** **First to 100 wins** (casual default). Traditional end-of-game extras: game bonus 100, "box"
  bonus 20–25 per hand won, shutout doubles — offer as "club scoring".
- **Variants.** Oklahoma gin (the first upcard's value sets the maximum knock count; a spade doubles the hand;
  an ace means gin only); straight gin (no knocking); big gin (all 11 cards melded, bonus 31).
- **Length.** 3–5 min per hand; 15–30 min per game. **Name.** generic. **Effort.** M–L.
- **Tricky.** §6.4 (deadwood optimisation and lay-offs).

### 4.3 Crazy Eights

- **Deal.** **7 cards each for two players** (5 with more). Turn one card to start the pile (an 8 is buried and
  replaced). Rest is the stock.
- **Turn.** Play one card matching the top card's suit or rank. **Eights are wild**: play one on anything and
  name the suit to follow. If you cannot (or choose not to) play, draw — **default: draw up to three, playing
  as soon as you can; then pass**. Stock empty → shuffle the pile under its top card into a new stock.
- **Win.** First to empty their hand wins the hand and scores the opponent's cards: 8 = 50, face = 10, ace = 1,
  others pip. **Game to 100** (or single hands).
- **Variants.** Draw one then pass; draw until able; action cards (traditional house rules, all optional):
  2 = next player draws two (stackable), jack or queen = skip (in a two-player game: play again), ace =
  reverse (acts as skip with two); must announce "last card".
- **Length.** 5–10 min per hand. **Name.** "Crazy Eights" with a standard deck; do not imitate the colour-and-
  number proprietary deck. **Effort.** M.

### 4.4 War

- Split the deck 26 / 26 face down. Both flip their top card; higher rank takes both (ace high). Tie = war:
  each lays three face down and one face up; higher face-up card takes everything; repeat on ties. A player
  who runs out mid-war uses their last card as the face-up card. Winner holds all 52.
- **App default: "one pass" war — play through the 26 flips once, most cards captured wins (2 minutes), with
  captured cards shuffled before re-use if playing to the end.** Pure luck; classic war can last hundreds of
  flips or cycle forever. Effort S. Best used as a cute "decider".

### 4.5 Go Fish

- **Deal.** 7 each (two players); the rest is the pool.
- **Turn.** Ask the opponent for a rank you already hold. They must hand over every card of that rank; you then
  go again. If they have none they say "go fish" and you draw one from the pool; if it is the rank you asked
  for, show it and go again. Otherwise the turn passes.
- **Books.** Four of a rank are laid down. Empty hand → draw from the pool (if any). Game ends when all 13
  books are made; most books wins.
- **Variants.** **For two: books are pairs (26 pairs) — faster and less of a pure memory test.** Ask for a
  specific card (must hold one of the rank). 5–10 min. Effort S–M. Hidden hands need the ask/answer
  handshake (§6.9).

### 4.6 Speed (real time)

- **Layout.** Each player: 5-card hand + 15-card face-down draw pile. Centre: two single face-down cards
  flanked by two face-down side stacks of 5. (20 + 20 + 10 + 2 = 52.)
- **Play.** Both flip a centre card at once. Then **no turns**: each plays cards from hand onto either centre
  pile if the rank is one higher or lower than the top card (suits ignored; king–ace–two wraps). Refill your
  hand to 5 from your draw pile at any time. If both are stuck, both flip a card from the side stacks onto the
  centre piles (side stacks empty → shuffle the centre piles into new side stacks).
- **Win.** First to run out of hand and draw pile.
- **Variants.** Same rank also playable; jokers wild; "Spit" (five solitaire-style stock piles each).
- **Length.** 1–3 min. **Name.** generic. **Effort.** M. **Tricky.** Both phones act simultaneously: order
  plays by server time, bounce the later card back, never let latency silently lose a card (§6.10).

### 4.7 Golf (six-card)

- **Deal.** 6 cards each face down in a 3-wide × 2-tall grid; each player turns any two face up. One card to
  the discard pile; rest is the stock. (52 cards, optional 2 jokers.)
- **Turn.** Take the top discard or the top stock card. Either **swap** it with any one of your six cards (the
  replaced card goes face up on the discard pile; the new card stays face up), or — only if it came from the
  stock — discard it (**default: and then you may flip one of your face-down cards**).
- **Round end.** When one player's six cards are all face up, the other player gets one final turn; then all
  cards are revealed and scored.
- **Scoring (low is good).** Ace 1; 2 = −2; 3–10 = pip; jack, queen = 10; **king = 0**; joker −2. **Two equal
  ranks in the same column score 0 for that column.**
- **Game.** **Nine "holes" (deals)**, lowest total wins; offer a 3-hole quick game.
- **Variants.** Four-card golf (2×2, peek at two, knock to end — more memory); nine-card (3×3, three in a line
  cancel); 2s score +2; queens 12 / kings 13; four-of-a-kind in two columns −10 bonus.
- **Length.** 2–3 min per hole. **Name.** generic; avoid the look of the proprietary numbered-card cousins.
- **Effort.** M. Excellent async fit (about 6–10 short turns per hole).

### 4.8 Rummy 500

- **Deal.** **13 cards each with two players** (7 with more). One upcard; rest stock. Optional 2 jokers (wild).
- **Turn.** Draw the top stock card, **or take any card from the fanned discard pile together with every card
  above it** — the deepest card taken must be melded or laid off in that same turn. Then meld sets (3–4 of a
  rank) and runs (3+ in suit; ace high or low, no wrap) and lay off single cards on any meld on the table
  (yours or the opponent's — you keep the card on your side for scoring). End by discarding one card (not
  required when going out).
- **Hand end.** A player has no cards left, or the stock runs out and the player to move declines the discard pile.
- **Scoring.** Each player scores melded/laid-off card values **minus** cards left in hand (may be negative).
  Ace 15 (1 when used low in A-2-3), K/Q/J/10 = 10, 2–9 = pip value (**VERIFY**: some rule sets count 2–9 as
  5 each), joker 15.
- **Game.** First to 500 (higher score if both pass it). **Length.** 20–40 min. **Effort.** L.
- **Tricky.** Selecting "this card and everything above it", validating the must-use card, lay-off ownership.

### 4.9 Sixty-Six (and its Austrian sibling, Schnapsen)

- **Deck.** 24 cards: A, 10, K, Q, J, 9 in each suit. Trick rank and points: **A 11, 10 10, K 4, Q 3, J 2,
  9 0** (120 in the deck) + 10 for the last trick.
- **Deal.** 6 each; the next card is turned up to fix trumps and tucked half under the stock (11 cards).
- **Phase 1 (stock open).** Non-dealer leads. Any card may be played to a trick — no need to follow suit.
  Highest trump wins, else highest of the suit led. Winner draws the top stock card, loser the next; winner leads.
  - **Marriage:** when on lead, show K + Q of one suit and lead one of them: **20, or 40 in trumps**. The points
    only count once the declarer has won at least one trick.
  - **Trump nine:** a player on lead who holds the 9 of trumps (and has won a trick) may swap it for the upcard.
  - **Closing:** a player on lead may turn the upcard down. No more drawing; phase-2 rules apply at once; no
    last-trick bonus.
- **Phase 2 (stock gone or closed).** Must follow suit; if unable, must trump; otherwise any card.
- **Going out.** A player who believes they have reached **66** (card points + marriages) announces it right
  after winning a trick; play stops and the claim is checked.
- **Game points.** Correct claim: **1** if the opponent has 33+, **2** if under 33, **3** if the opponent took
  no trick. Wrong claim, or a closer who fails to reach 66: opponent scores 2 (3 if they had no trick at the
  close). All cards played with no claim: 66+ wins as above; 65–65 scores nothing and the next hand is worth
  one more. **Game: first to 7 game points.**
- **Variants.** Schnapsen: 20 cards (no nines), 5-card hands, trump *jack* makes the exchange, must also win
  the trick if possible after closing. **Default: Sixty-Six with a visible running total for casual play**
  (tradition forbids looking back through tricks; make "memory mode" a toggle).
- **Length.** 2–4 min per hand; 15–20 min per game. **Name.** generic. **Effort.** M–L.

### 4.10 Bezique (two-hand, 64 cards) — or two-hand Pinochle

- **Deck.** Two 32-card packs (A, 10, K, Q, J, 9, 8, 7 — ranking in that order). Deal 8 each; turn the next
  card for trumps (a 7 scores the dealer 10).
- **Phase 1.** Lead anything; no obligation to follow. Higher card of the suit led wins unless trumped; of two
  identical cards the first played wins. **The trick winner may declare one meld**, laying those cards face up
  (they stay available to play), then both draw (winner first).
- **Melds.** Marriage (K+Q of a suit) 20; royal marriage (trumps) 40; sequence A-10-K-Q-J of trumps 250;
  **bezique** (Q♠ + J♦) 40; double bezique 500; four aces 100; four kings 80; four queens 60; four jacks 40;
  7 of trumps 10 (may be exchanged for the upcard). A card may serve in melds of different kinds but not
  twice in the same kind.
- **Phase 2 (stock exhausted).** Take up all cards; last 8 tricks: must follow suit and must win the trick if
  able; no more melds. Last trick 10.
- **End of deal.** Each ace and ten won in tricks ("brisque") = 10. **Game to 1000.**
- **Two-hand Pinochle** is the American cousin: 48 cards (two each of A, 10, K, Q, J, 9), 12 each, the same
  draw-and-meld structure, melds run 150 / royal marriage 40 / marriage 20 / pinochle (Q♠ J♦) 40 / aces 100 /
  kings 80 / queens 60 / jacks 40 / nine of trumps 10, card points A 11 · 10 10 · K 4 · Q 3 · J 2, last
  trick 10, game 1000. **Build one, not both.** All meld values here are the commonly quoted ones — **VERIFY**
  against pagat before spec.
- **Length.** 30–45 min. **Effort.** L. Lowest priority of the required list: long, fiddly, few people know it.

### 4.11 German Whist (best simple trick-taker for two)

- 13 cards each; the top stock card is turned face up and its suit is **trumps for the whole deal**.
- **Phase 1 (13 tricks, they do not count).** Non-dealer leads; **must follow suit** if able; highest trump or
  highest of suit led wins. The winner takes the visible stock card, the loser takes the next (unseen) one;
  turn up a new top card. You are playing to build a strong hand.
- **Phase 2 (13 tricks, they count).** Play out the hands under the same rules. **7+ tricks wins the deal.**
- Match: first to 3 deals, or total tricks over 4 deals. 10–15 min. Effort M.

### 4.12 Scopa (Italian fishing game)

- **Deck.** 40 cards: remove 8s, 9s, 10s; values A = 1 … 7 = 7, J = 8, Q = 9, K = 10.
- **Deal.** 3 each, 4 face up on the table; when hands are empty deal 3 more each (six deals per round).
- **Turn.** Play one card: capture one table card of equal value, or a set of table cards summing to it (a
  single equal card takes priority over a sum); otherwise the card stays on the table. Clearing the table is
  a **scopa** (1 point; not on the final play). After the last card, remaining table cards go to the last capturer.
- **Round score.** Most cards 1; most diamonds 1; the 7 of diamonds 1; best "primiera" 1 (best card per suit
  valued 7 = 21, 6 = 18, A = 16, 5 = 15, 4 = 14, 3 = 13, 2 = 12, face = 10); each scopa 1. Ties award nothing.
- **Game.** First to 11. 10–15 min. Effort M.

### 4.13 Thirty-One

- 3 cards each, one upcard. Turn: draw stock or discard, then discard one. Aim: highest total **in a single
  suit** (A 11, faces 10); three of a kind counts 30½. Instead of drawing you may **knock**: the opponent gets
  one more turn, then hands are shown and the lower hand loses a life (ties: knocker loses). Exactly 31 is
  shown immediately and the opponent loses a life. 3 lives each. 5–10 min. Effort S–M.

### 4.14 Durak (two-player)

- 36 cards (6 up to ace). 6 each; the turned card under the stock sets trumps. The attacker leads a card; the
  defender must beat it with a higher card of the same suit or any trump (a trump only by a higher trump). The
  attacker may add further cards matching any rank already on the table (max 6, never more than the defender
  holds). Defender beats everything → cards are discarded and the defender attacks next; otherwise the defender
  picks up every card and the attacker attacks again. Refill to 6 (attacker first). Once the stock is gone,
  the first player out of cards wins; the one left holding cards is the "durak". 8–12 min. Effort M.

### 4.15 Spite and Malice

- Two decks. Each player: a 20-card **pay-off pile** (top card face up) and a 5-card hand; four personal side
  stacks. Centre: build piles started with an ace and built up to queen regardless of suit; **kings are wild**.
  Turn: draw up to 5; play any number of cards to the centre from your hand, your pay-off top or the tops of
  your side stacks; end the turn by discarding one card to a side stack (emptying your hand without
  discarding → draw 5 more and continue). Completed piles are shuffled into the stock. First to empty their
  pay-off pile wins. 15–25 min. Effort M–L. Use this traditional name, not the commercial re-skin's.

### 4.16 Others worth a line

- **Cassino** — capture table cards by pairing, summing or building; 11 points per deal (most cards 3, most
  spades 1, 10♦ 2, 2♠ 1, aces 1 each); game 21. Deep but build rules are an L-sized UI problem.
- **Snap / Slapjack** — real-time reaction games; trivial rules, need latency-fair tapping.
- **Two-player Spades / Honeymoon Bridge / two-hand Euchre** — draft-from-stock adaptations of partnership
  games; fine later additions on top of the German Whist trick engine.
- **Piquet, Klaberjass (Bela)** — the classic "expert" two-player games; complex scoring, small audience.

---

## 5. Dice games — complete rules

### 5.1 Yacht dice

- **Turn.** Roll five dice; up to two re-rolls of any subset; then enter the result in one unused category
  (a zero if it does not fit). Each category is used once.
- **Scorecard A — the layout most players expect (13 categories; recommended default, with generic labels):**

| Category | Score |
|---|---|
| Ones … Sixes | sum of the dice showing that number |
| Upper bonus | +35 if the six upper boxes total 63 or more |
| Three of a kind | sum of all five dice |
| Four of a kind | sum of all five dice |
| Full house (3 + 2) | 25 |
| Small straight (four in sequence) | 30 |
| Large straight (five in sequence) | 40 |
| Five of a kind | 50 |
| Chance | sum of all five dice |

  Optional extra: each further five-of-a-kind after a scored 50 earns +100 and acts as a joker (§6.7).
- **Scorecard B — original public-domain Yacht (12 categories):** Ones–Sixes; Full house = sum of dice; Four of
  a kind = sum of the four; Little straight 1-2-3-4-5 = 30; Big straight 2-3-4-5-6 = 30; Choice = sum;
  Yacht (five of a kind) = 50; no upper bonus.
- **Scorecard C — Scandinavian "Yatzy" (15 categories):** adds one pair, two pairs; straights score 15 and 20;
  full house and n-of-a-kind score the sum of the dice involved; upper bonus 50 at 63.
- **Win.** Highest total after every box is filled (13 turns each).
- **Length.** 8–12 min. **Name.** "Yacht" / "Yacht dice" (the famous brand is a live registered mark).
- **Effort.** S. Uniquely async-friendly: turns never interact, so each partner can play all 13 turns whenever
  they like and the result is revealed when both finish.

### 5.2 Ten Thousand (the hot-dice game also sold as "Farkle")

- **Turn.** Roll six dice. Set aside at least one scoring die or combination, then either **bank** the turn
  total or roll the remaining dice. A roll with nothing scoring is a bust: the turn total is lost. If all six
  dice have been set aside ("hot dice"), you may roll all six again and keep adding.
- **Scoring (combinations must come from a single roll):**

| Dice | Points |
|---|---|
| each single 1 | 100 |
| each single 5 | 50 |
| three 1s | 1000 |
| three 2s / 3s / 4s / 5s / 6s | 200 / 300 / 400 / 500 / 600 |
| four of a kind | 1000 (variant: double the triple) |
| five of a kind | 2000 |
| six of a kind | 3000 |
| straight 1-6 | 1500 |
| three pairs | 1500 (variants 500 / 750) |
| two triples | 2500 |

- **Win.** First to **10,000** triggers one last turn for the opponent; highest score wins. **Default target
  for couples: 5,000** (≈ 10 min).
- **Variants.** Opening threshold (must bank 500+ in one turn to get on the board); three busts in a row
  −1000; no combos beyond triples (purist "Zilch"); welfare / exact-finish rules.
- **Name.** The best-known name is used as a brand by game publishers — ship as "Ten Thousand" or an original
  name. **Effort.** S. Bust chance with six dice is 1080 / 46656 ≈ 2.3 %; with one die 66.7 %.

### 5.3 Liar's Dice (two players, individual hands)

- **Setup.** Five dice and a cup each. Both roll in secret.
- **Bidding.** The starter bids a quantity and a face ("four 5s") counted across **all ten dice**. The other
  player must raise (higher quantity of any face, or the same quantity of a higher face) or **challenge**.
- **Challenge.** All dice are revealed. Bid met or exceeded → challenger loses a die; otherwise the bidder
  loses a die. The loser starts the next round. A player with no dice loses the game.
- **Variants.** **Ones wild (count as any face) — default on.** With wild ones, bids *on* ones are worth double
  (to switch to ones halve the quantity rounding up; to switch back double it and add one). "Spot on" call
  (exact count: caller regains a die, else loses one). One-set "common hand" version: one cup of poker dice
  passed back and forth with declared poker hands.
- **Length.** 5–10 min. **Name.** generic (avoid the commercial brand names for this game). **Effort.** M.

### 5.4 Pig

- On your turn roll one die as often as you like, adding each roll to a turn total. Roll a **1** → turn total
  lost, turn ends. **Hold** → bank the turn total. First to **100** wins.
- **Variants.** Two-dice pig (a single 1 loses the turn total, double 1s lose your whole score, doubles must
  roll again); "big pig"; target 50 for a one-minute decider.
- "Hold at 20" is the well-known near-optimal rule of thumb (about 8 % worse than perfect play); first player
  has a small edge. **Length.** 3–5 min. **Effort.** S. Avoid the animal-shaped-dice commercial game's name.

### 5.5 Shut the Box

- **Setup.** Tiles numbered **1–9**, all open. Two dice.
- **Turn.** Roll; shut any set of open tiles whose sum equals the dice total; roll again. When the remaining
  open tiles sum to **6 or less** you may roll one die. The turn ends when no combination fits; your score is
  the sum of the tiles still open. Shutting all nine wins outright.
- **Two-player game.** One turn each per round; lower score wins the round. **Best of five rounds** (or add
  scores over rounds, 45 and you are out).
- **Variants.** 1–12 tiles; one die only when 7, 8, 9 are shut; score read as digits (open 1, 3, 5 = 135);
  must use each die separately.
- **Length.** 1–2 min per turn. **Name.** generic pub game. **Effort.** S.

### 5.6 One-screen dice minis (bundle as a "dice cup" module)

- **Ship, Captain, Crew.** Five dice, three rolls. You must lock a 6 (ship), then a 5 (captain), then a 4
  (crew), in that order (same roll allowed). The other two dice are your cargo score; you may re-roll cargo
  with remaining rolls. Highest cargo wins; no crew = 0.
- **Midnight (1-4-24).** Six dice. After each roll keep at least one die. You need a 1 and a 4 to qualify; the
  other four dice are your score (max 24).
- **Threes.** Five dice, keep at least one per roll; 3s count zero; lowest total wins.
- **Mexico.** Two dice read as a two-digit number, higher die first (6-4 = 64); doubles beat all mixed rolls;
  2-1 is the top roll. Leader sets how many rolls (1–3) the follower may use. Lowest roll loses a life.
- **Poker dice.** Five dice, three rolls, best poker hand (five of a kind > four > full house > straight >
  three > two pairs > pair).
- **Beetle.** Race to draw a creature: 6 = body (needed first), 5 = head (needed before eyes/feelers),
  4 = two wings, 3 = six legs, 2 = two feelers, 1 = two eyes — one part per matching roll. First complete
  drawing wins. Re-theme the parts freely.

---

## 6. Rules that are tricky to implement (with test vectors)

### 6.1 Chess

- **Repetition key** = piece placement + side to move + castling rights + en-passant square *only if an
  en-passant capture is actually legal there*. Count occurrences in a map; 3 → offer claim, 5 → automatic draw.
- **Move counters.** Half-move clock resets on any pawn move or capture. 100 half-moves → claimable; 150 →
  automatic. A checkmating move wins even if it is the 150th half-move.
- **Castling rights** are also lost when a rook is *captured* on its home square, not only when it moves.
- **En passant** can expose your own king along the rank (both pawns leave the rank at once) — test it.
- **Dead position** minimum set: K v K; K+N v K; K+B v K; K+B v K+B with bishops on the same colour.
- **Promotion** needs a picker (default queen, long-press for others) and can give check / mate / stalemate.
- **Perft test vectors** (count of legal move sequences), start position: depth 1 = 20, 2 = 400, 3 = 8,902,
  4 = 197,281, 5 = 4,865,609. "Kiwipete" position
  `r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -`: depth 1 = 48, 2 = 2,039, 3 = 97,862.

### 6.2 Cribbage

- **Pegging run check** after each card: for n from (cards in the current count sequence) down to 3, take the
  last n cards; if their ranks are all different and max − min = n − 1, score n and stop.
- **Pegging pairs:** count how many of the most recent cards share the new card's rank (2 → 2, 3 → 6, 4 → 12).
- **Go state machine:** player A cannot play → "go"; B plays every playable card; then B pegs 1 (or already
  pegged 2 for 31); count resets; A leads. If *neither* can play, the last player to lay a card gets the go.
- **Hand scoring:** fifteens by enumerating all 2⁵ subsets; pairs by rank counts; runs by trying length 5,
  then 4, then 3 and stopping at the first length that yields any run (score length × number of distinct
  runs); flush 4/5 (crib needs 5); nobs.
- **Win check after every single peg**, in the fixed order heels → pegging → non-dealer hand → dealer hand → crib.
- **Vectors (hand + starter → score):**
  - 5♥ 5♦ 5♠ J♣ + 5♣ → **29** (eight fifteens 16, six pairs 12, nobs 1).
  - 7 7 8 8 + 9 → **24** (four fifteens 8, two pairs 4, four runs of three 12).
  - 4 4 5 6 + 6 → **24**.
  - A 2 3 4 + 5 (mixed suits) → **7** (run of five 5, one fifteen 2).
  - 2 4 6 8 + 10 (mixed suits) → **0**.
  - Four hearts in hand + a spade starter → 4 for the flush in a hand, 0 in a crib.
  - Pegging 7, 8, 9, 7: second card pegs 2 (fifteen), third pegs 3 (run), fourth pegs **5** (31 for 2 + run
    8-9-7 for 3).

### 6.3 Backgammon

- Generate plays by depth-first search over both dice orders (four steps for doubles). Keep only plays that
  use the **maximum** number of dice. If that maximum is one and either die could be played alone, keep only
  plays of the **higher** die. De-duplicate by resulting position for the UI.
- Bar first: with any checker on the bar, the only legal moves are entries.
- Bear-off legality: all 15 home; exact point, or — if no checker sits on a higher point — the highest
  occupied point may bear off with a larger die.
- **Vectors:** (a) a position where playing the 5 first blocks the 6 but playing the 6 first allows both →
  only the two-dice play is legal; (b) either die playable but never both → only the higher die; (c) home
  board with checkers on the 4- and 2-points, roll 6-1 → both "6 bears off the 4, then 2→1" and "4→3, then 6
  bears off the 3" are legal; (d) on the bar with both entry points blocked → no move, turn passes
  automatically; (e) backgammon vs gammon detection when the loser has a checker in the winner's home board.

### 6.4 Gin Rummy

- **Deadwood minimisation:** list every candidate meld in the hand (each 3- and 4-card set; every contiguous
  run of length ≥ 3), then search for the disjoint collection with the lowest leftover total. With ≤ 11 cards
  brute force is instant. Vector: 7♠ 7♥ 7♦ 8♦ 9♦ K♣ → best is the run 7♦-8♦-9♦ (deadwood 24), not the set (27).
- **Lay-offs:** the defender's arrangement must minimise *deadwood after lay-offs*, which can differ from their
  own best melding; runs can be extended repeatedly at both ends; a 3-card set accepts its fourth card.
- First-turn upcard option, the "cannot discard the card you just picked up" rule, and the two-cards-left void.

### 6.5 Go

- Order of operations for a placement: add stone → remove enemy groups with zero liberties → if the placed
  stone's own group now has zero liberties the move is illegal → if the resulting position's hash is already
  in the game's position set the move is illegal (superko) → commit.
- **Area score:** flood-fill each empty region; it belongs to a colour only if it borders that colour alone.
- **Dead stones:** after two passes show a marking screen (tap a group to toggle dead), both partners confirm;
  any disagreement resumes play. Under area scoring, playing on to capture costs nothing, so "just play it
  out" is always a valid fallback (and is what a bot stand-in should do).
- Komi and handicap are settings; allow integer komi (ties) or half-point.

### 6.6 Mancala (Kalah)

- Model 14 pits in a ring and skip index of the opponent's store. A house with 13 seeds laps the board and its
  last seed lands back in the (now empty) starting house → this **is** a capture. Check "one side empty" after
  every move, for either side, then sweep. An extra-turn move that also empties your side ends the game.

### 6.7 Yacht dice

- Straights: de-duplicate and sort, look for 4 (small) or 5 (large) consecutive values.
- A five-of-a-kind is also a valid three/four of a kind and chance entry; it is a full house only under the
  joker rule. **Joker rule if implemented:** extra five-of-a-kind when the 50 is already scored → +100; it
  must go in the matching upper box if open; otherwise any open lower box at full value (25 / 30 / 40 /
  sum); otherwise a zero in an open upper box. **Recommended v1: no joker, no +100** — one line in the rules.

### 6.8 Code Breaker feedback with repeats

- bulls = positions that match; cows = Σ over symbols of min(count in secret, count in guess) − bulls.
  Vector: secret A A B C, guess A B A D → 1 bull, 2 cows.

### 6.9 Hidden information with no per-feature server code (platform question)

A private document can be read only by its author, so secrets need one of three patterns:

| Pattern | How it works | Good for | Cost |
|---|---|---|---|
| **Owner answers** | The asker writes a query (shot, card request, challenge); the owner's phone resolves all pending queries automatically the next time it opens the match (instantly if online), before the owner's own move | Sea Battle, Go Fish, Code Breaker, Liar's Dice reveal | Result arrives when the partner next opens the app — one visit still equals one turn; "fire again on a hit" only works live, so async uses salvo batches |
| **Shared seed, honour system** | The shuffled deck order is derived from a seed in the shared match document; each client only *renders* what the rules allow | every card game with a draw pile both players use | Technically peekable by a determined partner; acceptable for two people who trust each other; fully async |
| **Commit–reveal** | Publish a salted hash of your secret at setup, reveal the secret at the end, clients verify | fleet layouts, secret codes, sealed predictions | tiny; gives a "verified fair" stamp |

A stock pile that both players draw from cannot be private to one author unless that author is online, so
**the card kit should adopt the shared-seed pattern for v1** (or the platform could expose a neutral
"sealed deck" primitive — worth raising with the platform authors).

### 6.10 Real-time games (Speed, Snap)

- Stamp each play with server time; the earlier play onto a pile wins; the later card animates back to hand.
  Detect "both stuck" centrally and run a synced 3-2-1 flip. Offer a bot with human-like reaction delay when
  the partner is away. Never resolve by local clock.

### 6.11 Dice integrity

- Derive every roll from a per-match seed (both partners contribute entropy at creation) and a roll counter
  stored in the match document with compare-and-set. This makes rolls identical on both phones, prevents
  "refresh to re-roll" (even by accident), and enables an end-of-game luck report.

### 6.12 Smaller traps

| Game | Trap |
|---|---|
| Reversi | forced pass; game ends when both must pass, not only on a full board |
| Dots and Boxes | one edge can close two boxes; extra move is compulsory |
| Nine Men's Morris | removal when all enemy men are in mills; blocked player loses; flying trigger |
| Checkers | crowning ends the move; choose among capture routes; no-move = loss |
| Crazy Eights | reshuffle when stock is empty; nothing to reshuffle → pass; ending on an eight |
| Dominoes | blocked detection; tile fits both ends; boneyard floor of two tiles |
| Sixty-Six | marriage points withheld until first trick; rules flip when stock closes; last-trick bonus only if stock ran out |
| Rummy 500 | deep discard pickup must be melded immediately; negative hand scores |
| Golf | final turn for the other player after someone turns their last card |
| Ten Thousand | every selected die must be part of a scoring set; combos never span rolls; last-turn rule |
| Liar's Dice | bid ordering with wild ones; who starts after a die is lost |
| Ludo-style | three sixes, exact roll home, forced move when only one token can move |
| War | termination — cap the game or shuffle captured cards |

---

## 7. Names and trademark sheet

Principle: mechanics and scoring systems are free to implement; names, logos, board/packaging look and
rulebook wording are not. "Verified" = a registration was seen in this session's searches; "GK" = general
knowledge, not re-verified here — treat as protected anyway.

| Do not use | Ship as | Note |
|---|---|---|
| Connect Four / Connect 4 | **Four in a Row** | Verified: live, renewed Hasbro registration |
| Battleship | **Sea Battle** | Verified: in Hasbro's trademark portfolio |
| Yahtzee | **Yacht dice** | Verified: registered and renewed (filed 1956). "Yacht" is the public-domain ancestor |
| Parcheesi | **Ludo-style race** or an original name | Verified: registered and renewed (filed 1917) |
| Othello | **Reversi** | GK: trademark for the modern fixed-opening version |
| Mastermind | **Code Breaker** / Bulls and Cows | GK |
| Uno | **Crazy Eights** (standard deck) | GK; avoid the four-colour numbered deck look |
| Skip-Bo | **Spite and Malice** | GK |
| Pente | **Gomoku** (no capture variant under that name) | GK |
| Perudo, Bluff | **Liar's Dice** | GK |
| Farkle / Farkel | **Ten Thousand** or an original name | Used as a product brand by publishers; status not confirmed this session |
| Pass the Pigs | **Pig** (ordinary die) | GK |
| Memory | **Pairs** / Concentration | GK: registered for this game in several countries |
| Sorry!, Trouble, Aggravation, Mensch ärgere Dich nicht | **Ludo-style race** | GK |
| Phase 10, Skyjo, Play Nine, Rummikub, Kismet | — (do not imitate their decks/tiles) | GK; Golf / rummy / yacht with standard components are fine |
| Stratego, Quoridor, Blokus, Abalone, Pentago, Qwirkle, Gobblet | — exclude | Modern proprietary designs, not traditional |
| Kalah | **Mancala** | "Kalah" began as a 1950s US brand; the family name is safest |

Generic and safe as-is: Chess, Checkers / Draughts, Reversi, Gomoku, Go, Hex, Dots and Boxes, Nine Men's
Morris, Backgammon, Mancala, Oware, Fox and Geese, Chinese Checkers, Dominoes, Cribbage, Gin Rummy, Rummy 500,
Crazy Eights, War, Go Fish, Speed, Golf, Sixty-Six, Bezique, Pinochle, German Whist, Scopa, Durak, Liar's Dice,
Pig, Shut the Box, Yacht, Ludo (generic in most markets; an original name avoids any doubt).

Trade-dress cautions: do not reproduce the yellow-and-red-discs-in-a-blue-frame look, the plastic peg-grid
battle cases, or any publisher's scorecard layout. Draw original boards in the Cove's own style.

---

## 8. Sentiment

### What people love

- **Cribbage and rummy are "best at two".** A CBC card-games feature says both can take more players but two is
  the ideal experience; pagat's "best two-player games" list and general guides keep returning to cribbage,
  gin rummy, golf, crazy eights and Klaberjass.
- **Easy to teach, some luck.** Crazy Eights is praised as unpredictable yet simple; Golf shows up on
  "easy and underrated for two" lists. Luck lets the weaker partner win often enough to keep playing.
- **Short, repeatable sessions** that turn into a ritual ("one game of cribbage before bed") and a running
  rivalry tally.
- **Tactile drama:** dice tumbling, the swing of a backgammon double, a reversi board flipping, a domino snap.
- **Familiar rules and nostalgia** — people want the game they grew up with, including their family's house rules.
- **Turn independence** in yacht-style dice games: no waiting on each other.
- **Asymmetric and bluffing games** (Sea Battle, Liar's Dice) generate table talk — the point for a couple.

(First two bullets are from this session's sources; the rest is the researcher's synthesis of long-standing
player sentiment.)

### What people complain about

- **"The dice are rigged."** The dominant complaint in backgammon app reviews (App Store, Trustpilot); one
  developer logged 1,030 cheating accusations in two years and notes every backgammon app gets them. Suspicion
  spikes when the app sells coins. Developer replies citing an RNG do not persuade anyone.
- **Monetisation pressure:** coin stakes, pay-to-continue, ads between hands. (Not an issue for Otter Half, but
  it explains what users are fleeing.)
- **Unhelpful canned support replies** to fairness complaints.
- General, from long-standing sentiment rather than this session's sources:
  - house-rule mismatch ("that's not how we play gin / crazy eights / dominoes");
  - no undo for mis-taps, and auto-moves that play a card the player did not mean;
  - forced timers and auto-forfeits in async games; partners feeling nagged;
  - games that are too long for a phone session (Ludo, Rummy 500, classic War, Bezique);
  - skill mismatch in pure-skill games (chess, Go, Reversi) making one partner quit;
  - opaque automatic scoring (cribbage totals with no breakdown);
  - cramped boards (15×15 gomoku, 19×19 Go) and tiny cards on phones;
  - trick-taking and pegging games feel tedious asynchronously (dozens of one-card turns);
  - weak or "cheating-feeling" computer opponents.

### Design answers the catalog suggests

| Complaint | Answer |
|---|---|
| Rigged dice | seeded shared dice stream, visible roll history, end-of-game luck report (§6.11) |
| House rules | per-game rule toggles saved for the Raft, shown on the match lobby |
| Mis-taps | tap-to-preview then confirm; undo until the turn is committed |
| Too long | quick variants as defaults (5,000-point dice, 3-hole golf, 61-point cribbage, 2-token race) |
| Skill mismatch | opt-in handicaps, luck-leaning defaults, co-op versus bot modes |
| Opaque scoring | itemised score breakdowns with highlighted cards |
| Async tedium | auto-play forced moves, bundle micro-steps, conditional pre-moves |
| Nagging | no clocks by default; a game can be shelved without a loss |

---

## 9. Ideas for Otter Half

1. **Our House Rules.** Every table game opens on a rules card with variant toggles; the couple's choices are
   saved per Raft and named ("our gin: 25-point gin, no box bonus"). First-time setup is a tiny shared ritual.
2. **Tide Dice (provably shared luck).** One dice kit for every game: both partners "shake" to seed the match,
   rolls are identical on both phones, and the result screen shows a luck report (average roll, doubles vs
   expected) so nobody can blame the app — or each other.
3. **The Driftwood Trophy.** One travelling trophy per game family (cards, boards, dice). The current holder's
   otter carries it in the Cove; it changes hands when the challenger wins a best-of-three. No streak shaming —
   the loser's otter gets a consolation hug animation.
4. **Stakes from your own lists.** Before a match either partner can attach a playful stake pulled from the
   couple's own lists ("loser picks up dessert", "winner chooses the film"). Stakes are text only — never Shells.
5. **Duet modes for solitaire-ish dice.** Yacht and Shut the Box get a co-op variant: one shared scorecard,
   partners alternate rolls, beat a target to earn Pearls (it is a together-win).
6. **Consultation matches versus the Tide.** In chess, reversi and four in a row the couple plays as one team
   against a bot: partners alternate moves and can leave each other a hint arrow. Solves skill mismatch and
   "partner is away" at once.
7. **Gentle handicaps ("head start").** After a lopsided head-to-head record the lobby quietly offers the
   trailing partner an opt-in head start (extra komi, a removed knight, 15 cribbage points, first move). Both
   must agree; it is framed as making the game closer, not as pity.
8. **Two-leg matches for lopsided games.** Fox and Geese, Tablut and Code Breaker are always played as a pair
   of games with roles swapped; the aggregate decides. Turns asymmetry into fairness.
9. **Postcard moves.** In slow async games (chess, Go, backgammon) a move can carry a one-line note or otter
   sticker that the partner sees as the piece lands — a correspondence game as a daily touchpoint.
10. **The Decider.** A 60-second micro-game launcher (Pig to 50, one-pass War, Nim, Ship-Captain-Crew) invoked
    from anywhere in Together to settle real decisions ("who cooks?"), posting the verdict to the feed.
11. **Tonight's Table.** A "game night" generator drafts three games — one luck, one skill, one bluff — as a
    mini-tournament sized to the time the couple has (10 / 20 / 40 minutes), with a single combined result.
12. **Learn It Together.** Each lesser-known game (Sixty-Six, Scopa, Go, Hex, Ur) ships with a two-minute
    interactive lesson both partners complete, then a guided first game with hints. Finishing a new game
    together stamps a shared "Table Passport" (collect all stamps → cosmetic board and card-back sets).
13. **Count-It-Yourself cribbage.** Optional mode where each partner taps the combinations they see; the otter
    then shows what was missed with no penalty. Teaches the game the way a patient grandparent would.
14. **Pairs from your memories.** The Pairs game can build its deck from the couple's own photos or from
    answers they gave to daily questions (match the question to who said it).
15. **Prompt-under-the-tile variants.** Opt-in twist for Sea Battle and Dots and Boxes: some cells hide a small
    conversation prompt or dare that the capturing player reads aloud. PG-13 by default; spicier decks only
    when both switch them on.
16. **Salvo-by-visit async design.** For shot-by-shot games, one visit = a batch (fire 3–5 shots, play a whole
    yacht turn, a whole dice turn) so an async game finishes in days, not weeks.
17. **Flow helpers everywhere.** Auto-play forced moves (single legal move, forced "go", only one token can
    move), conditional pre-moves ("if they take, I recapture"), and a "while you were away" replay of the
    partner's last few moves at 2× speed.
18. **Shelve, don't forfeit.** No clocks by default. Any match can be shelved by either partner with no result;
    shelved games sit on a "back shelf" in the Cove and can be resumed months later.
19. **Match time-lapse.** A finished board game can be replayed as a 15-second time-lapse with the biggest
    swing highlighted ("the move that turned the tide"), shareable to the activity feed as a moment.
20. **Twist night.** A weekly rotating variant of a familiar game (pop-out Four in a Row, salvo Sea Battle,
    two-dice Pig, 6×6 Reversi, capture Go) so the catalog feels fresh without new modules.
21. **Table skins as Cove finds.** Boards, stones, dice and card backs are cosmetics the otters find or craft
    (sea-glass stones, driftwood board, shell dice) — bought with Shells, special sets with Pearls.
22. **Same-room pass-and-play.** Every perfect-information game supports one-phone play with the board
    auto-rotating; hidden-hand games add a "hand over the phone" privacy curtain.
23. **Seasonal Otter Decathlon.** A month-long, low-pressure league across ten different games; each game
    counts once, so nobody can win the season by dominating a single game they are better at.

---

## 10. Sources

Rules and variants
- Kalah / mancala: https://en.wikipedia.org/wiki/Kalah · https://mancala.fandom.com/wiki/Kalah ·
  https://cs.gettysburg.edu/~tneller/games/fairkalah/ · https://en.wikipedia.org/wiki/Mancala
- Cribbage: https://en.wikipedia.org/wiki/Rules_of_cribbage · https://en.wikipedia.org/wiki/Cribbage ·
  https://pagat.com/adders/crib6.html · https://bicyclecards.com/rules/cribbage · https://cardgames.io/cribbage/
- Gin rummy: https://pagat.com/rummy/ginrummy.html · https://en.wikipedia.org/wiki/Gin_rummy ·
  https://pagat.com/invented/gin_vars.html · https://ginrummy-palace.com/gin-rummy-rules/scoring
- Backgammon: https://bkgm.com/rules.html · https://bkgm.com/faq/BasicRules.html ·
  https://gnubg.readthedocs.io/en/latest/rules.html ·
  https://www.gnu.org/software/gnubg/manual/html_node/Rules-for-Match-Play.html
- Sixty-Six / Schnapsen: https://pagat.com/marriage/66.html · https://bicyclecards.com/rules/sixty-six
- Bezique / Pinochle: https://www.pagat.com/marriage/Bezique_and_Variations.html ·
  https://pagat.com/marriage/bezique.html
- Yacht / Yatzy: https://en.wikipedia.com/wiki/Yacht_(dice_game) ·
  https://walnutstudiolo.com/blogs/blog/how-to-play-dice-yacht-yatzy-game-rules-of-play ·
  https://trademarks.justia.com/720/06/yahtzee-72006734.html
- Ten Thousand / Farkle: https://en.wikipedia.org/wiki/Farkle · https://www.dicegamedepot.com/farkle-rules/ ·
  https://www.wikipedia.org/wiki/Ten_Grand
- Go: https://www.cs.cmu.edu/~wjh/go/rules/AGA.concise.html · https://online-go.com/docs/go-rules-comparison-matrix ·
  https://katagobooks.org/ · https://webdocs.cs.ualberta.ca/~hayward/355/gorules.pdf
- Chess draws: https://rcc.fide.com/article9/ · https://en.wikipedia.org/wiki/Draw_(chess) ·
  https://en.wikipedia.org/wiki/Threefold_repetition
- Checkers / draughts: https://en.wikipedia.org/wiki/English_draughts · https://draughts.github.io/english-draughts.html ·
  https://www.wikiwand.com/en/articles/International_draughts
- Dominoes: https://www.pagat.com/domino/line/draw.html · https://www.pagat.com/domino/line/block.html ·
  https://en.wikipedia.org/wiki/List_of_domino_games
- Nine Men's Morris: https://en.wikipedia.org/wiki/Nine_men%27s_morris · https://ics.uci.edu/~eppstein/cgt/morris.html
- Fox and Geese: https://en.wikipedia.org/wiki/Fox_games · https://www.mastersofgames.com/rules/fox-geese-rules.htm
- Hex: https://en.wikipedia.org/wiki/Hex_(board_game) · https://www.cambolbro.com/games/hex/
- Ultimate tic-tac-toe: https://en.wikipedia.org/wiki/Ultimate_tic-tac-toe ·
  https://mathwithbaddrawings.com/ultimate-tic-tac-toe-original-post/
- Liar's dice: https://en.wikipedia.org/wiki/Liar%27s_dice
- Shut the box: https://en.wikipedia.org/wiki/Shut_the_box
- Pig: https://en.wikipedia.org/wiki/Pig_(dice_game) · https://cs.gettysburg.edu/projects/pig/piglinks.html
- Ludo: https://en.wikipedia.org/wiki/Ludo
- Golf: https://pagat.com/draw/golf.html · https://en.wikipedia.org/wiki/Golf_(card_game)
- Rummy 500: https://www.pagat.com/rummy/500rum.html · https://bicyclecards.com/rules/500-rum

Trademarks and IP
- https://tsdr.uspto.gov/statusview/sn73019915 (Connect Four) · https://trademarks.justia.com/owners/hasbro-inc-3081 ·
  https://trademarks.justia.com/711/01/parcheesi-71101642.html · https://www.gerbenlaw.com/?p=9142 ·
  https://www.americanbar.org/groups/intellectual_property_law/publications/landslide/2014-15/march-april/not-playing-around-board-games-intellectual-property-law/

Sentiment
- https://www.cbc.ca/1.7428195 · https://pagat.com/number/best-2-player-games.html ·
  https://www.arkadium.com/blog/best-two-player-card-games/ ·
  https://www.apartmenttherapy.com/card-games-for-two-people-37171809
- Backgammon app reviews and the "rigged dice" debate: https://apps.apple.com/au/app/backgammon-live/id739095641 ·
  https://uk.trustpilot.com/review/backgammon-live.com · https://www.aifactory.co.uk/bg.htm

Not fetched: pagat.com pages were visible only as search snippets (host blocked for direct fetch in this
session). Rules for Speed, Go Fish, War, German Whist, Scopa, Thirty-One, Durak, Spite and Malice, Royal Game
of Ur, Tablut, Oware and the dice minis come from established public-domain rules known to the researcher and
were not re-sourced here; items marked VERIFY should be checked against pagat before specs are finalised.
