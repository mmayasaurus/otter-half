# `rpg-pack-shallows` — Pack: The Shallows (chapters 0 to 3)

| | |
|---|---|
| Kind | kit (content only) |
| Path | `src/kits/rpg-pack-shallows/` |
| Size | L (about 2,600 lines of typed data, about 21,000 words of copy) |
| Priority | 1 (chapter 0 is the domain's first vertical slice) |
| Depends on | `rpg-engine` (types only), `rpg-content` (`definePack`, `manifest`, `CORE_IDS`, test entry) |
| Read first | `docs/BRIEF.md`, `docs/specs/rpg/_overview.md` (sections 2, 4, 5.1, 5.2, 8) |

Words used here follow the overview's binding vocabulary (Tender, Loose End, Snarl, Untangling, Poise, Tangle,
Mark, Tether, Splice, Knot, Signal, Kettle stop, the Yarn, Mooring Festival).

---

## 1. Summary and fantasy

The Shallows is the first third of **The Gentle Latitudes**: four islands, four troubles, and the stretch of the
story in which two new Tenders stop being strangers to the sea. The pack holds everything written and tuned for
chapters 0 to 3: the scenes, the choices, the Loose Ends and four Snarls, the Kettle-stop vignettes, the side
errands, the festivals and the regional gear. It contains **no logic**. Every rule lives in `rpg-engine`; every
screen lives in a feature. This kit is data that passes the `rpg-content` test suite and balance gate.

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
| `line` beats | Either partner taps to advance; both phones stay on the same beat. | The present partner reads alone. The absent partner can re-read the scene from the Yarn. | run document compare-and-set on `scene.at` |
| `choice` with `lead: 'alternate'` | The lead's phone shows the options. The other phone shows "{lead} is choosing" and the options greyed. Lead swaps at each such beat. | The present partner leads every time. | run document |
| `check` | Both see each hero's odds. Either taps "I will try". The other may lend a paw (3 dice, keep 2). The dice roll on both phones. | The present partner attempts with their own hero, or lets the absent hero try with that hero's Trait (no paw from an absent partner). | run document; keyed roll |
| `spotlight` | Shown on both phones, credited to the hero whose Trait opened it. | Shown if either hero qualifies; the absent hero can still earn the spotlight. | none |
| `crossroads` (always `together: true` in this pack) | Each seals one option. The partner sees only "sealed". Both open together. Same way: In Sync. Different ways: the Sway holder wins and Sway passes. | Waits up to 24 hours (rule R9), then the present partner's choice stands and Fray "votes with the rope". No Sway changes hands. | courtesy seals `rpg-save.seals/{runId}.{beatId}.{memberId}` |
| Snarl | A Together moment. Knot patterns split the work between hero A and hero B. | Waits per R9, then Fray holds the other end. Fray can untie its own Knots. | as untangling |
| `pull` (two-ended) | Each takes one end. Clues appear on one phone and the question on the other, so they talk. Three heaves. | Each end can be done at a different time; the line lights when the second end is pulled. After the R9 wait Fray takes the other end. | run document compare-and-set per end; channel only for the live heave pulse |
| `toast`, `name` (star), `pick` (spare bunk) | Sealed pair: each writes or picks, both reveal. | The present partner seals theirs; the scene closes; the partner adds theirs later from the Yarn. Nothing is lost. | courtesy seals |
| `banter` | Same lines on both phones, in the two heroes' voices. | Same. In fiction both heroes are always there; only a player is away. | none |
| Side errands, Tending | Halves can be done in any order by either partner. | Fully playable; "both" steps wait for the partner's half with no timer. | `rpg-save.quests/{questId}` |

Rules the content follows so that this holds:

- **No content is gated on the partner being online**, except the three Together moments per chapter (two
  Crossroads and the Snarl with its tie-up), which follow R9.
- **Heroes are always both present in the story.** No line says or implies that a hero is absent, and no line
  mentions how long anyone has been away.
- **Nothing is private.** This pack uses no private documents: it has no Deep Coals prompts and no `unsaid` beat.
- **Nothing on a realtime channel matters.** A pull played live shows a shared heave pulse; the state is in the
  run document.

---

## 3. Public API

### 3.1 The export

```ts
// src/kits/rpg-pack-shallows/index.ts
import type { ChapterPack } from '@/kits/rpg-engine';
import { definePack } from '@/kits/rpg-content';
import { ch0 } from './ch0';
import { ch1 } from './ch1';
import { ch2 } from './ch2';
import { ch3 } from './ch3';
import { shared } from './shared';            // roster, moves and loot tables used by more than one chapter

const packs: ChapterPack[] = [ch0, ch1, ch2, ch3].map((c) => definePack({ ...c, ...merge(shared, c) }));
export default packs;                          // the only runtime export
```

- **Default export:** `ChapterPack[]`, ordered by chapter index. The array holds **only finished chapters**. A
  chapter that does not yet pass the whole suite is left out of the array (its file may exist), so
  `hasChapter()` stays false for it and the hub shows it as "not charted yet".
- **No named runtime exports.** No React, no SDK, no `@/core/*` import. The only imports are types from
  `rpg-engine` and `definePack`, `manifest` and `CORE_IDS` from `rpg-content`.
- **Shared definitions** (the 14 Loose Ends, foe moves, three family loot tables) are defined once in
  `shared/` and attached to the lowest-index chapter that uses them, so that loading chapter 2 alone still
  resolves a Limpet. `merge` is a ten-line pure helper in `_kit.ts` that copies a shared definition into every
  chapter that references it and nothing else; `rpg-content` de-duplicates by id when it builds the index. If
  `validateAll` reports duplicate ids across chapters of one pack, attach each shared definition to its
  first chapter only and declare `needs: ['ch1']`-style prerequisites (chapters are always loaded in order).

### 3.2 Usage (by features, through `rpg-content`; nothing imports this kit directly)

```ts
import { loadChapter, useContent } from '@/kits/rpg-content';

const pack = await loadChapter('ch0');                    // lazy chunk, cached by the service worker
const { index, status } = useContent(['ch0']);            // in a component
const scene = index!.scene('c0-sworn-in');
const enc   = index!.encounter('c0-enc-loose-threads');
const knot  = index!.snarl('the-harbor-knot');
```

The registry in `rpg-content` discovers the pack with `import.meta.glob('../rpg-pack-*/index.ts')`.

### 3.3 The test entry (never imported at runtime)

```ts
// src/kits/rpg-pack-shallows/pack.test.ts
import packs from './index';
import { loadCore } from '@/kits/rpg-content';
import { validateAll, balanceGate, lintText } from '@/kits/rpg-content/testing';
import { buildIndex } from '@/kits/rpg-engine';
```

`pack.test.ts` runs the shared suite and the pack's own invariants (section 10). It may import `node:zlib`
to measure the gzipped size of each chapter.

### 3.4 Shapes this spec assumes

`rpg-engine` owns every content type and its `types.ts` is authoritative. The overview gives exact sketches for
`Beat`, `EncounterDef`, `SnarlDef`, `LooseEndDef`, `SkillDef`, `Effect`, `Order`, `Cond`, `MapNode`. The shapes
below are the ones it names but does not spell out. This spec writes content against them. **All construction
goes through `_kit.ts`** (tiny pure constructors: `scene()`, `line()`, `opt()`, `check()`, `enc()`, `pin()`,
`snarl()`, `pull()`, `item()`), so a field that differs in the real types is fixed in one file.

```ts
// what definePack receives for one chapter
interface ChapterPackInput {
  chapter: ChapterDef; region: RegionDef; conditions: ConditionDef[];
  npcs: NpcDef[]; looseEnds: LooseEndDef[]; moves: SkillDef[] /* foe moves */; snarls: SnarlDef[];
  encounters: EncounterDef[]; scenes: SceneDef[]; banter: BanterSetDef[]; camps: CampDef[];
  quests: QuestDef[]; tending: TendingDef[]; items: ItemBaseDef[]; lootTables: LootTableDef[];
  traders: TraderDef[]; caches: CacheDef[]; pickLists: PickListDef[]; lessons: LessonDef[];
  lines: Record<Id, string>;                 // every lineId used by 'say' events, Snarl phases, lessons
}

interface ChapterDef {
  id: Id; index: number; title: string; regionId: Id; levels: [number, number];
  prologue?: Id;                              // chapter 0 only: scene played when the campaign leaves 'prologue'
  expeditions: ExpeditionPlan[];              // 1 for chapter 0, 4 for chapters 1 to 3
  beats: { arrive: Id; settle: Id[]; turn: Id; plan?: Id; tieup: Id };
  snarlId: Id; campId: Id; traderId: Id; cacheId: Id; questIds: Id[]; tendingIds: Id[];
  festival: { oona: string; toast: string; star: string; pickListId: Id };
  unlocks: Id[];                              // campaign switches set when the line is tied, e.g. 'waymarks'
  lessons: Record<Id /* encounter or snarl id */, Id[] /* lesson ids */>;
  together: { crossroads: string; snarl: string; tieup: string };   // the invitation line on TogetherCard
  feed: { snarl: string; tied: string };      // activity-feed lines
  recap: [string, string, string];            // "the Yarn so far", in Dabble's voice
  regroup: { lines: string[]; hints: Record<Id, string> };          // both Frazzled: a line, then a hint
}

interface ExpeditionPlan { index: number; kind: 'story' | 'short'; title: string; level: number;
  pins: PinDef[]; pool: { untangle: Id[]; scene: Id[] } }
interface PinDef { row: number; lanes?: (0 | 1 | 2)[]; kind: NodeKind; defId: Id; together?: boolean;
  then?: { kind: NodeKind; defId: Id } }      // a follow-up that opens at once in the same row, costs no Step

interface RegionDef { id: Id; name: string; paletteId: Id; blurb: string; conditionId: Id; rules: RegionRules }
interface RegionRules { lanes: 3; rows: 5 | 9; nodesPerRow: [number, number];
  weights: Partial<Record<NodeKind, number>>;  // free rows only
  minPerExpedition: Partial<Record<NodeKind, number>>; maxPerExpedition: Partial<Record<NodeKind, number>>;
  noRepeatOnPath: NodeKind[];                  // kinds that may not appear on consecutive rows of one path
  fallbacks: FallbackLayout[] }                // hand-made layouts: rows of lane kinds, section 4.3
type FallbackLayout = { rows: (NodeKind | null)[][] };

interface ConditionDef { id: Id; name: string; desc: string; icon: Id; mods: ConditionMod[] }
type ConditionMod =                            // the four this pack needs (request E1)
  | { k: 'foeHitPct'; value: number } | { k: 'markTurns'; delta: number }
  | { k: 'signalsPerPlan'; value: number } | { k: 'reverseOrderEvery'; n: number };

interface SceneDef { id: Id; title: string; regionId: Id; est: number /* seconds */; alt: string;
  start: Id; passages: Record<Id, Beat[]>; yarn: string; tags?: string[] }
// A passage that ends without 'goto', 'choice', 'crossroads' or 'check' ends the scene.
interface Option { id: Id; label: string; to: Id; way?: 'a' | 'b'; if?: FlagCond[]; tag?: string;
  needs?: { topTrait: TraitId } | { calling: CallingId }; set?: [flag: string, n: number][] }
interface FlagCond { flag: string; op: 'set' | 'unset' | 'gte' | 'lt'; n?: number }

interface KnotPattern { first: number; every: number; lead: number; payload: Id /* move id */;
  knots: { from: 'a' | 'b' | 'either'; pick: 0 | 1 | 'any' }[]; sameRound?: boolean }
interface PullDef { id: Id; title: string; intro: string; ends: [PullEnd, PullEnd]; steps: [PullStep, PullStep, PullStep];
  done: string; fray: string /* line when Fray takes an end */ }
interface PullEnd { label: string; beside: Id /* npc id */; blurb: string }
interface PullStep { heave: string; puzzles?: PullPuzzle[] /* at most one per asked end */ }
interface PullPuzzle { clueTo: 0 | 1; clue: string; askedOf: 0 | 1; prompt: string;
  options: { id: Id; label: string }[]; right: Id; wrong: Record<Id, string> }

interface BanterSetDef { id: Id; exchanges: { id: Id; lines: { who: 'p' | 'q'; text: string; by?: Record<Id /* temperament */, string> }[] }[] }
interface CampDef { id: Id; regionId: Id; vignettes: { id: Id; text: string; if?: FlagCond[]; withGuest?: Id }[]; banterSetId: Id }
interface QuestDef { id: Id; chapterId: Id; title: string; giver: Id; requires: FlagCond[]; blurb: string;
  steps: { id: Id; text: string; goal: { k: 'scene'; sceneId: Id } | { k: 'settle'; looseEndId: Id; n: number }
    | { k: 'both'; sceneId: Id } | { k: 'bring'; materialId: Id; n: number } }[];
  xp: number; bundle?: Bundle }
interface TendingDef { id: Id; chapterId: Id; sceneId: Id; weight: number; requires?: FlagCond[] }
interface TraderDef { id: Id; npcId: Id; shell: string; greetings: string[];
  stock: { baseId?: Id; materialId?: Id; n?: number; price: 'small' | 'medium' | 'large'; limit: number }[] }
interface CacheDef { id: Id; lootTableId: Id; finds: string[] }
interface PickListDef { id: Id; title: string; options: { id: Id; label: string; blurb: string }[] }
interface LessonDef { id: Id; title: string; body: string; by: Id /* npc id or 'fray' */;
  trigger: 'battle-start' | 'round-2' | 'wind-up' | 'frazzle' | 'solo' | 'tether-3' | 'knots-show' | 'plan-open' }
```

Reserved speakers for `line.who`: `narr` (stage direction), an NPC id, or `p` / `q` (hero slots: `p` is the
hero of the partner who opened the run, `q` the other; the same on both phones). Name tokens, resolved by
`fmt` from `rpg-ui`: `{p}`, `{q}`, `{hero}` (the hero attempting the current check), `{other}`, `{lead}`,
`{star}`. Heroes are never referred to by pronoun.

### 3.5 Requests to sibling modules

These are the points where this pack leans on something the overview does not spell out. Each has a fallback so
the pack is never blocked.

| # | To | Request | Fallback if refused |
|---|---|---|---|
| E1 | `rpg-engine` | `ConditionDef.mods` supports the four mods in 3.4. | Swap the condition for the nearest mod the engine does offer and rewrite `desc` so it states exactly what happens. A condition's text never promises a rule the engine does not apply. |
| E2 | `rpg-engine` | `KnotPattern` is party-relative (`from`, `pick`), materialised to real marks at `startBattle` from the heroes' **equipped** skills: `pick: 0` is the first mark that hero can apply, `pick: 1` a different one if the hero has one equipped, else the same. | Author every Knot as `{ need: 'any', by: 'a' | 'b' | 'either' }`. Never author a literal mark: some of the 21 Calling pairs could not untie it. |
| E3 | `rpg-engine` | `KnotPattern.sameRound` (used once, The Rumor phase 3): Knots untied in different rounds re-tie. | Drop the flag; phase 3 keeps two plain Knots. |
| E4 | `rpg-engine` | `SnarlDef.scale?: { tanglePct: number; hitPct: number }` (used once, The Harbor Knot: 60 and 85). | Omit; the Harbor Knot's band becomes rounds 9 to 12 and the encounter level drops to 1. |
| E5 | `rpg-engine`, `rpg-content` | Packs may define foe moves (`moves: SkillDef[]`, `calling` omitted) built only from the 16 frozen `Effect` ops. | Map each move in 4.6 to the nearest core foe move. |
| X1 | `rpg-engine` map generator, `rpg-expedition` | `PinDef.then`: a follow-up node chained in the same row. | Materialise the pin with the tag `then:<kind>:<defId>` on the `MapNode` (the `tags` field exists); `rpg-expedition` opens the tagged run when the first finishes. |
| X2 | `rpg-story` | `Option.way` decides In Sync (two different options with the same way count as alike), and `Option.needs` hides an option from a hero who does not qualify. | In Sync by option id; gated options are then written as `spotlight` beats inside each way instead. |
| X3 | `rpg-story` | Plays `PullDef` as in 4.8. | A pull with no `puzzles` (three heaves each) is the minimum; the puzzles become one `choice` beat before the pull. |
| X4 | `rpg-battle` | Shows `LessonDef` cards from `chapter.lessons` on their trigger, once per couple. | Lessons become `line` beats in the preceding scene. |
| C1 | `rpg-content` | `manifest.chapters` uses ids `ch0`..`ch3` and region ids `pebble-harbor`, `greenhush`, `the-mutterings`, `tin-whistle-cliffs`. | The pack reads ids from `manifest` in `ids.ts`; the manifest wins. Scene and encounter id prefixes (`c0-` ..) do not depend on it. |
| A1 | `rpg-art`, `rpg-art-world` | The art ids in 6.12 exist in `ART_IDS` / `WORLD_ART_IDS`. | Each definition falls back to the generic id named in 6.12. |

---

## 4. Rules and mechanics

The pack applies rules; it does not make them. This section is the authoring rulebook: structure, numbers and
limits the content has to meet. Everything numeric about heroes, hits, XP and loot rolls comes from the
overview's section 2.4 and is tuned only in `rpg-engine`. **The pack tunes exactly four things:** which foes
stand in an encounter, the powers of the foe moves in 4.6, Knot patterns, and check difficulties.

### 4.1 Chapter shape: four beats

| Beat | Chapters 1 to 3 | Chapter 0 |
|---|---|---|
| **Arrive** (see the trouble) | scene pinned at row 0 of expedition 1 | the prologue scene, played once when both heroes exist |
| **Settle in** (help locals, meet the family, Crossroads 1) | scene pinned at row 0 of expedition 2, `together` | one of two scenes at row 1 (a route vote picks which) |
| **The Turn** (it is not what it looked like) | scene chained after the finale of expedition 3 | scene chained after the Kettle stop at row 3, holds chapter 0's one Crossroads |
| **Tie up** | part 1, "the plan": scene pinned at row 0 of expedition 4, Crossroads 2, `together`. Part 2: the tie-up scene chained after the Snarl | the tie-up scene chained after the Snarl |

Chapter 0 is deliberately small: one expedition, one Crossroads, three battles, about 25 minutes for two
people reading everything.

### 4.2 Expedition plans

**Chapter 0** (`kind: 'short'`, rows 0 to 4, every node pinned, no generation):

| Row | Lane | Kind | Definition | Notes |
|---|---|---|---|---|
| — | — | prologue | `c0-sworn-in` | Arrive. Free. Sets `campaign.phase` to `chapter` when finished. |
| 0 | 1 | untangle | `c0-enc-loose-threads` | lessons `basic`, `sealed-plans` |
| 1 | 0 | scene | `c0-chandlery` | Settle in, variant A. The first route vote chooses between these two. |
| 1 | 2 | scene | `c0-ferry-queue` | Settle in, variant B |
| 2 | 1 | untangle | `c0-enc-sock-drawer` | lesson `marks` |
| 3 | 1 | camp | `c0-camp`, then scene `c0-turn` (`together`) | the Kettle arrives; The Turn and the Crossroads |
| 4 | 1 | snarl | `c0-enc-harbor-knot` (`together`), then tieup `c0-tieup` | lessons `guard`, `rally` |

**Chapters 1 to 3** (`kind: 'story'`, rows 0 to 8). `N` is the chapter number.

| Expedition | Row 0 (pinned, lane 1) | Row 1 | Row 4 | Row 8 finale | Chained after the finale |
|---|---|---|---|---|---|
| 1 | scene `cN-arrive` | pinned untangle carrying the chapter's first lesson | camp `cN-camp` | knotty K1 | — |
| 2 | scene `cN-settle` (`together`) | chapter 1 only: pinned `c1-enc-splice-school` | camp | knotty K2 | — |
| 3 | one pinned node scene (named per chapter in section 6) | free | camp | knotty K3 | scene `cN-turn` |
| 4 | scene `cN-plan` (`together`) | free | camp | snarl (`together`) | tieup `cN-tieup` |

- Free rows are 1 to 3 and 5 to 7. Rows 0, 4 and 8 hold one node in lane 1, so every path passes them.
- **Untangling pools** climb through the chapter. With the eight untanglings numbered U1 to U8 by level:
  expedition 1 draws from U1 to U3, expedition 2 from U2 to U5, expedition 3 from U4 to U7, expedition 4 from
  U5 to U8. No encounter repeats inside one expedition.
- **Scene pool:** the seven unpinned node scenes of the chapter. Draw without repeats inside an expedition and,
  where the generator is given the list of scenes already played, unplayed scenes first across the chapter.
- Knotty untanglings appear only as finales in v1.
- A chained node (`then`) costs no Step and opens straight after the node before it. If the couple leaves in
  between, it is the next node on the map.

### 4.3 Region map rules

| Region | Rows | Nodes per free row | Weights on free rows | Per expedition | Flavor |
|---|---|---|---|---|---|
| `pebble-harbor` | 5 | fixed | none (all pinned) | — | a harbor you can see end to end |
| `greenhush` | 9 | 2 to 3 | untangle 56, scene 20, cache 16, trader 8 | cache at least 2, trader at most 1 | things get lost in the kelp |
| `the-mutterings` | 9 | exactly 2 | untangle 50, scene 28, cache 10, trader 12 | scene at least 3, trader at most 1 | two causeways through the fog, plenty of talk |
| `tin-whistle-cliffs` | 9 | 3 on rows 1 to 3, 2 to 3 on rows 5 to 7 | untangle 54, scene 20, cache 10, trader 16 | trader at least 1 and at most 2 | wide ledges, a post-office counter on most of them |

Rules for all three nine-row regions:

- `untanglePerPath: [3, 5]`: every path from row 0 to row 8 passes 3 to 5 untangle nodes in free rows.
- `noRepeatOnPath: ['scene', 'cache', 'trader']`: none of these appears on two consecutive rows of one path.
- Row 1 always holds at least one untangle node (where row 1 is pinned it holds only the pin).
- Each region supplies **two hand-made fallback layouts**. The content suite's 1,000 seeds per region have to
  produce valid maps with zero fallbacks; the fallbacks exist for safety only. Example (Greenhush, fallback 1;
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

`EncounterDef.level` is the authored level. Every foe in an encounter takes the encounter's level. If
`rpg-save` adjusts `run.level` toward the party's level, the bands below also hold at one level either side
(the pack test runs the gate at `level - 1`, `level` and `level + 1`).

**Tangle weight** of an encounter is the sum of its foes' archetype multipliers (plain 1.0, bruiser 1.6,
slippery 0.6, knotty 2.5). It is the one number an author budgets:

| Node kind | Foes | Tangle weight | `band.settledPct` | `band.rounds` |
|---|---|---|---|---|
| chapter 0 untangle | 2 | 1.6 to 2.2 | 98 to 100 | 2 to 5 |
| untangle | 2 or 3 | 2.0 to 3.2 | 93 to 100 | 3 to 5 |
| knotty | 1 knotty archetype plus 1 or 2 others | 3.5 to 5.2 | 82 to 98 | 6 to 8 |
| Snarl | the Snarl plus at most 1 other | Snarl plus at most 1.0 | 70 to 95 | 9 to 12 |
| The Harbor Knot | the Snarl alone | scaled (request E4) | 96 to 100 | 6 to 9 |

Safety invariants (tested, section 10): at the authored level, the strongest moves of all foes in an encounter
landing on one unguarded baseline hero in one round total at most 60 percent of that hero's Poise; a Snarl's
wind-up payload on an unguarded baseline hero is at most 45 percent. Nothing in this pack can take a hero from
full Poise to Frazzled in one round.

### 4.5 The Shallows roster: 14 Loose Ends from five core families

Families, their base shapes and their signature behaviors are core. This pack defines the members below.
**Before defining one, look in the core pack: if core already ships that id, reference it and do not define it
again.** Family order follows the brief: Frays and Left-Behinds first, then Clingers, Murmurs, Squalls.

| id | Name | Family | Tier | Archetype | Behaviors | First seen |
|---|---|---|---|---|---|---|
| `fray-bit` | Fray-Bit | frays | 1 | plain | none (too small to tie anything yet) | ch. 0 |
| `kink` | Kink | frays | 2 | bruiser | `repeat-lock` | ch. 1 |
| `tangle` | Tangle | frays | 3 | knotty | `repeat-lock` | ch. 1 finale |
| `odd-sock` | Odd Sock | left-behinds | 1 | slippery | `flees-unless-cornered` | ch. 0 |
| `lone-mitten` | Lone Mitten | left-behinds | 2 | slippery | `flees-unless-cornered` | ch. 1 |
| `key-to-nothing` | Key to Nothing | left-behinds | 3 | knotty | `flees-unless-cornered` | ch. 3 finale |
| `limpet` | Limpet | clingers | 1 | plain | `cling` | ch. 1 |
| `old-habit` | Old Habit | clingers | 2 | knotty | `cling` | ch. 1 finale |
| `hanger-on` | Hanger-On | clingers | 3 | bruiser | `cling` | ch. 2 |
| `hearsay` | Hearsay | murmurs | 1 | slippery | `mimic` | ch. 2 |
| `half-truth` | Half-Truth | murmurs | 2 | knotty | `mimic` | ch. 2 finale |
| `sulk` | Sulk | squalls | 1 | plain | `weather` | ch. 3 |
| `huff` | Huff | squalls | 2 | bruiser | `weather` | ch. 3 |
| `cold-snap` | Cold Snap | squalls | 3 | knotty | `weather` | ch. 3 finale |

- `becomes` is the family default from core (Frays: spare line; Left-Behinds: a return-to-owner token;
  Clingers: a sturdy patch; Murmurs: a true piece of gossip; Squalls: a fair-weather token).
- `lootTableId`: `sh-loot-small` for tier 1, `sh-loot-mid` for tiers 2 and 3 that are not knotty,
  `sh-loot-knotty` for the knotty archetype (4.14).
- `art`: the def id; fallback is the family's base shape at that tier.
- The mascot **Fray** is a cast member (`fray`), not a member of the Frays family. Copy never calls a hostile
  Loose End "Fray".

### 4.6 Foe moves and default AI

Foe moves are `SkillDef`s without a Calling, built only from the frozen `Effect` ops. For a foe, target `foe`
means one hero and `allFoes` means both. Reuse an identical core move if one exists; otherwise define these
with the `sh-` prefix. Powers are starting values for the balance gate.

| id | Name shown in intents | Speed | Focus cost | Target | Effects |
|---|---|---|---|---|---|
| `sh-nip` | Tug | steady | 0 | one hero | `hit 100` |
| `sh-yank` | Yank | slow | 2 | one hero | `hit 170` |
| `sh-brace` | Dig In | swift | 1 | self | `cover 60, 1 turn` |
| `sh-scatter` | Kerfuffle | steady | 1 | both heroes | `hit 60` |
| `sh-knot-heave` | Heave | slow | 0 | both heroes | `hit 150` (Harbor Knot payload) |
| `sh-growth-thicken` | Thicken | swift | 2 | self | `cover 90, 2 turns` |
| `sh-growth-sweep` | Sweep | steady | 0 | both heroes | `hit 70` |
| `sh-growth-canopy` | Close Over | slow | 0 | both heroes | `hit 200` (Overgrowth payload) |
| `sh-rumor-grow` | Grow in the Telling | swift | 2 | self | `cover 100, 2 turns` |
| `sh-rumor-round` | Go Round | slow | 0 | both heroes | `hit 200` (Rumor payload) |
| `sh-sender-flurry` | Flurry | swift | 1 | one hero | `hit 55, hits 2` |
| `sh-sender-gust` | Gust | steady | 0 | both heroes | `hit 80` |
| `sh-sender-second` | Second Delivery | slow | 0 | both heroes | `hit 200` (Return to Sender payload) |

Default AI by archetype (first matching rule wins; foes gain Focus like heroes, so a 2-cost move comes round
every other turn and shows in the intent list a round ahead):

```ts
const AI = {
  plain:    [ord({ k: 'always' }, 'sh-nip', 'threatening')],
  bruiser:  [ord({ k: 'focusAtLeast', n: 2 }, 'sh-yank', 'mostTangled'),      // the hero with the most Poise left
             ord({ k: 'always' }, 'sh-nip', 'threatening')],
  slippery: [ord({ k: 'selfPoiseBelow', pct: 50 }, 'sh-brace', 'self'),
             ord({ k: 'always' }, 'sh-nip', 'leastTangled')],                  // the hero with the least Poise left
  knotty:   [ord({ k: 'focusAtLeast', n: 2 }, 'sh-yank', 'threatening'),
             ord({ k: 'foeCountAtLeast', n: 2 }, 'sh-scatter', 'self'),
             ord({ k: 'always' }, 'sh-nip', 'threatening')],
};
```

Family behaviors (`cling`, `mimic` and so on) are run by the engine from `behaviors`; the AI lists above only
choose hits. A member overrides the default list only where section 6 says so.

### 4.7 Snarls

Every Snarl has phases by remaining Tangle, a wind-up with Knots, a visible center object, and a two-ended
pull. `first / every / lead` mean: the first wind-up is announced in round `first`, then every `every` rounds;
the payload lands `lead` rounds after it is announced. Untying every Knot before the payload lands Staggers the
Snarl for a round, cancels the payload and gives +1 Tether.

| Snarl | Phase (Tangle left) | AI, first match wins | Wind-up | Knots | Phase line |
|---|---|---|---|---|---|
| **The Harbor Knot** `the-harbor-knot`, level 2, center `borrowed-ladder` | 1: 100 to 50 | Tug the hero who acted on it last | first 2, every 3, lead 1, Heave | none | "The ball of rope shifts. Somewhere inside, a ferry bell goes clonk." |
| | 2: under 50 | same | first on entering, every 3, lead 2, Heave | one: `either / any` | "A funnel pokes out and toots. Fray points at a loose loop. Any mark will slip it." |
| **The Overgrowth** `the-overgrowth`, level 8, center `teachers-notebook`, with 1 Limpet | 1: 100 to 66 | Thicken at 2 Focus, else Tug the hero with more Poise | first 2, every 3, lead 2, Close Over | `a / 0`, `b / 0` | "The kelp leans in. It is not unfriendly. It is just a great deal." |
| | 2: 66 to 33 | Thicken at 2 Focus, else Sweep | every 3, lead 2 | `a / 1`, `b / 1` | "A window opens in the green. It is the size of a plate." |
| | 3: under 33 | Sweep | every 2, lead 2 | `a / 0`, `b / 0`, `either / any` | "Tall ones first, the notebook said. The tall ones have heard." |
| **The Rumor** `the-rumor`, level 11, center `misheard-compliment`, with 1 Hearsay | 1: 100 to 60 | Tug the hero who acted on it last | first 2, every 3, lead 2, Go Round | `a / 0`, `b / 0` | "It is the size of a house and the shape of something somebody said." |
| | 2: 60 to 30 | Grow in the Telling at 2 Focus, else Kerfuffle | every 3, lead 2 | `a / 1`, `b / 1`, `either / any` | "It has changed shape. It is now what somebody else said." |
| | 3: under 30 | Kerfuffle | every 2, lead 2 | `a / 0`, `b / 0`, `sameRound` | "Everybody knows. Nobody is sure what." |
| **Return to Sender** `return-to-sender`, level 14, center `unposted-letter`, with 1 Sulk | 1: 100 to 66 | Flurry at 1 Focus on the hero with less Poise, else Gust | first 2, every 3, lead 2, Second Delivery | `a / 0`, `b / 0` | "Envelopes, going round. Every one of them has been here before." |
| | 2: 66 to 33 | Gust | every 3, lead 2 | `a / 1`, `b / 1` | "The wind checks each address. It disagrees with all of them." |
| | 3: under 33 | Flurry at 1 Focus, else Gust | every 2, lead 2 | `a / 0`, `b / 1`, `either / any` | "One envelope at the bottom has not moved at all." |

Notes:

- Knots are the pack's main two-player device: `a` Knots can only be untied by hero A, `b` Knots by hero B.
  Fray unties its own hero's Knots when the Standing Orders include a `knotsShowing` rule; the regroup hint for
  every Snarl (section 6) says so.
- The Rumor's phase 3 asks both heroes to untie in the same round. It is the chapter's Signal lesson made
  necessary: the `untying` Signal exists for exactly this.
- Return to Sender meets the region's condition (4.9): on a turned round the Slow payload lands **before**
  Swift moves, so a wind-up due on a flagged round has to be untied one round early. The flag shows two rounds
  ahead, so this is a plan, never a surprise.
- Each Snarl's `sayLineId`s live in `lines` under `<snarl-id>.p1`, `.p2`, `.p3`, plus `.stagger` and `.settle`.

### 4.8 Two-ended pulls

A pull is the last act of a chapter. It has two ends and three steps, no timer and no way to lose.

1. **Ends.** Each partner picks an end on a sealed pair. If both pick the same end, the partner who opened the
   run keeps it and the other takes the free end. This is not a vote: no Sway, no In Sync.
2. **Steps.** A step is done when both ends have tapped **Pull** and every puzzle asked in that step has been
   answered right. The step's `heave` line then shows on both phones.
3. **Puzzles.** A puzzle shows its `clue` only on the `clueTo` end and its `prompt` and options only on the
   `askedOf` end, so the two have to talk. For partners apart, the clue holder has a **Call it across** button
   that posts the clue as a card on the other phone. A wrong answer shows its `wrong` line and nothing else:
   no cost, no counter, the options stay.
4. **Apart in time.** A partner alone does their three heaves and answers the puzzles asked of their end; the
   clues they hold are attached for the partner automatically. Their end is then *held*. The line lights when
   the second end is done, on any later day.
5. **Fray.** If, after the R9 wait, the present partner continues, Fray takes the free end. Puzzles asked of
   Fray's end answer themselves with the pull's `fray` line.
6. **Pearls.** The feature calls `rpgMoments.jointAct` when the second real end lands. The pack has no part in it.

Authoring limits: at most 3 options per puzzle; options differ in meaning, not only in sound or color; the
right answer was stated in that chapter's Turn or plan scene and is restated in the clue.

### 4.9 Regional conditions

One per region, active in every battle run opened in that region (story nodes, side errands, Tending).

| Region | Condition | What the card says | Mod | Why here |
|---|---|---|---|---|
| Pebble Harbor | `home-waters` Home Waters | "Everything in this harbor has known you five minutes and already likes you. Loose End hits land a fifth softer." | `foeHitPct 80` | a forgiving first chapter that teaches no wrong number |
| Greenhush | `thick-growth` Thick Growth | "The kelp holds on to everything. Marks last one round longer." | `markTurns +1` | the chapter teaches cash-ins; a mark set this round can be cashed two rounds on, which suits Relay |
| The Mutterings | `say-it-twice` Say It Twice | "Nobody hears anything the first time. You may pin two Signals to a sealed plan." | `signalsPerPlan 2` | the chapter teaches Signals |
| Tin Whistle Cliffs | `turned-wind` Turned Wind | "Every fourth round the wind turns and the round runs Slow first, Swift last. A flag on the round counter warns you two rounds ahead." | `reverseOrderEvery 4` | the chapter teaches speed order; ordinary untanglings (3 to 5 rounds) meet it once at most, long ones several times |

### 4.10 Scenes, checks and Crossroads

**Length.** A node scene plays in 60 to 120 seconds: 110 to 220 words on any one path, at most 14 beats on a
path, 1 to 3 interactions (choice, check, spotlight), at most one check. A beat scene plays in 90 to 150
seconds. A line is at most 220 characters; aim for under 140.

**Graph.** Every passage is reachable from `start`; every path ends; a passage never loops back.

**Checks.** Every check names three passages (setback, mixed, clean); `flourish` is optional except on sealed
checks, where it is required. Each outcome passage is 2 to 4 lines. Rules:

1. All outcomes deliver the fact the story needs. A setback changes how, who or at what cost, never whether.
2. A setback is the world misbehaving. The hero is never the joke.
3. A mixed result carries one written cost from the library below.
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

**Crossroads.** Always two **ways**, `a` and `b`. Each way has its own passage of 3 to 6 lines and sets the
chapter flag `way` (Crossroads 2) or the flag named in section 6 (Crossroads 1) to 1 or 2. On top of the two
plain options:

- Crossroads 1 of a chapter adds **four options, one per Trait**, each visible only to a hero whose top Trait
  it is (a tie shows every tied Trait's option). Two lead to each way.
- Crossroads 2 adds **six options, one per Calling**, each visible only to that Calling. Three lead to each way.
- Chapter 0 has one Crossroads, gated by Trait.
- A gated option plays its own preface passage of one or two lines, sets `styled` to 1 and goes to its way's
  passage. So every partner always sees two plain options and at least one line only their hero could offer.
- Both ways are good ways. Neither is the wrong answer and neither is punished. A way changes at most three
  later lines, the framing of the pull, one festival line and one Tending line.

**Choices.** 2 or 3 options, flavor and small flags, `lead: 'alternate'` unless the scene says otherwise, at
most two `choice` beats per scene.

**Spotlights.** One line, credited to a hero. `atLeast: 2` in chapters 0 and 1, `3` from chapter 2. Each
chapter has at least one spotlight per Trait.

**Flags.** Chapter-local, kebab-case, numeric. Every flag written is read somewhere, and every flag read can be
written. A flag only ever selects line variants or makes a side errand available. It never gates the main path.

**Voices.** Heroes speak only in banter sets and option labels. Everything else is the cast and the narrator.

### 4.11 Teaching order

Twelve lesson cards, each shown once per couple on its trigger. Each is paired with an encounter built so the
lesson is the natural thing to do.

| Lesson | Chapter | Attached to | Trigger | The situation that teaches it |
|---|---|---|---|---|
| `basic` | 0 | `c0-enc-loose-threads` | `battle-start` | two Fray-Bits that only Tug |
| `sealed-plans` | 0 | `c0-enc-loose-threads` | `plan-open` | the first plan either partner seals |
| `marks` | 0 | `c0-enc-sock-drawer` | `battle-start` | Odd Socks dig in unless both heroes act on the same sock; a mark is the cheapest way to say "this one" |
| `guard` | 0 | `the-harbor-knot` | `wind-up` | the first Heave has no Knots: Guard is the answer |
| `rally` | 0 | `the-harbor-knot` | `frazzle` (or entering phase 2 if nobody was Frazzled) | — |
| `fray-holds` | 0 | any run | `solo` | the first run a partner plays alone |
| `cash-in` | 1 | `c1-enc-stray-shoots` | `battle-start` | Thick Growth keeps marks around long enough to pay off |
| `tether` | 1 | `c1-enc-stray-shoots` | `round-2` | the first pip arrives with the first cash-in |
| `splice` | 1 | `c1-enc-splice-school` and any run | `tether-3` | three plain Fray-Bits: room to try it |
| `knots` | 1 | `the-overgrowth` | `knots-show` | one Knot for each hero |
| `signals` | 2 | `c2-enc-heard-it-here` | `plan-open` | Say It Twice allows two |
| `speed-order` | 3 | `c3-enc-light-airs` | `battle-start` | a Sulk's weather slows one hero; who goes first now matters |

### 4.12 The tie-up scene and the Mooring Festival

Every `cN-tieup` scene runs these beats in this order (chapter 0 included):

1. **The center.** 4 to 8 lines: the two locals at the center, with the thing between them. Plain dialogue.
   Nobody says what it means.
2. `pull`: the chapter's two-ended pull (4.8).
3. **The line lights.** 2 lines of narration. The feature calls `rpg.tieLine`.
4. **Festival.** 4 to 6 lines; one line varies by the `way` flag; one by a flag from a node scene.
5. `toast`: each partner writes one line for the other partner's hero. Oona Tack reads both, loudly.
6. `name` (`what: 'star'`): the two name a star together. Dabble writes it down.
7. `pick` (`listId`): who gets the spare bunk at the Ropewalk. Three candidates per chapter.
8. `give`: the chapter's Twin pair, one half to each hero, plus the chapter's unlocks.
9. **Dabble closes the Yarn** for the chapter: 2 lines, slightly wrong.

### 4.13 Side errands and Tending

- **Side errands:** 2 in chapter 0, 5 in each of chapters 1 to 3. Each is 2 to 6 minutes: one to three steps,
  at most one scene of 100 to 160 words, at most one untangling drawn from the chapter's pool. XP 15 for a
  one-step errand, 20 for two steps, 30 for three or for any errand with a `both` step. At least two errands
  per chapter have a `both` step (each partner does one half, in any order, on any day). At least one per
  chapter becomes available only through a `favor` flag.
- **Tending:** 3 scenes per chapter, 45 to 75 seconds each (80 to 130 words), available once the chapter is
  tied. Each has one `choice` or `spotlight`, no check, no battle, and one line that depends on the chapter's
  `way` flag. A Tending scene is a visit. Nothing in it is urgent and no line implies the island was neglected.

### 4.14 Items, loot, trader, cache

- **Regional items:** 6 in chapter 0, 8 in each of chapters 1 to 3, each count including one Twin pair (two
  base definitions). One stat line (`poise`, `power` or `ward`), at most one trait from core's trait list,
  `minIlvl` equal to the chapter's first encounter level (1, 4, 9, 12). Slot spread per chapter: at least one
  of each of Tool, Garb, Charm, Memento. Each chapter has one item given by story rather than by loot.
- **Twin pair:** two base definitions that name each other in `twin`. Given at the tie-up, one half to each
  hero. Never in a loot table. Both halves share a slot and a stat line.
- **Loot tables** (`rolls: 1`, rolled once per hero by the engine):

| Table | Entries (weight) |
|---|---|
| `sh-loot-small` | nothing 45, regional material 45, item 10 |
| `sh-loot-mid` | nothing 30, regional material 50, item 20 |
| `sh-loot-knotty` | regional material 45, item 50, ember salt 5 |
| `cN-loot-snarl` | item of at least Rare 100 |
| `cN-loot-cache` | regional material 60, item 30, ember salt 10 |

  Regional material: Pebble Harbor and Greenhush `spare-line` 70 / `weathered-plank` 30; The Mutterings
  `tumbled-glass` 60 / `spare-line` 40; Tin Whistle Cliffs `weathered-plank` 50 / `tumbled-glass` 50. Item
  entries use the tag `shallows`; `minIlvl` keeps drops current. No table drops Shells or Pearls.
- **Trader:** Barnaby Crank, one definition per chapter, in a different shell each time. Stock is five rows:
  two regional items at Fine, two material bundles of 3, one curiosity. Prices are tiers (`small`, `medium`,
  `large`; suggested 15, 60 and 140 Shells) spent through `rewards.spend` by the expedition feature.
- **Cache:** one definition per chapter: a loot table and six one-line finds.

### 4.15 Text rules

| Thing | Limit |
|---|---|
| Names (items, Loose Ends, NPCs, scenes, moves) | 22 characters, no apostrophes |
| Option label | 44 characters |
| Dialogue or narration line | 220 characters |
| Lesson title / body | 22 / 180 characters |
| Item text, `alt`, `yarn` | 110 / 140 / 160 characters |
| Words per chapter | 5,000 to 6,500 (chapter 0: 2,500 to 3,500) |
| Gzipped size per chapter | 40 KB |

- US spelling. Species are real animals named plainly. No invented words, no pop-culture references.
- Never in copy: streak, missed, failed, lapsed, forgot, overdue, waiting on you, should, must, host, guest,
  carry, sidekick, behind, catch up, kill, slay, destroy, defeat, die, dead, attack, weapon, damage. (The
  family name "Left-Behinds" comes from core and is exempt as a proper name. The festival pick is "the spare
  bunk", never a guest list.)
- No line states the chapter's theme, gives relationship advice, or addresses the players as a couple.
- No pronouns for heroes or for the players. NPCs have fixed pronouns written into their own lines only where
  needed; most lines avoid them.
- Every `lintText` rule from `rpg-content` applies to every string in the pack.

---

## 5. Data model

### 5.1 What this kit stores

Nothing. The kit owns no collection, writes no document, opens no channel and reads no clock. It is a bundle of
immutable definitions. The table shows where its content ends up when a feature plays it, for orientation only.

| When this content is played | The feature writes | How |
|---|---|---|
| a scene beat is passed | `rpg-save.runs/{runId}.scene` | compare-and-set; a stale write re-reads |
| an option with `set` is taken | `rpg-save.flags/{chapterId}` | merge |
| a Crossroads, toast, star name or bunk pick is sealed | `rpg-save.seals/{runId}.{beatId}.{memberId}` | courtesy seal: ordinary document, hidden by the UI until both lock |
| a round resolves | `rpg-save.runs/{runId}.battle` | compare-and-set; one phone resolves, the other reads |
| an end of a pull is done | `rpg-save.runs/{runId}.scene.history` | compare-and-set per end |
| a pull is heaved live | run-scoped realtime channel | ephemeral pulse only; never state |
| a run finishes | XP, loot, the Yarn entry (`scene.yarn`), codex | `rpg.finishRun`, idempotent |

No document created from this pack's content is private.

### 5.2 Ids (forever)

| Kind | Pattern | Examples |
|---|---|---|
| Chapter, region | from `manifest` (request C1) | `ch0`, `pebble-harbor` |
| Scene | `cN-<name>`; node scenes `cN-s-<name>`; errand scenes `cN-q-<name>`; Tending `cN-t-<name>` | `c1-arrive`, `c2-s-soup-line`, `c0-t-ladder` |
| Passage (local to a scene) | short kebab-case; `start` is the entry | `start`, `small-print`, `way-a` |
| Encounter | `cN-enc-<name>` | `c1-enc-stray-shoots` |
| Quest, Tending | `cN-q-<name>`, `cN-t-<name>` | `c3-q-second-wind` |
| Pull, pick list, camp, trader, cache, banter set | `cN-pull`, `cN-bunk`, `cN-camp`, `cN-trader`, `cN-cache`, `cN-banter` | |
| Loose End, Snarl, NPC, item, condition | plain global names | `odd-sock`, `the-rumor`, `clover-thimble`, `blunt-shears`, `thick-growth` |
| Foe move, shared loot table | `sh-<name>` | `sh-yank`, `sh-loot-mid` |
| Line | `<owner-id>.<slot>` | `the-rumor.p2`, `odd-sock.settle`, `lesson.guard` |

Every id is added to `rpg-content/ids.lock.json` by the content suite's update command and never renamed.

### 5.3 Flag registry

All flags are local to their chapter's flag document. `styled` and `way` exist in every chapter.

| Chapter | Flag | Values | Written in | Read in |
|---|---|---|---|---|
| 0 | `signed` | 1 neat, 2 across both lines | `c0-sworn-in` | `c0-tieup` (one Marigold line) |
| 0 | `met` | 1 Bramble, 2 Fennel | the Settle-in scene played | `c0-turn` (whose name the heroes know on the slip) |
| 0 | `damp` | 1 | Settle-in setback | `c0-camp` vignette |
| 0 | `tab` | 1 | Settle-in mixed | Tending `c0-t-biscuits` |
| 0 | `scuff` | 1 | `c0-turn` check, mixed | `c0-tieup` (where the gloves turn up) |
| 0 | `way` | 1 told them, 2 asked for help | `c0-turn` Crossroads | `c0-tieup`, Tending `c0-t-ladder` |
| 0 | `sole-sock`, `sole-owner` | 1 | errand `c0-q-sole-mates` | the same errand (offers the other half) |
| 1 | `first-cut` | 1 cut one openly, 2 asked why | `c1-settle` Crossroads | `c1-turn`, Tending `c1-t-year-ten` |
| 1 | `labels` | 1 | `c1-s-labels` | `c1-turn` (the handwriting is known) |
| 1 | `burdock` | 1 covered, 2 found out | `c1-s-night-shears` | `c1-plan`, bunk blurb |
| 1 | `wrasse` | 1 approved, 2 not yet | `c1-s-wrasse` | errand `c1-q-second-opinion`, Tending |
| 1 | `favor-lamp` | 1 | `c1-s-lamp-oil` | makes `c1-q-lamp-round` available |
| 1 | `word-sent` | 1 | `c1-plan` choice | `c1-tieup` festival |
| 1 | `way` | 1 by the notebook, 2 Clover chooses | `c1-plan` Crossroads | `c1-tieup`, Tending |
| 2 | `plugs` | 1 took them, 2 declined | `c2-settle` Crossroads | `c2-turn`, `c2-s-sorrel-tea` |
| 2 | `gull-told` | 1, 2, 3 | `c2-s-gull-telephone` | `c2-tieup` festival, Tending `c2-t-gulls` |
| 2 | `tea` | 1 accepted, 2 declined | `c2-s-sorrel-tea` | `c2-tieup` (Sorrel's exit line) |
| 2 | `rival` | 1 | `c2-s-earplug-stand` mixed | `c2-plan` |
| 2 | `reeds` | 1 | `c2-s-echo-reeds` (sealed check tried) | the same scene, Tending `c2-t-clear-night` |
| 2 | `favor-soup` | 1 | `c2-s-soup-line` mixed | makes `c2-q-soup-of-record` available |
| 2 | `way` | 1 written, 2 spoken | `c2-plan` Crossroads | `c2-tieup`, Tending |
| 3 | `shift` | 1 sorting floor, 2 launch ledge | `c3-settle` Crossroads | `c3-turn` |
| 3 | `tuesday` | 1 | `c3-s-yarrow-tuesday` | makes `c3-q-second-wind` available, bunk blurb |
| 3 | `inkwell` | 1 | `c3-s-hawser-inkwell` | `c3-turn` (the handwriting is known) |
| 3 | `hats` | 1 | `c3-s-stair-of-hats` (sealed check tried) | the same scene, `c3-tieup` festival |
| 3 | `favor-shelf` | 1 | `c3-s-shelf-of-maybe` | makes `c3-q-insufficient-address` available |
| 3 | `way` | 1 Form 7-C, 2 walk it over | `c3-plan` Crossroads | `c3-tieup`, Tending |

Campaign unlocks set by tie-ups (`chapter.unlocks`): chapter 0 `yarn`; chapter 2 `gullible`; chapter 3
`waymarks`. Chapter 1 unlocks nothing by switch: the first Splice is a lesson, not a gate.

---

## 6. Content needed

Everything below is original and written for this app. Where a table lists every entry, the builder writes the
copy for each; where it gives examples, the builder writes the rest in the same voice and to the limits in 4.15.

### 6.1 Quantities

| | Ch. 0 | Ch. 1 | Ch. 2 | Ch. 3 |
|---|---|---|---|---|
| Beat scenes | 5 (prologue, 2 Settle-in variants, turn, tie-up) | 5 (arrive, settle, turn, plan, tie-up) | 5 | 5 |
| Node scenes | 0 | 8 | 8 | 8 |
| Crossroads | 1 (Trait options) | 2 | 2 | 2 |
| Checks (story / errands) | 3 / 1 | 7 / 1 | 6 / 0, plus 1 sealed | 6 / 2, plus 1 sealed |
| Untangling definitions | 2 | 8 | 8 | 8 |
| Knotty finale definitions | 0 | 3 | 3 | 3 |
| Snarl and pull | 1 | 1 | 1 | 1 |
| Camp vignettes (plus one per bunk candidate) | 4 + 3 | 6 + 3 | 6 + 3 | 6 + 3 |
| Banter exchanges | 4 | 8 | 8 | 8 |
| Side errands | 2 | 5 | 5 | 5 |
| Tending scenes | 3 | 3 | 3 | 3 |
| Regional items | 6 | 8 | 8 | 8 |
| New NPC definitions | 2 | 4 | 4 | 2 |
| Lesson cards | 6 | 4 | 1 | 1 |

Word budget for a full chapter (chapter 0 is about half of each row):

| Part | Words |
|---|---|
| 5 beat scenes, Crossroads options and way passages | 1,500 |
| 8 node scenes with all check outcomes | 2,000 |
| Tie-up center, pull and festival | 450 |
| Camp vignettes and banter with variants | 600 |
| 5 side errands | 700 |
| 3 Tending scenes | 330 |
| Items, Loose End text, Snarl lines, lessons, trader, cache, Yarn, regroup | 420 |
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
| `bramble-cleat` | oystercatcher, chandler, Pebble Harbor | keeps exact accounts of everything, slights included | "I am not short of a ladder. I have not been short of a ladder for twenty years." |
| `fennel-bowline` | sea turtle, ferry painter | never quite finished | "It wants one more coat. It has wanted one more coat since the wet year." |
| `clover-thimble` | urchin, acting head gardener of the Pruning Circle ("acting" for eleven years) | defends the kelp like a reputation | "It is thriving. That is the opposite of a problem." |
| `burdock-shackle` | urchin apprentice | owns up to everything, including things not done | "I only took a little off the side. And then I apologized to it." |
| `samphire-thole` | urchin, the old teacher, retired to the far reef | blunt; seen only in notebook lines and at the festival | "Do not be soft about it." |
| `the-wrasse` | a fish | watches; judges; has no lines | (stage directions only) |
| `mallow-grommet` | toad, soup stall, the Small Hours Market | proud, and braced for criticism | "I heard what Sedge said. I heard it perfectly." |
| `sedge-halyard` | marsh frog, lantern stall | says one sentence a night and means it | "I said it once." |
| `tansy-fender` | harbor seal, junior associate, the Clean Break Company | keen, kind, on commission | "First pair is complimentary. I am not allowed to say what the second pair is." |
| `the-gullible` | a flock of gulls | believe anything, repeat it at once, nearly right | "The ferry is a lime! Pass it on!" |
| `yarrow-lanyard` | puffin, junior sorter | bends a rule by filling in more forms, not fewer | "I can do you a 9-R, or a 9-R with feeling." |
| `briar-capstan` | gannet, signal keeper on the Far Stack | answers all official post the day it arrives | "Received with thanks." |

Sorrel and the Company's staff are likeable and are never untangled, mocked or proved wrong in these chapters.

### 6.3 Chapter 0 — Two Ends (Pebble Harbor)

**Encounters**

| id | Level | Foes | Weight | Notes |
|---|---|---|---|---|
| `c0-enc-loose-threads` | 1 | Fray-Bit x2 | 2.0 | lessons `basic`, `sealed-plans` |
| `c0-enc-sock-drawer` | 1 | Odd Sock x2, Fray-Bit | 2.2 | lesson `marks` |
| `c0-enc-harbor-knot` | 2 | The Harbor Knot | scaled | lessons `guard`, `rally`; Together moment |

**Scenes**

| id | Beat | What happens | Interactions | Flags |
|---|---|---|---|---|
| `c0-sworn-in` | Arrive (prologue) | Marigold swears the pair in with Form 7-C. The biscuit tin is empty. A frayed rope end hooks onto a pack strap and will not let go. Marigold: the harbor has tied itself in a ball; off you go. | `choice` (how you sign), `spotlight` (Heart), `give` 2 spare line | `signed` |
| `c0-chandlery` | Settle in, A | Bramble Cleat counts empty hooks: every rope in stock walked out in the night. | check Wits 0: read the drag marks. Setback: the trail goes into the fish crates, and so do you. Mixed: found, and a tray of cleats goes on the tab. Clean: found, and Bramble lends a boathook against his own judgment (1 weathered plank). | `met` 1, `damp`, `tab` |
| `c0-ferry-queue` | Settle in, B | Oona Tack addresses a queue for a ferry that is inside a ball of rope. Fennel Bowline is in the queue with a paint pot. | check Heart 0: settle the queue. Setback: it settles into two queues and you hold a ticket for each. Mixed: it settles, because you promised Tuesday; Oona puts the promise on the Ropewalk's tab. Clean: it settles; someone hands you a coil they found (1 spare line). | `met` 2, `damp`, `tab` |
| `c0-turn` | The Turn | Low tide. Two ladder feet stick out of the Knot. A rung is branded "B. CLEAT, CHANDLER". Dabble finds a lending slip caught in the rope. | check Finesse 0: tease the slip out whole. Setback: you get half; it says "Back Tues". Mixed: whole, but the Knot keeps a glove. Clean: whole. Then the Crossroads. | `scuff`, `way`, `styled` |
| `c0-tieup` | Tie up | 4.12, with `c0-pull`. | pull, toast, star, bunk | reads `signed`, `scuff`, `way`, `styled` |

**The Crossroads in `c0-turn`, in full.** Narration before it: "Bramble Cleat owns the ladder. Fennel Bowline
borrowed it. Neither has said a word to the other since. The Knot wants pulling from both sides."

| Option | Seen by | Way | Label |
|---|---|---|---|
| `tell` | all | a | "Tell them both the truth: it is the ladder." |
| `ask` | all | b | "Ask each for help with a stubborn knot." |
| `rung` | top Trait Brawn | a | "Bring them a rung. Let it speak for itself." |
| `slip` | top Trait Finesse | b | "Leave the lending slip where Bramble looks." |
| `invoice` | top Trait Wits | a | "Ask Bramble to invoice twenty years of hire." |
| `funnel` | top Trait Heart | b | "Ask Fennel how the funnel is coming along." |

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
export const swornIn = scene('c0-sworn-in', 'Sworn In', {
  est: 110, region: 'pebble-harbor',
  alt: 'The Ropewalk lodge at dawn. A heron in an apron holds a clipboard. Coils of rope hang on every hook.',
  yarn: 'Day 1. Two new Tenders were sworn in. The oath is one line long. They each got a different half of it right.',
}, {
  start: [
    line('narr', 'The Ropewalk, early. Coils on every hook. One biscuit tin, open, empty.'),
    line('marigold-bilge', 'You are the new pair. You are late, or I am early. Either way, sign.'),
    line('marigold-bilge', 'Form 7-C. Notice of Intent to Be Brave. Two signatures required.'),
    choice('alternate', [
      opt('neat', 'Sign neatly.', 'oath', { set: [['signed', 1]] }),
      opt('big', 'Sign across both lines.', 'oath', { set: [['signed', 2]] }),
      opt('read', 'Read the small print first.', 'small-print'),
    ]),
  ],
  'small-print': [
    line('narr', 'The small print reads: "The Order accepts no liability for weather, knots, or feelings."'),
    line('marigold-bilge', 'Nobody reads that. I wrote that.'),
    choice('alternate', [
      opt('neat2', 'Sign neatly.', 'oath', { set: [['signed', 1]] }),
      opt('big2', 'Sign across both lines.', 'oath', { set: [['signed', 2]] }),
    ]),
  ],
  oath: [
    line('marigold-bilge', 'The oath. Repeat after me. A line has two ends.'),
    line('narr', '{p} says it. {q} says it. Not quite together.'),
    line('marigold-bilge', 'That will do. It always comes out like that the first time.'),
    spotlight('heart', 2, '{hero} notices a third mug on the shelf, clean, and a fourth. Marigold moves in front of them.'),
    line('narr', 'Something tugs a pack strap. A frayed rope end, no longer than a hand, has hooked itself on.'),
    line('marigold-bilge', 'That is not regulation.'),
    line('narr', 'It holds on harder. It seems delighted.'),
    line('marigold-bilge', 'Neither are you two. Keep it. Now. The harbor tied itself into a ball last night. The ferry is inside.'),
    give({ mats: { 'spare-line': 2 } }),
    line('marigold-bilge', 'Off you go. There are no biscuits. Do not ask.'),
  ],
});
```

**The pull `c0-pull`, "Each to an End"** (no puzzles: the first pull is only pulling)

- Intro: "The Knot has two ends. Bramble Cleat is standing by one of them, not looking at the other."
- Ends: "The top of the ladder" (beside Bramble: "You get the chandler. He has brought his own gloves.") and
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
the wreckage. And, after a look, the other one." Toast prompt: "One line for {other}. Oona will read it out.
Oona reads everything out." Star prompt: "A star has come out over the harbor that is not on the chart. Dabble
wants a name for it. Spelling will be attempted." Bunk list `c0-bunk`: Bramble Cleat ("Brings his own hooks.
Counts yours."), Fennel Bowline ("Will repaint the bunk. Both coats. Eventually."), an Odd Sock, settled
("Small. Quiet. Looking for somebody."). `give`: Left Mooring Glove to one hero, Right Mooring Glove to the
other. Dabble closes: "The heroes untied the whole harbor with a ladder. I may have that the wrong way round.
The biscuits have not arrived."

### 6.4 Chapter 1 — Too Much of a Good Thing (Greenhush)

**Encounters** (U4 is pinned and is left out of random draws)

| # | id | Level | Foes | Weight | Notes |
|---|---|---|---|---|---|
| U1 | `c1-enc-stray-shoots` | 4 | Fray-Bit x2, Limpet | 3.0 | pinned, expedition 1 row 1; `cash-in`, `tether` |
| U2 | `c1-enc-lost-and-leafy` | 4 | Odd Sock x2, Fray-Bit | 2.2 | |
| U3 | `c1-enc-stuck-fast` | 5 | Limpet x2, Odd Sock | 2.6 | |
| U4 | `c1-enc-splice-school` | 5 | Fray-Bit x3 | 3.0 | pinned, expedition 2 row 1; `splice` |
| U5 | `c1-enc-mitten-weather` | 6 | Lone Mitten x2, Kink | 2.8 | |
| U6 | `c1-enc-undergrowth` | 6 | Kink x2 | 3.2 | |
| U7 | `c1-enc-deep-shade` | 7 | Lone Mitten, Limpet x2 | 2.6 | |
| U8 | `c1-enc-thicket` | 7 | Kink, Lone Mitten, Limpet | 3.2 | |
| K1 | `c1-enc-old-habit` | 5 | Old Habit, Limpet | 3.5 | finale 1 |
| K2 | `c1-enc-tangle` | 6 | Tangle, Fray-Bit x2 | 4.5 | finale 2 |
| K3 | `c1-enc-old-habit-returns` | 7 | Old Habit, Kink, Limpet | 5.1 | finale 3; guards the potting shed |
| S | `c1-enc-overgrowth` | 8 | The Overgrowth, Limpet | | `knots`; Together moment |

**Beat scenes**

| id | What happens | Interactions |
|---|---|---|
| `c1-arrive` | Down into green dark. Lamps lit at noon. Clover Thimble: "It is thriving. That is the opposite of a problem." Every frond has a label in one old handwriting. | check Finesse 1: get through without snapping a frond (setback: one snaps; ten gardeners wince in unison; `long-way`). |
| `c1-settle` | Burdock Shackle is found holding shears and a very small piece of kelp. The Pruning Circle votes on cutting one frond: five spines to five. They ask the outsiders. | Crossroads 1, `together`; flag `first-cut` |
| `c1-turn` | Past the Old Habit is Samphire Thole's potting shed, and in it her notebook: a pruning calendar, year by year. Clover reads the last page aloud. | `spotlight` Wits; lines vary by `labels` and `first-cut` |
| `c1-plan` | The Circle gathers at the Overgrowth. The notebook says tall ones first. Clover has not touched the shears. | Crossroads 2, `together`, flag `way`; then `choice`: "Send word to Samphire Thole?" flag `word-sent` |
| `c1-tieup` | 4.12 with `c1-pull`. | pull, toast, star, bunk |

The notebook, as written (the Turn's key lines): "Year nine. Take the tall ones first. Do not be soft about
it." / "If I am not here, do it anyway. Especially then." / Clover: "Year nine was eleven years ago."

**Crossroads 1, `c1-settle`:** `a` "Cut one frond, in the open, all watching." · `b` "Cut nothing yet. Find
out why nobody will." · Brawn (a) "Hold the frond steady so Burdock can cut." · Finesse (a) "Take one leaf, so
neatly it looks tidied." · Wits (b) "Ask who planted it, and when, and why here." · Heart (b) "Ask Clover
which frond is the favorite."

**Crossroads 2, `c1-plan`:** `a` "Follow the notebook to the letter." · `b` "Let Clover choose the first cut."
· Breakwater (a) "Stand in the current so the cuttings clear." · Whipcord (a) "Mark each tall frond with a
loop of line." · Rigger (a) "Rig a pulley so no frond lands on another." · Weatherhand (b) "Bring a little
light down, so Clover sees." · Kelpwright (b) "Brew Clover something steadying first." · Lightkeeper (b)
"Hold the lamp where the old bed is."

**Node scenes**

| id | Title | What happens | Interaction | Flags |
|---|---|---|---|---|
| `c1-s-window` | The Tiny Window | A gap in the kelp the size of a plate. A gardener passes tools through it and has dropped the trowel on your side. | check Finesse 1 | — |
| `c1-s-wrasse` | The Wrasse | A large fish blocks the path and looks at each of you in turn. | check Heart 1: be looked at | `wrasse` |
| `c1-s-labels` | Every Frond Has a Label | "Planted in the wet year. Do not fuss it." Hundreds of them, one handwriting. | `choice`: read on, or leave them be | `labels` |
| `c1-s-night-shears` | Night Shears (pinned, expedition 3 row 0) | Burdock is snipping in the dark. Clover's lamp is coming down the row. | check Wits 2: cover for Burdock | `burdock` |
| `c1-s-compost` | The Compost Question | Form 3-G, Permission to Compost, wants a third signature. The third signatory is asleep in the heap. | check Brawn 1 | — |
| `c1-s-lamp-oil` | Lamps at Noon | The lamplighter is out of oil with half a row dark. | `choice`: lend yours (`favor`) or help haul the cans | `favor-lamp` |
| `c1-s-old-bed` | The First Bed | Where Samphire planted the first frond. Clover is there alone, not gardening. A quiet scene: no check, no jokes. | `spotlight` Heart; tag `quiet` | — |
| `c1-s-barnaby-pot` | A Flowerpot With Legs | Barnaby Crank, in a flowerpot, sells you back a glove. | `choice`; `spotlight` Wits | — |

**The pull `c1-pull`, "Tall Ones First"**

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
wrasse is not as clever as it looks." Bunk list `c1-bunk`: Burdock Shackle ("Will prune anything that holds
still. Has apologized in advance."), the wrasse ("Needs a bowl. Will judge the bowl."), Clover Thimble ("Only
for a week. Has a list."). `give`: Graft, Upper and Graft, Lower.

### 6.5 Chapter 2 — What I Thought You Said (The Mutterings)

**Encounters**

| # | id | Level | Foes | Weight | Notes |
|---|---|---|---|---|---|
| U1 | `c2-enc-heard-it-here` | 9 | Hearsay x2, Limpet | 2.2 | pinned, expedition 1 row 1; `signals` |
| U2 | `c2-enc-reed-rustle` | 9 | Hearsay x2, Kink | 2.8 | |
| U3 | `c2-enc-market-quarrel` | 9 | Hearsay, Kink, Limpet | 3.2 | |
| U4 | `c2-enc-lost-in-fog` | 10 | Lone Mitten x2, Limpet | 2.2 | |
| U5 | `c2-enc-second-hand` | 10 | Hearsay x2, Hanger-On | 2.8 | |
| U6 | `c2-enc-stall-and-stall` | 10 | Hanger-On, Lone Mitten x2 | 2.8 | |
| U7 | `c2-enc-whisper-row` | 11 | Hearsay x3, Limpet | 2.8 | |
| U8 | `c2-enc-thick-of-it` | 11 | Hanger-On, Kink | 3.2 | |
| K1 | `c2-enc-half-truth` | 10 | Half-Truth, Hearsay x2 | 3.7 | finale 1 |
| K2 | `c2-enc-old-habit-in-fog` | 10 | Old Habit, Hearsay, Limpet | 4.1 | finale 2 |
| K3 | `c2-enc-whole-story` | 11 | Half-Truth, Hanger-On, Hearsay | 4.7 | finale 3 |
| S | `c2-enc-rumor` | 11 | The Rumor, Hearsay | | Together moment |

**Beat scenes**

| id | What happens | Interactions |
|---|---|---|
| `c2-arrive` | A night market on stilts, split down the middle; neither half is speaking to the other. A neat barge is already moored: "Captain Sorrel Quay, the Clean Break Company. We arrived yesterday. One does like to be first." The leaflet reads: "Why mend what you can mind without?" | `choice` (take the leaflet or read it upside down); check Wits 1: find out what started the quarrel (every outcome yields a different wrong answer; all are funny; none is the truth yet) |
| `c2-settle` | Tansy Fender offers earplugs: "Hear nothing. Mind nothing." Sorrel watches from the barge, pleasantly. | Crossroads 1, `together`, flag `plugs` |
| `c2-turn` | The heroes say "Nice lanterns" to two frogs. The proud one hears "Nice lanterns". The worried one hears "Nine lanterns?" and starts counting. The fog is not repeating what was said. It is repeating what each listener was braced for. Then: what Sedge said to Mallow a week ago, and what Mallow heard. | `spotlight` Heart; lines vary by `plugs` |
| `c2-plan` | The Rumor is sitting on the market square between the two stalls, the size of a house. | Crossroads 2, `together`, flag `way`; one line if `rival` (Sorrel has already offered the market a quotation for unmooring) |
| `c2-tieup` | 4.12 with `c2-pull`. Sorrel watches the line light, folds a leaflet in half, and leaves before the toasts. The Gullible decide the heroes are news. | pull, toast, star, bunk; unlock `gullible` |

The misheard sentence, fixed for the whole chapter: Sedge said **"I would cross the whole marsh for your
soup."** Mallow heard **"I would toss the whole batch of your soup."**

**Crossroads 1, `c2-settle`:** `a` "Take the earplugs. Listen to what is left." · `b` "Decline. Stand in the
fog and listen hard." · Finesse (a) "Take one plug each. Compare what you hear." · Wits (a) "Test them: one
phrase, plugged and unplugged." · Brawn (b) "Stand in the middle. Let both sides shout." · Heart (b) "Ask
Tansy what the fog says to a seal." Both ways show the same thing by different roads: with plugs in, a hero
still "hears" the slight they were braced for; without, the same greeting comes back two ways.

**Crossroads 2, `c2-plan`:** `a` "Write the sentence down. Fog cannot read." · `b` "Say it plainly, both at
once, one to each." · Whipcord (a) "Fold the note small and flick it across." · Kelpwright (a) "Write it in
soup stock on a clean bowl." · Lightkeeper (a) "Spell it out in lanterns along the row." · Breakwater (b)
"Stand between the stalls and block the fog." · Weatherhand (b) "Thin the fog for the length of a sentence."
· Rigger (b) "String two tin cans across the square."

**Node scenes**

| id | Title | What happens | Interaction | Flags |
|---|---|---|---|---|
| `c2-s-two-queues` | Two Queues | One stall, two queues, each sure the other pushed in. | check Heart 1 | — |
| `c2-s-earplug-stand` | First Pair Free | Tansy Fender's stand. Tansy is good at this and would like you to like the Company. | `choice`; check Wits 1 (mixed: `rival`) | `rival` |
| `c2-s-gull-telephone` | Pass It On | Tell the Gullible one thing and see what comes back. | `choice` of three things to tell them | `gull-told` |
| `c2-s-lantern-boat` | The Lantern Skiff (pinned, expedition 3 row 0) | Sedge Halyard lights the causeway lamps from a skiff and does not ask for help. | check Finesse 2 | — |
| `c2-s-soup-line` | Something Is Different | Mallow is sure the soup has changed. It has not. | check Wits 1 (mixed: `favor`) | `favor-soup` |
| `c2-s-echo-reeds` | The Reeds Answer | A stand of reeds repeats you, a beat late and slightly improved. | sealed check Wits 3, once; flourish gives 1 ember salt and a codex line | `reeds` |
| `c2-s-sorrel-tea` | Tea on the Barge | Sorrel offers tea. It is good tea. The conversation is entirely civil and nobody wins it. Sorrel, of a line: "They are heavier than they look. I am told." | `choice`: accept or decline, both fine; tag `quiet` | `tea` |
| `c2-s-barnaby-lantern` | A Lantern With Legs | Barnaby Crank in a lantern shell. "I heard you needed things. I may have heard wrong." | `choice`; `spotlight` Finesse | — |

**The pull `c2-pull`, "The Same Sentence"**

- Ends: "Mallow's stall" and "Sedge's stall".
- Step 1, no puzzle. Heave: "You each take a side of the square. The Rumor sways between you, listening."
- Step 2, two puzzles at once. Clue to the Sedge end (Sedge says it again, once, quietly): "I would cross the
  whole marsh for your soup." Asked of the Mallow end: "What did Sedge say?" Options: "I would cross the whole
  marsh for your soup." (right), "I would toss the whole batch of your soup." ("Mallow nods grimly. That is the
  one Mallow already has."), "I would boss the whole march for your scoop." ("The fog likes that one and tells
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

**Festival.** The Gullible announce whatever they were told in `c2-s-gull-telephone`, nearly: 1 "The ferry is
a lime! Pass it on!" 2 "The soup is wood! Pass it on!" 3 "The Tenders are here to kelp! Pass it on!" With no
`gull-told`: "Nobody has told us anything! Pass it on!" Sorrel's exit line by `tea`: accepted, "You make a
decent cup of company. Do keep the leaflet." Declined or not met, "Another time. There is always another
island." Bunk list `c2-bunk`: Mallow Grommet ("Cooks. Asks what you thought. Wants details."), Sedge Halyard
("Says one thing a night. Fixes the lamps."), a Gull ("Believes whatever you tell it. Tells everyone.").
`give`: Tin Can, This End and Tin Can, That End.

### 6.6 Chapter 3 — Postage Due (Tin Whistle Cliffs)

**Encounters**

| # | id | Level | Foes | Weight | Notes |
|---|---|---|---|---|---|
| U1 | `c3-enc-light-airs` | 12 | Sulk x2, Lone Mitten | 2.6 | pinned, expedition 1 row 1; `speed-order` |
| U2 | `c3-enc-returned-mail` | 12 | Lone Mitten x2, Sulk | 2.2 | |
| U3 | `c3-enc-cross-winds` | 12 | Huff, Sulk | 2.6 | |
| U4 | `c3-enc-gossip-column` | 13 | Hearsay x2, Huff | 2.8 | |
| U5 | `c3-enc-held-post` | 13 | Hanger-On, Sulk | 2.6 | |
| U6 | `c3-enc-ledge-traffic` | 13 | Lone Mitten x3, Sulk | 2.8 | |
| U7 | `c3-enc-two-huffs` | 14 | Huff x2 | 3.2 | |
| U8 | `c3-enc-undeliverable` | 14 | Hanger-On, Lone Mitten, Sulk | 3.2 | |
| K1 | `c3-enc-cold-snap` | 13 | Cold Snap, Sulk | 3.5 | finale 1 |
| K2 | `c3-enc-key-to-nothing` | 13 | Key to Nothing, Lone Mitten x2 | 3.7 | finale 2 |
| K3 | `c3-enc-cold-snap-returns` | 14 | Cold Snap, Huff, Sulk | 5.1 | finale 3; guards the back room |
| S | `c3-enc-return-to-sender` | 14 | Return to Sender, Sulk | | Together moment |

**Beat scenes**

| id | What happens | Interactions |
|---|---|---|
| `c3-arrive` | A cliff town strung with bunting, all of it blowing the wrong way. Puffins take off with full satchels and land with full satchels. Postmaster Hawser: "We deliver. The wind returns. We have a form for it now. Form 9-R, Acknowledgement of Non-Departure." | check Brawn 1: hold a mail kite on the ledge (setback: the kite takes you along the ledge to the next window, where you are stamped) |
| `c3-settle` | The sorting hall is knee-deep in returned mail. Hawser offers two forms and one pencil. | Crossroads 1, `together`, flag `shift` |
| `c3-turn` | Past the Cold Snap, the back room. At the bottom of the pile is something that is not returned mail. It has no stamp. It is addressed in a small exact hand to "B. Capstan, the Far Stack". It was never posted. The wind goes round it. Hawser: "There is no form for that one." | `spotlight` Finesse; lines vary by `inkwell` and `shift`; tag `quiet` |
| `c3-plan` | The letter is on the counter. Hawser has gone to stand by the window. | Crossroads 2, `together`, flag `way` |
| `c3-tieup` | 4.12 with `c3-pull`. | pull, toast, star, bunk; unlock `waymarks` |

Nobody outside the Far Stack's door ever learns what the letter says, the players included. The pack contains
no text for it. Dabble: "I have three guesses. All of them are in the Yarn. None of them are right."

**Crossroads 1, `c3-settle`:** `a` "Work a shift on the sorting floor." · `b` "Go up to the ledge and follow
one letter." · Brawn (a) "Shift the big sacks nobody else can lift." · Wits (a) "Read the return stamps. Look
for a pattern." · Finesse (b) "Fold a paper dart and watch where it goes." · Heart (b) "Ask a tired puffin
what the wind feels like."

**Crossroads 2, `c3-plan`:** `a` "Bring Form 7-C. Ask Hawser to post it." · `b` "Offer to walk it over. Ask
nothing." · Whipcord (a) "Tie the form to the letter. One knot." · Kelpwright (a) "Make tea. Put the form
beside the cup." · Rigger (a) "Rig the stamp machine to take a blank." · Breakwater (b) "Offer to walk in
front and take the wind." · Weatherhand (b) "Ask the wind, quietly, for ten minutes." · Lightkeeper (b)
"Signal the Far Stack: something is coming."

- Way a passage: Hawser reads the form. "Notice of Intent to Be Brave. Two signatures required." / "I have
  only the one." Narration: "There are two lines at the bottom. Neither says Postmaster. {p} signs the first.
  {q} signs the second." Hawser stamps it four times, "which is three more than regulation."
- Way b passage: Hawser: "It is not Union business." / "No." / a long pause / "The stairs are slippery past
  the third landing."

**Node scenes**

| id | Title | What happens | Interaction | Flags |
|---|---|---|---|---|
| `c3-s-sorting-floor` | Pigeonholes | A wall of pigeonholes, all full, all labeled "Back". | check Finesse 1 | — |
| `c3-s-launch-ledge` | First Flight | A fledgling courier will not jump with a full satchel. | check Heart 1 | — |
| `c3-s-window-three` | Window Three | Three service windows. One puffin, moving between them, with a different hat for each. | check Wits 2 | — |
| `c3-s-yarrow-tuesday` | Not on Tuesdays (pinned, expedition 3 row 0) | Yarrow Lanyard flies every day but one and will not say why. | `choice`: ask, or sort alongside and say nothing | `tuesday` |
| `c3-s-shelf-of-maybe` | The Shelf of Maybe | Letters with not quite enough address: "To the one who waves from the ferry." | `choice`: take one along (`favor`) or leave them; `spotlight` Heart | `favor-shelf` |
| `c3-s-stair-of-hats` | The Stair of Hats | Every hat the wind has taken hangs on one railing. | sealed check Finesse 3, once; flourish gives Cap of the Updraft | `hats` |
| `c3-s-hawser-inkwell` | After Hours | Hawser's office, lamp on. The Postmaster is writing something that is not a form, and slides Form 4 over it. No check, no jokes at Hawser's cost. | `spotlight` Wits; tag `quiet` | `inkwell` |
| `c3-s-barnaby-mailbox` | A Mailbox With Legs | Barnaby Crank in a mailbox. "Everything here was returned to sender. Today I am the sender." | `choice` | — |

**The pull `c3-pull`, "To the Door"**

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
word where the other Tender will walk." Bunk list `c3-bunk`: Yarrow Lanyard ("Will reorganize your post. You
have post now."), Briar Capstan ("Sundays only. Brings a lamp."), the Parcel Nobody Claimed ("Ticks faintly.
Seems content."). `give`: Carbon Copy, Top and Carbon Copy, Under.

### 6.7 Loose End text

Each member has a `name`, a codex line (110 characters) and a settle line under `<id>.settle`.

| id | Codex line |
|---|---|
| `fray-bit` | "An end that came undone and has not decided what to do about it." |
| `kink` | "A bend that became a habit. Ties your last move to your next one." |
| `tangle` | "Several ends that agree on nothing except each other." |
| `odd-sock` | "Had a pair once. Runs from anyone who is not it." |
| `lone-mitten` | "Dropped in a hurry. Still waving, slightly." |
| `key-to-nothing` | "Opens something. Has stopped saying what." |
| `limpet` | "Holds on. That is the whole plan." |
| `old-habit` | "Has been here longer than you and intends to be here after." |
| `hanger-on` | "Arrived with someone else. Stayed." |
| `hearsay` | "Repeats what you just did, nearly." |
| `half-truth` | "Accurate as far as it goes. It does not go far." |
| `sulk` | "A small grey cloud that would rather not discuss it." |
| `huff` | "Left the room. Brought the weather." |
| `cold-snap` | "Said one sharp thing. Lowered the temperature for a week." |

Settle line examples: Odd Sock, "The Odd Sock sits down. It would like, if it is no trouble, to be taken
home." Limpet, "The Limpet lets go, looks at what it was holding, and seems surprised it was only a rock."
Hearsay, "The Hearsay says one true thing, quietly, and goes flat as a label." Sulk, "The Sulk rains for about
four seconds. Then it is just a small cloud, and rather a nice one." Fray-Bit, "The Fray-Bit lies down in a
neat coil, which is all it ever wanted to be."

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

**Banter sets.** One set per chapter (`cN-banter`). An exchange is 2 to 4 lines between hero slots `p` and
`q`. A line has a base `text` and optional `by` variants keyed by temperament id. The player picks, for each
line, the variant for the speaker's first temperament, else the second, else the base. Use the temperament ids
core exports; across a chapter every core temperament has at least two variant lines. The examples use sample
ids.

```ts
exchange('c0-b-badge', [
  say('p', 'Do we get a badge?'),
  say('q', 'We got a form.', { bold: 'We got a form. I signed it very large.' }),
  say('p', 'Is the form the badge?', { curious: 'Do you think the form is the badge?' }),
  say('q', 'I think the rope is the badge.', { wry: 'The form is the badge, the pay and the pension.', gentle: 'I think you are meant to keep the rope.' }),
]),
exchange('c1-b-tidy', [
  say('p', 'You tidied that frond very carefully.', { wry: 'You said sorry to that frond. Twice.' }),
  say('q', 'It was the right amount.', { steady: 'It was the right amount. I measured.', bold: 'I could have taken twice as much off.' }),
  say('p', 'The fish is still watching.'),
  say('q', 'Let it watch.', { curious: 'What do you think it is writing down?' }),
]),
exchange('c2-b-reeds', [
  say('p', 'Did you say left at the reeds?'),
  say('q', 'I said nothing. I have said nothing for an hour.'),
  say('p', 'Then who have I been agreeing with?', { wry: 'Then I owe the fog an apology. We had plans.' }),
]),
exchange('c3-b-one-line', [
  say('p', 'One long letter a year, or one line every day?'),
  say('q', 'One line. Every day.', { bold: 'Both. Send both.', wry: 'One line. I have seen your handwriting.' }),
  say('p', 'What would the line say?'),
  say('q', 'Ask me tomorrow.', { gentle: 'Depends on the day. Ask me tomorrow.' }),
]),
```

### 6.9 Regional items (30 base definitions)

Text is item text: dry understatement, 110 characters. "Trait" is the intent; map it to the nearest core trait id.

| Ch. | id | Name | Slot | Stat | Trait intent | Source | Text |
|---|---|---|---|---|---|---|---|
| 0 | `standard-issue-coil` | Standard Issue Coil | Tool | power | none | loot | "Issued to every Tender. Returned by few." |
| 0 | `second-best-oar` | Second-Best Oar | Tool | power | basic move is Swift on round 1 | loot | "The best oar is kept for visitors." |
| 0 | `harbor-grey-slicker` | Harbor-Grey Slicker | Garb | ward | none | loot | "Waterproof on the outside. Honest about the inside." |
| 0 | `biscuit-tin-empty` | Biscuit Tin, Empty | Memento | poise | Rally restores a little more | story: `c0-q-biscuit-run` | "Rattles encouragingly." |
| 0 | `left-mooring-glove` | Left Mooring Glove | Charm | ward | Twin | tie-up | "One of a pair. The other is around here somewhere." |
| 0 | `right-mooring-glove` | Right Mooring Glove | Charm | ward | Twin | tie-up | "One of a pair. Knows exactly where the other is." |
| 1 | `blunt-shears` | Blunt Shears | Tool | power | cashing Snagged gives a little cover | loot | "Sharp enough. Nobody here wanted sharper." |
| 1 | `lamp-for-noon` | Lamp for Noon | Tool | power | your Lit lasts a round longer | loot | "For places where midday needs a hand." |
| 1 | `wrasse-approved-trowel` | Wrasse-Approved Trowel | Tool | power | none | loot | "Approved is a strong word. It was looked at and not rejected." |
| 1 | `kelp-twine-belt` | Kelp Twine Belt | Garb | poise | none | loot | "Holds up trousers and, at a pinch, a conversation." |
| 1 | `kneeler-of-long-use` | Kneeler of Long Use | Charm | ward | Guard gives a little cover next round | loot | "Has two dents in it. They are not yours yet." |
| 1 | `seed-packet-unlabeled` | Seed Packet, Unlabeled | Memento | poise | first check each expedition rolls one die twice, keep the better | story: `c1-s-labels` flourish or trader | "Plant it and find out. That is the label." |
| 1 | `graft-upper` | Graft, Upper | Charm | poise | Twin | tie-up | "Takes, when held next to its other half." |
| 1 | `graft-lower` | Graft, Lower | Charm | poise | Twin | tie-up | "Has roots. Lacks ambitions. See other half." |
| 2 | `complimentary-earplugs` | Complimentary Earplugs | Charm | ward | the first hit each untangling is softened | story: Crossroads way a, or trader | "First pair free. The Company does not say what the second pair is." |
| 2 | `firefly-jar-half-full` | Firefly Jar, Half Full | Tool | power | your Lit also shows the foe's next intent | loot | "The fireflies consider it half full. They were asked." |
| 2 | `fog-damp-shawl` | Fog-Damp Shawl | Garb | ward | none | loot | "Never fully dry. Never fully minds." |
| 2 | `soup-ladle-of-record` | Soup Ladle of Record | Tool | power | steadying moves restore a little more | loot | "Has served eleven thousand bowls and one argument." |
| 2 | `reed-whistle` | Reed Whistle | Charm | poise | a pinned Signal gives the partner 1 cover | loot | "One note. It is the right note about a third of the time." |
| 2 | `second-hand-whisper` | Second-Hand Whisper | Memento | poise | none | loot | "You did not hear this from us." |
| 2 | `tin-can-this-end` | Tin Can, This End | Memento | power | Twin | tie-up | "Works best with string. Works at all with string." |
| 2 | `tin-can-that-end` | Tin Can, That End | Memento | power | Twin | tie-up | "Somebody is on the other end. Probably." |
| 3 | `regulation-satchel` | Regulation Satchel | Garb | poise | none | loot | "Holds forty letters or one very good sandwich." |
| 3 | `polite-letter-opener` | Polite Letter Opener | Tool | power | Swift moves hit a little harder on round 1 | loot | "Opens envelopes. Asks first." |
| 3 | `cap-of-the-updraft` | Cap of the Updraft | Garb | ward | on a turned round, your Slow moves gain cover | story: `c3-s-stair-of-hats` flourish | "Has left three owners. Seems settled now." |
| 3 | `stamp-lightly-licked` | Stamp, Lightly Licked | Charm | power | none | loot | "Still good. Mostly." |
| 3 | `windy-day-paperweight` | Windy Day Paperweight | Charm | ward | cannot be moved in turn order by weather | loot | "Its whole job is staying. It is very good at its job." |
| 3 | `bunting-offcut-scarf` | Bunting Offcut Scarf | Garb | poise | none | loot | "Three triangles and a knot. Festive in any wind." |
| 3 | `carbon-copy-top` | Carbon Copy, Top | Memento | poise | Twin | tie-up | "Says what it says." |
| 3 | `carbon-copy-under` | Carbon Copy, Under | Memento | poise | Twin | tie-up | "Says the same thing, slightly fainter." |

If core has no trait close to an intent, ship the item with no trait rather than inventing one.

### 6.10 Side errands and Tending

**Side errands** (17)

| Ch. | id | Title | Giver | Steps | XP |
|---|---|---|---|---|---|
| 0 | `c0-q-sole-mates` | Sole Mates | an Odd Sock, settled | `both`: one partner finds the other sock, one finds whose feet they are | 30 |
| 0 | `c0-q-biscuit-run` | Biscuit Run | Marigold Bilge | scene with check Brawn 0: haul the crate up from the quay. It is empty. She is not surprised. Gives Biscuit Tin, Empty. | 15 |
| 1 | `c1-q-second-opinion` | A Second Opinion | Burdock, for the wrasse | `both`: each partner marks the frond they think the wrasse dislikes. It dislikes neither frond and both of you. | 30 |
| 1 | `c1-q-night-shears` | Tool Shed | Burdock Shackle | settle 3 Limpets off the shed door, then a scene | 20 |
| 1 | `c1-q-form-3-g` | Form 3-G | Clover Thimble | scene: three spines' signatures for Permission to Compost | 15 |
| 1 | `c1-q-lamp-round` | Lamp Round | the lamplighter (needs `favor-lamp`) | `both`: each partner lights one side of the row | 30 |
| 1 | `c1-q-cuttings` | Cuttings for the Ropewalk | Bosun Thistle | bring 3 spare line; "Cuttings: three. Thanks: one." | 15 |
| 2 | `c2-q-quiet-shift` | Quiet Shift | Sedge Halyard | a scene whose option labels are one gesture each: "Nod." "Point." "Shrug." | 15 |
| 2 | `c2-q-soup-of-record` | Soup of Record | Mallow Grommet (needs `favor-soup`) | `both`: each partner picks one word for tonight's soup; both words go on the board | 30 |
| 2 | `c2-q-proofs` | Proofs | Tansy Fender | scene: a Company leaflet has three typos; fix all three, or leave the funniest | 15 |
| 2 | `c2-q-lantern-round` | Lantern Round | Sedge Halyard | settle 3 Hearsays, then a scene | 20 |
| 2 | `c2-q-told-the-gulls` | Told the Gulls | the Gullible | `both`: each partner tells the gulls one thing; it comes back as one sentence | 30 |
| 3 | `c3-q-second-wind` | Second Wind | Yarrow Lanyard (needs `tuesday`) | scene with check Heart 1: hold the other end of a kite line on a Tuesday | 20 |
| 3 | `c3-q-triplicate` | Triplicate | Postmaster Hawser | scene with check Wits 2: one form, three windows, one puffin | 15 |
| 3 | `c3-q-insufficient-address` | Insufficient Address | the Shelf of Maybe (needs `favor-shelf`) | `both`: one partner asks at the quay, one on the ferry | 30 |
| 3 | `c3-q-unclaimed-hours` | Unclaimed Hours | Yarrow Lanyard | `both`: each partner sorts five letters into "try again" and "let rest"; the two piles are shown side by side, unscored | 30 |
| 3 | `c3-q-parcel-of-wind` | Parcel of Wind | Barnaby Crank | settle 2 Sulks without opening the parcel | 20 |

`both` errands never compare or score the two halves. Each half is complete on its own and the second half
adds a closing line.

A `both` errand as authored (the scene is offered to each partner; the option already taken is hidden):

```ts
scene('c0-q-sole-mates', 'Sole Mates', { est: 70, region: 'pebble-harbor',
  alt: 'A single striped sock sits on a bollard, looking out to sea.',
  yarn: 'The heroes reunited two socks. I am told this is not usually Tender work. It was the best thing all week.' }, {
  start: [
    line('narr', 'The Odd Sock from the net loft is sitting on a bollard. It has the look of someone on a platform.'),
    choice('either', [
      opt('sock', 'Look for the other sock.', 'find-sock', { if: [{ flag: 'sole-sock', op: 'unset' }], set: [['sole-sock', 1]] }),
      opt('owner', 'Look for whose feet they are.', 'find-owner', { if: [{ flag: 'sole-owner', op: 'unset' }], set: [['sole-owner', 1]] }),
    ]),
  ],
  'find-sock': [
    line('narr', 'Under the ferry bench, wedged, striped the other way round: a sock with the same idea and opposite stripes.'),
    line('narr', 'They do not rush at each other. They sit down, a small distance apart, and then less.'),
  ],
  'find-owner': [
    line('oona-tack', 'Captain Oona Tack has had cold feet since spring and has told no one. Until now. Loudly.'),
    line('narr', 'The feet in question are large, webbed, and expecting company.'),
  ],
});
```

**Tending scenes** (12)

| Ch. | id | Title | The visit |
|---|---|---|---|
| 0 | `c0-t-ladder` | The Ladder Is Lent Again | A new slip hangs on the chandlery hook. It names a Tuesday, and which one. |
| 0 | `c0-t-second-coat` | Second Coat | Fennel has finished the funnel and is looking at it as if it might want a third. |
| 0 | `c0-t-biscuits` | Biscuits Have Arrived | They have not. A crate has. Marigold mentions the tab if there is one. |
| 1 | `c1-t-year-ten` | Year Ten | Clover has started a new notebook. The first page is blank and has been for a week. |
| 1 | `c1-t-wrasse-notes` | The Wrasse Has Notes | It follows you along the new clear row. It appears to approve of one thing. |
| 1 | `c1-t-first-bed` | Burdock's First Bed | Six seedlings, each with a label, each label an apology. |
| 2 | `c2-t-two-stalls` | Soup for Two Stalls | The stalls have moved closer. There is one bench now. |
| 2 | `c2-t-gulls` | What the Gulls Are Saying Now | They are still saying it. It has drifted. |
| 2 | `c2-t-clear-night` | Clear Night | No fog. You can hear everything. The market finds this slightly alarming. |
| 3 | `c3-t-reply-paid` | Reply Paid | A letter goes up to the Far Stack each morning and one comes down each night. Both by hand. |
| 3 | `c3-t-tuesday-flight` | Tuesday Flight | Yarrow, in the air, on a Tuesday, pretending it is nothing. |
| 3 | `c3-t-pinned` | Form 2-W in the Wild | Notes pinned all along the ledge. Most are short. One is a recipe. |

One in full (about 100 words):

```ts
scene('c0-t-ladder', 'The Ladder Is Lent Again', { est: 55, region: 'pebble-harbor',
  alt: 'The chandlery. An empty hook where a ladder hangs, with a paper slip pinned to it.',
  yarn: 'The ladder is out on loan again. Everyone seems pleased about this, which I do not fully understand.' }, {
  start: [
    line('narr', 'The ladder is not at the chandlery. There is a new slip on the hook.'),
    line('bramble-cleat', 'Lent to F. Bowline. Back Tuesday. I wrote which Tuesday, this time.'),
    line('bramble-cleat', 'You told me straight, so I will tell you straight. I walked it over myself.', { if: [{ flag: 'way', op: 'lt', n: 2 }] }),
    line('bramble-cleat', 'A stubborn knot, you said. It was. I walked the ladder over myself, this time.', { if: [{ flag: 'way', op: 'gte', n: 2 }] }),
    choice('either', [
      opt('funnel', 'Ask about the funnel.', 'funnel'),
      opt('hooks', 'Count the hooks.', 'hooks'),
    ]),
  ],
  funnel: [line('bramble-cleat', 'One more coat, I am told. I have stopped asking of what.')],
  hooks:  [line('narr', 'All present. One is new, and at ladder height.'),
           line('narr', 'Fray counts the rungs from memory. It gets a different number each time and is happy with all of them.')],
});
```

### 6.11 Short copy sets

**Lesson cards** (all twelve; shared file)

| id | By | Title | Body |
|---|---|---|---|
| `basic` | Marigold | Pick a move | "Tug costs nothing. Skills cost Focus. You get one Focus a round. Do not hoard it. Do not waste it." |
| `sealed-plans` | Marigold | Seal it | "Seal your plan. Your partner seals theirs. Then both open at once. That is most of the job." |
| `marks` | Marigold | Leave a mark | "Some moves leave a mark: Soaked, Snagged, Lit and so on. A mark does nothing yet. It is a favor left for your partner." |
| `guard` | Marigold | It is winding up | "Guard halves what lands and gives you a Focus. Nobody ever regretted a Guard." |
| `rally` | Marigold | Sit down a minute | "{other} is Frazzled and sitting down with a biscuit. Rally is Swift, costs one Focus and gets them up again. Where the biscuit came from is not your concern." |
| `fray-holds` | Fray | Fray has the other end | "Fray is holding {other}'s end and following the Standing Orders {other} wrote. It is doing its best. Its best is quite good." |
| `cash-in` | Thistle | Cash-in | "Mark applied: one. Cashed by the other party: plus fifty in the hundred. Cashed by the same party: nil." |
| `tether` | Thistle | Tether | "Tether: five pips, maximum. One pip each time you cash your partner's mark. Stowage: shared." |
| `splice` | Thistle | Splice | "Tether at three. One of you opens, one finishes, same round. Cost: three pips and both moves. Yield: considerable." |
| `knots` | Dabble | Loops | "Each loop wants one mark. The shape tells you which, and whose. Untie them all and it loses a round. I drew a diagram. It is not to scale." |
| `signals` | Dabble | Signals | "You can pin a Signal to a sealed plan. It is a hint, not a plan. In the fog you may pin two, because nobody hears anything the first time." |
| `speed-order` | Hawser | Order of dispatch | "Swift, then Steady, then Slow. In each class, Tenders before Loose Ends. A mark sent Slow will not arrive for a cash-in sent Swift. Kindly plan accordingly." |

**The Yarn** (Dabble; one `yarn` line per scene, three `recap` lines per chapter). Examples:

1. `c0-turn`: "The harbor was tied up by a ladder. I mean around a ladder. The ladder did not do it on purpose."
2. `c1-arrive`: "Greenhush is a garden that won. I wore my hat with the lamp on it. It was noon."
3. `c1-turn`: "We found the old teacher's notebook. It says to cut the kelp. It has said so for eleven years. Nobody asked it."
4. `c2-arrive`: "We met a Captain Coral Key of the Clean Brake Company, who was extremely polite at us."
5. `c2-turn`: "The fog does not repeat what you say. It repeats what the other person was braced for. I said hello to it and it said nothing back, so I think it likes me."
6. `c3-arrive`: "Every letter here comes back. The puffins have a form for that now. I asked for a copy and it came back."
7. `c3-turn`: "Under all the returned letters was one that never went. I did not read it. I looked at the envelope a great deal."
8. `c3-tieup`: "The wind turned at four bells and every letter left at once. The Postmaster did not come down until morning. Nobody has filed a form about it."

Running jokes for Dabble: Sorrel's name is spelled differently in every chapter (Coral Key in chapter 2); the
count of anything is off by one; the word "heroes" is always sincere.

**Regroup lines** (both heroes Frazzled; a line, then the encounter's hint, then another go):

- "You regroup at the Kettle. It whistles in a way that might be sympathy."
- "Biscuit, sit, breathe. The Knot is not going anywhere. That is rather its whole trouble."
- "Fray has untangled itself from both of you and is pretending that was the plan."
- "Marigold's note in the kit says: 'Again, but slower.' It has always said that."
- "Nobody is cross. The kelp is not even sure you were there."

Snarl hints: Harbor Knot, "When it winds up, Guard. When a loop shows, any mark slips it." Overgrowth, "Each
loop has a shape and a side. One of you takes yours, one of you takes theirs. If Fray has the other end, give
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

**Together invitations and feed lines** (`chapter.together`, `chapter.feed`). Chapter 0: crossroads "A
decision at the quay. It wants two votes."; snarl "The Harbor Knot is ready when you both are."; tieup "Two
ends, one rope. Pull when you are both about."; feed, snarl "The Harbor Knot is settled. A ferry was
involved."; feed, tied "Pebble Harbor is tied. The ladder is home. {star} is on the chart."

**Form numbers in use** (never reuse a number for a different form): 7-C Notice of Intent to Be Brave; 3-G
Permission to Compost; 9-R Acknowledgement of Non-Departure; 4 (Hawser's blotter, purpose never given); 2-W
Short Note, Pinned. Reserved for later packs: 12-B.

### 6.12 Art ids this pack refers to

The content suite checks every art id against `ART_IDS` and `WORLD_ART_IDS`. These are the ids this pack uses;
each falls back to the generic id in the last column if the art kits do not carry it yet.

| Used for | Ids | Fallback |
|---|---|---|
| Region palette and backdrop | `pebble-harbor`, `greenhush`, `the-mutterings`, `tin-whistle-cliffs` | none: these four are required |
| Snarl figure | `the-harbor-knot`, `the-overgrowth`, `the-rumor`, `return-to-sender` | the region's family shape, repeated |
| Snarl center | `borrowed-ladder`, `teachers-notebook`, `misheard-compliment`, `unposted-letter` | `center-generic` |
| Loose Ends | the 14 ids in 4.5 | family base shape at that tier |
| NPC portraits | the 12 ids in 6.2 and the 8 core cast ids | species silhouette: `npc-bird`, `npc-urchin`, `npc-frog`, `npc-seal`, `npc-turtle`, `npc-fish`, `npc-crab` |
| Item icons | the 30 ids in 6.9 | `item-tool`, `item-garb`, `item-charm`, `item-memento` |
| Condition icons | `home-waters`, `thick-growth`, `say-it-twice`, `turned-wind` | `cond-generic` |
