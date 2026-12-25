# Know Your Otter — `party-know-you`

Kind: feature · Size: M (upper end) · Priority: 1 · Route: `/f/party-know-you`
Depends on: `party-deck-kit`, `party-play-kit`, `party-stage-kit` (and `@/core/*`). Imports nothing else.
Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/party/_overview.md`. Where a kit's own spec or
README gives a different call name from the sketches used here, the kit wins; the rules, shapes and numbers in
this file still hold.

All names, rules, questions and copy here are original. Nothing in this module is advice or an assessment of a
relationship.

---

## 1. Summary and fantasy

Know Your Otter is the how-well-do-you-know-me format rebuilt as shared discovery. Each question is answered
twice by each partner: once about themselves and once as a guess about the other, sealed until both are in. A
guess that lands lights a tile; a guess that does not is labelled **new discovery** and is kept in exactly the
same way. Everything revealed grows a piece of coral on the **Discovery Reef**, a persistent shared scene of ten
knowledge areas, so there is no score to beat and nobody "knows more": there is only a reef that gets fuller the
longer the two of you play.

---

## 2. Modes and two-player model

### 2.1 Modes

| Mode id | Name | What happens per question | Predictions |
|---|---|---|---|
| `both-ways` (default) | **Both Ways** | Each partner answers about themselves and guesses the partner's answer. One question yields two answers and two guesses. | yes |
| `about-us` | **About Us** | Both answer the same question about the couple, then compare. | no |

Round length: **5 questions** by default. **Quick dip** is 2 questions (the sixty-second door). A launch from
Moonpath may ask for 2 to 7 (`rounds` in the launch means *number of questions in one round*; clamp to 2..7,
default 3 when launched, 5 otherwise).

### 2.2 Pace and reveal

| Pace | Reveal policy | When offered | Model (overview 3.4) |
|---|---|---|---|
| `async` (default) | `per-session`: everything pops once both partners have sealed every question | always | S |
| `live` | `per-step`: each question pops as soon as both have sealed it | when the partner is online (`usePresence().online`) or Tonight is `together`; always used for launches | S with per-step reveal |
| `one-phone` | answers held in memory on one device | not in v1: play-kit's `FLAGS.onePhone` is `false` and `createSession` rejects it | H |

`live` here is not a Live kit session. It is the same sealed-pair session with a per-step reveal, so a live round
that one partner walks away from simply continues as an async one: nothing stalls, nothing expires early.

### 2.3 What each partner sees and does (async, Both Ways)

1. **A** opens the module, taps **Both Ways**. A's phone deals 5 questions and creates the session (the dealt
   ids are stored in the session, so both phones show the same cards in the same order).
2. A goes through each question twice: *About you* (pick one of four, or "Something else" and type it, plus an
   optional note), then *Your guess for B*. A reviews the five rows and taps **Seal the bubble**.
3. A sees the Sealed screen: what is ready for A now (bank another round, write a bottle, visit the Reef). It
   never says that B has not answered.
4. **B**, whenever they next open the app, finds "A round is ready for you" on the lobby (and on the Sandbar via
   play-kit). B answers the same five questions about themselves and guesses A's answers, then seals.
5. The moment B's last seal reaches the server both sets are revealed. **B sees the reveal at once**, even if A
   is offline: ten beats (two per question), a follow-up nudge, then the summary and the Reef growing.
6. **A** later finds "Bubbles ready to pop", watches the same reveal, and gets the same summary. Rewards are
   granted once to each.

### 2.4 Partner away (the away law)

A partner who is alone always has these, all on the lobby:

- **Bank ahead**: start and seal a full round; up to `MAX_BANKED` (3) of my sealed rounds may be floating at
  once. Both partners can bank, so up to six rounds can be open.
- **Write "ask me this" bottles**: custom questions about yourself that drift into future Both Ways rounds.
- **Revisit the Reef**: browse everything learned so far, pin a story to "tell me later".

When three of my rounds are floating the start buttons are replaced by a calm panel offering the other two.
There is no solo opponent in this module (`solo: false` in the catalog).

Not yet paired (`usePartner() === null`): the lobby, the empty Reef and the bottle writer open; the start
buttons sit behind `PartnerGate`.

---

## 3. Screens and flows

Routes (all below `/f/party-know-you`, each restorable from the URL):

| Path | Screen |
|---|---|
| `/` | Lobby |
| `/s/:sessionId` | Round (answer, review, sealed, reveal, summary; the sub-view is derived from data, section 4.6) |
| `/go/:blob` | Quick-start and Moonpath links (section 4.11); replaced by `/s/:id` at once |
| `/reef` | Discovery Reef |
| `/reef/:area` | Reef area list |
| `/reef/:area/:coralId` | Reef area list with that coral's detail sheet open (keepsake links land here) |
| `/bottles` | "Ask me this" bottle writer |

`App.tsx` wraps everything in play-kit's `PartyProviders` and renders one `<Screen>` per route.

### 3.1 Lobby (`/`)

Purpose: show what is ready for me, then offer a new round in one tap.

Elements, top to bottom:

1. **Reef card**: a miniature of the reef scene, the line "64 pieces of coral" (visible pieces, section 4.9),
   button **Visit the reef**. With zero pieces: "Your reef starts with one round."
2. **Ready for you** (only when non-empty), in this order:
   - each session in `useModuleSessions().toReveal`: `SealedBubble state="both"` captioned "Ready to pop";
   - a `live` session created by the partner that I have not finished: banner "A live round is open. Jump in.";
   - each session in `forMe`: `SealedBubble state="theirs"` captioned "A round is ready for you · 5 questions";
   - my own unsealed round, if any: "Pick up where you left off · 3 of 5".
   Tapping any of these opens `/s/:id` (the path play-kit's `sessionLink` and the Sandbar use).
3. **Start a round**: two large cards, **Both Ways** ("Answer for you, guess for them") and **About Us** ("Same
   question, two tellings"). Under them: a `SegmentedControl` *Quick dip (2) | Round (5)* and, when live pace
   is offered, a second one *Pop after each question | Pop all at the end* (default per-step when Tonight is
   `together` or the partner's presence `at` is inside this module, else per-session).
   - Hidden behind `PartnerGate` when unpaired.
   - Replaced by `WaitingPanel` when `canBank` is false: headline "Three rounds are sealed and floating. That's
     a full raft." with actions *Write an "ask me this"*, *Visit the reef*, *Back to the Sandbar*.
   - If I already have an unsealed round of my own, tapping a start card opens that round instead of dealing a
     new one (at most one unsealed round per author).
4. **Sealed and floating**: `SealedBubble state="mine" count={mineWaiting.length}`. Tapping opens a sheet
   listing them by date with **Put it back** (calls `withdraw()`; shown only while the partner has sealed
   nothing in that session).
5. **Lately**: the last five documents of `party-know-you.rounds`, each "Both Ways · 3 new discoveries, 7 in
   sync · 4 March". Tapping reopens `/s/:id` at its summary. Play-kit deletes a session 45 days after it ends: a
   row whose session is gone is plain text, not a link.
6. Footer row: **Ask me this** (to `/bottles`, with "2 of yours drifting" and, if `partnerWaiting > 0`, "and
   some for you" with no count of text), `DeckProgress compact` for each deck.

Header actions: **How it works** (a sheet with four short lines, below) and a menu with *Comfort* (opens
deck-kit `ComfortPanel` in a `Sheet`), *Swim cards* (section 4.3) and *Reef as a list by default* (toggle).

How-it-works copy: "Answer about you. Guess about them." · "Nothing shows until you have both sealed." ·
"A guess that lands lights a tile. A guess that doesn't is a new discovery. Both grow the reef." · "No points.
Skip anything. Plenty more in the sea."

States: *loading* (first cache read) shows `Skeleton` for the reef card and stack. *Deck error* (`useDeck`
status `error`) shows an inline card "The question deck didn't open. Try again." with a retry button; the Reef
and bottles still work. *Empty* (no rounds ever): Barnacle `HostLine` with `barnacle.line('welcome', seed)` above
the start cards. *Offline*: everything works; a small note under the stack says "Sealed rounds pop when you're
back online."

Deep-link entry (`/go/:blob`, read with `usePartyEntry()`): if `entry.launch` is set, skip the lobby (section
4.11). Without it (the Sandbar's quick start) open the oldest item of *Ready for you* if there is one; otherwise
start a new round with `entry.mode` and `entry.rounds` at once, or show the lobby when `canBank` is false. A
damaged link (`null`) → lobby.

### 3.2 Round — answer view (`/s/:sessionId`)

Frame: `SessionShell` with title "Both Ways" or "About Us", `step`/`steps` counting only questions still in
play, both otters, `partnerState` (`'sealed'` when the partner has sealed the question I am on, `'here'` when
their presence is inside this module, else `'away'`), exit to the lobby, and a menu holding the card actions.

Per question, Both Ways has two sub-steps; About Us has only the first.

**Sub-step 1, "About you"**

- `PromptCard`: `eyebrow` = area title, `depth` badge, `text` = the question. For a bottle: eyebrow "A bottle
  washed up" (the author's name is not shown before the reveal).
- `ChoiceRow layout="stack"` with the card's options and `allowOther` (placeholder "Something else: type it",
  40 characters).
- Once something is picked: `BecauseInput` (placeholder "Add a note, if you like", max 80).
- Footer (thumb zone): **Skip** (ghost) and **Next** (primary; enabled once an option is picked, or "Something
  else" has at least one non-space character).

**Sub-step 2, "Your guess for {partner}"** (Both Ways only)

- The same `PromptCard`, smaller (`size="md"`).
- `PredictRow label="Your guess for {partner}"` with five choices: the four options plus "Something else".
- Footer: **Back** and **Next** (or, in live pace, `SealButton` labelled "Seal").

**Skip** records the whole question as skipped for me (no answer, no guess) and moves on. Toast: "Skipped.
Plenty more in the sea."

Card menu (a `Menu` built on `DeckHandle`, not deck-kit's `CardMenu`, because this module needs the retire
callback): *Heart*, *Save for later*, *Not for us*, *Something's off with this card* (wrong / assumes / dull →
`flag`). *Not for us* asks `confirmDialog` "Set this card aside for good? Nobody is told who did." and then
runs the set-aside rule (section 4.7).

**Review (async only)**: after the last question, a list of rows "You: Something noodly · Your guess: Just
toast" (skipped rows read "Skipped"). Tap a row to edit it. Footer: `SealButton` "Seal the bubble".

Drafts are saved as I go (section 5.4), so leaving and returning restores my place on any of my devices.

States: *loading* shows a `Skeleton` card. *Missing or archived session*: `EmptyState` "That round has drifted
off." with a button to the lobby. *Every question set aside*: "This round was set aside. Fresh one?" with a
start button (and the creator's client withdraws the session if the partner has sealed nothing).

### 3.3 Round — sealed view

Shown when I have sealed everything and something is not yet revealed.

- A large `SealedBubble state="mine"`; headline "Sealed and floating."
- `WaitingPanel` actions: *Bank another round* (only if `canBank`), *Write an "ask me this"*, *Visit the reef*.
- **Change my answers**: visible only while the partner has sealed nothing in this session; unseals my steps
  and returns to the review with my answers restored as drafts.
- If a reveal becomes available while this view is open, the bubble wobbles and the headline becomes "Ready to
  pop." with a **Pop it** button (no automatic jump).
- Offline: sub-line "It'll pop the moment you're back online."

### 3.4 Round — reveal view

A **tile strip** sits under the header for the whole reveal: one tile per guess (Both Ways: two per question;
About Us: one per question). Tile states: *waiting* (dim outline), *in sync* (glowing shell icon), *new
discovery* (sprout icon), *shared* (dot), each with an accessible label.

Both Ways shows **two beats per question**. Beat order is the same on both phones: with `m0`, `m1` the two
member ids sorted ascending, even-numbered questions show "About m0" first, odd-numbered show "About m1" first.

Each beat:

- Heading "About {subject name}" (or "About you"), then the question text in small type. For a bottle:
  `PromptCard from={author}` so it reads "A bottle from {author}".
- `RevealStage me partner left right verdict caption`:
  - when the subject is my partner: left (me) = "Your guess" + label; right = "{partner}'s answer" + label +
    note in quotes;
  - when the subject is me: left = "Your answer" + label + note; right = "{partner}'s guess" + label.
- Verdict and caption by result (section 4.5): in sync → `verdict="twin"`, "In sync."; new discovery →
  `verdict="discovery"`, "New discovery."; shared (no guess was made) → `verdict="none"`, "Now you know.".
- A chip "+1 {area title}" flies to the tile strip.
- **Next** (primary, thumb zone). After the second beat of a question, if both partners gave the same answer
  about themselves, an inline `HostLine` shows `barnacle.line('twin', seed)` under the stage ("Twin Tide").

About Us shows **one beat per question**: left = my answer, right = the partner's; same answers →
`verdict="twin"`, "Twin Tide."; different → `verdict="split"`, "Two tellings."; only one answered →
`verdict="none"`, "Now you know.".

A question both partners skipped, or one that was set aside, has no beat.

After the last beat, **one follow-up** (stage-kit `FollowUp`) on my most surprising discovery (section 4.8):
text from the card's `followUps[0]`, else "Ask them: what's the story there?". *Tell me later* adds it to the
shared story queue; *We're talking* opens `TalkingOverlay`. Then the summary.

In live pace a single question's beats are shown as soon as that question is revealed; the follow-up appears
only after the final question.

### 3.5 Round — summary view

`SummaryCard`:

- title: "Into the reef"
- lines (shared totals only, never per person):
  - Both Ways: "3 new discoveries · 7 in sync" and "10 pieces of coral added"; plus "Twin Tide on 1" if any.
  - About Us: `matchLine(twins, compared)` (for example "You matched on 3 of 5") and "5 pieces of coral added".
- `splits`: every discovery in question order, `label` = "{subject name} · {reef label}", `a` = "Guess: …",
  `b` = "Answer: …" (About Us: `label` = reef label, `a` and `b` = the two tellings with names).
- `rewards` from `finishPlay`.
- children: chips for each area that grew ("Comforts +2"), with a "branching out" style note when an area
  crossed a growth stage.
- primary **See the reef**; secondary **Another round** (or **Back to the evening** when launched).

If `deck.justCompletedCycle` is true, show deck-kit's `DeckCompleteCeremony` once before the summary (the deck
kit pays and posts the feed line itself; never call play-kit's `rewardDeckComplete`).
Offline at the summary: the card shows, with "Shells arrive when you're back online" in place of rewards.

### 3.6 Discovery Reef (`/reef`)

Purpose: the meta-game. A persistent shared picture of what the two of you have found out.

- Header line (shared totals, section 4.9): "64 pieces · 41 in sync · 23 new discoveries".
- **Reef scene**: one SVG (logical 360 × 520) with a seabed and ten coral clusters, nine around the edge and
  **Us** in the centre front. Each cluster is a `<button>` of at least 88 × 88 px with its title and count
  beneath. Clusters with fresh growth (a coral revealed in the last 10 minutes) carry a "+2" badge and their
  new pieces sprout on arrival.
- A toggle **Scene | List**: the list shows the same ten areas as `ListRow`s with count and growth-stage name.
  The list is also what a screen reader gets (the scene is `aria-hidden`, the list is always in the DOM).
- If I have reveals I have not watched, a strip at the top: "Bubbles are waiting to pop" linking to the oldest.
- Empty: bare rocks, `HostLine` "Nothing here yet. One round and the first coral takes root.", button **Start a
  round**.

### 3.7 Reef area (`/reef/:area`)

- Title and one-line blurb of the area, a large drawing of its coral, growth-stage name.
- `SegmentedControl`: **About {partner}** (default) | **About you**. The Us area has no tabs.
- Rows, newest first: reef label; the answer in bold; the note in quotes if any; a meta line with the date
  (`formatDay(at)`), a badge **New discovery** (sprout icon) or **In sync** (shell icon) or nothing for
  "shared", and a small "Bottle" tag for custom questions. Us rows show both tellings with names, and a **Twin
  Tide** or **Two tellings** badge.
- Tap a row (or arrive at `/reef/:area/:coralId`) → detail `Sheet`: label, answer, note, "{name} guessed: …",
  date, "Earlier: … · March 2026" when a previous answer exists, and two actions: **Tell me later** (adds "The
  story behind '{answer}' ({reef label})" to the story queue, `owedBy` the subject) and **Return to the sea**
  (remove; available to the subject of an about-me coral, to either partner for Us; `confirmDialog` first).
- Corals from a session whose reveal I have not watched are never shown here; they render as one row "A bubble
  is waiting to pop" that links to the round.
- Empty tab: `EmptyState` "No coral here yet. It grows from {area title} questions."
- Unknown area id or removed coral id: fall back to `/reef` with toast "That coral went back to the sea."

### 3.8 Bottles (`/bottles`)

- Explainer: "Write a question about you, with your own answers. It drifts into a future round and your otter
  has to guess."
- deck-kit `BottleEditor slot={bottleSlot('party-know-you.questions')!}` (section 5.6).
- "Yours, still drifting": `useCustomCards('party-know-you.questions').mine` with edit
  (`BottleEditor editId`) and remove; and
  "{partnerWaiting} from your otter, sealed" as a count only.
- Empty: "No bottles yet. Try: 'The film I've rewatched most?'"

---

## 4. Rules and mechanics

### 4.1 Vocabulary used in the rules

- `m0`, `m1`: the two member ids sorted ascending. Every ordering rule uses these so both phones agree.
- **Subject**: the person an answer is about. **Guesser**: the other partner.
- **Live steps**: the session's steps minus those set aside (4.7).
- `OptId = 'a' | 'b' | 'c' | 'd'` in authored order (options are not shuffled).

### 4.2 Answers, guesses, notes

```ts
interface KyPick { opt: OptId | 'other'; text?: string }
```

- An **answer** is one of the options, or `{ opt: 'other', text }` with 1 to 40 characters after trimming.
- A **guess** is one of the options or `{ opt: 'other' }` with no text ("Something else").
- A **note** is optional, at most 80 characters, attached to an answer only.
- **Skip** seals `answer: null` with no guess and no note.

Equality, used for every comparison in the module:

```ts
samePick(x, y) =
  x.opt === y.opt &&
  (x.opt !== 'other' || !x.text || !y.text || closeEnough(x.text, y.text))   // play-kit closeEnough
```

So a guess of "Something else" against a typed answer is **in sync** ("you knew none of these fit"), and two
typed answers match only when their text is close enough.

### 4.3 Dealing a round (creator's phone only)

Two decks (section 5.5): `party-know-you.questions` for Both Ways and `party-know-you.us` for About Us. Deck-kit
applies Tonight, fences, heat cap, needs, never-repeat and the 1-in-8 bottle rate.

**Swim cards** (depth 3) are dealt only when `useMutualOptIn('party-know-you.swim').active` is true. Each
partner flips only their own switch in the lobby menu ("Swim cards: count me in"); the partner's switch is
never rendered. Once `party-know-you.rounds` holds three documents, a one-time card on the lobby asks "Fancy the occasional deeper question? Swim
cards join only when you both say yes, and nobody sees who said what." with **Count me in** and **Staying in
the Wade**; either answer sets `party-know-you.swimAsked`. There are no Dive cards and no heat above Flirty in
this module, so sessions are never `quiet`.

Algorithm for a round of `n` questions:

1. `wantSwim = swim.active && n >= 4 && deck.remaining({ depth: [3, 3] }) > 0`.
2. `light = await deck.deal(wantSwim ? n - 1 : n, { depth: [1, 2], include: { custom: true } })`.
3. `deep = wantSwim ? await deck.deal(1, { depth: [3, 3], include: { custom: false } }) : []`.
4. If `light.length + deep.length < 2`: do not create a session; show "The tide's out on this deck for now."
   with *Try the other mode* and *Write an "ask me this"*. A count of 2 or more but below `n` plays a shorter
   round.
5. `steps = arrangeSteps([...light, ...deep])` (pure): stable sort by depth ascending; a depth-3 card moves to
   index `length - 2`; a bottle (`source === 'custom'`) at index 0 swaps with index 1.
6. `createSession({ moduleId, mode, pace, reveal, config, steps, autoNotify: false })` (section 5.3).
   `autoNotify: false` because this module sends its own notices (4.4); without it the kit sends a second set.
   Check `useModuleSessions(…).canBank` before dealing, and treat `PartyError('bank-full')` as the full raft.

Dealing marks cards seen. A withdrawn round does not return its cards; they come back in the second tide.

### 4.4 Sealing

- **Async**: answers live in my private draft until **Seal the bubble**, which calls `seal` once per live step
  (`seal(answer, { prediction, note })`, or `seal(null)` for a skip) and `seal(null)` for every set-aside step,
  then clears the drafts. Sealing is optimistic and works offline.
- **Live**: each question is sealed on its own from sub-step 2 (sub-step 1 in About Us).
- My own sealed answers are read from `useSealedAll(id).mine`. In a per-session round `session.sealed[me]` stays
  empty until the last step is sealed, and play-kit commits the whole pack with that last `seal`.
- **Change my answers** is allowed only while `session.sealed[partnerId]` is empty: `unseal()` every step,
  copy my entries back into drafts.
- After my final seal: if the partner has not sealed everything, `notifyPartner(session, 'waiting', …)`; if my
  seal completed the round and the partner's presence is not inside this session,
  `notifyPartner(session, 'reveal', …)` (texts in section 7). Never a second notification for the same session.
- Creating a live round while the partner's presence is outside this module sends one
  `notifyPartner(session, 'invite', …)`.

### 4.5 Resolving a question (pure, `rules.ts`)

Inputs per live step: `E0`, `E1`, the two sealed entries (either may be missing or have `answer: null`).
Use play-kit `comparePairs(entries(m0), entries(m1), samePick)` and `tally` for the counting, then map to the
module's own result type; where the kit's treatment of `null` differs, the table below wins and is covered by
unit tests.

**Both Ways**: two directions per step. For subject S and guesser G:

| S's answer | G's guess | Result | Coral for S | Counts as |
|---|---|---|---|---|
| present | present, `samePick` | `insync` | yes, `known: true` | 1 answer, 1 in sync |
| present | present, different | `discovery` | yes, `known: false` | 1 answer, 1 discovery |
| present | absent (G skipped the question) | `shared` | yes, `known` unset | 1 answer |
| `null` or missing | anything | `void` | no | nothing |

Twin Tide for the step: both answers present and `samePick(E0.answer, E1.answer)`.

**About Us**: one result per step.

| Answers present | Result | Coral (one per question) | Counts as |
|---|---|---|---|
| both, `samePick` | `twin` | yes, `twin: true` | 2 answers, 1 in sync, 1 Twin Tide |
| both, different | `tellings` | yes, `twin: false` | 2 answers, 1 discovery |
| one | `shared` | yes, one view | 1 answer |
| none | `void` | no | nothing |

Round totals (all shared, never per person): `answers`, `pieces` (coral documents produced), `inSync`,
`discoveries`, `twins`, and `areas: Record<AreaId, number>` (pieces per area).

### 4.6 Which view a round shows (pure, `nextView`)

```ts
type View = { kind: 'answer'; step: number } | { kind: 'review' } | { kind: 'reveal'; step: number }
          | { kind: 'sealed' } | { kind: 'summary' };
nextView(s: { live: number[]; perStep: boolean; sealedMine: Set<number>; drafted: Set<number>;
              revealed: Set<number>; watched: Set<number> }): View
```

Evaluated on mount, after a seal, after a reveal beat pair finishes and after "Pop it", in this order:

1. The lowest live step that is revealed and not watched → `reveal`.
2. Per-step: the lowest live step I have not sealed → `answer`.
   Per-session: the lowest live step neither sealed nor drafted → `answer`; else if any live step is unsealed
   → `review`.
3. Every live step revealed and watched (or no live steps) → `summary`.
4. Otherwise → `sealed`.

Consequences: in live pace, if I seal question 2 before my partner, I move straight on to question 3; when
question 2 pops while I am answering, a chip "Bubble ready" appears in the header and tapping it (or finishing
the current question) shows that reveal. I am never pulled out of an answer mid-tap.

A step is **watched** when both of its beats (or its single beat) have been shown: add it to
`watched` in my private document and call the kit's `markWatched()`.

### 4.7 Set-aside, fences and comfort

A step is **set aside** when a document `party-know-you.aside/{sessionId}.{step}` exists. Set-aside steps are
not shown, not counted, never resolved and never written to the Reef, on either phone, even if someone had
already sealed an answer for them. Nothing in the UI says who set a card aside; the round simply reads "4
questions".

A step is set aside when:

- a partner chooses **Not for us** in the card menu (the client also calls `deck.retire(cardId)`); or
- on opening a round, `deck.resolve` returns `source: 'resting'` for a step that is not revealed yet. That is the
  deck kit's one answer for a card fenced or retired by *either* partner, a removed bottle or a heat change
  since the round was dealt; it carries no card text and never says why. The write is silent.

A step that turns `resting` **after** it was revealed is simply left out on this phone: no beat, no coral written
from here, no `aside` document (coral already grown stays).

Housekeeping: if I had already sealed a non-null answer for a step that becomes set aside and the partner has
not sealed that step, my client silently unseals and re-seals it as `null`. Set-aside writes are ignored for
steps already revealed.

### 4.8 The follow-up: "most surprising" discovery (pure, `pickSurprise`)

Candidates: for Both Ways, the discoveries where I was the guesser; for About Us, the `tellings` steps.
Score each: `+3` if the subject's answer was "Something else"; `+2` if it has a note; `+depth` of the card
(1 to 3); `+1` if my guess equalled my own answer to the same question. Highest score wins; ties go to the
lowest step index. If I have no candidates, use the partner's highest-scoring `insync` or `shared` answer that
was typed or noted, with the text "You called it. Ask for the story anyway." If there is still nothing, no
follow-up is shown.

### 4.9 The Reef

**Areas** (the `category` of every card; ten, fixed):

| id | Title | Covers | Coral form (drawn in code) |
|---|---|---|---|
| `food` | Tastes | food, drink, cooking, cravings | plate coral: stacked discs |
| `comforts` | Comforts | rest, soothing, being looked after | bubble coral: soft domes |
| `childhood` | Small Days | being young, school, early loves | staghorn: branching |
| `habits` | Everyday | routines, mornings, quirks | tube coral: pipes |
| `favourites` | Favourites | films, music, places, seasons, things | sea fan |
| `peeves` | Pet Peeves | tiny annoyances about the world | thorn coral: short spikes |
| `dreams` | Dreams | wishes, someday plans, what-ifs | sea whip: tall and reaching |
| `fears` | Brave Spots | fears large and small, what takes nerve | brain coral: grooved dome |
| `play` | Play | games, humour, hobbies, mischief | finger coral: wavy fingers |
| `us` | Us | the two of you | twin anemone in the two otters' colours |

Bottles have no area of their own (5.6): they grow in `favourites` with the "Bottle" tag.

**One coral per (subject, question).** Coral id: `{subject}.{cardId}` where subject is a member id for
about-me answers and the literal `us` for About Us. A later answer to the same question (second tide) replaces
the coral and keeps the previous answer in `prev`.

**Writing coral** (`ensureCoral(sessionId)`): run by every device when it first enters the reveal of a step
(per-step) or of the session (per-session). For each resolved result that produces coral: if a coral document
with that id already has this `sessionId`, or an `at` that is not older, do nothing; otherwise `db.set` the document from section 5.2, with
`at = max(sealedAt)` of that step's two entries and `prev = { text, at }` taken from the document being
replaced (none if that document is missing or `removed`). The
content is a pure function of the entries, so both phones write identical documents; plain writes, no
compare-and-set.

**Visible coral** (for one viewer): not `removed`, and its `sessionId` is not among the sessions in my
`toReveal`. The Reef, the lobby count and all totals use visible coral only, so the Reef never spoils a reveal.

**Totals** (derived from visible coral, never stored): `pieces` = count; `inSync` = about-me coral with
`known === true` plus Us coral with `twin === true`; `discoveries` = about-me coral with `known === false`
plus Us coral with two views and `twin === false`.

**Growth** per area, from its piece count `c`:

| `c` | Stage | Name shown |
|---|---|---|
| 0 | 0 | bare rock |
| 1–3 | 1 | first shoots |
| 4–8 | 2 | taking hold |
| 9–15 | 3 | branching out |
| 16–24 | 4 | thriving |
| 25+ | 5 | in full bloom |

Each area has **24 slots** (position, angle, length and tint fixed by `rng('ky-reef-' + areaId)` from the Game
kit); slots fill in order as `c` rises. Beyond 24 pieces one small fish joins that area per 8 further pieces,
at most 5. Every piece looks the same whether it came from a guess that landed or a discovery.

**Remove ("Return to the sea")**: `db.merge` the coral to `{ removed: true, answer: null, note: null,
guess: null, views: null, prev: null }`. It is a marker, not a delete, so the partner's later `ensureCoral`
for the same session does not recreate it.

### 4.10 Keepsakes

Each discovery is saved once as a play-kit keepsake of kind `discovery`. The keepsake is a pointer back into
the Reef; this module stores nothing else outside its own collections.

`keepDiscoveries(sessionId)` runs on a device when it enters the reveal, after `ensureCoral`:

- Both Ways: for each `discovery` where **I am the guesser**, save one keepsake (the learner saves it, so it
  can never spoil the learner's own reveal).
- About Us: for each `tellings` step, **`m0` only** saves one keepsake, whose preview holds the question and
  not the answers.
- Save with `saveKeepsake(k, { id, announce: false })` and the deterministic id
  `kyk.<sessionId>.<step>.<a|b|u>` (`a` = the subject is `m0`, `b` = `m1`, `u` = Us). A second save with the same
  id returns the first keepsake, so a crash or a reload cannot duplicate one. `announce: false` keeps a round
  with six discoveries from writing about it in the feed.
- `kept` in my private document is then only a shortcut that saves pointless calls.
- **Return to the sea** also calls `removeKeepsake(id)` for the coral's keepsake; `kept` stops it coming back.

Shapes: section 5.7.

### 4.11 Settling a round, and launch from Moonpath

**`settle(sessionId)`** runs when I reach the summary, and again from the lobby for any recent session I have
fully watched but not settled (so a summary seen offline settles later):

1. If my private document has `settled`, show those rewards and stop.
2. Claim the round: `db.set('party-know-you.rounds', sessionId, roundDoc, { ifRev: 0 })`.
   - success → I am the **claimer**;
   - `ConflictError` → I am the claimer only if the existing document's `committedBy` is me (a retry);
   - `OfflineError` → stop and retry when `useConnection().online` becomes true.
3. `finishPlay(session, input)` with:
   - `tier`: `'standard'` when the round resolved 4 or more questions with both partners answering at least
     one; `'quick'` for 2 or 3; `'none'` otherwise;
   - `outcome: { kind: 'shared' }`; `participants`: members with at least one non-null answer;
   - `summary`: the round totals; `summaryLine`: "3 new discoveries, 7 in sync" (About Us: the `matchLine`);
   - `stats` and `feed`: **claimer only** (section 7); everyone else passes neither;
   - no `keepsake` (handled in 4.10).
4. Merge `settled: { shells, pearls, bondXp, capped }` into my private document.

Rewards are therefore granted once per partner (play-kit's idempotency per session and member), and shared
stats and the feed moment exactly once per round.

**Launch.** When `usePartyEntry()?.launch` is set (`launch` below):

1. `mode = launch.mode ?? 'both-ways'`; `n = clamp(launch.rounds ?? 3, 2, 7)`.
2. Both phones call `ensureHandoffSession(launch, make)`; `make` deals `n` questions and returns the
   `createSession` input with `pace: 'live'`, `reveal: 'per-step'`, `autoNotify: false`. The kit lets one phone
   deal and brings both into that session.
3. Go to `/s/:id` (replace) with no lobby. The summary's secondary button is **Back to the evening**, and after
   `settle` the screen offers navigation to `FinishResult.returnTo`.
4. `launch.filter`, if present, is merged into the deal filter (depth is still capped by the Swim rule).

### 4.12 One-phone (later; play-kit's flag is off in v1, so do not build it now)

`PassThePhone to={m0}` → `m0` answers every question (both sub-steps) → `PassThePhone to={m1}` → `m1` does the
same → the reveal runs from the in-memory entries with the same pure functions → coral and keepsakes are
written by this one device (keepsake rule: this device saves all of them) → `settle` as claimer. No drafts, no
private documents, no banking.

---

## 5. Data model

Member ids, `LocalDay`, `DeepLink` come from the platform. Timestamps are `now()` epoch milliseconds.

### 5.1 Collections owned by this module

| Collection | Doc id | Visibility | Written by | Write style |
|---|---|---|---|---|
| `party-know-you.coral` | `{subject}.{cardId}` | shared | any device at reveal | plain `set` (idempotent content); `merge` for remove |
| `party-know-you.rounds` | `{sessionId}` | shared | the claimer | **compare-and-set create** (`ifRev: 0`) |
| `party-know-you.my` | `{sessionId}.{memberId}` | **private** to its author | its author | plain `merge` |
| `party-know-you.aside` | `{sessionId}.{step}` | shared | either partner | plain `set` |

Used through kit APIs only (never written directly): `party-play-kit.sessions`, `.entries`, `.keepsakes`,
`.storyQueue`, `.handoffs`; `party-deck-kit.seen`, `.cycles`, `.marks`, `.custom`, `.fenceUnion`.

Settings: `useMutualOptIn('party-know-you.swim')`; `useMySetting('party-know-you.swimAsked', false)`;
`useMySetting('party-know-you.reefList', false)`; `useMySetting('party-know-you.lastMode', 'both-ways')`;
`useMySetting('party-know-you.lastLength', 5)`.

No realtime channel traffic. Presence is read only (`usePresence()`), never extended: who is "thinking" is
inferred from presence plus the session's `sealed` map.

### 5.2 Document shapes

```ts
type AreaId = 'food' | 'comforts' | 'childhood' | 'habits' | 'favourites' | 'peeves' | 'dreams' | 'fears'
            | 'play' | 'us';
type OptId = 'a' | 'b' | 'c' | 'd';
interface KyPick  { opt: OptId | 'other'; text?: string }
/** What the Reef shows: the option label or the typed text, captured at reveal time. */
interface KyShown { opt: OptId | 'other'; text: string }

interface KyCoral {                       // party-know-you.coral
  v: 1;
  area: AreaId;
  family: 'me' | 'us';
  cardId: string; cardRev: number;
  q: string;                              // the card's reef label, captured at reveal time
  subject: string;                        // member id, or 'us'
  sessionId: string; step: number;
  at: number;                             // max(sealedAt) of the step's entries
  custom?: { authorId: string };          // bottle
  // family 'me'
  answer?: KyShown | null;
  note?: string | null;
  guess?: KyShown | null;                 // the partner's guess; absent when none was made
  known?: boolean;                        // true = in sync, false = new discovery, unset = shared
  // family 'us'
  views?: Record<string, { opt: OptId | 'other'; text: string; note?: string }> | null;   // by member id
  twin?: boolean;                         // set only when both views exist
  prev?: { text: string; at: number } | null;   // the answer this coral replaced (Us: "A / B" joined)
  removed?: boolean;
}

interface KyRound {                       // party-know-you.rounds — claim + history row
  v: 1;
  mode: 'both-ways' | 'about-us';
  committedBy: string; committedAt: number;
  questions: number;                      // live steps resolved
  totals: { answers: number; pieces: number; inSync: number; discoveries: number; twins: number };
  areas: Partial<Record<AreaId, number>>;
}

interface KyDraft { answer: KyPick | null; prediction?: KyPick; note?: string }   // answer null = skip
interface KyMine {                        // party-know-you.my — private
  v: 1;
  drafts: Record<string, [KyDraft] | null>; // key = step index; set to null to clear. Boxed in a one-item array:
                                          // a merge patch would drop the `answer: null` of a skip
  watched: number[];                      // replaced whole on each update (single writer)
  kept: Record<string, true>;             // coral ids whose keepsake I saved (shortcut, see 4.10)
  settled?: { shells: number; pearls: number; bondXp: number; capped: boolean };
}

interface KyAside { cardId: string }      // party-know-you.aside
```

`KyMine` is created with `db.merge(coll, id, patch, { private: true })`.

### 5.3 Session and entry generics (play-kit)

```ts
interface KyConfig { v: 1; family: 'me' | 'us'; length: number; swim: boolean }
interface KyStep   { cardId: string; source: 'pack' | 'custom' | 'ours' | 'saved' | 'wildcard' | 'reask'; authorId?: string }
type KySummary = KyRound['totals'] & { areas: KyRound['areas'] };

type KySession = PartySession<KyConfig, KyStep, KySummary>;
// mode: 'both-ways' | 'about-us'; pace 'async' + reveal 'per-session', or pace 'live' + reveal 'per-step'
// entries: useSealedStep<KyPick, KyPick>(sessionId, step)  → seal(answer, { prediction, note })
//          About Us passes no prediction.
```

Cards are turned back from ids with `deck.resolve(steps.map(s => s.cardId))`; `source: 'resting'` entries are
handled in 4.7 and never rendered.

### 5.4 What is private, what uses compare-and-set, what is ephemeral

- **Private / sealed**: play-kit entries (sealed until the reveal policy is met; the kit owns the mechanism);
  `party-know-you.my` (drafts, watched, kept, settled).
- **Compare-and-set**: only the `rounds` claim (`ifRev: 0`). It needs the server; on `OfflineError` settle
  later.
- **Plain optimistic writes**: coral, aside, drafts, all kit calls for sealing.
- **Ephemeral**: none.

### 5.5 Decks

```ts
interface KyQuestion {
  family: 'me' | 'us';
  text: string;                 // the question, second person, at most 90 characters
  reef: string;                 // noun-phrase label for the Reef, at most 48 characters, no "you/your/my"
  area?: AreaId;                // bottles only: the kit sets a bottle's `category` itself ('bottle')
  options: string[] | 'who';    // bundled: exactly 4, each at most 28 characters. 'who' (About Us only) =
}                               //   [name of m0, name of m1, 'Both of us', 'Neither of us'] as a, b, c, d
type KyCard = Card<KyQuestion>; // category is required and is an AreaId; depth 1..3; heat 0..1

export const meDeck = defineDeck<KyQuestion>({
  id: 'party-know-you.questions', title: 'Both Ways',   // the id in deck-kit's BOTTLE_SLOTS
  packs: [{ id: 'ky-me-core', title: 'About you', blurb: 'Nine corners of a person.', kind: 'core',
            maxHeat: 1, count: 240, load: () => import('./content/me').then(m => m.ME_CARDS) }],
  custom: { maxLen: 140, rate: 8, fromCustom: bottleToCard },
  spacing: { noRepeatCategory: true },
});
export const usDeck = defineDeck<KyQuestion>({
  id: 'party-know-you.us', title: 'About Us',
  packs: [{ id: 'ky-us-core', title: 'About the two of you', blurb: 'Same question, two tellings.',
            kind: 'core', maxHeat: 1, count: 60, load: () => import('./content/us').then(m => m.US_CARDS) }],
  spacing: { noRepeatCategory: false },
});
```

Two decks, not one, so each has its own never-repeat cycle and second tide. `./content/me.ts` re-exports the
nine per-area files so writers can work in parallel.

### 5.6 Bottles ("ask me this")

The slot ships in deck-kit: `bottleSlot('party-know-you.questions')`, a question of up to 140 characters and the
fields `o1` to `o4` (40 characters each; the first two required). There is no area field.

`bottleToCard(c: CustomCard): KyCard` → `{ id: c.id, family: 'me', text: c.text, reef: c.text.replace(/\?$/, '')
.slice(0, 48), options: [o1..o4].filter(non-empty), area: 'favourites', depth: 1, heat: 0 }`. Everywhere a card's
area is needed use `card.area ?? card.category`. Options may be 40 characters here (bundled cards: 28), so the
stacked rows wrap to two lines. The writer phrases the question about themselves ("What would I order…?"): show
it under the eyebrow "A bottle washed up" and, in sub-step 1, with the caption "Answer it for yourself."
A dealt bottle plays both ways like any other question: both partners answer about themselves and guess.

### 5.7 Keepsake shapes

```ts
// Both Ways discovery; saved by the guesser
{ moduleId: 'party-know-you', kind: 'discovery',
  title: clip(`${subjectName}: ${coral.q}`, 60),                 // "Sam: Rough-day comfort food"
  by: [subjectId, guesserId],
  preview: { text: clip(note ? `${answerText} · “${note}”` : answerText, 140), glyph: '🪸' },
  link: link('party-know-you', `/reef/${coral.area}/${coralId}`) }

// About Us, two tellings; saved by m0
{ moduleId: 'party-know-you', kind: 'discovery',
  title: clip(`Two tellings: ${coral.q}`, 60), by: [m0, m1],
  preview: { text: 'Two answers to one question. Open the reef to see both.', glyph: '🪸' },
  link: link('party-know-you', `/reef/us/${coralId}`) }
```

`clip` cuts to that many code points; `saveKeepsake` throws on a longer title (60) or text (140).

### 5.8 Catalog entry (shipped in play-kit's `PARTY_CATALOG`; the shipped row wins)

```ts
{ id: 'party-know-you', title: 'Know Your Otter', glyph: '🪸',
  pitch: 'Answer for you, guess for them, and grow a reef out of everything you find.',
  family: 'quiz', minutes: [1, 6], paces: ['async', 'live', 'one-phone'], best: 'both',
  quick: { label: 'Quick dip', mode: 'both-ways', rounds: 2 },
  embed: { modes: ['both-ways', 'about-us'], defaultRounds: 3 },
  solo: false, priority: 1 }
```

`feature.ts`: `id: 'party-know-you'`, `title: 'Know Your Otter'`, `tagline: 'Guess each other, grow a reef'`,
`icon: '🪸'`, `keywords: ['quiz', 'guess', 'know me', 'reef', 'questions']`, `order: 20`, `needsPartner: false`.

---

## 6. Content needed

### 6.1 Quantity and distribution (v1 minimum: 300 cards)

**`party-know-you.questions`: 240 cards**, ids `kym-0001` to `kym-0240`, one file per area:

| Area | Cards | Splash | Wade | Swim |
|---|---|---|---|---|
| food | 28 | 18 | 9 | 1 |
| comforts | 26 | 9 | 12 | 5 |
| childhood | 26 | 11 | 12 | 3 |
| habits | 28 | 17 | 10 | 1 |
| favourites | 30 | 19 | 10 | 1 |
| peeves | 24 | 14 | 9 | 1 |
| dreams | 28 | 9 | 12 | 7 |
| fears | 22 | 5 | 10 | 7 |
| play | 28 | 16 | 10 | 2 |
| **Total** | **240** | **118** | **94** | **28** |

**`party-know-you.us`: 60 cards**, ids `kyu-0001` to `kyu-0060`, all `category: 'us'`: 24 Splash, 28 Wade,
8 Swim. At most 20 use `options: 'who'`. At most 20 carry `needs: ['shared-history']`; the rest work for a
couple of any age (habits together, wishes, "who would"), so a new Raft still has a full About Us deck.

Every card also carries: `heat` 0 (at most 10% may be 1, Flirty), `mood` (1–2), `minutes: 1`, `topics` where a
fence applies (expect roughly one card in eight: `family` in childhood, `health` in comforts and fears, `work`
and `money` in dreams, `body`, `alcohol`, `faith`, `kids` only when truly needed), `setting` only when the
question does not work apart, and 0–1 `followUps` (a short spoken prompt, at most 60 characters).

### 6.2 Writing rules (in addition to overview 6.1)

- **Stem** in the second person, at most 90 characters, one idea. It is read twice by each person, once for
  themselves and once as a guess, so it must make sense with "Your guess for Sam" above it.
- **Reef label**: a noun phrase with no pronoun that reads well in a list after a name: "Sam · Rough-day
  comfort food".
- **Four options** that are four different *kinds* of person, not a scale from good to bad; all plausible, all
  kind to choose. No joke option nobody would pick, no "all of the above", no "something else" (the UI adds
  it). Options of similar length; none above 28 characters.
- Options must not presuppose drinking, money, living together, kids, living parents, faith or ability. Money
  fantasies use "costs covered" framing.
- **Pet peeves are about the world**, never about the partner. **Fears** stay everyday to moderate; nothing
  that asks anyone to revisit harm.
- **About Us** asks for memories, habits, wishes and appreciations; never faults, never a ranking of one
  partner below the other. "Who would" questions flatter whichever name is picked.
- No answer is "correct". No option reveals a diagnosis or a type.
- Facet spread inside each area: mix past, present, future and hypothetical lenses; the lint's stem quota (no
  three-word opening above 4% of a deck) applies.

### 6.3 Original examples (tone-setters; the builder writes the full set)

About me:

| id | area · depth | text | options | reef |
|---|---|---|---|---|
| kym-0001 | food · 1 | Rough day. What lands on your plate? | Something noodly / Something fried / Something sweet / Honestly, just toast | Rough-day comfort food |
| kym-0031 | comforts · 2 | You're run down. What helps most? | Being fussed over / Being left in peace / A blanket and a screen / Carrying on as usual | What helps when run down |
| kym-0058 | childhood · 1 | Which was most you at about nine? | Halfway up a tree / Nose in a book / Running the whole game / Quietly inventing things | Self at about nine |
| kym-0085 | habits · 1 | The alarm goes off. Then what? | Up at once / One snooze, then up / Negotiations begin / What alarm? | When the alarm goes off |
| kym-0112 | favourites · 1 | Pick your weather. | Bright and crisp / Rain on the window / Warm evening air / A proper thunderstorm | Favourite weather |
| kym-0142 | peeves · 1 | Which tiny thing gets to you fastest? | People stopping in doorways / A wobbly table / Unskippable intros / A dripping tap | Fastest tiny annoyance |
| kym-0166 | dreams · 2 | A year off, costs covered. What's the plan? | Go, and keep going / Finally make that thing / Learn something from scratch / Rest. Properly. | A year off, costs covered |
| kym-0195 | fears · 2 | Which would you most like to dodge? | Speaking to a full room / Phoning a stranger / Deep water / Being late for something big | The thing to dodge |
| kym-0214 | play · 1 | Game night. Which player are you? | In it to win it / Here for the snacks / Reading the rules aloud / Gleefully causing chaos | Game-night style |
| kym-0044 | comforts · 3 | When you're low, what do you want from people close to you? | Company, no questions / A plan and a nudge / Space, then a hug / A good distraction | What helps when low |

Tags on the examples: kym-0031 and kym-0044 carry `topics: ['health']`; kym-0044 has `followUps: ['What does
that look like on a real Tuesday?']`.

About us:

| id | depth | text | options | reef |
|---|---|---|---|---|
| kyu-0001 | 1 | Our best kind of evening in? | Cooking something ambitious / Screen, sofa, snacks / Games and trash talk / Side by side, own projects | Best evening in |
| kyu-0007 | 1 | Who's more likely to befriend a stranger's dog? | `who` | Befriends a stranger's dog |
| kyu-0015 | 2 | How did our first real conversation feel? | Easy from the first minute / Nervous, in a good way / Funny more than anything / A slow burn | First real conversation |
| kyu-0022 | 2 | Where do we work best as a team? | In a kitchen / On the road / Fixing or building something / Talking a problem through | Where we click as a team |
| kyu-0030 | 1 | Who'd last longer without their phone? | `who` | Lasts longer without a phone |
| kyu-0048 | 3 | When things get hard, what do we do best for each other? | Make each other laugh / Listen without fixing / Lighten each other's load / Stay close and quiet | What we do best in hard times |

### 6.4 Other bundled text

- Area titles and blurbs (table in 4.9) and growth-stage names.
- About 30 UI strings (section 3) and four how-it-works lines.
- No Barnacle lines of its own: uses `barnacle.line('welcome' | 'twin' | 'discovery' | 'deck-done' | 'skip')`.

### 6.5 Content tests (`content.test.ts`)

`lintDeck(cards, { textOf: c => c.text })` returns no issues for each deck, plus module checks: ids unique and
matching `kym-\d{4}` / `kyu-\d{4}`; `family` matches the deck; `category` is a valid area (`us` only in the Us
deck); exactly four distinct options (compared with `normalizeGuess`) or `'who'` (Us deck only); option and
label length limits; reef label has no "you", "your", "my" or "our"; depth at most 3; heat at most 1; per-area
counts within ±2 of the table; at most 20 `'who'` and at most 20 `shared-history` cards.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

All through `finishPlay` and `notifyPartner`; this module never calls platform rewards, feed or notifications
directly.

**Rewards** (per partner, once per round, via `settle`): tier `standard` for a round of 4 or more resolved
questions, `quick` for 2 or 3, `none` below that. Outcome `shared`. Eligible for the domain's **Pair Pearl**
(first party session of a local day that both took part in; play-kit decides). Deck completion Bond XP and its
feed line are the deck kit's own business. Never rewarded: guesses that land, notes, typed answers, not skipping.

**Notifications** (play-kit enforces one per module per recipient per local day and batching):

| When | Kind | Text |
|---|---|---|
| I seal a round the partner has not sealed | `waiting` | "A round of Know Your Otter is floating on the Sandbar." |
| My seal completes a round and the partner is not in it | `reveal` | "Bubbles popped in Know Your Otter. Come and see what surfaced." |
| I start a live round and the partner is not in the module | `invite` | "A live round of Know Your Otter is open on the Sandbar." |

No reminders, no text about anyone being slow, no answer text in any notification.

**Activity feed** (claimer only, at most one per round, first matching rule; never any answer text):

1. The Raft's first settled round: "planted the first coral on the Discovery Reef" (`finishPlay` adds its own
   "tried Know Your Otter for the first time" beside it; never write that line here).
2. Reef total crossed 10, 25, 50, 100, 150, 200, 300, 400 or 500 pieces: "grew the Discovery Reef to 100
   pieces".
3. An area reached stage 3 or stage 5: "got the Comforts corner of the reef branching out" / "… into full
   bloom".
4. Otherwise leave `feed` undefined.

Link: `link('party-know-you', '/reef')`.

**Stats** (claimer only, increments, shared totals; nothing per person):
`stats: { rounds: 1, pieces, discoveries, inSync, twinTides }` (short keys; the kit adds the module, and adds
`discoveries` to the domain total by itself: a `party.discoveries` key would make `finishPlay` throw). In-module totals are always derived from
coral, so they stay right even if a stat write is missed. Never shown, anywhere: a percentage, a per-partner
count of guesses that landed, or any "knows more" comparison.

---

## 8. Juice and delight

- **Seal**: the answers shrink into a bubble that floats up; `partySfx.seal()`, `haptics.light()`.
- **Pop**: each beat opens with the bubble popping (`partySfx.pop()`), both sides flipping in together.
- **In sync**: the tile glows, the otters bump paws (`PartnerOtter mood="delighted"`), `partySfx.twin()`,
  `haptics.success()`.
- **New discovery**: a sprout unfurls on the tile, the partner's otter does a curious head-tilt
  (`mood="curious"`), `partySfx.discovery()`, `haptics.light()`. It is as pretty as the in-sync beat on purpose.
- **Twin Tide**: a ripple crosses both answer cards and Barnacle says one line.
- **Coral chip**: "+1 Comforts" arcs from the stage to the tile strip.
- **Summary**: area chips count up; `celebrate('stars')` only when an area crosses a growth stage.
- **Reef**: gentle sway on every cluster (CSS transform, 6–9 s loops, phase from the area seed), slow bubbles,
  fish for well-grown areas; fresh pieces sprout with a soft spring and a `sfx.play('pop')` on arrival. The Us
  anemone is drawn in the two otters' own colours and the two halves lean toward each other.
- **Lobby**: waiting bubbles bob; the reef card's miniature is the real reef at small size.
- Barnacle speaks at most once per screen and never about the relationship.

---

## 9. Accessibility and settings

- Every choice is a real `<button>` at least 44 px tall; options use the stacked layout so text can scale to
  200% without clipping; no horizontal scroll at 360 px.
- Reveal beats are announced in one `aria-live="polite"` sentence: "About Sam. Rough-day comfort food. You
  guessed something noodly. Sam answered just toast, with a note: after night shifts. New discovery."
- State is never colour alone: tiles and badges pair an icon with text.
- Reduced motion (`useReducedMotion()`): no sway, no flying chip, reveals cross-fade (`RevealStage
  reducedMotion`), coral appears without the spring.
- The Reef has a list view that is always present for assistive tech and can be made the default.
- No timers anywhere in this module. No drag gestures. Typing is always optional ("Something else" and notes).
- Skip is one tap, free, and unrecorded as anything but a skip. A partner's skipped side simply has no beat.
- Settings (lobby menu): *Swim cards: count me in* (mine only), *Reef as a list by default*, *Comfort*
  (fences and switches, deck-kit panel). Reveal pace is chosen per round on the lobby.
- Copy follows the domain's banned-word list; nothing reads as a score.

---

## 10. Acceptance checklist

1. Starting Both Ways deals 5 questions once; both phones show the same questions in the same order.
2. Each Both Ways question asks me for my own answer and then my guess; **Next** stays disabled until a choice
   is made; "Something else" needs typed text for an answer and none for a guess.
3. Notes are capped at 80 characters and typed answers at 40; both appear in the reveal and the Reef.
4. Drafts survive a reload mid-round and are invisible to the partner; nothing of mine is visible before the
   reveal policy is met.
5. After sealing, the screen offers banking, bottles and the Reef, and no text anywhere says the partner has
   not answered.
6. With three of my rounds floating, the start cards are replaced by the full-raft panel; **Put it back**
   withdraws a round the partner has not touched and frees a slot.
7. A guess that matches shows "In sync." and lights its tile; a guess that does not shows "New discovery.";
   both add one coral of identical appearance to the right area.
8. The summary shows only shared totals (for example "3 new discoveries · 7 in sync"); no percentage and no
   per-partner tally appears in the round, the Reef, the feed or notifications.
9. About Us asks one answer per question, shows "Twin Tide." or "Two tellings.", and adds one coral per
   question to the Us area with both tellings.
10. The Reef shows ten areas with correct counts and stage names; an area list shows answers with dates and
    the right badge; a coral from a reveal I have not watched is hidden behind "A bubble is waiting to pop".
11. Each discovery produces exactly one keepsake of kind `discovery` whose link opens the matching coral's
    detail sheet; reopening the reveal on either phone creates no duplicates.
12. **Not for us** removes the question from the round on both phones without attribution and it is never
    dealt again; a topic fenced by either partner never appears in a newly dealt round on either phone, and a
    banked round containing it drops that question when the fencing partner opens it.
13. Swim cards appear only after both partners have switched them on; neither phone shows the other's switch.
14. A bottle written on `/bottles` later appears in a Both Ways round as "A bottle washed up" and is signed
    after the reveal; the partner sees only a count of sealed bottles before that.
15. Live pace: with both phones in the same round, each question pops as soon as both have sealed it; if one
    phone goes away the other can keep answering and nothing is lost.
16. Opening the module from a Moonpath launch skips the lobby, puts both phones in the same session, and
    returns to the evening with a one-line result.
17. `node scripts/check.mjs party-know-you` is clean; content lint passes for both decks with 240 and 60 cards.
18. Both themes, 360 px width, reduced motion and a screen reader pass through a full round and the Reef.
19. **Two-phone scenario** (`e2e.play.mjs`):
    - B goes offline. A starts a Both Ways quick dip, answers and seals it, then banks a second round. A's
      lobby shows two rounds floating and no mention of B.
    - B comes back online and sees two rounds ready. B answers the first, guessing one of A's answers
      correctly and one differently, and seals. **B sees the reveal immediately** with one "In sync." and one
      "New discovery." about A, then the summary with Shells granted.
    - A, who was not in the round, opens the lobby, sees "Ready to pop", watches the same reveal and gets the
      same totals and their own Shells. Neither partner is rewarded twice on reopening `/s/:id`.
    - Both Reefs show the same four pieces in the same areas; the shelf holds exactly one keepsake per
      discovery.
    - B then fences a topic. A round dealt afterwards on either phone contains no card with that topic (the
      e2e checks one newly dealt round; eligibility itself is unit-tested in deck-kit).

---

## 11. Build notes

**Size.** M, upper end: about 1,400–1,600 lines of code plus about 2,500 lines of bundled content data. If
time is short, cut in this order: the Lately list, the scene sway and fish, Quick-start deep link.

**Suggested files** (`src/features/party-know-you/`):

| File | Contents | Lines |
|---|---|---|
| `feature.ts`, `App.tsx` | manifest; routes; `PartyProviders` | 70 |
| `types.ts`, `decks.ts`, `areas.ts` | shapes from section 5; the two decks, `bottleToCard`; area table | 150 |
| `rules.ts` | `samePick`, `arrangeSteps`, `resolveStep`, `resolveRound`, `pickSurprise`, `nextView`, `tierFor`, `feedFor` | 230 |
| `reef.ts` | `coralId`, `coralFromResult`, `visibleCoral`, `reefTotals`, `stageOf`, `slotsFor` | 130 |
| `commit.ts` | `startRound`, `sealAll`, `ensureCoral`, `keepDiscoveries`, `settle`, `setAside` | 170 |
| `screens/Lobby.tsx` | lobby, how-it-works and settings sheets | 190 |
| `screens/Round.tsx`, `AnswerFlow.tsx`, `RevealFlow.tsx`, `Summary.tsx` | the round and its four sub-views | 430 |
| `screens/Reef.tsx`, `ReefArea.tsx`, `Bottles.tsx` | reef, area list with detail sheet, bottle writer | 270 |
| `components/ReefScene.tsx`, `Coral.tsx`, `TileStrip.tsx`, `QuestionMenu.tsx` | SVG drawing and small parts | 230 |
| `content/me-<area>.ts` × 9, `content/me.ts`, `content/us.ts` | the 300 cards | data |
| `*.test.ts`, `content/content.test.ts`, `e2e.play.mjs`, `README.md` | tests and notes | — |

**Pure logic that needs unit tests**

- `samePick`: option pairs; "Something else" guess against typed text; two typed answers near and far.
- `arrangeSteps`: depth order, Swim card at second-to-last, bottle never first, stable for equal depths.
- `resolveStep` / `resolveRound`: every row of both tables in 4.5, skips on either side, set-aside steps
  excluded, totals summed for the pair only.
- `nextView`: per-session and per-step paths, answer-ahead in live pace, all-set-aside round, reload mid-reveal.
- `pickSurprise`: scoring, ties, the no-discovery fallback, nothing at all.
- `coralFromResult`: identical output from either member's point of view; `prev` carried on replacement;
  no rewrite for the same session; removed marker respected.
- `visibleCoral`, `reefTotals`, `stageOf` at each threshold, `slotsFor` determinism.
- `tierFor`, `feedFor` thresholds; `bottleToCard` with 2, 3 and 4 answers.
- Content lint for both decks.

**Contracts with other owners** (all checked against the shipped kits):

- play-kit: `ensureHandoffSession`, `usePartyEntry`, `finishPlay` (idempotent per session and member; records
  `stats` only from the call that carries them), `saveKeepsake` with `id`, `removeKeepsake`, `sessionLink`.
- deck-kit: `bottleSlot`, `BottleEditor`; `resolve(ids)` answers `source: 'resting'` for cards retired, fenced or
  removed after dealing (4.7); `deck.skip(cardId)`, called at reveal for a question both partners skipped so it
  returns once later in the cycle.
- stage-kit: `ChoiceRow allowOther`, `PredictRow`, `RevealStage`, `SummaryCard`, `FollowUp`, `SealedBubble`,
  `WaitingPanel`, `SessionShell`, `PromptCard`, `HostLine`, `TalkingOverlay`, `PassThePhone`, `partySfx`.
- Together: nothing is written to `us-*`. Discoveries reach Together only as play-kit keepsakes with a deep
  link into the Reef. The Reef lists answers by area and date and does nothing else: no profiles, no editing of
  facts, no search, no reminders. If `us-inner-atlas` ships it links here; this module never links there.

**Risks**

- *Reveal reliability* is play-kit's, but this module makes it visible: the second sealer has to see the
  reveal within about a second. Test with the first sealer offline.
- *Exactly-once effects*: coral is idempotent by construction; keepsakes rely on their
  deterministic id; stats and feed rely on the `rounds` claim. Keep these three paths separate and tested.
- *Content quality* carries the game: four good options per question is harder than it looks. Budget time for
  the 300 cards and run the lint early.
- *Shelf volume*: a round can add several discovery keepsakes. They are small text tiles, saved without a feed
  line; the Sandbar shows them under Discoveries.
- *Reef drawing* on low-end phones: one static SVG with CSS transforms only, no per-frame JavaScript; at most
  240 pieces plus fish are ever drawn.

**v1**

Both Ways and About Us rounds (5 questions, Quick dip of 2); async pace with banking up to three; live pace
with per-step reveal; "Something else" with typed answers and notes; skip, Not for us, fence set-aside; mutual
Swim switch; follow-up with tell-me-later; the Discovery Reef with ten areas, lists, detail sheet and remove;
discoveries as keepsakes; "ask me this" bottles; Moonpath launch; rewards, notifications, feed and stats as in
section 7; 300 cards.

**Later**

- Re-asking stale corals after nine months, with the old and new answers side by side (`prev` and deck-kit's
  `source: 'reask'` are already in the data).
- A one-way "subject and guesser" mode (one answers, the other only guesses).
- Free-text questions with `closeEnough` matching and a "close enough?" confirm.
- One-phone pace, once play-kit's flag is on.
- Typed guesses for "Something else"; stamps on notes; a 7-question long round on the lobby.
- "Ask us this" bottles for the About Us deck; a home widget showing the reef in miniature.
- Auto-advance after picking, as an opt-in setting.

---

## Changes (critic pass, after the kits shipped)

1. The Both Ways deck id is `party-know-you.questions` (was `.me`), because deck-kit's bottle slot has that id. No
   reef-area field on bottles: they grow in `favourites` through the payload field `area`.
2. The round route is `/s/:sessionId` (was `/r/`), plus `/go/:blob`; entry through `usePartyEntry()`, Moonpath
   through `ensureHandoffSession`.
3. Cards that turned `resting` are set aside (4.7); the own-fences check is gone.
4. Keepsakes have a deterministic id, are saved with `announce: false`, and go with their coral (4.10).
5. `autoNotify: false` on every session; short stats keys; no `party.discoveries` key.
6. Drafts are boxed (5.2). One phone is out of v1.
