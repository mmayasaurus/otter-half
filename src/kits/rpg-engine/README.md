# rpg-engine: the rules of the Adventure

Pure TypeScript. State and plans in, new state and an ordered list of events out. The kit draws nothing, stores nothing, reads no clock
and imports nothing outside this folder. Two phones that call it with the same input get the same output, so either may resolve.

Spec: `docs/specs/rpg/rpg-engine.md`. Import only from `@/kits/rpg-engine`.

## Quick start

`fixtures` is a small but complete set of content (`fx-*` ids), so a feature can be built before the real packs exist.

```ts
import { fixtures, startBattle, foeIntents, legalActions, previewAction, resolveRound, echoAction, stateHash } from '@/kits/rpg-engine';

const { index, party, seedKey } = fixtures;
let s = startBattle(index.encounter('fx-two-threads'), party, index, seedKey);

const telegraph = foeIntents(s, index, seedKey, 3);            // [this round (firm), likely next, likely after]
const mine = legalActions(s, 'a', index);                      // the tray, in order; `disabled` says why not
const peek = previewAction(s, 'a', { use: 'fx-douse', targets: ['f0'] }, index);

const a = { use: 'fx-douse', targets: ['f0'] };
const b = echoAction(s, 'b', fixtures.orders, index, seedKey, { partnerAction: a });   // Fray, for a partner who is away
const out = resolveRound(s, { a, b: b.action }, index, seedKey);
s = out.state;                                                 // store { state, events } with compare-and-set
stateHash(s);
```

`sources.test.ts` runs this example and the one for checks and XP in the spec's 3.13.

## The public API

**Randomness.** Every roll is `rollInt(seed, key, n)`: no state, any order.

- `hash32(s)`, `rollInt(seed, key, n)`, `rollKey(scope, id, round, actor, purpose, n?)`
- `stream(seed, name): () => number`, `streamInt(next, n)`, `shuffled(next, items)`, `pickWeighted(seed, key, entries)`

**Content.** `buildIndex(core, chapters): ContentIndex`. Lookups: `skill`, `status`, `item`, `looseEnd`, `encounter`, `calling`, `chapter`,
`region`, `spliceHalf`, `line`, and the general `get(kind, id)`, `has`, `all(kind)`. The named ones throw for an unknown id; `get` returns
`undefined`. Duplicate ids throw once, with the whole list.

**Heroes.**

- `levelFromXp(xp)`, `xpToNext(level)`, `xpFor(kind, o?)`, `unlocksBetween(from, to)`, `knownSkillSlots(level)`
- `deriveStats(build, level, gear, knacks, c, partnerGear?): HeroStats`, `perksToMods(perks)`, `validateBuild(build, level, c): string[]`

**Checks.** `rollCheck({ seed, key, trait, difficulty, pawLent, gritSpent, … })`, `checkOdds(modifier, pawLent)` in percent, `bandOf(total)`,
`checkBonus(stats, trait, pawLent?)`, `pawsFor(party)`.

**Untangling.**

| Function | For |
|---|---|
| `startBattle(encounter, party, c, seedKey, o?)` | the opening state; `o`: `level`, `conditionIds` |
| `foeIntents(s, c, seedKey, 1 \| 2 \| 3)` | what Loose Ends are about to do; row 0 is what will happen (see below for `amount`) |
| `legalActions(s, uid, c)`, `isLegal(s, uid, a, c)` | the tray; the last look before sealing |
| `previewAction(s, uid, a, c)` | range, marks, Tether, Focus and warnings of one action |
| `resolveRound(s, plans, c, seedKey)` | one round. Ending a finished fight again returns the same state and no events |
| `resolveVolley(s, plans, c, seedKey)` | up to three planned rounds; stops early at an outcome |
| `withdraw(s)`, `stateHash(s)`, `spliceOf(a, b, c)` | |
| `evalOrders`, `evalCond`, `stanceRules(stance)` | the one rule evaluator, shared by heroes and Loose Ends |
| `echoAction(s, uid, orders, c, seedKey, ctx?)` | Fray: finishes a Splice you open, then Standing Orders, then the stance |
| `validateOrders(orders, build, maxRules, c)`, `describeOrder(order, c, names?)` | codes for the editor (the five `auto:` selectors are legal; `auto:protect` wants `self` or `partner`), a sentence for the card |
| `logLine(event, s, c, names)` | every event as a sentence: the text channel of the playback |

**Loot.** `rollLoot({ tableId, level, heroes, pity, seed, key }, c)`, `rollItem(…)`, `mintItem(seed, own)`, `itemStatPct(item)`,
`upgradeCost(item, c)`, `breakdownYield(item, c)`, `battleLoot(encounter, s, c)`, `mergeBundles(a, b)`.

**Maps.** `generateExpedition({ seed, chapterId, index, kind, rules, chartLevel, … }, c)`, `validateMap(map, rules?)`, `revealedRows(atRow, chartLevel)`.
Pass the region's rules yourself: `c.region(chapter.regionId).rules`. What follows a node is in its `tags` (`then:tieup:<sceneId>`).

**Time and Yarn.** `timedProgress(task, now)`, `resolveTimed(task, now, c)`, `recap(entries, since, forMember, o?)`, `yarnLine(entry, forMember?, o?)`,
`YARN_KINDS`, `YARN_TEMPLATES`.

**Constants.** `RULES`, `GEAR`, `POWER_BUDGET`, `MARKS`, `SIGNALS`, `STANCES`, `ENGINE_V`, `GEN_V` and the other tables of spec 3.1. Types are in `types.ts`.

## The data that is stored

`BattleState` is plain JSON with whole numbers only. It carries all the rules need, so `resolveRound` never sees the party again. With
full mods, a Snarl and three Loose Ends the largest seen was 2.7 KB; the longest event list of one round in 2,000 random
fights was 1.6 KB.

- `units`: hero `a`, hero `b`, then `s0` (a Snarl), then `f0`, `f1` and so on. For heroes `hp` is Poise; for Loose Ends it is Tangle.
- A unit that left the scene has `settled` or `away`; a hero who sat down has `frazzled`.
- A `hit` event carries the whole `amount`; `covered` is the part cover took. Poise lost is `amount - (covered ?? 0)`, never below 0.
- The `+1` Focus at the end of a round has no event. After playing a round's events, show the stored state.

## Do and don't

- **Do** let one write win (compare-and-set), and play the events that were stored, not the ones you computed.
- **Do** use the same `seedKey` for a whole fight, on both phones, and store it with the fight.
- **Do** ignore event kinds you don't know. New ones may appear.
- **Do** seal an action that targets something which has since settled: the engine aims again. `orElse` covers a Splice that cannot happen.
- **Don't** change a state by hand, compute odds or amounts yourself, or use `Math.random` anywhere near these calls.
- **Don't** end a list of Standing Orders with an `always` rule by default. It fires every round and the stance is never reached. With
  such a default Fray settled about half as many Snarls; `rpg-content` has since dropped it.
- **Do** pass `label` to `recap` and `yarnLine`. Without a name for an id, the entry gets its kind's plain sentence instead.
- **Don't** recompute a stored map, item or fight after an update. `ENGINE_V` and `GEN_V` say which rules made it.

Nothing in the resolver throws, whatever it is given: unknown ids do nothing, broken plans become Guard. Only `buildIndex`, the named
index lookups, `spliceOf` and `generateExpedition` (unknown chapter or plan) throw, because those are mistakes in content.

## Adding things

- **A skill, status, weather, condition, Loose End, item or Knack** is data in a content pack. Effects are the 16 ops of `Effect`. No engine change.
- **A behavior** (a new way for Loose Ends to act): add its name to `Behavior` in `types.ts`, its move to `battle/foes.ts` (`foeMoveOption` says when it is possible, `doFoe` does it),
  its bookkeeping at the end of a round to `battle/round.ts`, one Loose End to `fixtures.ts`, a test to `rules.test.ts`, a recording to `golden.test.ts`.
- **A condition or target rule for orders**: `evalCond` or `heroTarget`/`foeTarget` in `battle/orders.ts`, `describeOrder` and `validateOrders` in the same
  file, and a row for both sides in `orders.test.ts`.
- **A `Mod` or `ConditionRule`**: the type, the one place that reads it (`modsOf(unit, 'kind')`), a test.
- **A line of Yarn**: `YARN_TEMPLATES`. The last `one` line of a kind may use no key but `{by}`. `rpg-save` keeps the same list with its data keys.

Any change that alters a recorded fight needs a bump of `ENGINE_V` and new recordings:

```bash
RPG_GOLDEN_WRITE=1 ./node_modules/.bin/vitest run src/kits/rpg-engine/golden.test.ts
```

A change to the map generator needs a bump of `GEN_V`; `maps.test.ts` holds three fingerprints.

## Where this differs from the spec, or fills a gap in it

Additions to the types:

- `Action.rule`: set by `echoAction` when a Standing Order chose the action; comes back as `byRule` on the `act` event.
- Every definition except `PinDef` may carry `deprecated` and `replacedBy`.
- `RegionRules` is passed to `generateExpedition` as the spec's signature says; the generator does not look it up.

Choices where the spec leaves room:

- **Traits.** `validateBuild` counts 4 points at level 1 (dealt as 2, 1, 1, 0) plus the unlocked ones, as `rpg-hero` and `rpg-hub` do. This kit's own
  spec still says 3; see `docs/requests/rpg-engine--spec-corrections.md`. The fixture heroes have 3, so they report `trait-unspent`.
- **Telegraphs.** Everything about a Loose End's action is settled when the round begins, driven moves included: a mimic answers whoever touched it last
  *before* the round, and touches made during it count for the next. If that hero is sitting down by then, the other one is named. `amount` is
  worked out from how things stand at that moment, before Guard and cover: weather or a status that arrives earlier in the round can still move it.
- **A Splice that does not happen** (broken on a reversed round, or the fight ends first) costs nothing: the Tether and the use of a `spliceCost` mod come back.
- **Knots while a hero sits.** `either` Knots too ask only for what the hero still standing can do. Undone Knots pass on as well, because `sameRound` may
  tie them again.
- **Content lines in the log** may name the pair as `{a}` and `{b}`; `logLine` fills them in from `names`.
- **Raw ids in the Yarn.** A text value that looks like an id (small letters, digits, `-`, `.`, `_`, `:`), or sits under a key ending in `Id`, counts as missing when
  `label` has no name for it. `name` is exempt, since a person typed it.
- **Starting mods.** The larger of `startCover` and `startCoverPct` counts; the best `startTether` of the two heroes counts. A `rallyPct` of 31
  or more replaces the base of 30, a smaller one adds to it; the cap is 60.
- **Weather.** When the Loose End that brought it leaves, the condition's weather comes back.
- **A wind-up put off in the round it would land** leaves the Snarl its ordinary move that round, at Slow.
- **Guard** gives the status `guarded` without a `status` event; its `act` says it all.
- **Long fights.** The loosening of rounds past the soft cap is a `hit` from `field`, and Fray's remark follows `round` in the first of them.
- **A held hero** cannot choose the Loose End that holds them, but an action already sealed for it is aimed at another.
- **Fray, out of ideas.** If no rule and no stance fits (tied in a loop, or held by the only one left after a Guard), it does any move it can instead of
  guarding twice.
- **Loot.** The pity count covers `item` rolls only; Twins neither count nor reset it and are at least Fine.
- **Maps.** Five-row maps ask for at most 2 fights per route and half of each `min`. `min` counts free nodes. A kind with an empty pool is never dealt.
- **Order problems** are numbered from 1: `rule-1:not-known`.
- **Words.** The log and Yarn lines are this kit's own, in the tone of the spec's samples. Fully covered hits have their own line, and the Banked
  Assist line reads "left a paw for this" because the domain avoids "behind".
- **Recordings** also store what each round changed, so that a mismatch can name the first differing path. The spec's format has hashes only.

Not built, as planned for later (spec 11.4): `SnarlDef.twist` (accepted and ignored), Far Lines map biases, fork-and-reunite maps, a ninth
behavior, more knottier rules, the `capstone` unlock, Splice discounts per expedition.

## Tests

`node scripts/check.mjs rpg-engine` runs everything. The tests print timings but do not assert them.

| File | Covers |
|---|---|
| `vectors` | the numbers printed in the spec: random vectors, XP, stats, odds, curve, one worked round |
| `rules`, `marks`, `orders`, `fray`, `preview` | the rules themselves; preview compared with 1,000 real results |
| `twin`, `fuzz` | 2,000 random fights resolved twice; 2,000 rounds of garbage |
| `golden` | 14 recorded fights |
| `phones` | two phones, one shared document, one of them away for a while (a stand-in for the store) |
| `loot`, `maps`, `yarn` | tables, 3,000 maps, the recap |
| `sources` | what the code may not use, the tone of its words, sizes, the examples above |

`node scripts/play.mjs rpg-engine` plays one untangling on two real browsers through the real synced store: both start at once, equal hashes on both phones
every round, a kept telegraph, Fray for a phone that is offline, a reload, the end. It drives `dev/bench.html`, a page for developers that shows
what the engine hands out. The page is not part of the kit; no feature may import it.

## Versions

- `ENGINE_V` 2: a mimic's answer is fixed when the round begins, an undone Splice returns its discount, Knots follow the hero who is standing. Fights stored
  under 1 go on under 2; the shape of the state is the same. Of the recordings only `murmur` changed.
