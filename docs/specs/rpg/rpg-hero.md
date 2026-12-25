# `rpg-hero` — Tenders (hero creation and sheet)

| | |
|---|---|
| Kind | feature (`src/features/rpg-hero/`, routed at `/f/rpg-hero`) |
| Size / priority | L · priority 1 · build wave 2 |
| Depends on | `rpg-engine`, `rpg-content`, `rpg-save`, `rpg-art`, `rpg-ui` |
| Reads first | `docs/BRIEF.md`, `docs/PLATFORM.md` sections 5 to 16, `docs/specs/rpg/_overview.md`, and the API sections of the five kits above |

Vocabulary is fixed by the overview, section 2.2. In copy a hero is a **Tender**. Numbers owned by
`rpg-engine` and definitions owned by `rpg-content` are quoted here for orientation only: read them from the
kits, never restate them in code. Where the kit specs disagree with each other, section 11.4 says which way
this module goes and which single file absorbs the difference.

---

## 1. Summary and fantasy

Each partner makes one Tender, half of a pair sworn to walk the kelp-lines, and looks after that Tender for the
whole campaign: four equipped skills, one Path, six Trait points, and the Standing Orders Fray follows when the
owner's phone is in a pocket. The couple makes exactly one kind of build decision jointly, the three Pair Knacks.

**First thirty seconds.** There is no blank form. The screen opens on a finished Tender, already in your colours,
waving. One tap on Shuffle and it hops into a new outfit of ears and tail. Beside it is a dashed outline with a
loop of line for a face; if your partner is making theirs right now, that outline fills in and changes as they
tap. You are dressing up side by side, on two phones, before anybody has read a rule.

**After a month.** Something new arrives at party levels 3, 5, 7, 8, 9, 10, 11, 15, 16, 20, 24, 25 and 30, always
for both of you at once. The lasting toy is the Orders editor: you teach a rope to be you, press "Watch Fray try
it", and read a log that quotes your own instructions back. Your partner can read those instructions too, and
will have opinions.

---

## 2. Modes and two-player model

Model: **shared state with one owner per hero**, plus **one sealed joint pick** (Pair Knacks). No turns, no
host, no versus. Durable state is documents owned by `rpg-save`; the only realtime traffic is an ephemeral
"peek" during creation.

### 2.1 Who can do what

| Thing | Owner | Partner | Write path |
|---|---|---|---|
| Creation draft | edits | sees nothing stored; may see a live peek | private document `rpg-hero.drafts/{memberId}` |
| Tender (name, colours, Temperaments, Traits, Path, loadout) | edits | reads | `rpg.createHero`, `rpg.updateHero` (compare-and-set on the owner's document) |
| Standing Orders | edits | reads | `rpg.setOrders` (optimistic, works offline) |
| Pair Knack pick | seals own | seals own | `useSealedPair` courtesy seal, then `rpg.pickKnack` (compare-and-set on the campaign) |
| Banked Assists | reads own | reads | read only here; banking happens in `rpg-battle` |

### 2.2 What each partner sees

| Situation | Partner A (acting) | Partner B |
|---|---|---|
| Both creating at once | Own draft on the left. B's outline on the right fills with B's live look, name and Calling (if B allows peeking) | Mirrored |
| A signs first | "Mo is sworn in." A lands on the welcome card with an outline where B's Tender will stand | B's peek panel becomes the real Tender within a second. On the Calling step B now sees A's Calling, the number of links and both Splice names |
| A signs, B has never opened the Adventure | A goes to the map. Fray takes the second place (`rpg-save` 4.4) | On joining, B makes a Tender at the current party level, with every skill, point and choice that level brings |
| A changes loadout, Path, Traits or Orders | Saved at once | Sees it live if the sheet is open. No notice is sent |
| A seals a Knack | "Picked and sealed." Can unseal until B seals | Knows that A has picked, never which. One notice for that tier |
| B seals too | The envelopes open on both phones; the same Knack is applied on both | The same |
| Partner is mid-untangling | Own sheet edits work. Anything a fight has already snapshotted applies from the next one | Unaffected |

### 2.3 When the partner is away, offline or not there

- **Everything except the Knack reveal works alone**, at full speed, with nothing withheld.
- **Knack, partner away:** seal your pick and leave. It opens when the partner seals, on any later day.
- **Knack, partner Ashore or "don't wait for me" on** (`useParty().waitsForPartner === false` and the partner has
  a Tender): after sealing, "Go with mine" appears. It applies my pick and hands my partner the Sway token, so
  the next split goes their way. It is not a joint act.
- **Knack, no second Tender yet** (unpaired, or partner has not made one): the tab says "A Pair Knack takes a
  pair. This one keeps." Offers depend on both Callings, so nothing can be picked. Nothing expires.
- **My phone is offline:** reading, drafting, editing Orders, trying Orders and sealing a Knack all work.
  Signing the register and changing loadout, Path, Traits, name or colours need the server; on refusal the
  screen reverts to the stored value and shows `rpgErrorLine('offline')`. Buttons are not hidden or greyed out.
- **Unpaired Raft:** creation and the whole sheet open. No `PartnerGate` on any screen.

### 2.4 Things this module never shows

When the partner last played, how many of their points or choices are unspent, a comparison of the two Tenders'
numbers side by side, or any prompt telling one partner how to build. A partner's sheet has no pending badges.

---

## 3. Screens and flows

### 3.1 Manifest, gate and routes

```ts
export default defineFeature({
  id: 'rpg-hero', title: 'Tenders', tagline: 'Make your half of the pair', icon: '🪢',
  load: () => import('./App'), listed: false, needsPartner: false,
  shelf: 'adventure', models: ['shared-state', 'coop'], minutes: [1, 5], soloPlay: 'full',
  keywords: ['hero', 'character', 'skills', 'orders'],
});
```

No `widget` and no `todayItem` (only `rpg-hub` supplies those). `App` is `<RpgGate>` around the router. The
default `whenNone` (render children) is what we want: with no campaign the wizard opens, and `createHero`
creates the campaign.

| Path | Screen |
|---|---|
| `/` | redirect (`replace`): no Tender → `/new`; else `/h/{me}/sheet` |
| `/new/:step?` | wizard; step is `look`, `name`, `origin`, `temperaments`, `calling`, `traits`, `sign`. No step: resume the draft's step |
| `/welcome` | the card after signing |
| `/h/:memberId/:tab?` | sheet; tab is `sheet` (default), `skills`, `growth`, `orders`, `knacks` |
| `/dev` | dev builds only (`import.meta.env.DEV`): "Grant XP to level N" and `RpgArtGallery` |

Guards: `/new/*` with a Tender redirects to my sheet. A later step than the draft allows redirects to the first
incomplete step. `/h/{me}` without a Tender redirects to `/new`. `/h/{partner}` without a Tender shows the
empty sheet of 3.9. An unknown member id or tab redirects to `/`.

All screens use `RpgScreen` with `back={rpgLinks.hub()}` on top-level screens. Content comes from
`useContent()` with no chapter ids (core only). `loading` → `RpgNotice kind="loading"`; `missing` →
`RpgNotice kind="offline" onRetry={retry}`; needs-update is handled by `RpgGate`.

### 3.2 Wizard frame

- **Header:** title "New Tender", subtitle "{n} of 6: {step name}", a six-dot progress row (a real ordered list;
  finished steps are buttons back to that step).
- **Stage** (pinned, 168 px tall, under 38 percent of the viewport): my `HeroFigure` at 128 px on the left; on
  the right, in order of preference, the partner's saved Tender, their live peek, or `HeroSilhouette`. Position
  is relative (mine left) on this screen because it is an editor, not a shared picture.
- **Body:** the step. **Footer:** "Back" (ghost) and "Next" (primary, says why when disabled).
- Every change writes the draft (500 ms debounce, flushed on step change and unmount). Closing the app anywhere
  in the wizard loses nothing. Leaving asks no question.
- Header menu: "Start over" (`confirmDialog`: "Start over? This Tender goes back in the box.") and the switch
  **"Let {partner} peek"** (default on; hidden when unpaired).

### 3.3 The six steps

**1. Look.** Opens with `lookFromIdentity(me, seed)` already on stage, pose `wave`.

- Kin row: only `KIN` entries with `available`; each a portrait button with name; the blurb shows for the
  selected one. Changing Kin uses `withKin`.
- Part rows: Ears, Tail, Face, Markings; horizontally scrollable tiles of `HeroPortrait` or `HeroFigure`
  wearing that part. Names come from the id's last word, title-cased ("Tufted").
- Colors: 12 `FUR_PALETTES` tiles (`withPalette`), then 8 `TRIM_SWATCHES`.
- Buttons: **Shuffle** (`randomLook(seed + '|' + shuffles)`), **Undo** (previous looks, 10 deep, in memory),
  **Start from my colors** (`lookFromIdentity`).
- Trim offer: if the partner's Tender is saved and `!pairContrast(draft.look, theirs).ok`, a card with the copy
  from `rpg-art` 4.9 and buttons "Swap my trim" / "Keep it". "Keep it" sets `draft.trimKept = true`; the offer
  does not return for this draft.

**2. Name.** `TextField` label "Name", max 12 code points after `cleanName(raw, 12)`. Next needs at least one
character. Under it, three suggestion chips from the name list and "Three more". Live line: "This is {name}."
If the partner's Tender has the same name (case-insensitive): "Two of a kind. Fray will have to concentrate."
It is allowed.

**3. Origin.** Six cards: name, blurb, "Leans {Trait}", and the starting Memento with `ItemIcon`, name and dry
line. Tap selects. Second Career has no lean of its own: selecting it opens a four-chip row "Leans toward"
(Brawn, Finesse, Wits, Heart; default Wits). Footnote: "Origin gives you a Memento and a few things to say.
Nothing you pick here closes a door."

**4. Temperaments.** Eight word tiles with blurbs; choose exactly two. Tapping a third replaces the older of the
two. Order matters a little (packs prefer the first word) and is shown as "Mostly Wry, a little Sunny" with a
"Swap order" button. A preview bubble shows one line from `pickBanter(index, 'banter-settled', mine, partnerOrMine,
seed, 'try')` spoken by my Tender, re-rolled on each change.

**5. Calling.** Six cards in a vertical list, one expanded at a time:

- Collapsed: `CallingCrest`, name, one-line blurb, applies/cashes as `MarkChip sm`.
- Expanded adds: the three starter skills as `SkillCard dense`, the protect tool ("arrives at level 3"), key and
  second Trait, and the **pair panel**.
- **Pair panel**, partner's Calling known (saved Tender, else live peek, tagged "still deciding"):
  the pair line (6.2); "{n} links" with each spelled out ("You set Soaked, {partner} cashes it"); and
  "Your Splices: **Seawall Whipping** when you open, **Snapline Swell** when {partner} opens"
  (`spliceName(index, mine, theirs)` and the reverse).
  Partner unknown: "Every pair works. {partner} can pick anything after you." Unpaired: "Every pair works."
- **Same Calling:** panel headed "Two of the same", the mirrored pair line, and "You can cash each other's marks
  at half bonus. Your Splices share one name." No warning icon.
- The list order is fixed (`CORE_IDS.callings`). No "recommended" tag: every pair links from level 1.
- Footnote: "Your Calling and Origin stay with this Tender. Skills, Path and Traits can always change."

**6. Traits.** Four rows (Brawn, Finesse, Wits, Heart): value badge (+2, +1, +1, 0), what it is for, one example
check, and `OddsHint compact` for `checkOdds(value - 1, false)` labelled "on an ordinary check" (difficulty 1).
Pre-filled by `suggestTraits` (4.2). **Tap one row, then another, to swap their values.** "Suggested" restores
the pre-fill. The Calling's key Trait carries "+2% power a point"; its second Trait "+2% Poise a point".

**Sign.** The finished card: `HeroFigure` at 160 px in pose `cheer`, `describeLook` as its title, one sentence
("Mo, a Mail Sorter turned Whipcord. Mostly Wry, a little Sunny."), three starter skills, the Memento. If the
trim check now fails (the partner signed meanwhile) the trim offer appears here. Paper card headed "Form 1-T:
Register of Tenders" with one full-width button **"Sign the register"**. It shows `loading` while `swearIn`
(4.4) runs. On `RpgError` the card stays and the toast shows `rpgErrorLine(reason)`.

### 3.4 Welcome

`HeroPair scene="high-paw"` (heroes in `pairOrder`) if both exist, title "That is both ends." Otherwise my
figure beside `HeroSilhouette`, title "One end tied.", body "The other end is {partner's} whenever it suits.
Fray has it for now." (unpaired: "Fray has the other end for now."). If the party level is above 1: "You join at
level {n}, same as the party." Primary "To the map" → `rpgLinks.hub()`; secondary "Look over my Tender" → sheet.

### 3.5 Sheet frame

- **Pair switch** at the top: two portrait buttons, mine first, names under them, `aria-current` on the open one.
  This is the brief's "Partner" tab: the partner's sheet is the same five tabs without any edit control, which
  avoids a sixth tab at 360 px.
- **Tabs:** Sheet, Skills, Growth, Orders, Knacks. Growth holds the brief's Path and Traits. On my own sheet a
  tab carries a small dot when `pendingChoices` (4.3) has something for it; the dot has text ("something new").
- Header action on my own sheet: a sliders icon, "How I play" (3.10).

### 3.6 Sheet tab (overview)

Top to bottom:

1. `HeroFigure` 144 px with equipped gear art (`useEquipped(memberId)` → each base's `art`); name (display font);
   Calling crest and label; "Level {n}, shared"; the sentence from the Sign card.
2. **Pending cards** (mine only, at most two, in the order of `pendingChoices`): for example "A Trait point is
   looking for a home." → Growth.
3. **Stats:** Poise, Power, Ward from `useParty().stats(memberId)`. Tapping one opens a sheet with the breakdown
   of 4.8.
4. **Traits:** four rows with pips; gear bonuses to checks in words under the row when the item trait has them.
5. **Gear:** four slots with `ItemIcon` or `SlotGlyph`. Tap opens `ItemCard`; on my own sheet with a button "In
   the Kitbag" (`rpgLinks.gear(uid)`), shown only if `getFeature('rpg-gear')` exists.
6. **The two of you** (both Tenders exist): pair line, links, both Splice names, and picked Knacks.
7. **Banked Assists:** "Left for {partner}: Stand Between" or "Nothing banked. You can leave a skill for
   {partner} when you step out of an untangling." with `{tokens.length} of {cap}` from `useAssists(memberId)`.
8. Edit row (mine only): "Name", "Colors", "Temperaments", each a `Sheet` reusing the wizard component. The
   Colors sheet offers palettes, trim and the trim offer only; Kin and parts are fixed after signing in v1.

### 3.7 Skills tab

- **Loadout:** a two-by-two grid of `SkillCard dense`. The grid is always full: `min(4, known)` cards.
- **Coverage line:** "Sets Soaked, Listening. Cashes Dizzy, Warmed." from `skillMarks` over the loadout. With a
  partner: "{partner} can cash your Soaked." and "You can cash {partner's} Dizzy." from the two loadouts.
  If the loadout sets no mark: "Nothing here sets a mark. Snarls like to be asked with one."
- **Track:** every skill of the Calling in unlock order (8 base, then the chosen Path's 2, or a row "Two Paths
  open at level 10"). Known skills are pressable; others use `locked={{ level }}` and still open their details.
- **Swapping:** tap a loadout card, then a known skill (or the reverse). The first tap selects (outlined,
  announced "Pick what to swap it with"); a second tap on the same card deselects and opens the detail sheet
  (`SkillCard` full plus `explainSkill` lines). One swap is one `rpg.updateHero({ skillIds })`.
- After a swap that sets down a skill used by a Standing Order: toast "Order {n} uses {skill}." with action
  "Have a look" → Orders.
- If a run is open: a quiet line "Changes land from the next untangling."
- New skills carry a "new" tag until this tab has been seen with them listed.

### 3.8 Growth tab

**Path.** Below party level 10: both Paths readable, header "Pick one at level 10". From level 10: two `PathCard`s
(name, blurb, both skills with their levels). Choosing asks once: "Take up Bulwark? You can switch whenever you
are not mid-run." Re-picking is free and uses the same dialog. After choosing, "Put Hold the Line in the
loadout?" links to Skills with that skill selected.

**Traits.** Header "{n} to place" or "All placed". Four rows with pips 0 to 4, a "+" while points remain and the
row is under 4, and "−" only for points added since the last save. A preview row shows changed stats and
`OddsHint compact`. "Save" commits. **"Rethink"** lifts every point back to the pool so all can be placed again
(free, no limit); leaving without saving keeps the old spread.

**Locked state** (`buildLocked`, 4.7): the two sections are readable, buttons disabled, one line: "Mid-run. Path
and Traits open again at the next stop."

### 3.9 Orders, Knacks and the empty sheet

**Orders tab**

- Intro, collapsible, open the first time: "When you are not here, Fray holds your end and does what this list
  says. First rule that fits wins."
- **Stance:** segmented control Bold / Steady / Careful with a one-line blurb for the selected one.
- **Rules:** three numbered cards (four when `useStations().bunkroom.level >= 3`), each a full sentence from
  `orderText`, with Up, Down and Clear buttons. An empty slot reads "Add an order". Then a fixed last row:
  "Otherwise: Fray plays it {stance}."
- Tapping a card opens the **rule sheet**: three `Select`-style lists, *When*, *Do*, *On* (4.5), with the sentence
  composing itself at the top. "Done" is enabled when the rule is complete and valid.
- **Watch Fray try it** (primary, sticky footer): runs 4.6 and opens a result sheet.
- "Use {Calling} suggestions" (ghost) restores `defaultOrders`, with a confirm if the current list differs.
- Changes save when a rule sheet closes with Done, or on any stance, move or clear. An "Undo" toast lasts 6 s.
- With no fourth rule: a line "The Bunkroom has room for a fourth, at level 3." only if `rpg-lodge` exists.

**Try-it result sheet:** a header line in Fray's register; three collapsible untanglings ("Two Stray Threads,
settled in 3 rounds"); inside, the log by round, with a quote under every line that a rule caused: *Order 1: "When
my partner is low: Stand Between"*. Then the **tally**: per rule "used 4 times", or "did not come up". "Try three
more" re-rolls. Footnote: "Practice only. Nothing here counts."

**Knacks tab.** Three tiers at party levels 8, 16, 24, each a panel in one of these states (4.9):

| State | Shows |
|---|---|
| `no-pair` | "A Pair Knack takes a pair. This one keeps." |
| `ahead` | the three offered cards, dimmed, "Party level 16" |
| `queued` | unlocked, but an earlier tier is still open: "After the first one." |
| `open` | three selectable cards inside `SealedPairPanel what="pick" revealStyle="envelope"` |
| `mine-sealed`, `theirs-sealed` | the panel's own copy; "Unseal to change"; "Go with mine" when 2.3 allows |
| `reveal` | both envelopes open, then the outcome line, then the chosen card grows |
| `chosen` | the card, "Both of you have this", and how it was settled if the seals still exist |

Tapping a card shows its description and what it would do to this pair, in words. A chip "Sway is yours" or
"Sway is {partner's}" shows when someone holds it, with an info line: "On a split, Sway decides, then changes
paws."

**Empty partner sheet:** `HeroSilhouette` 144 px, "{partner's} Tender goes here.", "There is a place on the line
whenever it suits." Button "Send an invitation" → `rpgMoments.waiting('together', 'hero.' + partnerId, link to
/f/rpg-hero)`; afterwards the button reads "Invitation sent". Unpaired: no button, "Your other half can join from
Home whenever you are ready."

### 3.10 "How I play" sheet

My own preferences only: "Don't wait for me" (`rpg.setSettings({ dontWaitForMe })`, helper "Big moments go ahead
with Fray if you are away.") and `RpgUiSettings` (quick reveals, typewriter). A row "Pace, tuning and open table"
links to the hub, which owns the shared settings.

---

## 4. Rules and mechanics

All rules live in pure `.ts` files that take content, level, seed and time as arguments.

### 4.1 Draft rules

A step is complete when: look is set (always); `cleanName(name, 12)` is not empty; an Origin is chosen; two
different Temperaments are chosen; a Calling is chosen; `traits` is a permutation of 2, 1, 1, 0. `firstIncomplete`
returns the earliest incomplete step, or `sign`.

`seed = 'hero|' + memberId + '|' + newId()` is created with the draft. The draft is created on the first visit to
the wizard, so a reload shows the same Tender.

### 4.2 Suggested Traits

```
suggestTraits(key, second, lean?):
  +2 to key, +1 to second
  the other +1 to lean if lean is neither key nor second
  else to the first of [brawn, finesse, wits, heart] that has nothing yet
  the remaining Trait gets 0
```

Example: Whipcord (key Finesse, second Brawn) from Tide-Table Clerk (lean Wits) → Finesse 2, Brawn 1, Wits 1,
Heart 0. Changing Calling or Origin recomputes the pre-fill only while `draft.traitsTouched` is false.

### 4.3 What a level brings

`pendingChoices(hero, level, campaign, seals, seen)` returns, in this order and only for my own Tender:

| Item | Condition | Tab |
|---|---|---|
| `knack` | the lowest unfilled tier is unlocked, a pair exists, and my pick is not sealed | knacks |
| `path` | `level >= 10` and no `path` | growth |
| `trait` | `traitPoints(level) - sum(traits) > 0` | growth |
| `skill` | a known skill is not in `seen.skills` | skills |

- `traitPoints(level) = 4 + floor(level / 5)`: 4 at level 1, 10 at level 30.
- **Legal spread:** each Trait is 0 to 4; the sum is at most `traitPoints(level)`; and the values sorted high to
  low are each at least 2, 1, 1, 0. So a Tender always keeps the shape of a creation array. At level 5, 3-1-1-0
  and 2-2-1-0 are legal; 3-2-0-0 is not. In the editor, "Save" stays disabled with the line "Keep one Trait at 2
  and two more at 1 or above." until the spread is legal. Saving with points left over is allowed.
- **Known skills** = `knownSkillsAt(index, calling, level, path)`. The stored `knownSkillIds` is a copy.

**`syncHero`** runs once per visit to my own sheet and writes only if something differs:

1. `knownSkillIds` := `knownSkillsAt(...)`.
2. `skillIds` := stored ids still known, in order; then, while fewer than `min(4, known)`, append from
   `defaultLoadout`, then from known skills in unlock order. (At level 3 the fourth slot fills itself.)
3. If the stored Orders deep-equal the kit's generic default, or a lower `from` set of my Calling's
   `defaultOrders`, replace them with `defaultOrders(index, calling, level)`. Orders the owner edited are never
   touched.
4. If the receipt `grant.origin.{me}` is absent, grant the Memento (4.4 step 4).

An owner who never opens the sheet still fights at full stats with the skills they have.

### 4.4 `swearIn(draft)`

1. `level = useParty().level` (1 when there is no campaign). Build the `HeroBuild` without `memberId` and `equip`:
   `knownSkillIds = knownSkillsAt(index, calling, level)`, `skillIds = defaultLoadout(index, calling, level)`, no
   `path`, `traits` from the draft. Run `validateBuild`. `trait-unspent` is not a problem: it is normal for a partner who
   joins at party level 5 or later. `trait-total` is ignored while `legalSpread` passes (11.4). Any other code is a bug:
   throw in dev, continue in production.
2. `await rpg.createHero(build)`. This is the commit point. It creates the campaign if needed, writes Steps,
   assists and generic Orders, and posts the feed line and Yarn entry itself. On `RpgError`: stop, keep the draft.
3. `rpg.setOrders(defaultOrders(index, calling, level))`.
4. Memento: `rpg.grant({ items: [seed] }, 'origin.' + me, { to: me })`, where
   `seed = rollItem(mementoId, 'common', 1, campaign.seed, 'origin.' + me, index)`: a Common item of level 1 without a trait. If the receipt is not `duplicate`, `rpg.equip('memento', uid)`.
5. `rpgMoments.firstTry('rpg-hero')`; `rpgMoments.resolved('hero.' + me)`; delete the draft; send peek `done`.
6. `nav.go('/welcome', { replace: true })`.

Steps 3 to 5 are best effort: a failure does not undo step 2, and `syncHero` repairs 3 and 4 on the next visit.
A double tap is harmless: `createHero` is a no-op the second time and the grant key repeats. If two devices of one
member sign, the first Tender stands and the second lands on it.

### 4.5 Order menus

The editor can only build valid rules; `validateOrders(orders, hero, maxRules, index)` is still called before
saving and any code blocks the save with its message (6.4).

| When | Parameter menu | Stored |
|---|---|---|
| Whenever nothing above fits | none | `always` |
| I am low on Poise | under 25 / 35 / 50 / 70% | `selfPoiseBelow` |
| My partner is low on Poise | under 25 / 35 / 50 / 70% | `partnerPoiseBelow` |
| My partner is Frazzled | none | `partnerFrazzled` |
| A Loose End is ... | six marks; the two I cash first, tagged "you cash this" | `foeHasMark` |
| There are several of them | 2 or more / 3 or more | `foeCountAtLeast` |
| I have Focus saved | 1 / 2 / 3 | `focusAtLeast` |
| We have Tether saved | 3 / 5 | `tetherAtLeast` |
| Knots are showing | none | `knotsShowing` |
| My partner signals ... | the six signals from `SIGNAL_INFO` | `partnerSignal` |

A stored value outside a menu (for example 40%) is added to that menu so nothing is silently changed.

| Do | Stored `use` | On (stored `target`) |
|---|---|---|
| an equipped skill, aimed at one Loose End | skill id | most Tangled, least Tangled, whoever is winding up, one with a mark I cash, same as my partner |
| an equipped skill for all Loose Ends or both of us | skill id | no menu; stores `mostTangled` / `self` |
| an equipped skill for my partner / myself | skill id | no menu; stores `partner` / `self` |
| the Calling's basic move | `basic` | as one Loose End |
| Guard | `guard` | none; `self` |
| Rally my partner | `rally` | none; `partner`. Choosing it sets *When* to "My partner is Frazzled" |
| Cash whatever is ready · Set up a mark · Protect · Untie · Go big | `auto:cash`, `auto:setup`, `auto:protect`, `auto:untie`, `auto:big` | none for protect and untie; else as one Loose End |

The five `auto:` entries sit under the heading "Use your judgment". They keep working when the loadout changes.
Splices are not offered; the sheet says "Fray can finish a Splice you two have ready, but never starts one."

**Advisories** (shown on the card, never blocking): an `always` rule above another rule: "Rules under this one
only get a turn when this one cannot happen."; a rule using a skill not equipped: "{skill} is not in the loadout,
so Fray skips this one." with "Swap it" (opens the sheet at *Do*); two identical rules: "Said twice."

### 4.6 Watch Fray try it

```
tryOrders({ index, party, myUid, orders, partnerOrders, level, seed, press }):
  for i in 0..2:
    def = TRY_SETS[band(level)][i]; key = seed + '|try|' + press + '|' + i
    s = startBattle(def, party, index, key, { level })
    for r in 1..12 while no s.outcome:
      p = echoAction(s, partnerUid, partnerOrders, index, key)
      m = echoAction(s, myUid, orders, index, key, { partnerAction: p.action })
      out = resolveRound(s, { [myUid]: m.action, [partnerUid]: p.action }, index, key)
      record round, m.ruleIndex, m.why, logLine(...) of every event
      s = out.state
```

- `party` is `useParty().snapshot()` with my build replaced by the current one; Tether 0. The second hero is the
  partner's real Tender on their own Orders, or Fray's loan. Without a snapshot (content still loading) the
  button shows `loading`.
- Bands by party level: 1 to 2, 3 to 5, 6 to 8, 9 and up (section 6.5).
- A fight still open after 12 rounds reads "Still going after 12 rounds. Fray has sat down." A regroup reads
  "Everybody went for a biscuit." Neither is styled as an error.
- Same seed, Orders and `press` give the same result. Nothing is written: no run, XP, loot, Yarn or stats.
- Runs in one task after the sheet has painted; budget 60 ms on a mid-range phone.
- `why: 'stance'` lines are tagged "Steady instinct"; `why: 'splice'` lines "finishing a Splice".

### 4.7 When the build is locked

`buildLocked` is true when the open run of the active story expedition or of the active Far Lines expedition has
**started**: `run.battle?.phase === 'plan'` or `run.scene?.history.length > 0`. A run that merely exists (a Snarl
waiting for two) does not lock, so preparing for it is possible. Side-errand runs never lock: fights snapshot
their heroes at the start. Locked means Path and Traits only. Loadout, Orders, name and colours are always
editable; loadout changes reach the next untangling, Orders are read fresh each time Fray acts.

**Re-picking a Path:** one `updateHero({ path, knownSkillIds, skillIds })`. Skills of the old Path leave
`knownSkillIds`; in the loadout, the old Path's first and second skill are replaced in place by the new Path's
first and second if known, else by the next `defaultLoadout` skill not already equipped.

### 4.8 Stat breakdown

No formula is copied. Call `deriveStats` three times with the same build and level: (1) no gear, no Knacks; (2)
Knacks added; (3) gear and `partnerGear` added. Rows: "Level and Calling" = (1), "Pair Knacks" = (2) − (1), "Gear"
= (3) − (2). Rows of 0 are left out. The last value must equal `useParty().stats(id)` (tested).

### 4.9 Pair Knacks

- Tier `t` in 1, 2, 3 has level `L = 8t`. Offer: `offerKnacks(index, callingOf(lowerId), callingOf(higherId), t,
  campaign.seed)`, with the two member ids sorted as strings. Both phones get the same three in the same order.
- Seal: `useSealedPair<{ knackId: Id }>(sealCtx('knack', L))`. State from `knackState({ level, tier, hasPair,
  filled: campaign.knacks, seal })`. Only the lowest unfilled tier can be open.
- On sealing first: `rpgMoments.waiting('together', 'knack.' + L, link)`. A knack that was sealed and later
  removed from offers stays valid if the index still has it.

**Resolution** runs on any phone that sees `bothLocked` and `campaign.knacks[t - 1]` empty:

```
settleKnack({ a, b, seatA, seatB, sway, seed, tier }):
  a == b                    -> { winner: a, how: 'in-sync' }
  sway is seatA or seatB    -> { winner: that partner's pick, how: 'sway',  swayTo: the other partner }
  otherwise                 -> coin = rollInt(seed, rollKey('knack', 't' + tier, 0, 'pair', 'pick', 2), 2)
                               { winner: coin == 0 ? a : b, how: 'coin', swayTo: the partner whose pick lost }
```

Here `a` is seat a's pick. Then, in order:

1. `await rpg.pickKnack(L, winner)`. `RpgError('stale')` means the other phone settled it: re-read and use the
   stored Knack. `offline`: keep the panel on "Both sealed. It opens when you are back in range." and retry on
   reconnect.
2. If `swayTo`: `rpg.passSway(swayTo)`. In Sync leaves Sway where it is.
3. `rpgMoments.jointAct('knack.' + L, 'rpg-hero')`: both sealed a real pick, so it is a joint act whether or not
   the picks match.
4. `r = await rpg.grant({}, 'knack.' + L)`. Only when `r.duplicate` is false (exactly one phone):
   `bump('rpg.insync')` if In Sync, and `post` the feed line.
5. `rpgMoments.resolved('knack.' + L)`.

Both phones may run this at once. They compute the same winner from the same campaign document; compare-and-set
lets one write through; every later step is idempotent or gated by step 4. Because the Knack and Sway live in one
document and the Knack is written first, a phone that sees the new Sway also sees the filled slot and does not
settle again.

**Reveal bookkeeping.** `revealed={seen.knacks.includes(L)}`; `onRevealed` adds `L`. The reveal animation waits for
nothing: it shows the picks, and the outcome line appears when step 1 or the partner's write lands. A phone that
opens after the seals were swept shows `chosen` directly.

**"Go with mine"** (2.3): `pickKnack(L, mine)`, `passSway(partnerId)`, `resolved`. No joint act, no feed line. My
partner's tab then reads "{name} picked this one for the pair. Sway is yours for the next split."

**Swept seal.** `rpg-save` deletes seals untouched for 30 days. The tab then simply offers the three cards again.

### 4.10 The live peek

Ephemeral channel `rpg-hero.live`, active only while the wizard is mounted. Never a source of truth.

- On mount send `hello`; answer any `hello` with a `peek`. Send `peek` on change (at most 2 a second) and every
  10 s. A peek older than 25 s is dropped and the outline returns.
- With "Let {partner} peek" off, `peek` carries only `step`; the partner sees the outline and "{partner} is making
  a Tender too."
- Received looks pass through `normalizeLook`, names through `cleanName(name, 12)`. An unknown Calling is ignored.
- Once the partner's saved Tender exists it always wins over a peek.

---

## 5. Data model

### 5.1 Collections of this module

```ts
// 'rpg-hero.drafts' / {memberId}   PRIVATE to its author, plain writes, deleted after signing. Under 1 KB.
interface HeroDraft { v: 1; seed: string; shuffles: number;
  step: 'look' | 'name' | 'origin' | 'temperaments' | 'calling' | 'traits' | 'sign';
  look: HeroLook; name: string; origin?: Id; lean?: TraitId /* Second Career only */;
  temperaments: Id[] /* 0 to 2, first is the main one */; calling?: CallingId;
  traits?: Record<TraitId, number>; traitsTouched: boolean; trimKept: boolean; peek: boolean; updatedAt: number }
```

Written with `db.set('rpg-hero.drafts', me.id, draft, { private: true })`; `updatedAt = now()`.

My settings (`useMySetting`, hidden from the partner):

```ts
'rpg-hero.seen': { skills: Id[]; knacks: number[]; ordersIntro: boolean; trimKept: boolean }
```

### 5.2 Documents of `rpg-save` this module changes (only through `rpg.*`)

| Document | Through | Concurrency |
|---|---|---|
| `heroes/{me}` | `createHero`, `updateHero`, `equip` | compare-and-set, owner only |
| `orders/{me}` | `setOrders` | plain, owner only |
| `seals/{sealCtx('knack', L)}.{me}` | `useSealedPair` | plain by its author |
| `campaign/main` (`knacks`, `swayHeldBy`, `settings.dontWaitFor`) | `pickKnack`, `passSway`, `setSettings` | compare-and-set |
| `items/{uid}` (the Memento), `receipts/*` | `grant` | guarded batch |

Orders have no hook in `rpg-save` 3.4. Read them in one file, `saveReads.ts`:
`useDoc(COLLECTIONS.orders, memberId)` passed through `migrate<OrdersDoc>('orders', data)`; replace with a
`useOrders(memberId)` hook if the kit adds one (11.4).

### 5.3 Ephemeral channel messages

```ts
type PeekMsg = { t: 'hello' } | { t: 'done' }
  | { t: 'peek'; step: HeroDraft['step']; look?: HeroLook; name?: string; calling?: CallingId };
```

---

## 6. Content needed

Origins, Temperaments, Calling and Path blurbs, skill text, Knacks, banter and default Orders come from
`rpg-content`. This module writes the sets below in `content/*.ts`. Tone: seaside warmth, dry paperwork, no lesson.
Every template goes through `fmt` and passes `lintTemplate` and the banned-word list in a test.

### 6.1 Name suggestions: 60

First names from plants, weather, ropework and small objects. 2 to 12 letters, one word, easy to say, not
gendered, no real celebrities, none used by the cast. Examples: Bramble, Cleat, Fennel, Halyard, Drizzle, Tansy,
Bobbin, Skerry, Pumice, Teasel. Three are shown at a time: `shuffled(stream(seed, 'names'), list)` in slices.

### 6.2 Pair lines: 21 (15 mixed, 6 mirrored), at most 110 characters

What these two are like together, true to the marks. Keyed by the two Calling ids in `CORE_IDS.callings` order.

- Breakwater and Whipcord: "One holds the door, the other ties it shut. Neatly, and in that order."
- Weatherhand and Kelpwright: "Something warm to drink, and the weather to go with it."
- Lightkeeper and Rigger: "One finds the problem. The other has already built something for it."
- Whipcord and Kelpwright: "A quiet word, then good advice. Few Loose Ends hold out past the soup."
- Breakwater twice: "Two walls make a harbor."
- Rigger twice: "Nothing in the lodge will ever work normally again. It will work, though."

### 6.3 Example checks: 12 (3 per Trait), at most 60 characters

- Brawn: "Haul open a gate that has settled in." · "Bring the good table home, upstairs."
- Finesse: "Thread a line through a very small ring." · "Fold a map the way it came."
- Wits: "Read a timetable written by an optimist."
- Heart: "Talk a gull out of a grudge."

### 6.4 Orders copy

Three stance blurbs; about 12 validation messages (one per code `validateOrders` returns, plus the fallback "This
one does not quite hold together. Try another *Do*."); 12 header lines for the try-it sheet, four each for all
settled, mixed, and none settled.

- Bold: "Spends Focus as it arrives. Apologizes afterwards."
- Steady: "Sets up, cashes in, keeps an eye on you."
- Careful: "Poise first. The knots can wait a round."
- All settled: "Three for three. Fray has asked for a certificate."
- Mixed: "Two settled, one biscuit break. A respectable afternoon."
- None settled: "Fray followed the list exactly. The list may have notes for itself."

### 6.5 Try-it untanglings: 4 bands of 3 `EncounterDef`s, core Loose Ends only

| Party level | First | Second | Third |
|---|---|---|---|
| 1 to 2 | Stray Thread, Stray Thread | Odd Sock, Sulk | Limpet, Hearsay |
| 3 to 5 | Kink, Odd Sock | Huff, Stray Thread | Old Habit, Hearsay |
| 6 to 8 | Plot Twist, Lone Mitten | Cold Snap, Later | Hanger-On, Half-Truth |
| 9 and up | Granny Knot | Tantrum, Stray Thread | Grudge, Key to Nothing |

Ids are `le-` plus the kebab-case name; a test checks each against the index. Def ids are `try-{band}-{n}`; they are
passed to `startBattle` directly and never enter the content index. `band` values are placeholders the engine does
not read here.

### 6.6 Other copy: about 60 strings

Step titles, helper lines, empty states, refusals beyond `rpgErrorLine`, Knack outcome lines (4 In Sync, 4 Sway,
4 coin), feed lines.

- In Sync: "Same envelope, twice. That is In Sync."
- Sway: "A split. Sway decides it, then changes paws."
- Coin: "A split. The current tossed a coin and {hero} holds Sway for next time."

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

All through `rpgMoments`. This module names no amounts.

| Moment | Reward | Feed | Stat |
|---|---|---|---|
| Tender signed | `firstTry('rpg-hero')`, once per member | posted by `rpg-save` (`rpg.hero.{memberId}`); **not posted here** | — |
| Path taken up, first time | — | `post('path', "{hero} took up the {path} Path. The sign has been repainted.", { weight: 1, dedupeKey: 'rpg.path.' + me })` | — |
| Knack settled, both sealed | `jointAct('knack.' + L)`: a Pearl half each | `post('knack', ..., { weight: 2, dedupeKey: 'rpg.knack.' + L })`; "{knack}, picked by both without a word." or "{knack}, after a short vote." | `rpg.insync` +1 when the picks match |
| "Go with mine" | — | — | — |

Loadout, Trait, Order, name and colour changes post nothing and pay nothing. No level reward here (`rpg-save`).

**Notices** (class `turn`, one per tag, no reminders): `together` with tag `knack.{L}` when I seal first, resolved on
settlement; `together` with tag `hero.{partnerId}` from the invitation button, resolved when that partner signs.

---

## 8. Juice and delight

- **Shuffle:** the figure squashes, hops and lands in the new look (`whoosh`, then `pop`; `haptics.light`). Ten quick
  taps are a fine way to spend a minute; each tap interrupts the last.
- **Part and colour taps** answer within one frame, with an expression to match (`grin` on a new hat of ears, `oops`
  on Undo).
- **The peek:** the partner's outline fills with a soft wobble the first time a look arrives. When they sign while you
  are still choosing, their figure cheers and your stage gets one confetti `Fx`.
- **Calling cards** set the figure's pose: Breakwater `guard`, Whipcord `act`, Lightkeeper `cheer`, others `ready`.
- **Signing:** hold-free single tap; the name writes itself across Form 1-T, a stamp lands (`place`,
  `haptics.medium`), then `celebrate('stars')`.
- **Trait swap:** the two badges trade places along an arc (`slide`).
- **Loadout swap:** cards exchange positions with a layout animation (`place`).
- **Orders:** the sentence rebuilds word by word as menus change. In the try-it log, a quoted order gets a tiny rope
  glyph that nods.
- **Knacks:** `SealedPairPanel` envelope reveal; In Sync adds `celebrate('pearls')`; a coin split shows a shell
  spinning and landing.
- The Cove otters do not appear: Tenders are their own characters (overview R11).

All sound and haptics go through `@/core/fx` and `rpgSfx`.

---

## 9. Accessibility and settings

- Every figure has a `describeLook` title. After a Shuffle a polite live region reads the new description once
  taps have been quiet for 800 ms.
- Part and palette tiles are radio groups with names ("Ears: Tufted", "Honey"), arrow-key navigable, selection shown
  by outline and check mark as well as colour.
- No drag anywhere. Traits and loadout swap by two taps; Orders reorder with Up and Down buttons, and focus follows
  the moved card.
- Trait row label example: "Finesse, plus 2. Example: fold a map the way it came. Selected, choose another to swap."
- Orders, rules and logs are plain sentences. The log is an ordered list with a heading per round.
- Marks and Callings always show shape and word. Odds use `OddsHint`'s patterns and sentence.
- Targets are at least 44 px. At 200 percent text the two-by-two loadout becomes one column and tabs scroll
  horizontally inside their own strip; the page itself never scrolls sideways at 360 px.
- Reduced motion: looks cut instead of hop, badges and cards cross-fade, the stamp appears, no particles.
- Nothing is timed. The Undo toast's action is also reachable as "Use suggestions" and by editing again.
- Settings: section 3.10. No others.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs rpg-hero` is clean, and `node scripts/play.mjs rpg-hero` passes with screenshots reviewed in
   both themes at 390 and 360 px.
2. With no campaign, `/f/rpg-hero` opens the wizard on a complete, dressed Tender; Next is enabled at once.
3. Reloading on any wizard step returns to that step with every choice intact. The partner's phone holds no
   `rpg-hero.drafts` document of mine.
4. Going straight to `/new/traits` with an empty name redirects to the name step.
5. Signing creates exactly one Tender, one Memento (equipped), Calling-specific Orders and one feed line, also when
   the button is tapped twice or the page is reloaded during signing.
6. A Tender signed at party level 12 knows all 8 base skills, has 4 equipped, has 2 Trait points to place and is
   offered a Path.
7. The Calling step shows the right link count for all 15 mixed pairs (2 links for 9 pairs, 1 for the other 6; test
   table in 11.3) and two Splice names; mirrored pairs show the half-bonus line and one name.
8. `suggestTraits` returns a permutation of 2, 1, 1, 0 for every Calling and lean, and never overwrites a spread the
   player edited.
9. The Trait editor refuses 3-2-0-0 at level 5, allows 3-1-1-0 and 2-2-1-0, never exceeds 4 in one Trait, and
   Rethink followed by leaving changes nothing.
10. Reaching level 3 with a stored loadout of three fills the fourth slot on the next visit and upgrades untouched
    default Orders; Orders the owner edited stay byte-identical.
11. Re-picking a Path swaps its skills in place, leaves no unknown skill in the loadout, and is disabled only while an
    expedition run has started (a waiting Snarl does not disable it).
12. The Orders editor cannot save a rule that `validateOrders` rejects; a fourth rule appears only at Bunkroom level 3;
    editing works offline and syncs on reconnect.
13. Watch Fray try it shows three results in under 100 ms after the sheet opens on the test machine, quotes the rule
    for every rule-driven action, tallies match the log, and no document on the server changes.
14. Both phones show the same three Knacks. Before both seal, the partner's pick is not in the DOM.
15. `settleKnack` covers In Sync, Sway (either holder) and coin; a simulated race of two clients stores one Knack,
    moves Sway once, bumps `rpg.insync` at most once and posts one feed line.
16. "Go with mine" appears only when `waitsForPartner` is false and the partner has a Tender; it passes Sway to the
    partner and pays no Pearl half.
17. The partner's sheet has no edit control, no pending dot and no mention of unspent points or time away.
18. Offline, a loadout swap reverts with the friendly line; sealing a Knack shows the "travels when you are back in
    range" line.
19. **Two phones** (`e2e.play.mjs`): A and B open the module on a new Raft. A taps Shuffle; B's stage shows A's look
    within two seconds. A picks Breakwater and signs. B, on the Calling step, sees A's Breakwater, expands Whipcord
    and reads "2 links", "Seawall Whipping" and "Snapline Swell". B signs; both welcome cards show the pair. A opens
    B's sheet: read-only. A edits an Order and watches Fray try it. Using `/dev`, the party goes to level 8 (425 XP).
    A seals a Knack; B sees that A has picked but not what; B seals; both phones show the same chosen Knack.
20. **One phone:** with B never joining, A signs, sees Fray named as holding the other end, edits everything on the
    sheet, and the Knacks tab at level 8 says it keeps.

---

## 11. Build notes

### 11.1 Size and files (L, about 2,700 lines including content, excluding tests)

| File | Holds | About |
|---|---|---|
| `feature.ts`, `App.tsx`, `routes.ts` | manifest, gate, router and guards | 130 |
| `core.ts` | the only reader of content fields that may differ (11.4); names, icons, marks per Calling | 90 |
| `draft.ts`, `useDraft.ts`, `peek.ts` | draft rules, persistence, live peek | 230 |
| `growth.ts` | `suggestTraits`, `traitPoints`, `legalSpread`, `pendingChoices`, `syncPlan`, `repickPath`, `buildLocked` | 200 |
| `pair.ts` | `pairLinks`, `knackState`, `settleKnack` | 110 |
| `orders.ts`, `tryOrders.ts` | menus, advisories; the practice runner and tally | 260 |
| `swearIn.ts`, `saveReads.ts`, `settle.ts` | the signing sequence, `useOrders`, Knack settlement effects | 170 |
| `screens/Wizard.tsx` and `screens/steps/*.tsx` (7) | creation | 620 |
| `screens/Welcome.tsx`, `Sheet.tsx`, `tabs/*.tsx` (5), `HowIPlay.tsx` | the sheet | 760 |
| `content/*.ts` | names, pair lines, checks, copy, try-it sets | 230 |
| `e2e.play.mjs`, `README.md`, `Dev.tsx` | scenario, notes, dev screen | — |

Order of work: pure files with tests against `fixtures.index` → wizard and signing (unblocks every other wave 2
module, so ship it first) → Sheet and Skills → Orders and try-it → Growth → Knacks.

### 11.2 v1 and later

**v1:** everything above. If time runs short, cut in this order: live peek, "Rethink", the stat breakdown sheet.
Never cut the wizard, sheet, loadout, Orders editor or try-it.

**Later:** changing Kin and parts after signing · changing Calling at a chapter's end · a Path ceremony · cosmetic
titles · saved loadouts · Knack re-picks while Tending · trying Orders against a Snarl with Knots · leaving a
Waymark-style note on the partner's sheet · level 30 capstones and full Paths (overview section 9).

### 11.3 Pure units that need unit tests

`firstIncomplete` · `suggestTraits` (6 Callings by 5 leans) · `traitPoints`, `legalSpread` (28 legal spreads of sum 5) ·
`pendingChoices` · `syncPlan` (idempotent: a second run plans nothing) · `repickPath` · `buildLocked` · `knackState` ·
`settleKnack` · order menus (every combination the editor can build passes `validateOrders` for all six Callings at
levels 1, 3, 11 and 20) · `tryOrders` (deterministic; ends; inputs not mutated) · stat breakdown sums · try-it ids
exist · copy lint.

`pairLinks(x, y)` counts marks x applies and y cashes, plus the reverse. Expected totals:

| | Whipcord | Weatherhand | Kelpwright | Lightkeeper | Rigger |
|---|---|---|---|---|---|
| **Breakwater** | 2 | 1 | 2 | 2 | 1 |
| **Whipcord** | | 2 | 1 | 1 | 2 |
| **Weatherhand** | | | 1 | 2 | 2 |
| **Kelpwright** | | | | 2 | 2 |
| **Lightkeeper** | | | | | 1 |

### 11.4 Known seams between the kit specs

Check the published types first; each item touches one file. File requests as `docs/requests/rpg-hero--<topic>.md`.

| Seam | What this module does | File |
|---|---|---|
| Content fields | **Resolved**: the engine publishes `blurb`, `name` and `leanTrait`. Keep the accessors in one file | `core.ts` |
| `validateBuild` counts 3 Trait points at level 1, but the creation array 2, 1, 1, 0 is 4 | keep 4 (`traitPoints` in 4.3); treat `trait-total` as harmless when `legalSpread` passes; ask `rpg-engine` to count 4 plus unlocks | `swearIn.ts` |
| Second Career leans to "any" | **Resolved**: `leanTrait` is `TraitId \| 'any'`; `'any'` means the player picks | `core.ts` |
| `Bundle` items | **Resolved**: `items: ItemSeed[]`, built with `rollItem` | `swearIn.ts` |
| No hook reads Standing Orders | `useDoc` with `migrate`; request `useOrders(memberId)` | `saveReads.ts` |
| `knownSkillIds` only updates when the owner opens this module | `syncHero`; request that `rpg-save`'s background sync does it | `growth.ts` |
| `pickKnack` and `passSway` are two writes; an app closed between them leaves Sway where it was | accept (harmless); request `pickKnack(level, id, { swayTo })` | `settle.ts` |
| `rpgLinks.hero` has no `growth` tab | navigate inside the module with `nav.go`; request the extra tab id | `routes.ts` |
| Three functions describe an order (`describeOrder`, `explainOrder`, `orderText`) | use `orderText` from `rpg-ui` everywhere, the one `FrayBanner` shows | `orders.ts` |
| Yarn has no kinds for a Path or a Knack | write none; request `path.taken` and `knack.picked` | — |

### 11.5 Risks

1. **Creation takes too long.** Target: under 90 seconds without reading, under 4 minutes with. Everything is
   pre-filled except Origin, Temperaments and Calling, and each of those is one or two taps.
2. **Orders look like programming.** The sentence is the interface. Defaults are good, the menus are short, and a
   player who never opens the tab loses nothing.
3. **Practice results read as a verdict.** No score, no percentage and no comparison with the partner's Orders.
4. **Pair panel turns into pressure.** It describes the pair that exists; it never ranks Callings or says what the
   partner picked was a poor fit.
5. **`validateOrders` codes are not final.** Unknown codes use the fallback message and still block the save.

---

## Changes

1. 4.4 step 1: `trait-unspent` and, for now, `trait-total` no longer count as bugs. As written, signing a legal Tender threw in dev.
2. 4.4 step 4: the Memento is built with the engine's `rollItem` and granted through `Bundle.items`.
3. 3.3, 3.6: "Colors" in visible copy (US spelling).
4. 11.4: resolved seams marked; the Trait total seam added.
