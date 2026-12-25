# rpg-gear — Kitbag and Workbench

Kind: feature · Size: L · Priority: 1 · Build wave: 2
Depends on: `rpg-engine`, `rpg-content`, `rpg-save`, `rpg-art`, `rpg-ui`
Code: `src/features/rpg-gear/` · Route: `/f/rpg-gear` · Collections: `rpg-gear.*`

Read with `docs/BRIEF.md`, `docs/PLATFORM.md` and `docs/specs/rpg/_overview.md` (vocabulary: section 2.2).
Items and materials live in `rpg-save`; this module is their screens. Kit calls use the signatures of
`rpg-save.md`, `rpg-ui.md`, `rpg-art.md`, `rpg-content.md` and `rpg-engine.md`. Where those five disagree with
each other, section 11.4 names the disagreement and the one adapter file that absorbs it.

**Two releases.** v1 is everything not marked **(R2)**. Parts marked **(R2)** (two-key crafts, Storied recipes,
packing presets) are specified here so that v1 data and layout already fit them. v1 shows
no button, tab or teaser for an R2 part.

---

## 1. Summary and fantasy

The Kitbag is where the two of you find out what the sea left you. Brown-paper parcels wait with a tag saying who
picked them up; inside is a Scarf of Reasonable Warmth, or half of something whose other half is in your
partner's bag. You wear four modest things, mend them up at the Workbench, turn spares into rope and glass, and
wrap the good ones for each other with a note that stays on the item for the rest of the campaign.

It is built for two because loot is never contested. Everything is rolled for each hero separately, so the only
question left is the pleasant one: "would this suit you better?"

- **First thirty seconds.** Tap Kitbag. A parcel wobbles: "Mo picked this up for you." Tug the string, the paper
  falls open, a dry line of item text appears, tap "Wear it", and your Tender is wearing it.
- **After a month.** You are reading an old gift note off the back of a worn oar, one half short of a Twin pair,
  and deciding whether your Soaked lasting a round longer is worth more than a bit of Poise, because Mo cashes
  Soaked.

---

## 2. Modes and two-player model

Model: **shared-state co-op with gifts**. No turns, no host, no competition. Each hero owns a bag; both bags are
visible to both partners; only the owner can change what is in one.

### 2.1 What each partner sees and does

| Situation | Partner A | Partner B |
|---|---|---|
| Loot rolls while B is away | A saw both heroes' drops in the run's `RewardSummary` | On next visit B's bag has a parcel tagged "A picked this up for you" |
| A wraps a gift with a note | Item leaves A's bag; A sees "Wrapped and on its way" | One `partner`-class notice. A gift parcel in the New tray; the note shows when it opens |
| Both are in the Kitbag | A sends a gift | B's parcel drops into the tray within about a second, with a soft `pop` |
| A gives 4 spare line | A's ledger goes down by 4 | B's goes up by 4; a small bundle waits in the New tray |
| A wears a Twin half while B wears the other | Twin ceremony plays now | Twin ceremony plays on B's next Kitbag visit, once |
| A looks at B's bag | Read-only: worn gear, everything owned, "Suits B" hints, B's materials | Nothing is sent, shown or recorded |
| **(R2)** A starts a two-key craft | A's half is paid; the craft sits on the Bench, "one key in" | One `turn` notice; "Room for your half" on Bag and Bench until B adds it or A takes it back |

### 2.2 Sync rules

1. **Every change to an item or a material is an `rpg-save` transaction** (`equip`, `gift`, `breakDown`, `upgrade`,
   `exchange`, `spendMaterials`, `grant`; R2: `pledge`, `addHalf`, `cancelPledge`). They are compare-and-set or
   receipt-guarded inside the kit, safe to call twice, and need a connection. This module never writes to an
   `rpg-save.*` collection itself.
2. **Not optimistic.** Because these calls wait for the server, the pressed button shows `loading`, all other
   change buttons on that screen are disabled until it settles, and the screen updates from the live hooks, not
   from a local guess.
3. **Ownership prevents races.** Only the owner may act on an item and only a member's own materials are ever
   spent, so the two phones never contend for one document. The remaining race is one member on two devices; the
   loser gets `RpgError('stale')` or `'not-yours'` and sees the refreshed screen.
4. **This module's own documents** (section 5) are plain optimistic writes with a single writer each (one
   exception: the recipient deletes a delivered bundle).
5. **Private:** `rpg-gear.seen/{memberId}` (what I have opened, pinned and celebrated). The partner can never see
   whether a gift has been unwrapped yet.
6. **Channels:** none. Presence is not read here except through kit hooks. A gift arriving live is just the
   items collection updating.

### 2.3 When the partner is away, or there is no partner yet

| Case | Behaviour |
|---|---|
| Partner offline or away | Everything works, including gifting and giving materials; they land when the partner opens the app |
| Partner has not joined (`usePartner() === null`) | Whole module works solo. The "Mine / Partner" switch is hidden. "Wrap as a gift" and "Give" open a `Sheet` holding the UI kit's `PartnerGate` |
| Partner joined but has no Tender (`useParty().fray`) | Same as above, but the sheet says "{partner} needs a Tender first. This will keep." The kit would refuse the gift anyway |
| I am offline | All reading works from cache. A banner: "Browsing only until the signal is back. Nothing is lost." Change buttons are disabled. Pins, opened marks and the packing list still work (plain writes) |
| I have no Tender | `RpgNotice kind="no-hero"`, action opens `rpgLinks.hero()` |
| No campaign | `RpgGate whenNone`: a `RpgScreen` with `EmptyState` "The bag comes with the job" and a button to `rpgLinks.hub()` |

---

## 3. Screens and flows

### 3.1 Manifest, routes, frame

```ts
export default defineFeature({
  id: 'rpg-gear', title: 'Kitbag', tagline: 'What you found, what it does', icon: '🎒',
  load: () => import('./App'), listed: false, order: 40, status: 'ready', needsPartner: false,
  shelf: 'adventure', models: ['shared-state', 'coop'], minutes: [1, 5], soloPlay: 'full',
  keywords: ['gear', 'loot', 'gift', 'workbench', 'craft', 'inventory'],
});
```

| Path | Screen | Notes |
|---|---|---|
| `/` | Bag | `rpgLinks.gear()` |
| `/slot/:slot` | Bag filtered to one slot | `tool`, `garb`, `charm`, `memento`; anything else redirects to `/` |
| `/partner` | The partner's bag, read-only | redirects to `/` when there is no partner Tender |
| `/item/:uid` | Item detail | `rpgLinks.gear(uid)`; also the target of gift notices |
| `/tidy` | Break down spares | |
| `/bench` | Workbench | |
| `/bench/:recipeId` | One recipe | |
| `/stores` | Materials and supplies | |

`App` renders `<RpgGate whenNone={…}>`, then loads content: `useContent(ids)` with `ids` = every
`manifest.chapters` entry that is `available` and whose `index` is at most the current chapter's. If that returns
`missing`, it falls back to `useContent([])` (core only) and unresolvable items use the stand-in of 4.11.
Loading: `RpgNotice kind="loading"`. Core itself missing: `RpgNotice` `offline` or `error` with `retry`.

All screens use `RpgScreen` with `party` and `names`, back to `rpgLinks.hub()` from the three root screens. The
sticky footer on `/`, `/bench` and `/stores` is a three-way `SegmentedControl`: **Bag · Bench · Stores**
(`nav.go(path, { replace: true })`).

### 3.2 Bag (`/`)

Top to bottom at 360 px:

1. **Whose bag:** `SegmentedControl` "Mine / {partner's Tender name}" (hidden without a partner Tender).
2. **Worn panel:** `HeroFigure` 168 px (`gearArt` from the worn tool, garb and charm; pose `idle`), with two slot
   tiles on each side: Tool and Garb left, Charm and Memento right, 64 px each. A worn tile shows `ItemIcon`; an
   empty one shows `SlotGlyph` and the word "Empty". Tap a worn tile → item detail; an empty tile → `/slot/:slot`.
3. **Stat strip:** Poise, Power, Ward from `useParty().stats(me)`, one row, tabular numerals. If its `twinActive`
   lists a Twin, a line under it: two-ring glyph and "{Twin name}: {bonus sentence}". If its `cherished` is true, the
   line of 4.13.
4. **New tray** (only when 4.2 yields something): `Card` "New in the bag", a horizontal row of parcels, 72 px.
   With 4 or more, a ghost button "Open all".
5. **Tidy card** (only when 4.6 says so): "{n} spares could be rope and glass by now." → `/tidy`. Dismissible for
   the local day (device-local).
6. **Slot chips:** All, Tool, Garb, Charm, Memento, each with a count; tap filters in place and replaces the route.
   A "Sort and filter" `IconButton` opens a sheet: sort by *Newest* (default), *Strength* (4.1), *Item level*;
   filters *Has a trait*, *Twin halves*, *Gifts*, *Kept*. Choices persist device-locally.
7. **Grid:** 4 columns, 8 px gaps, cells 76 px. A cell is one button: `ItemIcon` 48 px with frame, pips and Twin
   mark, and at most one corner badge by priority: worn (check), new (dot), gift (ribbon), kept (pin). Accessible
   name: "Second-Best Oar plus 2, Fine Tool, power plus 5, worn".

Empty states: no items at all → "An honest, empty bag. The next cache will see to it." with a button "Back to the
map" (`rpgLinks.expedition()`); a filter with no hits → "Nothing like that in here yet." and "Show everything".

**Partner's bag** (`/partner`): the same layout from `useParty().partner` and `useItems({ ownerId: partner.id })`, with
no New tray, no Tidy card, no badges except worn and gift, and the subtitle "Having a look. {partner} does the
packing." The New tray's contents are private, so nothing here hints that a parcel is unopened.

### 3.3 Parcels and unwrapping

Three parcel looks: **found for you** (brown paper, string), **gift** (coloured paper in the giver's Tender
`palette.accent`, a ribbon, tag "From {giver}"), **bundle** (a small hank of rope, for given materials).

Tap a parcel → full-screen `Dialog`:

1. The parcel, centred, with its tag. Found: "{finder} picked this up for you." Gift: "From {giver}, with a note" or
   "From {giver}". The instruction "Tug the string" is a real button covering the parcel.
2. Unwrap, 700 ms (section 8). Skippable by tapping.
3. `ItemCard` with `compareTo` = what is worn in that slot. For a gift, the note is set above the card in
   `font-display` on a paper scrap. Buttons: primary **"Wear it"**, secondary **"Into the bag"**.
4. If the tray holds more, a small "Next parcel ({n})" replaces "Into the bag" after either choice.

The item counts as opened at step 2, so closing the app mid-animation never loses anything. A bundle shows
"{giver} left you 4 spare line." and one button "Lovely". "Open all" skips the ceremony and lists every new item
as `ItemCard compact` rows, gifts first with notes shown, then marks all opened.

Deep link to an unopened item runs the ceremony first, then rests on the item detail.

### 3.4 Item detail (`/item/:uid`)

1. **Header card:** `ItemCard` (full), `statValue = itemStatPct(item)`, `ownerLine` from 4.9.
2. **Gift note**, when present, on its paper scrap: "From {giver}: “…”".
3. **Compare block** (mine, not worn): `ItemCard` compare columns against the worn item, then the *difference
   lines* of 4.3 ("Poise 186 → 191"). The figure beside it "tries on" the item: `HeroFigure` 112 px with the
   candidate's art. Slot empty: heading "Nothing worn here yet" and the difference lines only.
4. **Trait and Twin block:** trait name and sentence. For a Twin half: the other half's icon and name, who has it
   ("in {partner's} bag", "worn by {partner}", "also in your bag", "still out there"), the bonus sentence, and its
   state: "Awake" or "Wakes when each of you wears one half."
5. **Same haul** (4.9): "Found the same time: {partner} got the Spare Button."
6. **Hints**, at most one: "Suits {partner}" when `base.callings` includes the partner's Calling and not mine.
7. **Actions.** Primary in the footer: **"Wear it"** or, when worn, **"Take it off"**. Below, a row of secondary
   buttons: **Mend up** (3.6), **Wrap as a gift** (3.5), **Break down** (3.7), and a **Keep** toggle (pin).

Partner's item: parts 1, 2, 4, 5 only. The note is shown on both sides; its author may re-read it.
Unknown or departed `uid`: "This one has moved on." with "Back to the bag". If I gifted it away while looking, the
screen switches to the partner's read-only view.

While a battle run is open (`useExpedition()?.openRunId` with `useRun(id)?.battle`), "Wear it" and "Take it off" carry
the helper line "The untangling in progress keeps what it started with."

### 3.5 Wrap as a gift

`Sheet` titled "For {partner}":

- `ItemCard compact`, then **"On {partner's Tender}"**: difference lines of 4.3 computed for the partner's hero, or
  "Nothing worn in that slot yet."
- `TextArea` "A note, if you like", 140 characters, live counter from 100. Under it three tappable starters from the
  bank in 6.2, picked by `hash32(uid + shuffleCount) % n`, with "Another three". A starter fills the field and
  stays editable.
- Warnings, each one line, never blocking: worn ("You are wearing this. It comes off when it is wrapped."); Twin
  half whose other half the partner owns ("Then both halves would be in one bag. Twins like one each."); already a
  gift ("This came from {partner}. A new note replaces the old one.").
- Primary **"Tie the ribbon"** → `rpg.gift(uid, note)`. On success: ribbon animation, toast "Wrapped and on its
  way.", back to the bag. On error the sheet stays open with the note intact.

Drafted notes survive closing the sheet (device-local, keyed by uid, cleared on send).

### 3.6 Workbench (`/bench`)

1. **Bench line:** one line of Bosun Thistle (text only; 6.3) and "Workbench level {n}". If
   `getFeature('rpg-lodge')` exists, the level is a link to `rpgLinks.lodge('workbench')`.
2. **On the bench:** my four worn items as rows: icon, name, next step ("+2 → +3"), cost chips, and a chevron. An
   empty slot gives no row. "Something from the bag" opens a picker with the other items.
3. **Make something:** one-key recipes (`kind: 'craft'`, `station: 'workbench'`, with a `cost`) as rows, sorted affordable first, then by slot, then name. A row: result
   icon in a Fine frame, name, slot, cost chips (`MaterialIcon`, "have / need"; short ones show a hollow dot and
   "2 more"). A recipe whose `requires` flag is unset is a silhouette: parcel icon, "Something not yet written
   down", no cost, not pressable.
4. **(R2) For two keys:** open crafts first, then Storied recipes and "+4 / +5".

**Mend-up sheet** (from here or item detail): the item before and after side by side ("power +5" → "power +6"), the
difference lines of 4.3 if worn, cost chips, primary **"Mend it up"**. Outcomes: `true` → pip animation, toast "+3. As
good as one pair of paws can make it." at +3, otherwise "+{n}. Sturdier already."; `false` → cost chips shake
once and "Not quite enough in the Kitbag yet."; Workbench too low → the button is replaced by "Needs Workbench
level {n}" and, if the lodge exists, a link. At +3 in v1 the sheet shows only "As good as one pair of paws can
make it."

**Recipe screen** (`/bench/:recipeId`): result icon and item text, slot, exact stat line it will have at the current
party level, "About one in three turn out with a trait" plus the possible traits, cost with where each material
tends to come from (`material.desc`), primary **"Make it"**. Success plays the same reveal as a parcel (paper
replaced by a cloth pulled off the bench) and offers "Wear it" / "Into the bag" / "Wrap as a gift".

### 3.7 Tidy (`/tidy`)

A checklist of `ItemCard compact` rows. **Suggested** (4.6) are pre-ticked; **Everything else that can go** is a
collapsed section, unticked. Items that cannot be broken down are not listed; a footnote says "Twin halves and
Storied things always stay."

Footer: running total ("Gives 9 spare line, 2 tumbled glass") and **"Break down {n}"**, at most 12 at a time (more
ticks are refused with "A dozen at a time is plenty."). One `confirmDialog`: "Turn {n} things into materials? This
one cannot be undone." If a gift is ticked, the dialog names it: "The Lucky Bailer was a gift. Its note goes too."

Items are processed one after another with a counter "3 of 7". A `not-yours`, `not-found` or `stale` result skips
that item; `offline` stops the batch. The result sheet lists what was gained and, if any were skipped, "{k} stayed
in the bag." Single break-down from item detail uses the same dialog and result sheet.

Empty: "Nothing spare. A well-kept bag." with "Back to the bag".

### 3.8 Stores (`/stores`)

**Materials.** Three groups from `materialClass` (11.4): Materials (always four rows, zeros included), Ingredients and
Supplies (rows with a count above zero in either bag). A row: `MaterialIcon`, name, "You 12", "{partner} 5". Tap →
`Sheet`: description, both counts, `Stepper` (1 to my stock, at most 99) with "Half" and "All", primary **"Give {n} to
{partner}"**. Success: rope-hank animation, toast "Left in {partner's} bag."

An unfinished delivery (4.8) shows one line at the top: "4 spare line on the way to {partner}."

**Packing.** `Card` "Packed for the next expedition": three slots. Tap a slot → sheet of owned supplies with their buff
sentence; choosing one fills the slot; "Leave it empty" clears it. The same supply may fill several slots up to my
stock. Under it, "Aboard now" lists `useExpedition()?.supplies` read-only when an expedition is active. No
supplies owned: "True words, sturdy patches and such turn up when Loose Ends settle."

Packing here is a **list, not a purchase**: nothing is spent until the expedition loads it (4.10).

### 3.9 Twin ceremony

Over any Bag or item screen, once per member per Twin: both `HeroFigure`s side by side, each half's icon rising from
its owner, meeting in the middle, two rings locking, then the Twin's name, `line` and bonus sentence. "Onward"
closes. 1,600 ms, skippable; shown as a still card in reduced motion.

### 3.10 (R2) Two-key crafts

- **Starting** (+4, +5, or a Storied recipe): the sheet shows two columns, "Your half" and "{partner's} half", with
  costs and both stocks. Primary **"Put my half in"** needs only my stock. Copy: "Your half waits on the Bench for as
  long as it takes."
- **Shared tray** on Bag and Bench. Starter's view: the piece with one glowing keyhole, "Room for {partner's} half",
  secondary "Take my half back". Partner's view: "{starter} left you a keyhole", the finished piece, costs as
  have / need, primary **"Add my half"**; if short, the button becomes "2 more ember salt" (disabled) and the sheet
  links to Stores.
- **Finishing:** two keys turn, the piece is revealed on the finishing phone with the reward chips from
  `rpgMoments.jointAct`. The starter sees the same reveal on the next visit, once. The item reads "Made by {a}
  and {b}" from then on.

### 3.11 Errors

Every rejected transaction shows `rpgErrorLine(reason)` as a toast, except where this section says otherwise.
`needs-update` is handled by `RpgGate`. No error clears typed text or ticks. A thrown non-`RpgError` shows "A line
slipped. Give it another tug." and logs in dev.

---

## 4. Rules and mechanics

Numbers marked *content* are owned by `rpg-content` (its 4.8 and 4.9) and repeated only so tests can be written.
Never hard-code them in screens: read them through `adapt.ts` (11.4).

### 4.1 Items

- Four slots, one item each: Tool, Garb, Charm, Memento.
- One stat line (`poise`, `power` or `ward`, in percent points) and at most one trait. `itemStatPct(item)` from
  `rpg-engine` is the only source for the shown value; it includes upgrades.
- Rarity 0 to 3: Common (never a trait), Fine (35 percent), Rare (always), Storied (its fixed trait) *(content)*.
- Values are stored as rolled. This module never re-rolls, rounds or rewrites a stored value.
- **No find-more-loot effect exists** anywhere, and no screen ranks items by a single score. *Strength* sorting is
  `itemStatPct` descending, ties by rarity descending, then `uid` descending; it says nothing about traits, so
  there is deliberately no "wear the best" button.

### 4.2 New tray

```
openable(me) =
  items   where ownerId == me and uid not in seen.uids
  bundles where to == me and state == 'sent'
kindOf(item) = 'gift'   if giftedBy exists and giftedBy != me
             | 'found'  if foundBy != me
             | 'plain'  otherwise
```

- `gift` and `found` items appear in the tray as parcels. `plain` ones (I was there when they dropped, or I made
  them) only get the "new" dot in the grid, and are marked seen when their detail opens or when I leave the Bag
  after they were on screen.
- Order: gifts, bundles, found; newest `foundAt` first inside each (gifts by `uid`, since a gift keeps its original
  `foundAt`).
- Opening marks `seen.uids[uid] = 1`. Successfully gifting an item away removes my mark, so if it ever comes back it
  is a parcel again.
- A worn item is never new. Equipping marks it seen.
- **Pruning:** once per mount, when the campaign is `ready` and `useItems({ ownerId: me })` is not empty, marks for uids
  I no longer own are removed. Never prune from an empty list (it may just be a cold cache).

### 4.3 Compare: the difference lines

`whatIf(hero, level, worn, candidate, knacks, partnerWorn, c)`:

1. `before = deriveStats(hero, level, wornItems, knacks, c, partnerWorn)`.
2. `after` = the same with the candidate replacing whatever is in its slot (or, for "Take it off", removed; for a
   mend-up, the same item with `plus + 1`).
3. For each of `maxPoise`, `power`, `ward`: if `after != before`, one line "{label} {before} → {after}" with an up or
   down arrow and the signed difference. Order: Poise, Power, Ward.
4. If all three are equal but `itemStatPct` differs, one line: "A small one at this level. It grows as you do."
   This happens often early on: at level 9 a hero has 26 ward, and 3 percent of that floors to nothing.
5. If everything is equal: "Even on numbers."

Traits are never turned into numbers: `ItemCard` shows "Gains" and "Gives up".

### 4.4 Wearing

`rpg.equip(slot, uid)`; taking off is `rpg.equip(slot, null)`. Replacing is one call. Allowed at any time, free, no
cooldown, in or out of an expedition. Open battles keep their snapshot.

### 4.5 Mending up (+1 to +3)

Costs *(content)*, multiplied by `[1, 1, 2, 3][rarity]`; each step adds 1 percent point to the stat line:

| Step | Common, Fine | Rare | Storied | Workbench |
|---|---|---|---|---|
| +1 | 3 spare line | 6 | 9 | 1 |
| +2 | 5 spare line, 1 tumbled glass | 10, 2 | 15, 3 | 1 |
| +3 | 6 spare line, 3 tumbled glass, 1 weathered plank | 12, 6, 2 | 18, 9, 3 | 2 |

One step per call. Never fails by chance, never lowers anything. `useStations().workbench.level` is 1 until
`rpg-lodge` exists, so **+3 is unreachable in play until then**; the row still says "Needs Workbench level 2", and
the test seeds a station to prove it works.

### 4.6 Breaking down

Yield *(content)*: Common 2 spare line; Fine 3 spare line, 1 tumbled glass; Rare 4 spare line, 2 tumbled glass, 1
weathered plank; plus half, floored per material on the total, of what its upgrades cost. Test vectors: Fine +2 →
7 spare line, 1 glass. Rare +3 → 18 spare line, 6 glass, 2 plank. Read it from the engine's `breakdownYield`.

**Workbench level 5** (promised by the lodge): one extra spare line per item taken apart. The kit's `breakDown` does not
know about stations, so after each `breakDown` that succeeded this module calls
`rpg.grant({ mats: { 'spare-line': 1 } }, 'bench5.' + uid, { to: me.id })`. Shown totals include it. If the app closes between
the two calls that one piece of line is lost; accepted.

**Cannot be broken down:** worn items, Storied items, `keep` items (all Twin halves), and (R2) an item in an open craft.

**Suggested as spare** when *all* hold: it can be broken down; Common or Fine; `plus == 0`; not kept, not new, not a
gift, no `craftedBy`, not an Origin starter; and another item I own **covers** it. B covers A when: same slot, same
stat id, `itemStatPct(B) >= itemStatPct(A)`, A has no trait or B has the same trait, and, if the percentages are
equal, B has a trait where A has none, or both match and `B.uid < A.uid`. Because covering is a strict ordering, the
best of each group is never suggested.

**Capacity is a nudge, not a wall.** `CAPACITY = 60` items per hero, worn included.

| Items owned | Effect |
|---|---|
| under 45 | no Tidy card |
| 45 to 59 | Tidy card if there is at least 1 suggestion |
| 60 or more | Tidy card always, worded "The bag is at a jaunty angle. Nothing will fall out." |

Loot, gifts and crafts always arrive. Nothing is ever refused, sold or removed because the bag is full.

### 4.7 Making things (one key)

1. A recipe is **known** when it has no `requires`, or its flag is above 0 in any chapter's `useFlags`. It is
   **ready** when known, my stock covers `cost`, and the Workbench level is at least `stationLevel`.
2. Result: one item for me, `resultBaseId` and `resultRarity` (default Fine) from the recipe, `ilvl` = current party level.
3. Rolling: `seed = { ...rollItem(baseId, rarity, ilvl, campaign.seed, 'craft.' + key, c), craftedBy: [me.id] }` with the
   engine's `rollItem`, which applies the same stat and trait rules as a drop. No dice of our own. The bundle is
   `{ items: [seed] }`.
4. `key = newId()` is made when the recipe screen opens and kept until a success, so a retry after a dropped
   connection returns the first result and cannot pay twice or re-roll.
5. `rpg.exchange({ key, cost, bundle, to: 'me' })`. `null` means short on materials.
6. After success: `rpg.discover('recipe', recipeId)`. The row then wears a small "made" stamp.

### 4.8 Giving materials

`rpg-save` has no single call that moves materials between partners, so a delivery is a two-step saga with a journal.
Both steps are idempotent by key, so it can be resumed from any point.

```
give(materialId, n):
  id = newId()
  1. set rpg-gear.deliveries/{id} { v, id, from, to, materialId, n, state: 'open', at }
  2. ok = await rpg.spendMaterials({ [materialId]: n }, 'give.' + id)
       ok === false -> delete the journal, toast "Not quite enough in the Kitbag yet."
  3. await rpg.grant({ mats: { [materialId]: n } }, 'give.' + id, { to: partnerId })
  4. merge the journal { state: 'sent' }
  5. rpgMoments.tell('gift', { link: link('rpg-gear', '/stores'), line })
```

- Any *thrown* error leaves the journal `open`. It is never deleted on an error: the spend may have landed even if
  the answer did not.
- **Resume:** on mount and whenever `online` turns true, every `open` journal of mine is run again from step 2.
- The recipient opening the bundle deletes the journal. Materials were already in the ledger; the bundle is only
  the telling.
- One material per delivery; 1 to 99.

### 4.9 Gifts, tags and "same haul"

- Any item I own can be given, worn or not, except (R2) one in an open craft.
- The ribbon shows whenever `giftedBy` is set, on both phones, forever. Passing a gift on replaces giver and note.
- `ownerLine`, first match: `craftedBy` with two names → "Made by {a} and {b}"; `giftedBy` → "A gift from {giver}";
  `craftedBy` with one name → "Made by {maker}"; `foundBy` other than the owner → "Picked up by {finder}"; else "Found by {owner}". Names are Tender names; `me`
  renders as "you".
- **Same haul:** the partner's items with an identical `foundAt` and `foundBy`, at most 2, newest uid first. Whoever
  owns one now is shown. No match → the line is absent.

### 4.10 Packing contract with `rpg-expedition`

`rpg-gear.packs/{memberId}` is a **shared read contract**: this module is its only writer, `rpg-expedition` may read
it. The list is a standing wish of up to 3 supply ids per hero.

What `rpg-expedition` is expected to do with it (its spec has the last word): show both lists in the Briefing with a
link to `/f/rpg-gear/stores`; when an expedition is set out, and again when the other partner first opens it, each
phone loads **its own** member's list, because only a member's own materials may be spent: count the ids, drop what
is out of stock, `rpg.spendMaterials(counts, 'pack.' + expeditionId + '.' + memberId)`, then add them to
`supplies` with `rpg.patchExpedition`. The list itself stays for next time.

In Stores, a slot whose supply is out of stock is drawn hollow: "Out of these for now. It fills itself if more turn up."

### 4.11 Twins and unknown items

- A Twin is active when each hero wears one of its two halves. One hero wearing both does nothing. The only source for
  "active" (stat strip, "Awake", ceremony) is `useParty().stats(me)?.twinActive`: the engine fills it when the kit passes
  the partner's gear, so a bonus is never shown that battles do not apply (11.4, row 1).
- The ceremony runs when an id in that list is not in `seen.twins`, on Bag or item screens, after any open
  dialog closes. It marks `seen.twins[id]` first, then plays, then posts to the feed. Each phone does this for
  itself; the feed post has one dedupe key, so the Raft gets one line.
- **Unknown base** (newer content, or a chapter not loaded): the item renders as a wrapped parcel icon named
  "Something from further along", with its stored stat line. It can be kept and nothing else. `deprecated` bases
  behave normally.

### 4.12 (R2) Two-key crafts

- **What:** steps +4 (from each: 2 weathered plank, 1 ember salt; Workbench 3) and +5 (from each: 4 tumbled glass, 2
  ember salt; Workbench 4), times the rarity multiplier; and every Storied recipe (`each`) *(content)*.
- **Start:** `rpg.pledge({ key: newId(), kind, myCost: each, partnerCost: each, bundle, payload })`, `kind` one of
  `two-key-upgrade` (`payload { what: 'upgrade', uid, toPlus }`) or `two-key-craft` (`payload { what: 'craft',
  recipeId }`). At most 3 open crafts per starter. A fresh key every time: a key derived from the item would stay
  used up after a cancel.
- An item in an open upgrade can be worn but not gifted, broken down or mended.
- **Finish:** `rpg.addHalf(id)`, partner only. `null` → short. The kit applies everything in one batch.
- **Result:** upgrade → the same item, same uid, ribbon and note, with `plus = toPlus`. Storied → the Storied item for
  the starter and a Fine version of the same base for the partner.
- **Cancel:** starter only, before the second half; full refund. If both act at once the batch that lands first wins;
  the other sees "The sea moved while you tapped. Have another look."
- Open crafts never expire.

### 4.13 Cherished

While each hero wears at least one item whose `giftedBy` is the other partner, both heroes get **+2 percent maximum
Poise**. Does not stack with more gifts. Shown in the stat strip as a ribbon and "Cherished: you are each wearing
something the other gave." Computed by the engine's `deriveStats` so battles agree; the line shows when
`stats(me).cherished` is true, in v1.

---

## 5. Data model

### 5.1 Read and changed through `rpg-save`

| Data | Read with | Changed with |
|---|---|---|
| Items, both heroes | `useItems`, `useEquipped` | `rpg.equip`, `gift`, `breakDown`, `upgrade`, `exchange` |
| Materials | `useMaterials(memberId)` | `rpg.spendMaterials`, `grant`, `exchange` |
| Heroes, level, Knacks, seed | `useParty`, `useCampaign` | not here |
| Workbench level | `useStations` | `rpg-lodge` |
| Flags, recipes made | `useFlags`, `useCodex('recipe')` | `rpg.discover` |
| Expedition supplies, open battle | `useExpedition`, `useRun` | `rpg-expedition` |
| (R2) open crafts | `useTimers('two-key')`, split by `payload.what` | `rpg.pledge`, `addHalf`, `cancelPledge` |

### 5.2 Own collections

```ts
// rpg-gear.seen/{memberId} — PRIVATE (created with { private: true }); one writer; plain merges
interface SeenDoc { v: 1;
  uids: Record<string, 1>;        // items of mine I have opened; removed with null when I no longer own one
  pins: Record<string, 1>;        // "Keep"
  twins: Record<Id, number>;      // twin id -> when I watched the ceremony
  crafts?: Record<string, 1>;     // (R2) finished two-key crafts whose reveal I watched
  packs?: { name: string; slots: (Id | null)[] }[];   // (R2) packing presets, at most 4
}
// rpg-gear.deliveries/{id} — shared; written by `from`, deleted by `to` on opening
interface DeliveryDoc { v: 1; id: string; from: MemberId; to: MemberId; materialId: Id; n: number;
  state: 'open' | 'sent'; at: number }
// rpg-gear.packs/{memberId} — shared, read contract for rpg-expedition; one writer; plain set
interface PackDoc { v: 1; memberId: MemberId; slots: [Id | null, Id | null, Id | null]; updatedAt: number }
```

- No document here uses compare-and-set, `sealed`, or a channel. A document with `v` above 1 is read-only to this build.
- **Sizes:** `seen` about 3 KB at 60 items; `deliveries` about 200 B each and short-lived (the sender deletes `sent` ones
  older than 30 days on mount); `packs` 200 B.
- **Device-local** (`localStorage`, wrapped in try/catch, optional): `rpg-gear.view` (sort, filters),
  `rpg-gear.note.{uid}` (gift draft), `rpg-gear.tidyHidden` (local day key).

---

## 6. Content needed

Item names, item text, traits, Twins, materials and recipes belong to `rpg-content` and the packs. This module ships
only its own copy, in `copy.ts`: flat templates run through `fmt`, all passing `lintTemplate` (no gendered or
plural-person pronouns, nothing about time away, none of the overview's banned words).

### 6.1 Interface copy (about 90 strings)

Everything quoted in sections 3 and 4 is final. The builder writes the rest in the same voice: short, seaside, a
little official.

### 6.2 Gift note starters (24)

Structure: `{ id, text }`, at most 90 characters, first person, about the thing or the reader, never about money,
looks, or who does more. They are drafts the player edits, so they need to sound like a person.

- "Saw this and thought of you. Specifically your left ear."
- "It was in my bag, but it was clearly yours."
- "For the next time it rains sideways."
- "I tested it. Results were encouraging."
- "You had my back at the last knot. Have a scarf."
- "No reason. That is the reason."
- "One careful owner. Me. Mostly careful."
- "Wear this and think of soup."

### 6.3 Bosun Thistle at the Bench (16 lines)

A sandpiper quartermaster who speaks only in measurements. At most 80 characters. Picked by
`hash32(day.today() + 'bench') % 16`.

- "Three turns of line. Two paws. One of those is yours."
- "Eleven inches. It wanted twelve. We compromised."
- "Half a cup of tumbled glass. Level. I will know."
- "Forty paces to the kettle. Bench first."
- "Nine stitches. Ten would be showing off."
- "Weight of a good scarf: one afternoon."

### 6.4 Small sets

| Set | Count | Examples |
|---|---|---|
| Parcel tags, found | 8 | "{finder} picked this up for you." · "{finder} said this one had your name on it." |
| Break-down results | 8 | "It was a hat. Now it is potential." · "Neatly undone. The rope says thank you." |
| Mend-up toasts | 6 | "+{n}. Sturdier already." · "+{n}. Thistle nodded, by a quarter inch." |
| Empty slots | 4, one per slot | Tool: "Paws only, for now." · Memento: "Room for something small." |
| Bag empty and filter empty | 4 | "An honest, empty bag. The next cache will see to it." |
| Twin feed lines | 4 | "{a} and {b} are wearing both halves of {twin}. It noticed." |

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

All through `rpgMoments`; this module imports nothing from the platform's reward, notice, feed or stats services.

| Moment | Reward | Notice | Feed |
|---|---|---|---|
| First unwrap, wear, gift or craft ever, per member | `firstTry('rpg-gear')` | none | none |
| Gift sent | none | class `partner`, sent by the kit inside `rpg.gift`, links to the item | none |
| Materials given | none | class `partner`, `tell('gift', …)`: "{hero} left you {n} {material}." Repeats collapse by link | none |
| Twin first worn by both | none | none | `post('twin', line, { weight: 2, dedupeKey: 'rpg.twin.' + twinId, link: rpgLinks.gear() })` |
| (R2) Two-key craft finished | `jointAct('craft.' + pledgeId, 'rpg-gear')`: a half each, so the Raft's Pearl | `turn`, sent and resolved by the kit | Storied only: weight 2, `'rpg.storied.' + recipeId` |

- Wearing, mending, breaking down and one-key crafts pay no Shells: they are spending, and paying for them would
  invite busywork. Nothing here ever costs Shells or Pearls.
- The gift reward is the gift. No Shells for gifting, so nobody farms it.
- **Stats:** none of its own and no head-to-head anything. `useCodex('recipe')` already counts recipes made. Who gave
  more is never counted, shown or derivable on a screen.
- Odd Jobs with goals `gift`, `upgrade` and `craft` are counted by `rpg-quests` from save data; nothing is called here.

---

## 8. Juice and delight

| Moment | Look | Sound and haptic |
|---|---|---|
| Parcel waiting | A 2-degree wobble every 4 s, one parcel at a time | none |
| Unwrap | 0 to 200 ms string slides off; 200 to 500 paper folds open in four flaps; 500 to 700 item rises 16 px and settles | `whoosh` at 0, `pop` at 500; `haptics.light()` |
| Unwrap a gift | As above, then the note unfolds; the giver's `HeroPortrait` peeks over the card's edge and waves for 900 ms | `success`; `haptics.medium()` |
| Rare inside | The frame draws itself corner by corner | `match` |
| Wear it | The icon flies to its slot tile in 260 ms; the figure swaps gear and does one `cheer`, then `idle` | `place`; `haptics.tap()` |
| Tie the ribbon | Two ribbon ends cross and pull into a bow | `slide`, then `pop` |
| Mend up | The new pip stamps in; the icon squashes 6 percent | `place`; `haptics.medium()` |
| Break down | The icon unravels into its material icons, which drop into the total | `slide`, `coin` once per batch |
| Twin wakes | Section 3.9 | `rpgSfx.splice()`; `haptics.success()`; `celebrate('stars')` |
| (R2) Two keys | Each key turns a quarter, light spills along the seam | `rpgSfx.knot()` twice, then `rpgSfx.reveal()` |

Small things worth doing: tapping the figure cycles `wave`, `ready`, `sit`; the figure looks `touched` for a moment when
wearing a fresh gift; a worn gift has its ribbon on the slot tile, so both partners notice; the partner's figure on
`/partner` waves once on arrival. Nothing blocks: every animation can be tapped through and none delays a button.

---

## 9. Accessibility and settings

- **Not colour alone.** Rarity has a word, notches and a frame shape; better and worse have arrows, signs and words;
  short materials say "2 more".
- Grid cells, parcels, slot tiles and steppers are real buttons with full names (3.2). The grid is a list for screen
  readers; the order is the visual order.
- Unwrapping announces "Unwrapped: Lucky Bailer, Fine Tool, power plus 3. A gift from Mo. Note: …" politely, once.
  Focus moves to the item heading, and returns to the tray when the dialog closes.
- No drag, no long-press, no timed input. "Tug the string" is a tap.
- **Reduced motion:** every sequence in section 8 becomes a cross-fade of at most 200 ms; no wobble, no flying icons,
  no particles. `useRpgUiPrefs().quickReveals` skips parcels straight to the item.
- Text at 200 percent: the grid drops to 3 columns, then 2; compare columns stack; the worn panel's tiles move under
  the figure. No horizontal scroll at 360 px.
- Notes render as plain text, with emoji and right-to-left text intact, and are never truncated on the detail screen.
- Settings: none of its own. Sound, haptics, motion and quick reveals come from the platform and `rpg-ui`.

---

## 10. Acceptance checklist

1. With a campaign and Tender but no items, `/f/rpg-gear` shows the empty bag with a way back to the map; with no
   campaign or no Tender it offers the hub or hero creation. No console errors in any of the three.
2. **Two phones, loot:** an item is granted to both heroes by A's phone. B opens the Kitbag and finds one parcel tagged
   with A's Tender's name; A's own item has only a "new" dot. After unwrapping and a reload the parcel is gone.
3. **Two phones, gift:** both are in the Kitbag. A wraps a worn item with a note. A's slot empties; within 2 seconds B's
   tray shows a gift parcel without a reload. B unwraps it, reads the note, taps "Wear it", and A's view of B's
   bag shows it worn with its ribbon. B received exactly one notice, and it opens that item.
4. **Two phones, async:** B is offline while A sends a gift and 4 spare line. When B returns, both parcels are waiting,
   B's ledger is up by exactly 4 and A's is down by exactly 4.
5. A passes B's gift back: it is a parcel again for the original owner, with the new note and the new giver.
6. Compare shows the difference lines of 4.3 for a filled slot, an empty slot, a take-off, and the "small one at this
   level" case; the numbers equal `useParty().stats` after wearing the item.
7. Mending: a Fine item goes to +1 and +2 for exactly the listed cost; a Rare one costs double; +3 needs Workbench 2
   (seeded); at +3 v1 offers no further step. Short materials change nothing.
8. Breaking down yields the vectors in 4.6, plus one spare line per item at Workbench 5 (seeded). Worn, Twin and Storied
   items are never listed. The shown total equals what the ledger gains.
9. Spares: the property test (random bags of 1 to 80 items) never suggests a worn, new, kept, gifted, upgraded,
   traited-and-uncovered or best-in-group item.
10. With 65 items nothing is blocked: loot, a gift and a craft all still arrive.
11. One-key craft: pays the exact cost once, gives a Fine item at the party level; a repeated call with the same key
    returns the same item; the recipe wears its "made" stamp on both phones.
12. Delivery saga: with a failure injected after each of steps 1 to 4, a remount completes it exactly once; the total of
    both ledgers never ends up changed.
13. Twin: when each partner wears a half, each phone plays the ceremony once, ever; the feed gets one line; both halves
    on one hero does nothing. (Needs row 1 of 11.4; until the kit does it, nothing about an awake Twin is shown.)
14. The partner's bag has no action buttons and never reveals which items are unopened; `rpg-gear.seen` of A is absent
    from B's cache.
15. Offline: browsing, comparing, pinning and packing work; change buttons are disabled with the banner; nothing is
    queued that could later surprise anyone.
16. Unpaired, or partner without a Tender: every solo action works; gifting and giving explain themselves kindly.
17. An item whose base this build does not know shows as "Something from further along" and breaks nothing.
18. A battle in progress is unaffected by a gear change, and the helper line says so.
19. Every string passes `lintTemplate`; no screen shows a time since anything, a count of gifts, or who gave more.
20. 360 px, both themes, 200 percent text, reduced motion: no horizontal scroll, no clipped buttons, no colour-only
    meaning. The bag with 80 items scrolls at 60 fps on a mid-range phone.
21. `node scripts/check.mjs rpg-gear` is clean and `node scripts/play.mjs rpg-gear` passes a scenario covering items 2,
    3, 4 (materials), 7 and 13, with screenshots reviewed.

**(R2) adds:** a two-key craft started by A survives reloads, shows once to B, finishes with both names, pays one Pearl
to the Raft, and refunds in full if A takes the half back; the item keeps its uid, ribbon and note through +4.

---

## 11. Build notes

### 11.1 Size and files

L, about 2,300 lines without tests for v1; R2 adds about 500.

| File | Holds | About |
|---|---|---|
| `feature.ts`, `App.tsx` | manifest, gate, content loading, routes, mount effects (prune, resume, sweep) | 170 |
| `copy.ts` | all strings, starters, Thistle | 200 |
| `logic/adapt.ts` | the only file that knows content and bundle shapes (11.4) | 190 |
| `logic/bag.ts` | tray, `kindOf`, sort, filters, `ownerLine`, same haul, spares, capacity | 200 |
| `logic/compare.ts` | `whatIf`, difference lines | 80 |
| `logic/craft.ts` | known, ready, the seed of 4.7 | 90 |
| `logic/delivery.ts` | the saga as a function of injected `{ db, rpg, tell }` | 90 |
| `useGear.ts` | one hook joining kit hooks, seen, pins, twins | 150 |
| `screens/Bag.tsx`, `Item.tsx`, `Bench.tsx`, `Recipe.tsx`, `Tidy.tsx`, `Stores.tsx` | screens | 850 |
| `parts/` | `WornPanel`, `ItemGrid`, `Parcel`, `UnwrapDialog`, `GiftSheet`, `MendSheet`, `GiveSheet`, `CostChips`, `TwinCeremony` | 650 |
| `e2e.play.mjs`, `README.md` | two-phone scenario, notes | 150 |

Order: adapter and pure logic with tests → Bag, Item, equip, compare → parcels and gifts → Bench and Tidy → Stores and
the delivery saga → Twins → polish.

### 11.2 Pure units that need tests

`adapt` (against the published fixtures and the real core pack) · tray order and `kindOf` · covering is transitive and
irreflexive, spares property test · `whatIf` including the floor case · cost and yield vectors, **and a check that the
shown cost and yield equal what the kit's `upgrade` and `breakDown` really move**, using `makeKit` from
`@/kits/rpg-save/testing` · a craft gives the same seed for the same key, with `craftedBy` set · the
delivery saga with a fault after every step · copy lint.

### 11.3 Seeding the two-phone run

In a dev build, `page.evaluate` can `import('/src/kits/rpg-save/index.ts')` and call `rpg.createHero` and `rpg.grant` with
fixed keys on each phone. Do not add seeding code to the feature. A grant made on A's phone sets `foundBy` to A,
which is what scenario 2 needs.

### 11.4 Mismatches between sibling specs, and requests

The five kit specs were written in parallel and do not fully agree. When this module is built the kits exist: open
their published types first. `logic/adapt.ts` turns them into the view models the screens use; no other file reads
these fields. For a request, write `docs/requests/<kit>--<topic>.md` and list it in the module `README.md`.

| # | Topic | What the specs say | What to do |
|---|---|---|---|
| 1 | **Twin and gift bonus in battle** | The engine's `deriveStats` takes a trailing `partnerGear` and returns `twinActive` and `cherished`, but `rpg-save` 4.4 calls it without | Request to `rpg-save`: pass the partner's worn items in `stats()` and `snapshot()`. Until then both fields are absent and nothing is shown (4.11). `whatIf` passes `partnerWorn` only when the kit does (one constant in `adapt.ts`), so its numbers match `stats()` |
| 2 | Costs and yields | **Settled:** the engine exports `upgradeCost(item, c)` → `{ mats, workbench, twoKey }` or `null` at +5, and `breakdownYield(item, c)` → `{}` when it cannot be broken down | Use them; no second table |
| 3 | Item and recipe fields | **Settled** in the engine's types: item line `text`, Twin key `twin.id`, recipes `resultBaseId`, `resultRarity`, `cost` (one key) or `each` (two keys), `station`, `stationLevel`, `requires.flag`; materials carry `class` | Use as published. An unknown material counts as an ingredient |
| 4 | Granting one specific item | **Settled:** bundles take `items: ItemSeed[]` (there is no `drops`), and the engine exports `rollItem` | 4.7 |
| 5 | Cherished | **Settled:** `deriveStats` adds the 2 percent when it gets `partnerGear` | Comes with row 1 |
| 6 | (R2) Two-key upgrade | `pledge` grants a bundle of *new* items; +4 and +5 change an existing one. A Storied craft gives each partner a different item | Request to `rpg-save`: `addHalf` honours `payload.what === 'upgrade'` (guarded by `ifRev`, `plus === toPlus - 1` and the starter still owning it, else refund), and per-member drops. Do not work around it by breaking and re-making the item: the uid, ribbon and note would be lost |
| 7 | Moving materials | no single transaction | The saga in 4.8 needs nothing new. An `exchange` that accepts a partner id for `to` could replace it later |

### 11.5 Risks

- **Round-trip feel.** Every change waits for the server. Keep the pressed button lively, and start the flying-icon
  animation on success, not on tap.
- **Many SVGs.** Up to 80 `ItemIcon`s: memoise cells by `uid`, `plus`, badge and theme; add windowing only if the
  profile asks for it.
- **Notes are personal.** They live in shared save data and appear only on the item. Never put note text in a notice, the
  feed, the Yarn or a log.
- **Suggestion trust.** One bad pre-tick costs more goodwill than ten missed ones. When in doubt, a rule in 4.6 leaves an
  item unticked.

### 11.6 v1 and later

**v1:** Bag, partner's bag, New tray and parcels, item detail, compare, wear, gift with a note, Keep, Tidy, mending to +3,
one-key crafts, materials ledger with giving, the packing list, Twin display and ceremony (subject to request 1).

**R2 (specified above):** two-key crafts and the shared tray, +4 and +5, Storied recipes, packing presets.

**Later:** a one-tap thank-you paw back to the giver · comparing any two items · trying gear on the partner's figure in
the gift sheet · a "wish" pin the partner can see ("would love a Charm") · a shelf in the Ropewalk for retired
favourites with their notes · brews and snacks from `rpg-galley` (they appear in Stores by themselves once content
marks them as supplies) · choosing one trait when crafting.

### 11.7 Changes

After the engine spec was completed. Names of screens, routes and collections are unchanged.

1. `craftRoll` is gone: crafts use the engine's `rollItem` and `bundle: { items: [seed] }`, with `craftedBy: [me]` (4.7, 4.9).
2. "Twin active" is read from `stats(me).twinActive`, not computed here from worn items (3.2, 4.11).
3. The cherished line moved from R2 to v1; it reads `stats(me).cherished` (4.13).
4. New: the extra spare line at Workbench level 5 (4.6).
5. The Bench lists only recipes whose `station` is `workbench` (3.6).
6. Rows 2 to 5 of 11.4 are settled. Rows 1, 6 and 7 stand.
