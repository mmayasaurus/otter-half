# Otter Confessions — `party-confessions`

Kind: feature · Size: M · Priority: 2 · Depends on: `party-deck-kit`, `party-play-kit`, `party-stage-kit`
Route: `/f/party-confessions` · Folder: `src/features/party-confessions/` · Domain overview: `docs/specs/party/_overview.md`

Two tap-only decks on one sealed-pair engine (two-player model S, optional H). The screen flow is the one
`party-rather` established: lobby → answer → sealed → reveal → summary. No feature imports another feature, so
the small pieces of shared flow logic (`nextView`, `bucketOf`, `arrange`) are restated here and live in this
module's own `logic/` folder. Where this file and a kit's own spec disagree on a call name, the kit wins; the
rules, shapes and numbers here still hold. Section 11.4 lists every kit assumption with its fallback.

---

## 1. Summary and fantasy

Two otters, one driftwood confession booth, no typing. **Otter Confessions** holds two decks:

- **Which Otter?** A prompt asks "Which of us would… adopt a third pet without asking?" Each partner secretly
  taps **me, you, both or neither**. When both name the same otter, that otter earns a silly **title**
  ("Most likely to adopt a third pet without asking") that is kept on the Sandbar shelf for good. When the two
  disagree, a calm 30-second **make your case** card appears. Nobody wins; the shelf of titles just grows.
- **Never Have I Otter.** A statement appears ("…waved back at someone who was waving at the person behind
  me"). Each partner marks **have** or **haven't** and guesses the other's answer. After the reveal, every
  "have" comes with one story nudge, and the listener can tap **tell me later** to pin the story to the shared
  queue. A guess that misses is a **new discovery**, saved exactly like a hit.

It is fun for two because both decks are about how you see each other: the taps take seconds, and the payoff
is a plaque with your name on it or a story you have somehow never heard.

There is no drinking framing anywhere in this module: no sips, no forfeits, no penalties, no points.

---

## 2. Modes and two-player model

| Mode (`session.mode`) | Model | Length | Pace | Reveal |
|---|---|---|---|---|
| `which` (Which Otter?) | S sealed pair (+ H one phone) | 10 prompts; quick start 3; launch 1–10 | `async`, `live`, `one-phone` | `per-session` when async, `per-step` when live or one-phone |
| `never` (Never Have I Otter) | S sealed pair (+ H one phone) | 8 statements; quick start 3; launch 1–8 | `async`, `live`, `one-phone` | same rule |

Rules shared by both modes:

- **Order-free.** Either partner may answer first. The creator deals once; the dealt cards are snapshotted
  into the session document, so both phones show the same cards in the same order.
- **Pace is fixed at creation.** A `live` session whose partner wanders off keeps working as an async session
  with per-step reveals.
- **Live is offered, never required.** "Right now" appears only while the partner's presence is online and
  `at` this module or the Sandbar. Async is the default.
- **Banking.** Each partner may have at most `MAX_BANKED` (3) sessions of this module, both modes counted
  together, that they have fully sealed and the partner has not.
- **Zero typing.** Every answer is a tap. The only text field in the module is the optional bottle writer.

**When the partner is away** (offline, busy, or not paired yet) the lobby always offers:

1. **Bank** up to three sessions (any mix of the two decks, full length or quick three).
2. **Write bottles** for either deck; they drift into future sessions at about 1 card in 8.
3. **Look back**: past sessions, the titles earned so far, the stories still on the list.
4. Heart or retire cards, tune packs and comfort (deck-kit panels).

No screen says the partner "has not answered". Waiting copy talks about what is ready for *you*
("Sealed and floating. It pops when you're both in.").

**Not paired yet** (`usePartner() === null`): banking, bottles and browsing all work. In Which Otter? the
"you" tile reads "My partner" and is stored as a placeholder that is resolved at scoring (section 4.3). The
"Right now" and "One phone" choices are wrapped in `PartnerGate`.

**What each partner sees, async Which Otter? (the main path):**

| Moment | Partner A (creator) | Partner B |
|---|---|---|
| A taps "Deal 10" → "Whenever" | Prompt 1 of 10; taps one of four tiles; it seals itself after 0.7 s; next prompt | nothing yet |
| A seals prompt 10 | Waiting view: "Sealed and floating", away actions; one `waiting` notification is sent | Inbox item; lobby shows "10 bubbles waiting for you" |
| B opens the stack (A may be offline) | unchanged | The same 10 prompts in the same order; taps through them |
| B seals prompt 10 | Lobby shows "A reveal is ready to pop"; one `reveal` notification | Reveal starts at once, prompt by prompt: title cards for agreements, make-your-case cards for splits; then the summary |
| A opens later | The same reveals in the same order, the same titles, the same summary | — |

**Live (both in the session):** each prompt reveals on both phones as soon as both have sealed it. A partner
who is ahead sees a small waiting view with "Keep going".

**One phone (flagged):** A answers the whole stack, the phone is passed once, B answers the whole stack, then
both watch the reveals together (section 4.9).

---

## 3. Screens and flows

All screens use `Screen` from the UI kit and are wrapped once in play-kit's `PartyProviders` in `App.tsx`.
Session screens render inside stage-kit's `SessionShell`. Every route is restorable from its URL.

| Route (inside the feature) | Screen |
|---|---|
| `/` | Lobby |
| `/new?deck=which` or `/new?deck=never` | New session sheet (over the lobby) |
| `/s/:id` | Session player: one route; the view (answer, waiting, reveal, summary) is derived from documents |
| `/bottles?deck=which` or `?deck=never` | Bottle writer and my bottles |
| `/history` | Past sessions and shared totals |
| `/t/:titleId` | Title plaque (the target of a title keepsake's link) |
| `/go/:blob` | Quick starts and Moonpath launches (section 4.11); renders only a skeleton |

### 3.1 Lobby (`/`)

Purpose: the sixty-second door. Top to bottom:

1. **Host line** — `HostLine` with `barnacle.line('welcome', day.today())`.
2. **Waiting stack** (only when non-empty) — one `SealedBubble` row per session, oldest first, in bucket order
   (section 4.7): `toReveal` ("A reveal is ready to pop", state `both`), `forMe` ("10 bubbles waiting for
   you", state `theirs`, `count` = unsealed steps), `resume` ("Carry on, 4 of 10", state `empty`). Each row
   carries the deck name as a sub-label ("Which Otter?" / "Never Have I Otter"). Tap opens `/s/:id`.
3. **Which Otter? card** — pitch "Which of you would? Tap. Find out if you agree." Buttons: primary
   **"Deal 10"** (opens `/new?deck=which`), secondary **"Quick three"** (creates a 3-prompt async session and
   goes straight to the first prompt). If a `resume` session of this deck exists both buttons are replaced
   by "Carry on (k of n)".
4. **Never Have I Otter card** — pitch "Have you? Have they? Guess, pop, tell the story." Buttons: primary
   **"Deal 8"**, secondary **"Quick three"**. Same resume rule.
5. **Floating row** (when `floating` is non-empty) — "2 stacks sealed and floating". Tap opens a `Sheet`
   listing them; each row offers "Take it back" while the partner has sealed nothing (section 4.8).
6. **Bottles row** — "Write one for {partner}" opens a two-item `Menu` ("A Which Otter? prompt", "A Never
   Have I Otter statement") → `/bottles?deck=…`. Sub-line: "{n} of yours adrift" (both decks summed) and,
   when either deck's `partnerWaiting > 0`, "Some from {partner} are out there too" (never a number, never
   text).
7. **Between you** — the shared totals strip (section 7.4): "{titles} titles · {stories} stories queued ·
   {discoveries} discoveries". Two links: "The title shelf" (`nav.open('party-sandbar', '/shelf/titles')`;
   if that module is not installed, `/history` scrolled to its Titles section) and "Past tides" → `/history`.
8. **Deck lines** — `DeckProgress` (compact) for each deck.

Header `actions` menu: "Packs" (a `Sheet` with one `PackShelf` per deck), "Comfort" (`ComfortPanel` in a
`Sheet`), "Settings" (section 9), "How it works" (a `Sheet` with five plain lines per deck, section 6.5).

States:

- **Empty (first visit):** no waiting stack; the totals strip is replaced by "No titles yet. Deal one?"
- **At the banking limit** (`floating.length >= MAX_BANKED`): all four "new" buttons are replaced by one
  `WaitingPanel`: headline "Three are already floating." with actions "Write a bottle", "Look back at past
  tides", "Take one back". Sessions in `forMe`, `toReveal` and `resume` stay openable.
- **Loading:** cached data renders at once; while a deck's `useDeck` is `loading` that deck's buttons show
  `loading`. No spinner for sync.
- **Deck error** (`status: 'error'`): that deck's card shows "The deck got tangled. Try again." with a retry
  button; the other deck is unaffected.
- **Offline:** everything works from the cache; a small "Saved on this phone, will sync" note appears only
  when `useConnection().pendingWrites > 0`.
- **Deck cycle finished:** when a deck handle's `justCompletedCycle` is true, show `DeckCompleteCeremony` once.

### 3.2 New session sheet (`/new?deck=…`)

A bottom `Sheet` titled with the deck name; two controls and one button:

- **How many** — `SegmentedControl`: "Three" (3) · "Ten" (10, default) for Which Otter?; "Three" · "Eight"
  (8, default) for Never Have I Otter.
- **How** — `SegmentedControl`: "Whenever" (`async`, default) · "Right now" (`live`, only while the partner
  is present, section 2) · "One phone" (`one-phone`, only when `ONE_PHONE` is on, section 4.9).
- **Deal** — runs section 4.1, then `nav.go('/s/<id>', { replace: true })`.

States: a deal that returns no cards shows "This deck is resting tonight. Try the other one." (possible only
when fences, Tonight and retired cards empty the pool). A deal that returns fewer cards than asked creates
the session with what came back, without comment. An unknown or missing `deck` query redirects to `/`.

### 3.3 Answer view (`/s/:id`, view `answer`)

`SessionShell` with `title` = "Which Otter?" or "Never Have I Otter", `step` (0-based) and `steps` (counting only
steps visible to me, section 4.6), `partnerState` (section 5.4), `onExit` → lobby (everything sealed so far is kept).

**Which Otter? body:**

1. `PromptCard` with `eyebrow="Which of us would…"` and `text` = `step.text + '?'`, `size="lg"`. Before the
   reveal every card looks the same: no pack name, no author.
2. `ChoiceRow` with `layout="four"` (or `"stack"` when the partner's name is longer than 14 characters) and
   options, in this order: `me` "Me" · `you` "{partner.name}" (or "My partner" when not paired) · `both`
   "Both of us" · `neither` "Neither of us".
3. Footer: a ghost button "Skip".

**Never Have I Otter body:**

1. `PromptCard` with `eyebrow="Never have I otter…"` and `text` = `'…' + step.text`.
2. `ChoiceRow` with `layout="two"`: `have` "I have" · `havent` "I haven't".
3. After a pick: `PredictRow` slides in with `label="And {partner.name}?"` (or "And your partner?") and
   options `have` "Has" · `havent` "Hasn't".
4. Footer: a ghost button "Skip".

Interactions (both decks):

- **Auto-seal.** The answer is *ready* when a tile is picked (Which Otter?) or when both my answer and my
  guess are picked (Never). Becoming ready starts a 700 ms (`AUTO_SEAL_MS`) hold shown as a thin bar filling
  under the prompt card with the word "Sealing…". Any tap on a tile or pill during the hold changes the pick
  and restarts the hold. When the hold ends: `seal(...)`, `partySfx.seal()`, and the view is re-derived
  (section 4.5), which normally means the next card.
- **Confirm instead.** With the member setting `confirmSeal` on (section 9) there is no hold; the footer
  shows `SealButton` (`ready` as defined above) and nothing is sealed until it is pressed.
- **Skip** → `seal(null)`; toast "Skip. Plenty more in the sea."; no guess is stored.
- **Back one card** — a chevron in the shell appears from the second card. An earlier card that I sealed
  shows my pick selected and disabled, with a text button "Change my answer" (calls `unseal()`, then the
  tiles are live again) while the partner has not sealed that step; after that the caption reads "Sealed for
  good."
- **Menu** — `CardMenu` for pack cards (heart, save for later, not for us, flag); not shown for bottles.
  "Not for us" on the current card also seals it as a skip. The menu also holds **"Wrap it up here"**
  (section 4.8).
- While I am on an answer view, incoming changes never yank me to a reveal. A pill "A bubble is ready to pop"
  appears above the footer instead; the view is re-derived only at the moments listed in section 4.5.

States: session `loading` → `Skeleton` card; `missing` or archived → `EmptyState` "This one drifted off."
with a button to the lobby.

### 3.4 Waiting view (`/s/:id`, view `waiting`)

`SealedBubble state="mine"` with my sealed count, then `WaitingPanel`:

- Async, all sealed: headline "Sealed and floating." Actions: "Write a bottle" → `/bottles?deck=<this deck>`;
  "Deal the other deck" (opens `/new` for the other deck; hidden at the banking limit); "Look at the title
  shelf"; "Back to the Sandbar" (`nav.open('party-sandbar')`, falling back to `nav.back()`).
- Live, waiting on one step: headline "Sealed. Popping when you're both in." Actions: **"Keep going"**
  (answer the next card now; hidden on the last card) and "Write a bottle".
- Sealed while offline as the second partner: headline "Sealed. It pops as soon as this phone is back
  online."

The view re-derives on any session change, so it turns into the reveal by itself.

### 3.5 Reveal view (`/s/:id`, view `reveal`)

One step at a time, in step order, skipping steps where either partner skipped. Each step mounts a fresh
`RevealStage` (`key` = step index) with `delayMs = popDelay(revealAt, now())` for the first reveal of a
visit and 500 ms for the following ones. `PromptCard` above it now shows the pack title as eyebrow or, for a
bottle, `from={author}`.

**Which Otter? reveal.** `left` = my pick, `right` = my partner's pick. A pick is drawn as the named
otter(s) with the name underneath: one `PartnerOtter` and "{name}", two otters and "Both", or an empty shell
glyph and "Neither". Names, not "me" and "you", so the two phones show the same words.
`answers` = `{ me: nameOf(myPick), partner: nameOf(theirPick) }`. Verdict and caption from section 4.3.
Under the stage, exactly one of:

- **Title card** (outcome `one` or `both`): a driftwood plaque (local component `TitleCard`): ribbon glyph,
  the holder's otter (both otters for a shared title), "{holder name}" or "{A} & {B}", the title text in the
  display font, and a footnote: "New for the shelf." or, when this holder already held this title from an
  earlier session, "Still holding it."
- **Make-your-case card** (any disagreement; local component `CaseCard`, section 4.4).
- Nothing (outcome `neither`).

**Never Have I Otter reveal.** Each column: `PartnerOtter`, the word "Has" with a filled-shell icon or
"Hasn't" with an open-shell icon, and a guess chip "Guessed {other}: has" with either "called it" and a tick
icon or "new discovery" and a compass-star icon (icon plus words, never colour alone).
`answers` = `{ me: 'has' | 'hasn\'t', partner: … }`. Verdict and caption from section 4.3. Under the stage,
`FollowUp` when at least one partner has (section 4.4); nothing when neither has.

Both decks: footer button "Next" (last step: "See the summary"); a text link "Skip to the summary" marks the
rest watched. Each shown step calls `markWatched()` and is added to my `views` document (section 5.2).

### 3.6 Summary view (`/s/:id`, view `summary`)

`SummaryCard` with `people={[me, partner]}`.

**Which Otter?**

- `title` — `matchLine(agreed, answered)` ("You matched on 6 of 10."). Special cases in section 4.3.
- `lines` — "{t} new titles for the shelf." (omitted when 0; "1 new title for the shelf.") · "{h} titles
  held again." (omitted when 0) · "{c} still up for debate." (omitted when 0) · "{s} on the story list."
  (omitted when 0; live value from both `views` documents).
- `splits` — every contested step as `{ label: step.text, a: nameOf(myPick), b: nameOf(theirPick) }`.
- `children` — (1) the titles from this session as `TitleCard` rows, each tappable → `/t/:titleId`;
  (2) the **liveliest split** (section 4.3) as a `FollowUp` with text "Still up for debate: {text}?" and
  `onTellMeLater` / `onTalking`; (3) "Stamp one?" when the partner holds or shares at least one title from
  this session: those titles as a tappable list and a `StampTray` for the chosen one.

**Never Have I Otter**

- `title` — `matchLine(same, answered)`.
- `lines` — "You called {n} of {partner}'s." · "{Partner} called {m} of yours." · "{d} new discoveries
  between you." · "{s} stories on the list." (omitted when 0). No ordering, no highlight on the larger
  number.
- `splits` — every step with different answers as `{ label: step.text, a: 'Has' | 'Hasn\'t', b: … }`.
- `children` — (1) **Stories to hear**: one row per step where the partner has (or both have) and no story
  is pinned yet, each with a "Tell me later" button; pinned rows read "On the list"; (2) "Stamp one?" when
  the partner has at least one "have": those statements, quoted, as a tappable list and a `StampTray`.

Both: `rewards` from the `FinishResult`; `primary` "Deal another" (or "Back to Moonpath" when launched, or
"Done" at the banking limit); `secondary` "See every card" (expands a read-only list of all steps with both
answers, guesses and outcomes).

On first arrival the summary runs the finish sequence (section 4.10). Reopening a finished session from the
lobby or `/history` shows the same view read-only, built from `session.summary.rows`; stamp and
tell-me-later stay available if unused.

### 3.7 Bottles (`/bottles?deck=…`)

- A `SegmentedControl` at the top switches deck ("Which Otter?" · "Never Have I Otter").
- A form: the stem as a fixed prefix label ("Which of us would…" / "Never have I otter…"), one `TextField`
  (1–100 characters after trimming, placeholder "…forget where the car is parked" / "…sung to a houseplant"),
  a live preview `PromptCard`, and "Seal it in a bottle" → `useCustomCards(deckId).add(clean(text),
  { sealed: true })` where `clean` is `cleanBottleText` (section 6.4). Toast "Corked. It'll drift in one day."
- **My bottles**: `mine` for the selected deck, newest first; each row shows the text, "adrift" or "washed
  up {day}" (`dealtAt`), and for adrift bottles "Edit" (`update`) and "Uncork" (`remove`, after
  `confirmDialog`).
- A line "Some from {partner} are out there too" when `partnerWaiting > 0`. Never their text, never a count.
- Empty: "No bottles yet. Write the one you already know the answer to."

### 3.8 History (`/history`) and title plaque (`/t/:titleId`)

**History.** The totals block (section 7.4); a **Titles** section listing `party-confessions.titles` grouped
"{my name}", "{partner name}", "Shared", newest first, each row → `/t/:titleId` (a count chip "×2" when
earned in more than one session); then finished sessions newest first (deck name, day, match line), each row
→ `/s/:id`. Lists longer than 60 rows show the newest 60 and a "Show older" button. Empty: "Nothing here
yet. The first title is one tap away."

**Title plaque.** A large `TitleCard`, the prompt it came from ("Which of us would… {text}?"), "Agreed on
{day}" for each session in the title's `sessions` map (newest first, at most five, each → `/s/:id`), a heart
marker if the Sandbar keepsake is hearted (read-only; hearting lives on the Sandbar shelf), and buttons
"See the whole shelf" (Sandbar titles tab, when installed) and "Deal Which Otter?". Unknown id: `EmptyState`
"That title has drifted off." with a button to the lobby.

---

## 4. Rules and mechanics

### 4.1 Dealing and creating a session

Constants (`config.ts`): `WHICH_CARDS = 10`, `NEVER_CARDS = 8`, `QUICK_CARDS = 3`, launch rounds clamped to
1–10 (default 5) for `which` and 1–8 (default 4) for `never`, `STANDARD_MIN = 6`, `AUTO_SEAL_MS = 700`,
`CASE_MS = 30000`, `BOTTLE_MAX = 100`, `PARTNER_PLACEHOLDER = '@partner'`.

Creating (`createConfession({ deck, count, pace, launch? })`):

1. Refuse when `pace === 'async'` and `floating.length >= MAX_BANKED`, or when a `resume` session of the
   same deck exists (open that one instead).
2. `dealt = await handle.deal(count, { depth: [1, 3], include: { custom: true } })` on that deck's handle.
   The deck kit applies Tonight, the fence union, the heat cap, needs, pack toggles, category spacing and the
   bottle mix rate (about 1 in 8, a little denser from the second tide), and records the cards as seen. Drop
   any dealt card whose `source` is `resting`.
3. If `dealt.length === 0` stop with the empty state in 3.2.
4. `steps = arrange(dealt).map(toStep)`. Step text is a snapshot, so finished sessions stay readable after a
   card is reworded or retired, or a bottle is deleted.
5. `createSession({ moduleId: 'party-confessions', mode: deck, pace, reveal: pace === 'async' ?
   'per-session' : 'per-step', config: { v: 1, deck, count: steps.length }, steps, launch })`. `quiet` is
   never set: this module has no card above heat 1 or depth 3.

`arrange(cards)` (pure): warm up, peak in the middle, surface light.

- Effective depth: the card's `depth`; bottles count as depth 2.
- Stable-sort by effective depth ascending into `s[0..n-1]`. Fill positions from the outside in: `s[0]`
  first, `s[1]` last, `s[2]` second, `s[3]` second-to-last, and so on. For n = 8: `s0 s2 s4 s6 s7 s5 s3 s1`.
- Then, when n ≥ 3: if the first or last card is a bottle, swap it with its inward neighbour.
- n = 1 or 2: unchanged order.

### 4.2 Answers and how they are stored

```ts
type WhoAnswer = MemberId | 'both' | 'neither' | '@partner';   // Which Otter?: what I sealed
type Have = 'have' | 'havent';                                   // Never Have I Otter
```

- **Which Otter?** The tile ids map to stored values: `me` → `me.id`; `you` → `partner.id`, or
  `'@partner'` when not paired yet; `both` → `'both'`; `neither` → `'neither'`. Sealed with
  `seal(value)`; no prediction, no note. A member id (not "me" / "you") is stored so that the two partners'
  entries name the same person in the same way.
- **Never Have I Otter.** Sealed with `seal(mine, { prediction: guess })`; both are required unless the step
  is skipped.
- **Skip** is `seal(null)` in both decks.

`normalizeWho(raw, authorId, seats)` (pure) turns a stored value into `Who = MemberId | 'both' | 'neither'`:
`'both'` and `'neither'` pass through; a value equal to `authorId` stays; a value equal to the other seat
stays; **anything else** (the placeholder, or an id that is no longer a member) becomes the seat that is not
the author. Every comparison below uses normalised values.

### 4.3 Scoring, outcomes, verdicts and summaries

Seats: seat 0 is the member whose id sorts first (plain string compare), seat 1 the other. Shared results are
stored by seat so both phones compute byte-identical summaries.

**Which Otter?** `scoreWhich(steps, seat0Entries, seat1Entries, seats)` (pure; built on `comparePairs` over
normalised values and `tally`). Per step with normalised picks `x` (seat 0) and `y` (seat 1):

- `answered` = both non-null. A step either partner skipped shows in no reveal and counts in no total.
- Outcome of an answered step, first match wins:

| Outcome | Condition | Agreement? | Title |
|---|---|---|---|
| `one` | `x === y`, a member id | yes | that member earns the title |
| `both` | `x === y === 'both'` | yes | a shared title |
| `neither` | `x === y === 'neither'` | yes | none |
| `claimed` | both are member ids, `x` = seat 0 and `y` = seat 1 (each named themself) | no | none |
| `deferred` | both are member ids, `x` = seat 1 and `y` = seat 0 (each named the other) | no | none |
| `near` | exactly one of them is `'both'` and the other is a member id | no | none |
| `apart` | anything else (`'neither'` against any other value) | no | none |

- Totals: `answered`; `agreed` = steps with outcome `one`, `both` or `neither`; `titles` = one record per
  `one` or `both` step; `contested` = the step indexes of the four disagreement outcomes.
- **Liveliest split**: among contested steps, the highest `weight + depth` where weight is `claimed` 10,
  `deferred` 9, `apart` 5, `near` 3; ties go to the earliest step. Undefined when nothing is contested.

Verdict on my phone (passed to `RevealStage`):

| Outcome | `verdict` | `caption` | Sound |
|---|---|---|---|
| `one`, the holder is me | `twin` | "Twin Tide. That title is yours." | `partySfx.twin()` (played by the stage) |
| `one`, the holder is my partner | `twin` | "Twin Tide. {Partner} takes the title." | same |
| `both` | `twin` | "Twin Tide. You share this one." | same |
| `neither` | `twin` | "Twin Tide. Neither of you. The title drifts on." | same |
| `claimed` | `split` | "You both claimed it." | pop only |
| `deferred` | `split` | "You each pointed at the other." | pop only |
| `near` | `split` | "Close. One of you said both." | pop only |
| `apart` | `split` | "Two different reads." | pop only |

Summary title: `matchLine(agreed, answered)`, except `answered === 0` → "All skipped. Plenty more in the
sea." (no lines, tier `none`), and `agreed === answered` with `answered ≥ 3` → "Full Twin Tide: {n} of {n}."

**Titles** (pure helpers in `logic/titles.ts`):

- `titleText(step)` = `step.title` when the card has its own, else `'Most likely to ' + step.text`.
- `titleId(cardId, holder)` = `cardId + '.' + holderKey`, where `holderKey` is the holder's member id or
  `'both'`. Custom-card ids are used as they are. Ids stay inside the platform's 80-character limit because
  card ids are at most 26 characters (a `newId()`), and member ids are at most 40.
- A title is **new** for the summary when its document is absent from the local cache or its
  `firstSessionId` equals this session's id; otherwise it is **held again** (the same otter was agreed on
  for the same card in an earlier cycle).
- The same card agreed for a different holder later is simply a second title document; both stay.

**Never Have I Otter.** `scoreNever(steps, seat0Entries, seat1Entries)` (pure; `comparePairs` and `tally`
directly). Per step with answers `x`, `y` and guesses `xGuess` (about seat 1), `yGuess` (about seat 0):

- `answered` = both answers non-null; any guess on an unanswered step is void.
- `same` = answered and `x === y`. `xKnew` = answered and `xGuess === y`; `yKnew` likewise.
- `haves` = `[x === 'have', y === 'have']`.
- Totals: `answered`, `same`, `insight = [Σ xKnew, Σ yKnew]`, `discoveries = Σ(!xKnew) + Σ(!yKnew)` over
  answered steps, `haveCount = [Σ haves[0], Σ haves[1]]`.

Verdict on my phone:

| Answers | My guess | `verdict` | `caption` |
|---|---|---|---|
| both have | called | `twin` | "Twin Tide. You both have, and you called it." |
| both have | missed | `twin` | "Twin Tide. New discovery: you both have." |
| neither has | called | `twin` | "Twin Tide. Neither of you. Yet." |
| neither has | missed | `twin` | "Twin Tide. New discovery: neither of you has." |
| different | called | `split` | "You called it." |
| different | missed | `discovery` | "New discovery." |

Summary title: `matchLine(same, answered)`, with the same two special cases as above.

There is no winner in either deck, no comparison of the two insight numbers, no per-partner title count, no
percentage, and none of the banned words in overview section 8.

### 4.4 Make your case, story nudges, tell me later, stamps

**Make your case** (`CaseCard`, shown under every Which Otter? disagreement):

- Headline: `rng(session.seed + ':case:' + step).pick(CASE_LINES)` (section 6.5).
- First speaker: `rng(session.seed + ':first:' + step).pick(seats)`; identical on both phones.
- Idle state: sub-line "Thirty seconds. {first.name} starts; swap at the splash." and two buttons: "Start
  30 seconds" and "Tell me later". "Next" in the footer is always available; the card never blocks.
- Running state: `CountdownRing calm` (72 px) driven from `now()` deltas in one `requestAnimationFrame`
  loop; both names in a row with the current speaker marked by a small wave icon and bold weight. At the
  halfway point: `sfx.play('splash')`, `haptics.light()`, the marker moves to the other name. At zero:
  `sfx.tone(660, 0.25)`, the ring is replaced by "Time. Let it stand, or settle it out loud." and a ghost
  button "Go again". Nothing is recorded: no result, no winner, no re-vote in v1.
- The duration comes from the member setting `caseTimer` (30 s default, 60 s, or off; section 9). When off,
  the start button is replaced by "We're talking" (`TalkingOverlay`).
- **Live sync (best effort).** The partner who taps start sends `{ t: 'case', step, at: now(), ms }` on the
  session channel (section 5.4). A phone showing the same reveal step with an idle card starts its ring
  from `at` with that `ms` when `now() − at < ms`. A lost message only means the other partner taps start
  themself.
- **Tell me later** pins "Still up for debate: which of you would {text}?" with no `owedBy`.

**Story nudges** (Never Have I Otter). Nudge text for a step: the card's own `followUps[0]` (`step.nudge`)
if present; otherwise `rng(session.seed + ':nudge:' + step).pick(NUDGES)`; for a both-have step
`rng(session.seed + ':both:' + step).pick(BOTH_NUDGES)`. What `FollowUp` shows on my phone:

| Who has | `text` | "Tell me later" | "We're talking" |
|---|---|---|---|
| only my partner | "Ask them: {nudge}" | yes → `owedBy: partner.id` | yes |
| only me | "{Partner} gets to ask: {nudge}" | no (the listener pins it, on their phone) | yes |
| both | "{bothNudge}" | yes → no `owedBy` | yes |
| neither | no `FollowUp` at all | — | — |

**Tell me later** (both decks): `useStoryQueue().add(text, { moduleId: 'party-confessions', owedBy })` with

- one-sided have: `{haver.name}: "{text}." The story, please.`
- both have: `Both of you: "{text}." Swap stories.`
- contested title: "Still up for debate: which of you would {text}?"

each cut to 120 characters with an ellipsis (the queue's own limit). Statements are written in the first
person, so they are always quoted, never glued to a name. In each line cut `{text}`, not the ending. Rules: at most one queue item per (session, step). Before
adding, the step must be absent from my own `views.later` **and** from my partner's `views.later` in the
cache; then add the item, append the step to my `views.later`, and `db.inc('party-confessions.tallies',
'raft', 'stories', 1)`. When either `later` list holds the step, the button renders as "On the list"
(`laterDone`). All three writes are plain optimistic writes and work offline; two phones pinning the same
step while both are offline can produce a duplicate, which either partner can remove on the Sandbar.

**Stamps:** `giveStamp(partner.id, stamp, { moduleId: 'party-confessions', label })` where `label` is the
title text (Which Otter?) or the quoted statement (Never), at most 60 characters. At most one stamp per session per giver, recorded in my
`views` document; `StampTray` then shows `given`. Only the partner's titles (held or shared) and the
partner's "have" answers can be stamped.

### 4.5 The view state machine

`nextView(input)` in `logic/flow.ts` is pure and decides what `/s/:id` shows.

```ts
interface FlowInput {
  steps: number;                 // session.steps.length
  reveal: 'per-step' | 'per-session';
  live: boolean;                 // session.pace === 'live' && partner currently present in this session
  mine: number[];                // useSealedAll(session.id).mine.map(e => e.step), see below
  theirs: number[];              // session.sealed[partner]
  revealed: number[];            // session.revealedSteps
  watched: number[];             // my views doc, plus revealed steps where either answer is null
  kept: number[];                // steps for which I pressed "Keep going" (component state)
}
type View =
  | { kind: 'answer'; step: number }
  | { kind: 'reveal'; step: number }
  | { kind: 'waiting'; step?: number; canContinue: boolean }
  | { kind: 'summary' };
```

**`mine` must come from `useSealedAll`.** In a `per-session` session play-kit keeps my answers in a private
draft until the last one, and `session.sealed[me]` stays empty until then; reading it would show card 1
forever. The same goes for every "k of n" of my own (lobby rows, progress).

Let `U` = the lowest step not in `mine` (undefined when I have sealed everything) and `R` = revealed steps
not in `watched`, ascending.

Per-session:

1. `U` defined → `answer U`. Nothing is revealed early, whatever the partner has done.
2. Else if `revealed` does not cover every step → `waiting` (`canContinue: false`).
3. Else if `R` is non-empty → `reveal R[0]`.
4. Else → `summary`.

Per-step:

1. `R` non-empty and (`U` undefined or `R[0] < U`) → `reveal R[0]`.
2. Else `U` defined: if `live`, `U > 0`, step `U − 1` is in `mine` but not in `theirs`, and `U − 1` is not
   in `kept` → `waiting` (`step: U − 1`, `canContinue: true`); otherwise `answer U`.
3. Else (`U` undefined): steps remain unrevealed → `waiting` (`canContinue: false`); otherwise `summary`.

The screen calls `nextView` only (a) on mount, (b) after my own seal or skip, (c) after "Next" on a reveal,
(d) continuously while showing `waiting`. While showing `answer` it only updates the "ready to pop" pill.

Consequences that must be tested: in a per-step session the second partner to seal a step sees that step's
reveal immediately even when the first sealed everything yesterday; in a per-session session a partner who
has sealed nine of ten sees no reveal even if the other sealed all ten.

### 4.6 Skips, fences and late changes

- A skip is free and unattributed. Skipped steps vanish from reveal and summary for both partners.
- **Resting cards (late fence guard).** Call `useResolved(whichDeck | neverDeck, cardIds)` for an unfinished
  session. A card with `source: 'resting'` and no `stale` flag (a topic fenced after dealing, a retired card, a
  deleted bottle, a lowered heat cap) is a free skip for **both** partners, as deck-kit 4.9 requires: its text is
  not rendered, a step I have not sealed is sealed as a skip at once, and a step already sealed by both is left
  out of the reveal, titles and totals. The step counter counts only the steps I can see. Nobody is told why.
  Never compare with `useComfort().myFences`: the two phones would disagree.
- `stale: true` only means this app build lacks the card. The step carries its own text, so it plays on.
- Once `session.summary` exists it is the record: both phones show it and nothing is recomputed.

### 4.7 Lobby buckets

`bucketOf(session, me, partner, watched)` (pure), first match wins:

| Bucket | Condition |
|---|---|
| `done` | `status` is `finished` or `archived`, or I have finished it |
| `toReveal` | some revealed step is unwatched by me |
| `forMe` | I have not sealed every step and the partner has sealed at least one |
| `resume` | I have not sealed every step (and the partner has sealed none) |
| `floating` | I have sealed every step and the partner has not |

The lobby builds its lists from the union of the four lists `useModuleSessions('party-confessions')`
returns, de-duplicated by id, and banks against `floating.length`.

### 4.8 Wrap up, withdraw, archive

- **Wrap it up here** (session menu, after `confirmDialog` "Skip the rest of this stack?"): seals every step
  I have not sealed as a skip. Steps already answered by both keep their reveals, titles and stories. It is
  the way to end a live or long session early without leaving it open.
- **Take it back:** the creator may withdraw a session while the partner has sealed nothing (`withdraw()`
  after `confirmDialog`). Dealt cards stay marked as seen.
- **Stale:** play-kit archives a session untouched for 30 days, silently.
- Two sessions created at the same moment by the two partners are simply two sessions.

### 4.9 One phone (`pace: 'one-phone'`, gated by `ONE_PHONE` in `config.ts`)

Ships switched on only if play-kit supports the pace at build time; otherwise the constant is `false` and
the option is hidden. Because these decks are tap-fast, the phone is passed **once per session, not once per
card**:

1. `PassThePhone` to the creator (`hint` "Answer the whole stack, then pass it on.").
2. The creator answers every step in the ordinary answer view (auto-seal applies; answers are held in
   memory). After the last step: "Hide and pass".
3. `PassThePhone` to the partner; the partner answers every step.
4. Both watch the reveals together, step by step, exactly as in 3.5 (including title cards, make-your-case
   and follow-ups), then the summary.

Answers live in memory with a `sessionStorage` backup keyed by session id (cleared at finish) so a reload
resumes. Tell-me-later and stamps act for the member who is the *listener* of that item (the non-haver; for
both-have and contested items, the creator). The summary, including its rows, is written through
`finishPlay` with both members as participants. No sealed entries, no notifications, no banking limit.

### 4.10 Finish sequence

Runs on my phone the first time I reach a summary view. Every part is idempotent.

1. Compute the summary (4.3).
2. `finishPlay(session, { tier, outcome: { kind: 'shared' }, summary, participants, mode: deck, feed,
   stats: { discoveries }, summaryLine })`, with `discoveries` for `never` only. Play-kit counts the play itself.
   - `participants`: both member ids when both sealed at least one non-skip answer; otherwise only those
     who did.
   - `tier`: `standard` when `answered ≥ STANDARD_MIN` (6); `quick` when 1–5; `none` when 0.
   - `summaryLine`: "Matched on 4 of 5 in Which Otter?" / "Matched on 3 of 4 in Never Have I Otter".
   - No `keepsake` is passed: a session can mint several titles, so they are saved in step 4.
3. **Guarded batch** (section 5.3): counts the session into the shared totals and writes the title
   documents, exactly once for the Raft, whichever phone gets there first.
4. **Title keepsakes.** For each title of this session whose document has no `keepsakeId`: `saveKeepsake({
   moduleId: 'party-confessions', kind: 'title', title: clip(titleText, 60), by: holder === 'both' ? [seat0,
   seat1] : [holder], preview: { text: clip(titleText, 140), glyph: '🎖️' }, link: link('party-confessions',
   '/t/' + titleId) }, { id: 'kt.' + titleId, announce: false })`, then `db.merge('party-confessions.titles',
   titleId, { keepsakeId })`. With an `id` the save is create-if-absent, so either phone may run this and a
   repeat is harmless. `clip` cuts by code points with an ellipsis; a `title` over 60 characters is refused by
   the kit. `announce: false` because 7.3 has its own line. `by` is the **holder list**, which is what the
   Sandbar's Titles tab groups on.
5. Set `finishedAt` in my `views` document.
6. If `FinishResult.returnTo` is set the primary button becomes "Back to Moonpath" and navigates there.

Repairs on every lobby mount (each at most five items): (a) a `done` session with a summary and no `counted`
document in the cache → retry step 3 and 4; (b) a title document without `keepsakeId`
→ run step 4 for it, on either phone.

### 4.11 Launch from Moonpath and quick start

`usePartyEntry()` is read on `/go/:blob` and returns `{ mode?, rounds?, filter?, launch? }`:

- **Moonpath launch** (`entry.launch` set): `ensureHandoffSession(entry.launch, make)` and replace the route with
  `/s/:id`. The kit decides who deals, waits for the other phone and joins an existing session. `make` deals and
  returns the new session without `id` or `launch`: `mode` is `which` (the default when absent) or `never`,
  `rounds` is clamped as in 4.1, `entry.filter` is merged into the deal filter, pace `live`, reveal `per-step`.
  After the summary, `finishPlay` returns `returnTo`; go there with `leaveTo(returnTo)`.
- **Quick start** (no `launch`, as produced by the catalog's `quick` entry): if a session of that mode is in
  `toReveal` or `forMe`, open the oldest; otherwise create a 3-card async session and open it.
- Anything else: the lobby. (`usePartyLaunch()` is only non-null for a Moonpath launch, so it cannot serve
  quick starts.)

### 4.12 Notifications

This module calls `notifyPartner` nowhere. Sealing in an `async` session already makes play-kit send the right
notice: `waiting` when I seal my last step first, `reveal` when my last step completes the session, both with
the kit's neutral text and within its budget (one per game and three per domain a day). A second call from here
would only burn that budget. Live and one-phone sessions, skips and "Wrap it up here" send nothing of ours.

---

## 5. Data model

### 5.1 Documents owned by the kits (read and written only through kit calls)

```ts
type Deck = 'which' | 'never';
type Who = MemberId | 'both' | 'neither';                  // normalised

// party-play-kit.sessions: one document per session
type WhichSession = PartySession<ConfConfig, WhichStep, WhichSummary>;
type NeverSession = PartySession<ConfConfig, NeverStep, NeverSummary>;

interface ConfConfig { v: 1; deck: Deck; count: number }

interface StepBase {
  cardId: string;
  source: 'pack' | 'custom' | 'ours' | 'saved' | 'wildcard' | 'reask';   // Dealt.source, never 'resting'
  authorId?: MemberId;          // bottles only; rendered only after that step's reveal
  pack?: string;                // pack id; absent for bottles
  text: string;                 // snapshot: the phrase after the stem, no end punctuation
  depth: 1 | 2 | 3;             // bottles: 2
  topics?: Topic[];             // informational; the late guard uses useResolved (4.6)
}
interface WhichStep extends StepBase { title?: string }     // the card's own title, when it has one
interface NeverStep extends StepBase { nudge?: string }     // the card's own follow-up, when it has one

type WhichOutcome = 'one' | 'both' | 'neither' | 'claimed' | 'deferred' | 'near' | 'apart';
interface WhichRow { x: Who | null; y: Who | null; out?: WhichOutcome }      // x = seat 0, y = seat 1
interface WhichSummary {
  v: 1; kind: 'which'; seats: [MemberId, MemberId];
  answered: number; agreed: number;
  titles: { step: number; holder: MemberId | 'both'; id: string; text: string }[];
  contested: number[]; liveliest?: number;                 // step indexes
  rows: WhichRow[];                                          // one per step
}

interface NeverRow { x: Have | null; y: Have | null; xGuess?: Have; yGuess?: Have }
interface NeverSummary {
  v: 1; kind: 'never'; seats: [MemberId, MemberId];
  answered: number; same: number; insight: [number, number]; discoveries: number;
  haveCount: [number, number];
  rows: NeverRow[];
}

// party-play-kit.entries: sealed, one per (session, step, member); hidden from the partner until reveal
type WhichEntry = Sealed<WhoAnswer>;          // answer null = skip
type NeverEntry = Sealed<Have, Have>;         // prediction absent on a skip
```

Deck-kit documents touched through `useDeck`, `useCustomCards`, `CardMenu`, `PackShelf`, `ComfortPanel`:
`party-deck-kit.seen`, `.cycles`, `.marks`, `.custom` (deck ids `party-confessions.which` and
`party-confessions.never`), `.raft`, fences and consent. Keepsakes, the story queue and stamps live in
`party-play-kit.keepsakes`, `.storyQueue` and `.stamps`.

### 5.2 Documents owned by this module

```ts
// party-confessions.views: id `${sessionId}.${memberId}`; shared, written only by that member with db.merge
interface ViewDoc {
  watched: number[];            // steps whose reveal I have seen
  finishedAt?: number;          // I completed the finish sequence
  stamp?: { step: number; kind: 'funniest' | 'sweetest' | 'unhinged' };
  later?: number[];             // steps I pinned to the story queue
}

// party-confessions.titles: id = titleId(cardId, holder); shared
interface TitleDoc {
  cardId: string;
  holder: MemberId | 'both';
  text: string;                 // "Most likely to …" or the card's own title
  prompt: string;               // the step text, for the plaque
  firstSessionId: string; firstAt: number; mintedBy: MemberId;    // written only when the doc is new
  sessions: Record<string, number>;   // sessionId -> server time; merge-patched, so re-earning adds a key
  keepsakeId?: string;          // set after saveKeepsake, by whichever phone ran it
}

// party-confessions.tallies: id 'raft'; shared totals
interface Tallies {
  sessions: number;
  whichAnswered: number; whichAgreed: number; titles: number;
  neverAnswered: number; neverSame: number; called: number; discoveries: number;
  stories: number;              // incremented at pin time (4.4), not in the guarded batch
}

// party-confessions.counted: id = sessionId; the guard
interface Counted { at: number; by: MemberId }
```

No document of this module is private. `watched` and `later` are arrays replaced whole by their single
writer, so there is no merge conflict.

Device and member settings (`useMySetting`): `party-confessions.caseTimer` (`30 | 60 | 0`, default 30) and
`party-confessions.confirmSeal` (`boolean`, default `false`).

### 5.3 Compare-and-set

The only compare-and-set write in this module is the guarded batch of the finish sequence:

```ts
await db.load('party-confessions.titles');                                    // a cold cache must not look "new"
const fresh = (id: string) => !db.get('party-confessions.titles', id);
await db.batch([
  { op: 'set', coll: 'party-confessions.counted', id: session.id, data: { at: now(), by: me.id }, opts: { ifRev: 0 } },
  { op: 'inc', coll: 'party-confessions.tallies', id: 'raft', field: 'sessions', by: 1 },
  // which: whichAnswered +answered, whichAgreed +agreed, titles +(number of fresh titles)
  // never: neverAnswered +answered, neverSame +same, called +(insight[0] + insight[1]), discoveries +discoveries
  ...summary.titles.map(t => ({ op: 'merge', coll: 'party-confessions.titles', id: t.id, patch: {
    cardId, holder: t.holder, text: t.text, prompt, sessions: { [session.id]: now() },
    ...(fresh(t.id) ? { firstSessionId: session.id, firstAt: now(), mintedBy: me.id } : {}),
  } })),
]);
```

- `ConflictError`: the other phone already counted the session and wrote its titles. Swallow it; this is the
  expected path for the second phone, which goes on to step 4 (idempotent).
- `OfflineError`: leave it; the lobby repair in 4.10 retries. Until then the summary still shows the titles
  (they are computed from the rows) with the footnote "On the shelf as soon as this phone is back online."
- `merge` (not `set`) for titles, so re-earning a title never wipes `keepsakeId` or `firstAt`.
- Sessions with `answered === 0` are not counted and mint nothing.
- One-phone sessions run the same batch from the one device.

Creating a session at a fixed id for a launch is create-if-absent inside play-kit. Seals, view documents,
story pins and the `stories` increment are plain optimistic writes and work offline.

### 5.4 Ephemeral channel traffic

Channel `party-confessions.s.<sessionId>` (nothing stored, best effort, never required for correctness):

```ts
type LiveMsg =
  | { t: 'here'; view: 'answer' | 'reveal' | 'other'; step?: number }   // on view change and every 10 s
  | { t: 'case'; step: number; at: number; ms: number };                 // make-your-case started (4.4)
```

- `partnerState` for `SessionShell` = `derivePartnerState({ online, inThisGame, typing, sealed })` with
  `sealed` = the partner has sealed the step I am on, and `typing` = a `here` for the same step and view
  `answer` arrived in the last 15 seconds. (Play-kit's `usePartnerState(sessionId, step)` with `touch()` gives
  the same four states ready-made; using it is fine, keep this channel for `case` and `here`.) Away is shown as a sleeping otter, never as text about the
  partner.
- "Present in this session" (used by `live` in 4.5) = a `here` message
  within the last 25 seconds.
- Platform presence carries only "on the Sandbar · Otter Confessions" (set by the shell from the route).
  This module never puts a deck, card, step or answer into presence.

---

## 6. Content needed

All content is original, bundled, lazily imported per pack, and written to the overview's standards (6.1)
and the content research note (sections 1.3 to 1.7). Heat is 0 or 1 everywhere; there is no Warm or Hot pack.
Both decks are **mostly Splash and Wade**: at least 60% depth 1, at most 10% depth 3, no depth 4.

```ts
interface WhichPrompt { text: string; title?: string }
interface NeverStatement { text: string }                    // the card's followUps[0] is its story nudge
type WhichCard = Card<WhichPrompt>;       // ids 'wch-0001' … never renumbered or reused
type NeverCard = Card<NeverStatement>;    // ids 'nvr-0001' …

export const whichDeck = defineDeck<WhichPrompt>({
  id: 'party-confessions.which', title: 'Which Otter?',
  packs: [ /* everyday, mischief, whatif: kind 'core', maxHeat 1, one lazily imported file each */ ],
  custom: { maxLen: 100, fromCustom: bottleToWhich },     // default rate: one bottle per 8 cards or so
  spacing: { noRepeatCategory: true },
});
export const neverDeck = defineDeck<NeverStatement>({
  id: 'party-confessions.never', title: 'Never Have I Otter',
  packs: [ /* small, out, wayback */ ],
  custom: { maxLen: 100, fromCustom: bottleToNever },
  spacing: { noRepeatCategory: true },
});
```

### 6.1 Which Otter? deck: 250 prompts in three packs

| Pack id | Title | Count | Depth | Mood tags | What it is |
|---|---|---|---|---|---|
| `everyday` | Everyday | 100 | 1–2 | playful, cozy | Habits, food, sleep, errands, small domestic theatre |
| `mischief` | Mischief | 80 | 1–2 | silly, playful | Tiny crimes, impulse, overconfidence, harmless chaos |
| `whatif` | What if | 70 | 1–3 | dreamy, adventurous | Hypotheticals: heists, hauntings, game shows, deserted islands, sudden fame |

Form: `text` is a **base-form verb phrase** that completes both "Which of us would… {text}?" and "Most
likely to {text}". 12–70 characters, lower-case first letter, no end punctuation, one idea, concrete and
visual. `title` (optional, at most 40 characters, on about 50 cards) replaces the automatic title with a
punchier one in the form of an honorific ("Keeper of the Good Blanket").

Tags: `category` is one of `home`, `food`, `plans`, `chaos`, `heart`, `nerve`, `brain`, `social`, `whatif`,
`odd`; no category above 20% of the deck. `minutes: 1`. `setting` defaults to `anywhere`; about 15 cards
are `together` or `apart`. `needs: ['cohabiting']` on prompts about a shared home (at most 25 cards);
`needs: ['shared-history']` where a shared past is assumed (at most 10). `topics` on anything that touches
a fence topic: `money` (impulse buys, haggling), `family` (relatives, in-laws), `work`, `body`, `health`,
`kids`, `exes` (at most 6 cards, always tagged). About 15% of the deck carries at least one topic. At most
20 cards with heat 1 (flirty), none above.

Tone rules (every prompt is checked against all six):

1. **A title someone would wear.** The named otter would laugh and keep the plaque. If being named could
   sting, cut the card.
2. **Never worse at something that matters.** Nothing about who is the poorer listener, earner, parent,
   driver, cook or friend; nothing about looks, weight, intelligence, ambition, tidiness as a failing,
   temper, loyalty, or who loves whom more. No "better", "worse", "more", "less" comparisons at all.
3. **Doing, not being.** A specific act ("apologise to a chair"), never a trait ("be clumsy").
4. **Both answers live.** The writer can picture either partner being named, and "both" and "neither" are
   believable. If one answer is obvious for most couples by gender, age or role stereotype, cut the card.
5. **No assumptions.** No drinking, no driving-only, no marriage, kids, pets, faith or shared home unless
   tagged with the matching `needs` or `topics`.
6. **No relationship verdicts.** Nothing about leaving, cheating, forgetting anniversaries, or who started
   the last argument.

Original examples:

| id | Pack | text | title | Tags |
|---|---|---|---|---|
| wch-0001 | mischief | adopt a third pet without asking | | chaos, d1 |
| wch-0002 | everyday | apologise to a chair after bumping into it | | odd, d1 |
| wch-0003 | everyday | bring snacks to a five-minute errand | Quartermaster of Snacks | food, d1 |
| wch-0004 | everyday | say "just five minutes" and mean forty | | home, d1 |
| wch-0005 | everyday | cry at an advert about a lonely kettle | | heart, d1 |
| wch-0101 | mischief | steal the last bite and look surprised about it | Bandit of the Last Bite | food, d1 |
| wch-0102 | mischief | start a hobby at 11 pm and own all the kit by midnight | | chaos, d1, topics: money |
| wch-0103 | mischief | get lost on the way back from a restaurant bathroom | | odd, d1 |
| wch-0181 | whatif | befriend the getaway driver in the middle of a heist | | whatif, d1 |
| wch-0182 | whatif | last longest in a haunted lighthouse | | nerve, d1 |
| wch-0183 | whatif | win a game show and forget to mention it for a week | | whatif, d2 |
| wch-0184 | everyday | remember the exact date of something nobody wrote down | Keeper of the Dates | heart, d2 |

### 6.2 Never Have I Otter deck: 250 statements in three packs

| Pack id | Title | Count | Depth | Mood tags | What it is |
|---|---|---|---|---|---|
| `small` | Small confessions | 110 | 1–2 | silly, playful | Tiny embarrassments and private habits everyone half-recognises |
| `out` | Out in the world | 80 | 1–2 | adventurous, playful | Travel, food, weather, strangers, public mishaps, minor bravery |
| `wayback` | Way back | 60 | 1–3 | nostalgic | Childhood and teenage moments, first jobs, old obsessions |

Form: `text` is a **past-participle phrase** that completes "Never have I otter… {text}" and is shown
quoted next to a name ("{Name}: “{text}”"). 12–90 characters, lower-case first letter, no end punctuation, first person where a pronoun is
needed ("…behind me"). About 80 cards carry one specific story nudge in `followUps[0]` (at most 80
characters); the rest use the generic bank (6.5).

Tags: `category` is one of `oops`, `habits`, `food`, `travel`, `nerve`, `people`, `screens`, `school`,
`work`, `odd`; no category above 20%. `minutes: 1` (the story is the talk, and it is optional). `topics`
wherever a fence applies: `family`, `work`, `body` (nudity-adjacent or bodily mishaps), `health`, `money`,
`faith`, `exes` (at most 8 cards, always tagged, never comparing an ex with the partner). About 15% of the
deck carries at least one topic. At most 15 cards with heat 1. **No card mentions alcohol or being drunk**;
the `alcohol` topic is therefore unused in v1.

Tone rules:

1. **Small, funny, human.** The best statement makes one partner say "wait, you have?" A "have" is a story,
   never a disclosure: nothing illegal beyond the trivially silly, nothing sexual, nothing about self-harm,
   grief, trauma, diagnoses or debt.
2. **A "haven't" is never a lack.** No milestones or privileges (been abroad, been in love, owned a home,
   graduated). Either answer is equally fine to give.
3. **Fair odds.** Aim for statements that roughly one adult in three to two in three could mark "have", so a
   session of eight yields two to five stories.
4. **Guessable but not obvious.** A partner of five years could still miss it.
5. **Specific beats general.** "Waved back at someone waving at the person behind me" beats "been
   embarrassed in public".
6. **No assumptions**, as in 6.1 rule 5.

Original examples:

| id | Pack | text | followUps[0] | Tags |
|---|---|---|---|---|
| nvr-0001 | small | waved back at someone who was waving at the person behind me | What did you do with your hand afterwards? | oops, d1 |
| nvr-0002 | small | rehearsed an argument in the shower and won | Who was it with, and what was your best line? | habits, d1 |
| nvr-0003 | small | mouthed the wrong words to a song with total confidence | | oops, d1 |
| nvr-0004 | small | sent a message to the very person it was about | What did it say, and how did you get out of it? | screens, d2 |
| nvr-0005 | small | named a bike, a car or a houseplant | What was the name? | odd, d1 |
| nvr-0111 | out | eaten dessert first and called it a starter | | food, d1 |
| nvr-0112 | out | walked straight into a glass door | Who saw? | oops, d1 |
| nvr-0113 | out | fallen asleep somewhere I really was not meant to | Where, and who found you? | odd, d1 |
| nvr-0114 | out | cried at a film on a plane, a bus or a train | Which film? | travel, d2 |
| nvr-0191 | wayback | climbed out of a window to avoid a conversation | Whose window? | nerve, d2 |
| nvr-0192 | wayback | written a fan letter and actually posted it | To whom, and did they reply? | odd, d1 |
| nvr-0193 | wayback | kept a gift from an ex because it was too useful to give up | | odd, d2, topics: exes |

### 6.3 Bottle slots and catalog data (held by the kits and already registered; nothing to request)

```ts
// BOTTLE_SLOTS (party-deck-kit)
{ deckId: 'party-confessions.which', moduleId: 'party-confessions', label: 'A Which Otter? prompt',
  hint: 'Finish the line: which of us would…', placeholder: '…forget where the car is parked' }
{ deckId: 'party-confessions.never', moduleId: 'party-confessions', label: 'A Never Have I Otter statement',
  hint: 'Finish the line: never have I otter…', placeholder: '…sung to a houseplant' }

// PARTY_CATALOG (party-play-kit)
{ id: 'party-confessions', title: 'Otter Confessions',
  pitch: 'Which of you would? Which of you has? Tap, pop, tell the story.', glyph: '🤫', family: 'talk',
  minutes: [1, 8], paces: ['async', 'live', 'one-phone'], best: 'both',
  quick: { label: 'Quick three', mode: 'which', rounds: 3 },
  embed: { modes: ['which', 'never'], defaultRounds: 5 }, solo: false, priority: 2 }
```

### 6.4 Bottles (custom cards)

One text field per deck, 1–100 characters after cleaning. `cleanBottleText(raw, deck)` (pure, tested):

1. Trim; collapse whitespace; remove leading "…" or "...".
2. Remove a leading stem, case-insensitive: for `which`, "which of us would", "which of us is most likely
   to", "most likely to", "who would"; for `never`, "never have i otter", "never have i ever", "i have
   never", "i've never".
3. Remove trailing `?`, `.`, `!` and "…".
4. Lower-case the first character unless the first word is "I" or the second character is upper-case.
5. Cut to 100 code points.

An empty result disables the save button. `bottleToWhich(c)` → `{ id: c.id, text: c.text, depth: 2, heat: 0,
category: 'odd' }`; `bottleToNever(c)` likewise with `category: 'odd'`. No topics (the author wrote it for
this partner). A bottle in Which Otter? earns the automatic "Most likely to …" title like any other card.

### 6.5 Small banks (`content/lines.ts`)

- `NUDGES`: 10 generic story nudges, each at most 60 characters. Ship these: "When, and would you again?" ·
  "Where were you, and who saw?" · "How old were you, and whose idea was it?" · "Tell it from the start.
  What happened next?" · "Who else knows this one?" · "What's the part you usually leave out?" · "Would you
  do it again tomorrow?" · "What happened in the five minutes after?" · "Was it planned, or did it just
  happen?" · "Has it happened more than once?"
- `BOTH_NUDGES`: 6 lines for both-have steps. Ship these: "Swap stories. Who did it first?" · "Compare
  notes: whose version is wilder?" · "One at a time: when was yours?" · "Were you ever both there for it?" ·
  "Trade endings: how did each one turn out?" · "Whose story is longer? That one goes second."
- `CASE_LINES`: 8 make-your-case headlines, each at most 40 characters. Examples: "Make your case." ·
  "Exhibit A, please." · "Evidence welcome." · "Witnesses may be called." · "State your grounds." ·
  "The floor is open."
- "How it works": five plain lines per deck, written by the builder in the overview's voice. The Never sheet
  may say "a twist on the confession game you know" in plain words; neither sheet names another product,
  and neither mentions drinking.
- Barnacle's lines come from play-kit (`barnacle.line`); this module adds none.

### 6.6 Content tests (`content/content.test.ts`)

- `lintDeck(cards, { textOf: c => c.text })` returns no issues for each pack of both decks.
- Module lint: exact counts (100, 80, 70; 110, 80, 60); id format (`wch-` / `nvr-` plus four digits) and
  uniqueness across both decks; text length ranges; first character lower-case; no `?`, `.` or `!` at the
  end; depth within the pack's range; depth mix (at least 60% depth 1, at most 10% depth 3); heat at most 1;
  category share at most 20%; `title` at most 40 characters; `followUps[0]` at most 80 characters.
- Which Otter? ranking lint: no text contains, as whole words, `better`, `worse`, `worst`, `more`, `less`,
  `least`, `smarter`, `lazier`, `messier`, `cheat`, `leave`, `divorce`, `break up`.
- Never form lint: no text starts with `i `, `have `, `ever ` or `never `.
- Both decks: no word from the alcohol list (`drunk`, `tipsy`, `hangover`, `hungover`, `beer`, `wine`,
  `cocktail`, `booze`, `shots`, `pub`, `sober`); no banned word from overview section 8; every card with
  "ex" or "exes" as a whole word has `topics` including `exes`.
- `cleanBottleText` round-trips the examples in 6.4.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Rewards (only through `finishPlay`)

| Session | Tier |
|---|---|
| Either deck, 6 or more steps answered by both | `standard` |
| Either deck, 1–5 answered (includes "Quick three") | `quick` |
| Nothing answered by both | `none` |

Outcome is always `{ kind: 'shared' }`. The session is **Pair Pearl eligible** whenever `participants` holds
both members; play-kit decides and caps it. Deck completion XP belongs to the kits. Never rewarded:
agreement, titles earned, who holds a title, calls, "have" answers, stories pinned, skipping or not skipping.

### 7.2 Notifications

Play-kit's two automatic notices (section 4.12). No reminders, nothing about inactivity, no
notification for a title or a pinned story.

### 7.3 Activity feed (`feed` in `finishPlay`; `null` unless one of these; first match wins)

| Moment | Text (a predicate; counts only, never a prompt, statement, answer or title) |
|---|---|
| Which Otter? with at least one new title | "handed out {n} new titles in Which Otter?" ("a new title" when n = 1) |
| Never Have I Otter with `answered ≥ 6` and both partners called every answered step | "called every single one in Never Have I Otter" |

Link: `link('party-confessions', '/s/<id>')`. Both phones pass the same text; play-kit posts once. Play-kit also
posts "tried Otter Confessions for the first time" by itself, once ever.

### 7.4 Stats

Shared totals only, read from `party-confessions.tallies`, shown on the lobby strip and `/history`:

- "{titles} titles · {stories} stories queued · {discoveries} discoveries"
- `/history` adds: "Which Otter?: matched on {whichAgreed} of {whichAnswered}" and "Never Have I Otter:
  matched on {neverSame} of {neverAnswered} · {called} called".

Always "x of y", never a percentage, never a per-partner split, no head-to-head record. `finishPlay` counts
the play and the domain totals by itself; this module only passes `stats: { discoveries }`.

---

## 8. Juice and delight

- **Tap and seal:** the picked tile squashes; the sealing bar fills under the prompt; at the end the pick
  shrinks into a bubble that floats to the shell header. `partySfx.seal()`, `haptics.light()`.
- **Reveal:** `RevealStage` does the pop. Which Otter? agreement: the two picks slide together and the
  **title plaque** drops in from above with a 6° swing that settles in 500 ms; the ribbon unfurls;
  `sfx.play('success')` 300 ms after the stage's twin chime; the holder's otter goes `delighted`, the other
  `smug`. A shared title shows both otters holding one plaque. "Still holding it." plaques skip the drop and
  just glint.
- **Make your case:** the calm ring breathes; the speaker marker hops between names at the splash;
  both otters go `curious`. No ticking, no red, no number.
- **Never reveal:** a "have" shell opens with a small sparkle; a "haven't" shell stays closed with a bubble.
  New discovery: compass star twinkle (the stage's own), otter `curious`. Called it: otter `smug`.
- **Tell me later:** the follow-up card folds into a tiny scroll that flies to the shell header;
  `partySfx.pageTurn()`.
- **Summary:** the match line counts up; new plaques deal out one by one (120 ms apart, at most 10);
  `celebrate('stars')` once when a session mints three or more new titles; `celebrate('hearts')` once for a
  Full Twin Tide; rewards use `floatText`.
- **Otters:** the partner's otter sits in the shell header: `sleepy` when away, `curious` while answering,
  holding a bubble once sealed. Barnacle speaks only through `HostLine` on the lobby, the waiting view
  (`'waiting'`), after a skip (`'skip'`) and on a twin or discovery when the session is launched from
  Moonpath (`'twin'`, `'discovery'`).
- **Bottle:** after its reveal, a signed bottle card rocks once and shows "A bottle from {name}".
- Reduced motion: every item above becomes a cross-fade; the plaque appears in place; the sealing bar
  becomes a static "Sealing…" label for the same 700 ms; sounds and haptics follow device preferences.

---

## 9. Accessibility and settings

- Every choice is a real button with its full label; `ChoiceRow` and `PredictRow` expose the selected state;
  focus order is prompt, choices, guess, skip. After an auto-seal, focus moves to the next prompt card and a
  polite live region says "Sealed. Card {k} of {n}."
- The reveal is announced as text through `RevealStage`'s `answers`; the title card adds "{name} earns the
  title: {title}"; a make-your-case card adds "You disagreed. Make your case, if you like."
- Verdicts, has and hasn't, called and new discovery all use an icon plus words; nothing is colour-only.
- Text scales to 200%: the four tiles fall back to a stack when a label would wrap past two lines; plaques
  wrap up to four lines.
- **Settings** (lobby menu, per member):
  - "Make-your-case timer": 30 seconds (default) · 60 seconds · Off. Off replaces the timer with "We're
    talking". The timer is never required and never auto-starts.
  - "Confirm before sealing": off (default) · on. On replaces the 700 ms auto-seal with a `SealButton`, for
    anyone who wants more time or uses switch or voice control.
- Nothing in the module requires typing, dragging, swiping or speed.
- Comfort (fences, switches) and packs are reachable from the lobby menu through the deck-kit panels.
- Copy: second person, gender-neutral, none of the banned words in overview section 8, no drinking words.

---

## 10. Acceptance checklist

1. The lobby opens with cached data instantly; "Quick three" on either deck puts a card on screen in one tap.
2. Which Otter?: one tap on any of the four tiles seals that prompt after 0.7 s and shows the next; a second
   tap inside the 0.7 s changes the pick instead. With "Confirm before sealing" on, nothing seals until the
   seal button is pressed.
3. Never Have I Otter: a card cannot seal without both my answer and my guess; "Skip" seals a skip with no
   guess.
4. "Deal 10" and "Deal 8" create one session each whose steps are identical, in identical order, on both
   phones; a bottle is never first or last in a session of three or more.
5. Async: after A seals everything, A's phone shows nothing of B's answers and B's phone nothing of A's
   until both have sealed every step. Live: each step reveals on both phones as soon as both sealed it;
   "Keep going" lets one partner answer ahead and queued reveals then play in order.
6. Which Otter? stores a member id, `both` or `neither`: when A taps "Me" and B taps A's name, the reveal
   shows the same name on both phones, the verdict is a Twin Tide, and a title card names A.
7. Every one of the seven outcomes in 4.3 produces the stated caption; only `one` and `both` produce a
   title; every disagreement shows a make-your-case card; `neither` shows neither.
8. The make-your-case timer starts only on a tap, runs 30 seconds with a calm ring and a swap cue at 15
   seconds, never blocks "Next", and can be set to 60 seconds or off. With both phones on the same step, a
   start on one phone starts the ring on the other.
9. After a session with agreements, each new title exists once in `party-confessions.titles`, appears once
   on the Sandbar shelf's Titles tab under the right holder (or under "Shared"), and opens `/t/:titleId`
   from its keepsake link. Finishing on both phones, reloading and revisiting the summary create no
   duplicates.
10. Agreeing on the same card for the same otter in a later session shows "Still holding it.", adds a
    session to that title's plaque, and creates no second keepsake.
11. Never Have I Otter reveal: every step where at least one partner has shows exactly one story nudge;
    steps where neither has show none; a missed guess is labelled "new discovery"; the word "wrong" appears
    nowhere.
12. "Tell me later" adds exactly one story-queue item with the right `owedBy`, the button then reads "On the
    list" on both phones, and the shared "stories queued" total rises by one.
13. Both summaries show a match line ("You matched on 6 of 10."), new titles or call lines, the stories
    count, and an optional stamp that can be given once per session.
14. Steps skipped by either partner appear in neither reveal nor totals; a session with every step skipped
    grants nothing, mints nothing and counts nowhere. "Wrap it up here" ends a session early and keeps
    everything already answered by both.
15. A bottle written by A never shows its text or author on B's phone before it is dealt and revealed;
    typing "Which of us would steal the duvet?" saves as "steal the duvet"; after its reveal the card is
    signed.
16. **Two-phone scenario.** (a) B is offline. A deals 10 Which Otter? prompts, seals all, then banks a
    quick three of Never Have I Otter; A sees "2 stacks sealed and floating". (b) B comes online and finds
    one inbox item and two rows in the waiting stack. (c) B answers the ten prompts and, on the tenth, sees
    the reveal immediately although A is now offline: title cards for agreements, make-your-case for
    splits, then the summary; B pins one contested prompt with "Tell me later". (d) B answers the quick
    three and pins one story. (e) A opens later and sees the same reveals, the same titles, the same match
    lines, and "On the list" for B's two pins. (f) Each partner is rewarded once per session; reopening or
    reloading grants nothing more. (g) The shared totals rose by exactly two sessions, the new titles and
    two stories. (h) A topic fenced by either partner appeared on neither phone.
17. A fence added by either partner after dealing hides that card on both phones, answered or not; it appears in
    no reveal, title or total, and nobody is told why.
18. Launched from Moonpath (`mode=which&rounds=5` and `mode=never&rounds=4`), both phones land in the same
    session without a lobby, play live, and the summary's main button returns to Moonpath with a handoff
    result written.
19. Not paired yet: bottles and banking work in both decks ("My partner" tile in Which Otter?); after
    pairing, a banked session scores correctly; live and one-phone choices are gated.
20. `node scripts/check.mjs party-confessions` is clean and `node scripts/play.mjs party-confessions` passes
    the scenario in 11.3; screenshots at 390 px show no clipped text in both themes and no horizontal scroll
    at 360 px; no copy contains a percentage, a winner, a drinking word or a banned word from overview
    section 8.

---

## 11. Build notes

**Size:** M, about 1,400 lines of code excluding content (500 cards, roughly 40 KB of data in six lazily
imported pack files).

### 11.1 File breakdown

```
src/features/party-confessions/
  feature.ts                  id 'party-confessions', title 'Otter Confessions', tagline 'Which of you would? Which of you has?', icon '🤫'
  App.tsx                     PartyProviders, launch handling, routes
  config.ts                   constants (section 4.1), ONE_PHONE
  decks.ts                    whichDeck, neverDeck, bottleToWhich, bottleToNever
  content/which.everyday.ts   which.mischief.ts   which.whatif.ts
  content/never.small.ts      never.out.ts        never.wayback.ts
  content/lines.ts            NUDGES, BOTH_NUDGES, CASE_LINES, how-it-works lines
  content/content.test.ts
  logic/types.ts              shapes from section 5
  logic/who.ts                toStored, normalizeWho, nameOf            (+ who.test.ts)
  logic/arrange.ts            arrange                                    (+ arrange.test.ts)
  logic/score.ts              scoreWhich, scoreNever, outcomeOf, verdictFor, tierFor, feedFor   (+ score.test.ts)
  logic/titles.ts             titleText, titleId, isNewTitle             (+ titles.test.ts)
  logic/stories.ts            nudgeFor, followUpFor, storyText           (+ stories.test.ts)
  logic/flow.ts               nextView, bucketOf                         (+ flow.test.ts)
  logic/bottle.ts             cleanBottleText                            (+ bottle.test.ts)
  hooks/useConfSessions.ts    buckets over useModuleSessions and views
  hooks/useViews.ts           my ViewDoc and my partner's `later`
  hooks/useAutoSeal.ts        the 700 ms hold, restart on change, confirmSeal bypass
  hooks/useFinish.ts          finish sequence, guarded batch, title keepsakes, lobby repairs
  hooks/useLiveLink.ts        channel 'here' heartbeat, partnerState, case-timer sync
  components/TitleCard.tsx    CaseCard.tsx   WhoPick.tsx   HaveMark.tsx
  screens/Lobby.tsx  NewSheet.tsx  SessionScreen.tsx  AnswerWhich.tsx  AnswerNever.tsx  Reveal.tsx
  screens/Summary.tsx  Bottles.tsx  History.tsx  TitlePlaque.tsx
  e2e.play.mjs   README.md
```

Suggested budget: logic 330, hooks 300, components 170, screens 560, app and config 60.

### 11.2 Pure logic that needs unit tests

- `normalizeWho`: member ids, `both`, `neither`, the placeholder, an unknown id; author in either seat.
- `scoreWhich`: all seven outcomes; skipped steps excluded; totals agree with play-kit's `tally` on the same
  normalised input; liveliest-split ranking and tie-break; all-agreed and all-skipped sessions; a session
  banked before pairing (placeholder) scores the same as one using the real id.
- `scoreNever`: `same`, insight per seat, discoveries, void guesses on skipped steps, `haveCount`.
- `verdictFor`: every row of both tables in 4.3, from each seat's point of view.
- `titleText`, `titleId` (member holder, `both`, custom card id), `isNewTitle`.
- `followUpFor` and `storyText`: the four who-has cases from each point of view; 120-character cut; seeded
  nudge choice is identical for both seats.
- `clip(titleText, 60)`: a 100-character bottle still gives a valid keepsake title.
- `nextView`: every branch of 4.5, including the two named consequences. `bucketOf`: every row of 4.7.
- `arrange`: n = 1, 2, 3, 8, 10; deepest in the middle; a bottle never first or last when n ≥ 3; stable.
- `cleanBottleText`, `tierFor`, `feedFor`, and the content lint (6.6).

### 11.3 `e2e.play.mjs` scenario

1. A taps "Quick three" on Which Otter? and taps through; B's lobby shows one waiting row.
2. B opens it and gives the same answers as A for prompt 1 and different ones for prompt 2; on sealing the
   third, B sees the reveal at once: a title card on prompt 1 and a make-your-case card on prompt 2.
   Screenshot both phones on the summary; both show the same match line.
3. A's lobby shows "A reveal is ready to pop"; after A watches it, `party-confessions.titles` holds exactly
   one document per agreed prompt and the tallies show one session.
4. A taps "Quick three" on Never Have I Otter, answers "have" throughout with guesses; B answers "haven't"
   throughout; B taps "Tell me later" on the first reveal; A's reveal shows "On the list". Screenshot.
5. A writes a bottle for each deck; B's bottles row shows "Some from …" and no text.
6. Reload both phones on `/s/<id>`: same views; wallet and totals unchanged.

The script sets `confirmSeal` on for both members first, so timing never depends on the 700 ms hold.

### 11.4 Kit assumptions and fallbacks (decided here so nobody has to ask)

| Assumption | If the kit differs |
|---|---|
| `useModuleSessions` lists include `collecting` sessions I created and have not finished | Build buckets from `useCollection('party-play-kit.sessions')` filtered by `moduleId` (a declared shared contract in the overview) |
| The kit does not expose which steps I have watched | Already covered: `party-confessions.views.watched` is the source; `markWatched()` is still called so the Sandbar's `toReveal` clears |
| `saveKeepsake(k, { id, announce })` is create-if-absent (true today) | Guard with `keepsakeId` on the title document |
| `finishPlay` takes one keepsake at most | Titles are saved by this module after `finishPlay`; nothing is passed in `keepsake` |
| `comparePairs` accepts entries without predictions | If its types insist, map Which Otter? entries to `{ ...e, prediction: undefined }` |
| `createSession` with a fixed `id` is create-if-absent and returns the existing session to the later caller | Wrap in try/catch and re-read with `useSession` |
| `usePartyEntry()` returns quick starts without a `launch` (true today) | "Quick three" on the lobby is the same door |
| `Sealed` entries stay readable after reveal for as long as the session exists | Summaries carry `rows`, so history never needs entries |
| `BottleEditor` shows a fixed stem prefix | Not required: `/bottles` has its own form on `useCustomCards`; bottles written from the Sandbar stash pass through `cleanBottleText` inside `bottleToWhich` / `bottleToNever` as well |
| Sandbar's Titles tab groups keepsakes of kind `title` by `by` | That is its spec (Sandbar 4.7); if `by` were ever read as "makers", shared plaques would still be right and single-holder plaques would need `by` revisited there, not here |

### 11.5 Risks

- **Reveal reliability** is the feature. Render only what `session.revealedSteps` and the sealed hooks
  report; never infer a reveal locally; let `waiting` re-derive on every change.
- **Auto-seal mis-taps.** The 700 ms hold, the restart on change, "Change my answer" until the partner
  seals, and the `confirmSeal` setting are all required; do not shorten the hold.
- **Title duplication** is prevented by the title document id and the matching keepsake id `kt.<titleId>`; never
  call `saveKeepsake` for a title without that id.
- **Tone** is a writing risk, not a code risk. Which Otter? lives or dies on rule 1 and rule 2 of 6.1;
  budget real time for the six rules, read every prompt aloud with each partner's name in the title, and cut
  rather than pad. The ranking lint is a backstop, not a substitute.
- **Story fatigue.** One nudge per have is the brief; the nudge is one quiet card with no timer and "Next"
  is always live. Do not add counters of stories owed per partner.

### 11.6 v1 versus later

**v1 (required):** both decks with all 500 cards; auto-seal and the confirm setting; per-session and
per-step reveal; the seven Which Otter? outcomes; titles as documents and as `title` keepsakes on the
Sandbar shelf, with the plaque route; make-your-case with the calm timer and its setting; story nudges,
tell-me-later and the shared story count; stamps; bottles for both decks with stem cleaning; banking with
the limit of three; wrap up and withdraw; late fence guard; launch from Moonpath in both modes; quick start;
shared totals and history; all unit tests in 11.2; the two-phone e2e.

**v1 (if the kit supports it at build time):** one-phone pace behind `ONE_PHONE`; live sync of the
make-your-case timer.

**Later:** a superlatives yearbook view (titles by season, a printable page, "title of the month"); themed
packs (travel, kitchen, "Cozy Season"); re-ask after a season (`source: 'reask'`: "does Sam still hold
this?" and "has this changed?"); a "settle it" re-vote after make-your-case that can award a contested
title; passing a title from one otter to the other with a small ceremony; an "Ours" filter that plays only
hearted cards; more cards (to 400 per deck); a home-screen widget showing the newest title.

---

## Changes

Corrections after checking this spec against the kit code. Everything else is unchanged.

- 3, 4.11: new route `/go/:blob`, read with `usePartyEntry()`; launches use `ensureHandoffSession`.
- 4.5: `mine` comes from `useSealedAll`; `session.sealed[me]` is empty in per-session play until the last answer.
- 4.6, checklist 17: resting cards are found with `useResolved` and skipped for both partners (not `myFences`, not one phone only).
- 4.12, 7.2: no own `notifyPartner` calls; play-kit sends both notices.
- 4.10, 5.3, 11.4: title keepsakes are saved with `{ id: 'kt.' + titleId, announce: false }` and a title clipped to 60 characters; load the titles before deciding what is new.
- 4.4, 6.2: story texts are cut at 120 characters and quote the statement ("has waved … behind me" read wrongly).
- 6: `custom.rate` is cards per bottle, so `1 / 8` is removed. 6.1: wch-0004 no longer breaks the ranking lint.
- 7.3, 7.4: play-kit posts the first-time line and counts plays; this module passes only `discoveries`.
