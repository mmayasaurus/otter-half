# rpg-galley — Galley and Glasshouse

Kind: feature · Size: M · Priority: 3 · Build wave: 4
Depends on: `rpg-engine`, `rpg-content`, `rpg-save`, `rpg-art`, `rpg-ui`
Code: `src/features/rpg-galley/` · Route: `/f/rpg-galley` · Collections: `rpg-galley.*`

Read with `docs/BRIEF.md`, `docs/PLATFORM.md` and `docs/specs/rpg/_overview.md`. Vocabulary (Tender, Fray, Tether,
Paws, Grit, Poise ...) is fixed by the overview, section 2.2. Kit calls use the signatures of `rpg-save.md`,
`rpg-engine.md`, `rpg-content.md` and `rpg-ui.md`. Anything a sibling has not published is listed in 11.4 **with a
fallback**, and every fallback lives in one file (`adapt.ts`), so the build never waits.

---

## 1. Summary and fantasy

The Ropewalk has a stove, a glass lean-to and a keeper, Marigold Bilge, who is proud of being a dreadful cook. You plant
odd seeds that take their time, pick what grows, and put two or three things in a pot to find out what they are. Good
meals go aboard your expedition and help both heroes. Everything grown and cooked is for two: a plot feeds both
kitbags, and the best thing you can do for your partner's squash is water it and leave a tag.

**First thirty seconds.** A crate with your name on it: "Marigold left this. It was going to be a pie." Six kinds of
vegetable tumble onto the counter. One page of the recipe book is legible, two ingredients. You tap both, press **Cook
it**, the lid rattles, and out comes **Broth, Plain**, rated two spoons: "Edible. I am disappointed." The next page is
smudged except for one word.

**After a month.** The book is what lasts: forty recipes found by trying, each marked with who made it first, and every
off-recipe experiment inks in one more clue, so no pot is ever wasted. Around it, a drawer of harvest tags in each
other's words, bigger plots and a better stove as the lodge grows, and the running mystery of whether anybody will ever
make a biscuit.

---

## 2. Modes and two-player model

Model: **shared-state co-op, asynchronous.** No mode picker, turns, timers to beat or shared screen. Unlimited, costs no
Steps. Both phones read the same documents, so when both are here everything simply updates live.

| Thing | Belongs to | Who acts | Alone or partner away |
|---|---|---|---|
| Plots | both | anyone plants, anyone picks | full |
| Harvest | each partner gets the full yield | first phone to tap picks for both | the other kitbag is filled too, waiting |
| Watering | the partner who did **not** plant | once per plot, before it is ready | nothing is lost by no watering: it is a bonus of 1 |
| Ingredients | each partner's own (`rpg-save.mats`) | only my own are spent when I cook | full |
| Cooked meals | both, on one shared shelf | anyone sends one aboard | full |
| Provisions (snacks, brews) | one for each partner | whoever cooks gives both | full |
| Recipe book | both | anyone's experiment adds clues for both | full |
| Taste stamps | each partner's own opinion | shown once both have stamped | my stamp waits, unseen |

**What each phone sees**

| Moment | Phone A | Phone B |
|---|---|---|
| A plants | the seed drops, "Ready around 4:10" | the plot shows "Planted by A" and a **Water it** button |
| B waters | a small tag hangs on the plot; the text stays folded until picking | "Watered. One more of everything." and an optional tag to write |
| A picks | basket, both yields, B's tag unfolds | next visit: plot empty; "A picked the kelp. 3 in your bag." in "Lately" |
| A cooks a new recipe | the reveal, then the book page | the page appears in the book with "First made by A"; a book badge until opened |
| A sends a meal aboard | chips fly to the expedition strip | the menu board shows the meal with "Sent by A" |

**Together at the same time.** Nothing locks. Two people planting in the same plot at once both succeed (4.2, rule 4).
Two people picking the same plot get one harvest and the same summary. Two people cooking at once cook two pots.

**No partner yet, or a partner without a Tender** (`useParty().fray`): Fray holds the watering can, so every plot planted in
that state counts as watered (caption "Fray held the can. Mostly upright."). Provisions give me 2 instead of 1 each. Taste
stamps show at once. No copy mentions an absent person.

**Offline.** Reading everything, browsing the book and stamping work from cache. Planting, watering, picking, cooking and
sending aboard need the server; their buttons are disabled with one line at the top: "The stove is out until the signal
is back. Nothing burns." Nothing is queued except stamps, clue ink and tag text.

**Realtime.** No channel and no presence keys of its own; `RpgGate` already sets `rpg: 1`.

---

## 3. Screens and flows

`feature.ts`:

| Field | Value |
|---|---|
| `id`, `title`, `icon` | `rpg-galley`, "Galley and Glasshouse", 🍲 |
| `tagline` | "Slow things and hot things" |
| `shelf`, `models`, `minutes` | `adventure`, `['coop', 'shared-state']`, `[1, 6]` |
| `soloPlay`, `needsPartner`, `offlineSolo`, `listed` | `full`, `false`, `false`, `true` |
| `keywords` | cook, garden, plants, recipes, meals, seeds, stove |
| `description` | "Plant slow seeds, water each other's plots, and put two or three things in a pot to see what they become. Meals go aboard your expedition and help both heroes. Nothing wilts and nothing spoils." |

`App.tsx` = `<RpgGate whenNone={<ToHub />}>` around `<RpgUiProvider>` and the routes. Every screen is an `RpgScreen` with a
warm `tint` and a sticky footer `SegmentedControl`: **Stove · Glasshouse · Book**.

| Route | Screen |
|---|---|
| `/` | Stove (3.1) |
| `/plots` | Glasshouse (3.3) |
| `/book` | Recipe book (3.4) |
| `/book/:recipeId` | One page (3.5). Unknown id: `nav.go('/book', { replace: true })` |
| `/dev` | dev builds only (11.3) |

**Closed state.** Until `campaign.linesTied` includes `'ch2'`, every route shows `EmptyState`: "The stove is being argued
with." / "Come back once the second line is tied." Button "To the map" → `rpgLinks.hub()`. No Tender yet: `RpgNotice
kind="no-hero"`. Loading: skeletons of the same shape. Full paths from `rpgLinks` open through `rpgLinks.parse` and
`nav.open`.

### 3.1 Stove (`/`)

**Purpose:** pick two or three things, cook, find out. Top to bottom:

1. **Marigold's line** (4.9): one sentence in a speech card with the label "Marigold". Text only; this module has no
   portrait dependency.
2. **Aboard** (menu board). With an active expedition: "Menu for {expedition title or "this trip"}", then one row per meal
   slot (4.6): filled ("Broth, Plain · Sent by Pip") or empty ("Room for a meal"). Tapping an empty slot scrolls to the
   shelf. Without one: "No trip on the slate. Meals keep." and no rows.
3. **The shelf:** cooked meals, up to 6 cards: name, effect line, "Cooked by {name}". Tap → dish sheet (3.2). Empty:
   "The shelf is empty. It has excellent acoustics."
4. **The pot:** a large SVG pot with three wells. Under it a wrap of **ingredient chips** (icon, name, my count), only those I
   own, sorted by catalog order. Tap a chip → it hops into the next free well and its count drops visually; tap a well →
   it hops back. The same ingredient may go in more than once if I have it. A fourth tap wobbles the pot.
5. **What it might be,** one line under the pot:
   - 0 or 1 in: "Two or three things. Marigold is firm on this."
   - a known recipe: its name and effect;
   - a mix we have tried: "We have had this. It was Something Warm.";
   - otherwise: "Nobody has written this one down."
6. Primary **"Cook it"** in the thumb zone. Disabled with its reason on the button: "Two things at least", "The shelf is
   full" (6 meals and the mix is not a known provision), "Offline". Secondary **"From the book"** opens a sheet listing known
   recipes that I have the ingredients for right now; choosing one fills the pot.
7. **Lately:** the last five events from dishes and tags, newest first, no times: "Pip made Rope Toffee. One is in your
   bag." Tap → the page or the plot.

**No ingredients at all:** the pot is replaced by "The counter is bare. The Glasshouse is through there." with a button to
`/plots`.

**Cooking** (1.6 s, one tap skips; 250 ms with reduced motion or `quickReveals`): lid on, three rattles, pause, lid off,
then the **result sheet**:

- a known or new recipe: name, desc, spoons (4.8), Marigold's verdict, effect line; a new one adds a "New page" ribbon;
- Something Warm: the dish, its line, and the clue: "This was close to something. A page has ink on it." with **See the page**;
- a page the stove cannot manage yet: "This is nearly something. The stove is not up to it yet." and which condition opens
  it (4.4);
- Buttons: meals "On the shelf" (closes) and, if a slot is free, **"Send it aboard"**; provisions "One each, packed away"
  and a link **Pack for a trip** → `/f/rpg-gear/stores` when `getFeature('rpg-gear')` exists; always "Another pot".

**Errors.** `short` (another of my devices spent it): "One of those has gone. The pot is as you left it." Any other
rejection: `rpgErrorLine(reason)`; the wells keep their contents.

### 3.2 Dish sheet

Name, desc, "Cooked by {name}", and exactly what it would do **now** as chips from `applyMeal` (4.5): "+1 Tether", "+1 Grit",
"Gives back a Paw", "1 sturdy patch aboard", "Whole trip: calmer hands". Primary **"Send it aboard"**, disabled with a reason:
"No trip on the slate", "Something is in play. The hatch opens after it", "The menu is full", "One of these is aboard
already", "Nothing to add right now. It keeps". Secondary **"Eat it here"** → confirm "It helps nobody aboard, but it is
warm." → the dish is gone and Marigold comments.

### 3.3 Glasshouse (`/plots`)

A slanted glass frame drawn once in SVG; plots in a two-column grid (one column below 340 px of content width).

| Plot state | Shows | Tap |
|---|---|---|
| Free | bare soil, "Plant something" | seed drawer |
| Growing, mine | plant at stage 1 to 4, name, "Ready around 4:10", a folded tag if one hangs there | sheet: details, "Pip watered this" or nothing at all |
| Growing, partner's | same, plus **Water it** | waters |
| Growing, watered | a droplet and the word "Watered" | details |
| Ready | plant swaying, a bell shape and the word "Ready" | picks |
| Not built | outline, "The Glasshouse has room to grow" (one such card at most) | `rpgLinks.lodge('glasshouse')` if `getFeature('rpg-lodge')` |

- Times are local clock times ("around 4:10", "tomorrow around 7:40"). There is no ticking countdown; the screen recomputes
  every 20 s while visible.
- Header buttons when they apply to two or more plots: **Pick everything**, **Water all of Pip's**.
- **Seed drawer** (sheet): unlocked seeds as rows with icon, name, "3 hours", what it grows and how many each. The seed I
  planted last is first. Locked seeds appear as closed packets with their condition ("Opens at Glasshouse 3, or with the
  fourth line tied"). Tap plants at once and closes the sheet. Seeds are never used up.
- **Tag sheet** after watering one plot: "Tie a tag on it?" `TextField` (60 characters), three rotating suggestions as chips
  (6.6), **Tie it on** / **No tag**. Closing is "No tag".
- **Picking:** the plant pops out, the basket shows "You 3 · Pip 3 kelp frond", then the tag unfolds in place with "From
  Pip". "Pick everything" shows one combined basket and a stack of tags.
- **Tag drawer** at the bottom: "Tags kept ({n})" opens the last 100, newest first, seed name and text, no dates.

### 3.4 Recipe book (`/book`)

Header: "{found} of 40 pages" and a filter `SegmentedControl` **All · Meals · Provisions**. Pages in book order in three
sections: "Front of the book", "The middle shelf", "The back pages" (tiers 1 to 3).

- **Found:** name, icon, spoons, "First made by {name}".
- **Not found:** a smudged card. Legible ingredients show as icons with names, the rest as blots: "Dune potato, and
  something else". The number of blots is always true.
- **Tier not open:** the section has one line on what opens it (4.4); clues already inked stay visible.
- Below: "Things that were Something Warm" opens the list of mixes tried, so nobody repeats one by accident.

Empty is impossible: page 1 (Broth, Plain) starts fully legible.

### 3.5 One page (`/book/:recipeId`)

Found: name, desc, ingredients with my counts, effect, spoons, verdict, "First made by {name}", "Made {n} times", taste
stamps, and **"Cook this"** (fills the pot and goes to `/`; if short, the button reads "2 more dune potato", disabled).
Not found: the smudged version with "Put these in the pot".

**Taste stamps.** "What did you make of it?" Three stamps: **Again, please · Once was plenty · Character building.** Mine is
marked at once. The partner's shows only when both exist: "Two of a kind" if equal, otherwise both stamps side by side
with no comment. Until then: "Pip's stamp is folded over" only if theirs exists, else nothing. A stamp can be changed any
time.

---

## 4. Rules and mechanics

All logic below is pure, integer only, and takes `now`, the campaign seed and documents as arguments. No `Math.random`, no
`Date.now()`: time is `now()` from `@/core/sdk`.

### 4.1 The welcome crate

On the first mount after the gate opens, each phone calls once for its own member:
`rpg.grant({ mats: { 'kelp-frond': 3, 'kettle-moss': 2, 'dune-potato': 2, 'harbor-bean': 2, 'sea-fennel': 1, 'reed-sugar': 1 } }, 'galley.crate.' + me, { to: me })`.
The key makes it once per member forever. The crate card shows when the returned receipt is not a duplicate. Offline: tried
again on the next mount with a connection.

### 4.2 Plots

1. **Count** by Glasshouse level (`useStations().glasshouse.level`): 1 → 3, 2 → 4, 3 → 5, 4 → 6, 5 → 8.
2. **A plot is a timer.** Planting: `id = 'plot-' + newId()`, then
   `rpg.startTimer({ id, kind: 'plot', durationMs, seedKey: id, payload: { plot, seedId, fray } })` where `plot` is the index
   tapped (0-based) and `fray` is `useParty().fray` at that moment.
3. **Open timer:** `kind === 'plot'`, `status === 'running'`, and its tag document (5.1) has no `picked`.
4. **`assignPlots(timers, count)`**: sort open timers by `startedAt`, then `id`. Each takes its `payload.plot` if that is
   free and `< count`, else the lowest free plot, else it goes to the **windowsill** list, drawn as an extra pot under the
   grid with the same actions. So two people planting in one plot both keep their seed. Planting is refused when no plot
   is free in `assignPlots`.
5. **Duration** = the seed's hours × 3,600,000. Exception: if the couple has no plot timer and no tag document at all, the
   first planting takes **10 minutes**: "Marigold had that one started."
6. **Ready** when `timedProgress(t, now).msLeft <= 0`. Growth stage = `1 + min(3, floor(pct / 25))`; ready is its own drawing.
   A ready plot waits forever. Nothing wilts, shrinks or grows past its yield.
7. **Watering:** only a real partner who is not `ownerId`, once, before ready: `rpg.sendOff(id)`. If it rejects because the
   plot is ready or already watered, refresh and say nothing. A tag text, if written, is then merged into `tags/{id}`.
   "Water all" waters in plot order, one call at a time, with no tag sheet.
8. **Yield** (each partner receives this): the seed's amount, **+1** when `sendOff` is set or `payload.fray` is true. For a seed
   that grows several things the +1 goes on the first. The engine's general +20 percent for a send-off is **not** used
   for plots; the numbers are this module's.
9. **Picking**, in this order:
   1. `rpg.grant({ mats: yield }, 'plot.' + id, { to: 'each' })`. The key makes it once for the couple; the second phone
      gets the same receipt.
   2. `merge tags/{id} { v, seedId, picked: { by, at, got } }`.
   3. If the receipt was not a duplicate: `inc book/main.harvests` by 1.
   4. `rpg.claimTimer(id)`: it only retires the timer (the engine finishes a `plot` by time and gives nothing). Best effort:
      a rejection is ignored; rule 3 already frees the plot.

   A crash after step 1 leaves the plot looking ready; picking again returns the same receipt and finishes the rest.
10. **Rolled seeds** pick their ingredients when picked, with
    `rollInt(campaign.seed, rollKey('timed', id, 0, 'party', 'pick', i), pool.length)`, so both phones agree. The pool is
    every ingredient some unlocked ordinary seed grows, in catalog order, computed on the picking phone.

### 4.3 Seeds

Seeds are kinds, not stock: once open, a packet is open for good and can be planted without limit. A seed is open when its
rule holds **or** a campaign flag named `seed-{shortId}` (or ending in `-seed-{shortId}`) is set. Flags travel in any
`Bundle`, which is how caches, errands and Tending can hand out packets without this module knowing about them.

| # | id (`sd-` +) | Name | Hours | Grows (each) | Opens |
|---|---|---|---|---|---|
| 1 | `kelp` | Kelp, Ordinary | 2 | 2 `kelp-frond` | start |
| 2 | `moss` | Kettle Moss | 2 | 2 `kettle-moss` | start |
| 3 | `fennel` | Sea Fennel, Upright | 3 | 2 `sea-fennel` | start |
| 4 | `bean` | Harbor Bean | 3 | 2 `harbor-bean` | start |
| 5 | `potato` | Dune Potato | 4 | 3 `dune-potato` | start |
| 6 | `reed` | Sugar Reed | 4 | 3 `reed-sugar` | start |
| 7 | `plum` | Salt Plum, Dwarf | 6 | 3 `salt-plum` | start |
| 8 | `onion` | Bell Onion | 6 | 3 `bell-onion` | Glasshouse 3, or `ch4` tied |
| 9 | `lemon` | Tide Lemon | 8 | 3 `tide-lemon` | Glasshouse 3, or `ch4` tied |
| 10 | `mushroom` | Fog Mushroom | 8 | 3 `fog-mushroom` | Glasshouse 3, or `ch4` tied |
| 11 | `dulse` | Pepper Dulse | 10 | 3 `pepper-dulse` | Glasshouse 5, or `ch6` tied |
| 12 | `squash` | Lantern Squash | 12 | 4 `lantern-squash` | Glasshouse 5, or `ch6` tied |
| 13 | `assorted` | Seeds, Assorted | 5 | 3 rolls of 1 | 5 harvests |
| 14 | `mislabeled` | Kelp, Supposedly | 4 | 1 roll of 3, never kelp | 12 harvests |
| 15 | `slow` | The Slow One | 12 | 3 rolls of 2 | 25 harvests |

`harvests` is `book/main.harvests`. The chapter alternative exists so the lodge is never required.

### 4.4 Cooking

**Mix.** 2 or 3 ingredients, order ignored, repeats allowed. Each ingredient has a permanent letter; the **mix key** is the
sorted letters:

| a | b | c | d | e | f |
|---|---|---|---|---|---|
| `kelp-frond` | `sea-fennel` | `salt-plum` | `reed-sugar` | `kettle-moss` | `dune-potato` |

| g | h | i | j | k | l |
|---|---|---|---|---|---|
| `harbor-bean` | `bell-onion` | `tide-lemon` | `fog-mushroom` | `lantern-squash` | `pepper-dulse` |

**Tiers.** Tier 1 is always open. Tier 2: Galley level 2, or `ch4` tied. Tier 3: Galley level 4, or `ch6` tied.

**`resolveMix(key, tiersOpen)`**:

1. Exactly a recipe of an open tier → that recipe.
2. Exactly a recipe of a closed tier → **Something Warm**, flagged `later: tier`. The mix is *not* recorded as tried, and that
   page becomes fully legible.
3. Anything else → **Something Warm**, the mix is recorded as tried, and one clue is inked.

**Clue** (`nextClue(key, found, ink, tiersOpen)`): among unfound recipes of open tiers whose ink is below `size - 1`, take the
one with the largest multiset overlap with the mix; ties go to the lowest book number. Raise its ink by 1. Ink reveals
ingredients in the order the recipe lists them. `size - 1` keeps one blot, so finding is still a guess, among at most
12. If no recipe qualifies, there is no clue and the sheet says "Every page has what ink it can hold." So at most 60
experiments ink every page as far as it goes, and no page depends on luck.

**The transaction** (exactly once, safe to interrupt). `dishId = newId()`:

```
1. db.set('rpg-galley.dishes', dishId, { v, id, mix, recipeId | null, by: me, at: now(), kind, state: 'pot', later? }, { ifRev: 0 })
2. pay   meal:      ok = await rpg.spendMaterials(cost, 'cook.' + dishId)
         provision: r  = await rpg.exchange({ key: 'cook.' + dishId, cost, bundle: { mats: made }, to })
   false / null -> db.del the dish, show the `short` line, stop
3. book  recipe:    await rpg.discover('recipe', 'gl-' + recipeId, me)
         otherwise: merge book/main { tries: { [mix]: 1 }, ink: { [recipeId]: n } }
4. db.update the dish: 'pot' -> 'shelf' (meal) or 'handed' (provision, with `got`)
5. the phone whose step 4 changed the state: rpgMoments.bump('rpg.meals', 1); daily reward (7.1); first-page moments (7.3)
```

- Step 3 may run twice after an interruption; the "made n times" count can then be one high, which is accepted.
- **Repair.** On mount and on reconnect, any dish with `state: 'pot'`, `by: me` and older than 10 s resumes at step 2; the
  key makes paying idempotent. No reveal plays; it shows in "Lately".
- `made` is `{ [supplyId]: n }`; `to` is `'each'`, or the literal `'me'` with `2n` when `useParty().fray` (`exchange` takes no member id).
- **The shelf** holds 6 meals. A mix that is not a known provision needs a free place before cooking. Two phones cooking
  into the last place may make 7; that is accepted and nothing is thrown away.
- Something Warm is a meal and goes on the shelf like any other.

### 4.5 What a meal does

```ts
interface MealEffect { tether?: number; grit?: number; paws?: number; load?: Record<Id, number>; buff?: Id }
```

`applyMeal(expedition, effect, has): { patch: ExpeditionPatch; chips: Chip[] }` returns absolute, clamped values:

| Part | Rule |
|---|---|
| `tether` | `min(5, tether + n)` |
| `grit` | `min(3, grit + n)` |
| `paws` | `min(3, paws + n)`: it gives a **spent** Paw back. An expedition never holds more than 3 |
| `load` | `supplies[id] = min(9, supplies[id] + n)`; skipped if a new key would exceed 12 |
| `buff` | added when `has(buff)`, not already held, and fewer than 8 are held; **otherwise +1 Tether instead** |

Only real changes make a chip. If there are none, the meal cannot be sent; it keeps. The effect line in the book is generated
from `MealEffect` with the same words, never written by hand, and names the Tether instead when `has(buff)` is false.

**Trip-long buffs** (no charge, so `rpg-expedition` keeps them for the whole trip). Defined in `rpg-content` (11.4, C2):

| Buff id | Words | `perks` |
|---|---|---|
| `meal-hearty` | "Whole trip: a little cover at the start" | `startCoverPct: 10` |
| `meal-steady` | "Whole trip: Poise comes back easier" | `steadyPct: 15` |
| `meal-cheerful` | "Whole trip: a better Rally" | `rallyPct: 15` |
| `meal-bright` | "Whole trip: a stronger first move" | `firstHitPct: 15` |
| `meal-sharp` | "Whole trip: marks cash in for more" | `cashBonusPct: 10` |
| `meal-ready` | "Whole trip: one more Focus at the start" | `startFocus: 1` |

### 4.6 Sending a meal aboard

- **Slots per expedition** by Galley level: 1 and 2 → 1, 3 and 4 → 2, 5 → 3. The menu belongs to the active expedition from
  `useExpedition()` (story, short or Far Line). A new expedition has a new, empty menu.
- Allowed while `status === 'active'` and `openRunId === null`, at any point of the trip. While a run is open it is refused,
  because the run took its snapshot already and writes Tether back when it ends.
- Not twice the same recipe on one menu. Something Warm counts as a recipe here.

```
1. db.batch([ menus/{expId} with the entry { dishId, recipeId, by, at, state: 'sending' } (ifRev),
              dishes/{dishId} { state: 'aboard', expId } (ifRev) ])        // conflict -> re-read, re-check, once more
2. rpg.patchExpedition(expId, e => e.openRunId ? null : applyMeal(e, effect, has).patch)
3. db.update menus/{expId}: that entry -> 'aboard', with its chips
```

An entry left at `'sending'` by me for more than 10 s resumes at step 2 on the next mount. A crash exactly between 2 and 3 can
apply one meal twice; it is rare, clamped, and in the players' favor (the same choice `rpg-expedition` 4.8 makes). If a run
opened between 1 and 2, the entry stays `'sending'`, reads "On its way up", and resumes when no run is open. If the
expedition ended first, the dish returns to the shelf.

### 4.7 Provisions

Snacks and brews are ordinary supplies: they land in both kitbags, show in `rpg-gear` Stores, are packed by the standing
list and used between stops in `rpg-expedition`. **This module never packs or uses them.** Poise is not saved between
stops (each untangling starts fresh), so a snack helps at the start of the next one.

| Supply id | Name | Buff (one charge, next untangling) | Effect | Swap until content has it |
|---|---|---|---|---|
| `pv-crackers` | Salt Crackers | `snack-crackers` | `startCoverPct: 20` | `sturdy-patch` |
| `pv-toffee` | Rope Toffee | `snack-toffee` | `firstHitPct: 40` | `now-stamp` |
| `pv-calm-tea` | Calm Tea | `brew-calm` | `steadyPct: 35` | `sturdy-patch` |
| `pv-fizz` | Loud Fizz | `brew-fizz` | `cashBonusPct: 25` | `fair-weather-token` |
| `pv-second-wind` | Second-Wind Broth | `brew-second-wind` | `rallyPct: 40` | `now-stamp` |
| `true-word` | true word | `straight-story` (exists) | +1 on the next check | not needed |

`pv-calm-tea` and `pv-second-wind` are the ones that suit a Kelpwright, whose skills restore Poise. **Swap rule:** if the content
index lacks the supply or its buff, the pot makes the swap supply instead and the sheet says "Swapped at the hatch for a
sturdy patch. The harbor drives a fair bargain." The effect line always describes what is really handed over. An id the
index does not know is never granted as a supply.

### 4.8 The forty recipes

Ids are stored as `gl-{id}` in the codex, which keeps them apart from `rpg-gear`'s. "T1" = +1 Tether, "G1" = +1 Grit, "P1" =
one spent Paw back, a word in italics = that trip-long buff. Mix letters are from 4.4; ink reveals them left to right.
Spoons are Marigold's rating, out of five, and she marks upside down: the better it is, the fewer it gets.

| # | id | Name | Mix | Gives | Spoons |
|---|---|---|---|---|---|
| | | **Tier 1: Front of the book** | | | |
| 1 | `plain-broth` | Broth, Plain | a e | T1 G1 | 2 |
| 2 | `damp-salad` | Salad, Damp | a b | G2 | 4 |
| 3 | `potato-situation` | The Potato Situation | f f | *hearty* | 3 |
| 4 | `beans-again` | Beans, Again | g g | *steady* | 3 |
| 5 | `harbor-mash` | Harbor Mash | f g | T1, 1 `sturdy-patch` aboard | 2 |
| 6 | `one-plum-porridge` | Porridge with One Plum | g d c | T1 P1 | 3 |
| 7 | `noodles-allegedly` | Noodles, Allegedly | a a f | *cheerful*, G1 | 5 |
| 8 | `quiet-chowder` | Chowder Without Incident | f a b | T2 | 1 |
| 9 | `moss-dumplings` | Moss Dumplings | e e f | G1 P1 | 4 |
| 10 | `sweet-beans` | Beans in a Good Mood | g d | T1, 1 `true-word` aboard | 2 |
| 11 | `salt-crackers` | Crackers, Mostly Salt | f c | 1 Salt Crackers | 3 |
| 12 | `rope-toffee` | Rope Toffee | d d | 1 Rope Toffee | 4 |
| 13 | `calm-tea` | Tea, Calm | e b | 1 Calm Tea | 2 |
| 14 | `loud-fizz` | Fizz, Loud | d c | 1 Loud Fizz | 4 |
| 15 | `second-wind` | Second-Wind Broth | g b | 1 Second-Wind Broth | 2 |
| 16 | `talking-tea` | Tea for Talking | d e | 1 `true-word` | 1 |
| | | **Tier 2: The middle shelf** | | | |
| 17 | `onion-soup` | Onion Soup, Weeping Optional | h h a | T2 G1 | 1 |
| 18 | `respectable-bake` | A Respectable Bake | f b i | T1 G2 | 1 |
| 19 | `lean-on-stew` | Stew You Can Lean On | j g f | *hearty*, T1 | 2 |
| 20 | `furnished-onion` | Onion, Furnished | h g e | G2 P1 | 3 |
| 21 | `mushroom-on-something` | Mushroom on Something | j f | *bright* | 3 |
| 22 | `nautical-tart` | Tart, Slightly Nautical | c d f | *sharp* | 2 |
| 23 | `middle-shelf-curry` | Curry of the Middle Shelf | g h b | *cheerful*, T1 | 2 |
| 24 | `opinion-pudding` | Pudding with Opinions | i d | T1 P1, 1 `true-word` aboard | 4 |
| 25 | `riceless-risotto` | Risotto, Riceless | j e | *steady*, G1 | 5 |
| 26 | `pickled-onions` | Onions, Pickled | h c | 2 Salt Crackers | 3 |
| 27 | `lemon-drops` | Lemon Drops, Stern | i i d | 2 Rope Toffee | 3 |
| 28 | `foggy-tea` | Tea, Foggy | j e b | 2 Calm Tea | 4 |
| 29 | `lemon-fizz` | Fizz, Pointed | i c | 2 Loud Fizz | 3 |
| 30 | `slow-broth` | Broth, Taken Slowly | j h a | 2 Second-Wind Broth | 1 |
| | | **Tier 3: The back pages** | | | |
| 31 | `lantern-roast` | Lantern Roast | k h f | *hearty*, T2 | 1 |
| 32 | `loud-chowder` | Chowder With Incident | f a l | *sharp*, T1 G1 | 5 |
| 33 | `pie-for-two` | Pie for Two | k f d | T3 P1 | 1 |
| 34 | `big-pan` | The Big Pan | g i l | *bright*, T1 G1 | 1 |
| 35 | `breakfast-at-supper` | Breakfast at Supper | j f k | *ready* | 2 |
| 36 | `golden-soup` | Soup, Golden | k e | *steady*, T2 | 1 |
| 37 | `not-quite-biscuits` | Not Quite Biscuits | f f d | T2 G2 | 5 |
| 38 | `pepper-toffee` | Toffee, Emphatic | l d | 3 Rope Toffee | 4 |
| 39 | `reasonable-tonic` | Tonic, Reasonable | i b l | 3 Loud Fizz | 3 |
| 40 | `long-talk-tea` | Tea for Long Talking | k d e | 2 `true-word` | 1 |
| W | `something-warm` | Something Warm | any other mix | T1 | 5 |

26 meals and 14 provisions, no repeated mix. Amounts of a provision are per partner. Something Warm is never codexed and has
no page.

**Nobody makes a biscuit.** No recipe, line or later addition may produce one; "Marigold is out of biscuits" is a running
joke of the whole Adventure.

### 4.9 Marigold's line

One line per phone per local day per situation, picked by `hash32(campaign.seed + day + situation) % n`; first match wins:

1. `first`: no recipe found yet · 2. `ready`: a plot is ready · 3. `full`: the shelf holds 6 · 4. `found`: I have not opened
   the newest page · 5. `trip`: an active expedition has an empty meal slot and the shelf has a meal · 6. `any`.

After a cook, the verdict on the result sheet replaces it until the screen is left.

### 4.10 Edge cases

| Case | Result |
|---|---|
| Station level rises while a screen is open | new plots and slots appear; nothing resets |
| A client without a recipe or seed id (older build) | "A page from a newer book"; that phone cannot send the dish or pick the plot (drawn as a sack); the newer phone can |
| Partner sent the same dish first | the batch conflicts; re-read; toast "{name} got there first. It is aboard." |
| Phone clock wrong | irrelevant: `now()` is server time |
| Both find the same new recipe at once | both see "New page"; the codex keeps one name |
| Expedition ends with a meal aboard | nothing to do; the trip has had its supper |
| Campaign has an old menu | menus are read by expedition id only |

### 4.11 Later rules, fixed now so data never changes

**Pot-luck (first in line after v1).** One pot is open at a time: `pots/{potId}`, `potId = 'pl-' + n`. Each partner picks one
ingredient they own; confirm "Lid on. It stays in."; then `rpg.spendMaterials({ [id]: 1 }, potId + '.' + me)` and a
half-document `halves/{potId}.{me}`. The interface is `SealedPairPanel` (`what="ingredient"`, `revealStyle="kettle"`) driven by
this module's own two half-documents, **not** by `useSealedPair`, because `rpg-save` sweeps seals after 30 days and a half may
wait as long as it likes. The partner's half is a courtesy seal: present in the cache, never shown early. With both
halves in, any phone creates the result with `ifRev: 0`:

- **Same ingredient twice** ("Two minds, one onion"): one of 12 hand-named dishes. Glorious: T3 G1.
- **Otherwise** the name is `{adjective of the lower letter} {noun of the higher letter}` (6.7) and the band is
  `hash32(mix) % 6`: 0 or 1 glorious (T2 G1), 2 to 4 decent (T1 G1), 5 merely edible (T1, five spoons).

All go on the shelf (over 6 allowed) and into a shared pot-luck log of 78 possible results. It is a joint act:
`rpgMoments.jointAct('potluck.' + potId, 'rpg-galley')`. The overview's list of joint acts (6.2, rule 4) does not name
the pot-luck while the architect's brief does; confirm with the overview's owner before paying it (11.4, O1). Unpaired: the
card is hidden.

**Bait:** 6 more recipes (kind `bait`) making `bait-*` materials, given to the partner by default. **Fish:** any material id
starting `fish-` is letter `m` in a mix; no trip or page depends on eating one. **The Soup Shortage Memorial:** a side errand
that rebuilds the lodge's lost book: ten pages of Marigold's own, each found by tasting her attempt and rating it.

---

## 5. Data model

### 5.1 Collections of this module (only this module writes them)

| Collection | Doc id | Writes | Notes |
|---|---|---|---|
| `rpg-galley.dishes` | `{dishId}` | create `ifRev: 0`; states by CAS | one per pot cooked |
| `rpg-galley.menus` | `{expeditionId}` | CAS | meals aboard one expedition |
| `rpg-galley.tags` | `{timerId}` | plain merge, each side its own field | water note and harvest record |
| `rpg-galley.book` | `main` | plain merge and `inc` | tried mixes, clues, harvest count |
| `rpg-galley.tastes` | `{recipeId}.{memberId}` | plain, own only | taste stamps |
| later: `rpg-galley.pots`, `rpg-galley.halves` | `{potId}`, `{potId}.{memberId}` | CAS; create once | pot-luck |

```ts
type DishState = 'pot' | 'shelf' | 'aboard' | 'handed' | 'eaten';
interface DishDoc { v: 1; id: string; mix: string; recipeId: Id | null /* null = Something Warm */; kind: 'meal' | 'provision';
  by: MemberId; at: number; state: DishState; later?: 2 | 3; got?: Record<Id, number>; expId?: string }
interface MenuDoc { v: 1; meals: { dishId: string; recipeId: Id | null; by: MemberId; at: number;
  state: 'sending' | 'aboard'; chips?: string[] }[] }                       // at most 4
interface TagDoc { v: 1; seedId: Id; water?: { by: MemberId; text?: string /* <= 60 */ };
  picked?: { by: MemberId; at: number; got: Record<Id, number> } }
interface BookDoc { v: 1; harvests: number; tries: Record<string /* mix */, 1>; ink: Record<Id /* recipeId */, number> }
interface TasteDoc { v: 1; stamp: 'again' | 'once' | 'character' }
```

- **Merges never fight.** `tries` only adds keys. `ink` may be written by both phones at once; the higher number wins on
  read-modify-write and losing one clue is harmless.
- **Sizes.** At most 442 possible mixes, so `tries` stays under 5 KB. Everything else is under 1 KB.
- **Sweep** on mount, at most 20 deletions: dishes in `aboard`, `handed` or `eaten` beyond the newest 40; tags beyond the
  newest 100 that have `picked` and whose timer is claimed or gone; menus beyond the newest 20. Dishes on the shelf are never swept.
- **Private documents:** none. Taste stamps are hidden by the interface only.

### 5.2 Read from and written through the kits

| Document | Read with | Written with |
|---|---|---|
| timers, kind `plot` | `useTimers('plot')` | `startTimer`, `sendOff`, `claimTimer` |
| materials | `useMaterials()` | `grant`, `spendMaterials`, `exchange` |
| found recipes: `firstAt`, `by`, `count` | `useCodex('recipe')`, ids starting `gl-` | `discover` |
| active expedition | `useExpedition()` | `patchExpedition` |
| stations, flags, campaign, party | `useStations`, `useFlags`, `useCampaign`, `useParty` | never |

Receipt keys (all ≤ 64 characters): `galley.crate.{memberId}`, `plot.{timerId}`, `cook.{dishId}`, later `{potId}.{memberId}`.

Device-local (`@/core/prefs`): last seed planted, newest page opened, last Marigold day, clock format from the platform.

---

## 6. Content needed

Tone: overview section 8. Dry, warm, specific. Names have no apostrophes; US spelling; no banned words; no pronouns for
heroes; nothing about how long anybody was away. No alcohol, no meat, no remarks about diet, weight or health. Every
string lives in `content/*.ts` and passes `lintTemplate` in a test.

| Set | Quantity (v1) | Limit |
|---|---|---|
| Ingredients: name, desc | 12 (5 exist in `rpg-content`; copy wins from there) | 22 / 90 |
| Seeds: name, desc | 15 | 28 / 90 |
| Recipes: name (4.8), desc, verdict | 40, plus 6 verdicts for Something Warm | 90 / 90 |
| Marigold lines: `first` 3, `ready` 6, `full` 3, `found` 6, `trip` 6, `any` 24 | 48 | 120 |
| Tag suggestions | 24 | 60 |
| "Eat it here" lines | 6 | 90 |

### 6.1 Ingredients (the seven new ones, final)

- `dune-potato` Dune Potato: "Found itself. Has been insufferable since."
- `harbor-bean` Harbor Bean: "Grows up whatever is nearest, including Tenders."
- `bell-onion` Bell Onion: "Rings slightly when dropped. Do not test this."
- `tide-lemon` Tide Lemon: "Sour twice a day, six hours apart."
- `fog-mushroom` Fog Mushroom: "Appears overnight and will not discuss it."
- `lantern-squash` Lantern Squash: "Glows a little. Nobody has asked it to stop."
- `pepper-dulse` Pepper Dulse: "Seaweed with a point to make."

### 6.2 Seeds (15 needed; examples)

- Kelp, Ordinary: "It says ordinary on the packet. It has read the packet."
- Sea Fennel, Upright: "Stands very straight. Nobody told it to."
- Seeds, Assorted: "The bottom of the drawer. Good luck to everyone."
- Kelp, Supposedly: "The label is confident. The label has been wrong before."
- The Slow One: "Twelve hours. It would like you to know it is worth it."

### 6.3 Recipes (40 needed; examples)

| Recipe | Desc | Marigold's verdict |
|---|---|---|
| Broth, Plain | "Water that has met some vegetables." | "Edible. I am disappointed." |
| The Potato Situation | "It began as one potato." | "There is a second potato in it. That is the technique." |
| Noodles, Allegedly | "Long, flat, and made of kelp. The word is doing its best." | "Five spoons. I could not have done it worse myself." |
| Chowder Without Incident | "Nothing happened. It was lovely." | "One spoon. Where is the incident?" |
| Beans, Again | "They were good yesterday too." | "A bean does not get tired. Consider the bean." |
| Onion, Furnished | "An onion with other things living in it." | "I would move in." |
| Chowder With Incident | "The pepper went in all at once. So did the lid." | "Now that is a chowder. Mind the ceiling." |
| Pie for Two | "Cut down the middle. The middle was negotiated." | "Fine. It is fine. Pass me the other half." |
| Not Quite Biscuits | "Round, flat and golden. Marigold has looked at them for some time." | "No. But nobody is to throw them out." |
| Tea for Long Talking | "Stays warm for as long as the conversation does." | "One spoon. I will not be explaining." |

Something Warm: "It is warm. That was the plan, and here we are." Verdicts: "Five spoons. A classic." · "This is how I do
it." · "I have the recipe for this. The recipe is panic." · "Write nothing down. Leave them wondering."

### 6.4 Marigold (examples)

- `first`: "That is the stove. It is hot in the places you would hope."
- `ready`: "Something in the glass is ready. It says so by leaning."
- `full`: "Six pots on the shelf. The shelf has asked me to speak to you."
- `found`: "There is a new page in my book. I did not write it, and it is better than mine."
- `trip`: "You have a boat and I have soup. I feel this could be simple."
- `any`: "I follow recipes the way gulls follow boats. Loudly, and for the scraps." · "If it sticks to the pan, that is
  loyalty." · "The big spoon is mine. The other big spoon is also mine." · "I had biscuits. I have a tin." · "Salt first.
  Then regret. Then more salt." · "The kettle and I are not speaking. It is very peaceful."

### 6.5 "Eat it here" (examples)

"Standing up, over the sink, as the cook intended." · "Gone. Marigold is pretending not to have watched."

### 6.6 Tag suggestions (24 needed; examples; the player can edit before tying)

1. "Watered. Also complimented."
2. "I told it you were coming back with a basket."
3. "This one is my favorite. Do not tell the bean."
4. "Gave it a drink. Gave it a talking-to. Mostly a drink."
5. "It leaned toward me. I think we are friends."
6. "Save me the good half."
7. "Grown by you, bothered by me."
8. "I sang to it. It has asked me to stop."

### 6.7 Later: pot-luck words

An adjective and a noun per ingredient (12 of each) and 12 doubles. Examples: kelp "Tidal" / "Ribbons"; potato "Sturdy" /
"Hash"; onion "Tearful" / "Rings"; squash "Glowing" / "Gratin". Doubles: "Two Minds, One Onion", "Kelp Squared", "The Lemon
Accord".

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Rewards

| Moment | Pays | How |
|---|---|---|
| First visit | the platform's "first try" | `rpgMoments.firstTry('rpg-galley')` on the first finished pot |
| First pot of a local day, per member | as one finished scene (`quest.scene`) | `rpgMoments.dayDone('rpg-galley')`, request S2. Until it exists: nothing is paid and no text mentions a reward |
| Further pots, planting, picking, watering | only what is grown and cooked | **Watering never pays Shells, and no line suggests that it might** |
| Pot-luck (later) | joint act | 4.11 |

No price appears anywhere in this module: it neither takes nor sells for Shells or Pearls. No XP: pots are not runs.

### 7.2 Notifications

**None in v1.** A ready plot, a watered plot, a tag, a new page and a meal aboard all wait to be found. No badge counts plots.
Later: a pot-luck half may send one notice through `rpgMoments.waiting('kettle', potId, rpgLinks.galley())`.

### 7.3 Feed and Yarn

| When | Call |
|---|---|
| A recipe found for the first time | `rpgMoments.post('galley.page', 'A new page in the recipe book: {name}.', { weight: 1, dedupeKey: 'galley.' + recipeId, link })` |
| Every tenth page, and all forty | same kind, weight 2: "Twenty pages in. Marigold is reading over shoulders." |
| Also on a first find | `rpg.say({ by: me, kind: 'galley.page', chapterId: campaign.chapterId, data: { recipe: name } })` |

Watering, tags and stamps are never posted: they are between two people.

### 7.4 Stats

`rpg.meals` +1 per finished pot, Something Warm included (feeds the hub's "Galley Hands" keystone and the Slate's `cook` jobs).
All numbers are "we" numbers. Never shown: who cooked more, who watered more.

---

## 8. Juice and delight

| Moment | Look | Sound (`rpgSfx`, `sfx`) | Haptic |
|---|---|---|---|
| Chip into the pot | hop on an arc (220 ms), a small splash, the pot squashes 4 percent | short `plop` tone, pitch rises with each | light |
| Cooking | lid rattles three times, steam thickens, a beat of nothing, lid off | `rpgSfx.kettle()` | three ticks |
| New page | ink runs into the blots, name writes on, ribbon | `rpgSfx.reveal()`, `celebrate('stars')` for tiers 2 and 3 | reveal |
| Something Warm | a brown bubble considers itself and pops | low `plop` | light |
| Clue | one blot drains into an ingredient icon | a pen scratch (filtered noise) | none |
| Spoons | wooden spoons drop in one by one; at five, one keeps wobbling | wood ticks | none |
| Planting | seed drops, soil puffs, a single leaf considers the outdoors | soft tick | light |
| Watering | droplets arc over, the plant straightens 3 degrees, then holds very still | falling two-note chime | light |
| Ready | sways slowly, once every 6 s; plants next to each other sway toward one another | none | none |
| Picking | pop, bounce into the basket, tag unfolds | `pop` per item, at most 6 | medium |
| Meal aboard | plate slides through the hatch, chips fly to the Tether and Grit marks | `rpgSfx.settle()` | medium |

Small surprises: with both partners in the Adventure the pot steams in two curls. Fray is drawn as a rope end over the edge
of one plot, a different one each day (a simple local SVG, not the mascot component); tapping it makes it hide. Kelp,
Supposedly keeps the label "Kelp" on the plot whatever it is. After ten Something Warms the pot gets a small rosette. The pot
wears one dent per ten pages.

**Art.** `MaterialIcon` from `rpg-art` for ids it knows; otherwise a local icon from `art/icons.tsx` (12 ingredients and 5
provisions, 24 px, two tones, current-color outline). Plants are one parametric SVG: six silhouettes (ribbon, bush, vine,
root, cap, gourd), five stages, a hue per ingredient. No raster files.

---

## 9. Accessibility and settings

- **Not by color alone.** Ready, watered, found and new each have a shape and a word. Growth stage is in the label.
- **Labels.** A plot reads "Plot 2. Kelp, planted by Pip. Ready around 4:10. Not watered." An ingredient chip reads "Dune
  potato, 3 left. Add to the pot." A smudged page reads "Page 12, not found. Needs reed sugar and one more thing." Spoons
  read "Two spoons out of five".
- The pot is fully usable by tapping; there is no drag. Wells and chips are at least 44 by 44 px. After cooking, focus moves
  to the result sheet, and an `aria-live="polite"` region announces the dish.
- **Reduced motion:** no rattle, arcs, sway or flying chips; results cross-fade in 150 ms. Any reveal can be skipped with one
  tap; `useRpgUiPrefs().quickReveals` shortens it for good.
- Text at 200 percent wraps; the plot grid becomes one column. No horizontal scroll at 360 px. Both themes.
- Sound and haptics follow the platform switches. Nothing is timed. No settings of its own.

---

## 10. Acceptance checklist

1. Before `ch2` is tied every route shows the closed state with a way to the map; after, the Stove opens. With no active
   expedition the menu says "Meals keep" and everything else works.
2. The welcome crate arrives exactly once per member, survives a double mount, and lets a new player cook **Broth, Plain** within
   three taps after it.
3. Every one of the 40 mixes in 4.8 is unique and resolves to its recipe whatever the order of the wells; a test proves it.
4. An off-recipe mix makes Something Warm, records the mix, and inks exactly one clue on the closest unfound page of an open
   tier; a mix from a closed tier makes that page legible and is not recorded as tried.
5. A simulation of a player who always cooks untried mixes ends with every open page at one blot; no input is ever stuck.
6. **Two-phone scenario.** A plants kelp in plot 1. B sees "Planted by A", waters it and ties the tag "Watered. Also
   complimented." A sees a folded tag but not its text. The dev clock passes; both show Ready. B picks: both kitbags gain 3
   kelp frond (2 and 1 for the water) and the tag is shown. A opens the Glasshouse: the plot is free, the tag is in the
   drawer. A cooks kelp and moss: Broth, Plain is on both shelves and B's book says "First made by A". B sends it aboard: both
   menus show it, and `useExpedition()` has Tether +1 and Grit +1 on both phones.
7. Both phones tap Pick on the same plot at once: one harvest each, never two, and both see the same basket.
8. Both plant in the same plot at once: two plants grow, in two plots or one on the windowsill; none is lost.
9. Closing the app after step 1, 2 or 3 of a cook, then reopening, finishes that dish once: ingredients are spent once and the
   dish exists once.
10. Both phones send the same dish: it goes aboard once and the other phone gets a friendly line.
11. A meal cannot be sent while a run is open, when the menu is full, twice on one menu, or when it would change nothing; each
    case names its reason on the button.
12. `applyMeal` never exceeds Tether 5, Grit 3, Paws 3, 9 of a supply or 8 buffs; its chips equal the real change; an unknown
    buff becomes +1 Tether and no unknown id is ever written to `expedition.buffs`.
13. A provision gives 1 to each partner (2 to me without a partner Tender) and appears in `rpg-gear` Stores; with content that
    lacks it, the swap supply arrives and the text says so.
14. With lodge documents absent the module runs at 3 plots, 1 meal slot and tier 1; with `ch4` and `ch6` tied, tiers 2 and 3
    and seeds 8 to 12 open without the lodge.
15. A plot left ready for 60 days on the fake clock still gives its full yield, and no text anywhere mentions time away.
16. Without a partner: every planted seed counts as watered, all screens work, and no text implies somebody is absent.
17. Offline: all three tabs render from cache, server actions are disabled with the one-line reason, and a taste stamp made
    offline arrives later.
18. Taste stamps: B's stamp is not in A's DOM until A has stamped.
19. All content passes `lintTemplate`; no string contains a biscuit that somebody actually has.
20. At 360 px in both themes, with reduced motion on and with text at 200 percent, there is no horizontal scroll and every
    control is at least 44 px. `node scripts/check.mjs rpg-galley` and `node scripts/play.mjs rpg-galley` pass.

---

## 11. Build notes

### 11.1 Size and files (about 1,500 lines without content and tests)

| File | What | Lines |
|---|---|---|
| `feature.ts`, `App.tsx`, `README.md` | registration, gate, routes | 90 |
| `adapt.ts` | every sibling gap of 11.4: `has`, `supplyFor`, `iconFor`, `dailyReward`, `retireTimer` | 110 |
| `logic/plots.ts` | `plotCount`, `assignPlots`, `stageOf`, `yieldOf`, `seedOpen` | 130 |
| `logic/mix.ts` | `mixKey`, `resolveMix`, `nextClue`, `tiersOpen`, `canCook` | 120 |
| `logic/meals.ts` | `mealSlots`, `applyMeal`, `effectLine`, `sendBlock` (the reason, or null) | 130 |
| `store.ts` | hooks and the four transactions: `plant`, `pick`, `cook`, `sendAboard`; repair and sweep | 260 |
| `screens/Stove.tsx`, `Glasshouse.tsx`, `Book.tsx`, `Page.tsx` | screens | 430 |
| `parts/Pot.tsx`, `Plot.tsx`, `DishSheet.tsx`, `ResultSheet.tsx`, `SeedDrawer.tsx`, `TagSheet.tsx` | parts | 330 |
| `art/icons.tsx`, `art/Plant.tsx` | SVG | 200 |
| `content/recipes.ts`, `seeds.ts`, `ingredients.ts`, `lines.ts` | data (4.3, 4.8, section 6) | 330 |
| `Dev.tsx`, `e2e.play.mjs`, `*.test.ts` | dev page, scenario, tests | 400 |

Order: `adapt` and logic with tests → `store` against the fake server → Glasshouse → Stove and sheets → Book → art and juice.

### 11.2 Pure units that need unit tests

- Catalog: 40 unique mixes; every recipe uses only ingredients its tier's seeds can grow; every effect and supply id is known.
- `resolveMix` (order, repeats, closed tier) and `nextClue` (overlap, ties, cap, exhaustion, the simulation of check 5).
- `assignPlots` (collision, windowsill, stable on both phones, shrinking input) and `yieldOf` (water, Fray, rolled seeds equal
  on both phones).
- `applyMeal` (every clamp, missing buff, no change) and `sendBlock` (each reason).
- `store` with `createFakeServer`: checks 7 to 10, resume from every step of 4.4 and 4.6, sweep limits.

### 11.3 Dev page and two-phone scenario

`/dev` (only `import.meta.env.DEV`): seed a campaign on the fixture chapter with `ch2` tied and an active expedition, give all
ingredients, set station levels, and a switch "an hour lasts a second" that divides `durationMs` when planting.
`e2e.play.mjs` runs check 6 with that switch, then the solo path (checks 14 and 16).

### 11.4 Requests to siblings, each with a fallback

File `docs/requests/<module>--<topic>.md` at build time for each row still open.

| # | To | Request | Until then |
|---|---|---|---|
| C1 | `rpg-content` | `MaterialDef`s for the seven ingredients of 6.1 (class `ingredient`), so Stores lists them | names come from `content/ingredients.ts`; Stores may leave them out; cooking is unaffected |
| C2 | `rpg-content` | the six `meal-*` buffs (4.5) and five `snack-*` / `brew-*` buffs with their `pv-*` supplies (4.7), as `ConditionDef`s the engine applies, with `charges` and `scope` as `rpg-expedition` 4.8 reads them | a missing meal buff is +1 Tether; a missing provision is swapped (4.7) |
| E1 | `rpg-engine` | **Settled** (its 4.20): kind `plot` is `done` by time alone, with no rewards | — |
| S1 | `rpg-save` | sweep unclaimed `plot` timers whose `grant.plot.{id}` receipt exists (left only by a crash between picking and claiming) | they stay as small unused documents, filtered by rule 3 of 4.2. Tags of such timers are then not swept |
| S2 | `rpg-save` | `rpgMoments.dayDone(moduleId)`, exactly as in `rpg-lodge` 11.4, S2 | no reward and no mention of one |
| X1 | `rpg-expedition` | on the Briefing, when no meal is aboard, a quiet link "See what is cooking" → `rpgLinks.galley()`; show `meal-*` buffs by name | its pause list already links here; the menu board shows what is aboard |
| L1 | `rpg-lodge` | **Settled:** its Galley strings say "1 / 2 / 3 meals aboard each trip", and "To the plots" opens `/f/rpg-galley/plots` | — |
| R1 | `rpg-chronicle` | **Settled:** it has lines for `galley.page` and reads `data.recipe` | — |
| P1 | `rpg-content`, packs | an occasional `seed-{shortId}` flag in cache, errand and Tending bundles | seeds open by their own rules |
| O1 | overview | add the pot-luck to the joint acts of 6.2, rule 4 (later work) | the pot-luck pays nothing |

Two points where this spec settles the architect's brief: seeds are kinds, not stock, because nobody defines a seed item and
counting packets adds work without a choice; and "an extra Paw" gives a spent Paw back, because `rpg-save` caps an expedition
at three.

### 11.5 Risks

| Risk | Mitigation |
|---|---|
| Guessing feels random | true blot counts, one page legible at the start, a clue from every miss, tried mixes marked |
| Meals make expeditions too easy | one slot until Galley 3, small percentages, hard clamps; all numbers are in `content/recipes.ts`. Run `balanceGate` once with `meal-hearty` and `snack-crackers` on and lower them if a band is left |
| Too many provisions pile up | nothing to sell them for; three pack slots per hero is the real limit |
| Two phones, one resource | every spend has a receipt key made before paying; tests for each crash point |
| It turns into chores | no notices, no badges, nothing decays, watering is a bonus and never a debt |

### 11.6 v1 and later

**v1:** plots with real hours, watering and tags, 15 seeds, the pot, all 40 recipes with clues, the book, shelf and menu board,
meals aboard, provisions with the swap rule, solo and offline behavior.
**v1, cut last if time runs short, in this order:** taste stamps, tag drawer, "Water all", the rolled seeds 13 to 15, the rosette and
dents.
**Later, in this order:** pot-luck (4.11) · bait and fish with `rpg-fishing` · the Soup Shortage Memorial · a kept menu card per
expedition for `rpg-chronicle` · packed meals at the Kettle stop, which `rpg-campfire` lists as later work.

### 11.7 Changes

1. The provision `exchange` passes `to: 'me'`, not the member id, when there is no partner Tender (4.4).
2. The daily reward call is named: `rpgMoments.dayDone('rpg-galley')` (7.1, S2).
3. E1, L1 and R1 are settled.
