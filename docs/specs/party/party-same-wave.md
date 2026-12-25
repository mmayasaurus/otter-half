# Same Wave — `party-same-wave`

Kind: feature · Size: M · Priority: 2 · Depends on: `party-deck-kit`, `party-play-kit`, `party-stage-kit`
Route: `/f/party-same-wave` · Folder: `src/features/party-same-wave/` · Domain overview: `docs/specs/party/_overview.md`

Two-player models used (overview 3.4): **S** sealed pair (Buoy in two sealed phases, Echo), **L** live (Buoy
with open marks and a realtime drag ghost, Echo with per-seed reveals). The screen flow copies the reference
implementation `party-rather`: lobby → answer → sealed → reveal → summary. Where this file and a kit's own
spec disagree on a call name, the kit wins; the rules, shapes and numbers here still hold. Section 11.4 lists
every kit assumption with its fallback, so nothing here blocks on a question.

Everything here is original: the names (Same Wave, Buoy, Echo), the waterline-and-buoy presentation, the
band names, every pair, seed word and line of copy.

---

## 1. Summary and fantasy

A rope is stretched across the water between two opposite ideas. Somewhere along it a buoy is hidden under
the surface, and only one of you knows where. **Buoy** asks that partner for a clue of five words or fewer;
the other drags a marker to where they think the buoy is. Then it bobs up. You are a team against a star
target, and closeness is graded in four bands, so there is no right or wrong, only "how did you get *there*
from *that*?"

**Echo** is the quick one: a seed word appears, you each privately type the three things it brings to mind,
and every word you both wrote is an echo. Five seeds, fifteen possible echoes, three stars to chase.

It is fun for two because both games measure the same thing from different sides: how well you can predict
the picture in the other person's head. The near misses start the best arguments.

---

## 2. Modes and two-player model

| Mode (`session.mode`) | Model | Length | Pace | Reveal |
|---|---|---|---|---|
| `buoy` | S, two sealed phases (clues, then markers); L when live | 6 lines, 3 as giver each; quick start 1 each; launch 1–3 each | `async` or `live` | play-kit `per-step` over two steps; live publishes markers line by line (4.4) |
| `echo` | S sealed pair; L when live | 5 seed words, 3 words each per seed; launch 3–5 seeds | `async` or `live` | `per-session` when async, `per-step` when live |
| warm-up (no session) | solo with Barnacle | 3 lines, about a minute | on this phone only | immediate |

Shared rules:

- **Co-op only.** One score for the pair, against stars. No per-partner totals anywhere.
- **Order-free.** Either partner may go first. The creator deals once through deck-kit; the dealt content is
  written into the session document, so both phones show the same lines and seeds in the same order.
- **Pace is fixed at creation.** "Right now" is offered only while the partner's presence is online and `at`
  this module or the Sandbar. A live session whose partner wanders off keeps working as an async one
  without any conversion (4.4).
- **Banking.** Each partner may have at most `MAX_BANKED` (3) sessions of this module, both modes counted
  together, in the `floating` bucket (4.9). At the limit the "new" buttons are replaced by away actions.
- One-phone pace (model H) is not offered: both games depend on one partner not seeing the other's screen.

**When the partner is away** (offline, busy, or not paired yet) the lobby always offers:

1. **Bank a Buoy run**: write your clues for your lines now and seal them; your partner's clues and your
   markers come later. Or bank an Echo round.
2. **Warm up with Barnacle**: a three-line solo Buoy placing markers on Barnacle's bundled clues.
3. **Write a bottle**: a custom line (two ends) that drifts into future runs at about 1 line in 8.
4. Look back at past runs, tune packs and comfort.

No screen says the partner "has not answered". Waiting copy talks about what is ready for *you*.

**Not paired yet** (`usePartner() === null`): banking, warm-up and bottles work; "Right now" is wrapped in
`PartnerGate`.

**What each partner sees, Buoy async (the main path).** A is the creator.

| Moment | Partner A | Partner B |
|---|---|---|
| A taps "Start a run" | Line 1 of A's 3: both ends, the buoy visible at its hidden position, a clue field. Writes 3 clues, seals. | nothing yet |
| A seals clues | "Clues sealed and floating" with away actions. One `waiting` notification goes to B. | Inbox item; lobby row "Three lines want your clues" |
| B opens the run | unchanged | B's own 3 lines with B's buoys. Writes 3 clues, seals. |
| B seals clues | Lobby row "Three clues are waiting for your marker"; one `waiting` notification once B has also sealed markers | A's clues surface at once (even if A is offline). B drags a marker on each of A's 3 lines and seals. Then "Markers sealed and floating". |
| A opens later | B's 3 clues; A places 3 markers and seals | — |
| A seals markers | Joint reveal starts at once: six lines, one at a time, buoy bobbing up beside the marker; then the summary with stars | Lobby row "A reveal is ready to pop"; one `reveal` notification. B opens the same reveal and the same summary. |

**Buoy live.** Phase one is the same: both write three clues at the same time and seal. Phase two takes the
six lines in order, alternating givers:

| Moment | Guesser's phone | Giver's phone |
|---|---|---|
| Line k opens | The clue, both ends, a marker at the middle, "Lock in" | Their own line with the buoy and its three rings visible, the clue they wrote, and the partner's marker as a **ghost** that moves as the partner drags. Caption: "Straight face." |
| Guesser drags | Marker follows the thumb | Ghost follows about a tenth of a second behind (ephemeral channel traffic, 5.4) |
| Guesser locks in | The buoy bobs up, band and points pop | Same reveal, same moment (the lock is a document write, not a channel message) |
| Either taps "Next line" | Next line; roles swap | Next line; roles swap |

**Echo async.** A starts a round: five seeds, three words each, sealed seed by seed. B plays the same five.
When B seals the fifth, B sees the reveal at once; A sees it on next open. Live: each seed reveals as soon as
both have sealed it.

---

## 3. Screens and flows

All screens use `Screen` from the UI kit and are wrapped once in play-kit's `PartyProviders` in `App.tsx`.
Session screens render inside stage-kit's `SessionShell`. Every route is restorable from its URL.

| Route (inside the feature) | Screen |
|---|---|
| `/` | Lobby |
| `/new` | New run sheet (over the lobby) |
| `/s/:id` | Session player: one route; the view is derived from documents (4.4 for Buoy, 4.6 for Echo) |
| `/warmup` | Warm-up with Barnacle |
| `/bottles` | Line writer and my bottles |
| `/go/:blob` | Quick starts and Moonpath launches (4.12); renders only a skeleton |
| `/history` | Past runs and shared totals |

### 3.1 Lobby (`/`)

Purpose: the sixty-second door. Top to bottom:

1. **Host line** — `HostLine` with `barnacle.line('welcome', day.today())`.
2. **Waiting stack** (only when non-empty), one `SealedBubble` row per session, oldest first, in bucket order
   (4.9): `toReveal` ("A reveal is ready to pop", state `both`), `forMe` (state `theirs`; label by what is
   next: "Three lines want your clues", "Three clues are waiting for your marker", "Five seed words are
   waiting"), `resume` ("Carry on, clue 2 of 3" / "Carry on, seed 3 of 5", state `empty`). Tap opens `/s/:id`.
3. **Buoy card** — title "Buoy", pitch "One clue. One line. How close can you land?" Primary **"Start a run"**
   (opens `/new`), secondary **"One line each"** (creates an async run with `perGiver: 1` and goes straight to
   the clue view). If a `resume` Buoy session exists both buttons are replaced by "Carry on".
4. **Echo card** — title "Echo", pitch "Three words each. Count the ones you share." Button **"Five seeds"**
   (creates an async round and opens it). While the partner is present a second button "Five seeds, right
   now" creates it with pace `live`. If a `resume` Echo session exists the button reads "Carry on".
5. **Warm-up row** — "Warm up with Barnacle" with the sub-line "Three of his clues. About a minute." →
   `/warmup`.
6. **Floating row** (when `floating` is non-empty) — "2 sealed and floating". Tap opens a `Sheet` listing
   them; each row offers "Take it back" (4.10) while the partner has sealed nothing.
7. **Bottles row** — "Write a line for {partner}" → `/bottles`. Sub-line from `useCustomCards`: "{n} of yours
   adrift" and, when `partnerWaiting > 0`, "Some from {partner} are out there too" (never a number, never
   text).
8. **Between you** — the shared totals strip (7.4) and "Past runs" → `/history`.
9. **Deck line** — `DeckProgress` (compact) for the pair deck.

Header `actions` menu: "Packs" (`PackShelf` in a `Sheet`), "Comfort" (`ComfortPanel` in a `Sheet`), "Show the
marker's number" (switch, section 9), "How it works" (a `Sheet`, 6.5).

States:

- **Empty (first visit):** no waiting stack; the totals strip is one line: "Nothing sealed yet. Start a run?"
- **At the banking limit** (`floating.length >= MAX_BANKED`): "Start a run", "One line each" and "Five seeds"
  are replaced by a `WaitingPanel`: headline "Three are already floating." with actions "Warm up with
  Barnacle", "Write a line", "Take one back". Sessions in `forMe`, `toReveal` and `resume` stay openable.
- **Loading:** cached data renders at once; while a deck handle is `loading` its "new" buttons show `loading`.
- **Deck error:** the affected card shows "The deck got tangled. Try again." with a retry button. Warm-up is
  unaffected (its bank is a plain bundled import).
- **Offline:** everything works; "Saved on this phone, will sync" appears only when
  `useConnection().pendingWrites > 0`.
- **Deck cycle finished:** show `DeckCompleteCeremony` once when a handle's `justCompletedCycle` is true.

### 3.2 New run sheet (`/new`)

A bottom `Sheet` for Buoy:

- **Lines** — `SegmentedControl`: "One each" (1) · "Two each" (2) · "Three each" (3, default).
- **How** — `SegmentedControl`: "Whenever" (`async`, default) · "Right now" (`live`, only when the partner is
  present, section 2).
- **House rule** — `Switch` "Clues from our life": "Every clue points at something the two of you share."
  Default from `useSpaceSetting('party-same-wave.ours', false)`; changing it here updates the setting.
- **Start** — runs 4.1, then `nav.go('/s/<id>', { replace: true })`.

States: a deal that returns nothing shows "Those packs are resting. Switch one on in Packs." A deal that
returns fewer than asked, or an odd number, is trimmed to the largest even count (4.1).

### 3.3 The line (`BuoyLine`, used by every Buoy view)

One SVG component, full width, about 150 px tall:

- Two **end cards** above the water, left-aligned and right-aligned, each showing one end's text (up to three
  lines of wrapped text, 0.9375 rem). They are text, never colour-coded only.
- A **waterline**: a gently wavy stroke across the component with five faint unlabelled ticks (0, 25, 50, 75,
  100). Logical positions 0–100 map to the track with 24 px of padding at each side.
- The **buoy** (when shown): a small striped float with a bell on top, drawn in SVG, bobbing ±2 px. Around
  it, three **rings** drawn as translucent ripples on the water spanning ±4, ±9 and ±14 positions, outlined
  solid, dashed and dotted respectively and labelled "4", "3", "2" (text, not colour alone). Rings are
  clipped at the ends of the line.
- The **marker** (when shown): a flag float in the guesser's colour carrying their initial. In ghost form
  the same shape at 50% opacity with a dashed outline.
- Props: `left`, `right`, `target?`, `showRings?`, `marker?`, `ghost?`, `onMarker?` (makes it interactive),
  `who?`, `showNumber?`, `compact?` (48 px tall, no end cards; used in lists).

Interactive form (the guess view): the track is one `role="slider"` element (`aria-valuemin=0`,
`aria-valuemax=100`, `aria-valuenow`, `aria-valuetext` from `positionText`, 9) with pointer capture. Touching
anywhere on the track moves the marker there; dragging follows the thumb; values are integers. Under the
line sit four step buttons, each a real `<button>` 44 px or larger: "−5", "−1", "+1", "+5" (press and hold
repeats every 120 ms after 400 ms). The marker starts at 50. A light haptic ticks each time the marker
crosses a multiple of 10.

### 3.4 Buoy clue view (`/s/:id`, view `clue`)

`SessionShell` with `title="Same Wave"`, `step`/`steps` counting my giver lines, `partnerState` (5.4).

Body: an eyebrow "Your buoy, your clue" (plus a chip "House rule: from your shared life" when
`config.ours`); `BuoyLine` with `target` and `showRings`; a `TextField` labelled "Your clue" with a counter
"3 of 5 words"; a hint line (lint, 4.2) under it; a text link "What makes a good clue?" (a `Sheet` with four
lines, 6.5).

Footer: "Next line" (the last line shows `SealButton` with `labels.seal = "Seal my clues"`), and a ghost
button "Pass this line".

Interactions:

- **Next line** with a hard lint issue is disabled and shows why. With a soft issue the first tap shows the
  hint and turns the button into "Keep it anyway"; editing the field clears that state.
- Each accepted clue is saved into my private draft (5.2) before moving on. A back chevron revisits earlier
  lines until I seal.
- **Pass this line** stores `null` for that line (toast "Passed. Plenty more in the sea."). A passed line is
  void for both partners (4.3).
- **Seal my clues** → `seal(sheet)` on step 0; `partySfx.seal()`; the view is re-derived.

### 3.5 Clues sealed (`view: 'cluesSealed'`) and markers sealed (`view: 'marksSealed'`)

`SealedBubble state="mine"`, then `WaitingPanel`:

- Async, clues: headline "Clues sealed and floating." Actions: "Warm up with Barnacle", "Write a line",
  "Start another" (hidden at the banking limit), "Back to the Sandbar" (`nav.open('party-sandbar')`, falling
  back to `nav.back()`). A text link "Change my clues" calls `unseal()` while the partner has not sealed
  step 0.
- Async, markers: headline "Markers sealed. The buoys come up when you're both in." Same actions; "Change my
  markers" while the partner has not sealed step 1.
- Live: headline "Sealed. Line one starts when you're both in." Actions: "Warm up with Barnacle", "Write a
  line".
- Sealed while offline as the second partner: headline "Sealed. It surfaces as soon as this phone is back
  online."

Both views re-derive on any change, so they turn into the next view by themselves.

### 3.6 Buoy guess view (`view: 'guess'`)

Eyebrow "{Giver} says"; the clue in a `PromptCard` (`size="lg"`, the clue in quotes; chip "From your shared
life" when `config.ours`); the interactive `BuoyLine` without target; the step buttons.

Footer: async: "Lock in" stores the position in my draft and moves on (the last line shows `SealButton` with
`labels.seal = "Lock in and seal"`). Live: "Lock in" writes the mark at once (4.4) and is final. A ghost
button "Pass this line" stores `null` (the line becomes void).

While I am dragging, incoming changes never yank the view. A pill "A buoy just came up" appears above the
footer when a reveal is queued.

### 3.7 Buoy watch view (`view: 'watch'`, live only)

For the giver of the current line: eyebrow "Your clue"; the clue; `BuoyLine` with `target`, `showRings` and
`ghost` (the partner's marker); caption "Straight face. {Partner} is deciding." If no drag message has
arrived yet: "The marker is resting in the middle." If the ghost is stale (no message for 3 s) it drops to
40% opacity.

A small private gag: my own otter sits under the line trying not to react. Its mood follows the distance
between ghost and buoy (within 9: `delighted`; beyond 30: `curious`; otherwise `idle`). Only I can see it.

Footer: when `canSkipAhead` (4.4), a ghost button "Skip ahead to my next marker" appears once the partner is
not present in the session or after 20 seconds. When I have nothing left to place, a `WaitingPanel`
("Nothing left for you to place. This one pops when it's locked in.") with the away actions.

### 3.8 Buoy reveal view (`view: 'reveal'`)

One line at a time, in line order, void lines omitted.

- `PromptCard` (`size="md"`): eyebrow = pack title, or `from={author}` for a bottle; text = `"{clue}"`; note =
  "{Giver}'s clue".
- `RevealStage` with `layout="stack"`, `verdict="none"`, `left` = my side and `right` = the partner's side as
  two chips ("Your marker" / "{Partner}'s buoy" when I guessed; "Your buoy" / "{Partner}'s marker" when I
  gave), `caption` = the band caption (6.4), `answers` for screen readers (9), and as its child area a
  `BuoyLine` with `marker`, then (when the stage pops) `target` and `showRings`.
- Under the stage: the band name with its points ("In the wake · 3") and "{d} apart" (or "Dead on" when
  `d = 0`), icon plus words.
- `FollowUp` appears only on the session's widest line (4.3), with "tell me later".
- Footer: "Next line" (last: "See the summary"); text link "Skip to the summary" marks the rest watched.
- In a live session the stage uses `delayMs={300}`: the tension already happened during the drag.

Each shown line is added to `watched` in my `views` document (5.2).

### 3.9 Buoy summary view (`view: 'summary'`)

- `Meter` with `value = points`, `of = 4 × scored`, `label = "on the same wave"`, and `stars` when
  `scored ≥ 4`.
- `SummaryCard`: `title` = "{points} of {of} on the same wave." · `lines`: "{n} right on the buoy." (when
  n > 0) · "{n} in open water." (when n > 0) · "Not one in open water." (when every scored line earned
  points and `scored ≥ 3`) · "A new best for the two of you." (when `best`).
- `children`: the widest line as `FollowUp` (`onTellMeLater`, `onTalking`); then "Stamp a clue?" with the
  partner's clues as a tappable list and a `StampTray` (one stamp per session per giver); then, behind the
  secondary button, every line as a compact `BuoyLine` row with clue, giver name, band and points.
- `rewards` from the `FinishResult`. `primary`: "Another run" (or "Back to Moonpath" when launched, or "Done"
  at the banking limit). `secondary`: "See every line".

First arrival runs the finish sequence (4.11). Reopening a finished session shows the same view read-only,
built from `session.summary`.

### 3.10 Echo views (`/s/:id` for an `echo` session)

**Answer view.** `PromptCard` with `eyebrow="Echo"` and the seed word in the display font; one line of small
print "First things that surface. Don't overthink it." Three `TextField`s labelled "First", "Second",
"Third" (`autoCapitalize="off"`, `enterKeyHint="next"`, Enter moves focus on; the third field's Enter seals
when ready). Inline messages from `checkWord` (4.5). Footer: `SealButton` (`ready` when at least one field
holds a valid word and none holds an invalid one) and a ghost button "Skip". Back chevron and "Change my
answer" follow the same unseal rule as Buoy.

**Waiting view.** Async, all sealed: "Sealed and floating. The echoes come back when you're both in." with
the away actions. Live, waiting on one seed: "Sealed. Popping when you're both in." with "Keep going" (hidden
on the last seed).

**Reveal view.** One seed at a time. `PromptCard` (`size="md"`) with the seed. `RevealStage` (`left` my three
words, `right` the partner's three, stacked as chips in typed order; `verdict="twin"` when all three echo,
else `"none"`; `caption` from 6.4). Echoed words are joined across the stage by a wave line and carry a wave
icon and the word "echo". Words matched by near spelling carry "echo (near spelling)". Under the stage: "{n}
of 3". `FollowUp` on one seed only (4.5). Footer: "Next seed" / "See the summary".

**Summary view.** `Meter` (`value = echoes`, `of = 3 × answered`, `label = "echoes"`, `stars` when
`answered ≥ 3`). `SummaryCard`: `title` = "{echoes} echoes out of {of}." · `lines`: "{t} triple echo(es)."
(when t > 0) · "Loudest: {seed}." (the seed with most echoes, first on ties, when at least one echo) · "A new
best for the two of you." (when `best`). `splits`: every seed with zero echoes as `{ label: seed, a: my
three words joined by " · ", b: the partner's }` with `people`. Buttons: "Another five" / "See every seed".

### 3.11 Warm-up (`/warmup`)

Three lines in a row, no session, nothing synced except two personal settings (5.2).

- Per line: `HostLine` "Barnacle says:"; the clue in a `PromptCard`; interactive `BuoyLine`; "Lock in".
  Then the reveal on the same screen: the buoy bobs up at Barnacle's position, band and points, a caption,
  "Next line".
- After three: `Meter` (`value`, `of = 12`, `label = "against Barnacle's buoys"`), a `HostLine` with
  `barnacle.line(total >= 6 ? 'solo-win' : 'solo-loss', seed)`, "Personal best: {n} of 12", and buttons "Three
  more" and "Back".
- Copy frames the positions as Barnacle's opinions ("Barnacle stands by it."), never as facts.

### 3.12 Bottles (`/bottles`) and history (`/history`)

**Bottles.** A two-field form "One end…" and "…the other end" (each 2–32 characters after trimming, and
different from each other), a live `BuoyLine` preview, "Seal it in a bottle". Below: my bottles with edit and
delete (those already dealt are read-only and marked "sailed"). The partner's bottles never appear. Helper
text: "Two ends that things can land between. Phrases beat single words."

**History.** The shared totals (7.4), then up to 30 finished sessions newest first ("Buoy · 17 of 24 · two
stars" / "Echo · 9 of 15 · two stars" / "Buoy · 5 of 8"), each opening its read-only summary. Empty state:
`EmptyState` "No runs yet. The water's fine."

Error state for any `/s/:id`: session `missing` or archived → `EmptyState` "This one drifted off." with a
button to the lobby; `loading` → `Skeleton`.

---

## 4. Rules and mechanics

Constants (`config.ts`):

```ts
export const PER_GIVER_DEFAULT = 3;            // lines each; allowed 1 | 2 | 3
export const BANDS = [{ max: 4, points: 4 }, { max: 9, points: 3 }, { max: 14, points: 2 }] as const;
export const TARGET_MIN = 5, TARGET_MAX = 95, TARGET_GAP = 12, TARGET_TRIES = 20;
export const MARK_MIN = 0, MARK_MAX = 100, MARK_START = 50;
export const CLUE_MAX_WORDS = 5, CLUE_MAX_CHARS = 40;
export const END_MIN = 2, END_MAX = 32;         // one end of a line
export const ECHO_SEEDS = 5, ECHO_WORDS = 3, ECHO_WORD_MAX = 24;
export const DRAG_SEND_MS = 80, GHOST_STALE_MS = 3000, HERE_EVERY_MS = 10_000, PRESENT_MS = 25_000;
export const WARMUP_LINES = 3;
```

### 4.1 Buoy: dealing, seats and hidden positions

1. `const dealt = await pairs.deal(2 * perGiver)` on the creator's phone, where `pairs = useDeck(pairDeck)`.
   Deck-kit applies Tonight, fences, heat cap, needs, pack toggles, category spacing and the bottle mix
   rate. If the result has an odd length drop the last one; if it is empty show the message in 3.2.
2. **Seats.** Seat 0 is `session.createdBy`; seat 1 is the other member (who may not have joined the Raft
   yet). `mySeat = session.createdBy === me.id ? 0 : 1`.
3. **Givers.** Line `i` (0-based, in dealt order) is given by seat `i % 2`. So the creator gives lines 0, 2,
   4 and guesses 1, 3, 5.
4. Create the session: `createSession({ moduleId: 'party-same-wave', mode: 'buoy', pace, reveal: 'per-step',
   config: { v: 1, perGiver, ours }, steps: [{ phase: 'clues', lines }, { phase: 'marks' }] })`. Each line is
   a snapshot (5.1), so later deck edits never change a running session.
5. **Hidden positions** are derived, not stored: `targetsFor(session.seed, lines)` (pure):

   ```ts
   const r = rng(seed).fork('targets');
   for (const g of [0, 1]) {
     const chosen: number[] = [];
     for (const i of lines.map((l, i) => i).filter(i => lines[i].giver === g)) {
       let t = 0;
       for (let n = 0; n < TARGET_TRIES; n++) {
         t = r.int(TARGET_MIN, TARGET_MAX);
         if (chosen.every(c => Math.abs(t - c) >= TARGET_GAP)) break;
       }
       chosen.push(t); out[i] = t;                 // after 20 tries the last draw is accepted
     }
   }
   ```

   Both phones can compute every position; the guesser's phone simply does not render a line's position
   before that line's marker is locked (live) or step 1 is revealed (async). This is the platform's honour
   system for hidden game information (PLATFORM section 7). To keep it honest in code, exactly one helper,
   `visibleTarget(input, line)`, returns a position or `undefined`, and every view calls that helper
   instead of `targetsFor`.
6. If `session.seed` is empty, use `session.id` as the seed.

### 4.2 Buoy: clues

A clue is trimmed and has inner whitespace collapsed to single spaces. Words are counted by splitting on
spaces (a hyphenated word counts as one; an emoji counts as one). `lintClue(clue, left, right)` (pure)
returns issues:

| Rule | Kind | Trigger | Hint shown |
|---|---|---|---|
| `empty` | hard | no characters | (button disabled, no text) |
| `tooManyWords` | hard | more than 5 words | "Five words at most." |
| `tooLong` | hard | more than 40 characters | "A little shorter." |
| `number` | soft | any digit, `%`, or a word in `NUMBER_WORDS` | "Numbers give the game away. Name a thing instead?" |
| `intensity` | soft | a word or two-word phrase in `INTENSITY_WORDS` | "Words like 'very' do the pointing for you. Let the thing itself do it." |
| `position` | soft | a word in `POSITION_WORDS` | "That describes the line, not a thing on it." |
| `pole` | soft | shares a word of 4 or more letters with either end (case-insensitive, ignoring `STOP_WORDS`) | "That borrows from the ends of the line. Try an example instead." |

Hard issues block. Soft issues never block: they show one hint and need a second tap ("Keep it anyway").
Only the first soft issue is shown. Word lists are in 6.3. The house rule "Clues from our life" is shown as
a chip to both partners and is never checked.

### 4.3 Buoy: scoring, bands, stars, summary

`scoreLine(target, mark)` (pure): `d = |mark − target|`.

| `d` | Points | Band id | Band name |
|---|---|---|---|
| 0–4 | 4 | `on` | Right on the buoy |
| 5–9 | 3 | `wake` | In the wake |
| 10–14 | 2 | `ripple` | Caught the ripple |
| 15 or more | 0 | `open` | Open water |

It also returns `side`: `'on'` when `d = 0`, else `'left'` or `'right'` (which way the marker sits from the
buoy), used only for screen-reader text.

- A line is **void** when its clue is `null` (the giver passed), its card is resting (4.8), or its mark is
  `null` (the guesser passed). Void lines are left out of reveal, points and maximum.
- `scored` = number of non-void lines; `points` = sum; `of = 4 × scored`.
- **Stars** (`buoyStars(points, scored)`): thresholds `[2n, ceil(8n / 3), ceil(10n / 3)]` for `n = scored`,
  which is 12, 16, 20 for a full run of six. Stars are shown only when `scored ≥ 4`.
- A **full run** has `scored = 6`. Only full runs set bests, post "three stars" or "new best" to the feed, or
  pass a `coop` outcome to `finishPlay` (7.1).
- **Widest line** (for the follow-up): the scored line with the largest `d`; ties go to the earliest line.
  No follow-up when its `d ≤ 4`.
- `scoreBuoy(lines, targets, clues, marks)` (pure) returns the `BuoySummary` (5.1). Both phones compute the
  same summary from the same revealed sheets.

Nothing in the module says "wrong", "miss" or names a partner as the cause of a zero. A zero is "Open
water" and comes with a question.

### 4.4 Buoy: the view state machine

`buoyView(input)` in `logic/flow.ts` is pure.

```ts
interface BuoyFlowInput {
  lines: { giver: 0 | 1 }[];
  mySeat: 0 | 1;
  pace: 'async' | 'live';
  mine: number[]; theirs: number[];        // Buoy: session.sealed for me and my partner (0 = clues, 1 = marks)
  revealed: number[];                      // session.revealedSteps
  clues?: Record<string, string | null>;   // both clue sheets merged by line index; defined once step 0 is revealed
  marks?: Record<string, number | null>;   // both mark sheets merged; defined once step 1 is revealed
  open: Record<string, number | null>;     // party-same-wave.marks for this session (live); {} when async
  draft: { c: Record<string, string | null>; m: Record<string, number | null> };   // my private draft
  watched: number[];                       // my views document
  ahead: boolean;                          // component state: "Skip ahead" pressed since my last lock
}
type BuoyView =
  | { kind: 'clue'; line: number; last: boolean }
  | { kind: 'cluesSealed' }
  | { kind: 'guess'; line: number; last: boolean }
  | { kind: 'watch'; line: number; canSkipAhead: boolean }
  | { kind: 'marksSealed' }
  | { kind: 'reveal'; line: number }
  | { kind: 'summary' };
```

Let `give` = my giver lines ascending, `guess` = the other lines ascending, and once `clues` is defined
`playable` = lines whose clue is not `null`.

**Phase one (step 0 not revealed):**

1. `0 ∉ mine` → `clue` on the first line of `give` with no key in `draft.c`; if all have keys, the last line
   of `give`. `last` is true on the final giver line.
2. Otherwise → `cluesSealed`.

**Phase two, async (`0 ∈ revealed`, pace `async`):**

1. `1 ∉ mine`: let `G = guess ∩ playable`. If `G` is empty the screen seals an empty mark sheet at once and
   re-derives. Otherwise → `guess` on the first line of `G` with no key in `draft.m`; if all have keys, the
   last line of `G`.
2. `1 ∈ mine` and `1 ∉ revealed` → `marksSealed`.
3. `1 ∈ revealed`: `R` = lines with non-null clue and non-null mark, not in `watched`, ascending.
   `R` non-empty → `reveal R[0]`; else → `summary`.

**Phase two, live (`0 ∈ revealed`, pace `live`):** a guesser's "Lock in" writes
`db.merge('party-same-wave.marks', sessionId, { m: { [line]: position } })` (5.2), which both phones see.

1. `R` = playable lines whose value in `open` (or in `marks`, when defined) is a number and that are not in
   `watched`, ascending. `R` non-empty → `reveal R[0]`.
2. `c` = the lowest playable line with no key in `open`. If there is none: when `1 ∉ mine` the screen seals
   step 1 with my lines from `open` and re-derives; when `1 ∉ revealed` → `marksSealed`; else → `summary`.
3. I am the guesser of `c` → `guess c`.
4. I am the giver of `c`: let `g` = my lowest guess line with no key in `open`. If `ahead` and `g` exists →
   `guess g`. Otherwise → `watch c` with `canSkipAhead = (g !== undefined)`.

The screen calls `buoyView` only (a) on mount, (b) after my own seal, lock or pass, (c) after "Next line" on
a reveal, (d) continuously while showing `watch`, `cluesSealed` or `marksSealed`. While showing `clue` or
`guess` it only updates the "A buoy just came up" pill. `ahead` resets to false after each of my locks.

Consequences worth testing:

- Async: a partner who sealed clues first sees nothing of the other's clues until both clue sheets are
  sealed; the second partner to seal clues goes straight to `guess` even when the first is offline; the
  second partner to seal markers goes straight to `reveal`.
- Live: after my lock I see that line's reveal at once (even offline, because the position is derived and
  the write is optimistic); the giver in `watch` moves to the same reveal when the lock arrives.
- Live with an absent partner: I can place all my markers through "Skip ahead"; step 1 seals itself when
  every playable line has a mark; nothing ever waits on a channel message.

### 4.5 Echo: words, matching, scoring

**Dealing.** `seeds.deal(n)` with `n = 5` (launch: 3–5). Session: `mode: 'echo'`, one step per seed, `reveal`
`per-session` for async and `per-step` for live.

**A word** (`checkWord(raw, seedWord, others)`, pure): trimmed, inner whitespace collapsed, 1–24 characters,
at most three space-separated tokens. Issues, each with inline copy:

| Issue | Trigger | Copy |
|---|---|---|
| `tooLong` | over 24 characters or over three tokens | "Shorter. One thing." |
| `seed` | `echoKey(raw) === echoKey(seedWord)` | "That's the seed itself. What does it bring to mind?" |
| `repeat` | same `echoKey` as another of my words for this seed | "You've already got that one." |

An empty field is allowed (it is simply no word). A seed sealed with no words at all is a skip
(`answer: null`).

**Normalising** (`echoKey(raw)`, pure):

1. `k = normalizeGuess(raw)` from play-kit (case, accents, punctuation, leading articles).
2. Remove everything that is not `a–z` or `0–9` (so "ice cream", "ice-cream" and "icecream" agree).
3. If `k` is now empty (emoji, non-Latin script), return the trimmed lower-cased raw string instead.
4. Plural fold, only when `k.length > 3`: ending `ies` (and length > 4) → replace with `y`; else ending
   `sses`, `shes`, `ches`, `xes` or `zes` → drop `es`; else ending `s` but not `ss`, `us` or `is` → drop `s`.

Examples: Waves → `wave`, beaches → `beach`, berries → `berry`, glass → `glass`, bus → `bus`, "The sea" →
`sea`, cafés → `cafe`.

**Near spelling** (`nearSpelling(a, b)` on keys, pure): both keys at least 6 characters, same first letter,
and Damerau–Levenshtein distance exactly 1. This forgives a typo ("ballon" / "balloon"); it is deliberately
generous and will occasionally join two real words ("winter" / "winner"), which is shown honestly as "echo
(near spelling)" and is the couple's to laugh about.

**Matching** (`matchSeed(x, y)`, pure, `x` = seat 0's words, `y` = seat 1's, in typed order):

1. For each `x[i]` in order, pair it with the first unused `y[j]` whose key is equal.
2. Then for each still unused `x[i]` in order, pair it with the first unused `y[j]` where `nearSpelling`.
3. Result: `pairs: [i, j, near: boolean][]`. Each word is used at most once. Echoes for the seed =
   `pairs.length` (0–3).

**Scoring** (`scoreEcho`): a seed is **answered** when neither partner skipped it. `echoes` = sum over
answered seeds; `of = 3 × answered`; `triples` = seeds with three echoes.
**Stars** (`echoStars(echoes, answered)`): thresholds `[ceil(0.8n), ceil(1.4n), 2n]` for `n = answered`,
which is 4, 7, 10 for five seeds; shown only when `answered ≥ 3`. A **full round** has `answered = 5`.

**Follow-up seed:** the first answered seed with zero echoes; if there is none, the first with exactly one;
otherwise no follow-up.

Echo is a one-shot match. There is no second round on the same seed and no converging loop (that format
belongs to the Word domain).

### 4.6 Echo: the view state machine

`echoView(input)` (pure) with `steps`, `reveal`, `live` (pace is `live` and the partner is present in the
session), `mine`, `theirs`, `revealed`, `watched`, and component state `keepGoing`. `mine` = `useSealedAll(session.id).mine.map(e => e.step)`: in a
per-session (async) round play-kit keeps my words in a private draft until the last seed and `session.sealed[me]`
stays empty until then, so reading that would show the first seed forever. Let `U` = my lowest
unsealed step and `R` = revealed, answered steps not in `watched`, ascending.

- **Per-session:** `U` defined → `answer U`. Else not every step revealed → `waiting`. Else `R` non-empty →
  `reveal R[0]`. Else → `summary`.
- **Per-step:** `R` non-empty and (`U` undefined or `R[0] < U`) → `reveal R[0]`. Else `U` defined: if `live`,
  `U > 0`, step `U − 1` is in `mine` but not `theirs`, and "Keep going" has not been pressed for it →
  `waiting` (with "Keep going"); otherwise `answer U`. Else: steps remain unrevealed → `waiting`; otherwise
  → `summary`.

Re-derivation moments are the same as 4.4: never while typing.

### 4.7 Warm-up

- Pick three items from `WARMUPS` (6.2) not in my `warmSeen` setting, with three different categories where
  possible, using `rng(newId())`. When fewer than three are unseen, clear `warmSeen` first.
- Each line: marker from 50, "Lock in", `scoreLine(item.pos, mark)`. Total out of 12.
- After the third line: add the three ids to `warmSeen`; raise `warmBest` if beaten; and, once per local
  day, call `finishPlay({ id: `warm.${day.today()}.${me.id}`, moduleId: 'party-same-wave' }, { tier: 'quick',
  outcome: { kind: 'shared' }, participants: [me.id], feed: null })`. Later warm-ups that day grant nothing
  (the call is idempotent per id and member) and the screen does not mention rewards again.
- No session document, no notification, no feed, no shared totals.

### 4.8 Passes, fences and late changes

- A pass is free and unattributed in copy. A passed line or skipped seed vanishes from reveal and totals for
  both partners.
- **Resting cards (late fence guard).** Call `useResolved(pairDeck | seedDeck, cardIds)` for an unfinished
  session. A card with `source: 'resting'` and no `stale` flag (a topic fenced after dealing, "not for us", a
  deleted bottle, a lowered heat cap) is a free skip for **both** partners, as deck-kit 4.9 requires: it is never
  rendered, an unanswered line or seed is passed at once (giver: clue `null`; guesser: mark `null`; Echo: skip),
  and one already answered by both is void. The pure functions take the resting card ids as an extra input. Never
  compare with `useComfort().myFences`: the two phones would disagree. Counters count only what I can see.
- `stale: true` only means this app build lacks the card. The snapshot carries its text, so it plays on.
- Once `session.summary` exists it is the record: both phones show it and nothing is recomputed.

### 4.9 Lobby buckets

`bucketOf(session, me, views)` (pure), first match wins:

| Bucket | Buoy | Echo |
|---|---|---|
| `done` | `status` is `finished` or `archived`, or my `views.finishedAt` is set | same |
| `toReveal` | async: step 1 revealed and a scored line is unwatched. Live: a locked line is unwatched | a revealed, answered step is unwatched |
| `forMe` | I have not sealed step 0 and the partner has; or step 0 is revealed and I have not sealed step 1 | I have unsealed steps and the partner has sealed at least one |
| `resume` | I have not sealed step 0 and neither has the partner | I have unsealed steps and the partner has sealed none |
| `floating` | everything else (the next move is the partner's) | I sealed every step and the partner has not |

The lobby builds its lists from the union of the lists `useModuleSessions('party-same-wave')` returns,
de-duplicated by id, and banks against `floating.length`.

### 4.10 Withdraw, archive, simultaneous creation

- **Take it back:** the creator may withdraw a session while the partner has sealed nothing (`withdraw()`
  after `confirmDialog`). Dealt cards stay marked as seen.
- **Stale:** play-kit archives a session untouched for 30 days, silently.
- Two sessions created at the same moment by the two partners are simply two sessions.

### 4.11 Finish sequence

Runs on my phone the first time I reach a summary view. Every part is idempotent.

1. Compute the summary (4.3 or 4.5).
2. `await db.load('party-same-wave.tallies')`, then decide `best` for a full run or round: if a `counted` document for this session is in the cache, use its
   `best`; otherwise `best = value > (cached tallies best ?? 0)`.
3. `finishPlay(session, { tier, outcome, summary, participants, mode, feed, bests, summaryLine })` with the values in section 7.
   - `participants`: both ids when both contributed at least one non-null clue, mark or seed answer;
     otherwise only those who did.
   - `summaryLine`: "17 of 24 on the same wave in Buoy" / "9 echoes out of 15 in Echo".
4. The guarded tallies batch (5.3), retried on the next lobby visit if it could not reach the server.
5. `db.merge` `finishedAt` into my `views` document and delete my draft document.
6. If `FinishResult.returnTo` is set the primary button becomes "Back to Moonpath".

### 4.12 Launch from Moonpath and quick start

`usePartyEntry()` is read on `/go/:blob` and returns `{ mode?, rounds?, filter?, launch? }`.

- **Moonpath launch** (`entry.launch` set): `ensureHandoffSession(entry.launch, make)` and replace the route with
  `/s/:id`. The kit decides who deals, waits for the other phone and joins an existing session. `make` deals and
  returns the new session without `id` or `launch`. `mode=buoy` (the default): `rounds` = lines each, clamped to
  1–3, default 3; pace `live`; `entry.filter` merged into the deal filter; house rule from the space setting.
  `mode=echo`: `rounds` = seeds, clamped to 3–5, default 3; pace `live`, reveal `per-step`.
- **Quick start** (no `launch`): open the oldest session in `toReveal` or `forMe` if there is one; otherwise
  create an async Buoy run with `perGiver: 1` and open it.
- Anything else: the lobby. (`usePartyLaunch()` is only non-null for a Moonpath launch, so it cannot serve
  quick starts.)

### 4.13 Notifications

This module calls `notifyPartner` nowhere. Sealing in an `async` session already makes play-kit send the right
notice, with its own neutral text and budget (one per game and three per domain a day): `waiting` when I seal
something the partner has not matched yet (my clues first, my markers first, my last Echo seed first), `reveal`
when my seal completes the session. A second call from here would only burn that budget. Nothing is sent for live
sessions, passes, warm-ups or as a reminder, and no notice ever contains a clue or a word.

---

## 5. Data model

### 5.1 Documents owned by the kits (read and written only through kit calls)

```ts
// party-play-kit.sessions: one document per session
type BuoySession = PartySession<BuoyConfig, BuoyStep, BuoySummary>;
type EchoSession = PartySession<EchoConfig, EchoStep, EchoSummary>;

interface BuoyConfig { v: 1; perGiver: 1 | 2 | 3; ours: boolean }
interface BuoyLine {
  cardId: string;
  source: 'pack' | 'custom' | 'ours' | 'saved' | 'wildcard' | 'reask';   // Dealt.source, never 'resting'
  authorId?: MemberId;            // bottles only; rendered only in and after the reveal
  pack?: string;                  // pack id, absent for bottles
  left: string; right: string;    // snapshot of the two ends
  giver: 0 | 1;                   // seat; seat 0 = session.createdBy
  topics?: Topic[];               // informational; the late guard uses useResolved (4.8)
}
type BuoyStep = { phase: 'clues'; lines: BuoyLine[] } | { phase: 'marks' };   // always exactly these two steps

interface ClueSheet { c: Record<string, string | null> }   // keys = my giver line indexes; null = passed
interface MarkSheet { m: Record<string, number | null> }   // keys = my guess line indexes among playable lines

interface BuoyRow { giver: 0 | 1; left: string; right: string; clue: string | null;
  target: number; mark: number | null; d?: number; points?: 0 | 2 | 3 | 4; authorId?: MemberId }
interface BuoySummary { v: 1; kind: 'buoy'; seats: [MemberId, MemberId]; pace: 'async' | 'live';
  rows: BuoyRow[]; scored: number; points: number; of: number; stars: 0 | 1 | 2 | 3;
  onBuoy: number; openWater: number; widest?: number; full: boolean; best?: boolean }

interface EchoConfig { v: 1; seeds: number }
interface EchoStep { cardId: string; word: string; topics?: Topic[] }
interface EchoRow { word: string; x: string[] | null; y: string[] | null;        // by seat, as typed
  pairs: [number, number, boolean][] }                                           // [xIndex, yIndex, near]
interface EchoSummary { v: 1; kind: 'echo'; seats: [MemberId, MemberId];
  rows: EchoRow[]; answered: number; echoes: number; of: number; stars: 0 | 1 | 2 | 3;
  triples: number; full: boolean; best?: boolean }

// party-play-kit.entries: sealed, one per (session, step, member); hidden from the partner until reveal
type ClueEntry = Sealed<ClueSheet>;      // Buoy step 0
type MarkEntry = Sealed<MarkSheet>;      // Buoy step 1
type EchoEntry = Sealed<string[]>;       // Echo step k: up to three words as typed; answer null = skipped seed
```

Deck-kit documents touched through `useDeck`, `useCustomCards`, `CardMenu`, `PackShelf`, `ComfortPanel`:
`party-deck-kit.seen`, `.cycles`, `.marks`, `.custom` (deck id `party-same-wave.pairs`), `.raft`, fences and
consent. Story queue and stamps live in `party-play-kit.storyQueue` and `.stamps`.

### 5.2 Documents owned by this module

```ts
// party-same-wave.drafts: id `${sessionId}.${memberId}`; PRIVATE to its author
// created with db.merge(coll, id, patch, { private: true }); the partner never receives it
interface DraftDoc { c?: Record<string, string | null>; m?: Record<string, number | null> }

// party-same-wave.marks: id = sessionId; shared; LIVE pace only
// each key is written exactly once, by that line's guesser, with db.merge
interface OpenMarks { m: Record<string, number | null> }

// party-same-wave.views: id `${sessionId}.${memberId}`; shared; written only by that member with db.merge
interface ViewDoc {
  watched: number[];              // Buoy: line indexes; Echo: step indexes
  finishedAt?: number;
  stamp?: { line: number; kind: 'funniest' | 'sweetest' | 'unhinged' };
  later?: number[];               // lines or seeds I sent to the story queue
}

// party-same-wave.tallies: id 'raft'; shared totals, changed only inside the guarded batch
interface Tallies { runs: number; lines: number; points: number; onBuoy: number; bestBuoy: number;
  rounds: number; seeds: number; echoes: number; triples: number; bestEcho: number }

// party-same-wave.counted: id = sessionId; the guard
interface Counted { at: number; by: MemberId; best: boolean }
```

Privacy summary:

| Data | Mechanism | Why |
|---|---|---|
| Clue sheet, mark sheet (async), Echo words | play-kit sealed entries | the joint reveal is the moment |
| My half-written clues and markers | private document | survives a reload or a second device, never reaches the partner |
| The buoy positions | derived from the seed, honour system | no surprise is lost: the guesser's phone never renders them early (4.1) |
| Live marks | plain shared document | both phones must show the lock at once |

Settings: `useSpaceSetting('party-same-wave.ours', false)`; `useMySetting('party-same-wave.showNumber',
false)`; `useMySetting('party-same-wave.warmSeen', [] as string[])`; `useMySetting('party-same-wave.warmBest',
0)`.

### 5.3 Compare-and-set

The only compare-and-set write counts a session into the shared totals exactly once, whichever phone gets
there first. `await db.load('party-same-wave.tallies')` comes first, so a cold cache never lowers a best:

```ts
await db.batch([
  { op: 'set', coll: 'party-same-wave.counted', id: session.id,
    data: { at: now(), by: me.id, best }, opts: { ifRev: 0 } },
  { op: 'inc', coll: 'party-same-wave.tallies', id: 'raft', field: 'runs', by: 1 },
  { op: 'inc', coll: 'party-same-wave.tallies', id: 'raft', field: 'lines', by: summary.scored },
  { op: 'inc', coll: 'party-same-wave.tallies', id: 'raft', field: 'points', by: summary.points },
  { op: 'inc', coll: 'party-same-wave.tallies', id: 'raft', field: 'onBuoy', by: summary.onBuoy },
  ...(summary.full && best
    ? [{ op: 'merge', coll: 'party-same-wave.tallies', id: 'raft', patch: { bestBuoy: summary.points } }]
    : []),
]);
```

- `ConflictError`: the other phone already counted it. Swallow it; this is the expected path.
- `OfflineError`: leave it; the lobby retries on mount for every `done` session that has a summary and no
  `counted` document in the cache (at most five per mount).
- Echo uses `rounds +1`, `seeds +answered`, `echoes +echoes`, `triples +triples` and `bestEcho` the same way.
- Sessions with `scored === 0` (or `answered === 0`) are not counted. Warm-ups are never counted.

Everything else is a plain optimistic write and works offline: seals, drafts, live marks (single writer per
key), views. Creating a session at a fixed id for a launch is create-if-absent inside play-kit.

### 5.4 Ephemeral channel traffic

Channel `party-same-wave.s.<sessionId>` (nothing stored, best effort, never needed for correctness):

```ts
type LiveMsg =
  | { t: 'here'; view: 'clue' | 'guess' | 'watch' | 'answer' | 'other'; line?: number }   // on view change and every 10 s
  | { t: 'drag'; line: number; pos: number };                                               // the guesser's marker
```

- **Drag ghost.** While a live `guess` view is open, the guesser's phone sends `drag` whenever the marker
  value changes, throttled to one message per 80 ms, plus one on release and one on each step-button press.
  The giver's `watch` view keeps `ghostTarget = pos` for its line and eases the drawn ghost toward it each
  frame (`ghost += (ghostTarget − ghost) × 0.25`; reduced motion: jump). Messages for another line are
  ignored. A lost message costs nothing: the lock itself is a document write.
- `partnerState` for `SessionShell`: `'sealed'` when the partner has sealed the step I am on; else
  `'thinking'` when a `here` for a `clue`, `guess` or `answer` view arrived in the last 15 seconds; else
  `'here'` when presence is online and `at` this module; else `'away'` (a sleeping otter, never text about
  the partner).
- "Present in this session" (used by 4.6 and "Skip ahead") = a `here` within
  the last 25 seconds.
- Platform presence carries only "on the Sandbar · Same Wave". This module never puts a clue, word, line or
  position into presence.

---

## 6. Content needed

All content is freshly written for this app, bundled as data, linted in a unit test. Ids are `<prefix>-<4
digits>`, never renumbered or reused (overview 6.1).

### 6.1 Line deck `party-same-wave.pairs`: 150 pairs in three packs

```ts
type Pair = Card<{ left: string; right: string }>;
export const pairDeck = defineDeck<{ left: string; right: string }>({
  id: 'party-same-wave.pairs', title: 'Lines',
  packs: [everyday /* 60, core */, takes /* 50, core */, us /* 40, core */],
  custom: { maxLen: 70, fromCustom: bottleToPair },
  spacing: { noRepeatCategory: true },
});
```

| Pack id | Title | Count | Id prefix | Depth | What it holds |
|---|---|---|---|---|---|
| `everyday` | Everyday | 60 | `swe-` | 1 | food, chores, objects, weather, small habits |
| `takes` | Hot-ish Takes | 50 | `swt-` | 1 | opinions and taste: how things feel, age, earn their keep |
| `us` | Between Us | 40 | `swu-` | 1–2 | the couple as a unit: plans, moods, how "we" do things |

Every pair has `heat: 0` (a few in `us` may be 1), one `category` from `food`, `home`, `outdoors`, `culture`,
`people`, `time`, `feelings`, `plans`, `objects`, `absurd` (no category above 20% of the deck), optional
`topics` for fences, and `needs` where it assumes something (`shared-history`, `cohabiting`).

Writing rules:

1. **Phrases with a point of view, never bare antonyms.** Each end is two to six words (2–32 characters).
   No single-adjective pairs such as hot/cold, good/bad or overrated/underrated: they are dull, and they
   are the staple of every existing spectrum game. Ours must read as ours.
2. **A real continuum.** A writer can name five ordinary things that land at five clearly different places
   on the line. If everything piles up at the ends, cut it.
3. **Arguable.** Reasonable people would place the same thing ten or more positions apart. That gap is the
   game.
4. **Both ends are livable.** Neither end is an insult, a moral failing or a "normal versus weird" verdict
   on a person.
5. **No pronouns that flip.** Both partners read the same line, so never "me", "you", "mine" or "yours" in
   an end. The `us` pack uses "us" and "we".
6. **No built-in numbers.** Ends that are measurements ("costs 5", "takes an hour") invite numeric clues.
   Prefer felt sizes ("a two-minute job" is fine as an end; the clue lint handles the rest).
7. Inclusive by default (overview 6.1): nothing that assumes gender, marriage, children, drinking, income,
   faith, ability or living together without the matching tag.
8. Parallel shape: the two ends share a grammatical form and similar length (shorter is at least half the
   longer).

Original examples (the builder writes the full 150; none of these may be replaced by a bare antonym pair):

| Pack | Left end | Right end | Category |
|---|---|---|---|
| everyday | Fine in pyjamas | Worth dressing up for | plans |
| everyday | Needs a nap afterwards | Gives you a second wind | time |
| everyday | A two-minute job | Eats the whole weekend | home |
| everyday | Smells better than it tastes | Tastes better than it smells | food |
| takes | Better on your own | Better with a crowd | people |
| takes | Gone by lunchtime | Stays with you for years | feelings |
| takes | Happy as background noise | Wants your full attention | culture |
| takes | Sounds fun, isn't | Sounds dull, is great | absurd |
| takes | Keep it forever | Let it go without a pang | objects |
| us | Us on a slow Sunday | Us ten minutes before guests | time |
| us | We'd tell everyone | We'd take it to the grave | feelings |
| us | A tiny treat for us | We can't function without it | objects |

### 6.2 Echo seeds `party-same-wave.seeds`: 300 words, and the warm-up bank: 60 items

```ts
type Seed = Card<{ word: string }>;
export const seedDeck = defineDeck<{ word: string }>({
  id: 'party-same-wave.seeds', title: 'Seeds',
  packs: [seedsCore /* 300, core */], spacing: { noRepeatCategory: true },
});
interface Warmup { id: string; left: string; right: string; clue: string; pos: number; category: string }
export const WARMUPS: Warmup[];   // 60, ids 'sww-0001'…
```

**Seeds** (id prefix `sws-`, depth 1, heat 0): one common English word each, 3–10 letters, lower case,
singular, concrete or strongly evocative, with a wide fan of associations so two people can plausibly
overlap on one or two and still surprise each other. Categories (30 each): `nature`, `home`, `food`,
`weather`, `travel`, `time`, `objects`, `places`, `play`, `senses`. Rules: no proper nouns, brands, people
or titles; no plurals; no word that is mostly one fixed pairing (the answer would be automatic); no seed
whose `echoKey` equals another's; anything touching a fence topic carries the tag (for example a drink
word carries `alcohol`) or is left out; about one seed in five may be a mood or idea word (`time`, `senses`)
for variety.

Original examples: lantern · picnic · thunder · suitcase · attic · pancake · raincoat · midnight · harbour ·
blanket.

**Warm-up bank.** Sixty of the deck's pairs (copied as snapshots so the file stands alone), each with one
clue in Barnacle's voice (it passes `lintClue` with no issues) and the position he "means" (5–95, spread
evenly: at least 15 items in each third). Positions are his opinions and the copy says so.

| Left end | Right end | Barnacle's clue | `pos` |
|---|---|---|---|
| Fine in pyjamas | Worth dressing up for | collecting a parcel | 14 |
| A two-minute job | Eats the whole weekend | untangling fairy lights | 58 |
| Better on your own | Better with a crowd | a jigsaw puzzle | 30 |
| A tiny treat for us | We can't function without it | the first cup of tea | 83 |
| Keep it forever | Let it go without a pang | an old ticket stub | 20 |
| Sounds fun, isn't | Sounds dull, is great | an early night | 88 |

### 6.3 Lint word lists (`content/lint-words.ts`)

- `NUMBER_WORDS` (about 30): zero to twelve, twenty, thirty, forty, fifty, sixty, seventy, eighty, ninety,
  hundred, thousand, half, quarter, third, percent, double, triple.
- `INTENSITY_WORDS` (about 40, single words and two-word phrases): very, slightly, extremely, somewhat,
  super, really, totally, completely, mostly, almost, barely, quite, fairly, rather, kinda, sorta, mildly,
  hugely, a bit, a little, a lot, kind of, sort of, not very, way too, so much.
- `POSITION_WORDS` (about 15): middle, halfway, centre, center, between, left, right, leftish, rightish,
  edge, toward, towards, nearer, closer, far.
- `STOP_WORDS` (about 40 common function words) for the `pole` rule, plus the words "better", "worth",
  "thing" so harmless overlaps do not nag.

### 6.4 Captions and follow-ups (`content/lines.ts`)

Each line at most 60 characters; picked with `rng(session.seed).fork('cap' + line)` so both phones show the
same one.

- `BAND_CAPTIONS`: four per band (16). Examples — `on`: "Right on the buoy. Did you rehearse this?" · "Clang.
  That's the bell." · `wake`: "In the wake. Close enough to get splashed." · `ripple`: "Caught the ripple.
  Same bay, at least." · `open`: "Open water. Somebody explain." · "Different tides on this one. Discuss."
- `ECHO_CAPTIONS`: four each for 3, 2, 1 and 0 echoes (16). Examples — 3: "Triple echo. One mind, two
  otters." · 2: "Two came back." · 1: "One echo. It only takes one." · 0: "No echo. Different oceans on this
  one."
- `BUOY_FOLLOW_UPS` (8): "Ask them: what were you picturing?" · "Ask them: where would you have put it?" ·
  "Ask them: what clue would you have given?" · "Swap seats: defend the spot your partner chose."
- `ECHO_FOLLOW_UPS` (6): "Ask them: which of your three came first?" · "Ask them: where did that one come
  from?"
- Tell-me-later text: Buoy `"{clue}" on {left} ↔ {right}: what were you picturing?` (owed by the giver);
  Echo `{seed}: walk me through your three.` (owed by the partner).
- Barnacle's own lines come from play-kit (`barnacle.line`); this module adds none.

### 6.5 Help sheets

- "How it works" (six lines): two for Buoy's idea, one for the bands ("Within 4 scores 4. Within 9 scores 3.
  Within 14 scores 2."), one for the stars, two for Echo.
- "What makes a good clue?" (four lines): name a thing, not a direction; five words at most; no numbers or
  "very"; the best clues are ones only the two of you would get.

### 6.6 Bottles (custom lines)

Saved as `useCustomCards('party-same-wave.pairs').add(`${left} ↔ ${right}`, { sealed: true, extra: { left,
right } })`. `bottleToPair(c)` (pure, tested), first match wins: (1) `extra.left` and `extra.right` exist →
use them; (2) only `extra.right` exists (written from the Sandbar stash, 11.4) → `left = text`; (3) split
`text` on the first of ` ↔ `, ` <-> `, ` / `, ` | ` or ` vs ` (case-insensitive); (4) it cannot be split →
`left = text`, `right = "The opposite of that"`. Both ends are trimmed and cut to 32 characters. Result:
depth 1, heat 0, category `us`, no topics. Echo seeds take no bottles in v1.

### 6.7 Content tests (`content/content.test.ts`)

- `lintDeck(pairs, { textOf: c => `${c.left} ${c.right}` })` and `lintDeck(seeds, { textOf: c => c.word })`
  return no issues.
- Module lint: exact counts (60, 50, 40; 300; 60); id format and uniqueness; each end 2–32 characters and at
  least two words; `left !== right`; the shorter end at least half the longer; no end contains "me", "you",
  "my", "your", "mine" or "yours" as a word; no end contains a digit; no category above 20% of the pair
  deck; seeds are single lower-case words of 3–10 letters with unique `echoKey`s, 30 per category; every
  warm-up clue passes `lintClue` with no issues against its own ends, has `pos` within 5–95, and each third
  of the line holds at least 15; captions at most 60 characters; no banned word from overview section 8
  anywhere.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Rewards (only through `finishPlay`)

| Session | Tier | Outcome |
|---|---|---|
| Buoy, full run (`scored = 6`) | `standard` | `{ kind: 'coop', stars, best }` |
| Buoy, `scored` 4 or 5 | `standard` | `{ kind: 'shared' }` |
| Buoy, `scored` 1–3 (includes "One line each") | `quick` | `{ kind: 'shared' }` |
| Echo, full round (`answered = 5`) | `standard` | `{ kind: 'coop', stars, best }` |
| Echo, `answered` 1–4 | `quick` | `{ kind: 'shared' }` |
| First warm-up of my local day | `quick` | `{ kind: 'shared' }`, `participants: [me]` |
| Anything else | `none` | |

The **Co-op Pearl** (three stars or a new best, at most one per day for the whole party domain) and the
**Pair Pearl** are decided and capped by play-kit from the outcome and participants. `bests`:
`{ buoyBest }` (points, full runs) or `{ echoBest }` (echoes, full rounds).
Never rewarded: clue length, speed, passing or not passing, using the house rule, writing bottles.

### 7.2 Notifications

Play-kit's automatic notices (4.13). No reminders, nothing about inactivity, never a clue or
a word in the text.

### 7.3 Activity feed (`feed` in `finishPlay`; `null` unless one of these, first match wins)

| Moment | Text (a predicate, never clue or word text) |
|---|---|
| Buoy full run with three stars | "landed three stars in Same Wave: 21 of 24" |
| Buoy full run, `best`, and a previous best existed | "set a new best in Same Wave: 18 of 24" |
| Echo full round with three stars | "heard 11 echoes out of 15 in Echo" |
| Echo full round, `best`, and a previous best existed | "set a new best in Echo: 9 of 15" |

Link: `link('party-same-wave', '/s/<id>')`. Both phones pass the same text; play-kit posts once. Play-kit
also posts "tried Same Wave for the first time" by itself, once ever.

### 7.4 Stats

Shared totals only, read from `party-same-wave.tallies`, shown on the lobby strip and `/history`:

- "{runs} runs · {points} points over {lines} lines · {onBuoy} right on the buoy · best {bestBuoy} of 24"
- "{rounds} Echo rounds · {echoes} echoes over {seeds} seeds · {triples} triples · best {bestEcho} of 15"

Always "x of y", never a percentage, never a per-partner split, no head-to-head record, nothing about who
gave or guessed better. `finishPlay` counts the play and the domain totals by itself. My warm-up best is personal and shown only on `/warmup`.

---

## 8. Juice and delight

- **The water.** The waterline drifts slowly (a 6-second sine offset); the buoy bobs; rings breathe. All of
  it is one SVG with CSS transforms, no canvas loop.
- **Dragging.** The marker leans a few degrees into the direction of travel and leaves a short wake;
  `haptics.light()` at each multiple of 10; `sfx.play('slide', { volume: 0.3 })` at most twice a second.
- **Lock in.** The marker drops anchor (a 6 px dip and a small splash), `sfx.play('place')`,
  `haptics.medium()`.
- **The buoy comes up.** After the stage's anticipation, the buoy breaches with a splash, rings fade in from
  the centre outward, and a dotted line measures the gap to the marker. By band: `on` → the bell rings
  (`sfx.tone` two-note chime), `partySfx.twin()`, `haptics.success()`, partner otter `delighted`; `wake` →
  `partySfx.pop()`, otter `smug`; `ripple` → `partySfx.pop()` softer, otter `idle`; `open` → a single low
  `sfx.play('splash')`, `partySfx.discovery()`, otter `curious`. `d = 0` adds a "Dead on" sparkle.
- **Ghost.** The giver's ghost marker is translucent with a dashed outline and a tiny trail; when it crosses
  the buoy the giver's phone gives one `haptics.light()` (the guesser feels nothing).
- **Straight face.** The giver's own otter under the line struggles visibly (3.7).
- **Summary.** The meter fills line by line with a pop per scoring line; stars pop in turn. Three stars on a
  full run: `celebrate('stars')` once. Every line scoring: a wave ripple crosses the card.
- **Echo.** Sealing a seed sends three small bubbles up. On reveal the echoed words slide toward each other
  and join with a wave line; each echo plays `partySfx.pop()` at rising pitch; a triple plays
  `partySfx.twin()` and the partner otter is `delighted`. Zero echoes: both otters look at each other,
  `curious`.
- **Bottle.** After its reveal a bottle line shows "A line from {name}" and rocks once.
- **Barnacle** speaks only through `HostLine`: on the lobby, in warm-up and after a pass (`'skip'`).
- Reduced motion: every item above becomes a cross-fade; no drift, bob, lean or trail; the ghost jumps.
  Sounds and haptics follow device preferences.

---

## 9. Accessibility and settings

- **The marker never needs a drag.** The four step buttons do everything; the track also accepts a tap. The
  slider exposes `aria-valuenow` and `aria-valuetext` from `positionText(pos, left, right)` (pure):
  `pos ≤ 44` → "{pos} of 100, nearer {left}"; `pos ≥ 56` → "{pos} of 100, nearer {right}"; otherwise "{pos}
  of 100, around the middle". A polite live region repeats that text 400 ms after the marker stops moving.
- **Show the marker's number** (lobby menu, per member, default off): draws the position above the marker
  while it moves. Screen readers always get the number.
- **Watching the ghost** announces at most once every 3 seconds: "{Partner}'s marker is at {pos}."
- **Reveals are text first.** Buoy: `answers` and a visible line read "{Giver} said '{clue}'. The buoy was
  at {target}. {Guesser} put the marker at {mark}. {d} apart: {band name}, {points} points." Echo: "You
  wrote {a, b, c}. {Partner} wrote {d, e, f}. {n} echoes: {list}."
- Bands and rings are distinguished by outline pattern and a printed number, never by colour alone. Echo
  matches carry an icon and the word "echo".
- No timers anywhere in v1. Nothing in either mode depends on speed.
- Text scales to 200%: end cards wrap to three lines and then stack above and below the line; step buttons
  wrap to two rows.
- Typing: clue and word fields use `useKeyboardInset` so the footer stays above the keyboard. Spoken clues
  are welcome in the same room; the typed clue is still needed as the record.
- Comfort (fences) and packs are reachable from the lobby menu through the deck-kit panels.
- Copy: second person, gender-neutral, none of the banned words in overview section 8; zero-point lines are
  "Open water", never a verdict.

---

## 10. Acceptance checklist

1. The lobby opens instantly from cache; "One line each" puts a line with a visible buoy and a clue field on
   screen in one tap.
2. "Start a run" creates one session whose six lines, ends, givers and hidden positions are identical on
   both phones; the creator gives lines 1, 3, 5 (indexes 0, 2, 4).
3. Hidden positions are integers from 5 to 95, and one giver's positions are at least 12 apart; the same
   seed always produces the same positions.
4. A clue cannot be sealed empty, over five words or over 40 characters. A clue with a digit, a word like
   "very" or "middle", or a word borrowed from an end shows one hint and can still be kept with a second tap.
5. Async: after A seals clues, A sees none of B's clues and B's phone shows none of A's until both clue
   sheets are sealed; the partner who seals second moves straight to the guess view.
6. The marker can be placed by drag, by tapping the track, and with the "−5", "−1", "+1", "+5" buttons alone;
   its position is exposed to assistive technology with the nearer end named.
7. Scoring matches the table: distances 0–4, 5–9, 10–14 and 15+ give 4, 3, 2 and 0; a full run with 12, 16
   and 20 points shows one, two and three stars.
8. The joint reveal shows, per line, the clue, the marker, the buoy with its three rings, the distance, and
   the band by name; the words "wrong" and "miss" appear nowhere.
9. A passed line (by giver or guesser) appears in neither reveal nor totals, and the maximum shrinks by 4.
10. Live: while B drags, A's watch view shows B's marker moving within about a quarter of a second; when B
    locks in, both phones show the same reveal; with the channel blocked the game still completes.
11. Live with B gone: A can use "Skip ahead" to place every marker and reaches "Markers sealed"; B can
    finish hours later and both then see the same summary.
12. Echo: five seeds, up to three words each; a word equal to the seed or repeated is refused with a line of
    copy; "Waves" and "wave", "ice cream" and "icecream" echo; each word echoes at most once; the meter is
    out of 15 and shows stars at 4, 7 and 10.
13. Warm-up works with no partner and offline: three of Barnacle's clues, a total out of 12, a personal best,
    no repeats until all 60 have been seen, and one small reward at most per local day.
14. A line written as a bottle by A never shows its text or author on B's phone before it is dealt; after
    its reveal the line is signed.
15. Banking: with three sessions floating the "new" buttons are replaced by away actions; taking one back,
    or the partner moving one on, frees a slot.
16. **Two-phone scenario.** (a) B is offline. A starts a run, writes three clues and seals, then banks an
    Echo round; A's lobby shows "2 sealed and floating". (b) B comes online and finds one inbox item and two
    rows in the waiting stack. (c) B writes three clues and seals; A's clues surface at once although A is
    now offline; B places three markers and seals, then plays the five seeds and, on sealing the fifth, sees
    the Echo reveal immediately. (d) A opens later, places three markers on B's clues, seals, and sees the
    Buoy reveal immediately; A also sees the same Echo reveal B saw. (e) B opens and sees the same Buoy
    reveal, points and stars. (f) Each partner is rewarded once per session; reloading or revisiting a
    summary grants nothing more. (g) Shared totals grow by exactly one run and one round.
17. A topic fenced by either partner is never dealt; a fence added by either partner after dealing hides that
    line or seed on both phones, answered or not, and it counts in no total.
18. Launched from Moonpath (`mode=buoy&rounds=3` and `mode=echo`), both phones land in the same live session
    without a lobby, and the summary's main button returns to Moonpath with a handoff result written.
19. `node scripts/check.mjs party-same-wave` is clean: unit tests cover `targetsFor`, `scoreLine`,
    `buoyStars`, `scoreBuoy`, `lintClue`, `buoyView` (async and live), `visibleTarget`, `echoKey`,
    `nearSpelling`, `matchSeed`, `scoreEcho`, `echoView`, `bucketOf`, `bottleToPair`, `positionText` and the
    content lint.
20. `node scripts/play.mjs party-same-wave` passes the scenario in 11.3; screenshots at 390 px show both ends
    of every line unclipped in both themes, and there is no horizontal scroll at 360 px. No copy contains a
    percentage, a winner or a banned word from overview section 8.

---

## 11. Build notes

**Size:** M, about 1,450 lines of code excluding content (150 pairs, 300 seeds, 60 warm-ups and small banks:
roughly 30 KB, the two decks lazily imported per pack; warm-ups, captions and lint words are one eager file
of about 8 KB).

### 11.1 File breakdown

```
src/features/party-same-wave/
  feature.ts                 id 'party-same-wave', title 'Same Wave', tagline 'One clue. How close can you land?', icon '🌊'
  App.tsx                    PartyProviders, launch handling, routes
  config.ts                  constants (section 4)
  deck.ts                    pairDeck, seedDeck, bottleToPair
  content/pairs.everyday.ts  pairs.takes.ts  pairs.us.ts  seeds.ts
  content/warmups.ts         lines.ts  lint-words.ts  content.test.ts
  logic/types.ts             shapes from section 5
  logic/targets.ts           targetsFor, visibleTarget            (+ targets.test.ts)
  logic/score.ts             scoreLine, buoyStars, scoreBuoy, echoStars, scoreEcho, tierFor   (+ score.test.ts)
  logic/clue.ts              countWords, lintClue                 (+ clue.test.ts)
  logic/echo.ts              echoKey, nearSpelling, checkWord, matchSeed   (+ echo.test.ts)
  logic/flow.ts              buoyView, echoView, bucketOf         (+ flow.test.ts)
  logic/text.ts              positionText, revealText             (+ text.test.ts)
  hooks/useWaveSessions.ts   buckets over useModuleSessions and views
  hooks/useBuoy.ts           sheets, draft, open marks, derived view input
  hooks/useViews.ts          my ViewDoc
  hooks/useFinish.ts         finish sequence and guarded tallies batch
  hooks/useLiveLink.ts       'here' heartbeat, partnerState, drag send and ghost receive
  components/BuoyLine.tsx    the line: static, interactive, ghost, compact
  screens/Lobby.tsx  NewSheet.tsx  SessionScreen.tsx  BuoyClue.tsx  BuoyGuess.tsx  BuoyWatch.tsx
  screens/BuoyReveal.tsx  BuoySummary.tsx  EchoAnswer.tsx  EchoReveal.tsx  EchoSummary.tsx
  screens/Warmup.tsx  Bottles.tsx  History.tsx
  e2e.play.mjs   README.md
```

Budget guide: `BuoyLine` 190 · logic 330 · hooks 260 · Buoy screens 330 · Echo screens 170 · lobby, sheet,
warm-up, bottles, history 170.

### 11.2 Pure logic that needs unit tests

- `targetsFor`: range 5–95; integers; deterministic per seed; different seeds differ; the gap rule per giver
  for 1, 2 and 3 lines each; the fallback after 20 tries cannot loop.
- `visibleTarget`: undefined for a guess line before its lock (live) or before step 1 is revealed (async);
  defined for my giver lines always, and for every line after reveal.
- `scoreLine` at every band edge (0, 4, 5, 9, 10, 14, 15) and at marks 0 and 100; `buoyStars` for n = 1…6;
  `scoreBuoy` with void lines, all void, widest-line tie-break, `full`.
- `lintClue`: each rule alone; hard beats soft; first soft issue only; hyphen and emoji word counts; the
  `pole` rule ignores stop words and words under four letters.
- `buoyView`: every branch of 4.4, including the three listed consequences, an empty guess set, `ahead`,
  and a live session after step 1 is revealed with unwatched lines.
- `echoKey` (all examples in 4.5, emoji fallback), `nearSpelling` (typo joins, first-letter guard, short
  words never join), `checkWord`, `matchSeed` (exact before near, each word once, order stable), `scoreEcho`
  (skips, triples, stars for n = 3, 4, 5), `echoView` (both policies).
- `bucketOf`, `bottleToPair`, `positionText`, `tierFor`, and the content lint (6.7).

### 11.3 `e2e.play.mjs` scenario

The clue view's buoy element carries `data-testid="buoy"` and `data-pos`, so the script can read a position
from the giver's phone and steer the other phone's marker with the step buttons.

1. A taps "One line each", reads its own `data-pos`, types "leftover pizza", seals. B's lobby shows one
   waiting row.
2. B opens it, writes a clue, seals, and at once sees A's clue; B steps the marker to A's position and
   seals. A's lobby shows "Clues are waiting for your marker".
3. A opens, places a marker 20 away from B's position, seals; A sees the reveal ("Open water" for that line),
   B opens and sees "Right on the buoy" for the other; both summaries read the same points. Screenshot both.
4. A taps "Five seeds", types "wave" in the first field of each seed and seals each; B does the same with
   "Waves"; both summaries read "5 echoes out of 15." Screenshot both.
5. A writes a bottle; B's bottles row shows "Some from …" and no text.
6. B opens `/warmup` and locks three markers; the total and personal best show.
7. Reload both phones on `/s/<id>`: same views; wallet unchanged.

### 11.4 Kit assumptions and fallbacks (decided here so nobody has to ask)

| Assumption | If the kit differs |
|---|---|
| A `per-step` session reveals step k as soon as both have sealed k, whatever the pace, and `useSealedStep(id, k).partner` stays readable afterwards | Summaries carry `rows`, so history never needs entries. If reveal needs this phone online, 3.5's offline copy already covers it |
| `Sealed<A>` accepts an object or array answer (`ClueSheet`, `MarkSheet`, `string[]`) | JSON-stringify the sheet into a string answer; parse on read |
| `unseal()` works until the partner seals the same step | Hide the "Change my…" links |
| `session.seed` is a non-empty random string set by `createSession` | Use `session.id` (4.1) |
| `rng` accepts a string seed | Hash the string with FNV-1a to a number first (10 lines in `targets.ts`) |
| `useModuleSessions` includes sessions I created and have not finished | Build buckets from `useCollection('party-play-kit.sessions')` filtered by `moduleId` (a declared shared contract in the overview) |
| `finishPlay` accepts a target that is not a session document (the warm-up id) | Skip the warm-up reward; nothing else changes |
| `createSession` with a fixed `id` is create-if-absent | Wrap in try/catch and re-read with `useSession` |
| `deck.deal` on a deck with `custom` mixes in about one bottle per 8 cards by itself (`custom.rate` is cards per bottle, default 8; leave it out) | Nothing to do here; without it bottles simply never appear |
| Live pace is listed under the platform Live kit in overview 3.4 | Not used: live Buoy needs only documents plus one channel (PLATFORM section 13 recommends this for party games). No ready check or synced countdown is needed because nothing is timed |
| `RevealStage` renders children between the two sides in `layout="stack"` | Render `BuoyLine` directly under the stage and start its animation from `onDone` |

Data other kits hold for this module (both already registered; nothing to request):

- `BOTTLE_SLOTS` entry: `{ deckId: 'party-same-wave.pairs', moduleId: 'party-same-wave', label: 'A line',
  hint: 'Two ends that things can land between. Phrases beat single words.', placeholder: 'One end…',
  fields: [{ key: 'right', label: '…the other end' }] }`.
- `PARTY_CATALOG` entry: `{ id: 'party-same-wave', title: 'Same Wave', pitch: 'One clue, one line, one
  hidden buoy. Plus Echo: three words each, count the ones you share.', glyph: '🌊', family: 'coop',
  minutes: [1, 10], paces: ['async', 'live'], best: 'both', quick: { label: 'One line each', mode: 'buoy',
  rounds: 1 }, embed: { modes: ['buoy', 'echo'], defaultRounds: 3 }, solo: true, priority: 2 }`.

### 11.5 Risks

- **Peeking by accident.** The position is computable on the guesser's phone, so a careless render leaks it.
  `visibleTarget` is the single gate; its tests and a grep for `targetsFor` outside `logic/` and `useBuoy.ts`
  are the guard.
- **Two-phase reveal reliability.** Phase two depends on step 0 revealing for the second sealer at once.
  Never infer it locally: render the guess view only when `session.revealedSteps` contains 0 and the
  partner's clue entry is readable.
- **Slider feel on touch.** Use pointer capture on the track, `touch-action: none` on the track only (the
  page must still scroll elsewhere), integer snapping, and a 56 px tall hit area. Test at 360 px.
- **Ghost traffic.** At most about 12 small messages per second for a few seconds per line. Never send from
  `pointermove` directly; throttle on value change.
- **Near-spelling false joins** in Echo are accepted and labelled. If they annoy in play, raise the minimum
  length to 7 (one constant).
- **Content quality is the game.** Pairs that pile up at the ends, or seeds with one automatic answer, make
  flat rounds. Budget real writing time for rules 1–3 in 6.1 and cut rather than pad.
- **Double counting** of totals is prevented only by the guarded batch; do not add a second path.

### 11.6 v1 versus later

**v1 (must):** Buoy async in two sealed phases and Buoy live with the drag ghost; private drafts; clue lint;
bands, stars, summary, widest-line follow-up, tell-me-later and one clue stamp; Echo async and live with
normalising and near spelling; warm-up with Barnacle; bottles for lines (write, deal, sign after reveal);
the house rule switch; banking with the limit of three; withdraw; late fence guard; launch from Moonpath in
both modes; quick start; shared totals and history; step buttons and announced positions; all unit tests in
11.2; the two-phone e2e.

**Cut first if time runs short (in this order):** `/history` (keep the totals strip), the clue stamp, the
giver's straight-face otter, Echo live per-step reveal (Echo then always reveals per session).

**Later:** a daily line (one shared line per local day from `dailySeed`, each partner both gives and
guesses); a mode whose clues are drawn from the couple's own lists and memories (needs a read contract with
Together); "Same thing!" links, where the pair can join two leftover Echo words as an unscored near echo;
Flash Echo with an optional calm timer; bottles for Echo seeds; a "minds changed" replay of an old line with
a fresh position; pinning a favourite clue to the keepsake shelf as a `card`; more pairs (to 250) and seeds
(to 500); a home-screen widget showing what is waiting.

---

## Changes

Corrections after checking this spec against the kit code. Everything else is unchanged.

- 3, 4.12: new route `/go/:blob`, read with `usePartyEntry()`; launches use `ensureHandoffSession`.
- 4.6: Echo's `mine` comes from `useSealedAll`; `session.sealed[me]` is empty in per-session play until the last seed.
- 4.8, checklist 17: resting cards are found with `useResolved` and skipped for both partners (not `myFences`, not one phone only).
- 4.13, 7.2: no own `notifyPartner` calls; play-kit sends the notices.
- 4.11, 7.1, 7.3, 7.4: play-kit counts plays and posts the first-time line; `bests` keys are `buoyBest` and `echoBest`.
- 4.11, 5.3: load the tallies before deciding or writing a best.
