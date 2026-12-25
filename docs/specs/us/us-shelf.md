# `us-shelf` — The Shelf

Feature · size M (upper edge) · priority 2 · depends on `us-common-kit`, `us-seal-kit`, `us-plan-kit`
Route `/f/us-shelf` · v1 collections `us-shelf.items`, `.votes`, `.ratings`, `.nights` · phase 2 adds `.markers`,
`.notes` · presence key `us-shelf.tonight`

`docs/BRIEF.md` and `docs/PLATFORM.md` are binding; `docs/specs/us/_overview.md` defines the domain rules. Where a
kit's `index.ts` differs from a signature quoted here, the kit wins (11.4 lists what is relied on).

One collection is added to the architect's list: **`.nights`**, one small document per "Tonight?" round. The Seal
Kit latches matches for good, so every round needs its own deck id and both phones must agree which one is open.

**Phases.** *v1* is the queue, Tonight? and rate-then-reveal. *Phase 2* is progress markers, spoiler-safe notes and
Press play. Phase 2 is fully specified (4.9, 4.10) so it can be added without a second design pass, but no v1
screen may show a button for it. Everything not marked "phase 2" is v1.

---

## 1. Summary and fantasy

The Shelf answers "what are we watching?" and remembers what the two of you thought. It is a driftwood shelf you
fill by hand with films, series, books, podcasts, albums and games; each title gets a little cover drawn on the
spot. When the evening arrives, **Tonight?** deals you both the same handful, you each swipe in private, and only
the things you *both* fancied come back. When something is finished, each of you secretly holds up one to five
otters and writes one line, and the two verdicts open together.

**The first thirty seconds:** you type a title someone keeps recommending, a cover grows out of its name, and it
lands on the shelf with a wooden *tock*. Your partner sees it land too. **After a month:** the fun is in the
verdicts. "You: five otters. Sam: one otter, 'I have never been so bored on a boat.'" The shelf becomes a running
joke with an archive, the back of the shelf throws up things you both forgot you wanted, and nobody has scrolled
for forty minutes on a Friday since.

It is good for two because nobody pitches a film and watches it get turned down (a "not tonight" is never shown),
and because disagreeing is celebrated as loudly as agreeing.

---

## 2. Modes and two-player model

**Model: a shared queue, a blind match to choose, a sealed pair to rate.** All v1 state is synced documents.
Nothing in v1 needs both phones online at once and v1 sends no channel traffic.

| Part | Model | What A sees | What B sees |
|---|---|---|---|
| The queue | Shared state, one doc per item | A's add lands at once | The same item within about a second, with a "new" dot until B next leaves the shelf |
| Ours, mine, yours | `Who` on each item | "Ours", "Mine", "Sam's" | The same items seen from B's side. Personal piles are visible to both; they are not private |
| Keen | One mark per person per item, visible to both | Own paw filled | A's paw on the cover |
| "You'd like this" | A's gift to B | "Recommended to Sam" | A card: "Sam, Alex thinks you'd like this" |
| Tonight? | Blind match (Seal Kit), one deck per round | The handful in A's order, A's own votes, "yours are in" | The same handful in B's order. B's phone never receives A's noes |
| Overlap | Mutual yes, latched | The item, with hearts | The same, as soon as it syncs |
| The choice | Shared; compare-and-set when online | "Tonight: Nine Quiet Ferries" | The same. If both tap different items at once, the first to reach the server wins and the other is told kindly |
| Verdicts | Sealed pair per item and round | A closed clam in A's colour, then the joint reveal | "Alex left a verdict. Add yours and both open." |

**Partner away (the normal case).** Every screen has something to do alone: add, sort, mark keen, edit, recommend;
deal tonight's cards and swipe (overlaps surface when they swipe); **Go with one of mine** when the evening will
not wait; start or finish something; seal a verdict, or **send mine now**. A verdict left alone for 72 hours drifts
over as a letter (4.7), so nothing is ever hostage. No screen says that anyone is waiting.

**Offline.** Adding, editing, sorting, keen, dealing, voting, picking, starting, finishing, recommending and
sealing a verdict are optimistic and work offline. Three things need a connection and say so: editing or unsending
a sealed verdict, and the *first* opening of a partner's verdict (all Seal Kit rules). Picking uses compare-and-set
when online and falls back to a plain write when offline (4.5).

**Not paired yet** (`usePartner() === null`). The shelf is fully usable: `WhoChips` offers Mine and Ours, "Ours" is
"for when they arrive", Tonight? shows its set-up with a **Pick one for me** button instead of dealing (4.5), and
verdicts seal and keep. Recommending is hidden. `notify.partner` resolves `null`, which is fine.

**Same room.** Two phones side by side behave exactly the same; the reveal is best done with both in hand.

---

## 3. Screens and flows

`App.tsx` calls `useUs()`, subscribes to the collections, mounts `<WaveLanding />` and routes:

| Route | Screen |
|---|---|
| `/`, `/going`, `/done` | The Shelf, on the Want, On the go or Done tab |
| `/new` | The Shelf with the Add sheet open |
| `/item/:itemId` | Item. Target of `UsRef` kind `item` |
| `/tonight` | Tonight? |
| `/night/:nightId` | Redirects to `/tonight` (target of kind `night`) |
| `/play/:itemId` | Press play (phase 2) |

Unknown paths and ref kinds redirect to `/`. Every screen renders from cache at once; no spinners. Rows with
`doc.pending` show `SyncWave`. One quiet offline line per screen (from `useConnection()`): "Out of range. It all
still works and will sync." Rejected writes roll back and surface through the platform's global toast.

### 3.1 The Shelf (`/`, `/going`, `/done`)

Top to bottom:

1. `Screen title="The Shelf"`; actions: overflow `Menu` (Sort, Recently removed, Settings).
2. **Now card**: at most one `Card`, chosen by `nowCard()` (4.8). Examples: "Sam dealt tonight's cards" [Swipe] ·
   "Two verdicts on *Nine Quiet Ferries*" [Open together] · "How was *Soup at Midnight*?" [We finished it]
   [Not yet].
3. `SegmentedControl`: **Want** · **On the go** · **Done** (navigates between the three paths with `replace`).
4. Filter chips in their own horizontally scrolling row: Everything · Ours · Mine · {partner}'s, a divider, then
   one chip per kind that has at least one item in this tab. One whose-chip and one kind-chip at a time.
   Remembered in `useMySetting('us-shelf.filter')`.
5. The list (below).
6. Sticky footer: primary **Tonight?** (left, wide) and an `IconButton` "Add something" (＋, right).

**Row** (`ItemRow`, 76 px): the drawn cover (56 px, 6.2); title (two lines at most); a muted line "Film · from
Sam's sister" (kind, then source if set, else nothing); trailing: paws of whoever is keen (each in its partner's
colour, with an accessible name), `WhoDot` unless the item is ours, `ThreadButton compact` when it has comments,
a coral "new" dot when `createdBy` is the partner and `createdAt` is later than my last visit. Tap opens the item.
A keen toggle (paw outline, 44 px hit area) sits at the row's end on the Want tab for shared items.

**Want.** Order follows Sort: *Our order* (default, position keys), *Keen first*, *Newest*. In *Our order* rows can
be dragged by a handle (`@dnd-kit/sortable`, 200 ms press) and the row menu has **Move to top**, **Move up**,
**Move down**. Below the first six rows sits, at most once a week, the **Back of the shelf** card (4.8): "This has
been at the back since March. Still fancy it?" [Still keen] [Let it drift off].
If two identical shared items exist, a **Great minds** strip appears above them (4.3): "You both added *Nine Quiet
Ferries*. That counts as keen twice." [Fold together] [They're different].

**On the go.** Newest start first. Row menu: "Finished it", "Back to Want", "Let it drift off". Phase 2 adds the
position line ("Up to S2 E4").

**Done.** Newest finish first, grouped by month ("December 2026"). A header line of cumulative counts: "Finished
together: 12 films · 3 series · 2 books" (4.8; hidden at zero). Extra chips: **Both loved** · **Split decisions** ·
**Verdict to add**. Each row's trailing area shows the verdict: sealed clams (`Clam size={28}`), or two small otter
counts "5 · 1" in partner colours with names in the accessible label, or "Drifted off" for abandoned items.

Empty states: Want — `EmptyState` 🎬 "An empty shelf, a whole evening" / "Put up one thing each and see what
happens." [Add something]. On the go — 🍿 "Nothing on the go" / "Tonight could fix that." [Tonight?]. Done — 🏁
"Your verdicts will live here" / "Finish something, then find out if you agree." Filtered to nothing — "Nothing
under those chips." [Show everything].

### 3.2 Add sheet (`/new`) and edit

A `Sheet`, one thumb, three taps for the common case.

- `TextField` "What is it?" (autofocus, 1–120 characters). As I type two or more characters, up to four **rows
  already on the shelf** appear under it (4.2): "On the shelf already · Want". Tapping one opens it.
- Kind chips: Film · Series · Book · Podcast · Album · Game · Other. Preselected: the kind I used last
  (`useMySetting('us-shelf.lastKind')`, first time Film).
- `WhoChips`, default Ours.
- "More" disclosure: "Who says it's good?" (`from`, ≤ 80, placeholder "Sam's sister swears by it"), "A note"
  (`note`, ≤ 280), mood chips (0–3 of the six in 6.1).
- A live cover preview beside the title that redraws as the title changes (300 ms debounce).
- Primary **Put it up**. The sheet stays open, clears, and shows "Up it goes. Another?"; **Done** closes it.
- Pasting several lines offers "Put up all 7?" with the chosen kind and who (4.2).
- Exact duplicate (same kind, same normalised name): the primary becomes **It's here already: open it** and a ghost
  button **Put up another anyway** remains (remakes exist). If the match is on the partner's personal pile and I
  chose Mine or Ours: a muted line says "Sam has this on their pile too." It is information only; the add goes ahead normally.

Do **not** use Plan Kit's `QuickAddBar` here. Its grammar turns "12 Quiet Boats" into a quantity and splits
"Soup, Salt, Sea" into three items. Only `splitQuickAdd(text, { commas: false })` is used, for multi-line pastes.

Edit is the same sheet from the item's menu, prefilled, primary **Save**. Shared items can be edited by either
partner; a personal item only by its owner.

### 3.3 Item (`/item/:itemId`)

1. Large cover (132 px), title in `font-display`, a line "Film · Ours · put up by Sam".
   If `useLosingEdit` reports a clash on `title` or `note`, its restore chip shows under the field.
2. Source and note, if any: "Sam's sister swears by it." Mood chips.
3. **State block** by `effectiveState()` (4.1):

| State | Block |
|---|---|
| Want | Primary "Start it"; secondary "We've seen this already" (label by kind: seen / read / heard / played), which opens the Finish sheet; the keen toggle "Keen" |
| On the go | Primary "Finished it"; ghost "Back to Want". If my partner has finished and I have not: "Sam's finished. No spoilers, promise." If I have finished and they have not: "You're done. Sam's still on it." |
| Done, finished | The verdict area (3.5) |
| Done, drifted | "Drifted off in March. No hard feelings." with "Give it another go" |

4. `ReactionRow` and `ThreadButton` on the item ref.
5. Overflow menu: Edit · Recommend to {partner} (my personal items only, 4.6) · Share it with {partner} (mine →
   ours) · Go again (done items, 4.4) · Not finished after all (4.4) · Send to Chat (when
   `canHandoff('us-chat', 'compose')`) · Let it drift off · Take it down (soft delete, toast with Undo).
6. **Last time** (when `round > 1`): one line per earlier round: day and both otter counts, or its sealed clams.

The partner's personal item shows items 1, 2, 4 and, if I am not its owner, no state actions. Missing or removed
item: `EmptyState` "This one came off the shelf" with "Back to the shelf", plus "Put it back" within 30 days.

### 3.4 Finish sheet

- Title "Finished!"; day chips Today · Yesterday · Pick a day (max today).
- Shared item, paired: two large choices: **We both finished it** (primary) and **Just me so far**.
  Personal item, or not paired: a single primary **Finished it**.
- `Switch` "Keep the title off the feed" (default from the Raft setting in section 9).
- Ghost "We gave up on it" → the same as "Let it drift off".
- Confirming closes the sheet and opens the verdict composer.

### 3.5 Verdict area (on the item)

Built on `useSealedPair<Verdict>('us-shelf.ratings', pairId)` and `SealedPairView`.

- **Composer** (nothing sealed by me yet): "How many otters?" and five otter buttons in a row, each with its name
  under it when chosen (6.3). One tap sets the count, another changes it; a `Slider`-free radio group. Then
  `TextField` "In one line" (≤ 140, optional) with a rotating placeholder. Primary **Seal my verdict** (enabled
  once a count is chosen). Ghost "Later". Draft autosaves through `saveDraft`.
  If I have not finished it (`doneBy[me]` missing): the composer is replaced by "Seen it too?" [Me too] and, when
  my partner marked it finished for both of us by mistake, "I haven't finished it" (4.4).
- **Mine sealed**: the kit's clams, "Tucked in your clam. It'll keep.", Edit, Unsend, **Send mine now**, and
  `WaveButton about={itemRef} presets={['left-you-something']}`.
- **Theirs sealed, mine not**: the kit's line, then the composer.
- **Reveal**: the kit's ceremony; under the opened verdicts, the **band line** (4.7): two big otter rows, one per
  partner, then "Split decision!" and a line from 6.4. Buttons: **Keep this one** (4.7) and, on a split,
  **Make your case** (opens `ThreadSheet`).
- **Letter** (sent ahead or lapsed): I can read theirs and may still add mine.
- **Personal item**: no clams. After sealing it reads "Your verdict is up" and the partner can read it at once.

### 3.6 Tonight? (`/tonight`)

One screen whose body follows `nightPhase()` (4.5). Opening it clears `us-shelf:night:<id>` for me.

**A. Set up** (no open round).
- "What kind of evening?": kind chips, with **Anything** first (default: my last choice).
- "In the mood for…": the six moods, single choice, optional.
- Live line: "9 things fit" · "Just the one fits" · "Nothing cozy on the shelf yet. Try any mood."
- A strip **Or carry on with…**: up to three shared items on the go that match the kind, each a cover with a
  "Carry on" tap that goes straight to the item.
- Primary: **Deal the cards** when 2 or more fit; **Start *{title}*** when exactly one fits; disabled at zero with
  "Put something up" beside it. Not paired: **Pick one for me** (4.5).

**B. Swiping.** Header "Tonight?", subtitle "Only what you both fancy comes back". Progress dots. `SwipeStack` with
`allowLater={false}`, labels `{ yes: 'Fancy it', no: 'Not tonight' }`, `describe = title`, `onUndo` → `unvote`.
Card face: the cover at full width, title, kind, source line, mood chips. If an overlap lands mid-swipe: hearts
and a banner "You both fancy *{title}*" with [That'll do] (jumps to D) — swiping is not interrupted.

**C. Mine are in** (I have finished, no overlap yet, partner has not finished). "Yours are in. Overlaps surface
here as Sam swipes." Actions: **Go with one of mine** (a sheet of my own yeses; choosing one picks it), the
"Carry on with…" strip, `WaveButton`, ghost "Put the cards back".

**D. Overlap.** One: the cover, large, both otters holding it up, "You both fancy this." [This one] primary, ghost
"Put the cards back" (4.5; a latched overlap cannot be unsaid, only left for another night). Several: "You overlap on 3" and a list, each with [This one]; under it **Let the tide decide**
(4.5) and, when `canHandoff('us-picks', 'new-pick')`, **Take it to Fair Pick**. If some cards are still unswiped:
"4 cards left" as a text button back to B.

**E. No overlap** (both finished, none). Both otters shrug. "No overlap tonight. No harm done." **Surprise us**
(4.5), **Another handful**, the "Carry on with…" strip.

**F. Picked.** "Tonight: *{title}*" with how it was chosen (6.4), [Open it] and ghost "Deal again". Phase 2 adds
**Press play**. If my partner picked while I was swiping, the screen moves here with "Sam went ahead with this one."

---

## 4. Rules and mechanics

All functions named here are pure and live in `logic/`; `now`, `today`, `me`, `partner`, ids and seeds are passed
in. `rng` comes from `@/core/gamekit`.

### 4.1 Items and state

- **Id** `newId()` (18 characters; fits the Seal Kit's option-id rule, which forbids dots and allows at most 40).
  Do not use `nameId` here: its ids contain a dot and may be 80 long, and a film and a book may share a name.
- **`round`** starts at 1 and counts times through (4.4). `pairIdOf(item) = item.id + '-r' + item.round`.
- **`readers(item, members)`** = both member ids for `who: 'both'`, otherwise `[who]`. Before pairing, "both" is
  just me.
- **`effectiveState(item, members)`** = `'done'` when stored `state === 'done'`, or when every reader is in
  `doneBy`; otherwise the stored `state`. Two partners tapping "Just me so far" offline therefore converge on Done
  without a third write.
- **`finishedDay(item)`** = the latest value in `doneBy`.
- A document without a string `title` and `kind`, or with `deletedAt`, does not exist (`liveDocs` plus the check).

Transitions, all plain merges unless stated:

| Action | Writes |
|---|---|
| Put up | `set` the item: `state: 'want'`, `round: 1`, `pos` = `keyBetween(last pos, null)` of all Want items, `keen: { [me]: now }` when `who` is ours or mine |
| Start | `{ state: 'going', startedAt }` |
| Back to Want | `{ state: 'want', startedAt: null }` (keeps `pos`) |
| Finish, both | `{ state: 'done', outcome: 'finished', doneBy: { [me]: day, [partner]: day }, offFeed }` |
| Finish, just me | `{ outcome: 'finished', doneBy: { [me]: day } }`, plus `state: 'done'` when that covers every reader |
| Let it drift off | `{ state: 'done', outcome: 'drifted', driftedDay }`. No verdict, no reward, no notice |
| Take it down | `softDelete(coll, id, me)`; Undo → `restore`. `useRecentlyRemoved` feeds the drawer |

A successful Finish also calls `markDone(itemRef)` from the Seal Kit once every reader is done, so a Bottle Notes
letter set to open "after we finish it" opens.

### 4.2 Adding

- `matches(title, items)` for the type-ahead: normalise both with `normalizeName`; candidates are items whose
  normalised title starts with the query, then those with a later word that starts with it; at most 4; live items
  only; ties by newest. History is only ever this couple's own shelf; there is no catalogue.
- `exactMatch(title, kind, items)`: equal normalised title and same kind, among live items in any state.
- Multi-line paste: `splitQuickAdd(text, { commas: false })`, drop entries that exactly match an existing item, cap
  at 50, one confirm "Put up all {n}?", then `keysBetween(last, null, n)` and one `db.batch` of `set` operations.
- Sorting uses `sortByPos` and `keyAt` over **every** Want item, not just the visible ones. When filters hide rows,
  a drop lands immediately before the next visible row, or immediately after the last visible one.

### 4.3 Great minds (twins)

Two offline phones can put up the same thing. `findTwins(items)` returns groups of shared items with the same kind
and the same normalised title, all in state Want, round 1, with empty `doneBy`, and not listed in each other's
`notTwin`. The strip shows the first pair.

- **Fold together** (`planFold`): keeper = the smaller id. One batch: merge the keeper with the union of `keen` and
  `moods` plus both creators as keen, and `from` / `note` only where the keeper has none; soft-delete the other.
  Both phones computing it produce the same writes, so double taps are harmless.
- **They're different** → `{ notTwin: { [otherId]: true } }` on both items.

### 4.4 Going round again, and undoing

- **Go again** (done items): `{ state: 'want', round: r + 1, outcome: null, doneBy: null, startedAt: null,
  driftedDay: null, keen: null, pos: top, past: { [r]: { day, outcome } } }`. `round` is written as an absolute
  value, so two simultaneous taps give one new round. Earlier verdicts stay readable under Last time.
- **Not finished after all** is offered until a verdict of this round is readable by the other person, that is while
  the pair is not `both` or `revealed`, `mine.openToPartner` is false and `theirs.body` is absent: `{ state: 'going', outcome: null, doneBy: null }`. A sealed verdict stays in its clam and is
  picked up when the item is finished again.
- **I haven't finished it** (my partner said "both"): `{ state: 'going', doneBy: { [me]: null } }`.

### 4.5 Tonight?

**The round.** One `NightDoc` per round. It is *live* for 18 hours from `at`, unless closed.
`currentNight(nights, now)`: among live, unclosed rounds, those without a `pick`: the one with the **smallest id**;
if none, the most recent with a `pick`; else none. When a phone sees two unpicked live rounds (both dealt offline)
it closes the larger ids with `reason: 'superseded'`; the merge is idempotent. An expired round simply is not
shown; nothing is said about it.

**The handful.** `dealPool(items, { kind, mood, prev }, nightId)`:

1. Eligible: shared, effective state Want, kind matches (or Anything), has the mood if one was chosen, not in
   `prev`. If fewer than 2 remain because of `prev`, ignore `prev`.
2. Order: both keen, then one keen, then none; inside each tier by `pos`.
3. Take the first 10. If more than 10 remain, add 2 **wildcards** drawn with `rng(nightId + ':wild')` from the rest.

The pool (2–12 item ids) is stored on the round so both phones swipe the same cards. Each phone deals them in its
own order: `rng(nightId + ':' + me.id).shuffle(pool)`. Items removed or no longer in Want drop out of
`optionIds` on both phones.

**Votes.** `useBlindMatch('us-shelf.votes', nightId, order, { shareDone: true })`. `allowLater` must stay off: the
kit counts laters as unfinished, so `done` would never become true. `shareDone` is what lets both phones know the
round ended without an overlap; the honest cost (an unmatched card means at least one of you passed) is accepted
and never spelled out in the UI. The hook lives in a child component mounted only while a round exists.

**`nightPhase(night, match, ui)`**, first row that holds:

| # | Condition | Phase |
|---|---|---|
| 1 | no current round | `setup` |
| 2 | `night.pick` | `picked` |
| 3 | matches ≥ 1 and (my queue is empty, or I tapped "That'll do") | `overlap` |
| 4 | my queue is not empty | `swiping` |
| 5 | `bothDone`, no matches, and `ui.settled` | `no-overlap` |
| 6 | otherwise | `mine-in` |

`ui.settled` turns true when `bothDone` has held with `matches` still empty for 400 ms. The kit fills `matches` just
after the votes arrive (an effect writes its latch document), so without the pause "No overlap" could flash up before
a real one.

**Picking.** `pickNight(night, itemId, how)` is a batch: merge the round `{ pick, how, pickedBy, pickedAt }` and
merge the item `{ state: 'going', startedAt }`.
- Online with a confirmed round: the round's op carries `ifRev`. On `ConflictError` re-read; if a pick exists,
  discard mine and toast "Sam got there first: *{title}*"; otherwise retry (at most 3 times).
- `OfflineError`, or a round still pending: the same batch without `ifRev`. If two offline picks differ, the later
  write names tonight's title and the other item is simply on the go too, which is harmless.

`how`: `match` · `tide` (from the overlap) · `keen` (Surprise us) · `solo` (Go with one of mine) · `only-one`.

**Let the tide decide.** `rng(nightId + ':tide').pick(sorted match ids)`, stored as `tide` on the round so both
phones show the same answer; if `tide` exists it is shown, not redrawn. It is a suggestion: [This one] still picks.
"The tide has spoken. You may ignore it."

**Surprise us** (no overlap). Candidates: shared Want items **both** partners marked keen, those outside the
round's pool first. Order them with `rng(nightId + ':keen').shuffle`; the first is stored as `tide`; "Not that one"
stores the next, up to three in total. With no such item the button is replaced by the line "Mark a few things
keen and the tide will have something to work with." and **Another handful** becomes primary. The draw never says
that a card was in the pool.

**Another handful / Deal again.** Close the round (`reason: 'redealt'`) and create a new one with
`prev = [...prev, ...pool].slice(-36)`. **Put the cards back** closes with `reason: 'put-back'`; on the other phone
the screen returns to set-up with "The cards went back on the shelf." for that visit.

**Pick one for me** (not paired): `rng(newId()).pick(eligible)`, shown with [Start it] and "Another" (up to 5).

**Fair Pick.** `handoff({ to: 'us-picks', action: 'new-pick', draft: { question: 'What are we having tonight?',
options: matched titles, from: nightRef } })`. Nothing comes back automatically; the overlap list keeps its
[This one] buttons so either partner can record the winner.

### 4.6 Ours, mine, yours; recommendations

- Owner-only actions on a personal item: edit, sort, start, finish, share, recommend, take down. UI rule, not a
  security boundary.
- **Share it** sets `who: 'both'`. If it was already done, it stays done; the partner sees "Seen it too?".
- **Recommend**: on my own item in any state, unless the partner already has a live item with the same kind and
  normalised title. A one-line field "Why them?" (≤ 100, optional) → `{ rec: { at, line? } }` and one gift notice.
- The partner sees a **For you** card on Want: cover, "Alex thinks you'd like this", the line, and three answers:
  **Onto my pile** (creates a personal copy with id `item.id + '-p'`, `from: "Alex"`, so a double tap makes one
  copy) · **Let's do it together** (sets `who: 'both'` on the original) · **Not for me** (adds the id to
  `useMySetting('us-shelf.hushedRecs')`, at most 200 ids). The third leaves no trace on the sender's phone.
  The card also goes once a copy exists or the item is shared.

### 4.7 Verdicts

`Verdict = { otters: 1 | 2 | 3 | 4 | 5; line?: string }`. Pair id `pairIdOf(item)`; rule `both-in`.

- **When:** any reader who is in `doneBy`, while the outcome is not `drifted`.
- **Lapse:** 72 hours when the partner is also in `doneBy` at sealing time; 720 hours (30 days) when they are still
  on it, because my line may be a spoiler. The part keeps the terms it was sealed under.
- **Personal item:** `await seal(v, …)` then `sendMineNow()`. If it is shared later, the partner adds theirs and
  the pair opens as usual.
- Edit, unsend, send mine now and delete-for-both are the kit's, with `sealErrorMessage(e)` toasted on failure.

**The band** `verdictBand(a, b)`, `d = |a − b|`:

| Band | When | Headline |
|---|---|---|
| `twin` | d = 0 | "Same otters!" |
| `near` | d = 1 | "Near enough" |
| `split` | d = 2 or 3 | "Split decision!" |
| `shores` | d = 4 | "Opposite shores!" |

The line under it is `rng(pairId).pick(LINES[band])`, identical on both phones. Each partner's count is shown with
their name. There is never an average, a total, a "harsher critic", or any per-person tally over time.

**Keep this one**: available once both verdicts are readable (or on my personal item once sealed). Emphasised when
both gave 4 or 5; otherwise a ghost button. Calls `keep({ kind: 'memory', day: finishedDay, title, by: item.who,
source: itemRef, sides: { [me]: my line, [partner]: their line } })`, omitting empty lines. `useIsKept` flips it to
"Kept" with "Take it out" (`unkeep`).

### 4.8 Small derived things

- **`nowCard()`**, first that applies: an open round where I have cards left · both verdicts in and unopened ·
  my partner's verdict sealed and mine missing · a recommendation for me · tonight's pick (same day) · **How was
  it?** for a film, album or shared game that has been on the go since an earlier local day. "Not yet" on the last
  one hushes that item for 3 days (`useMySetting('us-shelf.hushed')`, map of pair id → day, pruned to 50).
- **`backOfShelf(items, weekKey)`**: shared Want items put up 30 or more days ago, neither hushed nor marked keen
  this month; `rng(space.id + ':' + weekKey).pick`. "Still keen" marks me keen now; either answer hides the card
  for the week (`useMySetting('us-shelf.backSeen') = weekKey`). At most one a week.
- **`togetherCounts(items)`**: items with outcome `finished` and both members in `doneBy`, counted once per kind
  (rounds do not add), in fixed kind order, zero kinds omitted.
- **"New" dot**: `createdAt > useMySetting('us-shelf.visitAt')`; the setting is updated when I leave `/`.

### 4.9 Progress for two (phase 2)

For series, books and podcasts on the go. **Position** `pos = [a, b]`: series → [season, episode]; book → [0,
chapter] or [0, page] (`unit` on the item, chosen the first time); podcast → [0, episode]. It means "finished up to
here". Compare lexicographically. Values are integers 0–9999.

- **Pace** (`pace` on the item): `together` (default for ours) or `side` ("Side by side"). Personal items have one
  marker, their owner's.
- **Together**: one marker document. **+1** writes an *absolute* position, so two taps after the same episode count
  once. If one move is a big jump (more than 3 episodes, 5 chapters or 100 pages, or more than one season; never
  on first placement) the mover alone sees a joke from 6.5 with "Undo". Nothing is recorded, sent or shown to the
  partner beyond the marker itself.
- **Side by side**: one marker each, drawn as two otters on a little river. No "ahead", "behind" or percentage.
- `reached` = the furthest position ever held in this round. Moving a marker back never re-hides anything.
- **Notes** (≤ 280 characters) are pinned at my marker, or at an earlier position I choose, never beyond `reached`.
  In `side`, `canRead(note)` for the partner is: `myReached ≥ note.pos`, or I am in `doneBy`. Until then they see
  only "Sam left a note up ahead" (no count, no position). In `together`, notes are readable at once.
  When my marker passes a note it pops up: "From Sam, back at chapter 12:".
- Switching `together` → `side` copies the shared marker to both. `side` → `together` asks which marker to share,
  the earlier one preselected.

### 4.10 Press play (phase 2)

A shared "three, two, one, play" for the same thing in two places. Channel `us-shelf.play.<itemId>`.

**Why not `useLiveSession`:** the live session pauses when a phone's screen locks, which is exactly what phones do
during a film. Use the Live kit's clock instead: `countdownStart`, `useSyncedCountdown`.

Messages: `{ t: 'hi', ready }` on entry, on change and every 4 s while visible · `{ t: 'go', startAt }` ·
`{ t: 'ok', startAt }` · `{ t: 'stop' }` · `{ t: 'react', k }` · `{ t: 'pause' }`.

1. Each partner opens the screen, cues up their screen at the agreed spot, and taps **I'm cued up**. The partner
   is "here" if a `hi` arrived in the last 10 s.
2. When both are ready, the phone with the smaller member id leads: `startAt = countdownStart(now(), 4000)`. It
   sends `go` every 500 ms until it receives `ok`. No `ok` by `startAt − 1500` → it sends `stop`, both return to
   ready with "The signal wobbled. Once more?" Nobody starts alone by accident.
3. Both phones show 3 · 2 · 1 · **Press play!** from the server clock, tick by tick.
4. Afterwards the **reaction strip**: 😂 😱 🥹 🤔 and **Pause!**. One reaction per 400 ms; they float up on the
   other phone for 2 s. `pause` shows a full-width "Pause! Sam needs a second" on both; both tap **I'm cued up**
   for a fresh countdown.

Partner not here: "Sam isn't on this screen right now." with `WaveButton` and "Start without the countdown" (marks
the item on the go). Nothing in this flow is stored, counted or rewarded.

---

## 5. Data model

All timestamps are `now()`; days are `day.today()` strings. Documents carry `v: 1`.

```ts
export type Kind = 'film' | 'series' | 'book' | 'podcast' | 'album' | 'game' | 'other';
export type Mood = 'cozy' | 'tense' | 'funny' | 'clever' | 'weepy' | 'background';
export type Outcome = 'finished' | 'drifted';

// us-shelf.items, id = newId() (or '<id>-p' for a copy taken from a recommendation): shared.
interface ItemDoc extends Removable, EditTracked {          // deletedAt/By and edits from us-plan-kit
  v: 1; title: string; kind: Kind; who: Who; by: MemberId;
  from?: string; note?: string;                             // note and title change through patchKeepingPrev
  moods?: Partial<Record<Mood, true>>;                      // a map, so both partners' edits merge
  keen?: Record<MemberId, number>;
  pos: string;                                              // position key; meaningful in Want
  state: 'want' | 'going' | 'done'; startedAt?: number;
  round: number; doneBy?: Record<MemberId, LocalDay>; outcome?: Outcome; driftedDay?: LocalDay;
  past?: Record<string, { day: LocalDay; outcome: Outcome }>;     // earlier rounds, by round number
  offFeed?: boolean; notTwin?: Record<string, true>;
  rec?: { at: number; line?: string };
  paid?: Record<MemberId, number>;                          // last round this member's finish reward was asked for
  pace?: 'together' | 'side'; unit?: 'chapter' | 'page';    // phase 2
}

// us-shelf.nights, id = newId(): shared. One per Tonight? round.
interface NightDoc {
  v: 1; by: MemberId; at: number; kind: Kind | 'any'; mood?: Mood;
  pool: string[];                                           // 2–12 item ids
  prev?: string[];                                          // ≤ 36 ids dealt just before
  tide?: { item: string; n: 0 | 1 | 2; by: MemberId; at: number };
  pick?: string; how?: 'match' | 'tide' | 'keen' | 'solo' | 'only-one'; pickedBy?: MemberId; pickedAt?: number;
  closedAt?: number; reason?: 'put-back' | 'redealt' | 'superseded';
}

// us-shelf.votes   managed ONLY by useBlindMatch; deckId = night id.
// us-shelf.ratings managed ONLY by useSealedPair; pairId = `${itemId}-r${round}`; body = Verdict.

// phase 2 ── us-shelf.markers, id = `${pairId}.us` (together) or `${pairId}.${memberId}` (side by side): shared.
interface MarkerDoc { v: 1; itemId: string; round: number; who: Who; pos: [number, number];
  reached: [number, number]; by: MemberId; at: number }
// phase 2 ── us-shelf.notes, id = newId(): shared, courtesy-hidden by canRead().
interface NoteDoc { v: 1; itemId: string; round: number; by: MemberId; pos: [number, number]; text: string;
  at: number; deletedAt?: number }
```

| Question | Answer |
|---|---|
| Private documents | The blind-match private doc (noes, acknowledgements) and the verdict slips (drafts, seen stamps), both made by the Seal Kit. Nothing else |
| Courtesy-sealed | Yes votes and verdicts (Seal Kit), phase 2 notes. This module never calls `useCollection` on `.votes` or `.ratings` |
| Compare-and-set | `pickNight` (this module); edit and unsend of a sealed verdict (inside the kit) |
| Ephemeral channel | None in v1. Phase 2: `us-shelf.play.<itemId>` |
| `useMySetting` | `us-shelf.filter`, `.sort`, `.lastKind`, `.tonight` (last kind), `.hushed`, `.hushedRecs`, `.backSeen`, `.visitAt` |
| `useSpaceSetting` | `us-shelf.feedTitles` (default true) |
| Refs minted | `{ module: 'us-shelf', kind: 'item', id, title, emoji: kind emoji }` and kind `night` (title "Tonight?") |
| Housekeeping | Once per session: `purgeRemoved('us-shelf.items')`; delete my own rounds older than 90 days |
| Sizes | Hundreds of items, ≤ 1 KB each; about four tiny documents per Tonight? round; three per verdict |

---

## 6. Content needed

All copy is freshly written. **Never name a real film, series, book, show, album, game, author or service anywhere**,
including placeholders, tests, screenshots and the play script; use the invented titles in 6.4.

### 6.1 Kinds and moods (complete)

| Kind | Emoji | On the go | Finished | "We've … this already" |
|---|---|---|---|---|
| `film` | 🎬 | Watching | Watched | seen |
| `series` | 📺 | Watching | Watched | seen |
| `book` | 📖 | Reading | Read | read |
| `podcast` | 🎙️ | Listening | Heard | heard |
| `album` | 💿 | Listening | Heard | heard |
| `game` | 🎮 | Playing | Played | played |
| `other` | ✨ | On it | Done | done |

Moods: Cozy 🧦 · Tense 😬 · Funny 😄 · Clever 🧠 · Weepy 🥲 · Background 🫧.

### 6.2 Drawn covers (`Cover.tsx`)

`Cover({ title, kind, size })` draws an SVG seeded by `rng(normalizeName(title) + kind)`, so both phones draw the
same cover with nothing stored.

- **Shape by kind** (7): film a tin lid, series a small rounded set, book a spine with a cover, podcast a rounded
  square with a sound arc, album a sleeve with a disc peeking out, game a chunky tile, other a pebble.
- **Pattern** (8): waves, kelp strands, moons, stripes, pebbles, scales, sunrise, lighthouse beam.
- **Colours** (8 pairs of semantic tokens): each base token with its `-soft` partner from `primary`, `accent`,
  `shell`, `pearl`, `good`, `cove`, `play`, `adventure`. No raw hex.
- **Lettering**: the initials of the first two significant words ("The" and "A" skipped) in `font-display`. The
  cover is `aria-hidden`; the title is always printed beside it.

### 6.3 The five-otter scale (complete)

| Otters | Name |
|---|---|
| 1 | Swam away |
| 2 | Trod water |
| 3 | A pleasant float |
| 4 | Happy splashing |
| 5 | Paws held forever |

### 6.4 Lines (`copy.ts`)

Tone: a friend on the sofa between you. Never about who was right, never a dig at anyone's taste.

| Bank | Quantity | Examples |
|---|---|---|
| Verdict placeholders | 12 | "The bit with the ladder." · "I'd watch the dog's spin-off." · "Lost me at the boat." · "Cried. Will deny it." |
| `twin` | 10 | "Two otters, one brain." · "You could have shared a clam." · "Suspiciously in sync." |
| `near` | 10 | "One otter apart. Hardly a ripple." · "Close enough to hold paws." |
| `split` | 14 | "One of you had a lovely evening." · "Same sofa, different film." · "This is what the comments are for." · "Healthy. Probably." |
| `shores` | 8 | "Did you two watch the same thing?" · "The otters are waving at each other from very far away." |
| Picked, by `how` | 3 each | match: "You both fancied it." · tide: "The tide's choice. Take it up with the moon." · keen: "Both keen, never quite now. Until tonight." · solo: "{name} went ahead with this one." · only-one: "The only one that fit. Destiny." |
| No overlap | 5 | "No overlap tonight. No harm done." · "Your swipes passed like ships. Small, polite ships." |
| Item put up | 6 | "Up it goes. Another?" · "Tock. On the shelf." |
| Drifted off | 4 | "Off it floats. No hard feelings." · "Life's short and the sea is full of films." |
| Invented titles | 20 | "Nine Quiet Ferries" · "Soup at Midnight" · "The Understudy's Umbrella" · "A Lighthouse for Beginners" · "Marmalade Weather" · "The Third Oar" · "Notes from a Small Pier" |

### 6.5 Phase 2 lines

Skipping ahead (8, shown only to the mover, always with Undo): "Four episodes? The otter saw nothing. The otter
saw everything." · "Bold. The remote is still warm." · "We'll say it was the cat." · "That's quite a current you
caught." Press play (6): "Snacks in reach?" · "Same second, different sofas." · "Pause! Someone needs a second."

---

## 7. Rewards, notifications, activity-feed moments, stats

**Rewards and feed**, only through `moment()`:

| Event | Call | Result |
|---|---|---|
| I finish an item (either finish choice), or seal a verdict on something my partner marked finished for us both | if `(paid?.[me] ?? 0) < round`: merge `paid: { [me]: round }`, then `moment('shelf.finished')` | 2 Shells, 2 XP, at most twice a day |
| Both verdicts exist and I have opened them | `moment('shelf.finished-together', { key: item.id, about: itemRef })` from `onRevealed` | 1 Pearl and 5 XP once per item ever; feed "finished {title} together"; raises `shelfFinished` |

- The second is also fired when the item screen shows a `revealed` pair and `hasMoment('shelf.finished-together',
  item.id)` is false, which covers a phone closed mid-ceremony. The key makes repeats harmless. It needs both parts
  present and neither removed; a lone letter pays nothing. Going again never pays the Pearl a second time.
- **Title off the feed** (`offFeed`, or the Raft setting off): pass `text: ''` and no `about`; the kit then posts
  "finished something together" without a link. Verdicts, counts and lines never appear in the feed.
- Adding, keen, swiping, picking, drifting, recommending, notes and Press play are reward-silent.

**Notifications** (`feature: 'us-shelf'`, all sent because a partner just did something):

| Event | kind | Title / body | Key | Cleared when |
|---|---|---|---|---|
| Cards dealt | `turn` | "{me} dealt tonight's cards" / "Swipe a few and see where you overlap." → `/tonight` | `us-shelf:night:<id>` | the partner opens `/tonight`, or the round is picked or closed |
| My yes completed the overlap and the partner is not on `/tonight` (rule below) | `gift` | "You both fancy something" / "{title}" | `us-shelf:match:<nightId>` | the round is picked or closed |
| Picked by me, same presence rule | `info` | "Tonight: {title}" | `us-shelf:pick:<nightId>` | the partner opens the item |
| Verdict sealed, partner in `doneBy`, shared item | `gift` | "{me} left a verdict on {title}" | `us-shelf:verdict:<pairId>:<me>` | I unsend it, or the partner opens the item |
| Recommendation | `gift` | "{me} thinks you'd like {title}" | `us-shelf:rec:<itemId>` | the partner answers it |

**On `/tonight` or not.** `usePresence().at` only ever holds `/f/us-shelf`, never a sub-path. So while `/tonight` is
mounted with a round, call `setPresence({ 'us-shelf.tonight': nightId })`, and `setPresence({ 'us-shelf.tonight': null
})` on unmount, when the round changes to none, and when the page is hidden. The partner is there when
`presence.online && presence.state['us-shelf.tonight'] === nightId`.

Adding items never notifies (the "new" dot does that job). Verdict contents and votes never appear in a
notification. Everything else goes through `WaveButton`, which has its own domain-wide cap.

**Stats.** The Raft total `shelfFinished` through the moment; `togetherCounts` is derived from items. The
platform's per-member `stats` and `streaks` are not used.

**Home screen.** `todayItem` reads only `us-shelf.nights`: with an open round it returns `{ id: 'tonight', label:
"Tonight's cards are out", icon: '🎬', state: 'open', link: '/f/us-shelf/tonight', order: 40 }`, otherwise `null`.

---

## 8. Juice and delight

| Moment | Animation | Sound and haptics |
|---|---|---|
| Putting something up | The cover wobbles from the sheet to its row, lands with a 3 px dip of the driftwood board | `place` · `light` |
| Partner's item arrives while I watch | Same landing, their paw print beside it for 1 s | `pop` at 0.4 |
| Keen | The paw fills and squashes (0.8 → 1.15 → 1) | `tap` |
| Dealing | Covers slide off the shelf into a fanned stack, 40 ms apart | `slide` · `light` |
| Overlap | `celebrate('hearts')`; both otters lift the cover together | `match` · `success` |
| No overlap | Both otters shrug, once, in unison | none |
| Let the tide decide | A small wave washes along the covers for 900 ms and leaves one behind | `whoosh`, then `splash` |
| Otter scale | Otters pop up one by one to the count, 60 ms apart; at 5, two join paws; at 1, it swims off sideways | `sfx.tone` rising a step per otter |
| Verdict reveal | The kit's ceremony, then the two otter rows count up together | kit; then `twin` → `celebrate('stars')`; `split` and `shores` → the two rows bump and `combo`, `celebrate('confetti')` |
| Finish | A little "The end" card flips over the cover | `flip` |
| Drifting off | The cover bobs away to the right and fades | `splash` at 0.4 |

Otter cameos: both partners' `OtterAvatar`s sit at the ends of the shelf on the Want tab. When an item is on the
go, the partner's otter wears a tiny pair of cardboard glasses beside it on the item screen.

---

## 9. Accessibility and settings

- Every flow works with buttons alone. Swiping has the kit's buttons and keyboard; sorting has Move to top, up and
  down; long-press is never the only way.
- The otter scale is a `radiogroup` "How many otters?", options "Four otters: happy splashing". Arrow keys move.
- Live regions (polite): "Put up {title}." · "You both fancy {title}." · "Tonight: {title}." · "Verdicts open. You:
  five otters. Sam: one otter. Split decision."
- Colour is never alone: keen paws, `WhoDot` and verdict rows carry names; "new" has the label "New from Sam".
- Covers are decorative. Touch targets ≥ 44 px. Text to 200%: rows grow, verdict rows stack, chips wrap or scroll in
  their own strip. No horizontal page scroll at 360 px; both themes; semantic tokens only.
- Reduced motion: landings, waves, shrugs and count-ups become crossfades of at most 200 ms; no celebration bursts
  beyond what `@/core/fx` allows.

Settings (`Sheet` from the menu): "Name titles in the feed" (`us-shelf.feedTitles`, both of you, default on) ·
"Recently removed" (30-day drawer with Put back). Sort and filters are remembered per person and are not settings.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs us-shelf` is clean and every suite in 11.3 passes.
2. **Two phones, queue.** A puts up "Nine Quiet Ferries" as a shared film; within about a second it is on B's shelf
   with a "new" dot and the *same* drawn cover. B marks it keen; A sees B's paw.
3. "12 Quiet Boats" and "Soup, Salt, Sea" are each stored as one item with that exact title. Pasting three lines
   offers "Put up all 3?" and creates three.
   Typing "nine" shows the existing item; an exact duplicate turns the primary into "It's here already: open it".
4. **Twins.** Both phones, offline, add the same shared film. After sync, both show Great minds; folding leaves one
   item, keen for both, on both phones, even if both tap it.
5. Dragging with a kind filter on puts the row directly before the next visible row, and the order matches on both
   phones.
6. **Two phones, Tonight?** A deals; B's `/tonight` shows the same cards without starting a second round. A says yes
   to X and Y, B says yes to Y and Z: only Y appears on both phones and nothing shows any other vote. "This one"
   moves Y to On the go and both screens read "Tonight: Y".
7. Different picks tapped at the same moment online give one result on both phones and one "got there first" toast.
8. With no overlap, both phones reach the no-overlap screen, and Surprise us shows the same both-keen item on both;
   with no both-keen item the hint line shows instead.
9. Two rounds dealt offline resolve after sync to the one with the smaller id. A round disappears after 18 hours
    with no message.
10. **Partner away.** With B offline, A deals, swipes, uses "Go with one of mine" and starts the item. B, on return,
    sees "A went ahead with this one."
11. **Two phones, verdicts.** A finishes for both and seals 5 otters with a line; B sees a sealed clam, no count and
    no line. B seals 1; both open; both show the same headline "Opposite shores!" and the same line under it.
    Exactly one Pearl, one feed line and one `shelfFinished` result, however often either reopens the item.
12. "Just me so far" on both phones while offline converges on Done after sync.
13. A verdict sealed while the partner is still on it lapses after 30 days, not 72 hours; "Send mine now" works at
    any time; Edit while offline shows the kit's friendly message.
14. "Go again" puts the item at the top of Want as round 2 with a fresh pair; round 1 shows under Last time;
    finishing both verdicts again pays no second Pearl.
15. With the title off the feed, the line reads "finished something together" and has no link.
16. A recommends a personal book; B taps "Not for me"; nothing on A's phone changes. "Onto my pile" tapped twice
    makes one copy.
17. "Let it drift off" asks for no verdict, pays nothing, notifies nobody and can be undone with "Give it another
    go".
18. **Not paired:** every screen opens; add, sort, "Pick one for me", finish and seal all work; nothing throws.
19. Empty, filtered-empty, offline and removed-item states all appear as specified; 360 px, both themes, 200% text
    and reduced motion look right in screenshots.
20. The code never reads `.votes` or `.ratings` with `useCollection`, never imports `rewards`, `activity` or
    `stats`, and contains no real title, brand or service name.

---

## 11. Build notes

### 11.1 Size

M at the upper edge: about 1,450 lines without tests. Cut in this order and record it in the README: Back of the
shelf → paste many → recommendations → the "Both loved / Split decisions" chips → drag sorting (keep Move to top).
Never cut: Tonight? with its solo way out, the sealed verdicts, twins, the offline paths.

### 11.2 Suggested files (`src/features/us-shelf/`)

| File | Contents | ≈ lines |
|---|---|---|
| `feature.ts` | title "The Shelf", tagline "What are we watching?", icon 🎬, order 75, `shelf: 'plan'`, `models: ['shared-state']`, `minutes: [1, 5]`, `soloPlay: 'prepare'`, `offlineSolo: true`, keywords `watch, read, film, book, queue, tonight`, quick actions Tonight? and Add, `todayItem` | 35 |
| `App.tsx`, `today.ts` | Routes, context, housekeeping; the tiny `todayItem` hook | 110 |
| `types.ts`, `refs.ts` | Section 5 types, `itemRef`, `nightRef`, `pairIdOf` | 80 |
| `logic/items.ts` | `effectiveState`, `readers`, `finishedDay`, matching, twins, `planFold`, sorting, `togetherCounts`, `nowCard`, `backOfShelf` | 230 |
| `logic/night.ts` | `currentNight`, `dealPool`, `nightPhase`, `surpriseOrder` | 130 |
| `logic/verdict.ts` | `verdictBand`, `lineFor`, `lapseFor` | 40 |
| `store.ts` | Hooks and actions (put up, start, finish, again, drift, fold, recommend, deal, pick, close) | 230 |
| `screens/ShelfHome.tsx`, `Item.tsx`, `Tonight.tsx` | Section 3 | 430 |
| `components/Cover.tsx`, `ItemRow.tsx`, `AddSheet.tsx`, `FinishSheet.tsx`, `Verdict.tsx`, `OtterScale.tsx` | Shared pieces | 380 |
| `copy.ts` | Section 6 | 90 |
| `logic/progress.ts`, `logic/play.ts`, `components/Progress.tsx`, `screens/PressPlay.tsx` | Phase 2 | +450 |
| `*.test.ts`, `e2e.play.mjs`, `README.md` | Tests, checklist 2, 6 and 11 on two phones, notes | — |

### 11.3 Pure logic that needs unit tests

- `effectiveState`: every `who`, one and two members, `doneBy` complete without stored `done`, sticky stored `done`.
- `matches` / `exactMatch`: prefix before later-word, plural and accent folding, kind respected, limit 4.
- `findTwins` / `planFold`: same result whichever phone runs it; not offered once started, finished or marked
  different; keeper's own note kept.
- Filtered drop position: before the next visible row, after the last visible, no filter.
- `dealPool`: keen tiers, 10 + 2 wildcards, exactly 12 or fewer, `prev` excluded then re-admitted, kind and mood
  filters, same seed → same pool; personal, on-the-go and removed items never dealt.
- `currentNight`: smallest open id, picked round shown, 18-hour edge, closed reasons.
- `nightPhase`: every row and the order between them, including `bothDone` before `ui.settled` (`mine-in`). `surpriseOrder`: outside the pool first, stable per seed.
- `verdictBand` for all 25 pairs, symmetric; `lapseFor` 72 and 720; `lineFor` equal with a and b swapped.
- `nowCard` priority; `backOfShelf` 29 / 30 days and stable within a week; `togetherCounts` ignores rounds, drifted
  and one-sided finishes.
- Phase 2: position compare and big-jump limits, `canRead` with a marker moved back, and the Press play reducer
  including a lost `ok`, a late `go` and a pause.

### 11.4 Kit behaviour relied on

| Needed | If missing |
|---|---|
| `useBlindMatch` with `shareDone`, `queue`, `newMatches`, `unvote`; `SwipeStack` with `allowLater={false}` and `onUndo` | Without `shareDone`: drop phase E and show "Surprise us" in phase C |
| `useSealedPair` with `lapseHours`, `SealedPairView` with `onRevealed`, `useSealedPairs` for the Done list, `Clam`, `markDone`, `sealErrorMessage` | Without `useSealedPairs`: show verdicts on the item screen only |
| `moment` accepting `text: ''` → "finished something together" (`feedBare` in the kit's moments table) | Call with `text: 'something'` |
| `keyBetween`, `keysBetween`, `keyAt`, `sortByPos`, `normalizeName`, `splitQuickAdd`, `softDelete`, `restore`, `liveDocs`, `useRecentlyRemoved`, `purgeRemoved`, `patchKeepingPrev`, `useLosingEdit` | No fallback; these are v1 of that kit |
| `useUs`, `keep`, `unkeep`, `useIsKept`, `WhoChips`, `WhoDot`, `ThreadButton`, `ThreadSheet`, `ReactionRow`, `WaveButton`, `WaveLanding`, `SyncWave`, `handoff`, `canHandoff`, `hasMoment` | Omit `WaveButton`; hide any handoff that `canHandoff` refuses |

### 11.5 Risks

- **Laters break a round.** Leaving `allowLater` on means no round ever finishes. There is a test for it.
- **Leaking a no.** Never show how many cards the partner has left, which cards were in the pool on the surprise
  screen, or "you passed on this".
- **Double pay.** Two guards must both hold: `paid[me]` per round for Shells, the item key for the Pearl.
- **Cover art can eat the session.** Build the seven shapes with two patterns, ship, then add the other six.

### 11.6 v1, phase 2, later

**v1:** the queue with three states, whose-is-it, moods, keen, sorting, type-ahead from your own shelf, twins, drawn
covers; Tonight? with blind swiping, overlap, tide, surprise, solo pick and the Fair Pick handoff; finishing, the
five-otter verdict, reveal bands, keepsakes, going again, drifting off; recommendations; Back of the shelf.

**Phase 2** (additive; no v1 document changes shape): progress for two and spoiler-safe notes (4.9), then Press play
(4.10).

**Later:** a year-end **Our shelf** page (most-agreed, best split decision, first and last of the year, a printable
row of covers); a one-word teaser on a sealed verdict; choosing a cover's pattern; "queue it" as a handoff target
from Chat and Dates (needs a new action in `us-common-kit`); a home-screen widget with what is on the go; themed
stacks ("Rainy Sundays"); an "until {day}" date for things on loan; asking to share something from the partner's
pile; carrying the winner back from Fair Pick.

---

## Changes

Corrections made after the first version, for anyone who has already started building.

- **7:** `usePresence().at` never contains `/tonight`, so the "partner is not on `/tonight`" rule now uses a presence key, `us-shelf.tonight`.
- **4.5:** phase `no-overlap` needs `ui.settled` (400 ms without a match after both are done).
- **11.5:** removed the outdated note that the Common Kit is still stubs.
