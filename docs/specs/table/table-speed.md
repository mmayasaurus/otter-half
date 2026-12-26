# Speed — `table-speed`

Kind: feature · Size: M · Priority: 3 · Depends on: `table-core-kit`, `table-shell-kit`, `table-cards-kit`, and
the platform Live kit (`@/core/live`)
Route: `/f/table-speed` · Folder: `src/features/table-speed/` · Domain overview: `docs/specs/table/_overview.md`
(cited as **Overview §n**) · Live reference: `docs/api/live.md` (cited as **Live**) · Research: Catalog §4.6, §6.10.

Precedence: where this file and a kit's own API or `docs/PLATFORM.md` disagree on a call name or a prop, the kit
and the platform win; the rules, shapes, numbers and copy here still hold. Section 11.4 lists every assumption
about a kit, with its fallback.

Originality: this is the traditional two-player shedding race played with a standard deck, under its generic
name. We copy no commercial version's name, card art, layout or wording.

Sample names: **Sam** (phone A) and **Robin** (phone B). A **round** is one deal, about 30 to 60 seconds. A
**set** is first to three rounds. Numbers marked *(sim)* come from a throwaway simulation of section 4 (4,000
rounds per pairing). They guide tuning and are not requirements.

Three findings shape this spec:

1. **It is the domain's only real-time game.** `TableGame`, `useTableSession`, `TableShell`, `TurnBar` and
   `ResultCard` do not fit. Speed runs on `useLiveSession` and uses only the session-free parts of the shell.
2. **Core has no public way to record a result that did not come from a turn-based match.** 7.1 defines the
   request to core and a fallback that works with today's exports.
3. **The cards kit's animator plays one timeline at a time** (a new `run` finishes the previous one) and skips
   `bounce` steps. Speed needs overlapping flights and a bounce, so it has its own small flight layer (8.2).

---

## 1. Summary and fantasy

Two piles in the middle, five cards in your hand, and no turns at all. If your card is one higher or one lower
than either pile, slap it down before your partner does; the first to run out of cards takes the round.

It is the loud corner of the Driftwood Table: the game for when you are both on the sofa, or both awake in
different cities with four minutes to spare. In the first thirty seconds you have both flipped, both lunged for the
same seven, and one of you has watched a card come sailing back while the other cackles. After a month it stays
interesting because sets are close, because you learn to hold a run of three for the right moment, and because the
Tide on Surge is still faster than you are.

---

## 2. Modes and two-player model

| Mode | Who | v1 | When the partner is away |
|---|---|---|---|
| Partner | Sam vs Robin, two phones, real time | yes | The lobby offers one invitation ("Fancy a round of Speed?") and practice. Nothing waits on anybody. |
| Practice (`solo`) | me vs the Tide, three levels | yes | Fully offline, with a personal best time per level. |
| One phone, face to face | two people, one device | later | See 11.5. |
| Team vs the Tide | none | never | One hand cannot be shared at this pace. |

Speed never appears in Tonight's Table and never creates a "your turn" item, because it has no turns.

### 2.1 Why it is fair across two phones

The Live kit elects one phone as host. The host owns the state; the guest sends inputs and draws snapshots. Three
rules keep this fair:

- **Every play carries the play clock.** `at = live.elapsed()` is derived from the server-synchronised clock and
  excludes pauses, so both phones read the same value. `Date.now()` and `performance.now()` are never used for rules.
- **The host waits a moment before deciding.** Each play, the host's own included, sits in a queue for `hold`
  milliseconds and is then judged in order of `at`. A guest's earlier tap therefore beats the host's later one.
- **Every play gets an answer:** *landed* or *came back*. Until then the card is still in its hand slot in the
  state. No path in the code removes a card without placing it on a pile, so no card can be lost.

### 2.2 What each partner sees

| Moment | Sam | Robin |
|---|---|---|
| Lobby | Both otters, the set score, a ready button | The same |
| Countdown (3 s) | Own five cards face up, both centre cards face down. Time to plan. | Own five cards, the same two backs |
| Go | Both centre cards turn over at the same instant | The same |
| Sam plays an 8 | The card leaves the hand at once and lands in 160 ms | The 8 arrives from Sam's side about 0.2 to 0.4 s after Sam's tap |
| Both go for one pile, Sam first | Sam's card stays | Robin's card lands, then slides back to its own slot; caption "Sam got there first" |
| Same rank also plays is on and both throw an 8 on the 7 | Sam's 8, then Robin's 8 on top | The same; both stand |
| Sam is stuck, Robin is not | "Nothing fits. Hold on." | A small wave over Sam's otter |
| Both are stuck | "Stuck! 3 · 2 · 1", then both stacks flip | The same, at the same instant |
| Sam plays the last card | Win burst, round panel | Round panel: "This one goes to Sam." |

Robin's hand and draw order never appear on Sam's screen; only counts do. The live state does contain them, as in
every honour-table game. How to play shows the domain's honour sentence.

### 2.3 Dropping out

| What happens | Result |
|---|---|
| A phone blips for under 400 ms | Nothing visible. |
| A phone goes to the background or loses connection | Both freeze. `ReconnectOverlay` shows who is missing. The play clock stands still. |
| It returns within 20 s | Play resumes exactly where it was. A reloaded phone gets the full state. |
| It does not return (`dropTimeoutMs: 20000`, `onDrop: 'end'`) | `endReason: 'partner-left'`. The round counts for nobody and the set score is untouched: "Robin drifted off. This round washes out." |
| Someone leaves on purpose mid-round | The same as a drop. Never a loss. |
| The host leaves or reloads | The guest takes over with its copy of the state. If no copy exists the round washes out. |
| A set is unfinished when they stop | The set stays open with no expiry. The next visit says "Carry on: Sam 2 – 1 Robin." |

---

## 3. Screens and flows

One `App.tsx`, one `<Screen>`. All query parsing goes through the shell's `useTableRoute` / `parseTableRoute`.

| Route | Opens |
|---|---|
| `/f/table-speed` | Table (3.1) |
| `?new=1&mode=partner&preset=<classic\|same-rank>&tag=<k>:<v>&stake=<text>` | Table with those options applied by `openSet` (5.3). If a set is already open, a dialog asks "Finish your set first?" with **Carry on** and **Start fresh** (uses *Call it here*, 4.9). |
| `?new=1&mode=solo` | Practice (3.5) |
| `?m=practice` | Practice |
| `?m=<setId>` | Table with that set's summary sheet, built from `useResults({ game: 'table-speed' })`. Unknown id: toast "That set has washed away." |

`series=` is parsed and ignored in v1.

### 3.1 Table (lobby)

**Purpose:** get two people to "ready" in two taps.

Top to bottom:

1. `Screen` header: title "Speed", back, and a `Menu`: How to play, Our Rules, Comfort, Practice.
2. `LiveLobby` with `countdown={false}`, `soloLabel="Practice against the Tide"`, `onSolo` → Practice,
   `inviteTitle="Fancy a round of Speed?"`, `inviteBody="A quick one, thumbs at the ready."`, `invitePath="/"`.
   The kit handles unpaired, offline, joining, away, busy and ready, and limits invitations to one an hour.
3. As `LiveLobby` children:
   - **Set card:** "First to three" with two rows of three pips, names and numerals ("Sam 2 – 1 Robin"). With no
     open set: "A fresh set. First to three."
   - **Chips:** "Same rank also plays" when on; `StakeChip` when there is a stake.
   - **Options row** (only before the first round of a set): a `Switch` "Same rank also plays". Changing it writes
     the set document; the other phone updates live. A ready flag set before the change is cleared on both phones,
     with the toast "Rules changed. Ready up again."
   - **Record line** from `recordLine(headToHead(results), names)` once a set has been recorded.
   - **Call it here** (ghost button) when the open set has at least one round.
4. `CountdownOverlay` is mounted by the App, outside the lobby.

| State | Shows |
|---|---|
| First visit | How to play opens once, at page 1 (`table-speed.seen/{me}`, private). |
| Loading the set document | A skeleton of the set card; ready stays usable because the host reads the set when the round begins. |
| Set write fails | Toast "That didn't stick. Try again." The control returns to the stored value. |
| Unpaired or offline | From `LiveLobby`; Practice is the primary button. |

### 3.2 Race

**Purpose:** play. No header, no menu, no scrolling: `<Screen hideHeader scroll={false} padded={false}>`.

At 360 × 640 px (usable width 336 px with 12 px gutters):

| Band | Height | Contents |
|---|---|---|
| Top strip | 44 | Left: a 44 px **pause/leave** button. Centre: set score "Sam 2 – 1 Robin". Right: elapsed time in practice only. |
| Partner | 76 | Otter avatar (52 px), name, five card backs overlapped (28 px wide), "14 left" as a numeral. The Tide uses `TideMark`. |
| Centre | 156 | Side stack (`sm`, 40 px) · pile 0 (`lg`, 84 px) · pile 1 (`lg`, 84 px) · side stack (`sm`). Gaps 16 px: 296 px in all. Each pile's touch target is 104 × 140 px. |
| Status line | 32 | One line of text (6.2). |
| Hand | 113 | Five fixed slots, `md` cards (62 px), 6 px gaps: 334 px. 18 px headroom for a lifted card. An empty slot is a dashed outline. |
| Refill bar | 64 | A full-width button: a card-back stack, "Draw pile · 11", and "Tap to refill" while a slot is empty. |
| Safe area | device | |

Extra height goes to the space above and below the centre band, so hand and refill bar stay in the thumb zone. On
widths of 400 px and more the hand cards grow to at most 72 px. Below 600 px of height the partner band shrinks to
52 px and the piles to 72 px.

Left-handed (`comfort.leftHanded`): the refill bar's stack sits on the left, card indices mirror (cards kit), and
the pause button moves to the right. **Pile positions never mirror**, so "left pile" means the same thing to both.

**Hand interactions** (pointer events, acting on `pointerdown` / `pointerup`, never on `click`):

| Gesture | Effect |
|---|---|
| Tap a card | Lifts it 18 px. Piles it fits glow. Lifting another card swaps. |
| Tap a pile with a card lifted | Plays it there. |
| Tap the lifted card again | Exactly one pile fits: plays there. Both fit or none: lowers it. |
| Flick up from a card (≥ 28 px upward, or ≥ 16 px within 120 ms) | Plays it. Aim: extend the line from touch-down to release up to the piles' height and take the nearer pile. If only one pile fits, that one is used whatever the aim. Off when `comfort.drag` is false. |
| Drag a card and let go below the threshold | Returns it. Nothing sent. |
| Tap the refill bar | Fills every empty slot (4.4). |
| Tap a pile with nothing lifted | No effect, no sound. |

A card that fits neither projected pile (4.3) is not sent: it wiggles, with `sfx.play('tap', { pitch: 0.8 })` and
the status line "8 needs a 7 or a 9." Two thumbs work at once: each pointer is tracked by `pointerId`.

`touch-action: none` covers the hand, piles and refill bar. Long-press menus and text selection are off there.

**Pause/leave** opens a dialog: "Leave this round? It won't count, and your set score stays." with **Keep playing**
(primary) and **Leave**. In partner mode the race keeps running behind it, and the dialog says so.

### 3.3 Round panel

Appears 900 ms after the last card lands, as a panel over the dimmed table. It is drawn from a local copy of the
finished round (`lastRound`), so it stays when the session returns to the lobby because the other partner was quicker.

- Headline (6.1), the winner's otter, `mood="excited"`; the other otter `mood="happy"`, never sad.
- "Robin had 3 cards left · 0:42".
- Set pips; the new one fills with a pop.
- One moment line when one applies (7.3): "A run of six from Robin."
- Primary: **Next round**, which readies me; it then reads **Waiting for Robin…** and a second tap un-readies.
  `live.setReady` does nothing outside the `'lobby'` phase, so the button sets a local `wantNext` flag and, if the phase is
  still `'ended'`, calls `live.reset()`. An effect calls `live.setReady(true)` once `wantNext` is set and the phase is `'lobby'`.
  If my partner was quicker the phase is already `'lobby'` and only the second half runs. Clear `wantNext` when a round starts.
  Under it: "Robin is ready" when they are.
- Ghost: **Back to the table**.
- Fold-out "Fair Shake": the four sea words of the shuffle and "Same four words on both phones, same shuffle."

If the partner leaves the session while the panel is up, the primary becomes **Back to the table**.

### 3.4 Set panel

Replaces the round panel when a round gives someone their third win.

- "The set goes to Sam, 3 – 2." and "Well played, both."
- The rounds in order: winner's otter, time, cards left.
- Core's reward line, once the result is settled ("4 Shells each").
- The friendly stake, if any: "On the table: Robin makes the tea." (the stake's own words, as typed)
- Primary: **Another set** (opens a new set with the same options and readies me). Ghost: **Back to the table**.

### 3.5 Practice

Setup: `TideMark`, three level cards (Ripple, Swell, Surge) with a one-line description and my best time ("Best
0:41" or "No time yet"), the "Same rank also plays" switch, and **Start**. The last level and switch are remembered
on the device with `usePref('table-speed.practice', …)` from `@/core/prefs`, which already handles blocked storage.

The race is identical, with a clock in the top strip. The end panel shows the result, my time, my best and **Again**
(new deal at once, with the countdown), **Change level** and **Done**. A new best gets "New best!" and shells.
Practice pauses when the app goes to the background and shows a "Paused" panel with **Carry on**.

### 3.6 Sheets

- **How to play:** the shell's `RulesSheet` with `honourLine` and the four pages in 6.3.
- **Our Rules:** `OurRulesSheet` for the default of new sets, through `useOurRules`.
- **Comfort:** `ComfortSheet` with `cards`.

---

## 4. Rules and mechanics

### 4.1 Deal

One 52-card deck, no jokers. Shuffle with `shuffled({ seed: 'speed:' + seed, n: 0 }, freshDeck())`, where `seed` is
the round's 32-bit seed from the Live kit. Take cards in this order:

| Cards | Go to |
|---|---|
| 0–4 / 5–19 | Player 0's hand slots 0–4 / draw pile |
| 20–24 / 25–39 | Player 1's hand slots 0–4 / draw pile |
| 40–44 / 45–49 | Side stack 0 / side stack 1 |
| 50 / 51 | Centre pile 0 / centre pile 1, face down until Go |

20 + 20 + 10 + 2 = 52. Player 0 is the first of `players` (sorted ids); it gives no advantage. The top of any pile
is its last element.

### 4.2 What fits

A card fits a pile when its rank is one higher or one lower than the pile's top card. Suits never matter. Ranks wrap:
queen, king, ace, two are neighbours in a circle (`isAdjacentRank(a, b, { wrap: true })`). With **Same rank also
plays** on, `sameRank(a, b)` fits too.

### 4.3 Playing a card

A play is `{ card, pile, at }`. The reducer accepts it into the queue when the card is in the sender's hand, is not
already queued, and the sender has fewer than 3 cards queued. Otherwise it answers with a `back` event at once. It
does **not** judge the fit yet.

- **Stamp.** `at' = clamp(at, now − 600, now)`, then raised to at least 1 ms after the sender's previous stamp. A
  broken or dishonest clock can win at most 600 ms, and one player's plays never swap order.
- **Hold.** A play is judged once `elapsed ≥ at' + hold`. `hold = clamp(oneWayLatency + 50, 90, 250)` ms, from the
  `lag` input (5.2). Solo: `hold = 0`.
- **Judging.** Due plays are judged in order of `at'`. A play that fits the pile's top **at that moment** lands: the
  card leaves its slot and becomes the top. Otherwise it comes back.
- **A changed pile is not an automatic refusal.** Only the fit with the current top counts. In the classic game, one
  card landing first always sends the other back: on a 7, Sam's 8 leaves no room for Robin's 6 or 8. But if two cards
  went down (8, then 7 again), Robin's 6 still fits and lands. With same-rank on, Robin's 8 lands on Sam's 8.
- **Equal stamps.** The player with more cards left goes first; if still equal, the player whose index is
  `round % 2`.
- **Late arrivals.** A play that reaches the host after its own `at' + hold` is judged on arrival against the
  current top. Landed cards are never taken back.
- **Runs.** You may send the next card before the previous one is judged. The phone checks fit against the
  *projected* top: my newest queued card on that pile, or else the pile's top. If the first card of a run comes
  back, the following ones are judged on their own merits.

### 4.4 Refilling

Tapping the draw pile fills my empty slots, lowest slot first, from the top of my draw pile, until I have five cards
or the pile is empty. It is allowed at any time, costs nothing and never conflicts with the partner. A slot whose
card is still queued counts as full; `refillDue` is then set, and if that card lands its slot is filled at once.

**Gentle help.** With no play or refill by anyone for 4 s, and nothing in my hand fitting while I could refill, the
refill bar pulses. At 8 s the table refills for me ("Topped you up."). Counted per seat, in `tick`.

### 4.5 Stuck and the flip

A player is **stuck** when no card in hand fits either pile **and** refilling is impossible (no empty slot, or an
empty draw pile). A player who could refill is not stuck.

When the queue is empty, both players are stuck, and at least 700 ms have passed since the last flip and 400 ms since
the last landed card, the host starts a flip:

- `flip = { at: elapsed + 1350 }`, shown as "Stuck! 3 · 2 · 1", one beat per 450 ms.
- From the second flip in a row, 900 ms and 300 ms beats.
- At `flip.at` the top of side stack 0 goes onto pile 0 and the top of side stack 1 onto pile 1.

Both phones know the side cards, so each applies the flip itself when its play clock reaches `flip.at` (5.4). The
cards turn together, without waiting for a message.

**A stalled table.** If nobody has played or refilled for 20 s while someone still could, the host starts the same
flip with `forced: true` ("The tide's turning. New cards coming."). Any play that lands before `flip.at` cancels a
forced flip. Paused time does not count. This keeps a round from freezing when someone puts a phone down.

### 4.6 Empty side stacks: the reshuffle

If a flip is due and the side stacks are empty (they always empty together):

1. Gather all cards of both centre piles, pile 0 bottom to top, then pile 1.
2. Shuffle them with `shuffled(fork({ seed: 'speed:' + seed, n: 0 }, 'mix' + mixes), pool)`; add 1 to `mixes`.
3. With an odd count, the last card becomes the bottom card of pile 0.
4. Split the rest in half: the first half is side stack 0, the second is side stack 1.
5. Flip one card from each, as in 4.5.

The pool is never smaller than 12: ten side cards and the two opening cards have reached the centre by then.

### 4.7 Ending a round

- **Out.** A player with no card in hand and none in the draw pile wins as soon as the last card is judged as landed.
  Tapping it is not enough: a last card that comes back means the round goes on.
- **Nearly together.** Due plays are judged in stamp order, so the earlier last card wins.
- **Exact tie.** If both last cards carry the same `at'` and both land, the round is a draw. It counts as played and
  gives neither player a pip.
- **The table calls it.** After 12 flips in a row without a landed card, the round ends: fewer cards left (hand plus
  draw pile) takes it; equal is a draw. *(sim: fewer than 1 round in 5,000.)*

*(sim)* Two equal players: median round 32 to 51 s, 3 to 4 flips, one reshuffle in about seven rounds, and the other
player typically has two cards left. With same-rank on, rounds are about 5 % shorter with fewer flips.

### 4.8 Sets

First to **three** round wins, with no limit on drawn rounds. Rule options are fixed once a set has a finished round.
A set stays open across visits and days.

### 4.9 Call it here

Either partner may close an open set from the lobby. The dialog names the consequence:

| Finished rounds | Outcome |
|---|---|
| 0 or 1 | The set is put away. Nothing is recorded. "No harm done." |
| 2 or more, somebody ahead | Recorded as won by the leader, with the score as it stands. |
| 2 or more, level | Recorded as a draw. |

### 4.10 The Tide

The Tide runs inside `tick` as the second player, id `'tide'`. It decides from its own hand, both pile tops and the
counts, passed to it as a small view object; it never receives the player's hand or any draw order.

| Level | Base delay | Picks | Refills when | Beaten by a middling player *(sim)* |
|---|---|---|---|---|
| Ripple | 1,400 ms | any fitting card, at random | 2 cards or fewer, or nothing fits | about 70 % |
| Swell | 900 ms | 60 %: the card that sets up the most follow-ups; else random | 3 or fewer, or nothing fits | about 37 % |
| Surge | 600 ms | always the best follow-up | any empty slot | about 18 % |

- Delay before each play: `base × (0.7 + 0.8 r)`, with `r` in 0..1 from the seeded cursor. The first play after Go or
  a flip takes 1.3 times as long. A refill takes `min(450, base / 2) × (0.8 + 0.4 r)`.
- When the timer fires and nothing fits, it looks again after 120 to 320 ms. If the pile changed after it chose, its
  card comes back like anyone's, and it waits a full delay.
- "Follow-ups" for a card: how many other cards in its hand would fit the new top or the other pile.
- "Middling" is a player who needs about one second a card. The levels are for a playtest to confirm.

### 4.11 Constants

All in `constants.ts`: `HAND 5, HOLD_MIN 90, HOLD_MAX 250, HOLD_PAD 50, STAMP_BACK 600, QUEUE_MAX 3, STUCK_AFTER_PLAY
400, STUCK_AFTER_FLIP 700, FLIP_MS 1350, FLIP_FAST_MS 900, NUDGE_MS 4000, AUTO_REFILL_MS 8000, STALL_MS 20000,
FLIP_CAP 12, SET_WINS 3, EVENTS_KEPT 12`.

---

## 5. Data model

### 5.1 Live state (nothing of it is stored)

```ts
type CardId = number;                       // cards kit
type Pid = string;                          // member id, or 'tide'

interface SeatState {
  hand: (CardId | null)[];                  // always length 5
  draw: CardId[];                           // top = last
  refillDue?: true;
  lastAt: number;                           // newest accepted stamp
  run: number; bestRun: number;             // landed cards in a row, each ≤ 1500 ms after the last
}
interface QueuedPlay { s: 0 | 1; c: CardId; p: 0 | 1; at: number }

interface SpeedState {
  ids: [Pid, Pid];                          // ctx.players; solo: [me, 'tide']
  same: boolean;
  seats: [SeatState, SeatState];
  centre: [CardId[], CardId[]];
  side: [CardId[], CardId[]];
  queue: QueuedPlay[];
  hold: number;
  flip: { at: number; ms: number; forced?: true } | null;
  flippedAt: number; landedAt: number; movedAt: number;   // play clock
  flips: number; flipRun: number; mixes: number;
  ev: SpeedEvent[]; en: number;             // last 12 events and the running number
  bot?: { level: BotLevel; nextAt: number; plan?: { c: CardId; p: 0 | 1 }; cur: SeedCursor };
  over?: SpeedResult;
}

type SpeedEvent = { n: number } & (
  | { k: 'land'; s: 0 | 1; c: CardId; p: 0 | 1; i: number }                       // i = slot it left
  | { k: 'back'; s: 0 | 1; c: CardId; p: 0 | 1; i: number; why: 'late' | 'nofit' | 'busy' }
  | { k: 'fill'; s: 0 | 1; slots: number[]; auto?: true }
  | { k: 'flip'; mix?: true });

interface SpeedResult {
  winner: Pid | null;                       // null = draw
  left: [number, number];
  ms: number;                               // play clock
  why: 'out' | 'tie' | 'cap';
  bestRun: [number, number]; flips: number;
}
```

`why: 'late'` means the pile's top changed after the play's `at'` and the card would have fitted before; every other
refusal of a judged play is `nofit`. `busy` is a refusal at the door.

Invariant, checked in tests after every step: hands, draw piles, centre and side stacks together hold each of the 52
cards exactly once. Queued cards are still in their hand slots. The serialised state stays under 1,600 characters.

### 5.2 Inputs

```ts
type SpeedInput =
  | { t: 'play'; c: CardId; p: 0 | 1; at: number }
  | { t: 'fill' }
  | { t: 'lag'; ms: number };               // live.latencyMs, sent when it moves by ≥ 20 ms
```

`reduce` ignores inputs from anyone who is not in `ids`.

### 5.3 Stored documents

| Collection / id | Private | Written by | Shape |
|---|---|---|---|
| `table-speed.set` / `current` | no | both, with `db.update` | `SetDoc` |
| `table-speed.best` / `<memberId>` | no | its member, with `db.merge` | `{ [key: string]: { ms: number; at: number } }` |
| `table-speed.seen` / `<memberId>` | yes | its member | `{ rules: number }` |

Keys of `best`: `ripple`, `swell`, `surge`, `partner`, each with the suffix `-same` when same-rank was on. `partner`
is my fastest winning round against my partner.

```ts
interface SetDoc {
  id: string;                               // newId(); also the result's match id
  same: boolean;
  presetId: 'classic' | 'same-rank';
  tags: Record<string, string>;             // from the link, e.g. { twist: '2026-W52' }
  stake?: string;                           // sanitizeStake
  openedAt: number;
  rounds: { key: number; w: string | null; left: Record<string, number>; ms: number; run: Record<string, number> }[];
  closed?: { at: number; winner: string | null; early?: true };
  recording?: { by: string; at: number };   // only with the fallback in 7.1
  recorded?: true;
}
```

Pure functions in `sets.ts`, applied inside `db.update('table-speed.set', 'current', fn)`, which is compare-and-set
with retry. `fn` returns its argument, or `undefined`, when there is nothing to change. It must never return `null`, which
**deletes** the set:

| Function | Does |
|---|---|
| `openSet(prev, opts, id, now)` | Returns `prev` unchanged if it is open, so two phones opening at once share the first one's set. Refuses if `prev` is closed and not yet recorded (record first, 7.1). |
| `setOption(prev, same)` | Only while `rounds` is empty. Also sets `presetId`. |
| `addRound(prev, round)` | **Idempotent by `key`** (`live.startAt`). Adds the round; closes the set at three wins. Ignores rounds for a closed set. |
| `callSet(prev, now)` | 4.9. |
| `score(set)` | `Record<memberId, wins>` |

Both phones call `addRound` when `phase === 'ended' && endReason === 'finished' && !solo`. Whichever arrives second
changes nothing. If a phone is offline at that instant the other one's write is enough, and it retries on reconnect.

A `rounds` array over 40 entries (possible only with many draws) keeps its newest 40.

### 5.4 Session wiring

```ts
const live = useLiveSession<SpeedState, SpeedInput, SpeedResult>({
  feature: 'table-speed',
  init: (ctx) => deal(ctx, { same: setRef.current?.same ?? false }),   // host reads the current set
  reduce, tick, result: (s) => s.over ?? null,
  predict: reduce,
  tickHz: 30, snapshotHz: 20, inputHz: 30, countdownMs: 3000,
  dropTimeoutMs: 20000, onDrop: 'end',
});
```

Practice is a separate component with `solo: true` and an `init` that adds the Tide. It opens no channel.

The core is one pure function, `advance(state, elapsed)`, used by all three callers:

```
advance(s, t):
  loop:
    play = earliest queued play (4.3 order) with at' + hold <= t
    if s.flip and s.flip.at <= t, and no queued play has at' < s.flip.at:  apply the flip (4.5, 4.6); continue
    if play: judge it (4.3); if it landed: cancel a forced flip, serve refillDue, check the end (4.7); continue
    break
  return the SAME object when nothing changed
```

- `tick` = `advance`, then the Tide's step, then gentle help, then the stuck, stall and cap checks. It returns the
  same reference when nothing changed: that is what stops the engine sending a snapshot 20 times a second.
- `reduce` = `advance` to `ctx.elapsed`, then the input. On the guest this is also the prediction, so the guest's
  play enters its own queue in the same frame and its refill is instant. When the snapshot acknowledges the input,
  the same play is in the host's queue or already judged, so nothing flickers.
- The screen draws `viewAt(state, me, live.elapsed())`, which calls `advance` for the flip only, **never judging
  plays on the guest**. One `setTimeout` to `flip.at` triggers the redraw.
- On the guest, `reduce` used as a prediction must not judge the queue either: pass `{ judge: false }` when the
  input's sender is the local guest. Because `reduce` cannot see who runs it, build two functions from one factory:
  `makeReduce({ judge: true })` for `reduce` and `makeReduce({ judge: false })` for `predict`.

`viewAt` returns what the screen may know: my hand with `queued` flags, my draw count, the partner's hand and draw
counts, pile tops and counts, `flip`, my status (4.4, 4.5) and new events. Components receive this and never
`SpeedState`, so a leak of the partner's cards is a type error.

### 5.5 Traffic

At a frantic pace, about 4 inputs and 6 to 10 snapshots of 1.3 KB per second. When nothing happens, only the kit's
heartbeat. Speed opens no channel of its own.

---

## 6. Content needed

All text lives in `copy.ts` as typed constants and pure functions of names and numbers. Tone: a friend at the same
table. Quick, warm, never gloating; the player who did not win is never told they lost.

### 6.1 Result lines

Write **12** for a partner round, **6** for a set, **4** for a draw, **6** for practice. Choose by `hash(key) % n`,
so both phones show the same line and it does not repeat twice running. At most 44 characters with an 8-letter name.

1. "This one goes to Sam."
2. "Sam's out, by a whisker." *(only when the other had 1 card left)*
3. "All gone! Round to Robin."
4. "Quick paws, Robin."
5. "Sam cleared the table."
6. "The set goes to Robin, 3 – 2. Well played, both."
7. "A dead heat. Nobody blinked." *(draw)*
8. "You outran the Tide." *(practice)*
9. "The Tide got there first. Again?" *(practice)*

### 6.2 Status line

One line, replaced and never stacked. Highest priority first:

| When | Text |
|---|---|
| Flip counting | "Stuck! 3" · "Stuck! 2" · "Stuck! 1" (forced: "The tide's turning… 3") |
| Reshuffle | "Fresh stacks!" (900 ms) |
| My card came back, `late` | "Robin got there first." (900 ms) |
| My card came back, otherwise | "That one doesn't fit any more." |
| My unsent misfit | "8 needs a 7 or a 9." (same-rank: "8 needs a 7, 8 or 9.") |
| Auto refill | "Topped you up." |
| I can refill and nothing fits | "Nothing fits. Refill!" |
| I am stuck, the partner is not | "Nothing fits. Hold on." |
| Learner hints on, a card is lifted | "Tap a glowing pile, or flick the card up." |
| Otherwise | empty |

### 6.3 Rules pages (`RulesPage`, title ≤ 32, body ≤ 320 characters, 328 × 200 px demo)

1. **One up or one down.** "Play a card if it is one higher or one lower than either pile. Suits don't matter. After
   king comes ace, then two, so the ranks go round in a circle." Demo: a 7, with 6 and 8 landing in turn.
2. **No turns.** "Tap a card and then a pile, or flick it up. If you both go for the same pile, the first tap wins and
   the other card comes back to its owner. Nothing is ever lost." Demo: two cards race; one returns.
3. **Keep your hand full.** "You hold up to five cards. Tap your draw pile whenever you like to fill the gaps. It
   costs nothing but a moment." Demo: two gaps fill.
4. **Stuck?** "When neither of you can move, two new cards turn over after a short count. First to run out of
   cards takes the round, and first to three rounds takes the set." Demo: two side cards flip.

With same-rank on, page 1 adds: "Tonight the same rank fits too." The honour line shows on the last page.

### 6.4 Presets, rule spec and level text

```ts
RULES: RuleSpec<{ same: boolean }>[] = [{ key: 'same', kind: 'toggle', default: false,
  label: 'Same rank also plays', help: 'A nine fits on a nine. Faster, and a little wilder.' }];
PRESETS = [
  { id: 'classic', title: 'Classic', kind: 'classic', blurb: 'One up or one down.', rules: {} },
  { id: 'same-rank', title: 'Same rank also plays', kind: 'twist', blurb: 'A nine fits on a nine, too.', rules: { same: true } },
];
```

Levels: Ripple "Unhurried. Good for learning." · Swell "Keeps a steady pace." · Surge "Blink and it's gone."

---

## 7. Rewards, notifications, feed moments, stats

### 7.1 The result of a set

**One set = one match** in the domain's sense. Rounds pay nothing on their own; a 45-second round must not earn what
a game of Rummy earns. When a set closes (4.8, 4.9), one result is recorded, and core does everything else exactly as
for any weight-1 game:

| What | Amount |
|---|---|
| Shells | 4 to each partner, the same whoever took it |
| Bond XP | 5 |
| First ever recorded set | Table Passport: 10 Shells each, 1 Pearl, 20 XP |
| Feed | Core's line: "finished Speed — this one goes to Sam, 3 – 1" |
| Stats | One win, loss or draw per set, for the head-to-head and the Kelp Cup |

**Request to core.** File `docs/requests/table-speed--live-results.md` asking for:

```ts
/** For games played on the Live kit. Creates the ResultRecord with ifRev: 0, then settles. Safe from both phones. */
export function recordLiveResult(r: {
  matchId: string; game: ModuleId; finishedAt: number;
  winner: MemberId | null; scores: Record<MemberId, number>;
  presetId?: string; tags?: Record<string, string>; stake?: string; feats?: Feat[];
}): Promise<'recorded' | 'already'>;

/** One finished practice round: core's own stats line and daily practice Shell. */
export function recordPractice(r: { game: ModuleId; key: string; result: 'win' | 'loss' | 'draw'; level: BotLevel }): Promise<void>;
```

Both phones call `recordLiveResult` with `matchId = set.id` when they see a closed, unrecorded set, on the set panel
or on any later visit, and then mark `recorded: true`. An offline phone tries again when it is back.

**Fallback until that exists**, all inside `results.ts` so that only this file changes later:

- `scoreCard.ts` is a tiny `TableGame` with one move, `{ w: Seat | null; s: [number, number] }`, which ends the game
  with that outcome and those scores.
- One phone records. It claims the job by writing `recording: { by, at }` into the set document with `db.update`; a
  claim older than 30 s may be taken over. The host claims at once, the other phone after 10 s.
- It calls `createTableMatch(scoreCard, { mode: 'partner', rules: {}, presetId, tags: { ...tags, set: id }, stake,
  first: <own seat> })`, opens the match with `useTableSession` in an invisible `<Recorder>`, plays the one move, and
  sets `recorded`. Because its own seat moves first, no "your turn" item is sent.
- Before creating, it looks for a result tagged `set: id` (`useResults({ game, tag: ['set', id] })`) and stops if one
  exists.
- Known costs: one "Speed goes to Sam" inbox item per set, and an active row in the hub for about a second. Note both
  in the README.
- Practice fallback: `stats.record('table-speed', { result, vs: 'ai', mode: level, key })` and no Shell. This is the
  only direct service call, and it goes away with `recordPractice`.

### 7.2 Notifications

Only the `LiveLobby` invitation: one info item, at most once an hour, cleared when the partner arrives. Speed adds
nothing else, no reminder of an open set, and no home-screen item.

### 7.3 Moments and feats

At most one moment line on a round panel, the first that applies. A set's result carries at most one feat.

| Id | When | Line | Feed (set only) |
|---|---|---|---|
| `photo` | the other player had exactly 1 card left | "One card in it!" | no |
| `run6` | a run of 6 or more landed cards, each within 1.5 s of the last | "A run of six from Robin." | yes, the longest run of the set |
| `comeback` | won the set from 0 – 2 | "From two down!" | yes |
| `both-quick` | round under 25 s | "Over in 0:23. Breathe." | no |
| `long` | 10 or more flips | "Ten flips. What a tangle." | no |

Personal and couple bests are shown on the Table and in Practice and never compared between partners.

---

## 8. Juice and delight

### 8.1 Moments

| Moment | Motion | Sound and haptics |
|---|---|---|
| Go | Both centre cards turn over (280 ms) | `CountdownOverlay` has its own; then `flip` |
| I lift a card | 18 px up, 90 ms | `tap`, volume 0.5 |
| I play | Flight 160 ms, slight arc, random tilt of ±4° kept on the pile | On take-off: `haptics.light()`. On landing: `place` |
| A run of mine | From the 3rd card in a run: a ring on the pile and `floatText('×3')` | `combo`, pitch `semitones(2 × min(run − 2, 7))` |
| The partner plays | Flight 180 ms from their hand | `place`, volume 0.35, pitch 0.9 |
| My card comes back | Shake 100 ms, then glides to its slot in 220 ms; slot pulses | `slide`, pitch 0.8, and `haptics.medium()`. Never `error`. |
| Refill | Cards slide into the gaps, 50 ms apart, 140 ms each | `slide` per card, volume 0.4 |
| Flip count | Side stacks lift one step per beat | `tick` per beat, then `flip` |
| Reshuffle | Centre cards gather and riffle, 420 ms, within the count | `whoosh` |
| One card left | That player's count badge pulses once: "Last card!" | `notify`, volume 0.3 |
| Round won | `celebrate('shells', { origin: pile, count: 40 })` on both phones | `win` on both. `lose` is never used. |
| Set won | `celebrate('confetti')`; both otters do a paw bump | `levelup`, `haptics.success()` |
| New best | `celebrate('stars', { count: 24 })` | `success` |

The partner's otter reacts at the top of the race: `excited` for 1.5 s after a run of three or more, `happy`
otherwise. No banner or pop-up ever covers the piles or the hand.

### 8.2 The flight layer

`useFlights()` in `Flights.tsx`: one absolutely positioned layer and any number of clones at once, each a
`PlayingCard` moved by the Web Animations API with `transform` only. Rules:

- A flight starts from an event (`land`, `back`, `fill`, `flip`) with a new `n`, or from my own tap. My tap starts
  the flight at once; the matching `land` event then starts nothing.
- My queued card rests on its pile until it is judged. If the partner's card lands meanwhile, theirs is drawn beneath.
- **The state is always the truth.** Flights only decorate. When the layer unmounts, the tab is hidden, or more than 12
  events arrive together, all clones are removed and the plain state is shown.
- Speed follows `comfort.speed`, limited to between 1× and 2×: slow motion would hide the table's real state. `off`
  and reduced motion swap flights for a 100 ms fade, and the tilt for none.
- Input is never blocked by an animation.

---

## 9. Accessibility and settings

- **Screen readers.** Cards are buttons: "8 of hearts, fits left pile", "8 of hearts, doesn't fit". Piles: "Left
  pile, 7 of clubs". Enter or Space lifts and plays like a tap; arrow keys move along the hand. A polite live region
  announces flips ("New cards: 4 and queen"), cards of mine that come back, "One card left", and the result, at most
  one message a second. It never reads out every play.
- **Honest limit.** Racing a partner by ear is hard. Practice on Ripple is the comfortable path, and How to play
  mentions it. A steadier shared pace is planned (11.5).
- **Targets.** Hand cards are 62 × 87 px, piles 104 × 140 px, the refill bar 64 px high. Everything works by tapping
  alone: `comfort.drag` off removes the flick.
- **Colour.** Fits is shown by a glow **and** a 6 px rise of the pile. Suits follow `fourColourSuits`; `largeIndex`
  applies. Rank is what matters, so the rank is always the largest mark on a card.
- **Reduced motion** as in 8.2; the shake becomes a brief dim. **Sound and haptics** obey the app's switches, and
  each has a visible twin.
- Learner hints (`useLearnerHints('table-speed')`): fitting cards in my hand have a small dot for the first three
  plays, or when set to on. In partner mode both can turn them on; nobody is told.
- Both themes; no horizontal scroll at 360 px; text up to 130 % keeps the race on one screen (labels truncate, and
  numbers never do).

---

## 10. Acceptance checklist

1. The deal gives 5 + 15 cards to each player, 5 + 5 side cards and 2 centre cards, and is identical on both phones.
2. Fits: 7 on 6 and 8; ace on king and two; king on ace and queen; 9 on 9 only with same-rank on. Unit tested for
   all 169 rank pairs in both settings.
3. After any random sequence of 2,000 inputs, ticks, flips and reshuffles, every card exists exactly once.
4. Two plays on one pile: the earlier `at` lands whichever phone is host, with 40, 120 and 200 ms of simulated
   latency. The other card is back in its own slot, with a `back` event.
5. A later play that still fits the new top lands: a 6 after 7, 8, 7; and an 8 on an 8 with same-rank on.
6. A play that arrives later than its hold is judged against the current top and is always answered.
7. Refill fills gaps lowest slot first, stops at an empty draw pile, and serves a slot whose queued card then lands.
8. Both stuck starts one flip. One stuck, or one who could refill, does not. Both phones turn the cards within
   100 ms of each other on the play clock.
9. With empty side stacks, odd and even pools both reshuffle into two equal stacks, the same on both phones.
10. 20 s without action forces a flip, and a card landing during the count cancels it. 12 flips in a row end the round.
11. The first empty hand and draw pile wins; a last card that comes back does not. Equal stamps give a draw.
12. Phone B reloads mid-round and returns to the same round with the same cards. Phone A (the host) reloads
    mid-round and the round survives.
13. A partner gone for over 20 s ends the round with no result, and the set score is unchanged on both phones.
14. Finishing a round adds exactly one entry to the set, although both phones write it. The third win closes the set.
15. A closed set produces exactly one result: 4 Shells each, one feed line, one win and one loss. Reloading both
    phones on the set panel changes nothing.
16. Leaving a set at 2 – 1 and coming back the next day shows "Carry on" with 2 – 1.
17. Practice works in airplane mode from a cold start of the installed app; a faster win updates the best time.
18. The Tide's choice function receives no card of the player and no draw order (checked by its type and a test).
19. The partner's cards are never in the DOM: no `data-tc-card` inside the partner band, and no names there.
20. At 360 × 640 px the race has no scrolling, in both themes, right- and left-handed.
21. **Two-phone scenario** (`e2e.play.mjs`): A opens Speed and invites; B joins; both ready; both see Go; both play
    fitting cards by tap (one by flick); each sees the other's count fall; B reloads mid-round; the round ends with
    the same headline and set score on both; both tap Next round; the set reaches three; one result is recorded; A
    then beats Ripple in practice with both phones offline.

---

## 11. Build notes

### 11.1 Size and files

Size M: about 1,500 lines plus tests.

| File | Contents |
|---|---|
| `feature.ts` | `id: 'table-speed'`, `title: 'Speed'`, `tagline: 'A card race with no turns'`, `icon: '⚡'`, `shelf: 'cards'`, `models: ['versus', 'realtime']`, `minutes: [1, 5]`, `soloPlay: 'full'`, `offlineSolo: true`, `needsPartner: false`, `keywords: ['cards', 'race', 'fast', 'spit']` |
| `App.tsx` | Route, Table, session, panels |
| `Table.tsx`, `Race.tsx`, `Hand.tsx`, `Centre.tsx`, `Panels.tsx`, `Practice.tsx` | Screens and their parts |
| `useAim.ts` | Pointer handling; `aim.ts` holds the pure flick maths |
| `Flights.tsx` | 8.2 |
| `constants.ts`, `types.ts`, `copy.ts`, `rulesPages.tsx` | |
| `engine.ts` | `deal`, `fits`, `advance`, `makeReduce`, `tick`, `result`, `viewAt` |
| `tide.ts` | The Tide's view, choice and timing |
| `sets.ts` | 5.3 |
| `results.ts`, `scoreCard.ts` | 7.1 |
| `e2e.play.mjs`, `README.md` | |

The manifest says 1 to 5 minutes because a set can run that long; core's catalog row says 1 to 3 and is left alone.
`spit` in `keywords` is only a search word for people who know the game by that generic name.

### 11.2 Build order

`engine.ts` with tests → two engines over `createFakeHub()` with latency → Practice (the race screen without any
network) → partner session and Table → sets and results → flights and sound → two-phone run.

### 11.3 Units that need tests

`engine.test.ts` (deal, fits, ordering, hold, stamps, late plays, runs, refill, stuck, forced flip, odd and even
reshuffle, cap, tie, invariant fuzz) · `live.test.ts` (two `LiveEngine`s over the fake hub: contest at three
latencies, prediction without flicker, host change, no snapshots while idle) · `tide.test.ts` (delays within range,
no hidden input, a full round ends) · `sets.test.ts` (idempotent rounds, double open, calling it) · `aim.test.ts` ·
`copy.test.ts` (lengths).

The scenario must play fast without a browser round trip per tap: run a loop inside the page that finds hand cards by
`data-fits="0"`, `"1"` or `"0 1"` and dispatches pointer events, as `src/features/meta-demo-live/e2e.play.mjs` does
for its race. `data-fits` stays in production; it says nothing the glow does not.

### 11.4 Assumptions and risks

| Assumption or risk | Checked | If it does not hold |
|---|---|---|
| `live.elapsed()` agrees on both phones to within about 30 ms | Read in `engine.ts`; not measured on real phones | Widen `HOLD_PAD`; the rules do not change |
| The engine sends no snapshot when `tick` returns the same object | Read in `engine.ts` | Compare fields before returning |
| `predict` may differ from `reduce` | Yes, documented in Live | |
| A guest that takes over keeps its predicted queue | Read in `engine.ts` | Unanswered cards simply stay in hand |
| `db.update` accepts `fn` returning its own argument | Yes, shown in `docs/api/sdk.md` | |
| `RulesSheet`, `OurRulesSheet`, `ComfortSheet`, `StakeChip`, `TideMark`, `useTableRoute`, `recordLine`, `sanitizeStake` exist | In the shell's spec; the kit was not built when this was written | Wait for the kit. Do not rebuild them here. |
| The fallback's `scoreCard` runs through core as a game without `viewFor` | Confirmed in core's `machine.ts` (`isHidden` looks at `viewFor` only); never run | Add an identity `viewFor` to `scoreCard` |
| Thumbs on small phones | | Playtest at 360 px before polishing. Flick thresholds are the first thing to tune. |
| iOS edge swipes steal flicks near the screen edge | | 12 px gutters; ignore a pointer that starts within 8 px of the edge |
| Prediction judged on the guest by mistake, so cards jump | | The `judge: false` test in `live.test.ts` |

### 11.5 v1 and later

**v1:** everything above.

**Later**, in this order:

1. One phone, face to face, with a mirrored far side.
2. A steadier shared pace: at least 900 ms between one player's cards, so an uneven pair can race fairly.
3. A Head Start (begin with fewer draw cards) once core turns head starts on.
4. The Tide takes over a dropped partner's hand for an uncounted finish.
5. Racing the ghost of my best practice round. Jokers wild.

---

## Changes

After the first version, 26 December:

- `db.update`: `undefined` changes nothing and `null` deletes (5.3). It used to be the other way round.
- **Next round** goes through `live.reset()` first, because `setReady` works only in the lobby (3.3).
- Practice choices are kept with `@/core/prefs` (3.5).
