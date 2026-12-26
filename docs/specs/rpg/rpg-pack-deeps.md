# `rpg-pack-deeps` — Pack: The Deeps (chapters 7 to 9)

Kit · size L · priority 2 · depends on `rpg-engine`, `rpg-content` · lives in `src/kits/rpg-pack-deeps/`

Read with `docs/specs/rpg/_overview.md` (binding vocabulary, numbers, kit sketches),
`docs/specs/rpg/rpg-engine.md` 3.12 (content types), `docs/specs/rpg/rpg-content.md` 4.14, 5.2 and 5.3 (validator,
item and move shapes, `definePack` input) and `docs/specs/rpg/rpg-story.md` 4.2, 4.9 and 4.12 (how scenes, pulls and
the unsaid beat are played). Where this spec and the overview disagree, the overview wins. Where it disagrees with
the published types, the types win and the builder follows the table in 4.12. Nothing in this kit is code that runs
rules: it is typed data, plus tests.

Build order inside the kit (must-have first): **chapter 7, then the chapter 9 finale, then chapter 8, then Far
Lines conditions, then Tending extras.** Each step leaves the kit valid and shippable (11.2).

---

## 1. Summary and fantasy

The Deeps is the last third of the saga. The two Tenders go north to **Winterline**, where a village split down the
middle is lighting a lantern every night for a half it believes left; down to **Belowdecks**, where the anglerfish
of the Lamplit keep everything ever dropped overboard, including something each hero dropped on the day they were
sworn in; and finally to **The First Mooring**, where the last thing to do is not an untangling at all, only two
very old Tenders who need word brought between them, and four hands on one knot.

For two players it is the part of the story where the game stops asking "can you two settle this?" and starts
asking "will you two do this small thing at the same moment?": two lanterns in one round, two pages in one paper
boat, two ends of the oldest line. After the finale the pack keeps giving: visits to the three islands, twelve Far
Lines conditions that change how a repeatable expedition plays, and the late gear (two Twin pairs, four Storied
two-key recipes) that gives levels 24 to 30 something to reach for.

| Ch. | Title | Island | Trouble | The turn | Snarl | What it leaves the pair |
|---|---|---|---|---|---|---|
| 7 | Lanterns | Winterline | The floe cracked. Half the village drifts north, half south, and each half is sure the other left. | Both halves have lit a lantern every night, facing the other. | The Long Quiet | Sorrel, helping and denying it |
| 8 | Lost and Found | Belowdecks | Everything ever dropped overboard has piled up and started walking. | Two pigeonholes have the heroes' own names on them. A third has Fray's. | The Unsaid | their own lost thing; the way to the First Mooring |
| 9 | The Long Hold | The First Mooring | The oldest line in the sea is slack and every other line follows it. | Nobody did this. One Tender has been holding it alone. | none | the line itself; Tending and Far Lines |

**What delights in the first 30 seconds:** the chapter 7 trailhead opens on a dark sea with one lantern far to the
left and one far to the right, and hero A and hero B each say, at the same time, "There is somebody over there."
They are pointing in opposite directions.

**What delights after a month:** a lantern still lit at Winterline that the pair hung themselves; a pigeonhole at
Belowdecks that takes two pages whenever both feel like it; Hale and Hartley arguing about soup on a porch; and a
Far Line that plays differently each week because of the weather it was drawn with.

The pack is content only. It ships no screens, stores nothing and sends nothing.

---

## 2. Modes and two-player model

The pack has no modes of its own. It writes the content that the features play, so this section says what each
partner sees and does in the moments this pack designs, and what happens when the partner is away. All state lives
in documents owned by `rpg-save` and `rpg-story` (section 5).

| Moment (chapter) | Both here (Live) | Apart (Relay) | Partner away (Fray holds their end) |
|---|---|---|---|
| **The Long Quiet** (7, Snarl) | Lantern Knots show in pairs, one for each seat. Seat `a`'s phone labels the north lantern "yours", seat `b`'s the south one. Both seal a plan; the reveal shows both lanterns catch in one round and the fog thin, or one catch and wait for the other. | Lantern rounds are always the second and third of every three (rounds 2 and 3, 5 and 6, 8 and 9 …), which is exactly one Relay volley. Each partner can place a lantern in the right slot without a word. | Together moment: waits up to 24 hours (rule R9), or not at all if the partner is Ashore or has "don't wait for me" on. Then Fray lights the absent hero's lantern by Standing Orders. Tuned so either seat can be Fray (4.4). |
| **Crossroads** (two in 7, two in 8, one in 9) | Each seals one option; both open together. | Each seals when they arrive. | R9, then the present partner's vote stands and the absent partner receives the Sway (`rpg-story` 4.6). |
| **Pigeonholes** (8) | A browsing scene: the lead opens a pigeonhole, both phones show the label. The lead alternates. | Each reads at their own pace. | Fully playable alone. |
| **What you lost** (8) | The finale of expedition 3 leaves each hero their own found thing, chosen by Calling. Both receipts show both things. | Same: the loot roll is made for both heroes whoever is present (R7). | The absent hero's found thing is in their Kitbag when they next open the app, with its docket line. |
| **The Unsaid's two pages** (8, tie-up) | After the knot, each phone privately offers one blank page. Each partner privately writes one line or leaves it blank. No text leaves a phone unless both wrote and both folded. Then both open at one moment. | Same flow, spread over any number of days. The rest of the festival does not wait for it. | Not offered. The boat sails with two blank pages, and a Tending scene offers the moment again later, with no flag and no notice. |
| **Word Between** (9) | Two scenes in which an old Tender says three true things and the lead picks which one to bring to the other end. The lead alternates. Every option is right; each changes the answer the heroes get. | The lead picks when they arrive; if the lead is absent, whoever is there picks. | Fully playable alone. |
| **Four hands** (9, tie-up) | The two-ended pull: each partner heaves on their own phone while Hale and Hartley are drawn holding on with them. The last line lights. | Each takes up their end when they arrive; the knot draws tight when the second end is done. | Together moment: R9, then Fray takes the free end (Fray is, it turns out, a strand of this very line). `rpg-story`'s "Add your paw" lets the absent partner join later, for ever, and their joint-act half lands then. |
| **Tending and Far Lines** (after 9) | Shared offers, the same on both phones (keyed rolls). Never spend Steps. | Same. | Same; Fray holds the other end. |

Rules that hold for every moment above:

- **Nothing in this pack can be lost, expire, or be locked for good.** A Snarl that goes badly is "regrouping at the
  Kettle" with a hint line and another go. A blank page can be filled on any later visit.
- **Offline.** The pack is bundled data; once a chapter chunk has been opened on a phone it reads offline. Sealing a
  vote or a plan and writing a page work offline and travel later. Anything `rpg-save` or `rpg-story` does with
  compare-and-set (opening a node, a dice roll, taking an end of the rope, folding a page) needs a signal and says so
  in the feature's own words. This pack adds no rule of its own.
- **Channels carry garnish only** (the live heave shimmer). No moment here depends on one.
- **No copy in this pack mentions how long anyone has been away or what a partner has not done.** At Winterline this
  matters most: the villagers wonder about each other; nobody ever wonders aloud about a hero.

---

## 3. Public API (this is a kit: no screens)

### 3.1 Entry point

One runtime entry, discovered by `rpg-content`'s `import.meta.glob('../rpg-pack-*/index.ts')`. Features never import
this kit; they reach its content through `useContent()` and `loadChapter()`.

```ts
// src/kits/rpg-pack-deeps/index.ts
import type { ChapterPack } from '@/kits/rpg-engine';
import { ch7 } from './ch7';
import { ch8 } from './ch8';
import { ch9 } from './ch9';

const packs: ChapterPack[] = [ch7, ch8, ch9];      // chapter order; an unfinished chapter is left out of the array
export default packs;                              // the only runtime export
```

A chapter that does not yet pass the whole suite is left out of the array, so `hasChapter()` stays false for it and
the hub shows "not charted yet".

`ids.ts` holds the stable ids that this kit's own files and tests name. It is not exported from `index.ts`.

```ts
// src/kits/rpg-pack-deeps/ids.ts
export const DEEPS = {
  regions: { ch7: 'winterline', ch8: 'belowdecks', ch9: 'the-first-mooring' },
  snarls: { ch7: 'ch7-long-quiet', ch8: 'ch8-unsaid' },                      // chapter 9 has none
  pulls: { ch7: 'ch7-across-the-crack', ch8: 'ch8-paper-boat', ch9: 'ch9-first-knot' },
  twins: ['ch7-twin-knobs', 'ch8-twin-labels'],
  storied: ['ch9-st-lantern', 'ch9-st-gansey', 'ch9-st-compass', 'ch9-st-strand'],
  farFair: ['ch9-far-following-wind', 'ch9-far-clear-night', 'ch9-far-slack-tide', 'ch9-far-high-spirits',
    'ch9-far-warm-current', 'ch9-far-kelp-bloom'],
  farFoul: ['ch9-far-head-wind', 'ch9-far-steady-drizzle', 'ch9-far-hard-frost', 'ch9-far-heavy-weather',
    'ch9-far-spring-tide', 'ch9-far-cross-swell'],
  farLoot: { fair: 'ch9-loot-far-fair', foul: 'ch9-loot-far-foul',
    finaleFair: 'ch9-loot-far-finale-fair', finaleFoul: 'ch9-loot-far-finale-foul' },
  unsaid: { tieup: 'ch8-tieup', later: 'ch8-tend-two-pages' },
  finale: { tieup: 'ch9-tieup', epilogue: 'ch9-epilogue' },
} as const;
```

Imports allowed in this kit: types from `@/kits/rpg-engine`; `definePack`, `definePrompts`, `fx`, `move` and
`CORE_IDS` from `@/kits/rpg-content`; in `*.test.ts` only, `@/kits/rpg-content/testing`, `loadCore`, engine functions,
and the read-only `../rpg-content/ids.lock.json`. No React, no SDK, no `rpg-save`, no art kits (art is named by id).

### 3.2 What each `ChapterPack` contains

Counts are the v1 budget and are asserted by a test.

| `definePack` list | ch7 | ch8 | ch9 | Notes |
|---|---|---|---|---|
| `chapter`, `region` | 1 + 1 | 1 + 1 | 1 + 1 | 4, 4 and 2 expeditions |
| `npcs` | 4 | 3 | 0 | Hale and Hartley are core ids |
| `looseEnds` | 8 | 8 | 0 | one tier 3 or 4 variant per family per chapter (4.5) |
| `moves` | 7 | 10 | 0 | 4 and 5 belong to the Snarls; the rest are signature moves; everything else is core |
| `encounters` | 17 | 17 | 6 | 12 untangle + 4 knotty + 1 Snarl; chapter 9 has 5 + 1 |
| `snarls` | 1 | 1 | 0 | each holds its chapter's pull |
| `scenes` | 18 + 3 Tending | 19 + 4 Tending | 13 + 3 Tending | section 6.2 to 6.4 |
| `lines` | about 40 | about 40 | about 30 | Snarl phases, hints, settles, Yarn, feed, invitations (4.10) |
| `banter` | 1 set of 8 | 1 set of 8 | 1 set of 6 | flavored by temperament |
| `camps` | 1 | 1 | 1 | plus 4 settle lines each |
| `prompts` | 12 | 12 | 8 | depth split in 6.8 |
| `quests` | 3 | 3 | 1 | side errands |
| `oddJobs` | 6 | 6 | 3 | |
| `errands` | 2 | 2 | 0 | timed |
| `lootTables` | 3 | 4 | 1 + 4 Far Lines | |
| `items` | 5 + 2 Twin halves | 4 + 2 Twin halves + 6 found things | 2 + 4 Storied | 25 bases |
| `recipes` | 0 | 0 | 4 | two-key, Storied |
| `conditions` | 0 | 0 | 12 | in chapter 9 because Far Lines open after the finale |
| `pulls`, `twins`, `tending` | 1, 1, 3 | 1, 1, 4 | 1, 0, 3 | 4.9, 6.2 to 6.5; the scenes of `tending` are counted above |
| `traders` | 1 | 1 | 0 | `chN-trader`: Barnaby, his shell, 4 greetings, 3 rows of stock (4.9) |
| hand layouts, in `rules.fallbacks` | 2 | 2 | 1 | 4.2 |

Levels in `ChapterDef.levels`: `ch7` `[18, 20]`, `ch8` `[20, 22]`, `ch9` `[22, 24]`. A test compares them with the
`rpg-content` manifest and fails with a readable message if they differ; this kit never edits the manifest. Far Lines
and Tending content is played at the party's own level, 24 to 30, through `startBattle(…, { level })`.

### 3.3 Shapes

The pack is authored directly against the published types, with no local copies:

| Authored thing | Type and owner |
|---|---|
| `ChapterDef`, `RegionDef`, `RegionRules`, `SceneDef`, `Beat`, `Option`, `FlagCond`, `EncounterDef`, `SnarlDef`, `KnotPattern`, `PullDef`, `CampDef`, `QuestDef`, `KettlePromptDef`, `ConditionDef` | `rpg-engine` 3.12 |
| `MoveDef`, `ItemBaseDef`, `RecipeDef`, `ErrandDef`, `OddJobDef`, `NpcDef`, `BanterSetDef`, `ChapterPackInput` | `rpg-content` 5.2 and 5.3 |

Points authors get wrong, stated once:

- A scene is `sections: { id, beats }[]`. `goto`, `Option.to` and check results name a **section of the same scene**.
  Any beat may have `if`, a `goto` too; prefer `if` on `line` beats, which keeps a scene easy to read.
- `FlagCond.op` is `set`, `unset`, `eq`, `gte` or `lt`. `_kit.ts` has `is(flag, n)`, which returns `[{ flag, op: 'eq', n }]`.
- `Option.set` is `{ flag, n? }[]`.
- Another chapter's flag is read with `chapterId: 'ch7'` on the condition. This document writes it `ch7:flag-name` for short.
- Every `choice`, `crossroads`, `check`, `pull`, `toast`, `name` and `unsaid` beat also carries an `id` (`rpg-story`
  request S5), so later text edits never move a saved decision.

**All construction goes through `_kit.ts`** (`scene`, `at`, `line`, `opt`, `check`, `cross`, `enc`, `snarl`, `is`), about
60 lines of pure constructors, so a field that is renamed upstream is fixed in one file.

### 3.4 Usage

A chapter file:

```ts
// src/kits/rpg-pack-deeps/ch7/index.ts
import { definePack } from '@/kits/rpg-content';

export const ch7 = definePack({
  id: 'ch7',
  chapter: { id: 'ch7', index: 7, title: 'Lanterns', regionId: 'winterline', levels: [18, 20],
    expeditions: [e1, e2, e3, e4], snarlId: 'ch7-long-quiet', tieupSceneId: 'ch7-tieup' },
  region: { id: 'winterline', name: 'Winterline', blurb: 'Two halves of one village, drifting.', rules },
  npcs, looseEnds, moves, encounters, snarls: [longQuiet], scenes, lines, banter, camps, prompts, quests, oddJobs,
  errands, lootTables, items,             // plus pulls, twins, tending, traders: see P1 in 4.12
});
```

The second page beat and the text around it (chapter 8, abridged). The scene reads as finished whether or not the
beat does anything, which is why no branch is needed:

```ts
{ id: 'festival', beats: [
  { k: 'line', who: 'narrator', text: 'The boat has room for two pages. It does not say what they are for.' },
  { k: 'unsaid', id: 'pages' },
  { k: 'line', who: 'narrator', text: 'It sits a little lower in the water now.', if: [{ flag: 'sys-unsaid', op: 'set' }] },
  { k: 'line', who: 'comfrey', text: 'Off it goes, then. We never read them. We only make sure they float.' },
  { k: 'toast', id: 'toast' }, { k: 'name', id: 'star', what: 'star' } ] }
```

How `rpg-quests` picks a Far Line's conditions (shown so the data contract is clear):

```ts
const far = index.all('condition').filter((c) => c.kind === 'far-line');
const foul = far.filter(isFoul), fair = far.filter((c) => !isFoul(c));      // isFoul is defined in 4.8
const pair = [pickKeyed(fair, key + ':fair').id, pickKeyed(foul, key + ':foul').id];
// written into the expedition document when it is created and never rolled again; passed as PartySnapshot.buffs
```

The pack test:

```ts
const core = await loadCore();
const index = buildIndex(core, packs);
test('valid', () => expect(validateAll({ core, chapters: packs, lock: mergeLocks(coreLock, lock), allow })).toEqual([]));
test('in band', () => expect(balanceGate({ index, seeds: 500 }).filter((r) => !r.ok)).toEqual([]));
test('maps', () => expect(mapGate({ index, seeds: 1000 }).filter((r) => !r.ok)).toEqual([]));
```

---

## 4. Rules and mechanics

The pack applies rules; it does not make them. It tunes exactly five things: which foes stand in an encounter, the
powers of its own moves, Knot patterns, check difficulties, and Far Lines condition numbers.

### 4.1 Chapter shape

| Beat | Chapters 7 and 8 | Chapter 9 |
|---|---|---|
| **Arrive** | trailhead of expedition 1 | trailhead of expedition 1 |
| **Settle in** | trailhead of expedition 2, holds Crossroads 1 | `ch9-hale`, fixed at row 3 |
| **The Turn** | fixed at row 7 of expedition 3, so every route passes it just before the finale | `ch9-one-end`, fixed at row 7 |
| **Tie up** | trailhead of expedition 4 (the plan, Crossroads 2), the Snarl at row 8, then `chapter.tieupSceneId` | expedition 2: word out, word back, the Kettle, the first knot |

Everything is a pin of the expedition plan. Only the tie-up is a follow-up stop (`then`) of another node.

### 4.2 Expeditions and maps

Every expedition is an engine `ExpeditionPlan { index, kind, title, level, rows, pins, pools }`; a pin is alone in its row, in lane 1.

**Chapters 7 and 8** (`kind: 'story'`, `rows: 9`). `N` is the chapter number.

| Exp. | Pin, row 0 | Pins between | Pin, row 8 | Foe level | `pools.untangle` | `pools.knotty` |
|---|---|---|---|---|---|---|
| 1 | `chN-arrive` | row 4 camp | knotty K1 | 18 / 20 | U1 to U4 | K2 |
| 2 | `chN-settle`, `together` | row 4 camp | knotty K2 | 19 / 21 | U3 to U7 | K4 |
| 3 | `chN-third` | row 4 camp, row 7 scene `chN-turn` | knotty K3 | 19 / 21 | U5 to U9 | K4 |
| 4 | `chN-plan`, `together` | row 4 camp | snarl, `together`, `then: { kind: 'tieup', defId: 'chN-tieup' }` | 20 / 22 | U8 to U12 | K4 |

- The level printed on an encounter (4.3) is the authored one. The band also has to hold at one level either side.
- `pools.scene` holds all pool scenes of the chapter in every expedition; `rpg-save` keeps played scenes out where the
  generator is given that list. `pools.cache` is `['chN-loot-cache']`, `pools.trader` is `['chN-trader']`.
  The camp is a pin, not a pool. No pool may be empty while its kind has weight.

| Region | `weights` (untangle / scene / knotty / cache / trader) | Flavor |
|---|---|---|
| `winterline` | 50 / 26 / 6 / 8 / 10 | long gaps, people glad of a visitor |
| `belowdecks` | 44 / 24 / 6 / 20 / 6 | shelves everywhere, so caches are common |
| `the-first-mooring` | 56 / 30 / 0 / 14 / 0 | nobody has traded here in a very long time |

**Chapter 9, expedition 1** (`kind: 'story'`, `rows: 9`): pins row 0 `ch9-arrive`, row 3 `ch9-hale`, row 4 camp, row 7
`ch9-one-end`, row 8 knotty `ch9-enc-the-slack`. Foe level 22 to 23. `the-first-mooring` sets `fightsPerRoute: [1, 5]`, because
expedition 2 has one untangling in all and shares the region's rules.

**Chapter 9, expedition 2** (`kind: 'short'`, `rows: 5`, every row a pin, so nothing is left to draw):

| Row | Kind | Definition | Notes |
|---|---|---|---|
| 0 | scene | `ch9-far-light` | Hartley |
| 1 | untangle | `ch9-enc-last-errand` | level 24, the gentlest pairing in the pack: two tier 1 Loose Ends that have come to see |
| 2 | scene | `ch9-word-back` | the one Crossroads |
| 3 | camp | `ch9-camp` | the last Kettle before the knot |
| 4 | tieup | `ch9-tieup` | finale; Together; not a fight |

**Hand layouts**, in `RegionRules.fallbacks`, for safety only. `mapGate` has to pass 1,000 seeds with none used. The engine's letters,
row 0 first (`U` untangle, `S` scene, `C` cache, `T` trader, `M` camp, `F` finale; pins override their row, so expedition 3's row 7 becomes
the Turn). Every route holds exactly four untanglings before the finale:

```
winterline           .S.  U.U  UU.  S.T  .M.  UU.  U.U  S.C  .F.
                     .S.  UU.  S.C  U.U  .M.  U.U  UU.  C.S  .F.
belowdecks           .S.  UU.  U.U  C.S  .M.  U.U  .UU  S.C  .F.
                     .S.  U.U  C.C  UU.  .M.  .UU  U.U  C.S  .F.
the-first-mooring    .S.  U.U  UU.  .S.  .M.  UU.  U.U  .S.  .F.
```

**Lanes at Winterline.** `RegionRules.laneTags` is `['north', 'open', 'south']`; the words "Toward the north floe", "Open water" and
"Toward the south floe" are in `lines['ch7-lane-north' | 'ch7-lane-open' | 'ch7-lane-south']` for `rpg-expedition` to show if it wishes. No
scene depends on the lane it was found in.

**Far Lines.** Each region also fills `rules.far`, from which the engine builds a Far Line: `untangle` all of the chapter's untanglings,
`knotty` its knotty ones (chapter 9: `ch9-enc-the-slack`), `scene` its pool scenes, `cache` its cache table,
`trader` where there is one, `campId: 'chN-camp'`. A Turn, a tie-up or a Snarl is never in it.

### 4.3 Encounters

**Tangle weight** is the sum of the foes' archetype multipliers (plain 1.0, bruiser 1.6, slippery 0.6, knotty 2.5).

| Kind | Foes | Weight | `band.settledPct` | `band.rounds` |
|---|---|---|---|---|
| untangle | 2 or 3 | 2.0 to 3.2 | 90 to 100 | 3 to 5 |
| knotty | one knotty archetype plus 1 or 2 | 3.5 to 4.7 | 80 to 100 | 6 to 8 |
| Snarl | the Snarl plus one tier 1 | Snarl + 1.0 | 65 to 100 | 9 to 12 |

Composition rules, each a test: never two Clingers together (each needs the *other* hero to coax it off); at most one
`fuse` that is not tier 1; at most one Squall; no encounter with two foes that both apply `delay`. Safety: at the
authored level, the strongest moves of all foes landing on one unguarded baseline hero in one round total at most
60 percent of that hero's Poise, and a Snarl's wind-up at most 45 percent.

**Chapter 7** (new Loose Ends in bold; ids are `ch7-enc-…`)

| # | id | Level | Foes | Weight |
|---|---|---|---|---|
| U1 | `thin-ice` | 18 | Stray Thread x2, **The Other Boot** | 2.6 |
| U2 | `drafty` | 18 | Sulk, Hearsay, **So I Heard** | 2.6 |
| U3 | `one-boot` | 18 | **The Other Boot** x2, Limpet | 2.2 |
| U4 | `cold-tea` | 18 | **Cold Comfort**, Encore | 2.6 |
| U5 | `bell-buoy` | 19 | **Cracked Bell**, Odd Sock | 2.6 |
| U6 | `frozen-stiff` | 19 | **Frozen Knot**, Later | 2.6 |
| U7 | `who-said` | 19 | Tall Tale, **So I Heard**, **The Other Boot** | 2.8 |
| U8 | `tomorrow` | 19 | Not Now, **Same Time Tomorrow** x2 | 2.8 |
| U9 | `snowed-in` | 19 | Cold Snap, **Cold Comfort** | 3.2 |
| U10 | `slow-thaw` | 20 | **Frozen Knot**, Snooze, **So I Heard** | 2.8 |
| U11 | `bells-at-noon` | 20 | **Cracked Bell**, **Same Time Tomorrow**, Sulk | 3.2 |
| U12 | `drift-line` | 20 | **Frozen Knot**, Cold Snap | 3.2 |
| K1 | `frosty-reception` | 18 | **Frosty Reception**, Hearsay | 3.5 |
| K2 | `any-day-now` | 19 | **Any Day Now**, Encore, **Same Time Tomorrow** | 4.1 |
| K3 | `told-you-so` | 19 | Told You So, **Cold Comfort** | 4.1 |
| K4 | `old-grudge` | 20 | Grudge, **So I Heard**, **Cracked Bell** | 4.7 |
| S | `long-quiet` | 20 | The Long Quiet, Sulk | S + 1.0 |

**Chapter 8** (ids are `ch8-enc-…`)

| # | id | Level | Foes | Weight |
|---|---|---|---|---|
| U1 | `returns-desk` | 20 | Odd Sock x2, **Sweet Nothing** | 2.6 |
| U2 | `small-hours` | 20 | Later, Hearsay, **Old Chestnut** | 2.6 |
| U3 | `fire-drill` | 20 | **False Alarm**, Limpet, Kink | 2.2 |
| U4 | `teacup` | 20 | **Storm in a Teacup**, Encore | 2.6 |
| U5 | `tag-and-key` | 21 | Key to Nothing x2, Old Habit | 2.8 |
| U6 | `eleventh-hour` | 21 | **Eleventh Hour**, **Sweet Nothing**, Odd Sock | 3.2 |
| U7 | `the-hum` | 21 | Same Old, **Old Chestnut**, Wind-Up Worry | 3.2 |
| U8 | `loose-cargo` | 21 | Overthinker, Lone Mitten, Key to Nothing | 2.8 |
| U9 | `deep-breath` | 21 | **Storm in a Teacup**, Hanger-On | 3.2 |
| U10 | `sweet-nothings` | 22 | **Sweet Nothing** x2, Plot Twist | 2.8 |
| U11 | `closing-time` | 22 | **Eleventh Hour**, **False Alarm**, Limpet | 3.2 |
| U12 | `all-at-once` | 22 | **Storm in a Teacup**, Tall Tale | 3.2 |
| K1 | `long-story` | 20 | **Long Story**, **Old Chestnut**, **False Alarm** | 3.7 |
| K2 | `sunk-cost` | 21 | **Sunk Cost**, **Sweet Nothing** x2 | 3.7 |
| K3 | `name-tags` | 21 | **Unclaimed Trunk**, Key to Nothing x2; `lootTableId: 'ch8-loot-found'` | 3.7 |
| K4 | `fish-story` | 22 | Fish Story, **Storm in a Teacup** | 4.1 |
| S | `unsaid` | 22 | The Unsaid, Hearsay | S + 1.0 |

**Chapter 9** (core Loose Ends only; ids are `ch9-enc-…`): `root-threads` (22: Stray Thread x2, Kink; 2.6),
`old-habits` (22: Old Habit, Encore; 2.6), `slack-water` (22: Cold Snap, Hearsay; 2.6), `long-watch` (23: Overthinker,
Broken Record, Snooze; 2.8), `last-errand` (24: Stray Thread, Odd Sock; 2.0), and the knotty `the-slack` (23: Granny
Knot, Plot Twist; 4.1).

### 4.4 The two Snarls

`KnotPattern` is `{ count, rounds, every, effectId, firstAt?, sameRound? }`: `count` Knots show, first in round `firstAt` and then every
`every` rounds; `rounds` is how many rounds there are to untie them, counting the one they show in; otherwise `effectId` lands.
Every Knot in this pack takes any mark, so all 21 Calling pairs, and Fray, can untie every one. With `count: 2` seat `a` owns
the first and seat `b` the second; with `count: 3` the third is either's.

**The Long Quiet** (`ch7-long-quiet`, art `long-quiet`, center `center-two-lanterns`, level 20)

*Design rule:* light both lanterns in the same round, several times. *Why it works:* it is the first Snarl whose timing
never changes, so it becomes a rhythm the pair falls into rather than a puzzle.

| Phase | `belowPct` | AI, first match wins | Knots | Phase line |
|---|---|---|---|---|
| 1 | 100 | Hush at 2 Focus, else White Breath on the hero with more Poise | `count 2, rounds 2, every 3, firstAt 2, sameRound true`, Gutter | "Fog, with a village on either side of it. Nobody is calling out. They tried that." |
| 2 | 66 | Settle In at 2 Focus, else White Breath | same | "Two lights now, both small. The fog is not sure which one to sit on." |
| 3 | 33 | Hush at 1 Focus, else White Breath | same | "Somebody on the far side has started ringing a pan. Somebody on this side is ringing back." |

- Lantern rounds are therefore 2 and 3, 5 and 6, 8 and 9, 11 and 12. In Relay that is slots two and three of every
  volley. The first hint line says so: "Lanterns come second and third. First is for getting ready."
- **Same round** (`sameRound: true`). Both lanterns have to be lit in one round; a lone one gutters and shows again next round.
  With two rounds to do it in, one miss is allowed. Fray lights its own in the round the present hero does.
- Untying both cancels Gutter, Staggers the Snarl for a round and gives +1 Tether (engine rule). Three lit pairs is
  typical; the third phase plays the pan line.

**The Unsaid** (`ch8-unsaid`, art `unsaid`, center `center-paper-boat`, level 22)

*Design rule:* it interrupts. It makes heroes second-guess and puts things off, so the pair does best by splitting the
work: one clears or protects, the other finishes the sentence. Fights at this level are long enough for a level 20
Path skill (cost 3) to come round two or three times.

| Phase | `belowPct` | AI, first match wins | Knots | Phase line |
|---|---|---|---|---|
| 1 | 100 | Never Mind at 1 Focus on the hero who loosened it most, else Trail Off | `count 2, rounds 2, every 3, firstAt 3`, Change the Subject | "It is made of notes. Every one of them starts the same way and then stops." |
| 2 | 66 | It Can Wait at 2 Focus on the hero with most Focus, else Trail Off | `count 3, rounds 2, every 3` | "It unfolds one, reads it, and folds it up smaller." |
| 3 | 33 | Clear Its Throat at 2 Focus, else Never Mind | `count 3, rounds 3, every 4` | "It has stopped hiding the pages. It is holding them out." |

**Snarl moves** (powers are starting values for the gate; a rule that waits for *n* Focus spends *n*, so no move needs its own `cost`)

| id | Name | Speed | Target | Effects |
|---|---|---|---|---|
| `ch7-mv-white-breath` | White Breath | Steady | one hero | hit 100 |
| `ch7-mv-hush` | Hush | Swift | both | hit 50 |
| `ch7-mv-settle-in` | Settle In | Swift | self | cover 80 |
| `ch7-mv-gutter` | Gutter | Slow | both | hit 170 (wind-up) |
| `ch8-mv-trail-off` | Trail Off | Steady | both | hit 70 |
| `ch8-mv-never-mind` | Never Mind | Swift | one hero | hit 40; `second-guessing` 2 |
| `ch8-mv-it-can-wait` | It Can Wait | Swift | one hero | `delay` 1 |
| `ch8-mv-clear-throat` | Clear Its Throat | Swift | self | cover 80 |
| `ch8-mv-change-subject` | Change the Subject | Slow | both | hit 170 (wind-up) |

**Gates beyond the shared suite** (in this kit's test):

1. *Fray gate.* 300 seeds per Snarl with one hero planned by `baselinePlans` and the other by `echoAction` with that
   Calling's core default orders at level 20, once with Fray in seat `a` and once in seat `b`. Settled at least 55
   percent in both, and the two results within 10 points of each other.
2. *Relay gate.* 300 seeds planned three rounds at a time from the state at the start of the volley. Settled at least
   55 percent.
3. *Second Path skill report.* At level 20 and up, for each Calling, the share of Snarl runs in which its level 20
   Path skill was used at least once. Printed, not failed, with a warning under 25 percent. Hint line 3 of each Snarl
   names the idea: "Save up once. The big one was made for this."
4. *Length.* The engine's pacing runs put a Snarl with a tier 1 beside it at 12 to 15 rounds. Start both at
   `scale: { tanglePct: 80, hitPct: 100 }` and move it by 10 at a time to land in 9 to 12.
   Where they landed: The Long Quiet `{ tanglePct: 75, hitPct: 120 }`, The Unsaid `{ tanglePct: 70, hitPct: 140 }`.
5. *If a gate fails:* change Gutter or Change the Subject by up to 30 points first, then move `firstAt` by one round, then
   lower the encounter level by 1. Never change the pattern of lantern rounds.

**Regroup.** Both Frazzled means `outcome: 'regroup'`: a line from
`chapter.regroup.lines` (3), a hint from `chapter.regroup.hints['chN-enc-<snarl>']` (3, in order of attempts), and another go. Example: "You sit down on the same sled. It was not a
two-person sled. It is now."

### 4.5 Upper-tier Loose Ends

One regional variant per family per chapter. Behavior, `becomes`, and loot come from the family; `art` is the family's
base shape with a core object variant, so no new drawing is needed.

| id | Name | Family | Tier, archetype | Rule-card AI (last rule is `always`) | Look | Settle line |
|---|---|---|---|---|---|---|
| `ch7-le-frozen-knot` | Frozen Knot | ravels | 3 bruiser | at 2 Focus Pull Tight on `mostTangled`; under 50% Tie in a Loop on `threatening`; Fuss | "A thick loop of rope wearing a small icicle." | "It thaws, looks surprised, and lies down flat." |
| `ch7-le-other-boot` | The Other Boot | left-behinds | 3 slippery | under 50% Scurry; Underfoot on `mostTangled` | "One large boot on stick legs, waiting to drop." | "It drops, at last. It was not so loud." |
| `ch7-le-so-i-heard` | So I Heard | murmurs | 3 slippery | at 1 Focus Whisper on `threatening`; Repeat It Wrong | "A speech bubble leaning in from the left." | "It says what it actually heard, which was nothing." |
| `ch7-le-frosty-reception` | Frosty Reception | squalls | 4 knotty | round-start Turn the Weather (chill); at 2 Focus **Cold Shoulder Rub**; Pelt | "A cloud with folded arms and frost on its brow." | "It warms by one degree and will not discuss it." |
| `ch7-le-cold-comfort` | Cold Comfort | clingers | 3 bruiser | Latch On, then Squeeze while holding; **There There** on `leastTangled` | "A dome holding a hot-water bottle, long since cool." | "It pats your sleeve once, correctly this time." |
| `ch7-le-any-day-now` | Any Day Now | dawdles | 4 knotty | at 2 Focus Put It Off on the hero with most Focus; under 40% Catching Yawn; Fuss | "A spiral shell with a packed suitcase." | "It picks up the suitcase and goes." |
| `ch7-le-same-tomorrow` | Same Time Tomorrow | reruns | 3 slippery | at 1 Focus Same Again; Rehash | "Three rings, one a day ahead of the others." | "It turns up on time, and this time you are there." |
| `ch7-le-cracked-bell` | Cracked Bell | tin-things | 3 bruiser | Tick (`fuse` 3), then **Clonk** | "A tin box with a bell that goes clonk." | "It rings once, clear as you like." |
| `ch8-le-long-story` | Long Story | ravels | 4 knotty | two foes: Tie in a Loop on `threatening`; under 40% Pull Tight; **And Another Thing** | "A rope that keeps going out of the picture." | "It reaches the end. It was about a spoon." |
| `ch8-le-unclaimed-trunk` | Unclaimed Trunk | left-behinds | 4 knotty | under 50% Curl Up; at 2 Focus **Snap Shut**; Underfoot | "A travel trunk on short legs, very many labels." | "The lid opens. It only wanted to be asked for." |
| `ch8-le-sweet-nothing` | Sweet Nothing | murmurs | 3 slippery | Whisper on `leastTangled`; Repeat It Wrong | "A small round bubble with nothing written in it." | "It turns out to be quite something." |
| `ch8-le-teacup` | Storm in a Teacup | squalls | 3 bruiser | Turn the Weather (gusts); at 2 Focus **Slosh Over**; Pelt | "A very small thundercloud sitting in a cup." | "It settles. There is a spoonful of rain left." |
| `ch8-le-sunk-cost` | Sunk Cost | clingers | 4 knotty | Latch On, then Squeeze; at 2 Focus **Dig In Further**; Fuss | "A dome gripping a very heavy anchor." | "It lets go of the anchor and floats up, amazed." |
| `ch8-le-eleventh-hour` | Eleventh Hour | dawdles | 3 bruiser | at 2 Focus Put It Off; **All At Once** under 50%; Fuss | "A spiral shell shaped like a clock near midnight." | "It finishes with a whole minute to spare." |
| `ch8-le-old-chestnut` | Old Chestnut | reruns | 3 slippery | at 1 Focus Same Again; Rehash | "Three brown rings and a knowing look." | "You laugh. It has waited years for that." |
| `ch8-le-false-alarm` | False Alarm | tin-things | 3 slippery | Tick (`fuse` 3), then Flap About instead of Commotion | "A tin box with a red bulb and nerves." | "It checks again. Everything is all right." |

Signature moves (bold above): Cold Shoulder Rub (Steady, both, 80), There There (Steady, one, 90; `drowsy` 1), Clonk
(Slow, both, 140); And Another Thing (Steady, one, 50; `in-a-loop` 1),
Snap Shut (Slow, one, 140), Slosh Over (Steady, both, 80), Dig In Further (Swift, self, cover 90), All At Once (Swift,
one, 110). With the Snarl moves that is 7 in chapter 7 and 10 in chapter 8. Every other move is core.

### 4.6 The Unsaid's two pages (sensitive; read twice)

The beat is `{ k: 'unsaid' }`. `rpg-story` owns its panel, storage and copy; its v1 skips the beat and leaves
`sys-unsaid` at 0. **The chapter is written to be complete without it**, and this section is the content contract for
when the later version ships.

1. **Where.** It comes after the pull in `ch8-tieup`, never before. The knot, the line, the XP and the next chapter are
   already safe, so nothing whatever depends on a page.
2. **When offered.** Only with two real partners in the cast. Never while Fray holds an end. Declining is a button of the
   same size and weight as writing: **Leave it blank**.
3. **What is said first**, on both phones, before anything can be typed: "One page each. If you both write, you both
   read, at the same moment. If either page is blank, the boat sails and no words go anywhere." This line is required
   because of rule 6.
4. **Writing.** One line, 1 to 200 characters, kept as a private document of its author. No prompt, no starter chips and
   no example text: the page is blank and stays that way until its author writes. It can be edited or withdrawn until
   folded.
5. **Folding** seals only whether there is a line, not the line itself. If both sealed "yes", each phone sends its line
   on a second strict seal and both open together. Otherwise no text leaves either phone and both drafts are deleted.
6. **Honest limit.** A partner who wrote and then sees the boat sail can work out that the other page was blank. No
   design removes that, so rule 3 says it beforehand and no screen, line, count, notice or Yarn entry ever remarks on it.
7. **While one page is in:** the other phone shows the ordinary offer, with no mark that a page is folded. The folder's
   phone shows "The boat needs both pages before it goes anywhere." The festival carries on around it.
8. **Afterwards.** Lines that were opened are shown once and then live in both partners' own copies of that page only.
   Never in the feed, the Yarn, a keepsake, a notice, a stat or the other partner's export.
9. **Again.** `ch8-tend-two-pages` holds the same beat. It is an ordinary Tending visit, drawn like any other, that says
   nothing about whether pages were ever used. In v1 it plays as a quiet 40 second visit to the paper boats.

What the chapter's own text may do: gate at most **one** extra line per scene on `sys-unsaid` set, and never write a line
for the unset case. So a couple who left pages blank reads exactly what everybody reads.

### 4.7 The finale

1. **Nobody to untangle.** `ch9` has no `snarlId`. A test asserts that no encounter in chapter 9 names a Snarl and that
   expedition 2 ends in a `tieup` node.
2. **Word Between.** `ch9-hale` and `ch9-far-light` each end in one `choice` with `lead: 'alternate'` and three options,
   all true. The pick sets `hale-word` or `hartley-word` to 1, 2 or 3. Each value changes two later lines. There is no
   best answer and nothing hints at one.
3. **The one Crossroads** is in `ch9-word-back`: who goes down to the root first, the heroes or the two old Tenders. It
   sets `way` and changes the framing of the pull.
4. **The pull** `ch9-first-knot` (6.5): three heaves and no questions, like the very first pull. Hale is beside "The standing end",
   Hartley beside "The working end", whoever takes which. There is no joke inside the last heave.
5. **Order inside `ch9-tieup`:** the two old Tenders meet (six lines, plain); the pull; the last line lights and every
   line on the chart follows; Hale sits down; Sorrel; the handover; then `festivalSceneId: 'ch9-epilogue'`, which
   `rpg-story` appends: toast, star, and the small flags going up on islands that would like a visit.
6. **Nobody says what it means.** No character explains the theme, thanks the heroes for "teaching" anything, or
   compares the two couples. `lintText` cannot check that, so it is a named reading in 10.
7. **Hartley is well.** Old, tired in the shoulders, good company. Nobody in this pack is ill, in danger or gone.

### 4.8 Far Lines conditions

A Far Line carries **one fair and one foul** condition, drawn by `rpg-quests` with a keyed roll and written into the
expedition when it is created. They are engine `ConditionDef`s of `kind: 'far-line'`, passed to every battle of that
expedition in `PartySnapshot.buffs`.

```ts
/** A condition is foul when it makes something harder. Derived, so no extra field is needed. */
const isFoul = (c: ConditionDef) => !!c.weather || (c.foePct?.tangle ?? 0) > 0 || (c.foePct?.power ?? 0) > 0;
```

| id (`ch9-far-…`) | Name | `desc` (states exactly what happens) | Data |
|---|---|---|---|
| `following-wind` | Following Wind | "You both start every untangling with 1 extra Focus." | `perks.startFocus 1` |
| `clear-night` | Clear Night | "Every mark you leave lasts 1 round longer." | `perks.markTurns` 1 for all six marks |
| `slack-tide` | Slack Tide | "Loose Ends rattle you 15 percent less." | `foePct.power -15` |
| `high-spirits` | High Spirits | "Your first hit of every untangling lands 25 percent harder." | `perks.firstHitPct 25` |
| `warm-current` | Warm Current | "You both start with a little cover, and Poise comes back 15 percent faster." | `perks.startCoverPct 10`, `perks.steadyPct 15` |
| `kelp-bloom` | Kelp Bloom | "Cashing in a mark is worth 20 percent more." | `perks.cashBonusPct 20` |
| `head-wind` | Head Wind | "Gusts all the way: Swift skills go at a Steady pace." | `weather 'gusts'` |
| `steady-drizzle` | Steady Drizzle | "Drizzle all the way. Loose Ends are 10 percent more tangled." | `weather 'drizzle'`, `foePct.tangle 10` |
| `hard-frost` | Hard Frost | "Chill all the way: Poise comes back more slowly, Warmed lasts longer." | `weather 'chill'` |
| `heavy-weather` | Heavy Weather | "Downpour all the way. Everything ends up Soaked, you included." | `weather 'downpour'` |
| `spring-tide` | Spring Tide | "Loose Ends rattle you 10 percent more and are 10 percent more tangled." | `foePct 10 / 10` |
| `cross-swell` | Cross Swell | "Loose Ends are 20 percent more tangled." | `foePct.tangle 20` |

- **Foul gate:** every one of the 36 fair-and-foul pairs, over eight sample encounters from chapters 7 to 9 re-levelled to
  24, 27 and 30, 100 seeds each: untangle settled at least 85 percent, knotty at least 72. A foul condition alone never
  adds more than two rounds to the median.
- **Rewards.** An untangling on a Far Line pays its ordinary loot plus one roll of `ch9-loot-far-fair` or
  `ch9-loot-far-foul`; the finale pays one roll of the matching `finale` table. Since every v1 Far Line has a foul
  condition, `foul` tables are the ones used; `fair` tables exist for a gentler line with a fair condition only, which
  `rpg-quests` offers when the couple's tuning is "gentler".
- No condition ever ends a run early, shortens a clock, takes an item, or costs a Step.

| Table | Rolls | Entries (weight) |
|---|---|---|
| `ch9-loot-far-fair` | 1 | nothing 40, tumbled glass 1 to 2 (25), weathered plank 1 (25), item tag `deeps` 10 |
| `ch9-loot-far-foul` | 1 | nothing 20, tumbled glass 2 to 3 (30), weathered plank 1 to 2 (30), item tag `deeps` 20 |
| `ch9-loot-far-finale-fair` | 2 | item tag `deeps` 45, ember salt 1 (35), core `loot-twin` 10, tumbled glass 3 (10) |
| `ch9-loot-far-finale-foul` | 2 | item tag `deeps` 45, ember salt 1 to 2 (40), core `loot-twin` 15 |

### 4.9 Items, Twins, Storied, loot

`minIlvl` 18 for chapter 7, 20 for chapter 8, 22 for chapter 9. Tag `deeps` on everything except found things, Twin
halves and Storied. Traits are **core trait ids only** (`tr-…`), because pack input has no list for new ones. The full
list of 25 bases is in 6.7.

- **Twins.** `ch7-twin-knobs` (North Doorknob, South Doorknob) and `ch8-twin-labels` (Label Reading Lost, Label Reading
  Found). One half to each hero, linked by `twinOf`, handed over once by a `give` beat in `ch7-tieup` and
  `ch8-tieup`, after the star. The beat holds both halves with one `twinKey` (`twin.ch7`, `twin.ch8`); `rpg-save` deals one to each hero and links
  them. The scene comes after the pull, so `rpg-story` grants the parcel itself, and `rpg-battle` must not grant a Twin when the Snarl settles. Never in a loot table, `keep: true`. They are `TwinDef`s in the
  pack's `twins`: the doorknobs `mods: [{ k: 'startTether', n: 1 }]`; the labels `mods: [{ k: 'markTurns', mark: 'listening', plus: 1 }]`.
- **Trader.** `chN-trader` has three rows: one regional item (`large`, limit 1), 3 tumbled glass and 3 weathered plank (`small`, limit
  2); `rpg-expedition` adds the fourth, whatever the party is shortest of. Shells: a lamp-oil can at Winterline ("Mind the wick. That is
  my hallway."), a pigeonhole at Belowdecks ("I was handed in. I have decided to make the best of it.").
- **Found things** (`ch8-loot-found`, one roll per hero): six bases tagged `ch8-found`, each with exactly one Calling in
  `callings`. The table's only entry is an item of that tag, so each hero gets the one that is theirs. Two heroes of the
  same Calling get one each of the same thing, and the docket has a line for it: "Two of these. Of course there are."
  `keep: true`. Rarity floor Fine.
- **Storied recipes.** Workbench level 5, two-key, available from `sys-tied-ch9`. The finished piece is made for the
  partner who started it and records both in `craftedBy`; the other receives the base's Fine version (core rule).

| Recipe | Makes | Each partner gives |
|---|---|---|
| `ch9-rc-lantern` | Lantern That Waits | 3 ember salt, 6 tumbled glass, 2 spare part |
| `ch9-rc-gansey` | Gansey for Bad Weather | 3 ember salt, 14 spare line, 2 claim ticket |
| `ch9-rc-compass` | Compass, Points Home | 4 ember salt, 4 tumbled glass, 2 fresh idea |
| `ch9-rc-strand` | Strand of the First Line | 5 ember salt, 10 spare line, 4 weathered plank |

At the Far Lines rates in 4.8 one recipe is about three or four expeditions for a pair, which is the intended pace.

| Table | Rolls | Entries (weight) |
|---|---|---|
| `chN-loot-cache` | 2 | tumbled glass 1 to 2 (40), weathered plank 1 to 2 (30), item tag `deeps` 25, ember salt 5 |
| `chN-loot-knotty` | 1 | item tag `deeps` 55, core `loot-twin` 5, ember salt 10, weathered plank 2 (30) |
| `chN-loot-snarl` | 2 | item tag `deeps` 70, ember salt 1 to 2 (30) |

Chapter 9 has the cache table only. No table, `give` or quest mentions Shells or Pearls.

### 4.10 Small texts, and where each lives

Texts with a field in the engine's types go there; the rest live in `lines` under fixed ids, so any feature can look one up and
fall back to its own generic line if it is absent.

| Field or line id | Used by | Count |
|---|---|---|
| `chN-p1`, `-p2`, `-p3`, `-stagger`, `-settled` | battle: Snarl phases | 5 |
| `chapter.regroup { lines, hints }` | battle: regroup | 6 |
| `CampDef.vignettes` | campfire: one per visit | 4 |
| `SceneDef.yarn` | Dabble's line for each scene | one a scene |
| `chapter.feed { snarl, tied, star }` | feed posts | 3 |
| `chapter.together { crossroads, snarl, tieup }` | the Together card's invitation line | 3 |
| `chapter.recap` | "the Yarn so far" at the top of the next chapter | 3 |
| `TraderDef.greetings` | Barnaby's greetings | 4 |
| `ch7-lane-north`, `-open`, `-south` | expedition map (4.2) | 3 |

Chapter 9 leaves out Snarl, regroup and trader lines.

### 4.11 Scene and writing rules

- **Length.** Pool scenes 110 to 220 words on any path, 1 to 3 interactions, at most one check. Trailheads, turns and
  tie-ups 150 to 320 words. Tending 80 to 130 words, one interaction, no check.
- **Checks.** Difficulty 2 by default, 3 at most twice per chapter, one sealed check in each of chapters 7 and 8. All bands
  deliver the fact the story needs. A setback is the world misbehaving; the hero is never the joke. Each Trait is asked
  for at least twice in chapters 7 and 8 and once in chapter 9.
- **Crossroads.** Two ways, `a` and `b`; two plain options and two gated by a Trait at 2, four in all, each carrying its `way`, so two
  partners who picked one way for different reasons are In Sync. Both ways are good ways. All five are written out in 6.5.
- **Flags** only select lines or make a side errand available. Every flag written is read, and the reverse.
- **Tone.** Winterline is tender, not sad: every scene there holds one person being practical. Belowdecks is the funniest
  of the three until the Snarl. The First Mooring is plain. Jokes live in item text, forms and Dabble; dialogue between
  Hale and Hartley has none that they would not make themselves.
- **People.** Sorrel is "they". Hale and Hartley are never given a pronoun, and neither is any hero. Nothing states
  whether Hale and Hartley, or Rowan and Aster, are partners, siblings or friends; the text says "pair" and stops.
- **Never assumed** in any line or prompt: marriage, children, a shared home, religion, alcohol, income, ability.
- `lintText` applies to every string. Useful swaps here, since *carry*, *behind* and *must* are flagged: "bring word",
  "on the far side", "it will want".

### 4.12 What this pack leans on, and what to do without it

| # | Owner | Wanted | If it is not there |
|---|---|---|---|
| P1, P2, P6 | `rpg-content` | `conditions`, `pulls`, `twins`, and also `tending` and `traders`, in `ChapterPackInput`. The engine's `ChapterPack` has them all, and `index.pull(id)` | Spread them onto the result: `{ ...definePack(input), conditions, pulls, twins, tending, traders }` |
| P3, P4, P8, P10 | `rpg-engine` | **Granted:** Knot ownership by count; `sameRound`; `callings` as a hard filter on a tagged drop; `LooseEndDef.params.fuseMoveId` (Clonk; Flap About, `mv-flap`, for False Alarm) | — |
| P5 | `rpg-story` | `unsaid` beat with the rules in 4.6 | v1: skipped, chapter complete |
| P9 | `rpg-quests` | Tending read from the `tending` list and `chapter.tendingIds`; Far Line loot by the ids in 3.1 | the ids are listed in `README.md`; a one-line table in that feature |
| P11 | `rpg-art-world` | `center-two-lanterns`, `center-paper-boat`, landmarks for the three regions (all marked later there) | the art kit's own fallbacks; no content changes |

---

## 5. Data model

**This kit stores nothing.** It owns no collection, opens no channel and reads no clock. Where its content ends up:

| When this content is played | Who writes what | How |
|---|---|---|
| a decision in a scene | `rpg-story.pages.{chapterId}/{runId}` | compare-and-set |
| a vote, a plan | `rpg-save.seals` | courtesy seal: hidden by the UI until both are locked |
| an unsaid page (later) | a private draft of its author, then strict seals (`strict: true`) | private document; see 4.6 |
| a Deep Coals answer | `rpg-campfire` through `rpg-save` strict seals | private until both reveal; only when both have the depth on |
| a battle round | `rpg-save.runs/{runId}` | one phone resolves with compare-and-set, the other reads |
| flags, loot, XP, the Yarn | `rpg.finishRun` | idempotent by run id |
| Far Line conditions | the expedition document | written once at creation |

### 5.1 Ids

| Kind | Pattern | Example |
|---|---|---|
| Chapter, region | from the manifest | `ch7`, `winterline` |
| Everything else | starts with its chapter id | `ch8-comfrey`, `ch9-far-head-wind` |
| Encounter, Loose End, move | `chN-enc-`, `chN-le-`, `chN-mv-` | `ch7-enc-thin-ice` |
| Pool scene, errand scene, Tending scene | `chN-s-`, `chN-q-`, `chN-tend-` | `ch8-s-hat` |
| Item, recipe, loot table, prompt, Odd Job | `chN-it-`, `chN-rc-`, `chN-loot-`, `chN-k-`, `chN-job-` | `ch7-it-mitts` |

NPC ids are `ch7-rowan` and so on; examples in this document shorten them to the first name. Ids are never renamed.
`ids.lock.json` in this kit lists them all and is append-only.

### 5.2 Flags

| Ch. | Flag | Values | Written in | Read in |
|---|---|---|---|---|
| 7 | `side` | 1 north first, 2 south first | `ch7-settle` Crossroads | `ch7-turn`, `ch7-s-roll-call` |
| 7 | `asked-sorrel` | 1 | `ch7-s-perfect-hitch` | `ch7-tieup`, `ch9-tieup` (as `ch7:asked-sorrel`) |
| 7 | `count` | 1 | `ch7-s-roll-call` | `ch7-plan` |
| 7 | `favor-oil` | 1 | `ch7-s-oil` mixed | makes `ch7-q-stranger` available |
| 7 | `stranger` | 1 after the first half, 2 after both | `ch7-q-stranger` | `ch7-tend-lantern` |
| 7 | `way` | 1 both lanterns at dusk, 2 a line of small ones | `ch7-plan` Crossroads | `ch7-tieup`, `ch7-tend-lantern` |
| 8 | `form` | 1 filled in, 2 walked past | `ch8-settle` Crossroads | `ch8-s-forms`, `ch8-tieup` |
| 8 | `spoon`, `ladder`, `boot` | 1 | `ch8-s-pigeonholes` | `ch8-tend-shelves`, `ch8-tieup` |
| 8 | `dill` | 1 | `ch8-s-small-lamp` | `ch8-plan`, `ch8-tend-shelves` |
| 8 | `favor-label` | 1 | `ch8-s-labels` mixed | makes `ch8-q-unclaimed` available |
| 8 | `unclaimed` | 1 after the first half, 2 after both | `ch8-q-unclaimed` | which half to play |
| 8 | `way` | 1 read it aloud, 2 let it hold them out | `ch8-plan` Crossroads | `ch8-tieup` |
| 9 | `chair` | 1 after the first half, 2 after both | `ch9-q-spare-chair` | which half to play |
| 9 | `hale-word`, `hartley-word` | 1, 2, 3 | the two Word Between scenes | `ch9-word-back`, `ch9-tieup` |
| 9 | `way` | 1 heroes first, 2 the old pair first | `ch9-word-back` Crossroads | `ch9-tieup`, `ch9-tend-porch` |

With `sys-both-here` one run plays both halves of an errand, because a joint run completes the step for both partners.

### 5.3 Versions

Any change to numbers, foes, loot or recipes bumps `CONTENT_V` in `rpg-content` by one; text edits do not. A retired
definition stays with `deprecated: true` and `replacedBy`.

---

## 6. Content needed

Everything is original. Where a table lists every entry, the builder writes copy for each; where it gives examples,
the builder writes the rest in the same voice.

### 6.1 Quantities

| Part | ch7 | ch8 | ch9 | Words |
|---|---|---|---|---|
| Trailheads, turn, tie-up and other fixed scenes | 6 | 6 | 6 | 4,600 |
| Pool scenes | 10 | 11 | 5 | 4,300 |
| Errand scenes, epilogue | 2 | 2 | 2 | 1,000 |
| Tending | 3 | 4 | 3 | 1,050 |
| Banter exchanges | 8 | 8 | 6 | 900 |
| Lines (4.10) | 40 | 40 | 30 | 1,900 |
| Prompts | 12 | 12 | 8 | 500 |
| Items, Loose Ends, conditions, jobs, errands | — | — | — | 1,600 |
| **Total** | | | | **about 15,800** |

### 6.2 Chapter 7, Lanterns

**Locals**, seals of the Ice-Hole Club, who make lanterns: **Rowan Cleat** (`ch7-rowan`, north, `folk-seal-1`: runs the
north half of a lantern shop; brisk, counts things); **Aster Bowline** (`ch7-aster`, south, `folk-seal-3`: runs the south
half of the same shop; writes everything down, sends none of it); **Hazel Fathom** (`ch7-hazel`, north, `folk-seal-2`:
oldest member of the Club, asleep more often than not, always right); **Snowdrop Transom** (`ch7-snowdrop`, south,
`folk-seal-4`: youngest of the Club, has been counting the other side's chimneys).

| Scene | Role | What happens | Interaction |
|---|---|---|---|
| `ch7-arrive` | trailhead 1 | Two lanterns in the dark, far apart. On the north floe Rowan explains, politely, that the others left. | choice |
| `ch7-settle` | trailhead 2, Together | On the south floe Aster explains, politely, that the others left. | **Crossroads 1:** which side to sleep on tonight |
| `ch7-third` | trailhead 3 | The crack is wider. Sorrel is already here, with no leaflet, "surveying". | spotlight, choice |
| `ch7-turn` | row 7, exp. 3 | The pair stands on the ice between. From here both lanterns are visible, and both face inward. Each side's log lists one every night. | check, Heart |
| `ch7-plan` | trailhead 4, Together | The Long Quiet lies along the crack. | **Crossroads 2:** two big lanterns at dusk, or a line of small ones |
| `ch7-tieup` | tie-up | Rowan and Aster meet halfway and discuss wicks. The pull. The floes touch. | pull, toast, star |
| `ch7-s-half-a-shop` | pool | A shop cut cleanly in two: this half has the till, that half the change. | choice |
| `ch7-s-roll-call` | pool | The Club calls the full roll each evening, and leaves a pause after every absent name. | check, Wits; `count` |
| `ch7-s-oil` | pool | Lamp oil is low because someone is using twice as much as they admit. | check, Finesse; `favor-oil` |
| `ch7-s-perfect-hitch` | pool | A mooring stake tied off, beautifully, by nobody. Sorrel: "I was passing. It was untidy." | choice; `asked-sorrel` |
| `ch7-s-chimneys` | pool | Snowdrop has nine chimneys in a notebook and thinks one waved. | choice |
| `ch7-s-hazel-dreams` | pool | Hazel Fathom, asleep, answers questions correctly. | check, Wits |
| `ch7-s-ice-post` | pool | A letter frozen in the ice at the exact middle. | sealed check, Finesse |
| `ch7-s-sled` | pool | Moving a stove across a gap that is not getting smaller. | check, Brawn |
| `ch7-s-pan-band` | pool | The north side has a band. So does the south. They are the same band. Someone has to lift the big pan. | spotlight; check, Brawn |
| `ch7-s-quiet-hour` | pool | Nothing happens on a very clear night. | check, Heart |

Errands (`quests`): **Lantern for a Stranger** (`ch7-q-stranger`: leave a lit lantern on an empty floe; each partner does
one half, on any day; a week of play later there is an answer), **Spare Change** (bring the till its other half),
**Nine Chimneys** (find the tenth). Tending: `ch7-tend-lantern` (the lantern the pair hung), `ch7-tend-one-shop` (the
counter, rejoined slightly crooked), `ch7-tend-roll-call` (no pauses).

### 6.3 Chapter 8, Lost and Found

**Locals**, anglerfish of the Lamplit: **Comfrey Davit** (`ch8-comfrey`, `folk-angler-3`: head keeper; has never thrown
anything away and will not start with you), **Nettle Grommet** (`ch8-nettle`, `folk-angler-2`: night desk; brisk; insists
on a description before handing over anything, including the time), **Dill Lantern** (`ch8-dill`, `folk-angler-4`: trainee;
own lamp very small, embarrassed about it).

| Scene | Role | What happens | Interaction |
|---|---|---|---|
| `ch8-arrive` | trailhead 1 | Down, by a lift worked by a bored crab. Ten thousand pigeonholes, one lamp each. Some of the contents have gone for a walk. | choice |
| `ch8-settle` | trailhead 2, Together | Nettle has a form for people who have not lost anything. | **Crossroads 1:** fill it in, or walk past with confidence |
| `ch8-third` | trailhead 3 | A whole aisle is quiet. The labels there are blank. | choice |
| `ch8-turn` | row 7, exp. 3 | Two pigeonholes with the heroes' names, dated the day they were sworn in. A third says "One strand, first line. Handed itself in." Fray goes very still, then climbs into it to show how well it fits, then climbs out. The docket has an address. | spotlight, check, Heart |
| `ch8-plan` | trailhead 4, Together | The Unsaid is sitting in the quiet aisle, made of notes. | **Crossroads 2:** read one aloud, or wait until it holds them out |
| `ch8-tieup` | tie-up | Comfrey and Nettle each wrote one of those notes, to each other, about a kettle. The pull folds the paper into a boat. | pull, unsaid, toast, star |
| `ch8-s-pigeonholes` | pool | Browsing. Four labels at a time, three rounds. The running jokes come home: the ladder from Pebble Harbor (a second one), the Spoon's life jacket, a leaflet with a typo, one of Barnaby's earlier shops. | choice x3; `spoon`, `ladder`, `boot` |
| `ch8-s-hat` | pool | A hat that has seen things describes them. | check, Wits |
| `ch8-s-forms` | pool | Form 88: Description of an Object You Cannot Describe. | check, Finesse |
| `ch8-s-small-lamp` | pool | Dill cannot reach the dark shelf with such a small lamp. A small lamp turns out to be what the dark shelf wants. | choice; `dill` |
| `ch8-s-labels` | pool | The labels have come off a hundred keys. | check, Wits; `favor-label` |
| `ch8-s-sock-reunion` | pool | Every sock met since chapter 0, in pairs, having a party. | spotlight |
| `ch8-s-umbrella` | pool | It has rained indoors since the umbrella was handed in. | check, Brawn |
| `ch8-s-barnaby` | pool | Barnaby asks, casually, whether anybody has handed in a shop. | choice |
| `ch8-s-heavy-shelf` | pool | One shelf holds things people put down on purpose. | sealed check, Heart |
| `ch8-s-lift` | pool | The lift stops between floors. The crab recommends conversation, or pulling. | choice; check, Brawn |
| `ch8-s-bubbles` | pool | Sounds are lost property too. Somebody has left a laugh here. | check, Finesse |

The three-round browsing scene uses three separate choice sections, so each has its own id. Errands: **Unclaimed**
(`ch8-q-unclaimed`: one object, three clues; each partner holds different clues), **Fray's Day Out** (title in data: "Fray
Picks the Way"), **Return Counter** (give back three things to three islands). Tending: `ch8-tend-two-pages`,
`ch8-tend-shelves`, `ch8-tend-lift`, `ch8-tend-desk`.

**Found things**, one per Calling, each dropped in Pebble Harbor on the first day:

| Calling | Item | Docket line |
|---|---|---|
| Breakwater | Whistle From the First Day | "Dropped while standing in front of somebody." |
| Whipcord | Practice Rope, Chewed | "Dropped mid-flourish. The flourish was good." |
| Weatherhand | Pocket Cloud, Folded | "Handed in damp. Still damp." |
| Kelpwright | Tin of Something Brown | "Contents unknown. Smells of effort." |
| Lightkeeper | Matchbox, One Left | "You were sure you had used the last one." |
| Rigger | The Important Screw | "So that is what was rattling." |

### 6.4 Chapter 9, The Long Hold

| Scene | Role | What happens | Interaction |
|---|---|---|---|
| `ch9-arrive` | trailhead 1 | Roots as thick as streets. Every line in the sea starts here, and all of them hang a little low. | choice |
| `ch9-hale` | row 3 | Hale Oarlock, very old, holding a rope with both hands and making conversation. "You will forgive me not getting up." | choice x3: **word out** |
| `ch9-one-end` | row 7 | The other end is not lost. It was laid down, coiled neatly, with a note in the logbook hand: "Back shortly. H." The rope is worn where one person has held it. | check, Heart |
| `ch9-far-light` | trailhead 2 | Oona ferries the pair to the far light at Pebble Harbor, where Hartley Splice has been leaving trail markers and signing them for two. Hartley's shoulders gave out. Hartley did not want Hale to worry, or to stop. | choice x3: **word back** |
| `ch9-word-back` | row 2 | On the ferry down. Nobody talks much. Oona, for once, does not narrate. | **Crossroads:** who goes to the root first |
| `ch9-tieup` | row 4 | Hartley says "You kept hold of it." Hale says "You said shortly." The pull. Every line on the chart lights in order. Hale sits down for the first time in some years, and there is a second chair. Sorrel has been standing at the back. | pull |
| `ch9-epilogue` | appended | Marigold has brought biscuits, and there are enough. Sorrel's barge has a new sign, still wet. Fray is offered its old place in the line, looks at it, and gets back in the heroes' bag. Small flags go up. | toast, star |
| `ch9-s-root-path`, `ch9-s-tally-marks`, `ch9-s-first-form`, `ch9-s-low-lines`, `ch9-s-old-camp` | pool | The path in; marks on a post, one a night, in one hand; Form 1, hand-drawn, two signature lines; every island's line and how it hums; a camp with two of everything and one of them dusty | in order: check, Brawn; check, Wits; check, Finesse; choice; spotlight |
| `ch9-q-spare-chair` | errand | Someone will want a second chair at the root. Each partner finds half of one. | both |

Tending: `ch9-tend-porch` (Hale and Hartley, soup, a disagreement about salt), `ch9-tend-knot` (the pair re-ties the
first knot, which does not need it), `ch9-tend-ferry` (Sorrel's timetable is immaculate; one regular passenger is an old
friend, retired, whom Sorrel does not introduce).

**Word Between options.** From Hale to Hartley: 1 "Tell Hartley the rope still hums." 2 "Say I kept the good mug." 3 "Say
nobody else would laugh at the goose." From Hartley to Hale: 1 "Tell Hale I heard it, every night, from there." 2 "Say my
shoulders are no better and I am coming anyway." 3 "Say I counted wrong. Shortly was a poor word."

### 6.5 Crossroads and pulls, in full

**Crossroads.** Option ids are `a`, `b` and the Trait id. The narration just before each states both ways in full. A Trait option
plays its preface, then joins its way.

| Scene, flag | Way `a` (1) | Way `b` (2) | Trait option, way a | Trait option, way b |
|---|---|---|---|---|
| `ch7-settle`, `side` | "Sleep on the north" | "Sleep on the south" | Brawn, "Move a stove first": "The stove goes north. It is grateful, in its way." | Wits, "Count the chimneys": "The south has one fewer. Somebody there is cold." |
| `ch7-plan`, `way` | "Two big lanterns" | "Many small ones" | Heart, "One from each side": "Rowan brings a wick. Aster has already brought the oil." | Finesse, "Trim every wick": "Forty wicks, one paw each. Nobody speaks. It is nice." |
| `ch8-settle`, `form` | "Fill in the form" | "Walk past boldly" | Finesse, "Use best lettering": "Nettle turns the form to the light. 'Somebody taught you that.'" | Heart, "Admire the desk": "Nettle looks at the desk as if it had just come in." |
| `ch8-plan`, `way` | "Read one aloud" | "Wait for it" | Wits, "Start at the end": "The last word is the only one not crossed out." | Brawn, "Hold the lamp up": "It takes a while. You do not put it down." |
| `ch9-word-back`, `way` | "We go down first" | "They go first" | Brawn, "Clear the roots": "The path is wide enough for two now." | Heart, "Hold the lantern": "Hartley walks ahead into the light of it." |

**Pulls** (`PullDef.steps`, played by `rpg-story`). A clue shows only at one end and its question only at the other; the first tap
takes an end. A wrong answer shows its line and costs nothing. A partner alone finishes their whole end in one
visit, and the clues they hold are attached for the other.

**`ch7-across-the-crack` "Across the Crack".** Ends: 0 "The north floe" (beside Rowan), 1 "The south floe" (beside Aster).

| Step | Clue | Asked of the other end | Options (right one first) | Wrong |
|---|---|---|---|---|
| 1 | end 1, Aster: "They ring a pan over there, at eight. It is the second ring they mean." | end 0: "When do you pull?" | "On the second ring"; "On the first ring"; "When it goes quiet" | "The floes bump and drift apart again, politely." |
| 1 | end 0, Rowan: "Our half has the till. Theirs has the drawer for the change. It was one counter." | end 1: "Three planks stick out of the snow. Which lines up?" | "The one with a drawer"; "The one with a bell"; "The longest one" | "It does not fit. Rowan says nothing, helpfully." |
| 2 | end 0, Rowan: "They put their lamp by the door. Every night. I could set a clock by it." | end 1: "Where does the lantern go?" | "By the door"; "On the roof"; "Out on the ice" | "It looks wrong there. Aster moves it an inch, then back." |
| 3 | none | none: both simply pull | | |

Heaves: 1 "The gap is a stride wide. Then it is half a stride." 2 "Two lanterns, and for the first time all winter, one shadow."
3 "The floes touch. It makes a very small sound for something that size." Done: "The counter lines up, slightly crooked. Somebody
puts a kettle on it." Fray: "Fray holds the far floe with everything it has, which is one end."

**`ch8-paper-boat` "The Paper Boat".** Ends: 0 "The left fold" (beside Comfrey), 1 "The right fold" (beside Nettle).

| Step | Clue | Asked of the other end | Options (right one first) | Wrong |
|---|---|---|---|---|
| 1 | end 1, Nettle: "Corners to the middle before anything else. There is a form. It is also folded that way." | end 0: "The page is flat. What first?" | "Corners to the middle"; "Straight in half"; "Roll it up" | "It makes a very good hat. Try again." |
| 2 | end 0, Comfrey: "Mine had a crease down it already. I had nearly sent it, once." | end 1: "Where does the next fold go?" | "Along the old crease"; "Across the words"; "Wherever there is room" | "The paper resists. It knows where it bends." |
| 3 | end 1, Nettle: "Words on the inside. A boat keeps them dry, and it is nobody's business." | end 0: "Which side do the words go?" | "Inside"; "Outside"; "Underneath" | "The ink would run. Nettle turns it over, gently." |

Heaves: 1 "Two corners meet. Neither of the keepers looks at the other." 2 "It has a bow. It has, arguably, a stern." 3 "It is a boat. It
is quite a good boat." Done: "Comfrey says it was about the kettle. Nettle says it was always about the kettle." Fray: "Fray lies along the
fold and presses. It is very flat for a moment."

**`ch9-first-knot` "The First Knot".** No questions. Ends: 0 "The standing end" (beside Hale), 1 "The working end" (beside Hartley). Heaves:
1 "The rope comes up out of the dark, worn smooth in one place." 2 "A hand's width of slack. Then none." 3 "It holds." Done: "Hale lets
go. Nothing falls." Fray: "Fray takes the place in the line it once left, for exactly as long as it is needed."

### 6.6 Example lines (use as written)

1. Rowan, `ch7-arrive`: "They went south. We keep the light on out of habit. It is a habit we do every night at eight."
2. Aster, `ch7-settle`: "They went north. We put a lamp out. Not *for* anybody. Facing that way."
3. Sorrel, `ch7-s-perfect-hitch`: "I do not help, as a policy. That stake was simply wrong, and now it is not."
4. Rowan and Aster, `ch7-tieup`: "You have let the wick go long." / "You were not here to trim it."
5. Nettle, `ch8-settle`: "Name, date, and a description of the thing you say you have not lost."
6. Comfrey, `ch8-turn`: "It came in the day you were sworn in. We assumed you would be along. There is no charge for assuming."
7. Hale, `ch9-hale`: "It is not heavy. It is only that it is always."
8. Oona, `ch9-word-back`: "Oona Tack said nothing for eleven whole minutes, and would like that noted."
9. Sorrel, `ch9-epilogue`: "The Company is now a ferry. The leaflets are being used as tickets. It would be wasteful otherwise."
10. Dabble, chapter 9 Yarn: "All the lines are lit. I counted them twice and got two different numbers, both of them good."

Banter, `ch7-banter` (fallback pair): a "If the ice split, which half would you be on?" / b "Yours." / a "You do not know
which half that is." / b "I would look for the lantern." Banter, `ch8-banter`, a Fussy: a "They have it all in order." / b
"You are going to ask for a job." / a "I am going to ask about the *labels*."

### 6.7 Items

| id | Name | Slot, stat | Traits | Text |
|---|---|---|---|---|
| `ch7-it-mitts` | Mitts, Almost a Pair | Garb, ward | Sturdy Sitter, Well Padded | "One is a slightly different blue. You will notice now." |
| `ch7-it-ice-pick` | Polite Ice Pick | Tool, power | Good Barbs, Quick Hands | "Taps twice before entering." |
| `ch7-it-wick` | Wick With Ambition | Charm, power | Long Wick, Bright Idea | "Plans to see the end of the night." |
| `ch7-it-bell-rope` | Bell Rope, No Bell | Tool, power | Has Their Ear, Knot Sense | "Pull it anyway. People look up." |
| `ch7-it-half-map` | Half a Village Map | Memento, poise | Good Company, Warm Manner | "The fold runs straight through the bakery." |
| `ch7-it-knob-n`, `ch7-it-knob-s` | North Doorknob, South Doorknob | Charm, ward / poise | Twin | "From the same door. It opened both ways." |
| `ch8-it-lure` | Borrowed Lamp Lure | Charm, power | Long Wick, Bright Idea | "On loan until you no longer need it, or Tuesday." |
| `ch8-it-diving-boots` | Boots of Going Down | Garb, poise | Well Padded, Patient | "Excellent in one direction." |
| `ch8-it-label-maker` | Decisive Label Maker | Tool, power | Point Taken, Level Head | "Labeled itself first, to set the tone." |
| `ch8-it-umbrella` | Umbrella, Indoors | Memento, ward | Shared Umbrella, Second Wind | "The bad luck was somebody else." |
| `ch8-it-lost`, `ch8-it-found` | Label Reading Lost, Label Reading Found | Memento, power / ward | Twin | "One of them is right. Together they are both right." |
| `ch8-it-found-…` (6) | the found things in 6.3 | Memento, any | one fitting core trait each | the docket line |
| `ch9-it-old-coil` | Coil, Often Mended | Tool, power | Knot Sense, Clean Release | "More mend than rope, and stronger for it." |
| `ch9-it-second-cup` | The Second Cup | Charm, poise | Toasty, Good Company | "Kept clean, on the off chance." |
| `ch9-st-lantern` | Lantern That Waits | Tool, power | Bright Idea | "Stays on until everybody is in." |
| `ch9-st-gansey` | Gansey for Bad Weather | Garb, poise | Second Wind | "Knitted by a sandpiper who denies it." |
| `ch9-st-compass` | Compass, Points Home | Charm, power | Good Company | "Useless for north." |
| `ch9-st-strand` | Strand of the First Line | Memento, ward | Lends a Paw | "Fray checked it over and approved." |

### 6.8 Kettle prompts

| Depth | ch7 | ch8 | ch9 |
|---|---|---|---|
| Sparks | 5 | 5 | 3 |
| Embers | 5 | 5 | 4 |
| Deep Coals (only when both have the depth on) | 2 | 2 | 1 |

1. Sparks, ch7: "Your half of the village gets one shop. What does it sell?"
2. Embers, ch7: "What is a small signal that tells you I am thinking of you?"
3. Embers, ch7: "Who would you light a lantern for, no questions asked?"
4. Deep Coals, ch7: "When do I feel far away, and what brings me back?"
5. Sparks, ch8: "Describe something you once lost, but only by how it smelled."
6. Embers, ch8: "What did you lose that somebody else was kind about?"
7. Deep Coals, ch8: "What is easier to say to me in the dark?"
8. Sparks, ch9: "What would you two bicker about happily at ninety?"
9. Embers, ch9: "Finish the line: a small thing we could do again every so often is…"
10. Embers, ch9: "What is something you put down for a while and were glad to pick up again?"

None asks for a complaint, a comparison or a promise. Prompt 8 is silly by design and gets one human read for warmth.

### 6.9 Odd Jobs, timed errands, camps

- Odd Jobs (15; examples): "Trim Three Wicks" (untie 3), "Both Sides Reporting" (pair; one node each), "Description of
  Item" (pass a check), "Return to Pigeonhole" (settle 2 Left-Behinds), "Two Signatures" (pair; one Splice), "Hold This a
  Moment" (stop at one Kettle). Goals use `rpg-content` kinds only.
- Timed errands: "Count the Lanterns" (2 h), "Sit With the Night Desk" (4 h), "Sort the Blue Buttons" (4 h), "Take Soup
  North" (8 h). Five dockets and three send-off lines each, using core errand loot tables. Docket: "There were four
  hundred and six blue buttons. One was a small crab."
- Camp intros: Winterline "Two lanterns on two floes. You have put your bedrolls exactly between them." Belowdecks "The
  shelves glow. Somebody has already filed your kettle under Kettles, Visiting." The First Mooring "The oldest rope in
  the sea makes a good backrest."

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

The pack supplies ids and text. Features grant and post; this pack never names an amount of Shells or Pearls.

| Moment | Data here | Granted by |
|---|---|---|
| Untangling, knotty, Snarl, scene, Kettle | engine XP (10, 20, 60, 8, 5; +25 percent when both took part) | `rpg.finishRun` |
| Pool scene, clean or better | 2 materials or 1 ingredient in a `give` | scene bundle |
| Side errand | 20 or 30 XP and one material bundle | quest `give` |
| Tie-up of chapters 7 and 8 | a Twin pair | `rpg-story`, once, from the `give` beat (4.9) |
| Chapter 8, expedition 3 finale | each hero's found thing | `ch8-loot-found` |
| Chapter tied | milestone `chapter.chN`; joint-act half per partner who pulled | `rpg-story` |
| Finale | milestone `finale`; Tending, Far Lines and Storied recipes open | `rpg-save` phase change |

**Notifications:** none of its own. The Snarls and tie-ups use the kit's single Together notice; invitation lines are in
4.10. A blank page, a held lantern, an unvisited island and a Far Line never raise a notice.

**Feed lines:** Snarl settled (weight 2): "Somebody has let the fog out of Winterline."; chapter tied (weight 3): "The line
to Belowdecks is lit. Please collect your belongings."; finale (weight 3): "The first knot is tied. Four hands, one rope,
no fuss."; star named (weight 2). **Nothing about the unsaid pages is ever posted.**

**Stats:** none new. Existing shared counters move as usual. Nothing in this pack is counted per person.

---

## 8. Juice and delight

- **Two pointing heroes** at the start of chapter 7, in unison, in opposite directions.
- **Lantern rounds.** The Snarl's center is two lanterns facing each other; each lit pair removes a ring of fog. The pan
  that starts ringing in phase 3 is answered by a second pan half a beat later.
- **The Yarn page for chapter 7** has a gap in the middle until the chapter is tied. Then Dabble has drawn across it.
- **Pigeonholes** reward memory: the labels quote earlier chapters, and any couple who met the Spoon will know whose life
  jacket that is. Four labels read flags from other chapters (`ch4:spoon` among them), each with a plain version for
  couples who chose otherwise.
- **Fray in the pigeonhole** is three stage directions and no words.
- **The last pull** drops the music for the middle heave. When the knot closes, every line on the chart lights in chapter
  order over 2.4 seconds, one soft note each, so the whole campaign plays back as a short tune. Reduced motion lights
  them together with one chord. (`rpg-art-world`'s network shimmer, `rpgSfx.lineLit`.)
- **The second chair.** It is in the camp picture from expedition 1. Nobody mentions it until Hale sits down.
- **After a month:** conditions have names worth saying out loud ("Hard Frost and High Spirits again"); Tending scenes
  remember `way`; the porch argument about salt has four versions and no winner.

---

## 9. Accessibility and settings

- Nothing in this pack is conveyed by color, sound or motion alone. Lantern Knots are labelled "north, yours" and "south,
  {partner}" in text; ringing pans are also a line; every Loose End and item has alt text of at most 90 characters.
- North and south are always words, never only left and right.
- No timed input. The pull latches on a tap (`rpg-story` 4.9).
- Lines are at most 220 characters and written to be read aloud; ids and form numbers are kept out of dialogue where a
  screen reader would stumble ("Form 88" is fine, "Form 88-B/2" is not).
- **Consent settings honored:** Deep Coals prompts carry `depth: 'deep-coals'` and appear only when both partners have
  switched that depth on; the unsaid pages are opt-in each time, for both.
- **Tuning:** "gentler" and "knottier" are the engine's. On "gentler" Far Lines may be drawn with a fair condition only.
- Content notes for the README: this pack includes loneliness, ageing and a long separation, all gently resolved. It has no
  illness, no loss of life and no peril.

---

## 10. Acceptance checklist

1. `validateAll` over core plus the three chapters returns no issues; every `lint-allow.json` entry has a reason and none
   is stale. `ids.lock.json` matches the pack.
2. The counts in 3.2 are asserted, and `levels` match the manifest.
3. `balanceGate` passes for all 40 encounters at 500 seeds, and at one level either side of the authored level.
4. The Fray gate and the Relay gate in 4.4 pass for both Snarls, with Fray in either seat.
5. `mapGate` passes 1,000 seeds per region and expedition kind with no fallback used; every generated map of chapter 7 and 8
   expedition 3 passes through its Turn at row 7.
6. Lantern Knots in The Long Quiet show in rounds 2, 5, 8 and 11 for every seed and every Calling pair, and any pair can untie
   them using only equipped skills.
7. Every scene reaches an end from every option and every check band (`rpg-story`'s exhaustive walk, up to 2,000 paths each),
   with `sys-unsaid` both 0 and 1, and with every flag combination that gates a line in that scene.
8. With `sys-unsaid` 0, no line of any scene mentions a page being left blank, and no line anywhere is gated on it being
   unset.
9. No encounter in chapter 9 names a Snarl; expedition 2 ends in a `tieup` node; finishing it opens Tending and Far Lines.
10. In 2,000 seeded rolls each Calling receives its own found thing from `ch8-loot-found`, and both heroes receive one
    when only one partner is present.
11. All 36 condition pairs pass the foul gate; each `desc` matches its data (checked by hand, one line each).
12. No `give`, table, quest or recipe contains currency; every Storied recipe is two-key and only offered once chapter 9 is
    tied.
13. Each chapter is at most 40 KB gzipped and the three load together as one lazy chunk, because the registry reads one file per pack; chapter 7 plays offline
    after one visit.
14. **Human reading, done aloud by someone who did not write it:** no character states the theme; no line assumes marriage,
    children, a shared home, religion, alcohol, income or ability; Hale, Hartley and both heroes have no pronouns; chapter 7
    is tender rather than sad.
15. **Two-phone scenario** (run by `rpg-battle` and `rpg-story` with this pack installed; the kit ships the seed script):
    a. A and B open The Long Quiet at round 1. In round 2 A sees "north, yours" and B "south, yours". Both seal an
       untying action; both phones show both lanterns lit, the Stagger and +1 Tether.
    b. A leaves. B, with the gate released, continues; Fray lights the north lantern in the next lantern round.
    c. A does one end of `ch7-across-the-crack` and closes the app. B does the other later; the line lights on B's phone, then
       on A's when it opens.
    d. Both finish `ch8-tieup`. In v1 both read the same boat text. When `rpg-story` supports pages: A writes, B leaves it
       blank; A's text is absent from every document B's phone can read, and both phones show the same scene.
    e. A picks Hale's word 2, B picks Hartley's word 3; both lines appear in `ch9-tieup` on both phones.
    f. Both pull `ch9-first-knot`; the chart lights, the epilogue plays, and both phones offer the same Far Line with the same
       two conditions.

---

## 11. Build notes

### 11.1 Size and files

Size L: about 2,900 lines, nearly all data and copy.

| File | Holds | Lines |
|---|---|---|
| `index.ts`, `ids.ts`, `_kit.ts` | entry, ids, constructors | 130 |
| `ch7/index.ts`, `battles.ts`, `scenes.ts`, `side.ts`, `gear.ts`, `text.ts` | assembly; foes, moves, encounters, Snarl; scenes; quests, jobs, errands, Tending; items and loot; lines, banter, prompts | 950 |
| `ch8/…` same files | | 1,000 |
| `ch9/…` same files plus `far.ts` | conditions, Far tables, Storied recipes | 620 |
| `content.test.ts`, `gates.test.ts` | shared suite; counts, Fray, Relay, foul and found-thing gates | 200 |
| `ids.lock.json`, `lint-allow.json`, `README.md` | | — |

### 11.2 Order of work

1. `_kit.ts`, chapter 7 battles with placeholder scenes, gates green. Then chapter 7 scenes and text. **Shippable.**
2. Chapter 9 scenes, tie-up and epilogue, with chapter 8 absent from the array. (The campaign cannot reach it yet; it is
   proved with a seeded campaign.)
3. Chapter 8, battles then scenes. **The saga is complete.**
4. Conditions, Far tables, Storied recipes.
5. Odd Jobs, timed errands, the third Tending scene of each chapter, extra Yarn variants.

**Lean cut**, if the session runs short, in this order: Odd Jobs 15 to 6; pool scenes to 6, 7 and 3; banter to 5 a chapter;
conditions to 6 (the first three fair and first three foul in 4.8). Never cut: the two Snarls, the Turns, the tie-ups, the two Word Between
scenes, or any test.

### 11.3 Pure logic worth testing

There is little: `isFoul`; `is(flag, n)`; the composition rules in 4.3 as a function over encounters; Tangle weight
recomputed from archetypes and compared with the tables; the Knot timetable for rounds 1 to 12; the found-thing roll.

### 11.4 Risks

| Risk | Mitigation |
|---|---|
| Upstream types move | one constructor file; the table in 4.12 has a working answer for each gap |
| The finale's pull has no home without a Snarl | the pack's `pulls` list and `index.pull('ch9-first-knot')`; a test asserts it resolves |
| The unsaid beat goes wrong in a way that hurts | it is skipped in v1, sits after the knot, and needs its own privacy review before `rpg-story` turns it on |
| Winterline reads as a comment on a couple who play apart | rule in 2: only villagers wonder about each other; human reading in 10.14 |
| Fray too weak or too strong at lantern rounds | the seat-swapped Fray gate |
| Volume of copy | the order in 11.2 and the lean cut; every chapter is separable |
| Late loot outpaces the Workbench | Far tables are the only ember salt source raised here; adjust those four rows only |

### 11.5 v1 and later

**v1:** everything above, with the unsaid beat present in the data and skipped by the scene player.

**Later:**

1. The Unsaid's pages, once `rpg-story` ships 4.12 and the review in 11.4 is done.
2. Map-shaping conditions (more traders, more caches, a fully revealed chart), when the engine's `ConditionDef` can express
   them. Names kept ready: Market Day, Good Company, Thick Fog, Flat Calm.
3. Letting each partner pick what their hero lost, when `pick` beats are playable; the six found things become the list.
4. New trait data for the two Twin pairs (P6), and Storied pieces for chapters 7 and 8 of their own.
5. A second round of Tending: three more scenes per island, one of which is the salt argument, concluded.

### 11.6 Changes

For anyone who built from an earlier version of this file. No id, name, foe list, level or line of story changed.

1. Expedition plans are `pins` and `pools` (they were `trailhead`, `fixed`, `finale`); no camp pool; `pools.trader` is `chN-trader`, a new
   `TraderDef` in chapters 7 and 8. Expedition 1's knotty pool is K2 (it was empty).
2. Hand layouts are `RegionRules.fallbacks`; lanes are `laneTags`; Far Lines read `rules.far`. `the-first-mooring` sets `fightsPerRoute`.
3. `sameRound` is on for The Long Quiet. Both Snarls start at 80 percent Tangle because of their helper.
4. Regroup, invitations, feed, recap, Yarn and Tending moved from `lines` to their typed fields.
5. The holder Snarl `ch9-old-knot` is gone; the pull is in `pulls`. Twins are `TwinDef`s.
6. New: full text for the five Crossroads and three pulls (6.5). Later parts of section 6 moved down by one number.
7. Corrected to what was built: the Twins come in the tie-up (4.9, 7; P7 is gone), the bands end at 100 percent (4.3), the final scale of both
   Snarls (4.8), and an errand in two halves counts to 2 (5.2).
8. `ch8` sets `chapter.unsaid.later` and `ch9` sets `chapter.finale.latePaw`, for the "Always open" row of `rpg-quests`.
