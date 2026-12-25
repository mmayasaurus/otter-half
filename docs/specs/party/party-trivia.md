# Trivia Tides — `party-trivia`

Kind: feature · Size: L · Priority: 1 · Depends on: `party-deck-kit`, `party-play-kit`, `party-stage-kit`
Route: `/f/party-trivia` · Folder: `src/features/party-trivia/` · Domain overview: `docs/specs/party/_overview.md`

One verified question bank, three ways to play, plus a solo spar. The **engine** (dealing, scoring, reducers,
screens) and the **content** (thirteen data files) are separate, so the bank can be written by category in
parallel while the engine is built against the twelve sample items in section 6.6. Where this file and a kit's
own spec or code disagree on a call name, the kit wins; the rules, shapes and numbers here still hold. Section
11.4 lists every kit assumption with its fallback, so nothing here blocks on a question.

---

## 1. Summary and fantasy

Two otters on the rocks at low tide, trading "did you know" until the water comes back in. **Trivia Tides**
is general knowledge for exactly two people. In a **Duel** you play the same questions against each other and
the last question counts double, so it stays open to the end. In the **Climb** you are one team on a
twelve-step cliff path with three shared ropes: one of you answers, the other helps, and talking it through is
the whole point. The **Daily Six** is the same six questions for both of you each day, answered whenever, and
scored as a pair: "between you, you knew 5 of 6".

Every reveal carries a one-sentence **payoff line**, so a miss still hands you something to say to each other.
It is fun for two because it turns "who knows more" into "what do we know between us", and keeps the versus
part friendly: same Shells for both, no penalty for not knowing.

---

## 2. Modes and two-player model

| Mode | Id | Model (overview 3.4) | Built on | Length | Result |
|---|---|---|---|---|---|
| Daily Six | `daily` | S sealed pair, reveal per session | play-kit session, fixed id per local day | 6 questions, about 2 minutes | co-op line |
| Duel, whenever | `duel` | S sealed pair, reveal per session | play-kit session | 7 questions + 1 tide-breaker | versus |
| Duel, live | `duel-live` | L live | Live kit durable room (`useRoom`), ready check, synced countdown, sealed round answers | 7 rounds, about 4 minutes | versus |
| Climb | `climb` | T alternating turns; plays live when both are in the match | Match kit, co-op game `party-trivia.climb` | up to 12 steps | co-op stars |
| Short Climb | `climb` with a launch | L live | Live kit durable room, same reducer as Climb | 5 steps (3 to 7) | co-op stars |
| Spar with Barnacle | `solo` | none (one phone) | local state | 7 rounds | personal stats only |

Rules shared by every mode:

- **Same questions on both phones.** Whoever creates a game deals; each dealt question is stored as a
  snapshot (`StepItem`, section 5.1) with its options already shuffled. Nobody re-reads the bank during play,
  so a reworded or retired item never changes a game in progress.
- **Instant feedback, sealed comparison.** As soon as I lock in an answer I see whether I was right and the
  payoff line. What my partner picked stays sealed until the mode's reveal.
- **Four options, one tap, one confirm.** Typing is never needed (the tide-breaker uses an on-screen keypad).
- **No skip button.** Not knowing costs nothing but the points; a guess is always allowed.

**When the partner is away** the lobby always offers all of these (overview away law, options a, c and d):

1. **Daily Six**: play today's six now; the "between you" line lands when both have played.
2. **A Duel leg**: play a seeded set of seven now; your partner plays the same seven later. One leg of
   yours may float at a time.
3. **The Climb**: take your turn in any open climb, or start one (up to two open climbs).
4. **Spar with Barnacle**: a seven-round solo game against the house otter (seeded accuracy by difficulty).
   It never touches the head-to-head record or the shared totals.
5. Browse past tides, tune categories.

No screen says the partner "has not answered". Waiting copy talks about what is ready for *you*.

**Not paired yet** (`usePartner() === null`): the Daily Six and the Spar work fully. Duel and Climb buttons are
wrapped in `PartnerGate`.

### 2.1 What each partner sees

**Daily Six (and a Duel leg, which follows the same shape):**

| Moment | Partner A | Partner B |
|---|---|---|
| A opens today's six | Question 1 of 6; picks, locks in, sees right or not plus the payoff line; repeats | nothing yet |
| A locks in question 6 | Own result ("You knew 4 of 6"), then the waiting view with away actions; one `waiting` notification is sent | Inbox item; lobby card reads "Today's six is ready when you are" |
| B plays | unchanged | The same six in the same order |
| B locks in question 6 | Lobby shows "A result is ready to pop"; one `reveal` notification | The pair result at once, even if A is offline: "Between you, you knew 5 of 6" |
| A opens later | The same pair result | — |

**Duel, live:**

| Moment | Both phones |
|---|---|
| A taps "Play live", chooses a pace | A lands in the room; B gets an `invite` and a lobby row "A live Duel is set up" |
| Both tap "Ready" | Synced 3-2-1 |
| Each round | The picker sees three category tiles and taps one; the other sees "{Name} is choosing". Then both see the category card for 2 seconds, then the question at the same moment with a countdown ring |
| Lock-in | My options freeze and my bubble seals; I see "{Partner} is in" when theirs is sealed, never what they picked |
| Both in (or time up) | Both see the correct answer, both picks, points earned, running score and the payoff line |
| After round 7 | Level scores: the tide-breaker. Otherwise the result card |

**Climb:**

| Moment | Answerer | Helper |
|---|---|---|
| A question opens | Question with four options; "Lock in" and "Ask {helper} for a hand" | The same question, read-only, with their two tool tokens; "It's {answerer}'s to answer. They can ask you for a hand." |
| Answerer asks | "Asked. Over to {helper}." | "Half and half", "Swap seats", "You've got this", each with an optional 80-character note |
| Answer locked in | Right or not, payoff line, the cliff updates | The same, as soon as the move syncs |
| Next question | Roles follow the alternation (4.6) | |

Away from each other, each move is a turn with a "your turn" notice from the Match kit. In the same room, or
on a call, the same match simply moves at the speed you talk.

---

## 3. Screens and flows

All screens use `Screen` from the UI kit and are wrapped once in play-kit's `PartyProviders` in `App.tsx`.
Game screens render inside stage-kit's `SessionShell`. Every route is restorable from its URL.

| Route (inside the feature) | Screen |
|---|---|
| `/` | Lobby |
| `/s/:id` | Session player for `daily` and `duel` sessions (question, feedback, waiting, result) |
| `/r/:id` | Live room: live Duel, or a Short Climb launched from Moonpath |
| `/climb/m/:id` | Climb match (the Match kit's base path for game id `party-trivia.climb`) |
| `/solo` | Spar with Barnacle |
| `/history` | Past tides and shared totals |
| `/go/:blob` | Quick-start and Moonpath links (4.8) |

Sheets opened over the lobby (component state, not routes): New Duel, Categories, How it works.

### 3.1 Shared pieces (built once, used by every mode)

- **`QuestionCard`**: eyebrow "{category glyph} {category title} · {Easy | Medium | Hard}", the stem in the
  display font (wraps to five lines at 360 px), and **`OptionList`**.
- **`OptionList`**: four full-width buttons in a radio group, in the stored order. States per option:
  `idle`, `chosen` (outline plus a dot), `hidden` (half and half: collapsed to a thin dashed row reading
  "washed away", not focusable), and after lock-in `correct` (tick icon and the word "Correct answer") or
  `missed` (cross icon and "Your pick" / "{Partner}'s pick"). After a reveal each option also carries small
  otter chips for who picked it. Colour is never the only signal.
- **`LockBar`**: footer with one primary button "Lock in", enabled once an option is chosen. Tapping an option
  never commits by itself.
- **`PayoffPanel`**: after lock-in or reveal: a line "Correct." or "Not this time. It was {answer}.", then the
  payoff line in a speech-bubble card with a small wave glyph. A `CardMenu` (heart, not for us, flag "this
  answer looks off") sits in its corner.
- **`NumberPad`**: on-screen keypad 0–9, backspace, up to 7 digits, with the item's unit beside the readout
  ("88 keys"). Used only by the tide-breaker.
- **`ScoreStrip`** (Duel): both otters with names and scores in tabular figures; the current picker wears a
  small flag.
- **`ResultList`**: one row per question: short stem, the correct answer, two otter chips with tick or cross
  and each pick, and the payoff line (collapsed to one line, tap to expand).

### 3.2 Lobby (`/`)

Purpose: the sixty-second door (the Daily Six) and a clear choice of the three modes. Top to bottom:

1. **Host line**: `HostLine` with `barnacle.line('welcome', day.today())`.
2. **Waiting stack** (only when non-empty), one `SealedBubble` row each, in this order: results ready to pop
   (`both`), a live room in progress ("Jump back into your live Duel"), Duel legs and dailies my partner has
   played and I have not (`theirs`: "A Duel leg is waiting for you" / "A daily six from {weekday} is still
   open"), climbs where it is my move ("Your move on the Climb, step 7"), things I started and did not finish
   (`empty`: "Carry on, 3 of 7").
3. **Daily Six card**, with one of these states:
   - not started: "Six questions. The same six for both of you." Button **"Play today's six"**.
   - in progress: "Carry on (3 of 6)".
   - mine done, partner not: "Yours are in: you knew 4 of 6. The 'between you' line lands when you've both
     played." No button.
   - both done: "Between you, you knew 5 of 6." Button "See it".
4. **Duel card**: "Seven questions. The last one counts double." Record line from the tallies: "Duels between
   you: {me} 4 · {partner} 3 · level 1" (omitted until one duel is counted). Buttons: **"Play live"** (only
   while the partner's presence is online and `at` this module or the Sandbar) and **"Start a leg"**. Both
   open the New Duel sheet.
5. **Climb card**: "One team, twelve steps, three ropes." Best line: "Your best: step 9 · two stars" (omitted
   at first). Button **"Start a climb"**, or "Carry on" rows when climbs are open. At two open climbs the
   start button is hidden.
6. **Spar card**: "Barnacle fancies a round." Button **"Spar with Barnacle"**; shows "Carry on" while a solo
   run is stored on this phone.
7. **Between you**: the totals strip (7.4) and "Past tides" → `/history`.
8. **Deck line**: one compact line "Questions met: 212 of 600" (sum of `seen` and `total` over the three
   difficulty decks).

Header `actions` menu: "Categories", "How it works".

States:

- **Empty (first visit):** no waiting stack, no record lines; the Daily Six card is the only primary button
  on screen.
- **Loading:** cached documents render at once. Buttons that need the bank show `loading` while the deck
  handles are `loading`. No spinner for sync.
- **Bank error** (any deck `status: 'error'`): the three play cards show "The question bank got tangled. Try
  again." with a retry button; history stays usable.
- **Offline:** Daily Six (4.3 is pure and needs no server), a Duel leg and the Spar all work; "Play live" is
  hidden; Climb moves show the Match kit's offline message. A small "Saved on this phone, will sync" note
  appears only when `useConnection().pendingWrites > 0`.
- **Leg limit** (one of my Duel legs is floating): "Start a leg" is replaced by "Your leg is already floating."
  with the away actions.
- **Tide turned** (a difficulty deck's `cycle` is higher than the one stored in `useMySetting(
  'party-trivia.tides', { d1: 1, d2: 1, d3: 1 })`): a one-time toast "A new tide: the {easy | medium | hard}
  questions are reshuffled.", then store the new cycle. `DeckCompleteCeremony` is not used.

**New Duel sheet.** `SegmentedControl` "Pace": Brisk (20 seconds, speed bonus) · Easy (40 seconds, speed
bonus) · No clock (no bonus). Shown only for a live duel; remembered per member in
`useMySetting('party-trivia.pace', 'brisk')`. One button: "Set it up" (live) or "Deal my leg" (whenever).

**Categories sheet.** Twelve rows with glyph, title, "{seen} of {total}" and a `Switch`. At least six stay on
(switching off the seventh shows "Keep at least six in play."). Shared by both partners and unattributed.

**How it works sheet.** Five short lines per mode, written by the builder in the overview's voice.

### 3.3 Session player (`/s/:id`) for `daily` and `duel`

`SessionShell` with `title` "Daily Six" or "Duel", `step`/`steps`, `partnerState`, `onExit` → lobby (everything
locked in so far is kept). The view is derived by `nextView` (4.4.3):

- **Question view.** `QuestionCard` + `LockBar`. On "Lock in": seal, `partySfx.seal()`, then
- **Feedback view** (component state on top of the sealed step): `OptionList` in its after-lock state with
  only my pick marked, `PayoffPanel`, footer button "Next" (last question: "Done"). Reloading here simply
  moves on to the next question.
- **Tide-breaker view** (Duel step 8 only): eyebrow "One for the tide. It only counts if you finish level.",
  the stem, `NumberPad`, "Lock in". Feedback shows the true value, my distance ("You were 12 away") and the
  payoff line.
- **Waiting view** (all mine locked in, partner not finished): my own `ResultList` with a headline ("You knew
  4 of 6" / "Your leg: 500 points"), `SealedBubble state="mine"`, then `WaitingPanel` headline "Sealed and
  floating. The rest pops when you've both played." with actions: "Spar with Barnacle", "Start a climb" or
  "Take your Climb turn", "Start a leg" (hidden at the limit), "Back to the Sandbar".
- **Result view** (both finished): see 3.4 and 3.5. On first arrival it runs the finish sequence (4.10).

States: session `loading` → `Skeleton`; `missing` or archived → `EmptyState` "This one drifted off." with a
button to the lobby. A step I cannot be shown (4.9) never renders.

### 3.4 Daily Six result

- `Meter` with `value = known`, `of = 6`, `label = "between you"`; six shell icons flip to pearls one at a time
  for each question at least one of you knew.
- `SummaryCard` with `title` "Between you, you knew {known} of 6." Lines (facts, never a ranking; a line with
  a zero count is omitted): "Both knew {n}." · "Only {me} knew {n}." · "Only {partner} knew {n}." · "{n} got
  past you both."
- A Twin Tide note under any question where both picked the same option and missed: "You both went for
  '{option}'. A Twin Tide, of sorts."
- `ResultList` for all six, with payoff lines.
- One `FollowUp` (4.4.5), with "tell me later".
- `rewards` from the `FinishResult`. `primary`: "Back to the tides" (lobby). `secondary`: "Start a climb".

A daily that only I ever played (4.3) shows the single-player variant: title "You knew {n} of 6.", no meter
lines, no follow-up.

### 3.5 Duel result (both a leg and a live duel end here)

- Staged `ResultList`: rows appear one at a time (400 ms each, instant under reduced motion) while the
  `ScoreStrip` totals count up; the seventh row carries a "double" tag. If the scores were level, the
  tide-breaker row follows: both guesses, the true value, and who was nearer.
- `SummaryCard` title, first match wins:
  - "{Winner} takes this tide, {hi} to {lo}."
  - "Level at {n}. The tide-breaker goes to {Winner}." with the line "{A}: {guessA} · {B}: {guessB} · it
    was {value} {unit}."
  - "A dead heat at {n}." (level, and the tide-breaker could not split you)
- Lines: "Duels between you: {me} {x} · {partner} {y} · level {z}" (after the tallies update), and "Same
  Shells for both of you."
- One `FollowUp` (4.4.5). `primary`: "Another leg" / "Play again" (live) / "Back to Moonpath".
  `secondary`: "See every question" (expands all rows with payoff lines).

### 3.6 Live room (`/r/:id`), live Duel

One route; the view follows `room.state.phase` (4.5):

- **Lobby phase.** Both otters, the chosen pace as a chip, a `Switch`-like big button "Ready" per partner
  (mine is tappable; theirs shows their state), `HostLine` "Seven rounds. The last one counts double."
  If the partner is not present after 60 seconds, a `WaitingPanel` appears: "Play it as a leg instead" (closes
  the room and deals an async leg for me to start now), "Keep waiting", "Close the room".
- **Countdown.** Full-width 3-2-1 from the Live kit's `syncedCountdown(startAt, now())`.
- **Pick phase.** Picker: "Your pick" and three large category tiles (glyph, title, difficulty of this round).
  Other partner: "{Name} is choosing" with the same three tiles shown disabled. A thin bar shows the pick
  time running down (timed paces only); when it runs out the first tile is taken automatically.
- **Category card.** 2 seconds: "{glyph} {category}", "Round 4 of 7" (round 7: "Spring tide: double points").
- **Question phase.** `ScoreStrip`, `CountdownRing` (hidden in No clock), `QuestionCard`, `LockBar`. After my
  lock-in the options freeze, my bubble seals and the footer reads "Locked in." A chip shows "{Partner} is
  in" once their sealed answer exists.
- **Reveal.** `OptionList` with the correct option and both picks marked, points for each ("+130", "+0") via
  `floatText`, `PayoffPanel`, footer "Next" (enabled after 4 seconds; either partner's tap moves both on).
- **Washed-out round.** "That one washed out. Fresh question coming." for 2 seconds (4.5.5).
- **Paused overlay** (the partner's answer is missing 3 seconds after time ran out): "Paused. {Partner}'s
  phone dipped under. This round picks up when they're back." Buttons "Keep waiting" and "Call it here"
  (closes the room: no result, no rewards, no record).
- **Tide-breaker** and **Done** (result card, 3.5).

States: room `loading` → `Skeleton`; room missing, closed or idle for 30 minutes → `EmptyState` "This room has
emptied out." with a button to the lobby.

### 3.7 Climb (`/climb/m/:id`, and `/r/:id` for a Short Climb)

One `ClimbBoard` component fed by a transport (4.6.5), inside the Match kit's `MatchShell` (or `SessionShell`
for a Short Climb).

- **Cliff strip** (left edge, about 72 px): twelve steps drawn as a path up a cliff with ledges at 4 and 8, a
  lighthouse at the top, stars beside steps 6, 9 and 12, and the two otters roped together on the current
  step. Text alternative: "Step 7 of 12. Two ropes left. One star."
- **Ropes**: three rope icons with a count in words; a frayed icon for each one used.
- **Tool tokens** under each otter: "Half and half" and "Swap seats", greyed with "used" once spent.
- **Answerer view**: `QuestionCard` + footer with "Lock in" and a secondary button "Ask {helper} for a hand"
  (once per question). A note from the helper shows as a speech bubble from their otter.
- **Helper view, not asked**: the question read-only and the line from 2.1.
- **Helper view, asked**: the question plus three buttons: "Half and half" (if held), "Swap seats" (if held),
  "You've got this", and an optional note field (80 characters, placeholder "a nudge, if you like").
- **After an answer**: `PayoffPanel`, the cliff animates (step up, rope fray, slide back to the ledge), and a
  status line: "Step 6. One star." / "That one slipped. Two ropes left." / "Last rope gone. Back to the ledge
  at step 4, with one rope." Footer "Next": for the next answerer it opens the question; for the other it
  shows the helper view.
- **Over**: `SummaryCard` title "You reached step {best} of 12." (summit: "The lighthouse. All twelve.");
  `Meter` with `stars`; lines "{n} questions between you." and "New best height." when it is; `ResultList` of
  the climb; `primary` "Climb again" (a **new** climb, 4.6.3; `MatchShell` gets `showRematch={false}`) or "Back to Moonpath".
- Shell menu: "Call it here" (ends the climb at the current best after `confirmDialog`; either partner, on
  their own turn).

States: Match kit failures surface its own messages (offline, conflict: "The board changed while you were
moving"). A move that could not be sent keeps my pick and the dealt next question for one-tap retry.

### 3.8 Spar with Barnacle (`/solo`)

`SessionShell` with Barnacle as the partner. Per round: three category tiles (I always pick), the question
with no clock, lock in, then a reveal showing Barnacle's pick too, with a `HostLine` quip. `ScoreStrip` shows
me and Barnacle. Result: "You {x} · Barnacle {y}" with `barnacle.line('solo-win' | 'solo-loss', seed)` (a dead
heat uses `'waiting'`), my `ResultList`, buttons "Another round" and "Back to the tides". Leaving mid-run keeps
the run on this phone (`sessionStorage`); the lobby offers "Carry on".

### 3.9 History (`/history`)

The totals strip, then finished games newest first from `party-trivia.history` (virtualised): glyph, mode, day
(`formatDay`) and one line ("Between you: 5 of 6" / "{Winner} took it, 500 to 400" / "Reached step 9 · two
stars"). Tapping opens the game's result view read-only. The kits delete old
games (play-kit sessions by age, all but the newest 40 finished matches), so a row whose game is gone keeps its
one line and is not tappable. Empty state: "No tides yet. Six questions will fix
that." with a button to today's six. Solo runs are not listed.

---

## 4. Rules and mechanics

### 4.1 Constants (`config.ts`)

| Name | Value | Meaning |
|---|---|---|
| `DAILY_N` | 6 | Daily Six: difficulties in play order `[1, 1, 2, 2, 2, 3]` |
| `DAILY_OPEN_DAYS` | 1 | A daily started by my partner stays offered to me this many days after its own day |
| `DUEL_ROUNDS` | 7 | Difficulty by round `[1, 1, 2, 2, 2, 3, 2]` (the double round is a medium) |
| `BASE` / `SPEED_MAX` / `FINAL_MULT` | 100 / 50 / 2 | Duel points |
| `MAX_LEGS` | 1 | My open Duel legs, floating or unfinished. With yesterday's daily that is at most 2 banked sessions, so today's daily always fits play-kit's `MAX_BANKED` of 3 (4.3) |
| `WINDOW_MS` | brisk 20 000 · easy 40 000 · untimed 0 | Live answer window |
| `TB_WINDOW_MS` | brisk 30 000 · easy 60 000 · untimed 0 | Live tide-breaker window |
| `PICK_MS` | 15 000 (0 when untimed) | Live category pick before auto-pick |
| `COUNTDOWN_MS` / `LEAD_MS` | 3 000 / 2 000 | Synced start; category card before each question |
| `DWELL_MS` / `AUTO_NEXT_MS` | 4 000 / 15 000 | Earliest "Next" after a reveal; automatic "Next" (timed paces) |
| `GRACE_MS` / `DROP_MS` | 3 000 / 15 000 | Pause overlay delay; lateness that washes a round out |
| `MAX_VOIDS` | 2 | Wash-outs per round before a missing answer simply scores zero |
| `ROOM_IDLE_MS` | 30 minutes | An unfinished live room untouched this long is treated as closed |
| `CLIMB` | steps 12 · ropes 3 · ledges [4, 8] · stars [6, 9, 12] · tiers `[1,1,1,1,2,2,2,2,3,3,3,3]` | The Climb |
| `MAX_CLIMBS` | 2 | Open climbs at once |
| `NOTE_MAX` | 80 | Helper note |
| `SOLO_PAID_RUNS` | 3 | Solo runs per local day that earn the quick tier |
| `MIN_CATEGORIES` | 6 | Categories that must stay switched on |

### 4.2 The bank and dealing

**Decks.** Four deck-kit decks, so each difficulty has its own never-repeat cycle and a hard question can
never run dry while easy ones remain:

| Deck id | Contents | Packs |
|---|---|---|
| `party-trivia.d1` | every regular item with `difficulty: 1` | 12, one per category, ids `<category>-d1` |
| `party-trivia.d2` | `difficulty: 2` | 12, ids `<category>-d2` |
| `party-trivia.d3` | `difficulty: 3` | 12, ids `<category>-d3` |
| `party-trivia.numbers` | every item of `content/numbers.ts` (all carry `numeric`) | 1, id `numbers` |

Each pack is `kind: 'core'`, `maxHeat: 0`, `count` from the `COUNTS` manifest (checked by a test), and
`load: () => import('./content/<category>').then(m => m.default.filter(i => i.difficulty === d).map(toCard))`.
`toCard(item)` adds the tags every trivia card shares: `depth: 1`, `heat: 0`, `category: item.category`,
`minutes: 1`, `setting: 'anywhere'`, `topics: item.topics`. Decks use `spacing: { noRepeatCategory: true }`,
no `wildcardEvery` (so `deal` never returns a wildcard), `ceremony: false` (four decks would otherwise mean four
ceremonies, XP grants and feed lines) and no `custom` (partner-written questions are "later").

**Category switches.** A category is on when its `-d2` pack is on; the Categories sheet toggles the three packs
of a category together through `usePackToggles` on each deck. `enabledCats` is derived from the `d2` toggles.

**`draw(req)`** (in `hooks/useBank.ts`; the only code that calls `deal`):

```ts
type Tier = 1 | 2 | 3 | 'n';                       // 'n' = the numbers deck
interface DrawReq { tier: Tier; cat?: CategoryId; avoid?: CategoryId[]; seed: string }
function draw(req: DrawReq): Promise<StepItem>;    // rejects with NoQuestions
```

1. `deck = decks[req.tier]`; `cats = req.cat ? [req.cat] : enabledCats − (req.avoid ?? [])` (numbers deck: no
   category filter).
2. `deck.deal(1, { categories: cats })`. If nothing comes back and the filter was narrowed, retry with
   `categories: enabledCats`.
3. Still nothing: retry on the neighbouring tier deck (`2` for tiers 1 and 3; `1` for tier 2) with
   `categories: enabledCats`. The numbers deck has no neighbour.
4. Still nothing: reject with `NoQuestions`. Callers show "The tide is out on questions. Try again in a
   moment." (cannot happen with the v1 bank unless content is removed).
5. Return `toStep(card, req.seed)`.

`deal` applies the fence union, pack toggles and Tonight, and records the card as seen for the Raft, so a
question dealt in any mode (Duel, Climb, Spar) does not come back until that difficulty's next tide.

**`toStep(card, seed)`** (pure): `opts = rng(seed + ':' + card.id).shuffle([answer, ...distractors])`,
`a = opts.indexOf(answer)`; copies `id`, `cat`, `d`, `q`, `explain`, `topics` and, for numbers items,
`num: { value, unit }`. Options are never stored or authored as "A/B/C".

**`halve(item, shuffle)`** (pure): returns two of the three indexes that are not `item.a`, taken from
`shuffle([the three wrong indexes])`. Used by half and half.

### 4.3 Daily Six: the seeded calendar

The Daily never calls `deal`. It is a pure function of the bank, the Raft and the day, so both phones compute
the same six with no server round trip and no race.

```ts
function pickDaily(bank: TriviaItem[], raftId: string, dayIndex: number): TriviaItem[];   // exactly 6
```

1. `eligible` = regular items (not the numbers file) with no `topics` and not `retired`, sorted by id.
   Split by difficulty into `E`, `M`, `H`.
2. `len = min(floor(|E| / 2), floor(|M| / 3), |H|)`; `cycle = floor(dayIndex / len)`; `slot = dayIndex % len`.
3. `r = rng(raftId + ':daily:' + cycle)`. For each difficulty build a **lane**: shuffle the category ids
   with `r.fork('cats' + d)`, shuffle each category's items with `r.fork(category + d)`, then read the
   categories round-robin (first item of each category in order, then the second of each, skipping
   categories that have run out).
4. Build the calendar: repeat `len` times: for each entry of the pattern `[E, E, M, M, M, H]` remove from that
   lane the first item whose category is not yet in today's six (the lane's first item if there is none)
   and append it to the day.
5. Return day number `slot`.

Guarantees (unit-tested): six items in difficulty order `[1,1,2,2,2,3]`; six different categories whenever
each lane still holds enough categories; no item appears twice within a cycle; identical output for identical
inputs; a different order in the next cycle.

**Opening a daily** (`openDaily(dayKey)`):

- `dayKey = day.today()` on this phone; `dayIndex = day.diff(day.key(space.createdAt), dayKey)`; session id
  `'daily-' + dayKey`.
- If the session is in the cache, open it. Otherwise `steps = pickDaily(bank, space.id, dayIndex).map(item =>
  toStep(toCard(item), space.id + ':' + dayKey))` and `createSession({ id, moduleId: 'party-trivia', mode:
  'daily', pace: 'async', reveal: 'per-session', autoNotify: false, config: { v: 1, day: dayKey, bank:
  BANK_REV }, steps })`.
  Creation with a fixed id is create-if-absent: if my partner's phone created it first, mine joins theirs.
- Partners in different time zones each use their own local day. Both `daily-<key>` sessions are ordinary
  shared sessions; the lobby's main card is always *my* today, and a daily my partner has played from the
  last `DAILY_OPEN_DAYS` days appears in my waiting stack. I cannot start a past day nobody started.
- **Integrity rule.** Every sealed answer carries the item id it answers. An answer whose `id` differs from
  the step's `id` (possible only if two phones on different app versions both created the same daily while
  offline) is void: it counts as not knowing, for that partner, on that question.
- **A daily only one of us played.** A daily is *past* when `day.diff(config.day, day.today()) >
  DAILY_OPEN_DAYS`. A past daily that I finished and my partner did not is finalised for me alone: `finishPlay`
  with `participants: [me]`, tier `quick`, and `finishedAt` in my `views` document. It writes no history and no
  shared totals. `finishPlay` marks the session finished, and a finished session takes no more answers, so
  that daily is closed for my partner too and leaves their waiting stack without comment.
- **A daily nobody finished.** A past daily that I created and neither of us has sealed is withdrawn
  (`useSession(id).withdraw()`).
- **Tidy before opening.** `createSession` rejects with `bank-full` once three of my async sessions in this
  module are banked, and an unplayed daily counts. Both clean-ups above therefore run on lobby mount *and* at
  the start of `openDaily`, before `createSession`. After them at most yesterday's daily and one leg can be
  banked, so today's six always opens, however long the partner is away. If `bank-full` is thrown anyway
  (clean-up needs the server and the phone is offline), show "Today's six will open when you're back online."
  and keep the Spar button.

A Daily question may occasionally be one you met in another mode (and the reverse), because the calendar
cannot consult the seen sets without breaking determinism. See 11.4 for the kit call that would close this gap.

### 4.4 Sessions: the Daily Six and a Duel leg

#### 4.4.1 Creating a Duel leg

Refused while I have `MAX_LEGS` legs floating (all mine locked in, partner not finished), while one of my own
unfinished legs exists (open that one), or while `useModuleSessions(...).canBank` is false. Otherwise, with
`seed = newId()`:

1. Draw rounds 1–7 in order: tier from the difficulty table, `avoid` = categories already drawn for this leg
   (seven different categories whenever seven are switched on).
2. Draw step 8, the tide-breaker, from tier `'n'`.
3. `createSession({ moduleId, mode: 'duel', pace: 'async', reveal: 'per-session', autoNotify: false, config:
   { v: 1, bank: BANK_REV }, steps })`, then navigate to `/s/<id>`.

No category picks and no speed bonus in a leg: both partners must face the identical set.

#### 4.4.2 Answering

- "Lock in" on step k calls `seal({ id: step.id, pick })` (tide-breaker: `seal({ id, n })`, `n` an integer
  0–9 999 999). There is no `unseal` anywhere in this module and no skip.
- Feedback is computed locally from the step snapshot (`pick === step.a`).
- Entries stay sealed from my partner until both have sealed every step (play-kit, reveal per session). The
  second partner to finish sees the result at once even if the first is offline.

#### 4.4.3 View machine (`nextView`, pure, `logic/flow.ts`)

```ts
interface FlowInput { steps: number; mine: number[]; revealedAll: boolean; hiddenForMe: number[] }
type View = { kind: 'question'; step: number } | { kind: 'waiting' } | { kind: 'result' };
```

`mine` is `useSealedAll(sessionId).mine` (steps I have sealed, on any of my devices) and `revealedAll` its
`allRevealed`. A session whose status is already `finished` (my partner's phone ran the finish sequence first) is
handled exactly like any other: I still get the result view, and the lobby still lists it as ready to pop until my
`views` document has `finishedAt`.

`U` = lowest step not in `mine` and not in `hiddenForMe`. `U` defined → `question U`; else not `revealedAll`
→ `waiting`; else `result`. The screen re-derives on mount, after "Next" on a feedback view, and continuously
while showing `waiting` (so it turns into the result by itself). Incoming changes never interrupt a question.

#### 4.4.4 Scoring (pure, `logic/score.ts`)

Seats: seat 0 is the member whose id sorts first (plain string compare), seat 1 the other. All shared results
are stored by seat so both phones compute byte-identical summaries.

`scoreDaily(steps, x, y)`: per step `xOk`, `yOk` (a void or absent answer is not ok). `known` = steps where
either is ok; `both`, `onlyX`, `onlyY`, `neither` partition the six; `twins` = steps where both picked the
same option; `each = [Σ xOk, Σ yOk]`.

`scoreDuelLeg(steps, x, y)`:

- For rounds 1–7: the round is **void** if either answer is a pass (4.9) or fails the integrity rule; a void
  round gives nobody points. Otherwise a correct pick earns `BASE`, or `BASE × FINAL_MULT` in round 7; a miss
  earns 0. Maximum 800.
- Higher total wins (`decidedBy: 'points'`).
- Level totals: the tide-breaker. Distance `|n − value|`; smaller distance wins (`decidedBy: 'tiebreak'`). A
  missing or void guess is beaten by any guess. Equal distances, or no valid guess from either: `winner:
  'draw'`, `decidedBy: 'level'`.
- The tide-breaker is asked in every leg (you cannot know in advance whether you will finish level) and its
  two guesses are always shown in the result as a flourish; it changes the outcome only when totals are level.

#### 4.4.5 The follow-up

One per result view, chosen by `pickFollowUp(rows)`: the hardest question (highest `d`, then latest) that
exactly one partner got right → "Ask them: how did you know that one?"; if none, a question both missed with
the same pick → "You both went for '{option}'. Where did that come from?"; if none → "Which payoff line would
you actually repeat to someone?" "Tell me later" adds `text` (trimmed to 100 characters) to the story queue
with `{ moduleId: 'party-trivia', owedBy }` where `owedBy` is the partner who knew it (absent for the other
two forms). One per game per member, recorded in my `views` document.

### 4.5 Duel, live

The room document (`party-trivia.rooms/<roomId>`, section 5.3) is the single source of truth. Every
transition is a compare-and-set through the room (`room.update`, `room.nextRound`), written as a pure function
`duelReduce(state, action)` that returns the same state when the action no longer applies. Both phones may
attempt any automatic transition; duplicates are no-ops.

**Driver rule.** For automatic transitions (start, auto-pick, washed-out replacement, automatic "Next"), seat
0's phone acts when the transition falls due and seat 1's phone acts only if it is still pending 3 seconds
later. Taps act at once from either phone. This keeps wasted deals rare; correctness never depends on it.

#### 4.5.1 Creating and starting

- "Set it up" is refused while an unfinished live room younger than `ROOM_IDLE_MS` exists (open that one).
  Otherwise room id `'duel-' + newId()`, initial state `{ kind: 'duel', phase: 'lobby', seats, pace, seed:
  roomId, … }`, then `notifyPartner(room, 'invite', "A live Duel is set up in Trivia Tides.")`.
- Each partner taps "Ready" (`room.setReady(true)`). When `room.ready.both` and `phase === 'lobby'`:
  `room.nextRound(start)` where `start` sets `phase: 'pick'`, `startAt = countdownStart(now(),
  COUNTDOWN_MS)`, `roundNo: 1`, `picker = rng(seed).int(0, 1)`, `offer = makeOffer(…)` and `pickBy = startAt +
  PICK_MS` (absent when untimed). While `now() < startAt` both phones show the countdown.

Room rounds: the lobby is room round 1; every asked question (including replacements and the tide-breaker)
is one further room round, so `room.roundKey` is a fresh seal key for each question.

#### 4.5.2 Picking a category

- `makeOffer(seed, roundNo, cats, used)` (pure): `cats` = switched-on categories with at least one unseen
  card in this round's tier deck (`deck.remaining({ categories: [c] }) > 0`, evaluated on the committing
  phone) and chosen fewer than twice in this duel; shuffle with `rng(seed + ':offer:' + roundNo)`, stable-sort
  by times chosen ascending, take three. If fewer than three qualify, fill from the switched-on categories.
- Picker: rounds 1–6 alternate starting from `picker`. Round 7 belongs to the partner with the lower score
  after round 6; level scores continue the alternation.
- A tap by the picker (or the auto-pick of `offer[0]` once `now() ≥ pickBy`) does: `item = await draw({ tier,
  cat, seed })`, then `room.update(pick)` which, only if `phase === 'pick'` and the round matches, sets
  `phase: 'question'`, `cat`, `item`, `openAt = countdownStart(now(), LEAD_MS)`.

#### 4.5.3 Answering

- The question renders when `now() ≥ openAt`. `ms = clamp(now() − openAt, 0, window)` at the moment of "Lock
  in"; the answer `{ pick, ms }` is submitted as a sealed document under `room.roundKey` (`useSealedRound`),
  so the server shows each partner only that the other "is in" until both exist.
- When the window ends and I have not locked in, my phone submits `{ pick: null, ms: window, late }` where
  `late = now() − (openAt + window) > DROP_MS`. The same check runs when the room screen mounts or the app
  becomes visible again, so a phone that was asleep or offline reports itself late.
- No clock (`untimed`): no window, no automatic submission, no `late`.

#### 4.5.4 Reveal, points and moving on

The reveal shows as soon as the sealed round is `revealed`. Points per seat:

```
speed  = window ? round(SPEED_MAX × (1 − ms / window)) : 0
points = correct ? (BASE + speed) × (roundNo === 7 ? FINAL_MULT : 1) : 0
```

So a round is worth up to 150, the last up to 300, a whole duel up to 1 200. "Next" (either partner, at least
`DWELL_MS` after the reveal appeared on that phone; or automatically after `AUTO_NEXT_MS` in timed paces)
calls `room.nextRound(commit)`. `commit` appends the round to `log`, adds the points, and then:

- rounds 1–6 → `phase: 'pick'` for the next round with its `picker`, `offer` and `pickBy`;
- round 7 with different totals → `phase: 'done'`, `winner`, `decidedBy: 'points'`;
- round 7 with level totals → the tide-breaker: `roundNo: 8`, `phase: 'question'`, `item` (drawn from tier
  `'n'` by the committing phone before the call), `openAt`.

Tide-breaker: both enter a number (`{ n, ms }`); smaller distance wins; equal distances go to the smaller `ms`
in timed paces; otherwise `winner: 'draw'`, `decidedBy: 'level'`. Scores are not changed by the tide-breaker.

#### 4.5.5 Washed-out rounds and drops

- A round is **washed out** when either revealed answer has `late: true` or is a pass (4.9), and this round has
  washed out fewer than `MAX_VOIDS` times. Nobody scores; the committing phone draws a replacement from the
  same tier and category and `room.nextRound(replace)` reopens `phase: 'question'` for the same `roundNo`.
  After `MAX_VOIDS` wash-outs a missing answer simply scores zero.
- If my partner's sealed answer is still missing `GRACE_MS` after the window ended, I see the paused overlay.
  Nothing is resolved while they are gone. When their phone returns it submits its late answer, the round
  washes out and play resumes.
- "Call it here" sets `phase: 'closed'`. A closed room, or one untouched for `ROOM_IDLE_MS`, has no result:
  no rewards, no record, no history. Dealt questions stay seen.
- Reloading either phone at any point restores the same view from the room document and the sealed answers.

### 4.6 The Climb

#### 4.6.1 State and moves (pure, `logic/climb.ts`)

```ts
interface ClimbCfg { steps: number; ropes: number; ledges: number[]; stars: [number, number, number];
                     tiers: (1 | 2 | 3)[] }                       // tiers.length === steps
interface ClimbState {
  v: 1; cfg: ClimbCfg;
  phase: 'question' | 'asked' | 'over';
  step: number;                 // the step being attempted, 1..steps
  best: number;                 // highest step cleared so far, 0..steps
  ropes: number;
  ledge: number;                // highest ledge reached, 0 = none
  safetyUsed: boolean;
  t: number;                    // questions opened so far, counting the current one (1-based)
  answerer: 0 | 1;              // who answers the current question (after any swap)
  asked: boolean;               // "ask for a hand" already used on this question
  tools: [{ half: boolean; swap: boolean }, { half: boolean; swap: boolean }];   // by seat; true = still held
  q: StepItem;                  // current question (the last one when over)
  hidden: number[];             // option indexes removed by half and half
  note?: { from: 0 | 1; text: string };
  last?: { item: StepItem; by: 0 | 1; pick: number | null; ok: boolean; void?: true;
           event: 'up' | 'ledge' | 'star' | 'rope' | 'fall' | 'summit' | 'out' | 'void' };
  log: { id: string; d: 1 | 2 | 3; by: 0 | 1; ok: boolean; tool?: 'half' | 'swap'; void?: true }[];
  end?: 'summit' | 'ropes' | 'called';
}
type ClimbMove =
  | { t: 'answer'; pick: number; next?: StepItem }
  | { t: 'ask' }
  | { t: 'half'; note?: string } | { t: 'swap'; note?: string } | { t: 'back'; note?: string }
  | { t: 'pass'; next?: StepItem }
  | { t: 'stop' };
function climbStart(cfg: ClimbCfg, first: StepItem): ClimbState;           // seat 0 answers first
function climbReduce(s: ClimbState, m: ClimbMove, seat: 0 | 1, shuffle: <T>(a: T[]) => T[]): ClimbState;
function climbTurn(s: ClimbState): 0 | 1 | null;    // question → answerer · asked → the helper · over → null
function climbPeek(s: ClimbState, pick: number): { over: boolean; nextTier?: 1 | 2 | 3 };
function starsFor(cfg: ClimbCfg, best: number): 0 | 1 | 2 | 3;             // thresholds at or below best
```

`climbReduce` throws `IllegalMove` for a move by the seat that is not on turn, in the wrong phase, with a
pick that is hidden or out of range, with a tool that seat no longer holds, or with a missing `next` when
the climb continues. Notes are trimmed to `NOTE_MAX`.

#### 4.6.2 Rules

- **Alternation.** Seat 0 answers the first question. The answerer of question number `t` is seat
  `(t − 1) % 2`, counting every question opened (including repeats of a step and replacements). A swap
  changes who answers that one question only.
- **Right answer:** `best = max(best, step)`. If `step` is a ledge, `ledge = step`. If `step === steps` the
  climb ends at the summit. Otherwise `step += 1`.
- **Miss:** `ropes −= 1` and the team stays on the same step with a fresh question of the same tier. If
  `ropes` reaches 0: with a ledge reached and `safetyUsed` false, the team is set back to stand on that ledge
  (`step = ledge + 1`, `ropes = 1`, `safetyUsed = true`); otherwise the climb is over.
- **The result is `best`**, the highest step ever cleared, even if the team was set back afterwards.
  Stars: one at 6, two at 9, three at 12.
- **Ask for a hand** (answerer, once per question): `phase: 'asked'`, turn passes to the helper.
- **Helper's choices while asked** (each partner holds one half and half and one swap for the whole climb,
  usable only as helper):
  - *Half and half:* `hidden = halve(q, shuffle)`, the tool is spent, turn returns to the answerer.
  - *Swap seats:* the helper becomes the answerer of this question and answers it now; the tool is spent.
  - *You've got this:* turn returns to the answerer; nothing is spent.
  - Any of the three may carry a note, shown to the answerer.
- **Pass** (never a button: sent automatically by the fence guard, 4.9): the question is void, no rope is
  spent, a replacement of the same tier opens and the alternation moves on.
- **Call it here** (`stop`, by whoever is on turn): the climb ends with the current `best`.
- **After any answer or pass that does not end the climb** the move carries the next question, drawn by the
  moving phone: `climbPeek` tells it the tier (the tier of the step the team will stand before), it calls
  `draw({ tier, seed: matchId })`, and only then sends the move. The result of my own answer is shown only
  after the move is accepted, so an answer cannot be changed after seeing the outcome. If the move fails
  (offline, conflict), the pick and the drawn question are kept in `sessionStorage` for the retry.

#### 4.6.3 On the Match kit

```ts
export const climbGame = defineGame<ClimbState, ClimbMove, ClimbConfig>({
  id: 'party-trivia.climb', name: 'the Climb', icon: '🧠', coop: true,
  setup: ({ config }) => climbStart(config.cfg, config.first),
  turn: climbTurn,
  move: (s, m, seat, { rng }) => climbReduce(s, m, seat, a => rng.shuffle(a)),
  result: s => s.phase !== 'over' ? null
    : { winner: starsFor(s.cfg, s.best) > 0 ? 'both' : 'nobody', reason: s.end, scores: [s.best, s.best] },
  summary: s => `Step ${s.step} · ${s.ropes} ${s.ropes === 1 ? 'rope' : 'ropes'}`,
  rewards: false,                     // finishPlay is the only payer (4.10)
  historyLimit: 1,                    // every move carries a whole question; `log` in the state is the record
  stats: false,                       // finishPlay records the play
  feed: false,                        // finishPlay posts the moments in 7.3
});
interface ClimbConfig { cfg: ClimbCfg; first: StepItem }
```

- Starting a climb: refused at `MAX_CLIMBS` open climbs. The creator draws the first question (tier 1), then
  creates the match with `{ vs: 'partner', first: 'random', config: { cfg: CLIMB, first } }`. No AI seat.
- The kit's own payouts, feed line and play count are off so that `finishPlay` is the only place rewards come from (4.10).
- **No kit rematch.** A rematch copies `config`, and `config.first` is a question you have both just answered. So the
  kit's rematch control is hidden (`showRematch={false}`) and "Climb again" opens a climb between you that started after
  this one, if there is one, and otherwise draws a new first question and creates a new match as above. If both of
  you tap in the same second there are two climbs, which `MAX_CLIMBS` allows.
- Turn notices, their clearing and stale matches (21 days) belong to the kit. A resignation through
  the kit is treated like "Call it here": the result uses `state.best`.
- Presence in a match: channel traffic in 5.5 drives the helper's live view; nothing depends on it.

#### 4.6.4 Short Climb (launch from Moonpath)

`launch.mode === 'climb'`, `launch.rounds = n` with `n` clamped to 3–7 (default 5). `shortCfg(n)` (pure): `steps: n`, `ropes: 2`,
`ledges: []`, `stars: [ceil(0.6 n), n − 1, n]`, tiers: the first `floor(0.4 n)` steps tier 1, the last
`max(1, round(0.2 n))` tier 3, the rest tier 2. For five steps: tiers `[1,1,2,2,3]`, stars at 3, 4 and 5.
Each partner still holds one half and half and one swap.

It runs on a durable room so both phones can join by a fixed id: room id `handoffSessionId(launch)`, initial
state `{ kind: 'climb', phase: 'setup', seats, launch }`. The seat-0 member draws the first question and calls
`room.update(begin)` (`phase: 'play'`, `climb: climbStart(shortCfg(n), first)`); the other phone waits 3
seconds for it and then does the same (the guard on `phase === 'setup'` makes the second call a no-op). Moves
are `room.update(s => ({ ...s, climb: climbReduce(s.climb, move, mySeat, rng(roomId + ':' + s.climb.t)
.shuffle) }))`, with `IllegalMove` shown as a toast. No notifications. When the climb is over, `finishPlay`
returns `returnTo` and the primary button reads "Back to Moonpath".

#### 4.6.5 Transport

`ClimbBoard` takes `{ state, mySeat, act(move): Promise<{ ok: true } | { ok: false; message: string }> }`.
`useMatchClimb(matchId)` adapts the Match kit; `useRoomClimb(roomId)` adapts the room. The board, the reducer
and the tests are shared.

### 4.7 Spar with Barnacle (solo)

- Seven rounds with the Duel difficulty table. Each round `makeOffer` gives three categories and I pick;
  `draw` deals one question; no clock; `BASE` per correct answer, doubled in round 7; no tide-breaker.
- Barnacle, for round `r` with `seed = runId`: `knows = barnacle.knows(seed + ':' + r, item.d)`; his pick is
  `item.a` when he knows, otherwise `barnacle.pick(seed + ':miss:' + r, [the three other indexes])`.
- The run (`{ id, round, offers, items, picks, barnacle }`) lives in component state mirrored to
  `sessionStorage` under `party-trivia.solo`. Nothing is written to shared documents during the run.
- At the end: my private solo stats (5.4) are incremented and `finishPlay({ id: runId, moduleId }, { tier,
  outcome: { kind: 'shared' }, participants: [me.id], feed: null })` with `tier: 'quick'` for my first
  `SOLO_PAID_RUNS` runs of the local day and `'none'` after that. No head-to-head, no shared totals, no
  history row.

### 4.8 Launch and quick start

`usePartyEntry()` is read on `/go/:blob`; every branch navigates with `replace: true`, and a damaged link (`null`) goes
to the lobby:

- **Moonpath launch** (`entry.launch` set, `launch` below): only `mode: 'climb'` is supported and any other mode is treated as
  `climb`. Skip the lobby and open `/r/<handoffSessionId(launch)>` (4.6.4).
- **Quick start** (no `entry.launch`; `mode: 'daily'` from the catalog's `quick` entry): if a
  result is ready to pop, open the oldest; otherwise open today's daily unless I have finished it, in which
  case show the lobby.

### 4.9 Fences and late changes

- `deal` already keeps every topic in the fence union out. The Daily excludes every item that has `topics`.
  The numbers file carries no `topics` (content rule).
- **Late fence guard** (a fence added after dealing, or not yet synced). Each `StepItem` carries the item's
  `topics`. A question whose topics intersect *my own* fences is never rendered on my phone:
  - in a Duel leg it is sealed at once as `{ id, pass: true }` and listed in `hiddenForMe`; the round is void
    for both (4.4.4);
  - in a live Duel my phone submits `{ pick: null, ms: 0, pass: true }` when the question opens and shows
    "Sitting this one out."; the round washes out and is replaced (4.5.5);
  - in a Climb my phone, when it is my turn to act on that question, sends `pass` with a replacement.
  To my partner each of these looks like an ordinary washed-out question. Nothing is attributed.
- A category switched off, or a card retired, after dealing still plays in games that already hold it.

### 4.10 Finish sequence

Runs on my phone the first time I reach a result view of a daily, a leg, a live duel or a climb. Every part is
idempotent. `gameId` is the session id, room id or match id.

1. Compute the summary from documents (4.4.4, the room state, or the climb state).
2. **Guarded batch** (5.4): counts the game into the shared totals and writes its history row exactly once,
   whichever phone gets there first. For a climb the row stores `prevBest`, the best height before this
   climb.
3. `finishPlay({ id: gameId, moduleId: 'party-trivia', launch }, input)` with the table in 7.1. For a climb,
   `outcome.best = best > prevBest && best >= 4`, reading `prevBest` from the history row (from the cached
   totals if the batch could not reach the server).
4. Set `finishedAt` in my `views` document and, for a daily or a leg, call `useSession(id).markWatched()` (no
   argument: every revealed step). The Sandbar's "ready to pop" bubble is driven by play-kit's `session.watched`, so
   without this call it would stay there until the session is pruned.
5. If `FinishResult.returnTo` is set, the primary button navigates there.

Not finished this way: a closed or idle live room, a climb called off before the kit's `minMoves`, a daily
only I played (4.3), a solo run (4.7).

**Housekeeping** (once per lobby mount, online, after the collections have loaded, at most 20 deletes). The Live kit never
deletes rooms, so this module does: a room that is closed or idle for more than a day, and a finished one older than
45 days (as long as play-kit keeps sessions), is deleted. Each phone deletes its own `party-trivia.answers` documents
of rooms that are gone, or that were finished more than a day ago (the room's `log` holds the picks).

### 4.11 Notifications sent

| When | Sent by | Kind | Text |
|---|---|---|---|
| I lock in the last question of a daily or a leg and my partner has not finished it | `notifyPartner` | `waiting` | "Today's Daily Six is ready when you are." / "A Duel leg is waiting in Trivia Tides." |
| I lock in the last question and my partner had already finished, and is not present in this session | `notifyPartner` | `reveal` | "A Trivia Tides result is ready to pop." |
| I set up a live Duel | `notifyPartner` | `invite` | "A live Duel is set up in Trivia Tides." |
| It becomes my partner's move in a climb | Match kit | turn | the kit's own "your turn" notice, cleared by the kit |

Nothing is sent from a live room after the invite, from a Short Climb, from a solo run, or as a reminder.
Both session kinds are created with `autoNotify: false`, so these are the only `waiting` and `reveal` notices.

Play-kit enforces the budget in overview 3.3: **one notice per module per day**, first come, first sent, and a
dropped notice is not retried. So a daily finished in the morning uses up the day's notice, and a later leg or
live invite sends nothing. That is accepted: every item still shows in the partner's lobby and Sandbar stack,
and no copy may promise that a notice was sent (never "We've told {Partner}").

---

## 5. Data model

### 5.1 The question snapshot

```ts
type CategoryId = 'nature' | 'science' | 'geography' | 'food' | 'words' | 'history' | 'art' | 'music'
                | 'screen' | 'games' | 'body' | 'things';
interface StepItem {
  id: string;                 // the bank item id
  cat: CategoryId; d: 1 | 2 | 3;
  q: string;
  opts: [string, string, string, string];   // already shuffled; identical on both phones
  a: 0 | 1 | 2 | 3;           // index of the correct option
  explain: string;            // the payoff line
  topics?: Topic[];           // for the late fence guard
  num?: { value: number; unit?: string };   // numbers items only
}
```

About 450 bytes each. The correct index travels in shared documents; hidden information is kept by not
rendering it (the platform's honour system), which is right for a game between partners.

### 5.2 Play-kit documents (through kit calls only)

```ts
// party-play-kit.sessions
type DailySession = PartySession<{ v: 1; day: LocalDay; bank: number }, StepItem, DailySummary>;   // id 'daily-<day>'
type DuelSession  = PartySession<{ v: 1; bank: number }, StepItem, DuelSummary>;                   // 8 steps

// party-play-kit.entries: sealed until both partners have sealed every step
type TriviaEntry = Sealed<TriviaAnswer>;
interface TriviaAnswer { id: string; pick?: 0 | 1 | 2 | 3; n?: number; pass?: true }   // never null

interface DailySummary { v: 1; kind: 'daily'; seats: [MemberId, MemberId];
  known: number; both: number; onlyX: number; onlyY: number; neither: number; twins: number;
  each: [number, number]; rows: Row[] }
interface DuelSummary { v: 1; kind: 'duel'; live: boolean; seats: [MemberId, MemberId];
  scores: [number, number]; winner: 0 | 1 | 'draw'; decidedBy: 'points' | 'tiebreak' | 'level';
  tb?: { value: number; unit?: string; x: number | null; y: number | null };
  rows: Row[] }
interface Row { id: string; x: number | null; y: number | null; pts?: [number, number]; void?: true }
```

Summaries carry `rows`, so history never needs the sealed entries again.

### 5.3 Live kit room documents (`party-trivia.rooms/<roomId>`, via `useRoom`)

```ts
type RoomState = DuelRoom | ClimbRoom;

interface DuelRoom {
  v: 1; kind: 'duel';
  phase: 'lobby' | 'pick' | 'question' | 'done' | 'closed';
  seats: [MemberId, MemberId]; createdBy: MemberId; createdAt: number; touchedAt: number;
  pace: 'brisk' | 'easy' | 'untimed'; seed: string;
  startAt?: number;
  roundNo: number;                        // 1..7; 8 = tide-breaker
  picker?: 0 | 1; offer?: CategoryId[]; pickBy?: number;
  cat?: CategoryId; item?: StepItem; openAt?: number;
  voids: number;                          // wash-outs of the current round
  chosen: Partial<Record<CategoryId, number>>;
  scores: [number, number];
  log: { roundNo: number; item: StepItem; picks: [number | null, number | null]; ms: [number, number];
         pts: [number, number]; void?: true }[];
  tb?: { item: StepItem; n: [number | null, number | null]; ms: [number, number] };
  winner?: 0 | 1 | 'draw'; decidedBy?: 'points' | 'tiebreak' | 'level';
}
interface ClimbRoom { v: 1; kind: 'climb'; phase: 'setup' | 'play'; seats: [MemberId, MemberId];
  touchedAt: number; climb?: ClimbState; launch: PartyLaunch }

// party-trivia.answers: one sealed document per member per asked question, seal key = room.roundKey
interface LiveAnswer { pick?: 0 | 1 | 2 | 3 | null; n?: number | null; ms: number; late?: true; pass?: true }
```

Every state change goes through `room.update` or `room.nextRound`, which are compare-and-set; each reducer
action first checks `phase` and `roundNo`, so a duplicate returns the state unchanged. `touchedAt` is set by
every action and drives the idle rule. Ready flags are the room's own per-round markers (`room.setReady`).

### 5.4 Match kit and module documents

```ts
// party-trivia.climb.matches: MatchDoc<ClimbState, ClimbMove, ClimbConfig>, moves by compare-and-set (kit)

// party-trivia.views: id `${gameId}.${memberId}`; shared; written only by that member with db.merge
interface ViewDoc { finishedAt?: number; later?: true }

// party-trivia.history: id = gameId; written once, inside the guarded batch
interface HistoryDoc { at: number; seats: [MemberId, MemberId]; path: string;      // route of the result view
  mode: 'daily' | 'duel' | 'climb'; live?: true; short?: true;
  daily?: { day: LocalDay; known: number; each: [number, number] };
  duel?: { scores: [number, number]; winner: 0 | 1 | 'draw'; decidedBy: 'points' | 'tiebreak' | 'level' };
  climb?: { best: number; steps: number; stars: 0 | 1 | 2 | 3; end: 'summit' | 'ropes' | 'called';
            prevBest: number } }

// party-trivia.tallies: id 'raft'; only ever changed inside the guarded batch
interface Tallies {
  dailies: number; dailyKnown: number;                    // pair dailies and questions known between us
  duels: number; duelLevel: number; duelWins: Record<MemberId, number>;
  climbs: number; climbBest: number; climbStars: number; summits: number;
}

// party-trivia.counted: id = gameId; the guard
interface Counted { at: number; by: MemberId }

// party-trivia.solo: id = memberId; created with { private: true }; only its author ever sees it
interface SoloStats { runs: number; wins: number; level: number; answered: number; correct: number }
```

**The guarded batch** is the module's own compare-and-set:

```ts
await db.batch([
  { op: 'set', coll: 'party-trivia.counted', id: gameId, data: { at: now(), by: me.id }, opts: { ifRev: 0 } },
  { op: 'set', coll: 'party-trivia.history', id: gameId, data: historyRow },
  { op: 'inc', coll: 'party-trivia.tallies', id: 'raft', field: 'duels', by: 1 },
  { op: 'inc', coll: 'party-trivia.tallies', id: 'raft', field: 'duelWins.' + winnerId, by: 1 },   // or duelLevel
]);
```

- Daily: `dailies +1`, `dailyKnown +known`. Climb (full, not short): `climbs +1`, `climbStars +stars`,
  `summits +1` at the summit, and a `merge` of `climbBest` to `max(cached climbBest, best)`. A Short Climb
  writes history only.
- `ConflictError` means the other phone already counted it: expected, swallow it. `OfflineError`: leave it;
  the lobby retries on mount for finished games with no `counted` document in the cache (at most five).

Device and member settings: `useMySetting('party-trivia.pace', 'brisk')`. Category switches live in deck-kit
(`usePackToggles`). Seen sets, cycles and marks are deck-kit's.

### 5.5 Ephemeral channel traffic (nothing stored, never required for correctness)

Channel `party-trivia.g.<gameId>`:

```ts
type LiveMsg =
  | { t: 'here'; view: 'question' | 'other' }       // on view change and every 10 s
  | { t: 'eye'; opt: number | null };               // Climb: the option the answerer currently has selected
```

- `partnerState` for the shell: `'sealed'` when their sealed answer for the current question exists; else
  `'thinking'` when a `here` with `view: 'question'` arrived in the last 15 seconds; else `'here'` when
  presence is online and `at` this module; else `'away'` (a sleeping otter, never text about the partner).
- "Present in this session" (for the `reveal` notification rule) = a `here` within the last 25 seconds.
- `eye` lets the helper's read-only view show a soft outline on the option the answerer is considering.
- Platform presence carries only "on the Sandbar · Trivia Tides".

---

## 6. Content needed

All content is original, bundled and written to overview 6.1 and the content research note (section 1.7).
The engine never imports a content file directly; it goes through `content/index.ts`.

### 6.1 Item shape (`content/types.ts`)

```ts
interface TriviaItem {
  id: string;                      // '<prefix>-<4 digits>', never renumbered or reused
  rev?: number;                    // bump on a wording fix; a change of meaning takes a new id
  retired?: boolean;
  q: string;                       // at most 140 characters, ends with '?'
  answer: string;                  // at most 36 characters
  distractors: [string, string, string];   // each at most 36 characters, same kind and scale as the answer
  category: CategoryId;
  difficulty: 1 | 2 | 3;
  explain: string;                 // the payoff line: one sentence, at most 160 characters
  stability: 'timeless' | 'slow';  // 'slow' = re-check yearly
  verifiedOn: string;              // ISO date of the second, independent check
  sourceNote: string;              // two references, 'A: … | B: …', at most 140 characters; never shown
  numeric?: { value: number; unit?: string };   // numbers file only in v1
  topics?: Topic[];                // only when the item touches a fence topic
}
```

### 6.2 Files and quantities

| File | Category | Glyph | Id prefix | v1 minimum (easy / medium / hard) | Comfortable |
|---|---|---|---|---|---|
| `content/nature.ts` | Nature and animals | 🌿 | `tna` | 45 (14 / 22 / 9) | 95 |
| `content/science.ts` | Science and space | 🔭 | `tsc` | 45 | 95 |
| `content/geography.ts` | Around the world (physical geography) | 🧭 | `tge` | 45 | 95 |
| `content/food.ts` | Food and drink | 🍋 | `tfo` | 45 | 95 |
| `content/words.ts` | Words and language | 🔤 | `two` | 45 | 95 |
| `content/history.ts` | History (before 2000) | 🏺 | `thi` | 45 | 95 |
| `content/art.ts` | Art and design | 🎨 | `tar` | 45 | 95 |
| `content/music.ts` | Music | 🎵 | `tmu` | 45 | 95 |
| `content/screen.ts` | Screen and stage (classics and craft) | 🎭 | `tsn` | 45 | 95 |
| `content/games.ts` | Games and sports (rules, not records) | 🎲 | `tga` | 45 | 95 |
| `content/body.ts` | Body and mind | 🦴 | `tbo` | 45 | 95 |
| `content/things.ts` | Everyday things and inventions | 🔧 | `tth` | 45 | 95 |
| `content/numbers.ts` | tide-breakers, five per category | | `tnu` | 60 | 60 |
| **Total** | | | | **600** | **1,200** |

Each file default-exports `TriviaItem[]`, is lazily imported (about 20 KB each at v1 size) and can be written
by a different person without touching any other file. `content/index.ts` holds `CATEGORIES` (id, title,
glyph, loader), the `COUNTS` manifest (`Record<CategoryId, [easy, medium, hard]>` plus `numbers`) and
`BANK_REV` (an integer bumped on every content change).

Difficulty mix per file: 25–35% easy, 45–55% medium, 15–25% hard (30 / 50 / 20 overall). Definitions: **easy**,
about four in five adults would know it; **medium**, about half; **hard**, about one in four, yet the answer
makes sense once heard. At most 10% of the bank is `stability: 'slow'`. At most 5% carries `topics`.

### 6.3 Writing standards

1. **Exactly one defensible answer.** The stem pins it. Opinions become measurable claims. If a careful
   reader could argue for a second option, tighten the stem or cut the item.
2. **No time-sensitive wording.** No "currently", "latest", "newest", "recently", "this year", "today", "so
   far". No record holders, populations, rankings, prices, sales, award counts, or counts science keeps
   revising. A dated fact is anchored to its date ("In 1969 …").
3. **Same-scale distractors.** Same kind of thing, same scale, similar length. The correct answer is the
   longest option in at most 30% of items. Distractors come from plausible confusions, never jokes, never
   "all of the above" or "none of these".
4. **Positive stems.** No "which of these is NOT" (at most 2% of the bank, and only where the negative is the
   point). Never "which of the following is true".
5. **Figure-out-able.** At least 40% of items can be reasoned toward aloud (word roots, elimination, everyday
   physics). This is what makes the Climb a conversation.
6. **The payoff line adds something.** One sentence that is true, new and worth repeating; it never merely
   restates the answer and never starts with "Correct". Hedge honestly where history is unsure ("is thought
   to").
7. **Inclusive and calm.** No politics, no living public figures, no tragedies as trivia, no brands as
   answers, nothing that needs one country's schooling. British spelling; metric first.
8. **Disputed "famous facts" are cut**, not reworded. `content/cutlist.ts` holds keyword patterns the lint
   rejects, starting with: the wall "visible from space", using a tenth of the brain, a goldfish's memory,
   the tongue's taste zones, bulls and the colour red, a famously short emperor, horned helmets, lightning
   striking twice, counts of continents or oceans, "the only continent in all four hemispheres", colours in
   a rainbow, blue blood, glass as a liquid, whether a tomato is a fruit, how many senses people have.
9. **Checked twice, independently.** Pass one: the writer confirms the answer against a reference before
   writing the stem, and records it as `A:` in `sourceNote`. Pass two: a different checker sees only the stem
   and the four options in shuffled order, picks an answer and confirms it against a *different* reference,
   recorded as `B:`; `verifiedOn` is the date of pass two. Any disagreement, any hesitation, or two
   defensible options: cut. When in doubt, cut.

Category notes: *nature*: no "fastest / largest" claims unless long settled and precisely worded. *science*:
no moon counts, no "newest" discoveries. *geography*: physical features only; no capitals, borders or
populations. *food*: techniques, ingredients, origins only where undisputed; any alcoholic drink carries
`topics: ['alcohol']`. *words*: only well-attested etymology. *history*: before 2000, dated, no casualty
counts; anything religious carries `topics: ['faith']`. *art*: techniques, colour, architecture terms.
*music*: instruments, notation, basics; no charts. *screen*: craft terms and long-settled classics before
2010; no box office. *games*: rules, equipment, scoring terms; no champions. *body*: anatomy and the senses;
no health advice, no diet claims; anything about illness carries `topics: ['health']`. *things*: how everyday
objects work; avoid disputed "who invented it".

### 6.4 Numbers file (tide-breakers)

Sixty items, five per category, each with `numeric`, an `answer` that is the same number as text, and three
numeric distractors (so the file is ready for the deferred closest-guess mode). Rules: a whole number from 20
to 9 999 999 that most people can only estimate; one fixed value (no ranges, no "about"); a `unit` of one or
two words; no `topics`; never a year of an event some people simply know by heart.

### 6.5 Content tests (`content/content.test.ts`)

- `lintDeck(cards, { trivia: true, textOf: c => c.q })` returns no issues for every file.
- Module lint (`logic/lint.ts`, pure): id format, prefix matches the file, ids unique across all files; each
  file contains only its own category; counts meet the v1 minimum and equal `COUNTS`; difficulty mix in
  range; length limits; stem ends with "?"; three distinct distractors, none equal to the answer after
  `normalizeGuess`; a numeric-looking answer has only numeric-looking distractors; the answer is the strictly
  longest option in at most 30% of a file; no banned time words; no cut-list pattern; no "all of the above"
  or "none of"; `explain` is one sentence, ends with a full stop and does not contain the stem;
  `sourceNote` matches `A: … | B: …` with two different references; `verifiedOn` is a valid ISO date;
  numbers items satisfy 6.4; no banned word from overview section 8 in any player-facing string.

### 6.6 Original examples (the engine's test fixtures)

These were written for this spec and have **not** been through the two-reference check. Before they ship in the
bank, each goes through rule 9 of 6.3 like any other item and gets its `sourceNote` and `verifiedOn`.

| id | Cat · diff | Stem | Answer | Distractors | Payoff line |
|---|---|---|---|---|---|
| tna-0001 | nature · 1 | A group of sea otters resting together on the water is called a what? | A raft | A pod · A school · A float | Resting otters often wrap themselves in kelp so the raft does not drift apart. |
| tsc-0001 | science · 2 | Which planet in our solar system has the shortest day? | Jupiter | Mercury · Mars · Neptune | The largest planet is also the fastest spinner, turning once in just under ten hours. |
| tge-0001 | geography · 1 | The Challenger Deep, the deepest known point of the sea, lies in which ocean? | Pacific | Atlantic · Indian · Arctic | It sits in the Mariana Trench, nearly eleven kilometres below the surface. |
| tfo-0001 | food · 2 | Which spice is made from the dried stigmas of a crocus flower? | Saffron | Turmeric · Paprika · Cardamom | Each flower gives only three stigmas, picked by hand, which is why it is sold by the pinch. |
| two-0001 | words · 1 | A word that reads the same forwards and backwards, like "level", is called a what? | A palindrome | An anagram · An acronym · A homonym | The name comes from Greek words meaning "running back again". |
| two-0002 | words · 3 | What is the small dot over a lowercase "i" or "j" called? | A tittle | A serif · A macron · A cedilla | It may be where "to a T" began, shortened from "to a tittle", though nobody can prove it. |
| thi-0001 | history · 1 | In which decade did people first walk on the Moon? | The 1960s | The 1950s · The 1970s · The 1980s | The first landing was in July 1969; the last crewed one came in December 1972. |
| tar-0001 | art · 2 | Which three colours of light do screens mix to make every other colour? | Red, green and blue | Red, yellow and blue · Cyan, magenta and yellow · Red, green and yellow | Shine all three at full strength and you get white, the reverse of mixing paints. |
| tmu-0001 | music · 1 | How many lines make up a standard musical staff? | Five | Four · Six · Seven | Medieval chant was written on four lines; the fifth became standard as music's range grew. |
| tsn-0001 | screen · 2 | In film-making, what does a Foley artist create? | Everyday sound effects | Painted backdrops · Stunt sequences · Lighting plans | Footsteps, rustling coats and creaking doors are usually performed afterwards in a studio. |
| tga-0001 | games · 1 | In indoor volleyball, how many players does each team have on court? | Six | Five · Seven · Eight | Players rotate one position clockwise each time their side wins back the serve. |
| tbo-0001 | body · 3 | Which is the smallest bone in the human body? | The stapes | The incus · The malleus · The hyoid | It sits in the middle ear, is shaped like a stirrup and is roughly the size of a grain of rice. |
| tth-0001 | things · 1 | On a standard six-sided die, what do opposite faces always add up to? | Seven | Six · Eight · Nine | One faces six, two faces five and three faces four. |
| tnu-0001 | music · 2 · numeric 88 "keys" | How many keys does a standard modern piano have? | 88 | 76 · 85 · 92 | Fifty-two of them are white and thirty-six are black. |
| tnu-0002 | body · 2 · numeric 206 "bones" | How many bones are there in a typical adult human body? | 206 | 186 · 212 · 230 | A newborn has many more separate pieces, which fuse together over the years. |

### 6.7 Small banks

- Barnacle's lines come from play-kit (`barnacle.line`). This module adds one local bank, `SOLO_QUIPS`: 16
  one-liners for the Spar reveal, in four groups of four (he knew and I knew; he knew and I did not; I knew
  and he did not; neither). Examples: "Knew it. Read it on a crisp packet." · "I had it, then I lost it in my
  whiskers." · "Neither of us. Let us never speak of it."
- Status lines for the Climb (about 12) and Duel result titles are in section 3; the builder writes the "How
  it works" sheet (five lines per mode).

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Rewards (only through `finishPlay`)

| Game | Tier | Outcome | Participants |
|---|---|---|---|
| Daily Six, both played | `standard` | `{ kind: 'shared' }` | both |
| Daily Six, only I played (finalised, 4.3) | `quick` | `{ kind: 'shared' }` | me |
| Duel leg or live Duel, at least 5 rounds scored | `standard` | `{ kind: 'versus', winner }` (`MemberId` or `'draw'`) | both |
| Duel with fewer than 5 scored rounds | `quick` | same | both |
| Climb, at least 4 questions answered | `standard` | `{ kind: 'coop', stars, best }` | both |
| Climb, fewer than 4 questions | `quick` | same | both |
| Short Climb (launch) | `quick` | `{ kind: 'coop', stars }` | both |
| Spar with Barnacle, first three runs of the day | `quick` | `{ kind: 'shared' }` | me |
| Later solo runs | `none` | | me |

- Both players of a Duel earn the same Shells; winning adds nothing.
- **Co-op Pearl:** play-kit grants it for `stars === 3` or `best === true` (a new best height of at least
  step 4), capped at one per day for the domain. A Short Climb never sets `best`.
- **Pair Pearl** eligibility follows from `participants` holding both members; play-kit decides and caps it.
- Never rewarded: speed, accuracy, the tide-breaker, tools left unused, playing more solo runs.
- `summaryLine` for Moonpath: "Reached step 4 of 5 in Trivia Tides".

### 7.2 Notifications

The four rows of 4.11. No reminders, nothing about inactivity.

### 7.3 Activity feed (`feed` in `finishPlay`; left out unless one of these)

| Moment | Text (a predicate, no question or answer text) |
|---|---|
| Daily Six with `known === 6`, both played | "knew all six of today's Daily Six between you" |
| Climb reaching the summit | "climbed all twelve steps in Trivia Tides" |
| Climb with a new best height of at least 6 (and not the summit) | "set a new best on the Climb: step 9" |
| Duel decided by the tide-breaker | "settled a Duel on the tide-breaker" |

The first-play line is posted by `finishPlay` itself, so this module does not send one. Leave `feed` out (`undefined`)
rather than passing `null` when no row applies: play-kit then adds its own co-op moments, once. Link:
`link('party-trivia', historyRow.path)`. Both phones pass the same text; play-kit posts once. Ordinary
Duel results are not posted.

### 7.4 Stats

- **Shared totals** from `party-trivia.tallies`, shown on the lobby strip and `/history`:
  "Dailies together: {dailies} · {dailyKnown} of {dailies × 6} known between you" ·
  "Duels: {me} {x} · {partner} {y} · level {z}" · "Best climb: step {climbBest} · {summits} summits".
  Always "x of y", never a percentage.
- **Kit stats** through `finishPlay`: `stats: { plays: 1 }` plus one of `dailies: 1`, `duels: 1`, `climbs: 1`;
  `bests: { climbBest: best }` for a full Climb only. Keys are short because play-kit namespaces them by module
  and rejects the whole call for a key outside `^[a-z][A-Za-z0-9]{0,31}$` (no dots). Both phones pass the same
  pair-level numbers, so read them with `max`. The head-to-head record for the Duel is recorded by play-kit from the
  versus outcome. The Match kit's own recording is off for the Climb (`stats: false`, 4.6.3).
- **Solo stats** (`party-trivia.solo`, private): shown only to their owner on the Spar card: "{runs} spars ·
  {wins} won · {correct} of {answered} answered". Never shown to the partner, never compared.
- No calendar streak anywhere. The daily shows a plain count of dailies played together.

---

## 8. Juice and delight

- **Lock in:** the chosen option squashes, a bubble rises to the shell header; `partySfx.seal()`,
  `haptics.light()`.
- **Right:** a tick draws itself, the option ripples like a wave reaching it; `sfx.play('success')`,
  `haptics.success()`; my otter `delighted`. **Not this time:** the correct option lifts gently instead;
  `sfx.play('splash')` at low volume; no buzzer, no shake, no red flash.
- **Payoff line:** slides up from the waterline 300 ms after the result with a small wave glyph.
- **Live Duel:** 3-2-1 in the display font; the countdown ring drains like a tide line, `sfx.play('tick')` in
  the last three seconds; points fly to the score with `floatText`; round 7 opens with a "Spring tide"
  banner and a rising swell (`sfx.play('whoosh')`). Winner's otter `smug` for one beat, then both
  `delighted`; `celebrate('shells')` once.
- **Tide-breaker:** both guesses appear as buoys on a number line and the true value drops between them as a
  marker; the nearer buoy bobs.
- **Daily Six:** six shells along the top fill as I answer; on the pair result they flip to pearls one at a
  time with `partySfx.pop()`; six of six: `celebrate('pearls')`.
- **Climb:** the two otters hop up a step together, the rope taut between them; a rope frays strand by strand
  on a miss; setting back to a ledge is a slow slide with a soft `sfx.play('slide')`; stars pop at 6, 9 and
  12 (`sfx.play('levelup')`); the summit lights the lighthouse lamp and runs `celebrate('stars')`. Half and
  half washes two options away with a small wave; swap seats makes the otters trade places with a spin.
- **Barnacle:** hosts the lobby line and the Spar; in the Spar his pick appears with a quip from `SOLO_QUIPS`.
- Reduced motion: every item above becomes a cross-fade; sounds and haptics follow device preferences.

---

## 9. Accessibility and settings

- Options are a labelled radio group of real buttons; the selected state and, after lock-in, "Correct answer"
  / "Your pick" / "{Partner}'s pick" are announced as text. Focus order: stem, options, lock in.
- Every result is words plus an icon. No information is colour-only.
- **Timers are a choice.** The live Duel offers Brisk, Easy and No clock before every game and shows the pace
  to both before "Ready". A Duel leg, the Daily Six, the Climb and the Spar have no clock at all.
  `CountdownRing` uses its `calm` variant in Easy.
- Reveals announce: "Correct. {payoff}" or "Not this time. The answer was {answer}. {payoff}". Live reveals
  add both picks and the points.
- The cliff has the text alternative in 3.7; star, ledge and rope changes are announced in the status line.
- No typing is required anywhere. The helper note is optional; the tide-breaker uses the on-screen keypad with
  44 px keys and also accepts a hardware keyboard.
- Text scales to 200%: options wrap; the cliff strip collapses to a one-line status above the question.
- Reduced motion: no flights, no ripples; the ring becomes a shrinking bar.
- Settings: pace (per member, remembered), categories (shared). Comfort (fences) is reachable from the lobby
  menu through deck-kit's `ComfortPanel`.
- Copy: second person, gender-neutral, none of the banned words in overview section 8; a miss is "not this
  time", never a verdict, and nobody is described as the one who did not win.

---

## 10. Acceptance checklist

1. The lobby opens instantly from cache; "Play today's six" puts question 1 on screen in one tap, and each
   answer takes two taps (option, "Lock in").
2. Daily Six: both phones show the same six questions with the same option order; `pickDaily` gives six
   different categories in difficulty order easy, easy, medium, medium, medium, hard; the next day's six
   share no item with today's.
3. After each lock-in I see right or not plus the payoff line; nothing of my partner's picks is visible until
   both have finished; the pair result reads "Between you, you knew {n} of 6" with no ranking and no
   percentage.
4. Duel leg: eight steps (seven questions and the tide-breaker) identical on both phones; 100 per correct
   answer, 200 for the seventh; level totals are decided by the nearer tide-breaker guess; equal distances
   give "A dead heat".
5. Live Duel: both tap "Ready", both see the same 3-2-1, the picker chooses one of three categories, both see
   the question at the same moment; a correct answer scores 100 plus up to 50 for speed and double in round
   7; the round-7 picker is the partner who is behind.
6. Live Duel, No clock pace: no ring, no speed bonus, nothing times out.
7. Live Duel robustness: reloading either phone mid-round restores the same view; a phone that sleeps through
   a question for more than 15 seconds washes that round out and a fresh question replaces it; "Call it
   here" ends the room with no rewards and no record.
8. Climb: partners alternate as answerer; a miss costs a rope and repeats the step with a new question; stars
   appear at steps 6, 9 and 12; using up the last rope after reaching a ledge returns the team to that ledge
   once with one rope; the result is the highest step cleared. "Climb again" starts with a different first question.
9. Climb tools: "Ask for a hand" passes the turn to the helper; half and half removes two wrong options for
   the answerer; swap seats lets the helper answer that question; each partner can use each tool once per
   climb; a helper note of up to 80 characters reaches the answerer.
10. A question dealt in a Duel, a Climb or a Spar does not come back in any of those modes until that
    difficulty's deck has been through every card; switching a category off stops it being dealt, and at
    least six stay on.
11. Spar with Barnacle works offline and unpaired, shows Barnacle's pick each round, and changes neither the
    head-to-head line nor the shared totals nor history.
12. Every reveal in every mode shows the payoff line; "See every question" lists them all again.
13. After a week in which only A plays, A can still open today's six every day, and B's lobby offers at most
    yesterday's daily besides today's.
14. **Two-phone scenario.** (a) B is offline. A plays today's six, then deals and plays a Duel leg; A's lobby
    shows the daily as "Yours are in" and one leg floating. (b) B comes online and finds the waiting stack
    with both. (c) B plays the six and, on locking in the sixth, sees "Between you…" immediately although A
    is now offline; B plays the leg and sees the Duel result. (d) A opens later and sees the same two
    results, the same scores and the same winner. (e) Each partner is rewarded once per game; reloading or
    revisiting a result grants nothing more. (f) The shared totals show exactly one more daily and one more
    duel, and the record line agrees on both phones.
15. A topic fenced by either partner is never dealt and never in a daily; a fence added by B after A dealt a
    leg hides that question on B's phone and the round counts for neither.
16. Launched from Moonpath (`mode: 'climb'`, five rounds), both phones land in the same Short Climb without a lobby,
    and the result's main button returns to Moonpath with a handoff result written.
17. Not paired yet: the Daily Six and the Spar work; Duel and Climb are gated.
18. Content: at least 600 items over the twelve categories and the numbers file; `content.test.ts` passes
    both lints; every item has `verifiedOn` and a two-reference `sourceNote`.
19. `node scripts/check.mjs party-trivia` is clean: unit tests cover everything in 11.2.
20. `node scripts/play.mjs party-trivia` passes the scenario in 11.3; screenshots at 390 px show no clipped
    stems or options in either theme and no horizontal scroll at 360 px.
21. No copy contains a percentage, a banned word from overview section 8, or any line about a partner not
    having played.

---

## 11. Build notes

**Size:** L, about 2,800 lines of code excluding content. Content: 600 items, about 270 KB of data in
thirteen lazily imported files.

### 11.1 File breakdown

```
src/features/party-trivia/
  feature.ts                 id 'party-trivia', title 'Trivia Tides', tagline 'Duel, climb, or six a day', icon '🧠'
                             (🌊 belongs to Same Wave)
  App.tsx                    PartyProviders, launch handling, routes
  config.ts                  constants (4.1)
  decks.ts                   the four defineDeck calls, toCard
  content/types.ts  index.ts  cutlist.ts  quips.ts
  content/nature.ts … things.ts (12 files)   content/numbers.ts   content/content.test.ts
  logic/types.ts             shapes from section 5
  logic/step.ts              toStep, halve                         (+ step.test.ts)
  logic/daily.ts             pickDaily                             (+ daily.test.ts)
  logic/score.ts             scoreDaily, scoreDuelLeg, livePoints, tieBreak, pickFollowUp   (+ score.test.ts)
  logic/flow.ts              nextView, lobby buckets               (+ flow.test.ts)
  logic/duel.ts              duelReduce, makeOffer, pickerFor      (+ duel.test.ts)
  logic/climb.ts             climbStart, climbReduce, climbTurn, climbPeek, starsFor, shortCfg   (+ climb.test.ts)
  logic/solo.ts              solo run reducer, Barnacle picks      (+ solo.test.ts)
  logic/lint.ts              module content lint                   (+ used by content.test.ts)
  game.ts                    climbGame (defineGame)
  hooks/useBank.ts           deck handles, draw, enabledCats, toggleCat
  hooks/useTriviaSessions.ts lobby buckets over play-kit sessions, matches and rooms
  hooks/useFinish.ts         finish sequence and guarded batch
  hooks/useDuelRoom.ts       room, sealed round, timers, driver rule
  hooks/useClimb.ts          useMatchClimb, useRoomClimb
  hooks/useLiveLink.ts       channel heartbeat, partnerState, eye
  ui/QuestionCard.tsx  OptionList.tsx  LockBar.tsx  PayoffPanel.tsx  NumberPad.tsx  ScoreStrip.tsx
  ui/ResultList.tsx  Cliff.tsx  CategoryTiles.tsx
  screens/Lobby.tsx  SessionScreen.tsx  DailyResult.tsx  DuelResult.tsx  RoomScreen.tsx  DuelLive.tsx
  screens/ClimbScreen.tsx  ClimbBoard.tsx  Solo.tsx  History.tsx  sheets.tsx
  e2e.play.mjs   README.md
```

**Order of work.** (1) `logic/*` with tests against the fixtures of 6.6; (2) shared `ui/*`; (3) Daily Six end
to end (the reference path: session, feedback, waiting, pair result, finish); (4) Duel leg (reuses 3);
(5) Climb on the Match kit; (6) Spar; (7) live Duel; (8) Short Climb launch; (9) history and polish. Content
files are written in parallel from the start against `content/types.ts` and the lint.

### 11.2 Pure logic that needs unit tests

- `toStep`: answer index correct, deterministic per seed, all four positions occur across seeds. `halve`:
  never hides the answer, exactly two.
- `pickDaily`: the guarantees in 4.3; changes with `raftId`; wraps into a different order after `len` days;
  ignores items with `topics`, numbers items and retired items.
- `scoreDaily`: partition sums to six; void answers; twins. `scoreDuelLeg`: double final round; void rounds;
  every tie-break branch (nearer, missing guess, equal, both missing).
- `livePoints`: 0 ms, half window, full window, untimed, round 7. `tieBreak` live: distance, then time.
- `makeOffer`: three distinct, fresh categories first, deterministic, fills when few qualify. `pickerFor`:
  alternation and the round-7 rule.
- `duelReduce`: every action is a no-op when its phase or round guard fails; start, pick, commit for rounds
  1–7, tide-breaker entry and resolution, wash-out and `MAX_VOIDS`, close.
- `climbReduce`: alternation; right, miss, ledge capture, fall to ledge exactly once, out, summit; `best`
  survives a fall; ask, half, swap, back; tools spent once per seat; pass; stop; every illegal move throws;
  `climbTurn`; `climbPeek` agrees with `climbReduce` on tier and end; `starsFor`; `shortCfg(3..7)`. Run the
  Match kit's `testGame` helper on `climbGame` if the kit ships one.
- `nextView` and lobby buckets; solo reducer with seeded Barnacle; `pickFollowUp`; `logic/lint.ts` (one
  failing fixture per rule).

### 11.3 `e2e.play.mjs` scenario

1. A taps "Play today's six" and answers all six (always the first option); B's lobby shows the waiting row.
2. B plays the same six (first option each time); B sees "Between you, you knew"; A's lobby shows a result
   ready; both result views show the same line. Screenshot both.
3. A starts a climb; A and B alternate through four questions, with one "Ask for a hand" and a half and half;
   both phones show the same step and rope count. Screenshot both.
4. A sets up a live Duel with No clock; both tap "Ready"; both play round 1; both see the same scores.
   Screenshot the reveal.
5. Reload both phones on the current routes: same views; wallet unchanged.

### 11.4 Kit assumptions and fallbacks (decided here so nobody has to ask)

| Assumption | If the kit differs |
|---|---|
| deck-kit lets one module define several decks and `deal` honours `filter.categories` on `CardTags.category` | Use `filter.packs` with the `<category>-d<n>` pack ids instead |
| Tonight's mood and setting do not exclude cards that have no `mood` and `setting: 'anywhere'` | Pass no Tonight-dependent filter; if cards still vanish, file a request and tag every item with all moods in `toCard` |
| deck-kit has no way to mark ids as seen without dealing | Accepted in v1: a Daily question can resurface in another mode. If a `markSeen(ids)` appears on `DeckHandle`, the daily's creator calls it for the six ids |
| `createSession` with a fixed `id` is create-if-absent and returns the existing session to a later caller | Wrap in try/catch and re-read with `useSession` |
| play-kit enforces `MAX_BANKED` (3) inside `createSession` and counts unplayed dailies | Designed for: `MAX_LEGS` 1, `DAILY_OPEN_DAYS` 1 and the clean-up in 4.3. Raise either number only if the kit exempts dailies |
| Match kit `rewards: false`, `feed: false`, `stats: false` | Checked: all three exist, so `finishPlay` alone pays, posts and counts |
| `Sealed` entries are readable after the reveal for as long as the session exists | Summaries carry `rows`, so only the first result view needs them |
| `finishPlay` records the Duel head-to-head from a versus outcome | The lobby record line reads only `party-trivia.tallies`, so nothing visible depends on it |
| Live kit: `useRoom(feature, roomId, initial)` gives `state`, `roundKey`, `update`, `nextRound`, `ready`, `setReady`; `useSealedRound(collection, key)` gives `mine`, `theirs`, `theyAnswered`, `revealed`, `submit`; `countdownStart` and `syncedCountdown` are exported | Checked, see `docs/api/live.md`. The kit does not delete rooms (4.10) |
| Match kit: `defineGame` supports `coop` and a dotted id; `useMatch` gives one match, `useMatches` lists and creates | Checked, see `docs/api/match.md` |
| `MoveContext.rng` has `shuffle` | Use `rng(matchSeed + ':' + state.t)` from the game kit inside `move` |

Data other kits hold for this module:

- `PARTY_CATALOG` entry (shipped; the shipped row wins): `{ id:
  'party-trivia', title: 'Trivia Tides', pitch: 'Duel, climb together, or try the daily six.', glyph: '🧠',
  family: 'quiz', minutes: [2, 15],
  paces: ['async', 'live'], best: 'both', quick: { label: 'Daily Six', mode: 'daily', rounds: 6 },
  embed: { modes: ['climb'], defaultRounds: 5 }, solo: true, priority: 1 }`.
- deck-kit's `BOTTLE_SLOTS` already reserves `party-trivia.about-us`. v1 defines no deck with that id, so the
  Sandbar hides the slot in v1, until the "Trivia About Us" round
  exists. Do not reuse the id for anything else.
- Sandbar link override: sessions open at `/s/<id>` (the default); climb turns use the link carried by the
  Match kit's notice.

### 11.5 Risks

- **Fact quality is the feature.** One wrong answer costs more trust than fifty good questions earn. Budget
  real time for the two-pass check in 6.3 and cut freely; 540 solid items beat 600 with five doubtful ones
  (then lower the per-file minimum in the lint rather than pad).
- **Sealed reveal reliability.** Render only what the kits report as revealed; let `waiting` re-derive on
  every change; never compute a partner's result from local guesses.
- **Live timing.** Drive the ring from `now()` deltas in one `requestAnimationFrame` loop; never from React
  state timers. Fairness rests on the synced `openAt`, not on message arrival.
- **Wasted deals.** Lazy dealing (one question per pick, per climb step) keeps the bank from draining; the
  driver rule and the `sessionStorage` retry keep double deals rare. Do not pre-deal whole games except the
  Duel leg.
- **Double counting** of shared totals is prevented only by the guarded batch; do not add a second path.
- **Size.** If time runs short, cut in this order, last cut first: `eye` hints → staged result animation →
  Easy pace → Short Climb launch → live Duel. Never cut: the Daily Six, the Duel leg, the Climb, the Spar,
  payoff lines, the content lint.

### 11.6 v1 versus later

**v1 (must):** Daily Six with the seeded calendar; Duel leg with tide-breaker; Climb on the Match kit with
ledges, stars, both tools and helper notes; Spar with Barnacle; payoff lines on every reveal; the verified
bank of 600 with both lints; never-repeat dealing through four decks; category switches; late fence guard;
finish sequence with guarded totals and history; rewards, notifications and feed moments as specified; all
unit tests in 11.2; the two-phone e2e.

**v1 (if the kits are ready at build time):** live Duel with the three paces, wash-outs and the pause overlay;
Short Climb launch from Moonpath; `eye` hints in the Climb.

**Later:** questions the partners write about themselves (a `custom` slot on the decks and a "Trivia About
Us" round); a stakes variant (secretly staking 1, 2 or 3 on each answer); **Fathom It**, the closest-guess
mode with a bet on whose guess is nearer (the numbers file is ready for it); specialty tracking per category
and a "teach me" tap after a reveal; category picks in the Spar's harder Barnacle; growing the bank to 1,200
and beyond; a yearly re-check pass over `stability: 'slow'` items; marking daily questions as seen once
deck-kit allows it; a one-phone pass-and-play Climb.

---

## Changes (critic pass, after the kits shipped)

1. **Climb again** no longer uses the kit rematch, which would open with the same first question (4.6.3).
2. `climbGame`: `rewards: false` and `historyLimit: 1` (a long climb would otherwise carry every question twice).
3. `/go/:blob` with `usePartyEntry()` replaces `usePartyLaunch()`; there are no query strings.
4. `nextView` input comes from `useSealedAll`; a session my partner's phone already finished still shows me its result.
5. The result view calls `markWatched()`, which clears the Sandbar's bubble (4.10).
6. Housekeeping for rooms and live answers (4.10). `feed` is left out, not `null`, for ordinary games.
