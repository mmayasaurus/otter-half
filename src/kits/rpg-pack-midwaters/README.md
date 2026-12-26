# rpg-pack-midwaters

Chapters 4 to 6 of the Adventure, as data: **A Place for Everything** (Ledger Shoals), **Lukewarm** (Emberglass Springs) and
**Going in Circles** (The Becalm). Spec: `docs/specs/rpg/rpg-pack-midwaters.md`.

The kit ships no screens, stores nothing and syncs nothing. The features that play it (`rpg-battle`, `rpg-story`,
`rpg-campfire`, `rpg-quests`, `rpg-expedition`) prove those paths. For writing and reviewing there is a reading bench, below.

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

## Reading bench

`/src/kits/rpg-pack-midwaters/dev/demo.html?ch=ch4|ch5|ch6&view=scene|cast|gear&scene=<id>&theme=light|dark`

It plays any scene with every branch, and shows the cast, the foes with their rule cards, and the gear. The flags a scene sets are
shared by both phones (collection `rpg-pack-midwaters.bench`), so a pair errand and a remembered choice can be tried for real. It
is not the story screen: a check asks you for the result, a pull and a pick are one line of text, and there are no seals and no Fray.
`node scripts/play.mjs rpg-pack-midwaters` drives it on two phones, at 360 and 430 px, in both themes.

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
- Do offer the two scenes of a pair errand to both partners. The step is `{ k: 'both', act: <scene id> }`. Whoever comes second is
  led to the half that is left, by the flags `see-also`, `half-recipe` and `half-story` (1 or 2, set by the option). Freeze the
  flags when the page is opened, not when the errand is taken.
- Don't quote the special rules in `SnarlDef.twist` to players. The engine ignores the field in v1.
- Don't add an id without the lock, and never take one out: mark the definition `deprecated: true`.

## Changing content

```bash
./node_modules/.bin/vitest run src/kits/rpg-pack-midwaters                       # rules, invariants, short gates
RPG_LOCK_WRITE=1 ./node_modules/.bin/vitest run src/kits/rpg-pack-midwaters/content.test.ts -t lock   # new ids
node scripts/play.mjs rpg-pack-midwaters                                         # the bench on two phones, and its screenshots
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
| `ch4-enc-u1` | Wind-Up Worry x2, Odd Sock | Loose Leaf for one Worry, weight 2.6 | safety |
| `ch4-enc-u3` | Alarm Cluck, Wind-Up Worry x2 | Overthinker, Alarm Cluck, weight 2.2 | safety |
| `ch4-enc-u6` | Odd Sock, Lone Mitten, Loose Leaf, Kink | Hearsay for the last two, weight 2.6 | median 6 rounds, band 3 to 5; safety |
| `ch4-enc-u7` | Overthinker, Wind-Up Worry, Alarm Cluck | Loose Leaf for Alarm Cluck | safety |
| `ch4-enc-k3` | Umbrella in June, Overthinker | Plot Twist for Overthinker | median 4, band 5 to 8 |
| `ch5-enc-u3` | Snooze, Wind-Up Worry, Alarm Cluck | Odd Sock for Alarm Cluck, weight 2.6 | safety |
| `ch5-enc-u7` | Not Now, Wind-Up Worry, Alarm Cluck | Half-Truth for Wind-Up Worry, weight 2.8 | safety |
| `ch5-enc-u8` | Old Score, Hearsay, Half-Truth | Tall Tale for Old Score | median 7 |
| `ch5-enc-k3` | Grudge, Lukewarm Front, Snooze | no Snooze, weight 3.5 | median 8 with a tail past the band |
| `ch6-enc-u3` | Later, Wind-Up Worry, Broken Record | Encore for Broken Record, weight 3.0 | safety, once copied hits count |
| `ch6-enc-u6` | Encore, Broken Record x2, Small Talk | one Broken Record, weight 2.2 | a pair with only the basic move could never settle it |
| `ch6-enc-u7` | Not Now, Alarm Cluck, Encore | Small Talk for Encore, weight 2.8 | median 6; safety |
| `ch6-enc-k2` | Comfort Zone, Same Old | Encore for Same Old, weight 3.5 | median 9 |
| Red Tape | Pull Tight at 2 Focus, Tie in a Loop at 1 | Tie in a Loop at 2 Focus, Pull Tight once half undone | the first rule never came up |
| Old Score | Latch On, Squeeze, Fuss | no Fuss | it never came up |
| Small Talk | Whisper at 1 Focus | at 2 | at 1 it whispered every round and never repeated anything |
| Comfort Zone | Latch On, Squeeze, Curl Up, Fuss | Curl Up first, no Fuss | the last two never came up |
| The Misfile, See Also | at 1 Focus | at 2 | Fuss never came up in the first two phases |
| The Misfile | tangle 100, See Also 75, Refile 180 | 80, 50, 160 | with only the tangle lowered, nine of the 21 Calling pairs lost most trial fights with Fray in seat `b`, four of them every one |
| The Cold Shoulder | tangle 100 | 70 | ran past 12 rounds |
| The Rut | tangle 80 | 70 | ran past 12 rounds |

"Safety" is the rule of spec 4.4: if every foe lands its strongest move in one round, that takes at most 60 percent of a hero's
Poise. A fuse going off counts as a move. All medians were measured again after the changes, with the long gates.

Every ordinary untangling can be settled with the basic move alone. Two knotty ones, `ch6-enc-k1` and `ch6-enc-k3`, mostly cannot:
their foes halve whatever is repeated. That is what they are for, and mixed play settles both.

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

- Three flags are not in the list of spec 5.2: `see-also`, `half-recipe` and `half-story`, one for each pair errand. Without them
  the second Tender could pick the half that was already done. Two phones that are both offline can still pick the same half.
- A mixed check costs something that lasts in six scenes: a `short-…` flag, which Barnaby or a later scene picks up.

**Words**

- US spelling throughout, as the shared word list asks.
- Thrift is "head of the Pickings", because "boss" is on the banned list.
- Copy runs to about 7,000 to 7,900 words a chapter; the spec guessed 5,000 to 6,000.
- Logbook pages have at most four sentences, except `ch4-hh-3`, which is the spec's own sample.
- "A line for each hero" (spec 2.2) is read as: in a scene of eight beats or more both heroes speak, or are named as doing
  something, on every path. The two halves of a pair errand are for one reader and are exempt.

**Tests**

- The safety test counts each foe's strongest hit, not what a move does later through a status. A copied hit counts too:
  "Repeat It Wrong" as 60 percent of the hero's own hardest equipped skill without bonuses, "Same Again" as the foe's hardest other move and a fifth more.
- The Fray gates also require that no Calling pair falls under 40 percent on the long run. The spec asks only for the total.
