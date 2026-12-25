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
