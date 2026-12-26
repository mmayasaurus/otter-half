# rpg-content: the Content Core

Everything the Adventure's rules run on, as data: Callings, skills, Loose Ends, items, words. Plus the loader that chapter packs come through,
and the checks they have to pass. No screens, no stored documents, no notifications. The rules themselves are `rpg-engine`'s.

- Writing a chapter: [AUTHORING.md](AUTHORING.md)
- How everybody talks: [cast.md](cast.md)

Two entries, nothing else may be imported from outside:

| Entry | For | Notes |
|---|---|---|
| `@/kits/rpg-content` | the app and packs | about 4 KB gzipped, eager, or 7 for a build that uses `CORE_IDS`; the core is a separate lazy chunk of about 35 KB |
| `@/kits/rpg-content/testing` | `*.test.ts` files only | a test here fails if anything else in `src/` imports it |

## In a screen

```tsx
import { useContent } from '@/kits/rpg-content';

const { index, status, reason, missing, retry } = useContent(campaign ? [campaign.chapterId] : undefined);
if (status === 'loading') return <Skeleton />;
if (status === 'missing') return <OfflineOrMissing reason={reason} onRetry={retry} />;
const encounter = index!.encounter(run.defId);
```

`undefined` or `[]` loads the core alone. An equal list in a new array does not load again. `reason` is `'not-built'` (no such chapter in this
build), `'offline'` (the chunk did not arrive; `retry()` helps) or `'bad-pack'`. `missing` names the chapters, and is empty when the core itself failed.

## Runtime API

**Loading**

| | |
|---|---|
| `useContent(chapterIds?): ContentState` | `{ index, status, reason?, missing?, retry() }` |
| `loadCore(): Promise<CorePack>` | one shared promise; a failed one is not kept |
| `loadChapter(id): Promise<ChapterPack>` | rejects with `ContentError` (`reason`, `chapterId`) |
| `loadIndex(ids?): Promise<ContentIndex>` | core plus chapters; the three latest are kept |
| `hasChapter(id): boolean` | at once, never throws |
| `preloadChapter(id): void` | for later; failures are ignored |
| `manifest.chapters: ChapterEntry[]` | all ten: `id index title regionId packId levelBand available` |
| `CONTENT_V: number` | store it beside anything whose numbers must be replayed |

The practice chapter `fx0` loads in development and tests only, and is not in the manifest.

**Ids and constants.** `CORE_IDS` has every core id by kind, in order, without loading the core. Types: `ChapterId SkillId StatusId FamilyId LooseEndId
MoveId MaterialId LootTableId NpcId TemperamentId`. `SYSTEM_FLAG` matches flags only the app writes. `HERO_NAME_MAX` is 12.

**Helpers.** Pure and synchronous; the same arguments give the same answer on both phones. Those that take an index `c`, and `behaviorRules`, travel
in the core chunk. Whoever has an index has them. Called before any core has loaded, they throw an error that says so.

| | |
|---|---|
| `knownSkillsAt(c, calling, level, path?): SkillId[]` | everything learned by then |
| `defaultLoadout(c, calling, level, path?): SkillId[]` | the first four that matter |
| `defaultOrders(c, calling, level): StandingOrders` | for a hero nobody wrote orders for |
| `offerKnacks(c, a, b, tier, campaignSeed): [Id, Id, Id]` | three different ones; the order of `a` and `b` does not matter |
| `spliceName(c, opener, finisher): string` | `"Fairwind Tonic"` |
| `twinActive(c, baseIdsA, baseIdsB): Id[]` | Twins with one half on each hero |
| `behaviorRules(behavior): { rule, answer }` | what a Loose End does, and what helps |
| `pickBanter(c, setId, tempsA, tempsB, seed, key): { who, text }[]` | the best match for the two Temperament pairs |
| `battleLineIds(moment, temperaments): Id[]` | `moment` is `cash rally sit settled`; read with `index.line(id)` |
| `explainSkill(c, id)`, `explainEffects(c, effects): string[]` | rules text made from the effects, so it cannot be wrong |
| `explainOrder(c, order, 'hero' \| 'looseEnd'): string` | one rule as a sentence |
| `altText(c, kind, id): string` | for `looseEnd item mark npc material` |
| `loadingLine(seed): string` | one dry line while the core arrives |
| `fingerprint(pack, 'mechanics' \| 'all'): string` | eight hex characters |

```ts
const c = await loadIndex();
offerKnacks(c, 'whipcord', 'kelpwright', 1, 'seed');  // ['kn-1-quick-study', 'kn-1-packed-lunch', 'kn-1-early-ferry']
spliceName(c, 'weatherhand', 'kelpwright');           // 'Fairwind Tonic'
twinActive(c, ['it-needle'], ['it-thread']);          // ['tw-needle-thread']
defaultLoadout(c, 'rigger', 1);                       // ['rg-tripline', 'rg-spring-the-trap', 'rg-tin-lantern']
explainSkill(c, 'bw-slosh');
// ['Loosens one Loose End by 90 percent of a basic move.', 'Leaves it Soaked for 2 rounds.']
altText(c, 'looseEnd', 'le-stray-thread');            // 'A short squiggle of rope with two dot eyes.'
```

**For packs.** `definePack(input): ChapterPack`, `definePrompts(list)`, `move(id, name, speed, target, effects, card)` and the effect builders `fx`:
`hit steady cover mark cash status cleanse focus tether untie redirect decoy delay rally weather when`. They fill defaults and check nothing.
Types: `ChapterPackInput EncounterInput PromptInput PackExtras CoreExtras FullCorePack ActionText`.

```ts
definePack({ id: 'ch1', chapter, region,
  moves: [move('ch1-overshadow', 'Overshadow', 'slow', 'heroes', [fx.hit(140)], 'Grows over both of you.')],
  encounters: [{ id: 'ch1-first-fronds', level: 2, foes: ['le-limpet', 'le-stray-thread'] }],   // band: 90 to 100 percent, 3 to 5 rounds
  prompts: definePrompts([{ id: 'ch1-let-go', text: 'What is something you are glad you let go of?' }]),   // depth 'sparks', form 'open'
});
```

## Test API

`validateAll({ core, chapters, artIds?, plannedArtIds?, lock?, allow? }): Issue[]`, `lintText(text, kind?, allow?)`, `balanceGate({ index, seeds,
encounterIds? })`, `curveGate({ index, seeds, levels? })`, `mapGate({ index, seeds })`, `baselinePlans(state, c, seedKey)`, `gateParty(c, level, a, b)`,
`collectIds`, `collectArtRefs`, `mergeLocks`, `checkLock`, `loadEverything`; also `TEXT_LIMIT`, `textLength`, `PACK_EXTRAS`, `testingLeaks`. How to use them
is in AUTHORING.md.

## The data

`loadCore()` gives a `FullCorePack`: the engine's `CorePack` plus `actions` (the words for basic, Guard and Rally) and `extras`.

6 Callings, 72 skills, 12 Splice halves (36 names), 6 marks, 14 statuses, 4 weathers, 8 families, 32 Loose Ends, 19 moves, 8 keeps, 28 materials,
17 buffs, 6 stations, 60 items, 26 traits, 8 Twins, 30 Knacks, 6 Origins, 8 Temperaments, 6 errands, 40 Odd Jobs, 10 cast ids, 4 banter sets.
Nothing the spec lists for v1 was cut.

Words no engine type has room for are lines of the index as well, for core and packs alike:
`look-<id>` (alt text), `settle-<id>`, `codex-<id>`, `card-<id>-<rule index>`.

## Do and don't

- **Do** show `explainSkill`, never your own sentence about what a skill does.
- **Do** handle `missing`: a chapter may not be in this build, and a phone may be offline.
- **Do** use `defaultOrders` whenever a hero has none.
- **Don't** use `CORE_IDS` in shipped code when an index is at hand (`c.all('skill')`): one use puts 3 KB into the eager part.
- **Don't** import `core/…` or a pack directly. That pulls the whole lot into your chunk.
- **Don't** keep a name in a document. Keep the id and look the name up. Splice names in codex entries are the one exception.
- **Don't** delete or rename an id. Deprecate it (AUTHORING.md, "Lock and fingerprint").
- **Don't** compute a number from this data. Ask the engine.

## Where this differs from the spec

**Balance**
- **The six level-1 cash-in skills hit for 100, not 120.** The mark game has to be worth half a round. The spec's advice, more cash-in power, made it
  worth *less*: without marks those skills are still the strongest one-Focus hits, so power helps both sides of the comparison. At 140 marks were worth
  0 to 0.16 rounds, at 100 about 0.9.
- **Default orders are one set from level 1, not two.** Rally a partner who sat down, then cash either mark (`markedForMe`), then the steady stance. The spec's
  sets ended in an `always` rule, which wins every round, so the stance never came up: Fray settled as few as half of some Snarls (51 to 91 percent here). Rules that Guard
  or protect also cost a lot, because they run ahead of untying Knots. Now, over 126 battles each: 81 percent of the practice Snarl and 99 to 100 percent of
  the seven Snarls of chapters 0 to 6. This answers `docs/requests/rpg-engine--default-orders-shut-out-the-stance.md`.
- `orders.default` checks every level a set is in use, not just its first.
- The practice Snarl has `scale: { tanglePct: 85, hitPct: 135 }`. Somebody sits down in about 9 percent of its battles; the spec hopes for 20 to 70.
  Harder settings pushed the weakest pair far below the floor.
- `mv-curl-up` and `mv-scurry` cost 2 Focus. Granny Knot's rules are in another order and Limpet has two.
- Knacks: Broad Shoulders covers 90, The Whole Harbor 70; Following Wind and The Deep Cupboard last 3 turns.
- `pityRare` is 9, so the tenth is Rare. `loot-snarl` is three rolls over one list.

**Names.** The statuses `off-balance` and `sidestep` are called "On the Back Foot" and "Light on Their Feet". "Boots With Opinions" is a hat, and the Twin
gloves borrow the gansey picture, because there is no boot or glove shape (`docs/requests/rpg-content--art-ids.md`).

**Checks**
- `est` of a scene is in seconds and may be 600. A pull puzzle's answers may be 60 characters. `withGuest` is a bunk option or an NPC. All three answer
  `docs/requests/rpg-pack-shallows--content-shape-limits.md`.
- `ids.lock.json` leaves out the practice chapter, and `validateAll` applies this kit's own allow entries for `core.` paths by itself. Without both, the test
  the spec gives for packs would fail in every pack. Workarounds for this in a pack are harmless and can go.
- `lintText` takes a third argument, the placeholders to allow. `curveGate` takes `levels`; its rows also have `meanRounds` and `withoutMarks`.
- "The Mumbles" is a retired name; the word "mumbles" is fine.
- The gate's player stops chasing a wanderer once it is cornered.
- `banter.fallback` is a rule of ours: every banter set needs an exchange that suits anybody, or some pairs would sit in silence.
- `art.unused` also asks for `extras.looks` for every Loose End, every Snarl and any item whose shape has no words. NPCs are left out: `altText`
  already gives a name, a species and a role.
- `est` has a floor of 10 seconds, so a placeholder cannot ship.
- One lowercase word without spaces inside free JSON counts as an id and is not linted.

**Size.** The eager part keeps to the spec's 4 KB as long as nothing shipped uses `CORE_IDS`, and nothing does; with it, 7 KB. The spec counted the list
in. `bundle.test.ts` makes a production build of an entry that uses every export and holds 4 KB, 8 KB with the list, and 40 KB for the core chunk. It leaves out what
the app has anyway: the engine, React and Vite's preload helper (0.8 KB; with it a build of this kit alone is 4.8 KB).

**Files.** Temperaments live in `core/origins.ts`.

## Tests

`dev/demo.html` is a bench for looking at the words; `node scripts/play.mjs rpg-content` runs it on two phones, with a lost network.
`cards.test.ts` plays every Loose End alone and checks that a rhythm on its rule card is the engine's.

`node scripts/check.mjs rpg-content`. `RPG_GATE_FULL=1` runs the long gates (504 and 210 seeds, several minutes).
