# Reversi — `table-reversi`

Kind: feature · Size: S · Priority: 1 · Depends on: `table-core-kit`, `table-shell-kit`, `table-bot-kit`,
`table-board-kit`
Route: `/f/table-reversi` · Folder: `src/features/table-reversi/` · Domain overview:
`docs/specs/table/_overview.md` (cited as **Overview §n**) · Reference module: `table-four-in-a-row.md`
(cited as **Four §n**; copy its file layout and wiring).

Precedence: where this file and a kit's spec or `docs/PLATFORM.md` disagree on a call name or a prop, the kit and
the platform win; the rules, shapes, numbers and copy here still hold. Section 11.4 lists every kit assumption with
its fallback, so nothing here blocks on a question.

Originality: reversi is a traditional game and this is its generic name. Never use the trademarked alternative name
anywhere: not in code, comments, keywords, copy or tests. No green felt board and no plain black and white discs.
Ours are two-sided river pebbles, a **dark** one with a ring and a **light** one with a dot. Say "dark" and "light",
never "black" and "white". All text below is freshly written.

Sample names: **Sam** (phone A) and **Robin** (phone B). "The Tide" is the domain's house opponent.

---

## 1. Summary and fantasy

The tide leaves a flat of wet sand and a bag of two-sided pebbles. Set one down so that your partner's pebbles are
trapped between it and another of yours, and the whole trapped line rolls over to your side, clicking outward from
where you touched. Nothing is ever safe for long: a beach that looks lost can turn on the very last pebble.

It suits two because every turn is one small decision with a visible, noisy consequence. You open the app, watch
your partner's pebble land and your half of the beach roll over, groan, and look for the reply. When your partner is
away, the Tide plays a full game with you, offline.

---

## 2. Modes and two-player model

Versus, turn-based, perfect information. No hidden state and no randomness inside a match.

| Mode (`TableMode`) | Seats | v1 | When the partner is away |
|---|---|---|---|
| `partner` | Sam vs Robin, two phones | yes | Async turns: play, leave, get one nudge when it is your turn. Live behaviour switches on by itself while both have the match open. |
| `solo` | me vs the Tide | yes | Fully offline, three levels, never posted to the feed. |
| `team` (Us vs the Tide) | Sam and Robin share a side and alternate | later | You wait for your partner's alternate pebble like any async turn; the Tide replies at once. |
| `tabletop` (one phone) | Sam vs Robin on one device | later (when core and shell switch it on) | Not applicable. |

Rules common to all modes:

- **No clocks.** A match never times out; either partner can put it on the Back Shelf.
- **Who starts:** core's default `first: 'loser-starts'`. **The seat that starts is dark** for that match. Seats
  belong to members and never change; tone does (4.2).
- **One match, two tempos.** There is no separate live mode. Core's `confirmPolicy` gives preview-then-Play when
  playing apart, and instant-with-Undo when both are here or against the Tide. A member can force either in Comfort.

What each partner sees in a partner match:

| Moment | The mover's phone | The other phone |
|---|---|---|
| Choosing, apart | Dots on every spot that traps something. A tap shows a translucent pebble, broken rings around each pebble that would turn, "Turns 5 pebbles", and **Play**. | Nothing yet, no notification. |
| Choosing, both here | A tap plays at once, with a short Undo chip. | The partner's considered spot appears as a translucent pebble when core carries it (`ghost`); decoration only. |
| Commit | Pebble lands, trapped pebbles turn outward, score changes in the turn bar. | Open: the same animation within about a second, with the mover's paw. Closed: one "your turn" notification. |
| Partner cannot move | A note on the board, "Robin has nowhere to play. Sam again.", and it stays Sam's turn. | Open: the same note. Closed: **no notification**, because there is nothing for Robin to do. |
| Coming back later | — | Catch-up plays every unseen commit in order, including several in a row after a pass, then the shell says "Your go". |
| End | Result card on both phones with the same words. | Same. |

**Two phones at once.** Only one seat can ever move, so a conflict happens only through a double tap, two devices of
one member, or an undo crossing a reply. Core's compare-and-set on the match document settles it: the second write is
stale, the shell retries silently or says the table moved on. This module writes nothing itself.

**Partner offline or phone closed.** The move is stored and the turn waits. The mover's own phone offline: the board
stays readable and the shell holds the move until the connection returns.

---

## 3. Screens and flows

The lobby, new-match sheet, frame, turn bar, Catch-up, move log, result card, rules sheet and Comfort sheet are the
shell's. This module supplies data for them (section 6) and one component, `View`.

### 3.1 Lobby and new-match sheet (shell)

- **Lobby:** matches in progress, head-to-head, New game, Practise against the Tide, rules card.
- **New-match sheet, v1:** the mode (Partner or Solo), one preset (Classic), Our Rules with one toggle ("Empty spots
  go to the winner"), who starts, an optional friendly stake, and the level for Solo. With a single preset the shell's
  preset row may collapse. Later: two more presets and the Head Start row.
- **Empty, loading, unpaired, error:** all shell-owned. An unpaired member can use Solo at once
  (`needsPartner: false`).

### 3.2 Match screen: the `View`

Purpose: read the whole beach at a glance, find a spot, see what it does, commit.

```
  ┌───────────── shell header ─────────────┐
  │ Sam 23        turn bar        18 Robin │   shell: names, avatars, both counts as numerals
  ├────────────────────────────────────────┤
  │  ◉ You're dark   [██████░░░░▒▒▒▒▒▒]    │   SideStrip, 32 px (ours)
  │  ┌──────────────────────────────────┐  │
  │  │ 8 × 8 Board, 328 px wide,        │  │   41 px cells at 360 px
  │  │ dots · tinted last move ·        │  │
  │  │ brackets on what it turned       │  │
  │  └──────────────────────────────────┘  │
  │  caption strip (shell)                 │
  │               [ Play ]                 │   shell, thumb zone
  └────────────────────────────────────────┘
```

**`Board`** (board kit): `squareGrid(size, size)`, `piece="stone"` (the kit's domed pebble: ring on dark, dot on
light), `tones={view.dark === 0 ? ['dark','light'] : ['light','dark']}`, `reserve={36}`, no `flip` (the position is
symmetric enough that both phones share one orientation, so "the corner by my thumb" is the same corner for both).
One token per pebble: `{ id: 'c' + cell, cell, side, kind: 'stone' }`. A pebble that turns keeps its id.

**Marks**, bottom to top:

| What | Drawn with | When |
|---|---|---|
| Newest pebble | mark `last-to` | `view.last` is set |
| Pebbles it turned | mark `last-from` on each `view.last.turned` cell (light tint with corner brackets) | until the next commit |
| Legal spots | mark `legal` | `p.hints && p.interactive && !p.proposed` |
| My considered pebble | mark `ghost`, `side: me` | `p.proposed` |
| Pebbles it would turn | our `TurnRings` in the Board's `underlay`: a broken ring of radius 46 units per cell, 5 units wide, theme `mark` colour | `p.proposed` and no animation running |
| Partner's considered pebble | mark `ghost`, partner's side, no rings | `p.ghost && !p.proposed` |
| The Tide's suggestion | mark `hint` on `p.hint.cell` | `p.hint && !p.proposed` (solo, the shell's "What would the Tide do?") |

`TurnRings` is used instead of the kit's `capture` mark because that mark adds "you can capture here" to the spoken
label, which would be false for these cells.

**Hint default.** The brief asks for legal dots before any tap. The shell's `hints` is on for a couple's first three
games and then follows Comfort. When `hints` is off, a tap still previews or explains, so no information is lost.

**`SideStrip`** (32 px, plus a 4 px gap). It must not repeat names or scores as numerals, which the turn bar already
shows. Left: a 20 px pebble in my tone and one line of text. Right: a 96 × 8 px balance bar, dark share filling from
the left, light from the right, open spots empty between them, with a ring glyph and a dot glyph at the ends
(`aria-hidden`). The first matching row supplies the text:

| Condition | Text |
|---|---|
| `p.proposed` in the main phase | "Turns 1 pebble" / "Turns {n} pebbles" |
| `p.proposed` in the opening phase | "A middle spot" |
| `view.over` | "Dark {d}, light {l}" |
| `view.passed !== null` | "{passed} had no move. {turn} again." |
| `view.phase === 'centre'` | "First four go in the middle" |
| otherwise | "You're dark" / "You're light" |

In `team` mode the last row reads "You two are dark"; in `tabletop`, "{turn} is dark".

**Interactions**

| Input | Result |
|---|---|
| Tap a legal spot | `p.propose({ cell })`. The shell previews or commits by policy. |
| Tap another legal spot while previewing | The preview moves there. |
| Tap the previewed spot again | `p.propose` again; the shell treats it as Play. |
| Tap an empty spot that traps nothing | `p.propose({ cell })`; the shell calls `explainIllegal` and shows the why-line. A preview already showing stays. |
| Tap a pebble | Same path: "There's already a pebble there." |
| Tap when it is not my turn, or after the end | Same path; the shell owns the line. |
| Keyboard | Arrow keys move the focus, Enter or Space taps (board kit). |

**View states**

| State | Shown |
|---|---|
| `playing` set | The kit's held scene. No dots, rings or ghosts. Taps are ignored by the shell. |
| Partner's or the Tide's turn | No dots. The newest move stays marked. The shell shows who is thinking. |
| Over | Final board, last move marked, strip shows both counts. The result card rises over the lower part. |
| Shelved, loading, missing, error | Shell screens. |

### 3.3 Playing a commit

`usePlayEvents(p.playing, p.onPlayed, run)` with `useBoardAnimator(p.comfort.speed, { until: p.playing })`. During
playback `p.view` is still the position before the commit; draw it and let the animator change the scene.

1. `place`: `{ t: 'place', token: 'c' + cell, cell, side, kind: 'stone' }`, then
   `rippleFlips(G, cell, e.lines.flat(), seat)`. The kit starts the turns 60 ms in, 45 ms apart per distance, 260 ms
   each. The largest turn stays under 1 s at speed 1.
2. `set` (opening phase only): the `place` step alone.
3. `pass`: show **`PassNote`**, a pill centred on the board with the event's `describe` line. Hold 700 ms before
   resolving. The pill stays 1,600 ms in total on its own timer, and the strip then repeats the message until the next
   commit, so a glance away does not lose it. Under speed `'off'` do not hold.
4. `end`: hold 250 ms, so the last pebble is seen before the result card.

Pass `paw` as in the board kit's usage A: the mover's otter colours when the mover is my partner, `'tide'` for the
Tide, `null` for my own move. Worst case (`place` + `pass`) is about 1.7 s, inside the shell's 2.2 s watchdog.

### 3.4 Flows

**A. Apart.** Sam opens New game, Partner, Start. Core picks who starts; say Sam, so Sam is dark and sees four dots.
Sam taps d3, sees a ring on d4 and "Turns 1 pebble", presses Play. Robin gets one notification, later taps it, watches
the pebble land and d4 roll over, and sees "Your go". Until Robin has seen it, Sam may take it back freely.

**B. Together on the sofa.** Same match, both open. Taps play at once; each phone ripples within about a second.

**C. A pass.** Sam's pebble leaves Robin no legal spot. The same commit says so, both strips say "Robin had no move.
Sam again.", and Sam plays again. If neither can move, the match ends there, even with open spots left.

**D. Solo.** Practise against the Tide, choose a level. Undo takes back my move and the Tide's replies. No connection
needed.

**E. After the end.** Result card, feats, Rematch. "Look at the board" returns to the final position.

---

## 4. Rules and mechanics

### 4.1 Board, cells, names

- `size` is 8 (Classic) or 6 (Small board). `cell = row × size + col`, row 0 at the **top**, as in the board kit.
- Names match the kit's: column letter from the left, then `size − row`. On 8 × 8, cell 0 is `a8`, 7 is `h8`, 56 is
  `a1`, 63 is `h1`. Names are for people; stored moves use the cell number (4.7).
- Directions in this fixed order, as (row, col) steps: up, up-right, right, down-right, down, down-left, left,
  up-left. Lines and tests rely on the order.
- `rules.ts` does its own arithmetic and does not import the board kit.

### 4.2 Setup

`dark = ctx.firstSeat`; dark always moves first. With `h = size / 2`, in the fixed opening:

- dark on cells `(h−1, h−1)` and `(h, h)`; light on `(h−1, h)` and `(h, h−1)`.
- 8 × 8: dark `d5`, `e4` (cells 27, 36); light `e5`, `d4` (28, 35). Dark's legal spots, ascending by cell: `e6`, `f5`,
  `c4`, `d3` (20, 29, 34, 43).
- 6 × 6: dark `c4`, `d3`; light `d4`, `c3`. Dark's legal spots: `d5`, `e4`, `b3`, `c2`.

Seats are stable for the life of the couple, so board tokens and stats are by seat; only the drawing (`tones`) follows
`dark`. That is why Sam may be dark in one match and light in the next while "Sam's record" stays simple.

Missing rule keys are normalised in `setup`: `size: rules.size ?? 8`, `opening: rules.opening ?? 'fixed'`,
`emptiesToWinner: rules.emptiesToWinner ?? false`.

### 4.3 Types

```ts
import type { Seat, TableEvent } from '@/kits/table-core-kit';

export interface RvRules { size?: 8 | 6; opening?: 'fixed' | 'open'; emptiesToWinner?: boolean }
export interface RvMove { cell: number }

export type RvEvent = TableEvent & (
  | { t: 'place'; seat: Seat; cell: number; lines: number[][] }   // each line runs outward from the new pebble
  | { t: 'set';   seat: Seat; cell: number }                      // opening phase of Open centre
  | { t: 'pass';  seat: Seat; next: Seat }                        // seat could not move; next plays again
  | { t: 'end';   reason: 'full' | 'stuck' | 'wipe-out'; counts: [number, number]; winner: Seat | null });

export interface RvState {
  size: 8 | 6;
  cells: (0 | 1 | 2)[];              // 0 open, otherwise seat + 1
  dark: Seat;
  turn: Seat;                        // meaningless once `over` is set
  phase: 'centre' | 'play';
  ply: number;                       // commits so far
  made: [number, number];            // pebbles placed, by seat
  last: { cell: number; seat: Seat; turned: number[] } | null;
  passed: Seat | null;               // who was skipped by the newest commit
  passes: [number, number];
  best: [number, number];            // most pebbles turned in one move
  late: [number, number] | null;     // counts when the board first holds 50 pebbles (28 on 6 × 6)
  lead: Seat | null;                 // last seat that was strictly ahead
  swings: number;                    // times `lead` went from one seat to the other
  given: { seat: Seat; corners: number } | null;       // Head Start
  emptiesToWinner: boolean;
  over: null | { winner: Seat | null; reason: 'full' | 'stuck' | 'wipe-out';
                 counts: [number, number]; empties: number };
}
```

All fields exist from version 1, so the later presets need no migration. State is plain JSON, under 1 KB.

### 4.4 The engine, `TableGame<RvState, RvMove, RvEvent, RvRules>`

| Member | Behaviour |
|---|---|
| `id`, `version` | `'table-reversi'`, `1` |
| `setup(rules, seed, ctx)` | 4.2, plus Head Start (4.8). Does not use the seed. |
| `toMove(s)` | `null` when `over`, else `s.turn` |
| `legalMoves(s, seat)` | `[]` when over or not `seat`'s turn; else ascending by cell |
| `apply(s, m, seat)` | 4.5. Never mutates. |
| `outcome(s)` | `null`; or `{ kind: 'win', winner, reason: 'most pebbles' \| 'wipe-out', margin }`; or `{ kind: 'draw', reason: 'level' }` |
| `scores(s)` | Live counts. After a win with `emptiesToWinner`, the winner's number includes `over.empties`. `margin` is the difference of these. |
| `forced(s, seat)` | The only legal move when there is exactly one, else `null` |
| `explainIllegal(s, attempt, seat)` | 4.7; `null` when the attempt is legal |
| `describe(e, names)` | 4.7; never empty |
| `encode`, `decode` | 4.7 |

No `viewFor`, `eventFor` or `reveals`: nothing is hidden.

**`forced` and thinking time.** Members with "Play forced moves for me" on will have a single legal move played by
the shell after its short delay, with its caption. This is separate from a pass, which the engine handles itself.

Pure helpers, exported for the View, the bot and the tests: `linesFor(cells, size, cell, seat): number[][]`,
`canPlace(cells, size, cell, seat): boolean` (stops at the first hit; used for mobility and end checks),
`counts(cells): [number, number]`, `cornersOf(size): number[]`, `cellName(size, cell)`, `featsOf(final)`.

### 4.5 A move

**A line.** From an open cell, walk one direction. Collect consecutive enemy pebbles. If at least one was collected
and the next cell is on the board and mine, those pebbles form a trapped line. Running off the edge or into an open
cell traps nothing. A cell is legal if at least one direction gives a line.

`apply(s, { cell }, seat)` in `phase: 'play'`:

1. Throw `IllegalMoveError(sentence)` if over, not `seat`'s turn, `cell` is not a whole number on the board, occupied,
   or without a line.
2. Place the pebble. **Turn every line in every direction at once.** Only lines that start at the new pebble count:
   pebbles that become trapped as a result of turning do not turn.
3. `ply + 1`, `made[seat] + 1`, `last`, `best`. Recount. If strictly ahead, compare with `lead` for `swings`. If `late`
   is null and the pebble total equals 50 (28 on 6 × 6), store the counts.
4. **Settle** with `next` = the other seat:
   - `next` has a legal cell: it is their turn. `passed = null`.
   - else `seat` has a legal cell: `turn` stays with `seat`, `passed = next`, `passes[next] + 1`, add a `pass` event.
   - else the match is over: add an `end` event.

A turn is compulsory when any legal cell exists; there is no pass button and no voluntary pass. The pass is part of
the mover's commit, so nobody waits for a partner to press "OK" and nobody is notified about a turn they cannot take.
The same seat may move several times running.

**The end.** `reason` is `'wipe-out'` when the losing side has no pebbles, else `'full'` with no open cells, else
`'stuck'`. Most pebbles wins; equal is a draw. `emptiesToWinner` adds open cells to the winner's score only. It cannot
change who wins and does nothing in a draw.

A match has at most `size² − 4` commits: 60, or 32 on the small board.

### 4.6 Open centre (later; the engine supports it from v1)

`opening: 'open'`: the board starts empty, `phase: 'centre'`. Dark and light alternate placing one pebble on any open
cell of the central four (dark twice, light twice). Nothing turns; each is a `set` event, and `best`, `late` and
`swings` are untouched. After the fourth, `phase: 'play'` and dark moves. In all 24 orders dark then has four legal
spots, so no pass can occur here. If a couple reaches a side-by-side centre instead of the usual diagonal, that is the
point of the twist.

### 4.7 Move codes and lines of text

Stored codes are the plain cell number: `encode(m) = String(m.cell)`; `decode(t)` accepts only `/^\d{1,2}$/` and throws
on anything else. Core's `encode` and `describe` receive no state, so they cannot know the board size, and cell 20 is
`e6` on one board and `c3` on the other. The friendly name (`cellName(size, cell)`) is for spoken labels and tests
only, and the lines below do not name cells.

| Event | Line |
|---|---|
| `place` | "{name} turns 1 pebble." / "{name} turns {n} pebbles." and, for 10 or more, "{name} turns {n} pebbles. That's a wave." |
| `set` | "{name} sets a pebble in the middle." |
| `pass` | "{seat} has nowhere to play. {next} again." |
| `end`, win | "That's the beach. {winner} {w}, {loser} {l}." |
| `end`, wipe-out | "Every last pebble is {winner}'s." |
| `end`, draw | "Dead level, {n} each." |

`end.counts` are pebbles on the board; with `emptiesToWinner` the result card shows the adjusted score.

`explainIllegal`, first match wins (these are also the `IllegalMoveError` sentences):

| Condition | Line |
|---|---|
| over | "This beach is finished." |
| not this seat's turn | "Not your turn just yet." |
| not a cell of this board | "That's off the sand." |
| occupied | "There's already a pebble there." |
| centre phase, not a middle cell | "The first four go in the middle spots." |
| no line, and no enemy pebble in the eight neighbours | "That spot isn't next to anything to trap." |
| no line otherwise | "That wouldn't trap anything." |

### 4.8 Head Start (later)

Options `corners-1` … `corners-4`: the trailing partner begins owning that many corners, in the order `a1`, `h8`,
`h1`, `a8`, whichever tone they are. Set in `setup` from `ctx.headStart`; `given = { seat, corners }`. These pebbles
count in the score. They do not change the opening's legal spots. Corners can never be turned, so each is a real and
lasting help. The corner-sweep feat is withheld from the seat that was given any.

### 4.9 The Tide (`bot.ts`)

Built only from bot-kit factories.

**Main evaluation** `evaluate(s, seat)`, integer, `evaluate(s, 0) === −evaluate(s, 1)`:

- **Corners:** `300 × (mine − theirs)`.
- **Squares:** `4 × Σ weight` for mine minus theirs. Weights by distance to the nearest edge in each axis:

  | 8 × 8 | 0 | 1 | 2 | 3 | | 6 × 6 | 0 | 1 | 2 |
  |---|---|---|---|---|---|---|---|---|---|
  | **0** | 0 | −12 | 8 | 5 | | **0** | 0 | −12 | 6 |
  | **1** | −12 | −30 | −2 | −2 | | **1** | −12 | −25 | −1 |
  | **2** | 8 | −2 | 3 | 2 | | **2** | 6 | −1 | 2 |
  | **3** | 5 | −2 | 2 | 1 | | | | | |

  The three cells touching a corner use weight **6** once that corner is occupied by either side: the danger is gone.
- **Mobility:** with `m` and `t` the number of open cells where I and they could play (whoever's turn it is),
  `round(200 × (m − t) / (m + t + 2))`, computed on the absolute value and signed after, so rounding stays symmetric.
  0 when both are 0.
- **Count:** `6 × (mine − theirs)` once more than 80 % of cells are filled, else 0.

`order`: corners first, then the 8 × 8 or 6 × 6 weight descending, ties ascending by cell.

**Gentle evaluation** `evaluateGentle(s, seat)`: `10 × (mine − theirs) + 150 × (corners mine − theirs)`. It plays the
way newcomers do: it loves a big turn and only notices a corner when it is on offer.

**Exact endgame** `evaluateCount(s, seat)`: `10 × (mine − theirs)`, used only where the search reaches the end.

```ts
const gentle = alphaBeta({ evaluate: evaluateGentle, order });
const main   = alphaBeta({ evaluate, order });
const exact  = withTuning(alphaBeta({ evaluate: evaluateCount, order }),
                          { depth: 10, timeBoxMs: 1200, blunderRate: 0, evalNoise: 0 });
strategy: { ripple: gentle, swell: main,
            surge: switchStrategy((v) => empties(v) <= 8 ? exact : main) }
levels: tuneLevels({ ripple: { depth: 1 }, swell: { depth: 3 }, surge: { depth: 5 } })
disclosures: { ripple: ['Likes a big turn more than a good spot.'],
               surge: ['Plays the last eight spots by looking right to the end.'] }
```

Everything else (time boxes, slips, noise, thinking beat) is the kit's default. Depth counts one commit as one ply,
including a second commit by the same seat after a pass. The kit scores a finished game by who won, so at the end the
Tide protects a win and does not chase a bigger margin.

Measured with a throwaway reference bot using these numbers (Ripple with the gentle evaluation):

| Pairing | Result (wins–losses–draws) |
|---|---|
| Ripple vs random legal moves | 139–56–5 |
| Ripple vs "always turn the most" | 130–67–3 |
| Swell vs Ripple | 40–0–0 |
| Surge vs Swell | 36–4–0 |

So Ripple is beatable by a first-timer and Surge is a real opponent. The gap from Ripple to Swell is wide; if it feels
like a wall in play, raise Swell's `blunderRate` to 0.2 before touching anything else, and note it in the README.

### 4.10 Feats (`featsOf(final)`)

Return in this order; the shell shows three. All need `final.over`; a match that was called returns `[]`.

| id | Condition | Line | seat | feed |
|---|---|---|---|---|
| `wipe-out` | reason `wipe-out` | "Turned every last pebble" | winner | yes |
| `last-pebble` | a win where the winner was **behind** just before the final move | "Turned it on the very last pebble" | winner | yes |
| `comeback` | `late` set and the winner was behind there | "Came back from {n} behind" (`n` = deficit at `late`) | winner | only if `n ≥ 10` |
| `corners` | a win holding all four corners, `given?.seat !== winner` | "All four corners" | winner | no |
| `big-turn` | `max(best) ≥ 12` | "Turned {n} in one go" | that seat; if tied, the winner, else dark | no |
| `whisker` | a win by 1 or 2 pebbles (before `emptiesToWinner`) | "By a whisker" | winner | no |
| `seesaw` | `swings ≥ 15` | "The lead changed hands {n} times" | none | no |

Counts just before the final move come from `final.last`: with `k = turned.length`, the mover had `k + 1` fewer and the
other seat `k` more. On 6 × 6 the comeback feed threshold is 6 and `big-turn` needs 7.

Rough rates in level bot games, as a sanity check for tuning: comeback about a third, of which 10 or more behind about
one in eight; last pebble 8–15 %; corners a quarter to a third; whisker 5–10 %; twelve in one go 1–2 %; wipe-out well
under 1 %.

### 4.11 Undo, draws, calling it

All core and shell. An undo removes the whole commit including its pass, so the board returns to the mover's choice.
Draw offers and Call it are in the shell's menu and apply unchanged.

---

## 5. Data model

This module defines no collection of its own beyond those core creates for it, and writes nothing directly.

| Document | Written by | Privacy | Contents from this game |
|---|---|---|---|
| `table-reversi.matches/{matchId}` | core, compare-and-set on every commit | shared | `RvState` as state, rules, seats, status, undo snapshot |
| `table-reversi.turns/{matchId}.{nnnn}` | core | shared | one per commit: encoded move and its events, for Catch-up and the log |
| `table-reversi.solo/{memberId}.{slot}` | core | **private** to the member | practice game |
| `table-core-kit.index`, `.rules`, `.comfort`, `.results`, `.series` | core | as core defines | summary, Our Rules, comfort, results |

- **Channel:** only core's `table-core-kit.live.<matchId>`, carrying the considered move. The shell sends it. Losing it
  costs nothing.
- **Private documents in partner play:** none; there are no secrets.
- **Compare-and-set:** the match document only. Both phones compute the same next state from the same move, so a retry
  after a stale write re-validates through `apply`.
- **Local only:** the pass pill's timer. No `localStorage`.

Example of one commit, the opening `d3` by seat 0:

```json
{ "move": "43",
  "events": [{ "t": "place", "seat": 0, "cell": 43, "lines": [[35]] }] }
```

After it: `cells[43] = 1`, `cells[35] = 1`, `turn: 1`, `ply: 1`, `made: [1,0]`, `best: [1,0]`, `lead: 0`, `swings: 0`,
`last: { cell: 43, seat: 0, turned: [35] }`.

---

## 6. Content needed

All in `content.ts`, no JSX. Tone: warm, dry, short. No "you lost", no taunts at a real person, no streaks.

### 6.1 Rules pages (five; title ≤ 32 characters, body ≤ 320)

Demos are `Board` pictures without `onCell`, about 200 px tall, built with a `position(rows: string[])` helper
(`D`, `L`, `.`). Page 2's demo loops once through its move when speed is not off and motion is not reduced.

1. **"Trap a line, turn a line"** — "Set a pebble so that a straight line of your partner's sits between it and another
   of yours. Every pebble in that line turns over to you. Lines run across, up and down, and on the slant."
   Demo: a row `D L L .` with the ghost in the open cell.
2. **"All directions at once"** — "One pebble can trap several lines. They all turn together. Pebbles only turn because
   of the one you just placed, so there are no chain reactions." Demo: a three-direction turn.
3. **"Nowhere to play?"** — "You have to trap at least one pebble. If you can't, your turn is skipped and your partner
   goes again. The table does this for you and tells you both." Demo: vector R3's position (11.3).
4. **"Most pebbles wins"** — "The game ends when neither of you can play, usually with the beach full. Count up. Equal
   is a draw. Being ahead early means very little here." Demo: a full board with a close count.
5. **"Corners never turn"** — "Nothing can sit on both sides of a corner, so a pebble there is yours for good. Be
   careful with the spots beside an empty corner: they often hand it over." Demo: a corner and its three neighbours.

### 6.2 Coach lines (six)

`def.coach(view, me)`, pure: line 1 at `ply < 2`; line 3 when I can take a corner now; line 4 when a legal spot of mine is
diagonal to an empty corner; line 6 with 14 open cells or fewer; else lines 2 and 5 in turn by `ply`. The shell decides
when to ask and only while hints are on.

"Dots show where you can play." · "More pebbles now isn't always better. More choices is." · "A corner can never be
turned back." · "The spot diagonal to an empty corner is a gift." · "Few pebbles early can be a good thing." · "Late on,
count what each spot turns."

### 6.3 Presets, toggle, Head Start, catalog text

| Item | Text |
|---|---|
| Preset `classic` (v1) | "Classic" — "Eight by eight. The one you know." |
| Preset `quick` (later) | "Small board" — "Six by six. Done before the kettle." `{ size: 6 }` |
| Preset `open-centre` (later) | "Open centre" — "You place the first four yourselves." `{ opening: 'open' }` |
| Toggle `emptiesToWinner`, default off | "Empty spots go to the winner" — help: "If the game ends with gaps, they count for whoever won." |
| Head Start options (later) | "1 corner", "2 corners", "3 corners", "4 corners" |
| Title and tagline | "Reversi" — "Trap a line, turn a line. Nothing's settled till the last pebble." |
| Primary button | "Play" |

### 6.4 Accessible names

Cell label (`describeCell`): `"d3: open"`, `"d4: Robin's light pebble"`, with ", turned last move" for `last.turned`
and ", would turn" while previewing. The kit adds "you can go here", "lined up" and "last move". The board's label is
"Reversi board, dark {d}, light {l}".

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

Everything goes through core's result pipeline. This module never calls rewards, notify, feed or stats services.

- **Rewards (weight 2, floor 8 commits each):** as core defines them for weight 2: 8 Shells each and 10 Bond XP for a
  finished partner match, the same for both whatever the result; passport first-time bonus; the small daily-capped
  solo Shell. A very early wipe-out (it can happen in nine commits) is recorded but falls under the floor, so it
  grants nothing. That is core's rule; do not work around it.
- **Notifications:** one "your turn" when the turn moves to the other seat, with core's running score ("Sam made a
  move · 23 – 18"). None for a pass, none for a second commit by the same seat, no reminders.
- **Feed:** core's finished line plus the first feat with `feed: true`. Solo games post nothing.
- **Passport stamp:** "Turnabout Sands", owned by `table-nook`.
- **Stats (core, from the result record):** games, wins, draws, best margin, by who started and by preset, Head Start
  matches counted apart, solo by level.
- **`scoreLines`:** the card adds a totals row, so only score parts belong here: `Pebbles [a, b]`, and with the toggle
  on, a win and open cells, `Empty spots` with `over.empties` for the winner and 0 for the other.

---

## 8. Juice and delight

| Moment | Look | Sound and haptics |
|---|---|---|
| A pebble lands | kit `place`, with the mover's paw for the partner | `place` |
| Pebbles turn | ripple outward, nearest first; lines in different directions move together | the kit's soft `flip`, each a touch higher, silent after the eighth |
| 10 or more turn | one slow swell of the balance bar | a single `whoosh` at 0.3 under the clicks |
| A corner is taken | one kit `pulse` on that pebble, appended to the run | `match` at 0.35 |
| Pass | the pill rises 8 px and fades | `tick` at 0.4 |
| End | 250 ms of stillness, then the shell's card | shell's |

- **The first thirty seconds.** Open, four dots, tap one, a ring shows what will turn, Play, click-click. No reading.
  Your partner's first reply is already waiting to be groaned at.
- **After a month.** The result card remembers the shape of the game ("The lead changed hands 17 times", "Came back
  from 14 behind"), not just the score, so rematches have stories. Head Start keeps a mismatched couple playing for
  real, and the two extra boards change the opening once Classic feels solved.
- **The balance bar** is the drama: it swings hard and visibly, which teaches without a word that an early lead means
  little.
- **Restraint.** Nothing idles on the board. No sound for the partner's considered pebble. No comment on a bad move.

The corner `pulse` adds up to 420 ms. Start it `with: true` alongside the last turning group, so the watchdog budget in
3.3 holds.

---

## 9. Accessibility and settings

- **Never by colour alone.** Dark has a ring, light has a dot, in every piece style. Legal, last, turned and
  would-turn are different shapes. Counts are numerals in the turn bar.
- **Targets.** 41 px cells at 360 px wide (328 / 8), larger on wider phones. The domain accepts 40 px for full-width
  boards; the preview policy catches slips. Everything else is 44 px.
- **Fits.** 32 + 4 + 328 = 364 px, inside the 436 px view area at 360 × 640. No scrolling at 360 px in either
  direction. Large text may wrap the strip to two lines; it must not push the board off.
- **Screen reader.** Labels from 6.4. The shell's live region reads each `describe` line, including passes. The
  balance bar and rings are hidden.
- **Reduced motion.** The kit turns everything in one 150 ms cross-fade; the pill appears without rising; no swell.
- **Comfort (shell):** confirm moves, animation speed, learner hints, play forced moves, board and pebble looks
  (`comfort: { looks: BOARD_LOOKS }`). This module adds no setting.
- **Both themes.** The strip and pill use semantic tokens (`surface-2`, `ink`, `ink-2`, `line`). The balance bar uses
  the current piece style's dark and light `body` colours with a `line` outline.

---

## 10. Acceptance checklist

1. A new Classic match starts with dark on d5 and e4, light on e5 and d4, and exactly four dots: e6, f5, c4, d3. The
   starting seat is dark on both phones.
2. Every trapped line in all eight directions turns in one commit, and nothing turns through a chain reaction (R7).
3. A seat with no legal spot is skipped inside the mover's commit. Both phones show who was skipped and who plays, and
   the skipped partner gets no notification.
4. The match ends when neither seat can move, including with open cells left (R4, R5), and the higher count wins; equal
   counts are a draw (R6).
5. "Empty spots go to the winner" changes only the score and margin of a decided match.
6. Playing apart, a tap shows the ghost, a ring on exactly the pebbles that will turn, and the count; nothing is stored
   until Play. Playing together, a tap commits with an Undo chip.
7. Tapping an occupied or useless spot changes nothing and shows the right line from 4.7.
8. The newest pebble and everything it turned stay marked until the next commit, also after a reload.
9. Dark and light pebbles are told apart in a greyscale screenshot, in both app themes and all three piece styles.
10. Both counts are visible as numerals at all times. The strip never repeats them during play.
11. Solo works in flight mode at all three levels. Ripple loses some games to random play; Surge beats Ripple in at
    least 9 of 10 games in the bot test.
12. At 360 × 640 the whole board, strip and Play button are visible with no scrolling.
13. Reduced motion and speed Off both show the final position at once and never leave the screen stuck.
14. All vectors in 11.3 pass; 500 random games finish within 60 commits with every invariant true.
15. The trademarked name appears nowhere in the folder.
16. **Two phones.** Sam and Robin are paired. Sam starts a partner match while Robin is on another screen. The seat to
    move taps a dot, sees the preview, presses Play. The other phone gets one notification, opens it, watches the
    pebble land and turn in Catch-up, and has the turn. With both phones in the match they play R3's moves; after the
    eighth, both phones say the first seat had no move, and the same seat can play again. The two boards show the same
    64 cells after every move.
17. **Two phones, end.** They play R2 in a new match. After the ninth pebble both phones show the same result card,
    13 – 0, with "Turned every last pebble". Rematch from either phone opens one match for both,
    and the seat that starts it is dark. (This short game is under core's reward floor, so expect no reward line.)

---

## 11. Build notes

### 11.1 Size and files (about 560 lines without tests)

```
src/features/table-reversi/
  feature.ts       manifest                                                        ~18
  App.tsx          <TableGameScreen def={def} />                                    ~4
  def.ts           wiring; the only file that knows every other file               ~45
  rules.ts         engine, helpers, featsOf; no React, only core-kit imports      ~210
  View.tsx         Board, marks, TurnRings, SideStrip, PassNote, demos            ~170
  bot.ts           weights, three evaluations, order, botSpec                      ~80
  bot.worker.ts    serveBot(botSpec)                                                ~3
  content.ts       every string and the rules pages as data                        ~90
  rules.test.ts, bot.test.ts, e2e.play.mjs, README.md
```

```ts
export default defineFeature({
  id: 'table-reversi', title: 'Reversi',
  tagline: "Trap a line, turn a line. Nothing's settled till the last pebble.",
  icon: '🌗', load: () => import('./App'),
  keywords: ['reversi', 'flip', 'pebbles', 'discs', 'board', 'strategy'],
  order: 30, needsPartner: false,
  shelf: 'board', models: ['versus', 'async-turns', 'realtime'], minutes: [10, 20],
  soloPlay: 'full', offlineSolo: true,
});
```

`def.ts` follows Four §11.2 with: `ruleSpecs` = the one toggle; `presets` = Classic only in v1;
`bot: { connect, levels: [...BOT_LEVELS], card: (l) => levelCard(botSpec, l), lines: TIDE_LINES }`; `coach` (6.2); `scoreLines` (section 7); `feats: (final) => featsOf(final)`;
`layout: { flipForSeat1: false, multiStep: false, cellPx: 41, minViewPx: 364, ownSounds: true }`;
`comfort: { looks: BOARD_LOOKS }`.

Build order: `rules.ts` with tests, `bot.ts` with tests, `content.ts`, `View.tsx`, `def.ts`, two-phone script.
Commands: `node scripts/check.mjs table-reversi`, `node scripts/play.mjs table-reversi`.

### 11.2 Encoding, stated once

Stored move codes are the cell number as text (`"43"`). Test strings below use friendly names and a test helper
`moves('d3c3c4', size)` that converts them to `{ cell }`. If core's own sample test for this game expects `d3`-style
codes, change that sample, not this module: a code without the board size cannot name a 6 × 6 cell correctly.

### 11.3 Pure-logic tests

Seat 0 starts and is dark. The seat for each move is `toMove(state)`, so passes need no notation. All vectors were
produced by a reference implementation of section 4.

| # | Board | Moves | Expected |
|---|---|---|---|
| R1 opening | 8 | `d3c3c4` | counts `[5,2]`, `made [2,1]`, seat 1 to move |
| R2 wipe-out | 8 | `e6f4e3f6g5d6e7f5c5` | ply 9, over, seat 0, `wipe-out`, counts `[13,0]`, 51 open, `made [5,4]`; feat `wipe-out` |
| R3 pass | 8 | `d3c3e6d2d1e1b2c1` | ply 8, counts `[8,4]`; events of the last commit are `place`, `pass { seat: 0, next: 1 }`; seat 1 to move again; legal `d6 b4 a3` |
| R4 stuck with gaps | 8 | `f5f6e6d6c6g4g5g6g7g8h7e7c3e3g3h5d7c5d3h6f2b2e8c7f7c4a1d2d1d8f8c2h8a2h4e2b5b6a6b7f1a4b1g1h1a5a3c1a7f4c8h3h2e1b4g2f3b3` | ply 58, over, seat 0, `stuck`, counts `[55,7]`, 2 open (a8, b8), `passes [0,1]`; with the toggle on, scores `[57,7]` |
| R5 early end | 6 | `c2b2d5d2a1a2c1d6e6b3d1f6a3` | ply 13, over, seat 0, `stuck`, counts `[14,3]`, 19 open, no passes |
| R6a draw, full | 8 | `d3c5b6b5e6a7a5b4a3e3d6f5c4e7a6c3c7f4g4b8d8g3a8b3f6h4b2f8e2f3c6d1c8b7f1b1h2f2a4d2g2g7g5h3a2c2g1f7d7g6h6h7e1h1h8e8h5g8c1a1` | ply 60, draw, counts `[32,32]` |
| R6b draw with gaps | 6 | `e4c5b4a3c6d6e6f4b3d2d5e5d1e3a4c1f3c2b6e2f2a2a1a5f6e1a6f1b2b1` | ply 30, draw, counts `[17,17]`, 2 open; toggle leaves scores at `[17,17]` |
| R8 last pebble | 8 | `f5f6e6f4g5g6g3f3e3g4h6e7f7h5c4d2h3f8e8d3d1h2g8c1b1g2h1g7h4d6h7f2c3e2d7b4b3b2e1c5a5d8c7b6a7c2a3a4a2a1b8f1g1c6c8h8b7a8b5a6` | ply 60, seat 1 wins `[28,36]`; `late [41,9]`; before the last move `[39,24]`, which turns 11; feats `last-pebble`, `comeback` (32 behind) |
| R9 corner sweep | 8 | `c4c3d3e3c2b3f6b1f3g3b2f5b4f7f2a2h4h3g7h5d2a3f4g6g5a4a1g2f8e2h1g1f1h6a5c5d1e1c1h7b6g8h8b5a6e7d6d7d8c7h2g4e8b7b8e6a7a8c8c6` | ply 60, seat 0 wins `[63,1]`, `passes [0,5]`; feats `corners`, `seesaw` (34) |
| R10 whisker | 8 | `d3c3c4c5d6f4g3e7f5g5c6c7d7e6f7g8g4h4b5f8e8g2f3d8c8b3g7b8b7e3c2f6a4a3e2h6h3b6a8c1g6h2a7a6a2h7a5f2g1d2f1e1b2b4h8h1d1a1b1h5` | ply 60, seat 1 wins `[31,33]`, no passes; feats `whisker`, `seesaw` (21) |
| R11 three in a row | 6 | `b3b2b1a1e4b4a4a5a3a2b5c1c2c6` | ply 14, `passes [2,0]`; seat 1 made the last three commits; seat 0 to move |
| R12 open centre | 8, open | `d4d5e4e5` | dark on d4, e4; light on d5, e5; dark to move; legal `c6 d6 e6 f6` |

- **R7, eight directions** (a hand-set position): open cell d4 with a light pebble in each of its eight neighbours and
  a dark pebble one step beyond each. Dark plays d4: eight lines of one, in the direction order of 4.1; counts
  `[17, 0]`; over by `wipe-out`.
- **Lines on one row** (dark to play, row 8 of an otherwise empty board): `.LLDLD..` at a8 turns only b8, c8;
  `LLLLLLL.`, `.LL.....` and `.DL.....` at a8 trap nothing; `DLLLLLL.` at h8 turns six. Nothing wraps round an edge.
- **Move-tree counts** from the start: 8 × 8, depths 1–7: 4, 12, 56, 244, 1396, 8200, 55092. 6 × 6, depths 1–5: 4, 12,
  56, 244, 1364.
- **Open centre:** all 24 orders reach `play` with dark to move, four legal cells and no pass. A non-middle cell throws.
- **Contract:** wrong seat, occupied, useless, off-board, fractional and after-the-end moves throw friendly sentences;
  `explainIllegal` is `null` exactly for legal moves; `apply` works on a deep-frozen state; codes round-trip;
  `describe` is never empty; `forced` only with exactly one legal move; `setup` with `firstSeat: 1` makes seat 1 dark.
- **Head Start:** `corners-2` for seat 1 owns a1 and h8, counts `[2,4]`, dark's opening spots unchanged, and seat 1
  never earns `corners`.
- **Fuzz:** `fuzzSelfPlay(game, { games: 500, rules, seed: 'rv-fuzz', maxCommits: 60, invariant })`, and 200 each for
  6 × 6 (`32`) and open centre (`64`: four sets, then 60). After every commit: pebbles on the board equal the starting
  pebbles plus `ply`; `toMove` is null exactly when `over`; the seat to move has a legal cell; when over, neither seat
  has; `made` sums to `ply`; the new pebble and all of `turned` belong to the mover; corners never change owner.
- **Bot:** `evaluate` antisymmetric over 300 random positions. `order` on the opening is `e6 f5 c4 d3` (equal weights,
  so ascending by cell). After `c4c3e6c5b3b4b5d6b2c2d1`, seat 1 at Swell and Surge takes a1 with slips and
  noise set to 0. After the 54 moves
  `c4e3f4g5e2e1f5e6f7g6g4d3g7b5b4h3b6a6c2h5f1g8c6d6h6g3b7a4b3d7f2b2h4g2h2f3d1a8b8c3h7c5e7d2a2g1c8d8a3c1h1f6b1a1`, six
  cells are open; of `e8 f8 c7 a5` only `a5` (turns 1) wins, while `c7` (turns 7) only draws; Surge must play a5.
  Every level returns a legal move in 200 random positions. Surge beats Ripple in at least 9 of 10 seeded games.

### 11.4 Kit assumptions and fallbacks

| # | Assumption | If it does not hold |
|---|---|---|
| A1 | Core lets one seat commit several times running and notifies only when the seat to move changes. | It is core's stated behaviour. If a skipped partner is notified, file a request; do not add a pass move. |
| A2 | `Board` takes `tones`, `piece`, `underlay`, `reserve`, `anim`. | Draw pebbles through `renderToken` with the kit's `Stone tone={…}`; put rings in `overlay`. |
| A3 | `describeCell` replaces the cell's base label and the kit appends mark suffixes. | If it replaces the whole label, append the suffixes ourselves. |
| A4 | A strategy can be given per level and `withTuning` overrides `blunderRate`. | Use one `switchStrategy` that also receives the level. |
| A5 | `scoreLines` are summed into a totals row. | If not, still pass only score parts. |
| A6 | `ViewProps.ghost` is null while core's ghost capability is off. | Nothing to do. |
| A7 | The shell reads `last-from` marks as silent. | Harmless; 6.4 supplies the words. |

Core's spec shows a sample test for this game expecting `[4,3]` after d3, c3, c4. The correct counts are `[5,2]` (R1):
seven pebbles, and c4 turns d4 back to dark. Fix the sample when core's tests are written.

### 11.5 Risks

- **Ends and passes** are where reversi programs go wrong. The end is "neither can move", never "board full". R3–R6
  and R11 cover it; write them first.
- **Surge on slow phones.** On a development machine the plain reference search needed a median near 0.1 s and a worst
  case of 1.2 s in the last eight. A phone is several times slower, so the exact search will sometimes stop at its time
  box; the kit then plays its deepest finished pass. Check `canPlace` before building line arrays, and pre-build the
  weight tables. Do not raise the box.
- **Marks fighting for attention.** With hints on, a big turn leaves many brackets plus dots. Check a busy midgame at
  360 px in all three board themes; if it is noisy, lower the bracket tint before removing anything.
- **Who is dark** changes between matches. The strip and pebble glyph say so all the time; keep both.

### 11.6 v1 and later

**v1:** Classic 8 × 8, partner (apart and together) and solo with three levels; forced pass and correct ends; dots,
preview rings, why-lines; the shell's hint drawn on the board; ripple turns; the toggle; feats; five rules pages; all tests in 11.3, including the engine
support for 6 × 6, open centre and Head Start, which costs a few lines and keeps the state at version 1.

**Later, in this order:**

1. Small board and Open centre: add the presets; the View already reads `size` and `phase`.
2. Head Start: add the four options to `def.headStarts`.
3. Us vs the Tide and one-phone, when core and shell switch those modes on; only the strip text differs.
4. Stepping through a finished game move by move, using core's `stateAt`; a natural fit for the shell, since every
   perfect-information game wants it.

`e2e.play.mjs` outline: A starts a partner match while B stays on the home screen → on the starting phone, tap d3
(cell 43), assert one ghost and "Turns 1 pebble", `shot('preview')`, Play → B opens the match, sees the turn arrive →
both open: play the rest of R3 from whichever phone has the turn, compare all token cells and sides on both phones after
each move, assert the pass line on both, `shot('pass')` → new match, play R2, assert the same card on both,
`shot('wipe-out')` → on A, practise at Ripple, one move, expect a reply within 3 s, `shot('solo')`. Use the board kit's
`data-tb-cell` buttons and `data-tb-token` pebbles as selectors.

---

## Changes (after the kits were built)

1. `def`: `coach`, `bot.card`, `bot.lines`, `layout.minViewPx` and `layout.ownSounds` added; `primaryLabel` removed (it is
   the shell's default).
2. `p.hint` is drawn in v1. `RvEvent` extends core's `TableEvent`.
