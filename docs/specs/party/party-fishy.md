# Something Fishy — `party-fishy`

Kind: feature · Size: L · Priority: 2 · Depends on: `party-deck-kit`, `party-play-kit`, `party-stage-kit`
Route: `/f/party-fishy` · Folder: `src/features/party-fishy/` · Domain overview: `docs/specs/party/_overview.md`

Two guess-the-fake games in one module: **Fishy Facts** (two-player model S, a sealed pair in two phases, on
play-kit sessions) and **Tall Tails** (model T, alternating async turns on the platform Match kit, with a
sealed secret). Screen flow for Fishy Facts follows the reference in `party-rather.md` (lobby → answer →
sealed → reveal → summary). Where this file and a kit's own spec disagree on a call name, the kit wins; the
rules, shapes and numbers here still hold. Section 11.4 lists every kit assumption with its fallback.

---

## 1. Summary and fantasy

Bluffing needs a crowd for a lie to hide in. Two otters have no crowd, so **Barnacle**, the house otter,
throws three decoys into every net.

- **Fishy Facts.** A true odd fact appears with a blank. Each of you writes a plausible fake. Then each of you
  faces a line-up: the truth, your partner's fake and Barnacle's three decoys. Find the truth, and hope your
  partner swallows your fake. You compete on points and, at the same time, build a shared count of "truths
  found together".
- **Tall Tails.** One of you spins a category and writes two true statements and one fib about yourself. The
  other picks the fib and stakes 1, 2 or 3 fins on it. Then you swap. The categories dig into pre-relationship
  and obscure corners, so even a couple of many years keeps learning true things.

It is fun for two because you learn how your partner bluffs, and because every reveal leaves something to
talk about: a strange true fact, or a true story you had never heard.

---

## 2. Modes and two-player model

| Mode (`mode`) | Model | Built on | Length | Pace |
|---|---|---|---|---|
| `facts` | S sealed pair, two phases per fact (write, then pick) | play-kit session, `reveal: 'per-step'` | 5 facts; quick start 1; launch 1–5 (default 3) | `async` (default) or `live` |
| `solo` | one player versus Barnacle | own document + `finishPlay` | 3 facts | any time |
| `tails` | T alternating turns | Match kit game `party-fishy.tails` + sealed secret documents | a set: 3 tales each (6); short set: 1 each (2) | async; simply fast when both are online |

Rules shared by all modes:

- **The creator deals.** Facts and categories are dealt once through deck-kit and snapshotted into the
  session, solo or match document, so both phones always show identical content, even on different app
  versions.
- **Fishy Facts is order-free inside each phase.** Either partner may write first; either may pick first.
- **Pace is fixed at creation.** `async` sessions use the *batch* flow (write all fakes, then pick all, then
  watch all reveals). `live` sessions use the *fact-by-fact* flow (write, pick and reveal fact 1, then fact
  2 …). A live session whose partner wanders off keeps working as an async one ("Keep going", 4.5).
- **Live is offered, never required**: only while the partner's presence is online and `at` this module or
  the Sandbar.
- **Banking.** At most `MAX_BANKED` (3) async Fishy Facts sessions that I have acted on and the partner has
  not (`useModuleSessions('party-fishy').canBank`). At most `MAX_ACTIVE_SETS` (3) unfinished Tall Tails sets.

**When the partner is away** the lobby always offers:

1. **Write fakes ahead**: start an async round and seal all five fakes (up to three rounds banked).
2. **Author a Tall Tail**: start a set and send its first tale, or write the tale that is yours to tell.
   Drafts are private and work offline.
3. **Barnacle's Catch** (solo): three facts, four options each (the truth and three decoys), against
   Barnacle's own seeded guesses.
4. Look back: past rounds, the tale book, shared totals.

No screen says the partner "has not answered". Waiting copy talks about what is ready for *you*.

**Not paired yet** (`usePartner() === null`): solo works; an async round can be started and its fakes banked;
"Play live" and everything in Tall Tails are wrapped in `PartnerGate`.

**What each partner sees, async Fishy Facts (the main path):**

| Moment | Partner A (creator) | Partner B |
|---|---|---|
| A taps "Deal 5" | Fact 1 of 5 with a blank; types a fake, seals; repeats | nothing yet |
| A seals fake 5 | Waiting view "Five fakes sealed and floating"; one `waiting` notification goes out | Inbox item; lobby row "5 facts need your fake" |
| B opens the round | unchanged | The same 5 facts; writes and seals 5 fakes |
| B seals fake 5 | (offline) | Line-up 1 of 5 appears at once: truth, A's fake, 3 decoys, shuffled; B picks and seals 5 picks |
| B seals pick 5 | one `waiting` notification; lobby row "5 line-ups ready: find the truth" | Waiting view "Picks sealed" |
| A opens later | 5 line-ups (truth, B's fake, 3 decoys); on sealing pick 5 the reveal starts at once | one `reveal` notification (budget permitting); lobby row "A reveal is ready to pop" |
| B opens later | — | The same five reveals, then the same summary |

**Tall Tails, one set:**

| Visit | Who | Does |
|---|---|---|
| 1 | A | spins a category, writes tale 1 (two truths, one fib), sends |
| 2 | B | guesses tale 1 with a stake, sees the reveal at once, may ask "tell me more"; then writes tale 2 |
| 3 | A | sees how tale 1 went; guesses tale 2; writes tale 3 |
| 4–6 | alternating | same pattern |
| 7 | A | sees how tale 5 went; guesses tale 6; the set ends with fin totals |

Each visit ends by passing the turn, so the Match kit sends exactly one "Your turn in Tall Tails" notice per
visit.

---

## 3. Screens and flows

All screens use `Screen` from the UI kit; `App.tsx` wraps everything once in `PartyProviders
moduleId="party-fishy"`. Fishy Facts session screens render inside stage-kit's `SessionShell`; Tall Tails set
screens inside the Match kit's `MatchShell`. Every route is restorable from its URL.

| Route (inside the feature) | Screen |
|---|---|
| `/` | Lobby |
| `/new` | New round sheet (over the lobby) |
| `/s/:id` | Fishy Facts session: view derived from documents (write, pick, waiting, reveal, summary) |
| `/solo/:id` | Barnacle's Catch |
| `/tails/new` | Tale editor for the first tale of a new set |
| `/tails/m/:id` | Tall Tails set: view derived from the match (result, guess, reveal, tell, waiting, final) |
| `/history` | Past rounds, tale book, totals |
| `/go/:blob` | Entry and launch links (`usePartyEntry`, 4.12) |

### 3.1 Lobby (`/`)

Top to bottom:

1. **Host line** — `HostLine` with `barnacle.line('welcome', day.today())`.
2. **Waiting stack** (when non-empty), oldest first inside each group, in this order:
   Fishy Facts `reveal` ("A reveal is ready to pop", `SealedBubble state="both"`), `lineup` ("{k} line-ups
   ready: find the truth", state `both`), `write` ("{k} facts need your fake", state `theirs`); Tall Tails
   sets where it is my turn ("A tale from {partner} is waiting" when I am to guess, "Your tale to tell" when
   I am to write); `resume` items ("Carry on: {k} of {n} fakes", "A catch in progress"). Tap opens the
   route.
3. **Fishy Facts card** — pitch "Write a fake. Find the truth. Mind Barnacle's decoys." Buttons: primary
   **"Deal 5"** (opens `/new`), secondary **"Just one"** (creates a 1-fact async session and opens it).
   Replaced by "Carry on" while a `resume` session exists.
4. **Tall Tails card** — pitch "Two truths, one fib. Stake your fins." Button **"Start a set"** → `/tails/new`
   (or "Your tale is waiting to be written" when a draft for a new set exists). Sub-line when sets are out:
   "{n} tales out there".
5. **Barnacle's Catch row** — "Three facts, just you and Barnacle." Button "Cast off". Sub-line
   `DeckProgress` (compact) for the fact deck, so it is plain that solo play uses up shared facts.
6. **Floating row** (when I have banked sessions) — "2 rounds sealed and floating". Tap opens a `Sheet`; each
   row offers "Take it back" while the partner has sealed nothing.
7. **Between you** — totals strip (7.4) and "Look back" → `/history`.

Header `actions` menu: "Comfort" (`ComfortPanel` in a `Sheet`), "How it works" (a `Sheet`, two short
sections of four lines each).

States:

- **Empty (first visit):** no stack; totals strip replaced by "Nothing fishy yet. Deal one?"
- **At the banking limit:** "Deal 5" and "Just one" are replaced by a `WaitingPanel`, headline "Three rounds
  are already floating.", actions "Start a Tall Tail", "Cast off with Barnacle", "Take one back".
- **Three sets running:** "Start a set" becomes disabled text "Three sets are out at sea."
- **Loading:** cached data renders at once; "new" buttons show `loading` while `useDeck` is `loading`.
- **Deck error:** the affected card shows "The net got tangled. Try again." with a retry button.
- **Offline:** everything except sending a tale, guessing a tale and live play works; a note "Saved on this
  phone, will sync" appears only when `useConnection().pendingWrites > 0`.
- **Deck cycle finished:** `DeckCompleteCeremony` once per deck when `justCompletedCycle` is true, then
  `rewardDeckComplete`.

### 3.2 New round sheet (`/new`)

- **How many** — `SegmentedControl`: "Just one" (1) · "Five" (5, default).
- **How** — `SegmentedControl`: "Whenever" (`async`, default) · "Right now" (`live`, only when the partner is
  present).
- **Deal** — runs 4.1, then `nav.go('/s/<id>', { replace: true })`.

If the deal returns no facts: "The facts are resting. Try again in a moment." Fewer than asked: the round is
created with what came back.

### 3.3 Write view (`/s/:id`, view `write`)

`SessionShell` with `title="Fishy Facts"`, `step` (0-based)/`steps` counted in facts visible to me, `partnerState`
from `usePartnerState(sessionId, stepIndex)`, `onExit` → lobby.

1. `PromptCard` with `eyebrow="Fishy fact {f+1}"` and the stem; the blank is drawn as a wavy underline
   that shows my typing live.
2. A `TextField` labelled "Your fake", `maxLength` 40, with a counter ("12 of 40") and the hint "Make it
   sound true. Match the shape of a real answer."
3. A one-line tip under the field from `WRITE_TIPS` (6.4), seeded by session and fact.
4. Footer: `SealButton` (`ready` when the cleaned text is 1–40 code points) and a ghost button **"Barnacle,
   you bluff"** (seals no fake, 4.2).

Interactions:

- **Seal** → `checkFake` (4.2). On a collision the field shakes once and shows "Barnacle already has that
  one in the net. Try another." (identical copy whether it matched the truth or a decoy); nothing is sealed.
  Otherwise `seal({ fake })`, `partySfx.seal()`, re-derive the view.
- **Back one fact** (chevron, from the second fact): an earlier fake shows `SealButton sealed` with
  `onUnseal` while `canUnseal`; afterwards read-only, "Sealed for good."
- Typing calls `usePartnerState().touch()`.
- While I am on a write or pick view, incoming changes never yank me away; a pill "The line-up is ready" or
  "A reveal is ready to pop" appears above the footer.

States: session `loading` → `Skeleton`; `missing` or archived → `EmptyState` "This one drifted off." with a
lobby button.

### 3.4 Pick view (view `pick`)

1. `PromptCard` with `eyebrow="Which one is true?"` and the stem.
2. `ChoiceRow layout="stack"` with the line-up (4.3): four or five options, each the styled option text. No
   authorship is visible. If the two fakes were twins, a `HostLine` above reads "Twin Tide: you both wrote
   the same fake. Barnacle threw it back."
3. Footer: `SealButton` (`ready` once an option is selected) and ghost "Skip".

Seal → `seal({ pick })`. Skip → `seal(null)` with the toast "Skip. Plenty more in the sea." (the fact then
counts for neither partner, 4.4). Back and unseal behave as in 3.3.

### 3.5 Waiting view (view `waiting`)

`SealedBubble state="mine"` with my sealed count, then `WaitingPanel`:

- Batch, fakes out: headline "Five fakes sealed and floating." Actions: "Deal another" (hidden at the
  limit), "Start a Tall Tail", "Cast off with Barnacle", "Back to the Sandbar".
- Batch, picks out: headline "Picks sealed. It pops when you're both in." Same actions.
- Fact-by-fact: headline "Sealed. Popping when you're both in." Actions: **"Keep going"** (when
  `canContinue`) and "Back to the Sandbar".
- Second to seal while offline: "Sealed. It pops as soon as this phone is back online."

The view re-derives on every session change and turns into the next view by itself.

### 3.6 Reveal view (view `reveal`), one fact at a time

- `PromptCard`: the stem with the blank filled by the truth, drawn in the display font with a tick icon and
  the words "The truth".
- `RevealStage`: `left` = my column, `right` = the partner's. Each column: `PartnerOtter`, the option that
  person picked, a tag for what it was ("the truth", "{name}'s fake", "Barnacle's decoy", or "skipped"), and
  the points that person earned on this fact as "+3" with a one-line breakdown ("truth 2 · together 1").
  `verdict` and `caption` per 4.4.
- **Who wrote what**: a list of every option with its source: "The truth" · "Your fake" · "{Partner}'s fake"
  · "Barnacle" ×3, each with small otter chips for who picked it. Icon plus words, never colour alone.
- `HostLine` with the fact's payoff line.
- `StampTray` under the partner's fake while I have not used this round's stamp (4.6).
- Footer "Next" (last fact: "See the round"). A text link "Skip to the summary" marks the rest watched.
- Screen readers: "The truth was {answer}. You picked {x}. {Partner} picked {y}. {caption}. {payoff}".

A fact that either partner skipped at the pick shows no reveal.

### 3.7 Summary view (view `summary`)

`SummaryCard`:

- `title` — "You found {t} truths together." (t = 0: "Barnacle's decoys had a good night."; no fact
  counted: "All skipped. Plenty more in the sea.")
- `lines` — "{Me}: {p} points · {Partner}: {q} points" · "This round goes to {name}." or "Dead heat." ·
  "{Me}'s fakes landed {a} times, {Partner}'s {b}." · "Barnacle's decoys caught you {c} times between you."
  (lines with a zero count are dropped, except the points line).
- `splits` — one row per counted fact: `{ label: answer, a: my pick, b: partner's pick }`.
- `children` — `FollowUp` with the round's follow-up (4.6) and `onTellMeLater`; the stamp tray if unused.
- `rewards` — from `useFinishReceipt`.
- `primary` — "Deal another" (launched: "Back to Moonpath"; at the banking limit: "Done"). `secondary` —
  "See every fact" (read-only list with stem, truth, both fakes, both picks and the payoff).

First arrival runs the finish sequence (4.10). Reopening shows the same view read-only.

### 3.8 Barnacle's Catch (`/solo/:id`)

One fact at a time: `PromptCard` with the stem, `ChoiceRow` with four options (truth and three decoys,
shuffled), buttons "Lock it in" and "Skip". After each pick the answer shows at once: the truth marked, my
pick, Barnacle's pick as a small otter chip ("Barnacle went for: {option}"), and the payoff line. After fact
3: a result card "You {m} · Barnacle {b}" with `barnacle.line('solo-win' | 'solo-loss', id)` (a draw uses the
module line "Level pegging. Barnacle demands a recount."), rewards, and buttons "Cast off again" and "Done".
A closed run is resumed from its document at the first unpicked fact.

### 3.9 Tall Tails: tale editor (`/tails/new`, and view `tell` inside a set)

1. **Category wheel.** A reel of category names spins for 1.6 seconds and lands on the dealt category
   (4.7). Under it the category's nudge. Button "Spin again ({r} left)" with two re-spins per tale.
2. **Three statements.** Three `TextArea`s labelled "Statement 1" to "Statement 3" (3–80 characters each,
   counter shown), then a radio group "Which one is the fib?" with the three numbers. Exactly one is chosen.
3. A tip from `TELL_TIPS` (6.4).
4. Footer: primary **"Send the tale"** (`ready` when 4.7's validation passes), ghost "Save for later".

The draft autosaves privately (600 ms debounce) and survives reloads and offline use. Sending needs a
connection; offline the button reads "Send when back online" and is disabled, with the draft kept.
After sending: the waiting view.

### 3.10 Tall Tails: set screen (`/tails/m/:id`)

`MatchShell` with both otters, fin totals as fin icons with numbers, and "Tale {k} of {n}". The body shows
the first applicable view (4.9):

- **Result of my tale** (a tale I wrote was guessed since my last visit): the three statements with "True"
  and "Fib" tags, "{Partner} picked #{p} and staked {s}." and "Caught. {s} fins to {Partner}." or
  "Swallowed whole. {s} fins to you." If the partner asked for more: "{Partner} wants the story behind:
  “{statement}”". Button "Next". A passed tale shows "This one drifted by. No fins moved."
- **Guess**: eyebrow with the category, the three statements as a `ChoiceRow layout="stack"`, a stake
  control (`SegmentedControl` "1 fin" · "2 fins" · "3 fins", default 1) and the footer **"Lock it in"**,
  with ghost "Pass this tale". Offline: "Guessing needs a connection." Once tapped, the guess cannot be
  changed.
- **Reveal** (right after my guess): the statements flip to "True" / "Fib" tags; caption "Caught it. +{s}
  fins to you." or "Swallowed whole. {s} fins swim to {author}."; then "Tap a truth to hear more" (each
  truth is a button; one tap adds it to the story queue and the button reads "On the list"); `StampTray`
  under the fib; footer "Next".
- **Tell**: the tale editor (3.9) for my next tale.
- **Waiting**: "Your tale is out there." with the timeline of the set so far (each finished tale as a
  collapsed row: category, fins moved) and away actions "Deal a fishy round", "Cast off with Barnacle".
- **Final**: fin totals, "This set goes to {name}." or "Dead heat.", "{t} true things learned" (twice the
  number of guessed tales), rewards, buttons "Rematch" (Match kit) and "Done".

`MatchShell` supplies resign ("Call off the set"). States: match missing → `EmptyState` "This set drifted
off."; abandoned → the timeline, read-only.

### 3.11 History (`/history`)

Two `Tabs`: **Rounds** (Fishy Facts: date, points, truths together; tap for the read-only "every fact" list)
and **Tale book** (Tall Tails: every guessed tale grouped by set, statements with True/Fib tags). Above the
tabs the totals of 7.4. A third list, **Best bluffs**, shows fakes that were picked by the partner, newest
first (derived from the round records). Empty: "Nothing in the net yet."

---

## 4. Rules and mechanics

Constants (`config.ts`): `FACTS_PER_ROUND = 5`, `QUICK_FACTS = 1`, launch facts clamped 1–5 (default 3),
`FAKE_MAX = 40`, `SOLO_FACTS = 3`, `PTS_TRUTH = 2`, `PTS_FOOL = 1`, `PTS_TEAM = 1`, `STATEMENT_MIN = 3`,
`STATEMENT_MAX = 80`, `RESPINS = 2`, `MAX_ACTIVE_SETS = 3`, `TALES_EACH = 3`.

### 4.1 Fishy Facts: dealing and creating a session

`createFacts({ count, pace, launch? })`:

1. Refuse when `pace === 'async'` and `!canBank`, or when a `resume` Fishy Facts session exists.
2. `dealt = await factDeck.deal(count)`. Deck-kit applies fences, needs and category spacing and records the
   facts as seen for the Raft.
3. `dealt.length === 0` → stop with the empty state in 3.2.
4. `facts = dealt.map(toSnap)`; `n = facts.length`.
5. `createSession({ moduleId: 'party-fishy', mode: 'facts', pace, reveal: 'per-step', config: { v: 1, flow:
   pace === 'live' ? 'fact' : 'batch', facts }, steps, launch })` where `steps` has `2n` entries:
   `steps[f] = { ph: 'w', f }` and `steps[n + f] = { ph: 'p', f }` for `f = 0 … n-1`.

So fact `f` owns two sealed steps: the **write step** `W(f) = f` and the **pick step** `P(f) = n + f`.
Play-kit reveals a step when both partners have sealed it. A revealed write step is what makes a line-up
possible; a revealed pick step is what makes the reveal possible.

### 4.2 Writing a fake and the truth check

`cleanFake(text)`: trim, collapse whitespace runs to one space, strip control characters, remove one
trailing run of `. ! ? , ; :`. Valid when the result has 1–40 code points.

`checkFake(text, fact)` (pure) returns `'ok' | 'empty' | 'long' | 'taken'`:

- `'taken'` when `closeEnough(clean, fact.answer, fact.alts)` or `fact.decoys.some(d => closeEnough(clean,
  d))` (play-kit's `closeEnough`, so case, accents, articles, number words, plurals and small typos all
  count as a match; digits must match exactly).
- The UI shows one message for `'taken'` regardless of what it matched, so the check never tells the writer
  whether they hit the truth or a decoy.

Sealing: `seal({ fake: clean })` on step `W(f)`. **"Barnacle, you bluff"** seals `null`: no fake from me for
this fact; the partner's line-up then has four options and I cannot earn the fooling point there. It does
not void the fact.

### 4.3 The line-up

`buildLineup(fact, partnerFake, myFake, seed, f, viewerId)` (pure):

1. Options: `T` (the truth) and `D0`, `D1`, `D2` (the decoys), always.
2. Add `P` (the partner's fake) only when `partnerFake` is not null, the fakes are not **twins**
   (`sameText(partnerFake, myFake)`), and `checkFake(partnerFake, fact) === 'ok'` (defensive: a fake that
   collides with a house option on this app version is dropped).
3. Order: `rng(seed + ':' + f + ':' + viewerId).shuffle(options)`; stable across reloads, different for the
   two partners.
4. Text of each option: `styleOption(raw, fact)`.

`sameText(a, b)` = both non-null and `normalizeGuess(a)` equals `normalizeGuess(b)` with spaces removed.

`styleOption(raw, fact)` makes typed fakes and house options look alike: apply `cleanFake`; when
`fact.kind === 'number'` and `normalizeGuess(raw)` is all digits, show the digits; otherwise apply
`fact.style`: `'lower'` lower-cases everything, `'title'` upper-cases the first letter of each word. My own
fake never appears in my line-up.

Pick ids are `'T' | 'P' | 'D0' | 'D1' | 'D2'`. Sealing a pick: `seal({ pick })` on step `P(f)`; skip seals
`null`.

### 4.4 Scoring, verdicts, round result

Seats: seat 0 is the member whose id sorts first (plain string compare), seat 1 the other; `x` and `y` below.
All shared results are stored by seat so both phones compute byte-identical summaries.

`scoreFacts(facts, xEntries, yEntries)` (pure), per fact:

- `counted` = both pick steps sealed with a non-null pick. A fact that either partner skipped at the pick is
  not counted: no reveal, no points, in no total.
- `xTruth` = `x.pick === 'T'`; `xBit` = `x.pick === 'P'` (x chose y's fake); `xHouse` = x chose a decoy.
- `together` = `xTruth && yTruth`.
- Points: `xPts = 2·xTruth + 1·yBit + 1·together`, `yPts = 2·yTruth + 1·xBit + 1·together`.

| x picks | y picks | x points | y points |
|---|---|---|---|
| truth | truth | 3 | 3 |
| truth | x's fake | 3 | 0 |
| truth | decoy | 2 | 0 |
| y's fake | x's fake | 1 | 1 |
| y's fake | decoy | 0 | 1 |
| decoy | decoy | 0 | 0 |

Totals: `played` (counted facts), `pts[2]`, `truths[2]`, `landed[2]` (times that seat's fake was picked),
`house[2]` (times that seat picked a decoy), `together`. Maximum 3 points per fact, 15 per round.
`winner` = the seat with more points, or `'draw'`. There is no tie-break.

Verdict on my phone for a counted fact (passed to `RevealStage`):

| Situation | `verdict` | `caption` | Sound |
|---|---|---|---|
| both found the truth | `twin` | "Both of you found it. One extra point each." | `partySfx.twin()` |
| I found it, partner took my fake | `split` | "You found it, and {partner} swallowed your fake." | `partySfx.pop()` |
| I found it, partner took a decoy | `split` | "You found it. Barnacle caught {partner}." | `partySfx.pop()` |
| I took partner's fake | `discovery` | "Hook, line and sinker. That one was {partner}'s." | `partySfx.discovery()` |
| I took a decoy, partner found it | `split` | "{Partner} found it. Barnacle caught you." | `partySfx.pop()` |
| both took decoys | `none` | "Barnacle caught you both. Barnacle is unbearable about it." | `partySfx.pop()` |

Copy never uses the banned words of overview section 8 ("wrong", "lose", "fail").

### 4.5 The view state machine (`nextFactsView` in `logic/flow.ts`, pure)

```ts
interface FactsFlowInput {
  n: number;                          // facts
  flow: 'batch' | 'fact';
  mine: number[]; theirs: number[];   // session.sealed[me], session.sealed[partner] (step indexes)
  watched: number[];                  // session.watched[me]
  keepGoing: boolean;                 // component state; reset after each of my seals
  finished: boolean;                  // session.finishedAt set, or my finish receipt exists
}
type FactsView =
  | { kind: 'write'; f: number } | { kind: 'pick'; f: number } | { kind: 'reveal'; f: number }
  | { kind: 'waiting'; f?: number; canContinue: boolean; on: 'fakes' | 'picks' }
  | { kind: 'summary' };
```

Per fact `f`: `canWrite` = `W ∉ mine`; `canPick` = `W ∈ mine ∧ W ∈ theirs ∧ P ∉ mine`; `canReveal` =
`P ∈ mine ∧ P ∈ theirs ∧ P ∉ watched`; `closed` = `P ∈ mine ∧ P ∈ theirs ∧ P ∈ watched`.
`firstAction(set)` = over the facts in `set`, ascending: the lowest `canWrite` → `write`; else the lowest
`canPick` → `pick`; else the lowest `canReveal` → `reveal`; else none.

0. `finished` → `summary`.
1. **Batch:** `firstAction(all facts)` if any. Otherwise all `closed` → `summary`; else `waiting` with
   `canContinue: false` and `on: 'fakes'` when some `W ∉ theirs`, else `'picks'`.
2. **Fact-by-fact:** let `g` be the lowest fact that is not `closed` (none → `summary`). If `g` has an
   action return it (write, else pick, else reveal, for `g` only). Otherwise I am blocked on fact `g`:
   if `keepGoing`, return `firstAction(facts > g)` when there is one; else return `waiting` with `f: g`,
   `canContinue` = `firstAction(facts > g)` exists, `on` as above for fact `g`.

The screen calls `nextFactsView` (a) on mount, (b) after my own seal or skip, (c) after "Next" on a reveal,
(d) continuously while showing `waiting`. On mount and on every change it also calls
`markWatched` for every revealed **write** step (a write-step reveal has no show of its own), so only pick
steps drive `canReveal`. Each reveal's `onDone` marks its pick step watched.

Consequences worth testing: in batch flow nothing of the partner's is shown until I have written every
fake; the second partner to seal the last pick sees reveal 1 at once even if the first is offline; in
fact-by-fact flow "Keep going" lets me write ahead and returns me to fact `g` as soon as it unblocks.

### 4.6 Stamps, follow-up, tell me later, wrap up

- **Stamp**: `giveStamp(partner.id, stamp, { moduleId: 'party-fishy', label: partnerFakeText, roundKey:
  session.id })`. One stamp per round per giver (giving again replaces it); only a fake can be stamped, and
  it does not need to have fooled anyone. My choice is mirrored in my `views` document so the tray shows
  `given`.
- **Follow-up** on the summary: `rng(session.seed).pick(FOLLOW_UPS)` (6.4). "Tell me later" adds the same
  line to the story queue once (`useStoryQueue().add(text, { moduleId: 'party-fishy', owedBy: partner.id })`).
- **Wrap up here** (session menu, shown when at least one fact is `closed` and others are not): after
  `confirmDialog`, go to the summary with the counted facts so far. The finish sequence sets `finishedAt`, so
  the round closes for both partners; uncounted facts show in neither summary.
- **Resting facts (late fence guard)**: call `useResolved(factDeck, facts.map(f => f.id))` for an unfinished
  round. A fact with `source: 'resting'` and no `stale` flag (a topic fenced after dealing, a retired fact) is a
  free skip for **both** partners, as deck-kit 4.9 requires: it is never rendered, each phone seals its own
  unsealed steps of that fact as `null`, and it is not counted even when both had picked. Nobody is told why.
  Never compare with `useComfort().myFences`: the two phones would disagree. `stale: true` only means this app
  build lacks the fact; the snapshot plays on. Once `session.summary` exists it is the record.
- **Take it back**: the creator may `withdraw()` while the partner has sealed nothing. Dealt facts stay seen.

### 4.7 Tall Tails: categories, writing and sending a tale

Entering the editor without a draft: `cats = await categoryDeck.deal(3)` (fence union applied by deck-kit),
stored at once in my private draft. The wheel lands on `cats[0]`; each "Spin again" moves to the next
(two re-spins). If fewer than three came back the re-spin count shrinks; none → "The wheel is resting. Try
again in a moment."

The wheel is cosmetic: the reel shows seven other category titles picked with `rng(draftId)` and stops on
the dealt one.

Validation (`checkTale`, pure): three statements, each 3–80 code points after `cleanFake`-style cleaning
(whitespace only; punctuation kept); pairwise different by `sameText`; a fib index 0–2 chosen.

**Send** (needs a connection; each step idempotent, so a retry after any failure is safe):

1. New set only: create the match (`vs: 'partner'`, `first: 'me'`, `config: { talesEach }`), then move the
   draft from id `new.<me>` to `<matchId>.0.<me>`.
2. `order = rng(match.seed + ':o:' + k).shuffle([0, 1, 2])`; `s = order.map(i => statements[i])`;
   `fib = order.indexOf(fibIndex)`. The shuffle removes any tell from typing order.
3. Write the secret: `db.set('party-fishy.secrets', '<matchId>.<k>.<me>', { fib }, { sealed: '<matchId>.<k>'
   })`, and merge `{ sent: true, fib }` into my private draft (kept for repair until the set ends).
4. Play the match move `{ t: 'tell', cat: { id, text, topics }, s }`.
5. On success clear the draft's text fields. On `offline` or `conflict` keep everything and show the Match
   kit's message.

A sent tale is final.

### 4.8 Tall Tails: guessing, the sealed secret, fins

The fib's position lives only in the author's sealed document until the guess is locked. The platform
reveals a sealed pair when both partners have written a document with the same seal key, so the guesser
sees the answer the moment their own guess reaches the server, **whether or not the author is online**, and
cannot look first.

**Lock it in** (guesser, needs a connection):

1. `db.set('party-fishy.secrets', '<matchId>.<k>.<me>', { pick, stake }, { sealed: '<matchId>.<k>' })`.
   The controls lock immediately.
2. `settleGuess` (an effect that also runs on every mount of the set screen): when the match is at phase
   `guess` for tale `k`, I am its guesser, my secret document exists, and the author's secret document is
   present and not `locked` → play `{ t: 'guess', pick, stake, fib }` with `pick` and `stake` read back from
   **my secret document** and `fib` from the author's. `not-your-turn`, `finished` and `conflict` results
   are ignored (the move already landed). This makes a guess survive a reload or a lost connection between
   the two writes.
3. While waiting for the unlock show "Checking the net…"; after 8 seconds add "The tide is slow. Your guess
   is locked in and will land."
4. **Repair.** On mount, the author's phone re-writes its secret from the private draft copy if tale `k` is
   theirs, the phase is `guess`, and its secret document is missing.

**Pass this tale**: plays `{ t: 'pass' }`. No secret is written, no fins move, the fib stays private.
Passing is free and unattributed ("Skip. Plenty more in the sea."). Late fence guard: when
`useResolved(categoryDeck, [cat.id])` reports the category as `resting` (and not `stale`), neither phone renders
the statements; both show "This card is resting. On to the next." and the guesser's phone gets one button,
"Next tale", which plays `pass`.

**Fins.** A right guess (`pick === fib`) gives the guesser `stake` fins. A missed guess gives the author
`stake` fins. Stakes are free choices of 1, 2 or 3 each time. A set of six tales moves 6–18 fins in total.
The set's winner has more fins; equal is a draw.

**Tell me more**: after the reveal the guesser may tap one of the two truths. It adds
`Tell me more: “{statement}”` (cut to 120 characters) to the story queue with `owedBy: author` and records
`more[k] = index` in my `tailviews` document. One per tale.

### 4.9 Tall Tails: the game definition and the set screen's views

```ts
export const tailsGame = defineGame<TailsState, TailsMove, TailsConfig>({
  id: 'party-fishy.tails', name: 'Tall Tails', icon: '🐟',
  defaultConfig: { talesEach: 3 }, minMoves: 2, staleDays: 30, historyLimit: 12,
  rewards: false, stats: false,          // finishPlay pays and records; the kit still posts its result line
  setup, turn, move, result, summary, moves,
});
```

- `author(k) = k % 2` (seat 0 writes tales 0, 2, 4), `guesser(k) = 1 - k % 2`. `n = 2 × talesEach`.
- `setup` → `{ v: 1, n, k: 0, phase: 'tell', tales: [], fins: [0, 0] }`.
- `turn`: phase `tell` → `author(k)`; `guess` → `guesser(k)`; `over` → `null`.
- `move`, throwing `IllegalMove` otherwise:
  - `tell` (seat is `author(k)`, phase `tell`, `checkTale`-valid statements, `cat.text` 1–40 characters):
    append the tale, phase `guess`.
  - `guess` (seat is `guesser(k)`, phase `guess`, `pick` and `fib` in 0–2, `stake` in 1–3): store `pick`,
    `stake`, `fib` on the tale; add `stake` to `fins[pick === fib ? guesser(k) : author(k)]`; `k += 1`;
    phase `over` when `k === n`, else `tell`.
  - `pass` (same seat and phase as `guess`): mark the tale `passed: true`; `k += 1`; phase as above.
- `result`: phase `over` → `{ winner: fins[0] > fins[1] ? 0 : fins[1] > fins[0] ? 1 : 'draw', scores: fins }`.
- `summary`: `Tale {min(k + 1, n)} of {n} · {fins[0]}–{fins[1]}`.
- `moves(state, seat)` for `testGame`: in `tell` one canned tale; in `guess` the 27 guess combinations plus
  `pass`.
- No `ai`: Tall Tails is about a real person's life. The away alternatives are in section 2.

There is no built-in opponent. Payouts and the head-to-head record go through `finishPlay` (4.10), so the kit's
own `rewards` and `stats` are off. The kit still sends turn notices and posts the result line (7.3).

`nextTailsView(state, mySeat, seen, myGuessPending)` (pure), first match wins:

1. A tale I authored has `pick` or `passed` set and its index is not in `seen` → `result` for the lowest
   such tale ("Next" adds it to `seen`).
2. `myGuessPending` (my secret for tale `k` exists and the match is still at `guess`) → `checking`.
3. The tale I most recently guessed is not in `seen` → `reveal` for it ("Next" adds it to `seen`).
4. Phase `over` → `final`.
5. Phase `guess` and I am `guesser(k)` → `guess`.
6. Phase `tell` and I am `author(k)` → `tell`.
7. Otherwise → `waiting`.

`seen` is `tailviews.seen` (5.2).

### 4.10 Finish sequences (every part idempotent)

**Fishy Facts**, on my phone the first time I reach the summary:

1. `summary = scoreFacts(...)`.
2. `finishPlay(session, { tier, outcome: { kind: 'versus', winner: summary.winner === 'draw' ? 'draw' :
   seats[summary.winner] }, summary, participants, mode: 'facts', stats: { rounds: 1, truths: myTruths,
   landed: myLanded }, bests: { together: summary.together }, feed, summaryLine })`.
   - `tier`: `standard` when `played ≥ 3`, `quick` when 1–2, `none` when 0. Both partners receive the same.
   - `participants`: both ids when both sealed at least one non-null pick, else those who did.
   - `summaryLine`: "Found {t} of {played} truths together in Fishy Facts".
3. Guarded tallies and round record (5.3), retried on the next lobby visit when offline.
4. If `FinishResult.returnTo` is set the primary button becomes "Back to Moonpath".

**Barnacle's Catch**, after the third fact: `finishPlay({ id: 'solo.' + runId, moduleId: 'party-fishy' },
{ tier: answered ≥ 2 ? 'quick' : 'none', outcome: { kind: 'versus', winner: me | 'house' | 'draw' },
participants: [me.id], mode: 'solo', stats: { soloRuns: 1 }, feed: null })`. Barnacle's pick for fact `i`:
`barnacle.knows(runId + ':' + i, fact.difficulty)` → `T`, else `barnacle.pick(runId + ':' + i + ':d', ['D0',
'D1', 'D2'])`. You 1 per truth, Barnacle 1 per truth; more wins.

**Tall Tails**, on each phone when it sees the match `finished` (set screen, or the lobby for up to three
finished sets without my receipt): `finishPlay({ id: matchId, moduleId: 'party-fishy' }, { tier, outcome,
participants: [both], mode: 'tails', stats: { sets: 1, fins: myFins }, feed: null })` with
`tier` = `standard` when at least 4 tales were guessed, `quick` when 2–3, else `none`. `outcome` is `{ kind: 'versus',
winner }` (a member id or `'draw'`) for a set that reached phase `over`, else `{ kind: 'shared' }`. It is the only
head-to-head record of the set, and both players earn the same whatever it says. Then the guarded tallies and tale-book batch (5.3).

### 4.11 Lobby buckets

`factsBucket(session, me, watched, hasReceipt)` (pure), first match wins: `done` (finished, archived or my
receipt exists) · `reveal` (some fact `canReveal`) · `lineup` (some fact `canPick`) · `write` (some fact
`canWrite` and the partner has sealed at least one step) · `resume` (some fact `canWrite`) · `floating`
(everything else). Tall Tails rows come from `useMatches(tailsGame)`: `myTurn` rows go to the waiting stack,
other active sets count toward "tales out there".

### 4.12 Entry, quick start, launch from Moonpath

`usePartyEntry()` is read in `App.tsx` before routing:

- **Moonpath launch** (`launch` set): mode is always `facts` (an unknown mode falls back to it).
  `ensureHandoffSession(launch, make)` where `make` deals `clamp(rounds ?? 3, 1, 5)` facts and returns
  `{ moduleId, mode: 'facts', pace: 'live', reveal: 'per-step', config: { v: 1, flow: 'fact', facts }, steps
  }`. Both phones land in the same session with no lobby; after the summary `leaveTo(returnTo)`.
- **Quick start** (entry without a launch, `mode: 'facts'`): open the oldest Fishy Facts item in `reveal`,
  `lineup` or `write`; otherwise create a 1-fact async session and open it. `mode: 'tails'` → `/tails/new`.
  `mode: 'solo'` → start a catch.

### 4.13 Notifications

| When | Sent by | Text |
|---|---|---|
| My first seal in a round that the partner has not matched (fakes out, or picks out) | play-kit automatic `waiting` | kit default: "A bubble is waiting for you in Something Fishy." |
| My seal completed the last pick of the round and the partner sealed first | play-kit automatic `reveal` | kit default |
| The turn passes in a Tall Tails set; the set ends | Match kit | "Your turn in Tall Tails"; the kit's game-over note |

Nothing for live sessions, solo, skips or passes, and no reminders. Play-kit's budget (one per module per
recipient per local day) applies to the first two rows; Match kit turn notices are the kit's own.

---

## 5. Data model

### 5.1 Documents owned by the kits (read and written only through kit calls)

```ts
type OptionId = 'T' | 'P' | 'D0' | 'D1' | 'D2';

interface FactSnap {                     // a dealt fact, frozen
  id: string; text: string;              // stem with exactly one blank token '____'
  answer: string; alts?: string[]; decoys: [string, string, string];
  payoff: string; style: 'lower' | 'title'; kind: 'word' | 'phrase' | 'number' | 'name';
  difficulty: 1 | 2 | 3; category: string; topics?: Topic[];
}

// party-play-kit.sessions
type FactsSession = PartySession<FactsConfig, FactsStep, FactsSummary>;
interface FactsConfig { v: 1; flow: 'batch' | 'fact'; facts: FactSnap[] }
interface FactsStep { ph: 'w' | 'p'; f: number }
interface FactRow {                      // by seat: x = seat 0, y = seat 1
  f: number; id: string; counted: boolean; twin: boolean;
  xFake: string | null; yFake: string | null; xPick: OptionId | null; yPick: OptionId | null;
  xPts: number; yPts: number;
}
interface FactsSummary {
  v: 1; kind: 'facts'; seats: [MemberId, MemberId]; played: number;
  pts: [number, number]; truths: [number, number]; landed: [number, number]; house: [number, number];
  together: number; winner: 0 | 1 | 'draw'; rows: FactRow[];
}

// party-play-kit.entries: sealed, one per (session, step, member); hidden from the partner until both exist
type FakeEntry = Sealed<{ fake: string }>;    // write step; answer null = "Barnacle, you bluff" or fenced
type PickEntry = Sealed<{ pick: OptionId }>;  // pick step; answer null = skip

// Match kit: party-fishy.tails.matches (one document per set), party-fishy.tails.match-marks
interface TailsConfig { talesEach: 1 | 3 }
interface Tale {
  cat: { id: string; text: string; topics?: Topic[] };
  s: [string, string, string];           // in display order
  pick?: 0 | 1 | 2; stake?: 1 | 2 | 3; fib?: 0 | 1 | 2;   // set by the guess move
  passed?: true;
}
interface TailsState { v: 1; n: number; k: number; phase: 'tell' | 'guess' | 'over'; tales: Tale[];
  fins: [number, number] }
type TailsMove =
  | { t: 'tell'; cat: Tale['cat']; s: [string, string, string] }
  | { t: 'guess'; pick: 0 | 1 | 2; stake: 1 | 2 | 3; fib: 0 | 1 | 2 }
  | { t: 'pass' };
```

Deck-kit documents are touched through `useDeck` and `ComfortPanel` only (`.seen`, `.cycles`, fences). Story
queue and stamps live in play-kit collections. A session's JSON stays under play-kit's 16,000-character
limit: five snapshots are about 2.5 KB.

### 5.2 Documents owned by this module

```ts
// party-fishy.views — id `${sessionId}.${memberId}`; shared; written only by that member (merge)
interface ViewDoc { stamp?: { f: number; kind: 'funniest' | 'sweetest' | 'unhinged' }; later?: true }

// party-fishy.solo — id = runId (newId()); shared; written only by its player
interface SoloRun { v: 1; by: MemberId; startedAt: number; facts: FactSnap[];
  picks: (OptionId | null)[];            // grows one per answered fact; null = skip
  done?: true }

// party-fishy.secrets — id `${matchId}.${k}.${memberId}`; SEALED with key `${matchId}.${k}`
type TaleSecret = { fib: 0 | 1 | 2 }                       // written by the tale's author
               | { pick: 0 | 1 | 2; stake: 1 | 2 | 3 };    // written by the guesser

// party-fishy.drafts — id `${matchId | 'new'}.${k}.${memberId}` ('new.<me>' before the set exists); PRIVATE
interface TaleDraft {
  cats: { id: string; text: string; nudge: string; topics?: Topic[] }[];   // the dealt categories, up to 3
  spin: number;                          // index into cats
  s: [string, string, string]; fibIndex: 0 | 1 | 2 | null; talesEach?: 1 | 3;
  sent?: true; fib?: 0 | 1 | 2;          // after sending: the display index, kept for repair
}

// party-fishy.tailviews — id `${matchId}.${memberId}`; shared; written only by that member
interface TailView { seen: number[]; more?: Record<string, 0 | 1 | 2>;
  stamps?: Record<string, 'funniest' | 'sweetest' | 'unhinged'> }

// party-fishy.rounds — id = sessionId; the long-term record of a Fishy Facts round (written once, 5.3)
interface RoundRecord { at: number; seats: [MemberId, MemberId]; summary: FactsSummary;
  facts: { id: string; text: string; answer: string; payoff: string }[] }

// party-fishy.tales — id = matchId; the tale book (written once, 5.3)
interface TaleBook { at: number; players: [MemberId, MemberId]; fins: [number, number]; tales: Tale[] }

// party-fishy.tallies — id 'raft' and one per member 'm.<memberId>'; changed only inside guarded batches
interface RaftTally { rounds: number; facts: number; together: number; bestTogether: number;
  draws: number; sets: number; tales: number; setDraws: number }
interface MemberTally { pts: number; truths: number; landed: number; roundsWon: number;
  fins: number; caught: number; setsWon: number }

// party-fishy.counted — id = sessionId or matchId; the guard
interface Counted { at: number; by: MemberId }
```

Private: `party-fishy.drafts` (`{ private: true }` on create). Sealed: `party-fishy.secrets`. Everything
else is shared. Arrays in `views` and `tailviews` have a single writer and are replaced whole. After a set
ends the author's phone deletes its drafts for that match.

### 5.3 Compare-and-set

1. **Tall Tails moves**: through the Match kit (compare-and-set on the match document).
2. **Counting a round once**, whichever phone gets there first:

```ts
await db.load('party-fishy.tallies');      // so cachedBest is real and a cold cache never lowers the best
await db.batch([
  { op: 'set', coll: 'party-fishy.counted', id: session.id, data: { at: now(), by: me.id }, opts: { ifRev: 0 } },
  { op: 'set', coll: 'party-fishy.rounds', id: session.id, data: record },
  { op: 'inc', coll: 'party-fishy.tallies', id: 'raft', field: 'rounds', by: 1 },
  { op: 'inc', coll: 'party-fishy.tallies', id: 'raft', field: 'facts', by: summary.played },
  { op: 'inc', coll: 'party-fishy.tallies', id: 'raft', field: 'together', by: summary.together },
  // per seat i: 'm.<seats[i]>' pts += pts[i], truths += truths[i], landed += landed[i];
  // the winner's roundsWon += 1, or raft draws += 1;
  { op: 'merge', coll: 'party-fishy.tallies', id: 'raft',
    patch: { bestTogether: Math.max(cachedBest, summary.together) } },
]);
```

   `ConflictError` means the other phone counted it: swallow it. `OfflineError`: the lobby retries on mount
   for `done` sessions with a summary and no `counted` document (at most five per mount). Rounds with
   `played === 0` are not counted.
3. **Counting a set once**: the same pattern with id `matchId`: `set party-fishy.tales/<matchId>`, raft
   `sets +1` and `tales +guessed` only when the state reached phase `over` (a called-off set archives its
   guessed tales but adds nothing to totals); per seat `fins +fins[i]`, `caught +right guesses`; the
   winner's `setsWon +1` or raft `setDraws +1`.

Seals, drafts, solo picks and views are plain optimistic writes and work offline.

### 5.4 Ephemeral channel traffic

None of its own. `usePartnerState(sessionId, step)` (play-kit channel `party-play-kit.live`) drives
`SessionShell.partnerState` and its `touch()` is called on typing and option taps. Platform presence carries
only "on the Sandbar · Something Fishy"; never a fact, a category or a stake.

---

## 6. Content needed

All content is original, bundled and lazily imported. Heat 0 and depth 1 everywhere (categories may be depth
2). Ids are never renumbered or reused.

### 6.1 Fact deck `party-fishy.facts`: 200 verified facts

```ts
interface FishyFact {
  text: string;                    // the stem: one sentence, at most 140 characters, exactly one '____'
  answer: string;                  // 1–3 words, at most 24 characters
  alts?: string[];                 // other acceptable forms of the truth, for the truth check only
  decoys: [string, string, string];
  payoff: string;                  // one sentence, at most 140 characters, adds something new
  style: 'lower' | 'title';
  kind: 'word' | 'phrase' | 'number' | 'name';
  difficulty: 1 | 2 | 3;           // how guessable the truth is among the decoys (Barnacle: 85 / 60 / 35%)
  stability: 'timeless' | 'slow';
  verifiedOn: string;              // ISO date of the second, independent check
  sourceNote: string;              // where both checks were made; never shown to players
}
type FactCard = Card<FishyFact>;   // ids 'fsh-0001' …; depth 1, heat 0, minutes 1, mood ['playful']

export const factDeck = defineDeck<FishyFact>({
  id: 'party-fishy.facts', title: 'Fishy Facts',
  packs: [ /* one 'core' pack per category file, maxHeat 0 */ ],
  spacing: { noRepeatCategory: true },
});
```

| `category` | Count | What belongs |
|---|---|---|
| `animals` | 50 | anatomy, behaviour, collective nouns that major dictionaries record |
| `words` | 30 | names for small things, word origins, letters and punctuation |
| `land` | 25 | physical geography: rock, mountains, deserts, islands |
| `water` | 20 | oceans, rivers, ice, tides |
| `plants` | 20 | plants and fungi |
| `names` | 20 | how places, animals and objects got their names |
| `sky` | 15 | weather, light, the solar system's settled basics |
| `body` | 10 | the human body, tagged `topics: ['body']` |
| `food` | 10 | botanical and culinary origins; nothing about alcohol |

Writing rules:

- **The blank.** One blank per stem; the stem reads as a sentence with any option dropped in; no "a/an"
  directly before the blank unless every option takes the same article; the blank is never the first word.
- **One defensible truth.** If a careful reader could argue for a second answer, tighten the stem or cut the
  fact. Use `alts` for spelling variants and singular or plural forms.
- **Timeless.** No records, rankings, populations, counts that science keeps revising, living people,
  politics, brands or anything after 2000. `stability: 'slow'` for at most 20 facts.
- **Decoys.** Same `kind`, same grammatical shape, same register as the truth; each within 60–160% of the
  truth's length and within one word of its word count; pairwise different by `closeEnough`; plausible but
  certainly false (a decoy that is arguably true is a bug); for numbers, within the same order of magnitude.
  At least one decoy sounds *more* likely than the truth.
- **Payoff.** Adds one further true detail; never repeats the stem; verified like the fact itself.
- **Difficulty mix.** About 30% 1, 50% 2, 20% 3.
- **Stem variety.** `lintDeck`'s stem quota applies: no three-word opening on more than 8 facts (so at most
  8 stems may start "A group of").
- **Never used:** the well-worn disputed "facts" (how much of the brain people use, short animal memory
  spans, what can be seen from orbit, taste zones of the tongue, whether lightning repeats, what a camel's
  hump stores, the colour of any animal's milk or sweat, and similar). When in doubt, cut.

**Verification procedure** (the main risk of this module): each fact is checked twice, the second time
independently of the first (a different reference, starting from the answer and not from the stem), then the
decoys are each checked to be false, then the payoff is checked. `sourceNote` records both references.
A fact that fails or splits the two checks is cut, not reworded. If fewer than 200 survive, ship what
survives (minimum 150) and say so in the README.

Examples (original wording; they go through the same two checks as every other fact before shipping):

| id | category | stem | answer | decoys | payoff | d |
|---|---|---|---|---|---|---|
| fsh-0001 | animals | A group of flamingos is called a ____. | flamboyance | regatta · pageant · shimmer | Their pink comes from pigments in what they eat; the chicks hatch grey. | 2 |
| fsh-0002 | animals | Wombat droppings come out shaped like ____. | cubes | spirals · beads · wedges | The flat sides form in the last stretch of the gut, and the cubes stay where they are put. | 2 |
| fsh-0003 | words | The dot over a lowercase i is called a ____. | tittle | pippin · speck · mote | The lowercase j wears one too. | 3 |
| fsh-0004 | animals | An octopus has ____ hearts. | three | two · four · five | Two push blood through the gills; the third serves the rest of the body. | 2 |
| fsh-0005 | animals | Sea otters keep snacks in a loose pocket of skin under each ____. | forearm | cheek · haunch · hind leg | The same pocket often holds a favourite stone for cracking shells. | 3 |
| fsh-0006 | words | The smell of rain on dry ground is called ____. | petrichor | pluviance · terrasol · nimbry | It was coined in the 1960s from Greek words for stone and for the fluid in the veins of gods. | 2 |
| fsh-0007 | names | "Sahara" comes from an Arabic word that simply means ____. | desert (alts: deserts) | thirst · emptiness · gold | Which makes "Sahara Desert" roughly "Desert Desert". | 2 |
| fsh-0008 | water | The deepest known point in the ocean is called the ____ Deep. | Challenger (style: title) | Mariner · Endeavour · Meridian | The name comes from a survey ship that sounded the trench in the 1870s. | 2 |
| fsh-0009 | animals | Cats are unable to taste ____. | sweetness | saltiness · bitterness · sourness | The gene for the sweet receptor is switched off across the cat family, lions included. | 2 |
| fsh-0010 | animals | A snail feeds with a ribbon of tiny teeth called a ____. | radula | serrula · raspel · limula | Some sea snails use theirs as a drill to bore through other shells. | 3 |

### 6.2 Category deck `party-fishy.categories`: 60 Tall Tails categories

```ts
interface TaleCategory { text: string; nudge: string }   // text at most 40 characters, nudge at most 80
type CategoryCard = Card<TaleCategory>;                  // ids 'tlt-0001' …; depth 1–2, heat 0
export const categoryDeck = defineDeck<TaleCategory>({ id: 'party-fishy.categories', title: 'Tall Tails',
  packs: [ /* one core pack */ ], spacing: { noRepeatCategory: true } });
```

| `category` (group) | Count | Territory |
|---|---|---|
| `before` | 10 | life before the two of you met (never about past partners) |
| `small` | 8 | childhood and growing up (`topics: ['family']` where family is named) |
| `lately` | 8 | this week, this month, today |
| `eaten` | 6 | food and drink without alcohol |
| `learned` | 7 | jobs, school, lessons (`topics: ['work']` where work is named) |
| `places` | 7 | places been, slept, got lost |
| `oddities` | 8 | talents, collections, habits, beliefs once held |
| `brushes` | 6 | small mishaps, near misses, brushes with the nearly famous |

Rules: a category is a noun phrase, not a question; every adult can produce two truths for it without
shared history, money, kids, faith, drinking or a particular kind of family; nothing invites a confession
that could hurt the partner; no category about exes, bodies or health. The nudge suggests the *kind* of
detail that makes good cover and is a little dry. At least 25 categories reach before the relationship or
into corners a partner of ten years may not know.

Examples:

| id | group | text | nudge |
|---|---|---|---|
| tlt-0001 | before | Before we met | Something true about you that predates the two of you. |
| tlt-0002 | lately | This week | Small and recent. Dull truths make the best cover. |
| tlt-0003 | eaten | Things I have eaten | Odd snacks, brave orders, one regrettable sandwich. |
| tlt-0004 | learned | Jobs and school | Shifts, classes, a teacher, a terrible uniform. |
| tlt-0005 | small | Things I believed as a kid | Wrong ideas you held with total confidence. |
| tlt-0006 | places | Places I have fallen asleep | Sofas, ferries, tents, one classroom floor. |
| tlt-0007 | oddities | Things I was oddly good at | Somewhere between age six and sixteen. Trophies optional. |
| tlt-0008 | brushes | Brushes with the nearly famous | A handshake, a queue, a cousin's neighbour. |
| tlt-0009 | oddities | Things I have lost | Keys, a shoe, a bet, a whole afternoon. |
| tlt-0010 | lately | On my phone right now | Tabs, notes, alarms. They can't check. Probably. |

### 6.3 Barnacle

House lines come from play-kit (`barnacle.line`). This module adds `FISHY_LINES` (`content/lines.ts`), 8
lines per kind, at most 70 characters, passing `checkCopy`: `caughtBoth` ("Barnacle caught you both.
Barnacle will be mentioning it."), `twinFake` ("Same fake, twice. Barnacle threw it back."), `soloDraw`
("Level pegging. Barnacle demands a recount."), `catchStart` ("Three facts. Barnacle has already peeked at
none of them.").

### 6.4 Small banks

- `WRITE_TIPS` (8 lines, at most 60 characters): "Match the shape of a real answer." · "Boring sounds true."
  · "One specific word beats three vague ones." · "Spell it like you mean it."
- `TELL_TIPS` (8 lines): "Dull truths make the best cover." · "Put a real detail in the fib." · "Make one
  truth sound unlikely."
- `FOLLOW_UPS` (10 lines, at most 80 characters): "Ask them: where did that fake come from?" · "Ask them:
  which one did you nearly pick?" · "Which of these facts are you telling someone tomorrow?"
- "How it works" sheet: four lines per game, written by the builder in the overview's voice.

### 6.5 Content tests (`content/content.test.ts`)

- `lintDeck(facts, { trivia: true })` and `lintDeck(categories)` return no errors.
- Facts: count 150–200 with the category shares within ±3 of the table; id format and uniqueness; exactly
  one `____`; lengths; `checkFake(answer-as-fake)` is `'taken'` and each decoy collides only with itself;
  decoy length and word-count windows; decoys pairwise different and different from the answer and every
  `alt`; `verifiedOn` parses as a date; `sourceNote` non-empty; at most 20 `slow`; difficulty mix within
  ±10 points of 30/50/20; no stem contains its own answer; payoff differs from the stem.
- Categories: exactly 60 with the group counts above; length limits; no question marks; `checkCopy` clean.
- All small banks: length limits, uniqueness, `checkCopy` clean, none of the banned words in overview
  section 8.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Rewards (only through `finishPlay`)

| Play | Tier | Notes |
|---|---|---|
| Fishy Facts, 3 or more facts counted | `standard` | both players earn the same, whatever the points |
| Fishy Facts, 1–2 counted (includes "Just one") | `quick` | |
| Barnacle's Catch, 2 or more answered | `quick` | one participant, no Pearl |
| Tall Tails set, 4 or more tales guessed | `standard` | Match kit rewards are off; this is the only payout |
| Tall Tails set, 2–3 guessed (short set, or called off) | `quick` | |
| Anything else | `none` | |

Pair Pearl eligibility whenever `participants` holds both members (play-kit decides and caps). Never
rewarded: winning, points, fins, stakes, words typed, skipping or not skipping. Deck completion XP through
`rewardDeckComplete` for both decks.

### 7.2 Notifications

Section 4.13. No reminders and nothing about inactivity.

### 7.3 Activity feed

| Moment | Text | Source |
|---|---|---|
| First play of the module | kit default | `finishPlay` automatic |
| A round with 5 counted facts and `together === 5` | "found all five truths together in Fishy Facts" | `feed` in `finishPlay`, link `sessionLink(session)` |
| A Tall Tails set ends | the Match kit's own result line | Match kit |

Every other finish passes `feed: null`. Never posted: a fake, a statement, a fact's answer, a stake.

### 7.4 Stats

Displayed numbers come only from `party-fishy.tallies` (guarded, counted once):

- "{rounds} rounds · {together} truths found together · best {bestTogether} of 5"
- "Points: {me} {pts} · {partner} {pts}" and "Fakes that landed: {me} {landed} · {partner} {landed}"
- "{sets} sets · Fins: {me} {fins} · {partner} {fins} · {tales × 2} true things learned"

Always counts, never a percentage. `finishPlay` also receives the `stats` and `bests` in 4.10 for the kit
counters; the platform head-to-head record gets Fishy Facts rounds and Tall Tails sets from
`finishPlay` (versus outcome), once each.

---

## 8. Juice and delight

- **Sealing a fake:** the typed words curl into a bubble that floats to the shell header; `partySfx.seal()`,
  `haptics.light()`. A `'taken'` fake makes the field shake and a tiny net swipe across it.
- **Line-up:** options drop in one by one like fish on a line (60 ms apart). A selected option gets a small
  hook icon.
- **Reveal:** the blank fills with the truth letter by letter; the other options flip over to show their
  author: the partner's otter, or Barnacle with a monocle. Both found it: wave ripple, `partySfx.twin()`,
  `haptics.success()`, otters `delighted`. Hooked by the partner's fake: the option wiggles like a caught
  fish, `partySfx.discovery()`, partner otter `smug`. Caught by a decoy: Barnacle's chip bobs once.
- **Stamp:** `partySfx.stamp()` and an ink-press on the fake.
- **Summary:** points count up side by side; "truths together" fills five small shells; all five together
  triggers `celebrate('shells')` once.
- **Wheel:** reel ticks with `sfx.play('tick')` slowing to a stop, then `sfx.play('pop')`.
- **Fins:** staking raises one, two or three fins out of a strip of water. On the reveal the staked fins
  swim across to whoever won them, with `sfx.play('splash')` and `floatText('+3', target)`.
- **Tale reveal:** the two truths settle with a tick icon; the fib's card flips to show a fish skeleton
  doodle and the word "Fib".
- **Barnacle's Catch:** Barnacle's pick is shown a beat after mine, with a smug or sheepish bob.
- Reduced motion: every item becomes a cross-fade; sounds and haptics follow device preferences.

---

## 9. Accessibility and settings

- Every option, statement and stake is a real `<button>` or radio with its full text as the name; selected
  state is exposed; focus order follows reading order.
- Reveals are announced as text (3.6, and for tales: "Statement 2 was the fib. You picked statement 2 and
  staked 3 fins. 3 fins to you."). Authorship and results use icon plus words, never colour alone.
- Fishy Facts never requires typing: "Barnacle, you bluff" is always available, and picks are taps.
  Tall Tails needs three short sentences by its nature; drafts autosave so they can be written in pieces
  and with the phone's dictation.
- No timers anywhere in the module.
- The wheel has a plain "Spin" button, announces "Category: {text}", and under reduced motion shows the
  result without spinning. Fins and counts are also written as numbers.
- Text scales to 200%: options and statements stack and wrap; the stake control wraps to three rows.
- Comfort (fences) is reachable from the lobby menu through deck-kit's `ComfortPanel`. Fences apply to facts
  and categories at deal time, and the late guards of 4.6 and 4.8 cover fences added afterwards. The module
  adds no settings of its own.
- Copy: second person, gender-neutral, none of the banned words in overview section 8; nobody is ever
  called a liar; a missed guess is never "wrong".

---

## 10. Acceptance checklist

1. The lobby opens instantly from cache; "Just one" puts a fact on screen in one tap.
2. "Deal 5" creates one session whose five facts are identical and in the same order on both phones.
3. A fake that matches the truth, an `alt` or a decoy (ignoring case, accents, articles, number words,
   plurals and small typos) is refused with one identical message; a fake of 1–40 characters otherwise
   seals; "Barnacle, you bluff" seals no fake.
4. Before both fakes of a fact are sealed, neither phone shows the other's fake or any line-up for it.
5. A line-up shows the truth, the partner's fake and three decoys, never my own fake, in an order that
   survives a reload and differs between the two phones; all options share one letter-case style.
6. Twin fakes produce a four-option line-up on both phones with the Twin Tide line; a missing partner fake
   also produces four options.
7. Scoring matches the table in 4.4 for all six pick combinations; a fact skipped at the pick by either
   partner appears in no reveal and no total.
8. The reveal shows the truth, who wrote every option, who picked what, points, and the payoff line; one
   stamp per round can be given to the partner's fake.
9. The summary shows "truths together", both point totals, who took the round or "Dead heat", and matches
   byte for byte on both phones; neither "wrong" nor "lose" appears anywhere.
10. Fact-by-fact flow (live and Moonpath): each fact goes write → line-up → reveal before the next; "Keep
    going" lets one partner write ahead and returns them when the blocked fact opens.
11. Barnacle's Catch plays three facts with four options each, shows Barnacle's seeded pick after mine, pays
    `quick` once and marks the three facts as seen for the Raft.
12. Tall Tails: the wheel lands on a dealt category with two re-spins; a tale needs three distinct
    statements of 3–80 characters and a chosen fib; a draft survives a reload and is invisible to the
    partner.
13. The fib's position is unreadable on the guesser's phone until their guess is locked (the author's secret
    document is `locked`); after "Lock it in" the reveal appears with the author offline, and the guess
    cannot be changed. Killing the app between the two writes still lands the same guess on reopening.
14. Fins: a right guess moves the stake to the guesser, a missed one to the author; a pass moves none;
    after six tales the set ends with the correct totals and winner or draw; "Tell me more" adds exactly one
    story-queue item per tale.
15. **Two-phone scenario.** (a) B is offline. A deals 5 and seals five fakes, then banks a second round's
    fakes; A sees "2 rounds sealed and floating". (b) B comes online to one inbox item and two rows in the
    stack; B writes five fakes and at once gets five line-ups, picks all five. (c) A, now with B offline,
    opens the round, picks five and sees reveal 1 immediately. (d) B opens later and sees the same reveals
    and the same summary. (e) Each partner is rewarded once; reloading the summary grants nothing more.
    (f) Shared totals rise by exactly one round. (g) A fact whose topic either partner fenced is never
    dealt.
16. Launched from Moonpath (`mode=facts&rounds=3`) both phones land in the same three-fact session without a
    lobby, play fact by fact, and the summary's main button returns to Moonpath with a handoff line.
17. Not paired yet: solo and banking fakes work; live play and Tall Tails are gated.
18. Offline: writing fakes, picking, drafting a tale and solo play all work and sync later; sending a tale
    and guessing say they need a connection and keep their state.
19. `node scripts/check.mjs party-fishy` is clean: unit tests cover `checkFake`, `buildLineup`,
    `styleOption`, `scoreFacts`, `nextFactsView`, `factsBucket`, `tailsGame` (via the Match kit's
    `testGame`), `checkTale`, `nextTailsView`, the solo scorer and the content lint.
20. `node scripts/play.mjs party-fishy` passes the scenario in 11.3; screenshots at 390 px show no clipped
    option or statement text in both themes, and no horizontal scroll at 360 px.

---

## 11. Build notes

**Size:** L, about 2,500 lines of code excluding content (200 facts ≈ 70 KB and 60 categories ≈ 6 KB, lazily
imported per pack).

### 11.1 File breakdown

```
src/features/party-fishy/
  feature.ts                 id 'party-fishy', title 'Something Fishy', tagline 'Hide your fib among Barnacle\'s', icon '🐟'
  App.tsx                    PartyProviders, usePartyEntry, routes
  config.ts                  constants (section 4)
  decks.ts                   factDeck, categoryDeck, toSnap
  content/facts.animals.ts  facts.words.ts  facts.land.ts  facts.water.ts  facts.plants.ts
  content/facts.names.ts  facts.sky.ts  facts.body.ts  facts.food.ts
  content/categories.ts   content/lines.ts   content/tips.ts   content/content.test.ts
  logic/types.ts             shapes from section 5
  logic/fake.ts              cleanFake, checkFake, sameText, styleOption     (+ fake.test.ts)
  logic/lineup.ts            buildLineup                                     (+ lineup.test.ts)
  logic/score.ts             scoreFacts, verdictFor, tierFor, scoreSolo      (+ score.test.ts)
  logic/flow.ts              nextFactsView, factsBucket                      (+ flow.test.ts)
  logic/tails.ts             tailsGame, checkTale, author, guesser, nextTailsView   (+ tails.test.ts)
  hooks/useFactsSessions.ts  buckets over useModuleSessions
  hooks/useFactsFinish.ts    finish sequence and guarded batch (rounds)
  hooks/useTailsFinish.ts    finishPlay for sets, guarded batch (tale book)
  hooks/useTaleDraft.ts      private draft: load, autosave, deal categories, send sequence
  hooks/useTaleSecret.ts     sealed secret: lock in, settleGuess, repair
  screens/Lobby.tsx  NewSheet.tsx  FactsSession.tsx  WriteView.tsx  PickView.tsx  FactReveal.tsx
  screens/FactsSummary.tsx  SoloRun.tsx  TaleEditor.tsx  CategoryWheel.tsx  TailsSet.tsx
  screens/TaleGuess.tsx  TaleReveal.tsx  TailsFinal.tsx  History.tsx
  e2e.play.mjs   README.md
```

Content is the long pole and is independent of the code: one engineer builds the engine against the ten
example facts and ten example categories while the fact files are written and verified.

### 11.2 Pure logic that needs unit tests

- `checkFake`: truth, `alts`, each decoy, case and accent variants, article, plural, number word versus
  digit, one-typo variants; empty; 41 characters; a clearly different fake passes.
- `styleOption`: `lower`, `title`, number kind, trailing punctuation.
- `buildLineup`: always contains `T` and three decoys; `P` present, absent for null, absent for twins,
  absent for a colliding fake; deterministic per viewer; the two viewers get different orders for most
  seeds; never contains my own fake.
- `scoreFacts`: the six rows of 4.4, skipped picks, null fakes, twins, totals, winner and draw, identical
  output when the two entry lists are swapped together with the seats.
- `nextFactsView`: every branch of 4.5 in both flows, including the three consequences listed there;
  `factsBucket` for each bucket.
- `tailsGame`: turn order for 6 and 2 tales, fins for right, missed and passed guesses, illegal moves (other
  seat, other phase, bad statements, bad stake), result and draw, `testGame` playthrough.
- `checkTale`, `nextTailsView` (each of the seven rules), the send-order shuffle keeps the fib on the right
  statement.
- `scoreSolo` and Barnacle's seeded pick; content lint (6.5).

### 11.3 `e2e.play.mjs` scenario

1. A taps "Just one", writes a fake, seals; B's lobby shows "1 fact needs your fake".
2. B writes a fake, gets the line-up, picks; A opens the line-up, picks, sees the reveal; B's lobby shows a
   reveal row; both reach summaries with the same points. Screenshot both.
3. A types the true answer of the next round's fact (the script reads it from the session document) and sees
   the "already in the net" message.
4. A starts a short Tall Tails set (1 each), writes a tale, sends; B guesses with a 3-fin stake and sees the
   reveal; B writes a tale; A sees the result of the first tale, guesses; both see the final fins.
   Screenshot the guess, the reveal and the final.
5. A plays Barnacle's Catch to the end. Reload both phones on their last routes: same views, wallet
   unchanged.

### 11.4 Kit assumptions and fallbacks (decided here so nobody has to ask)

| Assumption | If the kit differs |
|---|---|
| Sealed documents (`WriteOpts.sealed`) reveal as soon as both exist, also with an asymmetric pair (author's `{ fib }`, guesser's `{ pick, stake }`) | Honour-system fallback named by PLATFORM section 7: keep `fib` in the author's `tell` move under the key `z` as `(fib + charCodeSum(matchId)) % 3`, never render it before the guess move; drop `party-fishy.secrets`. Flag it in the README |
| `@/core/match` exports `useMatch(game, id)`, `useMatches(game)` and `MatchShell`, and a variant id `party-fishy.tails` routes at `/tails/m/:id` (the engine's `matchLink` builds exactly that path) | Mount `createMatchFeature(tailsGame, TailsBoard)` under `/tails/*` and put the views of 3.10 inside `TailsBoard`; the lobby reads `useCollection('party-fishy.tails.matches')` |
| A game may switch off the kit's payouts and records with `rewards: false, stats: false` (true today) | Nothing to do |
| Play-kit lists a round in `toReveal` while write-step reveals are unwatched, so the Sandbar may label "line-ups ready" as a reveal | Accepted; opening it lands on the right view. This module's own lobby uses `factsBucket` |
| `createSession` accepts 2–10 steps with `per-step` reveal and config of about 2.5 KB | Within `MAX_STEPS_PER_STEP` (20) and the 16,000-character limit |
| `deck.deal(n)` works without a filter for decks with no bottles | Pass `{ include: { custom: false } }` |
| `useFinishReceipt(id)` works for non-session targets (`solo.<id>`, match ids) | Read `FinishResult` from the `finishPlay` promise and keep it in component state |

Data other kits hold for this module (send as a request if it differs):

- `PARTY_CATALOG` row as already listed in play-kit 6.1: `quick: { label: 'One fishy fact', mode: 'facts',
  rounds: 1 }`, `embed: { modes: ['facts'], defaultRounds: 3 }`, `paces: ['async', 'live']`, `solo: true`.
- No `BOTTLE_SLOTS` row in v1.

### 11.5 Risks

- **Fact accuracy.** One false "fact" spoils trust in the whole game. Budget real time for 6.1's procedure;
  cut freely.
- **Reveal reliability.** Never derive a line-up or a reveal from local guesses; render only what the sealed
  hooks report as revealed.
- **The two-write guess.** `settleGuess` must be the only code path that plays a guess move, and it must
  read the guess back from the sealed document.
- **Authorship tells.** Typed fakes can betray themselves by style; `styleOption` and the decoy rules cover
  case and shape, and the tips cover the rest.
- **Solo drains the shared deck.** Kept visible through `DeckProgress`; the second tide reshuffles.

### 11.6 v1 versus later

**v1 (must):** Fishy Facts in batch and fact-by-fact flows; Barnacle's decoys; the truth check; payoff
lines; stamps; twin and missing-fake line-ups; summary with points and truths together; banking, withdraw,
wrap up; Barnacle's Catch; Tall Tails with wheel, private drafts, sealed fib, stakes and fins, pass, tell me
more, final; launch from Moonpath and quick start; guarded totals, round records and tale book; history;
late fence guards; all tests in 11.2; the two-phone e2e.

**Later:** partner-written facts about themselves (a `party-fishy.about-me` bottle slot: stem, truth, and
Barnacle-style decoys written by the author); themed fact packs (opt-in `theme` packs such as "Deep Sea" and
"Old Words"); a 400-fact bank and 90 categories; a pocket tale written ahead while a guess is pending;
one-phone Tall Tails told aloud; a "has this changed?" replay of old categories; best bluffs offered to the
keepsake shelf; a fourth house decoy when a partner writes no fake; Barnacle commentary on long-running
head-to-head totals.

---

## Changes

Corrections after checking this spec against the kit code. Everything else is unchanged.

- 4.9, 4.10, 7.4, 11.4: Tall Tails sets `rewards: false, stats: false` and passes a `versus` outcome to `finishPlay`, so a set is recorded once. Before, it counted as two plays.
- 4.6, 4.8: resting facts and categories are found with `useResolved` and skipped for both partners, not only on the phone whose fence matches.
- 5.3: load the tallies before writing `bestTogether`.
- 6.1: decoys of fsh-0003 and fsh-0005 now pass the length lint; the disputed word origin in fsh-0001's payoff is replaced.
