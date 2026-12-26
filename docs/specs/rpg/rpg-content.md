# `rpg-content` — Content Core

Kit · size L · priority 1 · depends on `rpg-engine` · lives in `src/kits/rpg-content/`

Read with `docs/specs/rpg/_overview.md` (binding vocabulary, numbers and the kit API sketch in 5.2). Where this
spec and the overview disagree, the overview wins. Where this spec and the published `rpg-engine` types
disagree, the engine's types win and the builder follows section 4.15.

---

## 1. Summary and fantasy

`rpg-content` is the Adventure's pantry: every Calling, skill, mark, Loose End, item, recipe, job and cast member
that is not tied to one chapter, written as small typed data that both phones bundle identically. It is also
the door the chapter packs come through (a manifest, a lazy loader and a React hook), and the inspector that
refuses to let bad content ship (a validator, a text lint and a seeded balance gate that only tests import).

For the two partners this kit is why the game feels fair and theirs: both phones read the same rules to the
letter, any pair of Callings has a real setup-and-payoff link from the very first untangling, and each of the
36 Calling pairings gets a Splice with its own name without anyone hand-writing 36 of them. For the twelve
engineers building on top, it is why a typo in a chapter fails a test instead of stranding a couple mid-story.

---

## 2. Modes and two-player model

The kit has no screens, stores nothing and sends nothing. Its two-player model is **identical shared data**:

| Situation | What happens |
|---|---|
| Both partners open the Adventure | Each phone calls `loadCore()` and `loadChapter()` from its own bundle. The data is byte-identical for one app build, so every name, number and rule card reads the same on both phones. |
| One phone resolves a round, the other reads it (overview R3) | Only the resolving phone needs content to compute. The reading phone needs content only to draw: ids in the encounter document resolve to the same names and art on both. |
| Phones on different app builds | `CONTENT_V` is stamped into the campaign by `rpg-save`. The phone on the older build hits the newer-than-me guard and shows "update to keep adventuring". This kit's duty is to bump `CONTENT_V` exactly when section 4.13 says so, never to rename an id, and never to change what a shipped id means. |
| Joint picks that must look the same on both phones | Anything this kit chooses for the pair is a pure, keyed function of the campaign seed: `offerKnacks` returns the same three Pair Knacks on both phones, `pickBanter` the same exchange, `spliceName` the same name. No phone ever rolls with `Math.random`. |
| Text that names a hero | Shared text (scenes, the Yarn, battle lines) uses only `{a}` and `{b}`: the two heroes in stable member order. Device-local strings may use `{me}` and `{partner}`. The lint enforces which placeholders each text kind may hold, so one partner never reads a line written from the other's point of view. |
| Partner away | Nothing changes. Content has no notion of presence. It does supply what the stand-in needs: `defaultOrders` (the Standing Orders Fray uses for a hero whose owner never wrote any) and the rule cards that explain what a Loose End will do. |
| A phone is offline | Core and every chapter already opened on that phone are served from the service worker cache, so solo play works. A chapter never opened on that phone reports `status: 'missing', reason: 'offline'` with a `retry()`; the calling feature shows its offline state. Nothing is ever half-loaded. |
| A chapter pack is not built yet | `hasChapter(id)` is `false` and the manifest entry has `available: false`. `rpg-hub` shows the island as "charted, not yet reachable". Nothing throws. |

No synced documents, no compare-and-set, no private documents and no channel traffic belong to this kit.

---

## 3. Public API (this is a kit: no screens)

Two entry points. Nothing else in the folder may be imported from outside it.

- `@/kits/rpg-content` (`index.ts`): runtime. Small and eager (budget 4 KB gzipped). Never imports `./core`
  statically.
- `@/kits/rpg-content/testing` (`testing.ts`): **test-only**. Imported only from `*.test.ts` files (this kit's
  and each pack kit's). A test in this kit fails the build if `dist` or any non-test source imports it
  (section 4.14, rule `bundle.testing-leak`).

### 3.1 Runtime entry

```ts
import type {
  Id, MemberId, CallingId, MarkId, TraitId, Slot, Rarity, Effect, Order, StandingOrders,
  SkillDef, SpliceHalfDef, LooseEndDef, ItemBaseDef, ItemTraitDef, KnackDef, KettlePromptDef,
  CorePack, ChapterPack, ContentIndex,
} from '@/kits/rpg-engine';

// ---- versions ---------------------------------------------------------------
export const CONTENT_V: number;                 // integer, starts at 1; bump rules in section 4.13

// ---- manifest (eager, hand-written, about 600 bytes) --------------------------
export interface ChapterEntry {
  id: ChapterId;                                // 'ch0' ... 'ch9'
  index: number;                                // 0 ... 9
  title: string;                                // "Two Ends"
  regionId: Id;                                 // 'pebble-harbor'
  packId: 'rpg-pack-shallows' | 'rpg-pack-midwaters' | 'rpg-pack-deeps';
  levelBand: readonly [number, number];         // expected party level on entry and at the tie-up
  available: boolean;                           // true when the pack's folder exists in this build
}
export const manifest: { readonly chapters: readonly ChapterEntry[] };

// ---- loading ----------------------------------------------------------------
export type MissingReason = 'not-built' | 'offline' | 'bad-pack';
export class ContentError extends Error { readonly reason: MissingReason; readonly chapterId?: Id }

export function loadCore(): Promise<CorePack>;                    // one lazy chunk; one shared promise
export function loadChapter(chapterId: Id): Promise<ChapterPack>; // lazy chunk per pack kit; rejects with ContentError
export function hasChapter(chapterId: Id): boolean;               // sync; never throws
export function preloadChapter(chapterId: Id): void;              // fire-and-forget; swallows ContentError
export function loadIndex(chapterIds?: readonly Id[]): Promise<ContentIndex>;   // core + chapters -> buildIndex, memoised

export function useContent(chapterIds?: readonly Id[]): {
  index: ContentIndex | null;
  status: 'loading' | 'ready' | 'missing';
  reason?: MissingReason;                       // set only when status is 'missing'
  missing?: Id[];                               // which chapter ids could not be loaded
  retry(): void;                                // clears failed promises and tries again
};

// ---- core id constants (eager; packs reference core content through these) ----
export const CORE_IDS: {
  readonly callings: readonly CallingId[];      // 6
  readonly marks: readonly MarkId[];            // 6
  readonly skills: readonly SkillId[];          // 72
  readonly actions: readonly ['basic', 'guard', 'rally'];
  readonly spliceHalves: readonly Id[];         // 12
  readonly statuses: readonly StatusId[];       // 14
  readonly weathers: readonly Id[];             // 4
  readonly families: readonly FamilyId[];       // 8
  readonly looseEnds: readonly LooseEndId[];    // 32
  readonly moves: readonly MoveId[];            // 19
  readonly keeps: readonly Id[];                // 8
  readonly materials: readonly MaterialId[];    // 28: 4 materials, 15 ingredients, 9 supplies
  readonly buffs: readonly Id[];                // 17
  readonly stations: readonly Id[];             // 6
  readonly items: readonly Id[];                // 60
  readonly traits: readonly Id[];               // 26
  readonly twins: readonly Id[];                // 8
  readonly knacks: readonly Id[];               // 30
  readonly origins: readonly Id[];              // 6
  readonly temperaments: readonly TemperamentId[]; // 8
  readonly recipes: readonly Id[];
  readonly lootTables: readonly LootTableId[];
  readonly errands: readonly Id[];              // 6
  readonly oddJobs: readonly Id[];              // 42
  readonly npcs: readonly NpcId[];              // 10 ids for the nine-member cast (Hale and Hartley are one member)
  readonly speakers: readonly ['narrator', 'hero-a', 'hero-b', 'both', 'kettle'];
  readonly banter: readonly Id[];               // 4 core banter sets
};
export type SkillId = (typeof CORE_IDS.skills)[number];           // likewise StatusId, FamilyId, LooseEndId, MoveId,
export type ChapterId = 'ch0'|'ch1'|'ch2'|'ch3'|'ch4'|'ch5'|'ch6'|'ch7'|'ch8'|'ch9';   // MaterialId, LootTableId, NpcId ...
export const SYSTEM_FLAG = /^sys-[a-z0-9-]+$/;  // flags written by rpg-save, never by content (section 4.11)
export const HERO_NAME_MAX = 12;                // the length the lint assumes for {a}, {b}, {me}, {partner}

// ---- pack authoring ---------------------------------------------------------
export interface ChapterPackInput { /* section 5.3: ChapterPack with every list optional */ }
export function definePack(p: ChapterPackInput): ChapterPack;     // fills defaults, stamps contentV; no validation
export function definePrompts(p: PromptInput[]): KettlePromptDef[];   // fills depth 'sparks', form 'open', trims
export const fx: {                                                 // terse Effect builders (shrink pack source)
  hit(power: number, hits?: number): Effect;
  steady(power: number, to?: To): Effect;                          // `to` (engine 3.12) defaults to the action's own targets;
  cover(power: number, turns?: number, to?: To): Effect;           // turns defaults to 1. Warm Welcome steadies with to: 'self'
  mark(mark: MarkId, turns?: number): Effect;                      // turns defaults to 2
  cash(mark: MarkId, then?: Effect[]): Effect;                     // bonusPct is always 50
  status(id: StatusId, turns: number, to?: To): Effect;
  cleanse(tag: 'bother' | 'boon' | 'marks' | 'weather' | 'all', to?: To): Effect;
  focus(n: number, to?: To): Effect; tether(n: number): Effect; untie(n: number): Effect;
  redirect(): Effect; decoy(): Effect; delay(): Effect; rally(pct: number): Effect;
  weather(id: Id, turns: number): Effect; when(cond: Cond, then: Effect[], otherwise?: Effect[]): Effect;
};
export function move(id: Id, name: string, speed: 'swift' | 'steady' | 'slow',
  target: 'hero' | 'heroes' | 'self' | 'kin', effects: Effect[], card: string): MoveDef;

// ---- pure helpers over an index (no I/O, no randomness except keyed rolls) ----
export function knownSkillsAt(c: ContentIndex, calling: CallingId, level: number, path?: Id): SkillId[];
export function defaultLoadout(c: ContentIndex, calling: CallingId, level: number, path?: Id): SkillId[];   // at most 4
export function defaultOrders(c: ContentIndex, calling: CallingId, level: number): StandingOrders;
export function offerKnacks(c: ContentIndex, a: CallingId, b: CallingId, tier: 1 | 2 | 3, campaignSeed: string): [Id, Id, Id];
export function spliceName(c: ContentIndex, opener: CallingId, finisher: CallingId): string;   // "Fairwind Tonic"
export function twinActive(c: ContentIndex, equippedBaseIdsA: readonly Id[], equippedBaseIdsB: readonly Id[]): Id[];  // twin ids, core and pack
export function behaviorRules(b: Behavior): { rule: string; answer: string };                   // the two texts of 4.6
export function pickBanter(c: ContentIndex, setId: Id, tempsA: readonly [Id, Id], tempsB: readonly [Id, Id],
  seed: string, key: string): { who: 'a' | 'b'; text: string }[];
export function explainSkill(c: ContentIndex, skillId: Id): string[];      // rules text generated from effects
export function explainEffects(c: ContentIndex, effects: readonly Effect[]): string[];
export function explainOrder(c: ContentIndex, o: Order, side: 'hero' | 'looseEnd'): string;   // a Loose End's rule card when no hand-written `card` exists; wraps the
                                                                            // engine's describeOrder. Standing Orders use rpg-ui's orderText
export function altText(c: ContentIndex, kind: 'looseEnd' | 'item' | 'mark' | 'npc' | 'material', id: Id): string;
export function loadingLine(seed: string): string;                          // one of 12 dry one-liners (eager)
export function fingerprint(pack: CorePack | ChapterPack, what?: 'mechanics' | 'all'): string;   // 8 hex chars
```

### 3.2 Test-only entry

```ts
// '@/kits/rpg-content/testing'
export interface Issue { path: string; rule: string; message: string; severity?: 'error' | 'review' }
export interface IdLock { v: 1; ids: Record<string /* kind */, string[]> }      // sorted, append-only
export interface LintAllow { v: 1; allow: { path: string; rule: string; why: string }[] }

export function validateAll(o: {
  core: CorePack; chapters: ChapterPack[];
  artIds?: readonly Id[];                       // [...ART_IDS, ...WORLD_ART_IDS]; omit to leave the art rules out
  plannedArtIds?: readonly Id[];                // WORLD_ART_PLANNED: accepted, printed as a warning, never an issue
  lock?: IdLock;                                // omit to leave the lock rules out
  allow?: LintAllow;
}): Issue[];                                    // [] means clean; 'review' issues not in `allow` count as errors

export function lintText(s: string, kind?: TextKind): string[];                  // rule ids that the string breaks
export type TextKind = 'name' | 'item' | 'title' | 'button' | 'line' | 'desc' | 'card' | 'prompt' | 'toast';

export function balanceGate(o: {
  index: ContentIndex; seeds: number;           // a multiple of 21, so every pair plays equally often: 105 by default,
                                                // 504 with RPG_GATE_FULL=1, which a pack runs before it is called done
  encounterIds?: Id[];                          // default: every encounter in the index
}): { encounterId: Id; settledPct: number; medianRounds: number; ok: boolean;
      p10Rounds: number; p90Rounds: number; frazzlePct: number; worstPair: string; worstPairSettledPct: number }[];

export function curveGate(o: { index: ContentIndex; seeds: number }): { level: number; mix: string; settledPct: number; medianRounds: number; ok: boolean }[];
export function mapGate(o: { index: ContentIndex; seeds: number }): { regionId: Id; kind: 'story' | 'far' | 'short'; valid: number; fallbacks: number; ok: boolean }[];

export function baselinePlans(s: BattleState, c: ContentIndex, seedKey: string): Record<string, Action>;   // section 4.12
export function gateParty(c: ContentIndex, level: number, a: CallingId, b: CallingId): PartySnapshot;      // expected gear, default loadout
export function collectIds(core: CorePack, chapters: ChapterPack[]): Record<string, string[]>;
export function collectArtRefs(core: CorePack, chapters: ChapterPack[]): { id: Id; kind: string; from: string }[];
export function mergeLocks(...locks: IdLock[]): IdLock;
export function checkLock(current: Record<string, string[]>, lock: IdLock): Issue[];
export function loadEverything(): Promise<{ core: CorePack; chapters: ChapterPack[] }>;   // eager glob; tests may be eager
```

### 3.3 Usage

A feature that needs the current chapter:

```tsx
import { useContent } from '@/kits/rpg-content';
import { useCampaign } from '@/kits/rpg-save';

function BattleScreen({ run }: { run: RunDoc }) {
  const { campaign } = useCampaign();
  const { index, status, reason, retry } = useContent(campaign ? [campaign.chapterId] : undefined);
  if (status === 'loading') return <RpgScreen title="Untangling"><Skeleton /></RpgScreen>;
  if (status === 'missing') return <OfflineOrMissing reason={reason} onRetry={retry} />;
  const encounter = index!.encounter(run.defId);
  // ...
}
```

A chapter pack (`src/kits/rpg-pack-shallows/index.ts`):

```ts
import type { ChapterPack } from '@/kits/rpg-engine';
import { definePack, definePrompts, fx, move, CORE_IDS } from '@/kits/rpg-content';

const ch1 = definePack({
  id: 'ch1',
  chapter: { id: 'ch1', index: 1, title: 'Too Much of a Good Thing', regionId: 'greenhush', levels: [4, 8],
    expeditions: [/* ExpeditionPlan, one per expedition */] /* ... */ },
  region: { id: 'greenhush', name: 'Greenhush', /* ... */ },
  moves: [move('ch1-overshadow', 'Overshadow', 'slow', 'heroes', [fx.hit(140)], 'Grows over both of you.')],
  encounters: [{ id: 'ch1-first-fronds', level: 2, foes: ['le-limpet', 'le-stray-thread'] }],   // band filled by default
  prompts: definePrompts([{ id: 'ch1-let-go', text: 'What is something you are glad you let go of?', depth: 'embers' }]),
  // scenes, camps, snarls, quests, oddJobs, errands, lootTables, banter, lines, fallbackMaps ...
});
export default [ch1 /* , ch0, ch2, ch3 */] satisfies ChapterPack[];
```

A pack's own test (`src/kits/rpg-pack-shallows/content.test.ts`):

```ts
import { validateAll, balanceGate, mapGate, mergeLocks } from '@/kits/rpg-content/testing';
import { loadCore } from '@/kits/rpg-content';
import { buildIndex } from '@/kits/rpg-engine';
import packs from './index';
import coreLock from '../rpg-content/ids.lock.json';      // JSON, read-only; the one sanctioned sibling read
import lock from './ids.lock.json';
import allow from './lint-allow.json';

const core = await loadCore();
test('content is valid', () => expect(validateAll({ core, chapters: packs, lock: mergeLocks(coreLock, lock), allow })).toEqual([]));
test('encounters land in band', () => {
  const seeds = process.env.RPG_GATE_FULL ? 504 : 105;
  const bad = balanceGate({ index: buildIndex(core, packs), seeds }).filter(r => !r.ok);
  expect(bad).toEqual([]);
}, 120_000);                                               // the gate is slower than vitest's default timeout
```

Pair Knack offer on both phones (`rpg-hero`):

```ts
const offer = offerKnacks(index, me.calling, partner.calling, 1, campaign.seed);   // argument order does not matter (4.10)
const pick = useSealedPair<{ knackId: Id }>(sealCtx('knack', 8));                   // the sealed joint pick lives in rpg-save
```

---

## 4. Rules and mechanics

### 4.1 Ids

- Grammar: `^[a-z][a-z0-9]*(-[a-z0-9]+)*$`, at most 40 characters. Unique per kind across core and every pack.
- Core prefixes by kind: skills `<calling 2 letters>-…` (`bw` Breakwater, `wc` Whipcord, `wh` Weatherhand, `kw`
  Kelpwright, `lk` Lightkeeper, `rg` Rigger); Splice halves `sp-<calling>-open|finish`; Loose Ends `le-…`;
  Loose End moves `mv-…`; statuses bare (`misted`); keeps `keep-…`; items `it-…`; traits `tr-…`; twins `tw-…`;
  knacks `kn-<tier>-…`; loot tables `loot-…`; errands `errand-…`; Odd Jobs `job-…`; banter `banter-…`; recipes
  `rc-…`. Callings, marks, families, materials, origins, temperaments and NPCs use their plain name.
- **Pack ids start with the chapter id** (`ch1-first-fronds`), except the chapter id itself and the region id.
  This makes cross-pack collisions impossible without anyone coordinating. The fixture chapter uses `fx0-`.
- Reserved words that may never be an id: `basic`, `guard`, `rally` (the three universal actions), `any`,
  `none`, `self`, `partner`, and the five speaker ids.
- **Ids are forever** (overview 4.2 rule 3). A definition is retired by adding `deprecated: true` and, where
  one exists, `replacedBy: <id>`; it stays in the data and in `ids.lock.json`. The index still resolves it, so
  an old save never meets a missing id. Deprecated definitions are skipped by loot, offers, draws and
  `knownSkillsAt`.

### 4.2 Callings

| Calling | Poise % | Power % | Ward % | Key Trait | Second Trait | Applies | Cashes in | Protect tool (unlock 3) | Basic move name |
|---|---|---|---|---|---|---|---|---|---|
| Breakwater | 115 | 90 | 115 | Brawn | Heart | Soaked, Listening | Dizzy, Warmed | Stand Between | Shove Off |
| Whipcord | 90 | 115 | 90 | Finesse | Brawn | Dizzy, Listening | Soaked, Lit | Sidestep | Flick |
| Weatherhand | 95 | 110 | 95 | Wits | Heart | Soaked, Warmed | Dizzy, Snagged | Sea Mist | Breeze |
| Kelpwright | 105 | 95 | 105 | Heart | Wits | Snagged, Warmed | Listening, Lit | Slow Brew | Dab |
| Lightkeeper | 100 | 100 | 100 | Heart | Finesse | Lit, Dizzy | Soaked, Snagged | Steadying Song | Glint |
| Rigger | 95 | 105 | 100 | Wits | Finesse | Snagged, Lit | Listening, Warmed | Decoy Duck | Tinker |

- The three percentages multiply the level baseline (overview 2.4) with one floor each.
- Trait scaling, the same for every Calling: each point of the **key Trait** adds 2 percent power; each point
  of the **second Trait** adds 2 percent Poise. At most +8 percent each. Traits otherwise matter in checks.
- `CallingDef` also carries: a one-line blurb, the suggested creation array (key +2, second +1), the two Path
  ids, the two Splice half ids, `loadoutPriority` (all 12 skill ids, best default first), `defaultOrders`
  (section 4.10), the crest art id and three voice words for banter writers.
- The three universal actions are not skills and belong to no Calling: `basic` (Steady, cost 0, power 100, shown
  under the Calling's basic move name), `guard` (Swift, cost 0) and `rally` (Swift, cost 1). Their numbers are
  the engine's; core supplies only names, icons and text.

### 4.3 Skills: schedule, slots and budgets

Twelve skills per Calling in v1, 72 in all. Unlock levels are fixed data on each `SkillDef`:

| Slot | Unlock | Role (every Calling follows this) | Cost | Speed |
|---|---|---|---|---|
| 1 | 1 | applies the Calling's first mark | 1 | Steady |
| 2 | 1 | applies the Calling's second mark, lighter and faster | 1 | Swift |
| 3 | 1 | cashes **either** of the Calling's two cashable marks | 1 | Steady |
| 4 | 3 | the protect or recover tool from the table above | 1 or 2 | Swift or Steady |
| 5 | 5 | heavy cash-in with a rider | 2 | Steady or Slow |
| 6 | 7 | all-Loose-Ends setup | 2 | varies |
| 7 | 9 | support for the partner, or a Knot tool | 1 or 2 | Swift |
| 8 | 11 | the signature: 3 Focus | 3 | varies |
| Path A1, B1 | 10 | first Path skill (the hero learns one Path's) | 1 or 2 | varies |
| Path A2, B2 | 20 | second Path skill | 3 | varies |

Why both mark skills come at level 1 and the protect tool at level 3: with one mark skill at level 1 there is
no assignment of "first marks" that links all 15 mixed pairs (Breakwater with Rigger links only through
Listening, Whipcord with Kelpwright only through Listening, and Breakwater with Whipcord then cannot link).
With both marks and a cash-either skill at level 1, **every pair has a live link in its first untangling**.
Guard covers protection for the two levels before the tool arrives (about five nodes).

Power budget (percent of a basic move; a skill may trade power for riders but may not exceed its row):

| Cost | Plain single | With a mark or rider | Cash-in (before the +50) | All Loose Ends | Recovery (`steady`) | `cover` |
|---|---|---|---|---|---|---|
| 1 | 130 | 90 | 120 | 70 | 150 one hero / 80 both | 100 one / 60 both |
| 2 | 190 | 150 | 170 | 110 | 220 one / 130 both | 170 one / 110 both |
| 3 | 270 | 220 | 230 | 160 | 320 one / 200 both | 260 one / 200 both |

- Speed adjusts the row: Swift costs 30 points of single-target power (20 for all-target); Slow adds 20.
- Mark duration is 2 rounds (the round it lands and the next) unless the skill says 3. No hero skill applies a
  mark outside its Calling's "applies" pair or cashes one outside its "cashes in" pair. Path skills obey this too.
- Authoring convention for cash-ins: list the `cash` ops first, then the `hit`. **One action cashes at most
  one mark**: the first `cash` op whose mark is on the target. `then` effects run only if that op cashed.
- A skill's `desc` is one flavour sentence of at most 90 characters. The rules text players read is generated by
  `explainSkill` from the effects, so text and behaviour cannot drift apart.

All 72 skills. `S2` means Soaked for 2 rounds; `cash D/W` means cash Dizzy or Warmed; numbers are `hit` power.

**Breakwater** (Paths: Bulwark, Undertow)

| id | Name | Unlock | Cost | Speed | Target | Effects |
|---|---|---|---|---|---|---|
| `bw-slosh` | Slosh | 1 | 1 | Steady | one | 90, S2 |
| `bw-hear-me-out` | Hear Me Out | 1 | 1 | Swift | one | 60, Listening 2 |
| `bw-shoulder-the-swell` | Shoulder the Swell | 1 | 1 | Steady | one | cash D/W, 120 |
| `bw-stand-between` | Stand Between | 3 | 1 | Swift | partner | `redirect` this round; cover self 60 |
| `bw-warm-welcome` | Warm Welcome | 5 | 2 | Slow | one | cash W/D then steady 60 (`to: 'self'`); 190 |
| `bw-ebb` | Ebb | 7 | 2 | Steady | all | 80, S2 |
| `bw-harbor-wall` | Harbor Wall | 9 | 2 | Swift | party | cover 110 for 2 rounds |
| `bw-spring-tide` | Spring Tide | 11 | 3 | Slow | one | cash D/W then untie 1; 250 |
| `bw-hold-the-line` | Hold the Line (Bulwark) | 10 | 1 | Swift | self | `redirect`; status `braced` 2 |
| `bw-safe-harbor` | Safe Harbor (Bulwark) | 20 | 3 | Swift | party | cover 200 for 2; cleanse bother |
| `bw-undertow` | Undertow (Undertow) | 10 | 2 | Steady | one | 120, `delay` 1 |
| `bw-rising-water` | Rising Water (Undertow) | 20 | 3 | Steady | all | 130, S3, Listening 2 |

**Whipcord** (Paths: Fine Work, Loud and Clear)

| id | Name | Unlock | Cost | Speed | Target | Effects |
|---|---|---|---|---|---|---|
| `wc-crack-the-line` | Crack the Line | 1 | 1 | Swift | one | 60, Dizzy 2 |
| `wc-a-quiet-word` | A Quiet Word | 1 | 1 | Steady | one | 90, Listening 2 |
| `wc-wring-out` | Wring Out | 1 | 1 | Steady | one | cash S/Lit, 120 |
| `wc-sidestep` | Sidestep | 3 | 1 | Swift | self | status `sidestep` 1; focus +2 |
| `wc-trim-the-wick` | Trim the Wick | 5 | 2 | Steady | one | cash Lit/S then focus +1; 170 |
| `wc-figure-eight` | Figure Eight | 7 | 2 | Swift | all | 50, Dizzy 2 |
| `wc-quick-hitch` | Quick Hitch | 9 | 1 | Swift | one | untie 1; 50 |
| `wc-whip-finish` | Whip Finish | 11 | 3 | Steady | one | cash S/Lit then tether +1; 230 |
| `wc-thread-the-needle` | Thread the Needle (Fine Work) | 10 | 2 | Swift | one | 80 twice |
| `wc-small-tugs` | A Thousand Small Tugs (Fine Work) | 20 | 3 | Steady | one | 55 five times |
| `wc-clear-the-throat` | Clear the Throat (Loud and Clear) | 10 | 1 | Swift | all | Listening 2 |
| `wc-round-of-applause` | Round of Applause (Loud and Clear) | 20 | 3 | Swift | all | 90, Dizzy 2, Listening 2 |

**Weatherhand** (Paths: Fair Weather, Heavy Weather)

| id | Name | Unlock | Cost | Speed | Target | Effects |
|---|---|---|---|---|---|---|
| `wh-passing-shower` | Passing Shower | 1 | 1 | Steady | one | 90, S2 |
| `wh-patch-of-sun` | Patch of Sun | 1 | 1 | Swift | one | 60, Warmed 2 |
| `wh-gust` | Gust | 1 | 1 | Steady | one | cash D/Snagged, 120 |
| `wh-sea-mist` | Sea Mist | 3 | 1 | Swift | party | status `misted` 2 on both |
| `wh-shake-loose` | Shake Loose | 5 | 2 | Slow | one | cash Snagged/D then untie 1; 190 |
| `wh-sun-shower` | Sun Shower | 7 | 2 | Steady | all | 50, S2, Warmed 2 |
| `wh-tailwind` | Tailwind | 9 | 1 | Swift | partner | status `tailwind` 2; cleanse weather |
| `wh-change-in-the-weather` | Change in the Weather | 11 | 3 | Slow | all | cash D/Snagged, 180 |
| `wh-lull` | Lull (Fair Weather) | 10 | 2 | Swift | all | status `becalmed` 2 |
| `wh-halcyon-day` | Halcyon Day (Fair Weather) | 20 | 3 | Swift | party | steady 130; `misted` 2 |
| `wh-cloudburst` | Cloudburst (Heavy Weather) | 10 | 2 | Slow | one | 170, S3 |
| `wh-thunderhead` | Thunderhead (Heavy Weather) | 20 | 3 | Slow | all | 180, Warmed 2 |

**Kelpwright** (Paths: Apothecary, Fermenter)

| id | Name | Unlock | Cost | Speed | Target | Effects |
|---|---|---|---|---|---|---|
| `kw-kelp-wrap` | Kelp Wrap | 1 | 1 | Steady | one | 90, Snagged 2 |
| `kw-hot-compress` | Hot Compress | 1 | 1 | Swift | one | 60, Warmed 2 |
| `kw-good-advice` | Good Advice | 1 | 1 | Steady | one | cash Listening/Lit, 120 |
| `kw-slow-brew` | Slow Brew | 3 | 1 | Swift | party | status `sipping` 3 on both |
| `kw-bottle-the-light` | Bottle the Light | 5 | 2 | Steady | one | cash Lit/Listening then steady self 80; 170 |
| `kw-mulled-kelp` | Mulled Kelp | 7 | 2 | Steady | all | 50, Snagged 2, Warmed 2 |
| `kw-clear-tonic` | Clear Tonic | 9 | 1 | Swift | party | cleanse bother; steady 60 |
| `kw-house-special` | House Special | 11 | 3 | Steady | one | cash Listening/Lit then status `sipping` 2 on self; 230 |
| `kw-second-helping` | Second Helping (Apothecary) | 10 | 2 | Swift | partner | steady 220 |
| `kw-long-simmer` | Long Simmer (Apothecary) | 20 | 3 | Swift | party | status `long-simmer` 4; cleanse bother |
| `kw-sharp-pickle` | Sharp Pickle (Fermenter) | 10 | 2 | Steady | one | 130, Snagged 3, Warmed 2 |
| `kw-vintage-batch` | Vintage Batch (Fermenter) | 20 | 3 | Slow | one | 290 |

**Lightkeeper** (Paths: Choirmaster, Beacon)

| id | Name | Unlock | Cost | Speed | Target | Effects |
|---|---|---|---|---|---|---|
| `lk-shine-a-light` | Shine a Light | 1 | 1 | Steady | one | 90, Lit 2 |
| `lk-dazzle` | Dazzle | 1 | 1 | Swift | one | 60, Dizzy 2 |
| `lk-dry-spell` | Dry Spell | 1 | 1 | Steady | one | cash S/Snagged, 120 |
| `lk-steadying-song` | Steadying Song | 3 | 2 | Steady | party | steady 110; tether +1 |
| `lk-unhook` | Unhook | 5 | 2 | Steady | one | cash Snagged/S then untie 1; 170 |
| `lk-lighthouse-sweep` | Lighthouse Sweep | 7 | 2 | Slow | all | 100, Lit 2 |
| `lk-keep-the-lamp` | Keep the Lamp | 9 | 1 | Swift | partner | cover 80 for 2; status `heartened` 2 |
| `lk-first-light` | First Light | 11 | 3 | Steady | all | cash S/Snagged then tether +1; 150 |
| `lk-call-and-response` | Call and Response (Choirmaster) | 10 | 1 | Swift | partner | partner focus +2 |
| `lk-full-chorus` | Full Chorus (Choirmaster) | 20 | 3 | Swift | party | steady 170; tether +2 |
| `lk-signal-flare` | Signal Flare (Beacon) | 10 | 2 | Swift | all | Lit 3, Dizzy 2 |
| `lk-noon` | Noon (Beacon) | 20 | 3 | Slow | one | cash S/Snagged, 250 |

**Rigger** (Paths: Tinkerer, Trapper)

| id | Name | Unlock | Cost | Speed | Target | Effects |
|---|---|---|---|---|---|---|
| `rg-tripline` | Tripline | 1 | 1 | Steady | one | 90, Snagged 2 |
| `rg-tin-lantern` | Tin Lantern | 1 | 1 | Swift | one | 60, Lit 2 |
| `rg-spring-the-trap` | Spring the Trap | 1 | 1 | Steady | one | cash Listening/W, 120 |
| `rg-decoy-duck` | Decoy Duck | 3 | 1 | Swift | self | `decoy` |
| `rg-pressure-valve` | Pressure Valve | 5 | 2 | Steady | one | cash W/Listening then cover self 60; 170 |
| `rg-net-launcher` | Net Launcher | 7 | 2 | Slow | all | 100, Snagged 2 |
| `rg-spare-pulley` | Spare Pulley | 9 | 1 | Swift | one | untie 2 |
| `rg-whole-contraption` | The Whole Contraption | 11 | 3 | Slow | one | cash Listening/W then `delay` 1; 250 |
| `rg-wind-up-helper` | Wind-Up Helper (Tinkerer) | 10 | 2 | Swift | self | `decoy`; status `helper` 3 |
| `rg-chain-reaction` | Chain Reaction (Tinkerer) | 20 | 3 | Steady | all | cash Listening/W, 150; Lit 2 |
| `rg-bait-and-wait` | Bait and Wait (Trapper) | 10 | 1 | Slow | one | Snagged 3, Lit 3 |
| `rg-counterweight` | Counterweight (Trapper) | 20 | 3 | Slow | one | 240, `delay` 1 |

The numbers above are the starting point. The builder may move any power value by up to 20 points to pass the
gates in section 4.12, but may not change a skill's id, slot, unlock level, marks or role.

### 4.4 Marks, statuses, weather

Marks (`MarkDef`): id, name, a one-line description, `shape` (the non-colour cue), `appliedBy` and `cashedBy`
(two Callings each, a copy of the matrix for the UI), and `fadeLine`.

| Mark | Reads as | Shape | Applied by | Cashed by |
|---|---|---|---|---|
| Soaked | dripping, heavy, easy to wring | three drops | Breakwater, Weatherhand | Whipcord, Lightkeeper |
| Warmed | relaxed, unknotting | rising curl of steam | Weatherhand, Kelpwright | Breakwater, Rigger |
| Snagged | caught on something | hook | Kelpwright, Rigger | Weatherhand, Lightkeeper |
| Dizzy | turned around | spiral | Whipcord, Lightkeeper | Breakwater, Weatherhand |
| Listening | has stopped to hear you out | ear trumpet | Breakwater, Whipcord | Kelpwright, Rigger |
| Lit | plainly visible, nowhere to hide | small lantern | Lightkeeper, Rigger | Whipcord, Kelpwright |

Marks have no effect of their own in v1: they exist to be cashed and to satisfy Knots. Only Loose Ends carry
marks. Re-applying a mark refreshes its rounds and its `by`.

Statuses (`StatusDef`: id, name, desc, `tag: 'boon' | 'bother'`, `maxStacks`, optional `charges`, optional
`mods`, optional `roundEnd: Effect[]`, optional `special`). Fourteen in core:

| id | On | Tag | What it does |
|---|---|---|---|
| `braced` | hero | boon | hits taken -30 percent |
| `misted` | hero | boon | the next hit taken is halved (1 charge) |
| `sidestep` | hero | boon | the next hit taken this round is avoided (1 charge) |
| `sipping` | hero | boon | round end: steady 30 |
| `long-simmer` | hero | boon | round end: steady 70 |
| `tailwind` | hero | boon | the next skill resolves one speed step faster (1 charge) |
| `heartened` | hero | boon | power +15 percent |
| `helper` | hero | boon | round end: hit 40 on the most tangled Loose End |
| `becalmed` | Loose End | bother | its hits -30 percent |
| `in-a-loop` | hero | bother | next round's action must be the same `use` as this round's (basic if unaffordable) |
| `off-balance` | hero | bother | the next skill resolves as Slow (1 charge) |
| `second-guessing` | hero | bother | power -20 percent |
| `clung` | hero | bother | power -30 percent; cannot target the Loose End that applied it |
| `drowsy` | hero | bother | no Focus gained at the next round start (1 charge) |

`cleanse` with tag `bother` removes every bother from the target. No status stacks above 1 in v1.

Weather (`WeatherDef`: id, name, desc, `rules`). Set by Squalls, cleared when the last Squall is settled, by
`cleanse` with tag `weather`, or by the `fair-weather` buff. One weather at a time; a new one replaces the old.

| id | Set by | Rule |
|---|---|---|
| `drizzle` | Sulk | Soaked never fades while it lasts; Warmed lasts 1 round less |
| `gusts` | Huff | hero skills tagged Swift resolve as Steady |
| `chill` | Cold Snap | `steady` effects are 25 percent weaker; Warmed lasts 1 round longer |
| `downpour` | Tantrum | round end: every Loose End gains Soaked 1; hits on heroes +15 percent |

Every weather has an upside for somebody (drizzle and downpour hand Soaked to Whipcords and Lightkeepers; chill
keeps Warmed up for Breakwaters and Riggers), so a Squall is something to play around, not just to endure.

### 4.5 Splices

Twelve halves: each Calling authors one opener and one finisher. `spliceOf(opener, finisher)` (engine) pairs
them; `spliceName` joins the fragments with one space. Limits: opener fragment at most 10 characters, finisher
at most 11, so every one of the 36 names fits the 22-character name limit.

| Calling | Opener fragment | Opener effects (resolve first, Swift) | Finisher fragment | Finisher effects (resolve next) |
|---|---|---|---|---|
| Breakwater | Seawall | cover party 80 for 2; Soaked 2 on all | Swell | cash D/W; hit all 170 |
| Whipcord | Snapline | hit all 60; Dizzy 2 on all | Whipping | cash S/Lit; hit one 80 three times |
| Weatherhand | Fairwind | Soaked 2 and Warmed 2 on all; cleanse weather | Drizzle | cash D/Snagged; hit all 160; untie 1 |
| Kelpwright | Steeped | steady party 80; Snagged 2 on all | Tonic | cash Listening/Lit; hit one 220; steady party 60 |
| Lightkeeper | Daybreak | Lit 2 on all; untie 1 | Chorus | cash S/Snagged; hit all 150; steady party 50 |
| Rigger | Jury-Rig | `decoy`; Snagged 2 and Lit 2 on all | Contraption | cash Listening/W; hit one 260 |

- Budget: the two halves together are worth about 2.5 times a cost-2 skill plus one rider. The opener only ever
  applies its own Calling's marks; the finisher only cashes its own Calling's cashable marks. A pair whose
  opener marks are cashable by the finisher (the linked direction in overview 2.3) therefore gets the +50
  percent inside the Splice for free, which is exactly the "your pairing has a best direction" lesson.
- Examples of composed names: Seawall Whipping, Fairwind Tonic, Daybreak Contraption, Jury-Rig Chorus, Steeped
  Drizzle, Snapline Swell; mirrored pairs get Seawall Swell and Jury-Rig Contraption.
- The first time a couple lands each ordered pairing is a codex entry (`splice` kind, id `<opener>-<finisher>`),
  owned by `rpg-save`; this kit only guarantees the 36 ids and names are stable.

### 4.6 Loose Ends

Eight families, four tiers each: 32 `LooseEndDef`s in core. Packs build encounters from them and may add
regional variants with `chN-` ids. Tier decides the archetype multipliers (overview 2.4) and nothing else; the
level comes from the encounter.

| Family (id) | Behaviour | Tier 1 (plain) | Tier 2 | Tier 3 | Tier 4 (knotty) | When settled it becomes |
|---|---|---|---|---|---|---|
| Ravels (`ravels`) | `repeat-lock` | Stray Thread | Kink (slippery) | Plot Twist (bruiser) | Granny Knot | a good length of spare line |
| Left-Behinds (`left-behinds`) | `flees-unless-cornered` | Odd Sock | Lone Mitten (slippery) | Key to Nothing (slippery) | Umbrella in June | a claim ticket for its owner |
| Murmurs (`murmurs`) | `mimic` | Hearsay | Half-Truth (slippery) | Tall Tale (bruiser) | Fish Story | one true word of local news |
| Squalls (`squalls`) | `weather` | Sulk | Huff (slippery) | Cold Snap (bruiser) | Tantrum | a fair-weather token |
| Clingers (`clingers`) | `cling` | Limpet | Old Habit (bruiser) | Hanger-On (bruiser) | Grudge | a sturdy patch |
| Dawdles (`dawdles`) | `dawdle` | Later | Not Now (bruiser) | Snooze (slippery) | Someday | a stamp that says NOW |
| Reruns (`reruns`) | `adapts` | Encore | Same Old (bruiser) | Broken Record (slippery) | Told You So | a fresh idea |
| Tin Things (`tin-things`) | `fuse` | Wind-Up Worry | Alarm Cluck (slippery) | Overthinker (bruiser) | Kettle Left On | a working spare part |

What each behaviour asks of the pair (the engine implements the behaviour; the family's moves and rule cards
below are this kit's data):

| Behaviour | Rule, stated as the player reads it | The two-hero answer |
|---|---|---|
| `repeat-lock` | "Ties your moves in a loop: next round you repeat this one." | Pick something worth repeating, or have your partner clear it. |
| `flees-unless-cornered` | "Wanders off at the end of round 3 unless both of you have reached for it in one round." | Both target it in the same round; it then stays and takes +25 percent. A wanderer is not settled and leaves no loot; nothing else is lost. |
| `mimic` | "Says your last skill back at you, slightly wrong (60 percent)." | Use small setups on it, save the big moves for others. |
| `weather` | "Changes the weather." | Play to the weather's upside; a Weatherhand can clear it. |
| `cling` | "Holds on to one of you. Only the other can coax it off." | The free hero targets it; the held hero works elsewhere. |
| `dawdle` | "Pushes one hero's move to next round." | Put the setup on the hero it is not eyeing; Swift skills land before it acts. |
| `adapts` | "Shrugs off whatever loosened it last (half effect)." | Alternate skills and take turns. |
| `fuse` | "Counts down three rounds to a loud, harmless commotion." | Settle it first or untie it (it shows as one `any` Knot). |

Loose End moves (`MoveDef`, 19 in core: id, name, speed, target, effects, and a `card` line of at most 60
characters). Moves lower Poise with the same `hit` op; player-facing text says "rattles".

| id | Name | Speed | Target | Effects |
|---|---|---|---|---|
| `mv-fuss` | Fuss | Steady | one hero | 100 |
| `mv-flap` | Flap About | Swift | both | 60 |
| `mv-curl-up` | Curl Up | Swift | self | cover 80 |
| `mv-tie-in-a-loop` | Tie in a Loop | Steady | one hero | 50; `in-a-loop` 2 |
| `mv-pull-tight` | Pull Tight | Slow | one hero | 150 |
| `mv-underfoot` | Underfoot | Swift | one hero | 70; `off-balance` 2 |
| `mv-scurry` | Scurry | Swift | self | cover 60 |
| `mv-repeat-it-wrong` | Repeat It Wrong | Steady | one hero | driven by `mimic` |
| `mv-whisper` | Whisper | Swift | one hero | 40; `second-guessing` 2 |
| `mv-turn-the-weather` | Turn the Weather | Swift | self | driven by `weather` |
| `mv-pelt` | Pelt | Steady | both | 70 |
| `mv-latch-on` | Latch On | Swift | one hero | 30; `clung` until coaxed off |
| `mv-squeeze` | Squeeze | Steady | the held hero | 120 |
| `mv-put-it-off` | Put It Off | Swift | one hero | `delay` 1 |
| `mv-yawn` | Catching Yawn | Steady | both | 40; `drowsy` 1 |
| `mv-same-again` | Same Again | Steady | one hero | repeats its previous move at +20 percent |
| `mv-rehash` | Rehash | Steady | one hero | 90 |
| `mv-tick` | Tick | Steady | self | driven by `fuse` |
| `mv-commotion` | Commotion | Slow | both | 160 |

Rule-card AI. Each Loose End has 2 to 4 `Order`s, evaluated top to bottom exactly like Standing Orders; the
last rule's condition is always `always`. Read from the Loose End's side: `self` is itself, `partner` is
another Loose End, "foe" conditions look at the heroes, `mostTangled` means the hero with the most Poise left,
`leastTangled` the hero with the least, `threatening` the hero who loosened it most last round. Each rule has a
`card` line (same index) that `rpg-battle` shows on the Loose End's card, so its behaviour is never a secret.

Worked examples (the builder writes all 32 on this pattern; higher tiers add one rule, never a new mechanic):

| Loose End | Rule 1 | Rule 2 | Rule 3 |
|---|---|---|---|
| Stray Thread (T1) | always: Fuss at `mostTangled` — "Fusses at whoever looks freshest." | | |
| Kink (T2) | `selfPoiseBelow 50`: Tie in a Loop on `threatening` — "Once half undone, loops whoever undid it." | always: Fuss at `mostTangled` | |
| Granny Knot (T4) | `foeCountAtLeast 2`: Tie in a Loop on `threatening` | `selfPoiseBelow 40`: Pull Tight on `leastTangled` — "Near the end, pulls tight on the wearier one." | always: Flap About |
| Odd Sock (T1) | `selfPoiseBelow 60`: Scurry — "Hides once it is half found." | always: Underfoot at `mostTangled` | |
| Limpet (T1) | always: Latch On to `mostTangled`, then Squeeze while holding — "Holds the fresher one and squeezes." | | |
| Later (T1) | `focusAtLeast 2`: Put It Off on the hero with most Focus — "Postpones whoever has been saving up." | always: Fuss at `leastTangled` | |
| Wind-Up Worry (T1) | always: Tick — "Ticks. Goes off on round 3." | (the `fuse` behaviour swaps in Commotion on the last tick) | |

Every `LooseEndDef` also carries: `look` (alt text, at most 90 characters: "A sock on stick legs, missing its
pair."), `settleLine` (at most 90: "It stops, and remembers whose foot it belongs to."), `minLevel` guidance by
tier (1, 3, 6, 9) and its `art` id. The matching `KeepDef` (`becomes`) has a name, a one-line `line` and
`dropId`, the material that the family's loot table is guaranteed to offer; the grant itself always flows
through the loot table, never through `becomes`.

### 4.7 Materials, ingredients, supplies and buffs

One `MaterialDef` list of 28, split by `class`. All are counted in `rpg-save.mats`.

| Class | ids | Mostly from | Used for |
|---|---|---|---|
| material | `spare-line`, `tumbled-glass`, `weathered-plank`, `ember-salt` | Ravels and everything / caches and Left-Behinds / knotty nodes and 4 h errands / Snarls, 8 h errands, the Weekly Sandbar | upgrades and crafts |
| ingredient | `claim-ticket`, `fresh-idea`, `spare-part`, `kelp-frond`, `sea-fennel`, `salt-plum`, `reed-sugar`, `kettle-moss` | Left-Behinds, Reruns, Tin Things; the last five from errands, fishing and the Glasshouse | recipes, trader part-payment, Odd Jobs; the last five are for `rpg-galley` |
| ingredient (galley) | `dune-potato`, `harbor-bean`, `bell-onion`, `tide-lemon`, `fog-mushroom`, `lantern-squash`, `pepper-dulse` | only the Glasshouse | names and texts are `rpg-galley` 6.1, copied as written |
| supply | `true-word`, `fair-weather-token`, `sturdy-patch`, `now-stamp` | Murmurs, Squalls, Clingers, Dawdles | packed for an expedition; each adds one buff with one charge |
| supply (galley) | `pv-crackers`, `pv-toffee`, `pv-calm-tea`, `pv-fizz`, `pv-second-wind` | only the galley pot | the same |

Buffs (`BuffDef`, which is the engine's `ConditionDef`: id, name, desc, `scope: 'untangling' | 'check'`, `charges`, `perks`,
`mods`). A buff without `charges` lasts the whole expedition. Four from supplies:

| Supply | Buff | Effect (one charge, spent by the next node of that scope) |
|---|---|---|
| true word | `straight-story` | +1 to the next check, whoever attempts it |
| fair-weather token | `fair-weather` | no weather can be set in the next untangling; both heroes start with +1 Focus |
| sturdy patch | `patched` | both heroes start the next untangling with cover 60 |
| NOW stamp | `stamped-now` | in the next untangling, each hero's first Slow skill resolves as Swift |

Thirteen more, asked for by `rpg-campfire` and `rpg-galley`:

| From | Buff | Charges | Data |
|---|---|---|---|
| Cook at a camp | `warm-supper` | 1, untangling | `mods: [{ k: 'startStatus', id: 'sipping', turns: 2 }]` |
| Scout at a camp | `scouted` | none | no `perks` or `mods`; `rpg-expedition` shows two more rows |
| a meal | `meal-hearty`, `meal-steady`, `meal-cheerful`, `meal-bright`, `meal-sharp`, `meal-ready` | none | `perks`: `startCoverPct: 10`, `steadyPct: 15`, `rallyPct: 15`, `firstHitPct: 15`, `cashBonusPct: 10`, `startFocus: 1` |
| the five `pv-` supplies, in order | `snack-crackers`, `snack-toffee`, `brew-calm`, `brew-fizz`, `brew-second-wind` | 1, untangling | `perks`: `startCoverPct: 20`, `firstHitPct: 40`, `steadyPct: 35`, `cashBonusPct: 25`, `rallyPct: 40` |

`balanceGate` runs without buffs. One extra test runs the fixture's level 5 fights with `meal-hearty` and `snack-crackers` on and
prints the result, so a meal that makes everything trivial is seen.

**Stations.** Core also ships the six `StationDef`s (`workbench`, `galley`, `chart-table`, `glasshouse`, `bunkroom`, `hearth`):
name, one line, the five `gives` strings and the cost of levels 2 to 5, copied from the two tables in `rpg-lodge` 4.2 (the
Hearth strings as `rpg-chronicle` R1 words them). `rpg-lodge` cannot build anything until these exist, so they belong to step 1
of the work order.

### 4.8 Items, traits, Twins

`ItemBaseDef`: id, name (item text kind, at most 28 characters), `text` (one dry line, at most 90), slot, `stat`
(which of poise, power, ward the stat line raises), `minIlvl`, `weight`, optional `callings` (smart-loot lean),
`traits` (the 2 to 4 trait ids this base may roll), optional `fixedTrait`, optional `twin: { id, half: 'a' | 'b' }`,
optional `keep: true` (cannot be broken down), optional `storied: true` (never drops; recipe only), `art`.

Sixty bases: 15 per slot. 44 singles and 16 Twin halves.

| Slot | Singles | Twin halves | Usual stat | Trait pool leans to |
|---|---|---|---|---|
| Tool | 11 | 4 | power | mark length |
| Garb | 13 | 2 | poise or ward | general |
| Charm | 9 | 6 | any | cash riders |
| Memento | 11 (6 are the Origin starters) | 4 | any | checks and party-wide |

Rolled values (materialised on the instance by the engine's `rollLoot`; the numbers are this kit's `tuning`):

- Stat line, in percent: `value = [2, 3, 5, 7][rarity] + floor(ilvl / 10) + plus`. Level 1 Common: 2. Level 30
  Storied at +5: 15.
- Rarity weights for a random drop: Common 62, Fine 28, Rare 10. Storied never drops at random. Pity: a hero's
  10th item drop in a row below Rare is forced to Rare (`campaign.pity['rare.<memberId>']`).
- Trait: Common none; Fine 35 percent chance; Rare always; Storied its `fixedTrait`. Picked evenly from the
  base's `traits`.
- Base choice: weighted pick among bases with `minIlvl <= ilvl`, not `storied`, not deprecated. Weight is
  tripled for a hero whose Calling is in `callings`, and halved when `minIlvl` is more than 8 below `ilvl`.
- Item level: the encounter level; +1 at a knotty node, +2 at a Snarl.

Traits (`ItemTraitDef`: id, name, desc, `mods`): 26 in core. All are build-shaping; none is a flat stat bump.

| Group | Traits |
|---|---|
| Mark length (6): "your X lasts 1 round longer" | Slow to Dry (Soaked), Holds the Heat (Warmed), Good Barbs (Snagged), Still Spinning (Dizzy), Has Their Ear (Listening), Long Wick (Lit) |
| Cash riders (6): "when you cash X…" | Wrung Out (Soaked: +1 Focus), Toasty (Warmed: steady self 30), Clean Release (Snagged: untie 1), Steadying Hand (Dizzy: cover partner 40), Point Taken (Listening: +25 percent on that cash-in), Bright Idea (Lit: +1 Tether, once a round) |
| General (10) | Early Riser (start with +1 Focus), Well Padded (start with cover 60), Good Company (party starts with +1 Tether; does not stack), Sturdy Sitter (when Rallied, recover 45 percent), Shared Umbrella (your Guard also gives your partner cover 30), Second Wind (once per untangling, stay at 1 Poise instead of Frazzling; Rare and above), Quick Hands (your first Slow skill each untangling is Steady), Patient (after you Guard, your next hit is +25 percent), Knot Sense (your first untie each round unties 1 more), Lends a Paw (the party has 1 more Paw per expedition; does not stack) |
| Checks (4) | Strong Back (+1 Brawn checks), Light Touch (+1 Finesse), Level Head (+1 Wits), Warm Manner (+1 Heart) |

Twins (`TwinDef`: id, name, `halves: [baseIdA, baseIdB]`, `mods`, `line`). A Twin base never drops alone: when
one is rolled for a hero, the other half is created for the partner in the same grant and the two instances
point at each other with `twinOf`. Each half is an ordinary item on its own. The Twin bonus is active when
**each hero has one of the two halves equipped** (`twinActive`). One hero wearing both does nothing: the point
is that it takes two. Twin halves have `keep: true`. They come only from the `loot-twin` table (knotty nodes,
caches and Snarls).

| Twin | Halves (slot) | Together |
|---|---|---|
| `tw-lantern-flint` | Lantern, Unlit (Tool) · Flint, Looking for Work (Charm) | when either cashes Lit, the other gains 1 Focus |
| `tw-ferry-ticket` | Outbound Half (Memento) · Return Half (Memento) | +1 Paw per expedition |
| `tw-gloves` | The Left Glove (Garb) · The Right Glove (Garb) | a Guard by either gives the other cover 40 |
| `tw-needle-thread` | Needle (Tool) · Thread (Tool) | the first cash-in of the partner's mark each untangling gives +1 extra Tether (`onCash` any, `partnerMark`, `perUntangling`) |
| `tw-cup-saucer` | Cup (Charm) · Saucer (Charm) | Rally restores 45 percent |
| `tw-hook-eye` | Hook (Charm) · Eye (Charm) | Snagged from either hero lasts 1 round longer |
| `tw-pencil-sharpener` | Pencil Stub (Memento) · Sharpener (Tool) | a lent Paw also adds +1 to the total (`checkPlus` any 1, `withPaw`) |
| `tw-bell-clapper` | Bell, Silent (Charm) · Clapper (Memento) | the first Splice of each untangling costs 2 Tether (`spliceCost` 1, 1 use) |

### 4.9 Recipes, loot tables, errands, Odd Jobs

**Upgrades** (5 `RecipeDef`s of kind `upgrade`, any item). Costs are multiplied by `[1, 1, 2, 3][rarity]`.

| Step | Cost | Workbench level | Two-key |
|---|---|---|---|
| +1 | 3 spare line | 1 | no |
| +2 | 5 spare line, 1 tumbled glass | 1 | no |
| +3 | 6 spare line, 3 tumbled glass, 1 weathered plank | 2 | no |
| +4 | from **each** partner: 2 weathered plank, 1 ember salt | 3 | yes |
| +5 | from **each** partner: 4 tumbled glass, 2 ember salt | 4 | yes |

**Breaking down** (`tuning.breakDown`): Common gives 2 spare line; Fine 3 spare line and 1 tumbled glass; Rare 4
spare line, 2 tumbled glass and 1 weathered plank; plus half (floored) of every material spent on its
upgrades. Storied items and `keep` items cannot be broken down.

**Crafts** (kind `craft`): 8 single-key recipes that make one named Fine base each from materials and one
ingredient (so a couple can aim at a slot they are short of), and 4 two-key Storied recipes for chapters 0 to 3
(one unlocked by each island's Mooring Festival flag). A two-key recipe lists `each`, the part every partner
gives; the finished item records both in `craftedBy` and is created for the partner who started it, with a
plain copy of the base's Fine version for the other so nobody is left out. Six more Storied recipes are "later".

**Loot tables** (`LootTableDef`: id, `rolls`, `entries: { weight, drop }[]`; drops are `nothing`, `material`
`{ id, min, max }`, `item` `{ slot?, rarityFloor? }`, or `table` `{ id }`). About 27 in core:

- 16 family tables, two per family: `loot-<family>-low` for tiers 1 and 2 (1 roll) and `-high` for tiers 3 and
  4 (2 rolls). Each always includes the family's keep material at weight 50 or more.
- Node tables: `loot-untangle` (item 25, nothing 75), `loot-knotty` (item with `rarityFloor` Fine 70, `loot-twin`
  6, `loot-mats-fine` 24), `loot-cache` (2 rolls: item 40, `loot-mats-mixed` 60), `loot-snarl` (item with
  `rarityFloor` Rare 75, `loot-twin` 25; plus 1 to 2 ember salt on a second roll), `loot-twin`, `loot-mats-mixed`,
  `loot-mats-fine`, `loot-errand-2h`, `-4h`, `-8h`, `loot-odd-job`, `loot-sandbar`.
- Targets the tables must hit (asserted by a simulation test over 2,000 seeded rolls): one item per hero about
  every fourth untangling; 2 to 3 items per hero per expedition; a Rare about once per chapter per hero before
  pity; a full +3 upgrade affordable after roughly one expedition; ember salt scarce enough that a +4 takes
  both partners about one chapter.
- Errand tables, one entry per roll (weights add up to 100). 2 h: nothing 55, spare line 25, weathered plank 5, ingredient 15.
  4 h: nothing 55, spare line 12, tumbled glass 5, weathered plank 13, ingredient 15. 8 h: nothing 55, spare line 12, tumbled
  glass 7, weathered plank 8, ember salt 3, ingredient 15. "Ingredient" is an even pick of `kelp-frond`,
  `sea-fennel`, `salt-plum`, `reed-sugar` and `kettle-moss`.
- `loot-odd-job` gives one or two spare line, tumbled glass or an ingredient, never an item and never a supply: up to six jobs
  are filed a day.
- No table ever drops Shells or Pearls (overview R10). Currency moves only through reward keys.
- Every roll is made for both heroes, the absent one included (overview R7).

**Errands** (`ErrandDef`: id, name, `hours: 2 | 4 | 8`, `lootTableId`, `rolls`, `docket: string[]` of 5 return
notes, `sendOffLines: string[]` of 3). Six in core, always available; packs add regional ones.

| id | Name | Hours | Rolls | With a send-off |
|---|---|---|---|---|
| `errand-check-the-lines` | Check the Harbor Lines | 2 | 3 | 4 |
| `errand-borrow-sugar` | Borrow Sugar Next Door | 2 | 3 | 4 |
| `errand-unload-the-ferry` | Help Unload the Ferry | 4 | 5 | 6 |
| `errand-low-water-walk` | Low Water Walk | 4 | 5 | 6 |
| `errand-long-way-round` | Take the Long Way Round | 8 | 8 | 9 |
| `errand-night-watch` | Keep the Night Watch | 8 | 8 | 9 |

Rolls per hour fall (1.5, 1.25, 1.0), so short trips are worth making and one long trip a day loses little.
A send-off adds `max(1, floor(rolls * 20 / 100))` rolls and appends one `sendOffLines` entry to the docket.

**Odd Jobs** (`OddJobDef`: id, `title`, `text`, `goal`, `n`, `pair`, `weight`, `minChapter`, reward fixed by the
engine at 5 XP plus one `loot-odd-job` roll). Forty-two in core: 30 solo, 12 pair. Goal kinds: `settle` (optional
family), `cash` (optional `partners: true`), `untie`, `splice`, `node` (kind), `check` (optional band),
`kettle`, `gift`, `waymark`, `errand`, `upgrade`, `craft`, `insync`, `fish`, `cook` (a finished pot). A pair job counts each partner separately: it is
done when both have reached `n`, in any order, on any days. Jobs never expire and are never replaced unfinished; `rpg-quests`
owns the drawing and counting.

### 4.10 Hero-side data: Origins, Temperaments, Pair Knacks, default orders

**Origins** (6; `OriginDef`: id, name, blurb, `leanTrait`, `mementoId`, `flag`). An Origin gives a starting
Memento (Common, `keep`), pre-fills the creation array towards `leanTrait` (the player may change it), and sets
a system flag packs can read for extra lines. It gives no stat.

**Temperaments** (8; `TemperamentDef`: id, name, blurb): Steady, Curious, Bold, Gentle, Wry, Fussy, Dreamy,
Sunny. A hero has two different ones. They only select banter and battle lines.

**Banter sets** (`BanterSetDef`: id, `exchanges: { a?: TemperamentId; b?: TemperamentId; lines: ['a' | 'b', string][] }[]`).
`pickBanter` rule: score each exchange 2 points if `a` is one of hero A's temperaments, 2 if `b` is one of hero
B's, 0 for an unset side, and discard it if a set side does not match; take the highest score; break ties with
`rollInt(seed, key, ties)`. Every set must contain one exchange with neither side set, so a result always
exists. Exchanges are 2 to 6 lines. Core ships four sets for moments every chapter shares.

**Pair Knacks** (`KnackDef`: id, name, desc, `tier: 1 | 2 | 3`, `tag: CallingId | 'open'`, `mods`). Thirty: per
tier, one tagged for each Calling and four open. Knack mods apply to both heroes.

`offerKnacks(c, a, b, tier, seed)`. The function first puts the two Callings in `CORE_IDS.callings` order, so it returns the
same three in the same order whichever phone calls it and whoever is named first:

1. Slot 1 is the tier's knack tagged `a`.
2. If `b` differs from `a`, slot 2 is the tier's knack tagged `b`. Otherwise slot 2 is
   `open[rollInt(seed, rollKey('knack', 't' + tier, 0, 'pair', 'pick', 0), open.length)]`.
3. Slot 3 is picked the same way with roll index 1 from the open knacks not already offered.
4. Deprecated knacks are never offered. The result is stable for the life of the campaign.

Tiers are offered at party levels 8, 16 and 24 (the engine's `unlocksBetween` reports `knack`).

**Default loadout and orders.** `knownSkillsAt` returns the base skills with `unlock <= level` plus, when
`path` is given, that Path's skills with `unlock <= level`. `defaultLoadout` is the first four of those in the
Calling's `loadoutPriority` order. `defaultOrders` returns the Calling's rule set for the highest `from` level
not above `level` (each Calling has two sets: from level 1 and from level 3, when its protect tool arrives).
Every default set has stance `steady`, three rules, and uses only skills known at its `from` level.

### 4.11 Flags, placeholders and reserved speakers

- Chapter flags are kebab-case names inside one chapter's flag document. A read of another chapter's flag is
  written `chN:flag-name`.
- System flags match `SYSTEM_FLAG` and are computed by `rpg-save` and `rpg-story`, never written by content:
  `sys-calling-<callingId>`, `sys-origin-<originId>`, `sys-temper-<temperamentId>` (true if either hero has
  it), `sys-trait-<trait>-<n>` (either hero has that Trait at n or more), `sys-knack-<id>`, `sys-both-here`,
  `sys-fray-holding`, `sys-tied-<chapterId>`. The validator treats these as always written and checks the
  suffix resolves to a real id.
- Placeholders: `{a}` and `{b}` are the names of the heroes in seats `a` and `b` (`campaign.seats`, `rpg-save` 4.4);
  `{hero}` is allowed in `spotlight` text and Yarn-like lines (the hero who qualifies), `{star}` in `chapter.feed` lines; `{me}` and `{partner}` are allowed
  only in text kinds `button`, `toast` and `card`; `{n}`, `{item}`, `{place}` are free. No other braces. There
  is no pronoun placeholder; write sentences that do not need one.
- Speakers for `line` beats: an NPC id, or `narrator`, `hero-a`, `hero-b`, `both` (said in unison; drawn with
  `HeroPair`), `kettle`.

### 4.12 The gates

All three run in the default test command. All are pure and seeded: gate seed strings are
`'gate|' + encounterId + '|' + i`.

**`gateParty(c, level, a, b)`**: two heroes of Callings `a` and `b` at `level`; Traits from the Calling's
suggested array plus the level-ups put into the key Trait; `defaultLoadout`; Path A once level 10 is reached;
expected gear in all four slots (Fine, item level = party level, `plus = min(3, floor(level / 8))`, Tool on
power, Garb and Memento on Poise, Charm on ward, no traits); no Knacks; Tether 0; tuning `standard`; no buffs.

**`baselinePlans(state, c, seedKey)`** plans both heroes for one round. It is deliberately a decent, not
perfect, player. In order, for hero 0 then hero 1, the first rule that yields a legal action wins:

1. Splice: if Tether is 3 or more, the round is 2 or later, and neither hero is Frazzled, hero 0 opens and
   hero 1 finishes on the most tangled Loose End.
2. Rally: the partner is Frazzled and I have 1 Focus.
3. Protect: my Poise is under 35 percent **and I did not protect or Guard last round**: my Calling's protect tool if known and
   affordable, else, from level 3, any affordable skill with `steady` or `cover` that reaches me, else Guard.
4. Untie: Knots are showing and I have an affordable skill that applies a needed mark or has `untie`: use it
   on the winding-up Loose End.
5. Cash: a Loose End carries a mark I can cash (applied by the partner; or my own Calling's mark under the
   mirror rule) and I can afford a cash skill: the highest-power affordable one, on that Loose End. If the
   partner planned a mark this round that I can cash, and their skill is at least as fast as my cash skill, I
   target the same Loose End.
6. Set up: I can afford a skill that applies a mark the partner's Calling can cash and the target does not
   carry it: on the **least** tangled Loose End (single) or all.
7. Spend: the highest-power affordable skill with a `hit`, on the least tangled Loose End.
8. Basic move on the least tangled Loose End.

Rules 3 and 6 are what the engine's `steady` stance does (engine 4.16). They matter: in the engine's pacing prototype the first
version of this policy (set up on the *most* tangled, Guard every low round) failed good content (engine 11.5, risk 1).

Special cases the policy must honour so behaviours are exercised: it never targets a Loose End it is `clung`
to; against `flees-unless-cornered` both heroes target that Loose End on rounds 1 to 3; a hero `in-a-loop`
repeats.

**`balanceGate`**: for each encounter, run `seeds` battles. Battle `i` uses Calling pair number `i mod 21`
(15 mixed pairs then 6 mirrors, in `CORE_IDS.callings` order) at the encounter's level, `startBattle`, then
`baselinePlans` and `resolveRound` until an outcome. No round cap is needed: the engine ends every fight by `softCap + 10`; a
test guard at round 40 throws, because reaching it is an engine bug. Report the percentage
settled, the median, 10th and 90th percentile round counts, the percentage of battles in which any hero was
Frazzled, and the worst single pair. `ok` is: settled percentage at least `band.settledPct[0]`, median rounds
inside `band.rounds` (a Snarl may run up to 2 rounds over the top), and the worst pair's settled percentage at least
`band.settledPct[0] - 15`. **The upper settled figure is reported, never enforced:** a decent pair is expected to settle nearly
everything, and tension is judged by rounds and `frazzlePct` (aim for 20 to 70 percent at a Snarl, under 25 at a plain
untangling). A pack that writes 98 or 92 as a ceiling therefore still passes at 100.

Default bands filled by `definePack` when an encounter omits `band`:

| Encounter | settledPct | rounds |
|---|---|---|
| untangle (no tier 4, no Snarl) | 90 to 100 | 3 to 5 |
| knotty (contains a tier 4) | 80 to 100 | 5 to 8 |
| Snarl | 65 to 100 | 9 to 12 |

**`curveGate`** proves the core is sane before any pack exists. For every level 1 to 30 and three mixes built
from core Loose Ends (two plain; one bruiser and one slippery; one knotty and one plain), it builds a synthetic
encounter and runs the same loop against the default bands. It also asserts, per level, that the mark game
matters: from level 3 up, disabling rules 5 and 6 of the policy must raise the **mean** number of rounds by at least 0.5 in the
knotty mix (medians are whole numbers and hide it). If it does not, raise the power of cash-in skills, never `cashPct`. The
default command runs 42 seeds a cell; `RPG_GATE_FULL=1` runs 210.

**`mapGate`**: for each region in the index and each expedition kind it has rules for, `generateExpedition`
with `seeds` seeds (1,000 in the default command); `ok` when `validateMap` is clean for all and the generator
never fell back to the hand-made layout.

### 4.13 Versions, the lock and the fingerprint

- `CONTENT_V` is bumped by exactly 1 in any change that alters the **mechanics fingerprint**: effects, costs,
  speeds, unlock levels, AI rules, loot weights, tuning numbers, recipe costs, any added or deprecated id.
  Text-only edits (names, descriptions, lines, alt text) do not bump it.
- `fingerprint(pack, 'mechanics')` is `hash32` of a canonical JSON of the pack (keys sorted, arrays in order)
  with every key in the text set removed. The text set is `name`, `title`, `desc`, `text`, `blurb`, `line`,
  `lines`, `card`, `look`, `settleLine`, `docket` and `sendOffLines`. `nameFragment` is deliberately not in
  it: Splice names are shown in saved codex entries, so changing one is a version bump.
  `fingerprint.json` records `{ contentV, mechanics }` for core.
  `fingerprint.test.ts` fails when the fingerprint differs from the record and `CONTENT_V` is not greater than
  the recorded one. Running the test with `RPG_LOCK_WRITE=1` rewrites the record.
- `ids.lock.json` lists every id ever shipped, by kind, sorted. `ids.lock.test.ts` fails if a locked id is no
  longer defined (rule `id.removed`) or a defined id is not locked (rule `id.unlocked`, with the JSON to paste
  in the message). `RPG_LOCK_WRITE=1` appends; it never removes. Each pack kit keeps its own lock next to its
  code and merges it with core's through `mergeLocks`.
- What `rpg-save` may rely on: within one `CONTENT_V` every id resolves to the same mechanics on both phones;
  across versions every old id still resolves.

### 4.14 `validateAll` rule catalogue

Shape is checked with a small hand-rolled descriptor set in `testing/schema.ts` (`obj`, `str`, `int(min, max)`,
`oneOf`, `arr`, `rec`, `id(kind)`, `effect`, `order`); no schema library is installed and none is needed. The
`id(kind)` descriptor is also the cross-reference declaration, so a new field cannot be added without saying
what it points at.

| Rule | Fails when |
|---|---|
| `shape.type`, `shape.unknown-key`, `shape.missing` | a definition does not match its descriptor; unknown keys are errors, except the documented pack extras (list `PACK_EXTRAS` in `testing/schema.ts`: the `ChapterExtras`, `SceneExtras`, `CampExtras`, `PullExtras` and `OptionExtras` fields of `rpg-pack-shallows` 3.4 and their counterparts in the other packs), whose value must be plain JSON |
| `id.grammar`, `id.duplicate`, `id.reserved`, `id.pack-prefix` | section 4.1 is broken |
| `id.removed`, `id.unlocked` | the lock disagrees (only when `lock` is passed) |
| `id.core-ids` | `CORE_IDS` differs from the ids actually in the core pack (order included) |
| `ref.missing` | any `id(kind)` field does not resolve; includes `replacedBy`, `becomes`, `lootTableId`, effect status ids, order `use`, beat targets, speakers, flags' `chN:` prefix |
| `ref.deprecated` | a non-deprecated definition refers to a deprecated one |
| `skill.schedule` | a Calling does not have exactly three base skills at unlock 1 and one each at 3, 5, 7, 9, 11; or a Path does not have exactly one at 10 and one at 20 |
| `skill.matrix` | a hero skill or Splice half applies or cashes a mark outside its Calling's pairs; or a Calling's base skills do not cover both applies and both cashes |
| `skill.level-one-link` | some mixed Calling pair has no apply-to-cash link using only unlock-1 skills |
| `skill.budget` | cost outside 1 to 3; a skill exceeds its row in the power budget by more than 20; mark rounds outside 1 to 3; a `cash` bonus other than 50 |
| `skill.orphan` | a skill is neither learnable (Calling plus schedule) nor used by any Loose End, Snarl phase or Splice |
| `skill.priority` | a Calling's `loadoutPriority` is not a permutation of its 12 skills |
| `matrix.overview` | the brute-force properties of overview 2.3 do not hold on the real data: each mark applied by exactly two Callings and cashed by exactly two others, none cashes its own, all 15 mixed pairs link, at least 9 both ways, every pair applies at least three marks |
| `splice.names` | an opener fragment is over 10 characters, a finisher over 11, or two of the 36 names collide |
| `status.unused`, `status.bounds` | a status is never applied; `maxStacks` under 1; a percent mod outside -90 to +300 |
| `ai.shape` | a Loose End has no rules or more than 4; the last rule is not `always`; `card` count differs from rule count; a `use` is not a move |
| `family.complete` | a family does not have exactly one core Loose End per tier, or a tier 4 that is not `knotty` |
| `loot.weights`, `loot.cycle`, `loot.empty` | a weight under 1; table references form a cycle; a table cannot produce anything for some Calling |
| `loot.currency` | any drop or `give` bundle mentions Shells or Pearls |
| `loot.keep` | a family's tables lack its keep's `dropId` |
| `item.slots`, `item.traits`, `item.twin` | slot counts are not 15 each; a base lists an unknown or empty trait pool; a Twin does not have exactly two halves pointing back at it, or a half is missing `keep` |
| `recipe.cost`, `recipe.two-key` | a cost names a non-material or a count under 1; +4, +5 and Storied recipes are not two-key, or any other recipe is |
| `knack.pool` | a tier does not have exactly one knack per Calling and four open |
| `orders.default` | a Calling's default orders fail the engine's `validateOrders` at their `from` level |
| `encounter.band`, `encounter.foes`, `encounter.tier-level` (review) | band missing or inverted; no Loose Ends or more than 4; a tier used below its `minLevel` |
| `snarl.phases` | phases not in falling `belowPct` order; a Knot needs a mark no Calling pair in the gate can apply together |
| `scene.start`, `scene.reach`, `scene.dead-end`, `scene.gated-off` | a scene has no section, or an empty first one; a section is unreachable, or beats follow an unconditional `goto`, `choice`, `crossroads` or `check`; a `goto`, option or check result names a section that does not exist (running off the end of a section ends the scene and is fine); a choice or Crossroads where every option carries an `if` or `needs` |
| `scene.crossroads` | fewer than 2 or more than 4 options; `together` on a scene whose node kind is not a Together moment; a `pull` outside a tie-up |
| `scene.check` | an outcome id missing; difficulty outside 0 to 3; a sealed check without a `mixed` branch |
| `flag.unwritten`, `flag.unread` (review) | a flag is read but never written (system flags excepted); written but never read |
| `quest.acyclic`, `quest.completable` | requirement cycle; a chapter's main quest cannot be finished from an empty flag set (graph search) |
| `chapter.shape` | `expeditions` does not hold the number of plans in overview 2.4 with `index` 0, 1, 2 …; a plan's pins or pools name an id that does not resolve for their kind (a cache is a `CacheDef` or a loot table); or a `ch1` to `ch8` chapter has no Snarl |
| `text.length` | over the limit for its kind (table below), counting each hero placeholder as `HERO_NAME_MAX` characters |
| `text.placeholder` | unknown placeholder, `{me}` / `{partner}` in a shared kind, or `{hero}` / `{star}` outside the places in 4.11 |
| `text.form` | apostrophe in a name; double or trailing space; emoji in a name; a non-US spelling from the short list |
| `tone.harm` | any of: kill, slay, destroy, defeat, die, dead, attack, weapon, damage, enemy, boss, fight, and their inflections, as whole words, case-insensitive |
| `tone.retired` | a retired research term from overview 2.2 (the Long Current, the Float, the Holt, holdfast, Duet, Winded, Kindled, Dazed, Exposed, satchel, rafting up, The Mumbles, Wrack, and "Echo" as a noun for the stand-in) |
| `tone.pressure` | any of: streak, missed, failed, lapsed, forgot, overdue, "waiting on you", should, must |
| `tone.role` (review) | host, guest, carry, sidekick, behind, "catch up" (allowed when about lodge residents or physical position; each use needs an allow entry with a reason) |
| `tone.partner-terms` | husband, wife, boyfriend, girlfriend, hubby, wifey, spouse |
| `tone.pronoun` (review) | he, she, him, her, his, hers, himself, herself (cast pronouns are allowed case by case; heroes and partners never) |
| `tone.assume` (prompts only) | words that assume a shared home, marriage, children, alcohol, religion, income or ability, or that fish for complaints (list in `testing/words.ts`) |
| `tone.names` | a name on the trademark and collision deny-list in `testing/words.ts` |
| `art.missing`, `art.planned` (warning), `art.unused` (review) | an art reference is not in `artIds`; one is in `plannedArtIds` (it draws a documented fallback today, so it is printed and never fails); (review) (review) the core references no art for a definition that needs it |
| `bundle.testing-leak` | a non-test source file under `src/` imports `rpg-content/testing` (checked by a file scan) |
| `bundle.size` | the gzipped JSON of the core pack is over 40,000 bytes (a proxy for the chunk; the real chunk is checked after a build, section 11) |

Text limits by kind:

| Kind | Limit | Used for |
|---|---|---|
| `name` | 22 | skills, Loose Ends, moves, marks, statuses, Callings, Paths, traits, Knacks, Splice names, NPCs |
| `item` | 28 | item base names (the overview's own "Scarf of Reasonable Warmth" needs 26) |
| `title` | 28 | chapters, scenes, quests, Odd Jobs, errands |
| `button` | 18 | choice labels, Crossroads options |
| `card` | 60 | rule-card lines |
| `toast` | 60 | one-line notices |
| `desc` | 90 | descriptions, item text, alt text, settle lines |
| `prompt` | 140 | Kettle prompts |
| `line` | 220 | dialogue, narration, banter, dockets |

A `review` issue passes only when `lint-allow.json` holds an entry with the same `path` and `rule` and a
written `why`. An allow entry that no longer matches anything is itself an error (`allow.stale`).

### 4.15 Loader behaviour and engine contract

Loader:

- `loadCore` is `import('./core')` behind one module-level promise. A rejected promise is dropped so `retry`
  can try again; the rejection is rethrown as `ContentError('offline')`.
- Packs are found with `const packs = import.meta.glob('../rpg-pack-*/index.ts')` (lazy; a literal pattern;
  this is the documented cross-folder exception). `available` in the manifest and `hasChapter` are computed
  from the keys of that map at module start, with no loading. Once a pack has loaded, `hasChapter` also
  requires the chapter to be in it.
- `loadChapter(id)`: unknown id or missing folder rejects `not-built`; a failed import rejects `offline`; a
  default export that is not an array of objects with string `id`s rejects `bad-pack`; a pack that loads but
  lacks the chapter rejects `not-built`. One import per pack kit, shared by its chapters.
- The fixture chapter `fx0` loads from `./fixture` only when `import.meta.env.DEV` or the mode is `test`; the
  branch is written so production builds drop the chunk. It is never in `manifest`.
- `loadIndex` caches by the sorted chapter ids and keeps the three most recent indexes. `useContent` wraps it:
  `loading` until every promise settles; `missing` if any chapter rejected (with the first reason and the list);
  else `ready`. Changing `chapterIds` to an equal list does not reload. Unmounting cancels nothing and leaks
  nothing (promises are shared).
- `preloadChapter` is called by `rpg-hub` when the current chapter passes its third expedition.
- Offline caching of lazy chunks is the shell's service worker's job; section 11 lists the check.

Engine contract. The overview fixes some content types exactly and only names others. This kit authors against
the shapes in section 5. Before writing data the builder opens `@/kits/rpg-engine` and:

1. uses every engine type as published;
2. where the engine's type lacks a field this spec needs for *display* (`card`, `look`, `settleLine`, `shape`,
   `basicName`), keeps it in the core pack's `extras` map (section 5.2) and reads it through this kit's helpers;
3. where the engine cannot *execute* something a definition here needs (a `Mod` kind, a status `special`, a
   weather rule, the cash-one rule), writes `docs/requests/rpg-content--engine-contract.md` with the exact
   shape, ships the definitions that do work, and lists the cut ones in the kit `README.md`. Nothing is faked.

---

## 5. Data model

### 5.1 What is stored

**Nothing.** This kit owns no collection, writes no document, holds no private document, performs no
compare-and-set and sends no channel message. All of its data is bundled code.

What other kits store that points back at this kit's ids (the reason ids are forever):

| Stored by `rpg-save` | Fields holding content ids |
|---|---|
| `heroes/{memberId}` | `calling`, `origin`, `temperaments`, `skillIds`, `knownSkillIds`, `path` |
| `orders/{memberId}`, `assists/{memberId}` | `rules[].use`, the banked skill id |
| `items/{uid}` | `baseId`, `traitId` |
| `mats/{memberId}.{materialId}` | the material id in the document id |
| `campaign/main` | `chapterId`, `knacks`, `contentV`, `linesTied` |
| `runs/{runId}`, `expeditions/{id}` | `defId`, node `defId`s, buff ids, unit `defId`s, status ids, `windUp.effectId` |
| `flags/{chapterId}`, `quests/{questId}`, `codex/{kind}.{id}`, `yarn/{id}` | flag names, quest and step ids, Loose End / Splice / recipe ids, `kind` and `chapterId` |

### 5.2 `CorePack` (the lazy core chunk's default export)

```ts
interface CorePack {
  contentV: number;
  callings: CallingDef[];          // 6
  actions: ActionText[];           // 3: basic, guard, rally (names, icons, text only)
  skills: SkillDef[];              // 72
  spliceHalves: SpliceHalfDef[];   // 12
  marks: MarkDef[];                // 6
  statuses: StatusDef[];           // 14
  weathers: WeatherDef[];          // 4
  families: FamilyDef[];           // 8: id, name, behavior, blurb, shape (art base), keepId, homeChapters
  looseEnds: LooseEndDef[];        // 32
  moves: MoveDef[];                // 19
  keeps: KeepDef[];                // 8
  materials: MaterialDef[];        // 28
  buffs: ConditionDef[];           // 17
  stations: StationDef[];          // 6
  items: ItemBaseDef[];            // 60
  traits: ItemTraitDef[];          // 26
  twins: TwinDef[];                // 8
  recipes: RecipeDef[];            // 5 upgrades + 8 crafts + 4 Storied
  lootTables: LootTableDef[];      // about 27
  knacks: KnackDef[];              // 30
  origins: OriginDef[];            // 6
  temperaments: TemperamentDef[];  // 8
  errands: ErrandDef[];            // 6
  oddJobs: OddJobDef[];            // 42
  npcs: NpcDef[];                  // 10: id, name, species, role, art (voice notes live in cast.md, not the bundle)
  banter: BanterSetDef[];          // 4
  lines: Record<Id, string>;       // battle lines for { t: 'say' } events: about 64
  tuning: {
    gear: { rarityBase: [2, 3, 5, 7]; ilvlDiv: 10; plusStep: 1; rarityWeights: [62, 28, 10, 0];
            traitChancePct: [0, 35, 100, 100]; pityRare: 10; callingLean: 3; staleAfter: 8 };
    upgradeRarityMult: [1, 1, 2, 3];
    breakDown: Record<Rarity, Record<Id, number>>;
    trader: { itemShells: [12, 25, 50]; materialShells: Record<Id, number> };   // prices only; spending goes through rewards.spend
    defaultBands: Record<'untangle' | 'knotty' | 'snarl', { settledPct: [number, number]; rounds: [number, number] }>;
    tierMinLevel: [1, 3, 6, 9];
  };
  extras: {                        // display-only fields the engine's types may not carry (section 4.15)
    cards: Record<Id, string[]>;   // rule-card lines per Loose End, by rule index
    looks: Record<Id, string>;     // alt text per Loose End, item, NPC, material
    settleLines: Record<Id, string>;
    codexLines: Record<Id, string>;   // one line per Loose End for the Lost and Settled book (rpg-chronicle)
    basicNames: Record<CallingId, string>;
    markShapes: Record<MarkId, string>;
  };
}
```

Shapes this kit authors against. **`rpg-engine` 3.12 has since adopted and extended them, and its list is the one to code
against.** Where the block below is older: `StatusDef.speedShift` also takes 2 (`off-balance`), `MoveDef` may carry `cost`,
`BuffDef` is `ConditionDef`, `RecipeDef.station` also takes `'galley'`, `OriginDef.leanTrait` also takes `'any'` (Second Career),
`Mod` has 20 kinds, and every engine-only optional field is welcome:

```ts
interface CallingDef { id: CallingId; name: string; blurb: string;
  mods: { poisePct: number; powerPct: number; wardPct: number };
  keyTrait: TraitId; secondTrait: TraitId; traitPct: 2;
  applies: [MarkId, MarkId]; cashes: [MarkId, MarkId];
  protectSkillId: Id; pathIds: [Id, Id]; paths: { id: Id; name: string; blurb: string }[];
  spliceOpenId: Id; spliceFinishId: Id; loadoutPriority: Id[];
  defaultOrders: { from: number; orders: StandingOrders }[]; crest: Id; voice: [string, string, string] }

type Mod =                                            // shared by traits, Twins, Knacks and buffs; 17 kinds, frozen for v1
  | { k: 'statPct'; stat: 'poise' | 'power' | 'ward'; pct: number }
  | { k: 'markTurns'; mark: MarkId | 'any'; plus: number }
  | { k: 'cashBonusPct'; mark: MarkId | 'any'; pct: number }
  | { k: 'onCash'; mark: MarkId | 'any'; effects: Effect[]; perRound?: 1 }
  | { k: 'startFocus'; n: number } | { k: 'startTether'; n: number }
  | { k: 'startCover'; power: number } | { k: 'startStatus'; id: Id; turns: number }
  | { k: 'onGuard'; effects: Effect[]; to: 'self' | 'partner' }
  | { k: 'afterGuardHitPct'; pct: number }
  | { k: 'rallyPct'; pct: number } | { k: 'lastStand' }
  | { k: 'speedUp'; from: 'slow'; to: 'steady' | 'swift'; uses: number }
  | { k: 'untiePlus'; n: number } | { k: 'checkPlus'; trait: TraitId | 'any'; n: number }
  | { k: 'paws'; plus: number } | { k: 'spliceCost'; minus: number; uses: number } | { k: 'noWeather' };

interface MarkDef { id: MarkId; name: string; desc: string; shape: string; appliedBy: [CallingId, CallingId];
  cashedBy: [CallingId, CallingId]; fadeLine: string }
interface StatusDef { id: Id; name: string; desc: string; tag: 'boon' | 'bother'; maxStacks: 1; charges?: number;
  mods?: { powerPct?: number; wardPct?: number; hitTakenPct?: number; hitDealtPct?: number; focusGain?: number; speedShift?: -1 | 1 };
  roundEnd?: Effect[]; special?: 'repeat-last' | 'avoid-next-hit' | 'halve-next-hit' | 'cannot-target-source'; icon: Id }
interface WeatherDef { id: Id; name: string; desc: string; rules: (
  | { k: 'markNoFade'; mark: MarkId } | { k: 'markTurns'; mark: MarkId; plus: number }
  | { k: 'heroSpeed'; from: 'swift'; to: 'steady' } | { k: 'steadyPct'; pct: number }
  | { k: 'roundEndMark'; mark: MarkId; turns: number } | { k: 'heroHitTakenPct'; pct: number })[] }
interface MoveDef { id: Id; name: string; speed: Speed; target: 'hero' | 'heroes' | 'self' | 'kin';
  effects: Effect[]; card: string; drivenBy?: Behavior }
interface KeepDef { id: Id; name: string; line: string; dropId: Id }
interface MaterialDef { id: Id; name: string; desc: string; class: 'material' | 'ingredient' | 'supply'; buffId?: Id; icon: Id }
interface BuffDef { id: Id; name: string; desc: string; scope: 'untangling' | 'check'; charges: number; mods: Mod[] }
interface ItemBaseDef { id: Id; name: string; text: string; slot: Slot; stat: 'poise' | 'power' | 'ward';
  minIlvl: number; weight: number; callings?: CallingId[]; traits: Id[]; fixedTrait?: Id;
  twin?: { id: Id; half: 'a' | 'b' }; keep?: true; storied?: true; art: Id }
interface ItemTraitDef { id: Id; name: string; desc: string; mods: Mod[]; minRarity?: Rarity }
interface TwinDef { id: Id; name: string; halves: [Id, Id]; mods: Mod[]; line: string }
interface KnackDef { id: Id; name: string; desc: string; tier: 1 | 2 | 3; tag: CallingId | 'open'; mods: Mod[] }
interface RecipeDef { id: Id; kind: 'upgrade' | 'craft'; name?: string; toPlus?: 1 | 2 | 3 | 4 | 5; resultBaseId?: Id;
  resultRarity?: Rarity; cost?: Record<Id, number>; each?: Record<Id, number> /* two-key */;
  station: 'workbench'; stationLevel: 1 | 2 | 3 | 4 | 5; requires?: { flag: string } }
interface OriginDef { id: Id; name: string; blurb: string; leanTrait: TraitId; mementoId: Id; flag: string }
interface TemperamentDef { id: Id; name: string; blurb: string }
interface BanterSetDef { id: Id; exchanges: { a?: Id; b?: Id; lines: ['a' | 'b', string][] }[] }
interface ErrandDef { id: Id; name: string; hours: 2 | 4 | 8; lootTableId: Id; rolls: number; docket: string[]; sendOffLines: string[] }
interface OddJobDef { id: Id; title: string; text: string; pair: boolean; weight: number; minChapter: number; n: number;
  goal: { k: 'settle'; family?: Id } | { k: 'cash'; partners?: true } | { k: 'untie' } | { k: 'splice' }
      | { k: 'node'; kind: NodeKind } | { k: 'check'; band?: CheckBand } | { k: 'kettle' } | { k: 'gift' }
      | { k: 'waymark' } | { k: 'errand' } | { k: 'upgrade' } | { k: 'craft' } | { k: 'insync' } | { k: 'fish' } | { k: 'cook' } }
interface NpcDef { id: Id; name: string; species: string; role: string; art: Id }
```

Every definition may also carry `deprecated?: true` and `replacedBy?: Id`.

### 5.3 `ChapterPackInput` and what `definePack` fills in

```ts
interface ChapterPackInput {
  id: ChapterId | 'fx0';
  chapter: ChapterDef; region: RegionDef;                 // engine types
  looseEnds?: LooseEndDef[]; moves?: MoveDef[]; snarls?: SnarlDef[]; encounters?: EncounterInput[];
  scenes?: SceneDef[]; camps?: CampDef[]; prompts?: KettlePromptDef[]; quests?: QuestDef[];
  oddJobs?: OddJobDef[]; errands?: ErrandDef[]; lootTables?: LootTableDef[]; items?: ItemBaseDef[];
  recipes?: RecipeDef[]; npcs?: NpcDef[]; banter?: BanterSetDef[]; lines?: Record<Id, string>;
  twins?: TwinDef[]; conditions?: ConditionDef[]; pulls?: PullDef[]; tending?: TendingDef[]; traders?: TraderDef[];
  caches?: CacheDef[]; pickLists?: PickListDef[]; lessons?: LessonDef[];     // all readable: index.all('tending'), index.pull(id) ...
  fallbackMaps?: (ExpeditionMap & { id: Id })[];          // hand-made layouts, named by ExpeditionPlan.fixedMap
  extras?: Partial<CorePack['extras']>;
}
type EncounterInput = Omit<EncounterDef, 'band'> & { band?: EncounterDef['band'] };
type PromptInput = Omit<KettlePromptDef, 'depth' | 'form'> & { depth?: 'sparks' | 'embers' | 'deep-coals'; form?: string };
```

`definePack` returns a `ChapterPack` with: every omitted list as `[]` and `lines` as `{}`; `contentV` set to
`CONTENT_V`; each encounter's missing `band` set from `tuning.defaultBands` by its kind (Snarl if `snarl` is
set, knotty if any Loose End id ends in a tier-4 definition or is in the pack's own `looseEnds` with tier 4,
otherwise untangle; core tier lookup uses a 32-entry id-to-tier table kept in the eager entry); every string
trimmed. It performs no validation and allocates nothing else, so it costs nothing at runtime.

### 5.4 Files this kit keeps beside its code

| File | Shape | Rule |
|---|---|---|
| `ids.lock.json` | `IdLock` | append-only; checked by test |
| `fingerprint.json` | `{ contentV: number; mechanics: string }` | rewritten only with `RPG_LOCK_WRITE=1` |
| `lint-allow.json` | `LintAllow` | every entry has a human-written `why`; stale entries fail |

---

## 6. Content needed

Tone for everything: seaside warmth with dry bureaucratic humour; verbs of care and ropework (tug, soothe,
listen, coax, hitch, whip, belay, splice, loosen, steady, rattle); nobody is ever harmed; gear is modest and
specific; no apostrophes in names; US spelling. The builder writes the full sets; the examples below are
original and may be used as written.

| Set | Quantity (v1) | Structure | Notes |
|---|---|---|---|
| Calling blurbs, Path blurbs | 6 + 12 | one sentence, 90 characters | say what the Calling does *for the other hero* |
| Skill flavour lines | 72 | one sentence, 90 characters | names and effects are fixed in 4.3 |
| Splice half fragments | 12 | fixed in 4.5 | |
| Mark, status, weather text | 6 + 14 + 4 | name, one sentence | plus one fade line per mark |
| Loose Ends | 32 | name (fixed in 4.6), `look`, `settleLine`, 2 to 4 rule cards | |
| Keeps | 8 | name, one line | |
| Item bases | 60 | name, one dry line, slot, stat, trait pool | 40 with `minIlvl` 13 or lower are written first |
| Traits, Twins | 26 + 8 | name, one sentence | fixed in 4.8 |
| Storied items and recipes | 4 | name, line, fixed trait, two-key cost | one per island in chapters 0 to 3 |
| Pair Knacks | 30 | name, one sentence, mods | |
| Origins, Temperaments | 6 + 8 | name, blurb | |
| Core banter sets | 4 sets of 9 exchanges | 2 to 6 lines each | `banter-settled`, `banter-regroup`, `banter-level-up`, `banter-quiet-night` |
| Battle lines | about 64 | at most 90 characters | 8 temperaments by 4 moments (cash-in, Rally, sitting down Frazzled, all settled), plus 32 settle lines |
| Errand dockets | 6 errands by 5 notes + 3 send-off lines | 220 characters | written as short return notes |
| Odd Jobs | 42 | title in form-number style, one line | 30 solo, 12 pair |
| Loading lines | 12 | 90 characters | eager |
| Cast sheet | 9 members | `cast.md`: role, one exaggerated trait, voice rules, 3 sample lines, never-says | not bundled |
| Fixture chapter `fx0` | 1 | see below | published first |

**Calling blurbs** (examples)

- Breakwater: "Stands where the trouble is headed, so your partner does not have to."
- Kelpwright: "Brews what the two of you will need in three rounds, and is usually right."
- Rigger: "Builds a small machine to take the blame."

**Skill flavour lines** (examples)

- Slosh: "A bucket, applied with conviction."
- Hear Me Out: "Says its name gently. Works more often than it ought to."
- Sidestep: "Was there. Is now slightly to the left."
- Good Advice: "It was listening, so tell it something worth hearing."
- Decoy Duck: "Painted in a hurry. Convincing from most angles."
- Steadying Song: "Two verses, no chorus, exactly long enough."

**Loose Ends** (examples: name, look, settle line)

- Stray Thread: "A short squiggle of rope with two dot eyes." / "It stops wriggling and lies in a tidy coil."
- Odd Sock: "A striped sock on stick legs, plainly missing its pair." / "It remembers whose foot it belongs to."
- Hearsay: "A small speech bubble, slightly smudged." / "It says one true thing, quietly, and thins out."
- Sulk: "A low grey cloud with a furrowed brow." / "It lets out a long breath and goes white at the edges."
- Old Habit: "A stubborn dome with one eye that will not look at you." / "It lets go on its own, which was the point."
- Someday: "A very large spiral shell that has been meaning to move." / "It decides today is as good as any."
- Kettle Left On: "A tin box with a bell and a rising plume of steam." / "Someone takes it off the heat. It sighs."

**Item bases** (examples: name, slot, stat, text)

- Second-Best Oar (Tool, power): "The best one is on loan. Nobody will say to whom."
- Lucky Bailer (Tool, power): "Has bailed out three boats and one awkward conversation."
- Bent Boat Hook (Tool, power): "Bent in exactly the right place, by accident."
- Scarf of Reasonable Warmth (Garb, poise): "Makes no promises it cannot keep."
- Oilskin, Mostly Dry (Garb, ward): "The 'mostly' is doing honest work."
- Boots With Opinions (Garb, ward): "They would have gone the other way."
- Spare Button (Charm, ward): "Belongs to no coat you own. Reassuring anyway."
- Smooth Stone, Nice One (Charm, poise): "You were told to pick a nice one. You did."
- Whistle That Works (Charm, power): "One of very few."
- Receipt for a Kindness (Memento, poise): "Itemized. Marked 'no charge'."

Origin starter Mementos (all six): Ticket Punch (Ferry Deckhand), Pocket Tide Table (Tide-Table Clerk),
Chipped Tea Tin (Night-Market Stallholder), Worn Rubber Stamp (Mail Sorter), Good Pebble (Shoreline Gleaner),
Old Work Badge (Second Career).

**Origins** (all six: id, name, lean, blurb)

- `deckhand` Ferry Deckhand, Brawn: "Grew up coiling other people's rope." (written without the apostrophe in
  data: "Grew up coiling rope that belonged to other people.")
- `clerk` Tide-Table Clerk, Wits: "Knows when everything is due, including the sea."
- `stallholder` Night-Market Stallholder, Heart: "Sold tea to people who could not sleep. Listened a lot."
- `sorter` Mail Sorter, Finesse: "Could read any handwriting and find any door."
- `gleaner` Shoreline Gleaner, Finesse: "Walks the tideline and is rarely surprised by what turns up."
- `second-career` Second Career, any (the player picks): "Did something else entirely for years. Mentions it rarely."

**Temperaments** (all eight, with the blurb shown at creation)

Steady ("says it once"), Curious ("has a follow-up question"), Bold ("already halfway there"), Gentle ("asks
the knot first"), Wry ("noticed, and will mention it later"), Fussy ("has a system"), Dreamy ("was looking at
the clouds, usefully"), Sunny ("thinks this is going well").

**Banter** (examples from `banter-settled`)

- a Wry, b Sunny: a "That went better than the plan." / b "There was a plan?" / a "There is now. I am writing it down."
- a Fussy, b any: a "You coiled that left-handed." / b "It is coiled." / a "It is *a* coil."
- neither set (the required fallback): a "Good tug." / b "Good catch."

**Pair Knacks** (examples; tier 1 unless marked)

- Two Behind One Wall (Breakwater): "When one of you Guards, the other takes less too." `onGuard` cover 30 to partner.
- Quick Study (Whipcord): "Your first cash-in each untangling hands 1 Focus back." `onCash` any, focus +1, `perUntangling`.
- Packed Lunch (Kelpwright): "You both start every untangling sipping something sensible." `startStatus` sipping 2.
- Second Verse (Lightkeeper): "Tether starts at 1." `startTether` 1.
- Spare Decoy (Rigger): "Once per untangling, whoever would sit down stays up at 1 Poise." `lastStand`.
- Finishing Each Other's Knots (open; in data "Finishing Each Others Knots" is over the limit, so the shipped
  name is **Shared Knots**): "Cashing your partner's mark is worth a little more." `cashBonusPct` any +10.
- Good Sleepers (open): "A Rally restores 40 percent." `rallyPct` 40.
- Well Rehearsed (open, tier 3): "The first Splice of every untangling costs 2 Tether." `spliceCost` 1, 1 use.

**Odd Jobs** (examples: title, text, goal)

- "Form 3-A: Settle Three of Anything" — "Any three. The form is not fussy." (`settle`, 3)
- "Tidy As You Go" — "Cash two marks your partner left lying about." (`cash` partners, 2)
- "Return One Sock" — "Settle a Left-Behind. Its owner has been informed." (`settle` left-behinds, 1)
- "Biscuit Audit" — "Stop at a Kettle and count what is left." (`kettle`, 1)
- "Sign Here, and Here" (pair) — "Each of you seals a plan in the same untangling." (`node` untangle, 1 each)
- "Small Kindness, Itemized" — "Give something away, with a note." (`gift`, 1)
- "Proof of Splice" (pair) — "Land one Splice. Either of you may start it." (`splice`, 1)
- "Leave Word" — "Pin a Waymark where your partner will find it." (`waymark`, 1)
- "Stretch Your Legs" — "Send a Tender on any errand." (`errand`, 1)
- "Mind the Knots" — "Untie two Knots before they land." (`untie`, 2)

**Errand dockets** (examples for Borrow Sugar Next Door)

- "Sugar obtained. Also a casserole dish we now owe back. Signed, {a}."
- "They were out of sugar. They had opinions about the ferry instead. Brought those."
- Send-off line: "Went off with a wave from the dock, which helps more than the form admits."

**Loading lines** (examples)

- "Coiling the lines."
- "Counting biscuits. This will not take long."
- "Filing Form 1-A: Intent to Open the Adventure."

**Cast sheet** (`cast.md`; one entry shown in full, the builder writes all nine)

> **Marigold Bilge** (`marigold-bilge`), heron, keeper of the Ropewalk. *Exaggerated trait:* proud of being a
> dreadful cook. *Job in the party's life:* feeds, scolds and briefs. *Voice:* short sentences; gives orders as
> offers ("You will want a scarf."); never praises directly, praises the work ("That knot will do."); food is
> always described by what it was meant to be. *Samples:* "Sit. It is soup. It was going to be bread." / "Two of
> you went out, two of you came back. I do not need the rest of the report." / "The biscuit tin is a matter of
> record." *Never:* sarcasm at the heroes, baby talk, exclamation marks. *Warms by:* chapter 4 (a third and
> fourth mug on the shelf).

The other eight: Dabble (duckling apprentice, earnest and slightly wrong, writes the Yarn), Fray (the rope-end
mascot: wordless, so its "voice" is three stage directions and a list of what it never does), Barnaby Crank
(hermit crab trader; sells you back what you lost; prices in "shells, or a good story"), Oona Tack (pelican
ferry captain; narrates her own deeds in the third person), Captain Sorrel Quay (sea lion; impeccable manners,
always has a leaflet; referred to as "they"), Postmaster Hawser (puffin; cannot act without the correct form),
Bosun Thistle (sandpiper; speaks only in measurements), and Hale Oarlock and Hartley Splice (the old pair,
heard only in tall tales until the finale; two ids, one entry).

**Fixture chapter `fx0`** ("The Practice Shoal"; region `fx0-practice-shoal`). Small, real, and written to
exercise every code path the Wave 2 features need before the Shallows pack exists:

| Kind | Contents |
|---|---|
| Encounters | `fx0-two-threads` (level 1: two Stray Threads), `fx0-sock-and-sulk` (level 3: Odd Sock, Sulk), `fx0-granny` (level 5: Granny Knot, Kink), `fx0-the-muddle` (level 5 Snarl) |
| Snarl | `fx0-the-muddle`: two phases (below 100 and below 50 percent), Knot pattern of two then three Knots (`soaked`, `any`, then `lit`, `snagged`, `any`), a centre object and a pull |
| Scenes | `fx0-hello` (lines only), `fx0-fork` (a choice with a gated option and a `goto`), `fx0-vote` (a `together` Crossroads then a check with all four outcomes), `fx0-tie-up` (a `pull`, a `toast`, a `name` star beat, a `give`) |
| Camp and prompts | one camp; three Kettle prompts (one per depth) |
| Other | two Odd Jobs, one quest of two steps, one regional errand, region rules for `short` and `story` maps, one hand-made fallback map, one banter set, eight lines |

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

This kit calls no platform service. It never grants, notifies, posts or counts. What it contributes is data
that the owners of those calls read:

- **Rewards.** No definition names an amount of Shells, Pearls or Bond XP (rule `loot.currency`). XP amounts
  are the engine's constants. Trader prices in `tuning.trader` are *costs* that `rpg-expedition` passes to
  `rewards.spend`; they are listed in `docs/requests/rpg-content--trader-prices.md` for the meta owner to
  sanity-check against Shell income.
- **Joint acts.** Pair Odd Jobs, two-key recipes and Twins are flagged in data (`pair`, `each`, `twin`) so
  `rpg-quests` and `rpg-gear` know which completions to report through `rpgMoments.jointAct`.
- **Feed.** The Twin name and both half names are available for the "Twin gear completed" post; Splice names
  for the "first use of a new Splice" post. No feed text lives here.
- **Notifications.** None.
- **Stats.** None. The test suite prints one summary line per gate (encounters checked, worst pair, slowest
  median) so a balance regression is visible in the log.

---

## 8. Juice and delight

A data kit earns its delight through what it gives the screens to play with:

- **Thirty-six Splice names from twelve words.** The first time a couple reads "Fairwind Tonic" on the reveal
  it is theirs; the mirrored joke names (Jury-Rig Contraption) are a small reward for matching Callings.
- **Rule cards that read like character.** "Hides once it is half found." "Postpones whoever has been saving
  up." The AI is legible and funny in the same line.
- **Settle lines.** Every Loose End has its own one-line ending for the knot-coming-undone animation, and each
  family turns into something visibly useful, named on the reward card.
- **Lines chosen by temperament.** Two words picked at creation make the heroes sound like themselves in
  banter and battle lines for the whole campaign.
- **Dry item text** that rewards reading the Kitbag, and Twin halves whose names are incomplete on purpose
  ("Lantern, Unlit" and "Flint, Looking for Work").
- **Loading lines** in the forms-and-biscuits register, available before the core chunk arrives, so even the
  half-second wait is in voice.
- **Sound, haptics, animation and otter cameos** belong to `rpg-ui`, `rpg-art` and the features. This kit only
  supplies stable ids for them to key on (skill `icon`, mark `shape`, Loose End `art`, family `shape`).

---

## 9. Accessibility and settings

- **Nothing by colour alone.** Every mark has a named `shape`; every status has an icon id and a name.
- **A text description for every figure.** `altText` returns a sentence for each Loose End, item, mark, NPC and
  material; rule `art.unused` flags a drawable definition with none.
- **Rules as plain text.** `explainSkill`, `explainEffects` and `explainOrder` generate complete sentences
  ("Loosens one Loose End by 90 percent of a basic move. Leaves it Soaked for 2 rounds.") from the same data
  the engine executes, for skill cards, the battle log and screen readers. No rule exists only as an icon.
- **Length limits** keep every string inside its control at 360 px with text scaled to 200 percent for the
  short kinds (`button`, `name`); the limits in 4.14 are the tested values.
- **Plain language.** One idea per sentence in descriptions; numbers as digits; no idiom carries a rule (the
  joke is in the name, the rule is in the generated text).
- **Inclusive by test.** The tone rules in 4.14 run on every string in every pack, on every commit.
- **No timing, no motion, no sound** originate here.
- **Settings:** none. The kit reads no preference. Gentler, standard and knottier tuning is applied by the
  engine to the same data.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs rpg-content` is clean: no type errors in the kit's files and every test passes.
2. `loadCore()` resolves a `CorePack` whose counts match section 5.2 exactly (6 Callings, 72 skills, 12 Splice
   halves, 6 marks, 14 statuses, 4 weathers, 8 families, 32 Loose Ends, 19 moves, 28 materials, 17 buffs, 6 stations, 60 items, 26
   traits, 8 Twins, 30 Knacks, 6 Origins, 8 Temperaments, 6 errands, 42 Odd Jobs, 10 NPC ids).
3. `validateAll({ core, chapters: [fixture], lock, allow })` returns `[]`, and a deliberately broken copy of
   the fixture trips each rule in 4.14 at least once (one negative test per rule, so no rule passes vacuously).
4. `matrix.overview` and `skill.level-one-link` pass on the shipped skills: all 15 mixed pairs have a link using
   only level-1 skills; all 36 Splice names are distinct and at most 22 characters.
5. `balanceGate` with 504 seeds passes all four fixture encounters, with no Calling pair more than 15
   points under the band's floor.
6. `curveGate` with 210 seeds passes for every level 1 to 30 in all three mixes, and removing the mark rules
   from the policy raises the mean length of the knotty mix by at least 0.5 rounds at every level from 3 up.
7. `mapGate` with 1,000 seeds on the fixture region produces zero invalid maps and zero fallbacks.
8. `offerKnacks`, `pickBanter`, `spliceName`, `defaultLoadout` and `defaultOrders` are pure: 1,000 repeated
   calls with the same arguments return deep-equal results; `offerKnacks` returns three distinct ids for all 21
   pairs at all three tiers.
9. `explainSkill` returns at least one sentence for each of the 72 skills and none contains a word from the
   `tone.harm` list.
10. Removing an id from the core fails `ids.lock.test.ts` with `id.removed`; changing a skill's power without
    bumping `CONTENT_V` fails `fingerprint.test.ts`; changing only a skill's flavour line fails neither.
11. With no `rpg-pack-*` folder present, `manifest.chapters` has ten entries all `available: false`,
    `hasChapter('ch1')` is `false`, `loadChapter('ch1')` rejects with reason `not-built`, and
    `useContent(['ch1'])` reports `missing` without throwing. With `rpg-pack-shallows` present, chapters 0 to 3
    flip to available with no edit to this kit.
12. A simulated import failure makes `useContent` report `missing` with reason `offline`; calling `retry()`
    after the failure is lifted reaches `ready` (the failed promise was not cached).
13. After `vite build`: the entry chunk contains no skill name (the core is its own chunk); the core chunk is at
    most 40 KB gzipped; the eager part of this kit is at most 4 KB gzipped; no chunk contains the string
    `validateAll`; the fixture chapter is absent from `dist`.
14. No file under `src/` other than `*.test.ts` imports `@/kits/rpg-content/testing`.
15. No engine rule is duplicated here: the kit contains no hit formula, no XP table and no resolver; it calls
    the engine's for the gates.
16. Every `review` issue in the shipped data has a matching `lint-allow.json` entry with a reason, and there are
    no stale entries.
17. **Two phones.** In a two-client test (two fresh module registries standing in for phones A and B) both
    load core and `fx0`; `fingerprint(core, 'all')` and the fixture's fingerprint are equal on both;
    `offerKnacks` for the same campaign seed is equal on both; phone A resolves round 1 of `fx0-two-threads`
    with `resolveRound`, phone B (which only reads the written state) resolves the same plans with its own
    index and gets the same `stateHash`; every id in A's events resolves to the same name through B's index.
    The same scenario is repeated on real phones by `rpg-battle`'s `e2e.play.mjs`, which this kit unblocks by
    shipping `fx0`.
18. **One phone alone.** With the partner never present, a hero with no Standing Orders written is run by
    `defaultOrders` for its Calling through the engine's `echoAction` for a full fixture battle without an
    illegal action at levels 1, 3 and 12.
19. The kit `README.md` documents both entry points with examples, the pack-authoring rules, how to update the
    lock and fingerprint, and any definition cut under section 4.15.

---

## 11. Build notes

**Size.** L. Roughly 900 lines of code (loader, helpers, builders, validators, gates), 500 of tests and 2,200
of data. The data is long but flat; the code is small.

**Order of work** (the first two steps are what unblock everyone else, so they ship within the first hour):

1. `index.ts`, `ids.ts`, `manifest.ts`, `registry.ts`, `useContent.ts`, `define.ts` and the fixture chapter
   with just enough core to resolve it (the six Callings, the 18 level-1 skills, Ravels, Left-Behinds and
   Squalls tier 1, the universal actions). Publish. Features and packs compile from here.
2. `testing.ts` with shape, id, reference, text and tone rules; `lintText`; the lock and fingerprint tests.
3. The remaining skills, Splice halves, statuses and weathers; `matrix` and `skill` rules; `gateParty`,
   `baselinePlans`, `balanceGate`, `curveGate`. Tune powers until the gates pass.
4. Loose Ends tiers 2 to 4 and the other five families; moves; rule cards.
5. Items, traits, Twins, recipes, loot tables and the loot simulation test.
6. Knacks, Origins, Temperaments, banter, lines, errands, Odd Jobs, `cast.md`, `AUTHORING.md`, `README.md`.

**Suggested files**

```
src/kits/rpg-content/
  index.ts              public runtime entry (re-exports only)
  ids.ts                CORE_IDS, id unions, SYSTEM_FLAG, tier table
  manifest.ts           the ten chapters and their level bands
  registry.ts           glob, caches, loadCore / loadChapter / hasChapter / preloadChapter / loadIndex
  useContent.ts         the hook
  define.ts             definePack, definePrompts, fx builders, move()
  helpers.ts            knownSkillsAt, defaultLoadout, defaultOrders, offerKnacks, spliceName, twinActive, pickBanter
  explain.ts            explainSkill, explainEffects, explainOrder, altText
  fingerprint.ts        canonical JSON and hash
  loading-lines.ts      12 lines (eager)
  core/index.ts         assembles CorePack (the lazy chunk)
  core/callings.ts  core/skills-<calling>.ts (6)  core/splices.ts  core/marks.ts  core/statuses.ts
  core/weathers.ts  core/families.ts  core/loose-ends.ts  core/moves.ts  core/materials.ts
  core/items-tool.ts  core/items-garb.ts  core/items-charm.ts  core/items-memento.ts  core/traits.ts
  core/twins.ts  core/recipes.ts  core/loot.ts  core/knacks.ts  core/origins.ts  core/temperaments.ts
  core/banter.ts  core/lines.ts  core/errands.ts  core/odd-jobs.ts  core/cast.ts  core/tuning.ts
  fixture/index.ts      chapter fx0
  testing.ts            public test-only entry
  testing/schema.ts  testing/rules-*.ts  testing/words.ts  testing/policy.ts  testing/gates.ts
  ids.lock.json  fingerprint.json  lint-allow.json
  cast.md  AUTHORING.md  README.md
  *.test.ts             content, lock, fingerprint, matrix, loader, helpers, explain, gates, loot-sim, two-phones
```

**Pure logic that needs unit tests:** `offerKnacks` (all 21 pairs by 3 tiers, mirrored pairs, determinism),
`pickBanter` (scoring, tie-break, fallback), `spliceName`, `knownSkillsAt` and `defaultLoadout` (levels 1, 2,
3, 9, 10, 11, 20, with and without a Path), `defaultOrders`, `twinActive` (one each, both on one hero, none),
`definePack` defaults and band inference, `fingerprint` (key order independence, text-only edits ignored),
`lintText` (one positive and one negative case per rule, whole-word matching so "Deadline" style substrings do
not trip `tone.harm` by accident, placeholder length counting), every `validateAll` rule (negative cases built
by mutating the fixture), `baselinePlans` (each rule fires in a crafted state), the loader state machine with a
stubbed glob map (not-built, offline, bad-pack, retry), and the loot simulation targets in 4.9.

**Bundle tactics.** Author data through the `fx` builders and small per-file helper functions so repeated
structure costs bytes once; keep voice notes and authoring guidance in Markdown, not in the bundle; keep ids
short; never import `./core` from the eager entry (a test greps for it). Expected core size is 15 to 20 KB
gzipped, well under the 40 KB budget, leaving room for the "later" list.

**Risks**

| Risk | Mitigation |
|---|---|
| The engine's published types differ from the shapes in 5.2 | Settled on paper: engine 3.12 carries every shape here and runs all `Mod`, `special` and weather rules (its 3.16). Step 1 still starts by reading the built `types.ts`; section 4.15 covers any leftover difference. |
| The engine sums several `cash` ops instead of cashing one | Settled: engine 4.9 cashes one mark per target per action. One test here pins it. |
| Art ids do not match what the art kits draw | The builder writes `docs/requests/rpg-content--art-ids.md` from `collectArtRefs(core, [fixture])` as soon as step 1 is done, and `art.test.ts` loads `ART_IDS` and `WORLD_ART_IDS` through a test-only glob when those kits exist (the test is conditional on the folder being present, and a second test fails if the folder is present but the check did not run). |
| Service worker does not cache lazy chunks, so solo offline play breaks | Verify after a build by loading once, going offline and reloading; if it fails, file `docs/requests/rpg-content--sw-chunks.md` for the shell owner. |
| A cross-folder glob resolves nothing in the test environment | The loader takes the glob map as an injectable default argument, so tests pass a stub and production passes the real one. |
| The baseline policy is too clever or too dim, making bands meaningless | `curveGate`'s "mark rules matter by at least half a round on average" assertion pins its skill level; the worst-pair column shows when one Calling is carrying the number. |
| Tone lint false positives slow pack writers down | Whole-word matching, a per-kit allow file with reasons, and `review` severity for the judgement calls. |
| Thirty-two Loose Ends with unique rule cards is a lot of writing | Higher tiers add one rule to the tier below; `explainOrder` generates a default card line, so a hand-written card is an improvement, not a requirement. |

**v1** (must ship): everything in sections 3, 4 and 5; all counts in checklist item 2; the fixture chapter;
the full test suite including the three gates; `cast.md`, `AUTHORING.md` and `README.md`. If time runs short,
cut in this order and say so in the README: Reruns and Tin Things tiers 3 and 4, the 20 item bases with
`minIlvl` above 13, tier 3 Knacks, the second Path skill of each Path. Nothing chapters 0 to 3 need is on that
list.

**Later**

- Base skills 9 to 12 per Calling (unlocks at 13, 15, 17, 19) and full four-skill Paths with capstones at 30.
- Six more Storied recipes (chapters 4 to 9) and about 30 more item bases with higher `minIlvl`.
- Fish for the pot, with `rpg-galley`: materials `fish-small`, `fish-flat`, `fish-large` (`rpg-fishing` 11.4, row 3). Cooking recipes
  themselves live in `rpg-galley`, not here.
- A core pool of evergreen Kettle prompts for Tending and Far Lines; Far Lines condition definitions.
- An Echo column in `balanceGate` asserting that a fight with Fray on one end runs about one round longer than
  a coordinated one.
- Knack re-picks after the level cap, which will give `offerKnacks` a `taken` argument.
- Per-mark passive effects, if playtests show marks need more than cash-ins and Knots to feel distinct.
- A preloader that warms the next chapter's art along with its data.

### Art ids (what each reference has to look like)

| Field | Id | Kit |
|---|---|---|
| `ItemBaseDef.art` | `gear-<shape>-<tint>`, a shape of the same slot | `rpg-art` 6.4 |
| `SkillDef.icon`, status and buff `icon` | `sk-<glyph>` or `sk-<glyph>-<calling>` | `rpg-art` 6.5 |
| `MaterialDef.icon` | `mat-<material id>`; only the four materials are drawn in v1, the rest show the tied sack, so do not list them as missing | `rpg-art` 6.6 |
| `LooseEndDef.art`, `SnarlDef.art`, `SnarlDef.center` | `le-<family>[-<variant>]`, `snarl-…`, `center-…` | `rpg-art-world` 4.11 |
| `NpcDef.art` | `npc-<id>` or `folk-<species>-<1..4>` | `rpg-art-world` 4.11 |

### Changes

Made after this file was first readable. Ids, names and skill numbers are untouched.

1. `baselinePlans` rules 3 and 6; `balanceGate` without a settled ceiling and round cap, two rounds of slack for Snarls, seeds in
   multiples of 21; default bands (knotty 80 to 100 in 5 to 8, Snarl 65 to 100); `curveGate` compares means.
2. `fx` builders take `to`; new builders `redirect`, `decoy`, `delay`, `rally`, `weather`, `when`; `cleanse` takes five tags.
3. New core data: 6 stations, 13 buffs, 7 ingredients, 5 supplies, codex lines, errand and Odd Job table weights. New export
   `behaviorRules`. Odd Job goal `fish`; pair jobs need `n` from each partner.
4. `ChapterPackInput` takes `twins`, `conditions`, `pulls`, `tending`, `traders`, `caches`, `pickLists`, `lessons`; `expeditions` is a
   list of plans; pack extras are allowed keys; scene rules speak of sections.
5. `offerKnacks` ignores argument order. `{a}` / `{b}` follow `campaign.seats`. `{hero}` and `{star}` are allowed where 4.11 says.
6. `tw-bell-clapper` works once per untangling, as the engine counts it.
7. `validateAll` takes `plannedArtIds`; those never fail a pack.
8. `CONTENT_V` 2: Odd Job goal `cook` and two jobs that wait for chapter 3, when the Galley is open. A chapter may name
   `unsaid: { later }` and `finale: { latePaw }`; both are checked as scenes.
