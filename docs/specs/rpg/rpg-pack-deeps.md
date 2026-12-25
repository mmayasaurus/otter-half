# `rpg-pack-deeps` — Pack: The Deeps (chapters 7 to 9)

Kit · size L · priority 2 · depends on `rpg-engine`, `rpg-content` · lives in `src/kits/rpg-pack-deeps/`

Read with `docs/specs/rpg/_overview.md` (binding vocabulary, numbers, kit sketches) and
`docs/specs/rpg/rpg-content.md` (pack contract, validator, balance gate). Where this spec and the overview
disagree, the overview wins. Where this spec and the published `rpg-engine` types disagree, the engine's types
win and the builder follows the fallback table in section 4.12. Nothing in this kit is code that runs rules:
it is typed data, plus tests.

Build order inside the kit (must-have first): **chapter 7, then the chapter 9 finale, then chapter 8, then
Far Lines conditions, then Tending extras.**

---

## 1. Summary and fantasy

The Deeps is the last third of the saga: the two Tenders go north to **Winterline**, where a village split
down the middle is lighting a lantern every night for a half it believes left; down to **Belowdecks**, where
the anglerfish of the Lamplit keep everything ever dropped overboard, including something each hero dropped
on the day they were sworn in; and finally to **The First Mooring**, where there is nobody to untangle at all,
only two very old Tenders who need word brought between them and four hands on one knot.

For two players it is the part of the story where the game stops asking "can you two settle this?" and starts
asking "will you two do this small thing at the same moment?": two lanterns in one round, two pages in one
paper boat, two ends of the oldest line. After the finale the pack keeps giving: Tending visits to the three
islands, twelve Far Lines conditions that change how a repeatable expedition plays, and the late gear
(two Twin pairs, four Storied two-key recipes) that gives level 24 to 30 something to reach for.

The pack is content only. It ships no screens, stores nothing and sends nothing.

---

## 2. Modes and two-player model

The pack has no modes of its own. It writes the content that the features play, so this section says what
each partner sees and does in the moments this pack designs, and what happens when the partner is away.
All state lives in `rpg-save` documents (section 5); the pack only names flags, seal contexts and ids.

| Moment (chapter) | Both here (Live) | Apart (Relay) | Partner away (Fray holds their end) |
|---|---|---|---|
| **Lane choice at Winterline** (7) | Lane 0 is the north floe, lane 2 the south floe, lane 1 the water between. The sealed route vote decides which half of the village the pair hears from next. Each phone shows the same three lanes and the partner's Waymarks. | Each seals a vote when they open the map; the fork resolves by `rpg-save`'s route rule. | The present partner's vote stands under the normal 2 hour rule. Every scene exists for either lane, so no story is locked. |
| **The Long Quiet** (7 Snarl) | On every second round two lantern Knots show: seat `a`'s phone labels the north lantern "yours", seat `b`'s the south lantern "yours". Each seals a plan; the reveal shows both lanterns catch in the same round and the fog thin, or one catch and gutter. | Lantern rounds are fixed (rounds 2, 4, 6 …) and shown in the three-round intent strip, so each partner can place their lantern action in the right slot of a sealed three-round plan without talking. | The Snarl is a Together moment and waits up to 24 hours (overview R9). After that Fray lights the absent hero's lantern by Standing Orders. The encounter is tuned so either seat can be Fray (section 4.2.4). |
| **Pigeonholes** (8) | A browse scene: either partner may open a pigeonhole; both phones show the label that was opened and who opened it. | Each opens some on their own; opened labels are remembered in a flag counter, so the second partner sees "already looked in" ticks. | Fully playable alone. |
| **What you lost** (8, the Turn) | Each partner privately picks what their own hero lost in chapter 0 (only asked if chapter 0 did not record it). Picks reveal together. Each hero then receives their own found thing. | Each picks when they arrive; the scene continues for whoever is there, and the second pick lands later. | The present partner picks for their own hero only. The absent hero's found thing stays in the pigeonhole and is handed over by a 20 second Tending scene whenever they next visit. |
| **The Unsaid's two pages** (8 tie-up) | Each phone privately offers a blank page. Each partner privately chooses to write one line or leave the page blank. Nothing either wrote leaves their own phone unless both chose to write and both folded their page into the boat. Both then read both lines at the same instant. Otherwise both see the same gentle blank-boat scene. | Same flow, spread over time. The partner who is done sees only "The boat needs both pages before it goes anywhere", with no hint of what the other chose or when. | The beat is not offered. The blank-boat scene plays and two blank pages go into the heroes' pigeonhole, where a Tending scene offers the moment again, for ever, with no flag and no notice. |
| **Word Between** (9) | The lead alternates by scene. The lead's phone shows three true things the old Tender just said and asks which one to bring to the other end; the other phone shows the same three, greyed, with "{name} is choosing". Every option is right; each changes the answer the heroes get. | The lead picks when they arrive; if the lead is the absent partner, the present partner picks (ordinary scene, not a Together moment). | Fully playable alone, paced by Steps. |
| **Four hands** (9 tie-up) | The two-ended pull, played live: both partners heave on their own phone while Hale and Hartley are drawn holding the standing end. The last line lights. | Each takes up their end when they arrive; the knot draws tight when the second end is pulled. | Together moment: waits up to 24 hours, then Fray takes the absent end (Fray is, it turns out, a strand of this very line). A short scene, "Room for one more paw", lets the absent partner add their paw on any later day; that is when the pair's Pearl half lands. |
| **Tending and Far Lines** (after 9) | Shared offers, the same on both phones (keyed rolls). Played together or alone, never spending Steps. | Same. | Same; Fray holds the other end. |

Rules that hold for every moment above:

- **No moment in this pack can be lost, expire, or be locked for good.** A Snarl that goes badly is "regrouping
  at the Kettle" with a hint line and another go. A blank page can be filled on any later visit.
- **Offline.** The pack is bundled data; once chapter 7, 8 or 9 has been opened on a phone it plays offline.
  Solo play continues offline; anything that needs the partner's sealed half (a lantern plan, a vote, a page)
  queues on the writer's phone and resolves when either phone is next online, exactly as `rpg-save` specifies.
- **No copy in this pack mentions how long anyone has been away or what a partner has not done.** The
  content test enforces the banned-word list of overview section 8.

---

## 3. Public API (this is a kit: no screens)

### 3.1 Entry point

One runtime entry, discovered by `rpg-content`'s `import.meta.glob('../rpg-pack-*/index.ts')`. Features never
import this kit; they reach its content through `useContent()` / `loadChapter()`.

```ts
// src/kits/rpg-pack-deeps/index.ts
import type { ChapterPack } from '@/kits/rpg-engine';

declare const packs: ChapterPack[];            // exactly [ch7, ch8, ch9], in chapter order
export default packs;

export const PACK_ID = 'rpg-pack-deeps';
export const PACK_CHAPTERS = ['ch7', 'ch8', 'ch9'] as const;

/** Stable ids other tests may want to name. Runtime code never needs these. */
export const DEEPS = {
  regions: { ch7: 'winterline', ch8: 'belowdecks', ch9: 'the-first-mooring' },
  snarls: { ch7: 'ch7-long-quiet', ch8: 'ch8-unsaid' },                 // ch9 has none
  pulls: { ch7: 'ch7-across-the-crack', ch8: 'ch8-paper-boat', ch9: 'ch9-first-knot' },
  twins: ['ch7-twin-lanterns', 'ch8-twin-tickets'],
  storied: ['ch9-st-lantern', 'ch9-st-gansey', 'ch9-st-compass', 'ch9-st-strand'],
  conditions: ['far-following-wind', 'far-clear-night', 'far-slack-tide', 'far-market-day', 'far-good-company',
    'far-warm-current', 'far-thick-fog', 'far-head-wind', 'far-spring-tide', 'far-cross-swell', 'far-flat-calm',
    'far-kelp-bloom'],
  unsaid: { tieupScene: 'ch8-tieup', both: 'ch8-unsaid-boat', blank: 'ch8-unsaid-blank', later: 'ch8-tend-two-pages' },
  finale: { fixedMap: 'ch9-e2-fixed', tieupScene: 'ch9-tieup', latePaw: 'ch9-late-paw', epilogue: 'ch9-epilogue' },
} as const;
```

Imports allowed in this kit: types from `@/kits/rpg-engine`; `definePack`, `definePrompts`, `fx`, `move`,
`CORE_IDS` and `HERO_NAME_MAX` from `@/kits/rpg-content`; in `*.test.ts` only, `@/kits/rpg-content/testing`,
`loadCore`, `buildIndex`, and the read-only JSON `../rpg-content/ids.lock.json`. Nothing else: no React, no
SDK, no `rpg-save`, no art kits (art is referred to by id).

### 3.2 What each `ChapterPack` contains

Counts are the v1 budget. "Core" means the entry refers to a core id and adds nothing.

| List in `definePack({...})` | ch7 Winterline | ch8 Belowdecks | ch9 The First Mooring | Notes |
|---|---|---|---|---|
| `chapter` (`ChapterDef`) | 1 | 1 | 1 | 4, 4 and 2 expeditions; ch9 has `snarl: undefined` |
| `region` (`RegionDef` with `RegionRules`) | 1 | 1 | 1 | lane tags, node weights, pools per expedition |
| `npcs` (locals) | 4 | 3 | 0 (Hale and Hartley are core ids) | art `folk-seal-n`, `folk-angler-n` |
| `looseEnds` (upper-tier variants) | 8 | 8 | 0 | one tier 3 or 4 variant per family per chapter, section 4.5 |
| `moves` | 14 | 14 | 3 | includes the Snarls' moves |
| `encounters` | 17 (12 untangle, 4 knotty, 1 Snarl) | 17 | 6 (5 untangle, 1 knotty) | section 4.2.3 |
| `snarls` | 1 | 1 | 0 | |
| `pulls` | 1 | 1 | 1 | the tie-up's two-ended pull |
| `scenes` | 18 story + 6 Tending | 19 story + 6 Tending | 14 story + 4 Tending | section 6.1 |
| `lines` (battle and hint lines by id) | 14 | 14 | 4 | Snarl phase lines, regroup hints |
| `banter` (region set) | 1 set of 8 exchanges | 1 set of 8 | 1 set of 6 | flavored by temperament |
| `camps` | 1 | 1 | 1 | 4 settle vignettes each |
| `prompts` (Kettle) | 12 | 12 | 8 | depth split in section 6.5 |
| `quests` (errands for islanders) | 3 | 3 | 1 | |
| `oddJobs` | 6 | 6 | 3 | |
| `errands` (timed) | 2 | 2 | 0 | |
| `lootTables` | 5 | 5 | 2 + 4 Far Lines | |
| `items` (late bases) | 5 + 2 Twin halves | 4 + 2 Twin halves + 6 found things | 2 + 4 Storied | 25 bases in all |
| `twins` | 1 | 1 | 0 | |
| `recipes` | 0 | 0 | 4 Storied (two-key) | |
| `conditions` (Far Lines) | 0 | 0 | 12 | they ship in ch9 because Far Lines open after the finale |
| `lists` (for `pick` beats) | 0 | 1 (`ch8-lost`, 6 entries) | 0 | |
| `fallbackMaps` | 2 (story, far) | 2 | 3 (story, far, and the fixed `ch9-e2-fixed`) | |
| `yarn` (Dabble's templates) | 10 | 10 | 8 | |
| `feed` (feed line templates) | 3 | 3 | 3 | |

Level stamps expected in `rpg-content`'s manifest (asserted by a test in this kit, not edited by it):
`ch7` `levelBand: [18, 20]`, `ch8` `[20, 22]`, `ch9` `[22, 24]`. Far Lines and Tending content from this pack
plays at the party's own level, 24 to 30.

### 3.3 Shapes this pack fills

The overview names these types without spelling them out. The pack is written against the shapes below. Each
is the smallest shape that carries what the content needs; the builder maps field names to whatever
`rpg-engine` publishes (section 4.12 lists what to do when a field has no home).

```ts
import type { Id, MarkId, TraitId, NodeKind, Slot, Rarity, Effect, Order, Beat, Bundle } from '@/kits/rpg-engine';

type FlagCond = { flag: string; chapterId?: Id; op: 'eq' | 'gte' | 'lt'; n: number };      // default chapter: this one
type Option = { id: Id; label: string; tag?: string; set?: Record<string, number>; to?: Id; if?: FlagCond[] };

interface ChapterDef {
  id: Id; index: number; title: string; regionId: Id;
  expeditions: { index: number; title: string; level: number; trailhead: Id /* scene */; camp: Id;
    finale: { kind: 'knotty' | 'snarl' | 'scene'; defId: Id }; fixedMap?: Id }[];
  snarl?: Id; tieup: Id /* scene */; festival: Id /* scene */; regroup: Id /* scene shown after a regroup */;
  tending: { sceneId: Id; weight: number; once?: boolean; if?: FlagCond[] }[];
  trader: { stock: { itemId?: Id; matId?: Id; n?: number; priceTier: 1 | 2 | 3 }[] };
  yarnKinds: Id[]; feed: { snarl?: string; tied: string; star: string };
}
interface RegionDef { id: Id; name: string; blurb: string; art: Id; rules: RegionRules }
interface RegionRules {
  laneTags?: [string, string, string];                       // tag stamped on MapNode.tags by lane
  weights: Partial<Record<NodeKind, number>>;                // rows 1-3 and 5-7 only
  pools: { expedition: number; untangle: Id[]; knotty: Id[]; scene: Id[]; cache: Id[]; laneOnly?: Record<Id, 0 | 1 | 2> }[];
  far: { untangle: Id[]; knotty: Id[]; scene: Id[] };        // Far Lines pools, played at party level
  weather?: { id: Id; pct: number };                         // chance an untangling starts under this weather
}
interface NpcDef { id: Id; name: string; role: string; art: Id; voice: string /* one-line note for writers */ }
interface SceneDef { id: Id; title: string; regionId: Id; kind: 'trailhead' | 'pool' | 'turn' | 'snarl-intro' | 'regroup'
  | 'tieup' | 'festival' | 'tending' | 'epilogue' | 'quest'; together?: boolean; beats: (Beat & { id: Id })[] }
interface MoveDef { id: Id; name: string; speed: 'swift' | 'steady' | 'slow'; target: 'hero' | 'heroes' | 'self' | 'kin';
  effects: Effect[]; card: string }
interface KnotPattern { everyRounds: number; firstRound: number; lands: 0 | 1 /* rounds after showing */;
  show: { need: MarkId | 'any'; by?: 'a' | 'b' | 'either' }[]; windUp: Id /* move id used if not all untied */ }
interface PullDef { id: Id; name: string; regionId: Id; heaves: number; helpers?: Id[] /* npc ids drawn holding on */;
  lines: { start: string; heave: string[]; done: string } }
interface CampDef { id: Id; regionId: Id; settles: string[]; banterSetId: Id; promptIds: Id[]; visitors?: Record<Id, string> }
interface PromptInput { id: Id; text: string; depth?: 'sparks' | 'embers' | 'deep-coals';
  form?: 'open' | 'guess' | 'either-or' | 'co-written' | 'appreciation' | 'remember-when' | 'dream' | 'naming' }
interface QuestDef { id: Id; title: string; blurb: string; giver: Id; steps: { id: Id; text: string; by: 'a' | 'b' | 'either' | 'both';
  run?: { kind: NodeKind; defId: Id } }[]; reward: Bundle; pair: boolean }
interface OddJobDef { id: Id; title: string; text: string; goal: { counter: string; n: number; regionId?: Id }; pair?: boolean; reward: Bundle }
interface ErrandDef { id: Id; title: string; hours: 2 | 4 | 8; tableId: Id; dockets: string[] /* return notes */ }
interface LootTableDef { id: Id; rolls: number; entries: { weight: number; mat?: Id; n?: [number, number];
  item?: Id | `any-${Slot}`; rarityMin?: Rarity; recipe?: Id }[]; pity?: { key: string; after: number; entry: number } }
interface ItemBaseDef { id: Id; name: string; desc: string; slot: Slot; art: Id; stat: 'poise' | 'power' | 'ward';
  ilvl: [number, number]; rarityMin: Rarity; traitId?: Id; twinId?: Id; source: 'drop' | 'quest' | 'craft' | 'story' }
interface TwinDef { id: Id; name: string; halves: [Id, Id]; desc: string; onStart: Effect[] /* applied to the party at battle start */ }
interface RecipeDef { id: Id; makes: Id; twoKey: true; each: Record<Id, number> /* cost from EACH partner */;
  needs?: FlagCond[]; workbench: 1 | 2 | 3 | 4 | 5 }
interface ConditionDef { id: Id; name: string; blurb: string; icon: Id; kind: 'fair' | 'foul'; weight: number;
  mods: ConditionMod[]; reward: { tableId: Id; finaleTableId: Id; xpPct: number; matPct: number; bonusMat?: Id } }
type ConditionMod =
  | { k: 'weather'; id: Id }                                   // every untangling starts under this weather
  | { k: 'nodeBias'; add: Partial<Record<'untangle' | 'knotty' | 'scene' | 'trader' | 'cache', number>> }
  | { k: 'guarantee'; kind: 'trader' | 'cache'; rows: number[] }
  | { k: 'reveal'; rows: -1 | 2 }                              // chart reveal, never below "the next row"
  | { k: 'foeLevel'; delta: 1 }                                // ignored on gentler tuning
  | { k: 'familyBias'; family: Id; pct: number }               // more of one Loose End family
  | { k: 'start'; focus?: 1; tether?: 0 | 2; paws?: -1 }       // per untangling (focus, tether) or per expedition (paws)
  | { k: 'between'; poisePct: number }                         // Poise recovered after every node
  | { k: 'traderPct'; pct: -10 };
```

### 3.4 Usage

How the registry sees the pack (nobody writes this by hand):

```ts
const mods = import.meta.glob('../rpg-pack-*/index.ts');        // in rpg-content
const { default: chapters } = await mods['../rpg-pack-deeps/index.ts']();   // ChapterPack[] for ch7, ch8, ch9
```

A chapter file inside the kit:

```ts
// src/kits/rpg-pack-deeps/ch7/index.ts
import { definePack, definePrompts, fx, move, CORE_IDS } from '@/kits/rpg-content';
import { scenes } from './scenes'; import { tending } from './tending';
import { encounters, snarl, moves, lines } from './battles';

export const ch7 = definePack({
  id: 'ch7',
  chapter: { id: 'ch7', index: 7, title: 'Lanterns', regionId: 'winterline', snarl: 'ch7-long-quiet',
    tieup: 'ch7-tieup', festival: 'ch7-festival', regroup: 'ch7-regroup', expeditions: [/* section 4.2.2 */], /* ... */ },
  region: { id: 'winterline', name: 'Winterline', art: 'region-winterline', blurb: 'Two halves of one village, drifting.',
    rules: { laneTags: ['north', 'between', 'south'], weights: { untangle: 5, scene: 3, cache: 1, trader: 1 }, /* ... */ } },
  moves, encounters, snarls: [snarl], lines, scenes: [...scenes, ...tending],
  prompts: definePrompts([{ id: 'ch7-k-lantern', text: 'Who would you light a lantern for, no questions asked?', depth: 'embers' }]),
  // npcs, looseEnds, pulls, banter, camps, quests, oddJobs, errands, lootTables, items, twins, fallbackMaps, yarn, feed
});
```

The pack's own test (the same pattern as the Shallows pack):

```ts
// src/kits/rpg-pack-deeps/content.test.ts
import { validateAll, balanceGate, mapGate, mergeLocks } from '@/kits/rpg-content/testing';
import { loadCore } from '@/kits/rpg-content'; import { buildIndex } from '@/kits/rpg-engine';
import packs from './index'; import coreLock from '../rpg-content/ids.lock.json';
import lock from './ids.lock.json'; import allow from './lint-allow.json';

const core = await loadCore();
test('valid', () => expect(validateAll({ core, chapters: packs, lock: mergeLocks(coreLock, lock), allow })).toEqual([]));
test('in band', () => expect(balanceGate({ index: buildIndex(core, packs), seeds: 500 }).filter((r) => !r.ok)).toEqual([]));
test('maps', () => expect(mapGate({ index: buildIndex(core, packs), seeds: 1000 }).filter((r) => !r.ok)).toEqual([]));
```

How a consumer reads a Far Lines condition (in `rpg-quests`; shown so the data contract is clear):

```ts
const all = index.all('condition') as ConditionDef[];
const fair = pickWeighted(campaign.seed, rollKey('far', weekKey, slot, 'offer', 'pick'), all.filter((c) => c.kind === 'fair'));
// the chosen ids are written into the expedition document when it is created, and never rolled again
```

How the scene player meets the unsaid beat (in `rpg-story`; the pack supplies the scenes on both sides of it):

```ts
// ch8-tieup, abridged
[{ id: 'b07', k: 'line', who: 'narrator', text: 'The Unsaid holds out two pages. Both are blank.' },
 { id: 'b08', k: 'unsaid' },                                        // rpg-story runs section 4.3.5, then sets sys-unsaid
 { id: 'b09', k: 'goto', to: 'ch8-unsaid-boat', if: [{ flag: 'sys-unsaid', op: 'eq', n: 1 }] },
 { id: 'b10', k: 'goto', to: 'ch8-unsaid-blank' }]
```
