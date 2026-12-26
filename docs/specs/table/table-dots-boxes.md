# Dots and Boxes — `table-dots-boxes`

Kind: feature · Size: S · Priority: 1 · Depends on: `table-core-kit`, `table-shell-kit`, `table-bot-kit`,
`table-board-kit`
Route: `/f/table-dots-boxes` · Folder: `src/features/table-dots-boxes/` · Domain overview:
`docs/specs/table/_overview.md` · Reference module (file layout, wiring): `table-four-in-a-row.md` 11.2

Precedence: where this file and `docs/PLATFORM.md` or a kit's own spec disagree on a call name or prop, they win; the
rules, numbers, shapes and copy here still hold. Section 11.4 lists every kit assumption with its fallback.

Originality: this is the traditional pencil-and-paper game under its generic name. Art, copy, creatures and the Scoop
move are ours.

Words used below. **Line**: one edge between two neighbouring dots. **Pool**: one box. Players only ever read "pool"
(the first rules page says that a pool is a box). **Free pool**: an unclaimed pool with exactly one open side, so one
line claims it. **Safe line**: a line that leaves no pool with exactly one open side beside it. **Run**: all pools
claimed in one turn. Sample names: **Sam** (phone A, seat 0) and **Robin** (phone B, seat 1).

---

## 1. Summary and fantasy

The tide has gone out and left a grid of pebbles on the sand. You and your partner take turns drawing one line between
two pebbles. Close the fourth side and the square fills with water: it is your tide pool now, with your paw print in it,
and you must go again. When every line is drawn, whoever has more pools wins.

It works for two because it is a slow squeeze followed by a landslide. For the first half everybody is polite. Then
somebody has to draw the line that opens a run of pools, and the board changes hands in one glorious sweep.

- **First thirty seconds.** Tap between two pebbles, a line draws itself in the sand. The first pool fills with a splash,
  a paw print lands in it, and perhaps a small crab is living there.
- **After a month.** The game has a real secret: the best players do not always take everything. Leaving two pools behind
  can win you the next eight. The Tide at Surge plays that way, the third rules page explains it, and beating each other
  with it is a story worth telling. Twelve pool creatures, four of them rare, keep small surprises coming.

---

## 2. Modes and two-player model

Versus, turn-based, perfect information. The seed decides only which creature lives in which pool, never anything that
matters to the result.

| Mode (`TableMode`) | Seats | v1 | When the partner is away |
|---|---|---|---|
| `partner` | Sam vs Robin, two phones | yes | Async turns. Draw, leave, get one "your turn" later. |
| `solo` | me vs the Tide | yes | Fully offline, three levels. Never posted to the feed. |
| `tabletop` | Sam and Robin on one phone | when core's `TABLE_CAPS.tabletop` turns on; no code here | Not applicable. |
| `team` | Sam and Robin share a side against the Tide | later | Each visit is one of our turns and the Tide's reply. |

### 2.1 Turns and commits

- **One line is one commit.** So is one Scoop (4.5), which draws several lines. Core writes each commit with
  compare-and-set on `table-dots-boxes.matches/{id}` and one turn document. This module writes nothing itself.
- **The seat does not flip while you keep claiming.** After a commit that claimed a pool, `toMove` is still me and the
  board is live again at once. Robin gets no notification until the seat really changes, and then exactly one.
- **No hidden state**: no private or sealed documents, no `viewFor`. The live channel carries only the line being
  considered, as decoration.
- **No clocks.** A half-finished run waits for you. If Sam closes the app in the middle of a run, the lobby and the hub
  still say it is Sam's go.

### 2.2 What each partner sees

| Moment | Mover's phone | The other phone |
|---|---|---|
| Choosing, async | Dashed ghost line and **Play** in the turn bar. | Nothing, no notification. |
| Choosing, both here | A tap draws at once; a 3-second Undo chip. | The line appears within about a second. |
| Claimed a pool, must go again | The pool fills. Caption, once per run: "Yours! Go again." | Live: sees each commit arrive and the turn bar still on Sam. Away: nothing yet. |
| Turn passes | Turn bar: Robin's go. | One "your turn" notification. |
| Opening the match later | — | Catch-up replays Sam's whole run in order, then it is Robin's go. |
| Last line | The remaining pools fill, result card. | The same, after Catch-up if away. |

### 2.3 Offline and awkward cases

- **I go offline in a partner match.** The board stays readable. A move I commit is held by the shell ("You're offline.
  Your move is safe here…") and I cannot draw the next line of my run until it has been accepted. Solo is unaffected.
- **Partner offline.** Nothing changes for me; my moves wait for them.
- **Stale commit** (the same member on two devices). The compare-and-set write is refused, the shell shows the newer
  position, the drawn line vanishes. Nothing is drawn twice.
- **Undo** follows core's ladder and takes back **one commit**: the latest line, or a whole Scoop. If that commit claimed
  pools they empty again. Earlier lines of the same run stay. In solo, Undo goes back to and including my last commit.
- **Not paired yet**: solo works; the shell wraps partner mode in its invite prompt.

### 2.4 How long a match is

Measured over 200 self-play games at Swell level with a throwaway reference engine. People will differ, but the shape holds.

| Preset | Lines | Pools | Average turn changes | Average commits, both seats |
|---|---|---|---|---|
| Small pool, 3×3 | 24 | 9 | 15 | 19 |
| Classic, 5×5 | 60 | 25 | 36 | 43 |
| Big pool, 6×6 (later) | 84 | 36 | 49 | 59 |

Classic played one line at a time by notification can take a couple of weeks, so the preset blurbs say so (6.1) and Small
pool is the friendly choice for playing apart. Sitting together, Classic takes five to ten minutes.

---

## 3. Screens and flows

`TableGameScreen` owns the lobby, new-match sheet, frame, turn bar, Catch-up, move log, rules sheet and result card. This
module supplies one component, `View`, and the data in `def.ts`.

### 3.1 Lobby and new-match sheet (shell)

- **Lobby.** Purpose: resume or start. Empty state: "Smooth sand, no lines yet. Draw the first one?" Loading and error
  states are the shell's.
- **New match.** Mode, preset (Classic or Small pool), optional stake. No Head Start for this game. Our Rules has one
  choice in v1: "Board size", 3×3 or 5×5. Who starts: core's default, loser starts, random for a first match.
- **Practise.** Level (Ripple, Swell, Surge) and preset.
- An unknown or not-yet-shipped `?preset` opens Classic.

### 3.2 Match screen: the `View`

Shown at 360 × 640. The shell gives the View about 436 px of height and 360 px of width; the 16 px gutters are ours.

```
┌────────────────────────────────────────────┐
│ ‹  Dots and Boxes                        ⋯ │  shell header
│ [Classic]                                  │  shell chips
│   ●╌╌●━━●╌╌●╌╌●╌╌●                         │
│   ╎  ┃🐾┃  ╎  ╎  ╎                         │
│   ●╌╌●━━●╌╌●╌╌●╌╌●                         │  grid: 328 × 328 px, 6×6 dots,
│   ╎  ╎  ┃  ╎  ╎  ╎                         │  60.7 px from dot to dot
│   ●╌╌●╌╌●╌╌●╌╌●╌╌●                         │  (board kit's EdgeGrid)
│   …                                        │
│                                            │
│ 41 lines left             [ Scoop 5 pools ]│  scoop row: 8 px gap + 52 px (ours)
│ Yours! Go again.                           │  shell caption strip
│ 🦦 Sam 6                       Robin 4 🦦  │  shell turn bar, from game.scores
│ [ Undo ]                         [  Play ] │
└────────────────────────────────────────────┘
```

**Exact sizes.** `EdgeGrid` uses 100 units from dot to dot and 20 units of padding, so `n` pools across is `100n + 40`
units wide. A line owns the diamond nearest its midpoint; the diamond's side is the spacing divided by √2.

| Pools across | Grid width at 360 px screen | Dot to dot | Touch diamond, side | Confirm behaviour |
|---|---|---|---|---|
| 3 | 328 px | 96.5 px | 68 px | normal |
| 5 | 328 px | 60.7 px | 43 px | normal |
| 6 (later) | 328 px | 51.2 px | 36 px | must always preview |

Wrapper: `position: relative; margin-inline: auto; width: min(calc(100% - 32px), calc(var(--table-view-h, 100dvh) - 60px))`.
The grid is square, so width is height. Pass `reserve={60}` to `EdgeGrid` so both agree. The scoop row is always
reserved, so the grid never jumps when the button appears.

**Elements the View owns**

| Element | Details |
|---|---|
| **Grid** | `<EdgeGrid rows={n} cols={n}>`; `edges`, `boxes`, `last` come from the display state (3.3); `names`; `onEdge`; `label` "Tide pools, 5 by 5". |
| **Overlay** | One absolutely positioned `<svg viewBox="0 0 {100n+40} {100n+40}" aria-hidden>` exactly over the grid, `pointer-events: none`. It draws residents (4.8), the Scoop preview, and the learner's dots. |
| **Scoop row** | 52 px. Left: "41 lines left" in `ink-2`, 14 px. Right: a 44 px tall secondary button, "Scoop 5 pools", present only when `legal` contains the scoop move. |

The View renders no scores, names, turn text, Play or Undo; those are the shell's.

**Interactions**

| Gesture | Result |
|---|---|
| Tap near an open line | `propose({ t: 'line', line })`. Preview policy: ghost line, then **Play**, or tap the same line again. Live, solo: drawn at once with the Undo chip. |
| Tap another open line while one is proposed | The ghost moves there. |
| Tap a drawn line | `why("That line is already drawn.")`. No buzz, no penalty. |
| Tap within 10 units of a pool's centre or 8 of a dot | Nothing: nobody can say which line was meant (kit rule). |
| Tap **Scoop** | `propose({ t: 'scoop' })`, never with `direct` (that commits at once, even apart). A second tap on the button commits, like Play. Preview policy: every line it would draw is shown dashed at 45 % in the overlay, then **Play**. Live, solo: scoops at once. |
| Tap the grid off-turn | Call `propose` anyway; the shell answers "It's Robin's go at the moment." |
| Tap when over or shelved | Nothing: pass no `onEdge`, so the grid is a picture. |

Props while something is considered: my line proposal gives `ghost={proposed.line} ghostSide={me}`. Otherwise, if the
shell passes `ghost` (the partner's idea, live only), use `ghostSide={other}`. A partner's considered Scoop uses the same
dashed overlay. My own proposal always wins the space.

`p.hint` (solo, the shell's "What would the Tide do?"): a line is drawn dashed in the overlay in the theme's `mark` colour
with a small star at its midpoint; a Scoop puts the star on the Scoop button. It is a mark, never my proposal, and goes
when `p.hint` is null.

### 3.3 Display state

- `shown = { edges, boxes, last }` starts from `view`. When `playing` is null and nothing is running, it is rebuilt from
  `view`. An undo simply removes lines and pools; the kit makes them vanish.
- When `playing` is set, `usePlayEvents` applies the events (`applyEvent`, 4.7) and calls `onPlayed` once.
  - `line`: apply once, finish on the grid's `onSettled`, or after 600 ms ÷ speed if that never comes.
  - `scoop`: apply one line at a time, a step apart: `step = clamp(floor(1200 / k), 48, 140)` ms for `k` lines, divided
    by speed; finish 340 ms ÷ speed after the last step. Do not count `onSettled` calls here, because fills overlap.
    The longest Scoop on Classic takes about 1,500 ms at 1×, under the shell's 1,850 ms watchdog for one event.
  - `end`: nothing to draw.
- A line already present in `shown` is skipped, so an optimistic move is never drawn twice.
- Speed `off` or reduced motion: apply everything in one step.

### 3.4 Screen states

| State | What the View shows |
|---|---|
| Fresh match, my go | Dots and faint guides, "60 lines left". |
| Fresh match, their go | The same, not tappable. |
| My run, free pools left | Scoop button when two or more lines are on offer. |
| Catch-up or the Tide's reply | Lines draw and pools fill in the mover's pattern; scoop row empty; input ignored. |
| Over | Full board, all residents visible, no guides, scoop row reads "All drawn." |
| Called off or called early | The board as it stood. Read `session.outcome`, not `view.over`. |
| Loading, missing, error | Shell screens; the View is not mounted. |

### 3.5 Flows

**A. Apart.** Sam starts Small pool and draws two lines over the day. Robin opens the match from the notification, sees
Sam's line draw itself, taps a line (ghost), presses Play. Later Sam's line gives away a run: Robin closes one pool, sees
"Scoop 4 pools", scoops, and must still draw one more line. Then Sam gets one notification. Sam's Catch-up shows the
single, the scoop and the last line as three steps.

**B. Together.** Taps draw at once on both phones, and each partner sees the other's considered line when that partner's
comfort setting is "always confirm". Big scoops land on both phones at the same pace.

**C. Solo.** Practise, level, preset. The Tide thinks for under a second per commit. Its runs use Scoop too, so a run of
nine does not mean nine pauses.

---

## 4. Rules and mechanics

### 4.1 Board and numbering

- `n × n` pools, `(n + 1) × (n + 1)` dots. `n` is 3, 5 or 6. Lines: `2n(n + 1)` = 24, 60, 84.
- Line ids are the board kit's: `h:r:c` is the line above pool `(r, c)`, `r` 0…n, `c` 0…n−1. `v:r:c` is the line left of
  pool `(r, c)`, `r` 0…n−1, `c` 0…n. `(0, 0)` is top left. The board never flips, so both phones look the same.
- Line index: `h:r:c → r·n + c`; `v:r:c → n(n + 1) + r(n + 1) + c`. This is the order of the kit's `allEdges(n, n)`.
  Checks for `n = 5`: `h:0:0` 0, `h:5:4` 29, `v:0:0` 30, `v:4:5` 59.
- Pool index `p = r·n + c`. Sides of `(r, c)`: top `h:r:c`, right `v:r:(c+1)`, bottom `h:(r+1):c`, left `v:r:c`.
- `rules.ts` does its own arithmetic and does not import the board kit. A test compares it with `allEdges` and `boxesOfEdge`.

### 4.2 Types

```ts
import type { Seat, TableEvent } from '@/kits/table-core-kit';

export interface DotsRules { size: 3 | 5 | 6; border: boolean }   // v1 offers 3 and 5, border false
export const CLASSIC: DotsRules = { size: 5, border: false };

export type LineId = string;                                      // 'h:r:c' | 'v:r:c'
export type DotsMove = { t: 'line'; line: LineId } | { t: 'scoop' };

export interface DotsState {
  n: 3 | 5 | 6;
  lines: number[];               // by line index: 0 open, 1 seat 0, 2 seat 1, 3 drawn at setup
  pools: number[];               // by pool index: 0 open, 1 seat 0, 2 seat 1
  life: number[];                // by pool index: resident 0 (none) to 12; decoration only
  turn: Seat; first: Seat;       // turn is unchanged by the commit that ends the match
  drawn: number;                 // lines drawn by players
  made: [number, number];        // lines drawn by each seat
  score: [number, number];       // pools by seat
  run: number;                   // pools claimed so far in the current turn
  bestRun: [number, number];
  doubles: [number, number];     // lines that closed two pools
  gifts: [number, number];       // turns ended while a free pool was still on the board
  last: { seat: Seat; lines: LineId[]; pools: number[] } | null;   // the newest commit
  over: boolean;
}

export type DotsEvent = TableEvent & (
  | { t: 'line';  seat: Seat; line: LineId; pools: number[] }        // 0, 1 or 2 pools closed
  | { t: 'scoop'; seat: Seat; lines: LineId[]; pools: number[][] }   // pools[i] closed by lines[i]
  | { t: 'end';   score: [number, number] });
```

A finished 6×6 state is about 1 KB of JSON. `version` is `1`; every field above exists from day one, so the later presets
do not change the shape.

### 4.3 The engine (`rules.ts`), `TableGame<DotsState, DotsMove, DotsEvent, DotsRules>`

| Member | Behaviour |
|---|---|
| `setup(rules, seed, ctx)` | All lines 0; if `border`, every line that touches only one pool is 3. `turn = first = ctx.firstSeat`. `life` from 4.8. Everything else zero, `last` null. Throws `RangeError` for another size. |
| `toMove(s)` | `s.over ? null : s.turn`. |
| `legalMoves(s, seat)` | `[]` if over or not this seat's turn. Else one `line` move per open line in index order, then `{ t: 'scoop' }` if a Scoop would draw at least two lines. |
| `apply` | 4.4 and 4.5. Never mutates its input. Throws `IllegalMoveError` with a sentence from 6.3. |
| `outcome(s)` | `null` until over. Then `{ kind: 'win', winner, reason: 'pools', margin }`, or `{ kind: 'draw', reason: 'level' }` when equal (possible only on 6×6). |
| `scores(s)` | `s.score`. |
| `forced(s, seat)` | The single line when exactly one line is open and it is this seat's turn, else `null`. |
| `encode` / `decode` | The line id, or `s` for Scoop. `decode` throws on anything else. |
| `explainIllegal`, `describe` | 6.3 and 6.4. |
| `viewFor`, `reveals` | Not implemented. |

### 4.4 Drawing a line

1. Reject if over, wrong seat, unknown id, or already drawn.
2. Note whether any free pool existed (`hadFree`), before drawing.
3. Set the line to `seat + 1`; `drawn += 1`; `made[seat] += 1`.
4. Each adjacent pool (one or two) that now has no open side becomes the mover's: write `pools`, add to `score`. If both
   closed at once, `doubles[seat] += 1`. **One line that closes two pools scores two and still earns one more move.**
5. Set `last`. Emit `line`.
6. If something was claimed: `run += claimed`, `bestRun[seat] = max(bestRun[seat], run)`. If nothing was and `hadFree`:
   `gifts[seat] += 1`.
7. If no line is open: `over = true`, emit `end`. Every pool is claimed by then.
8. Otherwise, if nothing was claimed: `turn` passes and `run = 0`. If something was claimed the turn stays:
   **the extra move is compulsory.** There is no pass.

Taking a free pool is never compulsory. Any open line is legal at any time.

### 4.5 Scoop

Scoop is a shortcut, not a new power: it does in one commit what you could do line by line. It exists because a run of
nine would otherwise be nine taps, nine writes and nine Catch-up steps.

1. Work on a copy. List the open lines that would close at least one pool now, in index order.
2. If the list is empty, stop. Otherwise pick the first line that closes a pool sharing a side with a pool claimed in the
   previous step; if there is none (and on the first step), pick the first in the list.
3. Draw it exactly as in 4.4 steps 3 and 4, add it to the plan, go to 1.

The plan needs at least two lines, else the move is illegal. The order only affects the animation: every order claims the
same pools. Emit one `scoop` event (plus `end` if the board is full). `run`, `bestRun`, `made`, `drawn` and `doubles`
count as if drawn one by one. A Scoop always claims, so the turn stays with the mover, who must then draw another line
unless the board is full.

The button counts pools, not lines: "Scoop 5 pools". It says nothing about whether scooping is wise; often, against a
good player, it is not.

### 4.6 The strategy underneath (for the rules page, the bot and testers)

- Once every open line gives something away, unclaimed pools form **chains** (a corridor with two ends) and **loops**.
- Whoever must open a chain hands it over, and the receiver, after eating it all, must open the next one.
- So the receiver may take all but two pools and draw the far line instead. The other player gets two pools with one line,
  and must then open the next chain. For a loop the price is four pools. This is "leaving two", counted in `gifts`.

### 4.7 `applyEvent`

`applyEvent(shown, e)` returns new `edges` (`Record<LineId, Seat | 'neutral'>`), `boxes` and `last`. `line` adds one line
and its pools; `scoop` adds all, and `scoopStep(shown, e, i)` adds only line `i`. Invariant, unit tested: folding the
events of any legal move over the display state of `s` equals the display state of `apply(s, m).state`.

### 4.8 Residents

At setup: `const [d] = nextInts(seed, n * n, 200)`; pool `p` gets `resident(d[p])`:
`r < 116 → 0`; `116 ≤ r < 196 → 1 + floor((r − 116) / 10)`; `r ≥ 196 → 9 + (r − 196)`.
So 58 % of pools are empty, each of eight common creatures appears in 5 %, each of four rare ones in 0.5 %.

A resident is drawn only once its pool is claimed. It is worth nothing, belongs to nobody and never appears in the score.
Checks for seed `{ seed: 'otter', n: 0 }`: 3×3 gives `[0,5,0,0,5,3,0,1,3]`; 5×5 gives
`[0,5,0,0,5,3,0,1,3,0,5,0,0,0,0,0,0,6,7,5,8,9,0,0,6]`.

### 4.9 The Tide (`bot.ts`)

`ruleBased(pick)` returning a **scored list**, 100 points per pool, so slips and noise come from the kit's humanizer.
Levels are the kit's defaults: `levels: DEFAULT_LEVELS` (exported by the bot kit).

| Situation | Ripple | Swell | Surge |
|---|---|---|---|
| Line that closes `c` pools | `100c + 60` | `100c + 50` | see below |
| Safe line | `0` | `0` | see below |
| Unsafe line | `−40` | `−100 ×` pools the other side could then take in a row | see below |
| Scoop of `k` pools | `100k + 60` | `100k + 60` | see below |

**Surge**, first matching row:

1. **At most 12 open lines**: exact. Search all sets of drawn lines with a memo keyed by a bit mask; value = pools for the
   mover minus pools for the other from here on; a claiming line keeps the sign, others flip it. Score = `100 × value`.
2. **No free pool, more than 24 safe lines**: safe lines `0`, others `−300`.
3. **Free pools and safe lines both exist**: claiming lines `100c + 50`, others `−300`. Taking everything is right here.
4. **Otherwise** consider the safe lines if there are any, else all lines. For each: draw it on a copy and estimate
   `worth` for whoever moves next; score `100(c + worth)` if it claims, `−100 × worth` if not, rounded.

`worth(position)` = with free pools, take all `c` and compare `c + rest` with `c − 2k − rest`, where `k` is the number left
behind to keep control: 2 when some free run is open at one end and at least 2 long; else 4 when a loop is free and at
least 4 long; if neither exists only the first value counts. `rest` = the value for the player to move when nothing is free:

- no safe lines left: `endValue(chains, loops)` of the pools with exactly two open sides, grouped by connection; a group
  with as many links as pools is a loop, any other is a chain;
- otherwise: the mean of 16 random fill-ins, each playing random safe lines until none is left, flipping the sign each time.

`endValue` is 0 with nothing left. Otherwise it is the best, over which group of length `L` to open, of
`−max(L + r, L − 2k − r)`, where `r` is `endValue` of the other groups, `k` is 2 for chains of 3 or more and 4 for loops,
and chains under 3 have only the first option. Memoise by the sorted lengths. Checks: `[3] → −3`; `[3,3] → −2`;
`[3,3,3] → −1`; `[1,1] → 0`; `[1,3] → 2`; `[2,5] → 3`; `[3,4,6] → −5`; loop `[4] → −4`; chain 4 with loop 4 `→ 0`.

Scoop at Surge: scoop on a copy; `k` pools claimed. If the board is then full, or 12 or fewer lines remain, use the exact
value `v`; else if safe lines remain score `100k + 60`; else use `v = rest`. Score `100(k + v) + 1`, so Scoop wins a tie.

Measured with the reference engine and a copy of the kit's humanizer formula (an estimate until the real kit runs it):
Swell beat Ripple in 194 of 200 Classic games and 179 of 200 on 3×3; Surge beat Swell in 178 of 200 and 172 of 200. The
slowest Surge decision took 66 ms on a development machine; phones will be several times slower, and the time box is 900 ms.

Disclosures: Ripple "Ripple grabs whatever is free and does not look ahead."; Swell "Swell never leaves pools behind on
purpose."; Surge "Surge counts chains, and it will leave you two pools to win the next eight."

---

## 5. Data model

All storage belongs to core. This module defines only the shapes inside it.

| Document | Visibility | Written by | Contents from this module |
|---|---|---|---|
| `table-dots-boxes.matches/{id}` | shared, compare-and-set | core `play()` | `DotsState` in plain form |
| `table-dots-boxes.turns/{matchId}.{nnnn}` | shared | core, one per commit | encoded move (`h:2:3` or `s`) and its events |
| `table-dots-boxes.solo/{memberId}.main` | private | core solo store | the practice game in progress |
| `table-core-kit.*` (index, results, rules, comfort) | core's | core | rules `{ size, border }`, preset id |
| channel `table-core-kit.live.{matchId}` | ephemeral | shell | the move being considered |

Edge cases:

- Two commits racing from the same seat: one wins, the other is refused as stale and redrawn (2.3).
- Undo restores core's snapshot from before the last commit, so `run`, `bestRun`, `gifts` and pools all go back together.
- A saved state with an unknown size or a wrong array length is treated as broken by the shell's error screen; the engine
  does not try to repair it.
- Nothing personal is stored. Residents come from the match seed, so both phones show the same creatures.

---

## 6. Content needed

Tone: warm, dry, short. All strings live in `content.ts`.

### 6.1 Presets and rule specs

| Id | Kind | Title | Blurb | Rules | v1 |
|---|---|---|---|---|---|
| `classic` | classic | Classic | "25 pools. Best side by side, or over a lazy week or two." | size 5 | yes |
| `quick` | quick | Small pool | "9 pools, about 15 turns. Good for playing apart." | size 3 | yes |
| `border` | twist | Border drawn | "The edge is already drawn, so trouble starts early." | size 5, border | later |
| `big` | twist | Big pool | "36 pools. The only size that can end level." | size 6 | later |

`ruleSpecs` v1: `{ key: 'size', kind: 'choice', label: 'Board size', help: 'How many pools across.', default: 5,
options: [{ value: 3, label: '3 by 3' }, { value: 5, label: '5 by 5' }] }`. The later presets add the option `6` and the
toggle `border` ("Border drawn"). The spec is needed because core's `normalizeRules` drops keys that have none.

### 6.2 Rules pages (4)

| Title | Body | Demo |
|---|---|---|
| Draw a line | "Take turns joining two dots that sit side by side, across or down. Any open line will do.\n\nThe squares between the dots are **tide pools**." | 2 lines appear on a 3×3 |
| Close it, claim it | "Draw the fourth side of a pool and it is **yours**. It does not matter who drew the other three.\n\n• You **must** go again.\n• One line can close two pools at once: that is two for you, and still one more go." | one line closes two pools |
| The clever bit | "Late on, every line gives something away. Take a whole run and you must open the next one.\n\nSo sometimes the best move is to **leave two pools** behind, and let your partner open the big run instead." | a run of 4, two taken, far line drawn |
| Scoop and finish | "**Scoop** takes every pool on offer in one go. Handy, not always wise.\n\nWhen the last line is drawn, whoever has **more pools** wins." | a scoop of 3 |

Demos are an `EdgeGrid`
without `onEdge`, 180 px wide, stepping through a fixed move list every 1.2 s; under reduced motion, the final frame.

### 6.3 Friendly lines

| When | Line |
|---|---|
| Line already drawn | "That line is already drawn." |
| Unknown line | "There's no line there to draw." |
| Not this seat's turn | "Hold on, it's not your go yet." |
| Match over | "Every line's been drawn. This one's done." |
| Scoop with fewer than two lines | "Nothing to scoop just now." |

`def.coach(view, me)`, pure, the first that applies: a claim just kept my turn (`run > 0`) and Scoop is legal, "Scoop takes
them all in one go."; `run > 0`, "Yours! Go again."; no pool is free and no safe line is left, "Every line gives something
away now. Pick the shortest run."; otherwise "A pool with two sides drawn is a trap. Try not to add the third." The shell
decides when to ask and only while hints are on.

Besides that, the View calls `p.say("Yours! Go again.")` for everyone, hints or not, the first time in a match on this
phone that a claim keeps my turn (component state), because the compulsory move surprises people.

### 6.4 `describe` (move log and screen readers)

1. "Sam drew above row 2, pool 3."
2. "Sam closed a pool and goes again."
3. "Robin closed two pools with one line."
4. "Robin scooped 6 pools."
5. "All drawn: Sam 13, Robin 12."
6. "All drawn: 18 each. Level." (6×6 only)

A `line` that ends the match drops "and goes again". Position words match the kit's `edgeName`: `h:r:c` is "above row
r+1, pool c+1" (the bottom edge is "below row n, pool c+1"), `v:r:c` is "left of row r+1, pool c+1" (the right edge is
"right of row r+1, pool n").

### 6.5 Residents (12)

Each is an original line drawing of at most five SVG elements in a 36-unit box, centred at `(20 + 100c + 72, 20 + 100r + 72)`,
clear of the kit's paw stamp, stroked so that it reads on both piece tones.

| Id | Creature | Id | Creature | Id | Rare |
|---|---|---|---|---|---|
| 1 | Shore crab, one claw up | 5 | Limpet, unmoved | 9 | Tiny octopus in a teacup |
| 2 | Periwinkle | 6 | Shrimp, mostly eyebrows | 10 | Message in a bottle |
| 3 | Sea star | 7 | Anemone | 11 | Seahorse with a scarf |
| 4 | Hermit crab, new house | 8 | Small flat fish | 12 | A pearl, winking |

When a rare one appears in a pool either of you claims, the move log gains nothing, but `p.say` shows once: "Oh! A tiny
octopus in a teacup." with the matching name.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

Everything goes through core's result pipeline. The module calls no reward, notification, feed or stats service.

- **Rewards** (weight 1): the standard partner grant, the same for win, loss or draw; solo's small daily-capped grant. Each
  partner needs `minCommitsEach` 8 commits. A Scoop is one commit, so check the floor: in 1,600 simulated full games over
  all four boards the lowest count for either seat was 8, so finished games should always qualify, though this is not a proof.
- **Notifications**: core's "your turn", once per change of seat, never per line, with the pools in the body: "Sam made a
  move · 6 – 4". No reminders, no nudges about waiting.
- **Feed**: core's one line per finished partner match, plus the best feed-worthy feat. Solo posts nothing.
- **Stats**: core's played, won, drawn and head-to-head.

No `scoreLines`: the result card already shows the pools large, and it adds a totals row under any lines, which would be
wrong for lines drawn or runs. `made`, `bestRun` and `doubles` stay in the state for feats and tests.

**Feats** (`featsOf(final)`, pure, in `rules.ts`):

| Id | Condition | Line | Feed |
|---|---|---|---|
| `long-run` | a seat's `bestRun` ≥ 6 on 3×3, ≥ 12 on 5×5, ≥ 14 on 6×6; higher one only, the winner if equal | "Sam claimed 13 pools in one go." | yes |
| `by-one` | win with margin 1 | "Won by a single pool." | yes |
| `left-two` | winner has `gifts` ≥ 1 | "Left pools on the table and still won." | no |

The architect's brief asked for "a run of six or more". In simulated 5×5 games between two Swell bots that happened 99 %
of the time, so it would be noise; 12 or more happened in 37 %, and 6 or more on 3×3 in 41 %. A win by one came up in about
10 % of 5×5 games. Order when several apply: `by-one`, `long-run`, `left-two`.

---

## 8. Juice and delight

| Moment | What happens |
|---|---|
| Line | Draws from the end nearest the last line in 180 ms, soft `slide` (kit). |
| Pool claimed | Water fills from the centre in 240 ms with a `splash` (kit), the paw stamp lands, then a resident pops up: scale 0 → 1.1 → 1 in 220 ms. |
| Two at once | Both fill together; a small ring crosses both, 300 ms. |
| Scoop | Lines and pools roll along the corridor one after another; after 6 or more pools, one `sfx.play('combo')` at the end. |
| Partner's move | Same animation in their pattern. The kit's `EdgeGrid` draws no moving paw; the stamp is their signature. |
| Rare resident | The caption line of 6.5 and `haptics.light()`. No reward: it is just nice. |
| End | The shell's confetti for the winner. The board stays visible so you can look at your pools together. |

Restraint: at rest nothing moves. No sound for losing a run, no red flashes, no "bad move" marks.

**After a month**: leaving two on purpose, closer games, Surge, the later presets, and the odd octopus.

Reduced motion: lines and pools fade in 150 ms, a Scoop appears whole, residents appear without a pop, demos are still.
Speed `off` applies the final picture at once.

---

## 9. Accessibility and settings

- **Not by colour alone.** Seats differ by tone and by ring or dot pattern in every piece style, on lines and pools alike.
  Scores and the Scoop count are numerals.
- **Touch.** 43 px diamonds at 360 px on Classic, 68 px on Small pool; the Scoop button is 44 px tall and at least 120 px
  wide. No drag or long press anywhere.
- **Keyboard and screen reader.** The kit makes every line a labelled button with arrow keys ("above row 2, pool 3: open").
  Pass the wording through `names`; if the kit says "box" instead of "pool", keep the kit's word. The Scoop button's label is
  "Scoop 5 pools". The overlay is `aria-hidden`; a claimed resident is not announced except for the rare caption.
- **Announcements** come from the shell's move log. The View has no live region.
- **Text at 200 %**: the scoop row wraps to two lines and the button keeps its size; the grid does not change.
- **Settings**: none of our own. `def.comfort = { looks: BOARD_LOOKS }` offers the shared board and piece styles; confirm,
  speed, hints and left-handed come from comfort. With left-handed on, the Scoop button moves to the left side.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs table-dots-boxes` is clean and every test in 11.3 passes, including the fuzz runs.
2. A line that closes one pool scores 1 and keeps the turn. A line that closes two scores 2, adds one to `doubles`, and
   keeps the turn for exactly one more line.
3. After a claim there is no way to pass; the match waits for the same seat, also after closing and reopening the app.
4. The last line ends the match, `score[0] + score[1] = n²`, and the seat with more pools wins. 3×3 and 5×5 never draw.
5. At 360 px, tapping the midpoint of each of the 60 Classic lines selects that line; the smallest diamond side is at least
   42 px; there is no horizontal scroll and the grid does not move when the Scoop button appears.
6. Async default: a tap shows a dashed line and commits nothing until **Play** or a second tap on the same line.
7. Tapping a drawn line shows "That line is already drawn." and changes nothing.
8. Scoop appears only when it would draw two or more lines, its number equals the pools it then claims, and the resulting
   state equals drawing the same lines one by one.
9. Undo right after a Scoop returns every pool it took; undo after a single claiming line returns only that line's pools.
10. **Two-phone scenario.** Sam starts Small pool with Robin's app closed. They play the lines of G2 (11.3) by turns. Robin
    receives one notification per change of seat and none during Sam's runs. When one seat claims a run, the other phone's
    Catch-up replays every commit of that run in order and ends on the same board. Both phones then show the same result card,
    4 – 5 to Robin, the feat "Won by a single pool.", equal Shells once each, and one result in the head-to-head.
11. With both partners in the match, a tap draws at once with an Undo chip, and the other phone shows it within about a second.
12. In the middle of a run Sam goes offline: the held move is kept, no second line can be drawn, and on return the run goes on.
13. Solo works in airplane mode at all three levels on both presets. The Tide never plays an illegal move, and at
    Surge it plays `h:0:1` in position G4. Without slips or noise, Ripple and Swell always take a free pool.
14. Residents are the same on both phones, appear only in claimed pools, and never change the score.
15. With reduced motion on, nothing slides or pops; a Scoop appears in one step.
16. In greyscale screenshots in both app themes, Sam's lines and pools can be told from Robin's.
17. The whole game can be played by keyboard; each committed move is announced once.
18. The module writes no documents, sends no network request of its own, and imports only `@/core/*`, the four kits and its
    own files.
19. `README.md` lists what is built, deviations from this spec, and the later list.

---

## 11. Build notes

### 11.1 Files

About 600 lines plus tests, one session, assuming the four kits exist.

| File | Contents | Lines |
|---|---|---|
| `feature.ts` | manifest, below | 20 |
| `App.tsx` | `export default () => <TableGameScreen def={def} />` | 6 |
| `def.ts` | wiring; the only file with `new Worker` | 45 |
| `rules.ts` | engine, topology, scoop plan, `applyEvent`, `resident`, `featsOf`; no React, no board kit | 210 |
| `View.tsx` | sizing, display state, overlay, scoop row, rules demos | 170 |
| `Residents.tsx` | the 12 drawings | 80 |
| `bot.ts`, `bot.worker.ts` | 4.9; `serveBot(botSpec)` | 130 |
| `content.ts` | all strings, presets, pages | 90 |
| `rules.test.ts`, `bot.test.ts`, `e2e.play.mjs`, `README.md` | 11.3 | 300 |

```ts
export default defineFeature({
  id: 'table-dots-boxes', title: 'Dots and Boxes', icon: '🐚',
  tagline: 'Draw a line, close a tide pool, go again.',
  load: () => import('./App'), keywords: ['dots', 'boxes', 'lines', 'pencil', 'pools'],
  order: 40, shelf: 'board', models: ['versus', 'async-turns', 'realtime'], minutes: [5, 10],
  soloPlay: 'stand-in', offlineSolo: true, needsPartner: false,
});
```

`def.layout = { cellPx: 42, minViewPx: 388, ownSounds: true }`; `cellPx` is `edgeHitPx(5)`. `def.bot` also has
`card: (l) => levelCard(botSpec, l), lines: TIDE_LINES`. `def.coach` as in 6.3. No `headStarts`, no `luck`,
no `scoreLines`.

Build order: `rules.ts` with tests → `content.ts` → `View` with lines only → scoop row and overlay → `bot.ts` → residents →
two-phone script. If time runs short, cut the residents' drawings first (keep `life` in the state) and then the demos.

### 11.2 Order of work in `View`

`usePlayEvents(playing, onPlayed, run)` where `run` returns a promise. Keep timers in a ref and clear them on unmount. If
`playing` changes to null while a Scoop is running (the shell skipped), stop the timers and rebuild `shown` from `view`.

### 11.3 Tests

Shorthand in this table only: `h01` means `h:0:1`, `v10` means `v:1:0`, `s` means Scoop. Seat 0 starts. Border off unless
stated. State values were computed with a throwaway reference implementation of section 4; event shapes were not.

| # | Size | Moves | Expected |
|---|---|---|---|
| G1 two at once | 3 | `h00 h01 h10 h11 v00 v02 v01` | score 2–0, turn 0, made 4/3, run 2, doubles 1/0, gifts 0/1, last pools `[0,1]` |
| G2 by one | 3 | `h21 h12 h02 h32 h01 v01 h22 v21 h30 h10 h20 v10 s v00 h00 v22 s v12 v13 h11 s` | over, 4–5, made 12/12, bestRun 2/4, gifts 0/1, pools `222122111` (1 = seat 0); feat `by-one` |
| G3 extra move | 3 | `h00 v00 h10 v01` | score 0–1, turn still 1, run 1 |
| G4 leave two | 3 | `v11 v01 v22 h10 h31 v13 h11 h32 v20 h12 h00 v00 h02 h30 v03` | score 0–1, turn 0, 9 lines open; exact values: `h01` +4, Scoop and `v02` −4, all others −8 |
| G5 scoop a chain | 3 | `h00 h01 h02 h10 h11 h12 v00` then `s` | before: turn 1, plan `v01 v02 v03`. After: 0–3, turn 1, made 4/6, run 3 |
| G6 leave, then take two | 3 | G5's first seven, then `v01 v03 v02` | after `v03`: 0–1, turn 0, gifts 0/1. After `v02`: 2–1, turn 0, doubles 1/0 |
| G7 loop | 3 | `h00 h01 v00 v10 h20 h21 v02 v12 v01` then `s` | plan `h10 h11 v11`; 0–4, turn 1, doubles 0/1 |
| G8 clean sweep | 3 | `v11 h31 v21 h32 h00 v12 v13 v00 v23 v02 v10 v20 h02 h01 v01 s` | over, 0–9, made 8/16, bestRun 0/9; feat `long-run` |
| G9 border | 3, border | `h10 v01 h11` | 12 open lines at setup; score 0–1, turn 0, made 1/2 |
| G10 long Classic | 5 | `v00 v11 v24 h00 h30 v41 v35 h21 h03 v02 h10 v01 v43 v30 v21 h43 v40 h22 h41 h31 v22 h34 h44 v34 v05 h52 v03 h04 v14 h54 h23 v15 v10 s h02 h12 h53 s h51 h42 v42 h50 h40 v32 v31 v33 v23 h32 h33 v12 s` | over, 12–13, made 28/32, bestRun 4/8, doubles 4/0, gifts 0/3, pools `2222212222121121111221111` |

Further unit tests:

- Topology: 24, 60 and 84 lines; ids and pools agree with the kit's `allEdges` and `boxesOfEdge`; the checks in 4.1.
- Setup: 5×5 border has 40 open and 20 neutral lines; the residents of 4.8; another size throws.
- Every row of 6.3 is thrown or explained; `legalMoves` is empty off-turn and when over; `forced` only for one open line.
- `apply` on a deep-frozen state works. `encode` and `decode` round-trip for every legal move; `decode('x')` throws.
- Scoop equals its plan drawn singly, in all fields except `last`, over 200 random positions.
- `applyEvent` invariant of 4.7 over 200 random positions; `describe` for every event, including singular and plural.
- `featsOf`: G2, G8, the thresholds for each size, and no `left-two` for a loser.
- **Fuzz**: `fuzzSelfPlay` 500 games each for 3×3 and 5×5 (`maxCommits` 24 and 60), 200 each for border and 6×6 (40 and 84).
  Invariant after every move: claimed pools equal the score sum; a pool is claimed exactly when it has no open side;
  `made` sums to `drawn`; `run` is 0 right after the turn passes.
- Bot: legal over 200 random positions per level; G4 at Surge without noise picks `h:0:1`; the `endValue` checks of 4.9;
  Surge beats Swell in at least 65 % of 60 seeded Small pool games.

`e2e.play.mjs`: A starts Small pool; both play G2 in turn order by clicking `[data-tb-edge="h:2:1"]` and so on, and the Scoop
button for `s`; whichever phone core seats first plays seat 0's moves. Compare the pools on both pages after each change of
seat; screenshots `new-match`, `ghost`, `scoop-preview`, `mid-game`, `result`; then one solo exchange at Ripple.

### 11.4 Kit assumptions and fallbacks

| # | Assumption | If it does not hold |
|---|---|---|
| A1 | `EdgeGrid` as in `table-board-kit.md` 3.7 and 4.9: `ghostSide`, `reserve`, `names`, `onSettled`, `'neutral'`. | Follow the kit's README. Without `onSettled` use the 600 ms timer; without `reserve` constrain the wrapper only. |
| A2 | The grid fills its wrapper edge to edge, so the overlay lines up. | Measure two line buttons once on mount and inset the overlay. |
| A3 | Changing `edges` and `boxes` while an earlier change is still drawing starts the new one at once. | Lengthen `step` to 140 ms and split nothing; if fills still queue, apply the Scoop in one change. |
| A4 | A Scoop proposed without `direct` is held under the preview policy (true in the shell's code). | Nothing to do. |
| A5 | `say` shows a neutral caption without a tap sound (true). | Nothing to do. |
| A6 | The caption strip, watchdog and Catch-up limit (last 8 commits or 24 events) as in the shell spec. | A longer unseen run starts part-way in; the View must accept any `view` as its starting picture. |

Do not add files to a kit's folder. File requests under `docs/requests/`.

### 11.5 Risks

- **Mis-taps** on neighbouring lines are the main risk. Async preview, the Undo chip and dead zones cover it; test with a thumb.
- **Overlap of Scoop fills** with the kit's own timing (A3). Check a run of nine on a real phone.
- **"Why is it still my go?"** The caption after the first claim answers it. Watch a newcomer play once.
- **Surge's exact search** visits up to 4,096 sets; if it exceeds 200 ms on a mid-range phone, lower 12 to 10.

### 11.6 v1 and later

**v1:** Classic and Small pool; partner mode, async and live; solo at three levels, offline, with the shell's hint; compulsory extra move and double
closure; Scoop; residents; four rules pages; three feats; all tests above; the two-phone script. The engine and its tests
cover `border` and size 6, but no preset or rule offers them.

**Later, in this order:**

1. **Border drawn**: add the preset and toggle. The engine and `EdgeGrid` already support it.
2. **Big pool**: needs a per-match `cellPx` of 35 so that every line previews at 360 px (`def.layout` is one value for the whole
   game today), and draw copy on the result card.
3. **Us vs the Tide** once core's team mode is on.
4. **Chain-count coach** for learners: "Two long runs on the board. You want an even number left when it's your turn to open."
   Check the wording against the engine before shipping it.
5. **A pool notebook** of residents you have both met, and a finished-match replay.

Never: clocks, passing instead of the extra move, points for residents, or any hint about the best move in a partner match.

---

## Changes (after the kits were built)

1. Scoop is proposed **without** `direct`, so apart it previews first.
2. Coach lines moved to `def.coach`; "Yours! Go again." and rare residents use `p.say`, not `why`.
3. `scoreLines` removed; `layout.ownSounds`, `bot.card`, `bot.lines` added; `levels: DEFAULT_LEVELS`.
4. `p.hint` is drawn in v1.
