# `rpg-pack-shallows` — Pack: The Shallows (chapters 0 to 3)

| | |
|---|---|
| Kind | kit (content only) |
| Path | `src/kits/rpg-pack-shallows/` |
| Size | L (about 2,600 lines of typed data, about 21,000 words of copy) |
| Priority | 1 (chapter 0 is the domain's first vertical slice) |
| Depends on | `rpg-engine` (types only), `rpg-content` (`definePack`, `definePrompts`, `fx`, `move`, `CORE_IDS`, test entry) |
| Read first | `docs/BRIEF.md`, `docs/specs/rpg/_overview.md` (sections 2, 4, 5.1, 5.2, 8) |

Words used here follow the overview's binding vocabulary (Tender, Loose End, Snarl, Untangling, Poise, Tangle,
Mark, Tether, Splice, Knot, Signal, Kettle stop, the Yarn, Mooring Festival). Where this spec and the published
`rpg-engine` or `rpg-content` specs disagree about a type or a limit, those win; about content, this spec wins.

---

## 1. Summary and fantasy

The Shallows is the first third of **The Gentle Latitudes**: four islands, four troubles, and the stretch of the
story in which two new Tenders stop being strangers to the sea. The pack holds everything written and tuned for
chapters 0 to 3: the scenes, the choices, the encounters and four Snarls, the Kettle-stop vignettes, the side
errands, the festivals and the regional gear. The Loose Ends themselves are core's. It contains **no logic**. Every
rule lives in `rpg-engine`; every screen lives in a feature. This kit is data that passes the `rpg-content` test
suite and balance gate.

Why it matters for two: each chapter's trouble sits between two locals who stopped talking, and each ends with
a job that has two ends. The couple never gets told what that means. They get a ladder, a notebook, a misheard
sentence and an unposted letter, and a reason to turn to each other about each one.

| Ch. | Title | Island | Trouble | The turn | Snarl | The heroes gain |
|---|---|---|---|---|---|---|
| 0 | Two Ends | Pebble Harbor | Every mooring rope has tied itself into one ball. The ferry is inside. | The ball is wound round a ladder borrowed twenty years ago. | The Harbor Knot | Fray, the Kettle, the Yarn |
| 1 | Too Much of a Good Thing | Greenhush | The kelp is so thick it is night at noon. | Nobody will prune what the old teacher planted. Her own notebook is a pruning calendar. | The Overgrowth | The first Splice |
| 2 | What I Thought You Said | The Mutterings | Fog; everyone mishears everyone; the night market has split in two. | The fog only repeats what people expected to hear. | The Rumor | The Gullible as informants; first meeting with Captain Sorrel Quay |
| 3 | Postage Due | Tin Whistle Cliffs | The wind has turned. Every letter returns to its sender. | At the bottom of the pile is one letter that was never posted. | Return to Sender | Waymarks |

---

## 2. Modes and two-player model

The kit has no modes of its own. It is written so that every piece of content has a job for two and still plays
when one partner is away. The table is the authoring contract: what the content supplies, what each partner
sees, and which shared mechanism the playing feature uses (the pack never touches these mechanisms itself).

| Content piece | Both partners here | One partner here | Mechanism used by the feature |
|---|---|---|---|
| Untangling, knotty untangling | Both seal a plan each round (Live) or three rounds (Relay); the reveal is shared. Lesson cards show on both phones. | Fray holds the absent hero's end by Standing Orders. Full XP and loot for both. | `rpg-save.runs/{runId}` compare-and-set; plans in courtesy seals |
| `line` beats | Each reads at their own pace on their own phone; decisions bring them together. | The present partner reads alone. The absent partner can re-read the scene from the Yarn. | nothing is synced; `rpg-story` keeps the reading place per phone |
| `choice` with `lead: 'alternate'` | The lead's phone shows the options. The other phone shows "{lead} is choosing" and the options greyed. Lead swaps at each such beat. | The present partner leads every time. | `rpg-story`'s page document, compare-and-set |
| `check` | Both see each hero's odds. Either taps "I will try". The other may lend a paw (3 dice, keep 2). The dice roll on both phones. | The present partner attempts with their own hero, or lets the absent hero try with that hero's Trait (no paw from an absent partner). | page document, compare-and-set; keyed roll |
| `spotlight` | Shown on both phones, credited to the hero whose Trait opened it. | Shown if either hero qualifies; the absent hero can still earn the spotlight. | none |
| `crossroads` (always `together: true` in this pack) | Each seals one option. The partner sees only "sealed". Both open together. Same way: In Sync. Different ways: the Sway holder wins and Sway passes. | Waits up to 24 hours (rule R9), then the present partner's choice stands and the absent partner receives the Sway. | courtesy seals in `rpg-save.seals` |
| Snarl | A Together moment. Knot patterns split the work between hero A and hero B. | Waits per R9, then Fray holds the other end. Fray can untie its own Knots. | as untangling |
| `pull` (two-ended) | Each takes one end. Clues appear on one phone and the question on the other, so they talk. Three heaves. | Each end can be done at a different time; the line lights when the second end is pulled. After the R9 wait Fray takes the other end. | page document, compare-and-set per end; channel only for the live heave pulse |
| `toast`, `name` (star), `pick` (spare bunk) | Each writes a toast (hidden until both are in), then they agree on a star. The bunk is picked at the Ropewalk or the festival. | The present partner adds theirs; the partner adds theirs on any later day. Nothing waits on it: the line is already tied. | `rpg-story`'s festival document; `rpg-lodge` for the bunk |
| `banter` | Same lines on both phones, in the two heroes' voices. | Same. In fiction both heroes are always there; only a player is away. | none |
| Side errands, Tending | Halves can be done in any order by either partner. | Fully playable; "both" steps wait for the partner's half with no timer. | `rpg-save.quests/{questId}` |

Rules the content follows so that this holds:

- **No content is gated on the partner being online**, except the three Together moments per chapter (two
  Crossroads and the Snarl with its tie-up), which follow R9.
- **Heroes are always both present in the story.** No line says or implies that a hero is absent, and no line
  mentions how long anyone has been away.
- **Nothing is private.** This pack uses no private documents: it has no Deep Coals prompts and no `unsaid` beat.
- **Nothing on a realtime channel matters.** A pull played live shows a shared heave pulse; the state is in the
  shared page.

---

## 3. Public API

### 3.1 The export

```ts
// src/kits/rpg-pack-shallows/index.ts
import type { ChapterPack } from '@/kits/rpg-engine';
import { ch0 } from './ch0';
import { ch1 } from './ch1';
import { ch2 } from './ch2';
import { ch3 } from './ch3';

export default [ch0, ch1, ch2, ch3] satisfies ChapterPack[];      // the only runtime export
```

- **Default export:** `ChapterPack[]`, ordered by chapter index, each built with one `definePack` call. The array
  holds **only finished chapters**. A chapter that does not yet pass the whole suite is left out of the array (its
  folder may exist), so `useContent(['ch2'])` reports `missing` and the hub shows it as "not charted yet".
- **No named runtime exports.** No React, no SDK, no `@/core/*` import. The only imports are types from
  `rpg-engine`, and `definePack`, `definePrompts`, `fx`, `move` and `CORE_IDS` from `rpg-content`.
- **Every chapter stands alone.** A chapter refers only to core ids and to ids defined in the same chapter.
  Nothing is defined twice and nothing is shared between chapters, because `buildIndex` throws on a duplicate id.
  What all four chapters use (Loose Ends, ordinary foe moves, family loot tables, item traits) already lives in core.

### 3.2 Usage (by features, through `rpg-content`; nothing imports this kit directly)

```ts
import { useContent } from '@/kits/rpg-content';

const { index, status } = useContent(['ch0']);            // lazy chunk, cached by the service worker
if (status === 'ready') {
  const scene = index.scene('ch0-sworn-in');
  const enc   = index.encounter('ch0-enc-loose-threads');
  const knot  = index.snarl('ch0-harbor-knot');
}
```

The registry in `rpg-content` discovers the pack with `import.meta.glob('../rpg-pack-*/index.ts')`.

### 3.3 The tests

`content.test.ts` is the test from `rpg-content` 3 (`validateAll`, `balanceGate` with 500 seeds, `mapGate` with
1,000), run with this pack's own `ids.lock.json` and `lint-allow.json` beside core's through `mergeLocks`.
`pack.test.ts` holds this pack's own invariants (sections 10 and 11.3). Both may import `node:zlib` to measure size.
`@/kits/rpg-content/testing` is never imported outside `*.test.ts`.

### 3.4 Authored form and compiled form

`rpg-engine` owns every type, and its shapes win. Authors write a terser form through `_kit.ts`, a file of pure
constructors (`scene`, `line`, `choice`, `opt`, `crossroads`, `check`, `spotlight`, `give`, `enc`, `snarl`, `pull`,
`exchange`, `item`, `quest`) that returns engine shapes. A field that changes in the engine is fixed in one file.

| Authored here | Compiled to |
|---|---|
| `scene(id, title, meta, { start: [...], name: [...] })` | `SceneDef.sections: { id, beats }[]`, `start` first; `kind` and `together` from `meta` |
| `opt(id, label, to, { set: [['way', 1]] })` | `Option` with `set: { flag, n }[]` |
| the last beat of a section | a section that does not end in `goto`, `choice`, `crossroads` or `check` ends the scene |
| every `choice`, `crossroads`, `check`, `pull`, `toast`, `name`, `pick` | gets an explicit `id`, unique in its scene and never changed: `rpg-story` keys its marks and seals by it |
| `exchange(...)` with `by` variants | `exchanges` as `pickBanter` reads them: one with neither side set, plus one per variant with that side's Temperament set and that one line swapped |
| `snarl(...)` phases | engine `KnotPattern { count, rounds, every, effectId, firstAt }` |

Speakers are an NPC id, `narrator`, `hero-a`, `hero-b`, `both` or `kettle`. Hero names appear only as `{a}` and
`{b}`, the stable member order, the same on both phones. Heroes are never referred to by pronoun.

**Extra fields.** Some of what this pack carries has no field in the engine types. It is attached to the same
objects, typed locally in `_kit.ts` as `ChapterDef & ChapterExtras` and so on. The features already read these
through one tolerant adapter each, and each has its own default when a field is absent.

```ts
interface ChapterExtras {
  prologue?: Id;                              // chapter 0: the swear-in scene                       (rpg-hub)
  beats: { arrive: Id; settle: Id[]; turn: Id; plan?: Id; tieup: Id };                            // (rpg-expedition)
  questIds: Id[]; tendingIds: Id[];                                                               // (rpg-quests)
  festival: { oona: string; toast: string; star: string; pickListId: Id };                        // (rpg-story, rpg-lodge)
  lessons: Record<Id /* encounter id */, Id[]>;                                                   // (rpg-battle)
  regroup: { lines: string[]; hints: Record<Id /* encounter id */, string> };                     // (rpg-battle, rpg-expedition)
  together: { crossroads: string; snarl: string; tieup: string };  // line on the TogetherCard       (rpg-story, rpg-battle)
  feed: { snarl: string; tied: string };                                                          // (rpg-battle, rpg-story)
  recap: [string, string, string];            // in Dabble's voice                                  (rpg-hub)
  unlocks: Id[];                              // what the tie-up opens, e.g. 'waymarks'
}
interface RegionExtras { conditionId: Id }
interface FixedExtras  { tags?: string[] }    // on RegionRules.fixed and finale: 'together', 'then:<kind>:<defId>' (rpg-expedition)
interface SceneExtras  { est: number /* seconds */; alt: string; yarn: string }
interface OptionExtras { way?: 'a' | 'b' }    // two options with one way count as alike             (rpg-story)
interface CampExtras   { vignettes: { id: Id; text: string; if?: FlagCond[]; withGuest?: Id }[] }  // (rpg-campfire)
interface PullExtras   { title: string; intro: string; endCards: [EndCard, EndCard]; steps: PullStep[]; done: string; fray: string }
interface EndCard      { beside: Id; blurb: string }
interface PullStep     { heave: string; puzzles?: PullPuzzle[] /* at most one per asked end */ }    // (rpg-story)
interface PullPuzzle   { clueTo: 0 | 1; clue: string; askedOf: 0 | 1; prompt: string;
  options: { id: Id; label: string }[]; right: Id; wrong: Record<Id, string> }
interface KnotExtras   { slots?: ('a' | 'b' | 'either')[]; sameRound?: boolean }                    // (rpg-engine, request E2)
interface TraderDef { id: Id; npcId: Id; shell: string; greetings: string[];                       // (rpg-expedition)
  stock: { baseId?: Id; materialId?: Id; n?: number; price: 'small' | 'medium' | 'large'; limit: number }[] }
interface CacheDef { id: Id; lootTableId: Id; finds: string[] }
interface TendingDef { id: Id; chapterId: Id; sceneId: Id; weight: number; requires?: FlagCond[] }
interface PickListDef { id: Id; title: string; options: { id: Id; label: string; blurb: string }[] }
interface LessonDef { id: Id; title: string; body: string; by: Id /* npc id or 'fray' */;
  trigger: 'battle-start' | 'round-2' | 'wind-up' | 'frazzle' | 'solo' | 'tether-3' | 'knots-show' | 'plan-open' }
```

`TraderDef`, `CacheDef`, `TendingDef`, `PickListDef` and `LessonDef` lists travel on the pack object as `traders`,
`caches`, `tending`, `pickLists` and `lessons` (request C1). The engine's required fields are always filled too:
`CampDef.intro` is the first vignette, `PullDef.ends` holds the two end labels and `PullDef.beats` is the number of
steps. So a feature that ignores every extra still plays a complete chapter.

### 3.5 Requests to sibling modules

File each at build time as `docs/requests/rpg-pack-shallows--<topic>.md`. Each has a fallback, so nothing blocks.

| # | To | Request | Fallback if refused |
|---|---|---|---|
| E1 | `rpg-engine`, `rpg-battle` | The region's `conditionId` is applied at `startBattle`, and `ConditionDef` may hold `signalsPerPlan` and `reverseOrderEvery` (battle already looks for both). | `ch0` and `ch1` use existing fields (`foePct`, `perks.markTurns`). `ch2` becomes `perks: { startFocus: 1 }` and `ch3` becomes `perks: { startCoverPct: 10 }`, with the reduced text in 4.9. A condition never promises a rule the engine does not apply. |
| E2 | `rpg-engine` | `KnotPattern.slots`: who may untie each Knot. | The engine deals ownership itself. Counts and timing in 4.7 stay. |
| E3 | `rpg-engine` | `KnotPattern.sameRound` (used once, The Rumor phase 3): Knots untied in different rounds re-tie. | Drop it; phase 3 keeps two plain Knots. |
| E4 | `rpg-engine` | `SnarlDef.scale?: { tanglePct; hitPct }` (used once, The Harbor Knot: 60 and 85). | Encounter level 1 and an explicit band of 85 to 100 percent in 7 to 12 rounds. |
| X1 | `rpg-engine` map generator | `tags` on a `fixed` entry and on `finale` reach `MapNode.tags`, so `then:` and `together` work (`rpg-expedition` E2 asks the same). | 4.2, last paragraph. |
| C1 | `rpg-content` | The five extra lists survive `definePack` and are readable from the index. | Each chapter puts them on `chapter` under the same names, where every adapter also looks. |
| C2 | `rpg-content` | The placeholder rule accepts `{hero}` in `spotlight` text and `{star}` in feed lines; `rpg-story` fills both. | Spotlights start "One of you notices"; the feed line drops the sentence with the star. |
| C3 | `rpg-content` | `twinActive` also reads `ItemBaseDef.twin`, so a pack can bring a Twin pair. | Both halves are ordinary items that carry the pair's trait. |
| S1 | `rpg-story` | Shows `PullExtras.endCards` under the two end labels. | Labels only. |
| L1 | `rpg-lodge` | Finds the pick list through `chapter.festival.pickListId` (`ch0-bunk`; its spec writes `c0` for `ch0`). Option ids are as in 6.3 to 6.6. | Its own copy of the twelve candidates. |
| M1 | `rpg-pack-midwaters` | Renames its Fennel Bowline. That name belongs to the ferry painter here, who may already live in the couple's spare bunk by chapter 4. | Ids never clash (prefixes); the couple meets two people with one name. |
| A1 | `rpg-art`, `rpg-art-world` | The art ids in 6.12. | The fallback in 6.12. |

---

## 4. Rules and mechanics

The pack applies rules; it does not make them. This section is the authoring rulebook: structure, numbers and
limits the content has to meet. Everything numeric about heroes, hits, XP and loot rolls comes from the
overview's section 2.4 and is tuned only in `rpg-engine`. **The pack tunes exactly four things:** which foes
stand in an encounter, the powers of its Snarl moves (4.6), Knot patterns, and check difficulties.

### 4.1 Chapter shape: four beats

| Beat | Chapters 1 to 3 | Chapter 0 |
|---|---|---|
| **Arrive** (see the trouble) | scene at row 0 of expedition 1 | the swear-in, played once from the hub, then `ch0-quay` at row 0 |
| **Settle in** (help locals, meet the family, Crossroads 1) | scene pinned at row 0 of expedition 2, `together` | one of two scenes at row 2 (a route vote picks which) |
| **The Turn** (it is not what it looked like) | scene chained after the finale of expedition 3 | scene chained after the Kettle stop at row 3, holds chapter 0's one Crossroads |
| **Tie up** | part 1, "the plan": scene pinned at row 0 of expedition 4, Crossroads 2, `together`. Part 2: the tie-up scene chained after the Snarl | the tie-up scene chained after the Snarl |

Chapter 0 is deliberately small: one expedition, one Crossroads, three battles, about 25 minutes for two
people reading everything.

### 4.2 Expedition plans

Pinned nodes are `RegionRules.fixed` entries (and `trailhead`, `finale`) in `chapter.expeditions[i].rules`.

**Chapter 0** (`kind: 'short'`, rows 0 to 4). The swear-in, `ch0-sworn-in`, is not on the map: the hub offers it as a
free scene as soon as one Tender exists.

| Row | How it is set | Definition | Notes |
|---|---|---|---|
| 0 | `trailhead` | scene `ch0-quay` | 20 seconds: where the ferry was, there is rope |
| 1 | `fixed`, tag `then:untangle:ch0-enc-sock-drawer` | untangle `ch0-enc-loose-threads` | lessons `basic`, `sealed-plans`, `marks`; then the socks that were hiding under the threads |
| 2 | free row, `weights.scene` 1 and all others 0 | scene `ch0-chandlery` or `ch0-ferry-queue` | Settle in, two variants. The first route vote chooses between them |
| 3 | `fixed`, tags `then:scene:ch0-turn` | camp `ch0-camp` | the Kettle arrives; then The Turn and the Crossroads (`together`) |
| 4 | `finale`, tags `together`, `then:tieup:ch0-tieup` | snarl `ch0-enc-harbor-knot` | lessons `guard`, `rally` |

**Chapters 1 to 3** (`kind: 'story'`, rows 0 to 8). `N` is the chapter number.

| Expedition | Row 0 | Row 1 | Row 4 | Row 8 finale | Chained after the finale |
|---|---|---|---|---|---|
| 1 | scene `chN-arrive` | pinned untangling U1, with the chapter's first lesson | camp `chN-camp` | knotty K1 | — |
| 2 | scene `chN-settle` (`together`) | chapter 1 only: pinned `ch1-enc-splice-school` | camp | knotty K2 | — |
| 3 | one pinned node scene (named per chapter in section 6) | free | camp | knotty K3 | scene `chN-turn` |
| 4 | scene `chN-plan` (`together`) | free | camp | Snarl (`together`) | tie-up `chN-tieup` |

- Free rows are 1 to 3 and 5 to 7. Rows 0, 4 and 8 hold one node, so every path passes them.
- **Untangling pools** climb through the chapter. With the eight untanglings numbered U1 to U8 by level:
  expedition 1 draws from U1 to U3, expedition 2 from U2 to U5, expedition 3 from U4 to U7, expedition 4 from
  U5 to U8. A pinned definition leaves the pool of that expedition.
- **Scene pool:** the seven unpinned node scenes: 1 to 4 in the pool of expeditions 1 and 2, 4 to 7 in the pool of
  3 and 4 (table order in section 6). `rpg-expedition` prefers unplayed scenes where it can.
- Knotty untanglings appear only as finales in v1, so `weights.knotty` is 0 and `pools.knotty` lists K1 to K3 for
  "knottier" replays later.
- A chained node costs no Step and is offered straight after the node before it. If the couple leaves in between,
  it is the first thing on the map next time.

**If tags do not reach the map (X1):** Snarl to tie-up still works, because `rpg-expedition` reads `beats.tieup`. In
chapters 1 to 3 the Turn becomes the `trailhead` of expedition 4 and the plan scene a `fixed` row 1 behind it. In
chapter 0 the Turn takes row 3 and opens with the Kettle's two arrival lines, and the sock drawer is met through the
errand `ch0-q-sole-mates`, whose first step is that untangling anyway. Each is a change to one `rules` object.

### 4.3 Region map rules

| Region | Weights on free rows (untangle / scene / knotty / cache / trader) | Flavor |
|---|---|---|
| `pebble-harbor` | none: all pinned | a harbor you can see end to end |
| `greenhush` | 56 / 20 / 0 / 16 / 8 | things get lost in the kelp, so more caches |
| `the-mutterings` | 50 / 28 / 0 / 10 / 12 | two causeways through the fog and plenty of talk |
| `tin-whistle-cliffs` | 54 / 20 / 0 / 10 / 16 | wide ledges, a counter on most of them |

- `pools.cache` is `[chN-loot-cache]`, `pools.trader` is `[chN-trader]`, `pools.camp` is `[chN-camp]`.
- Path rules (untanglings per path, no two scenes in a row, traders per path) belong to the engine's generator and
  `validateMap`. This pack only sets weights and pools. If `mapGate` reports a fallback, change the weights.
- Each nine-row region supplies **two hand-made `fallbackMaps`**, for safety only. Example (Greenhush, fallback 1;
  `U` untangle, `S` scene, `C` cache, `T` trader, `K` camp, `F` finale, `.` empty, lanes left to right):

```
row 8   .  F  .
row 7   U  .  S
row 6   C  U  .
row 5   .  U  U
row 4   .  K  .
row 3   U  .  U
row 2   S  U  .
row 1   .  U  C
row 0   .  S  .      (the pinned beat scene)
```

### 4.4 Levels, budgets and bands

Expected party level, from the shared XP curve and about 400 to 500 XP per full chapter:

| Chapter | Party level going in | Encounter level by expedition | Snarl level |
|---|---|---|---|
| 0 | 1 | 1 | 2 |
| 1 | 4 | 4, 5, 6, 7 | 8 |
| 2 | 9 | 9, 10, 10, 11 | 11 |
| 3 | 12 | 12, 13, 13, 14 | 14 |

`EncounterDef.level` is the authored level. The pack test runs the gate at `level - 1`, `level` and `level + 1`
(never below 1); only the authored level has to be inside the band, the other two within 10 points of it.

**Tangle weight** of an encounter is the sum of its foes' archetype multipliers (plain 1.0, bruiser 1.6,
slippery 0.6, knotty 2.5). It is the one number an author budgets:

| Node kind | Foes | Tangle weight | `band.settledPct` | `band.rounds` |
|---|---|---|---|---|
| chapter 0 untangling | 2 | 2.0 | 96 to 100 (explicit) | 2 to 5 (explicit) |
| untangling | 2 to 4 | 2.2 to 3.2 | core default, 90 to 100 | 3 to 5 |
| knotty | one tier 4 plus 1 or 2 others | 3.5 to 5.1 | core default, 80 to 98 | 6 to 8 |
| Snarl | the Snarl plus one tier 1 | — | core default, 65 to 92 | 9 to 12 |
| The Harbor Knot | the Snarl alone | scaled (request E4) | 90 to 100 (explicit) | 6 to 9 (explicit) |

At most one Clinger per encounter, so the free hero always has someone to coax off.

Safety invariants (tested, section 10), at the authored level, on one unguarded baseline hero: the strongest moves
of all foes landing in one round take at most 60 percent of Poise, and a Snarl's wind-up payload at most 45 percent.
Nothing in this pack can take a hero from full Poise to Frazzled in one round.

### 4.5 The Shallows roster: core Loose Ends

This pack defines **no Loose Ends**. All of them, with their moves, rule cards, looks, settle lines and loot, are
core's (`rpg-content` 4.6). The chapters bring in the five earlier families in this order:

| Family | Members used here (core id) | First seen |
|---|---|---|
| Ravels | Stray Thread `le-stray-thread`, Kink `le-kink`, Plot Twist `le-plot-twist`, Granny Knot `le-granny-knot` | ch. 0, 1, 1, 1 |
| Left-Behinds | Odd Sock `le-odd-sock`, Lone Mitten `le-lone-mitten`, Key to Nothing `le-key-to-nothing`, Umbrella in June `le-umbrella-in-june` | ch. 0, 1, 3, 3 |
| Clingers | Limpet `le-limpet`, Old Habit `le-old-habit`, Hanger-On `le-hanger-on`, Grudge `le-grudge` | ch. 1, 1, 2, 1 |
| Murmurs | Hearsay `le-hearsay`, Half-Truth `le-half-truth`, Tall Tale `le-tall-tale`, Fish Story `le-fish-story` | ch. 2 |
| Squalls | Sulk `le-sulk`, Huff `le-huff`, Cold Snap `le-cold-snap`, Tantrum `le-tantrum` | ch. 3 |

- Chapter 1's three finales use a tier-4 member (Granny Knot twice, Grudge once) below core's suggested level 9. Those
  three `encounter.tier-level` reviews get an entry in `lint-allow.json`: "a finale, alone at its tier, inside its band".
- The mascot **Fray** is a cast member, never a Loose End to untangle. Copy never uses "fray" for a hostile thing.

### 4.6 Foe moves

Ordinary foes use core's `mv-` moves. The pack defines only what its Snarls do, eight moves built with `move()` and
`fx`. Powers are starting values for the balance gate.

| id | Name shown in intents | Speed | Target | Effects | Card line (60) |
|---|---|---|---|---|---|
| `ch0-mv-heave` | Heave | slow | both heroes | `hit 150` (payload) | "Pulls everything tight at once." |
| `ch1-mv-thicken` | Thicken | swift | self | `cover 90`, 2 turns | "Grows a second wall in front of the first." |
| `ch1-mv-close-over` | Close Over | slow | both heroes | `hit 200` (payload) | "Puts the light out. Means well." |
| `ch2-mv-grow` | Grow in the Telling | swift | self | `cover 100`, 2 turns | "Gets bigger every time it comes round." |
| `ch2-mv-go-round` | Go Round | slow | both heroes | `hit 200` (payload) | "Visits both of you with different versions." |
| `ch3-mv-flurry` | Flurry | swift | one hero | `hit 55`, twice | "Two envelopes. Neither is for you." |
| `ch3-mv-gust` | Gust | steady | both heroes | `hit 80` | "Blows the way you came." |
| `ch3-mv-second` | Second Delivery | slow | both heroes | `hit 200` (payload) | "Everything comes back at once." |

Snarls also borrow `mv-fuss` (one hero, 100), `mv-flap` (both, 60) and `mv-pelt` (both, 70) from core. A move that
costs Focus uses the `cost` field; Thicken and Grow in the Telling cost 2, Flurry costs 1, the rest 0.

### 4.7 Snarls

Every Snarl has phases by remaining Tangle, a wind-up with Knots, a visible center object and a two-ended pull. The
Knot columns are the engine's `KnotPattern`: `firstAt` is the round of the first wind-up in the phase, `every` the
rounds between wind-ups, `rounds` how long it takes to land, `count` how many Knots show. Every Knot in this pack
takes **any mark**, so all 21 Calling pairs can untie every one. What makes a Knot a job for two is `slots`, who may
untie it. Untying them all before it lands Staggers the Snarl for a round and gives +1 Tether (engine rules).

| Snarl | Phase, `belowPct` | AI, first match wins | `firstAt` / `every` / `rounds` | Knots (`slots`) | Phase line |
|---|---|---|---|---|---|
| **The Harbor Knot** `ch0-harbor-knot`, level 2 | 100 | Fuss at `threatening` | 2 / 4 / 3 | 2: either, either | "The ball of rope shifts. Somewhere inside, a ferry bell goes clonk." |
| | 50 | same | — / 4 / 3 | 2: a, b | "A funnel pokes out and toots. Two loops hang loose, one on each side." |
| **The Overgrowth** `ch1-overgrowth`, level 8, with a Limpet | 100 | Thicken at 2 Focus, else Fuss at `mostTangled` | 2 / 4 / 3 | 2: a, b | "The kelp leans in. It is not unfriendly. It is just a great deal." |
| | 66 | Thicken at 2 Focus, else Pelt | — / 3 / 2 | 2: a, b | "A window opens in the green. It is the size of a plate." |
| | 33 | Pelt | — / 4 / 3 | 3: a, b, either | "Tall ones first, the notebook said. The tall ones have heard." |
| **The Rumor** `ch2-rumor`, level 11, with a Hearsay | 100 | Fuss at `threatening` | 2 / 3 / 2 | 2: a, b | "It is the size of a house and the shape of something somebody said." |
| | 60 | Grow in the Telling at 2 Focus, else Flap | — / 4 / 3 | 3: a, b, either | "It has changed shape. It is now what somebody else said." |
| | 30 | Flap | — / 3 / 2 | 2: a, b, `sameRound` | "Everybody knows. Nobody is sure what." |
| **Return to Sender** `ch3-return-to-sender`, level 14, with a Sulk | 100 | Flurry at 1 Focus on `leastTangled`, else Gust | 2 / 3 / 2 | 2: a, b | "Envelopes, going round. Every one of them has been here before." |
| | 66 | Gust | — / 4 / 3 | 4: a, a, b, b | "The wind checks each address. It disagrees with all of them." |
| | 33 | Flurry at 1 Focus, else Gust | — / 3 / 2 | 3: a, b, either | "One envelope at the bottom has not moved at all." |

What each partner sees and does:

- Both phones show every Knot with its owner's portrait and the round it lands. Each hero has a loop only they can
  slip, so a Snarl never comes down to one busy partner.
- **Fray** unties the absent hero's Knots when the Standing Orders include a `knotsShowing` rule, which core's
  default orders do. The regroup hint for every Snarl (6.11) mentions it.
- **The Rumor, phase 3** asks both heroes to untie in the same round. It is the chapter's Signal lesson made
  necessary: the `untying` Signal exists for exactly this. In Relay it is planned the same way, because both see the
  landing round before sealing. If Fray holds an end, Fray unties in the round the present hero does.
- **Return to Sender** meets the region's condition (4.9): on a turned round the Slow payload lands **before** Swift
  moves, so a wind-up due on a flagged round has to be untied one round early. The flag shows two rounds ahead, so
  this is a plan, never a surprise.
- Center objects and figures are in 6.12; phase, stagger and settle lines are in 6.7.

### 4.8 Two-ended pulls

A pull is the last act of a chapter. It has two ends and three steps, no timer and no way to lose.

1. **Ends.** The first tap takes an end and the partner gets the other; they can swap until either has done a heave.
   This is not a vote: no Sway, no In Sync. Ends are never tied to a seat, so clues work whoever holds them.
2. **Steps.** A step is done when both ends have tapped **Pull** and every puzzle asked in that step has been
   answered right. The step's `heave` line then shows on both phones.
3. **Puzzles.** A puzzle shows its `clue` only on the `clueTo` end and its `prompt` and options only on the
   `askedOf` end, so the two have to talk. For partners apart, the clue holder has a **Call it across** button
   that posts the clue as a card on the other phone. A wrong answer shows its `wrong` line and nothing else:
   no cost, no counter, the options stay.
4. **Apart in time.** A partner alone does their three heaves and answers the puzzles asked of their end; the
   clues they hold are attached for the partner automatically. Their end is then *held*. The line lights when
   the second end is done, on any later day.
5. **Fray.** If, after the R9 wait, the present partner continues, Fray takes the free end and the
   absent partner receives the Sway. Puzzles asked of Fray's end answer themselves with the pull's `fray` line; clues
   Fray would hold are shown beside the question. The partner may still add their own pull later.
6. **Pearls.** The feature calls `rpgMoments.jointAct` when the second real end lands. The pack has no part in it.

Authoring limits: at most 3 options per puzzle; options differ in meaning, not only in sound or color; the
right answer was stated in that chapter's Turn or plan scene and is restated in the clue.

### 4.9 Regional conditions

One per region, active in every battle run opened in that region (story nodes, side errands), for Fray exactly as for a
present hero.

| Region | Condition | What the card says | Encoded as | Why here |
|---|---|---|---|---|
| Pebble Harbor | `ch0-home-waters` Home Waters | "The harbor likes you already. Loose Ends rattle you a fifth less here." | `foePct: { power: 80 }` | a forgiving first chapter that teaches no wrong number |
| Greenhush | `ch1-thick-growth` Thick Growth | "The kelp holds on to everything. Marks last one round longer." | `perks.markTurns`: +1 for all six marks | the chapter teaches cash-ins; a mark set this round can be cashed two rounds on, which suits Relay |
| The Mutterings | `ch2-say-it-twice` Say It Twice | "Nobody hears anything the first time. You may pin two Signals to a plan." | extra `signalsPerPlan: 2` | the chapter teaches Signals |
| Tin Whistle Cliffs | `ch3-turned-wind` Turned Wind | "Every fourth round runs Slow first, Swift last. A flag warns you two rounds ahead." | extra `reverseOrderEvery: 4` | the chapter teaches speed order; an ordinary untangling meets it once at most, a long one several times |

If request E1 is refused: Say It Twice becomes `perks: { startFocus: 1 }`, "Said twice, it sticks. Both of you start
with one more Focus."; Turned Wind becomes `perks: { startCoverPct: 10 }`, "The wind leans on everyone, so everyone
leans back. Both of you start with a little cover." Then the two lessons, the Rumor hint and the Return to Sender hint
in 6.11 lose the sentence that names the rule.

### 4.10 Scenes, checks and Crossroads

**Length.** A node scene plays in 60 to 120 seconds: 110 to 220 words on any one path, at most 14 beats on a
path, 1 to 3 interactions (choice, check, spotlight), at most one check. A beat scene plays in 90 to 150
seconds. A line is at most 220 characters; aim for under 140.

**Graph.** (A *passage* in this spec is one section of a scene.) Every passage is reachable from `start`; every path
ends; a passage never loops back.

**Checks.** Every check names three passages (setback, mixed, clean); `flourish` is optional except on sealed
checks, where it is required. Each outcome passage is 2 to 4 lines. Rules:

1. All outcomes deliver the fact the story needs. A setback changes how, who or at what cost, never whether.
2. A setback is the world misbehaving. The hero is never the joke.
3. A mixed result carries one written cost from the library below. Where the Flags column in section 6 shows a dash, the
   cost is one spoken line and sets no flag.
4. A clean result gives a small bundle or sets a flag a later line rewards.
5. A flourish adds lore: one extra line and a codex entry or a rare material.
6. An outcome sets at most one flag.
7. Difficulty: 0 throughout chapter 0; 1 by default after; 2 at most twice per chapter; 3 only on sealed
   checks (one sealed check per chapter in chapters 2 and 3, attempted once).
8. Across a chapter (errands included) each Trait is asked for by at least two checks (one in chapter 0).

**Mixed-cost library** (no cost ever removes items, materials, XP or Steps):

| Cost | Meaning | Encoded as |
|---|---|---|
| `favor` | you owe a local a small favor | a flag that makes one side errand available |
| `tab` | it goes on the Ropewalk's tab | flag; Marigold mentions it once |
| `scuff` | something of yours is a bit worse for wear | flag; one later line |
| `rival` | someone gets there first | flag; one later line from Sorrel or a local |
| `long-way` | the next scene opens with a detour | flag; one opening line |
| `damp` | you arrive at the Kettle in a state | flag; a banter variant at the next Kettle stop |

**Crossroads.** Always two **ways**, `a` and `b`, and never more than **four options** (the content suite's limit):

- **Two plain options**, one per way, that everybody sees.
- **Two Trait options**, one per way, each with `needs: { trait, atLeast: 2 }`, seen only on the phone of a hero who
  has that Trait at 2 or more. The two Crossroads of a full chapter use all four Traits between them. A Trait option
  plays its own preface of one or two lines, sets `styled` to 1 and goes to its way's passage.
- **The other two Traits** get a `spotlight` inside the way passages, so whichever Trait a hero is built on, that
  hero has something of their own at every Crossroads.
- **Calling lines.** Crossroads 2 passes through a section named `hands` whichever way is taken. It holds six lines,
  one per Calling, each with `if: [{ flag: 'sys-calling-<id>', op: 'set' }]`. A couple sees the one or two that are
  theirs. (Six more options would break the limit and bury the choice.)
- Both options of a way carry the same `way`, so two partners who picked the same way for different reasons are In
  Sync. If `way` is not read, only the same option counts.
- Option ids are frozen: in chapter 0 as listed in 6.3; in chapters 1 to 3 `a`, `b` and the Trait id (`brawn`, `finesse`,
  `wits`, `heart`).
- Labels are at most 18 characters. The line of narration just before the Crossroads states both ways in full, so a
  label only has to remind.
- The way's passage has 3 to 6 lines and sets the flag named in section 6: 1 for `a`, 2 for `b`.
- Both ways are good ways. Neither is the wrong answer and neither is punished. A way changes at most three
  later lines, the framing of the pull, one festival line and one Tending line.
- Splits are settled by `rpg-story` (Sway, talk it over, or the current decides). When a Together wait ends and one
  partner goes on with Fray, that pick stands and the absent partner receives the Sway.

**Choices.** 2 or 3 options, flavor and small flags, `lead: 'alternate'` unless the scene says otherwise, at
most two `choice` beats per scene.

**Spotlights.** One line, credited to a hero. `atLeast: 2` in chapters 0 and 1, `3` from chapter 2 (2 inside a
Crossroads). Each chapter has at least one spotlight per Trait.

**Flags.** Chapter-local, kebab-case, numeric. Every flag written is read somewhere, and every flag read can be
written. A flag only ever selects line variants or makes a side errand available. It never gates the main path.

**Voices.** Heroes speak only in banter sets and option labels. Everything else is the cast and the narrator. Every node
scene has one `banter` beat drawing on `chN-banter`, and so do `chN-arrive` and `chN-settle`, so both heroes are heard.

### 4.11 Teaching order

Twelve lesson cards, each shown once to each partner on its trigger. Each is paired with an encounter built so the
lesson is the natural thing to do.

| Lesson | Chapter | Attached to | Trigger | The situation that teaches it |
|---|---|---|---|---|
| `basic` | 0 | `ch0-enc-loose-threads` | `battle-start` | two Stray Threads that only Fuss |
| `sealed-plans` | 0 | `ch0-enc-loose-threads` | `plan-open` | the first plan either partner seals |
| `marks` | 0 | `ch0-enc-loose-threads` | `round-2` | by now one of them has left a mark; the sock drawer right after rewards reaching for the same sock |
| `guard` | 0 | `ch0-enc-harbor-knot` | `wind-up` | the first Heave takes three rounds to land: slip both loops, or Guard |
| `rally` | 0 | `ch0-enc-harbor-knot` | `frazzle` | shown whenever it first happens |
| `fray-holds` | 0 | every encounter of chapter 0 | `solo` | the first run a partner plays alone |
| `cash-in` | 1 | `ch1-enc-stray-shoots` | `battle-start` | Thick Growth keeps marks around long enough to pay off |
| `tether` | 1 | `ch1-enc-stray-shoots` | `round-2` | the first pip arrives with the first cash-in |
| `splice` | 1 | `ch1-enc-splice-school` and every later one | `tether-3` | three plain Stray Threads: room to try it |
| `knots` | 1 | `ch1-enc-overgrowth` | `knots-show` | one loop for each hero |
| `signals` | 2 | `ch2-enc-heard-it-here` | `plan-open` | Say It Twice allows two |
| `speed-order` | 3 | `ch3-enc-light-airs` | `battle-start` | a Huff and two Sulks keep changing who goes first |

### 4.12 The tie-up scene and the Mooring Festival

Every `chN-tieup` scene runs these beats in this order (chapter 0 included):

1. **The center.** 4 to 8 lines: the two locals at the center, with the thing between them. Plain dialogue.
   Nobody says what it means.
2. `pull`: the chapter's two-ended pull (4.8).
3. **The line lights.** 2 lines of narration. `rpg-story` finishes the run here, which ties the line. Everything after
   this can be left and come back to.
4. **Festival.** 4 to 6 lines; one line varies by the `way` flag; one by a flag from a node scene.
5. `toast`: each partner writes one line for the other partner's hero. Oona Tack reads both, loudly.
6. `name` (`what: 'star'`): the two name a star together. Dabble writes it down.
7. `pick`: who gets the spare bunk at the Ropewalk. Three candidates per chapter. `rpg-story` v1 passes over this beat
   and `rpg-lodge` offers the same list, so nothing after it may depend on the answer.
8. `give`: the chapter's Twin pair, one half to each hero, plus the chapter's unlocks.
9. **Dabble closes the Yarn** for the chapter: 2 lines, slightly wrong.

### 4.13 Side errands and Tending

- **Side errands:** 2 in chapter 0, 5 in each of chapters 1 to 3. Each is 2 to 6 minutes: one to three steps
  (`QuestDef.steps` with goals `run`, `collect` or `both`; "settle N" is a `settle` goal that `rpg-quests` reads, with a
  `run` of a named untangling as its plain form), at most one scene of 100 to 160 words, at most one untangling drawn from the chapter's pool. XP 15 for a
  one-step errand, 20 for two steps, 30 for three or for any errand with a `both` step. At least two errands
  per chapter have a `both` step (each partner does one half, in any order, on any day). At least one per
  chapter becomes available only through a `favor` flag.
- **Tending:** 3 scenes per chapter, 45 to 75 seconds each (80 to 130 words), available once the chapter is
  tied. Each has one `choice` or `spotlight`, no check, no battle, and one line that depends on the chapter's
  `way` flag. A Tending scene is a visit. Nothing in it is urgent and no line implies the island was neglected.

### 4.14 Items, loot, trader, cache

- **Regional items:** 6 in chapter 0, 8 in each of chapters 1 to 3, each count including one Twin pair (two
  base definitions). One stat line (`poise`, `power` or `ward`), a pool of 2 core traits, `minIlvl` equal to the
  chapter's first encounter level (1, 4, 9, 12), tag `chN`. Each full chapter has at least one of each of Tool,
  Garb, Charm and Memento, and one item given by story rather than by loot.
- **Twin pair:** two base definitions that name each other in `twin` with one core trait. Given at the tie-up, hero
  `a` the first half and hero `b` the second, linked by `twinOf`, also to a hero held by Fray. Grant key
  `twin.<chapterId>`, so it can never be given twice. Never in a loot table. Each half is an ordinary item alone.
- **Loot tables.** Untanglings and knotty nodes use core's `loot-untangle` and `loot-knotty`; families add their own.
  The pack defines two per chapter:

| Table | Rolls | Entries (weight) |
|---|---|---|
| `chN-loot-snarl` | 2 | table `loot-snarl` 60, item with tag `chN` 40 |
| `chN-loot-cache` | 1 | regional material 60, item with tag `chN` 30, table `loot-mats-fine` 10 |

  Regional material: Pebble Harbor and Greenhush `spare-line` 70 / `weathered-plank` 30; The Mutterings
  `tumbled-glass` 60 / `spare-line` 40; Tin Whistle Cliffs `weathered-plank` 50 / `tumbled-glass` 50, 1 to 2 of
  each. No table and no `give` holds Shells or Pearls.
- **Trader:** Barnaby Crank, one definition per chapter, in a different shell each time. Stock is five rows: two
  regional items, two material bundles of 3, one `sturdy-patch`. Prices are tiers (`small`, `medium`, `large`); the
  Shell amounts are core's `tuning.trader`, spent by the expedition feature.
- **Cache:** one definition per chapter: a loot table and six one-line finds.

### 4.15 Text rules

The limits are `rpg-content`'s and its lint enforces them.

| Thing | Limit |
|---|---|
| Names (NPCs, moves, Snarls) | 22 characters, no apostrophes |
| Item names; scene, quest and chapter titles | 28 characters |
| Option label (choice, Crossroads) | 18 characters, no full stop |
| Pull answer | 44 characters; shown as a stacked card, linted as `line` |
| Move card line, one-line notice | 60 characters |
| Item text, scene `alt`, Snarl look and settle line | 90 characters |
| Kettle prompt | 140 characters |
| Dialogue, narration, banter, `yarn`, vignette, hint, lesson body | 220 characters, a hero name counted at its longest |
| Words per chapter | 5,000 to 6,500 (chapter 0: 2,500 to 3,500) |
| Gzipped size per chapter | 40 KB |

- US spelling. Species are real animals named plainly. No invented words, no pop-culture references.
- Every string passes `lintText`: the harm words, the pressure words, the retired terms and the partner terms are
  errors. Pack-local additions, checked by `pack.test.ts`: the festival pick is "the spare bunk", never a word for a
  visitor; no line names the chapter's theme or gives relationship advice; no line addresses the players as a couple.
- Role words and pronouns (`tone.role`, `tone.pronoun`) are allowed only for cast members or plain position, one
  `lint-allow.json` entry each with a reason. Aim for fewer than 20 in the pack.
- No pronouns for heroes or for the players, ever.

---

## 5. Data model

### 5.1 What this kit stores

Nothing. The kit owns no collection, writes no document, opens no channel and reads no clock. It is a bundle of
immutable definitions. The table shows where its content ends up when a feature plays it, for orientation only.

| When this content is played | The feature writes | How |
|---|---|---|
| a decision, check or pull end | `rpg-story.pages.{chapterId}/{runId}` | compare-and-set; reading position stays on the phone |
| an option with `set` is taken | `rpg-save.flags/{chapterId}` | merge, when the run finishes |
| a Crossroads is sealed | `rpg-save.seals` | courtesy seal: an ordinary document, hidden by the UI until both lock |
| a toast or a star name | `rpg-story.festivals/{chapterId}` | merge on own key; compare-and-set for the star |
| a round resolves | `rpg-save.runs/{runId}.battle` | compare-and-set; one phone resolves, the other reads |
| a pull is heaved live | the feature's channel | ephemeral pulse only; never state |
| a run finishes | XP, loot, the Yarn entry, codex | `rpg.finishRun`, idempotent |

No document created from this pack's content is private.

### 5.2 Ids (forever)

Every id starts with its chapter id (`rpg-content` rule `id.pack-prefix`), except the chapter and region ids.

| Kind | Pattern | Examples |
|---|---|---|
| Chapter, region | from the manifest | `ch0`, `pebble-harbor`, `greenhush`, `the-mutterings`, `tin-whistle-cliffs` |
| Scene | `chN-<name>`; node scenes `chN-s-<name>`; errand scenes `chN-q-<name>`; Tending `chN-t-<name>` | `ch1-arrive`, `ch2-s-soup-line`, `ch0-t-ladder` |
| Section and beat (local to a scene) | short kebab-case; `start` is the entry | `start`, `small-print`, `way-a`, `hands` |
| Encounter; foe move | `chN-enc-<name>`; `chN-mv-<name>` | `ch1-enc-stray-shoots`, `ch2-mv-grow` |
| Snarl | `chN-<name>` | `ch0-harbor-knot`, `ch1-overgrowth`, `ch2-rumor`, `ch3-return-to-sender` |
| NPC, item, condition, prompt | `chN-<name>` | `ch1-clover-thimble`, `ch1-blunt-shears`, `ch1-thick-growth`, `ch1-kp-let-go` |
| Quest, Tending | `chN-q-<name>`, `chN-t-<name>` | `ch3-q-second-wind` |
| Pull, pick list, camp, trader, cache, banter set, loot | `chN-pull`, `chN-bunk`, `chN-camp`, `chN-trader`, `chN-cache`, `chN-banter`, `chN-loot-snarl`, `chN-loot-cache` | |
| Lesson (extra) | bare name | `guard` |
| Line | `<owner-id>-<slot>` | `ch2-rumor-p2`, `ch2-rumor-settle` |

Pick-list option ids are bare names (`bramble-cleat`, `odd-sock`, `the-wrasse`), because `rpg-lodge` keys its chatter
by them; their order is frozen, since the choice is saved as a position in the list.

Every id is appended to this pack's own `ids.lock.json` with `RPG_LOCK_WRITE=1` and is never renamed or reused.

### 5.3 Flag registry

All flags are local to their chapter's flag document. `styled` (1 when a Trait option was taken) is written by every
Crossroads and read by one festival line in every tie-up; `way` exists in every chapter. System flags (`sys-…`) are only read.

| Chapter | Flag | Values | Written in | Read in |
|---|---|---|---|---|
| 0 | `signed` | 1 neat, 2 very large | `ch0-sworn-in` | `ch0-tieup` (one Marigold line) |
| 0 | `met` | 1 Bramble, 2 Fennel | the Settle-in scene played | `ch0-turn` (whose name the heroes know on the slip) |
| 0 | `damp` | 1 | Settle-in setback | `ch0-camp` vignette |
| 0 | `tab` | 1 | Settle-in mixed | Tending `ch0-t-biscuits` |
| 0 | `scuff` | 1 | `ch0-turn` check, mixed | `ch0-tieup` (where the gloves turn up) |
| 0 | `way` | 1 told them, 2 asked for help | `ch0-turn` Crossroads | `ch0-tieup`, Tending `ch0-t-ladder` |
| 0 | `sole-sock`, `sole-owner` | 1 | errand `ch0-q-sole-mates` | the same errand (offers the other half) |
| 1 | `long-way` | 1 | `ch1-arrive` setback | `ch1-settle` (one opening line: the gardeners remember the frond) |
| 1 | `first-cut` | 1 cut one openly, 2 asked why | `ch1-settle` Crossroads | `ch1-turn`, Tending `ch1-t-year-ten` |
| 1 | `labels` | 1 | `ch1-s-labels` | `ch1-turn` (the handwriting is known) |
| 1 | `burdock` | 1 covered, 2 found out | `ch1-s-night-shears` | `ch1-plan`, bunk blurb |
| 1 | `wrasse` | 1 approved, 2 not yet | `ch1-s-wrasse` | errand `ch1-q-second-opinion`, Tending |
| 1 | `favor-lamp` | 1 | `ch1-s-lamp-oil` | makes `ch1-q-lamp-round` available |
| 1 | `word-sent` | 1 | `ch1-plan` choice | `ch1-tieup` festival |
| 1 | `way` | 1 by the notebook, 2 Clover chooses | `ch1-plan` Crossroads | `ch1-tieup`, Tending |
| 2 | `plugs` | 1 took them, 2 declined | `ch2-settle` Crossroads | `ch2-turn`, `ch2-s-sorrel-tea` |
| 2 | `gull-told` | 1, 2, 3 | `ch2-s-gull-telephone` | `ch2-tieup` festival, Tending `ch2-t-gulls` |
| 2 | `tea` | 1 accepted, 2 declined | `ch2-s-sorrel-tea` | `ch2-tieup` (Sorrel's exit line) |
| 2 | `rival` | 1 | `ch2-s-earplug-stand` mixed | `ch2-plan` |
| 2 | `reeds` | 1 | `ch2-s-echo-reeds` (sealed check tried) | the same scene, Tending `ch2-t-clear-night` |
| 2 | `favor-soup` | 1 | `ch2-s-soup-line` mixed | makes `ch2-q-soup-of-record` available |
| 2 | `way` | 1 written, 2 spoken | `ch2-plan` Crossroads | `ch2-tieup`, Tending |
| 3 | `shift` | 1 sorting floor, 2 launch ledge | `ch3-settle` Crossroads | `ch3-turn` |
| 3 | `tuesday` | 1 | `ch3-s-yarrow-tuesday` | makes `ch3-q-second-wind` available, bunk blurb |
| 3 | `inkwell` | 1 | `ch3-s-hawser-inkwell` | `ch3-turn` (the handwriting is known) |
| 3 | `hats` | 1 | `ch3-s-stair-of-hats` (sealed check tried) | the same scene, `ch3-tieup` festival |
| 3 | `favor-shelf` | 1 | `ch3-s-shelf-of-maybe` | makes `ch3-q-insufficient-address` available |
| 3 | `way` | 1 Form 7-C, 2 walk it over | `ch3-plan` Crossroads | `ch3-tieup`, Tending |

What tie-ups open (`chapter.unlocks`; each is also derivable from `sys-tied-<chapterId>`): chapter 0 `yarn`; chapter 2 `gullible`; chapter 3
`waymarks`. Chapter 1 unlocks nothing by switch: the first Splice is a lesson, not a gate.

---

## 6. Content needed

Everything below is original and written for this app. Where a table lists every entry, the builder writes the
copy for each; where it gives examples, the builder writes the rest in the same voice and to the limits in 4.15.

### 6.1 Quantities

| | Ch. 0 | Ch. 1 | Ch. 2 | Ch. 3 |
|---|---|---|---|---|
| Beat scenes | 6 (swear-in, quay, 2 Settle-in variants, turn, tie-up) | 5 (arrive, settle, turn, plan, tie-up) | 5 | 5 |
| Node scenes | 0 | 8 | 8 | 8 |
| Crossroads (each: 2 plain and 2 Trait options) | 1 | 2 | 2 | 2 |
| Calling lines | 0 | 6 | 6 | 6 |
| Checks (story / errands) | 3 / 1 | 6 / 2 | 6 / 2, plus 1 sealed | 4 / 3, plus 1 sealed |
| Untangling definitions | 2 | 8 | 8 | 8 |
| Knotty finale definitions | 0 | 3 | 3 | 3 |
| Snarl and pull | 1 | 1 | 1 | 1 |
| Camp vignettes (plus one per bunk candidate) | 4 + 3 | 6 + 3 | 6 + 3 | 6 + 3 |
| Banter exchanges | 4 | 8 | 8 | 8 |
| Side errands | 2 | 5 | 5 | 5 |
| Tending scenes | 3 | 3 | 3 | 3 |
| Regional items | 6 | 8 | 8 | 8 |
| New NPC definitions | 2 | 4 | 4 | 2 |
| Snarl moves | 1 | 2 | 2 | 3 |
| Lesson cards | 6 | 4 | 1 | 1 |
| Kettle prompts | 2 | 3 | 3 | 3 |
| Loot tables; trader; cache with 6 finds | 2; 1; 1 | 2; 1; 1 | 2; 1; 1 | 2; 1; 1 |

Word budget for a full chapter (chapter 0 is about half of each row):

| Part | Words |
|---|---|
| 5 beat scenes, Crossroads options and way passages | 1,500 |
| 8 node scenes with all check outcomes | 2,000 |
| Tie-up center, pull and festival | 450 |
| Camp vignettes and banter with variants | 600 |
| 5 side errands | 700 |
| 3 Tending scenes | 330 |
| Items, Snarl text, lessons, trader, cache, Yarn, regroup, prompts | 420 |
| **Total** | **6,000** |

### 6.2 Cast

The cast starts prickly. Warmth is rationed: in these four chapters nobody thanks the heroes outright more than
once per chapter, and Marigold not at all.

**Core cast as they sound in the Shallows** (definitions are core; lines are examples of voice):

| Who | Voice rule | Example line |
|---|---|---|
| Marigold Bilge, heron, keeper of the Ropewalk | brusque, unimpressed, feeds people as an accusation | "You are the new pair. You are late, or I am early. Either way, sign." |
| Dabble, duckling apprentice, writes the Yarn | earnest, impressed, gets one detail wrong per entry | "The oath is one line long. They each got a different half of it right." |
| Fray, a frayed rope end | wordless; appears only in stage directions | "Fray ties itself to the kettle handle, to help." |
| Barnaby Crank, hermit crab trader | sells you things that are already yours | "Prices are in Shells, or a good story. You look like you have Shells." |
| Oona Tack, pelican ferry captain | narrates herself in the third person, loudly | "Captain Oona Tack brought the ferry out herself, they will say. She was inside it at the time." |
| Bosun Thistle, sandpiper quartermaster | measurements only | "Line: forty fathoms. Biscuits: nil. Morale: adequate." |
| Captain Sorrel Quay, sea lion, the Clean Break Company | impeccable manners, always arrived first, always a leaflet | "Tenders. In a pair. How traditional. Do take a leaflet." |
| Postmaster Hawser, puffin, the Updraft Postal Union | nothing happens without the correct form | "There is a form for that. There is a form for the form." |

**New cast defined by this pack** (12 `NpcDef`s):

| id | Who | One trait | Example line |
|---|---|---|---|
| `ch0-bramble-cleat` | oystercatcher, chandler, Pebble Harbor | keeps exact accounts of everything, slights included | "I am not short of a ladder. I have not been short of a ladder for twenty years." |
| `ch0-fennel-bowline` | sea turtle, ferry painter | never quite finished | "It wants one more coat. It has wanted one more coat since the wet year." |
| `ch1-clover-thimble` | urchin, acting head gardener of the Pruning Circle ("acting" for eleven years) | defends the kelp like a reputation | "It is thriving. That is the opposite of a problem." |
| `ch1-burdock-shackle` | urchin apprentice | owns up to everything, including things not done | "I only took a little off the side. And then I apologized to it." |
| `ch1-samphire-thole` | urchin, the old teacher, retired to the far reef | blunt; seen only in notebook lines and at the festival | "Do not be soft about it." |
| `ch1-the-wrasse` | a fish | watches; judges; has no lines | (stage directions only) |
| `ch2-mallow-grommet` | toad, soup stall, the Small Hours Market | proud, and braced for criticism | "I heard what Sedge said. I heard it perfectly." |
| `ch2-sedge-halyard` | marsh frog, lantern stall | says one sentence a night and means it | "I said it once." |
| `ch2-tansy-fender` | harbor seal, junior associate, the Clean Break Company | keen, kind, on commission | "First pair is complimentary. I am not allowed to say what the second pair is." |
| `ch2-the-gullible` | a flock of gulls | believe anything, repeat it at once, nearly right | "The ferry is a lime! Pass it on!" |
| `ch3-yarrow-lanyard` | puffin, junior sorter | bends a rule by filling in more forms, not fewer | "I can do you a 9-R, or a 9-R with feeling." |
| `ch3-briar-capstan` | gannet, signal keeper on the Far Stack | answers all official post the day it arrives | "Received with thanks." |

Sorrel and the Company's staff are likeable and are never untangled, mocked or proved wrong in these chapters.

### 6.3 Chapter 0 — Two Ends (Pebble Harbor)

**Encounters**

| id | Level | Foes | Weight | Notes |
|---|---|---|---|---|
| `ch0-enc-loose-threads` | 1 | Stray Thread x2 | 2.0 | lessons `basic`, `sealed-plans`, `marks` |
| `ch0-enc-sock-drawer` | 1 | Odd Sock x2 | 2.0 | they wander off unless both heroes reach for the same one |
| `ch0-enc-harbor-knot` | 2 | The Harbor Knot | scaled | lessons `guard`, `rally`; Together moment |

**Scenes**

| id | Beat | What happens | Interactions | Flags |
|---|---|---|---|---|
| `ch0-sworn-in` | Arrive (prologue) | Marigold swears the pair in with Form 7-C. The biscuit tin is empty. A frayed rope end hooks onto a pack strap and will not let go. Marigold: the harbor has tied itself in a ball; off you go. | `choice` (how you sign), `spotlight` (Heart), `give` 2 spare line | `signed` |
| `ch0-quay` | Arrive (row 0, 20 seconds) | Where the ferry was, there is rope. Oona Tack: "Captain Oona Tack is perfectly calm! So is the ferry! Nobody has asked the ferry!" Two loose threads slide out of the net loft and tie themselves to the bollards, then to each other. | `spotlight` Wits ("{hero} counts the rope. There is more of it than there was yesterday.") | — |
| `ch0-chandlery` | Settle in, A | Bramble Cleat counts empty hooks: every rope in stock walked out in the night. | check Wits 0: read the drag marks. Setback: the trail goes into the fish crates, and so do you. Mixed: found, and a tray of cleats goes on the tab. Clean: found, and Bramble lends a boathook against all judgment (gives Borrowed Boathook to the hero who found it, 1 weathered plank to the other). | `met` 1, `damp`, `tab` |
| `ch0-ferry-queue` | Settle in, B | Oona Tack addresses a queue for a ferry that is inside a ball of rope. Fennel Bowline is in the queue with a paint pot. | check Heart 0: settle the queue. Setback: it settles into two queues and you hold a ticket for each. Mixed: it settles, because you promised Tuesday; Oona puts the promise on the Ropewalk's tab. Clean: it settles; someone hands you a coil they found (1 spare line). | `met` 2, `damp`, `tab` |
| `ch0-turn` | The Turn | Low tide. Two ladder feet stick out of the Knot. A rung is branded "B. CLEAT, CHANDLER". Dabble finds a lending slip caught in the rope. | check Finesse 0: tease the slip out whole. Setback: you get half; it says "Back Tues". Mixed: whole, but the Knot keeps a glove. Clean: whole. Then the Crossroads. | `scuff`, `way`, `styled` |
| `ch0-tieup` | Tie up | 4.12, with `ch0-pull`. | pull, toast, star, bunk | reads `signed`, `scuff`, `way`, `styled` |

**The Crossroads in `ch0-turn`, in full.** Narration before it: "Bramble Cleat owns the ladder. Fennel Bowline
borrowed it. Neither has said a word to the other since. The Knot wants pulling from both sides. You
could tell them why. Or you could just ask for a hand."

| Option | Seen by | Way | Label | What it means |
|---|---|---|---|---|
| `tell` | all | a | "Tell them straight" | Tell them both the truth: it is the ladder. |
| `ask` | all | b | "Just ask for help" | Ask each for help with a stubborn knot. |
| `invoice` | Wits 2 | a | "Talk invoices" | Ask Bramble to invoice twenty years of hire. |
| `funnel` | Heart 2 | b | "Mention the funnel" | Ask Fennel how the funnel is coming along. |

- Spotlights inside both ways: Brawn, "{hero} has brought a rung along. Nobody asks how it came off. It speaks for
  itself."; Finesse, "{hero} leaves the lending slip where Bramble looks. Bramble looks."
- Way a passage: Bramble: "My ladder. In that." / "I will come. I will stand on the left. I will not be spoken
  to." Fennel: "Oh. It is still there, then." / "I will bring the paint."
- Way b passage: Bramble: "You are Tenders and you want a chandler for a knot." / "Fine. Which side." Fennel:
  "I am quite busy. With the funnel." / "Which side is Bramble on? No reason."
- Preface, `invoice`: "Bramble does the sum on a slate. 'A shell a week, twenty years. I will fetch my good
  pencil.'" Preface, `funnel`: "Fennel: 'Nearly done. It only wants one more coat.' A pause. 'Nobody has asked
  in a while.'"
- Fray line when one partner continues alone: "Fray holds up its one loose end. It appears to be a vote. It
  appears to be for whatever you said."

**A full scene as authored** (the style every scene follows):

```ts
export const swornIn = scene('ch0-sworn-in', 'Sworn In', {
  est: 110, region: 'pebble-harbor',
  alt: 'The Ropewalk at dawn. A heron in an apron holds a clipboard among coils of rope.',
  yarn: 'Day 1. Two new Tenders were sworn in. The oath is one line long. They each got a different half of it right.',
}, {
  start: [
    line('narrator', 'The Ropewalk, early. Coils on every hook. One biscuit tin, open, empty.'),
    line('marigold-bilge', 'You are the new pair. You are late, or I am early. Either way, sign.'),
    line('marigold-bilge', 'Form 7-C. Notice of Intent to Be Brave. Two signatures required.'),
    choice('sign', 'alternate', [
      opt('neat', 'Sign neatly', 'oath', { set: [['signed', 1]] }),
      opt('big', 'Sign very large', 'oath', { set: [['signed', 2]] }),
      opt('read', 'Read it first', 'small-print'),
    ]),
  ],
  'small-print': [
    line('narrator', 'The small print reads: "The Order accepts no liability for weather, knots, or feelings."'),
    line('marigold-bilge', 'Nobody reads that. I wrote that.'),
    choice('sign-after', 'alternate', [
      opt('neat2', 'Sign neatly', 'oath', { set: [['signed', 1]] }),
      opt('big2', 'Sign very large', 'oath', { set: [['signed', 2]] }),
    ]),
  ],
  oath: [
    line('marigold-bilge', 'The oath. Repeat after me. A line has two ends.'),
    line('narrator', '{a} says it. {b} says it. Not quite together.'),
    line('marigold-bilge', 'That will do. It always comes out like that the first time.'),
    spotlight('heart', 2, '{hero} notices a third mug on the shelf, clean, and a fourth. Marigold moves in front of them.'),
    line('narrator', 'Something tugs a pack strap. A frayed rope end, no longer than a hand, has hooked itself on.'),
    line('marigold-bilge', 'That is not regulation.'),
    line('narrator', 'It holds on harder. It seems delighted.'),
    line('marigold-bilge', 'Neither are you two. Keep it. Now. The harbor tied itself into a ball last night. The ferry is inside.'),
    give({ mats: { 'spare-line': 2 } }),
    line('marigold-bilge', 'Off you go. There are no biscuits. Do not ask.'),
  ],
});
```

**The pull `ch0-pull`, "Each to an End"** (no puzzles: the first pull is only pulling)

- Intro: "The Knot has two ends. Bramble Cleat is standing by one of them, not looking at the other."
- Ends: "The top of the ladder" (beside Bramble: "You get the chandler, who has brought gloves.") and
  "The feet of the ladder" (beside Fennel: "You get the painter. There is a wet brush involved.").
- Heaves: 1 "The rope gives a hand's width. Bramble says nothing, pointedly." 2 "The funnel shows. It is half
  one color and half another." 3 "The ladder comes out between you, long as the quay, with twenty years of
  rope sliding off it."
- Done: "Bramble takes one end of the ladder. Fennel takes the other. It is the only way to hold a ladder."
- Fray: "Fray wraps twice round the free end and leans back like a much larger rope."

**The center, as written** (plain, and nobody explains it):

> Bramble: "You said Tuesday."
> Fennel: "It was going to be Tuesday. Then it was a bit past Tuesday. Then it seemed like a lot to walk in with."
> Bramble: "It is a ladder, Fennel. You walk in with it."
> Fennel: "The funnel is not finished."
> Bramble: "Then you will be needing it a while longer."

**Festival.** Oona: "The Reasonable Hurry sails at noon! Or shortly after! Captain Oona Tack makes no promises
she cannot shout!" Way line, a: Bramble: "They told me straight. I respect that. I did not enjoy it." Way line,
b: Bramble: "A stubborn knot, they said. I have been called worse." If `scuff`: "Bramble produces a glove from
the wreckage. And, after a look, the other one." Toast prompt: "One line for the other Tender. Oona will read it out.
Oona reads everything out." Star prompt: "A star has come out over the harbor that is not on the chart. Dabble
wants a name for it. Spelling will be attempted." Bunk list `ch0-bunk`: Bramble Cleat ("Brings eleven hooks.
Counts yours."), Fennel Bowline ("Will repaint the bunk. Both coats. Eventually."), an Odd Sock, settled
("Small. Quiet. Looking for somebody."). If `styled`: "Bramble keeps glancing at the two of
you, as if at a tool that worked." `give`: Top Rung to one hero, Bottom Rung to the other (Bramble: "I have cut two
new ones. Those were tired."). Dabble closes: "The heroes untied the whole harbor with a ladder. I may have that the
wrong way round. The biscuits have not arrived."

### 6.4 Chapter 1 — Too Much of a Good Thing (Greenhush)

**Encounters** (U1 and U4 are pinned)

| # | id | Level | Foes | Weight | Notes |
|---|---|---|---|---|---|
| U1 | `ch1-enc-stray-shoots` | 4 | Stray Thread x2, Limpet | 3.0 | pinned, expedition 1 row 1; `cash-in`, `tether` |
| U2 | `ch1-enc-lost-and-leafy` | 4 | Odd Sock x2, Kink | 2.6 | |
| U3 | `ch1-enc-stuck-fast` | 5 | Limpet, Odd Sock, Kink | 2.6 | |
| U4 | `ch1-enc-splice-school` | 5 | Stray Thread x3 | 3.0 | pinned, expedition 2 row 1; `splice` |
| U5 | `ch1-enc-mitten-weather` | 6 | Lone Mitten x2, Plot Twist | 2.8 | |
| U6 | `ch1-enc-undergrowth` | 6 | Old Habit, Kink x2 | 2.8 | |
| U7 | `ch1-enc-deep-shade` | 7 | Limpet, Lone Mitten x2 | 2.2 | |
| U8 | `ch1-enc-thicket` | 7 | Plot Twist, Kink, Limpet | 3.2 | |
| K1 | `ch1-enc-granny-knot` | 5 | Granny Knot, Limpet | 3.5 | finale 1 |
| K2 | `ch1-enc-grudge` | 6 | Grudge, Stray Thread x2 | 4.5 | finale 2 |
| K3 | `ch1-enc-shed-door` | 7 | Granny Knot, Old Habit, Stray Thread | 5.1 | finale 3; guards the potting shed |
| S | `ch1-enc-overgrowth` | 8 | The Overgrowth, Limpet | | `knots`; Together moment |

**Beat scenes**

| id | What happens | Interactions |
|---|---|---|
| `ch1-arrive` | Down into green dark. Lamps lit at noon. Clover Thimble: "It is thriving. That is the opposite of a problem." Every frond has a label in one old handwriting. | check Finesse 1: get through without snapping a frond (setback: one snaps; ten gardeners wince in unison; `long-way`). |
| `ch1-settle` | Burdock Shackle is found holding shears and a very small piece of kelp. The Pruning Circle votes on cutting one frond: five spines to five. They ask the outsiders. | Crossroads 1, `together`; flag `first-cut` |
| `ch1-turn` | Past the Granny Knot and the Old Habit is Samphire Thole's potting shed, and in it her notebook: a pruning calendar, year by year. Clover reads the last page aloud. | `spotlight` Wits; lines vary by `labels` and `first-cut` |
| `ch1-plan` | The Circle gathers at the Overgrowth. The notebook says tall ones first. Clover has not touched the shears. | Crossroads 2, `together`, flag `way`; then `choice`: "Send word to Samphire Thole?" flag `word-sent` |
| `ch1-tieup` | 4.12 with `ch1-pull`. | pull, toast, star, bunk |

The notebook, as written (the Turn's key lines): "Year nine. Take the tall ones first. Do not be soft about
it." / "If I am not here, do it anyway. Especially then." / Clover: "Year nine was eleven years ago."

**Crossroads 1, `ch1-settle`** (sets `first-cut`). Narration: "You could cut one frond, here, with everyone watching. Or
you could cut nothing yet, and find out why nobody will."

| Seen by | Way | Label | Preface or passage idea |
|---|---|---|---|
| all | a | "Cut one, openly" | Ten gardeners hold very still. It comes away. Nobody faints. |
| all | b | "Find out why not" | It turns out nobody has read past the labels. |
| Brawn 2 | a | "Hold it steady" | "Burdock says thank you to the frond, the shears and you, in that order." |
| Heart 2 | b | "Ask the favorite" | "Clover points before thinking. It is the tall one. It is the one shading all the others." |

Spotlights: Finesse, "{hero} takes one leaf, so neatly it looks tidied."; Wits, "{hero} asks who planted it, and when, and
why here. Nobody has been asked in years."

**Crossroads 2, `ch1-plan`** (sets `way`). Narration: "The notebook has a list, in order. Clover has not looked at the list.
Clover is looking at the kelp."

| Seen by | Way | Label | Preface or passage idea |
|---|---|---|---|
| all | a | "Follow the book" | The list, to the letter, read aloud. |
| all | b | "Let Clover choose" | Clover makes the first cut, wherever Clover likes. |
| Finesse 2 | a | "Mark the tall ones" | "A loop of twine on each. By the end the row looks like a list." |
| Wits 2 | b | "Check the margins" | "In the margin, small: 'Ask C. C. always knew which.' Clover reads it twice." |

Spotlights: Brawn, "{hero} has cleared a place for the cuttings without being asked."; Heart, "{hero} notices Clover is
holding the shears by the wrong end, for safety."

Calling lines (`hands`): Breakwater, "Somebody broad is standing in the current. The cuttings go round." · Whipcord,
"There is a loop of line on every tall frond now. The knots are very neat." · Rigger, "There is a pulley. There was not a
pulley a minute ago." · Weatherhand, "The murk thins for a moment. Clover can see the whole row." · Kelpwright, "Something
warm has been put in Clover's hand. The shears stop shaking." · Lightkeeper, "A lamp is being held, quite still, where the
old bed is."

**Node scenes**

| id | Title | What happens | Interaction | Flags |
|---|---|---|---|---|
| `ch1-s-window` | The Tiny Window | A gap in the kelp the size of a plate. A gardener passes tools through it and has dropped the trowel on your side. | check Finesse 1 | — |
| `ch1-s-wrasse` | The Wrasse | A large fish blocks the path and looks at each of you in turn. | check Heart 1: be looked at | `wrasse` |
| `ch1-s-labels` | Every Frond Has a Label | "Planted in the wet year. Do not fuss it." Hundreds of them, one handwriting. | check Wits 1: work out which was planted first; then `choice`: read on, or leave them be | `labels` |
| `ch1-s-night-shears` | Night Shears (pinned, expedition 3 row 0) | Burdock is snipping in the dark. Clover's lamp is coming down the row. | check Wits 2: cover for Burdock | `burdock` |
| `ch1-s-compost` | The Compost Question | Form 3-G, Permission to Compost, wants a third signature. The third signatory is asleep in the heap. | check Brawn 1 | — |
| `ch1-s-lamp-oil` | Lamps at Noon | The lamplighter is out of oil with half a row dark. | `choice`: lend yours (`favor`) or help haul the cans | `favor-lamp` |
| `ch1-s-old-bed` | The First Bed | Where Samphire planted the first frond. Clover is there alone, not gardening. A quiet scene: no check, no jokes. | `spotlight` Heart; tag `quiet` | — |
| `ch1-s-barnaby-pot` | A Flowerpot With Legs | Barnaby Crank, in a flowerpot, sells you back a glove. | `choice`; `spotlight` Wits | — |

**The pull `ch1-pull`, "Tall Ones First"**

- Ends: "The notebook" (beside Clover: "You read. The handwriting leans like kelp in a current.") and "The
  shears" (beside Burdock: "You cut. Burdock has the other handle and is breathing carefully.").
- Step 1. Clue to the notebook end: "Year nine. Take the tall ones first." Asked of the shears end: "Three
  fronds. Which goes first?" Options: "The tall one touching the surface" (right), "The wide one shading the
  bed" ("Clover makes a small noise. The notebook is consulted again."), "The small pale one" ("Burdock closes
  both eyes. Not that one."). Heave: "The tall one goes over slowly. Light comes down the gap like something
  poured."
- Step 2. Clue to the notebook end: "Then whatever stands in another's light." Asked of the shears end, same
  three options less the first: the wide one is right. Heave: "The bed underneath has not seen the sun in
  years. Something in it is already green."
- Step 3, roles swapped. Clue to the shears end: "There is a label on the small pale frond: 'Planted the week
  Clover arrived.'" Asked of the notebook end: "The notebook has one line left: 'Leave the young ones. They
  are the point.' What now?" Options: "Put the shears down" (right), "Cut the small one too" ("Clover's spines
  go flat. Read the line again."), "Ask the wrasse" ("The wrasse looks at you for some time. It does not take
  questions."). Heave: "Burdock lets go of the shears. Clover wipes them and hangs them where everyone can
  reach."
- Done: "Noon arrives in Greenhush, eleven years late and very bright."
- Fray: "Fray loops the handle and pulls when you pull. It has decided it is shears."
- Framing by `way` (lines before the `pull` beat): a, Clover: "Read it out. All of it. I will not interrupt."
  b, Clover points before anyone reads: "That one. I have known for eleven years it was that one."

**Festival.** If `word-sent`: Samphire Thole arrives on the slow ferry, looks up at the light: "You let it get
like that. Well. You have un-let it." Otherwise a postcard comes: "Heard you finally cut it. Good. S.T. The
wrasse is not as clever as it looks." Bunk list `ch1-bunk`: Burdock Shackle ("Will prune anything that holds
still. Has apologized in advance."), the wrasse ("Needs a bowl. Will judge the bowl."), Clover Thimble ("Only
for a week. Has a list."). If `styled`: "The Circle
has minuted the two of you. The minutes say 'useful'." `give`: Graft, Upper and Graft, Lower.

### 6.5 Chapter 2 — What I Thought You Said (The Mutterings)

**Encounters**

| # | id | Level | Foes | Weight | Notes |
|---|---|---|---|---|---|
| U1 | `ch2-enc-heard-it-here` | 9 | Hearsay x2, Half-Truth | 2.6 | pinned, expedition 1 row 1; `signals` |
| U2 | `ch2-enc-reed-rustle` | 9 | Hearsay x2, Kink | 2.6 | |
| U3 | `ch2-enc-market-quarrel` | 9 | Tall Tale, Half-Truth x2 | 2.8 | |
| U4 | `ch2-enc-lost-in-fog` | 10 | Lone Mitten x2, Limpet | 2.2 | |
| U5 | `ch2-enc-second-hand` | 10 | Hanger-On, Hearsay | 2.6 | |
| U6 | `ch2-enc-stall-and-stall` | 10 | Plot Twist, Tall Tale | 3.2 | |
| U7 | `ch2-enc-whisper-row` | 11 | Hearsay x2, Half-Truth x2 | 3.2 | |
| U8 | `ch2-enc-thick-of-it` | 11 | Tall Tale, Hanger-On | 3.2 | |
| K1 | `ch2-enc-fish-story` | 10 | Fish Story, Hearsay | 3.5 | finale 1 |
| K2 | `ch2-enc-grudge-in-fog` | 10 | Grudge, Hearsay, Half-Truth | 4.1 | finale 2 |
| K3 | `ch2-enc-whole-story` | 11 | Fish Story, Tall Tale, Half-Truth | 4.7 | finale 3 |
| S | `ch2-enc-rumor` | 11 | The Rumor, Hearsay | | Together moment |

**Beat scenes**

| id | What happens | Interactions |
|---|---|---|
| `ch2-arrive` | A night market on stilts, split down the middle; neither half is speaking to the other. A neat barge is already moored: "Captain Sorrel Quay, the Clean Break Company. We arrived yesterday. One does like to be first." The leaflet reads: "Why mend what you can mind without?" | `choice` (take the leaflet or read it upside down); check Heart 1: find out what started the quarrel (every outcome yields a different wrong answer; all are funny; none is the truth yet) |
| `ch2-settle` | Tansy Fender offers earplugs: "Hear nothing. Mind nothing." Sorrel watches from the barge, pleasantly. | Crossroads 1, `together`, flag `plugs` |
| `ch2-turn` | The heroes say "Nice lanterns" to two frogs. The proud one hears "Nice lanterns". The worried one hears "Nine lanterns?" and starts counting. The fog is not repeating what was said. It is repeating what each listener was braced for. Then: what Sedge said to Mallow a week ago, and what Mallow heard. | `spotlight` Heart; lines vary by `plugs` |
| `ch2-plan` | The Rumor is sitting on the market square between the two stalls, the size of a house. | Crossroads 2, `together`, flag `way`; one line if `rival` (Sorrel has already offered the market a quotation for unmooring) |
| `ch2-tieup` | 4.12 with `ch2-pull`. Sorrel watches the line light, folds a leaflet in half, and leaves before the toasts. The Gullible decide the heroes are news. | pull, toast, star, bunk; unlock `gullible` |

The misheard sentence, fixed for the whole chapter: Sedge said **"I would cross the whole marsh for your
soup."** Mallow heard **"I would toss the whole batch of your soup."**

**Crossroads 1, `ch2-settle`** (sets `plugs`). Narration: "Tansy holds out the earplugs. You could put them in, and listen
to what is left. Or you could stand in the fog and listen hard."

| Seen by | Way | Label | Preface or passage idea |
|---|---|---|---|
| all | a | "Take the earplugs" | With both ears stopped, a hero still hears the slight they were braced for. Gives Complimentary Earplugs. |
| all | b | "Listen to the fog" | One greeting goes in and comes back two ways. |
| Wits 2 | a | "Run a test" | "One phrase, plugged and unplugged. The results are written on Tansy's leaflet, over the slogan." |
| Heart 2 | b | "Ask Tansy instead" | "Tansy says the fog mostly tells seals they are late. Tansy has never been late." |

Spotlights: Finesse, "{hero} has taken one plug and passed the other across. Between you, you hear both halves."; Brawn,
"{hero} stands in the middle and lets both sides shout. It is quite like weather."

**Crossroads 2, `ch2-plan`** (sets `way`). Narration: "Fog cannot read. That is one way. Or you could each say it, plainly, at
the same moment, one to each stall."

| Seen by | Way | Label | Preface or passage idea |
|---|---|---|---|
| all | a | "Write it down" | Two notes, one sentence each. |
| all | b | "Say it out loud" | Two voices, one breath. |
| Finesse 2 | a | "Fold it very small" | "A note the size of a thumbnail goes across the square. The Rumor looks for something bigger." |
| Brawn 2 | b | "Stand in the fog" | "The fog goes round. There is a dry patch the size of a sentence." |

Spotlights: Wits, "{hero} counts the words. There are nine. There have always been nine."; Heart, "{hero} notices both stalls
keep one stool empty."

Calling lines (`hands`): Whipcord, "Two tin cans, one length of line. It is not strictly needed. It helps." · Kelpwright,
"There is a clean bowl on each counter. Something is written on the inside, in stock." · Lightkeeper, "The lanterns along
the row are blinking. They are spelling." · Breakwater, "Somebody stands between the stalls. The fog has to queue." ·
Weatherhand, "The fog thins, for about the length of a sentence." · Rigger, "The awnings have been let out. The words will
not blow away."

**Node scenes**

| id | Title | What happens | Interaction | Flags |
|---|---|---|---|---|
| `ch2-s-two-queues` | Two Queues | One stall, two queues, each sure the other pushed in. | check Heart 1 | — |
| `ch2-s-earplug-stand` | First Pair Free | Tansy Fender's stand. Tansy is good at this and would like you to like the Company. | `choice`; check Wits 1 (mixed: `rival`) | `rival` |
| `ch2-s-gull-telephone` | Pass It On | Tell the Gullible one thing and see what comes back. | `choice` of three things to tell them | `gull-told` |
| `ch2-s-lantern-boat` | The Lantern Skiff (pinned, expedition 3 row 0) | Sedge Halyard lights the causeway lamps from a skiff and does not ask for help. | check Finesse 2 | — |
| `ch2-s-soup-line` | Something Is Different | Mallow is sure the soup has changed. It has not. | check Wits 1 (mixed: `favor`) | `favor-soup` |
| `ch2-s-echo-reeds` | The Reeds Answer | A stand of reeds repeats you, a beat late and slightly improved. | sealed check Wits 3, once; flourish gives 1 ember salt and a codex line | `reeds` |
| `ch2-s-sorrel-tea` | Tea on the Barge | Sorrel offers tea. It is good tea. The conversation is entirely civil and nobody wins it. Sorrel, of a line: "They are heavier than they look. I am told." | `choice`: accept or decline, both fine; tag `quiet` | `tea` |
| `ch2-s-barnaby-lantern` | A Lantern With Legs | Barnaby Crank in a lantern shell. "I heard you needed things. I may have heard wrong." The lantern is stuck in the mud with him in it. | check Brawn 1: lift the shop; `spotlight` Finesse | — |

**The pull `ch2-pull`, "The Same Sentence"**

- Ends: "Mallow's stall" and "Sedge's stall".
- Step 1, no puzzle. Heave: "You each take a side of the square. The Rumor sways between you, listening."
- Step 2, two puzzles at once. Clue to the Sedge end (Sedge says it again, once, quietly): "I would cross the
  whole marsh for your soup." Asked of the Mallow end: "What did Sedge say?" Options: "I would cross the whole
  marsh for your soup." (right), "I would toss the whole batch of your soup." ("Mallow nods grimly. That is the
  one Mallow already has."), "I would moss the whole arch for your scoop." ("The fog likes that one and tells
  everybody. Try again."). Clue to the Mallow end (Mallow, into the pot): "I kept a bowl back for you. Every
  night." Asked of the Sedge end: "What has Mallow been wanting to say?" Options: "I kept a bowl back for you.
  Every night." (right), "I kept my back to you. Every night." ("Sedge had noticed that part."), "I wept in a
  bowl for you. Every night." ("Sedge blinks. The fog is very pleased with itself."). Heave: "Both sentences
  arrive at the same moment. The Rumor stops changing shape."
- Step 3, no puzzle. Heave: "It folds down, and down, into one small speech bubble with nothing in it, and
  settles on the soup counter."
- Done: "Sedge crosses the square. It takes eleven steps. Mallow has the bowl ready by the fourth."
- Fray: "Fray holds one end of itself up to each side of the square, then points. That one."
- Framing by `way`: a, each hero is handed a folded note; b, each hero clears their throat.

**Festival.** The Gullible announce whatever they were told in `ch2-s-gull-telephone`, nearly: 1 "The ferry is
a lime! Pass it on!" 2 "The soup is wood! Pass it on!" 3 "The Tenders are here to kelp! Pass it on!" With no
`gull-told`: "Nobody has told us anything! Pass it on!" Sorrel's exit line by `tea`: accepted, "You make a
decent cup of company. Do keep the leaflet." Declined or not met, "Another time. There is always another
island." Bunk list `ch2-bunk`: Mallow Grommet ("Cooks. Asks what you thought. Wants details."), Sedge Halyard
("Says one thing a night. Fixes the lamps."), a Gull ("Believes whatever you tell it. Tells everyone.").
If `styled`: "Tansy asks, quietly, whether you two are hiring." `give`: Tin Can,
This End and Tin Can, That End.

### 6.6 Chapter 3 — Postage Due (Tin Whistle Cliffs)

**Encounters**

| # | id | Level | Foes | Weight | Notes |
|---|---|---|---|---|---|
| U1 | `ch3-enc-light-airs` | 12 | Sulk x2, Huff | 2.6 | pinned, expedition 1 row 1; `speed-order` |
| U2 | `ch3-enc-returned-mail` | 12 | Lone Mitten x2, Sulk | 2.2 | |
| U3 | `ch3-enc-cross-winds` | 12 | Cold Snap, Sulk | 2.6 | |
| U4 | `ch3-enc-gossip-column` | 13 | Hearsay x2, Huff | 2.6 | |
| U5 | `ch3-enc-held-post` | 13 | Hanger-On, Sulk | 2.6 | |
| U6 | `ch3-enc-ledge-traffic` | 13 | Key to Nothing x2, Lone Mitten, Sulk | 2.8 | |
| U7 | `ch3-enc-two-huffs` | 14 | Huff x2, Cold Snap | 2.8 | |
| U8 | `ch3-enc-undeliverable` | 14 | Hanger-On, Key to Nothing, Sulk | 3.2 | |
| K1 | `ch3-enc-tantrum` | 13 | Tantrum, Sulk | 3.5 | finale 1 |
| K2 | `ch3-enc-umbrella-stand` | 13 | Umbrella in June, Key to Nothing x2 | 3.7 | finale 2 |
| K3 | `ch3-enc-back-room` | 14 | Tantrum, Cold Snap, Sulk | 5.1 | finale 3; guards the back room |
| S | `ch3-enc-return-to-sender` | 14 | Return to Sender, Sulk | | Together moment |

**Beat scenes**

| id | What happens | Interactions |
|---|---|---|
| `ch3-arrive` | A cliff town strung with bunting, all of it blowing the wrong way. Puffins take off with full mailbags and land with full mailbags. Postmaster Hawser: "We deliver. The wind returns. We have a form for it now. Form 9-R, Acknowledgement of Non-Departure." | check Brawn 1: hold a mail kite on the ledge (setback: the kite takes you along the ledge to the next window, where you are stamped) |
| `ch3-settle` | The sorting hall is knee-deep in returned mail. Hawser offers two forms and one pencil. | Crossroads 1, `together`, flag `shift` |
| `ch3-turn` | Past the Tantrum, the back room. At the bottom of the pile is something that is not returned mail. It has no stamp. It is addressed in a small exact hand to "B. Capstan, the Far Stack". It was never posted. The wind goes round it. Hawser: "There is no form for that one." | `spotlight` Finesse; lines vary by `inkwell` and `shift`; tag `quiet` |
| `ch3-plan` | The letter is on the counter. Hawser has gone to stand by the window. | Crossroads 2, `together`, flag `way` |
| `ch3-tieup` | 4.12 with `ch3-pull`. | pull, toast, star, bunk; unlock `waymarks` |

Nobody outside the Far Stack's door ever learns what the letter says, the players included. The pack contains
no text for it. Dabble: "I have three guesses. All of them are in the Yarn. None of them are right."

**Crossroads 1, `ch3-settle`** (sets `shift`). Narration: "One pencil, two forms. You could take a shift on the sorting
floor. Or you could go up to the ledge and follow one letter all the way."

| Seen by | Way | Label | Preface or passage idea |
|---|---|---|---|
| all | a | "Sort the floor" | Every return stamp points at the same back room. |
| all | b | "Follow one letter" | It goes out, turns left at the bell tower, and beats you home. |
| Brawn 2 | a | "Shift the sacks" | "Under the big sacks there are older sacks. The older sacks have moss." |
| Heart 2 | b | "Ask a tired puffin" | "'It feels,' says the puffin, 'like being asked to wait in the hall.'" |

Spotlights: Wits, "{hero} notices the stamps all have the same date, and that it is not a date anyone set."; Finesse,
"{hero} folds a paper dart. It comes back. It comes back folded better."

**Crossroads 2, `ch3-plan`** (sets `way`). Narration: "There is a form for being brave. You have seen it. Or you could offer to
walk the letter over, and ask nothing at all."

| Seen by | Way | Label | Preface or passage idea |
|---|---|---|---|
| all | a | "Bring Form 7-C" | See below. |
| all | b | "Offer to walk it" | See below. |
| Wits 2 | a | "Fill in the rest" | "Everything on the form is completed but the name. It is a very easy form, now, to finish." |
| Finesse 2 | b | "Wrap it for rain" | "Oilcloth, folded so the address still shows. Hawser looks at the folding and not at you." |

Spotlights: Brawn, "{hero} has moved one step, and is now between Hawser and the draft."; Heart, "{hero} notices the lamp on
the Far Stack is already lit. It is not yet dark."

Calling lines (`hands`): Whipcord, "The letter has a loop of line round it now. One knot. It will hold." · Kelpwright,
"There is tea beside the letter. Nobody mentions the tea." · Rigger, "The stamp machine has been persuaded to take a
blank." · Breakwater, "Somebody has offered to walk in front and take the wind." · Weatherhand, "Somebody is having a quiet
word with the wind. It is listening with its back turned." · Lightkeeper, "A lamp blinks twice toward the Far Stack.
Something is coming. After a while, a lamp blinks back."

- Way a passage: Hawser reads the form. "Notice of Intent to Be Brave. Two signatures required." / "I have
  only the one." Narration: "There are two lines at the bottom. Neither says Postmaster. {a} signs the first.
  {b} signs the second." Hawser stamps it four times, "which is three more than regulation."
- Way b passage: Hawser: "It is not Union business." / "No." / a long pause / "The stairs are slippery past
  the third landing."

**Node scenes**

| id | Title | What happens | Interaction | Flags |
|---|---|---|---|---|
| `ch3-s-sorting-floor` | Pigeonholes | A wall of pigeonholes, all full, all labeled "Back". | check Finesse 1 | — |
| `ch3-s-launch-ledge` | First Flight | A fledgling courier will not jump with a full mailbag. | check Heart 1 | — |
| `ch3-s-window-three` | Window Three | Three service windows. One puffin, moving between them, with a different hat for each. | check Wits 2 | — |
| `ch3-s-yarrow-tuesday` | Not on Tuesdays (pinned, expedition 3 row 0) | Yarrow Lanyard flies every day but one and will not say why. | `choice`: ask, or sort alongside and say nothing | `tuesday` |
| `ch3-s-shelf-of-maybe` | The Shelf of Maybe | Letters with not quite enough address: "To the one who waves from the ferry." | `choice`: take one along (`favor`) or leave them; `spotlight` Heart | `favor-shelf` |
| `ch3-s-stair-of-hats` | The Stair of Hats | Every hat the wind has taken hangs on one railing. | sealed check Finesse 3, once; flourish gives Cap of the Updraft | `hats` |
| `ch3-s-hawser-inkwell` | After Hours | Hawser's office, lamp on. The Postmaster is writing something that is not a form, and slides Form 4 over it. No check, no jokes at Hawser's cost. | `spotlight` Wits; tag `quiet` | `inkwell` |
| `ch3-s-barnaby-mailbox` | A Mailbox With Legs | Barnaby Crank in a mailbox. "Everything here was returned to sender. Today I am the sender." | `choice` | — |

**The pull `ch3-pull`, "To the Door"**

- Ends: "The wind" (beside Yarrow: "You hold the wind. Yarrow has brought a kite line and a great deal of
  confidence.") and "The letter" (beside Hawser: "You walk the letter. Hawser walks next to you and looks at
  nothing in particular.").
- Step 1. Clue to the wind end: "The gust is coming up the left stair." Asked of the letter end: "Two stairs
  to the Far Stack. Which?" Options: "The right stair" (right), "The left stair" ("Your hat leaves. The letter
  stays. Yarrow fetches the hat."), "Wait here a while" ("Hawser checks a pocket watch. It has been nineteen
  years. Perhaps not."). Heave: "First landing. The wind leans on the line and the line holds."
- Step 2. Clue to the wind end: "It has swung. It is coming down the right stair now." Options for the letter
  end: "The left stair" (right), "The right stair" ("An envelope from the pile overtakes you, going the other
  way."), "The ladder between them" ("It is somebody else's ladder. You know how that goes."). Heave: "Second
  landing. Hawser straightens a cap that was already straight."
- Step 3, roles swapped. Clue to the letter end: "Hawser, very quietly: 'If it could just stop for a moment.'"
  Asked of the wind end: "The last steps want quiet air. What do you do with the line?" Options: "Hold it
  perfectly still" (right), "Let it all out" ("The wind takes the slack and three hats."), "Reel it in fast"
  ("The kite arrives. Nothing else does."). Heave: "The air stops. The letter goes through the slot. It makes
  almost no sound."
- Done: "The door opens. Briar Capstan reads the envelope, then the Postmaster, then the envelope. 'Well. You
  had better come in.'"
- Fray: "Fray takes the kite line in its one loose end and becomes, with great dignity, a kite tail."

**The center, as written:**

> Briar: "Nineteen years of circulars."
> Hawser: "They were accurate circulars."
> Briar: "I answered every one."
> Hawser: "The same day. I noticed."
> Briar, to the heroes: "Not you two."

Then the door closes, and the wind turns. **Festival.** Every letter in the hall leaves at once. Hawser does
not come back down until morning; Yarrow runs the counter and invents two forms. If `hats`: every hat on the
railing finds a head. Unlock, in Hawser's hand on a small pad: "Form 2-W. Short Note, Pinned. For leaving a
word where the other Tender will walk." Bunk list `ch3-bunk`: Yarrow Lanyard ("Will reorganize your post. You
have post now."), Briar Capstan ("Sundays only. Brings a lamp."), the Parcel Nobody Claimed ("Ticks faintly.
Seems content."). If `styled`: "Yarrow has filed the two of you under
Irregular, Welcome." `give`: Carbon Copy, Top and Carbon Copy, Under.

### 6.7 Snarl text

Ordinary Loose Ends bring their own words from core. The pack writes text for its four Snarls: a look (alt text), a
stagger line and a settle line, each at most 90 characters, beside the phase lines in 4.7.

| Snarl | Look | Stagger | Settle |
|---|---|---|---|
| The Harbor Knot | "A house-sized ball of mooring rope with a red ferry funnel sticking out." | "It sits down. The ferry bell goes clonk, in relief." | "It lets go of the harbor, one coil at a time, and is only rope." |
| The Overgrowth | "A wall of kelp, all of it labeled, with one small lit window." | "A frond droops. Somebody has been wanting to do that for years." | "It leans back. There is a garden in there. There always was." |
| The Rumor | "One enormous speech bubble made of nine smaller ones, none agreeing." | "It loses its place and has to start again from the beginning." | "It gets shorter and shorter until it is only what was said." |
| Return to Sender | "A slow whirl of envelopes, each with a stamp that says Back." | "The wind stops to read an address. It takes a while." | "Every envelope lands the right way up. The wind looks at its feet." |

`le-` codex lines, moves and settle lines are never repeated or overridden here.

### 6.8 Kettle-stop vignettes and banter

**Vignettes**: one or two sentences, the camp seen from outside, no hero speech. Examples:

1. Pebble Harbor: "First night out. The bedrolls are tied together with a knot that is clearly wrong. It holds."
2. Pebble Harbor: "Marigold has sent the Kettle along. It is dented on every side, like something with opinions."
3. Pebble Harbor, if `damp`: "One of you still smells of the fish crates. The fire is doing what it can."
4. Greenhush: "Green light. A wrasse hangs just outside the lamp's reach, watching you make tea, finding fault."
5. The Mutterings: "Fog so thick the fire looks like a rumor of a fire. The kettle whistles and something in the reeds whistles back, flat."
6. Tin Whistle Cliffs: "Letters drift past the ledge like slow snow. One lands by the fire, addressed to somebody else, and waits politely."
7. With Fennel Bowline in the spare bunk (any region): "Fennel has brought a brush and is considering the kettle. The kettle has so far escaped."
8. With the wrasse in the spare bunk: "There is a bowl by the fire now. The bowl has been judged adequate."

**Banter sets.** One set per chapter (`chN-banter`). An exchange is 2 to 4 lines between hero `a` and hero `b`. A line has
a base text and optional variants keyed by Temperament id (Steady, Curious, Bold, Gentle, Wry, Fussy, Dreamy, Sunny).
`exchange()` turns the variants into the plain exchanges that `pickBanter` chooses from, so a hero with that Temperament
usually gets the variant and everyone else the base. Across a chapter every Temperament has at least two variant lines.

```ts
exchange('ch0-b-badge', [
  say('a', 'Do we get a badge?'),
  say('b', 'We got a form.', { bold: 'We got a form. I signed it very large.' }),
  say('a', 'Is the form the badge?', { curious: 'Do you think the form is the badge?' }),
  say('b', 'I think the rope is the badge.', { wry: 'The form is the badge, the pay and the pension.', gentle: 'I think you are meant to keep the rope.' }),
]),
exchange('ch1-b-tidy', [
  say('a', 'You tidied that frond very carefully.', { wry: 'You said sorry to that frond. Twice.' }),
  say('b', 'It was the right amount.', { steady: 'It was the right amount. I measured.', bold: 'I could have taken twice as much off.' }),
  say('a', 'The fish is still watching.'),
  say('b', 'Let it watch.', { curious: 'What do you think it is writing down?' }),
]),
exchange('ch2-b-reeds', [
  say('a', 'Did you say left at the reeds?'),
  say('b', 'I said nothing. I have said nothing for an hour.'),
  say('a', 'Then who have I been agreeing with?', { wry: 'Then I owe the fog an apology. We had plans.' }),
]),
exchange('ch3-b-one-line', [
  say('a', 'One long letter a year, or one line every day?'),
  say('b', 'One line. Every day.', { bold: 'Both. Send both.', wry: 'One line. I have seen your handwriting.' }),
  say('a', 'What would the line say?'),
  say('b', 'Ask me tomorrow.', { gentle: 'Depends on the day. Ask me tomorrow.' }),
]),
```

### 6.9 Regional items (30 base definitions)

Item text is one dry line. "Pool" is the two core traits a Fine or better copy can roll; a Twin has one fixed trait.

| Ch. | id | Name | Slot | Stat | Pool | Source | Text |
|---|---|---|---|---|---|---|---|
| 0 | `ch0-standard-issue-coil` | Standard Issue Coil | Tool | power | Good Barbs, Knot Sense | loot | "Issued to every Tender. Returned by few." |
| 0 | `ch0-borrowed-boathook` | Borrowed Boathook | Tool | power | Strong Back, Early Riser | loot, trader | "Property of B. Cleat. The label says which Tuesday." |
| 0 | `ch0-harbor-grey-slicker` | Harbor-Grey Slicker | Garb | ward | Well Padded, Shared Umbrella | loot | "Waterproof on the outside. Honest about the inside." |
| 0 | `ch0-biscuit-tin-empty` | Biscuit Tin, Empty | Memento | poise | Sturdy Sitter, Warm Manner | story: `ch0-q-biscuit-run` | "Rattles encouragingly." |
| 0 | `ch0-top-rung` | Top Rung | Charm | ward | Twin: Shared Umbrella | tie-up | "Off a ladder that came home. Still thinks it is the tall one." |
| 0 | `ch0-bottom-rung` | Bottom Rung | Charm | ward | Twin: Shared Umbrella | tie-up | "Off the same ladder. Did most of the standing." |
| 1 | `ch1-blunt-shears` | Blunt Shears | Tool | power | Clean Release, Good Barbs | loot | "Sharp enough. Nobody here wanted sharper." |
| 1 | `ch1-lamp-for-noon` | Lamp for Noon | Tool | power | Long Wick, Bright Idea | loot | "For places where midday needs a hand." |
| 1 | `ch1-wrasse-approved-trowel` | Wrasse-Approved Trowel | Tool | power | Light Touch, Patient | loot | "Approved is a strong word. It was looked at and not rejected." |
| 1 | `ch1-kelp-twine-belt` | Kelp Twine Belt | Garb | poise | Second Wind, Slow to Dry | loot | "Holds up trousers and, at a pinch, a conversation." |
| 1 | `ch1-kneeler-of-long-use` | Kneeler of Long Use | Charm | ward | Patient, Shared Umbrella | loot | "Has two dents in it. They are not yours yet." |
| 1 | `ch1-seed-packet-unlabeled` | Seed Packet, Unlabeled | Memento | poise | Lends a Paw, Level Head | story: `ch1-s-labels`; trader | "Plant it and find out. That is the label." |
| 1 | `ch1-graft-upper` | Graft, Upper | Charm | poise | Twin: Good Company | tie-up | "Takes, when held next to its other half." |
| 1 | `ch1-graft-lower` | Graft, Lower | Charm | poise | Twin: Good Company | tie-up | "Has roots. Lacks ambitions. See other half." |
| 2 | `ch2-complimentary-earplugs` | Complimentary Earplugs | Charm | ward | Well Padded, Steadying Hand | story: Crossroads 1, way a; trader | "First pair free. Nobody will say what the second pair is." |
| 2 | `ch2-firefly-jar-half-full` | Firefly Jar, Half Full | Tool | power | Long Wick, Bright Idea | loot | "The fireflies consider it half full. They were asked." |
| 2 | `ch2-fog-damp-shawl` | Fog-Damp Shawl | Garb | ward | Slow to Dry, Wrung Out | loot | "Never fully dry. Never fully minds." |
| 2 | `ch2-soup-ladle-of-record` | Soup Ladle of Record | Tool | power | Holds the Heat, Toasty | loot | "Has served eleven thousand bowls and one argument." |
| 2 | `ch2-reed-whistle` | Reed Whistle | Charm | poise | Has Their Ear, Quick Hands | loot | "One note. It is the right note about a third of the time." |
| 2 | `ch2-second-hand-whisper` | Second-Hand Whisper | Memento | poise | Point Taken, Has Their Ear | loot | "You did not hear this from us." |
| 2 | `ch2-tin-can-this-end` | Tin Can, This End | Memento | power | Twin: Point Taken | tie-up | "Works best with string. Works at all with string." |
| 2 | `ch2-tin-can-that-end` | Tin Can, That End | Memento | power | Twin: Point Taken | tie-up | "Somebody is on the other end. Probably." |
| 3 | `ch3-regulation-mailbag` | Regulation Mailbag | Garb | poise | Lends a Paw, Strong Back | loot | "Holds forty letters or one very good sandwich." |
| 3 | `ch3-polite-letter-opener` | Polite Letter Opener | Tool | power | Early Riser, Quick Hands | loot | "Opens envelopes. Asks first." |
| 3 | `ch3-cap-of-the-updraft` | Cap of the Updraft | Garb | ward | Quick Hands, Second Wind | story: `ch3-s-stair-of-hats` flourish; trader | "Has left three owners. Seems settled now." |
| 3 | `ch3-stamp-lightly-licked` | Stamp, Lightly Licked | Charm | power | Point Taken, Still Spinning | loot | "Still good. Mostly." |
| 3 | `ch3-windy-day-paperweight` | Windy Day Paperweight | Charm | ward | Well Padded, Steadying Hand | loot | "Its whole job is staying. It is very good at its job." |
| 3 | `ch3-bunting-offcut-scarf` | Bunting Offcut Scarf | Garb | poise | Good Company, Warm Manner | loot | "Three triangles and a knot. Festive in any wind." |
| 3 | `ch3-carbon-copy-top` | Carbon Copy, Top | Memento | poise | Twin: Early Riser | tie-up | "Says what it says." |
| 3 | `ch3-carbon-copy-under` | Carbon Copy, Under | Memento | poise | Twin: Early Riser | tie-up | "Says the same thing, slightly fainter." |

Trait ids are core's (`tr-` plus the name). If a name here is not in core when the pack is built, use the nearest
one that is; the pack never adds a trait.

### 6.10 Side errands and Tending

**Side errands** (17)

| Ch. | id | Title | Giver | Steps | XP |
|---|---|---|---|---|---|
| 0 | `ch0-q-sole-mates` | Sole Mates | an Odd Sock, settled | first, the untangling `ch0-enc-sock-drawer` if it is not done; then `both`: one partner finds the other sock, one finds whose feet they are | 30 |
| 0 | `ch0-q-biscuit-run` | Biscuit Run | Marigold Bilge | scene with check Brawn 0: haul the crate up from the quay. It is empty. She is not surprised. Gives Biscuit Tin, Empty. | 15 |
| 1 | `ch1-q-second-opinion` | A Second Opinion | Burdock, for the wrasse | `both`: each partner marks the frond they think the wrasse dislikes. It dislikes neither frond and both of you. | 30 |
| 1 | `ch1-q-night-shears` | Tool Shed | Burdock Shackle | settle 3 Limpets off the shed door, then a scene with check Brawn 1: the door itself | 20 |
| 1 | `ch1-q-form-3-g` | Form 3-G | Clover Thimble | scene with check Heart 1: talk three spines into signing Permission to Compost | 15 |
| 1 | `ch1-q-lamp-round` | Lamp Round | the lamplighter (needs `favor-lamp`) | `both`: each partner lights one side of the row | 30 |
| 1 | `ch1-q-cuttings` | Cuttings for the Ropewalk | Bosun Thistle | bring 3 spare line; "Cuttings: three. Thanks: one." | 15 |
| 2 | `ch2-q-quiet-shift` | Quiet Shift | Sedge Halyard | a scene whose option labels are one gesture each ("Nod", "Point", "Shrug"), with check Finesse 1: trim forty wicks without a word | 15 |
| 2 | `ch2-q-soup-of-record` | Soup of Record | Mallow Grommet (needs `favor-soup`) | `both`: each partner picks one word for tonight's soup; both words go on the board | 30 |
| 2 | `ch2-q-proofs` | Proofs | Tansy Fender | scene: a Company leaflet has three typos; fix all three, or leave the funniest | 15 |
| 2 | `ch2-q-lantern-round` | Lantern Round | Sedge Halyard | settle 3 Hearsays, then a scene with check Brawn 1: hoist the big lantern | 20 |
| 2 | `ch2-q-told-the-gulls` | Told the Gulls | the Gullible | `both`: each partner tells the gulls one thing; it comes back as one sentence | 30 |
| 3 | `ch3-q-second-wind` | Second Wind | Yarrow Lanyard (needs `tuesday`) | scene with check Heart 1: hold the other end of a kite line on a Tuesday | 20 |
| 3 | `ch3-q-triplicate` | Triplicate | Postmaster Hawser | scene with check Wits 2: one form, three windows, one puffin | 15 |
| 3 | `ch3-q-insufficient-address` | Insufficient Address | the Shelf of Maybe (needs `favor-shelf`) | `both`: one partner asks at the quay, one on the ferry | 30 |
| 3 | `ch3-q-unclaimed-hours` | Unclaimed Hours | Yarrow Lanyard | `both`: each partner sorts five letters into "try again" and "let rest"; the two piles are shown side by side, unscored | 30 |
| 3 | `ch3-q-parcel-of-wind` | Parcel of Wind | Barnaby Crank | settle 2 Sulks, then a scene with check Brawn 1: carry the parcel, which is heading the other way | 20 |

`both` errands never compare or score the two halves. Each half is complete on its own and the second half
adds a closing line.

A `both` errand as authored (the scene is offered to each partner; the option already taken is hidden):

```ts
scene('ch0-q-sole-mates', 'Sole Mates', { est: 70, region: 'pebble-harbor',
  alt: 'A single striped sock sits on a bollard, looking out to sea.',
  yarn: 'The heroes reunited two socks. I am told this is not usually Tender work. It was the best thing all week.' }, {
  start: [
    line('narrator', 'The Odd Sock from the net loft is sitting on a bollard. It has the look of someone on a platform.'),
    choice('half', 'either', [
      opt('sock', 'Find its pair', 'find-sock', { if: [{ flag: 'sole-sock', op: 'unset' }], set: [['sole-sock', 1]] }),
      opt('owner', 'Find the feet', 'find-owner', { if: [{ flag: 'sole-owner', op: 'unset' }], set: [['sole-owner', 1]] }),
    ]),
  ],
  'find-sock': [
    line('narrator', 'Under the ferry bench, wedged, striped the other way round: a sock with the same idea and opposite stripes.'),
    line('narrator', 'They do not rush at each other. They sit down, a small distance apart, and then less.'),
  ],
  'find-owner': [
    line('oona-tack', 'Captain Oona Tack has had cold feet since spring and has told no one. Until now. Loudly.'),
    line('narrator', 'The feet in question are large, webbed, and expecting company.'),
  ],
});
```

**Tending scenes** (12)

| Ch. | id | Title | The visit |
|---|---|---|---|
| 0 | `ch0-t-ladder` | The Ladder Is Lent Again | A new slip hangs on the chandlery hook. It names a Tuesday, and which one. |
| 0 | `ch0-t-second-coat` | Second Coat | Fennel has finished the funnel and is looking at it as if it might want a third. |
| 0 | `ch0-t-biscuits` | Biscuits Have Arrived | They have not. A crate has. Marigold mentions the tab if there is one. |
| 1 | `ch1-t-year-ten` | Year Ten | Clover has started a new notebook. The first page is blank and has been for a week. |
| 1 | `ch1-t-wrasse-notes` | The Wrasse Has Notes | It follows you along the new clear row. It appears to approve of one thing. |
| 1 | `ch1-t-first-bed` | Burdock's First Bed | Six seedlings, each with a label, each label an apology. |
| 2 | `ch2-t-two-stalls` | Soup for Two Stalls | The stalls have moved closer. There is one bench now. |
| 2 | `ch2-t-gulls` | What the Gulls Are Saying Now | They are still saying it. It has drifted. |
| 2 | `ch2-t-clear-night` | Clear Night | No fog. You can hear everything. The market finds this slightly alarming. |
| 3 | `ch3-t-reply-paid` | Reply Paid | A letter goes up to the Far Stack each morning and one comes down each night. Both by hand. |
| 3 | `ch3-t-tuesday-flight` | Tuesday Flight | Yarrow, in the air, on a Tuesday, pretending it is nothing. |
| 3 | `ch3-t-pinned` | Form 2-W in the Wild | Notes pinned all along the ledge. Most are short. One is a recipe. |

One in full (about 100 words):

```ts
scene('ch0-t-ladder', 'The Ladder Is Lent Again', { est: 55, region: 'pebble-harbor',
  alt: 'The chandlery. An empty hook where a ladder hangs, with a paper slip pinned to it.',
  yarn: 'The ladder is out on loan again. Everyone seems pleased about this, which I do not fully understand.' }, {
  start: [
    line('narrator', 'The ladder is not at the chandlery. There is a new slip on the hook.'),
    line('ch0-bramble-cleat', 'Lent to F. Bowline. Back Tuesday. I wrote which Tuesday, this time.'),
    line('ch0-bramble-cleat', 'You told me straight, so I will tell you straight. I walked it over myself.', { if: [{ flag: 'way', op: 'lt', n: 2 }] }),
    line('ch0-bramble-cleat', 'A stubborn knot, you said. It was. I walked the ladder over myself, this time.', { if: [{ flag: 'way', op: 'gte', n: 2 }] }),
    choice('ask', 'either', [
      opt('funnel', 'About the funnel', 'funnel'),
      opt('hooks', 'Count the hooks', 'hooks'),
    ]),
  ],
  funnel: [line('ch0-bramble-cleat', 'One more coat, I am told. I have stopped asking of what.')],
  hooks:  [line('narrator', 'All present. One is new, and at ladder height.'),
           line('narrator', 'Fray counts the rungs from memory. It gets a different number each time and is happy with all of them.')],
});
```

### 6.11 Short copy sets

**Lesson cards** (all twelve; each lives in its chapter's `copy.ts`)

| id | By | Title | Body |
|---|---|---|---|
| `basic` | Marigold | Pick a move | "Your basic move costs nothing. Skills cost Focus. You get one Focus a round. Do not hoard it. Do not waste it." |
| `sealed-plans` | Marigold | Seal it | "Seal your plan. Your partner seals theirs. Then both open at once. That is most of the job." |
| `marks` | Marigold | Leave a mark | "Some moves leave a mark: Soaked, Snagged, Lit and so on. A mark does nothing yet. It is a favor left for your partner." |
| `guard` | Marigold | It is winding up | "Guard halves what lands and gives you a Focus. Nobody ever regretted a Guard." |
| `rally` | Marigold | Sit down a minute | "{partner} is Frazzled and sitting down with a biscuit. Rally is Swift, costs one Focus and gets them up again. Where the biscuit came from is not your concern." |
| `fray-holds` | Fray | Fray has the other end | "Fray is holding {partner}'s end and following the Standing Orders {partner} wrote. It is doing its best. Its best is quite good." |
| `cash-in` | Thistle | Cash-in | "Mark applied: one. Cashed by the other party: plus fifty in the hundred. Cashed by the same party: nil." |
| `tether` | Thistle | Tether | "Tether: five pips, maximum. One pip each time you cash your partner's mark. Stowage: shared." |
| `splice` | Thistle | Splice | "Tether at three. One of you opens, one finishes, same round. Cost: three pips and both moves. Yield: considerable." |
| `knots` | Dabble | Loops | "Each loop wants one mark, any mark. The portrait tells you whose loop it is. Untie them all and it loses a round. I drew a diagram. It is not to scale." |
| `signals` | Dabble | Signals | "You can pin a Signal to a sealed plan. It is a hint, not a plan. In the fog you may pin two, because nobody hears anything the first time." |
| `speed-order` | Hawser | Order of dispatch | "Swift, then Steady, then Slow. In each class, Tenders before Loose Ends. A mark sent Slow will not arrive for a cash-in sent Swift. Kindly plan accordingly." |

**The Yarn** (Dabble; one `yarn` line per scene, three `recap` lines per chapter). Examples:

1. `ch0-turn`: "The harbor was tied up by a ladder. I mean around a ladder. The ladder did not do it on purpose."
2. `ch1-arrive`: "Greenhush is a garden that won. I wore my hat with the lamp on it. It was noon."
3. `ch1-turn`: "We found the old teacher's notebook. It says to cut the kelp. It has said so for eleven years. Nobody asked it."
4. `ch2-arrive`: "We met a Captain Coral Key of the Clean Brake Company, who was extremely polite at us."
5. `ch2-turn`: "The fog does not repeat what you say. It repeats what the other person was braced for. I said hello to it and it said nothing back, so I think it likes me."
6. `ch3-arrive`: "Every letter here comes back. The puffins have a form for that now. I asked for a copy and it came back."
7. `ch3-turn`: "Under all the returned letters was one that never went. I did not read it. I looked at the envelope a great deal."
8. `ch3-tieup`: "The wind turned at four bells and every letter left at once. The Postmaster did not come down until morning. Nobody has filed a form about it."

Running jokes for Dabble: Sorrel's name is spelled differently in every chapter (Coral Key in chapter 2); the
count of anything is off by one; the word "heroes" is always sincere.

**Regroup lines** (both heroes Frazzled; a line, then the encounter's hint, then another go):

- "You regroup at the Kettle. It whistles in a way that might be sympathy."
- "Biscuit, sit, breathe. The Knot is not going anywhere. That is rather its whole trouble."
- "Fray has untangled itself from both of you and is pretending that was the plan."
- "Marigold's note in the kit says: 'Again, but slower.' It has always said that."
- "Nobody is cross. The kelp is not even sure you were there."

Snarl hints: Harbor Knot, "Any mark slips a loop. If two are still tied when it lands, Guard." Overgrowth, "Each
loop has an owner. You take yours, they take theirs. If Fray has the other end, give
its Standing Orders a rule for when Knots are showing." Rumor, "In the last stretch the loops want untying in
the same round. Pin the Untying Signal so you both go at once." Return to Sender, "Watch for the flag on the
round counter. On a turned round the big one lands first, so untie a round early."

**Barnaby's shells and greetings**: chapter 0, a teapot: "Barnaby Crank. Everything you need, most of it yours
already." Chapter 1, a flowerpot: "Mind the soil. It is load-bearing." Chapter 2, a lantern: "I heard you
needed things. I may have heard wrong. Buy something anyway." Chapter 3, a mailbox: "Everything here was
returned to sender. Today I am the sender." Four greetings per chapter.

**Cache finds** (six per chapter). Examples: "A coil of line under a crate, tied in a bow by someone
optimistic." / "A jar of sea glass labeled 'for later'. It is later." / "A plank with a tide table penciled on
it. The tides are wrong. The plank is fine." / "A trowel, stuck upright in a bed, with a note: 'Back in a
minute.' The note is yellow." / "An envelope with nothing in it and your names on it. Barnaby denies
everything."

**Kettle prompts** (11, through `definePrompts`, tagged with their region: 2 Sparks for chapter 0; 2 Sparks and 1
Embers for each other chapter; no Deep Coals). They join core's deck and are answered in `rpg-campfire`. Examples:

1. Sparks, Pebble Harbor: "What is something you have borrowed for far too long?"
2. Sparks, Greenhush: "What grows best when you leave it alone? What does not?"
3. Embers, Greenhush: "What is something you are glad you let go of?"
4. Sparks, The Mutterings: "Which song lyric did you have wrong for years?"
5. Embers, The Mutterings: "What is a sentence somebody said to you that you still like?"
6. Sparks, Tin Whistle Cliffs: "What would you post to yourself, to arrive in a month?"

**Together invitations and feed lines** (`chapter.together`, `chapter.feed`). **Chapter 0:** crossroads "A
decision at the quay. It wants two votes."; snarl "The Harbor Knot is ready when you both are."; tieup "Two
ends, one rope. Pull when you are both about."; feed, snarl "The Harbor Knot is settled. A ferry was
involved."; feed, tied "Pebble Harbor is tied. The ladder is home. {star} is on the chart."
**Chapter 1:** crossroads "The Pruning Circle would like a second opinion. Two, if possible."; snarl "The Overgrowth will
keep. It is good at that."; tieup "A notebook and a pair of shears. One of you reads."; feed, snarl "The Overgrowth is
settled. Greenhush has a sky."; feed, tied "It is noon in Greenhush, at noon. {a} and {b} had a hand in it."
**Chapter 2:** crossroads "The market has a question. It has been asked twice, differently."; snarl "The Rumor is still going
round. It will come past again."; tieup "Two stalls, two sentences. Yours is ready."; feed, snarl "The Rumor is settled.
Nobody can say what it was."; feed, tied "The Mutterings can hear itself. The soup was never the problem."
**Chapter 3:** crossroads "There is a form at the counter with room for two names."; snarl "Return to Sender will be back.
That is what it does."; tieup "One of you has the wind. One of you has the letter."; feed, snarl "The wind has read its
last address."; feed, tied "Every letter left Tin Whistle Cliffs at once. One went by hand."

**Form numbers in use** (never reuse a number for a different form): 7-C Notice of Intent to Be Brave; 3-G
Permission to Compost; 9-R Acknowledgement of Non-Departure; 4 (Hawser's blotter, purpose never given); 2-W
Short Note, Pinned. Reserved for later packs: 12-B.

### 6.12 Art ids this pack refers to

The content suite checks every art id against the art kits' lists. All references go through one table in `_kit.ts`,
which returns the wanted id when it is listed and the fallback otherwise.

| Used for | Wanted id | Fallback |
|---|---|---|
| Region backdrop and island | `region-pebble-harbor`, `region-greenhush`, `region-the-mutterings`, `region-tin-whistle-cliffs` | none: in the art kit's v1 list |
| Snarl figure | `snarl-harbor-knot`, `snarl-overgrowth`, `snarl-rumor`, `snarl-return-to-sender` | none: in v1 |
| Snarl center | `center-borrowed-ladder`, `center-planting-notes`, `center-true-words`, `center-unposted-letter` | none: in v1 |
| Core cast | `npc-marigold-bilge` and the other seven | none: in v1 |
| Clover, Burdock, Samphire (urchins) | `folk-urchin-1`, `folk-urchin-2`, `folk-urchin-3` | none: in v1 |
| Mallow, Sedge (toad, frog) | `folk-frog-1`, `folk-frog-2` | none: in v1 |
| Yarrow (puffin) | `folk-puffin-1` | none: in v1 |
| The Gullible; Briar (gannet); Bramble (oystercatcher) | `folk-gull-1`; `folk-gull-2`; `folk-gull-3` | none: in v1; a named portrait is a wish for later |
| Tansy (harbor seal) | `folk-seal-1` (planned) | the NPC id, which draws the neutral islander |
| Fennel (sea turtle), the wrasse | `npc-fennel-bowline`, `npc-the-wrasse` (wishes) | the NPC id, which draws the neutral islander |
| Item icons | the item id without its `chN-` prefix | the slot's generic icon in `rpg-art` |

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

The kit calls no service and names no reward amounts beyond the Bundles below. `rpg-save` and the playing features
turn its data into rewards, notices and posts.

| Moment | What this pack declares | Who acts on it |
|---|---|---|
| Untangling, knotty, Snarl | nothing: XP is the kit's default (10, 20, 60); core loot tables, plus `chN-loot-snarl` | `rpg.finishRun` |
| Scene | `give` beats: 1 to 2 regional materials, or 1 ember salt on a sealed flourish. XP is the default 8 | `rpg.finishRun` |
| Side errand | `give.xp` 15, 20 or 30 (4.13) and at most one item or 3 materials | `rpg-quests` through `rpg.questStep` |
| Tending visit, cache, camp | the default XP; 1 regional material from a visit | `rpg.finishRun` |
| Tie-up | the chapter's Twin pair, `unlocks`, the way flag | `rpg-story`, at the knot or as the festival is read |
| Shells, Pearls, Bond XP | **nothing.** Only platform reward keys grant these, once each: joint nodes, In Sync, the pull, a tied line | `rpgMoments` in `rpg-save` |

A chapter gives the same XP, loot and story to a couple who always play apart as to one who play together, except the
kit's own +25 percent for runs both took part in. No content here is lost by playing alone, or by waiting.

**Notifications.** The pack triggers none. It supplies the invitation line that a Together card shows
(`chapter.together`). Rules for those lines: an invitation, never a debt; no time, no day, no count; readable by the
partner who has not seen the scene, so no spoiler of the Turn.

**Feed.** Two lines per chapter (`chapter.feed`): Snarl settled (weight 2) and line tied (weight 3). Written in the
past tense about the heroes, with `{a}` and `{b}` or no names at all. Never what somebody picked, never a toast's text.

**The Yarn.** One `yarn` line per scene, in Dabble's voice. `rpg-chronicle` and the recap read them.

**Stats.** None of its own. The shared counters (`rpg.nodes`, `rpg.settled`, `rpg.insync`, `rpg.chapters`) are bumped by
the features. No flag in 5.3 records which partner did something.

---

## 8. Juice and delight

The pack has no motion or sound of its own. Its delight is in what it hands to the features and in things that come
back later.

**The first thirty seconds.** Marigold's first line is ruder than expected, the form is called Notice of Intent to Be
Brave, the oath comes out "not quite together", and a piece of rope adopts you. One choice falls inside the first five
lines. `ch0-sworn-in` is the most polished scene in the pack; read it aloud before calling it done.

**After a month.** What keeps the Shallows worth returning to:

- **Things remember.** Each chapter's `way` changes the pull's framing, a festival line and a Tending visit. Smaller
  flags come back when nobody expects them: the glove, the lamp, the hat, what you told the gulls.
- **Lodgers.** The three candidates of each spare-bunk pick have a line at the Kettle in every region of this pack.
- **Running jokes**, each with a rule so that it grows instead of repeating:

| Joke | Rule |
|---|---|
| The empty biscuit tin | Mentioned at most twice a chapter. The biscuits never arrive in this pack. |
| Form numbers | A new form each chapter, the old ones still in force. The list in 6.11 is the ledger. |
| Dabble and Sorrel's name | Spelled a new wrong way in every chapter it appears. Never the same way twice. |
| Barnaby's shell | Always an object from that region, never mentioned by anyone but Barnaby. |
| "Tuesday" | Bramble's in chapter 0, Yarrow's in chapter 3. Nobody links them. A couple might. |
| Fray's opinions | Fray votes, points, wraps and leans. Fray is never explained and never speaks. |

- **Two ends.** Every pull uses the two phones differently: just pulling (0), one reads and one cuts (1), both hold
  half (2), one steadies and one walks (3).

**Hooks the features animate**, all optional:

- `RegionBackdrop` changes with the story: the ferry funnel shows after `ch0` is tied, daylight in Greenhush after `ch1`,
  a clear night after `ch2`, bunting blowing the right way after `ch3`. The art kit's `tied` state carries these.
- The Overgrowth lets in one more shaft of light per phase; The Rumor changes outline; Return to Sender slows down.
- Stage directions for sound live in the narration ("a ferry bell goes clonk"), so a line lands with the sound off.
  Scenes name no sound ids; `rpg-story` and `rpg-battle` pick from `rpgSfx`.
- The line lighting after each tie-up is `rpg-story`'s biggest moment. The two lines written for it are short on
  purpose and use no exclamation mark.

**Quiet scenes.** `ch1-s-old-bed`, `ch2-s-sorrel-tea`, `ch3-s-hawser-inkwell` and `ch3-turn` have no check and no joke at
anyone's cost. One quiet scene per full chapter keeps the rest funny.

---

## 9. Accessibility and settings

- **Nothing is timed.** No scene, check, puzzle or pull has a clock. Wind-ups count rounds, never seconds.
- **Nothing depends on sound or color.** Knots are told apart by owner portrait and position. Pull answers differ in
  meaning. The Mutterings is about mishearing, so every misheard phrase is **written out in full** on both sides; the
  chapter is entirely playable, and just as funny, without hearing anything.
- **Alt text.** Every scene has an `alt` of at most 90 characters that says who is there and what they are doing. Every
  Snarl has a look. Item and Loose End alt text comes from core.
- **Reading load.** Lines stay under 220 characters and mostly under 140, one thought each. A scene is at most 14 beats
  on a path and can be left and resumed at any line. Hints and lesson cards are literal, with no wordplay in the part
  that carries the instruction.
- **Plain words for rules.** A condition, card or hint says exactly what happens, with the number where there is one.
- **Screen readers.** Speakers are named by data, never only by a portrait. Stage directions are complete sentences.
  No meaning sits in punctuation, capitals or spacing.
- **Comfort.** PG throughout. Troubles are small and local; nobody is cruel, ill or grieving. No alcohol, religion,
  money worries, family structure, bodies or real places. The unposted letter is never opened.
- **Heroes and players.** No pronouns, no assumptions about who they are to each other in the fiction.
- **Settings.** None of its own. Campaign tuning (gentler, standard, knottier), typewriter, quick reveals and reduced
  motion belong to the kits and apply unchanged. The pack defines no difficulty of its own.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs rpg-pack-shallows` is clean: types, unit tests, content suite.
2. The default export is a `ChapterPack[]` in index order, and every exported chapter is complete. At the least
   chapters 0 and 1 are exported (must-have); 2 and 3 follow.
3. `validateAll` returns `[]` with the merged lock, the art lists and this pack's `lint-allow.json`; every allow entry has
   a written reason and none is stale.
4. Each chapter loads **alone**: `buildIndex(core, [chapter])` resolves every reference, and all four together build
   without a duplicate id.
5. Counts match 6.1 exactly for every exported chapter.
6. `balanceGate` with 500 seeds is `ok` for every encounter at its authored level, and within 10 points of its settled
   band one level either side.
7. Every Snarl wind-up can be untied by **all 21 Calling pairs** at the Snarl's level with default loadouts, before it
   lands, in at least 60 percent of simulated wind-ups; and in every Snarl's runs at least one full untie and at least
   one landed wind-up occur, so the test is not vacuous.
8. The safety invariants in 4.4 hold for every encounter and every payload.
9. `mapGate` with 1,000 seeds per region and expedition reports zero fallbacks; both hand-made maps per region pass
   `validateMap`; every path of every chapter meets its pinned scenes in order.
10. Every scene can be walked from `start` to an end through every option and every check band; no option set is ever
    empty; both ways of each Crossroads reach the scene's last section.
11. Every check delivers the scene's fact in all bands: the flag or line named in section 6 is set or shown on each.
12. Every flag in 5.3 is written and read, and no main-path scene, node or chapter needs any flag to be set.
13. Each pull puzzle has exactly one right answer, a `wrong` line for each other answer, and a clue that contains or
    plainly implies the answer; no end is asked two things in one step.
14. The Crossroads rule in 4.10 holds: four options at most, two of them plain, all four Traits used across a full
    chapter's two Crossroads, six Calling lines in `hands`, labels at most 18 characters.
15. Words per chapter are inside 4.15, and each chapter's compiled JSON is at most 40 KB gzipped.
16. No `give` or table in the pack mentions Shells or Pearls, and no string names the partner who is away, a day count or
    a time.
17. **Two phones, chapter 0** (once `rpg-hub`, `rpg-story`, `rpg-battle` and `rpg-expedition` exist; result noted in the
    README): A and B sign the roster and both see the same swear-in with their own two hero names in the oath. They
    settle the threads and socks, vote for different Settle-in scenes and get one, meet the Kettle, seal different
    Crossroads options and see both open together. In the Knot's second phase each phone shows one loop that only its
    own hero can slip. They pull one end each; the line lights on both phones; each Kitbag holds one Rung.
18. **Two phones, one away:** B closes the app after the swear-in. A plays to the Crossroads with Fray, seals early, and
    sees the chapter's own invitation line with no time on it. With B marked Ashore, A continues at once and settles the
    Knot with Fray slipping B's loop. A finishes one end of the pull and leaves; B opens the tie-up later, pulls the other
    end, and the line lights. Both heroes have the same XP and the same items, and no line anywhere mentioned B's absence.
19. **Two phones, chapter 1 pull:** the clue "Take the tall ones first" shows only at the notebook end and the question only
    at the shears end; a wrong answer shows its line and costs nothing; in step 3 the roles are swapped.
20. Read-through: one person reads each finished chapter start to finish in the bench or `rpg-story`'s dev route. No scene
    runs over its time in 4.10, nobody states the moral, and at least one line per scene is funny out loud (quiet scenes
    excepted).

---

## 11. Build notes

### 11.1 Size and order

Size **L**: about 2,600 lines of typed data and 21,000 words of copy. Copy is the cost; there is almost no logic.
Ship after each step, since each leaves the pack valid:

1. `_kit.ts`, tests, and **chapter 0 complete**. Export `[ch0]`. This is the domain's first vertical slice.
2. **Chapter 1 complete.** Export `[ch0, ch1]`. This is the must-have line.
3. Chapter 2, then chapter 3.

Within a chapter, write in this order: `region` and `encounters` (run both gates before writing any prose), `snarl`,
beat scenes, tie-up and pull, node scenes, camp and banter, errands, Tending, short copy. A chapter that is not
complete stays out of the export. Never export a partial chapter.

### 11.2 Files

```
src/kits/rpg-pack-shallows/
  index.ts             default export                                                     (~12 lines)
  _kit.ts              constructors, extras types, art table, exchange expansion          (~220)
  ch0/index.ts         definePack call                                                    (~40)
  ch0/region.ts        chapter, region, rules, condition, fallback maps, trader, cache    (~90)
  ch0/encounters.ts    encounters, Snarl, moves, pull                                     (~90)
  ch0/beats.ts         swear-in, quay, two Settle-in scenes, Turn, tie-up                 (~170)
  ch0/life.ts          camp, banter, errands, Tending, prompts                            (~130)
  ch0/copy.ts          items, NPCs, lessons, loot, feed, recap, regroup, lines            (~90)
  ch1/ ch2/ ch3/       the same files plus nodes.ts (8 node scenes, ~200)                 (~600 each)
  content.test.ts      the shared suite and gates
  pack.test.ts         this pack's invariants (11.3)
  ids.lock.json  lint-allow.json
  README.md            what shipped, final encounter weights, fallbacks used from 3.5
```

A sharded `import()` per chapter is not needed in v1: `rpg-content` loads the pack as one lazy chunk, about 120 to 160
KB gzipped at the ceiling. If that proves slow on a phone, ask `rpg-content` for a glob one level deeper.

### 11.3 Pure units to test

| Unit | Asserts |
|---|---|
| `scene`, `opt`, `check` | compiled sections in order, `start` first; `set` tuples become objects; duplicate or missing beat ids throw |
| `exchange` | one exchange with neither side set; each variant swaps exactly one line; `pickBanter` returns the variant for a hero with that Temperament and the base otherwise |
| `crossroads` | rejects more than 4 options, a missing way, a label over 18 characters, a `together` that is not set |
| `pull` | checklist 13; `ends` and `beats` filled for the plain engine shape |
| art table | returns the wanted id when listed, else the fallback |
| walk | checklist 10 to 12, by exhaustive walk of every scene over options and bands, with facts both unset and set |
| weights | Tangle weight per encounter equals the number in section 6 and fits 4.4; at most one Clinger |
| Snarls | checklist 7 and 8, with `startBattle` and `resolveRound` and core's `baselinePlans` policy; once more with `echoAction` in one seat |
| quantities, words, size | checklist 5 and 15 |
| text | the pack-local deny list; running-joke ledger: no form number used for two names |

### 11.4 Risks

| Risk | Mitigation |
|---|---|
| Kits move while the pack is written | All construction goes through `_kit.ts`; extras are optional; every request in 3.5 has a fallback |
| Chapter 0's numbers scare a new couple | The gate band is 96 to 100 percent; Home Waters softens every hit; the Knot is scaled |
| Tier-4 finales at level 5 to 7 are too hard | Weight 3.5 to 5.1 is a budget, not a promise: drop the helper first, then swap the finale for a tier 3 with a helper, and record it in the README |
| Volume of prose, thin jokes by chapter 3 | Ship chapter by chapter; use the lean cut below; no line is written to fill a quota |
| A message creeps in | Checklist 20; in review, delete any line a character says about what two people need |
| Two packs share a character name | Request M1 |

### 11.5 v1 and later

**v1:** chapters 0 and 1 in full (must-have), then 2 and 3 in full.

**Lean cut** for chapters 2 and 3, only if time runs out: 6 node scenes, 4 vignettes plus the lodger lines, 5 banter
exchanges, 3 side errands, 2 Tending scenes, no Kettle prompts. The counts test then reads the lean row for that chapter.
Beats, Crossroads, Snarl, pull, festival, encounters and items are never cut. List the ids left out in the README; they
stay reserved.

**Later:**

- Knotty nodes on free rows and a "knottier" replay of each region, from the same definitions.
- Regional Ropewalk errands (one per island) and regional Odd Jobs.
- A Storied two-key recipe per island beyond core's four: the finished funnel, a pruning calendar, a lantern for two stalls.
- Origin and Path variants of Crossroads lines, on the pattern of the Calling lines.
- Portraits for Bramble, Fennel, Tansy, Briar and the wrasse.
- Second Tending visits after the finale, when the bunk has a longtime lodger.
- Marked-up "director's" pages for scenes a couple has seen both ways.
