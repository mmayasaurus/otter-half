# rpg-lodge — The Ropewalk (shared base)

Kind: feature · Size: M (about 1,400 lines without tests) · Priority: 2 · Build wave: 2
Depends on: `rpg-engine`, `rpg-content`, `rpg-save`, `rpg-art`, `rpg-art-world`, `rpg-ui`
Code: `src/features/rpg-lodge/` · Route: `/f/rpg-lodge` · Own collection: `rpg-lodge.seen`

Read with `docs/BRIEF.md`, `docs/PLATFORM.md` and `docs/specs/rpg/_overview.md`. Vocabulary (Tender, Fray, the
Yarn, Mooring Festival) is fixed by the overview, section 2.2. Several sibling specs were written in parallel
and disagree in places; every such point is settled here in section 11.4, with a fallback, so nothing blocks
the build.

---

## 1. Summary and fantasy

The Ropewalk is home: a long, slightly leaning rope shed at Pebble Harbor, kept by a heron who feeds people as an
accusation. It starts with two hammocks, a vise and a small stove. Over the campaign the two of you build it up
bay by bay out of whatever came loose on your travels, the islanders you helped start moving in, and the mantle
fills with mugs. Every improvement keeps a plaque of who added what, so after a few months the shed is a record
of small things you both did.

It is also where a hero who is not adventuring makes themselves useful. Send yours off to check the harbor
lines; your partner, whenever they next look in, can wave them off from the door, which brings back a little
more and a line on the docket.

**First thirty seconds.** The door opens on the whole shed in cutaway. Your two heroes are at the door, Marigold
has something curt to say about it, and one errand is a single tap away. Your partner's phone shows the empty
peg where your hero's coat was, and a "Wave off" button.

**After a month.** The shed looks different: objects in every bay, three or four lodgers who have opinions and
have warmed up to you, a beam full of plaques with both names on it, and a bigger project that the pair of you
are quietly filling. Nothing here ever wears out, runs out or asks to be collected by a certain time.

**What it is not.** Not a decorating game (furniture and wallpaper belong to the Cove), not an idle game
(nothing accrues past an errand's own length), and not a scoreboard (no screen ever totals what each partner
put in).

---

## 2. Modes and two-player model

Model: **shared state**. One lodge per Raft. No turns, no host, no seat order. Both phones render the same
documents and differ only in "mine first" order and in a small private "what I have already seen" document.

### 2.1 What each partner sees and does

| Situation | Partner A | Partner B |
|---|---|---|
| A sends A's hero on a 4 hour errand | Picks an errand, taps "Send". The hero's row reads "Out: Low Water Walk. Back around 4:40 PM." | Within a second: the same row, with a "Wave off" button |
| B waves | A small wave and the line "{partner} waved you off." The row gains a paper flag | The button becomes the flag. Once per errand |
| The errand is done, A opens the lodge first | A docket is pinned to the door. Opening it claims the finds **for both heroes** and shows the docket note and both columns | Next time B looks in, the same docket is pinned for B too, same note, same finds, already in the Kitbag |
| B opens first | Same as above, roles swapped. The owner has no special claim | — |
| A puts 6 spare line into the Workbench | Progress moves, a plaque line appears: "{A} added 6 spare line." | Progress and plaque line update live |
| A's contribution fills the cost | Ceremony on A's phone at once: the bay lights up with its new object | The same ceremony, once, the next time B is in the lodge (at once if B is there now) |
| Both put in at the same moment | Both are recorded. If the total goes over, the extra stays in that station for its next level | Same |
| A chapter is tied and a bunk is free | Picks one of three candidates and seals | Picks and seals; the second seal opens both. Same pick: that lodger moves in. Different picks: a keyed coin settles it on both phones identically |
| Partner has no hero yet, or has not joined | One hero row. Fray sits on the second peg: "Fray is not insured for errands." Everything else works | When B's Tender is created, B's row appears. Nothing is lost or owed |

### 2.2 Sync rules

- **State comes only from synced documents**, almost all owned by `rpg-save` and changed only through its
  transactions. The lodge opens no channel and sends no realtime message.
- **Compare-and-set (inside `rpg-save`):** `rpg.startTimer`, `rpg.sendOff`, `rpg.claimTimer`, `rpg.contribute`.
  All are idempotent by key and safe when both partners tap at once.
- **Courtesy seal:** the spare bunk pick uses `useSealedPair` (an ordinary shared document hidden by the UI
  until both are locked). It is not secret, and the UI does not claim it is.
- **Plain writes:** `rpg.setFlag` (the settled bunk pick) and `rpg.say` (Yarn).
- **Private document:** `rpg-lodge.seen/{memberId}`, created with `{ private: true }`. It holds which dockets,
  levels and lodgers this member has already been shown. The partner's phone never receives it.
- **Presence** is used for one thing: when `useParty().partnerHere` is true the header line reads "You are both
  in." No screen says when a partner was last in, or that anything has been left undone.

### 2.3 Offline and away

- **Partner away or offline:** nothing waits. Errands run and are claimed without a wave. Stations can be built
  by one partner alone. Only the bunk pick is for two, and it has a release (4.6).
- **This phone offline:** the whole lodge reads from cache. "Send", "Wave off", "Put in" and opening an
  unclaimed docket are disabled with one line under the header: "No signal at the harbor. Everything is where
  you left it." Dockets already claimed can be read. Bunk picks can be drafted and sealed offline (plain
  writes) and settle later.
- **Errand time is server time** (`now()` from `@/core/sdk`), so changing the phone's clock does nothing.

---

## 3. Screens and flows

`App` is wrapped in `<RpgGate whenNone={<ToHub />}>` and uses `RpgScreen` (`regionId="pebble-harbor"`,
`tint={REGION_PALETTES['pebble-harbor'].a}`). Sheets are routes, so back closes them.

| Path | Shows |
|---|---|
| `/` | The shed (3.1) |
| `/s/:stationId` | Station sheet over the shed (3.2). Unknown id: `nav.go('/', { replace: true })` |
| `/errands/:slot` | Errand picker for my hero, slot 1 or 2 (3.3) |
| `/docket/:timerId` | One docket (3.4) |
| `/bunk/:chapterId` | The spare bunk pick (3.5) |
| `/lodgers` and `/lodgers/:lodgerId` | Who lives here (3.6) |
| `/beam` | All plaques (3.7) |
| `/dev/seed`, `/dev/quick` | Development builds only (11.6) |

### 3.1 The shed (`/`)

Top to bottom, one scrolling column. Primary actions sit in the lower half at 360 by 640.

1. **Header.** Title "The Ropewalk". Subtitle: "You are both in." when `partnerHere`, otherwise none. Back goes
   to `rpgLinks.hub()`.
2. **Marigold's line.** `NpcPortrait npcId="marigold-bilge" size={40}` and one line in a speech card (4.8).
   Tapping it does nothing; it is not a button.
3. **The scene.** `RopewalkScene` full width: `stations` = levels, `guests` = up to four lodger art ids (4.6),
   `highlight` = the station just leveled during a ceremony, else none; `onStation` opens `/s/:id`; `onGuest`
   opens `/lodgers/:id`.
4. **On the door.** One card per docket I have not read, newest first, at most 3, then "And {n} more" linking to
   the oldest unread. Card: envelope icon, "Docket: {errandName}", "{hero} is back." Tap opens it. Hidden when
   there is none.
5. **At the door** (errands). One row per hero, mine first:

   | Row state | Content | Action |
   |---|---|---|
   | Mine, free | `HeroFigure` at the door, "{hero} is in." | Primary button "Send on an errand" → `/errands/1` |
   | Mine, out | An empty coat peg, "Out: {errandName}. Back around {time}." plus the flag if waved | none |
   | Mine, done | "{hero} is back with a docket." | "Open the docket" |
   | Partner's, free | "{partnerHero} is in." | none |
   | Partner's, out, not waved | "Out: {errandName}. Back around {time}." | "Wave off" |
   | Partner's, out, waved | the same with a flag, "You waved." | none |
   | Partner's, done | "{partnerHero} is back with a docket." | "Open the docket" |

   With Bunkroom level 4 each hero has two rows. `{time}` is local clock time from `Intl.DateTimeFormat`
   (`hour`, `minute`); if it falls on another local day, "tomorrow around {time}". There is no ticking
   countdown.
6. **The spare bunk** card (only when 4.6 says a pick is open): "There is a spare bunk. Three have asked."
   Button "Have a look".
7. **Stations.** Six `ListRow`s: icon, name, level as five knot pips and "Level {n}", a `ProgressBar` toward
   the next level, and the effect the next level brings. This is the full accessible equivalent of the scene.
   Order: the station with the highest progress percentage below 100 first, then the fixed order Workbench,
   Galley, Chart Table, Glasshouse, Bunkroom, Hearth.
8. **Footer links** (text buttons): "Who lives here" (when there is a lodger), "Read the beam" (when there is a
   plaque).

States:

| State | Shows |
|---|---|
| No campaign | `EmptyState` "The Ropewalk is a short walk from the start.", button "To the map" → `rpgLinks.hub()` |
| Chapter 0 not tied (`!campaign.linesTied.includes('ch0')`) | `EmptyState` with Marigold: "Not before the harbor is tied. I have only just swept." Button "To the map" |
| I have no Tender | The shed renders; my row is replaced by "Make your Tender" → `rpgLinks.hero()` |
| Content loading | `RpgNotice kind="loading"` in place of blocks 4 to 7; the scene renders at once from station levels |
| Content failed | `RpgNotice kind="offline"` or `"error"` with retry, below the scene |
| No station definitions in content | Station rows and sheets are read-only: "The lumber order is not in yet." No contribute controls |
| `needs-update` | Handled by `RpgGate` |

### 3.2 Station sheet (`/s/:stationId`)

A `Sheet` titled with the station name. Contents:

1. **Now:** five knot pips, "Level {n}", and one line on what the current level gives.
2. **Next:** "Level {n+1}: {gives}". At level 5 this block is "As good as it gets. Marigold will not say so."
   and blocks 3 and 4 are absent.
3. **The pile.** One row per cost item (Shells first, then materials in the order spare line, tumbled glass,
   weathered plank, ember salt): icon, name, "{have} of {need}", thin bar. A covered row shows a check mark and
   the word "In".
4. **Put in.** For each uncovered row a `Stepper` from 0 to `limit` (4.2). Shells use a step of 10 and an "All
   that is needed" chip. Under it: "You have {n}." for that item. One `Button` "Put it in", disabled at zero
   total or offline. The draft amounts are local state and are lost on close.
5. **Plaque.** This level's plaque lines, oldest first: "{name} added 6 spare line and 20 Shells." Below, one
   line per finished level: "Level 2, by {name} and {name}" with a two-color rope mark when both added
   something, one color otherwise.
6. **Use it.** Secondary button to where the station matters, shown only when that module is in the registry:
   Workbench → `/f/rpg-gear/bench` "To the bench" · Galley → `rpgLinks.galley()` "To the stove" · Chart Table →
   `rpgLinks.expedition()` "To the map" · Glasshouse → `/f/rpg-galley/plots` "To the plots" · Bunkroom →
   `rpgLinks.hero(me.id, 'orders')` "Standing Orders" · Hearth → `rpgLinks.yarn()` "Read the Yarn". Galley and
   Glasshouse links also need chapter 2 tied (the hub's gate).

### 3.3 Errand picker (`/errands/:slot`)

A `Sheet` "Errands". Three groups headed "2 hours", "4 hours", "8 hours". Each errand is a card: name, one-line
description, "Up to {rolls} finds, {rollsWave} with a wave", and "Back around {time}". Tap selects; the footer
button reads "Send {hero}". On success the sheet closes, the hero walks out (8.2), and the row changes. If the
slot is already taken (the same member's other device), the sheet closes and the existing errand shows; no error.

### 3.4 Docket (`/docket/:timerId`)

`SceneFrame` in the `form` voice, `formTitle="Docket {number}"`, where `{number}` is `1000 +
rollInt(seed, rollKey('docketno', timerId, 0, 'party', 'pick'), 9000)` (decoration only). Body: the docket note,
then the send-off line if waved, then "Signed, {hero}". Below: `RewardSummary` with the claimed bundle,
`forBoth={false}`, `title="Brought back"`, `doneLabel="Pin it up"`. Both heroes' columns show. Done marks it
seen and returns to `/`. If the document is gone (swept) or not finished, replace with `/`.

### 3.5 The spare bunk (`/bunk/:chapterId`)

Heading "The spare bunk". Three candidate cards (portrait, name, blurb from the pack). Selecting one drafts it;
`SealedPairPanel what="pick" revealStyle="envelope"` holds the seal. After both seals: reveal, then "{lodger}
moves in." with, on a split, "Two good ideas, one bunk. Marigold flipped a spoon." Button "Make up the bunk"
returns to `/`. Solo rules in 4.6.

### 3.6 Who lives here (`/lodgers`)

A list, newest first: portrait, name, "From {islandName}", and one line of chatter. The detail view shows a
larger portrait, the blurb, and a chatter card; tapping "And?" steps to the next line and wraps round. No
affection meter, no gifts, no upkeep.

### 3.7 The beam (`/beam`)

Every finished level as a notch, newest first: "Workbench, level 2", date, the names of whoever added to it, and
the materials in it as icons without per-person totals. Empty: "Nothing carved here so far. Plenty of beam."

---

## 4. Rules and mechanics

### 4.1 Opening

The lodge is open when chapter 0 is tied. Everything in it is free of Steps and unlimited.
`rpgMoments.firstTry('rpg-lodge')` is called once per mount after the gate passes; it is idempotent.

### 4.2 Stations and contributions

Six stations, levels 1 to 5, level 1 from the start, never lowered. Costs are **data in `rpg-content`**, read
through `c.all('station')` (type `StationDef` in `rpg-engine` 3.12; data requested in C1). The lodge never holds a second cost table. Values to ship:

`S` Shells, `L` spare line, `G` tumbled glass, `P` weathered plank, `E` ember salt.

| Station | To level 2 | To level 3 | To level 4 | To level 5 |
|---|---|---|---|---|
| `workbench` | 60S 8L 3P | 120S 12L 2G 6P | 240S 16L 4G 9P 1E | 400S 20L 6G 12P 2E |
| `galley` | 60S 6L 4G 1P | 120S 8L 8G 2P | 240S 10L 12G 4P 1E | 400S 12L 16G 6P 2E |
| `chart-table` | 60S 10L 2G 1P | 120S 16L 4G 2P | 240S 22L 6G 3P 1E | 400S 28L 8G 4P 2E |
| `glasshouse` | 60S 4L 6G 1P | 120S 6L 10G 3P | 240S 8L 14G 5P 1E | 400S 10L 18G 7P 2E |
| `bunkroom` | 60S 10L 3P | 120S 16L 2G 5P | 240S 22L 3G 8P 1E | 400S 28L 4G 10P 2E |
| `hearth` | 60S 6L 2G 3P | 120S 10L 4G 5P | 240S 14L 6G 7P 1E | 400S 18L 8G 9P 2E |

Totals for all 24 levels: 4,920 Shells, 320 spare line, 149 tumbled glass, 119 weathered plank, 18 ember salt.
Design target (to be checked in play, not measured): a first level within the first two or three days, about
one level a week afterwards, everything finished near the end of the campaign or in Tending.

What each level gives. The effect is implemented by the module in the last column, which reads
`useStations()`; the text is the `gives` string of the station definition.

| Station | Level 1 | Level 2 | Level 3 | Level 4 | Level 5 | Implemented by |
|---|---|---|---|---|---|---|
| Workbench | upgrades to +2 | upgrades to +3 | upgrades to +4, with two keys | upgrades to +5, with two keys | one extra spare line from every spare taken apart | `rpg-gear` |
| Galley | 1 meal aboard each trip | second-tier recipes | 2 meals aboard each trip | third-tier recipes | 3 meals aboard each trip | `rpg-galley` |
| Chart Table | from the engine's `revealedRows` | same | same | same | same | `rpg-expedition` |
| Glasshouse | 3 plots | 4 plots | 5 plots, uncommon seeds | 6 plots | 8 plots, rare seeds | `rpg-galley` |
| Bunkroom | 1 Banked Assist | a second Banked Assist | a fourth Standing Order | a second errand each | errands bring one more find | `rpg-battle`, `rpg-hero`, this module |
| Hearth | the Yarn, as written | a picture on every scene page | Dabble's margin notes on Splices | margin notes in Lost and Settled | a last word on every tied island | `rpg-chronicle` |

**Honesty rule.** A `gives` string never promises something no module does. The Chart Table text is computed, not
written: `n = revealedRows(0, level)`, "See what is up to {n|# row|# rows} ahead". (The engine
returns `level + 1`, so levels 1 to 5 read 2 to 6 rows.) Where a sibling ships a different number, change the string in
`rpg-content`, not the lodge.

**Contributing.**

```
need(item)   = cost[item] of the next level
left(item)   = max(0, need(item) - (progress[item] ?? 0))
limit(item)  = min(left(item), mine(item))      // mine: useMaterials()[item], or the Shell balance for Shells
pct(station) = floor(100 * Σ min(progress, need) * w / Σ need * w)
w            = 1 for a Shell, 10 for spare line, 15 for tumbled glass, 20 for weathered plank, 60 for ember salt
```

1. On "Put it in", recompute every `limit` from current data and clamp the draft. If everything clamps to zero,
   toast "That part is already in." and stop.
2. Write the device-local pending note `rpg-lodge.pending = { key, stationId, part }` (`@/core/prefs`), with a
   new `key = 'l' + newId()`.
3. `await rpg.contribute(stationId, part, key)`.
4. On success clear the note. If `leveledTo` came back, play the ceremony and write the Yarn entry (4.7).
5. On a refusal clear the note and toast: `short` → "Not quite enough for that just now."; anything else →
   `rpgErrorLine(reason)`. On an unknown failure (the network dropped mid-call) **keep** the note.
6. On mount, if a pending note exists and the phone is online, call `rpg.contribute` once with the same key and
   clear it on any definite answer. The same key returns the first result, so nothing is paid twice.

- Shells are spent by the kit (`rpgMoments.spendShells`). The balance shown is `useWallet().shells`, read-only.
  Whether that wallet is per partner or shared is the platform's business; copy says only "You have {n}."
- Materials always come from the tapping partner's own satchel. Nobody can spend the other's.
- Contributions are final. There is no "take back", so amounts of ember salt ask once: `confirmDialog` "Put in
  {n} ember salt? It stays in the wall." "Put it in" / "Keep it".
- **No build timers.** The station levels in the same call that fills it.
- **Overshoot.** Two phones may both fill the last gap. The kit subtracts the cost and the rest stays in
  `progress` for the next level. At level 5 leftovers simply stay in the document.
- **A filled pile that did not level** (the phone vanished between the kit's two steps): when every `left` is 0
  and the level has not moved for 3 seconds, block 4 of the sheet becomes one button, "Set it in place", which
  calls `rpg.contribute(stationId, {}, 'settle-' + stationId + '-' + nextLevel)`; request S3 asks the kit to
  accept an empty part and re-check the cost. Fallback without S3: send one spare line under a new key.

### 4.3 Errands: slots

- Each real hero has **1 slot**, or **2** when the Bunkroom is level 4 or 5. Fray has none.
- A slot is busy from the start of an errand until it is claimed. A finished, unopened errand still fills its
  slot, waits forever, and earns nothing more.
- Only the owner can start an errand for their hero. An errand cannot be called back.
- Being on an errand has **no effect** on playing: the hero can adventure, fight and cook as usual. The coat peg
  is theater. The first time a member sends one, the row adds "An errand needs no minding. Go and do as you like."
- Slot count is a rule of this module (the kit does not enforce it), so ids are deterministic and two devices
  of one member cannot double-book:

```ts
// owner's timers of kind 'errand'; claimed ones stay at least 7 days, so the count within a UTC day is exact
const utcDay = Math.floor(now() / 86_400_000);
const prefix = `errand-${memberId}-${slot}-${utcDay}-`;
const id = prefix + timers.filter((t) => t.id.startsWith(prefix)).length;   // at most 58 characters
```

`rpg.startTimer({ id, kind: 'errand', durationMs: hours * 3_600_000, seedKey: id, payload })`, with

```ts
interface ErrandPayload { v: 1; errandId: Id; hours: 2 | 4 | 8; slot: 1 | 2; level: number /* party level now */;
  bonusRolls: 0 | 1 /* Bunkroom 5 */; to: 'each' }
```

If the id exists already the kit returns the existing timer and the lodge shows that one. If a second slot
exists because of a level change on another phone, the row simply appears.

### 4.4 Errands: yield

Definitions come from content: six core errands, always available; regional ones (from packs) once their
chapter is tied.

| Errand | Hours | Rolls | With a wave | Rolls per hour |
|---|---|---|---|---|
| Check the Harbor Lines, Borrow Sugar Next Door | 2 | 3 | 4 | 1.5 |
| Help Unload the Ferry, Low Water Walk | 4 | 5 | 6 | 1.25 |
| Take the Long Way Round, Keep the Night Watch | 8 | 8 | 9 | 1.0 |

- Wave bonus: `max(1, floor(rolls * 20 / 100))` more rolls. Bunkroom level 5 adds 1 roll.
- The engine resolves everything (`resolveTimed`) from the timer's `seedKey`, so both phones, and any
  retry, get the same finds. **Both heroes receive the full finds** (`to: 'each'`).
- No errand gives Shells, Pearls or party XP. A roll may find nothing; if a whole errand finds nothing, the
  docket says "Mostly weather." and the engine's result is still shown honestly.
- Proposed loot weights (request C3), one unit per hit. 2 h: nothing 55, spare line 25, weathered plank 5,
  ingredient 15. 4 h: nothing 55, spare line 12, tumbled glass 5, weathered plank 13, ingredient 15. 8 h:
  nothing 55, spare line 12, tumbled glass 7, weathered plank 8, ember salt 3, ingredient 15. These keep errands
  a steady trickle beside expeditions rather than a replacement for them.
- Display says "Up to {rolls} finds" because of the empty rolls.

### 4.5 Errands: wave and docket

- **Wave** = `rpg.sendOff(timerId)`: only the other real partner, once per errand, any time before it ends.
  Shown as "Wave off". If the errand ended between render and tap (`stale`), toast "Already back. Good timing
  either way."
- **Docket note:** `docket[rollInt(seed, rollKey('docket', timerId, 0, 'party', 'pick', 0), docket.length)]`.
  **Send-off line:** the same with index 1 over `sendOffLines`. Computed, not stored; identical on both phones.
- **Claim:** opening a finished docket calls `rpg.claimTimer(id)`. `null` means not done by server time: toast
  "Not quite back.", stay. A bundle means show it. The second phone gets the same bundle and finds.
- **Unread for me** = timers of kind `errand`, both heroes', that are done (or claimed) and whose id is not in
  my `seen.dockets`. A member's first ever visit marks all existing claimed ones as seen.
- Claimed timers are swept by the kit after 7 days. A docket not opened by then is no longer on the door; its
  finds were already in the Kitbag and its line is in the Yarn. An **unclaimed** errand is never swept.
- On a successful claim that this phone made (`timer.claimed.by === me.id`, seen as running just before): write
  the Yarn entry and send the notice (section 7).

### 4.6 Lodgers

After each chapter with a pick list (chapters 0 to 6 in the current packs) one of three candidates moves in.

- **Record:** `rpg-save.flags/{chapterId}` flag `bunk` = 1-based index into that chapter's pick list. Released
  lists never change order. The `rpg-story` tie-up scene writes this flag when its `pick` beat exists (request
  T1). Until then, and for any chapter where the flag is unset, the lodge offers the pick itself.
- **Finding the list** (`pickListFor(chapterId)`): `chapter.festival?.pickListId`, else the `pickList` with id
  `{chapterId}-bunk`; for chapters 4 to 6 `ls-lodgers`, `es-lodgers`, `bc-lodgers`. No list, no pick.
- **Open pick:** the earliest chapter in `campaign.linesTied` that has a pick list and no `bunk` flag. One at a
  time. A candidate who already lives here is left out of the cards; indexes keep their list position. Options
  with an `if` are filtered by that chapter's flags. If only one candidate remains, no vote: "Make up the bunk"
  sets it.
- **Vote:** `useSealedPair<{ option: number; at: number }>(sealCtx('pick', 'bunk', chapterId))`, `at = now()`.

```ts
// a, b: 1-based picks of the member whose id sorts first, and of the other
export function resolveBunk(a: number, b: number, seed: string, chapterId: Id): number {
  return a === b ? a : [a, b][rollInt(seed, rollKey('bunk', chapterId, 0, 'party', 'pick'), 2)];
}
```

- Any phone that sees both seals locked and no flag calls `rpg.setFlag(chapterId, 'bunk', n)`. Both phones
  compute the same `n`, so writing it twice is harmless. The flag, once set, is what every screen shows.
- **Solo release.** With `useParty().fray` or no partner: one tap settles it. With `waitsForPartner` false:
  sealing shows "Settle it now" at once. Otherwise "Settle it now" appears 24 hours after my seal. It sets the
  flag to my pick. Nothing depends on the pick, so it can also simply stay open. If a late partner seal and a
  "Settle it now" cross, the last flag write wins and both phones show the same lodger.
- Agreeing is **not** a joint act and pays no Pearl (the overview's list is closed).
- **Warmth** of a lodger = `min(2, number of lines tied after that lodger's chapter)`: 0 new, 1 settled in,
  2 at home. It only rises, and it only changes which chatter lines are used.
- **Drawn in the scene:** at most 4. The newest is always there; the other three places are
  `shuffled(stream(seed, 'lodge-seats.' + utcDay), rest).slice(0, 3)`. Everyone is on the list screen.
- **Art:** `index.npc(id)?.art ?? id`; the art kit draws a neutral islander for an unknown id. In the list and
  detail, candidates that are settled Loose Ends (`odd-sock`) use `LooseEnd` with `mood` settled.
- Lodgers have no upkeep and never leave. Camp vignettes that mention them belong to the packs and
  `rpg-campfire`, which read the same `bunk` flag.

### 4.7 The ceremony and the seen document

- Trigger: any station whose level is above `seen.levels[id] ?? 1`. Checked on mount and live. The contributing
  phone and the partner's phone use the same path. Several at once merge into one ceremony with one row each.
- Sequence in 8.1. It ends by merging the new levels into `seen`. Closing the app mid-way shows it again.
- First visit ever: create `seen` from the current state (after `db.load` resolved), no ceremony.
- A lodger not in `seen.lodgers` gets a one-line entrance ("{lodger} has taken the bunk by the window.") under
  Marigold's line, then is added.
- **Yarn:** the phone whose `contribute` returned `leveledTo` calls `rpg.say({ by, kind: 'station.built',
  chapterId: campaign.chapterId, data: { station, level } })`, `by` = `'both'` when that level's plaques include
  both members, else that member. Skipped if the last 50 entries already hold the same station and level.

### 4.8 Marigold's line

Pick the first matching pool: chapter tied and bunk open (`bunk`) → a station leveled since my last look
(`built`) → a docket is on the door (`docket`) → both partners in (`both`) → `any`. Within a pool:
`rollInt(seed, rollKey('marigold', String(utcDay), 0, me.id, 'pick'), pool.length)`, so it is stable for the
day and differs between the two phones.

### 4.9 Edge cases

| Case | Result |
|---|---|
| Both open the same finished docket at once | One claim lands; the other call returns the same bundle. One grant, one Yarn entry, one notice |
| Partner waves in the last second | The kit decides by server time; either it counts or `stale` |
| Phone clock is wrong | Times shown are converted from server time; no effect on rules |
| Errand id no longer in content | Row reads "Out on an errand"; the claim works if the engine resolves it, otherwise `rpgErrorLine('not-available')` |
| Party level rises during an errand | The `level` in the payload stands |
| Bunkroom reaches 4 while an errand is out | A second free row appears |
| Partner joins later | All stations, lodgers and plaques are already theirs too. No ceremony backlog |
| A name is very long or right-to-left | `cleanName` through `fmt` |
| Content adds a level cost key the lodge does not know | Shown with `MaterialIcon` fallback and the id as words; contributable |
| `leveledTo` arrives while the sheet is open on the partner's phone | The sheet closes under the ceremony, unsent draft amounts are dropped |

---

## 5. Data model

### 5.1 Owned here

| Collection | Id | Visibility | Write | Size |
|---|---|---|---|---|
| `rpg-lodge.seen` | `{memberId}` | private | created once with `db.set(..., { private: true })`, then `db.merge`; one writer | under 4 KB |

```ts
interface LodgeSeen {
  v: 1;
  levels: Partial<Record<StationId, number>>;   // highest level whose ceremony I have watched
  dockets: Record<string /* timerId */, number /* when I read it */>;   // entries older than 14 days are dropped
  lodgers: Record<string /* chapterId */, 1>;
  sentOne?: true;                               // the first-errand hint has been shown
}
```

Dropping old docket entries: on mount, rewrite the document once when it holds more than 60. A document with
`v > 1` is treated as read-only and shows no ceremonies.

Device-local preference: `rpg-lodge.pending` (4.2). Nothing else is stored; docket text, numbers, seating and
Marigold's lines are computed from ids and the campaign seed.

### 5.2 Read and changed through `rpg-save`

| Document | Read with | Changed with |
|---|---|---|
| `rpg-save.stations/{stationId}` | `useStations()` | `rpg.contribute` |
| `rpg-save.plaques/{key}` | `usePlaques()` (request S1); fallback in 11.4 | `rpg.contribute` |
| `rpg-save.timers/{id}`, kind `errand` | `useTimers('errand')` | `startTimer`, `sendOff`, `claimTimer` |
| `rpg-save.mats/*` | `useMaterials()` | by the kit |
| `rpg-save.flags/{chapterId}`, flag `bunk` | `useFlags(chapterId)` | `rpg.setFlag` |
| `rpg-save.seals/*` | `useSealedPair` | `lock`, `unlock` |
| `rpg-save.yarn/*` | `useYarn` | `rpg.say` |
| campaign and party | `useCampaign()`, `useParty()` | never |

`useFlags` is called once per entry of `manifest.chapters` in a fixed order (a constant list), which keeps the
rules of hooks.

### 5.3 View models (pure, `model.ts`)

```ts
interface ErrandView { id: Id; name: string; desc: string; hours: 2 | 4 | 8; rolls: number; rollsWave: number;
  docket: string[]; sendOffLines: string[] }
type ErrandRow =
  | { s: 'free'; ownerId: MemberId; slot: 1 | 2; mine: boolean }
  | { s: 'out'; ownerId: MemberId; slot: 1 | 2; mine: boolean; timerId: string; errandId: Id; backAt: number; waved: boolean }
  | { s: 'back'; ownerId: MemberId; slot: 1 | 2; mine: boolean; timerId: string; errandId: Id };
interface StationView { id: StationId; name: string; level: number; gives: string; next?: { level: number; gives: string;
  rows: { id: Id | 'shells'; need: number; have: number; left: number }[]; pct: number; stuck: boolean } }
interface Notch { stationId: StationId; level: number; at: number; by: MemberId[]; items: Record<Id, number> }
interface Lodger { chapterId: Id; index: number; id: Id; name: string; blurb: string; art: Id; warmth: 0 | 1 | 2 }
```

---

## 6. Content needed

Tone: overview section 8. Seaside warmth, dry maritime bureaucracy. Every string in `strings.ts` and
`chatter.ts` passes `lintTemplate`: no pronouns for heroes, none of the banned words, at most 160 characters,
nothing about how long anybody has been away. People who move in are **lodgers**.

| Set | v1 quantity | Where |
|---|---|---|
| Station names, one-line description each, `gives` lines | 6 + 6 + 30 | `rpg-content` (C1) |
| Marigold: `any` | 24 | `chatter.ts` |
| Marigold: `built`, `docket`, `both`, `bunk` | 6 each | `chatter.ts` |
| Lodger chatter, chapters 0 to 3 (12 candidates, 3 warmths, 1 line each) | 36 | `chatter.ts` |
| Generic lodger chatter for any id without its own lines | 4 per warmth, 12 | `chatter.ts` |
| Ceremony lines | 6 stations by 4 levels, 24 | `chatter.ts` |
| Errand names, descriptions, docket notes, send-off lines | 6 errands (5 notes, 3 lines each) | `rpg-content` |

### 6.1 Station descriptions (final)

- Workbench: "A bench, a vise, and a strong smell of varnish."
- Galley: "Hot food. The word food is doing some work there."
- Chart Table: "Where the lines get drawn before anybody ties one."
- Glasshouse: "Things grow here slowly and without being asked twice."
- Bunkroom: "Hammocks. One of the knots is decorative. Nobody knows which."
- Hearth: "Fire, mugs, and the good chair."

### 6.2 Marigold, `any` (24 needed; 10 examples)

1. "Boots. Mat. You know the rest."
2. "The roof leans. It has always leaned. It is a style."
3. "There is soup. I am not asking whether you want soup."
4. "I counted the spoons. We have more than yesterday, and I have questions."
5. "Somebody oiled the hinge. I miss the noise."
6. "The kettle has been moved four inches. I will say no more about it."
7. "You look like a pair in need of a biscuit. Sit."
8. "It is a workplace. The cushions are for morale."
9. "Fray tied the door shut from the inside. To help."
10. "The harbor is calm. I do not trust it, but it is calm."

### 6.3 Marigold, situational (6 each; examples)

- `built`: "It is level. I checked it twice, out of spite." · "Good joinery. Do not let it go to your heads."
- `docket`: "There is paper on my door. It had better be interesting paper." · "Read your docket. I have, and I am
  not discussing it."
- `both`: "Both of you at once. I will put the big pan on." · "Two pairs of boots. That is the right number."
- `bunk`: "Three have asked about the bunk. One of the three snores. I am not saying which."

### 6.4 Lodger chatter (36 needed; examples)

| Lodger | New | Settled in | At home |
|---|---|---|---|
| Bramble Cleat | "Eleven hooks came with me. Eleven hooks will leave with me." | "I have lent the Galley one hook. It is written down." | "Keep the hook. I have stopped writing it down." |
| Fennel Bowline | "The bunk wants a coat of paint. Possibly two." | "First coat is on. Mind the bunk." | "It is finished. I may do the ceiling, to keep my flipper in." |
| Odd Sock | (looks at both of your feet, hopefully) | (has made a small nest in a left boot) | (asleep on the mantle, between the two mugs) |
| Burdock Shackle | "If the vine is shorter, that was me. If it is longer, also me." | "I trimmed nothing today. I am telling you in case." | "I left the vine alone all week. Look at it. Look." |
| The Wrasse | (regards you from the bowl) | (regards you from a larger bowl) | (turns once, slowly. This is approval) |
| Mallow Grommet | "Try the soup. Take your time. I am watching your face." | "You had seconds. I saw. I am not making a fuss." | "I made it the way you like. I asked nobody. I remembered." |
| Sedge Halyard | "Lamp was low. Fixed it." | "Good fire tonight." | "I like it here. That is tomorrow's sentence, early." |
| Yarrow Lanyard | "Your post is in order of size now. You are welcome, on form 9-R." | "I filed the biscuits. Under B, and also under my bunk." | "I skipped a form today. I feel tremendous." |

Generic, new: "Is this hook taken? I can use a different hook." Settled in: "I know which step creaks now." At
home: "I told somebody this was my address. It just came out."

### 6.5 Ceremony lines (24 needed; 6 examples)

- Workbench 2: "Three tools, all on pegs, all facing the same way. It will not last."
- Galley 2: "A shelf of jars. Two are labeled. Both labels say jar."
- Chart Table 2: "Pins and thread. The map has started to look like a plan."
- Glasshouse 3: "The vine has found the ceiling and is considering its options."
- Bunkroom 2: "A shared trunk. One key each. Same key."
- Hearth 2: "An armchair. There will now be a discussion about the armchair."

### 6.6 Docket notes (owned by `rpg-content`; the voice expected)

- "Lines checked. One was not a line. Apologized to the eel."
- "Borrowed sugar. Was given sugar, a chair and a full account of the neighbor's knee."
- "Ferry unloaded. Ferry then loaded, as it turned out to be the wrong ferry."
- Send-off: "Somebody waved from the door. Walked taller as far as the corner."
- Send-off: "Was waved off properly. The gulls took it personally and waved too."

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

**Rewards.** The lodge spends Shells through the kit and grants none. No Pearls anywhere.

| Moment | Call | Note |
|---|---|---|
| First visit | `rpgMoments.firstTry('rpg-lodge')` | once per member, by the platform |
| First contribution of the local day | `rpgMoments.dayDone('rpg-lodge')`, after every successful `contribute` (it pays once a day) | "a contribution counts as a finished scene, at most once a day". `rpg-save` does not have this call yet (request S2). Until it does, contributions pay nothing and no UI mentions a reward |
| Errand finds | inside `rpg.claimTimer` | materials to both heroes |

**Notices.** One kind, class `app` (goes to the daily digest, never an instant push): on a claim, the claiming
phone sends the **partner** `rpgMoments.tell('errand-back', { link: rpgLinks.lodge(), line })`, line
"{hero} is back from {errandName}. The docket is on the door." The link never changes, so repeats collapse into one. There is no notice that an errand
has finished unopened, because no phone may be awake to send it and nothing is lost by finding out later. No
notice for waves, contributions, the bunk pick, or anything a partner has not done.

**Feed.** "Station level raised" is posted **by `rpg-save`**; the lodge must not post it again. The lodge posts
one line, when a bunk pick settles: `rpgMoments.post('lodger', '{lodger} has moved into the Ropewalk.', {
weight: 1, dedupeKey: 'rpg.lodger.' + chapterId, link: rpgLinks.lodge() })`. Skipped if the story scene set the
flag (the scene has its own festival line).

**Yarn.** `station.built { station, level }` (4.7) and `errand.back { errandId, hero, waved: 0 | 1 }` with `by` =
the errand's owner.

**Stats.** None of its own. `rpg-quests` counts Odd Jobs with goal `errand` from `errand.back` entries. No
per-partner contribution totals exist in data or on screen.

**Hub.** The lodge supplies no `todayItem` and no home widget (the hub is the only Adventure module that does).

---

## 8. Juice and delight

### 8.1 Station ceremony (about 2.5 s, "Skip" from the start)

1. Scene scrolls into view; the bay's `highlight` pulses. `rpgSfx.knot()`.
2. At 500 ms the level prop changes; the new object is there. `rpgSfx.levelUp()`, `rpgHaptics.levelUp()`,
   `celebrate('stars')` once.
3. At 900 ms a card rises: "Workbench, level 2", the ceremony line, "Now: {gives}", and the plaque with both
   names in a two-color rope mark if both added to it. Buttons "Lovely" and, when available, the station's
   "Use it" link.

### 8.2 Small moments

- **Leaving.** The hero figure waves and slides out of the row (400 ms); the coat peg swings once.
- **The wave.** Tapping "Wave off" plays a paper flag unfurling, a soft two-note whistle and a light haptic. On
  the owner's phone, if open, the flag appears on the row and the hero's peg gives a tiny hop.
- **Putting in.** Items hop from the stepper into the pile one by one (at most 8 drawn, 60 ms apart), with a
  rising plink each; the bar follows.
- **The mantle.** One more mug for every lodger, drawn by the art kit. The first time a mug is added the
  Marigold line is "That is another mug. I have a system."
- **Docket numbers** look official and mean nothing.
- **Fray** sits on the peg of any hero who is out, or on the second peg in a solo game, `FrayMascot` size 32.
- **Quiet craft.** Two lodgers in the scene are different most days, so the shed never looks quite the same.

---

## 9. Accessibility and settings

- Everything the scene offers is also in the station list and lodger list, as real buttons. The scene has the
  text from `describeRopewalk`.
- Level is given as text ("Level 3 of 5"), never by pips or color alone. Covered costs say "In".
- Steppers have labels such as "Spare line to put in". Buttons are at least 44 px high.
- Reduced motion: no sliding, hopping or pulsing; state changes cross-fade in at most 200 ms; `celebrate` is not
  called. Sound and haptics follow their own platform switches.
- Quick reveals (`rpg-ui`) opens the bunk envelope and reward summary at once.
- Screen reader: when a docket arrives or a station levels while the shed is open, one polite live-region
  sentence. The ceremony card takes focus and returns it on close.
- Text at 200 percent wraps; no horizontal scroll at 360 px; both themes through semantic tokens.
- No settings of its own. The notice switch for "errands back" lives with the hub's notice switches.

---

## 10. Acceptance checklist

1. Before chapter 0 is tied, `/f/rpg-lodge` shows Marigold's closed-door state and a way back to the map; after,
   it opens with six level 1 stations.
2. The scene and the station list always show the same levels, on both phones.
3. A contribution lowers only the tapping partner's materials, raises progress on both phones within a second,
   and adds one plaque line.
4. The contribution stepper cannot exceed what is left or what I have; a tap that has become unnecessary because
   the partner filled the row changes nothing and says "That part is already in."
5. Filling the last gap raises the level at once, once, even when both phones do it in the same moment; the
   surplus counts toward the next level.
6. Cutting the connection right after "Put it in" and reopening does not spend twice and ends with either the
   contribution recorded or nothing spent (depends on S2b; verified against the fake server).
7. Each phone sees each new station level's ceremony exactly once; a new member sees none for older levels.
8. The station feed line appears once per level (posted by `rpg-save`); the lodge adds no duplicate.
9. I can send my hero on 2, 4 or 8 hour errands; one slot below Bunkroom 4, two at 4 and above; two devices of
   the same member cannot fill one slot twice.
10. Only my partner can wave my errand off, once, before it ends; the docket then has one more roll (one for all
    six core errands) and a send-off line.
11. A finished errand opened a minute or a month later gives the same finds, and nothing extra.
12. Whichever phone opens a docket first, both heroes receive the finds once, and the other phone can still open
    the same docket with the same text.
13. The partner gets at most one live "errand back" notice, in the digest class; nothing is sent for a merely
    finished errand.
14. After a tie-up with no `bunk` flag the spare bunk card appears; equal picks move that candidate in,
    different picks resolve to the same one on both phones, and a solo player settles it alone.
15. Lodgers appear in the scene (at most four) and the list (all), and their chatter changes after one and two
    more tied chapters.
16. Offline, the lodge renders from cache, all four transactions are disabled with one calm line, and nothing is
    queued that could surprise anyone later.
17. No screen shows totals per partner, a countdown, time since a visit, or any word on the banned list
    (`strings.test.ts` runs `lintTemplate` on every string).
18. With no station definitions in content, the lodge still opens, errands work and stations are read-only.
19. 360 px wide in both themes with no horizontal scroll; with reduced motion on, nothing slides or pulses; all
    controls have accessible names.
20. **Two-phone scenario** (`e2e.play.mjs`): both phones seed (11.6) and open the lodge. A sends a quick errand;
    B sees "Out" and taps "Wave off"; A sees "waved you off". When it ends, B opens the docket; A then opens the
    same docket and the note text matches. A puts in half the Workbench cost, B the rest; both see the level 2
    ceremony and a plaque with both names. Both seal different bunk picks; both show the same new lodger.
    Screenshots of the shed, station sheet, docket and ceremony from both phones.

---

## 11. Build notes

### 11.1 Files

| File | Holds | Lines |
|---|---|---|
| `feature.ts` | `id: 'rpg-lodge'`, `title: 'The Ropewalk'`, `tagline: 'Home, with a workbench'`, `icon: '🪢'`, `load`, `status: 'ready'`, `listed: false` (reached from the hub), `needsPartner: false`, `shelf: 'adventure'`, `models: ['shared-state', 'coop']`, `minutes: [1, 5]`, `soloPlay: 'full'`, `offlineSolo: false`, `order: 40` | 25 |
| `App.tsx` | gate, content, routes, `LodgeContext` | 110 |
| `Shed.tsx` | the main screen and its blocks | 190 |
| `StationSheet.tsx`, `Plaque.tsx` | sheet, steppers, pending-note logic, plaque | 230 |
| `Errands.tsx`, `Docket.tsx` | door rows, picker, docket | 220 |
| `Bunk.tsx`, `Lodgers.tsx`, `Beam.tsx` | the pick, the list, the beam | 200 |
| `Ceremony.tsx` | the overlay | 80 |
| `model.ts` | all pure rules: costs, limits, pct, rows, ids, dockets, lodgers, notches | 170 |
| `adapters.ts` | `errandView`, `stationDefs`, `pickListFor`, `usePlaquesCompat`, moment shims | 90 |
| `seen.ts` | load, create, merge helpers | 50 |
| `strings.ts`, `chatter.ts` | every string | 180 |
| `dev.tsx` | development routes | 40 |
| `README.md`, `e2e.play.mjs`, `*.test.ts` | per the platform contract | — |

Build order: model and adapters with tests → shed and errands → station sheet and ceremony → bunk and lodgers →
beam. If time runs short cut the beam first, then lodger detail.

### 11.2 Pure units that need tests

- `limits`, `pct`, `stuck`: zero cost rows, overshoot, unknown item, level 5.
- `errandId`: same inputs give the same id; count within a day; length at most 58 with a 36-character member id.
- `errandRows`: every row state, both slots, Fray, no partner, a slot 2 errand still out.
- `errandView`: the engine's `ErrandDef` maps to the view; an unknown errand id gives the 4.9 row.
- `docketFor`: stable; note and send-off line picked independently; empty arrays fall back to a fixed line.
- `resolveBunk`: symmetric in who calls it, agreement, both split outcomes over seeds; `openPick` order,
  filtering of current lodgers, single candidate.
- `warmth`, `seated` (newest always in, at most four, stable within a UTC day).
- `notches`: groups plaques by `stationId` and `towardLevel`, joins with `builtAt`.
- `lodgeNews` (dockets, levels, lodgers against `seen`), including the first visit.
- `strings.test.ts`: `lintTemplate` over everything; counts from section 6.
- Two-client tests with `createFakeServer`: both fill the last gap; both claim; retry with the same key.

### 11.3 Time

Use `now()` from `@/core/sdk`, re-render on a 20 second interval while visible, and once at the nearest
`backAt`. No timers while hidden.

### 11.4 Contract gaps, requests and fallbacks

File each as `docs/requests/rpg-lodge--<topic>.md` at build time if it is still open. Each fallback lives in
`adapters.ts` only.

| # | To | Gap and request | Fallback |
|---|---|---|---|
| C1 | `rpg-content` | **Type settled:** `rpg-engine` 3.12 has `StationDef { id, name, desc, gives[5], levels[] }`, kind `'station'` and `CorePack.stations?`. Still needed: the six definitions with the data of 4.2 | **Blocks building stations** (not the rest). Read-only stations; errands and lodgers work |
| C2 | `rpg-pack-deeps` | **Settled in the engine:** `ErrandDef` has content's shape, and `resolveTimed` reads `errandId`, `bonusRolls` and the send-off for kind `'errand'` (its 4.20). Only the Deeps pack still writes `title`, `tableId`, `dockets` | An errand that lacks `hours`, `rolls` or `lootTableId` is not offered |
| C3 | `rpg-content` | Loot weights for `loot-errand-2h/-4h/-8h` (4.4) | Whatever ships |
| C4 | packs | **Type settled:** kind `'pickList'`, `PickListDef { id, title, options: { id, label, blurb }[] }`. Lists are found as in 4.6; option `id` is the NPC or Loose End id; order frozen after release | `chatter.ts` holds the 12 candidates of chapters 0 to 3 (id, name, blurb copied from the Shallows pack); later chapters show no card |
| S1 | `rpg-save` | `usePlaques(stationId?): PlaqueDoc[]`, oldest first | Read-only `useCollection(COLLECTIONS.plaques)` through `migrate('plaques', …)` |
| S2 | `rpg-save` | `rpgMoments.dayDone(moduleId): Promise<RewardReceipt>`, one call shared with `rpg-fishing` and `rpg-galley`: `grantKey('quest.scene', 'day.' + moduleId + '.' + today, moduleId)` plus `stampQuestDay(moduleId)`; safe to repeat. `nodeDone` cannot do this: it needs a run receipt | No reward, no mention of one; noted in the README |
| S2b | `rpg-save` | `contribute` spends Shells before its batch. Give its receipt the `paying → paid → done` states `buy` has, so a retry with the same key never spends twice | The pending note still avoids a second tap; the small crash window is noted in the README |
| S3 | `rpg-save` | `contribute` accepts an empty part and re-checks the cost (4.2, "Set it in place") | One spare line under a new key |
| T1 | `rpg-story` | When the `pick` beat is built, write flag `bunk` (1-based index) on the chapter, resolve a split with 4.6's rule, and skip the beat if the flag is set | The lodge asks; both can exist because the flag is the only truth |
| G1 | `rpg-gear`, `rpg-galley`, `rpg-expedition`, `rpg-hero`, `rpg-battle`, `rpg-chronicle` | Implement the effects in 4.2 | Edit the `gives` string to what ships |

Two points where the architect's brief and the platform disagree, settled here:

- The brief says Shells come from "each contributor's own wallet". The services in the repository keep one
  shared couple wallet; the meta spec describes one per partner. The lodge works with either because it only
  calls the kit and shows `useWallet().shells`.
- The brief has the lodger pick inside a story scene, but `rpg-story` lists `pick` as "later". The lodge-side
  card keeps lodgers in v1.

### 11.5 Risks

| Risk | Mitigation |
|---|---|
| `contribute`, `startTimer`, `sendOff` and `claimTimer` bodies are "may follow" work in `rpg-save` | Signatures are fixed; build against `createFakeServer`, and check they are live before setting `status: 'ready'` (use `'beta'` until then) |
| Errands flood the economy, because both heroes receive every find | C3 weights; numbers live in content and can be tuned without touching the lodge |
| Effects promised but not built | The honesty rule and G1 |
| The scene's bays are small targets at 360 px | The art kit guarantees 112 by 90 px; the list duplicates every action |
| Flags for ten chapters means ten subscriptions | They are tiny cached documents; measure once, then leave alone |

### 11.6 Development routes (inside `import.meta.env.DEV`, absent from production)

- `/dev/seed`: creates the campaign and a Tender from `fixtures.party.heroes[seat].build` if missing, ties
  `ch0` with `rpg.tieLine`, grants 30 of each material with the key `dev-lodge-{memberId}`, and 60 Shells
  through `rewards.grant` (the one permitted import of rewards, development only). Then opens `/`.
- `/dev/quick`: starts the 2 hour errand in slot 1 through the normal path with `durationMs: 6000`.

### 11.7 v1 and later

**v1:** the shed with scene and list; station sheet, contributions, plaques, ceremony; errands with wave and
docket; the spare bunk, lodger list and chatter for chapters 0 to 3; the beam; all states, offline, reduced
motion; development routes and the two-phone scenario.

**Later:**

- **Stores.** Bosun Thistle keeps a supply shelf: five fixed rows, no rotation, no sales. True word, fair-weather
  token, sturdy patch and NOW stamp at 25 Shells each, 3 spare line at 12, bought with `rpg.buy` for the
  buyer's own satchel (needs a recipient option). Thistle speaks in measurements only: "Patches: four. Sturdy: all."
- **The Hearth shelf.** The center object of every settled Snarl (`SnarlCenter`), each with one line on what
  became of it. Read from the codex; stores nothing.
- **Lodger perks.** One tiny effect each, always for both heroes (Fennel: errand flags come in more colors;
  Mallow: one free simple meal a day). Never a reason to regret a pick.
- Level 4 and 5 art (the art kit's "later"); a festival dressing of the shed.
- Choosing your own send-off line; a one-word note tucked in the coat pocket.
- Pair chatter between two lodgers who know each other; chatter for chapters 4 to 6 (nine candidates).
- Regional errand destinations with their own dockets; a scrapbook of favorite dockets.

### 11.8 Changes

1. "To the bench" opens `/f/rpg-gear/bench` and "To the plots" opens `/f/rpg-galley/plots` (3.2).
2. `gives` of Galley and Hearth now say what `rpg-galley` and `rpg-chronicle` ship (4.2).
3. Pick lists are `ch0-bunk` to `ch3-bunk`, not `c0-bunk`; lookup in 4.6.
4. `rpgMoments.lodgeDay()` is renamed `rpgMoments.dayDone(moduleId)`, shared by three modules (7, S2).
5. `errandView` maps one shape, the engine's. C1, C2 and C4 are settled at type level.
