# `pet-voyages` — Voyages

Kind: feature · Size: L · Priority: 1 · Depends on: `pet-otter-kit`, `pet-cove-kit`, `pet-goods-kit`,
`pet-world-kit` · Route: `/f/pet-voyages` · Map tile: Lookout Stack (from `COVE_PLACES`).

Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/pet/_overview.md` (sections 3.3, 4 and 5).
Where a platform or kit call name here differs from `docs/api/*.md` or a kit's own `README.md`, those win; the
rules, numbers and document shapes here still hold. All numbers are starting values kept in one config file.
Research basis (structure only, no borrowed text): `docs/research/pet--two-player-care.md` idea 13,
`pet--selfcare-pet-leader.md` ideas 1 to 3 and 19, `pet--otter-lore.md` section 5.2 and idea 5.

---

## 1. Summary and fantasy

Warmth is what your otter got from you being kind to yourself; a Voyage is what your otter does with it. You
pick a place from Lookout Stack, tuck one secret thing in the satchel, and your otter paddles off for real
hours. It comes home with a short story, something it found, its own opinion about that thing, and one small
question. For two, the boat always has room: a partner can pay Warmth to paddle too (a joint voyage brings home
a Pearl) or just curl up asleep in the bow for free, and when both answer the question the two replies open at
the same moment, so every trip ends with a tiny "oh, you thought *that*?" Nobody ever waits for anybody to
leave, and a solo trip is a whole trip.

---

## 2. Modes and two-player model

Model: **co-op, asynchronous, shared state in synced documents.** No turns, no live session, no channel traffic.

### 2.1 Seats

A voyage has a **crew** of one or two members. Each crew member holds one seat.

| Seat | How you get it | Warmth | Satchel | Gets story, question, postcard, keepsake | Counts for the Pearl |
|---|---|---|---|---|---|
| **Paddling** (launcher) | Launch a voyage | length cost | one item or none | yes | yes |
| **Paddling** (hopped aboard) | "Hop aboard" on the partner's voyage, any time before it returns | the same length cost, whatever time is left | one item or none | yes | yes |
| **Riding along** | "Ride along" on the partner's voyage, any time before it returns | free | none (asleep in the bow) | yes | no |

- A **joint voyage** is one where both seats are Paddling and paid. Only a joint voyage returns a Pearl.
- Each otter can be on one voyage at a time. Two separate solo voyages (one otter each, different places) may
  run at once.
- Nobody is ever put in a boat without tapping. A partner who does nothing stays at the Float and can still
  read the story in the voyage log afterwards.
- Stage gating applies to the **launcher only**. Hopping aboard or riding along is open to every stage, so a
  Fluff can go anywhere a bigger otter takes it.

### 2.2 What each partner sees

Sam launches a Drift to the Tall Green at 11:40. Alex is the partner.

| Moment | Sam's phone | Alex's phone |
|---|---|---|
| Launch | Send-off scene, then the away screen: boat on the route strip, "Back around 4:40 pm". The Float shows an empty ring with Sam's flag (via `setWhereabouts`). | Within about a second if online: the Lookout shows a card "Pip is out at the Tall Green · back around 4:40 pm" with **Hop aboard · 20 Warmth** and **Ride along**. One inbox item "Pip set off for the Tall Green" (if Sam's "tell my partner" setting is on). |
| Alex offline all afternoon | Nothing different. No "waiting", no partner status. | On next open before 4:40 the card and both buttons are there. After 4:40 the buttons are gone and the card reads "Back from the Tall Green". |
| Alex hops aboard at 2:10 | Crew chip gains Alex's otter with a paddle. A toast: "Moss caught up. Two paddles now." | Satchel step, then the same away screen. Alex's ring at the Float is empty too. Return time is unchanged. |
| While away | Side-find dots fill as either crew member logs care anywhere in the Cove (combined count, never split by person). | Same. |
| 4:40 pm | Whichever phone is open first notices the return and files the inbox item "Back from the Tall Green with something for you" for the crew. | Same. |
| Sam unpacks first | Story, discovery card, loot, then the question. Sam picks a reply, writes one line, seals it. Then: "Sealed. It opens with Moss's." | Inbox: "Sam sealed a reply from the Tall Green". The Lookout shows an Unpack card. Sam's reply is visibly sealed, content hidden. |
| Alex unpacks and replies | Both replies flip open on Sam's phone within about a second, with the match or contrast scene and the finished postcard. | Same scene at the moment of sealing. |
| Alex never replies | 24 hours after Sam sealed, the next time Sam opens Voyages: "Moss had a go at Alex's line" with an in-character answer; the postcard is written. | Whenever Alex turns up: Sam's reply still sealed, "Moss kept your seat warm and answered for you. Add your own?" Answering opens both real replies for both. |

### 2.3 Never blocked

- **Partner away or offline:** launch, timer, story, discovery, loot, the question and the voyage log all work
  alone. Only the opening of a two-person reply waits, for at most 24 hours.
- **Not paired yet** (`usePartner() === null`): everything works solo. No hop-aboard UI, no notices.
- **My phone offline:** the Lookout, the away screen with its countdown and the voyage log render from cache.
  Launch, hop aboard, ride along, first unpack (settle) and sealing a reply need the server; their buttons stay
  visible but disabled with the inline line "Needs a connection. The boat will keep." (`useConnection().online`).
- **Privacy:** the only facts about a partner this module shows are world facts: an otter is away, an otter is
  back, a reply is sealed. It never shows that a partner has not opened, not unpacked or not replied, and never
  attributes side finds to a person.

---

## 3. Screens and flows

All screens use `Screen` from `@/core/ui` with `tone="cove"`, call `useCovePresence()`, and are restorable from
the URL. Routes are relative to `/f/pet-voyages`.

| Route | Screen |
|---|---|
| `/` (optional `?dest=<destinationId>` scrolls to and highlights a card) | Lookout Stack |
| `/plan/:destinationId` (optional `?join=<voyageId>`) | Plan: length, satchel, launch or hop aboard |
| `/v/:voyageId` | Voyage: away view, unpack flow, or finished page, chosen by phase |
| `/log` | Voyage log |

### 3.1 Lookout Stack (`/`)

Purpose: see what the otters are up to, choose where to go.

Header: title "Lookout Stack", subtitle "Where to, then?". Actions: `IconButton` "Voyage log" (book icon) →
`/log`; `IconButton` "Voyage settings" → settings `Sheet` (section 9).

Body, top to bottom. Blocks 1 to 4 appear only when they apply; several may show at once.

1. **Unpack cards.** One per voyage where I hold a seat, the voyage has returned, and I have not unpacked it.
   `DestinationArt` thumbnail, "Back from {place} with something for you", primary `Button` "Unpack" → `/v/:id`.
2. **Question cards.** One per voyage I unpacked but have not replied to: "{place} left you a question",
   secondary button "Answer" → `/v/:id`. If the partner's reply is sealed there: one extra line "A sealed reply
   is waiting next to yours."
3. **My voyage card** while my otter is away: thumbnail, "{otter} is out at {place}", `Countdown` to
   `returnsAt` plus "Back around {clock}", the route strip (section 8), crew chips. Tap → `/v/:id`.
4. **Partner's voyage card** when the partner's otter is away and I hold no seat on that voyage: "{their otter}
   is out at {place} · back around {clock}". If my berth is free and the voyage has not returned: buttons
   **Hop aboard · {cost} Warmth** (→ `/plan/:destinationId?join=:id`) and **Ride along** (confirm sheet:
   "Curl up in the bow? Free. {otter} sleeps the whole way and still wakes up for the story." → `rideAlong`).
   Hop aboard is disabled with the hint "{n} more Warmth and there's a paddle for you" when I cannot afford it.
5. **Warmth line.** `Chip` "Warmth {now}" and what it buys right now: "Enough for a Long Voyage" / "Enough for
   a Drift" / "Enough for a Paddle" / "{n} more Warmth and the boat floats" with a ghost link "Today's care" →
   `nav.open('pet-cove')`.
6. **Destinations** (only while my berth is free). One `Card` per entry of `availableDestinations(...)`, in
   kit order: `DestinationArt` banner (full width, 120 px high, `timeOfDay` from the world clock), name in
   `font-display`, habitat, blurb (two lines max), a "found here" count ("3 finds so far", omitted at zero),
   length chips for the lengths I may choose here with their durations, and badges:
   - tide special (`unlock.tide === 'low-low'`): wave icon + "Lowest tide only · until {clock}" from
     `tideState(now).nextLowLow`/window end;
   - season special (`unlock.season`): leaf icon + "{season name} only".
   Tap → `/plan/:destinationId`.
   While my otter is away this block is replaced by one line: "One trip at a time. The map keeps until {otter}
   is home."
7. **Further out.** Compact rows for `DESTINATIONS` whose `destinationStatus(d, ctx).open` is false (same `ctx`
   as 4.2): `DestinationArt variant="thumb" dimmed`, then for a place not yet `known` its `rumour`, else its
   name; and one hint line, `blockerText(status.blockers[0], at)` from the world kit. Not tappable. Never shows
   a percentage.

States: loading shows the cached state at once (no spinner; `Skeleton` cards only on a first-ever cold load).
Empty (no available destination, should not happen because Cove's Edge has no requirement): `EmptyState`
"The tide's between places. Give it a moment." Error from a failed action: `toast` with the reason and what to
do next (section 4.3).

### 3.2 Plan (`/plan/:destinationId`)

Purpose: commit one voyage. Title: destination name. Back → Lookout.

Elements: `DestinationArt` (full width, 200 px); blurb; "You might meet" row of up to three `NeighbourArt`
(48 px) from `destination.neighbours`; then:

1. **Length** — `SegmentedControl` over the destination's lengths in order Paddle / Drift / Long Voyage. Each
   option shows name, duration ("about 90 min", "about 5 h", "about 10 h") and Warmth cost. Lengths my stage
   does not allow are shown disabled with a caption under the control: "Drift opens when {otter} is a Paddler"
   / "Long Voyages open when {otter} is a Forager". Default: the longest length that is both allowed and
   affordable, else Paddle. Under it: "Back around {clock}" computed live from `now()`.
2. **Satchel** — heading "Tuck one thing in", caption "Only you can see this until the story's told." A 3-column
   grid of the 12 `SATCHEL_ITEMS` (emoji or small drawn icon, name; long-press or info tap shows the blurb in a
   popover) plus a thirteenth tile "Just paws" (nothing packed), selected by default. Single select.
3. Footer: primary `Button` block "Send {otter} off · {cost} Warmth". Disabled states, with caption: not enough
   Warmth ("{n} more Warmth and the boat floats"), offline, my otter already away.

If the partner already has a voyage out at this destination that I am not on and that has not returned, a
banner sits above Length: "{their otter} is already out here. Hop aboard instead?" with a button to the join
variant. Launching my own stays possible.

**Join variant** (`?join=<voyageId>`): Length is replaced by a read-only row "{Length name} · back around
{clock}". Footer: primary "Hop aboard · {cost} Warmth", secondary "Ride along (free)" which skips the satchel.
If the voyage has returned or I am already aboard, `nav.go('/v/:id', { replace: true })`.

After a successful launch or hop: full-screen send-off scene for about 2 s (section 8), then
`nav.go('/v/:id', { replace: true })`.

### 3.3 Voyage (`/v/:voyageId`)

One route, three faces. Loading: resolve the collection from the id (section 5.1) and `db.load` it; unknown id
→ `EmptyState` "That trip isn't in the log." with a button to the Lookout.

**A. Away** (now < `returnsAt`). `DestinationArt` hero (240 px) with the route strip across its lower third;
"{otter} is out at {place}" (joint: "{a} and {b} are out at {place}"; rider: "{b} is asleep in the bow");
`Countdown` and "Back around {clock}"; a rotating away line (section 6.3) chosen by progress third and seed;
crew chips (`OtterAvatar` 40 with a paddle or a "zz" badge); "In my satchel: {item}" (mine only); side-find
dots "Picked up along the way ●●○" with the caption "Care in the Cove while they're out adds small finds. It
never changes the clock."; for a non-crew viewer the Hop aboard and Ride along buttons from 3.1. When the clock
reaches `returnsAt` the screen cross-fades to face B without a reload.

**B. Unpack** (returned, I hold a seat, I have not finished the flow). A pager of five cards with a dot
indicator; forward by button, back by swipe or the header back arrow. Entering face B runs `arrive()` (section
4.5), which settles the voyage if nobody has yet. While settling: the homecoming card with a small `Spinner` in
the button. Offline before settle: homecoming card with "The boat's at the cove mouth. The story comes ashore
when you're back in range."

1. **Homecoming.** Hero art, the boat sliding in, `playOtterCall('chirp')`, a homecoming line (6.3), button
   "Unpack".
2. **Story.** `story.beats` one paragraph at a time ("Next" reveals the following beat; all beats at once when
   the story-pace setting is "all" or reduced motion is on). `NeighbourArt` (72 px, `pose="wave"`) beside the
   beat whose `story.beatKinds` entry is `'neighbour'` when `story.neighbourId` is set. Under the last beat, the satchel reveal:
   "In the satchel: {a} packed {item}. {b} packed {item}." (riders: "{b} packed a nap.").
3. **Discovery.** `DiscoveryCard`: kind icon, title, `RarityDot`, text, "First time anyone's seen this" badge
   when `loot.discoveryIsNew`, else "An old favourite". Then one opinion line per crew otter (section 4.6). If
   a fact unlocked (`granted.facts[0] ?? loot.factId`): a "Field note" inset with the `factCard` title, body and
   its `HEDGE_LABELS` label.
4. **What came home.** Keepsake `ItemCard` (or the line "Pockets were full: {n} Shells instead"), side finds
   as small `ItemArt` tiles or Shell chips, `Currency` rows for Shells, the Pearl on a joint voyage ("Two
   paddles. One Pearl.") or its Shell stand-in, Bond XP. Amounts shown are the amounts actually granted.
5. **Question.** `discovery.question`; three reply cards as a radio group; then my fill-in line from my entry in
   `story.blanks`: a `TextField` (label = `prompt`, max 60 characters, single line, optional) with a live preview
   under it, `fillBlank(stem, answer)`.
   Primary button: crew of one "Send it" / crew of two "Seal it". No editing afterwards; the button label and
   the caption "Sealed replies can't be reopened." say so. A link "Later" leaves the flow at this card; the
   voyage then shows as a Question card on the Lookout.

Reaching card 5 marks the voyage as unpacked by me (section 5.4). Sealing moves to face C.

**C. Finished page** (after I replied, and for any viewer of a settled voyage who is not in the flow; this is
also the log detail). Sections in order: hero with place, date and crew; the story (all beats); discovery card
with opinions; what came home; **Replies**; **Postcard**.

Replies block states:

| State | Shown |
|---|---|
| Crew of one, replied | The reply and line. |
| Crew of two, I replied, theirs not in | My reply. "Sealed. It opens with {their otter}'s." No timer, no partner status. |
| Crew of two, theirs sealed, I have not replied | A closed clamshell with their otter's avatar: "{name} sealed a reply." Button "Answer to open both". |
| Opened, both real | Both replies side by side, the match or contrast scene (section 4.7), both lines. |
| Opened with a stand-in, seen by the one who replied | My reply; "{their otter} had a go at {name}'s line:" + the stand-in reply and line, drawn in a pencil style. |
| Opened with a stand-in, seen by the one stood in for | Their reply still sealed, no pair scene (it would give the sealed pick away). "{my otter} kept your seat warm and answered for you: …" Button "Add your own". |
| Viewer holds no seat | Replies appear once opened; before that "Sealed in the satchel." |
| Nobody has replied | Crew: the question with "Answer". Non-crew: nothing. |

Postcard block: `PostcardPreview` once `reveal` exists: `DestinationArt variant="postcard"` at 280 px wide with
the crew's lines lettered beneath, always drawn from this voyage's own story and replies, never from the
inventory item (a place has at most three card items, and Cove's Edge has none; section 4.8). A line still sealed
to the viewer reads "(still sealed)". Before that, for crew, one line "The postcard gets written when the
question's answered."

Non-crew viewer before settle: hero and "Back from {place}. The story's still in the satchel."

### 3.4 Voyage log (`/log`)

Purpose: every trip the Raft has taken. Loads the current and previous month collections; a ghost button
"Earlier trips" at the bottom loads one more month per tap and disappears when two consecutive months are
empty and older than the Raft's `createdAt`.

Row (`ListRow`, 72 px): palette swatch with the destination's accent; place name; local date and length name;
crew `OtterAvatar`s (24); discovery title; keepsake `ItemArt` (24) if any; a small pearl dot for joint voyages.
Voyages still away are pinned on top with a countdown. Tap → `/v/:id`. Header count: "{n} voyages" from stats.
Empty: `EmptyState` icon ⛵, "No voyages yet", "The first story is ten Warmth away.", action "Pick a place" →
`/`.

### 3.5 Widget (`Widget.tsx`)

A light home card. It reads only the dock document, the current month's voyages and my unpacked marks. First
matching line wins: (1) "Back from {place} with something for you" + "Unpack"; (2) "{place} left you a
question"; (3) "{otter} is out at {place} · back around {clock}"; (4) partner away with my berth free:
"Room in {their otter}'s boat until {clock}"; (5) Warmth ≥ 10 and berth free: "Warm enough for a {length}";
otherwise render nothing. The widget also runs `noticeReturns()` and `syncSideCare()` (sections 4.4, 4.5).

---

## 4. Rules and mechanics

### 4.1 Numbers (`logic/config.ts`)

```ts
export const VOYAGE = {
  lengths: {
    paddle: { name: 'Paddle',      cost: 10, minutes: 90,  shells: 10, xp: 5  },
    drift:  { name: 'Drift',       cost: 20, minutes: 300, shells: 20, xp: 10 },
    long:   { name: 'Long Voyage', cost: 30, minutes: 600, shells: 35, xp: 15 },
  },
  lengthsByStage: {
    fluff: ['paddle'], paddler: ['paddle', 'drift'], pocketer: ['paddle', 'drift'],
    forager: ['paddle', 'drift', 'long'], raftmate: ['paddle', 'drift', 'long'], keystone: ['paddle', 'drift', 'long'],
  },
  fluffDestinationId: 'cove-edge',   // if absent from DESTINATIONS: the first entry of availableDestinations
  mergeWindowMs: 90_000,
  replyWindowMs: 24 * 60 * 60_000,
  sideFindMax: 3, sideFindShells: 3,
  noKeepsakeShells: 5, pearlAltShells: 5,
  jointXp: 5, pairXp: 2,
  lineMax: 60,
  takeoverMs: 10 * 60_000,
  fastDivisor: 600,                   // dev builds only, section 4.9
} as const;
```

### 4.2 What I may choose

- Destinations: `availableDestinations({ stages: [myStage], coupleTides: useTides().together, at: new
  Date(now()), hemisphere, seasonsOn })`, the last two from `useCoveSettings()`. Pass the same context to
  `destinationStatus`. If `myStage === 'fluff'` the list is further cut to `fluffDestinationId`.
- Lengths at a destination: `destination.lengths ∩ lengthsByStage[myStage]`, in order paddle, drift, long.
- A length is affordable when `useWarmth().now >= cost`.
- My berth is free when the dock has no berth for me or `now() >= berth.returnsAt`.
- A tide or season special launched inside its window stays valid after the window closes.

### 4.3 Launch, merge, hop aboard, ride along

All four go through one action, `board(choice)`, which needs the server. `choice` is
`{ kind: 'launch', destinationId, length, packed? } | { kind: 'hop', voyageId, packed? } | { kind: 'ride', voyageId }`.

**Plan** (pure, `planBoarding(dock, voyage, me, partner, choice, now)`):

| Situation | Result |
|---|---|
| My berth is occupied | `blocked: 'away'` |
| `hop` or `ride`, target voyage missing, already settled, `now >= returnsAt`, or I am on it | `blocked: 'gone'` |
| `launch`, and the partner's berth is occupied with the **same destination and same length**, `now - berth.departedAt <= mergeWindowMs`, and I hold no seat there | `merge` into that voyage as Paddling (`how: 'merge'`) |
| `launch` otherwise | `new` voyage: `id = <UTC YYYY-MM of now>.<newId()>`, `departedAt = now`, `returnsAt = now + minutes × 60 000` |
| `hop` | join as Paddling (`how: 'hop'`), cost = that voyage's length cost |
| `ride` | join as Riding (`how: 'ride'`), cost 0 |

**Execute**, in this order:

1. Read the dock document and (for joins) the voyage document from cache; run the plan. `blocked` → toast and
   stop: `away` "{otter} is already out. One trip at a time."; `gone` "They just got back. Catch the next
   tide."
2. One `db.batch`, all or nothing:
   - `set pet-voyages.dock/now` with my berth filled and every other field kept, `ifRev` = the dock revision read (0 if it did not exist);
   - `new`: `set` the voyage document with `ifRev: 0`, crew = my seat only;
   - `merge` / `hop` / `ride`: `merge` the voyage with `{ crew: { [me]: seat } }`, `ifRev` = its revision read.
   A new seat has `care: 0`, `cost` as planned, no `paidAt`.
3. `ConflictError` → re-read, re-plan, retry up to 4 times. This is where a simultaneous launch on the other
   phone turns a `new` into a `merge`. `OfflineError` → toast "No signal at the dock. Nothing was spent." and
   stop.
4. Paddling seats only: `spendWarmth(cost, 'voyage:' + voyageId)`.
   - `true` → `db.merge` the voyage with `{ crew: { [me]: { paidAt: now() } } }`.
   - An `OfflineError` means "no answer", so the Warmth may already be spent: keep the seat and merge `paidAt`
     anyway (it is queued). A rare free trip is fine; a second charge or a vanished boat is not.
   - `false` or any other error → `abortBoarding()`: one batch that clears my berth (`ifRev`) and either removes
     my seat (`merge` with `{ crew: { [me]: null } }`) or, if I am the only crew member, deletes the voyage
     document (`ifRev`). Toast "Not quite warm enough after all. Nothing was spent."
5. `setWhereabouts({ state: 'voyage', until: returnsAt, label: destination.name })`.
6. Notices (section 7), send-off scene, navigate.

Outcome copy: a merge shows the toast "You caught the same tide. One boat, two otters." on the second phone and
"{their otter} jumped in as you pushed off." on the first.

**Recovery** (run by `useVoyageUpkeep()` on every App and Widget mount): if I hold a Paddling seat with no
`paidAt`, `joinedAt` older than 15 s, and the voyage has not returned, repeat step 4. If it has returned,
change my seat to `{ role: 'riding', cost: 0 }` (a free ride, no Pearl). The rare free trip this allows after a
crash is accepted: nothing is ever charged without a boat.

There is no cancel and no early recall in v1; the confirm happens on the Plan screen.

### 4.4 While away

- The timer is fixed at launch. Nothing shortens or lengthens it.
- **Side-find care.** `syncSideCare()` runs on App mount, Widget mount, whenever `useCareToday()` changes while
  mounted, and at arrival. For each voyage where I hold a seat and no `story` exists yet or `sideGranted < 3`:
  `mine = min(3, count of my own care entries with seat.joinedAt < entry.at <= voyage.returnsAt)` using
  `useCareRange(day.key(joinedAt), day.key(returnsAt))` filtered to `by === me`. If `mine !== seat.care`, plain
  `db.merge` of `{ crew: { [me]: { care: mine } } }`. Every care kind counts once; undone entries drop out.
- Side finds earned = `min(sideFindMax, Σ crew care)`. The UI shows only the total. The kit offers 0 to 3 item
  candidates (`story.sideFinds`); a find with no candidate pays Shells, so care always brings something back.
- Whereabouts: set at boarding, never set back. The cove kit reads an expired voyage as home (or resting) on both
  phones by itself, and `setWhereabouts` rejects `'resting'`.

### 4.5 Return and settle

**Phases** (pure, `phaseOf(voyage, now)`):

| Phase | Condition | Leaves when |
|---|---|---|
| `away` | `now < returnsAt` | server time passes `returnsAt` |
| `ashore` | returned, no `story` | a crew phone settles (compare-and-set) |
| `asking` | `story`, no `reveal` | all crew replies are in, or the stand-in deadline passes (compare-and-set) |
| `open` | `reveal` exists | terminal; a late real reply may still be added |

My own step (pure, `myStep(voyage, replies, me, unpacked)`): `homecoming` (ashore, or asking and not unpacked) →
`question` (unpacked, no reply of mine) → `waiting` (my reply in, phase asking) → `reveal` (phase open).

**`noticeReturns()`** (App and Widget): for each berth in the dock with `now() >= returnsAt` whose cached voyage
has no `noticedAt`, claim it with `db.update` (set `noticedAt = now()`); only the phone whose claim lands sends the
return notices (section 7). The claim matters: sending the same notice key again would mark a read item unread.

**`db.update` rule for this whole module.** Returning `undefined` from `fn` **deletes the document**. "Abort"
below always means: throw a private `Skip` error inside `fn` and catch it outside. Never return `undefined`; if
`cur` is missing, abort too.

**`arrive(voyageId)`** runs when a crew member opens face B:

1. `syncSideCare()` for this voyage.
2. If no `story`: wait for `loadWorldPack()` and `useStoryInputs().ready` (the button keeps its spinner), then
   **settle** with `db.update(coll, id, fn)`; `fn` aborts when `cur.story` already exists, otherwise adds:
   - `story` = `composeVoyageStory(ctx, pack)`, stored whole, composed inside `fn` from `cur` (it is pure), with
     `ctx = { seed: id, destinationId, length, crew, home, season, tide, timeOfDay, seen, usage, owned }`: `crew` =
     each seat as `crewMember(otter, role === 'paddling' ? 'paddling' : 'riding-along', packed)`, launcher first;
     `home` = the Raft's other otter when it holds no seat; `season`, `tide`, `timeOfDay` from `voyage.sky`; the
     last three from `useStoryInputs()`;
   - `loot` = `planLoot(...)` (below); `settledBy: me`; `settledAt: now()`.
3. If `settledBy === me` and not `lootDone`: run `grantLoot()` (below).
4. `claimSideFinds()` (below).
5. Clear my return notice.

Only crew phones settle. A non-crew partner never triggers it.

**`planLoot`** (pure, given voyage, discovery, destination, an `ownsEither(itemId)` predicate and `pickUnowned`):

| Field | Rule |
|---|---|
| `shells`, `xp` | from the length row; `xp += jointXp` when joint |
| `joint` | exactly two seats, both `role === 'paddling'` with `paidAt` |
| `day` | `day.key(returnsAt)` on the settling phone, stored so a takeover in another time zone uses the same day |
| `keepsakeItemId` | first non-null of: `story.keepsakeItemId` (the kit sets it only when new and not owned); `pickUnowned(keepsake ids of this destination's other discoveries, id)`; `pickUnowned(ids of findItems({ kind: 'keepsake', source: 'voyage' }), id)`; else `null` |
| `keepsakeOwner` | `'raft'` when the crew has two members (any roles), else the sole crew member |
| `factId` | `discovery.factId` if set and not in `useFacts()` |
| `discoveryIsNew` | `!story.isRevisit` |

**`grantLoot()`**: every payment is keyed, so it is safe to repeat. A grant that returns `duplicate: true` was
already paid by an earlier run of this same voyage: count the planned amount in `granted`, not 0.

1. `rewards.grant({ feature: 'pet-voyages', reason: 'pet.voyage.return', shells, xp, key: 'pet-voyages:return:' + id })`.
2. Joint: one voyage Pearl per `loot.day`. First claim the day on the dock with `db.update`: if
   `dock.pearls[loot.day]` is free, set it to this voyage id (keep the newest 10 days); abort if taken. If the day
   is ours, `rewards.grant({ …, reason: 'pet.voyage.joint', pearls: 1, key: 'pet-voyages:pearl:' + loot.day })`.
   If another voyage holds it, grant `pearlAltShells` Shells with key `'pet-voyages:pearl-alt:' + id` and show
   "The pearl bed gives one a day. Extra Shells this time." (The claim is what lets a repeat tell "I was already
   paid" from "today's Pearl went to another trip".)
3. Keepsake: `grantItem(keepsakeItemId, { to: keepsakeOwner, via: 'voyage', key: 'voyage:' + id + ':find',
   quiet: true, meta: { from: destination.name, voyageId: id, line: discovery.title } })`; the `key` makes a repeat
   return the same item. If `null`: `rewards.grant` `noKeepsakeShells` with key
   `'pet-voyages:nokeep:' + id`.
4. The feed post (section 7), and, only on the phone named in `settledBy`, `stats.record('pet-voyages',
   { result: 'done', mode: length, vs: joint ? 'partner' : 'solo', key: id })`.
5. `commitStory(id, story, crewIds)` from the world kit. It records the discovery, the facts and the lines used;
   do not also call `recordDiscovery` or `unlockFact`. It counts usage, so it runs last, just before the flag.
6. `db.merge` `{ lootDone: true, granted: { shells, pearls, xp, facts: newFacts } }`.

Takeover: if a crew phone sees `story` without `lootDone` and `now() - settledAt > takeoverMs`, it runs
`grantLoot()` itself.

**`claimSideFinds()`** (any crew phone, any time after settle): while `sideGranted < earned`: `db.update` to
set `sideGranted = k + 1` (abort if it changed), then for candidate `story.sideFinds[k]`: if there is one and
neither partner nor the Raft owns it, `grantItem(itemId, { to: 'raft', via: 'voyage', key: 'voyage:' + id +
':side.' + k, quiet: true, meta: { from: destination.name, voyageId: id } })`; otherwise `rewards.grant`
`sideFindShells` with key `'pet-voyages:side:' + id + ':' + k`. A crash between claim and grant can lose one small
find; that is accepted. A partner who logged care during the trip but
opens later therefore still adds their finds; the other partner sees them appear on the finished page.

### 4.6 The otter's own opinion

Each otter has stable taste, independent of what its human answers. It comes from the world kit, so Field Notes
always agrees with the story: `opinionOf(discoveryId, memberId, pack)` for the face and
`opinionLine(discoveryId, otter, pack)` for the one line per crew otter. Deterministic forever, so an otter never
changes its mind about a thing and partners slowly learn each other's otter's tastes. This module writes no
opinion rules or copy of its own. "Not for me" is a matter of taste, drawn with the `thoughtful` face; it is never distress.

### 4.7 Replies, sealing and the stand-in

- One reply per crew member per voyage: `{ replyId, line }`. `replyId` is one of the discovery's three reply
  ids. `line` is trimmed, single-line, at most `lineMax` characters; empty is allowed, in which case the
  author's otter fills it from the stand-in fillers and the line is marked `auto`.
- **Writing.** `db.set('pet-voyages.replies', voyageId + '.' + me, data, opts)` where `opts` is `{ ifRev: 0 }`
  plus `sealed: voyageId` when the crew has two members, except when `reveal` already exists and the partner
  has no reply document (then it is written plain). Needs the server. `ConflictError` means my other device
  already replied: show the existing reply.
- **Traits.** Straight after my reply document is created, my phone calls
  `nudgeTraits(me, reply.traits, 'voyage:' + voyageId)` with the deltas from the chosen `Reply`. Stand-ins
  nudge nothing.
- **Opening** (pure, `revealDecision(voyage, replyDocs, me, now)`):
  - crew of one: my reply exists → `{ mode: 'solo' }`;
  - crew of two: both reply documents exist and neither is `locked` → `{ mode: 'both', pair }`;
  - crew of two: mine exists, the partner has none, and `now >= myReply.createdAt + replyWindowMs` →
    `{ mode: 'standin', standIns: { [partner]: standInReply(...) }, pair }`;
  - anything else → wait. A phone never writes a stand-in for its own member; if neither partner replies, the
    question simply stays open for both.
  The decision is checked on mount of any voyage screen, the Lookout and the Widget, and whenever the replies
  collection changes. A non-null decision is written with `db.update` as `reveal = { ...decision, at, by }`,
  aborting if `reveal` exists.
- `pair` = `'match'` when the two reply ids (real or stand-in) are equal, else `'contrast'`. Both pay the same:
  `rewards.grant({ feature: 'pet-voyages', xp: pairXp, reason: 'pet.voyage.pair', key: 'pet-voyages:pair:' + id })`. Match scene:
  `OtterPair scene="cheer"` with a match line; contrast scene: `OtterPair scene="side-by-side"` with faces
  `['cheeky', 'curious']` and a contrast line (6.3).
- **Stand-in** (pure, `standInReply(discovery, traits, seed)`): the reply is the world kit's
  `otterPicksReply(discovery, traits, seed)`. The line is `rng(seed + '|line').pick(STANDIN_FILLERS[dominantTrait])`, where the dominant
  trait is the highest of the otter's five (ties in the order pluck, wonder, tenderness, mischief, stillness).
  `seed = voyageId + '|' + memberId`.
- **Late reply.** A member stood in for can still answer at any time. Their write uses the seal key, which
  opens the first replier's sealed document for both. The phone then merges `{ reveal: { late: { at } } }`; the
  finished page shows both real replies and recomputes the pair scene from them. The stand-in stays visible as
  a small pencilled footnote. No second pair reward. The same phone then completes the postcard (4.8).

### 4.8 Postcard

Every opened voyage shows a drawn postcard on its finished page (3.3). The collectable card item for the album is
granted once, the moment `reveal` is first set, when `destination.postcardItemId` exists (Cove's Edge has none:
skip this section's grant, merge `postcard.none: true`).

The phone that wrote `reveal` claims it with `db.update` (`postcard = { by: me, at }`, abort if present), then
calls `grantItem(destination.postcardItemId, { to: 'raft', via: 'voyage', key: 'voyage:' + id + ':postcard',
quiet: true, meta })`. Look at `owned.meta?.voyageId`: if it is this voyage, merge `postcard.ownedId`; if not, all
three views of this place are already owned and the kit handed back an older card: merge `postcard.none: true` and
never touch that card's `meta`.

`meta` holds **at most 8 keys** (the goods kit drops the rest), all of them ones `pet-almanac` reads: `voyageId`,
`discoveryId`, `day` (`loot.day`), `crew` (member ids joined by `,`), and for each crew member `line.<memberId>` =
`fillBlank(stem, answer)` and `by.<memberId>` = `'self' | 'auto' | 'standin'`. The place follows from the item id.

**Never copy a sealed line.** The inventory is shared, so in `'standin'` mode the card carries the stand-in's line
only; the replier's `line.` and `by.` keys are left out while their reply is still sealed to the partner. When a
late reply opens both, the late replier's phone calls `setMeta(postcard.ownedId, …)` with both real lines and
`by.… = 'self' | 'auto'` (skip when `postcard.none`).

If the claimer never completes (claim older than `takeoverMs`, neither `ownedId` nor `none`), any crew phone
repeats the grant; the `key` keeps it single.

### 4.9 Dev fast mode

Only when `import.meta.env.DEV` and `localStorage['pet-voyages.fast'] === '1'` (the Lookout also accepts
`?fast=1` and stores the flag): durations and the reply window are divided by `fastDivisor` (9 s, 30 s, 60 s;
reply window 144 s) and the voyage document carries `fast: true` so both phones use the same window. A "Dev:
warm up" button appears on the Lookout and logs six care entries of six different calm kinds through `logCare`
(30 Warmth). None of this exists in production builds.

### 4.10 Edge cases

- Two devices of one member tap Launch together: the dock compare-and-set lets one through; the other gets
  `blocked: 'away'`.
- Both partners launch different places at once: two voyages, no merge.
- Hop aboard lands as the voyage settles: the voyage `ifRev` fails, re-plan returns `gone`, nothing is spent.
- Stage change, Low Tide or Sheltering during a voyage: no effect on the voyage. A resting otter may ride or
  paddle.
- Every discovery at a destination already found: the kit returns a repeat; the card says "An old favourite",
  the keepsake falls through the pool or becomes Shells.
- `rewards.grant` capped to zero Shells: show "Shell pockets are full for today" in place of the amount; never
  an error.
- Clock skew: all comparisons use `now()`. Offline `now()` falls back to the device clock; a phone that thinks
  a voyage is back early can show face B but cannot settle without the server.
- A voyage whose destination or discovery id is unknown to this build (older content): render name "Somewhere
  new", skip art, keep the stored beats.
- Partner leaves the Raft or is not yet joined: crew of one everywhere.

---

## 5. Data model

### 5.1 Collections

| Collection | Doc id | Visibility | Writes |
|---|---|---|---|
| `pet-voyages.dock` | `now` | shared | compare-and-set only, always inside `db.batch` |
| `pet-voyages.voyages.<YYYY-MM>` | `VoyageId` | shared | create with `ifRev: 0`; own-seat fields by plain `merge`; `story`, `reveal`, `postcard`, `sideGranted` by `db.update` (compare-and-set); flags by plain `merge` |
| `pet-voyages.replies` | `<voyageId>.<memberId>` | **sealed** with key `voyageId` when the crew is two; plain when the crew is one | create once with `ifRev: 0` |
| my settings (`useMySetting`) | `pet-voyages.unpacked`, `pet-voyages.storyPace`, `pet-voyages.tellPartner` | private to me | plain |

`VoyageId = '<YYYY-MM>.<newId()>'` with the UTC month of departure, so the collection of any voyage is
`'pet-voyages.voyages.' + id.slice(0, 7)`. Months are loaded on demand: the months named in the dock, the
current and previous month for the Lookout and log, older months by button. If `<voyageId>.<memberId>` would
exceed 80 characters, use the first 16 characters of the member id.

No private documents other than settings; no ephemeral channel traffic in v1 (document sync is live enough).

### 5.2 Shapes

```ts
import type { MemberId, ServerTime } from '@/kits/pet-otter-kit';
import type { VoyageLength, VoyageStory, CoveSeason, TideLevel, TimeOfDay } from '@/kits/pet-world-kit';
import type { ItemId } from '@/kits/pet-goods-kit';

export type VoyageId = string;

export interface Berth {
  voyageId: VoyageId; destinationId: string; length: VoyageLength;
  departedAt: ServerTime; returnsAt: ServerTime;
}
export interface DockDoc {
  v: 1;
  berths: Record<MemberId, Berth | null>;     // a berth is free once now >= returnsAt
  pearls?: Record<string, VoyageId>;          // local day → the voyage that holds that day's Pearl; newest 10
}

export interface CrewSeat {
  role: 'paddling' | 'riding';
  how: 'launch' | 'merge' | 'hop' | 'ride';
  joinedAt: ServerTime;
  packed?: string;            // satchel item id. Honour system: never rendered for the other partner before settle
  cost: number;               // Warmth for this seat; 0 when riding
  paidAt?: ServerTime;        // set after spendWarmth succeeded
  care: number;               // 0..3, written only by this member's phone
}

export interface Loot {
  shells: number; xp: number; joint: boolean; day: string;    // local day of return, fixed at settle
  keepsakeItemId: ItemId | null; keepsakeOwner: MemberId | 'raft';
  factId: string | null; discoveryIsNew: boolean;
}

export interface Reveal {
  at: ServerTime; by: MemberId;
  mode: 'solo' | 'both' | 'standin';
  pair?: 'match' | 'contrast';
  standIns?: Record<MemberId, { replyId: string; line: string }>;
  late?: { at: ServerTime };
}

export interface VoyageDoc {
  v: 1;
  destinationId: string; length: VoyageLength;
  departedAt: ServerTime; returnsAt: ServerTime;
  launchedBy: MemberId; fast?: true;
  // captured at launch: coveSeason(at, hemisphere), storyTide(at), timeOfDay(at)
  sky: { season: CoveSeason; tide: TideLevel; timeOfDay: TimeOfDay; special?: 'tide' | 'season' };
  noticedAt?: ServerTime;                                   // return notices were sent (section 4.5)
  crew: Record<MemberId, CrewSeat>;
  // set at settle
  story?: VoyageStory; loot?: Loot; settledBy?: MemberId; settledAt?: ServerTime;
  lootDone?: boolean; granted?: { shells: number; pearls: number; xp: number; facts: string[] };
  sideGranted?: number;                                     // 0..3, only grows
  // set at reveal
  reveal?: Reveal;
  postcard?: { by: MemberId; at: ServerTime; ownedId?: string; none?: true };
}

export interface ReplyDoc { voyageId: VoyageId; replyId: string; line: string; auto?: true }
// author and time come from Doc.createdBy / Doc.createdAt, which stay readable while the doc is locked

export type UnpackedMarks = Record<VoyageId, 1>;            // my setting; keep the newest 40 keys
```

A settled voyage document is about 2 to 3 KB (the stored beats dominate). One voyage a day is about 1 MB a
year, spread over twelve monthly collections.

### 5.3 Who writes what, and why it converges

| Write | Writer | Mechanism | Conflict behaviour |
|---|---|---|---|
| Berth + voyage create or seat join | the boarding phone | one `db.batch` with `ifRev` on both documents | re-plan and retry; yields merge or `blocked` |
| `paidAt`, `care`, role demotion | the seat's own member | plain `merge` on keys only that member writes | none possible |
| Settle | first crew phone at return | `db.update`, abort if `story` exists | loser reads the winner's story |
| `noticedAt`, `sideGranted` step, `postcard` claim, `reveal`, the day's Pearl on the dock | any crew phone | `db.update`, abort if already advanced | loser does nothing |
| Reply | its author | `set` with `ifRev: 0`, sealed | second device sees the first reply |
| Shells, Pearls, XP, feed, notices | any | platform idempotency keys | pays or posts once |
| Items | the claimer | claim by compare-and-set, then `grantItem` with an idempotency `key` (`voyage:<id>:find`, `:side.<k>`, `:postcard`) | takeover after 10 minutes repeats safely |

"Abort" is a thrown `Skip`, never a returned `undefined`: that would delete the voyage (section 4.5).

### 5.4 Unpacked marks

`useMySetting<UnpackedMarks>('pet-voyages.unpacked', {})`. Set for a voyage when I reach the Question card.
Private to me by construction; the partner's unpacked state is unknowable to my phone, which is the point.

---

## 6. Content needed

### 6.1 Owned by the world kit (used here, not written here)

Destinations, discoveries with questions and three replies each, story skeletons, satchel items, neighbours,
fact cards, the otters' opinions and their lines. What the kit gives: each `story.blanks` entry has a `prompt` and
a `stem` with a single `____`; every `Reply` has an id unique within its discovery and at least one trait delta;
`story.sideFinds` has 0 to 3 candidate item ids (more for longer trips). If `story.blanks` has no entry for a crew
member the fallback is prompt "The best part", stem "The best part was ____."

Satchel tile presentation is ours: icon, name, blurb on demand. The tone we ask of the twelve: small, ordinary,
slightly odd objects an otter would rate highly. Examples of the register (the world kit writes the real
twelve): a smooth worry-stone; a jar of lantern moss; half a biscuit, for emergencies; a reed whistle; string,
because you never know; a borrowed button.

### 6.2 Structure of this module's copy (`content/*.ts`)

All lines use `pronounFill` slots (`{name}`, `{they}`, `{their}`) plus `{place}`, `{partner}`, `{clock}`,
`{item}`. Tone: an otter who is clever rather than babyish; short sentences; dry warmth. None of the Cove's
banned words (overview section 7). Nothing that reads as an otter suffering or pining.

| Set | Quantity | Selection |
|---|---|---|
| Send-off lines | 12 | `rng(voyageId)` |
| Away lines | 24: 8 each for the outbound, exploring and homebound thirds | `rng(voyageId + third)` |
| Rider lines (shown instead of away lines to a rider) | 6 | `rng(voyageId)` |
| Homecoming lines | 12, the first is the canonical inbox line | `rng(voyageId)` |
| Match lines / contrast lines | 12 / 12 | `rng(voyageId)` |
| Stand-in intros | 8 | `rng(voyageId)` |
| Stand-in fillers | 30: 6 per trait | section 4.7 |
| Side-find and fallback lines | 8 | fixed by case |
| Gate hints, empty states, errors, button labels | about 40 strings | fixed |

### 6.3 Original examples

Send-off:
1. "Off goes {name}, chin up, satchel on backwards."
2. "{name} checked the satchel twice and the sky once."
3. "A small splash, then ripples. Back around {clock}."
4. "{name} waved with the wrong paw. Too excited to fix it."
5. "The boat is mostly kelp and optimism. It floats."
6. "{name} left a wet pawprint on the Float so you'd know which way."

Away, outbound: "Still close enough to hear the Float creak." · "Past the first kelp bed, paddling like it's a
race." · "{name} has stopped to look at a rock. This may take a while."
Away, exploring: "Somewhere at {place}, having opinions about things." · "Almost certainly poking something
with a stick." · "{name} found a good spot and is being thorough about it."
Away, homebound: "Turned for home. The satchel is heavier than it left." · "You can nearly see the flag from
here." · "{name} is rehearsing the story. It gets better each time."

Rider: "{name} is asleep in the bow, one paw trailing in the water." · "Snoring softly. Excellent crew."

Homecoming:
1. "Back from {place} with something for you."
2. "Wet whiskers, full satchel."
3. "{name} is home and would like to tell you everything at once."
4. "The boat bumped the Float. Somebody is very pleased with {them}self."
5. "Home. First the story, then a snack. {name} was firm on the order."

Match: "Same answer. The otters bump noses, smug as anything." · "Two otters, one thought. They're pretending
it was planned." · "Snap. {name} claims {they} said it first."
Contrast: "Two takes. The otters swap, to see how the other one feels." · "One went left, one went right. More
cove covered that way." · "Different answers. Both otters think this is the best possible result."

Stand-in intros: "{name} had a go at {partner}'s line:" · "{name} answered with great confidence:" · "While the
tide turned, {name} filled this in:"

Stand-in fillers:
- pluck: "the scary bit, obviously" · "the part where we kept going" · "a jump worth doing twice"
- wonder: "a colour without a name yet" · "whatever was glowing" · "the question it left behind"
- tenderness: "knowing you'd have liked it" · "the small thing I carried home" · "the soft part"
- mischief: "the thing I wasn't meant to poke" · "snacks. It's always snacks" · "a secret, and I'm keeping it"
- stillness: "the quiet between waves" · "doing nothing, expertly" · "one long slow breath"

Fixed strings: "Pockets were full: {n} Shells instead." · "Two paddles. One Pearl." · "Sealed. It opens with
{name}'s." · "{n} more Warmth and the boat floats." · "One trip at a time. The map keeps until {name} is home."

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Reward table

| Reward | Paddle | Drift | Long Voyage | Key |
|---|---|---|---|---|
| Warmth cost per paddler | 10 | 20 | 30 | — |
| Shells (per voyage, to the shared wallet) | 10 | 20 | 35 | `pet-voyages:return:<id>` |
| Bond XP | 5 | 10 | 15 | same grant |
| Joint bonus (both paddling, both paid) | +5 XP, 1 Pearl | same | same | `pet-voyages:pearl:<loot.day>`, day claimed on the dock; fallback 5 Shells `pet-voyages:pearl-alt:<id>` |
| Keepsake | one unowned keepsake, else 5 Shells | same | same | item key `voyage:<id>:find`; `pet-voyages:nokeep:<id>` |
| Side finds | up to 3: an unowned item, else 3 Shells each | same | same | item key `voyage:<id>:side.<k>`; `pet-voyages:side:<id>:<k>` |
| Discovery, fact card | recorded / unlocked | same | same | kit calls |
| Pair scene (match or contrast) | 2 XP | same | same | `pet-voyages:pair:<id>` |
| Postcard | one, raft-owned, at reveal, while the place has an unowned view (none at Cove's Edge) | same | same | claim on the voyage; item key `voyage:<id>:postcard` |
| Trait nudges | the chosen reply's deltas, on the replier's otter | same | same | on reply create |

All currency goes through `rewards.grant` with `feature: 'pet-voyages'` and reason codes `pet.voyage.*`, so
platform daily caps apply. The UI shows amounts actually granted. Riding along earns no Pearl and no extra
Shells but shares the keepsake (raft-owned) and the postcard.

### 7.2 Notices

Written with `notify.partner` and `notify.me` (`docs/api/services.md`). `notify.clear(key)` clears that key in
**both** inboxes, so a notice both partners get needs a key per person. Keep the mapping in `data/notices.ts`.

| Key | Sent when | To | Title | Body | Kind | Cleared |
|---|---|---|---|---|---|---|
| `pet-voyages:off:<id>` | I launched a new voyage, the partner holds no seat, my "tell my partner" setting is on | partner | "{otter} set off for {place}" | "Room in the boat until {clock}." | info | partner boards, or return |
| `pet-voyages:back:<id>:<recipient memberId>` | the phone whose `noticedAt` claim landed | each crew member: `notify.me` for me, `notify.partner` for the partner, only if they hold a seat | "Back from {place} with something for you" | — | info | recipient unpacks (their own key only) |
| `pet-voyages:reply:<id>` | I sealed the first reply of a crew of two | partner | "{name} sealed a reply from {place}" | "Yours opens both." | turn | partner replies, or reveal |
| `pet-voyages:open:<id>` | my reply was the second and opened both | partner | "Both replies from {place} are open" | — | info | partner views the voyage |

Never sent: anything about a partner not boarding, not unpacking or not replying; any reminder at the stand-in
deadline. All links are `link('pet-voyages', '/v/' + id)`.

### 7.3 Activity feed

One post per voyage, at settle, by the settler, key `pet-voyages:back:<id>`, link to the voyage, icon ⛵:
solo "{otter} came home from {place} with a story"; joint (`together: true`) "paddled home from {place}
together"; with a rider "came home from {place}, {rider otter} asleep in the bow". Replies, lines and satchel
picks are never posted.

### 7.4 Stats

`stats.record('pet-voyages', { result: 'done', mode: <length>, vs: joint ? 'partner' : 'solo', key: id })` once per
voyage, by the settler, so the Raft's total is `me.plays + partner.plays`; this is the domain stat `pet.voyages.returned`. "We" totals only: the log header shows the Raft's total
voyages. No per-partner counts, no head-to-head.

---

## 8. Juice and delight

- **Boat.** `parts/Boat.tsx`: an original SVG coracle woven from kelp with a small flag in the launcher's
  member colour (two flags when joint). A paddling otter is `Otter pose="carry"` at 48 px behind the gunwale; a
  rider is `pose="sleep-kelp"` with a "zz" wisp.
- **Send-off scene** (2 s): otter `wave`, then the boat slides right off screen on a squash-and-stretch ease;
  `sfx.play('splash')`, `haptics.light()`, a send-off line. A hop aboard shows the second otter doing `slide`
  into the boat with `playOtterCall('chuckle')`.
- **Route strip.** A dotted arc from a tiny Float icon to a destination glyph in the destination accent. Boat
  position from progress `p = (now − departedAt) / (returnsAt − departedAt)`: 0 to 0.45 outbound, 0.45 to 0.55
  parked at the far end with a slow sparkle, 0.55 to 1 homebound and mirrored. Recomputed from timestamps every
  second on the away screen (every 30 s on cards), never from an interval counter.
- **Homecoming.** Boat eases in from the right, bumps the Float (2 px wobble), `playOtterCall('chirp')`,
  `haptics.success()`.
- **Loot.** Keepsake pops with `sfx.play('pop')`; Shells use `floatText` and `sfx.play('coin')`; the Pearl
  drops with `sfx.play('pearl')` and `celebrate('pearls')`. Side finds tumble out of a tipped satchel one at a
  time.
- **Sealing.** The reply card folds into a clamshell that snaps shut (`sfx.play('flip')`, `haptics.medium()`).
  When both are in, the two shells open together on both phones (`sfx.play('match')`, `haptics.success()`), the
  otters play the match or contrast scene, and the postcard is "stamped" (`sfx.play('place')`).
- **Stand-in.** The stood-in otter is drawn with the `cheeky` face holding a pencil (`pose="write"`), and its
  answer is lettered in a wobbly hand.
- **Lookout.** Destination banners drift with a 2 px parallax on scroll; special badges pulse once on first
  appearance.

---

## 9. Accessibility and settings

- Every scene has a text equivalent: the route strip has `aria-label` "{otter} is about {percent} of the way,
  back around {clock}"; boat and otter art carry labels ("Moss asleep in the bow").
- Time is always given two ways: a countdown and an absolute clock time in the device's format.
- Reduced motion (`useReducedMotion()`): no boat travel, no parallax, no clamshell fold; scenes cross-fade;
  story beats appear all at once.
- Story pace setting: "one beat at a time" (default) or "all at once". Text scales to 200% without clipping;
  beats are plain paragraphs.
- The reply choices are a labelled radio group; the fill-in is a labelled `TextField` with a live character
  count; the seal button states that sealing is final.
- Special badges and locked lengths use an icon plus text, never colour alone. Touch targets at least 44 px;
  satchel tiles are at least 96 × 72 px.
- Sound and haptics only through `@/core/fx`, so device preferences apply. Otter calls honour the Cove's
  `quietCalls` setting.
- Settings sheet (per member, `useMySetting`): **Story pace** (`pet-voyages.storyPace`: `'beats' | 'all'`);
  **Tell my partner when I set off** (`pet-voyages.tellPartner`, default on). Nothing else: notification
  delivery belongs to the platform.

---

## 10. Acceptance checklist

1. With 10 Warmth and a Fluff otter, the Lookout offers only Cove's Edge and only Paddle; Drift shows as
   locked with the stage hint (Cove's Edge has no Long Voyage, so no Long option appears there).
2. Launching spends exactly the length cost once, creates one voyage document, fills my berth, sets my
   whereabouts to `voyage`, and lands on the away screen with a countdown and an absolute return time.
3. With too little Warmth the launch button is disabled and states how much more is needed; nothing is written.
4. Offline, the Lookout and away screen render from cache; launch, hop aboard, unpack and seal are disabled
   with the connection line; no Warmth is ever spent without a voyage.
5. `planBoarding` unit tests cover: free berth, occupied berth, merge inside 90 s with same place and length,
   no merge with a different place, a different length, or after 90 s, hop and ride on a returned voyage.
6. Two phones tapping Launch for the same place and length within 90 s end with one voyage, two paddling
   seats, each charged once.
7. The partner can hop aboard (charged the length cost) or ride along (free) at any moment before return; the
   return time does not change; after return both buttons are gone.
8. Care logged by a crew member during the trip fills the combined side-find dots up to three; the timer never
   changes; no screen attributes a find to a person.
9. At `returnsAt` the away screen becomes the homecoming without a reload; the first crew phone settles
   exactly once; a second phone opening at the same moment shows the same story text.
10. The return pays Shells 10 / 20 / 35 and XP 5 / 10 / 15 once, grants at most one keepsake that neither
    partner already owned (or 5 Shells), records the discovery and unlocks its fact card; reopening the voyage
    grants nothing more.
11. A joint voyage (both paddling) adds one Pearl; a second joint return the same local day adds 5 Shells
    instead; a paddler plus a rider adds neither.
12. The discovery card shows a stable opinion per crew otter: the same otter and discovery always give the same
    opinion across reloads and across both phones.
13. Crew of two: after one partner seals, the other phone shows a sealed reply with no content; when the second
    seals, both phones show both replies, the match or contrast scene and the drawn postcard with both lines; at a
    place with a postcard item, one card in the goods inventory carries both lines in at most 8 `meta` keys.
14. Crew of two, one reply only: 24 hours after it was sealed (144 s in fast mode) the replier's phone shows an
    in-character stand-in for the other otter and the postcard is written without the still-sealed line (check the
    inventory document on the partner's phone); the stood-in partner can still add a real reply, which opens both
    and completes the card.
15. Crew of one: replying opens at once and writes the postcard; with no reply the question stays answerable
    from the Lookout and the log indefinitely.
16. Each reply nudges only its author's otter traits, once.
17. The voyage log lists every returned voyage newest first with place, date, crew and discovery, loads older
    months on demand, and each row opens the finished page.
18. The feed shows one post per voyage; the inbox items match section 7.2 and clear when acted on; no notice or
    screen ever states that a partner has not boarded, unpacked or replied.
19. Not paired: the whole solo flow works and no hop-aboard UI or partner notice appears.
20. **Two-phone scenario** (`e2e.play.mjs`, fast mode): A warms up and launches a Paddle to Cove's Edge → B
    sees the partner card live → B warms up and hops aboard → both see the same countdown → after return A
    unpacks, sees story, discovery, keepsake and the Pearl, picks a reply and seals → B sees "sealed", unpacks,
    replies → both phones show the opened pair and the drawn postcard (no inventory item at Cove's Edge) → `/log` on both shows one voyage. Screenshots:
    lookout, plan, away, discovery, sealed, opened, log.

---

## 11. Build notes

**Size:** L, about 2400 to 2800 lines including tests and copy.

**Suggested files** (`src/features/pet-voyages/`):

```
feature.ts            id 'pet-voyages', title 'Voyages', icon '⛵', tagline 'Send the otters off. Unpack what comes home.',
                      load ./App, widget ./Widget, order 40, needsPartner false
App.tsx               routes; mounts useVoyageUpkeep()
Widget.tsx
types.ts
logic/config.ts
logic/boarding.ts     planBoarding, allowedLengths, returnsAtFor, voyageColl        (+ boarding.test.ts)
logic/phase.ts        phaseOf, myStep, progress, routePosition                      (+ phase.test.ts)
logic/loot.ts         planLoot, sideEarned, rewardRow                               (+ loot.test.ts)
logic/reveal.ts       revealDecision, standInReply, pairOf, postcardMeta             (+ reveal.test.ts)
data/store.ts         useDock, useVoyage, useMonth, useMyVoyages, useReplies, useUnpacked
data/actions.ts       board, abortBoarding, rideAlong, syncSideCare, arrive, grantLoot, claimSideFinds,
                      submitReply, writeReveal, writePostcard, useVoyageUpkeep, noticeReturns
data/notices.ts
screens/Lookout.tsx, Plan.tsx, Voyage.tsx, VoyageAway.tsx, Unpack.tsx, Finished.tsx, Log.tsx
parts/Boat.tsx, RouteStrip.tsx, VoyageCard.tsx, DestinationCard.tsx, SatchelGrid.tsx, DiscoveryCard.tsx,
      LootList.tsx, ReplyChooser.tsx, RepliesBlock.tsx, PostcardPreview.tsx, SendOff.tsx
content/copy.ts, lines.ts, standins.ts
e2e.play.mjs, README.md
```

**Pure units that need unit tests** (time and randomness passed in):

- Voyage state machine: `phaseOf` and `myStep` over every phase and crew shape; `routePosition` at 0, 0.45,
  0.5, 0.55, 1.
- Launch merge: `planBoarding` (checklist item 5) and `allowedLengths` for all six stages.
- Reveal timeout: `revealDecision` for solo, both in, one in before and after the window, none in, a phone
  never standing in for itself, fast mode window; `standInReply` is deterministic; `postcardMeta` never exceeds 8
  keys and never contains a sealed line.
- Reward table: `planLoot` for each length, solo, paddler plus rider, joint; keepsake fall-through order;
  `sideEarned` clamps at three; a find without a candidate pays Shells.
- `voyageColl` and reply id construction, including the 80-character guard.

**Kit calls, settled** (all exported today; see each kit's `index.ts`): world kit `loadWorldPack`, `useWorldPack`,
`discovery(id, pack)`, `factCard`, `crewMember`, `useStoryInputs`, `composeVoyageStory`, `fillBlank`, `commitStory`,
`opinionOf`, `opinionLine`, `otterPicksReply`, `destinationStatus`, `blockerText`; goods kit `grantItem` (with
`key`), `setMeta`, `useInventory` (with `meta`); cove kit `useCareRange`, `spendWarmth`, `useCoveSettings`. World
kit readers throw on an unknown id: guard them for the "Somewhere new" case in 4.10.

**Risks:**

- Three compare-and-set flows (dock, settle, reveal). Keep each in one function in `data/actions.ts`, each
  with an idempotent follow-up, and test the pure planners rather than the network.
- Every `grantItem` call carries its `key`; still, do not call it from a render path or an effect without the claim.
- A late write with the same seal key opens both documents (`docs/api/sdk.md`); try it with two dev pages before
  building the stand-in screen.
- Content volume in the world kit decides how fresh trips feel; this module degrades gracefully on repeats.
- Timers must be derived from `now()` and stored timestamps so a backgrounded phone is right on resume.

**v1** (this spec's must-haves): Lookout with gating and specials; Plan with length and satchel; launch with
compare-and-set and merge; basic hop aboard and ride along; away screen with timer and side finds; settle,
story, discovery with opinions, loot; sealed replies with the 24-hour stand-in and late reply; pair scene;
postcard; voyage log; widget; notices, feed post, stats; dev fast mode; unit tests and the two-phone script.

**Later:**

- **Specialties.** At Forager, a chooser on the Lookout (`saveOtter({ specialty })`): Deep Diver, Clam Digger,
  Shallows Picker. Pair effects on side finds: two different specialties → the first side find needs no care
  ("tandem find"); the same specialty twice → side-find Shell fallback doubles to 6; one specialty alone → a
  flavour line only. Six pair names and blurbs to write.
- **Hop-aboard polish.** A rider can pick up a paddle before return (pay the cost, become Paddling); live
  boarding animation on the launcher's phone; a "room in the boat" toggle per voyage.
- **Satchel depth.** Pair combinations that open rare story branches, satchel items earned from discoveries, a
  remembered favourite.
- Early recall within 60
  seconds (needs a Warmth refund in the cove kit); sharing a story card as an image; log filters by place and
  crew; relay voyages (deferred by the domain overview).

---

## Changes

Corrected against the kits and SDK as built. If you already coded one of these, please adjust it.

- `cove-edge` is the destination id; it has no Long Voyage and no postcard item (3.3, 4.1, 4.8, checklist 1, 13, 20).
- "Abort" in `db.update` is a thrown error; a returned `undefined` deletes the voyage (4.5, 5.3).
- `composeVoyageStory(ctx, pack)` full context, `sky.timeOfDay`, `commitStory` instead of `recordDiscovery` and
  `unlockFact`; opinions and the stand-in's pick come from the world kit (4.5 to 4.7).
- `grantItem` keys replace inventory checks and `meta.slot`; side finds without a candidate pay Shells (4.4, 4.5).
- Postcard `meta` is 8 keys, never holds a sealed line, and is completed by a late reply (4.8).
- New fields: `VoyageDoc.noticedAt`, `Loot.day`, `granted.facts`, `postcard.none`, `DockDoc.pearls`. Return notices
  are claimed once and keyed per person (4.5, 5.2, 7.2).
- Whereabouts are not set back by hand; an `OfflineError` from `spendWarmth` keeps the seat (4.3, 4.4).
