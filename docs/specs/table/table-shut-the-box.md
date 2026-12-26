# Shut the Box (`table-shut-the-box`)

Domain: table (part B, dice family). Size: S. Priority: 2. Depends on `table-core-kit`, `table-shell-kit`,
`table-bot-kit`, `table-dice-kit`. Copy the file layout of `table-four-in-a-row`; this document only spells out
what is different here.

Names in examples: Sam is seat 0, Robin is seat 1. "Left over" always means the sum of a seat's open tiles.
Every number marked **(checked)** came from a throwaway reference implementation of section 4 that uses core's
seed algorithm. Use them as test vectors.

---

## 1. Summary and fantasy

A sea-worn wooden box sits between you, with nine chunky slats standing up in it, numbered 1 to 9. Roll two
dice, flip down any slats that add up to the roll, roll again. When nothing fits, your turn is over and whatever
is still standing counts against you. Flip all nine and you have shut the box.

It is the game from the back of an old seaside games room: noisy, quick to learn, and mostly luck with just
enough choosing to make you feel clever. A turn takes about a minute.

**The first 30 seconds.** Box open, two dice, one big Roll button. The dice tumble, "9" appears, and the 9 slat
practically asks to be flipped. Clack. The player has learned the game without reading anything.

**After a month.** Three things keep it going:

- The perfect zero stays rare. With flawless choices a box is shut in 9.8 % of turns at the very best
  **(checked)**, so a couple sees one in most matches but never takes it for granted.
- Your partner's number is a target. "Sam left 4" turns an ordinary turn into a chase.
- Personal records in practice ("Tidiest three"), house rules, and later the shared Duet box and two twists.

**Tone.** Wooden, brisk, good-humoured. Bad luck gets sympathy, never mockery. Describe it as a seaside or
fairground games-room game. No drinking, betting or bar framing anywhere in the copy, art or keywords.

---

## 2. Modes and two-player model

### 2.1 Modes

| Mode | v1 | What it is |
|---|---|---|
| **Duel** (partner) | yes | Best of five rounds (Classic) or three (Quick). Each round both partners take one full turn on their own box. Lower left over wins the round. |
| **Solo** (practice) | yes | The same duel against the Tide at Ripple, Swell or Surge. Works offline. Keeps two personal records. |
| **One phone** | when core's `TABLE_CAPS.tabletop` turns on | The same engine; the phone passes between turns. No game code beyond 3.7. |
| **Duet** (partner, co-op) | later | One shared box. Section 4.12. |

There is no Head Start option: it is a luck game and neither seat has an advantage (2.4).

### 2.2 Who can act, and when

Each round is a **simultaneous phase**. Both seats may play their turn at any time, in any order, even at the
same moment.

- At the start of a round `toMove` is `'both'`.
- When one seat's turn has ended, `toMove` is the other seat.
- When both have ended, the round is scored inside the same commit and the next round opens at once
  (`toMove` is `'both'` again), or the match ends (`toMove` is `null`).

Each seat rolls from its own forked dice stream, so the order of commits never changes anyone's dice.

**The rhythm this creates when you are apart.** You open the app, finish the round your partner started, see who
won it, and carry straight on into the next round. Then it is their go. One visit is two turns, about two
minutes. Leads alternate by themselves and nobody waits for permission.

| Situation | Sam sees | Robin sees |
|---|---|---|
| New match, both away | "Your go." | "Your go." and one notification |
| Sam finished round 1 with 12 | "You left 12. Robin's go." | target flag "Sam left 12" on the rival strip |
| Robin finishes round 1 with 7 | on return: Catch-up, plaque "Round 1 to Robin, 7 to 12", round 2 open | the plaque at once, round 2 open, Roll button ready |
| Both here, both rolling | own box is live; Robin's mini box flips in the rival strip | the mirror image |
| Match over | shell result card | shell result card |

### 2.3 Sync, conflicts, offline

- One compare-and-set match document through core. This module never writes a document itself.
- Two commits in the same instant: one is rejected as stale and core retries it automatically, because the old
  `toMove` was `'both'`. Both moves are always still legal, since seats never touch each other's box.
- Both seats finish the round in the same instant: the retry applies the second finish on top of the first, and
  that commit scores the round. Exactly one `round` event exists per round.
- **Partner offline or away:** nothing blocks. I finish my part and, if they finished theirs, start the next
  round. I can be at most one turn ahead.
- **I am offline in a partner match:** rolling is refused by core (`'offline'`). The Roll button shows
  `DICE_COPY.offline`. Lifted tiles stay lifted. Practice is fully playable offline.
- **App closed mid-turn:** a committed roll is still on the table when I come back, with the same dice.
  Closing the app never earns a new roll.
- **Live extras:** none beyond what the shell does (presence, reactions). The partner's *lifted* tiles are not
  sent in v1.
- **Nothing is hidden.** No private documents in partner play, no `viewFor`.

### 2.4 Fairness, stated plainly

- Knowing the target barely helps. A player who chases a known number perfectly takes 50.2 % of rounds against
  a perfect player who went first **(checked)**. So going first or second does not matter.
- Dice come from the shared seed. Fair Shake and the shell's luck panel cover the "your dice love you" argument.
- `firstSeat` does not affect dice or scoring. It is stored only so that one-phone play knows who goes first.

---

## 3. Screens and flows

The lobby, new-match sheet, turn bar, confirm bar, rules sheet, Catch-up controls, result card and rematch are
the shell's. This module supplies the View (about 328 × 328 px at 360 px width) and data.

### 3.1 The View, layout at 360 px

```
┌──────────────────────────────────────────┐
│ Robin  ▪▪▫▫▪▪▫▪▪  31 open      ●○◐ · ·    │  rival strip, 48 px
├──────────────────────────────────────────┤
│ ┌─────┐┌─────┐┌─────┐┌─────┐┌─────┐       │
│ │  1  ││  2  ││  3  ││▁▁▁▁▁││  5  │       │  row 1: tiles 1–5, 56 × 62
│ └─────┘└─────┘└─────┘└─────┘└─────┘       │
│ ┌───────┐┌───────┐┌───────┐┌───────┐     │
│ │   6   ││   7   ││▁▁▁▁▁▁▁││   9   │     │  row 2: tiles 6–9, 72 × 62
│ └───────┘└───────┘└───────┘└───────┘     │
├──────────────────────────────────────────┤
│           2 + 7 = 9  ·  that fits         │  sum line, 24 px
│  [⚃][⚄]  9        ( Roll one )( Roll two )│  tray, 88 px
└──────────────────────────────────────────┘
        shell confirm bar:  Undo   [ Shut ]
```

The drawing shows everything at once. In play the roll buttons appear only between rolls, and the sum line and Shut
matter only while a roll is waiting (3.5).

Heights: 48 + 8 + 148 (8 padding, 62, 8, 62, 8) + 6 + 24 + 6 + 88 = **328 px**, the shell's minimum. On taller
screens only the box and the tray grow (tiles up to 84 px high); the strip and sum line stay fixed.

Two rows are required: nine tiles in one row would be under 36 px wide. The heavy numbers get the wide slats,
which also makes them the easiest to hit.

### 3.2 Rival strip

- **Purpose:** the other player's round at a glance, and the target.
- **Elements:** name; nine mini slats (10 × 20 px, open = raised and filled, shut = flat outline); state text;
  round track on the right.
- **State text:** not started: "hasn't rolled yet". Mid-turn: "27 open". Finished: a small flag "left 12"
  (0 reads "shut the box"). When I have already finished lower than the target: my own sum line says
  "12 to beat. You're under it."
- **Round track:** one 12 px marker per round of the match. A round I won is filled in my colour, one they won
  is filled in theirs, a shared round is split diagonally in both, the current round is a ring, and future
  rounds are dots. Each has a text equivalent (section 9).
- **Tap** opens a small popover listing finished rounds: "Round 1 · Sam 12 · Robin 7". Tap again to close.
- **Solo:** a second line under the state text reads "Tidiest three: 14" when a record exists.

### 3.3 The box (my nine tiles)

| Tile state | Look | Tap |
|---|---|---|
| Open, before the roll | upright slat, numeral 28 px | wobble; why line "Roll first, then flip." |
| Open, usable now | upright; learner hint adds a small dot | lifts 6 px, joins the selection |
| Open, not usable with the current selection | upright, 55 % opacity | wobble and a why line (4.7) |
| Selected | lifted 6 px, primary ring, tick badge | drops back, leaves the selection |
| Shut | flat in the tray, wood grain, small faint numeral | nothing; not a button |

- "Usable" is `canExtend(open, total, selection, tile)` (4.6), so a selection can always be completed. The
  player can never tap into a dead end.
- When the selection equals the total, the View calls `propose({ t: 'shut', tiles })`. The shell enables
  **Shut**. When the selection stops matching, call `cancel()`.
- **Only one way:** if exactly one set fits, its tiles lift by themselves 150 ms after the dice settle and Shut
  is ready. The player still presses Shut. Do this once per roll: if they undo or tap the tiles down, it stays
  down.
- Undo in the confirm bar clears the selection. `proposed` going to `null` while the selection still matches
  means the shell cleared it, so drop the tiles.

### 3.4 Sum line

One line, always present, so nothing jumps.

| Moment | Text |
|---|---|
| Before my first roll of a round | "Round 2. All nine standing." |
| Before a roll, with a target | "31 open. Sam left 12." |
| Before a roll, no target | "31 open." |
| Rolled, nothing selected | "9 to find." |
| Partial selection | "2, and 7 to find." |
| Complete selection | "2 + 7 = 9. That fits." |
| My turn ended | "You left 7." or "You shut the box." |

The learner line "One die is the safer roll here." (one die offered, `oneDie: 'six'` only; 4.10) goes through
`def.coach(view, me)`, and the shell decides when to show it. It is not part of the sum line.

### 3.5 Tray and roll buttons

- **Left:** `DiceTray` with the committed dice at 56 px, then the total as a 28 px numeral. Before the first
  roll of a turn the dice show `BLANK`. After a shut, the used dice stay visible at 40 % opacity until the next
  roll.
- **Right:** `RollButton`, 48 px high. Normally one button "Roll". When one die is allowed there are two buttons
  side by side: "Roll two" and "Roll one" (each at least 96 px wide), with "Roll one" first in the reading order
  because it is usually the better choice. Buttons are hidden while there is a roll to use.
- A roll calls `propose({ t: 'roll', dice }, { direct: true })`. It commits at once and cannot be undone.
- The caption `DICE_COPY.rollCaption` shows only in the first round of a match; afterwards pass `caption={false}`.
- **Nothing fits:** no extra tap. The dice settle, the open tiles shiver together (400 ms), the sum line says
  "Nothing fits. You left 7."

### 3.6 Round plaque

When a `round` event has been shown, a plaque slides over the rival strip: "Round 2 to Sam, 7 to 12",
"Round 2 shared, 9 each" or "Round 2 to Sam. Box shut!". It is information, not a dialog: the new round is
already playable under it. It leaves on my next roll, on tap, or after 6 s. Its content is derived from
`view.rounds`, so it is also right after a reload or Catch-up.

### 3.7 Other states

| State | Behaviour |
|---|---|
| Waiting | My finished box stays as I left it, tiles not tappable. The rival strip updates live. Sum line "You left 7." The shell's status says whose go it is. |
| Catch-up | The partner's events play in the rival strip at quick pace (8.3). My own box is still. |
| One phone | `me` changes when the shell flips the seat; the View simply draws the new `me` large. Local selection is cleared when `me` changes. |
| Match over | Both boxes as they ended; round track complete; the shell's result card covers it. |
| Loading, missing, shelved, View crash | The shell's own states. The View never renders without a `view`. |
| Commit failed | Tiles stay lifted; the shell shows its message. After a failed roll the Roll button returns to normal. |

### 3.8 A turn, tap by tap

1. Robin taps **Roll**. The dice tumble (660 ms) and settle on 5 and 4.
2. Tiles that can be part of 9 stay bright. Robin taps 9. Sum line: "9 = 9. That fits." The bar shows **Shut**.
3. **Shut.** The slat falls, clack. The Roll button returns.
4. … Open are 2 and 4. Two buttons appear. Robin picks **Roll one** and gets a 3.
5. Nothing fits. "You left 6." Sam left 12, so the plaque says "Round 1 to Robin, 6 to 12" and round 2 opens.

A turn averages 10.6 commits (5 to 6 rolls and 5 shuts), 18 at most **(checked)**.

---

## 4. Rules and mechanics

### 4.1 The rules

1. Each seat has tiles 1 to 9, all open at the start of every round.
2. On your turn, roll two dice. If one die is allowed (rule 4) you may roll one instead.
3. If any set of your open tiles adds up exactly to the roll, you must choose one such set and shut it, then
   roll again. A set has one or more different tiles.
4. **One die** is allowed when your open tiles add up to 6 or less (house rule `oneDie: 'six'`, the default), or
   when 7, 8 and 9 are all shut (`oneDie: 'high'`).
5. If no set fits the roll, your turn ends. You leave the sum of your open tiles.
6. Shutting all nine tiles ends your turn with 0 left.
7. When both seats have finished, the lower left over wins the round: 1 point. Equal left overs **share** the
   round: 1 point each.
8. The match ends when one side leads by more points than there are rounds left, or after the last round.
9. Most points wins. Level on points: the lower total left over across the whole match wins. Still level: a
   draw.

Edge cases, settled:

- You cannot pass or stop early. Rolling again can never make your result worse.
- A first roll always fits, because every total from 2 to 12 can be made from a full box. The smallest number of
  commits in a turn is 3.
- With one tile open, for example the 1, only an exact roll closes it. One die is allowed and usually wanted.
- Rolling two dice is always allowed, even when it can't possibly help.
- If the lead equals the rounds left, play on: the trailing side can still level the points and win on totals.
- A round won with 0 against 0 is a shared round, and both seats earn the box feat.

### 4.2 Types (`rules.ts`)

```ts
export interface StbRules {
  rounds: 3 | 5;
  oneDie: 'six' | 'high';
  tiles: 9 | 12;                 // v1 always 9; 12 is the Long Box twist
  scoring: 'sum' | 'digits';     // v1 always 'sum'
}
export const CLASSIC: StbRules = { rounds: 5, oneDie: 'six', tiles: 9, scoring: 'sum' };

export interface SeatTurn {
  open: number;                  // bit mask, bit (t − 1) set = tile t is open. Full nine-tile box = 511
  dice: number[] | null;         // the roll waiting to be used, else null
  left: number | null;           // null while the turn is running; the left-over score once it has ended
}
export interface StbState {
  rules: StbRules;
  first: Seat;
  seats: [SeatTurn, SeatTurn];
  streams: [SeedCursor, SeedCursor];
  rounds: [number, number][];    // left overs of finished rounds, by seat
  points: [number, number];
  totals: [number, number];      // sums of `rounds`
  over: Outcome | null;
}
export type StbMove = { t: 'roll'; dice: 1 | 2 } | { t: 'shut'; tiles: number[] };   // tiles ascending
export type StbEvent =
  | DiceRollEvent                                                  // { t: 'roll', seat, dice } from the dice kit
  | { t: 'shut'; seat: Seat; tiles: number[]; left: number }       // left = sum still open
  | { t: 'stuck'; seat: Seat; left: number }
  | { t: 'box'; seat: Seat }
  | { t: 'round'; n: number; left: [number, number]; to: Seat | 'shared' }   // n is 1-based
  | { t: 'match'; by: 'points' | 'left-over' | 'level'; winner?: Seat };
```

The state is under 700 bytes of JSON at its largest. The two unused rule fields exist from version 1, so
shipping the twists later does not change the state shape and `version` stays `1`.

### 4.3 The engine, `TableGame<StbState, StbMove, StbEvent, StbRules>`

| Member | Behaviour |
|---|---|
| `id`, `version` | `'table-shut-the-box'`, `1`. |
| `setup(rules, seed, ctx)` | `rules = { ...CLASSIC, ...rules }` (core hands over only the keys in `ruleSpecs`). `first = ctx.firstSeat`. `streams[i] = fork({ seed, n: 0 }, 'seat' + i)`. Both seats fresh. |
| `toMove(s)` | `null` if over. `'both'` if both `left` are null. Otherwise the seat whose `left` is null. |
| `legalMoves(s, seat)` | `[]` if over or `seats[seat].left !== null`. With `dice === null`: roll 2, then roll 1 if allowed. Otherwise every fitting set, ordered by `setOrder` (4.6). |
| `apply(s, m, seat)` | 4.4. Pure: copies what it changes. |
| `outcome(s)` | `s.over`. |
| `scores(s)` | `s.points`. |
| `reveals(s, m)` | `m.t === 'roll'`. |
| `forced` | **Not implemented.** The next roll is often the only legal move, and a roll must always be the player's own tap. |
| `viewFor` | Not implemented; nothing is hidden. |
| `explainIllegal`, `describe`, `encode`, `decode` | 4.7 and 4.8. |

### 4.4 `apply`, step by step

**Roll.** Reject if over, if this seat has finished, if `dice` is not null, or if one die is asked for and not
allowed.

1. `[dice, cur] = rollDice(streams[seat], m.dice)`. Store both. Emit `rollEvent(seat, dice)`.
2. If no set of open tiles makes the total: `left = score(open)`, emit `stuck`, go to **End of a turn**.

**Shut.** Reject unless dice are waiting, tiles are distinct and open, and their sum equals the total.

1. Clear those bits, set `dice = null`, emit `shut` with the sum still open.
2. If `open === 0`: `left = 0`, emit `box`, go to **End of a turn**.

**End of a turn.** If the other seat's `left` is still null, stop here. Otherwise score the round:

1. Push `[left0, left1]` to `rounds`; add to `totals`; give 1 point to the lower, or 1 each if equal. Emit
   `round`.
2. `remaining = rules.rounds − rounds.length`; `lead = points[0] − points[1]`.
3. If `|lead| > remaining`: over, win for the leader, reason `'points'`, `margin: |lead|`.
4. Else if `remaining === 0`: `lead` is 0 here. Lower total wins with reason `'left-over'` (no `margin`); equal
   totals are `{ kind: 'draw', reason: 'level' }`.
5. If over, emit `match` and leave the finished boxes in the state. If not, reset both seats to a full box with
   `dice` and `left` null. Streams carry on; they are never reset.

### 4.5 Bounds

| Quantity | Value |
|---|---|
| Longest turn | 18 commits (nine rolls, nine single-tile shuts); 24 with twelve tiles |
| `maxCommits` | 180 (Classic), 108 (Quick), 240 (Long Box, five rounds) |
| Typical match | 89 commits for best of five **(checked, 20,000 matches)** |
| Rounds played in a best of five | three 22 %, four 35 %, five 43 % **(checked)** |
| Shared rounds | about 4 % |
| Matches settled on total left over; drawn | about 6.5 %; about 0.2 % |

### 4.6 Set helpers (pure, exported)

```ts
sumOf(mask): number
fits(open, total): number[]            // every submask of `open` summing to `total`
hasFit(open, total): boolean
canExtend(open, total, sel, tile): boolean   // some set in fits(open, total) contains sel and tile
canRollOne(open, rules): boolean       // 'six': sumOf(open) <= 6 · 'high': (open >> 6) === 0
score(open, rules): number             // 'sum': sumOf(open) · 'digits': 4.11
setOrder(a, b): number                 // compare tiles in descending order, larger first; e.g. 9, 8+1, 7+2, 6+3, 6+2+1
```

Enumerate with `for (let s = open; s; s = (s − 1) & open)`. At most 511 steps, 4,095 for twelve tiles.

Number of sets from a full nine-tile box, by total 2 to 12: `1, 2, 2, 3, 4, 5, 6, 8, 9, 10, 12` **(checked)**.

With `oneDie: 'high'` and twelve tiles the rule reads "tiles 7 and up are shut", which is the same expression.

### 4.7 Illegal moves and why lines

`IllegalMoveError` carries the sentence. `explainIllegal` returns the same text. The View uses the last three
for taps that `canExtend` refuses.

| Case | Line |
|---|---|
| Match over | "This match is finished." |
| My turn has ended | "Your box is done for this round." |
| Roll while a roll is waiting | "Use this roll first." |
| Shut or tap before rolling | "Roll first, then flip." |
| One die, not allowed (`six`) | "One die unlocks when 6 or less is left open." |
| One die, not allowed (`high`) | "One die unlocks once 7, 8 and 9 are shut." |
| Tile already shut | "The 4 is already down." |
| Same tile twice, or an empty set | "Pick at least one standing tile." |
| Sum wrong on commit | "That makes 8. You rolled 9." |
| Tap: tile bigger than the total | "9 is more than the 7 you rolled." |
| Tap: selection plus tile is over the total | "5 and 8 make 13. You rolled 11." |
| Tap: the rest cannot be made | "That leaves 1 to find, and nothing standing makes 1." |

### 4.8 `describe` and move codes

| Event | Line |
|---|---|
| `roll` | `describeRoll(name, dice)`: "Sam rolled 5 and 4." |
| `shut` | "Sam flipped 2 and 7. 18 still open." When `left` is 0: "Sam flipped 3 and 5." |
| `stuck` | "Nothing fits. Sam leaves 13." |
| `box` | "Sam shut the box!" |
| `round` | "Round 1 to Sam, 0 to 13." · "Round 1 shared, 12 each." The winner's number comes first. |
| `match`, points | "Sam takes the match, 3 rounds to 0." |
| `match`, left-over | "Level on rounds. Sam takes it with less left over." |
| `match`, level | "Level on everything. That almost never happens." |

Codes: a roll is `r1` or `r2`. A shut is `s` plus one base-13 digit per tile in ascending order (`s27`; 10, 11,
12 are `a`, `b`, `c`). Longest code is 5 characters. `decode` throws on anything else.

### 4.9 Rule specs and presets

| Key | Kind | Label | Options | Default | Help |
|---|---|---|---|---|---|
| `rounds` | choice | Rounds | 5 "Best of five", 3 "Best of three" | 5 | "Each round, you both take one turn." |
| `oneDie` | choice | Rolling one die | `six` "When 6 or less is open", `high` "Once 7, 8 and 9 are shut" | `six` | "When you may roll one die instead of two." |

| Preset id | Title | Kind | Rules | Ships |
|---|---|---|---|---|
| `classic` | Classic | classic | `CLASSIC` | v1 |
| `quick` | Best of three | quick | `rounds: 3` | v1 |
| `long-box` | Long box | twist | `tiles: 12` | later |
| `digits` | Digits | twist | `scoring: 'digits'` | later |
| `duet` | Duet | twist | 4.12 | later |

The `oneDie` choice is a real house-rule difference, not decoration. Under `six`, one die is at least as good as
two in every position. Under `high` there are 49 positions where two dice are better **(checked)**, for example
with 2, 3 and 5 open: expect to leave 5.6 with two dice and 7.4 with one. So `high` adds a decision.

### 4.10 The expected-value table and the Tide (`odds.ts`, `bot.ts`)

`E[mask]` is the average left over from here with perfect play.

```ts
E[0] = 0
E[mask] = min over allowed dice counts d of Σ over totals t of P_d(t) ×
            ( hasFit(mask, t) ? min over sets q in fits(mask, t) of E[mask − q] : score(mask) )
```

Fill masks in ascending order; a submask is always a smaller number. Keep `Q1[mask]` and `Q2[mask]` (value of
rolling one or two dice) as well. `oddsFor(rules)` builds lazily and memoises per `tiles|oneDie|scoring`. It took
under 40 ms for nine tiles and about 120 ms for twelve in node without tuning, so build it in the worker for the
bot and its hint. Nothing on the page needs it. The bot must not be built at app start.

**The Tide's policy.** `ruleBased` returning a scored list. One unit (100) is four points of left over:

- Shut: `score = −25 × E[open − set]` for each legal set.
- Roll with a choice of dice: `score = −25 × Q1[open]` and `−25 × Q2[open]`.
- A single legal move is returned as it is.

Use `DEFAULT_LEVELS` unchanged. The kit adds the slips and noise. Expected strength with those levels, from a
simulation of the kit's rules in its section 4.7 **(checked, approximate)**:

| Level | Average left over | Box shut | Perfect player's match wins against it |
|---|---|---|---|
| Ripple | 15.6 | 4.5 % | 78 % |
| Swell | 12.8 | 6.7 % | 62 % |
| Surge | 11.1 | 9.3 % | 50 % |
| (random choices) | 20.4 | 2.3 % | 94 % |

The Tide ignores the target. Chasing perfectly is worth 0.2 % and would make its moves harder to explain.
Disclosure line for the rules sheet: "The Tide knows the odds of every box. It never knows the next roll."

**Hint (solo only).** The shell's lamp ("What would the Tide do?") asks the bot handle and passes the answer as
`ViewProps.hint`. The View adds no button of its own. For a shut, draw a dashed ring and a small lamp dot on those
tiles, and do not lift them: a hint is a mark, never a proposal. For a roll, ring the matching Roll button. In an effect
on `hint`, also call `say(hintLine(hint))`: "The Tide would flip 9 and keep the small ones." (or "The Tide would roll
one die."). Leave `hint` unset in `botSpec` (kit default: Surge without slips). The lamp never appears in partner
matches.

**The learner's rule of thumb** used in the rules page is honest: always flipping the set with the biggest tile
leaves 11.2 on average, against 11.0 for perfect play **(checked)**.

### 4.11 Later twist: Long Box and Digits

- **Long Box:** tiles 1 to 12, two rows of six (47 px wide). `score` and one-die rules unchanged. Average left
  over with perfect play is 35.1 and the box is shut at most once in about 210 turns **(checked)**, so say so on
  the preset card: "Twelve tiles. Shutting it is the stuff of legend."
- **Digits:** the open tiles, read in ascending order, make one number: 1, 3 and 5 open is 135. Lower still
  wins, a shut box is 0. The largest value, twelve open tiles, is 123456789101112, a safe integer, and so are
  five-round totals. Getting rid of *many* tiles now beats getting rid of big ones, which turns the usual
  strategy upside down. The Tide needs no new code: `score` changes and the table follows.

### 4.12 Later mode: Duet

One shared box, three boxes per match, best box counts.

- A visit is **flip, then roll**: I choose tiles for the roll my partner left me, shut them, and roll the dice
  for them. So every visit has one decision and one moment of suspense, and we choose the box's fate together,
  apart. The first roll of a box is made by the seat that did not make the last one.
- If a roll fits nothing, the box is done and the roller opens the next one.
- After three boxes the outcome is `together`, from the best (lowest) left over:

| Tier | Best box of three | Chance with perfect choices **(checked)** |
|---|---|---|
| 3 "You shut the box" | 0 | 26 % |
| 2 "Nearly watertight" | 1 to 4 | 54 % at this tier or better |
| 1 "Shipshape" | 5 to 9 | 85 % at this tier or better |
| 0 "The tide got in" | 10 or more | the rest |

- One dice stream, `fork(cur, 'duet')`, since only one seat can act at a time. Even the fastest
  possible finish (four shuts in the first box) gives each seat four commits, so core's floor is met.
- A shut box ends the match at once as tier 3.

### 4.13 Numbers in one place

| Name | Value |
|---|---|
| Rounds: Classic, Quick | 5, 3 |
| One-die limit (`six`) | sum of open tiles ≤ 6 |
| Points: win, shared | 1, 1 each |
| Par (average left over, perfect play), `six` / `high` | 11.02 / 11.01 **(checked)** |
| Best possible chance to shut a box | 9.76 % **(checked)** |
| Bot value of one point left over | 25 units |
| Auto-lift delay | 150 ms |
| Round plaque | until next roll or 6 s |

---

## 5. Data model

This module defines **no collections of its own** and writes nothing except one member setting.

| Where | Shape | Written by | Notes |
|---|---|---|---|
| `table-shut-the-box.matches/{matchId}` | core's match doc with `StbState` as the game state | core | shared, compare-and-set |
| `table-shut-the-box.turns/{matchId}.{nnnn}` | core's `TurnDoc`, `move` is a 4.8 code | core | shared; used by history and luck |
| `table-shut-the-box.solo/{me}.main` | core's `SoloDoc` | core | private, offline-safe |
| `table-core-kit.index`, `.results`, `.rules` | core's rows | core | shared |
| Member setting `table-shut-the-box.best` | below | this View | through `useMySetting` |

```ts
interface StbBest { three: number | null; boxes: number; games: number; lastSeed: string }
// default { three: null, boxes: 0, games: 0, lastSeed: '' }
```

**Personal records, practice only.** When a solo match is over and `streams[0].seed !== lastSeed`, compute from
the final state and write once:

- `three`: **Tidiest three**, the lowest sum of my left overs over any three rounds in a row within one match.
  Matches shorter than three rounds do not count. (A single-round record would hit 0 in a week and stop being
  interesting. The usual value for three rounds is about 33.)
- `boxes`: boxes I have shut in practice.
- `games`: finished practice matches.
- `lastSeed`: guards against counting the same match again on a reload.

Records are per member, survive changing phones, and are never compared between partners.

State example, round 1 of seed `stb-35` after Sam has shut the box and Robin has not rolled **(checked)**:

```json
{ "rules": { "rounds": 5, "oneDie": "six", "tiles": 9, "scoring": "sum" }, "first": 0,
  "seats": [ { "open": 0, "dice": null, "left": 0 }, { "open": 511, "dice": null, "left": null } ],
  "streams": [ { "seed": "stb-35/seat0", "n": 12 }, { "seed": "stb-35/seat1", "n": 0 } ],
  "rounds": [], "points": [0, 0], "totals": [0, 0], "over": null }
```

---

## 6. Content needed

All strings live in `content.ts`. Plain words, short lines, no exclamation marks except where the box is shut.

### 6.1 Rules pages (5, final copy)

| # | Title | Body | Demo |
|---|---|---|---|
| 1 | Roll and flip | "Roll two dice. Flip down any standing tiles that add up to your roll. A 9 could be the 9, or 7 and 2, or 1, 3 and 5." | full box, dice 5 and 4, three sets lighting up in turn |
| 2 | Keep going | "After each flip, roll again. Your turn ends when nothing fits. Whatever is still standing is what you leave, and less is better." | 2, 4 and 7 standing, dice 6 and 2, tiles shiver, "13" |
| 3 | One die or two | "When your standing tiles add up to 6 or less, you can roll one die instead. It is usually the better idea." | 2 and 3 standing, both buttons |
| 4 | Winning | "Each round you both take one turn, whenever suits you. The one who leaves less wins the round. Leave the same and you share it.\n\nBest of five. If the rounds are level, the smaller total wins." | round track with a split marker |
| 5 | Shut the box | "Flip all nine and you have shut the box. Even perfect play manages it about one turn in ten.\n\n**A good habit:** flip the big numbers while you can. Small ones are easier to use later." | last slat falling |

Page 3's body must change when the couple's rules use `oneDie: 'high'`: "Once 7, 8 and 9 are down, you can roll
one die instead. Is it the better idea? That depends." If the shell cannot vary pages by rule, print both
sentences.

### 6.2 Line banks

Pick with `rng(matchId + ':' + round)` so both phones show the same line. The builder writes the full set in the
same tone.

| Bank | Count | Examples |
|---|---|---|
| Plaque, close round (difference 1 or 2) | 6 | "One point in it." · "That was a whisker." |
| Plaque, wide round (difference 15 or more) | 6 | "The dice picked a side." · "Fresh box, fresh luck." |
| Plaque, box shut | 6 | "All nine down. Listen to that quiet." · "Not a slat left standing!" |
| Plaque, shared round | 4 | "Same again. Half each." |
| My turn ended high (left 20 or more) | 6 | "That box fought back." · "Nothing you could do with that roll." |
| My turn ended low (left 1 to 4) | 6 | "So close you could hear it creak." |

Do not write lines that tease the loser by name.

### 6.3 Manifest and presets

- `feature.ts`: title "Shut the Box", tagline "Roll, flip, and leave less than each other.", icon "🎲",
  keywords `['dice', 'tiles', 'numbers', 'box', 'luck', 'quick']`, shelf `'dice'`,
  `models: ['versus', 'async-turns', 'realtime']`, `minutes: [3, 6]`, `soloPlay: 'stand-in'`, `offlineSolo: true`, `needsPartner: false`.
- Preset blurbs: Classic "Nine tiles, best of five." Quick "Three rounds. One kettle's worth."
- Catalog row (owned by core): keep as is for v1 but list only shipped presets, `classic` and `quick`. Add
  `long-box`, `digits` and `duet` when they ship.

### 6.4 Art

All CSS and inline SVG. No image files.

- **Box:** a shallow driftwood tray with two rails, rounded 14 px, soft inner shadow. Made from semantic surface
  tokens mixed with one wood tint per theme; check both themes.
- **Tile:** a slat with a slight taper, two grain strokes, numeral in the display font. The numeral is the
  design; no pips, no lettering that recalls a boxed product.
- **Shut tile:** the slat's edge seen lying flat, 14 px high, at the bottom of its slot, with the faint numeral.
- Nothing may copy a commercial set's artwork, typography or name styling.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

The module calls no platform service for these. It only supplies `outcome`, `scores`, `feats`, `scoreLines`,
`luck` and `describe`.

### 7.1 Rewards (weight 1, paid by core)

| Event | Shells each | Pearls | Bond XP |
|---|---|---|---|
| Partner match finished, win, lose or draw alike, each seat at least 3 commits | 4 | none | 5 |
| Practice match finished | 1, at most 5 a day across table games | none | none |
| Later, Duet tier 1 or 2 | 4 | none | 10 |
| Later, Duet tier 3 | 4 | 1, first of the day | 10 |
| Later, Duet tier 0 | 2 | none | 4 |

The 3-commit floor is always met in a finished match: each seat finishes at least two turns of three or more
commits. The game counts towards the Lucky Limpet trophy through its `dice` family.

### 7.2 Notifications (sent by core)

Core writes the text: "Your turn in Shut the Box", body "Robin made a move · 1 – 0" (points, without the round's story;
that is what Catch-up and the plaque are for). Because of
the visit rhythm in 2.2, Sam is notified only when a new round opens or Robin has finished their part, never
for each of the ten commits in a turn. Check this in the e2e run: one full visit creates at most one
notification.

### 7.3 Feats (`featsOf(final)`, pure)

Order matters: core puts the first feed-worthy feat in the feed line.

| id | When | Line | seat | feed |
|---|---|---|---|---|
| `both-shut` | a round of 0 and 0 | "You both shut the box in the same round!" | none | yes |
| `box` | a seat left 0 in any round; one feat per seat, counting | "Sam shut the box." · "Sam shut the box twice." | that seat | yes |
| `whisker` | a round won by exactly 1 | "Round 3 came down to a single point." | the round's winner | no |

`whisker` is listed once, for the last such round. About 7 % of rounds qualify **(checked)**.

### 7.4 Result card

- `scoreLines`: "Left over in all" `[68, 71]`; "Tidiest round" `[7, 0]`; "Boxes shut" `[0, 1]` (only if either is
  above 0); then one line per round, "Round 1" `[12, 7]`.
- `luck`: `luckReport(collectRolls(turns), { highIsGood: false, names })`, then append one line
  `{ label: 'Average left over', values: ['13.6', '14.2'], expected: '11.0' }`. This is the honest "who was
  luckier" number for this game. Append it only for nine tiles with `sum` scoring.

### 7.5 Stats

Core records wins, losses, draws and head-to-head per game. Nothing extra in v1 beyond the personal records in
section 5.

---

## 8. Juice and delight

### 8.1 Motion and sound

| Moment | Motion | Sound | Haptic |
|---|---|---|---|
| Lift a tile | up 6 px, 90 ms, slight tilt | `tick`, volume 0.4 | `tap` |
| Lower a tile | back down, 90 ms | `tick`, pitch 0.8 | none |
| Roll | dice kit tumble | dice kit | dice kit |
| Total appears | numeral pops 1.0 → 1.15 → 1.0, 160 ms | `pop`, volume 0.4 | none |
| **Shut** | each slat rotates on its bottom edge and falls, 170 ms with one 3° bounce; 60 ms apart, largest first | the **clack**: `place` with pitch `1.35 − 0.07 × tile` | `light` per slat |
| Nothing fits | open slats shiver ±2 px, 400 ms | `sfx.tone(196, 0.12)` then `sfx.tone(147, 0.18)` | `medium` |
| Box shut | the lid closes over the tray, 450 ms, then dust motes | low `place`, pitch 0.6, then `success` | `success` |
| Round won by me | my marker fills with a small bounce | `match` | `light` |
| New round | slats stand up left to right, 35 ms apart | soft rising ticks | none |

The clack is the soul of the game. Big slats sound low and heavy, small ones click. Four slats going down
together should sound like a run on a wooden xylophone.

**Box shut** calls `celebrate('shells')` for the player who did it and, live, on the partner's phone too.
**Both shut** calls `celebrate('pearls')`.

### 8.2 Small touches

- **Down to one tile:** the last standing slat rocks gently while the dice tumble.
- **Target passed:** the moment my open sum drops below the partner's left over, their flag dips politely.
- **A shut box in the round track** shows a tiny lid on that marker for the rest of the match.
- **The Tide** says one line when it shuts the box: "The Tide shuts the box, and looks as surprised as you."

### 8.3 Pace and the rival's moves

- The rival's commits reach the View in two ways (Shell §4.8). **While `toMove` is `'both'`** they do not
  come through `playing`: `view` moves on at once, `lastEvents` is set and `interactive` stays true. The strip then
  animates from `lastEvents`, or simply from the difference between the old and new `view.seats[other]`, and `onPlayed` is
  not called. **Otherwise** (Catch-up, my part is finished, or the commit that ends the `'both'` phase) they arrive in
  `playing` and need `onPlayed`.
- A partner's visit can be 20 commits. While `playing` holds events of the **other** seat, play each commit in
  the rival strip in at most 350 ms: no tumbling dice, just the total and the mini slats dropping. A whole
  Catch-up (the shell keeps the last 8 commits) stays under 4 s including a 900 ms hold on a `round` event.
- **Never let the rival's events hold up my turn.** If my turn is running, call `onPlayed` right away and let the
  strip animate on its own. My lifted tiles must survive it.
- My own events: dice 660 ms, `stuck` 400 ms, `box` 450 ms, `round` handed to the plaque at once. The longest
  commit is about 1.6 s, inside the shell's watchdog (1500 ms + 350 ms per event).
- Honour `comfort.speed`; `'off'` and `useReducedMotion()` switch to cross-fades, and the shell calls stay the
  same.

---

## 9. Accessibility and settings

- **Tiles are toggle buttons** in ascending order, `aria-pressed` for lifted. Labels: "Tile 7, standing",
  "Tile 7, chosen", "Tile 7, standing, doesn't fit this roll". Refused tiles use `aria-disabled` and still speak
  the why line. Shut tiles are plain text "Tile 7, down".
- **Live region** (polite): the total after a roll ("You rolled 9"), then the sum line on completion, `stuck` and
  `box` lines. Rival events are announced only at the end of their turn, not per flip.
- **Round track** has one label: "Rounds: Sam 1, Robin 1, one shared, two to play."
- **Never colour alone:** open and shut differ by shape and height; chosen has a tick; won rounds carry the
  winner's initial at 12 px or larger when `comfort.largeIndex` is on, and always in the popover.
- **Targets:** tiles at least 56 × 62 px, roll buttons 48 px high. Twelve tiles are 47 px.
- **Text size:** numerals are `rem`-based. At 200 % the sum line wraps to two lines and the View scrolls
  vertically; it never scrolls sideways.
- **Left-handed** (`comfort.leftHanded`): dice right, roll buttons left.
- **Dice:** skins and "Show numbers on dice" come from the dice kit. Put `RollsButton` in the round popover.
- **Learner hints** (`hints`): dots on usable tiles, the coach line, and for the first two rolls ever the text
  "Tap tiles that add up to 9."
- The module adds no settings of its own.

---

## 10. Acceptance checklist

Engine:

1. All golden vectors in 11.3 pass, including the draw and the tie-break.
2. Every total from 2 to 12 has at least one set on a full box, and `fits` returns the counts in 4.6.
3. A turn ends exactly when no open set makes the roll; it never needs an extra tap and never ends early.
4. "Roll one" is offered exactly when the house rule allows it, for both `oneDie` values.
5. Interleaving the two seats' moves in any order gives the same rounds, points and totals.
6. `fuzzSelfPlay` finishes 500 matches within `maxCommits` for Classic, Quick and `oneDie: 'high'`.

Two phones (`e2e.play.mjs`, Sam on A, Robin on B):

7. A starts a Classic match. Both phones offer Roll straight away.
8. A plays a whole turn. B's rival strip shows A's tiles going down and then the flag "left N" with A's number.
9. B plays a turn. Both phones show the same round result, and round 2 is open on both.
10. Both phones play round 2 at the same time. Neither is blocked, no lifted tile is lost, and no error appears.
11. B reloads mid-turn after a roll. The same dice are waiting.
12. The match ends with the same score on both phones and the shell's result card, with left over, rounds and
    luck lines.
13. With A offline, Roll on A explains itself and changes nothing. Back online, it works.
14. A returning partner sees a Catch-up of at most 4 s and then can roll at once.

Solo and polish:

15. Practice against each Tide level works with the network off, from start to result.
16. "Tidiest three" appears after the first practice match of three or more rounds, only improves, and is not
    counted twice on reload. The shell's lamp marks tiles without lifting them, in practice only.
17. It is impossible to select tiles that cannot be completed; every refused tap gives a line from 4.7.
18. When one set fits, it lifts by itself once; Undo puts it down and it stays down.
19. No horizontal scroll at 360 px; all targets at least 44 px; both themes; reduced motion shows no tumbling,
    falling or shivering.
20. A screen-reader user can play a full turn using labels and announcements only.
21. `node scripts/check.mjs table-shut-the-box` and `node scripts/play.mjs table-shut-the-box` pass, and nothing
    in the copy mentions drinking or betting.

---

## 11. Build notes

### 11.1 Files (about 1,200 lines, of which 370 are tests)

```
src/features/table-shut-the-box/
  feature.ts        manifest                                                           ~14
  App.tsx           default export: <TableGameScreen def={def} />                       ~6
  def.ts            wiring: game, specs, presets, pages, View, bot, scoreLines,
                    luck, feats, layout                                                ~60
  rules.ts          engine, set helpers, featsOf, tidiestThree. No React.              ~220
  rules.test.ts     vectors, helpers, legality, scoring, fuzz                          ~200
  odds.ts           the expected-value table                                            ~50
  odds.test.ts      par, small boxes, one-die facts                                     ~40
  bot.ts            ruleBased policy + botSpec                                          ~40
  bot.test.ts       legality, best choice, level order                                  ~40
  bot.worker.ts     serveBot(botSpec)                                                    ~3
  View.tsx          state, selection, playing logic, layout                            ~200
  parts.tsx         Tile, RivalStrip, RoundTrack, Plaque, rules demos                  ~160
  content.ts        every string                                                        ~90
  e2e.play.mjs      two-phone scenario                                                  ~90
  README.md         what is built, deviations, later list
```

`def.layout = { multiStep: true, primaryLabel: 'Shut', cellPx: 56, minViewPx: 328, hideWhoStarts: true, ownSounds: true,
bothStatus: 'Your go. {name} can roll any time too.' }`. `def.bot` is `{ connect, levels: ['ripple', 'swell', 'surge'],
card: (l) => levelCard(botSpec, l), lines: TIDE_LINES }`, where `connect` returns
`connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec)`.
`comfort: { extra: DiceSkinPicker }`, `coach` from 3.4, `luck: (turns, final, names) => …` (7.4). `headStarts` is omitted.

Build order: `rules.ts` with its tests, `odds.ts`, `bot.ts`, then View, `def.ts`, content, e2e. The first three
need only core and dice-kit types.

### 11.2 View logic worth getting right

- `mine = view.seats[me]`. Draw committed state plus three local things: `sel` (mask of lifted tiles), the roll id
  already auto-lifted, and the rival strip's own animation queue.
- Reset `sel` when my `dice` changes, when `me` changes, or when the round number (`view.rounds.length`) changes.
  Do **not** reset it when only the rival's part of `view` changes.
- The strip queue has two sources, `playing` and `lastEvents` / the view difference (8.3). Both feed the same queue. Skip a
  difference that `playing` has already shown.
- Split `playing` by seat: an event of mine animates in my box; one of theirs goes to the strip queue.
  `round` and `match` events go to the plaque. Call `onPlayed` exactly once per `playing` value, also on unmount
  of an animation or a speed change.
- While `playing` is set, `view` is the position before that commit, so read dice values from the event. During
  Catch-up the strip applies events to its own display copy and reconciles with `view` when the queue is empty.
- Add `data-testid="stb-box"`, `data-tile`, `data-state="open|chosen|shut"` and `data-total` for the e2e script.
- The e2e script cannot choose dice, so give it a `playTurn(page)` helper: while my box is running, press the
  first visible Roll button, wait for `data-total` or the end of the turn, and if nothing is lifted tap a fitting
  set found from the `data-tile` elements, then press Shut. Compare phones with each other, not with constants.

### 11.3 Pure units and golden vectors

Test policy `tidy`: roll one die whenever allowed; shut the first set in `setOrder` (4.6). Play each round with
the first seat's turn and then the other's.

**Streams (checked).** `rollDice` on `fork({ seed: 'otter', n: 0 }, 'seat0')` gives the values
`6,3,4,6,6,3,5,2,1,2,4,2`; `'seat1'` gives `3,1,1,5,4,3,6,2,5,6,1,5`.

**Whole matches with `tidy`, first seat 0 (checked).**

| # | Seed | Rules | Rounds (Sam, Robin) | Points | Totals | Outcome | Commits |
|---|---|---|---|---|---|---|---|
| V1 | `otter` | Classic | 10,3 · 11,12 · 13,5 · 13,15 · 13,5 | 2–3 | 60, 40 | Robin, points | 106 |
| V2 | `otter` | Quick | 10,3 · 11,12 · 13,5 | 1–2 | 34, 20 | Robin, points | 66 |
| V3 | `otter` | `oneDie: 'high'` | 9,3 · 11,12 · 13,5 · 13,15 · 10,5 | 2–3 | 56, 40 | Robin, points | 118 |
| V4 early finish | `stb-3` | Classic | 20,17 · 13,3 · 4,3 | 0–3 | 37, 23 | Robin, points | 66 |
| V5 early finish, Quick | `stb-3` | Quick | 20,17 · 13,3 | 0–2 | 33, 20 | Robin, points | 38 |
| V6 box shut in round 1 | `stb-35` | Classic | 0,13 · 7,16 · 6,14 | 3–0 | 13, 43 | Sam, points; feat `box` | 67 |
| V7 shared round, ends after four | `stb-13` | Classic | 12,12 · 14,8 · 25,4 · 11,11 | 2–4 | 62, 35 | Robin, points | 88 |
| V8 both shut, then tie-break | `stb-39` | Classic | 0,26 · 0,0 · 17,12 · 29,21 · 2,12 | 3–3 | 48, 71 | Sam, left-over; feats `both-shut`, `box` for both | 111 |
| V9 draw | `stb-165` | Classic | 16,9 · 14,14 · 19,6 · 12,28 · 7,11 | 3–3 | 68, 68 | draw, level | 96 |

V1 with first seat 1 gives the same rounds, points, totals and commit count.

**V6, round 1, move by move (checked).** Sam: `r2`(4,4) `s8` `r2`(2,4) `s6` `r2`(6,4) `s19` `r2`(5,6) `s47`
`r2`(1,1) `s2` `r2`(6,2) `s35` → `box`. Robin: `r2`(2,1) `s3` `r2`(6,3) `s9` `r2`(5,1) `s6` `r2`(5,3) `s8`
`r2`(3,3) `s15` `r2`(6,2) → `stuck` 13 with 2, 4 and 7 open, then `round` 0 to 13.

**Odds (checked), `oneDie: 'six'`.**

| Position | Value |
|---|---|
| `E[511]` (full box) | 11.0211 |
| `E` of tile 1 alone; 6 alone; 9 alone | 0.8333; 5.0000; 8.0000 |
| `E` of 1+2; 1+2+3; 7+8+9 | 1.9167; 1.6944; 19.6929 |
| Full box, rolled 9 | flip 9 (then 7.39); next best 8+1 (13.37) |
| Full box, rolled 12 | flip 9+3 (9.80), then 8+4 (10.73), then 7+5 (11.22) |
| Full box, rolled 3 | flip 3 (14.24), not 1+2 (20.38) |
| `oneDie: 'high'`, 2+3+5 open | one die 7.4035, two dice 5.6250 |

**Further tests.**

- `Q1[mask] ≤ Q2[mask] + 1e-9` for every mask where one die is allowed under `six`; exactly 49 exceptions under
  `high`.
- `canExtend`: open 1–9, total 9, selection {5}: 4, 3 and 1 are usable; 2, 6, 7, 8 and 9 are not. (5+3+1 fits; 5
  and 2 leave 2.)
- `encode` and `decode` round-trip for every legal move of 200 random positions; `decode` rejects `''`, `r3`,
  `s`, `s0`, `s72`, `x1`.
- Each row of 4.7 throws with its line. Deep-frozen state survives `apply`.
- Match end: lead above the rounds left ends it; lead equal to the rounds left does not.
- `tidiestThree([[9],[4],[7],[2],[8]])` style input returns 13; two rounds return `null`.
- `featsOf`: V6, V8, a one-point round (V1 round 2 → `whisker`).
- Fuzz invariants after every commit: `points` and `totals` agree with `rounds`; at most one seat has a non-null
  `left` while the match runs; `dice` is null whenever `left` is set by a shut; waiting dice always have a fit.
- Bot: never illegal over 300 positions per level; Surge flips 9 for a 9 on a full box with slips off; over 2,000
  seeded solo turns the average left over is ordered Surge < Swell < Ripple.

### 11.4 Kit assumptions and fallbacks

| # | Assumption | If it does not hold |
|---|---|---|
| A1 | Core retries stale commits in a `'both'` phase without an error. | Report it to core. Without it, simultaneous play shows "The table moved on a moment ago." and the player taps again; no data is lost. |
| A2 | In a `'both'` phase the shell moves `view` on without queuing the rival's commits, and `interactive` stays true (Shell §4.8). | Commits then arrive through `playing`; the View already answers at once (8.3). |
| A3 | In practice, the Tide plays its round alongside mine: core's solo pump runs while `toMove` is `'both'` (read in `solo.ts`), one commit at a time between my own. | That is intended: the target appears while I play. One side effect: core refuses a solo Undo once a later step, the Tide's included, has revealed something, so Undo of a Shut is often gone. Hide nothing and explain nothing; the shell's button follows `canUndo`. |
| A4 | The shell shows my roll optimistically. That is safe here, because only my own commits advance my stream. | If the shell waits for the server, pass `shaking` to the tray until the commit lands. |
| A5 | `layout.bothStatus` replaces the shell's "Your go. Sam's setting up too." (in the shell's spec). | The shell's line shows. Harmless. |
| A6 | After a shut, Undo works until my next roll or my partner's next commit. | No game change. |
| A7 | `def.luck` may add its own line to the report. | Move "Average left over" to `scoreLines`. |
| A8 | The catalog lists only shipped presets and has no entry yet for `digits`. | Request the change to the core row when the twist ships. |

Put requests in the module README and the final report. Never edit a kit from here.

### 11.5 Risks

- **Two animations at once** (my box and the rival strip) are the hardest part. Keep the strip's queue separate
  from my box from the start and test with both phones rolling together.
- **Many commits per turn.** On a slow connection each Shut and Roll waits its turn. Do not allow a Roll while a
  Shut is still in flight; the shell's `interactive` flag covers it. If it feels slow on a real phone, a combined
  "shut and roll" move is the fix to discuss, not client-side queues.
- **Sound overload** when several slats fall. Cap at four clacks per commit and lower the volume of the later ones.
- **Main-thread cost** of the odds table. It is built in the worker. Only the bot kit's no-worker fallback builds it on
  the page, on the bot's first move; never build it on mount.

### 11.6 v1 and later

**v1:** engine with `rounds` and `oneDie`; partner Duel, async and live; solo at three levels, offline, with
the shell's hint and personal records; rival strip, round track, plaque; feats, score lines, luck line; five rules
pages; learner hints; all tests above; the e2e script.

**Later, in this order:**

1. **Duet** (4.12), once a together outcome has been proven by another table game.
2. **Digits**, then **Long Box** (4.11): rules pages, preset cards, catalog rows, twelve-tile layout, fuzz runs.
3. One-phone mode polish when the kits ship it.
4. The partner's lifted tiles as a live ghost in the rival strip.
5. A "what if" replay on the result card: the best line for the round you lost by the least.

**Never:** clocks, wagered Shells, purchasable or weighted dice, or a Tide that can see the next roll.

---

## Changes

After the first version, 26 December:

- Manifest: `soloPlay` is `'stand-in'` (a string, not `true`); `models` and `minutes` added (6.3).
- "Ask the Tide" button removed. The shell's lamp and `ViewProps.hint` replace it (4.10, 9, 10, 11.5, 11.6).
- The rival strip has two sources, because in a `'both'` phase the rival's commits do not come through `playing` (8.3, 11.2, A2).
- Solo: the Tide plays its round alongside mine (A3).
- `def`: `hideWhoStarts`, `bothStatus`, `ownSounds`, `coach`, `comfort.extra`, `lines` and `names` for luck (7.4, 11.1).
- Notification text is core's (7.2).
