# `us-dates` — Date Deck & Uncharted

Feature · size L · priority 2 · depends on `us-common-kit`, `us-seal-kit`
Route `/f/us-dates` · collections `us-dates.votes`, `.ranks`, `.custom`, `.pile`, `.plans`, `.done`, `.draws`,
`.scouts`

`docs/BRIEF.md` and `docs/PLATFORM.md` are binding. `docs/specs/us/_overview.md` defines the kits this module
calls. Where a kit's own spec or `index.ts` differs from the signatures quoted here, the kit wins; section 11.4
lists every kit behaviour this spec relies on and what to do if one is missing.

Three collections are added to the architect's list, each for a stated reason: `.ranks` (the Seal Kit allows
one mechanism per collection, so jar rankings cannot share `.draws`), `.pile` (per-card shared flags: tucked
away, added by the jar, "do it again"), `.scouts` (shortlists floated to the partner).

---

## 1. Summary and fantasy

Date Deck ends "what shall we do?". Each partner flicks through a deck of freshly written date ideas in
private; only the ideas you *both* wanted ever surface, in a shared **Yes pile**. When you still cannot decide,
you shake the **Date Jar**: three ideas tumble out, each of you secretly orders them, and your two otters hold up
the best overlap. When a date has happened, each of you adds one line and maybe a photo, and a stamp lands in
your shared **Passport**.

**Uncharted** is the same loop pointed at novelty: small *firsts* (things you two have never done together),
graded from ten minutes to a whole trip, designed to be new, slightly challenging, done jointly and a little
absurd.

It is fun for two because nobody ever has to pitch an idea and watch it get turned down: a "not for us" is
never shown, a yes only shows when it is mutual, and every finished date becomes a memory you both wrote.

---

## 2. Modes and two-player model

**Model: double-blind async votes, a shared pile, a sealed two-person ranking, a shared record.** Everything is
synced documents. There is no realtime channel traffic in v1 and nothing needs both phones online.

| Part | Model | What A sees | What B sees |
|---|---|---|---|
| Swiping the deck | Private votes (Seal Kit blind match) | A's own handful of cards and A's own votes. Nothing about B | Same, in B's own order. B's phone never receives A's "not for us" or "later" |
| Match | Mutual yes, latched | The idea appears in the Yes pile with a burst of hearts | The same, as soon as it syncs (about a second when online) |
| "We made this up" | Shared write | The new card is in the Yes pile at once | Same; a quiet gift line in the inbox |
| Scouting | A's deliberate share | A picks up to 5 of their own unmatched yeses and floats them | "A scouted 4 ideas for you": those cards are dealt first. B's answers stay private |
| Date Jar | Shared draw + sealed pair of rankings | The same three cards as B; A's own order only | The same three; B's own order only. Only the winner is ever revealed, never either order |
| Plan | Shared document (+ Calendar handoff) | "Pencilled in for Saturday" | Same |
| Done | Shared record, one mark and one optional line each | The stamp, both lines, both paw prints | Same |

**Partner away (the normal case).** Nothing waits on the partner:

- **Pre-swipe.** I swipe as much of the deck as I like. My yeses sit sealed; matches appear by themselves
  whenever my partner catches up, and I see them as a small celebration the next time I open the feature.
- **Scout.** I pick up to five of my unmatched yeses and float them as a shortlist. It is a gift, not a request:
  my partner's deck simply leads with those cards next time.
- **Make things up.** My own ideas go straight into the Yes pile.
- **Jar alone.** I can shake the jar and order the three. If my partner has not ordered theirs I can tap
  **Go with my top pick** at any time; nothing times out into a debt.
- **Plan and stamp alone.** I can pencil a date in and I can stamp a date as done. The stamp and the keepsake
  land at once. The *together* reward arrives when my partner adds their paw print (one tap, no line needed).
- Browsing the Yes pile and the Passport, editing my line, adding a photo, and threads all work solo.

**Offline.** Swiping, making up ideas, pencilling in, stamping, writing a line, shaking the jar and sealing my
order are plain optimistic writes: they work offline and sync later. Three things need a connection and say so
kindly: uploading a photo, changing a sealed jar order, and seeing the jar's result when it depends on my
partner's order (the Seal Kit requires a synced phone before it hands over the partner's part).

**Not paired yet** (`usePartner() === null`). The feature opens normally. Swiping is pre-swiping "for when they
arrive", own ideas fill the pile, the jar works in solo form, stamps land. Floating a shortlist is wrapped in
`PartnerGate`. No partner notifications are sent.

**Apart mode** (`profile.apartMode` from `useUs()`). The deck leads with apart-friendly cards, the jar's
"We're apart" switch defaults on, Uncharted cards show their apart variant, and the hub shows
`<TwoSkies compact />` under the title.

**Same room.** Nothing special is needed: two phones side by side behave exactly as above, and the jar result
ceremony plays on both.

---

## 3. Screens and flows

Routes (all restorable from the URL). `App.tsx` mounts `useUs()`, loads content (3.0), and runs the three
root watchers of section 4.11 on every route.

| Route | Screen |
|---|---|
| `/` | Hub "Dates" |
| `/deck` | The Deck (swiping). `?scout=<scoutId>` leads with a floated shortlist; `?deck=firsts` opens Uncharted (phase 2) |
| `/pile` | Yes pile |
| `/idea/:cardId` | Idea (card detail, plan state, actions). Target of `UsRef` kind `idea` |
| `/plan/:planId` | Redirects to `/idea/:cardId` of that plan (target of kind `plan`); unknown id → `/pile` |
| `/jar` | Date Jar (filters → shake → order → result) |
| `/draw/:drawId` | Redirects to `/jar` (target of kind `draw`) |
| `/passport` | Passport |
| `/done/:planId` | Stamp detail (target of kind `done`) |
| `/new` | "We made this up" form. `/idea/:cardId/edit` edits a custom card. `/new?stamp=1` continues into the stamp sheet |
| `/uncharted` | Uncharted chart (phase 2) |

Unknown paths and unknown ref kinds redirect to `/`.

### 3.0 Loading and shared states

- Card content is a lazy `import('./content/dates')` (about 70 KB). Until it resolves (milliseconds from the
  feature chunk) every screen shows `Skeleton` blocks in the shape of its content; never a spinner.
- Documents render from the local cache immediately. Rows with `doc.pending` show `SyncWave`.
- One quiet offline banner per screen, from `useConnection()`: "Out of range. Everything here still works and
  will sync." Inputs are never disabled for being offline, except the photo button (3.8).
- A card id that no longer exists in content (a retired card) renders from the snapshot stored on its plan or
  stamp; in pile and deck lists it is skipped.

### 3.1 Hub (`/`)

Purpose: one glance at what is next, and the three doors.

Top to bottom:

1. `Screen title="Dates"`, action: overflow `Menu` (Settings, "Start my swipes over").
   With apart mode on: `<TwoSkies compact />`.
2. **Now cards** (0–2 `Card`s, chosen by `hubCards()`, rule 4.12). Examples: "The jar has spoken: Blanket fort
   cinema" · "Three ideas are in the jar. Order yours?" · "Sam stamped 'Ride to the end of the line'. Add your
   paw print?" · "Did 'Museum of us' happen?" · "Tonight: Same dish, two kitchens" · "Sam scouted 4 ideas for
   you". If more than two apply, a text button "＋ n more" expands the rest.
3. **Three doors**, large tiles in a row (stack to a column above 130% text scale):
   - **The Deck**: a fan of three card backs; caption "A fresh handful" (or "You've seen them all" when my
     queue is empty).
   - **Date Jar**: the jar drawing with paper slips; caption "Can't decide? Shake."
   - **Passport**: a stamp fan; caption "{n} stamps" (or "Your first stamp goes here").
4. **Coming up**: plans with a day ≥ today, soonest first, as `ListRow`s (emoji, title, "Sat 12 Jun", chevron).
   Hidden when empty.
5. **Yes pile** preview: the four newest pile cards as small tiles and "See all {n}". Empty state inside the
   section: "Nothing here yet. Swipe a handful each and see where you overlap."
6. `Button variant="secondary" block`: "＋ We made this up".

Empty (brand-new Raft): no Now cards; the Deck tile pulses once; an `EmptyState` replaces sections 4–5:
icon 🎟️, title "What shall we do?", body "Swipe a few ideas each. Only the ones you both want will show up
here.", action "Open the deck".

### 3.2 The Deck (`/deck`)

Purpose: private swiping in short sessions.

- Header: title "The Deck"; subtitle "Only mutual yeses are ever shown". Action: "My yeses" (opens 3.3).
- Filter chips (horizontal scroll, multi-select, remembered in `useMySetting('us-dates.deckFilter')`):
  At home · Out · Free · 30 min · Low-key · Works from afar · Open to all. Chips narrow which undecided cards
  are dealt; they never change votes.
- Body: `SwipeStack` from the Seal Kit with the current **handful** (12 cards, rule 4.2), labels
  `{ yes: 'Yes', no: 'Not for us', later: 'Later' }`, `describe = card.title`, `onUndo` wired to `unvote`.
  Above the stack: twelve progress dots. A card from a floated shortlist carries a ribbon "Scouted by {name}".
- Card face (`DateCardFace`, also used everywhere else): category-tinted band with the category label, a 56 px
  emoji, the title in `font-display`, the two "how" lines, a "Twist" chip that flips the lower half to show
  the twist (tap, not swipe), and a tag row of icon + text: place, cost, length, energy, plus "Works from
  afar" and "Open to all" when set.
- A mutual yes while swiping: the card flies off, hearts burst, and a non-blocking banner slides in for 4 s:
  "You both said yes: {title}" with a "See it" link. Swiping is not interrupted.
- End of handful: a summary card. "That's a handful." · "{k} new in your Yes pile" (only if k > 0) ·
  buttons "Deal 12 more" and "Done for now" (back to the hub).
- Empty states: filters leave nothing → "Nothing in the deck fits those chips. Loosen one?" with "Clear
  chips". Whole deck seen → otter with an empty box: "You've seen the whole deck. New ideas arrive with
  updates. Meanwhile, make one up." with "＋ We made this up" and "Second look" (opens 3.3 on the "Passed" tab).
- Phase 2: a `SegmentedControl` "Dates | Uncharted" under the header switches the deck id (4.13).

### 3.3 My yeses sheet (from the Deck)

A `Sheet`, private to me, with two tabs.

- **Sealed yeses**: my yes votes that have not matched, newest first. Line on top: "Tucked in your clam.
  They surface when {name} says yes too." Each row has a checkbox. Footer: "Float to {name}" (enabled with
  1–5 ticked and none floated by me today; rule 4.4), optional one-line note field (≤ 80 chars).
  After floating: toast "Floated. They'll see these first."
- **Passed**: my "not for us" and "later" votes, each with a "Yes after all" button (`vote(id, 'yes')`) and,
  for noes, "Back in my deck" (`unvote`). Line on top: "Only you can see this list."

Empty: "No sealed yeses yet. Swipe a handful." Not paired: the float footer is wrapped in `PartnerGate`.

### 3.4 Yes pile (`/pile`)

Purpose: the shared list of things you both want.

- Header: "Yes pile", subtitle "{n} ideas you both want". Action: "＋" (to `/new`).
- Filter chips, same seven as the Deck plus "Pencilled in" and "Ours" (custom cards). Sort `Menu`: Newest
  (default) · Shortest first · Free first.
- Rows: emoji in a category-tinted square, title, a one-line tag summary ("At home · Free · An evening"),
  trailing: "Sat 12 Jun" chip when pencilled in, `SyncWave`. Tap → `/idea/:cardId`. The row is itself a button, so
  `ThreadButton compact` (only when the idea has comments) sits beside it, not in `trailing`.
- Sticky footer: "Shake the jar" (primary).
- Bottom: a collapsed "Tucked away ({n})" drawer listing tucked cards with "Bring back".
- Empty: `EmptyState` icon 🫙, "Your overlaps land here", body "Swipe a handful each, or put in something
  you made up.", actions "Open the deck" and "We made this up".

### 3.5 Idea (`/idea/:cardId`)

Purpose: everything about one card: read it, talk about it, plan it, stamp it.

The full `DateCardFace` at the top, then a state block chosen by `ideaState()` (4.5):

| State | Block |
|---|---|
| In the Yes pile, no plan | Primary "Schedule it"; secondary "We did this"; row of `ThreadButton` and overflow (Tuck away; for custom cards also Edit, Remove) |
| Pencilled in (day ≥ today) | "Pencilled in for {day}" with "Change day" and "Unpencil"; primary "We did this"; "Put it on the Calendar" if it is not there yet and Calendar exists; `Switch` "Keep this one off the feed" |
| Day has passed, not stamped | "Did it happen?" with "Yes, stamp it" (primary), "Move it", "Let it go" |
| Done | A small stamp, "Stamped {day}" (the latest round), link "Open in Passport", ghost button "Do it again" (4.5) |
| Not in the pile (opened from a deep link or the Passed tab) | "Your answer" segmented control Yes / Not for us / Later (private; calls `vote`) and the line "Only shown to {name} if you both say yes" |
| Tucked away | "Tucked away" with "Bring back" |

Previous rounds (if the card was done before) are listed under the block as small stamps linking to
`/done/:planId`.

**Schedule sheet** ("When?"): chips Tonight · Tomorrow · This {weekend day} · "Pick a day" (native date input,
min = today). Buttons, when `canHandoff('us-calendar', 'new-event')`: primary "Put it on the Calendar",
secondary "Just pencil it in here". Without Calendar: one primary "Pencil it in". Both write the plan (4.6);
the first also hands off.

Errors: every write is plain and optimistic; a server rejection rolls back and shows the platform's global
toast. The screen has no blocking error state.

### 3.6 Date Jar (`/jar`)

One screen whose body follows `drawPhase()` (4.8).

**A. Set up** (no draw in the ordering phase).
- The jar drawing, full of folded slips; both `OtterAvatar`s beside it (the partner's dozing if they are not
  in the feature right now, from `usePresence().at`).
- "Tonight we have…" `SegmentedControl`: 30 min · An evening · A day · Any.
- "Spend up to" Free · A little · Splurge. "Energy up to" Low-key · Lively · Full tilt.
  "Where" At home · Out · Either. `Switch` "We're apart" (default from apart mode).
  `Switch` "Surprise us (draw from the whole deck)". Phase 2: `Switch` "Something new" (Uncharted only).
- Under the controls, live: "{p} in your Yes pile fit" and, when p < 3, "The jar will top up from the deck."
- Primary, thumb zone: "Shake the jar". The jar itself is also tappable.
- Filters are remembered per person (`useMySetting('us-dates.jarFilters')`).
- If the last draw has a result less than 24 h old, a card above the controls shows it ("Tonight's pick:
  {title}", tap → Idea).

**B. Order** (a draw exists and I have not sealed my order).
- Title "Three from the jar". If filters were loosened: "Loosened to find three: energy" (rule 4.7).
- The three cards as a vertical list of compact `DateCardFace`s (title, emoji, tags; tap to expand).
- Interaction: tap cards in the order you would choose them. Each tap stamps a numbered badge (1, 2, 3);
  tapping a numbered card removes its number and renumbers the rest. Each row also has explicit "Move up" /
  "Move down" icon buttons once numbered. You may leave cards unnumbered ("not tonight" for you, never shown).
- Footer: primary "Seal my order" (enabled with at least one numbered card); ghost "Shake again ({n} left)"
  when allowed (4.8); ghost "Put the jar back".
- Line under the title when the partner has sealed: "{name}'s order is in their clam. Seal yours and the
  otters will pick."

**C. Sealed, partner not yet** (I sealed, they have not).
- My three with my numbers, a sealed `Clam` in my colour and a dim one in theirs. Line: "Saved for when
  {name} surfaces."
- Buttons: primary "Go with my top pick" (confirm dialog: "Go with '{title}' for tonight?"); secondary
  "Change my order" (Seal Kit `unsend`, needs a connection); ghost "Put the jar back";
  `WaveButton about={drawRef} presets={['left-you-something']}`.

**D. Result.**
- Ceremony once per person (section 8), then a static result: the winning card large, both otters holding it,
  and one line from `resultLine()` (6.5): both ranked it first → "You both put this first."; clear overlap →
  "The best overlap of your two lists."; tie → "A dead heat, so the tide chose."; solo → "{name} went ahead
  with this one." (or "You went ahead with this one.").
- Buttons: primary "Tonight" (pencil in for today), secondary "Another day" (Schedule sheet), ghost "Shake
  again" (starts a fresh session).
- **No overlap**: both otters shrug. "Your lists didn't cross tonight. No harm done." Buttons: "Shake again",
  "Open the Yes pile".
- Waiting on sync: "This opens as soon as you're back in range."

Empty: no card fits even after loosening → "The jar's empty for those settings. Loosen one, or swipe a
handful first." with "Open the deck".

### 3.7 Stamp sheet ("We did this")

A `Sheet` opened from the Idea screen, a Now card or `/new?stamp=1`.

- Title "Stamp it". The card's emoji and title.
- "When was it?" chips: Today · Yesterday · the pencilled day (if past) · "Pick a day" (max = today).
- `TextField` "One line about it" (≤ 140 chars, optional), placeholder rotated from 6.5
  ("The bit you'll remember…").
- Photo button "Add a photo" (one per person; shows a thumbnail with "Replace" / "Remove"). Offline: disabled
  with the hint "Add the photo when you're back in range."
- `Switch` "A first for us" (only on round 1 of a card, rule 4.9; preset on for Uncharted cards).
- `Switch` "Keep this one off the feed" (default from the plan, else from the Raft setting in section 9).
- Primary "Stamp it". When the partner has already stamped, the sheet title is "Add your paw print", the day
  and switches are read-only summaries, and the primary is "I was there too" (enabled with an empty line).

### 3.8 Stamp detail (`/done/:planId`)

- The stamp, large (section 6.4), with the day and category label; a "First" ribbon when it was one.
- Two side cards, mine first: avatar, the line (or "No line yet"), the photo (tap to view full screen; alt
  text is the line or "{name}'s photo from {title}"). My card has "Edit" (line and photo).
  If I have not stamped yet: primary "I was there too" and a ghost "Add a line too" that opens the sheet.
- Paw prints: one filled per partner who stamped, in their colours, each with the name as text.
- `ReactionRow target={doneRef}` and `ThreadButton target={doneRef}`.
- Buttons: "Do it again" (puts the card back in the Yes pile, rule 4.5); overflow: "Remove this stamp"
  (confirm: "Remove the stamp for both of you? Your lines go with it.").
- Removed or unknown id: `EmptyState` "This stamp was removed." with "Open the Passport".

### 3.9 Passport (`/passport`)

- Header "Passport", subtitle "{n} stamps · {f} firsts" (f part only when f > 0).
- **Collection strip**: eleven category glyphs in a row; a glyph is inked once that category has a stamp,
  outlined otherwise. Tapping one filters. Caption: "Stamped in {k} of 11 kinds".
- Filter chips: All · Firsts · one per category that has stamps (with counts).
- Grid, three columns, newest first: each cell is a stamp (rotated by its seed), the title on one line, and
  small paw prints. After the last stamp, one dotted placeholder cell: "Next stamp goes here".
- Action: "＋" → `/new?stamp=1` ("Add a stamp for something you already did").
- Empty: an open blank passport page drawing; title "No stamps yet"; body "Do something from your Yes pile
  and stamp it here. One line each is all it takes."; action "Open the Yes pile".

### 3.10 "We made this up" (`/new`, `/idea/:cardId/edit`)

- `TextField` "What is it?" (required, 2–40 chars). `TextArea` "How does it go?" (optional, ≤ 180).
- `EmojiPicker` (default ✨).
- Chips with defaults preselected: Where (At home* / Out) · Cost (Free* / A little / Splurge) · Length
  (30 min / An evening* / A day) · Energy (Low-key* / Lively / Full tilt) · `Switch` "Works from afar".
- Category `Select`: "Made up" (default) or any of the ten deck categories (decides the passport stamp).
- Primary "Into the Yes pile" (edit mode: "Save"). With `?stamp=1` the primary is "Next: stamp it", which
  saves the card and opens the stamp sheet for it.
- Validation is inline and gentle: "Give it a name first." The form never blocks on the network.
- Edit mode adds "Remove this idea" (soft delete; stamps already made keep their snapshot).

---

## 4. Rules and mechanics

All functions named here are pure and live in `logic/`. They never read the clock, the session or the
database: `now`, `today`, `me`, `partner` and document snapshots are passed in.

### 4.1 Cards, tags and ids

```ts
export type Place = 'home' | 'out';
export type Cost = 'free' | 'low' | 'splurge';            // labels: Free · A little · Splurge
export type Length = 'short' | 'evening' | 'day';         // labels: 30 min · An evening · A day
export type Energy = 'low' | 'medium' | 'high';           // labels: Low-key · Lively · Full tilt
export type Category = 'cozy' | 'food' | 'make' | 'play' | 'outdoors' | 'culture' | 'explore' | 'move'
  | 'talk' | 'care' | 'ours';                             // 'ours' is for couple-written cards only

export interface DateCard {
  id: string;                    // 'd001', 'd002', …; never reused, never renumbered
  title: string;                 // ≤ 36 chars
  how: [string, string];         // two lines, each ≤ 88 chars
  twist?: string;                // ≤ 88 chars
  emoji: string;
  cat: Exclude<Category, 'ours'>;
  place: Place; cost: Cost; len: Length; energy: Energy;
  apart: boolean;                // works with the two of you in different places, with only a call or messages
  sameRoom: boolean;             // works with the two of you together (false only for apart-only cards)
  access: boolean;               // "Open to all" (rule in 6.1)
  retired?: boolean;             // kept so old matches and stamps still resolve; never dealt or drawn
}
export const MINUTES: Record<Length, number> = { short: 30, evening: 150, day: 360 };
export const COST_RANK: Record<Cost, number> = { free: 0, low: 1, splurge: 2 };
export const ENERGY_RANK: Record<Energy, number> = { low: 0, medium: 1, high: 2 };
```

A **card** in the rest of this spec is a `DateCard`, a custom card (`CustomCardDoc` mapped to the same shape
with `how: [how ?? '', '']`, `sameRoom: true`, `access: false`) or, in phase 2, an Uncharted card resolved to
one variant (4.13). `cardById(id)` resolves all three. Custom card ids are `'c_' + newId()`. Every id used as a
blind-match option must satisfy the Seal Kit's option-id rule (1–40 chars of `[A-Za-z0-9_-]`); bundled ids do
by construction and custom cards are never voted on.

### 4.2 Dealing and the handful

`useBlindMatch('us-dates.votes', 'main', optionIds)` is mounted once in `App.tsx` and shared through context.
`optionIds = dealOrder(cards, ctx)`, where `cards` is every bundled `DateCard` with `retired !== true`:

1. Sort cards by id. Shuffle with `rng(space.id + ':' + me.id + ':deal')`. (Each partner gets a different,
   stable order on all their devices.)
2. Bucket by `cat`, keeping the shuffled order inside each bucket. Order the ten buckets with the same
   generator. Take one card from each non-empty bucket in turn until all are taken. (No two neighbours share a
   category while more than one bucket has cards.)
3. If `apartMode`, stable-partition so cards with `apart === true` come first.

The Seal Kit's `queue` is then "my undecided cards in that order, followed by my laters, oldest first".

The **handful** is computed when the Deck screen mounts and when "Deal 12 more" is tapped, and is then frozen
in component state:

```
scouted = ids floated to me (4.4) that are still in queue, in floated order
rest    = queue without scouted, filtered by the deck filter chips
handful = (scouted ++ rest).slice(0, 12)
```

Deck filter chips are ANDed: At home (`place === 'home'`), Out (`place === 'out'`; choosing both shows
everything), Free (`cost === 'free'`), 30 min (`len === 'short'`), Low-key (`energy === 'low'`), Works from
afar (`apart`), Open to all (`access`). Scouted cards ignore the chips.

Votes: `SwipeStack.onVote(card, v)` → `bm.vote(card.id, v)`. Undo → `bm.unvote(card.id)` (the kit ignores it
once matched). "Start my swipes over" (hub menu, confirm dialog) → `bm.resetMine()`; matches stay.

The hub never shows how many cards are left or how many my partner has swiped. The only swipe count shown
anywhere is my own "Sealed yeses" list length inside my private sheet.

### 4.3 Matches

- A match is a mutual yes as latched by the Seal Kit. A latched match stands even if a yes is later retracted.
- Root watcher `useMatchWatcher()` (4.11): when `bm.newMatches` is non-empty, for each id call
  `moment('date.matched', { key: id, about: ideaRef(id) })`, then celebrate (section 8), then
  `bm.ackMatches()`. If the Deck screen is open the in-deck banner is used; otherwise a `Sheet` "You both said
  yes" lists the new ideas (one large card when there is one, a scrolling list when several) with "See the
  Yes pile".
- **Telling the partner.** Only the phone whose vote completed the match sends a notification: the Deck screen
  keeps a session set of ids I voted yes on; any of them that appear in `bm.matches` are "mine to announce".
  They are announced in one gift notification when the Deck screen unmounts or after 2 minutes without a vote:
  one id → title "You both said yes", body the card title; several → title "{n} ideas landed in your Yes
  pile". Key `us-dates:match:<last id>`. Nothing is ever sent for a non-match.

### 4.4 Scouting (floating a shortlist)

- Source list: `myVotes[id] === 'yes'` and id not in `bm.matches`, newest vote first (order by the session
  only; the kit does not expose vote times, so "newest first" means reverse `optionIds` order as a stable
  fallback).
- `floatScout(ids, note)`: 1–5 ids; at most one float per person per local day (`by === me` and
  `day.key(at) === today` exists → the button is disabled with "One shortlist a day keeps it special").
  Writes `us-dates.scouts/<newId()>` and sends a gift notification "{me} scouted {n} date ideas for you",
  link `/deck?scout=<id>`, key `us-dates:scout:<id>`.
- For the reader a scout is **open** while at least one of its ids is still in their `queue`. Open scouts feed
  the handful (4.2) and the hub Now card. When none are left the scout simply stops showing.
- For the author the scout shows only as "Floated to {name}" on the sheet for the rest of that day. It never
  shows a tally of what came back. Matches surface in the Yes pile like any other.
- Honest note for the README: floating deliberately reveals my yes for those cards. The partner's replies stay
  private; a card that has not matched may be a no, a later, or simply not reached yet.

### 4.5 The Yes pile and a card's state

```ts
export interface PileEntry { cardId: string; since: number; source: 'match' | 'ours' | 'jar' }

inPile(cardId) =
  (matched(cardId) || isCustomAlive(cardId) || pile[cardId]?.added === 'jar')
  && !pile[cardId]?.tucked
  && roundsDone(cardId) < (pile[cardId]?.rounds ?? 1)
```

- `matched` = id in `bm.matches`. `isCustomAlive` = a `custom` doc without `deletedAt`.
- `roundsDone(cardId)` = the highest `round` among that card's `done` docs without `removedAt` (0 if none).
- `since` = `bm.matchedAt[id]`, or the custom doc's `at`, or `pile.addedAt`; when the card came back through
  "Do it again", `pile.againAt`. Default sort is `since` descending, ties by id.
- **Tuck away** (either partner): `merge pile/<cardId> { tucked: true, tuckedAt: now() }`. **Bring back**:
  `{ tucked: null, tuckedAt: null }`. The UI never says who tucked a card.
- **Do it again** (from a stamp): `merge pile/<cardId> { rounds: roundsDone + 1, againAt: now(), tucked: null }`.
- **Rounds and plan ids.** `nextRound(cardId) = roundsDone(cardId) + 1`. The plan and stamp for a card's
  current round share the deterministic id `planIdFor(cardId) = cardId + '_' + nextRound(cardId)`
  (for example `d014_1`). Two phones acting on the same card, even offline, therefore write the same documents
  and converge; there is at most one open plan per card.
- `ideaState(cardId, ctx)` returns the first that applies:
  `tucked` → `did-it-happen` (plan with `day < today`, no `cancelledAt`, within 14 days) → `pencilled`
  (plan with `day ≥ today`, no `cancelledAt`) → `in-pile` → `done`
  (`roundsDone ≥ 1` and `roundsDone ≥ (pile[cardId]?.rounds ?? 1)`) → `not-in-pile`.
- A plan whose day passed more than 14 days ago with no stamp is **lapsed**: derived only, nothing is written,
  it is no longer shown, and the card is simply back to `in-pile`. No message is ever shown about it.

### 4.6 Planning

`schedule(cardId, day, opts)`:

1. `planId = planIdFor(cardId)`.
2. `db.merge('us-dates.plans', planId, { v: 1, cardId, round, title, emoji, cat, day, by: me, at: now(),
   cancelledAt: null, fromDraw })`. A re-plan after "Unpencil" reuses the same id.
3. If the user chose "Put it on the Calendar" and `canHandoff('us-calendar', 'new-event')`:
   `merge { onCalendar: true }`, then
   `handoff({ to: 'us-calendar', action: 'new-event', draft: { title, day, minutes: MINUTES[card.len],
   kind: 'date', from: planRef(planId) } })`. The Calendar owns its event from then on.
4. Otherwise (pencilled here only): `notify.partner({ feature: 'us-dates', kind: 'info', title: "{me}
   pencilled in a date", body: "{title} · {formatDay(day)}", link: link('us-dates', '/idea/' + cardId),
   key: 'us-dates:plan:' + planId })`. With a handoff no notification is sent from here (the Calendar announces
   its own events).

- **Change day**: `merge { day }`. **Unpencil** and **Let it go**: `merge { cancelledAt: now() }` and
  `notify.clear('us-dates:plan:' + planId)`. The card stays in the Yes pile.
- **Keep off the feed**: `merge { offFeed: true | null }` on the plan (either partner).
- Known limit (README): if the event is moved inside the Calendar, the day pencilled here does not follow.
  "Change day" fixes it by hand. A write-back contract is listed under "later".

### 4.7 Drawing three from the jar

```ts
export interface JarFilters {
  len: Length | 'any';          // exact match unless 'any'
  cost: Cost;                   // "up to"
  energy: Energy;               // "up to"
  place: Place | 'either';
  apart: boolean;               // true: only apart-friendly cards. false: only sameRoom cards
  pool: 'pile' | 'deck';        // 'deck' = "Surprise us"
}
export const DEFAULT_FILTERS: JarFilters =
  { len: 'evening', cost: 'low', energy: 'medium', place: 'either', apart: false, pool: 'pile' };

fits(card, f) =
     (f.len === 'any' || card.len === f.len)
  && COST_RANK[card.cost] <= COST_RANK[f.cost]
  && ENERGY_RANK[card.energy] <= ENERGY_RANK[f.energy]
  && (f.place === 'either' || card.place === f.place)
  && (f.apart ? card.apart : card.sameRoom)
```

`drawThree({ filters, pile, deck, myNoes, prev, seed })` returns `{ cardIds, relaxed }`:

- `pile` = ids currently `inPile`. `deck` = bundled, non-retired ids that are not in the pile, not tucked, not
  in `myNoes` (the shaker's own private "not for us" set) and with `roundsDone === 0`. Both sorted by id.
- Relaxation ladder, applied cumulatively, one step at a time:
  step 0 as set → step 1 `energy = 'high'` → step 2 `cost = 'splurge'` → step 3 `len = 'any'` →
  step 4 `place = 'either'`. **`apart` is never relaxed.** Steps that change nothing are skipped.
- At each step: `P` = pile ids that fit and are not in `prev`; `D` = deck ids that fit and are not in `prev`.
  With `r = rng(seed)`:
  - `pool === 'deck'`: if `|P ∪ D| ≥ 3` → `r.shuffle(P ∪ D).slice(0, 3)`.
  - `pool === 'pile'`: if `|P| ≥ 3` → `r.shuffle(P).slice(0, 3)`; else if `|P| + |D| ≥ 3` →
    all of `P` plus `r.shuffle(D).slice(0, 3 − |P|)`.
  - The first step that produces three wins. `relaxed` lists the filter keys changed up to that step.
- If no step yields three: repeat the ladder once with `prev` emptied. If still fewer than three, return what
  the last step has (`P` first, then `D`), which may be 2, 1 or 0 cards.
- Finally `cardIds = r.shuffle(chosen)`, so position says nothing about where a card came from. The UI never
  marks which cards were top-ups.

`shake()` on the shaker's phone: `id = newId()`; compute `drawThree` with `seed = id`; `db.set('us-dates.draws',
id, { v: 1, by: me, at: now(), filters, relaxed, cardIds, shake, session, prev })`; then a `turn`
notification to the partner: title "{me} shook the Date Jar", body "Three ideas to put in order", link
`/jar`, key `us-dates:draw:<session>`. Zero cards → nothing is written; the empty state shows.

### 4.8 Ordering, result and the life of a draw

Each partner's order is one part of a Seal Kit pair:
`useSealedPair<{ order: string[] }>('us-dates.ranks', pairIdOf(drawId), { lapseHours: null })`.
`pairIdOf(drawId)` is the draw id if it satisfies the kit's id rule, otherwise `'j_' +` its cyrb53 hash in
base 36. `order` holds 1–3 distinct ids from `cardIds`, best first.

```ts
export type DrawPhase =
  | { phase: 'closed'; reason: 'reshaken' | 'shelved' | 'superseded' | 'replaced' }
  | { phase: 'expired' }
  | { phase: 'ordering'; mineSealed: boolean; theirsSealed: boolean; waitingOnSync: boolean }
  | { phase: 'picked'; cardId: string; via: 'overlap' | 'tide' | 'solo' | 'only-one'; bothFirst: boolean;
      soloBy?: MemberId }
  | { phase: 'no-overlap' };
```

`drawPhase(draw, pair, now)`, first rule that applies:

1. `draw.closedAt` set → `closed` with `draw.closedReason`.
2. `draw.cardIds.length === 1` → `picked`, `via: 'only-one'`.
3. Both orders readable (`pair.mine.body` and `pair.theirs.body` present):
   `ranked = overlapRank(mine.order, theirs.order)`. If `ranked[0]` is missing or not `mutual` → `no-overlap`.
   Else `winners = overlapWinners(ranked)`; one winner → `picked`, `via: 'overlap'`; several →
   `picked`, `via: 'tide'`, `cardId = rng(draw.id + ':tide').pick([...winners].sort())`.
   `bothFirst` = the winner is first in both orders. (This rule outranks a solo pick: if the partner's order
   landed after all, the overlap is used.)
4. `draw.solo` set → `picked`, `via: 'solo'`, `cardId = draw.solo.cardId`, `soloBy = draw.solo.by`.
5. `now ≥ draw.at + 24 h` → `expired`.
6. Otherwise `ordering`; `waitingOnSync` = both parts exist but the kit reports `waiting === 'sync'`.

Because the result is derived from documents by a pure, seeded function, both phones always agree and nothing
has to be written to "publish" it. A picked result older than 24 h is still `picked` for history, but it is no
longer **current** (below).

**Which draw is current.** `currentDraw(draws, pairs, now)`: among draws whose phase is `ordering`, the one
with the smallest id is current. Any other draw in `ordering` is a twin from a simultaneous shake: the first
phone that sees it closes it (`merge { closedAt: now(), closedReason: 'superseded' }`), and its shaker gets the
toast "You both shook at once. Using {name}'s three." If no draw is ordering, the newest draw whose phase is
`picked` or `no-overlap` and whose `at` is within 24 h is shown as the result; otherwise the jar is at Set up.

**Actions**

| Action | Allowed when | Writes |
|---|---|---|
| Seal my order | `ordering`, I have not sealed, ≥ 1 card numbered | `pair.seal({ order })`. If the partner has not sealed: nothing else. If they have: `notify.clear('us-dates:draw:<session>')` and an `info` notification "The jar picked: {title}" (or "The jar is ready" on no-overlap), key `us-dates:result:<drawId>` |
| Change my order | I sealed, partner has not | `pair.unsend()` (needs a connection; `sealErrorMessage` on failure), back to B |
| Go with my top pick | I sealed, partner's order not readable | `merge draws/<id> { solo: { by: me, cardId: order[0], at: now() } }`; `notify.clear` the draw key; `info` notification "{me} went with '{title}' for tonight" |
| Shake again | `ordering`, the partner has not sealed, `draw.shake < 2`. If I sealed, my part is unsent first | `merge { closedAt, closedReason: 'reshaken' }` on the old draw, then `shake()` with `shake + 1`, the same `session`, `prev = old.prev ++ old.cardIds`. The partner's phone shows the toast "The jar got another shake. Fresh three!" |
| Put the jar back | `ordering` (either partner, at any time) | `merge { closedAt, closedReason: 'shelved' }`; `notify.clear`. The partner's screen returns to Set up with the line "The jar went back on the shelf." for that visit. No name is shown |
| Shake again (from a result or no-overlap) | phase `picked` or `no-overlap` | `merge { closedAt, closedReason: 'replaced' }` on a picked draw (so the hub stops showing it), then `shake()` with `shake: 0`, a new `session` (= the new id), `prev = []` |

- `session` is the id of the first draw in a chain of reshakes. Reshake count is per session: at most two
  reshakes, so at most nine cards are seen before the jar asks you to choose or put it back.
- A sealed order on a draw that was reshaken, shelved, superseded or expired is simply abandoned.
- **A deck top-up wins.** When the phase is `picked` and the card is not `inPile`, each phone that observes it
  and finds no `pile.added` writes `merge pile/<cardId> { added: 'jar', addedAt: now() }`.
- **Tonight** → `schedule(cardId, today, { fromDraw })` without a handoff; **Another day** → the Schedule sheet.
- Neither order is ever displayed to the other partner, before or after the result. Honest note for the
  README: a `no-overlap` result tells each partner that the other did not number their choices; that is
  inherent and accepted. (The Seal Kit's courtesy seal means both orders exist on both phones once revealed;
  this module never renders the partner's.)

### 4.9 Done: stamps, lines, firsts

`stamp(cardId, input)` where `input = { day, line?, photo?, first?, offFeed? }`:

1. `planId = planIdFor(cardId)`; `round = nextRound(cardId)`. If no plan doc exists, `merge plans/<planId>`
   with the base fields and `day` (so every stamp has a plan).
2. If a `done/<planId>` doc exists with `removedAt`, start clean: `db.set` the document below instead of
   merging. Otherwise `db.merge('us-dates.done', planId, {`
   `v: 1, planId, cardId, round, title, emoji, cat, day,`
   `marks: { [me]: now() },`
   `sides: { [me]: { line: line || null, photo: photo || null, at: now() } },`
   `firstBy: first ? { [me]: true } : undefined, offFeedBy: offFeed ? { [me]: true } : undefined })`.
   Nested maps merge per member key, so two partners stamping at the same moment both land.
3. `markDone(planRef(planId))` from the Seal Kit (opens any "after this date" envelope).
4. Keepsake (rule 4.10). 5. Notification (section 7).

Rules:

- **One line and one photo per person per stamp.** Line ≤ 140 chars, trimmed; empty is fine. Editing my side
  later: `merge { sides: { [me]: { line, photo, at } } }` and `setMySide(doneRef, line)`. Replacing a photo, in this
  order: upload, merge, re-keep (4.10), then `blobs.remove(oldId)`. An upload can be refused: `rate_limited` →
  "That's a lot of photos for one day. Try again tomorrow."; `too_large` → "That photo is too big, or your photo
  space is full." The line is saved either way.
- **The second paw print** ("I was there too") is the same `stamp()` call by the other partner; `day`, `first`
  and `offFeed` inputs are not offered again and not written. It needs no line.
- `doneState(doc)`: `'one'` when one member key is in `marks`, `'both'` when two. With no partner on the Raft
  a stamp stays `'one'`.
- **Day** is ≤ today. If the two partners somehow pick different days (both stamped offline), last write wins.
- **First.** `isFirst(doc) = Object.keys(doc.firstBy ?? {}).length > 0`. The switch is only offered when
  `round === 1` (a card can be a first once). Uncharted cards preset it on.
- **Off the feed.** `isOffFeed(doc, plan) = plan.offFeed === true || Object.keys(doc.offFeedBy ?? {}).length > 0`.
- **Remove this stamp** (either partner): `merge { removedAt: now() }`, `setMySide(doneRef, null)`, then
  `unkeep(doneRef)`. The partner's line can only be cleared by the partner; if the round is stamped again it may
  reappear on the keepsake, which is accepted. Blobs are left in
  place (the keepsake drawer may restore them for 30 days). Rewards already paid stay paid; because ids are
  deterministic, stamping the same round again reuses the same reward keys and pays nothing twice.
- The stamp is in the Passport from the first mark. The card leaves the Yes pile at the first mark
  (`roundsDone` rises), and returns only through "Do it again".

### 4.10 Keepsake

Called by the phone that stamps, right after the write, with `doneRef = { module: 'us-dates', kind: 'done',
id: planId, title, emoji }`:

- First mark: `keep({ kind: isFirst ? 'first' : 'date', day, title, by: me.id, source: doneRef,
  photos: photo ? [photo] : [], sides: line ? { [me.id]: line } : {} })`.
- Second mark: only if `isKept(doneRef)` (a partner who threw it out of the scrapbook is respected):
  `keep({ kind, day, title, by: 'both', source: doneRef, photos: [photoA, photoB].filter(Boolean),
  sides: line ? { [me.id]: line } : {} })`.
- Editing my line: `setMySide(doneRef, line || null)`; a photo change re-keeps with the new `photos` union,
  again only if `isKept`.
- **Two first marks at once.** If both partners stamped offline, each phone kept the date as `by: me.id` with one
  photo, and the later write wins. The reward watcher repairs it (4.11): both marks present, `isKept`, and the
  keepsake's `by` is not `'both'` → re-keep exactly as for a second mark, without `sides`.

### 4.11 Root watchers (mounted in `App.tsx`, run on every route)

1. **Match watcher** (4.3).
2. **Reward watcher.** Starts only once `useMySetting('us-dates.credited')` has loaded (until then the fallback
   looks like "nothing credited yet" and would replay the confetti). For every `done` doc without `removedAt`, with `doneState === 'both'`, whose later mark
   is less than 14 days old, and whose `planId` is not in my synced setting `us-dates.credited`
   (`useMySetting`, a map pruned to the 100 newest): call
   `moment('date.done', { key: planId, about: offFeed ? undefined : doneRef, text: offFeed ? 'one just for
   us' : undefined, quiet: backdated })` and, if `isFirst`, `moment('first.logged', { key: planId, quiet:
   backdated })`; then add `planId` to the setting, `celebrate('confetti')` once, and
   `notify.clear('us-dates:done:' + planId)`. `backdated = day.diff(doc.day, today) > 30` (a stamp for
   something long ago still counts in "Our numbers" but pays nothing). Each partner's phone runs this, so each
   gets their Shells; the Pearls, Bond XP, feed line and counter land once per Raft through the moment key.
3. **Draw janitor.** Closes superseded twins (4.8), writes the `pile.added` flag for a winning top-up, and calls
   `notify.clear('us-dates:draw:<session>')` for a draw it finds expired.

No watcher writes anything while `useConnection().online` is false except plain idempotent merges, and none
of them ever blocks a screen.

### 4.12 Hub Now cards

`hubCards(ctx)` returns cards in this priority order; the hub shows the first two:

1. Current draw is `picked` or `no-overlap`, less than 24 h old, and no plan exists for the picked card →
   "The jar has spoken: {title}" → `/jar`.
2. Current draw is `ordering` and I have not sealed → "Three ideas are in the jar. Order yours?" → `/jar`.
3. A stamp with `doneState === 'one'` where the mark is my partner's → "{name} stamped '{title}'. Add your
   paw print?" → `/done/:planId`.
4. A plan in `did-it-happen` → "Did '{title}' happen?" → `/idea/:cardId`.
5. A plan with `day === today` → "Tonight: {title}" → `/idea/:cardId`.
6. An open scout for me → "{name} scouted {n} ideas for you" → `/deck?scout=<id>`.

Within a rule, newest first. None of these is ever phrased as something owed, and none carries a counter.

### 4.13 Uncharted (phase 2; fully specified so it can be built additively)

```ts
export type Effort = 'ten' | 'evening' | 'day' | 'trip';
export interface FirstCard {
  id: string;                    // 'u001' … 'u096'
  title: string; emoji: string; effort: Effort; cat: Exclude<Category, 'ours'>;
  cost: Cost; energy: Energy; access: boolean;
  how: { home: string; out: string; apart: string };    // each ≤ 120 chars
  dare?: string;                 // the slightly absurd extra, ≤ 88 chars
}
```

- Tier names and lengths: **Tidepool** (`ten`, treated as `len: 'short'`), **Lagoon** (`evening`),
  **Headland** (`day`), **Far Shore** (`trip`, treated as `len: 'day'` and drawn by the jar only when the
  length filter is A day or Any). All tiers are open from the start; nothing is gated.
- A second blind-match deck in the same collection: `useBlindMatch('us-dates.votes', 'firsts', ids)`, dealt by
  `dealOrder` bucketed by `effort` instead of category (so a handful mixes tiers). Matches join the same Yes
  pile.
- **Variant.** `variantFor(ctx)`: `apart` when apart mode (or the jar's apart switch) is on; otherwise the
  jar's place filter (`home` → home, `out` → out, `either` → `rng(seed + cardId).pick(['home','out'])`);
  outside the jar, `home`. The card face shows three small tabs (At home · Outdoors · Apart) with that one
  selected. `fits()` treats a `FirstCard` as fitting any `place` and any `apart` value, since every card has
  all three variants. The chosen variant is stored on the draw (`variants: Record<cardId, …>`) and the plan.
- The jar's "Something new" switch restricts `P` and `D` to firsts.
- Stamps of Uncharted cards preset "A first for us" on.
- `/uncharted`: a sea chart with four bands (the tiers). Each done first inks one small island in its band
  (position seeded by `planId`); un-inked dotted islands hint at what is left without counting it. Buttons:
  "Swipe firsts", "Something new from the jar".

v1 ships the "A first for us" switch, the `first` keepsake kind, the `first.logged` moment and the Passport's
Firsts filter, so the Uncharted idea is alive before its deck exists.

---

## 5. Data model

All timestamps are `now()` from `@/core/sdk`. All documents carry `v: 1`. One small document per row; no
arrays of rows. No document here is larger than about 2 KB except kit-managed vote maps.

```ts
// us-dates.votes: managed ONLY through useBlindMatch (Seal Kit 5.4). Decks: 'main', later 'firsts'.
//   main.y.<memberId>   shared, courtesy-sealed: my yeses
//   main.n.<memberId>   PRIVATE: my noes, laters and match acknowledgements
//   main.m              shared: latched matches

// us-dates.ranks: managed ONLY through useSealedPair (Seal Kit 5.2). pairId = pairIdOf(drawId).
//   body: { order: string[] }   1–3 card ids, best first. Slip docs (drafts, seen stamps) are PRIVATE.

// us-dates.custom, id = 'c_' + newId(): shared.
interface CustomCardDoc {
  v: 1; title: string; how?: string; emoji: string;
  place: Place; cost: Cost; len: Length; energy: Energy; apart: boolean; cat: Category;
  by: MemberId; at: number; editedAt?: number; deletedAt?: number;
}

// us-dates.pile, id = cardId: shared. Created lazily; absent means all defaults.
interface PileDoc {
  v: 1;
  added?: 'jar'; addedAt?: number;        // a deck top-up that won a draw
  tucked?: boolean; tuckedAt?: number;
  rounds?: number;                        // total rounds wanted; default 1
  againAt?: number;
}

// us-dates.plans, id = planIdFor(cardId) = `${cardId}_${round}`: shared.
interface PlanDoc {
  v: 1; cardId: string; round: number;
  title: string; emoji: string; cat: Category;     // snapshot, so the plan survives a retired or removed card
  day?: LocalDay;                                  // "planned for"; absent when created by a direct stamp
  onCalendar?: boolean; offFeed?: boolean;
  variant?: 'home' | 'out' | 'apart';              // phase 2
  fromDraw?: string;
  by: MemberId; at: number; cancelledAt?: number;
}

// us-dates.done, id = the same planId: shared.
interface DoneDoc {
  v: 1; planId: string; cardId: string; round: number;
  title: string; emoji: string; cat: Category;     // snapshot
  day: LocalDay;
  marks: Record<MemberId, number>;                 // who stamped, when
  sides: Record<MemberId, { line?: string; photo?: BlobId; at: number }>;
  firstBy?: Record<MemberId, true>;
  offFeedBy?: Record<MemberId, true>;
  removedAt?: number;
}

// us-dates.draws, id = newId(): shared.
interface DrawDoc {
  v: 1; by: MemberId; at: number;
  filters: JarFilters; relaxed: (keyof JarFilters)[];
  cardIds: string[];                               // 1–3, already shuffled
  shake: 0 | 1 | 2; session: string; prev: string[];
  variants?: Record<string, 'home' | 'out' | 'apart'>;   // phase 2
  solo?: { by: MemberId; cardId: string; at: number };
  closedAt?: number; closedReason?: 'reshaken' | 'shelved' | 'superseded' | 'replaced';
}

// us-dates.scouts, id = newId(): shared.
interface ScoutDoc { v: 1; by: MemberId; ids: string[] /* 1–5 */; note?: string; at: number }
```

| Question | Answer |
|---|---|
| Private documents | The blind-match private doc (noes, laters, acks) and the pair slips, both created by the Seal Kit with `{ private: true }`. Handoff drafts are private inside `us-common-kit`. Nothing else |
| Courtesy-sealed | My yes map and my jar order (Seal Kit). Read only through the kit's hooks; this module never calls `useCollection` on `.votes` or `.ranks` |
| Compare-and-set | Only inside the Seal Kit: changing or unsending a sealed jar order. Every write this module makes itself is a plain `set` / `merge`, made safe by deterministic ids (`planIdFor`), per-member map keys (`marks`, `sides`, `firstBy`) and derived results |
| Ephemeral channel traffic | None in v1. `usePresence().at` is read to draw the partner's otter awake beside the jar |
| Settings | `useMySetting`: `us-dates.deckFilter`, `us-dates.jarFilters`, `us-dates.credited`, `us-dates.tellMatches` (default true). `useSpaceSetting('us-dates.feedTitles', true)` |
| Refs minted | `idea` (card id), `plan` (plan id), `done` (plan id), `draw` (draw id), all with `module: 'us-dates'` and served by the routes in section 3 |
| Sizes | Hundreds of small docs over years: about one `pile` doc per touched card, one `plan` + one `done` per date, a handful of draws a week (draw docs older than 90 days may be deleted by the janitor when both orders are abandoned or resolved) |

---

## 6. Content needed

Everything is freshly written for Otter Half. No card borrows a title, wording or list from any other product.
Content lives in `content/dates.ts` (v1) and `content/firsts.ts` (phase 2) as typed arrays, lazy-imported.

### 6.1 Date Deck: 160 cards for v1, 240 as the target

**Structure:** `DateCard` (4.1). **Voice:** a friend with a good idea, not a magazine. Specific and doable
tonight; the twist is where the mischief goes. Second person plural ("you two", imperative verbs).

**Size.** v1 ships at least 160 cards (16 per category) and may ship up to 240 (24 per category). The table gives
the numbers for 240. `validateDeck(cards, perCategory)` scales every count except jar coverage by
`perCategory / 24` ("at least" rounds down, "at most" rounds up, the ±10 tolerance stays); the shipped test passes
the real per-category number. New cards are appended with new ids, never inserted.

**Distribution (enforced by `validateDeck`, a unit test):**

| Dimension | Requirement |
|---|---|
| Category | exactly 24 (`perCategory`) in each of the ten deck categories |
| Place | at least 110 `home`, at least 100 `out` |
| Cost | at least 120 `free`, at least 80 `low`, at most 40 `splurge` |
| Length | about 70 `short`, 120 `evening`, 50 `day` (each within ±10) |
| Energy | about 90 `low`, 100 `medium`, 50 `high` (each within ±10) |
| Apart-friendly | at least 60 with `apart: true`; at most 12 with `sameRoom: false` |
| Open to all | at least 150 with `access: true` |
| Twist | at least 160 cards have one |
| Jar coverage | for every combination of `len` (3) × `place` (2) × `apart` required or not (2), at least 3 cards with `cost: 'free'` and `energy: 'low'` fit. This guarantees the strictest jar settings can always draw three from the deck |
| Text limits | title ≤ 36, each how line ≤ 88, twist ≤ 88; ids unique, consecutive from `d001`, in file order |

**Categories** (label, glyph, what belongs):

| id | Label | Glyph | Belongs here |
|---|---|---|---|
| `cozy` | Cozy In | 🛋️ | Nesting, films, reading aloud, slow evenings |
| `food` | Table for Two | 🍽️ | Cooking, tasting, picnics, markets |
| `make` | Makers | 🎨 | Drawing, building, crafting, writing, music |
| `play` | Game On | 🎲 | Contests, puzzles, silly tournaments |
| `outdoors` | Open Air | 🌿 | Sky, parks, water, weather |
| `culture` | Curious | 🎭 | Learning something, museums, performances, documentaries |
| `explore` | Wander | 🧭 | Going somewhere unfamiliar, near or far |
| `move` | In Motion | 🚲 | Moving your bodies in whatever way suits them |
| `talk` | Heart to Heart | 💬 | Conversation with a frame around it |
| `care` | Slow Tide | 🫖 | Rest, tending, looking after each other and the place |
| `ours` | Made Up | ✏️ | Couple-written cards only |

**Writing rules (every card):**

- No assumption about gender, marriage, children, religion, income, living together ("at one of your places"),
  owning a car, or drinking. A drink is always "something warm" or "something cold". No card needs alcohol.
- Honest cost: `free` means nothing is bought; `low` is the price of a snack or a bus fare; `splurge` is
  anything dearer and says roughly what it buys.
- `apart: true` only if the card works with a phone call or messages and nothing else shared.
- **`access: true` ("Open to all") only if all hold:** cost is free or low; it can be done seated or at your
  own pace with no stairs, distance or stamina implied; no alcohol; nothing needed beyond common household
  things; no driving. Movement cards that are not `access` should still offer a gentler version in line two
  where one exists.
- No brands, venues, chains, named films, songs or books. No dares that involve strangers, embarrass someone in
  public or carry real risk. PG-13.
- The two "how" lines are instructions, not a pitch. Line one starts the thing; line two finishes it.

**Ten examples** (the builder writes the other 230 in this register):

| id | Title | How (two lines) | Twist | Tags |
|---|---|---|---|---|
| d001 | Blanket fort cinema 🏰 | Build a fort from every cushion and blanket you can find. / Pick one film each and flip a coin for which goes first. | Tickets must be hand-drawn and inspected at the door. | cozy · home · free · evening · low · same-room · open |
| d002 | Same dish, two kitchens 🍜 | Choose one recipe and shop for it separately. / Start a call when the pans come out and plate up at the same minute. | Nobody may read the recipe aloud. Mime the tricky steps. | food · home · low · evening · medium · apart only |
| d003 | Photo scavenger walk 📸 | Write each other a list of five things to photograph: something round, something older than you. / Head out, together or in your own streets, then swap pictures. | One item on each list must be impossible. Get creative. | explore · out · free · short · medium · apart + same-room |
| d004 | First light, something warm 🌅 | Set an alarm for just before sunrise and make something warm to hold. / Watch it arrive from a window, a doorstep or a hill. Say nothing for the first minute. | Whoever speaks first makes breakfast. | outdoors · out · free · short · low · apart + same-room · open |
| d005 | The five-coin dinner 🪙 | Agree a tiny budget each and split up in a shop or market for ten minutes. / Come back and build one dinner out of whatever you both bought. | No telling what you chose until it is on the table. | food · out · low · evening · medium · same-room |
| d006 | Museum of us 🖼️ | Each pick five objects that tell your story and write a small label for each. / Give each other the guided tour in your most serious curator voice. | One exhibit must be a forgery. Guess which. | make · home · free · evening · low · apart + same-room · open |
| d007 | Ride to the end of the line 🚌 | Board a bus, tram or train you never take and stay on to the last stop. / Find one thing to eat and one thing to remember before heading back. | No maps until you are on the way home. | explore · out · low · day · medium · same-room |
| d008 | Sky roll call ✨ | After dark, step outside or open a window and find three things in the sky. / Give your own names to anything you cannot identify. | Apart? Choose the same star and tell it about your day. | outdoors · out · free · short · low · apart + same-room · open |
| d009 | Tiny table tournament 🏓 | Choose three quick contests: paper football, coin flicking, a card tower. / Best of three takes the trophy, which you must also make. | The loser gives the winner's speech. | play · home · free · short · medium · same-room · open |
| d010 | Read to me 📖 | Each pick one page from something you love: a novel, a letter, an instruction manual. / Read it aloud, then say why you chose it. | Swap pages and read each other's in a dramatic voice. | cozy · home · free · short · low · apart + same-room · open |

### 6.2 Uncharted: 96 firsts (phase 2)

**Structure:** `FirstCard` (4.13). **Count:** 36 Tidepool, 30 Lagoon, 20 Headland, 10 Far Shore; at least 60
with `access: true`; at least 70 `free`. **Design recipe for every card:** new to most couples, slightly
challenging, impossible to do without each other, and a little absurd. If it could be done alone or is just
"dinner somewhere", it does not qualify. The three variants must be the same idea reshaped, not three ideas.

Six examples:

| id | Tier | Title | At home | Outdoors | Apart | Dare |
|---|---|---|---|---|---|---|
| u001 | Tidepool | Invent a handshake 🤝 | Build a secret handshake with at least five moves. | Build it on a walk, adding a move at every corner you turn. | Design it on a call, one move each in turn, and perform it at the screen. | It must end with a sound effect. |
| u002 | Tidepool | Portraits, eyes shut ✏️ | Sit facing each other and draw the other with your eyes closed. Ninety seconds. | Same, on a bench, with whatever is behind them included. | Draw from memory on a call, then hold both up on three. | Sign and title your work. |
| u003 | Lagoon | A cuisine neither has cooked 🍲 | Pick a dish from somewhere neither of you has cooked from and make it together. | Shop for it in a place you have never bought food from, then cook. | Same unfamiliar recipe, two kitchens, one call. | Name the dish after how it went. |
| u004 | Lagoon | Eight bars of a dance 💃 | Learn eight bars of any dance in the living room. Seated counts; hands-only counts. | Learn it somewhere with a view and nobody watching. | Learn it on a call and perform it in sync, lag and all. | Add one move that is entirely your own. |
| u005 | Headland | Follow the coin 🪙 | Let a coin make every small choice for a day in: breakfast, playlist, who washes up. | At every junction flip: heads left, tails right. Go for one hour, then find lunch. | Both flip at every turn in your own neighbourhoods; send a photo from where you end up. | The coin gets one veto each. Use it wisely. |
| u006 | Far Shore | Sleep somewhere new 🏕️ | Camp in a different room with the full kit: torch, snacks, no screens after ten. | One night somewhere neither of you has slept. A friend's sofa in another town counts. | Both sleep somewhere new on the same night and report at breakfast. | Bring one object from home that makes no sense there. |

### 6.3 Custom cards

Written by the couple. Defaults in 3.10. No moderation; the content rules above are shown as one helper line
on the form: "Anything goes. It's your pile."

### 6.4 Art (drawn in code)

- **`DateCardFace`**: rounded card, a tinted top band per category using semantic `*-soft` tokens only
  (`cozy` accent-soft, `food` warn-soft, `make` play-soft, `play` adventure-soft, `outdoors` good-soft,
  `culture` cove-soft, `explore` primary-soft, `move` good-soft, `talk` together-soft, `care` cove-soft,
  `ours` surface-2 with a dashed `line` border). The category label is always printed, so tint is never the
  only signal. Never use the `shell` or `pearl` tokens here (reserved for the currencies).
- **Jar**: one SVG glass jar with a cloth lid tied in kelp twine, 12 folded paper slips inside in the partner
  colours and cream. No shells in or on it.
- **Stamp** (`Stamp.tsx`, 96 × 96 SVG): a double ring with a broken, hand-inked edge (4–6 "missed ink" gaps
  placed by `rng(planId)`), the card's emoji at 36 px in the centre, the category label on a curved path above
  and the day (`12 · 06 · 26`) below, rotated `rng(planId).int(-8, 8)` degrees. A first adds a small eight-point
  burst at the top right with the word "FIRST". v1 uses the emoji as the centre art; hand-drawn glyphs per
  category are "later".
- **Paw prints**: two small paws under a stamp, filled in the stamper's colour, outlined when missing.
- **Passport empty page** and the **Uncharted chart** (phase 2): simple line drawings in `ink-3`.

### 6.5 Micro-copy (`copy.ts`)

| Slot | Quantity | Examples |
|---|---|---|
| Match banner | 5, seeded by card id | "You both said yes: {title}" · "Great minds. {title} is in the pile." · "A match washed up: {title}" |
| Handful end | 4 | "That's a handful." · "Twelve down. Nicely flicked." |
| Sealed order, mine only | 4 | "Saved for when {name} surfaces." · "Your order's in the clam." |
| Result lines | 1 each | "You both put this first." · "The best overlap of your two lists." · "A dead heat, so the tide chose." · "{name} went ahead with this one." · "It was the only slip in the jar." |
| No overlap | 3 | "Your lists didn't cross tonight. No harm done." · "Two fine lists, zero overlap. Shake again?" |
| Stamp line placeholders | 8 | "The bit you'll remember…" · "Best moment?" · "What surprised you?" · "One word would do." |
| Did it happen | 3 | "Did '{title}' happen?" · "How did '{title}' go?" |
| Let it go confirmation toast | 2 | "Back in the pile for another day." |
| Second paw print | 3 | "{name} stamped '{title}'. Add your paw print?" |
| Float | 2 | "Floated. They'll see these first." |

Never: "waiting on", "you haven't", counts of unswiped cards, or anything that names who tucked, shelved or
passed on something. The word "shells" appears only as the currency.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

**Rewards and feed** go only through `moment()` from `us-common-kit`; this module never imports `rewards`,
`activity` or `stats`.

| When | Call | Result (from the kit's moments table) |
|---|---|---|
| I acknowledge a new match | `moment('date.matched', { key: cardId, about: ideaRef })`, each phone | 1 Shell and 1 XP to each partner, once per card |
| A stamp has both paw prints | `moment('date.done', { key: planId, about: doneRef })`, each phone (4.11) | 5 Shells each; 2 Pearls and 15 Bond XP once; feed "went on a date: {title}"; `datesDone` +1 |
| …and it is off the feed | same, with `text: 'one just for us'` and no `about` | Same rewards; the feed line reads "went on a date: one just for us" with no link |
| …and it was a first | also `moment('first.logged', { key: planId })`, each phone | 3 Shells each; 5 Bond XP once; feed "tried something new"; `firsts` +1 |
| …and its day is more than 30 days back | both calls with `quiet: true` | Counters only |
| Stamp with one paw print, jar draws, plans, own ideas, scouting | nothing | Deliberately unrewarded: the together moment is the reward |

**Notifications** (`notify.partner`, skipped when there is no partner; all have `feature: 'us-dates'`):

| Event | Class | Title / body | Key | Cleared when |
|---|---|---|---|---|
| My yes completed one or more matches | gift | "You both said yes" / card title · or "{n} ideas landed in your Yes pile" | `us-dates:match:<id>` | — |
| I floated a shortlist | gift | "{me} scouted {n} date ideas for you" | `us-dates:scout:<id>` | — |
| I added an own idea | gift | "{me} put something in the Yes pile" (title not shown) | `us-dates:own:<id>` | — |
| I shook the jar | turn | "{me} shook the Date Jar" / "Three ideas to put in order" | `us-dates:draw:<session>` | partner seals, solo pick, shelved, expired |
| My order completed the result | info | "The jar picked: {title}" | `us-dates:result:<drawId>` | — |
| I went with my top pick | info | "{me} went with '{title}' for tonight" | `us-dates:result:<drawId>` | — |
| I pencilled a date in (no Calendar handoff) | info | "{me} pencilled in a date" / "{title} · {day}" | `us-dates:plan:<planId>` | unpencilled, stamped |
| I stamped a date first | gift | "{me} stamped a date in your passport" / "{title}. Add your paw print?" | `us-dates:done:<planId>` | partner stamps, stamp removed |

`us-dates.tellMatches` controls only my own phone: on = the match banner and the "You both said yes" sheet; off =
matches simply appear in the pile (still acknowledged, still rewarded). It never changes what is sent: the match
notification to the partner always goes out, at most one per swiping session. Nothing is ever sent about a no, a later, a tucked
card, an abandoned order or an unanswered jar.

**Stats.** Raft-wide and cumulative, through moment numbers: `datesDone`, `firsts`. Derived locally for the
Passport header: stamp count, kinds stamped. No per-person numbers anywhere; no streaks.

---

## 8. Juice and delight

All sound and haptics through `@/core/fx`; motion through `motion`; everything honours `useReducedMotion()`.

| Moment | Animation | Sound | Haptics |
|---|---|---|---|
| Swipe | Seal Kit `SwipeStack` defaults | kit | kit |
| Twist chip | Lower half of the card flips on its X axis (260 ms) | `flip` | `tap` |
| Match while swiping | `celebrate('hearts')` at 60% intensity; banner slides down 240 ms | `match` | `success` |
| Matches found on open | The sheet rises; cards deal in one by one (80 ms stagger); `celebrate('hearts')` | `match` | `success` |
| Shake the jar | Jar wobbles ±10° three times (600 ms), slips rattle; three slips arc out and unfold into the three cards (120 ms stagger). The shaker's otter does the shaking | `whoosh`, then `pop` ×3 | `medium`, then three `tap`s |
| Number a card | Badge stamps in with a 1.3 → 1 squash | `tick` | `tap` |
| Seal my order | My three stack into a clam that closes (Seal Kit `Clam`, `sealed`) | `place` | `light` |
| Partner's order arrives while I watch | Their clam drops in and closes | `pop` at 0.5 | `tap` |
| Result ceremony (once per person) | Both clams open; the two losing cards drift down and fade; both otters lean in and lift the winner overhead; card scales 0.8 → 1.05 → 1; `celebrate('stars')` | `success`, then `sfx.tone(659.25, 0.2)` | `success` |
| Tide tie-break | Before the lift, a small wave washes across the two tied cards and leaves one | `splash` | `light` |
| No overlap | Both otters shrug (shoulders up 4 px, 300 ms), no burst | `slide` | — |
| Stamp it | The stamp descends from 1.4× with a 6° settle; an ink ring ripples out; the paw print presses in | `place` (pitch 0.8) | `heavy` |
| Second paw print lands | Paw presses in; `celebrate('confetti')`; reward `floatText` from the wallet values returned | `coin`, then `pearl` | `success` |
| A first | The burst badge spins in (360°, 400 ms) | `levelup` at 0.6 | `medium` |
| Passport open | Stamps fade in row by row (40 ms stagger, capped at 12) | — | — |

Otter cameos: both `OtterAvatar`s flank the jar (the partner's is drawn dozing when `usePresence().at` is not
inside `us-dates`); my otter peeks over the top of the swipe stack and follows the dragged card with its
eyes (a 3 px pupil offset toward `dx`); on the Passport's empty page an otter holds an inkpad.

Reduced motion: no wobble, arcs, flips or bursts; the three cards and the result crossfade in 200 ms; the
stamp appears with a fade. Sound and haptics follow their own preferences.

---

## 9. Accessibility and settings

- Every flow is complete with buttons alone. Swiping has the kit's three buttons and keyboard arrows.
  Ordering in the jar works by tapping, and also with "Move up" / "Move down" buttons; each card announces
  "Second of three: {title}" or "Not numbered: {title}".
- Live regions (polite): "You both said yes to {title}." · "Three ideas from the jar: {a}, {b}, {c}." · "Your
  order is sealed." · "The jar picked {title}." · "Stamped. {name} can add their paw print."
- Tags are icon + text, never icon or colour alone. Category is always a printed label. Partner ownership
  (paw prints, clams) always carries the name as text.
- Stamps: `role="img"` with label "{title}, {category label}, {day}{, a first}{, stamped by both}".
- Photos: alt text is the author's line, or "{name}'s photo from {title}".
- Touch targets ≥ 44 px; the jar's primary action and the Deck's vote buttons sit in the thumb zone.
- Text to 200%: the three hub doors and the tag row wrap; the Passport grid drops to two columns above 130%.
- 360 px wide with no horizontal page scroll (filter chips scroll inside their own row); both themes;
  semantic tokens only.
- Copy is gender-neutral and never implies cost, mobility or drinking beyond a card's own tags; the "Open to
  all" filter is available in both the Deck and the Yes pile.

Settings (`Sheet` from the hub menu):

| Setting | Scope | Default |
|---|---|---|
| "Show me a little celebration for new matches" (`us-dates.tellMatches`) | mine | on |
| "Name our dates in the feed" (`us-dates.feedTitles`); off = every new stamp defaults to "off the feed" | Raft | on |
| "Start my swipes over" (confirm; clears my votes, keeps matches) | mine | — |
| Link: "We're apart right now" → `ProfileSheet` from the common kit | Raft | — |

Device preferences (sound, haptics, reduced motion) are the platform's.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs us-dates` is clean; every unit suite in 11.3 passes, including `validateDeck` on the
   shipped deck of at least 160 cards (counts, limits, unique ids, jar coverage).
2. **Two-phone blind swipe.** A says yes to X and "not for us" to Y. B says yes to Y, then yes to X. Within
   about a second X (and only X) is in the Yes pile on both phones with a hearts burst; neither phone shows
   any count, list or hint of the other's votes; Y appears nowhere.
3. **Pre-swipe.** With B's phone closed, A swipes two handfuls. B later says yes to three of A's yeses. On A's
   next open a "You both said yes" sheet lists exactly those three, `date.matched` pays each partner once per
   card, and reopening shows no repeat.
4. A handful is 12 cards; "Deal 12 more" deals the next 12; Undo restores exactly the last card; the Deck can
   be completed with buttons only and with reduced motion on nothing flies or flips.
5. With apart mode on, every card in the first handful is apart-friendly (while any remain undecided), and the
   jar's "We're apart" switch starts on.
6. **Scout.** A floats three sealed yeses. B's hub shows "A scouted 3 ideas for you"; B's next handful starts
   with those three, ribboned. B says no to one: A's phone shows nothing about it. A cannot float again today.
7. **Own idea.** A saves "Balcony picnic" from `/new`; it is in both Yes piles at once without any vote; A
   edits the title and B sees the change; removing it takes it out of both piles.
8. **Two-phone jar.** A sets filters and shakes; within about a second B's `/jar` shows the same three cards.
   Each numbers them differently and seals; neither phone ever displays the other's order; both phones show
   the same winner and the same result line. Forcing a tie (A: X, Y, Z · B: Y, X, Z) shows "A dead heat, so the
   tide chose." with the same card on both phones, stable across reloads.
9. **Thin pile.** With one fitting card in the pile, the draw contains it plus two deck cards, with no marker
   of which is which; with settings nothing satisfies, the "Loosened to find three: …" line names the changed
   filters, and `apart` is never loosened.
10. **Jar alone.** A seals an order while B is offline and taps "Go with my top pick": A sees the result at
    once; B, on return, sees "A went ahead with this one." If instead B seals before reading that, both phones
    show the overlap result.
11. Simultaneous shakes from two offline phones resolve, after sync, to one current draw on both phones; the
    other is closed as superseded and its shaker sees the toast.
12. "Shake again" is offered at most twice per session, never shows a card already seen in that session while
    alternatives exist, and is unavailable once the partner has sealed. "Put the jar back" always works.
13. **Schedule.** With `us-calendar` registered, "Put it on the Calendar" writes the plan and opens the
    Calendar's new-event form with title, day, `minutes` (30 / 150 / 360 by length), `kind: 'date'` and
    `from` = the plan ref. With it absent, the sheet shows only "Pencil it in" and the plan appears under
    "Coming up" on both phones.
14. With the date mocked to the day after a pencilled plan, both hubs show "Did '{title}' happen?".
    "Let it go" leaves the card in the Yes pile and shows no further prompt; after 14 days an untouched plan
    disappears without any message.
15. **Two-phone stamp.** A stamps with a line and a photo: the stamp is in both Passports with one paw print,
    a keepsake of kind `date` exists, B gets one gift notification, and no reward has been granted. B taps
    "I was there too" with no line: two paw prints; each partner receives 5 Shells, the Raft 2 Pearls and
    15 Bond XP exactly once, one feed line "went on a date: {title}" exists, and `datesDone` rose by one.
16. With "A first for us" on, the keepsake kind is `first`, `first.logged` pays once, and the Passport's
    Firsts filter shows the stamp; the switch is not offered on a card's second round.
17. With "Keep this one off the feed" on, the feed line reads "went on a date: one just for us" and has no
    link; rewards are unchanged.
18. "Do it again" returns the card to the Yes pile with a new round; stamping that round pays again under a
    new key. Removing a stamp and stamping the same round again pays nothing twice.
19. **Offline.** In airplane mode: swiping, saving an own idea, pencilling in, stamping with a line, shaking
    the jar and sealing an order all succeed locally and appear on the partner's phone after reconnecting.
    The photo button is disabled with its hint; "Change my order" fails with the kit's friendly message.
20. **Not paired yet.** Every screen opens; swiping, own ideas, the solo jar and stamping work; the float
    button shows `PartnerGate`; no notification call is made.
21. Every screen has its empty state; nothing overflows horizontally at 360 px; both themes render with
    semantic tokens only; all listed live-region lines are announced.
22. The module's code contains no import of `rewards`, `activity` or `stats`, reads `.votes` and `.ranks`
    only through Seal Kit hooks, and writes nothing outside its eight collections, its settings and the kit
    calls named in this spec.

---

## 11. Build notes

### 11.1 Size

L: about 2,400 lines of code excluding tests, plus about 1,100 lines of content data for v1. If time runs
short, cut in this order and record each cut in the README: the Passed tab of the My yeses sheet → scouting →
the Yes pile sort menu → "Surprise us" pool → `/new?stamp=1` → the reshake limit UI (keep the rule). Never
cut: blind swipe, the Yes pile, the jar with sealed orders and the solo pick, stamps with both paw prints, the
reward watcher's idempotency, the offline paths, the reduced-motion paths.

### 11.2 Suggested files (`src/features/us-dates/`)

| File | Contents | ≈ lines |
|---|---|---|
| `feature.ts` | Manifest: id `us-dates`, title "Dates", tagline "Swipe, shake the jar, stamp the passport", icon 🎟️, order 60, keywords `['date', 'ideas', 'jar', 'passport', 'firsts']`; `shelf: 'plan'`, `models: ['shared-state', 'async-turns']`, `minutes: [2, 10]`, `soloPlay: 'prepare'`, `offlineSolo: true`, tags `['date-night']`, `quickActions` "Shake the jar" (`/f/us-dates/jar`), description "Swipe date ideas in secret, keep the ones you both want, let the jar settle a tie and stamp the good ones in your passport." | 20 |
| `App.tsx` | Routes, content loader, shared blind-match context, the three watchers | 170 |
| `types.ts`, `refs.ts` | Types from 4.1 and 5; `ideaRef`, `planRef`, `doneRef`, `drawRef` | 110 |
| `logic/deal.ts` | `dealOrder`, `handful`, deck filter | 90 |
| `logic/pile.ts` | `inPile`, `pileEntries`, `roundsDone`, `nextRound`, `planIdFor`, `ideaState` | 130 |
| `logic/jar.ts` | `fits`, relaxation ladder, `drawThree`, `drawPhase`, `currentDraw`, `pairIdOf` | 200 |
| `logic/done.ts` | `doneState`, `isFirst`, `isOffFeed`, `backdated`, passport grouping, `hubCards` | 130 |
| `logic/validate.ts` | `validateDeck` (and `validateFirsts` in phase 2) | 80 |
| `store.ts` | Hooks over the collections; actions `schedule`, `unpencil`, `stamp`, `editSide`, `removeStamp`, `tuck`, `again`, `shake`, `soloPick`, `shelve`, `floatScout`, `saveCustom` | 300 |
| `watchers.ts` | Match watcher, reward watcher, draw janitor | 140 |
| `screens/Hub.tsx`, `Deck.tsx`, `MyYeses.tsx`, `Pile.tsx`, `Idea.tsx`, `Jar.tsx`, `Passport.tsx`, `StampDetail.tsx`, `NewIdea.tsx` | Section 3 | 1,050 |
| `components/DateCardFace.tsx`, `Stamp.tsx`, `JarArt.tsx`, `StampSheet.tsx`, `ScheduleSheet.tsx`, `FilterChips.tsx` | Shared pieces and art | 420 |
| `copy.ts` | Section 6.5 | 80 |
| `content/dates.ts` | 160 to 240 `DateCard`s (lazy) | data |
| `content/firsts.ts`, `screens/Uncharted.tsx` | Phase 2 | data + 160 |
| `*.test.ts`, `e2e.play.mjs`, `README.md` | Tests, two-phone script, notes | — |

### 11.3 Pure-logic units that need unit tests

- **`dealOrder`**: deterministic per (space, member); different for the two members; no neighbouring pair
  shares a category while two or more buckets remain; apart-first partition is stable; retired cards excluded.
- **`handful`**: 12 cap; scouted cards first and immune to chips; chip AND-logic; "At home" + "Out" together.
- **`inPile` / `ideaState`**: match, custom, jar top-up; tucked; done round removes; "again" returns; removed
  stamp does not count; lapsed plan after 14 days; `did-it-happen` boundaries (yesterday, 14 and 15 days).
- **`planIdFor` / `nextRound`**: `d014_1` → after stamp `d014_2`; a removed round is reused; two phones with
  the same snapshot produce the same id.
- **`fits`**: each filter on both sides of its boundary; apart true / false against apart-only and
  same-room-only cards.
- **`drawThree`**: same seed → same three; pile-first; top-up count; "Surprise us" pools both; each rung of the
  relaxation ladder in order; `apart` never relaxed; `prev` excluded then re-admitted; shaker's noes and done
  cards never topped up; 2-, 1- and 0-card outcomes; output order independent of source.
- **`drawPhase`**: every rule in order, including overlap beating a solo pick, tie → seeded `tide` identical for
  swapped inputs, `no-overlap` with disjoint partial orders, `only-one`, expiry at 24 h, closed reasons.
- **`currentDraw`**: twin draws → smallest id; picked result shown for 24 h; replaced draw hidden.
- **`doneState`, `isFirst`, `isOffFeed`, `backdated`** (30 / 31 days); first only on round 1.
- **`hubCards`**: priority order and the two-card cap.
- **`validateDeck`** against the shipped content, and against small broken fixtures (duplicate id, over-long
  line, a coverage hole).

Component tests (happy-dom): jar ordering by taps and by Move buttons produces the same `order`; the stamp
sheet's "I was there too" is enabled with an empty line; the Idea screen renders the right block per state.

`e2e.play.mjs` covers checklist items 2, 7, 8, 13 (pencil-in path) and 15, with screenshots of the Deck, a
jar result and the Passport on both phones.

### 11.4 Kit behaviour relied on, and fallbacks

| Needed | From | If missing |
|---|---|---|
| `useBlindMatch` with `queue`, `matches`, `matchedAt`, `newMatches`, `ackMatches`, `unvote`, `resetMine`, `myVotes`; `SwipeStack` with `onUndo`, `labels`, `describe` | `us-seal-kit` | Without `queue`: derive it as `optionIds` minus voted ids, laters last. Without `newMatches` / `ackMatches`: keep acknowledged ids in `useMySetting('us-dates.ackd')` |
| `useSealedPair` with `lapseHours: null`, `unsend`, readable `theirs.body` once both are sealed and synced; `Clam`; `overlapRank`, `overlapWinners`; `sealErrorMessage`; `markDone` | `us-seal-kit` | `overlapRank` missing: implement the rule from Seal Kit 4.4 locally in `logic/jar.ts` with the same tests. `markDone` missing: skip step 3 of `stamp()` |
| `useUs`, `moment` with `key`, `about`, `text`, `quiet`; kinds `date.matched`, `date.done`, `first.logged`; `keep`, `isKept`, `setMySide`, `unkeep`; `handoff`, `canHandoff`; `ThreadButton`, `ReactionRow`, `RefChip`, `WaveButton`, `TwoSkies`, `SyncWave`, `ProfileSheet` | `us-common-kit` | A missing moment kind is a dev warning and no reward: file `docs/requests/us-dates--moments.md` and continue. `WaveButton` missing: omit it |
| `new-event` handoff accepts `kind: 'date'` and a `from` ref | `us-calendar` | The draft type already allows both; if the Calendar ignores `kind`, nothing breaks |

Platform assumptions to confirm in `docs/api/sdk.md`: `newId()` output fits the Seal Kit's 40-character
pair-id rule (else `pairIdOf` hashes it); `db.merge` creates a missing document and merges nested maps per key
(stated in PLATFORM section 7); `blobs.upload` rejects when offline.

### 11.5 Risks

- **Content is the biggest job.** Write 16 cards in each of the ten categories first, run `validateDeck` after each
  category, and fill coverage holes last. Add the remaining eight per category only when the module is green. Note
  the shipped number in the README; never pad with near-duplicates.
- **Inference leaks.** The promise is "a no is never shown". Keep every count, order and ribbon out of the UI
  as specified: no "cards left" for the partner, no scout tally, no top-up marker, no order display, no name
  on tuck or shelve. Review each screen against that list before finishing.
- **Reward timing.** Paying only when both paw prints exist is deliberate (Pearls are for together moments).
  The reward watcher must be idempotent across both phones and all devices: rely on the moment key, the
  14-day window and the `credited` setting together.
- **Derived jar results** depend on the Seal Kit's sync rule; an offline phone shows the "back in range" line
  rather than a stale result. Do not cache results in the draw document.
- **Calendar drift.** A day changed in the Calendar is not reflected here in v1 (4.6).
- **Clock.** Use `now()` and `day.today()` only; pass both into logic.

### 11.6 v1 versus later

**v1 (must-have):** a deck of at least 160 cards with all tags; blind swipe in handfuls with filters and undo; matches
with celebration, notification and `date.matched`; the Yes pile with tuck away and "do it again"; "We made
this up"; the Date Jar with filters, pile-first draw and deck top-up, relaxation ladder, sealed orders,
overlap / tide / solo / no-overlap results, reshake and shelve; pencil-in with the Calendar handoff when
available; "did it happen?"; stamps with one line and one photo each, two paw prints, firsts switch, off-feed
switch; Passport with category filter and collection strip; keepsakes; apart-mode behaviour; scouting; hub Now
cards; all tests in 11.3.

**Phase 2 (same module, additive):** the Uncharted deck of 96 firsts with tiers, variants, the jar's
"Something new" switch and the `/uncharted` chart (4.13, 6.2).

**Later:**

- Hand-drawn passport art per category; seasonal stamp inks; a printable passport page.
- Seasonal and weather tags with a "right now" filter (`season?: 'warm' | 'cold' | 'rain'` on cards).
- A conversation-starter link from a pencilled date into Lantern Decks ("Bring a question"), once
  `us-decks` exposes a handoff.
- "Decide for us" handoff of three pile cards into Fair Pick; "Share to Chat" for a card.
- "Plan it as a surprise": hand the idea to the Calendar without writing a shared plan here.
- A write-back contract so a Calendar event's day and "did it happen?" answer update the plan.
- A solo moment kind (for example `date.stamped`) if the economy owner wants a small reward for the first
  paw print; a home-screen widget ("Tonight: {title}" or "{n} in your Yes pile").
- Shake-to-shake with the device motion sensor (needs a permission prompt on some phones); a synced shake
  animation over a realtime channel when both partners are on the jar screen.
- Fresh card packs in app updates (new ids only), and "more like this" dealing that favours categories the
  couple matches on most.
- Budget- and time-aware suggestions from the Calendar's both-free finder.

---

## Changes

Critic pass. Check these if you have already coded them:

- `ideaState` has a `done` state with its own block; `stamped-this-round` is gone (3.5, 4.5).
- `RANK` is replaced by `COST_RANK` and `ENERGY_RANK` (4.1, 4.8).
- The reward watcher waits for the `credited` setting and repairs a keepsake after two simultaneous first stamps (4.10, 4.11).
- Photo replacement order and upload refusals (4.9); the janitor clears an expired draw's notification (4.11).
- v1 needs 160 cards; `validateDeck(cards, perCategory)` scales its counts (6.1, 11.5).
- `tellMatches` affects only my own phone (7). Pile-row thread button sits beside the row (3.4). Manifest fields added (11.2).
