# Yacht Dice — `table-yacht`

Kind: feature · Size: M · Priority: 1 · Depends on: `table-core-kit`, `table-shell-kit`, `table-bot-kit`,
`table-dice-kit`
Route: `/f/table-yacht` · Folder: `src/features/table-yacht/` · Domain overview: `docs/specs/table/_overview.md`
(cited as **Overview §n**) · Research: Catalog §6.7.

Precedence: where this file and a kit's own spec or `docs/PLATFORM.md` disagree on a call name or a prop, the kit
and the platform win; the rules, shapes, numbers and copy here still hold. Section 11.5 lists every kit assumption
with its fallback, so nothing here blocks on a question.

Originality: this is the traditional public-domain five-dice scoring game. Never use the trademarked name, its
catchphrase, its box names or its two-column paper scorecard. Our card is a chest of small driftwood drawers with our
own labels. All copy below is freshly written.

Numbers marked **(measured)** come from a throwaway reference implementation of section 4: an exact solution of the
13-box card, and 3,000 simulated cards per bot level. Every other tuning number is a starting value.

Sample names used throughout: **Sam** (seat 0, phone A) and **Robin** (seat 1, phone B).

---

## 1. Summary and fantasy

Five dice, three rolls, thirteen little drawers. Roll, keep the ones you like, roll the rest, and decide which drawer
gets the result. Every drawer is used exactly once, so sooner or later something lovely goes in the wrong place and
something awful has to go somewhere.

It works for two because neither of you waits. In a **Duel** each partner has a card and a private stream of dice. Sam
can play four turns on the bus, Robin can play nine in bed, and the cards sit side by side, filling up. You see what
the other one kept, what they gambled on and which drawer they gave up. When both cards are full, the result opens for
both of you.

**First thirty seconds.** One big button: Roll. Five chunky dice tumble. Tap two sixes and they lift up and stay. The
open drawers already show what each would pay right now. Roll again, a third six lands with a clack, "Three alike"
jumps from 0 to 24, you tap it, press **Score it**, and the drawer slides shut. No rules read.

**After a month.** Your best card (kept privately), the drawer Robin always sacrifices first, the chase line when they
finished on 214 and you have two drawers left, the turn ribbon that shows both of you had four fives on turn six and
did opposite things with them, and the Tide at Surge, which is genuinely good at this.

---

## 2. Modes and two-player model

| Mode | Who | How it runs | Ships |
|---|---|---|---|
| **Duel** (default) | partner match, versus | one card each, 13 turns each, any time, any order; the higher total wins | v1 |
| **Solo** | me against the Tide | one card each, turns alternate; offline; a private personal best | v1 |
| **Lower Deck** (preset `quick`) | Duel or Solo | only the seven lower drawers, about 5 minutes | rider 1 (11.7) |
| **Duet** (preset `duet`) | partner match, together | one shared card, turns alternate, targets 200 / 250 / 300 | rider 2 (11.7) |

The engine implements and tests all four from day one. A preset is listed in `def.presets` only once its screen work
is done.

### 2.1 Duel: how two phones stay out of each other's way

- `toMove` is `'both'` until one card is full, then the other seat, then `null`. Neither partner can be blocked.
- Each seat rolls from its own forked stream (4.3). Nothing one partner does changes the other's dice.
- Every roll and every score is one compare-and-set commit on the shared match document. If both phones commit in the
  same second, core re-reads and retries the loser by itself (core spec 4.5, up to three times). Because the seats
  touch different parts of the state, the retry always gives the same dice and nobody sees an error.
- The game is perfect information: no `viewFor`, no sealed or private match data. Both cards, all dice and all holds
  that were rolled are visible to both. Holds that have not been rolled yet are local and are not sent.
- No live channel of our own. The View never calls `sendGhost`; presence and reactions come from the shell.

| Situation | Sam's phone | Robin's phone |
|---|---|---|
| Sam starts a Duel, Robin is away | Can roll at once. | One "your turn" item from core ("Sam set up a new game."). |
| Both play at once | Own dice in the tray; Robin's rolls play in the small strip at the top, never in Sam's tray. | The same, mirrored. |
| Robin finishes first | Strip: "Robin finished on 214." and the chase line (4.9). Not a notification. | "Yours is in. Sam's is still to come." (shell). |
| Sam fills the last drawer | Result card. | Result on the next visit, or live; core sends its usual "over" item. |
| Sam closes the app mid-turn | Dice, rolls used and the last kept dice are in the match document, so Sam resumes on any device exactly there. | Sees Sam's dice as they stand. |
| Sam loses signal | Roll is disabled in a partner match with the dice kit's offline line (3.6). | Nothing changes. |
| Robin never comes back | The match waits. The shell offers Back Shelf and Call it. No countdown, no nagging. | |

### 2.2 Solo

Turns alternate (`pace: 'turns'`), starting with core's `firstSeat`, so the Tide plays one turn after each of mine and
not all thirteen at once (4.2: the Tide itself asks for it with its very first move). Solo is private, works offline, and records a personal
best (5.2).

### 2.3 Duet (rider)

One card, alternate turns, starting with `firstSeat`. Whoever is to move rolls from their own stream; the partner
watches live or gets a normal "your turn". The first seat plays 7 turns, the other 6. The outcome is `together` with
tier 0–3 (4.7). Holding advice is a conversation, not a feature: the notes and reactions of the shell are enough.

---

## 3. Screens and flows

`TableGameScreen` (shell) owns the lobby, new-match sheet, match frame, turn bar, Catch-up, move log, rules sheet and
result card. This module supplies the `View`, `def.ts` and a small personal-best keeper.

### 3.1 Root

```tsx
// App.tsx
export default function App() {
  return <TableGameScreen def={def} />;
}
```

One `def` for every mode. (Practice games are created from the lobby and the new-match sheet too, so a second `def` chosen by
route would miss them.) No routes of our own.

### 3.2 New-match sheet

Shell-owned. It shows the preset card "Classic: thirteen drawers", Head Start "20 points", and a note field. "Who
starts" has no meaning in a Duel, so `layout.hideWhoStarts` hides it; Solo uses the shell's default. There are no Our Rules switches in v1 (`ruleSpecs: []`).

### 3.3 The match View at 360 × 640

The shell leaves about 328 × 436 px. The View is one column that fits without scrolling:

```
┌──────────────────────────────────────────────┐
│ 🟠 Robin 96 · 6 drawers left      ⚁⚄⚄⚀⚂  ⌄ │  PartnerStrip      36
├──────────────────────────────────────────────┤
│   ┌──┐  ┌──┐  ┌──┐  ┌──┐  ┌──┐               │
│   │⚅ │  │⚅ │  │⚁ │  │⚅ │  │⚂ │               │  DiceTray         83
│   └──┘  └──┘  └──┘  └──┘  └──┘               │
│   held  held        held                     │
│ [            ⚄  Roll · 1 left            ]   │  RollButton       52
│   Three alike would score 23                 │  status line      18
├──────────┬──────────┬──────────┬─────────────┤
│ Ones     │ Twos     │ Threes   │ Fours       │
│ 0      3 │ 2        │ 3        │ 12        8 │  drawers       4 × 52
├──────────┼──────────┼──────────┴─────────────┤        + 3 × 5 gaps
│ Fives    │ Sixes    │ Bonus  12 / 63  on pace│
│ 0     15 │ 18       │ ▓▓▓░░░░░░░░░       +35 │
├──────────┼──────────┼──────────┬─────────────┤
│ Three    │ Four     │ Full     │ Short run   │
│ alike 23 │ alike  0 │ house  0 │ 30          │
├──────────┼──────────┼──────────┼─────────────┤
│ Long run │ Five     │ Anything │ Total       │
│ 0     40 │ alike  0 │ 23       │ 42          │
└──────────┴──────────┴──────────┴─────────────┘
   shell: caption · turn bar with [Undo] [Score it]
```

Heights 36 + 83 + 52 + 18 + 223, with four 6 px gaps: 436 px. `layout.minViewPx` is 436. On taller phones the drawers
grow to at most 64 px and the spare room goes above the tray. From 480 px width the column is centred, 440 px at most.

**Tray.** `<DiceTray>` with my committed dice. Before my first roll of a turn it shows five `BLANK` dice. After a roll
every die is selectable; a tap toggles its hold. After the third roll nothing is selectable, and a tap calls
`why("Three rolls is the lot. Pick a drawer.")`.

**Roll button.** `<RollButton left={3 − rolls}>`, label "Roll" for the first roll and "Roll · 2 left" after it.
`caption={false}`; the kit's "A roll can't be taken back." appears in our status line before a member's first re-roll
of a match instead. Disabled with all five dice held (status line: "All five are staying put. Pick a drawer.").

**Status line.** One line, 13 px, `aria-live="off"` (the live region is separate, section 9). First match wins:

1. Offline in a partner match: `DICE_COPY.offline`.
2. A drawer is chosen: "Full house for 25" / "Nothing for Long run. That's a zero." / with the bonus:
   "Sixes for 24. That lands the bonus!"
3. Five dice held; or no rolls left: "Pick a drawer for these."
4. After a roll that newly fits a lower drawer worth 25 or more: "That's a full house." (best one only)
5. The chase line (4.9), when there is one.
6. Before the first roll: "Turn 5 of 13".

**Drawers.** Each is a button at least 77 × 52 px: label at the top left, a tiny pattern mark (6.4) at the top right,
my number at the bottom left in the display font, the partner's number small at the bottom right with their seat
marker. States:

| State | Looks like |
|---|---|
| open, before a roll | closed drawer front, small pull knob, no number |
| open, with dice | what the current dice would score, muted italic; 0 is fainter still |
| open and chosen | lifted 2 px, accent ring, number in full colour |
| filled, more than 0 | drawer pushed in, number in ink |
| filled with 0 | drawer pushed in, a small sleeping limpet beside the 0 |
| just scored | 350 ms slide-in, thunk |

Tapping an open drawer before the first roll calls `why("Roll first, then choose.")`. Tapping a filled one calls
`why("That drawer is full: 12 in Fours.")`.

**Bonus drawer** (double width, not a button): "n / 63", a bar, "+35", and the pace word: compare my upper sum with
three of a kind for each upper drawer already filled. Difference 0 is "on pace", positive "4 ahead", negative "6
short". When 63 can no longer be reached: "out of reach", muted, no icon. When earned, a tiny bunting drops across it.

**Total** (not a button): my running total including bonus and Head Start.

**Partner strip.** Seat marker, name, total, "6 drawers left" (or "finished"), and five 18 px dice showing their
current throw (blank between turns). Tapping it opens the **Both cards** sheet (3.4). While it is my partner's roll
that is being played back, the strip grows to 56 px as an overlay (nothing below moves), their mini dice flicker and
settle, and a line reads "Robin kept 5 and 5" or "Robin put 25 in Full house".

### 3.4 Both cards sheet

A `Sheet` titled "Side by side", opened from the strip and from the Total drawer:

- `ScoreSheet` with one row per drawer, my column first, then theirs; bonus, Head Start (only when used) and total.
- **Turn ribbon** below: one row per turn number, mine on the left and theirs on the right, each with five 16 px dice
  faces, the drawer label and the points, from `state.log`. Rows neither of us has reached are not drawn.
- `RollsButton` (dice kit) for every roll so far, loaded with `session.history()` when tapped.

Empty state, before anybody has scored: "Two empty chests. Give the dice a shake."

### 3.5 The flow of a turn

1. **Roll.** First roll: no holds possible. The dice wobble while the write is in flight, then tumble.
2. **Hold and re-roll**, or not. Holds are local. After a re-roll the holds I had stay on, so keeping three sixes
   across two rolls takes three taps, not six.
3. **Choose a drawer** at any time after the first roll. Another tap moves the choice; the same tap clears it. Choosing
   does not disturb holds, and rolling clears the choice.
4. **Score it** in the shell's turn bar commits. It is disabled while no drawer is chosen.
5. The tray goes blank and Roll is ready for the next turn at once. In a Duel I can play on; in Solo the Tide goes.

Scoring can be undone through the shell until my partner has looked, until either of us commits again, or until I roll
again. Undo brings back the same dice with the same number of rolls left; it can never give a different roll.
A roll can never be undone.

### 3.6 Playback rules for the View (binding)

The View keeps its own display state. `view` is never copied blindly into the tray.

```ts
interface Local {
  shown: [Hand, Hand];                 // the hands on screen
  held: boolean[];                     // my holds, five entries
  chosen: Box | null;
  pending: { keep: Keep; rolls: number } | null;   // my roll that is on its way; rolls = count before it
}
```

- **No value before it is final.** `session.view` includes my unsent move, and since held dice do not influence the stream
  (4.3), a player who saw it could change their holds with knowledge of the next dice. The shell therefore holds back a
  revealing move of mine: the `view` prop stays old and `playing` stays null until the server has accepted it. Use only the
  `view` prop, **never `session.view`**. When I press Roll, set `pending` and call `propose(move, { direct: true })`. While
  `pending` and `session.busy`, pass `shaking` to the tray with the **old** dice. When my roll arrives in `playing`, tumble to
  the dice of its event; on `onSettled`, set `shown`, clear `pending`, call `onPlayed`. If `busy` turns false, nothing is
  playing and `rolls` in `view` has not grown, the roll did not happen: stop shaking, clear `pending`, keep dice and holds.
  In Solo the write is local, so the tumble starts at once.
- The shell's watchdog may end the batch early. Then `shown` simply follows `view`. `onPlayed` is called at most once per batch.
- **Offline.** In a partner match, when `session.online` is false, Roll is disabled and the status line shows
  `DICE_COPY.offline`. If the connection drops during the write, the shell puts the roll back into `proposed` and would send it
  by itself later, unseen. The View calls `cancel()` when it finds a roll there: the tray stops shaking, the holds stay, and
  pressing Roll again gives the same dice. Solo rolls never depend on the connection.
- Scoring offline follows the shell's normal held-move behaviour.
- **Partner events** (`seat !== me`): in a Duel they always play in the strip. While my own card is open the shell **absorbs**
  live partner commits: `view` changes at once and `playing` stays null. So the strip animates from the difference between
  its last shown hand and `view.hands[other]` / new `log` entries, and only uses `playing` (and calls `onPlayed`) in Catch-up
  and after my card is full. A roll takes 450 ms, a score 500 ms, divided by the comfort speed; if a newer commit arrives
  meanwhile, jump to it. My dice, holds and choice are untouched. In Duet and Solo the
  other side's turn plays in the main tray; the Tide's tumbles run at double speed when the comfort speed is 0.5 or 1.
- **Reconcile.** When nothing is playing and nothing is pending, `shown` follows `view.hands`. If my `rolls` or `dice`
  changed that way (undo, second device, reload), set `held` from the last roll's `kept` and clear `chosen`.
- `proposed` turns `null` as soon as **Score it** is pressed, before the server answers. Decide when `session.busy` is false and
  `interactive` is true: my log has not grown and `proposed` is still null (Undo in the bar, or a refused move) → clear `chosen`
  and keep the holds; `proposed` is back as a score (held offline) → set `chosen` to its box.
- **Hint** (`hint` prop, from the shell's Solo lamp): a roll sets `DiceTray`'s `glow` on the dice to keep and puts a soft
  glow on Roll; a score makes that drawer glow. It never changes holds or choice. Ignore a `turns` hint.
- A `turns` event (4.2) has no motion: call `onPlayed` at once.
- With comfort speed `'off'` or reduced motion the dice kit cross-fades; the same rules hold.

### 3.7 End of a match

The shell's result card shows the outcome, `scoreLines`, luck and feats. Behind it the View switches to the finished
layout: no tray and no Roll button, both totals large, the turn ribbon open, and one **moment line** (4.10). A new
personal best adds a row "Your best card yet: 268".

### 3.8 Loading, empty and error states

| State | What shows |
|---|---|
| match loading | tray with five blanks and the drawer grid as skeletons, same heights (no jump) |
| solo loading | the same; ready in one frame from the local cache |
| no partner yet | the shell offers the Tide; Duel is not startable |
| match missing, corrupt or older rules | shell's error screen; the View is not mounted |
| personal best not loaded or failed | the best row is simply absent |
| history fails in the rolls sheet | "Couldn't fetch the rolls just now." with Try again |

---

## 4. Rules and mechanics

### 4.1 Turn

A player's turn: roll all five dice; then up to twice, keep any of them and roll the others again; then enter the dice
in one open drawer, for its points or for zero. Scoring after the first or second roll is allowed. Any open drawer may
be chosen, even for zero. A filled drawer never changes. The card is full after 13 turns (7 on Lower Deck).

### 4.2 State and setup

```ts
export type Box = 0|1|2|3|4|5|6|7|8|9|10|11|12;     // fixed for ever; index = stored meaning
export type Keep = string;                         // five characters '0'|'1' in slot order, '1' = kept
export interface YachtRules { card: 'full' | 'lower'; play: 'duel' | 'duet' }
export interface Hand { dice: number[]; rolls: 0|1|2|3; kept: Keep }   // [0,0,0,0,0] while rolls is 0
export type Entry = [seat: Seat, box: Box, dice: number, points: number];        // dice as digits: 56536
export interface YachtState {
  v: 1;
  card: 'full' | 'lower';
  play: 'duel' | 'duet';
  pace: 'free' | 'turns';
  first: Seat;
  cur: [SeedCursor, SeedCursor];                   // one stream per seat
  hands: [Hand, Hand];
  cards: (number | null)[][];                      // 13 entries each; two cards, or one in a Duet
  log: Entry[];                                    // in order of scoring
  extra: [number, number];                         // Head Start points
}
export type YachtMove = { t: 'roll'; keep: Keep } | { t: 'score'; box: Box } | { t: 'turns' };   // 'turns': see Solo pace
```

| Box | Label | Box | Label |
|---|---|---|---|
| 0–5 | Ones, Twos, Threes, Fours, Fives, Sixes | 9 | Short run |
| 6 | Three alike | 10 | Long run |
| 7 | Four alike | 11 | Five alike |
| 8 | Full house | 12 | Anything |

`setup(rules, seed, ctx)`: missing rule keys default to `{ card: 'full', play: 'duel' }`; `cur[i] = fork(seed, 'seat' + i)`;
hands `{ dice: [0,0,0,0,0], rolls: 0, kept: '00000' }`; every card entry `null` (on Lower Deck boxes 0–5 stay `null`
and are never open); `extra` is `[0, 0]`, plus 20 for `ctx.headStart.forSeat` when `optionId` is `'plus-20'` and the
game is a duel; `first = ctx.firstSeat`; `pace: 'free'`.

**Solo pace.** Core's bot pump plays whenever the Tide may move, so with `'both'` the Tide would run through its whole
card. `setup` cannot see the mode, so the Tide says it itself: the move `{ t: 'turns' }` changes `pace` from `'free'` to
`'turns'`. It is legal in a Duel while `pace` is `'free'` and the mover has `rolls === 0`; it touches no dice, card or cursor.
The Tide's policy returns it whenever it is legal, which is its first decision of every Solo match, before I can finish a turn.
If I have already rolled when it lands and the Tide starts, my dice wait for me. The View never offers or proposes it, so partner
matches keep the free pace. If core one day adds `mode` to `SetupContext` (ask A3), `setup` can choose instead.

### 4.3 Dice

All dice come from the dice kit: the first roll is `rollDice(cur[seat], 5)`, a re-roll is
`rerollUnheld(cur[seat], dice, held)`. The new cursor goes back into `cur[seat]`. Fresh values fill the free slots from
left to right. The next values in the stream are the same whatever is held; only their slots and number differ.
Nothing is balanced, softened or re-rolled behind the scenes, for anyone, including the Tide.

### 4.4 Points

`points(dice, box)`, with `c[f]` the number of dice showing `f` and `sum` the total of all five:

| Box | Points |
|---|---|
| 0–5 | `c[box + 1] × (box + 1)` |
| 6 Three alike | `sum` if any `c[f] ≥ 3`, else 0 |
| 7 Four alike | `sum` if any `c[f] ≥ 4`, else 0 |
| 8 Full house | 25 if one face shows exactly three and another exactly two, else 0 |
| 9 Short run | 30 if four consecutive faces are present, else 0 |
| 10 Long run | 40 if five consecutive faces are present, else 0 |
| 11 Five alike | 50 if one `c[f]` is 5, else 0 |
| 12 Anything | `sum` |

Runs look at the **set** of faces, so 1-2-3-3-4 is a short run; a long run also counts as a short run. **Five alike is
not a full house**; it does count in its upper drawer, Three alike, Four alike and Anything. There is no joker rule and
no extra bonus for a second five alike.

`upper(card)` = boxes 0–5. `bonus(card)` = 35 when `upper ≥ 63`, else 0. `total` = all boxes + bonus + `extra`. The
bonus appears in the total the moment 63 is reached. Highest possible: 375 on the full card, 235 on Lower Deck.

Test table for `points` (dice as digits, boxes 0 to 12):

| Dice | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 11111 | 5 | 0 | 0 | 0 | 0 | 0 | 5 | 5 | 0 | 0 | 0 | 50 | 5 |
| 66655 | 0 | 0 | 0 | 0 | 10 | 18 | 28 | 0 | 25 | 0 | 0 | 0 | 28 |
| 22244 | 0 | 6 | 0 | 8 | 0 | 0 | 14 | 0 | 25 | 0 | 0 | 0 | 14 |
| 22225 | 0 | 8 | 0 | 0 | 5 | 0 | 13 | 13 | 0 | 0 | 0 | 0 | 13 |
| 34561 | 1 | 0 | 3 | 4 | 5 | 6 | 0 | 0 | 0 | 30 | 0 | 0 | 19 |
| 12346 | 1 | 2 | 3 | 4 | 0 | 6 | 0 | 0 | 0 | 30 | 0 | 0 | 16 |
| 33456 | 0 | 0 | 6 | 4 | 5 | 6 | 0 | 0 | 0 | 30 | 0 | 0 | 21 |
| 11234 | 2 | 2 | 3 | 4 | 0 | 0 | 0 | 0 | 0 | 30 | 0 | 0 | 11 |
| 12345 | 1 | 2 | 3 | 4 | 5 | 0 | 0 | 0 | 0 | 30 | 40 | 0 | 15 |
| 23456 | 0 | 2 | 3 | 4 | 5 | 6 | 0 | 0 | 0 | 30 | 40 | 0 | 20 |
| 12356 | 1 | 2 | 3 | 0 | 5 | 6 | 0 | 0 | 0 | 0 | 0 | 0 | 17 |
| 65465 | 0 | 0 | 0 | 4 | 10 | 12 | 0 | 0 | 0 | 0 | 0 | 0 | 26 |

### 4.5 Whose move

Let `done(i)` be the number of `log` entries of seat `i`, and `need` 13 or 7.

- **Duel, `free`:** both cards open → `'both'`; one full → the other seat; both full → `null`.
- **Duel, `turns`:** the seat with fewer finished turns; equal → `first`; both full → `null`.
- **Duet:** `log.length` even → `first`, odd → the other seat; card full → `null`.

`legalMoves(s, seat)` is `[]` when the seat is not to move. Otherwise, in this order:

- `rolls === 0`: `{ t: 'roll', keep: '00000' }`, then `{ t: 'turns' }` in a Duel with `pace: 'free'`.
- `rolls` 1 or 2: the 31 rolls from `'00000'` to `'11110'` in binary order, then `{ t: 'score', box }` for each open
  box in ascending order.
- `rolls === 3`: the scores only.

### 4.6 `apply`, events, undo, text

| Move | Effect | Events |
|---|---|---|
| roll | new dice, `kept = keep`, `rolls + 1`, cursor advanced | `rollEvent(seat, dice, kept)` from the dice kit; `kept` omitted on the first roll |
| score | card entry set, entry logged, hand reset to blank | `{ t: 'score', seat, box, dice, points, bonus?: true }`; `bonus` when this entry brings `upper` from below 63 to 63 or more. If the card is now full also `{ t: 'full', seat, total }` |
| turns | `pace` becomes `'turns'`, nothing else | `{ t: 'turns', seat }` |

- `reveals(s, m)` is `m.t === 'roll'`.
- `forced` is **not** implemented. The first roll of a turn is the only real move, but pressing the button is the fun,
  and automatic moves would not count towards core's commit floor.
- `encode`: roll → `r` + keep (`r01101`); score → `s` + box (`s8`, `s12`); turns → `t`. `decode` reverses it and throws on anything else.
- `scores(s)`: both totals; in a Duet the shared total twice.
- `apply` throws `IllegalMoveError` with these lines, and `explainIllegal` returns the same ones (`null` for a legal move):

| Attempt | Line |
|---|---|
| first roll with a die kept | "Nothing to keep yet. Give all five a roll." |
| roll with all five kept | "All five are staying put. Pick a drawer." |
| fourth roll | "Three rolls is the lot. Pick a drawer." |
| score before rolling | "Roll first, then choose." |
| score in a filled drawer | "That drawer is already full." |
| upper drawer on Lower Deck | "Only the lower drawers are in play." |
| `turns` when it is not legal | "You're already taking turns." |
| seat not to move, card full | "Your card is full. Lovely work." |
| seat not to move otherwise | "Not your go just yet." |

`describe(e, names)`: roll → `describeRoll(name, dice, kept)`; score → "Sam put 25 in Full house." / "Sam gave up Long
run." for 0 / with `bonus`: "Sam put 24 in Sixes and landed the bonus."; turns → "The Tide suggests taking turns, one each."; full → "Sam's card is full: 188." In a Duet:
"The card is full: 197."

### 4.7 Outcome

`null` until every card in play is full.

- **Duel:** higher total → `{ kind: 'win', winner, reason: 'points', margin, value: winner's total }`; equal →
  `{ kind: 'draw', reason: 'level' }`.
- **Duet:** `{ kind: 'together', reason: 'points', score, tier }`, tier 3 at 300 or more, 2 at 250, 1 at 200, else 0.
- "Call it", agreed draws and calling off are core's; the View must cope with `session.outcome` set and a card not full.

How often one careful player reaches the Duet targets **(measured)**, using the bot levels as stand-ins: 200 in 55 %
(Swell) to 82 % (Surge) of cards, 250 in 10 % to 38 %, 300 in 1 % to 7 %. The top Pearl is meant to be a story.

### 4.8 Head Start

One option: `{ id: 'plus-20', label: '20 points', apply: () => ({}) }`; the engine reads it from `ctx` (4.2). Between
equal players (two Swell cards) 20 points lift the chance of winning from about even to about 67 % **(measured)**. The
points show as their own row and in the total from the start.

### 4.9 Chase line (`chase(state, me)`, pure)

`maxLeft(card)` = the best possible points of the open boxes (upper `5 × face`; 30, 30, 25, 30, 40, 50, 30 for boxes
6–12) plus 35 if the bonus is not yet earned and `upper + Σ 5 × face of open upper boxes ≥ 63`.

Only in a Duel with `pace: 'free'`, when the partner's card is full and mine is not:

| Case | Line |
|---|---|
| I am ahead | "You're past Robin's 214. The rest is gravy." |
| exactly level | "Level with Robin's 214. Any point does it." |
| behind and `need = theirs − mine + 1 ≤ maxLeft` | "Robin finished on 214. 37 more puts you in front." |
| behind and out of reach | "Robin finished on 214. See how close you can get." |

### 4.10 Moment line (`moment(state)`, pure, deterministic)

One line for the finished layout; the first that applies:

1. Both put the same points above 0 into the same box on the same turn number: "Turn 6: great minds. Both of you, Fours, 12."
2. A five alike scored 50: "Turn 9 was the one: five fours for Robin."
3. The margin is 10 or less: "Nine points in it. One kinder die would have done."
4. The bonus was earned by exactly one player and is larger than the margin: "Sam's bonus made the difference."
5. Otherwise the single highest-scoring entry (earliest on ties): "Best drawer of the day: Long run, 40, on turn 7."

Rule 3 spells numbers up to ten in words; a margin of one reads "One point in it." and a draw reads "Dead level. What are
the odds?" (rule 3 variant).

### 4.11 The Tide (`bot.ts`)

One decision is an exact calculation, not a search with playouts, and takes a few milliseconds.

**Tables, built once per worker:** the 252 sorted results of five dice; the 462 collections of 0–5 kept dice; for every
collection the probability of each final result (4,368 pairs in total); for every result the collections that can be
kept from it.

**Value of a drawer** for final dice `d`: `worth(d, b) = points(d, b) − par[b] + pull(d, b)`.

```
par  = [2.5, 4.5, 7, 9.5, 12.5, 15,  20, 11, 18, 29, 26, 12, 25]      // boxes 0..12
pull = 0.9 × (points(d, b) − 3 × (b + 1))   for b ≤ 5 while my upper sum is below 63, else 0
```

`par` is what the drawer usually brings, so a 0 in Ones costs little and a 0 in Long run costs a lot. `pull` values
progress towards the bonus. Then work back:

```
V0[d]    = max over my open boxes b of worth(d, b)
keep1[k] = Σ probability(k → d) × V0[d]          // one roll left
V1[d]    = max(V0[d], max over k kept from d of keep1[k])
keep2[k] = Σ probability(k → d) × V1[d]          // two rolls left
```

The policy returns a scored list for `ruleBased`: every open box with `20 × worth`, and, while rolls are left, every
**distinct** collection that can be kept (the first mask in binary order stands for it, never all five) with
`20 × keep`. Before the first roll it returns a bare move (no slips): `{ t: 'turns' }` when that is legal, else the roll.

| Level | Rules | Tuning over the kit defaults | Mean total, full card (measured) | Lower Deck |
|---|---|---|---|---|
| Ripple | `par` all 0, no pull | thinkMs [250, 500] | 160 | 90 |
| Swell | `par`, no pull | thinkMs [250, 500] | 203 | 126 |
| Surge | `par` and pull | thinkMs [200, 450] | 237 | 137 |

Standard deviations are about 31, 33 and 40. Surge beats Swell in roughly 74 % of matches and Swell beats Ripple in
83 %. For reference, perfect play of this card averages 245.87 (Lower Deck 139.97): the strongest level is close to
perfect, and says so.

`spec.strategy` is a record of three `ruleBased` strategies with these `describe` lines: Ripple "Takes the points in
front of it."; Swell "Knows what each drawer is usually worth."; Surge "Weighs every drawer and chases the bonus."
`disclosures.ripple`: "Never saves a good drawer for later." `disclosures.all`: "Rolls the same fair dice as you."

A Tide turn takes about 4–5 s at normal speed including tumbles.

---

## 5. Data model

### 5.1 Matches (written by core, not by this module)

| Collection | Content | Private | Write |
|---|---|---|---|
| `table-yacht.matches/{matchId}` | core's match document, `table.game` is the plain `YachtState` | no | compare-and-set per roll, score, undo |
| `table-yacht.turns/{matchId}.{nnnn}` | one document per commit, `move` as in 4.6 | no | with the match commit |
| `table-yacht.solo/{memberId}.main` | core's solo document | yes | local-first, works offline |
| `table-core-kit.*` | results, index, rules, comfort | no | core |

A finished Classic state is about 800 bytes of JSON **(measured: 783)**. A Duel is 52 to 104 commits; the golden one has 99.

### 5.2 Personal best (written by this module)

```ts
// table-yacht.best/{memberId}      PRIVATE (created with { private: true })
interface BestDoc { v: 1; full?: BestCard; lower?: BestCard }
interface BestCard { best: number; at: number; matchId: string }
```

- Counts any finished card of my own in a Duel or Solo match, **without** Head Start points. A Duet card does not count.
- `keepBest(state, me, matchId)` runs once from an effect when `phase === 'over'` and my card is full. Read the loaded
  document, compute `mergeBest(old, mine)` (pure: higher total wins, ties keep the older) and write only if it changed,
  as a plain `db.merge` with `{ private: true }`. Plain writes work offline; writing a maximum is safe to repeat.
- "Your best card yet" shows when the stored `matchId` is this match, so it survives a reload of the result screen. It
  is not shown for a member's very first card, which reads "First card on the shelf: 188."
- Known limit: two devices of one member finishing cards offline may leave the lower one until the next finished card.
- My partner never receives it. Total size under 200 bytes.

### 5.3 Local only

Holds not yet rolled, the chosen drawer, open sheets. A reload restores holds from `hand.kept`; the choice is lost.
No channels, no increments, no notifications of our own, no housekeeping.

---

## 6. Content needed

All strings live in `content.ts`. Tone: warm, dry, short; the dice misbehave, never the person. No "you lost".

### 6.1 Rules pages (five; title ≤ 32, body ≤ 320 characters)

1. **Five dice, three rolls** — "Roll all five. Tap the ones you like to hold them, then roll the rest. You get three
   rolls a turn, and you can stop sooner." Demo: tray with three held sixes and two loose dice.
2. **Thirteen drawers** — "Put each result in one empty drawer. Every drawer is used once, so a bad roll has to go
   somewhere. A zero is allowed, and sometimes wise." Demo: four drawers, one with a sleeping limpet.
3. **What goes where** — "• Ones to Sixes: add up that face\n• Three and four alike: add up all five dice\n• Full house
   25 · Short run (four in a row) 30\n• Long run (five in a row) 40 · Five alike 50\n• Anything: add up all five".
4. **The bonus** — "Reach 63 in Ones to Sixes and 35 points drop in. Three of each face gets you there exactly. The
   meter tells you whether you're on pace." Demo: the bonus drawer at 48.
5. **Your own pace** — "You each have your own card and your own dice. Play one turn or all thirteen; nobody has to
   wait. The higher total wins when both cards are full. Five alike isn't a full house here, and there are no jokers."

### 6.2 Preset and strip copy

| Where | Text |
|---|---|
| preset `classic` | "Classic" / "Thirteen drawers each, whenever you like." |
| preset `quick` | "Lower Deck" / "Just the seven tricky drawers. Five minutes." |
| preset `duet` | "Duet" / "One card, turn about. Light the lantern at 200." |
| strip, playing / finished | "6 drawers left" / "finished" |
| Tide's strip, solo, with a best stored | "The Tide 96 · your best 241" |

### 6.3 Status lines after a roll (writer supplies 4 per row; examples)

| Trigger | Examples |
|---|---|
| short run | "Four in a row." · "That's a short run." |
| full house | "A full house. Kettle on." |
| long run | "Five in a row. Very tidy." |
| five alike | "Five alike! Don't touch anything." · "All five. You both saw that." |
| nothing worth 15 or more on the last roll | "Well. That's a selection." · "The dice are having a day." |

Pick by `(log.length + seat) % 4`, so both phones say the same thing. The last row shows at most twice per card.

### 6.4 Pattern marks

Small inline SVGs drawn with `currentColor`, 14 px: boxes 0–5 a pip face (`PipFace`); three dots; four dots; a 3 + 2
group; four rising bars; five rising bars; a ring of five dots; a wavy line for Anything. Also one sleeping limpet.

### 6.5 Coach lines (shell learner hints, first match only)

"Tap a die to hold it. It stays while the others roll." · "The faint numbers are what each drawer would pay." ·
"Stuck with nothing? Ones is a cheap place to hide it."

---

## 7. Rewards, notifications, feed, stats

The module calls no reward, feed, stats or notification service. `scoreLines`, `luck` and `feats` feed core's pipeline.

### 7.1 Rewards (weight 2, paid by core)

| Event | Shells each | Pearls | Bond XP |
|---|---|---|---|
| Duel finished, win, lose or draw | 8 | none | 10 |
| first finished partner match (Table Passport stamp) | 10 | 1 | 20 |
| Duet, 200 or more / below 200 | 4 / 2 | 1 at 300 or more, first of the day | 10 / 4 |
| Solo finished | 1, at most 5 a day across the table | none | none |

Core pays only when each partner made at least `minCommitsEach` moves themselves (catalog: 13). A Classic card is at
least 26 commits and Lower Deck at least 14, so both always qualify. In a Duet the second seat has six turns and may
need only 12; ask A4 lowers the floor to 12 before Duet ships.

### 7.2 Notifications

One "your turn" item when a Duel is created, and core's "over" item when it ends. Nothing in between: finishing my card
does not ping my partner. In a Duet core sends its normal "your turn" per turn.

### 7.3 `scoreLines`

"Ones to Sixes" · "Upper bonus" · "Three and four alike" · "House and runs" · "Five alike" · "Anything" · "Head Start"
(only when used). Lower Deck leaves out the first two. Golden Duel D1: 43/70, 0/35, 25/45, 95/95, 0/0, 25/24.

### 7.4 Feats, in this order

| id | Condition | Line | feed |
|---|---|---|---|
| `five-alike` | 50 in box 11 | "Five alike, with fours" | true |
| `three-hundred` | card total without Head Start ≥ 300 | "A 300-point card" | true |
| `upper-bonus` | bonus earned | "Landed the upper bonus" | false |

`seat` is the owner; the winner's feats come first within each id; in a Duet `seat` is left out. An unfinished card
gives no feats.

### 7.5 Luck and stats

`luck: (turns, _final, names) => luckReport(collectRolls(turns), { lines: ['mean', 'best', 'hot'], names })`; the shell passes
the names. Stats are core's: played, wins, draws, own score, solo
per level apart. Core also files "first" and "second" seats, which mean nothing in a Duel; our screens never show them.

---

## 8. Juice and delight

Everything obeys the comfort speed, reduced motion and the device's sound and haptics settings.

| Moment | What happens |
|---|---|
| Roll pressed | the dice kit's rattle and wobble until the write is confirmed, then the staggered tumble (about 780 ms) |
| hold / release | the kit's lift, click and light haptic |
| values change after a roll | preview numbers count to their new value in 200 ms; drawers that just became worth 25 or more give one small wiggle, left to right |
| Score it | the dice slide down into the drawer (300 ms), it shuts with `sfx.play('place')`, the total counts up |
| zero | the drawer shuts softly, a limpet settles on it and yawns; no failure sound |
| bonus reached | the bar fills, bunting drops, `sfx.play('success')`, medium haptic |
| five alike rolled | the five dice hop one after another and `sfx.play('match')`; the drawer glows until something is chosen |
| five alike scored | `celebrate()` from `@/core/fx`, once per match and side, then it is over in 1.2 s |
| third roll begins | the tray leans 2° and the status line falls silent, for a breath of suspense |
| last drawer | "Last one." in the status line; closing it turns the chest into the finished layout |
| both cards full | shell result; `win` or `coin` sound as the shell decides, never `lose` |

The partner strip is where the company is: Robin's mini dice rattle while they roll, and a five alike there makes the
strip hop once. Reactions from the shell attach to a scored drawer in the move log.

What keeps it interesting: the ribbon's same-turn comparison, the private best, the chase line, three honest Tide levels,
and the riders Lower Deck and Duet, which use the same dice for a different mood.

---

## 9. Accessibility and settings

- Every die, drawer and button is at least 44 × 44 px (dice 57 px, drawers 77 × 52 px at 360 px).
- Drawer names: "Full house, open, would score 25" · "Fours, 12. Robin has 8." · "Long run, given up, 0". The chosen one
  has `aria-pressed="true"`.
- One polite live region: "You rolled 5, 5, 6, 1 and 6. Best open drawer: Anything, 23." after `onSettled`, and one line
  per scored drawer. Partner events are announced from the strip at most once per commit. `DiceTray announce` stays off
  so nothing is read twice.
- Keyboard: Tab to the dice group (arrows and Space from the kit), Roll, then the drawer grid (arrow keys, Enter
  chooses), then **Score it**. Focus stays on Roll after a roll and returns to Roll after scoring.
- Never colour alone: held dice lift and carry the word "held"; zero has the limpet; the seats use their marker shapes.
- Text scales to 130 % without clipping; labels wrap to two lines ("Three alike"), and rows then grow and the page scrolls.
- Reduced motion: no tumble, hop, lean or slide; cross-fades only. Information never exists only in motion.
- Dark and light themes use semantic tokens only. The wood look is two token-mixed tones, no bitmap.
- Settings are the shell's comfort sheet: speed, dice style, numerals on dice, learner hints, left-handed. None of our own.
- No clocks anywhere.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs table-yacht` is clean and every test in 11.4 passes.
2. All 156 values of the points table and the golden games D1, L1 and T1 match exactly.
3. **Two-phone scenario.** Sam starts a Classic Duel while Robin's app is closed. Robin gets exactly one "your turn"
   item. Sam plays three turns alone; no phone is blocked. Robin opens the match, sees Sam's last turn in the strip
   during Catch-up, and plays all thirteen turns. Sam sees "Robin finished on N" and the chase line, fills the last ten
   drawers, and both phones show the same totals and result. Each partner receives 8 Shells once, also after a reload.
4. Both phones press Roll in the same second, ten times in a row: every roll is stored, nobody sees an error, and
   neither player's dice, holds or chosen drawer change because of the other.
5. The dice each seat gets do not depend on the order in which the partners play (unit test and D1 interleaved).
6. While a roll's write is in flight, the new values are nowhere in the DOM. If the write fails, the old dice and holds
   are back, and pressing Roll again gives the value the stream had all along.
7. Offline in a partner match, Roll is disabled with the offline line. In Solo, a whole match can be played offline.
8. Reloading, or opening the match on a second device, in the middle of a turn restores dice, rolls left and last holds.
9. A scored drawer can be undone until the partner has looked or anybody commits; the same dice and rolls left come
   back. A roll can never be undone.
10. Every open drawer previews exactly the points it then receives. Scoring always takes two steps: drawer, then **Score it**.
11. The bonus appears at 63 and not at 62, in the total, the meter and the result lines.
12. Five alike previews 0 in Full house and the correct sum in Three alike, Four alike and Anything.
13. In Solo the Tide plays one turn after each of mine, never two in a row; a Tide turn takes 6 s or less at normal speed.
14. Over 500 simulated cards per level the Tide's means are within 10 points of 160, 203 and 237, in that order.
15. The personal best rises only for a higher own card, ignores Head Start points, survives offline play, and is not
    visible on the partner's phone.
16. "Call it" with half-filled cards shows the finished layout without a crash and without feats.
17. At 360 × 640, both themes: strip, tray, Roll, all drawers and the turn bar are visible without page scroll and
    nothing overflows sideways; checked on screenshots, also at 390 × 844.
18. A full turn can be played by keyboard and screen reader; each roll is announced once.
19. Reduced motion and speed `off` show no tumble; sound and haptics off are silent.
20. The trademarked name, its catchphrase and its scorecard layout appear nowhere in code, copy or art.

---

## 11. Build notes

### 11.1 Size and files

About 1,000 lines of module code, 330 of tests and 90 of e2e.

```
src/features/table-yacht/
  feature.ts        manifest                                                            20
  App.tsx           <TableGameScreen def={def} />                                        6
  def.ts            wiring; the only file that knows every other file                   70
  rules.ts          TableGame: setup, toMove, legalMoves, apply, outcome, text codes   200
  points.ts         points, upper, bonus, total, openBoxes, maxLeft                     70
  story.ts          chase, moment, pace, scoreLines, featsOf, mergeBest                130
  bot.ts            tables, worth, policy, botSpec                                     130
  bot.worker.ts     serveBot(botSpec)                                                    3
  View.tsx          layout, local state and playback (3.6), status line                190
  Drawers.tsx       the drawer grid, bonus meter, pattern marks                        130
  PartnerStrip.tsx  strip and its playback                                              70
  BothCards.tsx     sheet: ScoreSheet, turn ribbon, rolls button; finished layout       90
  best.ts           useBest, keepBest                                                   35
  content.ts        every string                                                       110
  *.test.ts, e2e.play.mjs, README.md
```

`feature.ts`: id `table-yacht`, title "Yacht Dice", tagline "Five dice, thirteen drawers, your own pace.", icon 🎲,
`shelf: 'dice'`, `minutes: [8, 12]`, `soloPlay: 'full'`, `offlineSolo: true`, `needsPartner: false`,
keywords `['dice', 'five', 'roll', 'score', 'run', 'full house']`, `load: () => import('./App')`.

```ts
export const def: TableGameDef<YachtState, YachtMove, YachtEvent, YachtRules> = {
  game, ruleSpecs: [], presets: PRESETS,                    // v1: classic only
  headStarts: [{ id: 'plus-20', label: '20 points', apply: () => ({}) }],
  rulesPages, View, scoreLines, luck, feats: (final) => featsOf(final),
  bot: { connect: () => connectBot(
           () => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
         levels: ['ripple', 'swell', 'surge'], card: (level) => levelCard(botSpec, level), lines: TIDE_LINES },
  coach,
  layout: { multiStep: true, primaryLabel: 'Score it', cellPx: 52, minViewPx: 436, ownSounds: true,
            hideWhoStarts: true, bothStatus: 'Your go. {name} can play too.' },
  comfort: { extra: DiceSkinPicker },
};
```

`coach(view, me)` returns the matching line of 6.5 or null: after a first roll "Tap a die to hold it…"; after a second "The faint
numbers…"; no rolls left and every open drawer worth 0 except Ones to Threes "Stuck with nothing?…".

`multiStep: true` gives the wanted confirm policy in every mode: a chosen drawer is a proposal with **Score it** beside
it, and rolls commit directly because they are proposed with `{ direct: true }`. The shell then skips its own legality
check, so the View only proposes moves found in `legal`.

Build order: `points` and `rules` with tests; `story` and `bot` with tests; Drawers and tray against a fixed state;
playback; both-cards sheet; best; e2e.

### 11.2 `e2e.play.mjs` outline

Set comfort speed to `off` on both phones first; allow 180 s.

1. A: New game → Classic → Start. Expect five blank dice. Roll, `shot('first-roll')`, hold two dice, roll, choose the
   drawer with the highest `data-preview`, `shot('chosen')`, Score it. Expect the number in the drawer.
2. B: open the match, expect A's number small in the same drawer. A and B then press Roll together (`Promise.all`);
   expect both trays filled, `data-rolls="1"` on each, no error text.
3. Both finish their cards with a helper: roll once, take the drawer with the highest `data-preview`, score. B finishes
   first; expect "finished on" on A. `shot('chase')`.
4. Expect the result card on both with equal totals, and the wallet up by at least 8 Shells on each. `shot('result')`.
5. A: Practise against the Tide → Ripple → one turn; expect one filled Tide number within 10 s and Roll enabled again.
   `shot('solo')`.

Attributes: `data-die` with `data-value` and `data-held` (from the kit or a wrapper), `data-rolls` on the tray, `data-box`,
`data-preview`, `data-score`, `data-partner` on drawers.

### 11.3 Golden games

Seed `otter-yacht`. Streams as dice values: seat 0 (`otter-yacht/seat0`) starts `26126 55133 65122 23166 14131`, seat 1
(`otter-yacht/seat1`) starts `53163 23361 66656 14526 51441`. Moves are written per turn; `r00000` starts every turn.

**D1, Classic Duel, first seat 0.** Expected: cards `[1,6,6,8,10,12,25,0,25,30,40,0,25]` and
`[4,4,12,12,20,18,17,28,25,30,40,0,24]`; totals **188 : 269**; seat 1 wins, reason `points`, margin 81, value 269;
99 commits; final cursors `n` 134 and 114. With Head Start for seat 0 the totals are 208 : 269.

| Turn | Seat 0, after `r00000` | Scored | Seat 1, after `r00000` | Scored |
|---|---|---|---|---|
| 1 | r01001 r11101 s12 | 56536 → 25 | r01001 r01111 s2 | 63333 → 12 |
| 2 | r10101 r01011 s1 | 32122 → 6 | r01110 r11110 s7 | 66664 → 28 |
| 3 | r11000 r11000 s0 | 66231 → 1 | r10010 r10010 s1 | 56252 → 4 |
| 4 | r00010 r01111 s9 | 23142 → 30 | r11100 r11100 s3 | 44452 → 12 |
| 5 | r00110 r10111 s2 | 36443 → 6 | r00000 r10101 s6 | 43424 → 17 |
| 6 | r00001 r01001 s3 | 54264 → 8 | s8 | 11441 → 25 |
| 7 | r01000 r01011 s8 | 35355 → 25 | r01101 r01101 s4 | 25555 → 20 |
| 8 | r01001 r01001 s4 | 65635 → 10 | r10111 r10111 s9 | 22431 → 30 |
| 9 | r11011 s10 | 53642 → 40 | r01000 r01011 s5 | 16466 → 18 |
| 10 | r00100 r01100 s5 | 56614 → 12 | r10110 r10110 s0 | 11112 → 4 |
| 11 | r01001 r01001 s7 | 65345 → 0 | r01111 s10 | 54326 → 40 |
| 12 | r01000 r01000 s6 | 16666 → 25 | r01100 s12 | 46554 → 24 |
| 13 | r01010 r01110 s11 | 13336 → 0 | r00110 r00111 s11 | 44666 → 0 |

Seat 1 passes 63 on turn 9 (upper sum 66), so that score event carries `bonus: true`.

**L1, Lower Deck Duel, first seat 0.** Seat 0: `r01001 r11101 s12`, `r10100 r11011 s7`, `r11000 r11000 s11`,
`r00010 r01111 s9`, `r00110 r10111 s8`, `r10000 r11000 s6`, `r01001 r10111 s10`. Seat 1: `r10010 r10011 s12`,
`r11101 r11101 s7`, `r10010 r10010 s11`, `r11101 s8`, `r01010 r10010 s6`, `r01111 r01111 s9`, `r11101 r01111 s10`.
Expected boxes 6–12: `25,0,0,30,0,0,25` and `18,28,25,30,0,0,21`; totals **80 : 122**; 55 commits.

**T1, Duet, first seat 1** (turns alternate, seat 1 first): `r01001 r01111 s2`, `r01001 r11101 s12`, `r01110 r11110 s7`,
`r10101 r01011 s1`, `r10010 r10010 s0`, `r11000 r11000 s5`, `r11100 r11100 s3`, `r00010 r01111 s9`, `r10100 r11101 s6`,
`r00000 r10111 s11`, `r00000 r00001 s4`, `r01001 r01111 s8`, `r10111 s10`. Expected card
`[0,6,12,12,15,12,17,28,0,30,40,0,25]`, total **197**, tier 0, 51 commits.

### 11.4 Unit tests

- `points`: the table in 4.4; all 7,776 rolls: the result does not depend on dice order, Long run implies Short run,
  Five alike implies Four alike implies Three alike, never both Full house and Five alike.
- `upper`, `bonus`, `total`: three of each face → 63 → bonus; 62 → none; Head Start is not part of `upper`.
- Golden games, plus D1's moves in 50 random interleavings that keep each seat's order: same cards, totals and cursors
  (only the order of `log` differs).
- `toMove` for `free`, `turns` and Duet at every stage; `null` exactly when `outcome` is set.
- `legalMoves` counts before the first roll: 2 in a free Duel, 1 with `pace: 'turns'` and in Duet; 31 + open boxes after one or two rolls; open boxes after three.
- Every line of the illegal table; purity on a deep-frozen state; `encode`/`decode` round trip for all 32 keeps and 13
  boxes and `t`, throwing on `''`, `'r0110'`, `'r11112'`, `'s13'` and `'x'`; `describe` non-empty for every event.
- `reveals` is true for rolls only.
- `turns`: changes only `pace`; refused with `rolls > 0`, in Duet, and twice; legal for either seat. The bot answers a fresh Duel
  with it. A Solo match driven through core's solo session: after it, `toMove` is never `'both'`, with either first seat.
- `fuzzSelfPlay`, 200 games each: Classic Duel `maxCommits: 105`, Lower Deck 57, Duet 52, and Classic with `turns` removed from
  `legalMoves`, so that a whole match at free pace is covered (random play soon picks `turns` otherwise).
  Invariant: number of filled boxes = `log.length`; every total equals the sum over the log plus bonus and extra.
- `story`: `chase` in all four cases and `maxLeft` (empty full card 375, empty Lower Deck 235); `moment` rules 1–5;
  pace words; `scoreLines` of D1; feats of a constructed 300-point card; `mergeBest`.
- `bot`, with noise and slips at 0 (best move): 66662 after one roll, all open → keep the four sixes at every level;
  12345 after one roll → `s10` at every level; 55555 after one roll → `s11`; 23455 after one roll → keep 2, 3, 4, 5;
  44421 after three rolls, all open → Swell `s3`; 12246 after three rolls with only boxes 0 and 11 open → `s0`.
  Also: probabilities of each kept collection sum to 1; the chance of five alike in three rolls when chasing only that
  is 0.0460; legal moves only over 200 random positions per level; `selfPlay` means as in item 14 of section 10.

### 11.5 Kit assumptions, asks and fallbacks

The builder files the asks as `docs/requests/table-yacht--<topic>.md`.

| # | Assumption or ask | Fallback |
|---|---|---|
| A1 | The shell holds my revealing moves back until the server has accepted them. **Built.** A roll whose write lost the connection is still held for later. | `cancel()` it (3.6). |
| A2 | `layout.hideWhoStarts` and `layout.bothStatus`. **Built.** | – |
| A3 | **Ask, core (optional):** `mode` in `SetupContext`. | The `turns` move (4.2). |
| A4 | **Ask, core:** catalog `minCommitsEach: 12` for this game before Duet ships. | Duet ships without the change only if core accepts that a very quick six-turn half is unpaid. |
| A5 | `session.busy` is true from `play` until the server answered. In Solo it may never be seen as true. | Nothing depends on it in Solo. |
| A7 | With `multiStep` and no proposal the disabled primary reads `primaryLabel`. **Built.** | – |
| A8 | Core retries simultaneous commits. | On a refused roll the View keeps dice and holds; the player presses Roll again and gets the same values. |
| A9 | `DiceTray` exposes attributes the e2e script can read. | Wrap the tray and mirror `shown` in a hidden test element without new values while pending. |
| A10 | The catalog lists only presets the def ships; an unknown preset opens Classic. | Note in the README. |

All four kits exist in code now; where this file and a kit disagree, the kit's `index.ts` wins.

### 11.6 Risks

- **Showing a roll too early** (3.6). The one bug that would make the game unfair. Test with a delayed and a failing write.
- **Losing holds** when a partner commit arrives while I am choosing. Test with both phones live.
- **Vertical space** at 360 × 640. If it does not fit, shrink the drawer rows to 48 px, then the strip to 32 px. Never
  drop the previews or let the turn bar cover the bottom row.
- **Long solo waits.** If a Tide turn exceeds 6 s, shorten `thinkMs`, then its tumbles.
- **Scope.** Cut in this order: moment line, count-up of previews, partner-strip flicker, turn ribbon. Never cut the
  playback rules, previews, tests or the offline line.

### 11.7 v1 and later

**v1:** Classic Duel at your own pace; Solo against three Tide levels with a private best; previews, bonus meter, chase
line; Both cards sheet with the turn ribbon; Head Start; luck, feats, five rules pages; the engine for Lower Deck and
Duet with their tests; the two-phone script.

**Riders, if time is left, in this order:**

1. **Lower Deck:** preset `quick`; the grid shows two rows (four drawers, then three and the total); no bonus drawer.
2. **Duet:** preset `duet`; one card, the strip becomes a lantern with three flames at 200, 250 and 300, the partner's
   turn plays in the main tray, needs A4. Closing lines: "197 together. So close to the first flame." ·
   "Two flames. 263 between you."

**Later:** the joker rule as one Our Rules switch (after 50 in Five alike, each further five alike earns 100 extra and
must go in its upper drawer if open, else any open lower drawer at full value, else a zero in an open upper drawer);
other traditional cards with 12 or 15 boxes; one-phone mode once core defines who acts first in a `'both'` phase.

Never: a turn timer, wagers of Shells, hidden help from the dice, streaks, or a public ranking of your two cards over time.

### 11.8 Changes (review of 26 December 2026)

Points, dice streams, cards, codes for `r…` and `s…`, bot tables and golden game D1 are unchanged; D1 and the points table were
recomputed with core's seed code and hold. Changed after reading the kits' code:

1. **`soloDef` and `soloGame` are gone.** They only covered one of three ways to start practice, so the Tide would have played
   thirteen turns in a row. New move `{ t: 'turns' }` (code `t`), its event, bot rule and tests: 2.2, 3.1, 4.2, 4.5, 4.6, 4.11, 11.4.
2. 3.6: my rolls come from `playing`; live partner commits are absorbed, so the strip animates from `view`; when `proposed` turns
   null or comes back; a held roll is cancelled; the practice hint is drawn in v1.
3. `def`: `ownSounds`, `hideWhoStarts`, `bothStatus`, `coach`, `comfort.extra`, bot `card` and `lines`, names in `luck`.
