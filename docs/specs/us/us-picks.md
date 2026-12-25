# `us-picks` — Fair Pick

Feature · size M (upper edge) · priority 2 · depends on `us-common-kit`, `us-seal-kit`
Route `/f/us-picks` · collections `us-picks.picks`, `.votes`, `.ranks`, `.sets`, `.slips`, `.hidden`, `.tokens` (phase 2)

`docs/BRIEF.md` and `docs/PLATFORM.md` are binding. `docs/specs/us/_overview.md` defines the kits this module
calls. Where a kit's own spec or `index.ts` differs from the signatures quoted here, the kit wins; section 11.4
lists every kit behaviour this spec relies on and what to do if one is missing. Section 11.5 lists where this
spec refines the architect's brief, and why.

---

## 1. Summary and fantasy

Fair Pick ends "I don't mind, you choose". Any small decision (dinner, a film mood, Saturday, whose turn it is to
face the bins) becomes a question with a handful of options, and the two of you settle it in one of four
ways: **swipe** privately until something is a yes for both, **strike out** the ones you can't face, **rank** in
secret and take the best overlap, or hand it to the sea and **let the tide decide**.

It is fun for two because nobody has to pitch an idea and watch it sink, nobody has to be the one who always
chooses, and the answer arrives with a drum roll and two otters holding it up. It also has a memory: it knows your
usuals, it doesn't offer last night's dinner again, and it writes down what the tide said, so nobody can quietly
spin again.

- **First thirty seconds.** Tap "Dinner", see eight cards already dealt, tap Start, swipe. The first mutual yes
  bursts on both phones.
- **After a month.** The decks deal old favourites beside things you have never been offered, your own saved sets
  take two taps, and the log has become a funny little record ("the tide has spoken: soup, again").

---

## 2. Modes and two-player model

A **pick** is one shared document: a question, 2–16 options, a mode and a stage. Everything is asynchronous over
synced documents. There is no realtime channel traffic and nothing needs both phones online; with both online,
each step appears on the other phone within about a second, so it also works side by side on a sofa.

| Mode | Model | In v1 | Options |
|---|---|---|---|
| **Swipe** | Blind match: both swipe every option in private, only mutual yeses surface | yes | 3–16 |
| **Strike-out** | Async turns: one lists, the other strikes, the first chooses | yes | 3–5 |
| **Tide** | Shared seeded draw: coin, wheel or clam shuffle | yes | 2–12 |
| **Rank** | Sealed pair of top threes, best overlap wins | phase 2 (its engine ships in v1 as the swipe runoff) | 3–8 |

### 2.1 What each partner sees

A starts, B is the partner.

**Swipe**

| Moment | A's phone | B's phone |
|---|---|---|
| A starts | A's own card stack | Inbox: "{A} has a question for you two: Dinner tonight?" Opens the same options in B's own order |
| A swipes Yes / Maybe / No | A's own progress only | Nothing at all |
| Both said yes to one option, mid-swipe | Banner "You both said yes: Dumplings" with **That'll do** and **Keep swiping** | The same banner |
| A finishes first | "Your half's in." Two clams, B's dim. **Go ahead with one of mine** if it can't wait | "{A}'s half is in. Yours whenever you like." |
| Both finish: one mutual yes | The reveal | The reveal |
| Both finish: several | **Runoff**: tap your favourites in order, in secret; the best overlap wins | Same |
| Both finish: no mutual yes, but options you were both at least a maybe on | "No matching yeses, but you're both open to these" → runoff | Same |
| Both finish: nothing in common | "Nothing crossed this time." Fresh handful · Let the tide pick · Put it away | Same |

A **no** is never shown, counted or hinted at. The partner's phone never receives which option was a no.

**Strike-out** (roles are set on the start screen: "I'll list, {B} strikes" is the default, "{B} lists, I'll
strike" is the other)

| Stage | Lister's phone | Striker's phone |
|---|---|---|
| `list` (only when the partner lists) | "{A} wants your shortlist." The option editor | "{B} is making the list." |
| `strike` | "Off to {B} for striking." **Let the tide strike** if it can't wait | The options with a rope each: "Send up to two out to sea" |
| `choose` | The survivors, big buttons: "Yours to choose" | "Down to three. {A} has the last word." **Let the tide choose** if it can't wait |
| decided | The reveal | The reveal |

**Tide**: either phone starts it and either phone sets it going. The result is a function of the pick itself, so
both phones show the same spin and the same answer. A partner who was away gets "The tide rolled while you were
out" with **Watch it** and **Just tell me**.

### 2.2 When the partner is away

Every waiting screen has a real way forward that says plainly what happened. None of them has a timer or a
"they haven't…" line.

| Waiting on | Way forward | Result line afterwards |
|---|---|---|
| Their swipes | **Go ahead with one of mine**: choose from my own yeses | "{A} went ahead with this one." |
| Their runoff order | **Any of these is fine: let the tide pick** | "All good options, so the tide picked." |
| Their list | **I'll list instead**: swaps the two roles, straight to the editor | (normal) |
| Their strikes | **Let the tide strike**: seeded strikes on their behalf | "The tide did {B}'s striking." |
| Their final choice | **Let the tide choose** from the survivors | "The tide had the last word." |

Things worth doing alone: swipe your half now, build and tidy saved sets, ask the tide, browse the decks and hide
what never suits you two, read the log.

### 2.3 Offline

- Work offline and sync later (plain writes): starting a pick, swiping, finishing a half, sealing a runoff order,
  spinning the coin or the wheel, editing sets, hiding deck cards, deleting from the log.
- Need a connection (compare-and-set): strike, choose, clam shuffle, "That'll do", every "way forward" in 2.2
  except the coin and wheel, and the automatic step that turns two finished halves into a result.
- A compare-and-set action tried offline keeps the selection in my private slip and toasts "You're out of range.
  Kept here for when you're back." On reconnect the same screen shows the selection and its button; nothing is
  sent without a tap.
- One quiet banner per screen, from `useConnection()`: "Out of range. Your half still counts and will sync."

### 2.4 Not paired yet

`usePartner() === null`: the hub, decks, saved sets, the log and Tide work fully. Swipe, Strike-out and Rank are
shown on the start screen but wrapped in `PartnerGate`. No partner notifications are sent.

---

## 3. Screens and flows

Routes, all restorable from the URL. `App.tsx` calls `useUs()`, loads deck content (lazy `import('./content')`)
and mounts the root watchers of section 4.12.

| Route | Screen |
|---|---|
| `/` | Hub |
| `/new` | New pick. Target of the `new-pick` handoff |
| `/new/deck/:deckId` · `/new/set/:setId` · `/new/mode/:mode` · `/new/again/:pickId` | The same screen, prefilled |
| `/pick/:id` | A pick: body follows its stage. Target of `UsRef` kind `pick` |
| `/sets/:id` | Edit a saved set (`/sets/new` creates one) |
| `/log` | Past decisions |
| `/decks` · `/decks/:deckId` | Browse a deck, hide or bring back cards |

Unknown paths and unknown ref kinds redirect to `/`. Content shows `Skeleton` in its own shape while it loads;
documents render from the cache at once; never a spinner for sync.

### 3.1 Hub (`/`)

`Screen title="Fair Pick"`, action: overflow `Menu` (Decks, The log, Settings). Top to bottom:

1. **Now** (0–3 `Card`s, from `hubPicks()`, 4.11): the open picks, my move first.
   - My move: question in `font-display`, one line, one primary button. "Your half?" → Swipe · "Send up to two out
     to sea" → Strike · "Three left. Yours to choose" → Choose · "Two survivors" → Runoff.
   - Not my move: smaller, no button: "Your half's in" · "Off to {name} for striking". Tap opens the pick.
   - More than three → "＋ n more" expands in place.
2. **"What are we deciding?"**: six large tiles, two columns: Dinner 🍜 · Takeaway 🥡 · Film night 🎬 · Cozy
   night 🕯️ · Weekend 🌤️ · Chore swaps 🧽. Tile → `/new/deck/:deckId`. A seventh full-width tile: "Something
   else" ✏️ → `/new`.
3. **"Ask the tide"**: a slim card with a small bobbing coin → `/new/mode/tide`.
4. **Our usuals**: saved sets as tiles (emoji, name, "Last time: {title}"), horizontal scroll, most recently used
   first, last tile "＋ New". Hidden until there is one; before that a single line after the first decision:
   "Same options every week? Save them once."
5. **Lately**: the three latest decisions as `ListRow`s (winner, question, `TimeAgo`) and "See the log". Hidden
   when empty.

Brand-new Raft: sections 1, 4 and 5 are absent; under the tiles both otters shrug at each other with the line "I
don't mind. You choose. No, you choose."

### 3.2 New pick (`/new…`)

One scrolling screen, sticky footer with the primary button. Everything has a default, so arriving from a deck or
a set means Start is the only tap needed.

1. **The question.** `TextField` "What are we deciding?" (1–80 chars). Suggestion chips when empty (6.8).
2. **The options.** A wrapping field of toggle chips: filled = in, outlined = left out. Header: "{n} in".
   - `TextField` "Add an option" (≤ 60 chars) with an Add button. Enter adds and keeps focus; commas and new lines
     split into several. Typed options go in switched on.
   - "Deal from a deck" → deck `Sheet` (six decks) → adds that deck's handful (4.3), switched on.
   - When the pool came from a deck: "Shuffle" replaces unticked **and** ticked deck cards with a new handful;
     typed options stay.
   - Each chip toggles on tap. A `Menu` per chip (long-press or its "⋯" button): Remove; for deck cards also
     "Hide from our decks".
   - More than 16 in: the chip refuses with the toast "Sixteen's plenty. Swap one out?"
3. **How?** Four large radio cards with a one-line promise each:
   - Swipe "Only what you both want shows up" · Strike-out "One lists, one strikes, one chooses" · Tide "Out of
     your paws" · (phase 2) Rank "Top three each, best overlap wins".
   - A mode that doesn't fit the count is dimmed with the fix, not hidden: "Needs 3 to 5. You have 8." with a
     button "Trim to 5" (keeps the first five switched on).
   - Strike-out, when chosen, shows a `SegmentedControl` "I'll list" | "{name} lists". With "{name} lists" the
     options section collapses to "{name} will fill this in" and options are not required.
   - Tide, when chosen, shows its instrument: `SegmentedControl` Coin (exactly 2) · Wheel (2–12) · Clams (3–5),
     unfit ones disabled with the reason, and for exactly 2 options a `Switch` "Best of three".
4. Footer: primary **Start** ("Send the question" for Strike-out, "Ask the tide" for Tide). Disabled only while
   the question is empty or no mode fits; the reason is written above the button.
   Ghost: "Save as a usual" (when ≥ 2 options are in).

Prefill rules: handoff → question and options from the draft, the first 16 switched on, mode by 4.2, a `RefChip`
"From {title}" at the top; `done()` is called on Start and on back. Set → its question, options and last mode.
Deck → its question, a dealt handful, its default mode. Mode → that mode preselected. Again → 4.10. The form state
is component state plus my private draft (`us-picks.slips/draft.<me>`, debounced 600 ms) so a reload loses
nothing; Start and back clear it.

### 3.3 Pick (`/pick/:id`)

Header: the question; subtitle: mode and "{n} options"; actions: `ThreadButton target={pickRef}`, `Menu` ("Call it
off", "Save options as a usual"). If the pick has `from`, a `RefChip` sits under the header.

Body by stage:

**`swipe`, my half open.** `SwipeStack` with `cards = main.queue`, `labels = { yes: 'Yes', later: 'Maybe', no:
'Not tonight' }` ("Not this one" when the question's deck is not food, takeaway, film or cozy), `onUndo`. Above it
"{k} of {n}" dots. Card face: tinted band, 72 px emoji, title in `font-display`, the hint line, and a small ribbon
"Old favourite" when it has won before. First card only: "Maybes stay tucked away unless you're both open to it."
   - Mutual yes: banner for as long as it is unanswered (not a toast): "You both said yes: {title}" ·
     **That'll do** (primary) · **Keep swiping**. A second match replaces the text with "You both said yes to
     {n}" and **That'll do** opens a two-line chooser. The stack stays usable underneath.
   - Last card gone: "That's your half." with a 4-second bar and **Undo last**; then the half is locked (4.4).

**`swipe`, my half in.** Two `Clam`s (mine sealed, theirs dim). Line from 6.8. Matches so far, if any, as cards
with **That'll do**. Secondary: **Go ahead with one of mine** → `Sheet` listing my yeses (else my maybes) →
confirm "Go with {title} for you both?". `WaveButton about={pickRef} presets={['paw-tap']}`.

**`runoff`.** Title "Down to {n}" (or, when `near`, "No matching yeses, but you're both open to these"). Cards in
pick order; tap in order of preference to stamp 1, 2, 3; tap again to remove and renumber. With exactly two,
one tap is enough. Primary **Seal my order**. Ghost **Any of these is fine: let the tide pick**. After sealing: my
order, two clams, and the same ghost button. Special case one finalist (`near` only): no ranking, just **Go with
{title}** and **Not tonight** (→ stage `none`).

**`list`.** Mine: the option editor from 3.2 with "Pick up to five" and **Send for striking** (3–5). Theirs: "{name}
is making the list." with **I'll list instead**.

**`strike`.** Mine: each option is a buoy on a rope; tap to cut it loose (it drifts right and dims), tap again to
haul it back. Counter "Up to {k}". Primary: "Send {m} out to sea", or "All fine by me" with none selected. Theirs:
the list, "Off to {name} for striking.", ghost **Let the tide strike**.

**`choose`.** Survivors as big cards; the struck ones small and struck through underneath ("Out at sea"). Mine: tap
a card → it lifts → **That's the one**. Theirs: "{name} has the last word." and ghost **Let the tide choose**.

**`tide`, not yet spun.** The instrument, full width, idling. Primary: "Flip it" / "Spin it" / (clams) "Shuffle",
then "Tap a clam". Under it: "One go. It gets written down." If today's log already holds the same question with
the same options, a `confirmDialog` first: "The tide already answered this today: {title}. Ask anyway?"

**`none`.** Both otters look at an empty net. "Nothing crossed this time. No harm done." Primary **Fresh handful**
(when the pick came from a deck or set with ≥ 3 unused options, else **Try other options** → `/new/again/:id`);
secondary **Let the tide pick** (from all the options); ghost **Put it away**.

**Decided.** The reveal (section 8) once per person, then the **decided card**: both otters holding a board with
the winner's emoji and title; the question above; the "how" line (4.9); the runner-up line if any;
`ReactionRow` and `ThreadButton` ("Second thoughts?"). Buttons:
   - **Tell the chat** (`canHandoff('us-chat', 'compose')`): `{ text: 'Decided: {title}', share: pickRef }`.
   - **Put it on the calendar** (`canHandoff('us-calendar', 'new-event')`): `{ title, from: pickRef }`.
   - **Save options as a usual** (hidden if it came from a set).
   - Ghost **Ask again, out loud** (4.10).

**Called off / replaced / missing.** `shelved` with `nextId` → a card "There's a fresh handful" linking to it, and
an automatic replace-navigation if the screen was open when it changed. `shelved` without → "This one was put away."
and **Bring it back** (30 days). Unknown id → `EmptyState` "This one drifted off." with "Back to Fair Pick".

### 3.4 Saved sets (`/sets/:id`)

`TextField` name (≤ 40), `EmojiPicker`, `TextField` question (default: the name with a question mark), options as
rows with rename, remove, and an add field (2–24), "Usually we…" mode select. Saves on change once it exists;
`/sets/new` has a Create button. Overflow: Remove ("Remove '{name}' for both of you?", soft delete, Undo toast).

From the hub, **tapping a set tile is tap one; Start is tap two.** If the set has more than 16 options, or its mode
takes fewer, the prefill switches on a dealt handful (4.3) of the right size.

### 3.5 The log (`/log`)

Decided picks, newest first, grouped by month. Row: emoji, winner, question, how-glyph with its text label (Match,
Strike-out, Tide, Went ahead), date. Filter chips: All · one per deck used · one per set used. Tap → the pick.
Overflow per row: "Ask again", "Remove from the log" (soft delete, Undo). A redone pick shows "asked again" and
links to its successor. Virtualise beyond 60 rows. Empty: icon ⚖️, "Nothing decided yet", "Dinner's a good place to
start.", action "What's for dinner?".

### 3.6 Decks (`/decks/:deckId`)

A plain list of the deck's cards: emoji, title, hint, "Last picked {day}" when known, and an eye toggle "Offer
this" / "Hidden". Hidden cards sink to a "Never offered" group at the bottom. The list is shared and unattributed:
"Allergies, grudges, that one restaurant. Hide it and it's never dealt again."

---

## 4. Rules and mechanics

Everything named here is pure and lives in `logic/`. Functions never read the clock, the session or the database:
`now`, `today`, `me`, `partner` and snapshots are passed in. "Seeded" means `rng(seed)` from `@/core/gamekit`.

### 4.1 Constants

| Name | Value | | Name | Value |
|---|---|---|---|---|
| `OPTIONS_MAX` | 16 per pick | | `LOCK_DELAY_MS` | 4,000 |
| `POOL_MAX` | 100 chips on the start screen | | `DRIFT_MS` | 48 h |
| `SET_MAX` | 24 options | | `REPEAT_DAYS` | 5 |
| `HANDFUL` | 8 | | `FAVOURITE_DAYS` | 120 |
| `FAVOURITES_PER_HANDFUL` | 2 | | `PAID_PER_DAY` | 3 |
| `TITLE_MAX` / `QUESTION_MAX` | 60 / 80 chars | | `PUT_AWAY_DAYS` | 30 |

**Titles**: trimmed, inner whitespace collapsed, cut to the limit. `norm(title)` = lower case, NFD without
diacritics, punctuation removed, whitespace collapsed. Two options with equal `norm` in one pool are one option
(the first stays, the add field shakes and says "Already in there"). An option that normalises to nothing (only
emoji or symbols) compares by its raw text.

**Option ids** are positions fixed at creation: `o01` … `o16`, in chip order. They satisfy the Seal Kit's option-id
rule. `order` is the array of ids; every seeded choice works on ids in `order`, so both phones agree.

### 4.2 Which modes fit, and the default

| Mode | Fits when | |
|---|---|---|
| `swipe`, `rank` | n in 3–16 / 3–8, and paired | |
| `strike` | n in 3–5, or the partner lists; and paired | |
| `tide` | n in 2–12 | coin: n = 2 · clams: n in 3–5 · wheel: n in 2–12 |

`defaultMode(n, wanted, paired)`: `wanted` (from the set, deck or route) if it fits; else unpaired → `tide`; else
n = 2 → `tide`; else `swipe`. Default instrument: n = 2 coin, 3–5 clams, else wheel. While the person has not
touched the mode control the default follows the count; after that it stays put and shows its "needs" line.

### 4.3 Dealing a handful

`dealHandful({ cards, hidden, history, today, now, apart, seed, size = 8 })` for a deck (or for a set with more
options than its mode takes):

1. Drop hidden and retired cards. In apart mode (`profile.apartMode`) also drop cards with `apart: false`, unless
   fewer than `size` would remain.
2. From `history` (decided and undecided picks containing the card, matched by `src`, or by `norm(title)` for
   sets) derive `lastWonDay` and `lastOfferedAt`.
3. **Resting** cards: won within `REPEAT_DAYS`. They are used only if step 5 runs short.
4. **Old favourites**: not resting, won within `FAVOURITE_DAYS`. Shuffle (seeded); take up to 2.
5. **The rest**: not resting, not taken. Shuffle (seeded), then stable-sort by `lastOfferedAt` ascending with
   "never offered" first; take until `size`. If short: remaining favourites, then resting cards, oldest win first.
6. Shuffle the handful (seeded) so favourites are not always on top.

`seed = <space.id>:<deckId>:<n>` where `n` is a fresh `newId()` per tap on the tile or on Shuffle. The handful is
stored in the pick, so the seed never needs to agree across phones.

### 4.4 Swipe: votes and halves

Two Seal Kit blind-match decks per pick, both in `us-picks.votes`, with
`optionIds = rng(pickId + ':' + me.id).shuffle(order)` (each partner has their own order):

- `main = useBlindMatch('us-picks.votes', pickId, optionIds)`: only real yeses.
- `near = useBlindMatch('us-picks.votes', pickId + '-near', optionIds)`: everything I was at least open to.

Why two: the kit keeps a "later" strictly private, and it keeps laters in the queue so the pile never ends. Fair
Pick wants a maybe to end the card and to surface only if it is mutual. So **Maybe is never cast as `later`**:

| Swipe | `main` | `near`, written when my half locks |
|---|---|---|
| Yes | `yes` | `yes` |
| Maybe | `no` | `yes` |
| Not tonight | `no` | `no` |

The difference between Maybe and No before the lock lives in my private slip (`maybes: { [optionId]: true }`).
Undo (last card only) → `main.unvote(id)` and removes the id from `maybes`.

**Locking my half** (`lockHalf`): when `main.queue` is empty, wait `LOCK_DELAY_MS` with Undo on screen, then
(a) `near.vote(id, …)` for every option, (b) `db.merge('us-picks.picks', id, { halves: { swipe: { [me]: now() }}})`,
in that order. The write queue is ordered, so a partner who sees my half also has my votes on the server. Leaving
the screen locks at once; if the app dies inside the 4 seconds, the next mount finds an empty queue without a half
and locks immediately. After the lock there is no undo.

**`That'll do`** (either partner, any time in stage `swipe`): `optionId` must be in `main.matches` → decided, via
`match`. **`Go ahead with one of mine`**: my half is in, the partner's is not; `optionId` is one of my yeses, else
one of my maybes, else any option → decided, via `solo`, `by: me`.

### 4.5 Swipe: resolving two halves

Runs on any phone that sees both halves in stage `swipe` (4.12), online only:

1. `await db.load('us-picks.votes')`, then wait until both hooks are `ready` and neither `main.matches` nor
   `near.matches` has changed for `SETTLE_MS` = 400 ms (any change restarts the wait). Then read `M = main.matches`
   and `N = near.matches`, both re-sorted by `order`. Both waits matter: a phone may hold a fresh pick and a stale
   vote cache, and the kit fills `matches` only after an effect has written its latch document, so for a moment after
   the load `matches` can be empty although you both said yes. Resolving then would record a real match as `none`.
2. `resolveSwipe(M, N)`:

| Case | Next |
|---|---|
| `M` has 1 | decided, `match` |
| `M` has 2+ | stage `runoff`, `finalists: M`, `near: false` |
| `M` empty, `N` has 1+ | stage `runoff`, `finalists: N`, `near: true` |
| both empty | stage `none` |

3. Write it with the stage guard of 4.8. The other phone's attempt finds the stage changed and does nothing.

`N` is read only here. No screen ever shows near-matches before both halves are in, and copy never says who was
the maybe.

### 4.6 Runoff

- `finalists` is frozen in the pick, in `order`.
- Each partner's order is one part of `useSealedPair<{ order: string[] }>('us-picks.ranks', pickId + '-r',
  { lapseHours: null })`, 1–3 distinct finalists, best first. With exactly two finalists the untapped one is
  appended. **Seal my order** → `pair.seal(…)`, then `merge { halves: { runoff: { [me]: now() }}}`.
- When both bodies are readable: `ranked = overlapRank(a, b)`; `tied = overlapWinners(ranked)`.
  One winner → via `overlap`. Several → `rng(pickId + ':tie').pick([...tied].sort())`, via `overlap-tide`.
  If the two orders share nothing, the same rule applies (every finalist is acceptable to both already).
- `runnerUp`: `ranked[1]` if it is mutual, the winner was not a tie, and `ranked[0]` is mutual. `margin =
  score(0) − score(1)`: 0–1 "by a whisker" · 2 "by a paw" · 3+ "by a clear stretch". Stored in the result.
- **Let the tide pick**, allowed to either partner at any time in this stage: `rng(pickId +
  ':tie').pick(finalists)`, via `tide-choice`.
- One finalist: **Go with** → decided via `near`; **Not tonight** → stage `none`.
- Neither order is ever shown to the other person, before or after.

### 4.7 Strike-out

Roles: `strike: { lister, striker }`, two different members. `strikesAllowed(n) = n === 3 ? 1 : 2`, so at least two
always survive.

| Stage | Turn | Action | Rule | Next |
|---|---|---|---|---|
| `list` | lister | `list(options)` | 3–5 options | `strike` |
| `list` | striker | `swapRoles` | — | `list` with roles exchanged |
| `strike` | striker | `strike(ids)` | 0 to `strikesAllowed(n)` distinct ids | `choose` |
| `strike` | lister | `tideStrike` | ids = `rng(pickId + ':strike').sample(order, strikesAllowed(n))` | `choose`, `struckBy: 'tide'` |
| `choose` | lister | `choose(id)` | a survivor | decided, `chosen`, `by: lister` |
| `choose` | striker | `tideChoose` | `rng(pickId + ':choose').pick(survivors)` | decided, `tide-choice` |

When the starter lists, creation goes straight to stage `strike`.

### 4.8 The state machine and its guard

`applyPick(pick, action, ctx: { me, partner, now, nonce }): PickDoc | null` is the only code that changes stage, turn or
result (coin and wheel excepted, below). It returns `null` when the action is not legal **now**: pick not open,
wrong stage, not my turn, id not among the options. Every action runs as

```ts
class NotNow extends Error {}                       // private to store.ts

async function runPick(id: string, action: PickAction, ctx: PickCtx): Promise<PickDoc | null> {
  try {
    const doc = await db.update<PickDoc>('us-picks.picks', id, (cur) => {
      const next = cur && applyPick(cur, action, ctx);
      if (!next) throw new NotNow();                // never return undefined here: that DELETES the pick
      return next;
    });
    return doc?.data ?? null;
  } catch (e) {
    if (e instanceof NotNow) return null;           // not legal any more: nothing was written
    throw e;                                        // OfflineError and the rest go to the caller
  }
}
```

`db.update` is compare-and-set with retries, so exactly one of two racing actions wins. **Returning `undefined` from
its function deletes the document**, while throwing writes nothing, hence the sentinel. The loser's `null` is not an
error: the screen simply shows the new state. The caller knows it won when its attempt number `ctx.nonce` (a
`newId()`) is on the returned doc as `lastNonce`; only the winner sends notifications and touches the set.

| Race | Outcome |
|---|---|
| Both phones resolve the same two halves | One write; the other returns `null` |
| B strikes while A taps Let the tide strike | First to reach the server wins; the other sees `choose` |
| A taps That'll do while B locks the last card | Decided wins if first; otherwise the resolver has run, and That'll do returns `null` |
| Both tap Fresh handful | 4.10: one new pick, both phones land on it |
| One calls it off while the other chooses | First wins. If "called off" lost, toast "Too late, it's decided." |
| `ConflictError` after five attempts | Toast "Choppy water. Try that once more." |

A `halves` entry is keyed by stage, so a late sync from another device can never count towards a later stage.

### 4.9 The tide

`tideOutcome(pick)` depends only on `pick.id`, `pick.order` and `pick.tide`:

- **Coin** (2 options): paw side = `order[0]`, wave side = `order[1]`. **Wheel**: equal slices in `order`.
  Both: `r = rng(id + ':tide')`; one round = `r.pick(order)`. **Best of three** (offered only for exactly two
  options, set before the first go): draw rounds until one option has two; 2 or 3 rounds, all stored.
- **Clam shuffle** (3–5): `hidden = rng(id + ':clams').shuffle(order)`; the tapped clam `slot` (0-based, left to
  right after the shuffle) decides: `winner = hidden[slot]`. The option names are shown on the clams, the clams
  close, shuffle, and the person taps one.
- Everything cosmetic (wheel jitter inside the slice, coin tumbles, shuffle path) comes from
  `rng(id + ':look')`, so both phones play the same show without affecting the draw.

**Coin and wheel are plain writes.** The outcome is already fixed by the pick, so the spin is
`merge { status: 'decided', tide: { spunAt, spunBy, rounds }, result }`. It works offline, and if both tap at once
they write the same answer. **Clams use the guard** (the slot is a choice): online only; offline the button reads
"The clams need a connection. Coin and wheel work anywhere."

**No quiet second go.** A tide pick can be spun once. Before a spin, `sameAsk(pick, todaysPicks)` looks for a
decided tide pick from the same local day whose `norm(question)` and set of `norm(titles)` are equal; if found, the
dialog in 3.3 names the earlier answer, and going on sets `redoOf` on this pick and `redoneBy` on the earlier one.
This is an honour system, not a lock: it makes a re-spin visible, not impossible.

**The "how" line** (`howLine(result, names)`):

| via | Line |
|---|---|
| `match` | "You both said yes." |
| `overlap` | "The best overlap of your two lists." · both ranked it first: "You both put this first." |
| `overlap-tide` | "A dead heat, so the tide chose." |
| `near` | "Nobody shouted for it, but you were both open to it." |
| `chosen` | "{lister} had the last word." + "The tide did {striker}'s striking." when `struckBy` is `tide` |
| `tide` | "The coin has spoken." · "The wheel has spoken." · "{name}'s clam knew." · best of three: "Two out of three." |
| `tide-choice` | By the stage it ended in. `runoff`: "All good options, so the tide picked." · `choose`: "The tide had the last word." · `none`: "Nothing crossed, so the tide stepped in." |
| `solo` | "{name} went ahead with this one." / "You went ahead with this one." |
| `turn` (phase 2) | "{name} had the paddle." |

### 4.10 Ending, redoing, saving

- **Call it off / Put it away**: either partner, while open → `status: 'shelved'`, `shelvedAt`; `stage` is left as it was. Toast with Undo
  (5 s). Not notified; the partner's pending notice is cleared. **Bring it back** sets `status` back to `open`, so the pick resumes where it was.
- **Fresh handful** (stage `none`): batch `[merge old { status: 'shelved', nextId } ifRev, set new pick]`. The new
  pick has the same question, deck or set, and mode `swipe`, and a handful that excludes the old options. On
  `ConflictError` re-read the old pick; if it has a `nextId`, go there. If the partner put it away instead, show
  that.
- **Let the tide pick** (stage `none`): guard action, `rng(id + ':tie').pick(order)`, via `tide-choice`.
- **Ask again, out loud** (decided): `/new/again/:id` prefilled with the question and all options, the old winner
  switched off. Starting writes `redoOf` on the new pick and a plain `redoneBy` on the old. Both stay in the log. A
  redo earns nothing.
- **Save as a usual**: creates a set from question, options and mode. If a set with the same `norm(name)` exists:
  "You already have '{name}'. Update it?" → replaces its options.
- **After a decision**, the winning phone also merges `last: { title, at, pickId }` and `usedAt` into the set.

### 4.11 Whose move, and the hub order

`moveOf(pick, me)`: `'mine' | 'theirs' | 'either' | 'none'`.

| Stage | Mine when |
|---|---|
| `swipe`, `runoff`, `rank` | I have no half for this stage; otherwise `theirs`. Both halves in → `none` (resolving: "Counting the paws…") |
| `list`, `choose` / `strike` | I am the lister / the striker |
| `tide`, `none` | `either` |

`hubPicks(picks, me, now)`: open picks, `mine` first, then `either`, then `theirs`; newest `movedAt` first within
each. A pick whose `movedAt` is older than `DRIFT_MS` leaves the cards for a collapsed row "Drifted off ({n})":
still openable and finishable, never mentioned anywhere else. (Tuesday's dinner should not haunt Thursday.)

### 4.12 Root watchers (mounted in `App.tsx`, on every route)

1. **Resolver.** For each open pick in stage `swipe` or `runoff` with both halves in, render one invisible
   `<ResolvePick id>` (a component, because the kit's hooks are per deck). It performs 4.5 or 4.6 once, online.
2. **Credit.** For every pick decided within 14 days, without `redoOf`, and not credited in my slip:
   `paid = creditedToday < PAID_PER_DAY` (slips with today's `creditDay` and `paid`), then
   `moment('pick.decided', { key: pick.id, about: pickRef, quiet: !paid })` and slip `{ creditDay: today, paid }`.
   Runs one pick at a time, oldest first.
3. **Notices.** While a pick's screen is visible: `notify.clear` on my key for it.
4. **Tidy**, once per app session: hard-delete picks shelved, and picks, sets and log rows removed, more than
   `PUT_AWAY_DAYS` ago; delete my slips whose pick is gone.

### 4.13 Phase 2, specified so it can be added without migration

**Rank as a mode.** 3–8 options; stage `rank`; the same component and engine as the runoff with pair id
`pickId + '-k'` and halves under `rank`. If no option is in both lists → stage `none`, with the line "Your top
threes didn't cross." Waiting way forward: **Go with my top one** (via `solo`). The runner-up line is shown.

**Whose turn: the Paddle.** A saved set can carry a token: "Whoever has the paddle steers." Switch on the set
editor: "Take turns on this one". `us-picks.tokens/<setId>` holds `{ holder, flipKey }`; the first holder is chosen
by the person switching it on ("Who had the last say?" → the other one gets it).
   - The hub tile shows a small paddle and the holder's name. Starting from that set offers a fifth way, preselected:
     **{holder}'s call**: the holder just picks one (stage `turn`, turn = holder, via `turn`).
   - In Strike-out from that set, the lister defaults to the holder.
   - **It flips** when one person got their way: via `turn`, `chosen` or `solo`, and only if `result.by` is the
     holder. Mutual and tide results never flip it. Written with `ifRev` and `flipKey = pickId`; if `flipKey` is
     already this pick, nothing happens.
   - "Pass the paddle" hands it over by hand. There is no count and no history of who held it.

**Names bank.** A seventh deck (6.7) and tile "A name".

---

## 5. Data model

```ts
type MemberId = string; type LocalDay = string; type OptId = string;          // 'o01' … 'o16'
type Mode = 'swipe' | 'strike' | 'tide' | 'rank' | 'turn';                    // last two: phase 2
type Stage = 'swipe' | 'runoff' | 'none' | 'list' | 'strike' | 'choose' | 'tide' | 'rank' | 'turn';
type Via = 'match' | 'overlap' | 'overlap-tide' | 'near' | 'chosen' | 'tide' | 'tide-choice' | 'solo' | 'turn';

// us-picks.picks, id = newId(). Shared. ≤ 5 KB.
interface PickDoc {
  v: 1;
  question: string; emoji: string;
  mode: Mode; stage: Stage;
  status: 'open' | 'decided' | 'shelved';
  options: Record<OptId, { title: string; emoji?: string; hint?: string; src?: string }>;   // src = deck card id
  order: OptId[];                                  // creation order; the basis of every seeded draw
  by: MemberId; createdAt: number; movedAt: number;                         // movedAt: last stage or half change
  deckId?: string; setId?: string; from?: UsRef;
  halves?: Partial<Record<Stage, Record<MemberId, number>>>;                // "my half is in", per stage
  finalists?: OptId[]; near?: boolean;                                      // runoff
  strike?: { lister: MemberId; striker: MemberId; struck?: OptId[]; struckBy?: MemberId | 'tide' };
  tide?: { tool: 'coin' | 'wheel' | 'clams'; best3?: boolean;
    spunAt?: number; spunBy?: MemberId; rounds?: OptId[]; slot?: number };
  result?: { winner: OptId; via: Via; at: number; by?: MemberId;
    bothFirst?: boolean; runnerUp?: OptId; margin?: number };
  redoOf?: string; redoneBy?: string; nextId?: string;
  shelvedAt?: number; deletedAt?: number; lastNonce?: string;
}

// us-picks.sets, id = newId(). Shared. Options are a map so both partners can edit at once.
interface SetDoc {
  v: 1; name: string; emoji: string; question: string; mode: Mode;
  options: Record<string, { title: string; emoji?: string; src?: string; at: number }>;   // key = newId(); sort by at
  last?: { title: string; at: number; pickId: string }; usedAt?: number;
  by: MemberId; createdAt: number; deletedAt?: number;
}

// us-picks.hidden, id = deck card id ('food-012'). Shared, unattributed in the UI.
interface HiddenDoc { v: 1; at: number }                                    // bring back = db.del

// us-picks.slips. PRIVATE ({ private: true }). id = `${pickId}.${memberId}`
interface SlipDoc {
  v: 1; maybes?: Record<OptId, true>;              // cleared when my half locks
  held?: OptId[];                                  // strike or choose selection kept while offline
  seenAt?: number;                                 // I have watched this reveal
  creditDay?: LocalDay; paid?: boolean;
}
// id = `draft.${memberId}`: the unsent new-pick form.
interface DraftSlip { v: 1; draft: { question: string; pool: { title: string; emoji?: string; src?: string; on: boolean }[];
  mode?: Mode; origin?: string }; at: number }

// us-picks.tokens (phase 2), id = setId. Shared.
interface TokenDoc { v: 1; holder: MemberId; flipKey?: string; at: number }
```

**Kit-managed collections.** `us-picks.votes` holds only Seal Kit blind-match decks (`<pickId>` and
`<pickId>-near`); `us-picks.ranks` holds only Seal Kit pairs (`<pickId>-r`, phase 2 `<pickId>-k`). They are never
read with `useCollection` or written directly; the only direct call is `db.load`. Mechanisms and ids respect the
kit's rules (one mechanism per collection; `newId()` is 18 characters).

| Write | Kind |
|---|---|
| Create a pick; coin or wheel spin; `halves`; sets; hidden; slips; remove from the log; `redoneBy` | plain |
| Everything through `applyPick`; call off and bring back; Fresh handful (batch with `ifRev`) | compare-and-set |
| Votes, sealed orders | through the kit, plain |
| Realtime channels, presence state | none |

**Privacy, stated honestly in the README.** Noes are strictly private. Yeses, near-yeses and sealed orders are the
kit's courtesy seals: they reach the partner's phone but are never rendered. After both halves are in, an option
that didn't surface tells you at least one of you passed; nothing says who.

---

## 6. Content needed

All freshly written, brand-free, gender-neutral, PG-13. No assumptions about income, drinking, diet, religion,
children or a car. Dishes and cuisines are named plainly and respectfully, never as jokes about a culture.

```ts
interface DeckCard { id: string;        // '<deck>-001', never reused or renumbered
  title: string;                        // ≤ 28 chars, reads well on a wheel slice
  emoji: string; hint: string;          // ≤ 60 chars: concrete, a little witty, sells the option
  apart?: boolean;                      // default true for food, takeaway, film, names; set it for the others
  retired?: boolean }
interface Deck { id: string; title: string; emoji: string; question: string; mode: Mode; no: string; cards: DeckCard[] }
```

A `validateDecks()` test checks counts, unique ids and `norm(title)`s inside a deck, limits, non-empty hints.

### 6.1 Dinner (`food`, 40): "What's for dinner?" · swipe

Half cuisines and dishes, half comfort food you can make tired. At least 14 easily meat-free, 8 under 20 minutes.

| Title | Emoji | Hint |
|---|---|---|
| Dumplings | 🥟 | A plate each. Then, realistically, another. |
| Something in broth | 🍜 | Steam up the windows. |
| Breakfast for dinner | 🍳 | Rules are made up. Eggs are real. |
| Tacos, build your own | 🌮 | Nobody judges your ratio. |
| Big curry, big rice | 🍛 | Tomorrow's lunch says thank you. |
| Fancy toast | 🍞 | Whatever's in the fridge, promoted. |
| Pasta, no plan | 🍝 | Garlic first. Decide after. |
| Picky plates | 🫒 | Small things on a board. Call it a feast. |

### 6.2 Takeaway (`takeaway`, 24): "Who's cooking? Not us." · swipe

Types only, never a business. Noodle box 🥡 "Eaten from the box, as intended." · Pizza, half and half 🍕 "The
original peace treaty." · Fried and crispy 🍗 "Napkins. More than that." · Something we've never ordered 🎲 "Third
page of the menu. Be brave." · Soup delivery 🥣 "For the kind of day it's been." · Flatbreads and dips 🫓 "Dinner
you can tear."

### 6.3 Film night (`film`, 30): "What are we in the mood for?" · swipe

Moods and genres, no titles, people or franchises. Heist, please 💎 "A plan, a crew, a problem." · Cry on
purpose 😭 "Tissues within reach." · Old and black-and-white 🎞️ "Everyone talks fast and wears hats." · Animals are
fine throughout 🐕 "Nothing happens to the dog." · Subtitles tonight 💬 "Phones down. You have to look." · So bad it's
good 🍿 "Commentary encouraged." · Under ninety minutes ⏱️ "In bed by a sensible hour." · Rewatch an old friend 🧸
"You both know every line."

### 6.4 Cozy night (`cozy`, 40): "What shall we do tonight?" · swipe

At least 24 with `apart: true`. Blanket fort 🏕️ "Structural engineering, but soft." (apart: false) · Bath, book,
silence 🛁 "Alone together." (true) · Puzzle and a playlist 🧩 "Edges first. Obviously." (false) · Early night, no
guilt 😴 "The plan is no plan." (true) · Swap playlists 🎧 "Three songs each. No skipping." (true) · Bake something
small 🧁 "Six, not sixty." (true) · Draw each other badly ✏️ "Sixty seconds. No erasing." (true) · Tidy one
drawer 🗄️ "Weirdly satisfying." (true)

### 6.5 Weekend (`weekend`, 36): "What about Saturday?" · swipe

At least a third free, a third at home or low energy. A walk with a destination 🥾 "Cake counts as a destination." ·
A train to somewhere small 🚉 "Get off where the name is good." · Do nothing, thoroughly 🛋️ "Defend it from all
plans." · Market wander 🧺 "Buy one odd vegetable." · Fix the thing 🔧 "You both know which thing." · See some
people 👋 "The ones who leave you fizzy, not flat." · Water, any water 🌊 "Sea, river, pool, large puddle."

### 6.6 Chore swaps (`chores`, 24): "Shall we trade?" · strike-out

Written as a deal between two people, never as one person's job; skipped by dealing in apart mode (`apart: false`).
Dishes for bins 🍽️ "One week, then swap back." · Both, ten minutes, loud music ⏲️ "Stop when the timer does." ·
Laundry relay 🧺 "One washes, one folds." · Close the kitchen together 🧽 "Two pairs of paws, half the time." · Leave
it till tomorrow 🌙 "A real option. It'll keep." · One dreaded thing each 😬 "Swap dreads. Often easier."

### 6.7 Names (`names`, 48, phase 2): "What shall we call it?" · swipe

For someone or something: a pet, a plant, a car, a wifi network, a person. The copy never guesses which. Mostly
real words and gentle names from many places. Biscuit 🍪 · Marlow 🌿 · Pip 🌱 · Juniper 🫐 · Captain 🧭 · Olive 🫒 ·
Beans 🫘 · Sol ☀️. Hints play it straight: "Works on a cactus. Works on a cat."

### 6.8 Micro-copy (`copy.ts`)

| Slot | Quantity | Examples |
|---|---|---|
| Question chips | 10 | "Dinner tonight?" · "Who picks the music?" · "Which photo gets framed?" · "Stay in or go out?" |
| My half is in | 6, seeded by pick id | "Your half's in. It'll keep." · "Tucked away for when {name} surfaces." · "Done. Go put the kettle on." |
| Their half is in | 4 | "{name}'s half is in. Yours whenever you like." |
| Before a tide | 5 | "One go. It gets written down." · "Notice which one you're hoping for." |
| After a tide | 6 | "Pleased? Good. Not pleased? That's an answer too." · "The sea does not take questions." |
| Reveal drum roll | 6 | "And the answer is…" · "The otters have conferred." |
| Nothing crossed | 4 | "Nothing crossed this time. No harm done." |
| Strike | 4 | "Send up to two out to sea." · "All fine by me." |
| Errors | 4 | "Choppy water. Try that once more." · "Too late, it's decided." |

Never: "waiting on {name}", "{name} hasn't…", winner or loser language about a person, or "shell" for anything but
the currency.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

**Rewards** only through `moment('pick.decided', { key: pick.id, … })`, called on each partner's phone by the
credit watcher (4.12): 1 Shell and 1 XP to each partner, once per pick, for the first **three** decided picks per
person per local day. Later ones that day are `quiet`: they count in "Our numbers" and pay nothing, so flipping a
coin forty times is only fun. A redo calls nothing. No Pearls. **No feed line.**

**Notifications** (`notify.partner`, `feature: 'us-picks'`, link `/pick/<id>`; skipped when unpaired). Key:
`us-picks:<pickId>:<recipientId>`, so each new event about a pick replaces the last. Cleared by the recipient's
phone when they open the pick or act, and by either phone when it is called off.

| Event | kind | Title · body |
|---|---|---|
| I started a swipe or rank | `turn` | "{me} has a question for you two" · question |
| I started a strike-out, I listed | `turn` | "Your turn to strike" · question |
| I asked them to list | `turn` | "{me} wants your shortlist" · question |
| Runoff began (sent by the phone that wrote it) | `turn` | "Down to {n}" · question |
| They struck / the tide struck; mine to choose | `turn` | "Yours to choose" · question |
| A pick became decided by my action or my phone | `gift` | "It's settled" · question |
| I spun a tide | `gift` | "The tide has spoken" · question; a redo: "{me} asked the tide again" |

The answer is **never** in the notification: the reveal is the present. Tide notices use the key
`us-picks:tide:<my local day>:<recipientId>` so an evening of coin flips is one line. No notification for: a
finished half, stage `none`, calling off, drifting, sets, hidden cards.

**Stats.** `picksDecided` through the moment (Raft-wide, only goes up). `stats.record` and streaks are not used.
Nothing anywhere counts who chose, who struck or who got their way.

**Manifest.** `shelf: 'plan'`, `icon: '⚖️'`, `models: ['async-turns', 'shared-state', 'same-room']`, `minutes: [1,
5]`, `soloPlay: 'prepare'`, `offlineSolo: true`, `featurable: false`, keywords `['decide', 'choose', 'dinner',
'coin', 'wheel', 'random', 'vote']`. `quickActions`: `{ id: 'dinner', label: "What's for dinner?", icon: '🍽️', link:
link('us-picks', '/new/deck/food') }` and `{ id: 'coin', label: 'Flip a coin', icon: '🪙', link: link('us-picks',
'/new/mode/tide') }`. `todayItem`: the top of `hubPicks` if its move is mine and it has not drifted → `{ id:
'us-picks.' + pick.id, label: question, icon: pick.emoji, state: 'open', link: link('us-picks', '/pick/' + pick.id),
order: 50 }`; else a pick with my half in → the same with `state: 'saved-for-partner'`; else `null`. It reads only
`us-picks.picks` and imports only `logic/moves.ts` and core.

---

## 8. Juice and delight

Sound and haptics through `@/core/fx`, motion through `motion`, all honouring `useReducedMotion()`.

| Moment | Animation | Sound | Haptics |
|---|---|---|---|
| Tile tapped, handful dealt | Chips pop in one by one (40 ms stagger) | `pop` once | `tap` |
| Shuffle | Chips flip over in a wave | `flip` | `light` |
| Swipe | Seal Kit defaults | kit | kit |
| Mutual yes mid-swipe | Two small otters high-five in the banner; `celebrate('hearts')` at half strength | `match` | `success` |
| Half locks | My clam closes | `place` | `light` |
| Cut a buoy loose | Rope snaps, buoy bobs off right, 300 ms | `whoosh` | `light` |
| Tide strikes for someone | A wave rolls over the list and takes them | `splash` | `medium` |
| Coin | Rises, tumbles 5–7 half-turns over 1.4 s, lands with a wobble | `whoosh`, then `coin` | `light`, then `medium` |
| Wheel | 5 turns plus the target over 4.2 s, cubic ease-out; the pointer flaps at each slice edge | `tick` per edge, at most one per 60 ms | `tap` with each `tick` |
| Clams | Names shown 900 ms, clams close, 5 swaps over 2.4 s, tap → it opens slowly | `slide` per swap, `pop` on open | `tap`, `medium` |
| Best of three | Rounds play in a row, 700 ms apart, each leaving a mark | as above | as above |
| **The reveal** (once per person, about 1.8 s, tap to skip) | 0–700 ms drum-roll line, both otters rummage behind a board; 700 ms they heave it up; the winner lands 0.8 → 1.06 → 1; `celebrate('stars')` | rising `sfx.tone` 392 → 523 Hz, then `success` | `light`, then `success` |
| Runner-up line | Fades in 500 ms later | — | — |

- After a tide, the reveal skips the drum roll: the spin was the drum roll.
- For the person who tapped **That's the one** or **That'll do**, only the board heave plays (700 ms).
- **Otters.** While undecided, both `OtterAvatar`s sit at either end of a see-saw that never settles. When decided,
  the see-saw levels. On stage `none` they look into an empty net. The partner's otter waves when their half lands
  while I'm watching.
- **Watching together.** If both phones are on the pick, the one that didn't tap starts the same animation when the
  document arrives, typically within a second. No clock sync is attempted.
- "Seen" (`seenAt` in my slip) is written when the reveal starts; afterwards the decided card is static.

---

## 9. Accessibility and settings

- Every swipe has the kit's three buttons and arrow keys. Ordering is by tapping, with "Move up" / "Move down" on
  numbered cards; each announces "Second of three: Dumplings". Striking is a toggle button with `aria-pressed`.
- Polite live regions: "You both said yes to Dumplings." · "Your half is in." · "Struck out: Tacos." · "The wheel
  picked Dumplings." · "Decided: Dumplings. You both said yes."
- **The wheel** is `role="img"` with a text list of its options beside it (always visible; it is also the legend).
  Up to 8 options the slices carry the title; from 9 the emoji only. Slices alternate three semantic soft tones
  with a line between neighbours, so colour is never the only divider.
- **Reduced motion**: no spin, tumble, shuffle, drift or burst. The instrument is still, a 600 ms "…" line shows,
  then the winning slice, side or clam is outlined and the decided card fades in. In the clam shuffle, clams close
  and stay put (the hidden order is still random) and the person taps one.
- Clams are buttons "First clam", "Second clam", …; which option hides under each is not in the DOM until opened.
- How a pick was decided is always written, never only a glyph. Struck options say "Out at sea" as well as being
  struck through.
- Touch targets ≥ 44 px; primary action in the thumb zone; text to 200% (tiles go to one column, chips wrap); 360 px
  with no horizontal page scroll; both themes; semantic tokens only.

Settings (`Sheet` from the hub menu): "Deal old favourites" (`useSpaceSetting('us-picks.favourites', true)`; off =
step 4 of 4.3 takes none) · "Dinner ideas we've hidden" → `/decks/food`. Sound, haptics and motion are the
platform's.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs us-picks` is clean; every suite in 11.3 passes, including `validateDecks()` on the
   shipped content (food 40, takeaway 24, film 30, cozy 40, weekend 36, chores 24).
2. **Two-phone swipe, one match.** A taps Dinner → Start and swipes all eight with one Yes, X. B opens the pick from
   the inbox item and swipes a Yes on X and on nothing else of A's. Once both halves are in, both phones play the
   reveal of X with "You both said yes." A reload on either phone shows the decided card with no replay.
3. **Mid-swipe match.** With a mutual yes on screen, "That'll do" on one phone decides it on both, even if the
   other is mid-stack; "Keep swiping" leaves the stack usable.
4. **Runoff.** With two mutual yeses both phones go to "Down to 2"; opposite favourites give a dead heat and the
   same tide-picked winner on both; neither phone ever shows the other's order.
5. **Maybes.** A: Maybe on Y, B: Yes on Y, no mutual yes → "you're both open to these" offers Y, without saying who
   was the maybe. Before both halves are in, nothing hints at Y. With no overlap at all, both see "Nothing crossed".
6. **No leak.** A's noes are absent from B's local cache; no UI shows the partner's count, noes or maybes.
7. **Undo and lock.** Undo works within 4 s of the last card and restores exactly that card; leaving the screen or
   killing the app inside those seconds still counts the half on next open.
8. **Two-phone strike-out.** A lists five; B gets "Your turn to strike", strikes two; A gets "Yours to choose" and
   chooses; both reveal. With three options only one can be struck. "All fine by me" works. "{B} lists" starts in
   `list` on B's phone, and "I'll list instead" swaps the roles.
9. **Never stuck.** In each waiting state of 2.2 the way forward finishes the pick alone and the decided card says
   so.
10. **Races.** Tide-strike against strike, both tapping Fresh handful, and both phones resolving at once each
    produce one result, one notification and one new pick. The losing action never removes or empties the pick.
11. **Tide agreement.** Coin, wheel (2, 5 and 12 options) and best of three give the same rounds and winner on both
    phones, including when A spins offline and B opens it later and taps "Watch it". A clam result is the same on
    both.
12. **No quiet re-spin.** Asking the tide the same question with the same options on the same day names the earlier
    answer first; going on links both in the log as "asked again".
13. **Usuals.** "Save as a usual", then from the hub: tile, Start. Two taps to a running pick. The tile then shows
    "Last time: …". Two partners adding different options to one set at once both succeed.
14. **Memory.** Yesterday's dinner winner is not in today's handful (while eight other cards remain); a hidden card
    is never dealt to either partner; a past winner older than five days can appear with "Old favourite".
15. **Handoff.** A `new-pick` draft with 20 options opens `/new` with the question, 16 switched on, 4 off, and a
    `RefChip` to the source; back discards the draft. "Tell the chat" and "Put it on the calendar" appear only when
    `canHandoff` is true.
16. **Offline.** Offline, A can start a swipe, finish the half and spin a wheel; all sync on reconnect. A strike
    tried offline keeps its selection and is not sent until tapped again.
17. **Unpaired.** Tide, sets, decks and the log work; the other modes show `PartnerGate`; no notification is sent.
18. **Rewards.** Each partner gets 1 Shell per decided pick for the first three that day and none after; the
    counter still rises; a redo pays nothing; a partner away for two days is credited on next open; no feed line.
19. **Notifications** never contain the answer; opening the pick clears its inbox item; an evening of five coin
    flips leaves one item.
20. An open pick untouched for 48 h moves to "Drifted off" with no message, and can still be finished.
21. Everything can be completed with buttons only, by keyboard, and with reduced motion on (nothing spins or
    flies); no horizontal scroll at 360 px; both themes; no console errors.

---

## 11. Build notes

### 11.1 Size

About 1,500 lines excluding tests and content. If time runs short cut in this order and say so in the README:
`/decks` browser (keep "Hide from our decks" in the chip menu) → clam shuffle → log filters → best of three →
Chore swaps deck. Never cut: the guard, the near deck, the ways forward, the reduced-motion paths.

### 11.2 Suggested files (`src/features/us-picks/`)

| File | Contents | ≈ lines |
|---|---|---|
| `feature.ts`, `today.ts` | Manifest, `todayItem` | 60 |
| `App.tsx`, `watchers.tsx` | Routes, `useUs`, resolver, credit, tidy | 180 |
| `types.ts` | Section 5, constants | 90 |
| `logic/pick.ts` | `createPick`, `applyPick`, `resolveSwipe`, `resolveRunoff`, `howLine` | 220 |
| `logic/moves.ts` | `moveOf`, `hubPicks`, `isDrifted` | 50 |
| `logic/tide.ts` | `tideOutcome`, `sameAsk`, look seeds, wheel angle | 90 |
| `logic/deal.ts`, `logic/options.ts` | Dealing; `norm`, splitting, dedupe, `fits`, `defaultMode` | 130 |
| `data.ts` | Hooks and actions over `db`, notifications | 170 |
| `screens/Hub`, `New`, `Pick`, `Log`, `SetEdit`, `Decks` | Screens | 520 |
| `parts/SwipeHalf`, `Runoff`, `Strike`, `Tide` (`Coin`, `Wheel`, `Clams`), `Decided`, `SeeSaw` | Stage bodies, art | 480 |
| `content/*.ts`, `copy.ts` | Six decks, micro-copy | data |
| `*.test.ts`, `e2e.play.mjs`, `README.md` | | — |

### 11.3 Unit tests

- **`applyPick`**: every row of 4.7 for both roles; every illegal action returns `null` (wrong stage, wrong turn,
  unknown id, struck id chosen, too many strikes, already decided, shelved); a stage change clears nothing it
  shouldn't; late halves of an old stage are ignored.
- **`runPick`**, with a fake `db.update` that deletes on `undefined`: an illegal or losing action returns `null` and
  the pick is still there, unchanged; `OfflineError` is passed on.
- **Resolver wait**: matches that arrive 100 ms after `ready` are used; nothing is resolved before `SETTLE_MS` of quiet.
- **`resolveSwipe`**: the four cases; the same result whatever order `matches` arrive in.
- **`resolveRunoff`**: clear winner, both first, tie (same pick on both sides when `a` and `b` are swapped), two
  finalists, disjoint orders, runner-up and margin wording.
- **Tide**: golden outcomes for three fixed pick ids per instrument; best of three always ends with two wins in 2 or
  3 rounds; over 12,000 ids each of 6 slices wins 14–19% of the time; the final wheel angle lies inside the winning
  slice; `sameAsk` ignores case, accents and option order, and is false across local days.
- **Dealing**: hidden, retired and resting cards; the favourites quota; never-offered first; a short deck falls
  back in the stated order; apart mode; no duplicates; `size` respected.
- **Options**: splitting on commas and new lines, dedupe by `norm`, emoji-only titles, limits, `fits` and
  `defaultMode` at every boundary (2, 3, 5, 6, 8, 12, 13, 16).
- **Moves**: `moveOf` for every stage and both members; hub order; the drift boundary.
- **Credit**: three paid then quiet; new local day; redo skipped; 14-day window.

`e2e.play.mjs`: checklist items 2, 4, 8 and 11 (wheel), with screenshots of the hub, a swipe card, the runoff, the
strike screen, the wheel and the decided card on both phones.

### 11.4 Kit behaviour relied on, and fallbacks

| Needed | From | If missing |
|---|---|---|
| `useBlindMatch` (`vote`, `unvote`, `queue`, `matches`, `myVotes`), `SwipeStack` with `labels` and `onUndo` | `us-seal-kit` | Without `queue`: `optionIds` minus voted ids |
| `useSealedPair` with `lapseHours: null`, `overlapRank`, `overlapWinners`, `Clam` | `us-seal-kit` | `overlapRank`: implement the rule of Seal Kit 4.4 in `logic/` with its worked examples as tests |
| `useUs`, `moment('pick.decided')` with `key` and `quiet`, `handoff`, `canHandoff`, `useHandoff('new-pick')`, `ThreadButton`, `ReactionRow`, `RefChip`, `WaveButton`, `SyncWave` | `us-common-kit` | File `docs/requests/us-picks--<topic>.md`; hide the affected button |
| `rng(seed)` with `pick`, `shuffle`, `sample` | `@/core/gamekit` | — (exists) |

Confirmed in the SDK: `db.update` **deletes** the document when its function returns `undefined` and writes nothing
when the function throws (4.8); plain writes from one phone reach the server in the order they were made, across
collections (4.4 relies on it).

### 11.5 Where this refines the architect's brief

- **No `.options` collection.** Options are a snapshot inside the pick, so a pick is created in one write, the
  guard covers the whole state, and editing a set never rewrites history. `.slips` (private notes to self) and
  `.hidden` are added.
- **Strike-out does not run on the match kit.** The kit records wins, losses and head-to-head and pays game
  rewards; Together keeps no scores between partners. The same pattern (pure reducer, compare-and-set, keyed `turn`
  notices) is used instead.
- **"You both said later"** cannot be built on the kit's `later`, which never leaves the author's phone. The second
  blind-match deck (4.4) gives the same result through the kit's public API, and only when it is mutual.
- **"Shell game" is the clam shuffle**: in this domain "shell" always means the currency.
- **A runoff ships in v1** because several matches need an answer; its engine is what makes Rank a small phase 2.

### 11.6 Risks

- **The near deck is the subtle part.** Read `near.matches` only inside the resolver, and test the stale-cache case
  (fresh pick, old votes) and the late-latch case (4.5 step 1).
- **Too many taps.** The feature lives or dies on Dinner → Start → swiping. Time it on a phone; if the start screen
  feels like a form, collapse question and mode to one summary line when arriving from a deck or set.
- **Wheel legibility** at 12 slices on 360 px: rely on the list beside it, not on slice text.
- **Content** is about 194 cards. If time is short ship no fewer than food 30, takeaway 16, film 20, cozy 24,
  weekend 20, relax the validator, and say so. Never pad.

### 11.7 v1 and later

**v1 (must-have):** hub; start screen with typed options, decks, sets and the handoff; swipe match with maybes, live
matches, runoff and "nothing crossed"; strike-out both ways round; coin, wheel, clam shuffle, best of three; all
ways forward; decided card with thread, reactions, chat and calendar; saved sets; the log; six decks with memory and
hiding; notifications, rewards, `todayItem`; tests and two-phone script.

**Phase 2 (additive, specified in 4.13):** Rank as a mode; the Paddle; the names bank.

**Later:** weighted wheel slices ("three spoons on tacos"); photos on options; a home-screen widget ("Tonight:
Dumplings"); a spin both phones start on the same tick through the live kit; ranked-choice for up to 12; seasonal
cards; "add the shopping to Lists" from a dinner; sending three Date Deck cards here once `us-dates` adds its
handoff; prompting "how was it?" for a dish that keeps winning.

---

## Changes

Corrections made after the first version, for anyone who has already started building.

- **4.8, data loss:** the guard returned `undefined` for an illegal or losing action, which makes `db.update` delete the pick. It now throws a private `NotNow` and `runPick` turns that into `null`. Tests and checklist item 10 cover it.
- **4.5 step 1:** the resolver waits for `matches` to be quiet for 400 ms (`SETTLE_MS`) before it decides.
- **7:** `quickActions` and `todayItem` now carry every field the registry requires (`id`, `icon`, `link`, `order`).
