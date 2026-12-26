# rpg-pack-midwaters

Chapters 4 to 6 of the Adventure, as data: **A Place for Everything** (Ledger Shoals), **Lukewarm** (Emberglass Springs) and
**Going in Circles** (The Becalm). Spec: `docs/specs/rpg/rpg-pack-midwaters.md`.

The kit has no screens, stores nothing and syncs nothing, so it has no demo page and no two-phone scenario of its own. The
features that play it (`rpg-battle`, `rpg-story`, `rpg-campfire`, `rpg-quests`, `rpg-expedition`) prove those paths.

## Public API

```ts
import type { ChapterPack } from '@/kits/rpg-engine';
declare const packs: ChapterPack[];     // [ch4, ch5, ch6]
export default packs;                   // the only runtime export
```

Features never import this kit. `rpg-content` finds it by folder name and loads it on demand:

```tsx
import { useContent } from '@/kits/rpg-content';
import { startBattle } from '@/kits/rpg-engine';

const { index, status } = useContent(['ch4']);
if (status === 'ready' && index) {
  const state = startBattle(index.encounter('ch4-enc-snarl'), party, index, run.seedKey);
}
```

Outside React it is `const index = await loadIndex(['ch4'])`; `content.test.ts` runs exactly that. Any one chapter loads alone: it
refers only to the core and to itself.

## What is inside

| | ch4 | ch5 | ch6 |
|---|---|---|---|
| Region, condition | `ledger-shoals`, `ch4-unbound` | `emberglass-springs`, `ch5-lukewarm` | `the-becalm`, `ch6-no-wind` |
| Levels | 14, 15 | 15 to 17 | 17, 18 |
| Snarl | `ch4-misfile` | `ch5-cold-shoulder` | `ch6-rut` |
| Encounters | `ch4-enc-u1` to `-u8`, `-k1` to `-k3`, `-snarl` | the same | the same |
| Story scenes | `ch4-b1` to `-b4`, `ch4-v3`, `ch4-fest` | the same | the same |
| Two Crossroads, their flags | `trust`, `logbook` | `heard-sorrel`, `told` | `stayed`, `pace` |

Each chapter also has 8 node scenes (`chN-n-…`), 5 errands with 6 scenes (`chN-q-…`), 3 Tending scenes (`chN-tend-1` to `-3`), a
camp, 8 banter exchanges, 8 item bases with a Twin pair, 3 loot tables, a trader, a pull, a lodger pick list (`chN-bunk`) and 3
Kettle prompts. Quantities are the full v1 of spec 6.1; the lean cut was not used.

Shapes are `rpg-engine`'s; there are no local copies. Things the engine has no field for sit in `pack.extras`: rule `cards`,
`looks`, `settleLines` and `codexLines`, each keyed by Loose End id (`looks` has the Snarl too). The logbook is the seven `legend`
codex pages the scenes give.

## Do and don't

- Do read content through the index, by id. Ids and flags never change once shipped.
- Do key marks and seals by the `id` on every `choice`, `crossroads`, `check`, `pull`, `toast`, `name` and `pick` beat.
- Do show `KnotSlot.pile` (`keep`, `use`, `misc`, `east`, `west`) as a word and a glyph. It is a label and changes no rule.
- Do offer the two scenes of a pair errand to both partners. The step is `{ k: 'both', act: <scene id> }`.
- Don't quote the special rules in `SnarlDef.twist` to players. The engine ignores the field in v1.
- Don't add an id without the lock, and never take one out: mark the definition `deprecated: true`.

## Changing content

```bash
./node_modules/.bin/vitest run src/kits/rpg-pack-midwaters                       # rules, invariants, short gates
RPG_LOCK_WRITE=1 ./node_modules/.bin/vitest run src/kits/rpg-pack-midwaters/content.test.ts -t lock   # new ids
RPG_GATE_FULL=1 RPG_GATE_LOG=.tmp/rpg-pack-midwaters/gates.txt ./node_modules/.bin/vitest run src/kits/rpg-pack-midwaters/content.test.ts
```

Each chapter folder has the same nine files: `region` (map, condition, trader), `encounters`, `snarl` (with moves and pull),
`beats`, `nodes`, `life` (camp, errands, Tending), `gear`, `text` and `index`. Write through the constructors in `shared/build.ts`.
Name art through `art(want, fallback)`; it knows which ids the art kits list.

If a gate goes red after a core change: for a Snarl that runs long, lower `scale.tanglePct` by 10; for one that is too hard, lower
the wind-up by 20. Never widen a band and never change who owns a Knot.

## Where it differs from the spec

**Tuning, from the gates**

| Where | Spec | Here | Why |
|---|---|---|---|
| `ch4-enc-u6` | Odd Sock, Lone Mitten, Loose Leaf, Kink | Wind-Up Worry for Kink, weight 3.2 | median 6 rounds, band 3 to 5 |
| `ch4-enc-k3` | Umbrella in June, Overthinker | Plot Twist for Overthinker | median 4, band 5 to 8 |
| `ch5-enc-u8` | Old Score, Hearsay, Half-Truth | Tall Tale for Old Score | median 7 |
| `ch5-enc-k3` | Grudge, Lukewarm Front, Snooze | no Snooze, weight 3.5 | median 8 with a tail past the band |
| `ch6-enc-u7` | Not Now, Alarm Cluck, Encore | Broken Record for Encore, weight 2.8 | median 6 |
| `ch6-enc-k2` | Comfort Zone, Same Old | Encore for Same Old, weight 3.5 | median 9 |
| The Misfile | tangle 100, See Also 75, Refile 180 | 80, 50, 160 | with only the tangle lowered, nine of the 21 Calling pairs lost most trial fights with Fray in seat `b`, four of them every one |
| The Cold Shoulder | tangle 100 | 70 | ran past 12 rounds |
| The Rut | tangle 80 | 70 | ran past 12 rounds |

**Data**

- Bands are the ones `definePack` fills in: knotty 80 to 100 percent in 5 to 8 rounds, Snarls 65 to 100 percent.
- Target words. Spec 4.3 uses `mostTangled` for the least Poise left; the engine means the most. The builders name them `FRESHER`
  and `WEARIER`, and the rows keep what the spec intends.
- `chN/index.ts` exports plain input, and `index.ts` makes the one `definePack` call. The spread in spec 3.2 is not needed any more,
  because `ChapterPackInput` now has all six lists.
- Items use the art kit's `gear-<shape>-<tint>` ids, which exist, and not the item's own name.
- Pair errands take two scenes, so there are 6 errand scenes a chapter. An errand's `requires` is `arrived` for the first three and
  the chapter's first Crossroads flag for the last two.
- The 3 KB limit on a scene is measured without the Barnaby inserts, which repeat the same few beats in several scenes.

**Words**

- US spelling throughout, as the shared word list asks.
- Thrift is "head of the Pickings", because "boss" is on the banned list.
- Copy runs to about 6,500 to 7,300 words a chapter; the spec guessed 5,000 to 6,000.

**Tests**

- The safety test counts each foe's strongest hit, not what a move does later through a status.
- The Fray gates also require that no Calling pair falls under 40 percent on the long run. The spec asks only for the total.
