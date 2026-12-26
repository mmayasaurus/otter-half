# Gomoku — `table-gomoku`

Kind: feature · Size: S · Priority: 2 · Depends on: `table-core-kit`, `table-shell-kit`, `table-bot-kit`,
`table-board-kit`
Route: `/f/table-gomoku` · Folder: `src/features/table-gomoku/` · Domain overview: `docs/specs/table/_overview.md` ·
Reference module: `table-four-in-a-row.md` (cited as **Four §n**; copy its wiring) · Closest sibling: `table-hex.md` ·
Research: Catalog §2.5.

Precedence: where this file and a kit's spec, a kit's code or `docs/PLATFORM.md` disagree on a call name or a prop, the
kit and the platform win; the rules, shapes, numbers and copy here still hold. Section 11.4 lists every kit assumption
with its fallback, so nothing here blocks on a question.

Originality: five in a row is an old public game and "Gomoku" is its generic name. All copy, coaching and art are ours.
Never use the trademarked name of the commercial variant with captures, and do not add captures. Say "dark" and
"light", never "black" and "white". The pieces are **stones**; the places they go are **points**.

Sample names: **Sam** (seat 0, phone A) and **Robin** (seat 1, phone B). "The Tide" is the house opponent.

**Words used**

| Word | Meaning |
|---|---|
| point | A crossing of two lines, where a stone goes. 13 × 13 = 169 points on Classic. |
| opener | The seat that places the first stone (`firstSeat`). |
| chooser | The other seat, when the swap opening is on. |
| four | Four stones of one tone in a window of five whose last point is empty: one more stone wins. |
| finishing point | An empty point where one more stone of a tone makes a winning five. |
| open four | A four with two finishing points. It cannot be stopped by one stone. |
| open three | Three stones that become an open four with one more. |

**Evidence.** Test vectors, contract fuzz, bot strength and bot cost were run on a throwaway reference engine against the
real core and bot kits. Numbers marked **[m]** come from that run. Phone timings, the layout and anything about how it
feels are estimates; nothing here was rendered or played on a phone.

---

## 1. Summary and fantasy

A square of sand with thirteen lines drawn each way. One of you sets down dark stones, the other light, one at a time on
any crossing. Nothing moves and nothing is captured. The first to get five in a row, in any direction, wins.

It suits two because it is the game people already half know, with a proper sting: every stone is both a plan and a
warning, and the best moment is quiet. You place one stone, it makes two threats, and you watch the other person see it.
One stone is a complete turn, so a match lives happily in the gaps of a day. And because going first is a real advantage,
the opening is its own little game: one of you places three stones, and the other picks which side to be. "You cut the
cake, I choose the slice."

---

## 2. Modes and two-player model

Versus, turn-based, perfect information. No hidden state and no randomness inside a match. Draws are possible but rare.

| Mode (`TableMode`) | Seats | v1 | When the partner is away |
|---|---|---|---|
| `partner` | Sam vs Robin, two phones | yes | Async turns: place, leave, get one nudge when it is your turn. Live behaviour switches on by itself while both have the match open. |
| `solo` | me vs the Tide | yes | Fully offline, three levels, never posted to the feed. |
| `team` (Us vs the Tide) | Sam and Robin share a side and alternate | later (`TABLE_CAPS.team` is false today) | You wait for your partner's alternate stone like any async turn. |
| `tabletop` (one phone) | both on one device | later (`TABLE_CAPS.tabletop` is false today) | Not applicable. |

`rules.ts` and the View need nothing extra for the last two; they appear when core and shell switch them on.

Rules common to all modes:

- **No clocks.** A match never times out; either partner can put it on the Back Shelf.
- **Who opens:** core's default `first: 'loser-starts'`.
- **Seats are people; tones are chosen.** Seat 0 is always the same partner. Which seat owns dark is part of the state
  (`dark`) and is decided in each match by the chooser. Never assume seat 0 is dark.
- **Always preview.** Points are about 25 px apart, below core's 36 px line, so placing is tap, look, **Play**, even
  when both are here. Only a member who set Comfort "Confirm my moves" to Never skips it.

What each partner sees in a partner match (swap opening on, Sam opens):

| Moment | Sam's phone | Robin's phone |
|---|---|---|
| Opening, stones 1 to 3 | "Place three to start". Sam places dark, light, dark, one **Play** each. It stays Sam's turn. | Apart: nothing yet. Both here: each stone lands as Sam plays it, and the considered stone shows translucent. |
| After stone 3 | "Robin is picking a side." | One "your turn" notification for the whole opening. On opening the match: the three stones land one after another (Catch-up), then two buttons: **Take dark** and **Take light**. |
| The choice | Live or in Catch-up: the names slide to their stones in the key. | Tap a side to line it up, **Play** to commit. |
| Robin took light | waits | Robin goes on: it is light's turn, so Robin places stone 4 at once. |
| Robin took dark | Sam is light and places stone 4. One notification. | waits |
| Any later stone | The mover: ghost, **Play**, landing. | Open: same landing within about a second, with the mover's paw. Closed: one notification. |
| The fifth stone | Light runs along the five; result card. | The same, after Catch-up if they were away. |

**Sync.** Every commit is one compare-and-set on the match document by core. Only one seat can ever move, so a conflict
needs a double tap, two devices of one member, or an undo crossing a reply; core settles it and the shell explains. The
module writes nothing itself.

**Undo** is core's ladder (3 seconds live; free until the partner has seen the move; then a request). Core keeps one step
back, so in the opening **only the newest stone can be undone**, not the stone before it. That is why each opening stone
is previewed like any other. Robin undoing the choice brings the two buttons back.

**Partner offline or phone closed.** The move is stored and the turn waits; nothing is lost and nothing expires. My own
phone offline: the board stays readable and the shell holds my move until the connection returns.

**Not paired yet:** solo works at once (`needsPartner: false`).

---

## 3. Screens and flows

The shell owns the lobby, new-match sheet, header, turn bar with names, **Play** and **Undo**, caption strip, result
card, rules sheet, history and comfort sheet. This module supplies the `View`, rules, presets, demos, copy and bot.

### 3.1 Lobby and new-match sheet (shell)

- Presets in order: **Classic**, **Quick**, **Exactly five** (6.4). Our Rules offers three settings (6.4).
- Solo levels: Ripple, Swell, Surge, with `levelCard`.
- Lobby empty state, errors and offline banner are the shell's.

### 3.2 Match screen: the `View`

At 360 × 640 the View has about 436 px of height and 328 px of width. Our block is **380 px** tall:

```
┌──────────────────────────────┐
│  board  328 × 328            │   13 × 13 points, 25.2 px apart
│                              │   (9 × 9: 36.4 px apart)
└──────────────────────────────┘
          8 px gap
┌──────────────┬───────────────┐
│ ● Robin      │ ○ Sam         │   stone key, 44 px
└──────────────┴───────────────┘
```

`layout = { cellPx: 25, minViewPx: 380, ownSounds: true }`. `cellPx` stays 25 for every preset, so Quick previews too;
one behaviour for the whole game is worth more than one saved tap.

**Board.**

```tsx
const geo = useMemo(() => squareGrid(n, n, { on: 'points', neighbours: 'all', stars: STARS[n], coords: true }), [n]);
<Board geometry={geo} tokens={tokens} marks={marks} strokes={strokes} reserve={52} loupe interactive={p.interactive}
       onCell={(cell) => p.propose({ t: 'stone', cell })} describeCell={describe} label={`Gomoku board, ${n} by ${n}`} />
```

- Points: `id = row × n + col`, row 0 on top. Labels are the kit's: column letter then row counted from the bottom, so
  on 13 × 13 cell 0 is `a13`, 84 is `g7` (the centre), 156 is `a1`. Letters run a to m without gaps.
- `STARS`: 13 × 13 → d10, j10, g7, d4, j4 (cells 42, 48, 84, 120, 126). 9 × 9 → c7, g7, e5, c3, g3 (20, 24, 40, 56, 60).
- The kit hides coordinates on 13 × 13 at this size and shows them on 9 × 9. Do not force them.
- **Board side = tone, not seat.** Pass `side: 0` for dark and `side: 1` for light everywhere (tokens, ghosts, strokes,
  steps) and never pass `tones`. Then choosing a side changes no stone, and nothing fades or flips.
- Tokens: one per entry of `view.log`, `{ id: 's' + i, cell: log[i], side: i % 2 }`. Art is the kit's default stone; below
  30 px the kit draws its simple form: dark with a ring, light with a dot.

**Marks**, in this order:

| When | Mark |
|---|---|
| a stone is on the board | `last-to` on `log[log.length − 1]` (the kit draws a small diamond on the stone) |
| `p.proposed` is a stone | `ghost` there, `side` = tone of the next stone |
| else `p.ghost` is a stone | the same (my partner is considering it) |
| `p.hint` is a stone | `hint` |
| the match is won | `win` on every cell of every line; plus `strokes: lines.map((cells) => ({ cells, side }))` |
| learner marks are on (below) | `legal` (a dot) on every finishing point of **either** tone |

**Learner marks.** On when `p.hints` is true, phase is `play`, nothing is animating, the match is not over, and it is not
practice at Surge (`p.session.mode === 'solo' && p.session.botLevel === 'surge'`). They show where a five could be
finished right now. When a stone has just created a new finishing point, `pulse` the stones of that four once after it lands. By
default the shell turns `hints` on for a member's first three plays only. The marks are per phone: one partner can learn
with them while the other plays without.

**Stone key** (44 px, two halves side by side, dark always on the left):

| Phase | Left half | Right half |
|---|---|---|
| opening | three small `Stone`s: dark, light, dark; placed ones solid, the next one ringed, later ones at 35 % opacity. Text: "Next: dark" or "Next: light" | the opener reads "Robin picks a side after three."; the other reads "Then you pick a side." |
| choice, my turn | button **Take dark**, second line "{opener} goes next" | button **Take light**, second line "you go next" |
| choice, not my turn | dark stone and "?" | light stone and "?"; below 340 px of width nothing else. The caption says "{chooser} is picking a side." through `p.say`, once |
| play and over | dark stone and its owner's name ("You" for me) | light stone and its owner's name |

- `Stone` is the board kit's, `size` 22. The half whose tone moves next has a 2 px bottom line in the `accent` token.
- The two buttons are real buttons, at least 44 px tall, semantic tokens, `aria-pressed` when lined up. A tap calls
  `propose({ t: 'take', tone })` **without** `direct`, so it is previewed and **Play** commits. Tapping the other side
  replaces it. When a side is lined up, my name already shows in that half. **Undo** in the turn bar clears it.
- If my partner is here and considering a side (`p.ghost` is a `take`), the waiting phone gives that half a soft
  `surface-2` wash. It is a glance, not information that changes anything.
- Below a View height of 380 px the board shrinks (`reserve`) and the key keeps its 44 px.

### 3.3 Placing: exact touch behaviour

The board kit implements the loupe; this module only sets `loupe` and handles `onCell`. For builders and testers, the
complete behaviour on Classic is:

1. **Tap** (down and up within 120 ms, moved under 6 px): the point under the finger gets a ghost stone. Every pixel of the
   board belongs to its nearest point; there are no dead gaps.
2. **Press and slide** (held 120 ms, or moved 6 px or more): a round lens, 112 px across at 2.2 ×, opens with its centre 92 px
   above the finger and stays 8 px inside the screen. If the finger is less than 156 px from the top of the screen, the
   lens opens 92 px to the side that has more room. The point under the finger is ringed in the lens; each new point gives
   one light haptic tap. **Lifting** puts the ghost on the ringed point.
3. **Cancel the lens:** slide more than 24 px off the board, add a second finger, or be interrupted. Nothing is proposed and
   an existing ghost stays where it was.
4. **Nudge:** while a ghost is showing, tap or press-and-slide to any other open point and the ghost moves there. There are no
   arrow buttons; the neighbouring point is itself the nudge.
5. **Commit:** press **Play**, or tap the ghost again at least 350 ms after it appeared (not when Comfort is "Always"). A fast
   double tap never commits.
6. **Occupied point:** "There's a stone there already." The ghost, if any, stays.
7. **Undo** in the turn bar, or leaving the screen, drops the ghost. Nothing is stored before **Play**.

On Quick the points are 36.4 px apart at 360 px width, which is above the kit's 36 px line, so the lens does not open; steps 1 and 4
to 7 are the same. On a View short enough to shrink the board below that line, the lens appears by itself.

### 3.4 Playing a commit

`usePlayEvents(p.playing, p.onPlayed, run)` with one `useBoardAnimator(p.comfort.speed, { until: p.playing })`. While
`playing` is set, `view` is still the position before the commit. For each event in order:

| Event | Steps |
|---|---|
| `stone` | animator `{ t: 'place', token: 's' + (n − 1), cell, side, sfx: { pitch: dark ? 0.94 : 1.06 } }`, 200 ms; `paw` = the mover's otter colours for the partner, `'tide'` for the Tide, `null` for me. Then the learner `pulse` if due. |
| `take` | the names slide 240 ms from the middle of the key into their halves; `sfx.play('pop')`. No board change. |
| `five` | animator `line` for each entry of `lines`, one after another (`80 × (cells − 1) + 300` ms each) |
| `draw` | nothing; the shell's result card follows |

The longest commit (a stone and two lines) is well inside the shell's watchdog. Under reduced motion or speed Off the kit
shows final positions and the names change without sliding. Always call `onPlayed` once, also when `run` throws.

### 3.5 Flows and states

- **First solo game:** lobby → Practise → Swell is preselected → board. If I open: "Place three to start". If the Tide opens, it
  places its three stones 200 to 900 ms apart (`chained` beats), then I get the two buttons.
- **Return to a match:** Catch-up replays everything since I last looked, then my buttons or my turn.
- **Illegal:** all lines in 4.6, shown by the shell's `why`.
- **Loading, offline, error, version mismatch, shelved:** the shell's.
- **Called match:** `over` stays `null`; the View shows the plain board and key with no line. Core's outcome drives the card.
- **History and replay:** `stateAt(n)` states render through the same View with `interactive` false.

---

## 4. Rules and mechanics

### 4.1 The rules in full

1. The board is an `n × n` grid of points, `n` = 13 (Classic) or 9 (Quick). It starts empty.
2. Stones alternate dark, light, dark, light, for the whole match, starting with dark. Stone number `k` (from 1) is dark when
   `k` is odd. This never changes, whoever places it.
3. A stone goes on any empty point. Stones never move and are never captured. There is no passing.
4. **Swap opening on (default).** The opener places stones 1, 2 and 3 (dark, light, dark) on any empty points. Then the
   chooser takes **dark** or **light**; the opener gets the other. Play goes on with stone 4, which is light, placed by whoever owns
   light. So a chooser who takes light moves twice in a row: the choice, then stone 4.
5. **Swap opening off.** The opener is dark, the other seat is light, and turns simply alternate.
6. **Winning.** After each stone, look at the unbroken run of that tone through that stone in four directions: across,
   down, falling (↘) and rising (↗). A run of **five or more** wins at once.
7. **Exactly five (twist).** Only a run of exactly five wins. Six or more does not count, in that direction. The same stone may
   still win in another direction. The rule is the same for both tones.
8. Only the tone just placed can win on a stone. Three opening stones can never win.
9. **Draw.** If no window of five points in a line can still be filled by one tone, nobody can win and the match is a draw at
   once (`no-room`). A completely full board without a five is the same draw with reason `full`.

Rule 9 ends a dead match a few stones early instead of making two people fill the last corners. It never ends a match that
someone could still win. Under Exactly five the test is deliberately loose (it ignores that a window may only lead to six), so it may let a dead
position run on; the full board still ends it. No other forbidden patterns exist: double threes and double fours are fine.

There is no head start in v1 (`headStarts` is not set); the opening choice is the balance.

### 4.2 Types (`rules.ts`)

```ts
export type Tone = 'dark' | 'light';
export interface GomokuRules { size: 13 | 9; exact: boolean; swap: boolean }

export interface GomokuState {
  size: 13 | 9;
  exact: boolean;
  cells: (0 | 1 | 2)[];       // 0 open, 1 dark, 2 light; index = row × size + col
  log: number[];              // cells in the order the stones were placed
  opener: Seat;
  dark: Seat | null;          // who owns dark; null until the choice is made
  turn: Seat;
  over: null | { kind: 'win'; winner: Seat; lines: number[][] } | { kind: 'draw'; full: boolean };
}

export type GomokuMove = { t: 'stone'; cell: number } | { t: 'take'; tone: Tone };

export type GomokuEvent =
  | { t: 'stone'; seat: Seat; cell: number; tone: Tone; n: number; at: string }   // n = stone number from 1, at = 'g7'
  | { t: 'take'; seat: Seat; tone: Tone }
  | { t: 'five'; seat: Seat; lines: number[][] }
  | { t: 'draw'; full: boolean };

export type Phase = 'opening' | 'choice' | 'play';
```

The state is at most 916 characters of JSON on 13 × 13 **[m]**, far below every limit.

### 4.3 The engine, `TableGame<GomokuState, GomokuMove, GomokuEvent, GomokuRules>`

`id: 'table-gomoku'`, `version: 1`.

| Function | Behaviour |
|---|---|
| `setup(rules, _seed, ctx)` | `size` 9 only when `rules.size === 9`, else 13; `exact = rules.exact === true`; `swap = rules.swap !== false`. Empty board, `log []`, `opener = turn = ctx.firstSeat`, `dark = swap ? null : ctx.firstSeat`, `over null`. The seed is not used. |
| `phaseOf(s)` | `dark !== null` → `play`; else `log.length < 3` → `opening`; else `choice` |
| `toneNext(s)` | `log.length` even → dark (1), odd → light (2) |
| `toMove(s)` | `over ? null : turn` |
| `legalMoves(s, seat)` | `[]` off turn or over. `choice`: take dark, take light. Otherwise every open point by ascending cell. |
| `apply(s, m, seat)` | refuses with 4.6; never mutates `s` |
| `outcome(s)` | win → `{ kind: 'win', winner, reason: 'five' }`; draw → `{ kind: 'draw', reason: full ? 'full' : 'no-room' }`; else `null` |
| `encode` / `decode` | stone → the cell number as text (`"84"`); take → `"d"` or `"l"`. `decode` throws on anything else. |
| not defined | `viewFor`, `eventFor`, `reveals`, `scores`, `forced` |

`apply` for `take`: `dark = tone === 'dark' ? seat : other(seat)`; `turn = other(dark)` (light places stone 4); one event.

`apply` for `stone`, in order:

1. Put `toneNext(s)` on the cell, append to `log`, emit `stone`.
2. `lines = linesThrough(cells, size, cell, exact)`. If any: `over = win` for `seat`, emit `five`.
3. Else if `!hasRoom(cells, size)`: `over = draw` with `full = log.length === cells.length`, emit `draw`.
4. Else the turn: in `opening`, the same seat while fewer than three stones lie, then the other seat; in `play`, the other seat.

Matches are bounded: at most 169 or 81 stones plus one choice.

### 4.4 Lines, windows, finishing points

```ts
const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];   // across, down, falling, rising (row, col)
```

- `linesThrough(cells, n, cell, exact)`: for each direction count equal stones on both sides of `cell`, stopping at the edge
  by **row and column**, never by index. Length = both counts + 1. Keep it when `exact ? length === 5 : length >= 5`. A kept line is
  the full run, ordered from its low end in the direction's sense. Lines come in `DIRS` order.
- `windows(n)`: every five points in a line, built once per size: `[c0, c1, c2, c3, c4, before, after]`, where the last two are the points
  just outside or `−1`. There are **396** windows on 13 × 13 and **140** on 9 × 9 **[m]**.
- `hasRoom(cells, n)`: some window has at least one open point and stones of at most one tone.
- `finishing(cells, n, exact)`: `[dark points, light points]`. For each window with exactly four stones of one tone and one open point,
  that point counts, once. Under `exact`, skip a window whose `before` or `after` already holds the same tone, because filling it makes six.

`finishing` is shared by the learner marks, the feats, the score lines and the bot. It is exported from `rules.ts` and tested there.

### 4.5 Timers

None. No clock, no hurry line, no expiry.

### 4.6 Text

`IllegalMoveError` sentences; `explainIllegal` returns the same and `null` exactly for legal moves. Checked in this order:

| Case | Sentence |
|---|---|
| match over | "This one is finished." |
| wrong seat | "It isn't your go yet." |
| `take` outside `choice` (or an unknown tone) | "The colours are chosen after the third stone." |
| a stone during `choice` | "Pick a colour first: dark or light." |
| not a whole number on the board | "That's off the board." |
| occupied | "There's a stone there already." |

`describe(e, names)`: "Sam puts a dark stone on g7." · "Robin takes light." · "Robin has five in a row." · "Nobody can make five any more. A
draw." · "The board is full. Nobody made five."

`describeCell(cell)`: "g7, open" · "g7, dark stone, Robin's" (or "yours"; no owner before the choice) and, with learner marks on, "k8, open,
finishes five for light". The kit adds "last move", "winning line" and the rest.

### 4.7 The Tide (`bot.ts`)

Imports `./rules` and `@/kits/table-bot-kit` only.

**Survey.** One pass over `windows(n)` gives, per tone, `count[k]` = windows with exactly `k` stones of that tone and none of the other
(k = 1…4), the finishing points, and `heat[cell]` for open points. Under `exact`, a window with the same tone just outside it is skipped.
Each window adds to the heat of its open points: 1, 6, 30 or 400 for 1, 2, 3 or 4 stones, for either tone.

**Evaluation**, from the side to move, negated for the other seat (`me` = the next tone):

- I have a finishing point: `+50,000`. Otherwise the other tone has two or more: `−40,000`.
- Otherwise `Σ W[k] × (count_me[k] − count_other[k])` with `W = 1, 8, 40, 120` for k = 1…4; `+400` if I have at least two windows with three
  stones and the other tone has no finishing point; `+20` for the move.

**Candidates (`order`).** For stones only: if I can finish, return just those points; else if the other tone can finish, return just those
points; else the open points with heat above 0 by falling heat, then nearest the centre, then lowest cell, cut to **10** (Ripple, Swell) or **12** (Surge).
No heat anywhere: the points nearest the centre. Heat is only above 0 within four steps in line with a stone, which is the "near existing stones" limit.
A `take` choice returns both.

**Consequence worth stating to players:** every level always takes a five and always blocks a single finishing point, because no
other candidate exists. Slips happen one step earlier, with open threes.

**Strategy.** `switchStrategy((v) => phaseOf(v) === 'opening' ? opening : search)`, with
`search = alphaBeta({ evaluate, order })`. The choice of side goes through `search` like any move.

**Opening stones** (`ruleBased`, returns a bare move). The Tide plays a random entry of this book in one of its eight mirrored or turned forms. It keeps to
entries that start with the stones already in `log`.

| Size | Openings (dark, light, dark) as cells |
|---|---|
| 13 | `41 36 47` · `67 59 70` · `54 119 100` · `68 133 121` · `82 32 110` · `41 35 96` · `80 84 108` · `83 57 29` |
| 9 | `39 33 61` · `29 33 46` · `20 67 16` · `19 38 46` · `39 30 64` |

Off the book (a hint after my own first stone): a random open point 3 or 4 steps (counting diagonals as one) from the first stone and at most
4 from the centre. Such a point always exists **[m]**. The book holds the openings that came out most even in bot matches (20 each, 13 × 13: neither
tone won more than 11 **[m]**). That is thin evidence, good enough for a friendly game; do not call them "fair" to players.

**Levels**

| | Ripple | Swell | Surge |
|---|---|---|---|
| `depth` | 1 | 2 | 6 |
| `timeBoxMs` | 200 | 400 | 900 |
| `blunderRate` / `blunderSpan` | 0.5 / any (kit default) | 0.25 / 600 | 0 |
| `evalNoise` | 300 | 80 | 3 |
| candidates | 10 | 10 | 12 |
| `describe` | "Looks at one stone at a time." | "Looks at its stone and your answer." | "Reads up to six stones ahead." |

`describe` replaces `switchStrategy`'s own vague sentence: use `{ ...strategy, describe: (tune) => … }` (tried, works with `decide` and `levelCard`).
`disclosures.all`: "Always finishes a five, and always blocks yours if one stone can do it." `disclosures.ripple`: "Often misses an open three."

**Measured strength [m]**, Surge held to depth 4, 60 games per pair, sides alternating:

| Rules | Swell beat Ripple | Surge beat Swell | Draws |
|---|---|---|---|
| Classic | 55 | 58 | 0, 0 |
| Quick | 54 | 49 | 5, 11 |
| Exactly five | 57 | 58 | 0, 0 |

Against a crude stand-in for a casual player (always finishes, blocks a five nine times in ten, otherwise one of the two hottest points at
random), 100 games each: on Classic the stand-in won 77 against Ripple and 25 against Swell; on Quick 74, 12 and 0 (Ripple, Swell, Surge). So Ripple is
beatable by a beginner who sees fours, Swell is a real opponent, and Surge is hard. Retune `blunderRate` and `evalNoise` after real games.

**Cost [m].** A depth 6 decision in a middle game took a median 0.13 s of desktop processor time (worst of 11: 0.34 s, 37,000 nodes) on 13 × 13 and
0.07 s on 9 × 9. A phone several times slower stays near the 0.9 s box and simply stops a ply earlier. Hints use the kit's default.

### 4.8 Feats (`featsOf(final)`)

Returned in this order. None for a called or put-away match (`over` is `null`).

| id | Condition | Line | Seat | Feed |
|---|---|---|---|---|
| `two-lines` | the last stone made two or more lines | "One stone, two winning lines" | winner | yes |
| `and-one-more` | a winning line has six or more stones | "Six in a row, for good measure" (say the real number) | winner | yes |
| `no-room` | a draw | "Blocked each other to a standstill" | none | yes |
| `long-game` | `log.length ≥ 60` | "{log.length} stones before it was settled" | none | yes |
| `double-threat` | take off the last two stones; the winner's tone then has two or more finishing points | "Two threats at once, and only one could be stopped" | winner | no |

`double-threat` is how most matches between careful players end (it was in every won bot match **[m]**), so it is a nice chip on the card but not news for the
feed. `long-game` came up in none of 120 bot matches on Classic, 5 of 120 on
Exactly five and 11 of 120 on Quick **[m]**.

### 4.9 Edge cases

- **Wrapping:** five consecutive indexes across a row end are not a line (G6).
- **A stone that joins two short runs** into five or more wins (G7, G11).
- **Six and five at once under Exactly five:** the five wins (G9).
- **The opener's stones after the choice:** if the chooser takes dark, the two dark stones on the board are now the chooser's. Ownership is always
  read through `dark`, never from who placed the stone.
- **Rematch:** a new match with the same rules; the opener is the loser of the last one. After a draw it is the other starter.
- **Unknown `size` in old or edited rules:** treated as 13.

---

## 5. Data model

This module **writes no documents of its own**. Core stores everything, in collections named after this module.

| Collection / channel | Writer | Content | Private | Write mode |
|---|---|---|---|---|
| `table-gomoku.matches/{matchId}` | core | match payload with `game: GomokuState`, `rules: GomokuRules`, `presetId` | no | **compare-and-set** on every commit, undo, take-back and shelve |
| `table-gomoku.turns/{matchId}.{nnnn}` | core | one commit: move code (`"84"`, `"l"`), seat, optional note | no | create once; reactions merge |
| `table-gomoku.solo/{memberId}.main` | core | practice state, move codes, level | **yes**, works offline | plain set |
| `table-core-kit.results/{matchId}` | core | result record; `feats` are ids from 4.8 | no | written once |
| `table-core-kit.rules/table-gomoku` | core | Our Rules | no | merge |
| `table-core-kit.live.<matchId>` channel | core | the move I am considering | n/a | ephemeral, best effort |

State right after "Robin takes light" on Classic with Sam opening on g7, h7, h6 (open points left out of `cells`):

```json
{ "size": 13, "exact": false, "cells": ["… 169 entries: 84 → 1, 85 → 2, 98 → 1, the rest 0"], "log": [84, 85, 98],
  "opener": 0, "dark": 0, "turn": 1, "over": null }
```

Derived in the View, never stored: phase, tone of the next stone, owners, finishing points, marks. View-only state: whether the choice caption was
shown, and the pulse that is due.

---

## 6. Content needed

All strings live in `content.ts`. Quantity for v1: 5 rules pages, 4 demos, 7 coach lines, 3 presets, 3 settings, 5 feats and the short labels below. All are
written out here; nothing is left to invent.

### 6.1 Rules pages (five)

| # | Title | Body | Demo |
|---|---|---|---|
| 1 | Five in a row | "Take turns putting one stone where two lines cross. Stones never move.\n\nThe first to line up five of their own wins: across, down or on either slant. More than five counts too, unless you're playing **Exactly five**." | `lines`: 7 × 7; a five appears across, down, falling, rising in turn |
| 2 | You cut, I choose | "Dark goes first, and that's a real advantage. So the opener places three stones: dark, light, dark. Then the other player picks a side.\n\nLight plays next. Set up something you'd be happy with either way." | `cut`: 7 × 7; three stones land, then the names trade halves in a small key |
| 3 | Threes and fours | "A row of four with one open end must be blocked now. A row of four with **two** open ends can't be stopped.\n\nSo an open row of three is the real alarm: answer it before it grows." | `open`: interactive, 6.2 |
| 4 | Two threats at once | "One stone can only block one place. Put down a stone that makes two threats together and one of them gets through.\n\nLook for the point where two of your rows cross." | `cross`: 7 × 7; two rows of three share a point, light blocks one end, dark finishes the other |
| 5 | Small board, big thumbs | "Tap a point to see your stone there. Not quite right? Tap the next one along. For a closer look, press and slide, then lift.\n\nNothing counts until you press **Play**." | none |

Demos use `squareGrid(7, 7, { on: 'points' })` at 200 × 200 px, loop with a 1.4 s rest, and show their final position under reduced motion.

### 6.2 The open-row demo

7 × 7, dark stones on cells 23, 24 and 25 (row 3, columns 2 to 4). Tapping an open point puts a light stone there and dark answers 450 ms later:

- Light on **22** or **26**: caption "Blocked in time." Dark does nothing.
- Anywhere else: dark plays 26, or 22 if light is on 27. Caption "Now it has two open ends." After 900 ms both ends (22 and 27, or 21 and 26) show dots.
- Either way it resets after 1.8 s.
- Untouched for 3 s it plays itself, alternating the two endings. Under reduced motion it waits for a tap.

### 6.3 Coach lines (`def.coach(view, me)`; first match, else `null`)

| When | Line |
|---|---|
| `opening`, no stones | "Three stones to start: dark, light, dark. They'll pick a side after." |
| `opening`, one stone | "Now a light one. It doesn't have to be next door." |
| `opening`, two stones | "Leave a gap of three or four between the dark stones and it's hard to choose." |
| `choice` | "Which side would you rather be? Light goes next." |
| `play`, 4 or 5 stones on the board | "Stay close to the other stones. Far corners rarely matter." |
| `play`, 6 to 9 stones | "A row of three with both ends open needs an answer." |
| `play`, 10 to 14 stones | "Look for one point that helps two of your rows." |
| otherwise | `null` (the shell's general lines) |

The third line has some support: in 160 random 13 × 13 openings played out by bots, dark won about 75 % when its two stones were one or two steps
apart, 57 % at three or four, and 34 % at five or more **[m]**. No line ever says that a particular threat is on the board: a partner's plan is theirs to
enjoy. The learner marks, which a member can switch off, are the only place that shows one.

### 6.4 Presets, Our Rules, screen copy

- `classic`, "Classic", "Thirteen lines each way. Five or more in a row wins." → `{ size: 13, exact: false, swap: true }`
- `quick`, "Quick", "Nine by nine. A match in one cup of tea." → `{ size: 9, exact: false, swap: true }`
- `exactly-five`, kind `twist`, "Exactly five", "Six is one too many. Careful how you join up." → `{ size: 13, exact: true, swap: true }`
- `ruleSpecs`: `size`, choice, "Board", help "How many lines each way.", default 13, options 13 "13 × 13", 9 "9 × 9"; `exact`, toggle, "Exactly five", help "A
  row of six or more doesn't win.", default off; `swap`, toggle, "Pick a side after three stones", help "Keeps it fair: one opens, the other
  chooses dark or light.", default on.
- Key: "Next: dark" · "Next: light" · "{name} picks a side after three." · "Then you pick a side." · "Take dark" · "Take light" · "you go next" ·
  "{name} goes next" · "{name} is picking a side." · "You".
- `scoreLines` (`over` not null): "Stones placed" by owner of the tone; "Fours made": for each seat, the stones after which its tone had a finishing point it did not
  have before (replay `log` once).

### 6.5 Tone examples

House voice: warm, short, a little dry, never a taunt. Beyond the lines above, use these where the shell has no line of its own (README, e2e notes, later toasts):

1. "Three down. Over to them."
2. "You cut, they choose."
3. "That's five. You can breathe now."
4. "A tidy little standstill."
5. "Six in a row. Generous of you."
6. "Quiet stone. Suspiciously quiet."

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

This module calls no platform service. `feats` and `scoreLines` are its only inputs to core's result pipeline.

- **Rewards (weight 1, paid once by core):** a finished partner match gives 4 Shells to each partner and 5 Bond XP, the same for both sides. The first finished
  partner match of Gomoku adds the Table Passport stamp (10 Shells each, 1 Pearl, 20 XP). Solo: 1 Shell, at most 5 a day across the table.
- **Commit floor: please set `minCommitsEach` to 4.** The catalog row says 6. A natural win can come sooner: the winner's or loser's phone may have made only 4 commits
  (dark wins on stone 9; Classic, chooser took either side, or no swap). With 6 such a short match is recorded but pays nothing, which
  punishes a quick loss. With 4 every natural ending counts, and "Call it" is still protected. The row is edited only in `catalog.ts` by its
  owner; `docs/requests/lead--table-core-floors.md` already collects these corrections. Nothing in this module changes either way.
- **Notifications:** core's single "your turn" per change of turn, cleared when opened. The three opening stones cause one, after the third. A chooser who takes light
  causes none until stone 4 is down. The body is the last `describe` line. Nothing for considered stones.
- **Feed:** one line per finished partner match, with the first feat marked for the feed. Nothing for solo.
- **Stats (core's result records):** played, wins per member, record by who opened, feats seen, solo record per level. No streaks, no ratings.

---

## 8. Juice and delight

**The first thirty seconds.** An empty grid and "Three stones to start: dark, light, dark. They'll pick a side after." It is a move and a trick at once, and it needs no
rules page. The stone goes down with a small knock, dark a shade lower than light. By the third stone the opener is already wondering which side they would take.

**After a month.** Openings become a private argument ("you always take light when I do that"). The double threat becomes something you both see coming two stones
early. Quick is for the queue at the shop, Exactly five for the evening someone is winning too often, Surge for anyone who thinks they have it worked out.

| Moment | Motion | Sound (`sfx.play`) | Haptic |
|---|---|---|---|
| Loupe reaches a new point | kit | none | kit's tap |
| Stone lands | kit `place`, 200 ms, partner's paw | kit's `place`, pitch 0.94 dark, 1.06 light | `light` on my own commit (shell) |
| Side lined up | my name appears in that half, 140 ms fade | `tap`, volume 0.4 | none |
| Side taken | names slide into their halves, 240 ms | `pop` | shell |
| A new four, learner marks on | its stones pulse once, 420 ms | none | none |
| Five | light runs along the line, end to end; a second line follows the first | kit's `line`, then the shell's result sound | shell's, winner only |
| Draw | no board motion | none | none |
| Result | shell's card, confetti for the winner only | shell | shell |

- `layout.ownSounds: true`: the animator owns the landing sounds.
- **Otters:** the shell's avatars and the partner's paw that sets the stone. No new art.
- **Restraint.** Nothing idles on the board. No sound for a partner's considered stone. Without learner marks the game never points at a four, not even by a
  tremble; missing one is part of the fun and spotting one is all of it.
- Reduced motion or speed Off: stones fade in within 150 ms, the line appears whole, no slide and no pulse.

---

## 9. Accessibility and settings

- **Never by colour alone.** Dark stones carry a ring, light ones a dot (kit art). The key says the same in words. The winning line is a stroke plus `win` marks.
- **Targets.** 25 px on Classic is above the 24 px minimum and far below 44, which is why every stone previews and the loupe exists. The loupe is never required: tap,
  look, tap the neighbour. Quick has 36 px points for anyone who finds Classic fiddly. The two side buttons are at least 44 px tall.
- **Keyboard and switch control.** The board kit's roving focus: arrows move, Enter proposes, then **Play**.
- **Screen reader.** Points are the kit's labelled buttons with the words of 4.6. The key is a group named "Dark: Robin. Light: you." The two side buttons read "Take
  dark, Sam goes next". Every commit's `describe` line goes to the shell's live region.
- **Text at 200 %.** The key wraps to two rows and the board gives up the height through `reserve` (measure the key, do not hard-code 52 in that case); second lines on the
  buttons may wrap but are never cut.
- **Comfort (shell):** confirm moves, speed, learner hints, left-handed, piece style and board (`comfort: { looks: BOARD_LOOKS }`). No settings of our own.
- **Both themes.** The key uses semantic tokens. Check that both stones stand out from the key's surface in Night Cove; the kit's edge ink should do it.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs table-gomoku` is clean and every test in 11.3 passes.
2. A new Classic match shows an empty 13 × 13 grid with five star points. At 360 × 640, in both themes, the whole board, the key and **Play** are visible with no scrolling.
3. A tap shows one ghost of the next tone and stores nothing until **Play**; tapping a neighbouring point moves it. This holds with both partners present, and on Quick.
4. On Classic, press-and-slide opens the loupe above the finger, and lifting proposes the ringed point. Sliding off the board cancels and keeps an earlier ghost. Near the top edge the
   loupe opens to the side and stays on screen.
5. A fast double tap on one point leaves a ghost and commits nothing.
6. Swap on: the opener places dark, light, dark in a row; the partner gets exactly one notification, after the third.
7. The chooser sees **Take dark** and **Take light** with the board uncovered. A tap lines it up; **Play** commits; tapping a point first says "Pick a colour first: dark or light."
8. After **Take light** the same person places stone 4. After **Take dark** the opener does. No stone changes tone, fades or flips at the choice.
9. With "Pick a side after three stones" off, the opener is dark, turns alternate from the first stone, and no side buttons appear, also against the Tide.
10. Five wins across, down and on both slants, for either tone and either seat; five indexes across a row end do not (G1 to G6).
11. Six in a row wins on Classic and does not under Exactly five, where a five made by the same stone in another direction still does (G7 to G9).
12. A board with no possible five left ends as a draw with "Blocked each other to a standstill", and a completely full one does too (G14 to G16).
13. The winning line lights up on both phones and is still there after a reload. A called match shows a plain board and does not crash.
14. With learner hints on, every point that would finish a five for either side has a dot; with hints off, and in practice at Surge, there is none.
15. Solo works in flight mode at all levels. The Tide opens with three stones, chooses a side when I open, takes a five when it has one and blocks a single finishing point
    at every level. A reply takes at most 2.5 s on a mid-range phone.
16. With the worker blocked, practice still works and the page keeps responding while the Tide thinks.
17. **Two phones, apart.** Sam's phone shows the match; Robin is elsewhere in the app. The opener plays g7, h7, h6. The other phone gets one notification, opens the match, sees three stones
    land, takes light and plays g8. The opener's phone replays the choice and the stone, and it is their go. After a reload both phones show the same key and stones.
18. **Two phones, together.** They finish G11 from there (12 stones). Both phones light g8 to k8 (cells 71 to 75), show the same result card, each partner gets the same Shells once, and
    one result record exists. **Rematch** from either phone opens one match, with the loser opening.
19. Undo right after an opening stone removes that stone only. Undo right after the choice brings the two buttons back.
20. The module writes no documents, calls no platform service directly, and imports only `@/core/*`, the four declared kits and its own files.

---

## 11. Build notes

### 11.1 Size and files (about 560 lines without tests)

```
src/features/table-gomoku/
  feature.ts       manifest                                                        ~16
  App.tsx          <TableGameScreen def={def} />                                    ~4
  def.ts           wiring; the only file that creates the worker                   ~40
  rules.ts         engine, linesThrough, windows, hasRoom, finishing, featsOf      ~170
  View.tsx         Board, marks, playback, StoneKey                                ~140
  demos.tsx        four rules demos                                                ~70
  bot.ts           survey, evaluate, order, opening book, botSpec                  ~95
  bot.worker.ts    serveBot(botSpec)                                                ~3
  content.ts       every string and the rules pages as data                       ~100
  rules.test.ts, bot.test.ts, e2e.play.mjs, README.md
```

```ts
export default defineFeature({
  id: 'table-gomoku', title: 'Gomoku',
  tagline: 'Five in a row. Watch for the quiet stone.',
  icon: '🔘', load: () => import('./App'),
  keywords: ['gomoku', 'five in a row', 'line', 'stones', 'board', 'strategy'],
  order: 250, needsPartner: false,
  shelf: 'board', models: ['versus', 'async-turns', 'realtime'], minutes: [5, 15],
  soloPlay: 'full', offlineSolo: true,
});
```

`def.ts` follows Four §11.2 with: `ruleSpecs` and `presets` from 6.4; no `headStarts`; `coach`; `bot: { connect, levels: [...BOT_LEVELS], card: (l) => levelCard(botSpec, l), lines:
TIDE_LINES }`; `scoreLines`; `feats: (final) => featsOf(final)`; `layout: { cellPx: 25, minViewPx: 380, ownSounds: true }`; `comfort: { looks: BOARD_LOOKS }`.

Build order: `rules.ts` with tests, `bot.ts` with tests, `content.ts`, `View.tsx`, `def.ts`, demos, two-phone script. If time runs short, cut the `cross` and `cut` demos first, then "Fours made".

### 11.2 Easy to get wrong

- **Tone is not seat.** The board gets the tone as `side`; names, paws, feats and results get the seat. Mixing them looks right in half of all matches.
- **The chooser's double move.** After "Take light" the turn does not change hands. Do not wait for a turn change to clear the side buttons; read `phaseOf(view)`.
- **`toneNext` counts stones, not commits.** The choice is a commit without a stone.
- **Lines by row and column.** Index arithmetic wraps round the edge (G6).
- **Six under Exactly five** must be refused in `linesThrough` *and* in `finishing`, or the learner dots and the bot promise a win that is not one.
- **Hints before the match has a book line:** when I open against the Tide and press the lamp, `log` may match no book entry. Use the off-book rule of 4.7.

### 11.3 Pure-logic tests

Seat 0 opens; each move is made by `toMove(state)`; codes as in 4.3. All vectors were run on the reference engine **[m]**.

| # | Rules | Moves | Expected |
|---|---|---|---|
| G1 across | 13, no swap | `82 95 83 96 84 97 85 98 86` | stone 9, seat 0 wins, lines `[[82,83,84,85,86]]` |
| G2 down | 13, no swap | `32 33 45 46 58 59 71 72 84` | seat 0, `[[32,45,58,71,84]]` |
| G3 falling | 13, no swap | `56 57 70 71 84 85 98 99 112` | seat 0, `[[56,70,84,98,112]]` |
| G4 rising | 13, no swap | `60 61 72 73 84 85 96 97 108` | seat 0, `[[60,72,84,96,108]]` |
| G5 second seat | 13, no swap | `0 82 2 83 4 84 6 85 8 86` | stone 10, seat 1 wins, line as G1 |
| G6 edge wrap | 13, no swap | `9 30 10 32 11 34 12 36 13` | **not over**, seat 1 to move |
| G7 six | 13, no swap | `81 107 82 109 83 111 85 113 86 115 84` | seat 0, `[[81,82,83,84,85,86]]`; feats `and-one-more` |
| G8 six, exact | 13, exact, no swap | as G7 | **not over**, seat 1 to move; adding `117 72 119 60 121 96 123 108` → seat 0 wins, line as G4 |
| G9 six and five | 13, exact, no swap | `81 0 82 2 83 4 85 6 86 8 58 10 71 12 97 150 110 152 84` | seat 0, only `[[58,71,84,97,110]]` |
| G10 two lines | 13, no swap | `82 0 83 2 84 4 85 6 60 8 73 10 99 12 112 14 86` | seat 0, `[[82,83,84,85,86],[60,73,86,99,112]]`; feats `two-lines, double-threat` |
| G11 takes light | 13, swap | `84 85 98 l 71 70 72 69 73 30 74 32 75` | after `98` seat 1 to move; after `l` seat 1 again, `dark 0`. End: 13 commits, 12 stones, seat 1 wins, `[[71,72,73,74,75]]`; no feats |
| G12 takes dark | 13, swap | `84 0 85 d 1 86 2 87 3 88` | after `d` seat 0 to move, `dark 1`. End: 10 commits, 9 stones, seat 1 wins, `[[84,85,86,87,88]]` |
| G13 double threat | 13, no swap | `84 0 85 2 86 10 72 12 98 24 87 88 83` | after `87`, dark's finishing points are 83 and 88; seat 0 wins; feats `double-threat` |
| G14 no room, 9 | 9, no swap | pattern P(9) | draw `no-room` after 78 stones; the last three are refused; feats `no-room, long-game` |
| G15 no room, 13 | 13, no swap | pattern P(13) | draw `no-room` after 166 stones |
| G16 full board | 9, no swap | `5 0 8 1 11 2 15 3 16 6 19 7 22 9 23 10 26 12 29 13 30 14 32 17 33 18 34 20 36 21 37 24 39 25 40 27 43 28 44 31 45 35 47 38 48 41 51 42 52 46 54 49 55 50 56 53 58 57 59 60 62 61 65 63 66 64 70 67 72 68 73 69 76 71 77 74 78 75 80 79 4` | draw `full` on stone 81, not before |

**Pattern P(n):** a point is dark when `(col + 2 × row) mod 4 < 2`, else light. List dark cells and light cells in ascending order and play them alternately, dark first. No five ever appears.

- **Refused:** `84 84`; a stone in `choice`; `l` after one stone; `d` with swap off; cell 169 on 13 × 13, 81 on 9 × 9, −1 and 1.5; the wrong seat; anything after the end. Each throws the sentence of
  4.6 in the order given there, and `explainIllegal` is `null` exactly for legal moves. `decode('x')`, `decode('')` and `decode('-3')` throw.
- **`finishing`:** after G1 without its last stone, dark `{81, 86}` and light `{94, 99}`. After `81 0 82 2 83 4 85 6 86`: dark `{84}` on Classic, none under
  Exactly five. After `78 0 79 2 80 4 81` (against the edge): dark `{82}` only.
- **Counts:** `windows(13).length === 396`, `windows(9).length === 140`.
- **Fuzz:** `fuzzSelfPlay(game, { games: 200, rules, seed: 'gomoku', maxCommits: size × size + 1, invariant })` for both sizes, `exact` on and off, `swap` on and off: all finish. Invariant: dark stones
  minus light stones is 0 or 1; stones on the board = `log.length`; `over` is a win exactly when the last stone has a line; before the choice `over` is `null`. (Random 13 × 13 games almost
  never draw, so the draw rule rests on G14 to G16.)
- **Contract:** `apply` works on a deep-frozen state; with `firstSeat: 1` the seats swap and nothing else changes.
- **Bot:** at every level, for 50 seeds (10 at Surge): after `78 0 79 2 80 4 81` light plays 82; after `78 40 79 41 80 42 81 43` dark plays 82 (win before block); after `83 0 84 2 85 4 86 6` dark plays 82 or 87. After
  `83 0 84 2 85`, Swell and Surge play 82 or 86. Every level returns a legal move in 100 random positions of all three phases; every book entry in all eight forms is legal; the same seed gives the same
  move; an off-book opening still gets a legal hint. `selfPlay` on 9 × 9: Swell beats Ripple in at least 15 of 20. Keep Surge matches out of the unit tests.

### 11.4 Kit assumptions and fallbacks

The core, bot and board kits exist in code. The shell kit was being built while this was written: its types matched the names used here, its components were not there yet.

| # | Assumption | If it does not hold |
|---|---|---|
| A1 | `BOARD_CAPS.loupe` is true. | Nothing changes in code: preview plus tapping a neighbour is complete without it. |
| A2 | `propose(m)` without `direct` previews a move that has no point. | It compares move codes, so it should. If not, keep the lined-up side in View state and call `propose(m, { direct: true })` from a "Yes, take it" button in the key. |
| A3 | The shell lets one seat commit several times in a row without showing "waiting" in between. | Core supports it. If the turn bar flickers, ask the shell to key its status on `toMove`, not on the last mover. |
| A4 | A preset with 36.4 px points still previews because `layout.cellPx` is 25. | Accept instant placing on Quick in live play; the 3-second undo covers it. |
| A5 | `session.mode` and `session.botLevel` are readable in the View (they are on core's `TableSession`). | Show learner marks at Surge too. |
| A6 | `hints`, `say`, `hint` in `ViewProps`; `coach`, `lines` in the def; `ownSounds` in the layout. | Leave out the hint mark and coach; use `why` for the choice caption. |
| A7 | `{ ...strategy, describe }` is accepted by the bot kit. | It is today (tried). Otherwise put the sentences in `disclosures`. |
| A8 | Catalog row: preset ids `classic`, `quick`, `exactly-five`. | Ids here must follow the catalog; titles and blurbs stay ours. |

### 11.5 Risks

- **Mis-taps** are the main risk to fun at 25 px. Test with a thumb on a real phone before polishing anything else. If the loupe feels late or covers the wrong place, that is a board kit request, not something to
  patch here.
- **Two moves in a row** may surprise the chooser who takes light. "you go next" on the button is the whole explanation; watch one person who has never played and see whether it is enough.
- **Quick draws more often** between careful players (11 of 60 with Surge against Swell **[m]**). If real couples draw a lot on 9 × 9, change nothing in the rules; suggest Classic on the result card later.
- **Bot strength was measured against bots and a crude stand-in**, not people. Expect to retune.

### 11.6 v1 and later

**v1:** 13 × 13 and 9 × 9; placement with preview, nudge and loupe; the swap opening; five and Exactly five; both draws; partner mode apart and together; solo at three levels with the shell's hint; learner marks; stone key; five
feats; five rules pages with the live open-row demo; all tests above and the two-phone script.

**Later, in this order:**

1. **Us vs the Tide** and one phone, when core and shell switch those modes on. The key then says "You two".
2. **Swap, second edition:** the chooser may also place two more stones and hand the choice back. A third button and a second choice phase; a rule setting, not a default.
3. **15 × 15** with a zoomed view. Points are under 22 px at 360 px, so it needs a pan-and-zoom board from the kit first.
4. **Opening shelf:** a small card in the lobby (`lobbyTop`) with the last openings each of you set, and which side was taken.
5. **Little puzzles:** "Light to play and win", three stones deep, checked by the search.

### 11.7 `e2e.play.mjs` outline

A starts a Classic partner match while B stays on the home screen. The opener is whichever phone can move.

1. Opener: tap `button[data-tb-cell="83"]`, assert one ghost and no stored stone; tap `84`, assert the ghost moved; `shot('preview')`; **Play**. Then 85 and 98 with **Play** each.
2. Other phone: open the match, assert three stones and both side buttons, `shot('choice')`. Tap 71: assert the "Pick a colour first" line. Tap **Take light**, **Play**.
3. The same phone plays 71. Opener: assert the key names on both phones and its own turn.
4. Play the rest of G11 from whichever phone has the turn, comparing the stones on both phones (`[data-tb-token]`, `data-tb-at`) after each move.
5. Assert five `win` points and the same result card on both; `shot('five')`. **Rematch**; assert the loser opens.
6. On A: practise at Ripple. If A opens, place three stones and expect the Tide's choice, then its stone or A's turn, within 3 s; if the Tide opens, expect its
   three stones and the two side buttons; `shot('solo')`.

### 11.8 Review note (26 December 2026)

No change to anything already coded. A1 to A7 were read against the shell's, core's, board and bot kits' code and hold. Vectors G1 to G16 were
replayed by a separate small engine (winner, line, draw kind and stone counts). Still open with core: a commit floor of **4** instead of 6,
because the partner who takes light as chooser can win with only that many commits of their own.
