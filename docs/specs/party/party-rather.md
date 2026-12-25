# Rather Otter — `party-rather`

Kind: feature · Size: M · Priority: 1 · Depends on: `party-deck-kit`, `party-play-kit`, `party-stage-kit`
Route: `/f/party-rather` · Folder: `src/features/party-rather/` · Domain overview: `docs/specs/party/_overview.md`

This is the **reference implementation of the sealed pair with prediction** (two-player model S, optional H).
Other party specs copy its screen flow: lobby → answer → sealed → reveal → summary. Where this file and a kit's
own spec disagree on a call name, the kit wins; the rules, shapes and numbers here still hold. Section 11 lists
every kit assumption with its fallback, so nothing here blocks on a question.

---

## 1. Summary and fantasy

Two otters on a sandbar, each holding two shells behind their back. **Rather Otter** deals a dilemma with two
equally tempting (or equally awful) options. Each partner picks one, guesses what the other picked, and may add
a one-line "because". Nothing shows until both have sealed; then both bubbles pop at once. Matching picks are a
**Twin Tide**. A guess that misses is a **new discovery**, saved exactly like a hit. Nobody wins.

**Split Second** is the same idea at speed: 20 this-or-that pairs, three seconds each, no thinking, no
guessing. Both play the same 20 and get one sync meter and the three splits most worth talking about.

It is fun for two because the game is an excuse: the picks take seconds, and the "wait, *why*?" afterwards is
the point.

---

## 2. Modes and two-player model

| Mode (`session.mode`) | Model | Length | Pace | Reveal |
|---|---|---|---|---|
| `dilemmas` | S sealed pair (+ H one phone) | 7 cards; quick start 1; launch 1–7 | `async`, `live`, `one-phone` | `per-session` when async, `per-step` when live or one-phone |
| `split-second` | S sealed pair | 20 pairs, about 65 seconds | `async` or `live` (synced start) | `per-session` (the whole run is one sealed step) |

Rules shared by both modes:

- **Order-free.** Either partner may answer first. The creator deals or generates the content once; it is
  written into the session document, so both phones always show the same cards in the same order.
- **Pace is fixed at creation** and never changes. A `live` session whose partner wanders off simply keeps
  working as an async session with per-step reveals.
- **Live is offered, never required.** The "Play live" choice appears only while the partner's presence is
  online and `at` this module or the Sandbar. Async is the default.
- **Banking.** Play-kit allows each partner `MAX_BANKED` (3) open async sessions of this module, both modes
  counted together: sealed by me and not yet by the partner, or created by me and still untouched. Read it as
  `useModuleSessions('party-rather').canBank`; never recount it. At the limit the "new" buttons are replaced by
  the away actions below.

**When the partner is away** (offline, busy, or not paired yet) the lobby always offers:

1. **Bank** up to three sessions: deal and seal a 7-card stack, a single card, or a Split Second run.
2. **Write bottles**: custom dilemmas that drift into future sessions at about 1 card in 8.
3. **Play Split Second now**: the run is complete and satisfying alone; the comparison arrives when the
   partner has played the same 20.
4. Browse past sessions, heart cards, tune packs and comfort.

No screen says the partner "has not answered". Waiting copy talks about what is ready for *you*
("Sealed and floating. It pops when you're both in.").

**Not paired yet** (`usePartner() === null`): everything above works; the "Play live" and "One phone" choices
are wrapped in `PartnerGate`.

**What each partner sees, async dilemmas (the main path):**

| Moment | Partner A (creator) | Partner B |
|---|---|---|
| A taps "Deal 7" | Card 1 of 7; picks, guesses B's pick, optional because, seals; repeats | nothing yet |
| A seals card 7 | Waiting view: "Sealed and floating", away actions; one `waiting` notification is sent | Inbox item; lobby shows "7 bubbles waiting for you" |
| B opens the stack | unchanged | The same 7 cards in the same order; picks, guesses, seals |
| B seals card 7 | Lobby shows "A reveal is ready to pop"; one `reveal` notification | Reveal starts at once (even if A is offline), card by card, then the summary |
| A opens later | The same reveal, then the same summary | — |

---

## 3. Screens and flows

All screens use `Screen` from the UI kit and are wrapped once in play-kit's `PartyProviders` in `App.tsx`.
Session screens render inside stage-kit's `SessionShell`. Every route is restorable from its URL.

| Route (inside the feature) | Screen |
|---|---|
| `/` | Lobby |
| `/new` | New dilemmas sheet (over the lobby) |
| `/s/:id` | Session player: one route, the view is derived from documents (answer, waiting, reveal, summary; or ready, run, waiting, result for Split Second) |
| `/bottles` | Bottle writer and my bottles |
| `/history` | Past sessions (play-kit keeps the 20 newest finished ones, each for 45 days) and shared totals (kept for good) |
| `/go/:blob` | Quick-start and Moonpath links from `partyLink`: section 4.11, then replaced by `/s/:id` |

### 3.1 Lobby (`/`)

Purpose: the sixty-second door. Top to bottom:

1. **Host line** — `HostLine` with `barnacle.line('welcome', day.today())`.
2. **Waiting stack** (only when non-empty), one `SealedBubble` row per session, oldest first, in this order of
   buckets (section 4.7): `toReveal` ("A reveal is ready to pop", state `both`), `forMe` ("7 bubbles waiting
   for you" / "A 60-second storm is waiting", state `theirs`), `resume` ("Carry on, 3 of 7", state `empty`).
   Tap opens `/s/:id`.
3. **Dilemmas card** — title "Dilemmas", pitch "Pick one. Guess theirs. Say why, if you like."
   Buttons: primary **"Deal 7"** (opens `/new`), secondary **"Just one"** (creates a 1-card async session with
   all tones and goes straight to the card). If a `resume` dilemmas session exists both buttons are replaced by
   "Carry on (k of n)".
4. **Split Second card** — title "Split Second", pitch "20 quick picks. Three seconds each." Button
   **"Start a storm"** (creates the session, opens `/s/:id` at the ready view). If a `resume` Split Second
   session exists the button reads "Your storm is ready".
5. **Floating row** (when `floating` is non-empty) — "2 stacks sealed and floating". Tap opens a `Sheet`
   listing them; each row offers "Take it back" (withdraw, section 4.8) while the partner has sealed nothing.
6. **Bottles row** — "Write a dilemma for {partner}" → `/bottles`. Sub-line from `useCustomCards`:
   "{n} of yours adrift" and, when `partnerWaiting > 0`, "Some from {partner} are out there too" (never a
   number above "some", never text).
7. **Between you** — the shared totals strip (section 7.4) and "Past tides" → `/history`.
8. **Deck line** — `DeckProgress` (compact) for the dilemma deck.

Header `actions` menu: "Packs" (`PackShelf` in a `Sheet`), "Comfort" (`ComfortPanel` in a `Sheet`), "Split
Second pace" (section 9), "How it works" (a `Sheet` with five lines of plain rules).

States:

- **Empty (first visit):** no waiting stack, totals strip replaced by one line: "Nothing sealed yet. Deal one?"
- **At the banking limit** (`!canBank`): "Deal 7", "Just one" and "Start a storm" are
  replaced by a `WaitingPanel`: headline "Three are already floating." with actions "Write a bottle",
  "Look back at past tides", "Take one back". Sessions in `forMe`, `toReveal` and `resume` stay openable.
- **Loading:** cached data renders at once; while `useDeck` is `loading` the two "new" buttons show
  `loading`. No spinner for sync.
- **Deck error** (`status: 'error'`): the Dilemmas card shows "The deck got tangled. Try again." with a retry
  button; Split Second is unaffected (its pools are a plain bundled import).
- **Offline:** everything works; a small "Saved on this phone, will sync" note appears only when
  `useConnection().pendingWrites > 0`.
- **Deck cycle finished:** when the deck handle's `justCompletedCycle` is true, show `DeckCompleteCeremony`
  once.

### 3.2 New dilemmas sheet (`/new`)

A bottom `Sheet` with three controls and one button:

- **Tone** — `FilterChips` (multi): Silly, Cozy, Thorny, What if. Default all four on. At least one stays on
  (tapping the last one does nothing). Packs switched off in `PackShelf` are not offered.
- **How many** — `SegmentedControl`: "Just one" (1) · "Seven" (7, default).
- **How** — `SegmentedControl`: "Whenever" (`async`, default) · "Right now" (`live`, only when the partner is
  present, section 2) · "One phone" (`one-phone`, only when `ONE_PHONE` is on, section 4.9; hidden in v1).
- **Deal** — runs section 4.1, then `nav.go('/s/<id>', { replace: true })`.

States: if the deal returns no cards, the sheet shows "Those tones are resting. Try all four." and re-enables
all chips. If it returns fewer than asked, the session is created with what came back (no message).

### 3.3 Dilemma answer view (`/s/:id`, view `answer`)

`SessionShell` with `title="Rather Otter"`, `step` and `steps` (counting only steps visible to me, section
4.6), `partnerState` (section 5.4), `onExit` → lobby (everything sealed so far is kept).

Body, top to bottom:

1. `PromptCard` with `eyebrow="Rather…"` and `text` = the step's `lead` if it has one, else no text (the two
   options carry the card). Before the reveal every card looks the same: no pack name, no author.
2. `ChoiceRow` with `layout="stack"`, options `a` and `b` (full option text). Tapping selects; tapping the
   other switches.
3. After a pick: `PredictRow` slides in with `label="And {partner.name}?"` and the same two options.
4. After a prediction: `BecauseInput` (`max=80`, placeholder "because… (optional)").
5. Footer: `SealButton` (`ready` once pick and prediction are both set) and a ghost button "Skip".

Interactions:

- **Seal** → `seal(pick, { prediction, note })`; `partySfx.seal()`; the view is re-derived (section 4.5).
- **Skip** → `seal(null)`; toast "Skip. Plenty more in the sea."; no prediction or note is stored.
- **Back one card** — a chevron in the shell appears from the second card. On an earlier card that I sealed
  the `SealButton` shows `sealed` with `onUnseal` while the partner has not sealed that step; after that it is
  read-only with the caption "Sealed for good."
- **Menu** — `CardMenu` for pack cards (heart, save for later, not for us, flag). Not shown for bottles.
  Choosing "not for us" on the current card also seals it as a skip.
- While I am on an answer view, incoming changes never yank me to a reveal. A pill "A bubble is ready to pop"
  appears above the footer instead; the view is re-derived only at the moments listed in section 4.5.

States: session `loading` → `Skeleton` card; `missing` or archived → `EmptyState` "This one drifted off." with
a button to the lobby.

### 3.4 Waiting view (`/s/:id`, view `waiting`)

`SealedBubble state="mine"` with my sealed count, then `WaitingPanel`:

- Async, all sealed: headline "Sealed and floating." Actions: "Write a bottle" → `/bottles`; "Deal another"
  (hidden at the banking limit); "Play Split Second"; "Back to the Sandbar" (`nav.open('party-sandbar')`,
  falling back to `nav.back()` if that module is not installed).
- Live, waiting on one step: headline "Sealed. Popping when you're both in." Actions: **"Keep going"** (answer
  the next card now; hidden on the last card) and "Write a bottle".
- Sealed while offline as the second partner: headline "Sealed. It pops as soon as this phone is back online."

The view re-derives on any session change, so it turns into the reveal by itself.

### 3.5 Dilemma reveal view (`/s/:id`, view `reveal`)

One step at a time, in step order, skipping steps where either partner skipped.

- `PromptCard` now shows the pack name as eyebrow ("Silly", "Cozy", "Thorny", "What if") or, for a bottle,
  `from={author}` so it reads as signed.
- `RevealStage`: `left` = my column, `right` = partner's column. Each column: `PartnerOtter`, the picked
  option text in a card, the because note as a speech bubble (omitted when empty), and a prediction chip
  "Guessed {other} would pick: {short option}" with either "called it" and a tick icon, or "new discovery" and
  a sparkle icon (icon plus words, never colour alone).
- `verdict` and `caption` from my point of view (section 4.3): Twin Tide, new discovery, or split.
- Below: `FollowUp` on the step that is the session's sharpest split only (other steps stay quiet), and a
  footer button "Next" (last step: "See the summary"). A text link "Skip to the summary" marks the rest
  watched.
- Each shown step calls `markWatched()`; play-kit records it in `session.watched[me]`, which is the source.
- Screen readers: the stage announces "You picked {x}. {Partner} picked {y}. {caption}".

### 3.6 Dilemma summary view (`/s/:id`, view `summary`)

`SummaryCard`:

- `title` — `matchLine(twins, answered)` ("You matched on 5 of 7."). Special cases in section 4.3.
- `lines` — "You called {n} of {partner}'s picks." · "{Partner} called {m} of yours." · "{d} new discoveries
  between you." (no ordering, no highlight on the larger number).
- `splits` — every split step as `{ label: short card label, a: my pick, b: partner's pick }`.
- `children` — the **sharpest split** as `FollowUp` with `onTellMeLater` (adds to the story queue, section
  4.4) and `onTalking` (`TalkingOverlay`); then, if the partner wrote at least one because, "Stamp a
  because?" with the partner's notes as a tappable list and a `StampTray` for the chosen one (one stamp per
  session per giver).
- `rewards` — from the `FinishResult`.
- `primary` — "Deal another" (or "Back to Moonpath" when launched; or "Done" at the banking limit).
  `secondary` — "See every card" (expands a read-only list of all steps with both picks, guesses and notes).

On first arrival the summary runs the finish sequence (section 4.10). Reopening a finished session from the
lobby or `/history` shows this same view read-only (stamp and tell-me-later stay available if unused).

### 3.7 Split Second (`/s/:id` for a `split-second` session)

**Ready view.** Title "Split Second", three rule lines ("20 pairs. Three seconds each." / "Swipe or tap the
one you'd pick." / "No guessing. No thinking."), both otters, and one button:

- "Start" — local 3-2-1 countdown, then the run.
- "Start together" replaces it while the partner is on this same ready view (section 5.4). Either partner's
  tap starts both phones on the same server-clock moment.

**Run view.** Full-height, no scrolling:

- Top: 20 progress dots (filled as pairs pass) and `CountdownRing` for the current pair (`calm` in easy pace;
  hidden when untimed).
- Middle: an eyebrow with the pool title ("Breakfast", "Weather", "Would rather do") and two large tiles side
  by side, each a real `<button>` with the item text (wraps to three lines). Arrows "←" and "→" are drawn
  under the tiles for the first three pairs.
- Input: tap a tile, or swipe toward the item you choose (swipe left picks the left tile, swipe right the
  right tile). A swipe counts at 48 px of horizontal travel or a flick faster than 0.4 px/ms.
- No back, no undo, no skip button (untimed pace adds one, section 9). Letting the ring run out is the skip.
- If the app is hidden mid-run the run pauses; on return an overlay "Paused. Tap to dive back in." restarts
  the timer of the current pair.
- After pair 20: all 20 answers are sealed as one entry (section 4.2), then the view re-derives.

**Waiting view.** "Sealed and floating. The meter shows when you've both swiped." with the same away actions
as 3.4 (without "Keep going").

**Result view.** `Meter` with `value = same`, `of = 20`, `label = "in sync"`; `SummaryCard` with
`title = "In sync on {same} of 20."`, a line "{k} slipped by." when any pair was skipped by either partner,
and up to three **talk cards**: each shows the pool title, both items, who picked which ("You: Thunder at
night · {Partner}: First real snow") and a `FollowUp` built from the pool's `talk` line with "tell me later".
Buttons: "Another storm" (or "Back to Moonpath" / "Done"), "See all 20" (read-only list, matches marked with a
wave icon and the word "same").

---

## 4. Rules and mechanics

### 4.1 Dilemmas: dealing and creating a session

Constants: `SESSION_CARDS = 7`, `QUICK_CARDS = 1`, launch rounds clamped to 1–7 (default 3), `NOTE_MAX = 80`.

Creating (`createDilemmas({ count, tones, pace, launch? })`):

1. Refuse when `pace === 'async'` and `!canBank`, or when a `resume` dilemmas session exists (open that one
   instead). `createSession` also rejects with `PartyError('bank-full')`; show the banking panel of 3.1.
2. `dealt = await deck.deal(count, { packs: tones, depth: [1, 3], include: { custom: true } })`. The deck kit
   applies Tonight, the fence union, the heat cap, needs, pack toggles, category spacing and the bottle mix
   rate (1 in 8; 1 in 6 in a second tide), and records the cards as seen.
3. If `dealt.length === 0` stop with the empty state in 3.2.
4. `steps = arrangeArc(dealt).map(toStep)` (below). Step text is a snapshot, so history stays readable after a
   card is reworded, retired or a bottle is deleted.
5. `createSession({ moduleId: 'party-rather', mode: 'dilemmas', pace, reveal: pace === 'async' ?
   'per-session' : 'per-step', config: { v: 1, tones, count: steps.length }, steps, autoNotify: false })`.
   `autoNotify: false` because this module sends its own two notices (4.12); without it the kit sends a second
   set. Launched sessions are made with `ensureHandoffSession` instead (4.11).

`arrangeArc(cards)` (pure): a session warms up, peaks in the middle and surfaces light.

- Effective depth: the card's `depth`; bottles count as depth 2.
- Stable-sort by effective depth ascending into `s[0..n-1]`. Fill positions from the outside in: `s[0]` goes
  first, `s[1]` goes last, `s[2]` second, `s[3]` second-to-last, and so on, so the deepest card lands in the
  middle. For n = 7 the order is `s0 s2 s4 s6 s5 s3 s1`.
- Then, when n ≥ 3: if the first or last card is a bottle, swap it with its inward neighbour (a bottle never
  opens or closes a session).
- n = 1 or 2: unchanged order.

### 4.2 Split Second: generating and playing a run

Constants: `PAIRS = 20`, pace windows `brisk = 3000 ms` (default), `easy = 5000 ms`, `untimed = none`,
`GAP_MS = 250` between pairs, `COUNTDOWN_MS = 3000`, `TAP_GUARD_MS = 120`, minimum 10 eligible pools.

`generatePairs(seed, pools, { n = 20, excludePools, recentKeys })` (pure, deterministic for the same inputs):

1. `eligible` = pools not in `excludePools`, sorted by id. The creator excludes pools whose `topics` intersect
   their own fences (`useComfort().myFences`).
2. `order = rng(seed).shuffle(eligible ids)`.
3. Walk `order` round-robin until `n` pairs exist. For each visit, take two distinct items of that pool not
   yet used in this run, using `rng(seed).fork(poolId + ':' + slot)`. Try up to 8 draws to avoid a pair whose
   key is in `recentKeys`; accept the eighth regardless. A pool with fewer than two unused items is passed
   over. Stop early only if no pool can supply a pair.
4. Left and right are swapped with probability 0.5 from the same forked generator.
5. Guarantees (unit-tested): both items of a pair come from the same pool; no item appears twice in a run; no
   two consecutive pairs share a pool whenever at least two pools are eligible; with 20 or more eligible pools
   every pair comes from a different pool.

Pair key: `poolId + ':' + lowerItemId + '~' + higherItemId`. `recentKeys` = keys from this Raft's five most
recent Split Second sessions found in the local cache (best effort). If fewer than 10 pools are eligible the
"Start a storm" button is replaced by "The storm is resting tonight." (cannot happen with the v1 pools unless
content is removed).

Creating: `runSeed = newId()`; `pairs = generatePairs(runSeed, POOLS, …)`; `createSession({ moduleId, mode:
'split-second', pace, reveal: 'per-session', config: { v: 1, runSeed }, steps: [{ pairs }],
autoNotify: false })`, where
`pace` is `'live'` for a Moonpath launch or when the partner's presence is online and `at` this module at that
moment, and `'async'` otherwise. Refused, like dilemmas, at the banking limit (async only) or while a `resume`
Split Second session exists. The session has **one step** holding all 20 pairs, so a run is
sealed atomically and a half-finished run never exists in documents.

The run (pure reducer `runReduce(state, event)` in `logic/run.ts`):

- Phases: `ready → countdown → pair ⇄ gap → done`, plus `paused`.
- `pair`: the window starts when the pair is shown (`shownAt`). A pick is accepted only in phase `pair` and
  only `TAP_GUARD_MS` after `shownAt` (so the tail of the previous swipe cannot answer the next pair). It
  records `L` or `R` and the elapsed time, then enters `gap`.
- Timeout: when the window elapses, record `-` (skip) with elapsed = window, then `gap`. Untimed pace never
  times out.
- `gap` lasts `GAP_MS`, then the next pair, or `done` after pair 20.
- `hide` (document hidden) from `pair` or `gap` → `paused`; `resume` → `pair` at the same index with a fresh
  `shownAt`.
- Pairs from a pool whose `topics` intersect my own fences are never shown to me; they are recorded as `-`
  at once (section 4.6).
- Reloading mid-run restarts the run from pair 1 with the same pairs (nothing was sealed).

Sealing: `seal({ picks, t, w })` on step 0, where `picks` is a 20-character string of `L`, `R`, `-`; `t` is 20
elapsed times in tenths of a second (0–50); `w` is my window in tenths (30, 50, or 0 for untimed). Times are
never shown to anyone; they only rank the talk cards.

Scoring (`scoreSplit(pairs, x, y)`, pure):

- Expand each partner's answer into 20 `Sealed<'L' | 'R'>` records (`answer: null` for `-`) and run
  `comparePairs`, then `tally`.
- `same` = pairs where both picked and picked the same side. `skipped` = pairs where either has `-`.
  The meter is always out of 20: "In sync on 14 of 20."
- **Surprise** of a split pair (both picked, different sides) = `(1 − fx) + (1 − fy)`, where
  `f = clamp(t / w, 0, 1)` and `f = 0.5` when that partner played untimed. Fast, opposite answers rank
  highest.
- **Talk cards** = split pairs sorted by surprise descending, then by index ascending; take up to three,
  skipping a pair whose pool already has a talk card unless that would leave fewer than three while more
  splits exist.
- Zero splits: one talk card instead, built from the matching pair with the largest combined hesitation
  (`fx + fy`), with the line "You both took your time on this one. What made it close?" No answer times, and
  no hint of who was quicker, are ever displayed.

### 4.3 Dilemmas: scoring, verdicts and summary

Seats: seat 0 is the member whose id sorts first (plain string compare), seat 1 the other. All shared results
are stored by seat so both phones compute byte-identical summaries.

Per step, with seat picks `x`, `y`, guesses `xGuess`, `yGuess` (`scoreDilemmas(steps, seat0Entries,
seat1Entries)`, built on `comparePairs` and `tally`):

- `answered` = both picks non-null. A step that either partner skipped is not answered: it shows in no reveal,
  counts in no total, and any guess made about it is void (neither called nor a discovery).
- `twin` = answered and `x === y`.
- `xKnew` = answered and `xGuess === y`; `yKnew` = answered and `yGuess === x`.
- Totals: `answered`, `twins`, `insight = [Σ xKnew, Σ yKnew]`, `discoveries = Σ (!xKnew) + Σ (!yKnew)` over
  answered steps.
- **Sharpest split**: among answered steps that are not twins, the highest
  `10 × (missed guesses on that step: 0, 1 or 2) + 2 × (because notes on that step: 0, 1 or 2) + step depth`;
  ties go to the earliest step. Undefined when every answered step is a twin.

Verdict on my phone for an answered step (passed to `RevealStage`):

| Picks | My guess | `verdict` | `caption` |
|---|---|---|---|
| same | right | `twin` | "Twin Tide. And you called it." |
| same | missed | `twin` | "Twin Tide. New discovery: you agree more than you guessed." |
| different | right | `split` | "You called it." |
| different | missed | `discovery` | "New discovery." |

Sounds follow the verdict: `partySfx.twin()`, `partySfx.pop()`, `partySfx.discovery()`.

Summary title: `matchLine(twins, answered)`, except: `answered === 0` → "All skipped. Plenty more in the sea."
(no lines, tier `none`); `twins === answered` and `answered ≥ 3` → "Full Twin Tide: {n} of {n}."
The follow-up under the summary uses the sharpest split; when there is none: "You matched on every one. Ask
them: which was closest to a coin flip?"

There is no winner, no comparison of the two insight numbers, no percentage, and none of the banned words in
overview section 8.

### 4.4 Follow-ups, tell me later, stamps

- Follow-up text for a step: the card's own `followUps[0]` if present, otherwise
  `rng(session.seed + ':' + step).pick(FOLLOW_UPS)` from the 12-line generic bank (section 6.3). Shown once per
  session (on the sharpest split) plus once on the summary; Split Second talk cards use the pool's `talk` line.
- **Tell me later** → `useStoryQueue().add(text, { moduleId: 'party-rather', owedBy: partner.id })`, where
  `text` = "Why \"{partner's option}\"?" for dilemmas (trimmed to 100 characters) or "{item A} or {item B}:
  what tipped it?" for Split Second. One per step per member, recorded in my `views` document; the button then
  reads "On the list".
- **Stamp** → `giveStamp(partner.id, stamp, { moduleId: 'party-rather', label: note, roundKey: session.id })`
  (the kit keeps one per `roundKey` and giver, and clips the label to 60 characters), where `note` is the
  partner's because text. At most one stamp per session per giver, recorded in my `views` document;
  `StampTray` then shows `given`. Only because notes can be stamped (never a pick).

### 4.5 The view state machine (per-step versus per-session)

`nextView(input)` in `logic/flow.ts` is pure and decides what `/s/:id` shows for a dilemmas session.

```ts
interface FlowInput {
  steps: number;                 // session.steps.length
  reveal: 'per-step' | 'per-session';
  live: boolean;                 // session.pace === 'live' && partner currently present in this session
  mine: number[];                // useSealedAll(id).mine.map(e => e.step); session.sealed[me] stays empty until a
                                 // per-session pack is complete
  theirs: number[];              // session.sealed[partner]
  revealed: number[];            // session.revealedSteps
  watched: number[];             // session.watched[me], plus revealed steps where either answer is null
  finished: boolean;             // I have completed the finish sequence
}
type View =
  | { kind: 'answer'; step: number }
  | { kind: 'reveal'; step: number }
  | { kind: 'waiting'; step?: number; canContinue: boolean }
  | { kind: 'summary' };
```

Let `U` = the lowest step not in `mine` (undefined when I have sealed everything) and
`R` = revealed steps not in `watched`, ascending.

Per-session:

1. `U` defined → `answer U`. Nothing is ever revealed early, whatever the partner has done.
2. Else if `revealed` does not cover every step → `waiting` (`canContinue: false`).
3. Else if `R` is non-empty → `reveal R[0]`.
4. Else → `summary`.

Per-step:

1. `R` non-empty and (`U` undefined or `R[0] < U`) → `reveal R[0]`.
2. Else `U` defined: if `live`, `U > 0`, and step `U − 1` is in `mine` but not in `theirs` and the user has
   not pressed "Keep going" for it → `waiting` (`step: U − 1`, `canContinue: true`); otherwise `answer U`.
3. Else (`U` undefined): steps remain unrevealed → `waiting` (`canContinue: false`); otherwise `summary`.

The screen component calls `nextView` only (a) on mount, (b) after my own seal or skip, (c) after "Next" on a
reveal, (d) continuously while showing `waiting`. While showing `answer` it only updates the "ready to pop"
pill. "Keep going" is component state (not stored).

Consequences worth testing: in a per-step session the second partner to seal a step sees that step's reveal
immediately even when the first partner sealed all seven yesterday; in a per-session session a partner who has
sealed six of seven sees no reveal even if the other sealed all seven.

A Split Second session uses the per-session branch with `steps = 1`; `answer 0` renders the ready or run view.

### 4.6 Skips, fences and late changes

- A skip is free and unattributed. Skipped steps vanish from reveal and summary for both partners.
- **Late fence guard.** Each step snapshot carries the card's `topics`. On opening a session, any step I have
  not sealed whose topics intersect *my own* fences is sealed as a skip immediately and never rendered on my
  phone; the step counter counts only the steps I can see. To the partner this is indistinguishable from an
  ordinary skip. (The deck kit already kept every topic in the fence union out at deal time; this guard covers
  a fence added after dealing or not yet synced.)
- A card retired ("not for us") after dealing still plays in sessions that already hold it.
- A bottle deleted by its author after dealing still plays from the snapshot.

### 4.7 Lobby buckets

`bucketOf(session, me, partner, view)` (pure), first match wins. Note the first two rows: `finishPlay` on *one*
phone sets the session to `finished` for both, so `finished` alone must never hide a reveal the other partner
has not seen.

| Bucket | Condition |
|---|---|
| `done` | `status` is `archived`, or I have finished it (`views.finishedAt`) |
| `toReveal` | some revealed step is unwatched by me, or every step is revealed and I never reached the summary (unless it is `finished` and I have watched everything: then `done`) |
| `forMe` | I have not sealed every step and the partner has sealed at least one |
| `resume` | I have not sealed every step (and the partner has sealed none) |
| `floating` | I have sealed every step and the partner has not |

The lobby builds its lists from the union of the five lists `useModuleSessions('party-rather')` returns
(`forMe`, `mineWaiting`, `toReveal`, `resumable`, `recent`), de-duplicated by id. Banking uses `canBank`.

### 4.8 Withdraw, archive, simultaneous creation

- **Take it back:** the creator may withdraw a session while the partner has sealed nothing (`withdraw()`
  after `confirmDialog`). Dealt cards stay marked as seen.
- **Stale:** play-kit archives a session untouched for 30 days, silently. Archived sessions leave every list.
- Two sessions created at the same moment by the two partners are simply two sessions.
- **Launch race:** see 4.11.

### 4.9 One phone (`pace: 'one-phone'`, gated by `ONE_PHONE` in `config.ts`)

`ONE_PHONE = FLAGS.onePhone` from play-kit, which is **`false` in v1**: the option is hidden, `createSession`
rejects the pace, and nothing below needs building now. Flow per step: `PassThePhone` to the first answerer (the creator on even steps, the partner
on odd steps) → answer view (pick, guess, because) with the button "Hide and pass" → `PassThePhone` to the
second → answer view → reveal view (both look at it) → next step. Answers live in memory with a
`sessionStorage` backup keyed by session id (cleared at finish) so a reload resumes. At the end the summary
(including its rows) is written through `finishPlay` with both members as participants. No sealed entries, no
notifications, no banking limit.

### 4.10 Finish sequence

Runs on my phone the first time I reach a summary or result view. Every part is idempotent.

1. Compute the summary (4.2 or 4.3).
2. `finishPlay(session, { tier, outcome: { kind: 'shared' }, summary, participants, feed, bests, stats: {
   plays: 1 }, summaryLine })`.
   - `participants`: both member ids when both sealed at least one non-skip answer; otherwise only those who
     did.
   - `tier`: dilemmas `standard` when `answered ≥ 5`, `quick` when 1–4, `none` when 0. Split Second `quick`
     when at least 10 pairs were picked by both, else `none`.
   - `summaryLine`: "Matched on 2 of 3 in Rather Otter" / "In sync on 14 of 20 in Split Second".
3. Guarded tallies write (section 5.3), retried on the next lobby visit if it could not reach the server.
4. Set `finishedAt` in my `views` document.
5. If `FinishResult.returnTo` is set the primary button becomes "Back to Moonpath" and navigates there.

### 4.11 Launch from Moonpath and quick start

`usePartyEntry()` is read on `/go/:blob` (it is `null` on any other route):

- **Moonpath launch** (`entry.launch` set): skip the lobby and call `ensureHandoffSession(entry.launch, make)`
  on both phones, where `make` deals and returns the `createSession` input. The kit lets exactly one phone deal
  and brings both into the same session; do not rebuild that race here. Mode `dilemmas`: `rounds` clamped
  to 1–7 (default 3), `launch.filter` merged into the deal filter, pace `live`, reveal `per-step`. Mode
  `split-second`: always 20 pairs, pace `live`. After the summary, `finishPlay` returns `returnTo`.
- **Quick start** (an entry without `launch`, as `partyLink` makes from the catalog's `quick`): if a dilemmas
  session is in `toReveal`, `forMe` or `resume`, open the oldest; otherwise create a 1-card async session and open it;
  at the banking limit show the lobby.
- Either way leave with `nav.go('/s/<id>', { replace: true })`, so Back never deals twice. `entry === null`
  (a damaged link) → lobby.

### 4.12 Notifications sent (all through `notifyPartner`, never directly)

| When (on the sealing phone) | Kind | Text |
|---|---|---|
| I seal my last step of an async session and the partner has not sealed all | `waiting` | "Fresh bubbles are waiting in Rather Otter." / "A 60-second storm is waiting in Split Second." |
| I seal my last step and the partner had already sealed all, and the partner is not present in this session | `reveal` | "A Rather Otter reveal is ready to pop." |

Nothing is sent for live or one-phone sessions, for skips, or as a reminder. The budget and batching in the
overview (3.3) are enforced by play-kit.

---

## 5. Data model

### 5.1 Documents owned by the kits (this module reads and writes them only through kit calls)

```ts
type Pick = 'a' | 'b';

// party-play-kit.sessions: one document per session
type DilemmaSession = PartySession<DilemmasConfig, DilemmaStep, DilemmaSummary>;
type SplitSession   = PartySession<SplitConfig, SplitStep, SplitSummary>;

interface DilemmasConfig { v: 1; tones: Tone[]; count: number }
type Tone = 'silly' | 'cozy' | 'thorny' | 'whatif';          // = pack ids
interface DilemmaStep {
  cardId: string;
  source: 'pack' | 'custom' | 'ours' | 'wildcard' | 'reask';
  authorId?: MemberId;          // bottles only; rendered only after that step's reveal
  pack?: Tone;                  // absent for bottles
  lead?: string; a: string; b: string;       // snapshot of the text
  depth: 1 | 2 | 3;             // bottles: 2
  topics?: Topic[];             // for the late fence guard
  followUp?: string;            // the card's own follow-up, if any
}
interface DilemmaRow {          // by seat: x = seat 0, y = seat 1
  x: Pick | null; y: Pick | null; xGuess?: Pick; yGuess?: Pick; xNote?: string; yNote?: string;
}
interface DilemmaSummary {
  v: 1; kind: 'dilemmas'; seats: [MemberId, MemberId];
  answered: number; twins: number; insight: [number, number]; discoveries: number;
  sharpest?: number;            // step index
  rows: DilemmaRow[];           // one per step; lets history and one-phone sessions render without entries
}

interface SplitConfig { v: 1; runSeed: string }
interface SplitPair { pool: string; l: string; r: string;      // pool id and item ids
                      title: string; lt: string; rt: string;   // snapshot of the labels
                      topics?: Topic[] }
interface SplitStep { pairs: SplitPair[] }                     // exactly one step per session
interface SplitAnswer { picks: string; t: number[]; w: number }   // section 4.2
interface SplitSummary { v: 1; kind: 'split'; seats: [MemberId, MemberId];
  same: number; skipped: number; talk: number[];               // pair indexes
  x: string; y: string }                                       // both pick strings, for "See all 20"

// party-play-kit.entries: sealed, one per (session, step, member); hidden from the partner until reveal
type DilemmaEntry = Sealed<Pick, Pick>;       // answer null = skip; prediction and note absent on a skip
type SplitEntry   = Sealed<SplitAnswer>;      // step 0 only
```

Deck-kit documents touched through `useDeck`, `useCustomCards`, `CardMenu`, `PackShelf`, `ComfortPanel`:
`party-deck-kit.seen`, `.cycles`, `.marks`, `.custom` (deck id `party-rather.dilemmas`), `.raft`, fences and
consent. Story queue and stamps live in `party-play-kit.storyQueue` and `.stamps`.

### 5.2 Documents owned by this module

```ts
// party-rather.views: id `${sessionId}.${memberId}`; shared, written only by that member with db.merge
interface ViewDoc {             // watched steps live in play-kit's session.watched, not here
  finishedAt?: number;          // I completed the finish sequence
  stamp?: { step: number; kind: 'funniest' | 'sweetest' | 'unhinged' };
  later?: number[];             // steps (or pair indexes) I sent to the story queue
}

// party-rather.tallies: id 'raft'; shared totals, only ever changed inside the guarded batch
interface Tallies {
  sessions: number; cards: number; twins: number; called: number; discoveries: number;
  storms: number; stormPairs: number; stormSynced: number; bestSync: number;
}

// party-rather.counted: id = sessionId; the guard
interface Counted { at: number; by: MemberId }
```

No document of this module is private. `later` is an array replaced whole by its single writer, so there is no
merge conflict.

Device settings: `useMySetting('party-rather.splitPace', 'brisk')` with values `'brisk' | 'easy' | 'untimed'`.

### 5.3 Compare-and-set

The only compare-and-set write in this module counts a session into the shared totals exactly once, whichever
phone gets there first:

```ts
await db.batch([
  { op: 'set', coll: 'party-rather.counted', id: session.id, data: { at: now(), by: me.id }, opts: { ifRev: 0 } },
  { op: 'inc', coll: 'party-rather.tallies', id: 'raft', field: 'sessions', by: 1 },
  { op: 'inc', coll: 'party-rather.tallies', id: 'raft', field: 'cards', by: summary.answered },
  { op: 'inc', coll: 'party-rather.tallies', id: 'raft', field: 'twins', by: summary.twins },
  { op: 'inc', coll: 'party-rather.tallies', id: 'raft', field: 'called', by: summary.insight[0] + summary.insight[1] },
  { op: 'inc', coll: 'party-rather.tallies', id: 'raft', field: 'discoveries', by: summary.discoveries },
]);
```

- `ConflictError` means the other phone already counted it: swallow it, this is the expected path.
- `OfflineError`: leave it; the lobby retries on mount for every `done` session that has a summary and no
  `counted` document in the cache (at most five per mount).
- Split Second uses `storms +1`, `stormPairs +(20 − skipped)`, `stormSynced +same` and, in the same batch, a
  `merge` of `bestSync` to `max(cached bestSync, same)`.
- Sessions with `answered === 0` (or a Split Second with fewer than 10 pairs picked by both) are not counted.

Creating a session at a fixed id for a launch is create-if-absent inside play-kit; turn order does not exist
here, so no other write needs a revision check. Seals are plain optimistic writes and work offline.

### 5.4 Ephemeral channel traffic

Channel `party-rather.s.<sessionId>` (nothing stored, best effort, never required for correctness):

```ts
type LiveMsg =
  | { t: 'here'; view: 'answer' | 'ready' | 'other'; step?: number }   // on view change and every 10 s
  | { t: 'go'; at: number };                                             // Split Second synced start, server ms
```

- `partnerState` for `SessionShell`: `'sealed'` when the partner has sealed the step I am on; else
  `'thinking'` when a `here` for the same step arrived in the last 15 seconds; else `'here'` when presence is
  online and `at` this module; else `'away'`. Away is shown as a sleeping otter, never as text about the
  partner.
- "Present in this session" (used by `live` in 4.5 and by the `reveal` notification rule) = a `here` message
  within the last 25 seconds.
- **Synced start:** "Start together" is offered when the partner's last `here` has `view: 'ready'` within 15
  seconds. The tapper sends `{ t: 'go', at: now() + 3500 }` and starts its countdown toward `at`. A phone on
  the ready view that receives `go` does the same; if `at` is already past it starts an ordinary local
  countdown. If the message is lost the other partner just taps "Start"; the result is identical.
- Platform presence carries only "on the Sandbar · Rather Otter" (set by the shell from the route); this
  module never puts a card, step or depth into presence.

---

## 6. Content needed

All content is original, bundled, and written to the overview's standards (6.1) and the content research
note (sections 1.3 to 1.7). Heat is 0 or 1 everywhere in this module; there is no Warm or Hot pack in v1.

### 6.1 Dilemma deck `party-rather.dilemmas`: 300 cards in four tone packs

```ts
interface Dilemma { a: string; b: string; lead?: string }
type DilemmaCard = Card<Dilemma>;            // ids 'rth-0001' … never renumbered or reused

export const dilemmaDeck = defineDeck<Dilemma>({
  id: 'party-rather.dilemmas', title: 'Rather Otter',
  packs: [ /* silly, cozy, thorny, whatif: kind 'core', maxHeat 1, one lazily imported file each */ ],
  custom: { maxLen: 140, rate: 8, fromCustom: bottleToCard },
  spacing: { noRepeatCategory: true },
});
```

| Pack id | Title | Count | Depth | Mood tags | Minutes | What it is |
|---|---|---|---|---|---|---|
| `silly` | Silly | 90 | 1 | silly, playful | 1 | Absurd, low stakes, the options are the joke's setup and the player supplies the punchline |
| `cozy` | Cozy | 75 | 1–2 | cozy | 1 | Comforts, homes, small pleasures, gentle preferences |
| `thorny` | Thorny | 60 | 2–3 | reflective | 3 | Real trade-offs between two good values; no right answer |
| `whatif` | What if | 75 | 1–2 | dreamy, adventurous | 1–3 | Hypotheticals, small magic, strange doors |

Limits and tags per card:

- `a` and `b` at most 56 characters each; `lead` at most 40; `lead + a + b` at most 120. Options are written
  as bare phrases (no "would you rather", no trailing "or", no question mark); the UI supplies "Rather…".
- `category` is one of: `food`, `home`, `time`, `travel`, `play`, `powers`, `people`, `us`, `nature`, `odd`.
  No category above 15% of a pack.
- `setting` defaults to `anywhere`; about 20 cards are `together` or `apart`. `topics` on any card that
  touches a fence topic (mostly Thorny: `money`, `work`, `family`, `conflict`). `needs: ['cohabiting']` on
  cards about "our home"; `needs: ['shared-history']` on cards about a shared past.
- At most 25 cards with heat 1 (flirty), spread over Cozy and What if.
- Up to 60 cards carry one specific `followUps` line (at most 80 characters).

Balance rules (the heart of this deck; every card is checked against all five):

1. **Same polarity.** Two treats or two nuisances, never a treat against a nuisance.
2. **Same size.** Comparable stakes and duration; the shorter option is at least 60% of the longer one's
   length (linted).
3. **No hidden right answer.** Neither option is the kind, healthy, clever or loyal one.
4. **Never the partner against something.** No choosing between the partner and friends, family, work or
   anything else; no ranking or rating the partner; nothing about exes; nothing that tests loyalty.
5. **Arguable both ways.** The writer can give a one-line because for each side. If one because is weak, cut
   the card.

Original examples:

| id | Pack | lead | a | b | Tags |
|---|---|---|---|---|---|
| rth-0001 | silly | | Sneeze glitter for a week | Hiccup tiny bubbles for a month | odd, d1 |
| rth-0002 | silly | | Every door you open plays a fanfare | Every chair you sit on sighs loudly | odd, d1 |
| rth-0003 | silly | For one whole year: | Socks that are always slightly damp | Sleeves that are always slightly too long | odd, d1 |
| rth-0091 | cozy | | A rainy Sunday with nowhere to be | A sunny Tuesday off that nobody else gets | time, d1 |
| rth-0092 | cozy | | A tiny home with one huge window | A big home with one perfect armchair | home, d1 |
| rth-0093 | cozy | | Be read to until you fall asleep | Be the one reading aloud | us, d2, heat 1 |
| rth-0166 | thorny | | Work you love with awkward hours | Easy work with every evening free | time, d2, topics: work |
| rth-0167 | thorny | | Always hear the honest version first | Always hear the kind version first | people, d3 |
| rth-0168 | thorny | | Twice the free time | Twice the spending money | time, d2, topics: money |
| rth-0226 | whatif | | Replay one hour of your life each year | Preview one hour of next year | time, d2 |
| rth-0227 | whatif | A door appears in your hallway. | It opens onto a quiet beach, always at dusk | It opens onto a different city every week | travel, d1 |
| rth-0228 | whatif | | Talk with every animal, but they are all a bit rude | Understand every baby, but they are all a bit dull | powers, d1 |

### 6.2 Split Second pools: 30 pools of 12 items (360 items, 1,980 same-pool pairs)

```ts
interface Pool {
  id: string;            // 'breakfast', 'weather' … stable
  title: string;         // eyebrow during the run, at most 16 characters
  talk: string;          // follow-up for a talk card, at most 80 characters
  items: string[];       // exactly 12, each at most 22 characters; item id = `${id}.${index}`; append only
  topics?: Topic[];      // rare; v1 has it only on 'jobs' (work)
}
```

Rules: every item in a pool answers the same unspoken question and belongs to the same scale (twelve
breakfasts, never eleven breakfasts and a holiday). Any two items in a pool make a fair pair. Items are
concrete and a little specific ("Toast, just toast" beats "Toast"). No alcohol, no brands, no public
holidays, no items that assume diet, income, driving, kids or faith as the only option in a pool. All heat 0.

The 30 pools: breakfast · weather · chores ("Would rather do") · small luxuries · snacks · warm drinks ·
cold treats · dinners in · fruit · ways to get there · getaways · cozy spots · evenings in · days out ·
sounds · smells · comfy things · tiny seasonal moments · times of day · tiny superpowers · animal for a day ·
movie-night moods · music moods · games and pastimes · small gestures · views from a window · small
nuisances ("Put up with") · jobs for a day · dream dwellings · ways to mark a good day.

Four pools written out as the tone-setter:

| Pool | title | talk | items |
|---|---|---|---|
| `breakfast` | Breakfast | What's the best one of those you've ever had? | Pancake stack · Toast, just toast · Leftover pizza · Fruit and yoghurt · Rice porridge · Eggs, any style · Cereal standing up · A warm pastry · Smoothie to go · The full cooked plate · Nothing until noon · Last night's noodles |
| `weather` | Weather | Where were you the last time that weather was perfect? | Thunder at night · First real snow · Warm rain · Crisp and bright · Thick fog · A wild windy day · Heatwave in the shade · Drizzle and grey · Golden hour · Hail on the roof · Still and frosty · A sun shower |
| `chores` | Would rather do | Which one would you trade away forever? | Washing up · Folding laundry · Vacuuming · Taking the bins out · Cleaning the bathroom · Cooking dinner · Making the bed · Watering plants · Food shopping · Wiping every surface · Sorting the post · Descaling the kettle |
| `powers` | Tiny superpower | What would you do with it first? | Socks never go missing · Fruit is always ripe · Skip any queue · Instantly dry hair · Phone never dies · Always the right temp · Remember every name · Asleep in one minute · Never spill anything · Find it first look · Know the bus is coming · Always a free seat |

### 6.3 Small banks

- `FOLLOW_UPS`: 12 generic lines, each at most 80 characters, each starting a conversation rather than
  judging one. Examples: "Ask them: what tipped it?" · "Ask them: instant, or did you wobble?" · "Ask them:
  what would make you switch?" · "Trade places: argue for the other one for thirty seconds." · "Ask them:
  who do we know who'd pick the opposite?" · "Ask them: would you have said the same five years ago?"
- Barnacle's lines come from play-kit (`barnacle.line`); this module adds none.
- "How it works" sheet: five lines, written by the builder in the overview's voice.

### 6.4 Bottles (custom dilemmas)

Written in `/bottles` with deck-kit's `<BottleEditor slot={bottleSlot('party-rather.dilemmas')!} editId? />`: the
slot has no main text and two fields, `a` and `b` (60 characters each). The kit stores `extra: { a, b }` and the
line "a / b" as `text`; the Sandbar stash uses the same slot, so every bottle has one shape.
`bottleToCard(c)` (pure, tested), first match wins: (1) `extra.a` and `extra.b` both exist → use them;
(2) only `extra.b` exists → `a = text`, `b = extra.b`;
(3) split `text` on the first of ` / `, ` | ` or the word ` or ` (case-insensitive); (4) it cannot be split →
`a = text`, `b = "Something else entirely"`. The kit sets the id and all tags itself (depth 2, heat 0).

### 6.5 Content tests (`content/content.test.ts`)

- `lintDeck(cards, { textOf: c => [c.lead, c.a, c.b].filter(Boolean).join(' ') })` returns no issues for each
  pack.
- Module lint: exact counts (90, 75, 60, 75; 30 pools of 12); id format and uniqueness; length limits; the
  60% length-ratio rule; `a !== b`; no option begins with "or " or ends with "?"; depth within the pack's
  range; category share at most 15%; pool titles at most 16 characters; items at most 22 characters and
  unique across all pools; no banned words from overview section 8 anywhere; no word from a short alcohol
  list in any pool.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Rewards (only through `finishPlay`)

| Session | Tier | Notes |
|---|---|---|
| Dilemmas, 5 or more steps answered by both | `standard` | |
| Dilemmas, 1–4 answered (includes "Just one") | `quick` | |
| Split Second, 10 or more pairs picked by both | `quick` | |
| Anything else | `none` | |

Outcome is always `{ kind: 'shared' }`. The session is **Pair Pearl eligible** whenever `participants` holds
both members; play-kit decides and caps it. Deck completion XP belongs to the kits. Never rewarded: twins,
insight, notes written, speed, skipping or not skipping. The deck kit pays the 10 Bond XP and posts the feed line
for a finished tide by itself: show `DeckCompleteCeremony` and do **not** call play-kit's `rewardDeckComplete`.

### 7.2 Notifications

The two kinds in section 4.12, both through `notifyPartner`. No reminders, nothing about inactivity.

### 7.3 Activity feed (`feed` in `finishPlay`; `undefined` unless one of these)

| Moment | Text (a predicate, no answer text) |
|---|---|
| Dilemmas with 7 or more answered and all twins | "matched on all 7 in Rather Otter. A full Twin Tide" |
| Split Second `same` ≥ 15 and above the cached `bestSync` (also passed as `bests: { bestSync: same }`) | "set a new best in Split Second: in sync on 17 of 20" |

Link: `link('party-rather', '/s/<id>')`. Both phones pass the same text; play-kit posts once. The line for the very first play ("tried Rather Otter for
the first time") is posted by `finishPlay` itself, so this module never writes one.

### 7.4 Stats

Shared totals only, read from `party-rather.tallies` and shown on the lobby strip and `/history`:

- "{cards} dilemmas · {twins} Twin Tides · {called} called · {discoveries} discoveries"
- "{storms} storms · in sync on {stormSynced} of {stormPairs} swipes · best {bestSync} of 20"

Always "x of y", never a percentage, never a per-partner split, no head-to-head record. `finishPlay` also
receives `stats: { plays: 1 }` for the platform's per-feature play count; domain totals
(`party.sessions`, `party.discoveries`) are play-kit's to bump.

---

## 8. Juice and delight

- **Seal:** the pick shrinks into a bubble that floats up to the shell header; `partySfx.seal()`,
  `haptics.light()`.
- **Reveal:** both bubbles wobble, then pop together (`RevealStage`). Twin Tide: the two picks slide into one
  card and a wave ripple crosses the stage; `partySfx.twin()`, `haptics.success()`; partner otter `delighted`.
  New discovery: a small shell opens with a sparkle; `partySfx.discovery()`; otter `curious`. Called it:
  otter `smug`, `partySfx.pop()`.
- **Full Twin Tide** (every answered step a twin, at least 3): `celebrate('hearts')` once on the summary.
- **Summary:** the match line counts up one twin at a time; rewards use `floatText`.
- **Split Second:** cards flick off with up to 8 degrees of tilt; `sfx.play('whoosh')` with pitch rising a
  little across the 20 pairs; `sfx.play('tick')` in the last second of a window; a timed-out card sinks with
  a quiet `sfx.play('splash')`; `haptics.light()` per pick. The 3-2-1 uses the display font at full width.
  On the result the meter fills pair by pair with a `partySfx.pop()` per match (at most 20 pops in 1.5 s).
- **Otters:** the partner's otter sits in the shell header: `sleepy` when away, `curious` while thinking,
  holding a bubble once sealed. Barnacle speaks only through `HostLine` on the lobby, the waiting view
  (`'waiting'`) and after a skip (`'skip'`).
- **Bottle:** after its reveal, a signed bottle card rocks once and shows "A bottle from {name}".
- Reduced motion: every item above becomes a cross-fade; sounds and haptics follow device preferences.

---

## 9. Accessibility and settings

- Every choice is a real `<button>` with the full option text as its name; `ChoiceRow` and `PredictRow` expose
  the selected state; focus order is prompt, options, prediction, because, seal, skip.
- The reveal is announced as text (3.5). Verdicts use an icon plus words; no information is colour-only.
- Text scales to 200%: options stack and wrap; the Split Second tiles switch from side by side to stacked
  (first item on top = "left", with swipe replaced by tap) when either label would overflow three lines.
- **Split Second pace** (lobby menu, per member, `party-rather.splitPace`): Brisk (3 seconds), Easy (5
  seconds), Untimed. Each partner plays at their own pace; the meter only compares picks. With untimed pace a
  "Skip" button appears under the tiles.
- Swipe is never required: tapping a tile does the same thing.
- Reduced motion: no card flight, no ripple, no countdown zoom; the ring becomes a shrinking bar.
- The because field is optional everywhere; nothing in the module requires typing.
- Comfort (fences, switches) and packs are reachable from the lobby menu via the deck-kit panels. This module
  adds no settings of its own beyond the pace.
- Copy: second person, gender-neutral, none of the banned words in overview section 8.

---

## 10. Acceptance checklist

1. The lobby opens with cached data instantly; "Just one" puts a dilemma on screen in one tap and a sealed
   answer takes three more taps (pick, guess, seal).
2. "Deal 7" creates one session whose seven steps are identical, in identical order, on both phones.
3. A card cannot be sealed without a pick and a guess; the because field accepts at most 80 characters and may
   be empty; "Skip" seals a skip with no guess.
4. Async session: partner A seals all seven and sees the waiting view; A's phone shows nothing of B's
   answers, and B's phone shows nothing of A's, until both have sealed all seven.
5. Live session: with both partners in the session, each card's reveal appears on both phones as soon as both
   have sealed that card; "Keep going" lets one partner answer ahead, and queued reveals then play in order.
6. The reveal shows both picks, both guesses and both notes; matching picks show the Twin Tide flourish; a
   missed guess is labelled "new discovery"; the word "wrong" appears nowhere.
7. The summary shows the match line ("You matched on 5 of 7."), one insight line per partner without ranking,
   the discovery count, the sharpest split as a follow-up with "tell me later", and an optional stamp for one
   of the partner's because notes. Tell-me-later adds one story-queue item; the stamp can be given once.
8. Steps skipped by either partner appear in neither reveal nor totals; a session with every step skipped
   grants nothing and counts nowhere.
9. Split Second: 20 pairs, each from one pool, no item twice, no two consecutive pairs from one pool; both
   phones show the same 20; each pair accepts a swipe or a tap; an unanswered pair after 3 seconds is a skip;
   the run lasts about 65 seconds.
10. Split Second result: a meter out of 20 and up to three talk cards from different pools; no answer times
    are visible anywhere.
11. A bottle written by A never shows its text or author on B's phone before it is dealt and revealed; over
    many deals bottles appear at about 1 card in 8; after its reveal the card is signed.
12. Banking: with three fully sealed sessions floating, the "new" buttons are replaced by away actions;
    taking one back, or the partner finishing one, frees a slot.
13. **Two-phone scenario.** (a) B is offline. A deals 7, seals all, then banks a Split Second run; A sees
    "2 sealed and floating". (b) B comes online and finds one inbox item and two entries in the waiting
    stack. (c) B answers the seven cards and, on sealing the seventh, sees the reveal immediately although A
    is now offline; B then plays the storm and sees the meter. (d) A opens later and sees the same reveals,
    the same match line and the same meter value. (e) Each partner is rewarded once per session; reopening,
    reloading or revisiting a summary grants nothing more. (f) The shared totals increase by exactly one
    session and one storm, not two.
14. A topic fenced by either partner is never dealt; a fence added by B after A dealt hides that card on B's
    phone, and A sees only an ordinary skipped step.
15. Launched from Moonpath (mode `dilemmas` with 3 rounds, and mode `split-second`), both phones land in the same
    session without a lobby, play live, and the summary's main button returns to Moonpath with a handoff
    result written.
16. Not paired yet: bottles, banking and a Split Second run all work; live and one-phone choices are gated.
17. Offline: dealing from the cached deck, sealing and the run all work; pending writes sync later; the
    totals batch is retried on a later lobby visit.
18. `node scripts/check.mjs party-rather` is clean: unit tests cover pair generation, both scorers, `nextView`
    (per-step and per-session), `arrangeArc`, `bucketOf`, `runReduce`, `bottleToCard` and the content lint.
19. `node scripts/play.mjs party-rather` passes the scenario in section 11; screenshots at 390 px show no
    clipped option text, in both themes, and no horizontal scroll at 360 px.
20. No copy contains a percentage, a winner, or any banned word from overview section 8.

---

## 11. Build notes

**Size:** M, about 1,300 lines of code excluding content (about 300 dilemmas and 360 pool items, roughly
45 KB of data, lazily imported per pack; pools are one eager file of about 9 KB).

### 11.1 File breakdown

```
src/features/party-rather/
  feature.ts                 id 'party-rather', title 'Rather Otter', tagline 'Pick one. Guess theirs.', icon '🫧'
  App.tsx                    PartyProviders, launch handling, routes
  config.ts                  constants (section 4), ONE_PHONE
  deck.ts                    defineDeck, packs, bottleToCard
  content/dilemmas.silly.ts  dilemmas.cozy.ts  dilemmas.thorny.ts  dilemmas.whatif.ts
  content/pools.ts           content/followups.ts           content/content.test.ts
  logic/types.ts             shapes from section 5
  logic/arc.ts               arrangeArc                      (+ arc.test.ts)
  logic/pairs.ts             generatePairs, pairKey          (+ pairs.test.ts)
  logic/score.ts             scoreDilemmas, scoreSplit, verdictFor, tierFor   (+ score.test.ts)
  logic/flow.ts              nextView, bucketOf              (+ flow.test.ts)
  logic/run.ts               runReduce                       (+ run.test.ts)
  logic/bottle.ts            bottleToCard helpers            (+ bottle.test.ts)
  hooks/useRatherSessions.ts buckets over useModuleSessions and views
  hooks/useViews.ts          my ViewDoc: stamp, later, finishedAt
  hooks/useFinish.ts         finish sequence and guarded tallies batch
  hooks/useLiveLink.ts       channel 'here' heartbeat, partnerState, synced start
  screens/Lobby.tsx  NewSheet.tsx  SessionScreen.tsx  DilemmaAnswer.tsx  DilemmaReveal.tsx
  screens/DilemmaSummary.tsx  SplitReady.tsx  SplitRun.tsx  SplitResult.tsx  Bottles.tsx  History.tsx
  e2e.play.mjs   README.md
```

### 11.2 Pure logic that needs unit tests

- `generatePairs`: 20 pairs; same pool per pair; no item twice; no consecutive pool repeat; deterministic for
  a seed; different seeds differ; exactly 10 eligible pools gives 2 pairs each; `excludePools` respected;
  `recentKeys` avoided when an alternative exists; left and right both occur.
- `scoreDilemmas`: twins, insight per seat, discoveries, skipped steps excluded and their guesses void,
  sharpest-split ranking and tie-break, all-twin and all-skipped sessions; totals agree with play-kit's
  `tally` on the same input.
- `scoreSplit`: `same`, `skipped`, surprise ordering, one talk card per pool, fewer than three splits, zero
  splits (hesitation card), untimed partner (`f = 0.5`).
- `nextView`: every branch of 4.5, including the two consequences named there, and Split Second as a
  one-step per-session session.
- `arrangeArc`: n = 1, 2, 3, 7; deepest in the middle; a bottle never first or last when n ≥ 3; stable.
- `bucketOf` (including: finished by the partner's phone while I have reveals left → `toReveal`), `runReduce` (tap guard, timeout, pause and resume, untimed), `bottleToCard`, `tierFor`.
- Content lint (6.5).

### 11.3 `e2e.play.mjs` scenario

1. A taps "Just one", picks, guesses, seals; B's lobby shows one waiting row.
2. B opens it, answers, and sees the reveal at once; A's lobby shows "A reveal is ready to pop"; both reach a
   summary with the same match line. Screenshot both.
3. A writes a bottle; B's bottles row shows "Some from …" and no text.
4. A starts a storm and taps through 20 pairs (the script sets untimed pace first to stay deterministic);
   B plays the same session; both result views show the same "In sync on N of 20". Screenshot both.
5. Reload both phones on `/s/<id>`: same views; wallet unchanged.

### 11.4 Kit facts (checked against the shipped kits)

| Fact | What it means here |
|---|---|
| `useModuleSessions` returns `forMe`, `mineWaiting`, `toReveal`, `resumable`, `recent`, `banked`, `canBank` | Section 4.7 |
| Watched steps are in `session.watched[me]`; `markWatched()` writes them | No copy in `views` |
| `finishPlay` applies `stats` per (session, member) or per session: unknown | Irrelevant: displayed totals come only from the guarded `tallies` batch |
| `ensureHandoffSession` deals once for both phones; a `PartyLaunch` always has a `playlistId` | Section 4.11: quick start is a `PartyEntry` without `launch` |
| `deck.deal` honours `filter.packs` and returns fewer cards when the filter is tight | Section 3.2's fallback copy already handles zero and short deals |
| `Sealed` entries stay readable after reveal for as long as the session exists | Summaries carry `rows`, so history never needs entries |
| `BottleEditor` supports the slot's two fields | Section 6.4 |

Both kits already ship this module's rows (`BOTTLE_SLOTS`, `PARTY_CATALOG`); the shipped rows win over any copy
in a spec. For reference:

- `PARTY_CATALOG` entry: `{ id: 'party-rather', title: 'Rather Otter', pitch: 'Pick one, guess theirs, say
  why. Or swipe through 20 in a minute.', glyph: '🫧', family: 'talk', minutes: [1, 10],
  paces: ['async', 'live', 'one-phone'], best: 'both', quick: { label: 'Just one', mode: 'dilemmas',
  rounds: 1 }, embed: { modes: ['dilemmas', 'split-second'], defaultRounds: 3 }, solo: false, priority: 1 }`.

### 11.5 Risks

- **Reveal reliability** is the feature. Never compute a reveal from local guesses: render only what
  `session.revealedSteps` and the sealed hooks report, and let `waiting` re-derive on every change.
- **Timer fairness** in Split Second: drive the window from `performance.now()` deltas in one
  `requestAnimationFrame` loop feeding `runReduce`; never from React state timers.
- **Balance of dilemmas** is a writing risk, not a code risk: budget real time for section 6.1's five rules,
  and cut rather than pad.
- **Double counting** of shared totals is prevented only by the guarded batch; do not add a second path.

### 11.6 v1 versus later

**v1 (must):** both modes; bottles (write, deal, sign after reveal); per-session and per-step reveal; summary
with match line, insight lines, sharpest split, tell-me-later and stamp; banking with the limit of three;
withdraw; late fence guard; launch from Moonpath in both modes; quick start; shared totals; history; Split
Second pace setting; all unit tests in 11.2; the two-phone e2e.

**v1 (first to cut if time runs short):** synced "Start together".

**Later:** one-phone pace (when play-kit's flag goes on); "minds changed" re-ask of old dilemmas after six months (`source: 'reask'`); a Hot Takes
agree-to-disagree slider deck; more pools (to 45) and dilemmas (to 500); an "Ours" tone chip that plays only
cards both hearted; pinning a split as a keepsake card; removing a finished session from history; seasonal
pool packs; a home-screen widget showing what is waiting.

---

## Changes (critic pass, after the kits shipped)

1. Lobby buckets (4.7): a session the *partner's* phone finished stays in `toReveal` until I have seen it.
2. `custom.rate` is `8` ("1 in 8"), not `1 / 8`; bottles use `BottleEditor` with the shipped two-field slot (6.4).
3. `autoNotify: false` on every session, because 4.12 sends its own notices.
4. Entry through `/go/:blob` and `usePartyEntry()`; Moonpath uses `ensureHandoffSession` (4.11).
5. `watched` comes from play-kit; my sealed steps come from `useSealedAll().mine` (4.5, 5.2).
6. `canBank` replaces counting; counters are `plays` and `bestSync`; the first-play feed line is the kit's.
7. One phone is out of v1. Deck completion is paid by the deck kit: never call `rewardDeckComplete`.
8. `giveStamp` gets `roundKey: session.id`.
