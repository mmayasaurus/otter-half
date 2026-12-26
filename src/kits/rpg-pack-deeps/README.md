# rpg-pack-deeps: The Deeps, chapters 7 to 9

Pure data: Winterline, Belowdecks and The First Mooring, the finale, and everything that opens after it (visits, Far Lines
conditions, Storied recipes). No logic, no React, no storage; `dev/` holds a reading bench for writers. Features never import this kit: `rpg-content`'s registry finds
it by its folder name and loads all three chapters as one lazy chunk (about 63 KB gzipped; each chapter is under 26).

## Public API

```ts
import type { ChapterPack } from '@/kits/rpg-engine';
declare const packs: ChapterPack[];   // [ch7, ch8, ch9], in index order
export default packs;                 // the only runtime export of index.ts
```

For tests only, `@/kits/rpg-pack-deeps/testing`:

```ts
interface ScenarioStart { step: 'a' | 'b' | 'c' | 'd' | 'e' | 'f'; chapterId: 'ch7' | 'ch8' | 'ch9'; expedition: number; row: number;
  kind: NodeKind; defId: Id; level: number; flags: Partial<Record<'ch7' | 'ch8' | 'ch9', Record<string, number>>>; does: string; sees: string }
const DEEPS_SCENARIO: readonly ScenarioStart[];   // where to put a campaign for each step of the two-phone scenario
```

Read the content through `rpg-content`:

```tsx
import { useContent } from '@/kits/rpg-content';

const { index, status } = useContent(['ch9']);
if (status === 'ready' && index) {
  index.scene('ch9-tieup');               // SceneDef
  index.pull('ch9-first-knot');           // PullDef: no Snarl holds it, so look it up by id
  index.lootTable('ch9-loot-far-foul');   // LootTableDef
}
```

In a test, or anywhere without React:

```ts
import { loadCore } from '@/kits/rpg-content';
import { buildIndex } from '@/kits/rpg-engine';
import packs from '@/kits/rpg-pack-deeps';   // tests only

const index = buildIndex(await loadCore(), packs);          // all three
const alone = buildIndex(await loadCore(), [packs[2]!]);    // or any one
```

## Reading bench

`/src/kits/rpg-pack-deeps/dev/demo.html?ch=ch7|ch8|ch9&view=scene|cast|gear&scene=<id>&theme=light|dark&apart=1`, on the dev server. It reads any scene
as it is written, shares its flags between two phones, and `apart` pretends that the partner is not in the app. No dice, seals or Fray.

## What is in it

| | Ch. 7 Lanterns | Ch. 8 Lost and Found | Ch. 9 The Long Hold |
|---|---|---|---|
| Region, levels | `winterline`, 18 to 20 | `belowdecks`, 20 to 22 | `the-first-mooring`, 22 to 24 |
| Expeditions | 4 | 4 | 2 (the second is short, and every row is pinned) |
| Fixed scenes / pool scenes | 6 / 10 | 6 / 11 | 7 / 5 |
| Errand scenes / visits | 2 / 3 | 2 / 4 | 1 / 3 |
| Loose Ends / moves | 8 / 7 | 8 / 10 | none, core only |
| Untanglings / knotty / Snarl | 12 / 4 / The Long Quiet | 12 / 4 / The Unsaid | 5 / 1 / none |
| Quests, odd jobs, timed errands | 3, 6, 2 | 3, 6, 2 | 1, 3, 0 |
| Kettle prompts (Sparks, Embers, Deep Coals) | 5, 5, 2 | 5, 5, 2 | 3, 4, 1 |
| Items | 5 and a Twin pair | 4, a Twin pair, 6 found things | 2 and 4 Storied |

## Ids that features look up

`ids.ts` has these as `DEEPS`; a test checks that every one resolves.

| For | Ids |
|---|---|
| Snarls and their pulls | `ch7-long-quiet` with `ch7-across-the-crack`; `ch8-unsaid` with `ch8-paper-boat`; `ch9-first-knot` stands alone |
| Finale | `ch9-tieup`, then `chapter.festivalSceneId` = `ch9-epilogue` (toast and star) |
| The unsaid pages | the `unsaid` beat is in `ch8-tieup` and again in `ch8-tend-two-pages` |
| "Add your paw", for a partner who was away | `ch9-tieup` |
| Visits (Tending) | `ch7-tend-*` (3), `ch8-tend-*` (4), `ch9-tend-*` (3): the `tending` list and `chapter.tendingIds` |
| Twins, one half to each hero, in a `give` beat of `ch7-tieup` and `ch8-tieup`. **Grant none when the Snarl settles**, or a pair gets two | `ch7-twin-knobs`, `ch8-twin-labels` |
| Found things | `ch8-loot-found`, already the `lootTableId` of `ch8-enc-name-tags` |
| Storied recipes, two-key, after `sys-tied-ch9` | `ch9-rc-lantern`, `ch9-rc-gansey`, `ch9-rc-compass`, `ch9-rc-strand` |
| Fair conditions | `ch9-far-following-wind`, `-clear-night`, `-slack-tide`, `-high-spirits`, `-warm-current`, `-kelp-bloom` |
| Foul conditions | `ch9-far-head-wind`, `-steady-drizzle`, `-hard-frost`, `-heavy-weather`, `-spring-tide`, `-cross-swell` |
| Far Line loot, one roll on top of the ordinary loot | `ch9-loot-far-fair` or `ch9-loot-far-foul`; at the end `ch9-loot-far-finale-fair` or `-foul` |
| Fixed line ids | `chN-p1` to `-p3`, `-stagger`, `-settled` (7 and 8); `ch7-lane-north`, `-open`, `-south`; `ch8-found-two` |

A Far Line draws one fair and one foul condition. Which is which is derived, and all conditions with `kind: 'far-line'` come from here:

```ts
const isFoul = (c: ConditionDef) => !!c.weather || (c.foePct?.tangle ?? 0) > 0 || (c.foePct?.power ?? 0) > 0;
const far = index.all('condition').filter((c) => c.kind === 'far-line');
// pass the two ids in PartySnapshot.buffs of every untangling on that line
```

## Flags

Local to each chapter. A test keeps this table and the content the same. `sys-*` flags belong to `rpg-save` and `rpg-story`.

| Flag | Values | Written in | Read in |
|---|---|---|---|
| `ch7:side` | 1 north first, 2 south first | `ch7-settle` | `ch7-turn`, `ch7-s-roll-call`, two errands |
| `ch7:asked-sorrel` | 1 | `ch7-s-perfect-hitch` | `ch7-tieup`, `ch9-tieup` |
| `ch7:count` | 1 | `ch7-s-roll-call` | `ch7-plan`, `ch7-tend-roll-call` |
| `ch7:favor-oil` | 1 | `ch7-s-oil`, mixed | opens `ch7-q-stranger` |
| `ch7:stranger` | 1 half done, 2 both | `ch7-q-stranger` | itself, `ch7-tend-lantern` |
| `ch7:way` | 1 two big lanterns, 2 many small ones | `ch7-plan` | `ch7-tieup`, `ch7-tend-lantern` |
| `ch8:form` | 1 filled in, 2 walked past | `ch8-settle` | `ch8-s-forms`, `ch8-tieup`, two errands |
| `ch8:spoon`, `ladder`, `boot` | 1 | `ch8-s-pigeonholes` | `ch8-tend-shelves`, `ch8-tieup` |
| `ch8:dill` | 1 | `ch8-s-small-lamp` | `ch8-plan`, `ch8-tend-shelves` |
| `ch8:favor-label` | 1 | `ch8-s-labels`, mixed | opens `ch8-q-unclaimed` |
| `ch8:unclaimed` | 1 half done, 2 both | `ch8-q-unclaimed` | itself, `ch8-tend-desk` |
| `ch8:way` | 1 read aloud, 2 waited | `ch8-plan` | `ch8-tieup` |
| `ch9:hale-word` | 1 hums, 2 mug, 3 goose | `ch9-hale` | `ch9-far-light`, `ch9-word-back`, `ch9-tieup`, opens `ch9-q-spare-chair` |
| `ch9:hartley-word` | 1 heard, 2 coming, 3 shortly | `ch9-far-light` | `ch9-word-back`, `ch9-tieup` |
| `ch9:chair` | 1 half done, 2 both | `ch9-q-spare-chair` | itself, `ch9-tend-porch` |
| `ch9:way` | 1 heroes first, 2 the old pair first | `ch9-word-back` | `ch9-tieup`, `ch9-tend-porch` |

`ch8-s-pigeonholes` also reads `ch0:way`, `ch4:spoon`, `ch5:heard-sorrel` and `ch6:stayed`. Each label has a plain version for a campaign without them.

An errand that both partners do (`ch7-q-stranger`, `ch8-q-unclaimed`, `ch9-q-spare-chair`) is one scene in two halves, and its flag counts them.

| When the scene opens | It plays | It leaves |
|---|---|---|
| flag 0, partner not in the Adventure | the first half | 1 |
| flag 0, `sys-both-here` | both halves in one sitting, because a joint run completes the step for both | 2 |
| flag 1 | the second half | 2 |
| flag 2 (you were about, but did not join in) | the second half, with an opening line of its own | 2 |

The visits (`ch7-tend-lantern`, `ch8-tend-desk`, `ch9-tend-porch`) remember it at 2 only. `halfway()` in `_kit.ts` is the join.

## Content notes

This pack includes loneliness, ageing and a long separation, all gently resolved. It has no illness, no loss of life and no peril. Nothing in it can be
lost or run out, and no line mentions how long a partner has been away or that a page was left blank.

## Do and do not

- Do build everything through `_kit.ts`. A field that is renamed upstream is then fixed in one file.
- Do run `RPG_LOCK_WRITE=1 ./node_modules/.bin/vitest run src/kits/rpg-pack-deeps/content.test.ts -t "keeps every id"` after adding an id.
- Do run `RPG_GATE_FULL=1 ./node_modules/.bin/vitest run src/kits/rpg-pack-deeps/gates.test.ts` after touching a battle, or after `rpg-engine` or
  `rpg-content` changes a number. The normal run uses fewer seeds. `PACK_REPORT=1` with `--disable-console-intercept` prints the figures.
- Do leave a chapter out of the array in `index.ts` if it does not pass; the hub then shows it as not charted yet.
- Do not remark, on any screen, on a page that was left blank. Gate at most one line a scene on `sys-unsaid`, and never on it being unset.
- Do not change the rhythm of the lanterns (rounds 2, 5, 8, 11). It is what lets two people who play apart keep it.
- Do not give Hale, Hartley or a hero a pronoun, say what the story means, or say what kind of pair anyone is. Sorrel is "they".
- Do not rename or reuse an id, and do not put Shells or Pearls in a table, quest or recipe.

## Final encounters

Weight is plain 1, bruiser 1.6, slippery 0.6, knotty 2.5. A test keeps levels and weights to this table. Changed from the spec: marked *.

| Chapter 7 (`ch7-enc-`) | Level | Foes | Weight |
|---|---|---|---|
| `thin-ice` | 18 | Stray Thread x2, The Other Boot | 2.6 |
| `drafty` | 18 | Sulk, Hearsay, So I Heard | 2.6 |
| `one-boot` | 18 | The Other Boot x2, Limpet | 2.2 |
| `cold-tea` | 18 | Cold Comfort, Encore | 2.6 |
| `bell-buoy` | 19 | Cracked Bell, Odd Sock | 2.6 |
| `frozen-stiff` | 19 | Frozen Knot, Later | 2.6 |
| `who-said` | 19 | Tall Tale, So I Heard, The Other Boot | 2.8 |
| `tomorrow` | 19 | Not Now, Same Time Tomorrow x2 | 2.8 |
| `snowed-in` * | 19 | Cold Snap, Limpet | 2.6 |
| `slow-thaw` | 20 | Frozen Knot, Snooze, So I Heard | 2.8 |
| `bells-at-noon` | 20 | Cracked Bell, Same Time Tomorrow, Sulk | 3.2 |
| `drift-line` | 20 | Frozen Knot, Cold Snap | 3.2 |
| `frosty-reception` * | 18 | Frosty Reception, Hearsay, So I Heard | 4.1 |
| `any-day-now` | 19 | Any Day Now, Encore, Same Time Tomorrow | 4.1 |
| `told-you-so` | 19 | Told You So, Cold Comfort | 4.1 |
| `old-grudge` | 20 | Grudge, So I Heard, Cracked Bell | 4.7 |
| `long-quiet` | 20 | The Long Quiet, Sulk | Snarl + 1 |

| Chapter 8 (`ch8-enc-`) | Level | Foes | Weight |
|---|---|---|---|
| `returns-desk` | 20 | Odd Sock x2, Sweet Nothing | 2.6 |
| `small-hours` | 20 | Later, Hearsay, Old Chestnut | 2.6 |
| `fire-drill` | 20 | False Alarm, Limpet, Kink | 2.2 |
| `teacup` | 20 | Storm in a Teacup, Encore | 2.6 |
| `tag-and-key` | 21 | Key to Nothing x2, Old Habit | 2.8 |
| `eleventh-hour` * | 21 | Eleventh Hour, Sweet Nothing x2 | 2.8 |
| `the-hum` * | 21 | Same Old, Old Chestnut, Kink | 2.8 |
| `loose-cargo` | 21 | Overthinker, Lone Mitten, Key to Nothing | 2.8 |
| `deep-breath` * | 21 | Storm in a Teacup, Limpet | 2.6 |
| `sweet-nothings` | 22 | Sweet Nothing x2, Plot Twist | 2.8 |
| `closing-time` * | 22 | Eleventh Hour, False Alarm | 2.2 |
| `all-at-once` | 22 | Storm in a Teacup, Tall Tale | 3.2 |
| `long-story` | 20 | Long Story, Old Chestnut, False Alarm | 3.7 |
| `sunk-cost` * | 21 | Sunk Cost, Sweet Nothing, Kink | 3.7 |
| `name-tags` * | 21 | Unclaimed Trunk, Odd Sock, Key to Nothing | 4.1 |
| `fish-story` | 22 | Fish Story, Storm in a Teacup | 4.1 |
| `unsaid` | 22 | The Unsaid, Hearsay | Snarl + 1 |

Chapter 9 is as the spec has it: `root-threads`, `old-habits`, `slack-water` (22), `long-watch` (23), `last-errand` (24), and the knotty `the-slack` (23).

## Deviations from the spec

**Numbers the gates changed**

- The eight foe lists marked above. As written, they ran a round or two outside their band, at the authored level or at one level either side.
- Both Snarls hit harder than the starting values: The Long Quiet has `{ tanglePct: 75, hitPct: 120 }`, The Unsaid `{ tanglePct: 70, hitPct: 140 }`.
  The Long Quiet asks for both lanterns in the same round, so it forgives less: a gate lets each hero do something random in 15 and 30
  percent of turns, and wants 85 and 65 percent settled from both Snarls.
- Bands say 65 to 100 percent for a Snarl and 80 to 100 for a knotty untangling, where spec 4.3 has 92 and 98 at the top. The practice policy
  settles 99 to 100 percent of everything, and `rpg-content/AUTHORING.md` advises these bands for that reason. Floors and rounds are the spec's.
- Dig In Further covers 40 (90 in the spec).
- So I Heard, Same Time Tomorrow, Old Chestnut and Sweet Nothing wait for 2 Focus. Loose Ends gain 1 a round, so with 1 they would only
  ever use that one move.
- "Second Path skill" is a printed report, as the spec asks, and most Callings are under the 25 percent it warns about: the suggested loadout
  leaves the level 20 skill out, and the practice policy seldom saves 3 Focus for it even when the test equips it.

**Data**

- `ch8-enc-name-tags` is not in Belowdecks' Far Line pool, because its loot is the found things, which are meant to come once with the story.
- `ch8:unclaimed` and `ch9:chair` are two extra flags, and `ch7:stranger` also takes the value 2, so that a two-part errand knows which half to
  play and a later visit can remember it.
- The Twins come in the tie-ups, as in the Shallows, because no feature spec takes the job of granting them
  (`docs/requests/rpg-pack-deeps--spec-corrections.md`). Somebody who plays with Fray gets both halves.
- The three chapters travel as one lazy chunk; the spec wants one each. That needs a change in the registry of `rpg-content`
  (`docs/requests/rpg-pack-deeps--chapter-chunks.md`).
- `ch7:side`, `ch7:count`, `ch8:form` and `ch9:hale-word` are read in a few more places than spec 5.2 lists.
- `chapter.unsaid.later` and `finale.latePaw`, which the `rpg-quests` spec reads for its "Always open" row, are not fields of the published types,
  so that row has no data yet (`docs/requests/rpg-pack-deeps--unsaid-later-and-late-paw.md`). The ids are in the table above.
- Some things are drawn as something else until the art exists: mitts as a scarf, doorknobs as bells, a trunk as a sock, and Hale and Hartley as two
  hooded islanders that other chapters use too (`docs/requests/rpg-pack-deeps--drawings.md`).
- `gansey`, `compass` and the other items use the art kit's `gear-<shape>-<tint>` ids. 42 of the art ids used here are planned and draw a stand-in for now.
- The epilogue counts as a fixed scene, so chapter 9 has 7 fixed scenes and 1 errand scene where spec 6.1 says 6 and 2.

**Words**

- Aster's line in `ch7-settle` has no asterisks round "for", because lines are plain text.
- Word-out labels are shorter than the full sentences of spec 6.4 (a button holds 18 characters). The old Tender says the sentence once it is picked.
- `ch7-s-perfect-hitch` says that Sorrel had a teacher; `ch9-tieup` lets a pair who asked find out who.

**Tests**

- The safety test counts every foe's strongest roll on each hero in play, not on a hero who never guards; it also plays a second run of each Snarl
  with two heroes who only guard, so that the wind-up lands.
- The normal run uses fewer seeds than spec 4.8 and 10 ask for. All the full numbers were run once (`RPG_GATE_FULL=1`, about half an hour on a busy
  machine) and passed: 504 seeds an untangling, 100 seeds for each of the 36 pairs of Far Line conditions (100 percent settled in every pair), 105
  for "never more than two rounds". Slips with 420 seeds: The Long Quiet 93.8 and 78.6 percent, The Unsaid 99.3 and 96.0.
- `testing.ts` is the seed data for the two-phone scenario of spec 10.15. The scenario itself needs `rpg-battle` and `rpg-story`, which are
  still being built. Until then `node scripts/play.mjs rpg-pack-deeps` plays the reading bench: an errand in two halves on two days and in one sitting,
  what a visit remembers, and every chapter's Crossroads, cast, Snarl and gear at 360 and 430 px in both themes.
