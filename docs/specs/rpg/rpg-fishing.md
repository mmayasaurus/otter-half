# rpg-fishing — Line Fishing

Kind: feature · Size: M (about 1,500 lines without tests or content) · Priority: 3 · Build wave: 4
Depends on: `rpg-engine`, `rpg-content`, `rpg-save`, `rpg-art`, `rpg-art-world`, `rpg-ui`
Code: `src/features/rpg-fishing/` · Route: `/f/rpg-fishing`
Own collections: `rpg-fishing.records`, `rpg-fishing.tackle`, `rpg-fishing.crates` (later: `rpg-fishing.bait`)

Read with `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/rpg/_overview.md` and `docs/api/gamekit.md`. Where the
architect's brief and a sibling spec disagree, the point is settled in section 11.4 with a fallback, so nothing
blocks the build. "Later" always means "not in v1"; every later item is collected in section 11.2.

---

## 1. Summary and fantasy

Sit on the end of a jetty you tied back on yourselves, put a line in the water, and see who is home. It is a
one-thumb game: hold to cast, wait for the bobber to say something, then hold and let go to keep the line neither
too tight nor too slack until a fish with a mildly bureaucratic outlook comes up to be entered in the book. The
book belongs to both of you. It says who first landed what, how big each partner's best one was, and which fish have
now been met by both.

It is the quiet corner of the Adventure: no Steps, no limit, no signal needed, and nothing at stake.

**First thirty seconds.** The first cast is one long press. The bobber dips inside three seconds, the first fish is
always a Harbor Dab and always an easy one, and it is held up at the end of the line with a stamp: "Entered in the
book: Harbor Dab, by {hero}." On the partner's phone, the book already has one page filled in.

**After a month.** The two of you know the water: which bobber twitch is a Clerkfish, that the Mutterings wakes
up at dusk, that the far cast is where the shy ones sit. There are fish only one of you has met, a page of absurd
Left-Behind objects, and a peg by the door where each of you leaves the catch you most want the other to see.

**What it is not.** Not a contest (no totals per partner, no "winner" of a species), not a grind (rewards fill one
small crate a day, then fishing is for its own sake), and not a test (relaxed mode lands every fish).

---

## 2. Modes and two-player model

Model: **asynchronous co-op over one shared book.** No turns, no host, no seat order. Every document has exactly one
writing member, so two phones can fish at once, or both be offline, and nothing can conflict.

### 2.1 What each partner sees and does

| Situation | Partner A | Partner B |
|---|---|---|
| A lands a species nobody has met | Stamp "Entered in the book", first-landed line with A's hero name | The silhouette in the book becomes the fish, "First landed by {A's hero}" |
| B lands the same species later | Page gains the **both hooks** mark, live | Landing card adds "You have both met this one now." |
| Both land a new species while both are offline | Each phone shows its own stamp | On reconnect the earlier landing time holds "first landed by"; the other still has "Also landed by". No message announces the change |
| A lands a bigger one than A's own best | "A new best for {A's hero}" and the new size | A's best size updates. B's own best is untouched and shown on its own line |
| A pins a catch to the peg with a remark | Chooses the fish and one of eight ready-made remarks | The Quay shows A's fish hanging on A's peg with the remark |
| Both are at the same spot | Sees a second bobber and B's hero portrait on the jetty | Same, mirrored. If either lands something: a small line "{partner} landed a {fish}" |
| Both have landed one same species at a spot, for the first time at that spot | A joint act: one Pearl half each, "Two hooks, one fish" | Same, claimed by B's own phone whenever it is next online |

### 2.2 Partner away, offline, or not joined

- **Partner away:** nothing changes. No mechanic in v1 needs the partner. No screen says how long anyone has been
  gone or what the partner has not landed.
- **This phone offline:** the whole loop works. Landings are plain optimistic writes, kept by the SDK queue across
  reloads. The crate (section 4.8) says "Goes in the Kitbag when there is signal." and settles by itself later.
- **No partner yet:** the book has one name column, one peg, Fray sits on the second peg asleep. No joint act.
  When a partner joins, their pages simply start.
- **Partner in relaxed mode:** never shown to the other partner, in any form. Records do not store it.

### 2.3 Sync rules

1. Landing = plain `db.batch` on my own documents, plus `rpg.discover` and `rpgMoments.bump` (both offline-safe).
2. Rewards = `rpg.grant` with a deterministic key; needs a connection; retried until it has succeeded once.
3. Presence only decorates (second bobber). No channel is used in v1.
4. Nothing in this module uses compare-and-set directly.

---

## 3. Screens and flows

All screens sit inside `<RpgGate whenNone={<BackToHub/>}>` and `RpgScreen`. Four routes:

| Path | Screen |
|---|---|
| `/f/rpg-fishing` | The Quay (choose a spot, pegs, crate) |
| `/f/rpg-fishing/spot/:spotId` | At the water (the game) |
| `/f/rpg-fishing/book` | The Catch Book |
| `/f/rpg-fishing/book/:speciesId` | One page of the book |

**Gate.** If `campaign.linesTied` does not contain `'ch1'`, every path shows an `EmptyState`: art `FrayMascot`
`holding`, title "The rods are still in a knot", body "Line Fishing opens once Greenhush is tied.", button "To the
adventure" → `rpgLinks.hub()`. An unknown spot or species id redirects to `/f/rpg-fishing` or `/book`.

### 3.1 The Quay

Header: title "Line Fishing", subtitle "One thumb, one line". Actions: `IconButton` "Catch book", `IconButton`
"Fishing settings".

Top to bottom:

1. **Pegs.** Two pegs on a rope rail, mine first. Each shows the pinned fish (`FishArt`), its size, and the remark in
   quotes, or an empty peg. My empty peg says "Pin a catch from the book". Tapping a pinned fish opens its page.
2. **Spots.** One card per spot in chapter order: `RegionBackdrop variant="map" still`, spot name, island name, a
   "Lively now" chip naming up to two already-met species whose favorite time it is, and the count "{n} of {m} met"
   **for the two of you together**. The whole card is the button. Spots whose island is not tied show greyed art and
   "Opens when {island} is tied." Spots with no built content are not listed.
3. **Today's crate.** Three slots (section 4.8): filled slots show their ingredient, empty ones show a dashed
   outline. Line under it, by state: "The crate fills with your 1st, 3rd and 6th landing." / "Two of three. The next
   goes in at six." / "Crate full. The rest go back with thanks." / "Goes in the Kitbag when there is signal."

States: loading = `RpgNotice kind="loading"` until records, tackle and crates have loaded from cache. Empty (no
landings) = the first spot card gets the primary button "First cast" and the pegs and crate are hidden. Offline =
no banner of its own; only the crate line changes. Error reading a document = that document is ignored and the rest
renders (section 5.5).

### 3.2 At the water

`RpgScreen scroll={false} padded={false}`. `RegionBackdrop variant="scene"` fills the top 45 percent behind a
transparent `GameCanvas` (`fit="width"`, logical width 360, height follows, minimum 520). DOM overlay on top.

Canvas, back to front: water with two slow ripple bands, jetty edge with my `HeroFigure` pose `sit` (a DOM layer
placed by the same coordinates, not drawn in canvas), the partner's hero when they are here, line, bobber, fish
shadow, splashes, tension gauge.

Fixed elements: back button and the "Settings" button in the header; a **status strip** under it, one line of text
that always says in words what is happening (it is also the `aria-live="polite"` region); at the bottom a 96 px
high thumb area that is a real `<button>` with the current verb. The whole canvas below the header accepts the same
press, so a thumb anywhere works.

| Phase | Thumb verb | Status strip | On screen |
|---|---|---|---|
| `ready` | "Hold to cast" | "The water is open for business." | rod at rest |
| `aiming` | "Let go" | "Near" / "Middle" / "Far" as the meter moves | arc preview and three labeled water bands |
| `waiting` | "Wait for it" | "Line is in." | bobber floats |
| `nibble` | "Wait for it" | "Something is reading the bait." | the tell plays |
| `take` | "Now" | "It has it. Press and hold." | bobber under, ring closes round the button |
| `reeling` | "Hold" / "Let go" | "Winding in." / "Ease off." / "Take up slack." | gauge, progress along the line |
| `landed` | "Cast again" | species, size | landing card |
| `gone` | "Cast again" | a gone line (section 6.5) | ripples settle |

**Tension gauge** (reeling only): a vertical track 44 × 300 logical units, on the side opposite the thumb-hand
setting. The safe band is a hatched, outlined block; the needle is a solid pointer with a dark outline. Above the
band the word "Tight" and an up mark appear beside the needle, below it "Slack" and a down mark. Landing progress is
a separate bar of ten notches along the line itself: a notch fills for every 10 percent.

**Landing card** (a `Card` above the thumb area, not a modal): fish art, name, size, the one-line description, and
at most two of these tags, in this order: "Entered in the book" (new for the pair), "You have both met this one now",
"First one for {hero}", "A new best for {hero}". Buttons: primary "Cast again", secondary "Pin it" (opens the
remark sheet), text button "See its page". "Cast again" is ignored for the first 350 ms so that a held thumb does not
skip the card. If the crate gained something, a small line: "Into the crate: 1 sea fennel."

**Remark sheet** (`Sheet`, title "What do you want to say about it?"): eight radio rows (section 6.6), button "Hang
it on my peg".

Leaving: the back button works in every phase without a confirmation. A cast in progress is simply dropped.
A hidden page or an open sheet pauses the loop; on return a `PauseOverlay` "Resume" with a 1 second lead-in is
shown if the phase was `take` or `reeling`; earlier phases resume at once.

### 3.3 The Catch Book

Title "The Catch Book", subtitle "Kept by both of you". `Tabs`: one per open spot, plus "Oddities".
A two-column grid of cards. A species met by either partner shows art and name, with small rope hooks: one hook if one
partner has landed it, two crossed hooks if both. One nobody has met shows a flat silhouette, "Not met", and its
hint line (section 6.1 `hint`). The grid never shows counts per partner.

**One page:** large art, name, description, "First landed by {hero}, {formatDate}", then one row per partner who has
landed it: portrait, name, "Best: 31.4 cm". Rows are ordered mine first, never by size, and carry no comparison mark.
Then "Where: {spot}. Water: {near|middle|far}. Liveliest: {bucket}." Button "Pin my best one" if I have landed it.
If only the partner has: "{partnerHero} has met this one." and nothing about me.

Empty state of a tab: all silhouettes with hints. There is no blank book.

### 3.4 Settings sheet

Section 9 lists the rows. Changes apply at once; changing relaxed mode while reeling takes effect at the next cast.

### 3.5 First visit

No tutorial screens. The status strip teaches, and the first landing is arranged (section 4.7). The first time a member
enters `reeling`, the band is frozen for 1.5 seconds and the strip reads "Hold to wind in. Let go to ease off. Stay in
the band."

---

## 4. Rules and mechanics

All logic below is pure TypeScript in `logic/`, runs at a fixed step of 1/60 second, uses only `+ - * /`, `min`, `max`
and `floor`, and never calls `Math.random` or `Date.now`. "Seed" is `campaign.seed`. Every number lives in
`logic/tuning.ts`.

### 4.1 Spots

| `spotId` | Name | Region | Opens when `linesTied` has | v1 |
|---|---|---|---|---|
| `bollard-end` | The Bollard End | `pebble-harbor` | `ch0` | yes |
| `shade-pool` | The Shade Pool | `greenhush` | `ch1` | yes |
| `quiet-jetty` | The Quiet Jetty | `the-mutterings` | `ch2` | yes |
| seven more | one per remaining region | chapters 3 to 9 | `ch3` … `ch9` | later |

Because the feature itself opens with `ch1`, two spots are open on day one and the third arrives with chapter 2.

### 4.2 Casting

Press starts the meter: `d` runs 0 → 100 in 1.1 s, then back to 0, and repeats (triangle wave). Release throws at the
current `d`. Zones: near `d < 34`, middle `34 ≤ d < 67`, far `d ≥ 67`. There is no bad cast. A press shorter than
120 ms is a tap: it throws to the middle (`d = 50`). A canceled pointer returns to `ready`. The bobber flies for
0.6 s and lands with a splash. On landing, `castId = newId()` and the local hour is read once, from `now()`.

### 4.3 Who bites

Key prefix: `K = 'fishing.' + castId`. Everything about the cast derives from it, so a cast is the same wherever it is
computed.

1. **Oddity.** If the pair has not landed this spot's oddity, and I have landed at least 4 things at this spot, and
   `rollInt(seed, K + '.odd', 12) === 0`: it is the oddity. Once landed by either partner it no longer bites.
2. **Promise.** Else, if `sinceNew[spotId] ≥ 11` and there are regular species here I have not landed: pick among
   those only, with the weights of step 3.
3. **Otherwise** `pickWeighted(seed, K + '.pick', entries)` over all regular species of the spot, where
   `weight = base × zone × time`: base common 10, uncommon 6, shy 3; ×3 if the species' `zone` is the cast's zone;
   ×3 if its `time` is the current bucket or `any`.

No weight is ever zero, so **every species of a spot can bite at any hour, from any cast**; zone and time only shift the
odds. `sinceNew` counts my regular landings (not oddities) at the spot since my last new species there; it resets to 0 on a new one. So a
member needs at most 12 landings between two new species, and at most 72 landings meet all six of a spot.

Time buckets, by the phone's local hour: `early` 5–9, `day` 10–16, `dusk` 17–20, `night` 21–4. There are no dates,
seasons, weather gates or weekday rules.

### 4.4 Waiting and tells

- Wait before the first tell: `2500 + rollInt(seed, K + '.wait', 3501)` ms (2.5 to 6 s).
- The fish then gives `1 + rollInt(seed, K + '.tells', 3)` tells of its own style, each 700 ms, 600 ms apart. Then it
  takes: the bobber goes fully under.

| Style | Bobber | Sound and haptic |
|---|---|---|
| `tap` | two quick dips of 4 units | two soft ticks, light tap |
| `tug` | one slow dip of 10 units and up | one low note, medium tap |
| `drift` | slides 14 units sideways and back | short glide, no haptic |
| `hush` | stops bobbing entirely; the ripples stop too | the water sound dips, no haptic |

- **Take window:** 1.5 s. A press inside it hooks the fish and is already the first hold of the reel.
- **Pressing early** (during `waiting` or `nibble`): the bobber hops, strip "Not yet. It is still reading." The fish
  stays; the current tell restarts after 1.2 s. No limit, no penalty.
- **Window passes:** the fish lets go and starts again with one tell after 1.5 s. If the window passes a second time,
  phase `gone` with reason `drifted`. Nothing else happens.

### 4.5 Reeling

State: tension `T` 0–100, tension speed `v`, band center `B` 0–100, half width `W`, progress `P` 0–100, `strain` and
`slack` in seconds. Start: `T = 50, v = 0, B = 50, P = 0`.

**Fight grades** (a property of the species):

| Grade | `W` | `land` (s inside the band to finish) |
|---|---|---|
| 1 easy | 18 | 4.5 |
| 2 fair | 16 | 5.5 |
| 3 firm | 14 | 6.5 |
| 4 stout | 12 | 8.0 |

**One step**, `dt = 1/60`, in this order:

```
1. B  = pattern step (4.6)
2. target = held ? +55 : -50
   v += clamp(target - v, -220*dt, +220*dt)
   T += v*dt ; if T < 0 or T > 100: clamp and set v = 0
3. if |T - B| <= W:
       P += 100/land * dt ; strain = max(0, strain - 2*dt) ; slack = max(0, slack - 2*dt)
   else if elapsed > 1.0:
       if T > B: strain += dt ; slack = max(0, slack - 2*dt)
                 if strain >= 1.8: "ease": P = max(0, P - 20), strain = 0, T = B, v = 0
       else:     slack += dt ; strain = max(0, strain - 2*dt)
                 if slack >= 1.8: phase 'gone', reason 'slipped'
4. if P >= 100: phase 'landed'
```

- **Too tight never loses the fish.** Your hero eases off to save the line; you lose a fifth of the progress.
- **Too slack for 1.8 seconds** and it slips away. The status strip warns from 0.5 s, the needle shakes from 0.9 s.
- Nothing is spent, broken or counted when a fish goes. The next cast is one press away.
- Landing wins ties: if step 4 and a slip fall on the same step, it is landed.

**Measured feel.** The model was run 1,000 times per cell with simulated thumbs while writing this spec. A steady
player (0.25 s reaction) landed everything, in 4.6 to 13.4 s. An average one (0.35 s, sloppy aim) lost at most
1 to 2 percent of grade 1–2 fish and at most 8 percent of grade 4, in 6 to 21 s. A clumsy one (0.5 s, very sloppy)
lost 3 to 14 percent of grade 1–2 and 30 to 44 percent of grade 4. Those are the targets; repeat the simulation
as a unit test (section 11.3) and check on a real phone before changing numbers.

### 4.6 Band patterns

`rand(i, n)` is `rollInt(seed, K + '.m' + i, n)` with `i` counting up from 0 per cast.

| Pattern | Movement of `B` | How it feels |
|---|---|---|
| `drifter` | moves at 14/s between 30 and 70, starting upward, turning at the ends | a gentle sway |
| `darter` | first jump after 1.0 s, then every `1.1 + rand(i,701)/1000` s: a jump of `18 + rand(i,15)` up or down (`rand(i,2)`), direction flipped if it would leave 25–75; `B` travels to it at 90/s | sudden; tap, tap |
| `sulker` | first pull after 1.0 s: drops 30 at 60/s (not below 25), creeps back up at 20/s to 62, rests `1.4 + rand(i,1001)/1000` s, repeats | goes heavy, then forgives you |
| `diver` | sinks steadily at 14/s to 28, then surges up at 42/s to 70, repeats | long release, then wind hard |

The brief names three patterns; `drifter` is added as the beginner's fish and for oddities, which do not fight back.

### 4.7 The arranged first catch

While a member has no record at all, a cast ignores 4.3 and 4.4: at the first spot opened it is species `harbor-dab` if
that species lives there, else the spot's first grade 1 species; the wait is 2.5 s, one tell, take window 4 s; pattern
`drifter`, grade 1, and a slip is not possible (`slack` stays 0). Each member gets this once.

### 4.8 Landing

Size in millimeters, integer: `s = rollInt(seed, K + '.a', 501) + rollInt(seed, K + '.b', 501)` (0 to 1000, most often
near the middle); `mm = min + floor((max - min) * s / 1000)`. How well you reeled, the zone and relaxed mode have
**no** effect on size. Oddities have a fixed size and show none.

On landing, in one synchronous function `land()`:

1. `db.batch`: merge my record for the species (`firstAt` only if absent, `best` only if `mm` is larger than the cached
   one) and `inc n`; merge my tackle document (`recent`, `sinceNew`); merge today's crate if a parcel is due.
2. `rpg.discover('fish', speciesId, me.id)`; `rpgMoments.bump('rpg.fish', 1)` (regular species only, not oddities).
3. `settleCrates()` and `claimJointActs()` in the background.

A double tap or a second `landed` step cannot write twice: `land()` runs only on the transition out of `reeling`, and
the batch is skipped if `recent` already contains the `castId`.

**The day's crate.** Rewards fill three parcels per member per local day (`day.key(at)` of my own phone):

| Landing of the day | Parcel, paid to **both** heroes |
|---|---|
| 1st | 1 ingredient, 5 XP |
| 3rd | 2 ingredients |
| 6th | 2 ingredients |

The ingredient is `pickWeighted(seed, 'fishing.crate.' + day + '.' + memberId + '.' + k, spot.bycatch)`, with equal
weights over the spot's two by-catch materials. After six landings fishing goes on exactly the same and pays nothing;
the book, sizes, oddities and new species are never limited. The crate is per member and does not carry over; a crate
with fewer than three parcels is not remarked upon.

**Settling.** `settleCrates()` runs when the feature mounts, when `useConnection().online` turns true, and after a
landing. For each of my crates and each parcel without `settled`: `rpg.grant({ mats, xp? }, 'fish.' + day + '.' +
memberId + '.' + k, { to: 'each' })`. On success or duplicate: merge `settled.{k}: true`. On `RpgError('offline')` or any
other rejection: stop quietly and try at the next trigger. One run at a time per phone; a second phone of the same
member is safe because the key is the same. Fully settled crates older than 7 local days are deleted by their owner.

### 4.9 First landed, best, both hooks

Pure function `bookEntry(speciesId, records, tackle)`:

- **First landed by** = the record with the smaller `firstAt`; equal times → the smaller `memberId`.
- **Best per member** = the larger of `record.best.mm` and that member's `recent` entries for the species. (Two phones
  of one member, both offline, may overwrite `best` with a smaller value; `recent` repairs the usual case.)
- **Both hooks** = both current members have a record.
- The codex is never the source of these; it exists so other modules can count fish. On mount, any of my records whose
  species is missing from `useCodex('fish')` is reported once with `rpg.discover`.

### 4.10 Joint acts

For each spot: the first time a regular species of that spot has both hooks, each phone calls
`rpgMoments.jointAct('fishing.' + spotId, 'rpg-fishing')`. It is safe to repeat. A phone calls it on mount and after a
landing for every qualifying spot whose id is not in its local `usePref('rpg-fishing.joint', [])`, and adds the id after
the call resolved. Offline: tried again next time. With Fray in the second place it is never called.

### 4.11 Relaxed mode

`W × 1.6`; pattern speeds × 0.75 and pauses ÷ 0.75; `slack` and `strain` stay 0; **outside** the band progress still
grows at a quarter of the normal rate; no take window: the fish is hooked by itself after 1.5 s if nobody presses.
So once the line is in the water a fish is landed with no further input, in at most 4 × 8 = 32 s, and in the simulation a
clumsy thumb needed 5 to 13 s on average. Same species, same sizes, same crate, same book.

### 4.12 Edge cases

| Case | Behavior |
|---|---|
| Clock crosses midnight or a time bucket mid-cast | the hour of the cast decides the fish; the time of landing decides the crate day |
| Phone rotates or resizes while reeling | state is in logical units; nothing changes |
| Call, app switch, lock screen | loop pauses; 3.2 |
| `now()` jumps | the reel uses the fixed step, not the clock |
| Second finger | ignored; the first pointer owns the press |
| Press held from `take` into `landed` | release required before "Cast again" responds |
| A species id in a document is unknown to this build | the page is left out; the document is kept |
| Partner leaves the Raft | their records stay in the book under the name `useParty` gives |
| `rpg-save` reports `needs-update` | `RpgGate` takes over; no writes |

---

## 5. Data model

All are ordinary shared documents: nothing is private or sealed. Each has one writing member.

### 5.1 `rpg-fishing.records` — id `{speciesId}.{memberId}`

```ts
interface RecordDoc {
  v: 1; species: Id; by: MemberId;
  firstAt: number;                 // now() at my first landing
  n: number;                       // db.inc only; never shown per partner
  best?: { mm: number; at: number; castId: string };   // absent for oddities
}
```

At most 2 members × about 73 entries, 200 bytes each.

### 5.2 `rpg-fishing.tackle` — id `{memberId}`

```ts
interface TackleDoc {
  v: 1; by: MemberId;
  recent: { castId: string; species: Id; mm: number | null; spot: Id; at: number }[];   // newest first, max 12
  sinceNew: Record<Id /* spotId */, number>;
  pin?: { species: Id; mm: number | null; remark: Id; at: number } | null;
}
```

### 5.3 `rpg-fishing.crates` — id `{day}.{memberId}`

```ts
interface CrateDoc {
  v: 1; by: MemberId; day: DayKey;
  landed: number;                                              // db.inc
  parcels: { [k in '1' | '3' | '6']?: { mats: Record<Id, number>; xp: number } };
  settled: { [k in '1' | '3' | '6']?: true };
}
```

A parcel is written when `landed` as this phone sees it reaches its number and that parcel is absent.

### 5.4 Not stored

The cast in progress (component state only), tension runs, slips, early presses, relaxed mode, time spent. Device-local
preferences use `usePref` (section 9). `presence.at` supplies "partner is at this spot": the route path contains it.

### 5.5 Reading safely

Each document goes through `readRecord`, `readTackle`, `readCrate`: wrong `v`, missing `by` or an id that does not match its
content returns `null` and the document is skipped, never deleted.

### 5.6 Later: `rpg-fishing.bait`

```ts
// id newId(); written by the maker, then only marked by the receiver
interface BaitDoc { v: 1; kind: Id; madeBy: MemberId; to: MemberId; note?: Id; at: number; usesLeft: number }
```

---

## 6. Content needed

Content lives in `content/spots.ts`, `content/species.ts`, `content/lines.ts` as typed data. Ids are forever once
shipped. Tone: dry maritime paperwork, affectionate, never at the fish's expense or the player's. All species are
invented, plainly named as if real. No borrowed names, no puns on brands or people, no alcohol, no menace.

### 6.1 Shapes

```ts
interface SpotDef { id: Id; name: string; regionId: Id; needs: string; blurb: string; bycatch: [Id, Id]; oddity: Id }
interface SpeciesDef {
  id: Id; spot: Id; name: string;                       // name ≤ 22 characters
  desc: string;                                         // one line, ≤ 110 characters
  hint: string;                                         // shown while nobody has met it, ≤ 70 characters
  rarity: 'common' | 'uncommon' | 'shy';
  zone: 'near' | 'middle' | 'far'; time: 'early' | 'day' | 'dusk' | 'night' | 'any';
  tell: 'tap' | 'tug' | 'drift' | 'hush'; pattern: 'drifter' | 'darter' | 'sulker' | 'diver'; fight: 1 | 2 | 3 | 4;
  mm: [number, number];
  art: FishArtSpec;                                     // 8.2
}
interface OddityDef { id: Id; spot: Id; name: string; desc: string; hint: string; art: Id; owner: string /* later errand */ }
```

### 6.2 Quantity

| | v1 | Full set (later) |
|---|---|---|
| Spots | 3 | 10 |
| Regular species | 18 (6 per spot) | 53 (6, 6, 6, then 5 per spot) |
| Partner-bait species | 0 | 10 (1 per spot) |
| Oddities | 3 | 10 |

Each spot in v1 has 3 common, 2 uncommon, 1 shy; at least one species per zone; at least two different tells per
zone; all four fights used across the three spots; no two species of one spot share zone, time and tell.

### 6.3 The v1 catalog (binding mechanics; the builder writes the text not given in 6.4)

| Species (id is the kebab-case name) | Spot | Rarity | Zone | Time | Tell | Pattern | Fight | Size mm |
|---|---|---|---|---|---|---|---|---|
| Harbor Dab | bollard-end | common | near | any | tug | drifter | 1 | 140–320 |
| Clerkfish | bollard-end | common | middle | day | tap | darter | 1 | 90–210 |
| Bollard Goby | bollard-end | common | near | dusk | tap | sulker | 1 | 50–120 |
| Ferry Mullet | bollard-end | uncommon | middle | early | drift | drifter | 2 | 280–520 |
| Ropeback Wrasse | bollard-end | uncommon | far | day | tug | sulker | 2 | 220–450 |
| Lamp Whiting | bollard-end | shy | far | night | hush | diver | 3 | 300–610 |
| Kelp Dawdler | shade-pool | common | near | day | drift | drifter | 1 | 110–260 |
| Hedge Blenny | shade-pool | common | middle | any | tap | darter | 2 | 60–140 |
| Moss Perch | shade-pool | common | middle | early | tug | sulker | 1 | 170–340 |
| Ribbon Loach | shade-pool | uncommon | near | dusk | hush | diver | 2 | 200–480 |
| Greenhush Bream | shade-pool | uncommon | far | day | tug | sulker | 3 | 260–500 |
| Deacon Pike | shade-pool | shy | far | early | drift | darter | 4 | 480–940 |
| Murmur Smelt | quiet-jetty | common | near | night | tap | darter | 1 | 70–160 |
| Market Flounder | quiet-jetty | common | middle | dusk | tug | drifter | 2 | 180–400 |
| Whiskered Pout | quiet-jetty | common | near | any | drift | sulker | 2 | 150–330 |
| Lantern Gurnard | quiet-jetty | uncommon | middle | night | hush | diver | 3 | 210–420 |
| Hearsay Herring | quiet-jetty | uncommon | far | dusk | tap | darter | 3 | 190–310 |
| Alderman Eel | quiet-jetty | shy | far | night | hush | sulker | 4 | 600–1180 |

Oddities (pattern `drifter`, fight 1, tell `tug`): Odd Sock (`bollard-end`), Left Gardening Glove
(`shade-pool`), Umbrella Handle (`quiet-jetty`).

By-catch: `bollard-end` `kelp-frond`, `sea-fennel`; `shade-pool` `kelp-frond`, `kettle-moss`; `quiet-jetty`
`salt-plum`, `reed-sugar`. These are ids registered by `rpg-content` 4.7.

### 6.4 Example text

| Entry | `desc` | `hint` |
|---|---|---|
| Harbor Dab | "Flat, calm, and present. The harbor's most reliable resident." | "Lives where you would expect. Close in." |
| Clerkfish | "Inspects the bait twice and files it under lunch." | "Keeps office hours, middle water." |
| Bollard Goby | "Has lived beside the same bollard for years and considers it a career." | "Small. Close to the wall. Out around dusk." |
| Lamp Whiting | "Comes up to check whether the light was left on." | "Far out, after dark, and very quiet about it." |
| Kelp Dawdler | "Was on its way somewhere. Is now on its way with you." | "Sideways, unhurried, near the bank." |
| Deacon Pike | "Long, solemn, and disappointed in the current." | "Early, far, and larger than it sounds." |
| Hearsay Herring | "Heard there was bait. Told everyone. Came alone." | "Follows rumors at dusk. Cast far." |
| Alderman Eel | "Has served on every committee in the Mutterings. Moves accordingly." | "Late, distant, in no rush at all." |
| Odd Sock | "Left foot. Good condition. Somebody has the other one." | "Not a fish. It is quite sure about that." |
| Umbrella Handle | "The rest of the umbrella is pursuing other interests." | "Something here was put down for a moment." |

### 6.5 Status and gone lines (`lines.ts`)

Four variants for each phase in the table of 3.2; six for each gone reason, chosen by `rollInt(seed, K + '.line', 6)`.
Examples, `slipped`: "It had somewhere to be." · "A change of plan, on its side." · "The line is fine. So is the fish."
Examples, `drifted`: "It read the terms and declined." · "Bait returned with thanks."
Example, `ease`: "Eased off. The line is grateful."

### 6.6 Peg remarks (all eight)

`look` "Look at this one." · `for-you` "This one made me think of you." · `serious` "We had a serious talk, this fish and
I." · `soup` "Not for soup. We are friends now." · `size` "The size is official. I checked." · `your-turn` "There are more
where this came from. Come and see." · `calm` "A very good quiet moment, this." · `no-comment` "No comment from the fish."

### 6.7 Checks

`content.test.ts`: every string passes `lintTemplate` and the banned-word list of the overview's section 8; the counts and
distribution rules of 6.2; unique ids; `mm[0] < mm[1]`; every `bycatch` id passes `content.has('material', id)`; every
`regionId` is in `REGION_PALETTES`.

---

## 7. Rewards, notifications, activity-feed moments, stats

| Moment | Call | Limit |
|---|---|---|
| Crate parcels | `rpg.grant`, key `fish.{day}.{memberId}.{k}`, to both heroes | 3 per member per local day |
| First species with both hooks at a spot | `rpgMoments.jointAct('fishing.{spotId}', 'rpg-fishing')` | once per spot, ever |
| First landing ever by a member | `rpgMoments.firstTry('rpg-fishing')` | once per member |
| First landing of a local day, as a finished scene | `rpgMoments.dayDone('rpg-fishing')` when the kit has it (11.4 row 2), called after parcel 1 has settled. Until then **not paid** and not mentioned | once per member per local day |

- **Notifications:** none in v1. Fishing never pushes and never asks. (Later: "{partner} made you some bait" through
  `rpgMoments.tell('gift', …)`.)
- **Activity feed:** one kind only. When all regular species of a spot have been landed by the two of you together:
  `rpgMoments.post('fish-spot', 'The two of you have met everyone at {spot}.', { weight: 2, dedupeKey:
  'rpg.fish-spot.' + spotId, link: rpgLinks.fishing() })`. Single catches do not post.
- **The Yarn:** a regular species' first landing by either partner (no record of it by anyone in my cache) writes
  `rpg.say({ kind: 'fish.first', by: me.id, chapterId: spot.needs, data: { fish: species.name, spot: spot.name } })`. Names, not ids:
  `rpg-chronicle` cannot read this module's content. Two offline phones may each write one; accepted.
- **Stats:** `rpg.fish` through `rpgMoments.bump`, a "we" counter. `rpg-hub` owns the Keystone "Something on the Line"
  that reads it. This module declares no Keystones and **no keepsake set** (11.4 row 1).
- **Registry:** no `todayItem`, no `homeCard`; only `rpg-hub` supplies those.

`feature.ts`: `id: 'rpg-fishing'`, `title: 'Line Fishing'`, `tagline: 'One thumb, one line'`, `icon: '🎣'`, `shelf:
'adventure'`, `models: ['shared-state', 'coop']`, `minutes: [1, 10]`, `soloPlay: 'full'`, `offlineSolo: true`, `needsPartner: false`,
`listed: true`. It is a tile from the start; before `ch1` is tied it opens on the closed state of section 3.

---

## 8. Juice and delight

### 8.1 Motion

- **Cast:** the rod bends with the meter; on release the line whips out in an arc with a slight overshoot; splash
  (`particles.burst('splash')`, 14 pieces).
- **Water:** two ripple bands drift at different speeds; the backdrop's tint follows the time bucket.
- **Reeling:** the line is a curve whose sag is `(100 - T)`; near the top of the band it goes straight and trembles by one
  unit. The fish shadow follows `B` sideways and grows with `P`.
- **Landing:** hitstop 80 ms, splash, the fish swings up on the line and turns once; then the stamp comes down on the card
  ("Entered in the book") with a 2 unit shake. A repeat species gets the swing without the stamp.
- **Shy species, first time:** the whole scene holds still for half a second before the splash.
- **Heroes:** `sit` while waiting, `pull` while reeling, `cheer` on landing. In a partner's presence both heroes sit side by
  side; when either lands something the other one `cheer`s on both phones.
- **Fray** sits on the bollard and is `asleep`; it wakes to `bouncy` for oddities, and is visibly unsurprised by eels.
- After 40 s with no press in `ready`, a gull lands on the rod, looks into the camera, and leaves. Once per visit.

### 8.2 Fish art

`FishArt` draws one SVG from a small spec, used at 48, 96 and 240 px; the canvas shadow uses the same body path.

```ts
interface FishArtSpec {
  body: 'flat' | 'round' | 'long' | 'slim' | 'eel' | 'boxy';
  tail: 'fan' | 'fork' | 'ribbon' | 'none'; fin: 'low' | 'sail' | 'spines' | 'none';
  mark: 'plain' | 'bars' | 'spots' | 'rope' | 'lamp' | 'moss'; face: 'level' | 'stern' | 'surprised' | 'sleepy';
  a: string; b: string;     // from the region's palette, darkened outline INK
  extra?: 'whiskers' | 'brow' | 'collar';
}
```

Silhouette = the same shape filled with `ink-3`, no inner detail. Oddities are three hand-written SVGs. No two species may
share `body`, `tail` and `mark`.

### 8.3 Sound and haptics (all through `sfx`, `rpgSfx`, `haptics`)

| Event | Sound | Haptic |
|---|---|---|
| Release | `tone` 700 → 300 Hz slide, 0.18 s | light |
| Splash | `sfx.play('splash')`, else noise-like short tone at 180 Hz | light |
| Tell | see 4.4 | see 4.4 |
| Take | two-note drop 520 → 260 Hz | strong double |
| Winding inside the band | soft tick, at most one every 120 ms, pitch rising with `P` | none |
| Needle leaves the band | one low or high note, at most once per 600 ms | light |
| Ease | descending slide | medium |
| Landed | three-note rise; a fourth note if it is new for the pair | success |
| Slipped | one soft falling note, quiet | none |

Haptic words map to `haptics.light()`, `.medium()` and `.success()`; "strong double" is `haptics.pattern([28, 60, 28])`.

Many phones give no vibration, so no cue is haptic only. Every cue also has its bobber movement and its status text.

---

## 9. Accessibility and settings

Settings sheet "Fishing settings", all device-local through `usePref('rpg-fishing.*')`:

| Setting | Values, default | Effect |
|---|---|---|
| Relaxed line | off | 4.11. Text: "A wider band, and nothing slips away." |
| Tap instead of hold | off | One tap casts to the middle; while reeling, a tap switches between winding and easing |
| Thumb side | right (left) | moves the gauge to the other side |
| Size in | from the phone's language: inches for `en-US`, else cm | cm with one decimal; inches with one decimal |
| Calm water | follows reduced motion | see below |

- After two `slipped` in a row the gone line adds a text button "Try a relaxed line", at most once per visit. It never
  appears as advice about skill.
- **Reduced motion:** no shake, no hitstop, no swing (cross-fade), no line tremble, ripples still, bobber tells keep their
  movement at half size because they are the game. The gauge is unaffected.
- **Not color alone:** the band is hatched and outlined, needle position is worded ("Tight", "Slack"), hooks differ in shape.
- **Screen reader:** the canvas has `label="Fishing line"`; the thumb area is a real button whose name is the current verb; the
  status strip is a polite live region with at most one update per second. Relaxed line and "Tap instead of hold" make the
  game playable from it: one press casts, the rest completes by itself.
- **Keyboard:** Space or Enter is the thumb.
- All targets at least 44 px; text at least 14 px on the canvas at 360 px width; both themes; the scene uses its own water
  colors, the DOM around it semantic tokens.
- Sound and haptics follow the app-wide switches. Fishing is fully playable without either.

---

## 10. Acceptance checklist

1. With `linesTied: ['ch0']` every fishing route shows the closed state and links to the hub; with `['ch0','ch1']` two spots
   are open and The Quiet Jetty shows "Opens when The Mutterings is tied." (or the region's label).
2. A member with no records casts once at The Bollard End and lands a Harbor Dab with a single long press and ordinary
   holding; it cannot slip.
3. From opening a spot to the first landing takes under 30 seconds for that first cast.
4. The whole loop is playable with one thumb anywhere on the lower screen, at 360 × 640, with no scrolling and no page
   zoom, text selection or context menu on a long press.
5. Unit test: over 20,000 casts at each hour of the day and each zone, every regular species of each spot is picked at least
   once, and no member goes more than 12 regular landings without a new species while one is left.
6. Unit test: the reel simulation reproduces 4.5: steady thumb loses under 1 percent of any grade; average thumb under
   3 percent of grade 1–2 and under 12 percent of grade 4.
7. Unit test: in relaxed mode, every species is landed with zero input after the cast, within 32 s of reeling.
8. Holding the thumb down for the entire reel never lands a normal-mode fish and never loses it either.
9. Relaxed and normal mode give identical species and size for the same `castId`.
10. **Two phones:** A lands a Clerkfish; within two seconds B's book shows the page with "First landed by {A's hero}". B lands
    one; both phones show crossed hooks and both sizes, mine first on each phone, with no comparison mark.
11. **Two phones, joint act:** after step 10 each member has exactly one Pearl half recorded under `joint.fishing.bollard-end`;
    a second shared species there adds none.
12. **Two phones, offline:** both go offline and each lands a species new to the pair. After reconnecting, both books agree on
    who was first, `n` is 1 for each, and nothing is lost.
13. Six landings offline, then a reload, then signal: exactly three grants arrive, both heroes hold 5 ingredients more, and a
    second phone of the same member adds none.
14. The seventh landing of a day adds to the book and sizes but not to the crate.
15. Hiding the app while reeling pauses; returning shows "Resume" and the fish is still on.
16. A remark pinned by A appears on A's peg on B's phone; pinning another replaces it.
17. When both phones are at the same spot, each shows the second bobber; it disappears within two seconds of the partner
    navigating away.
18. No string contains a banned word, a time since anyone was here, or a per-partner total; `content.test.ts` proves the first.
19. Reduced motion, both themes, left thumb, keyboard and screen reader paths of section 9 work.
20. The reel holds 60 fps on a mid-range phone (4× CPU throttle in the browser: no frame above 24 ms on average over 10 s) and
    allocates nothing per step.
21. `node scripts/check.mjs rpg-fishing` and `node scripts/play.mjs rpg-fishing` pass.

---

## 11. Build notes

### 11.1 v1 (must-have)

One-thumb loop with all four tells and four patterns · three spots, 18 species, 3 oddities · the Catch Book with first landed,
best per member and both hooks · relaxed line and tap-instead-of-hold · offline play with the day's crate · pegs and remarks ·
second bobber from presence · joint act per spot.

Cut order if time runs short: gull, second bobber, pegs. Never cut relaxed mode, offline play or the tests.

### 11.2 Later

- **Two on one line.** Entry "Fish together" on a spot when the partner is at it too. `useLiveSession({ feature:
  'rpg-fishing', … })` with its ready check and countdown; the session's host is the only writer. One **reels** (T as in 4.5),
  the other **steadies**: holding narrows the band's speed to 60 percent but drains a grip meter (3 s, refills in 4 s), so
  they alternate by talking. Roles swap after each fish. Eligible fish are the spot's own at 1.5 × size range, grade 4.
  A drop turns it into a normal solo reel (`onDrop: 'solo'`). Both members get a record with the same `castId`. The first one is
  `jointAct('fishing.pair', …)`.
- **Partner bait.** Ten species that only bite on bait made and given by the partner (`rpg-fishing.bait`, 5.6). Made in
  `rpg-galley`. One bait covers 3 casts; a cast that lands nothing gives its use back. Silhouettes of these species stay out of the
  book until the member first receives bait, so nobody is shown a gap that the partner is responsible for.
- **Oddity errands.** Returning each Left-Behind to its `owner` through `rpg-quests`.
- **Seven more spots** with their 35 regular species, 7 oddities; content only.

### 11.3 Files and tests

```
feature.ts            App.tsx (gate, routes)      README.md        e2e.play.mjs
logic/tuning.ts       logic/cast.ts (4.2–4.4, 4.7)      logic/reel.ts (4.5, 4.6, 4.11; mutable state, no allocation)
logic/phases.ts (state machine of 3.2)      logic/land.ts (4.8, builds the batch)      logic/book.ts (4.9, 4.10, readers of 5.5)
content/spots.ts      content/species.ts      content/lines.ts
ui/Quay.tsx  ui/Water.tsx (canvas)  ui/drawWater.ts  ui/LandingCard.tsx  ui/Book.tsx  ui/Page.tsx  ui/SettingsSheet.tsx
ui/FishArt.tsx        ui/RemarkSheet.tsx          state/useFishing.ts (collections, settle, joint acts)
```

`phases.ts` and `reel.ts` take input and a step, and return or mutate plain state; `Water.tsx` only draws and forwards presses.

Unit tests: `cast` (weights, promise, oddity rule, buckets at hours 4, 5, 9, 10, 16, 17, 20, 21), `reel` (each pattern's bounds,
ease, slip, tie, relaxed bound, the three simulated thumbs with 500 runs each), `phases` (early press, two passed windows, cancel,
hold carried into landing), `land` (parcels at 1, 3, 6; first/best; double call), `book` (ties, repair from `recent`, unknown
species), `content` (6.7), settle against `rpg-save/testing` (offline, duplicate key, two phones).

`e2e.play.mjs`: seed a campaign with `linesTied: ['ch0','ch1']`; use a dev-only hook `window.__fishing.advance(steps, held)` built on
`handle.loop.advance` to reel deterministically; run checklist items 10, 12, 13 and 16. The hook exists only when `import.meta.env.DEV`.

### 11.4 Where the sources disagree, and requests

File each request as `docs/requests/rpg-fishing--<topic>.md`. None blocks v1.

| # | Point | Settled as | Request |
|---|---|---|---|
| 1 | Brief: the ledger is "registered as a keepsake set". Keepsake sets hold 6 to 8 items won by a draw, and `rpg-hub` settled on "no sets" | The Catch Book is this module's own page; no set is defined | none |
| 2 | Brief: the first session of a local day counts as a finished scene. `rpgMoments.nodeDone` needs a run receipt, and fishing has no run | Not paid and not mentioned in the interface until the call exists. The crate's 5 XP stands in | `rpg-save`: `rpgMoments.dayDone(moduleId)`, exactly as in `rpg-lodge` 11.4, S2 |
| 3 | Brief: fish are ingredients for the galley. `rpg-content` registers no fish material, and `rpg-galley` 4.11 keeps fish for later (any material id starting `fish-` is one pot letter) | The crate pays registered ingredients as "by-catch"; fish themselves go back in the water | Later, with the galley: `rpg-content` adds `fish-small`, `fish-flat`, `fish-large`. If `content.has('material', id)` for one, replace the second by-catch entry with it |
| 4 | Brief: catches count toward Odd Jobs. Neither the engine's nor `rpg-content`'s goal union has a fishing goal | `rpg.fish` is bumped on every regular landing, and `rpg-quests` already counts it | `rpg-engine`, `rpg-content`: `{ k: 'fish' }` (the same request as `rpg-quests` C3) |
| 5 | Brief: a first joint catch is a joint act, meant for live mode | v1 has no live mode, so it is the first species both have landed, once per spot | none |
| 6 | Brief: 6 to 8 species per island and about 60 in all | 6 per spot in v1; 5 plus one partner-bait species for the later seven; 63 fish in total | none |
| 7 | `YARN_KINDS` has no kind for a first landing | Written anyway; `rpg-chronicle` has lines for `fish.first` | `rpg-save`: list it (`rpg-chronicle` R7) |

### 11.5 Risks

- **Feel is everything.** Build `reel.ts` with its simulated thumbs first, then a bare canvas with gauge and bobber, and play it on
  a phone before any art. Change numbers only in `tuning.ts` and re-run the simulation.
- **Long presses on phones** trigger selection, callouts and scrolling: `touch-action: none`, `user-select: none` and a prevented
  context menu on the canvas and the thumb button.
- **Batch and kit calls are separate writes.** If the app closes between them, the record is safe and the codex entry is repaired on the
  next visit; one `rpg.fish` count may be short. Accepted.
- **Receipts:** at most 6 per day for the pair, slimmed by `rpg-save` after 30 days only for run receipts. Tell its owner if grants need
  the same treatment.
- **`rpg-save` API drift:** all calls to it are in `state/useFishing.ts`, so a changed signature is one file's work.

### 11.6 Changes

1. The manifest was not valid: `models` is now `['shared-state', 'coop']`, `minutes` a pair, and the feature is `listed` (7).
2. `fish.first` is always written, with names instead of ids (7).
3. The daily scene reward is `rpgMoments.dayDone('rpg-fishing')` once the kit has it (7, 11.4 row 2).
4. Future fish materials start with `fish-`, as `rpg-galley` expects (11.4 row 3).
