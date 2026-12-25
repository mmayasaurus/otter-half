# `rpg-pack-midwaters` — Pack: The Midwaters (chapters 4 to 6)

Kind: kit (content only) · Size: L · Priority: 2 · Depends on: `rpg-engine`, `rpg-content`
Path: `src/kits/rpg-pack-midwaters/` · Public entry: `index.ts` · No React, no SDK, no collections of its own.

Read with: `docs/specs/rpg/_overview.md` (vocabulary in 2.2, numbers in 2.4, pack contract in 5.2, tone in 8).
Where this spec and the overview disagree, the overview wins. The published types of `rpg-engine` and `rpg-content` win on
**shapes**; this spec wins on **content**. Changes since the first version are listed in 11.7.

---

## 1. Summary and fantasy

The middle third of *The Gentle Latitudes*: three islands where nothing is anybody's fault and everything is
slightly stuck. At **Ledger Shoals** a half-sunk archive has come unbound and things are losing track of what
they are. At **Emberglass Springs** two rival bathhouses have gone lukewarm. At **The Becalm** a town of
becalmed ships goes round in a pleasant circle and nobody minds, including, for a while, the two Tenders.

For two people this is where the Adventure stops teaching and starts asking. Each chapter's Snarl is built on
one thing a pair does: **trade jobs** (The Misfile), **keep pace with each other** (The Cold Shoulder), and
**surprise each other** (The Rut). Both Paths of every Calling are fresh and in regular use here, the old Tender pair's
logbook turns up holding a door open, the rival Sorrel turns out to have a history, and Marigold starts leaving out extra mugs.

The pack is pure typed data: 36 encounters, 6 regional Loose Ends, 3 Snarls, about 69 short scenes, 24 items.

---

## 2. Modes and two-player model

This kit has no screens. It supplies the content that `rpg-battle`, `rpg-story`, `rpg-campfire`, `rpg-quests`
and `rpg-expedition` play through the run contract (overview 4.3). Its two-player duty is to make every piece
of content **work in all three tempos and at both ends**, and to never author a moment that needs a blind guess
about the partner.

### 2.1 What each partner sees and does, by content type

| Content | Partner A sees and does | Partner B sees and does | Sync (owned by the playing feature) | Partner away |
|---|---|---|---|---|
| Untangling, knotty untangling | Seals a plan for their own hero; sees the Loose Ends' intents and any countdown | The same, for their hero | Plans are courtesy seals in `rpg-save.seals`; the round result is a compare-and-set write on `rpg-save.runs/{runId}` | Plays at once in Echo: Fray runs the absent hero from Standing Orders. Same XP and loot for both |
| Snarl (Together moment) | Their own Knots in the wind-up (section 4.5): a pile, a side of the ice, their own loop | The other Knots | As above; the run is a `together` run | Waits up to 24 h (R9), then, or at once if the partner is Ashore or has "don't wait for me" on, continues with Fray, who unties the absent hero's Knots |
| Crossroads (Together moment) | Their own sealed vote; partner's pick only after both lock | The same | Courtesy seal per beat; In Sync or Sway resolved by `rpg-story` | Waits as above, then the present vote stands |
| Check in a node scene | Either hero may attempt; the other may lend a paw | The same scene from the shared run; history shows who rolled | Scene position and history are compare-and-set on the run | The present hero attempts; no paw from Fray; every band moves the story on |
| Pull at the tie-up (Together moment) | The questions asked of **their own end**, in one visit (section 4.6), and the clues for the other | The same, at the other end | One seal per end; the line lights when the second end is in | Waits as above, then Fray takes the other end. The present partner sees the clues Fray would hold |
| Mooring Festival | Writes a one-line toast to the partner's hero; names the star with the partner; votes on the lodger | The same | Sealed pair for toasts and the lodger pick; star name is first-write with partner confirm (`rpg-story`) | Toast and pick wait with no deadline and block nothing: the line is already tied |
| Side errand, pair job | Does one step | Does the other step, any order, any day | Quest steps in `rpg-save.quests/{questId}` | Solo errands play at once. A pair job's second step is offered to the other partner first; `rpg-quests` decides when Fray may take it |
| Kettle stop vignette and banter | Reads the vignette; their hero speaks the `a` lines | Reads the same; their hero speaks the `b` lines | Read-only content | Plays alone; banter uses the absent hero's temperament unchanged |

### 2.2 Authoring rules that keep it two-player and async-safe

1. **No blind coordination.** No step, vote or Knot asks a partner to guess a sealed choice of the other. What one end needs,
   the other end can read out, and a partner alone still finishes their end (4.6).
2. **Each end finishes in one visit.** A pull end, a pair-job step and a festival toast are each completable in
   a single sitting of under two minutes, so an async couple needs one round trip, not several.
3. **Both heroes speak.** Every scene of 8 or more beats gives at least one line or `spotlight` to each hero
   slot (`a` and `b`). Hero slots follow the engine's stable hero order, never "the one who opened the run".
4. **Fray is written in.** Every pull has a `fray` line for the case where Fray holds an end, and no line anywhere mentions the
   absent partner, how long they have been away, or what they did not do.
5. **Nothing here uses realtime channels or private documents.** The pack ships no Deep Coals prompts and no
   `unsaid` beat. Live garnish (sealed pulses, emotes) belongs to the features.

---

## 3. Public API

### 3.1 Exports

```ts
// src/kits/rpg-pack-midwaters/index.ts
import type { ChapterPack } from '@/kits/rpg-engine';

/** Chapters 4, 5 and 6, in order. Only chapters that are fully built and pass the content suite are included. */
declare const packs: ChapterPack[];
export default packs;                              // the only runtime export
```

A chapter that is not finished is left out of the array, so `hasChapter()` stays false for it and the hub shows the
next island as not charted yet. Allowed imports: **types** from `@/kits/rpg-engine`; `definePack`, `definePrompts`, `fx`,
`move` and `CORE_IDS` from `@/kits/rpg-content`; in tests only, `@/kits/rpg-content/testing`, `loadCore` and engine
functions. Never `@/core/*`, React, another pack, an art kit or a feature.

### 3.2 Usage

```ts
// How a feature reads it: nothing special, the same as every pack
const { index, status } = useContent(['ch4']);
if (status === 'ready') startBattle(index.encounter('ch4-enc-snarl'), party, index, run.seedKey);

// How the pack is written: one call per chapter, src/kits/rpg-pack-midwaters/ch4/index.ts
import { definePack } from '@/kits/rpg-content';
export const ch4 = definePack({
  id: 'ch4',
  chapter: { id: 'ch4', index: 4, title: 'A Place for Everything', regionId: 'ledger-shoals', levels: [14, 15],
    expeditions: [e1, e2, e3, e4], snarlId: 'ch4-misfile', tieupSceneId: 'ch4-b4', festivalSceneId: 'ch4-fest',
    tendingIds, regroup, together, feed, recap },
  region: { id: 'ledger-shoals', name: 'Ledger Shoals', blurb, conditionId: 'ch4-unbound', rules },
  npcs, looseEnds, moves, encounters, snarls: [misfile], pulls: [misfile.pull], scenes, camps, banter, prompts, quests,
  lootTables, items, twins, conditions, tending, traders, pickLists, lines,
});
```

`ChapterPackInput` in `rpg-content` 5.3 does not name `pulls`, `twins`, `conditions`, `tending`, `traders` and `pickLists` yet,
although the engine's `ChapterPack` has them all. Until it does, spread those six onto the result:
`{ ...definePack(input), pulls, twins, conditions, tending, traders, pickLists }`. Nothing else changes.

### 3.3 Ids and shapes

| Chapter | Id | Index | Region id | Snarl |
|---|---|---|---|---|
| A Place for Everything | `ch4` | 4 | `ledger-shoals` | `ch4-misfile` |
| Lukewarm | `ch5` | 5 | `emberglass-springs` | `ch5-cold-shoulder` |
| Going in Circles | `ch6` | 6 | `the-becalm` | `ch6-rut` |

- Every id except the region's starts with its chapter id (`rpg-content` rule `id.pack-prefix`), is kebab-case and at most 40
  characters. Encounters are `chN-enc-…`, Loose Ends `chN-le-…`, moves `chN-mv-…`, node scenes `chN-n-…`, errands and
  their scenes `chN-q-…`, Tending `chN-tend-…`, items `chN-it-…`, loot tables `chN-loot-…`, prompts `chN-k-…`.
- **Each chapter is self-contained.** It refers only to core and to itself, so any one chapter can be loaded alone.
- `ids.lock.json` in this kit lists every id and is append-only. An id is never renamed after release.

Every type is `rpg-engine`'s (3.9 and 3.12); this pack has **no local copies**. All construction goes through pure
constructors in `shared/build.ts` that take a terser form and return engine shapes, so a renamed field is a one-file fix:

| Authored here | Compiled to |
|---|---|
| `scene(id, title, meta, { start: [...], cards: [...] })` | `SceneDef.sections`, `start` first. `goto`, `Option.to` and check results name a section **of the same scene**; a section that does not end in a `goto`, `choice`, `crossroads` or `check` ends the scene |
| `opt(id, label, to, { set: [['trust', 1]], way: 'a' })` | `Option` with `set: { flag, n }[]` |
| `line(who, text, cond?)` | a `line` beat; speakers are an NPC id, `narrator`, `fray`, `hero-a`, `hero-b` or `both` |
| `check(id, trait, difficulty, { setback, mixed, clean, flourish })` | a `check` beat with its `id` |
| `is(flag, n)` | `[{ flag, op: 'eq', n }]` |
| `enc(id, level, foes, more?)` | `EncounterDef` without `band` (core's defaults are filled by `definePack`) |
| `knots('a:keep', 'b:use')` | `KnotSlot[]`: `{ by: 'a', pile: 'keep' }`, … |
| `puzzle(clueTo, clue, prompt, options, right, wrong)` | one entry of `PullDef.steps[].puzzles`; `askedOf` is the other end |

Every `choice`, `crossroads`, `check`, `pull`, `toast`, `name` and `pick` beat carries an `id`, unique in its scene and never changed:
`rpg-story` keys its marks and seals by it.

### 3.4 Art references

Art is named by id only, through `art(want)` in `shared/art.ts`, which returns `want` when it is in the art kits' id lists at
build time and the fallback otherwise. The pack stays green whether or not a drawing exists.

| Used by | Wanted id | Fallback |
|---|---|---|
| Regions | the three region ids | none: in `RegionId` |
| Snarls | `snarl-misfile`, `snarl-cold-shoulder`, `snarl-rut` | the art kit's own neutral Snarl |
| Snarl centers | `center-two-gifts`, `center-shared-blanket`, `center-two-mugs` | the art kit's own |
| Clove, Bracken (crabs); Thrift, Teasel (gulls) | `folk-crab-1`, `folk-crab-2`; `folk-gull-1`, `folk-gull-2` | none: in v1 |
| Saffron, Juniper, Basil, Ash (newts) | `folk-newt-1` to `folk-newt-4` | the NPC id, which draws the neutral islander |
| Barley (cormorant), Breeze (tern) | `folk-gull-3`, `folk-gull-4` | none: in v1 |
| Gale (turtle), the Spoon, the Figurehead | the NPC id | draws the neutral islander |
| Items | the item id without its `chN-it-` prefix | the slot's generic icon |
| Loose Ends | the family's base shape (`le-…`), as `rpg-content` does | none needed |

---

## 4. Rules and mechanics

The pack applies rules; it does not make them. It tunes only which foes stand in an encounter, the powers of its Snarls'
moves, Knot patterns, `SnarlDef.scale` and check difficulties.

### 4.1 Pacing, levels and expedition plans

One chapter's main path gives **about 408 XP alone and 510 together**; side errands add about 110. A couple who only ever
plays the main path alone reaches the start of chapter 4 at party level 13 and the end of chapter 6 at 18; a couple who
does everything together is two to three levels ahead.

| Chapter | `levels` | Expedition 1 | 2 | 3 | 4 | Snarl | Party level on arrival |
|---|---|---|---|---|---|---|---|
| 4 Ledger Shoals | [14, 15] | 14 | 14 | 15 | 15 | 15 | 13 to 16 |
| 5 Emberglass Springs | [15, 17] | 15 | 16 | 16 | 16 | 17 | 15 to 18 |
| 6 The Becalm | [17, 18] | 17 | 17 | 18 | 18 | 18 | 17 to 19 |

These are authored levels (`EncounterDef.level`). The main path alone arrives at each Snarl at most 2 levels under it; a pack
test asserts this from `xpToNext`. Nothing gates on level. The Path choice (level 10) was made a chapter or two ago, so
these are the first islands where both Paths of every Calling are in regular use (4.4).

Each expedition is an `ExpeditionPlan` with `rows: 9`, `kind: 'story'` and these `pins` (lane 1, one node in the row):

| Expedition | Row 0 | Row 4 | Row 8 finale |
|---|---|---|---|
| 1 | scene `chN-b1`, **Arrive** | camp `chN-camp` | knotty K1 |
| 2 | scene `chN-b2`, **Settle in**, Crossroads 1, `together` | camp | knotty K2 |
| 3 | scene `chN-v3`, a short trailhead vignette | camp | knotty K3 |
| 4 | scene `chN-b3`, **The Turn**, `together` where it holds Crossroads 2 (chapters 4 and 5) | camp | the Snarl, kind `snarl`, `together`, `then: { kind: 'tieup', defId: 'chN-b4' }` |

`chN-b4`, **Tie up**, holds the pull; `festivalSceneId: 'chN-fest'` is appended after it by `rpg-story`. Chapter 6 keeps its
second Crossroads (the pace question, 6.5) in `ch6-b4`, after the pull, so the knot never waits for it.

| `pools` | Expedition 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| `untangle` | U1 to U3 | U2 to U5 | U4 to U7 | U5 to U8 |
| `scene` (the eight node scenes, in 6.3's order) | 1 to 4 | 1 to 4 | 3 to 8 | 3 to 8 |

In every expedition `cache` is `['chN-loot-cache']`, `trader` is `['chN-trader']` and `knotty` is `['chN-enc-k1', 'chN-enc-k2',
'chN-enc-k3']` (weight 0 in v1, listed for a later knottier replay). The generator prefers unplayed scenes by itself.

### 4.2 Regions, conditions and map rules

| Region | Palette and motif (art kit) | Blurb (shown on the map) | Condition |
|---|---|---|---|
| Ledger Shoals | sepia, ink blue, coral; shelves | "A half-sunk archive. One of everything, labelled. The labels are coming off." | **Unbound** |
| Emberglass Springs | black sand, ember orange, turquoise; steam | "Volcanic baths and glassblowers. Famous for being hot. Currently famous for other reasons." | **Lukewarm** |
| The Becalm | shell pink, white, mirror grey; ripples | "Ships that stopped so long ago they are a town now. Lovely this time of year. Every time of year." | **No Wind** |

A condition holds in every untangling of its region, for Fray exactly as for a present hero. It is off inside the Snarl
(`notInSnarl: true`), which asks for enough by itself. All three are plain `ConditionDef`s of `kind: 'region'`:

| Condition id | Data | `desc`, shown in battle | Why it is here |
|---|---|---|---|
| `ch4-unbound` | `rules: [{ k: 'markTurns', delta: -1 }, { k: 'onPartnerCash', who: 'self', focus: 1, once: 'round' }]` | "Marks last one round less. Cash the one your partner left and you get 1 Focus back." | set-up and pay-off are worth the same, whichever of them your Path does |
| `ch5-lukewarm` | `rules: [{ k: 'start', focus: -1 }, { k: 'onPartnerCash', who: 'both', focus: 1, once: 'battle' }]` | "You both start with 1 Focus less. The first cash-in of a partner's mark warms you both: 1 Focus each." | a slow start that the pair ends together |
| `ch6-no-wind` | `rules: [{ k: 'restUp', pct: 25 }]` | "After a Guard, your next action is Swift and lands 25 percent stronger." | stillness that pays |

`RegionRules.weights` for the free rows (everything else is the engine's default):

| Region | untangle | scene | knotty | cache | trader | Flavor |
|---|---|---|---|---|---|---|
| `ledger-shoals` | 52 | 24 | 0 | 16 | 8 | shelves, so more caches |
| `emberglass-springs` | 54 | 24 | 0 | 12 | 10 | busy, a little competitive |
| `the-becalm` | 46 | 32 | 0 | 12 | 10 | everybody has time to talk |

`RegionRules.fallbacks`, one hand layout per region in the engine's letters, row 0 first (`U` untangle, `S` scene, `C` cache, `T`
trader, `M` camp, `F` finale; pins override their row). Every route holds exactly four untanglings before the finale:

```
ledger-shoals        .S.  U.U  UU.  S.C  .M.  U.U  C.S  UU.  .F.
emberglass-springs   .S.  UU.  U.U  C.S  .M.  UU.  .TS  U.U  .F.
the-becalm           .S.  U.U  S.S  UU.  .M.  U.U  S.T  .UU  .F.
```

### 4.3 Loose Ends

The three families that debut here, Tin Things (`tin-things`), Dawdles (`dawdles`) and Reruns (`reruns`), are **core's**, with their moves, rule
cards, looks and settle lines (`rpg-content` 4.6). The pack never redefines a core Loose End. Chapter 4 brings in Tin Things,
chapter 5 Dawdles, chapter 6 Reruns; the five older families keep turning up beside them.

The pack adds six regional ones. Behavior, `becomes` and loot come from the family, and every move is core's.

| id | Name | Family | Tier, archetype | Rule-card AI (last rule is `always`) | Look | Settle line |
|---|---|---|---|---|---|---|
| `ch4-le-red-tape` | Red Tape | ravels | 3 bruiser | at 2 Focus Pull Tight on `mostTangled`; at 1 Focus Tie in a Loop on `mostFocus`; Fuss | "A long red ribbon wound round nothing, twice." | "It lies flat. It would like it noted that it lay flat." |
| `ch4-le-loose-leaf` | Loose Leaf | left-behinds | 3 slippery | under 50% Scurry; Underfoot on `leastTangled` | "A page on small stick legs, looking for its book." | "Page 112. Somebody will be glad of it." |
| `ch5-le-lukewarm-front` | Lukewarm Front | squalls | 3 plain | Turn the Weather (`drizzle`); Pelt | "A small cloud that cannot decide." | "It decides. It is a nice day." |
| `ch5-le-old-score` | Old Score | clingers | 3 bruiser | Latch On, then Squeeze while holding; Fuss | "A dome with tally marks all over it." | "Settled. Nobody remembers the number." |
| `ch6-le-small-talk` | Small Talk | murmurs | 3 slippery | at 1 Focus Whisper on `mostFocus`; Repeat It Wrong | "Three little bubbles, all about the weather." | "It asks one real question, and waits." |
| `ch6-le-comfort-zone` | Comfort Zone | clingers | 4 knotty | Latch On, then Squeeze while holding; under 40% Curl Up; Fuss | "A very large cushion with a grip." | "It fits in a bag. It was always meant to be portable." |

In the Loose End's own rules, `mostTangled`, `leastTangled` and `mostFocus` mean the hero with the least Poise, the most Poise and the
most Focus.

What the three new families ask of a pair, for hint lines (semantics are the engine's, 4.13):

| Behavior | What happens | What it asks of both heroes |
|---|---|---|
| `fuse` | a countdown from 3 with one Knot, any mark, either hero; at the end a Commotion hits both | one of you spends a turn on the Knot and earns 1 Tether, or you settle it first |
| `dawdle` | it puts off one hero's action by a round; a Swift one gets in ahead of it | the other hero covers the gap, or the slowed one brings something Swift |
| `adapts` | the move that last loosened it does half next time, from either hero; Fray's are never halved | take turns, with different moves |

### 4.4 Encounters

**Tangle weight** is the sum of the foes' archetype multipliers (plain 1.0, bruiser 1.6, slippery 0.6, knotty 2.5).

| Kind | Foes | Weight | `band.settledPct` | `band.rounds` |
|---|---|---|---|---|
| untangling | 2 to 4 | 2.2 to 3.2 | 90 to 100 | 3 to 5 |
| knotty | one tier 4 plus 1 or 2 others | 3.5 to 4.1 | 80 to 98 | 6 to 8 |
| Snarl | alone (chapters 4, 5) or with one tier 1 (chapter 6) | — | 65 to 92 | 9 to 12 |

These are core's default bands, so no encounter writes its own. Each chapter's eight untanglings are two of each **shape**,
so that no Path of any Calling is the right answer for a whole island:

| Shape | Composition | Who it flatters |
|---|---|---|
| Swarm | three or four small things | wide moves, marks that spread |
| Duel | one sturdy thing and a helper | focused pay-off, cashing |
| Clock | things on a countdown or a delay | speed, Swift moves, tempo |
| Chase | things that slip or copy | set-up, cornering, cover |

Bold names are this pack's own; everything else is core. Ids are `chN-enc-u1` to `-u8`, `-k1` to `-k3`, `-snarl`.

**Chapter 4**

| # | Level | Shape | Foes | Weight |
|---|---|---|---|---|
| U1 | 14 | Swarm | Wind-Up Worry x2, Odd Sock | 3.0 |
| U2 | 14 | Duel | **Red Tape**, Stray Thread | 2.6 |
| U3 | 14 | Clock | Alarm Cluck, Wind-Up Worry x2 | 2.6 |
| U4 | 14 | Chase | **Loose Leaf** x2, Hearsay | 2.2 |
| U5 | 14 | Duel | Overthinker, Wind-Up Worry | 2.6 |
| U6 | 15 | Swarm | Odd Sock, Lone Mitten, **Loose Leaf**, Kink | 2.8 |
| U7 | 15 | Clock | Overthinker, Wind-Up Worry, Alarm Cluck | 3.2 |
| U8 | 15 | Chase | **Red Tape**, **Loose Leaf**, Half-Truth | 2.8 |
| K1 | 14 | | Kettle Left On, Wind-Up Worry | 3.5 |
| K2 | 14 | | Granny Knot, **Red Tape** | 4.1 |
| K3 | 15 | | Umbrella in June, Overthinker | 4.1 |
| Snarl | 15 | | The Misfile | — |

**Chapter 5**

| # | Level | Shape | Foes | Weight |
|---|---|---|---|---|
| U1 | 15 | Swarm | Later, Odd Sock, Lone Mitten | 2.6 |
| U2 | 15 | Duel | **Old Score**, **Lukewarm Front** | 2.6 |
| U3 | 15 | Clock | Snooze, Wind-Up Worry, Alarm Cluck | 2.2 |
| U4 | 16 | Chase | **Lukewarm Front**, Key to Nothing, Half-Truth | 2.2 |
| U5 | 16 | Duel | Not Now, Huff | 2.2 |
| U6 | 16 | Swarm | Snooze, **Lukewarm Front**, Stray Thread | 2.6 |
| U7 | 16 | Clock | Not Now, Wind-Up Worry, Alarm Cluck | 3.2 |
| U8 | 16 | Chase | **Old Score**, Hearsay, Half-Truth | 3.2 |
| K1 | 15 | | Tantrum, Later | 3.5 |
| K2 | 16 | | Someday, **Old Score** | 4.1 |
| K3 | 16 | | Grudge, **Lukewarm Front**, Snooze | 4.1 |
| Snarl | 17 | | The Cold Shoulder | — |

**Chapter 6**

| # | Level | Shape | Foes | Weight |
|---|---|---|---|---|
| U1 | 17 | Swarm | Encore x2, **Small Talk** | 2.6 |
| U2 | 17 | Duel | Same Old, Encore | 2.6 |
| U3 | 17 | Clock | Later, Wind-Up Worry, Broken Record | 2.6 |
| U4 | 17 | Chase | **Small Talk** x2, Sulk | 2.2 |
| U5 | 17 | Duel | Same Old, Limpet | 2.6 |
| U6 | 18 | Swarm | Encore, Broken Record x2, **Small Talk** | 2.8 |
| U7 | 18 | Clock | Not Now, Alarm Cluck, Encore | 3.2 |
| U8 | 18 | Chase | Tall Tale, **Small Talk**, Broken Record | 2.8 |
| K1 | 17 | | Told You So, Encore | 3.5 |
| K2 | 17 | | **Comfort Zone**, Same Old | 4.1 |
| K3 | 18 | | Someday, Broken Record, **Small Talk** | 3.7 |
| Snarl | 18 | | The Rut, Encore | — |

Composition rules, each a test: at most four foes; never two Clingers (each needs the *other* hero to coax it off); at most
one Dawdle and at most one Squall; at most three fuses, at most one of them above tier 2. Safety, at the authored level, on
one unguarded baseline hero: the strongest moves of all foes landing in one round take at most 60 percent of Poise, a
Snarl's wind-up at most 45 percent. If an encounter leaves its band, swap one foe within its shape and write the new row in
the README; never widen a band.

### 4.5 The three Snarls

Each Snarl is built on one thing a pair does: **trade jobs**, **keep pace**, **surprise each other**. The engine reserves a special
rule for each (`SnarlDef.twist`) and **ignores it in v1**, so this pack ships ordinary Knots that already ask for the same
thing. Fill the `twist` field anyway; it switches on when the engine does ("Later" below). No text promises more than v1 does.

Common to all three: 8 times the baseline Tangle, hits 1.3 times baseline, the numbers in `KnotPattern` (`firstAt` the round of the
first wind-up, `every` the rounds between them, `rounds` how many rounds there are to untie, counting the one it shows in). Every
Knot takes **any mark**, so all 21 Calling pairs can untie every one. Untying all of them cancels the wind-up, Staggers the Snarl
for a round and earns 1 Tether. Both phones show every Knot with its owner's portrait and the round it lands; Fray unties the
absent hero's, because core's default Standing Orders have a rule for showing Knots.

| Snarl | Phase, `belowPct` | AI, first match wins | `firstAt` / `every` / `rounds` | `knots` | Wind-up |
|---|---|---|---|---|---|
| **The Misfile** `ch4-misfile`, level 15, alone | 100 | See Also at 1 Focus, else Fuss on `threatening` | 2 / 4 / 3 | a keep, b use | Refile |
| | 66 | See Also at 1 Focus, else Fuss on `threatening` | — / 4 / 3 | a use, a use, b keep, b keep | Refile |
| | 33 | Wrong Drawer | — / 3 / 2 | a keep, b use, either misc | Refile |
| **The Cold Shoulder** `ch5-cold-shoulder`, level 17, alone | 100 | Ice Over at 2 Focus, else Draft on `leastTangled` | 2 / 3 / 2 | a east, b west | Cold Front |
| | 66 | Ice Over at 2 Focus, else Draft on `leastTangled` | — / 4 / 3 | a east, a east, b west, b west | Cold Front |
| | 33 | Flap | — / 3 / 2 | a east, b west, `sameRound: true` | Cold Front |
| **The Rut** `ch6-rut`, level 18, with an Encore, `scale: { tanglePct: 80, hitPct: 100 }` | 100 | Fuss on `mostFocus` | 3 / 4 / 3 | either, either | Another Lap |
| | 66 | Settle Back at 2 Focus, else Fuss on `mostFocus` | — / 4 / 3 | a, b, either | Another Lap |
| | 33 | Flap | — / 3 / 2 | a, b | Another Lap |

The word after the owner is the Knot's `pile`, a label for art and text only. Moves (powers are starting values for the gate; Fuss
and Flap are core's `mv-fuss` and `mv-flap`):

| id | Name | Speed | Target | Effects | `cost` | Card line (60) |
|---|---|---|---|---|---|---|
| `ch4-mv-see-also` | See Also | steady | both | hit 75 | 1 | "Sends each of you to the other one's shelf." |
| `ch4-mv-wrong-drawer` | Wrong Drawer | steady | one, `threatening` | hit 90 | 0 | "Files you under Umbrellas. You are not an umbrella." |
| `ch4-mv-refile` | Refile | slow | both | hit 180, Focus -1 (wind-up) | 0 | "Puts everything back where it never was." |
| `ch5-mv-draft` | Draft | swift | one | hit 90 | 0 | "Finds the gap between the towel and the shoulder." |
| `ch5-mv-ice-over` | Ice Over | swift | self | cover 90, 2 turns | 2 | "Turns a bit more of its back." |
| `ch5-mv-cold-front` | Cold Front | slow | both | hit 180, Focus -1 (wind-up) | 0 | "Both bathhouses go quiet at once." |
| `ch6-mv-settle-back` | Settle Back | swift | self | cover 80, 2 turns | 2 | "Gets comfortable. It is good at that." |
| `ch6-mv-another-lap` | Another Lap | slow | both | hit 180, Focus -1 (wind-up) | 0 | "Round again. You were here a minute ago." |

#### The Misfile: trade jobs

*A catalog drawer the size of a room that keeps mislabelling the heroes. At its center, two small wrapped parcels: the first
gifts an archivist and a salvager gave each other (a chipped mug and a dog-eared catalog card), each quietly kept.*

- Two piles of Knots, **Keep** (a shelf) and **Use** (an open paw). Each hero has their own pile, and **the piles swap owners
  when the phase turns**, so over the fight both do both. Name cards over the heroes flip with a paper snap. The drawer's
  lines call each hero by the other's name.
- *Later* (`twist: { k: 'keep-use' }`): a Use Knot wants a hero to act on the Misfile while it bears the partner's mark, and the
  filing changes at every wind-up.

#### The Cold Shoulder: keep pace

*Two shoulders of ice, back to back, one facing each bathhouse. At its center, a folded knitted blanket.*

- **East** (the Simmer) is hero `a`'s side and **West** (the Steep) is hero `b`'s, drawn as two rows of icicles; `ch5-b2` has already lodged
  each hero there. In the last phase both sides have to thaw in the **same round**, or the early one freezes again.
  The Untying Signal exists for this. In Relay both see the landing round before sealing; Fray unties in the round the present
  hero does.
- *Later* (`twist: { k: 'even', crackMoveId: 'ch5-mv-draft' }`): a side that gets two Knots ahead cracks and re-ties one. Waiting well
  becomes the skill.

#### The Rut: surprise each other

*A perfectly circular current with two mugs turning slowly in the middle of it, exactly where they were yesterday. They are the
heroes' own.*

- The lesson is brought by the **Encore** beside it: the move that last loosened it does half next time, whoever makes it, so
  two heroes with different moves get through it twice as fast. (The Rut itself does not adapt in v1.) Fray's moves are never
  halved, so playing alone costs nothing.
- The Rut does the same thing every round in its first phase, and its intent says so. The puzzle is never reading it.
- *Later* (`twist: { k: 'seen-it', memory: 3 }`): three chips float over the Rut with the pair's last three moves; a seen move is
  resisted, and a round of two different unseen moves slips a Knot by itself. Fray stays unread.

**Gates beyond the shared suite:** 300 seeds per Snarl with one hero planned by `baselinePlans` and the other by `echoAction` with
that Calling's core default orders, Fray in seat `a` and then in seat `b`: settled at least 55 percent both ways, within 10
points of each other. The same planned three rounds at a time (Relay). If a Snarl runs long, lower `scale.tanglePct` by 10 at a
time; if it is too hard, lower the wind-up by 20 at a time. Never change who owns which Knot.

### 4.6 The three pulls

Each pull is a `PullDef` with `steps`, played by `rpg-story`'s ordinary pull player: two ends, first tap takes one, Swap until
somebody has heaved, no timer, no way to lose. Every step here has **two puzzles, one asked of each end, and each end holds the
other's clue**. Together they call it across the room; apart, the **Call it across** button posts it, and a partner alone
finishes their whole end in one visit, with the clues they hold attached for the other. A wrong answer shows its line and
costs nothing. If Fray takes an end, its puzzles answer themselves, and the clues Fray would hold stand beside the question.
Clues below are spoken by the islander at the clue holder's elbow.

**`ch4-pull` "Keep and Use"** (3 steps). Clove cannot put anything in Use and Thrift cannot keep anything, so the Tenders swap.
Ends: 0 "The Pickings' heap" (beside Clove), 1 "The Tidy's heap" (beside Thrift). Options at every puzzle: **Keep**, **Use**. Wrong, at
every puzzle: "The scale dips. Somebody coughs. Have another look at that one."

| Step | Asked of end 0 | Clue at end 1, from Thrift | Right | Asked of end 1 | Clue at end 0, from Clove | Right |
|---|---|---|---|---|---|---|
| 1 | "A rope with some fraying at one end." | "That rope has three more goes in it. Tell them. Three." | Use | "Forty years of tide tables, alphabetized by tide." | "There is one set. If it gets wet there is no set." | Keep |
| 2 | "A map of the Wet Stacks. It has been a lunch wrapper." | "Best lunch wrapper I ever had. Only map of the place, mind." | Keep | "A ladder. The label says: Ladder, decorative." | "I wrote that label. It has held up the east wing since spring." | Use |
| 3 | "A catalog card, soft at the corners. It reads: Friend, one." | "Thirty years I have had that. Do not let anybody write on it." | Keep | "A chipped mug in a labelled box. The label reads: Do not use." | "The label is mine. The label is, on reflection, wrong." | Use |

Heaves: 1 "The scale creaks. It has not been asked to do this in years." 2 "Three things each way, and it is nearly level." 3 "It
levels. Nobody claps. Somebody nearly does." Done: "Clove pours tea into the mug with the air of someone defusing it. Thrift hands
over the card, to be filed. Under where it was." Fray: "Fray sorts the other heap by sitting on things until one feels right."

**`ch5-pull` "Same Rate"** (4 steps). The owners have not spoken in years, so each tells the Tender beside them what the *other*
valve should do. Ends: 0 "The Simmer valve" (beside Saffron), 1 "The Steep valve" (beside Juniper). Prompt at every puzzle: "Your paw is on
the valve. How much?" Options: **A little**, **A lot**, **Leave it**. Wrong: "A hairline crack, there and gone. Ask again across the way."

| Step | Clue at end 1, from Juniper, about the Simmer | Clue at end 0, from Saffron, about the Steep | Right at both ends |
|---|---|---|---|
| 1 | "Tell the establishment opposite: a little. They never rushed the first part." | "Gently, tell them. It was always gently to start." | A little |
| 2 | "The same again. No more than that. They know." | "Same as before. Do not let them get clever." | A little |
| 3 | "Now hands off. They used to count to ten." | "Tell them to stop there and let it think. Ten seconds." | Leave it |
| 4 | "Now all the way. They will want to. Let them." | "Now. The whole thing. Go on, tell them." | A lot |

Heaves: 1 "Both pipes knock, once, together." 2 "The ice goes from white to clear." 3 "Ten seconds. The two owners count under their
breath and finish at the same time." 4 "Both valves open, at one rate, and the ice is only water." Done: "They gave you the same
instructions. Neither of them knows that yet." Fray: "Fray turns the other valve by hanging off it. The rate is, somehow, correct."

**`ch6-pull` "Out of Step"** (3 steps). The Rut braces for whatever it expects. From one end you can see what it expects of the
*other*. Ends: 0 "The inside of the bend" (beside Gale), 1 "The outside of the bend" (beside Barley). Prompt at every puzzle: "The Rut has
seen two of these before. Which one has it not?" Options: **Heave**, **Ease**, **Sidestep**. Wrong: "You did that one yesterday. So did the Rut."

| Step | Clue at end 1, about end 0 | Right at 0 | Clue at end 0, about end 1 | Right at 1 | Heave |
|---|---|---|---|---|---|
| 1 | "It is braced on their side for a heave, and for a dodge." | Ease | "It has dug in over there. It wants them to slacken, or to step out." | Heave | "One hauls, one gives. The circle goes egg-shaped." |
| 2 | "It has gone soft on their side, and it is watching their feet." | Heave | "It is holding tight over there, and ready for slack." | Sidestep | "A heave and a dodge. The current trips over itself." |
| 3 | "It is ready for them to pull, or to let go." | Sidestep | "It is leaning the way they hauled, and watching for a step." | Ease | "A step aside, and slack. The loop loses its place." |

Each end uses all three, in an order of its own. Done: "The circle opens. It still goes round. It just ends up somewhere slightly
else each time." Fray: "Fray takes the other end and does three things. Nobody, including Fray, could tell you which."

### 4.7 Scenes: structure rules

| Kind | Beats | Reading time | Must contain |
|---|---|---|---|
| Beat scene (`b1` to `b4`) | 14 to 22 | 90 to 120 s | a line or spotlight for each hero slot; one `banter`; at most one `choice`; the Crossroads where 4.1 puts one |
| Trailhead vignette (`v3`) | 4 to 6 | 20 s | one `banter` or one Fray stage direction; the Barnaby inserts (6.4) |
| Node scene | 6 to 10, plus four outcome sections of 1 or 2 lines | 60 s | exactly one `check`; fail-forward outcomes (below) |
| Errand scene | 6 to 10 | 60 s | a `choice` or a `check`, not both |
| Tending scene | 5 to 8 | 40 s | something visibly better than before; a `give` of 2 materials |
| Festival scene | 10 to 14 | 100 s | `toast`, `name` (`what: 'star'`), `pick` (`listId: 'chN-bunk'`), in that order. The lodge offers the pick, so nothing after it depends on the answer |

Fail-forward rules for every `check`:

- All four bands name a section that rejoins the scene's last section. No band ends the run early, repeats the check, or
  withholds a flag that the story needs.
- `setback` is the funniest section, gives 1 material anyway, and (engine rule) earns 1 Grit.
- `mixed` succeeds with one written cost from this list only: a `short-*` flag (which summons Barnaby, 6.4), or one spoken line
  about a label that stays on a hero until the next stop. A cost never takes a supply, an item, XP or a Step.
- `clean` gives 2 materials. `flourish` gives 2 materials plus one of: `loot: [{ tableId: 'chN-loot-cache', level }]`, or a logbook
  page (6.8). `level` is the expedition's level.
- Difficulty: 12 of the 24 node scenes are difficulty 1, 9 are difficulty 2, 3 are difficulty 0, none are 3. In each
  chapter's 8 node scenes each Trait is checked exactly twice. No `check` is `sealed`: nothing here can be tried only once.

**Crossroads** follow the Shallows rule, so a couple learns one shape for the whole campaign: two **ways**, two plain options that
everybody sees and two Trait options (`needs: { trait, atLeast: 2 }`), one per way, each with its own one-line preface. Both options
of a way carry the same `way`, so two partners who picked it for different reasons are In Sync. Option ids are `a`, `b` and the
Trait id. The line of narration just before states both ways in full. The one exception is `ch6-c2`, three plain options and no
`way`: a question about the players needs no Trait. Every option continues the story, none removes content, and
the two options of a way set the same flag value. A split is settled by `rpg-story`; the line for it never names who picked what.

| Crossroads | Flag | Way `a` (1) | Way `b` (2) | Trait option, way a | Trait option, way b |
|---|---|---|---|---|---|
| `ch4-c1` in `ch4-b2` | `trust` | "By the proper form" | "Straight to Thrift" | Wits: "Read the footnotes" | Brawn: "Bring a crate" |
| `ch4-c2` in `ch4-b3` | `logbook` | "File it with Clove" | "Take it along" | Finesse: "Mend the spine" | Heart: "Ask what it wants" |
| `ch5-c1` in `ch5-b2` | `heard-sorrel` | "Hear Sorrel out" | "Decline, kindly" | Heart: "Ask how they are" | Wits: "Query the leaflet" |
| `ch5-c2` in `ch5-b3` | `told` | "Tell our own house" | "Bring them both up" | Finesse: "Show the glass" | Brawn: "Lift them both up" |
| `ch6-c1` in `ch6-b2` | `stayed` | "One more day" | "Follow the current" | Heart: "Learn the songs" | Finesse: "Float a cork on it" |

---

## 5. Data model

The pack creates **no collections and writes no documents**. Everything below is written by `rpg-save` on
behalf of the feature playing the content. The pack's obligation is that the ids and flags it declares are
stable forever (save safety rule 3).

### 5.1 What the content causes to be stored

| Document (owner `rpg-save`) | Caused by | Write mode |
|---|---|---|
| `rpg-save.flags/{chapterId}` | every `set` and every `give` with flags | merge, larger value wins |
| `rpg-save.quests/{questId}` | the 15 side errands (6.3) | per `rpg.questStep` |
| `rpg-save.codex/…` | settling a Loose End or a Snarl; logbook pages (6.8) | count, or first write wins |
| `rpg-save.yarn/{id}` | each scene's `yarn` line; chapter events | append only |
| `rpg-save.seals/…` | Crossroads, pull ends, toasts, lodger picks | courtesy seal (not private) |
| `rpg-save.runs/{runId}`, `rpg-story.pages/…` | every encounter and scene | compare-and-set by the playing feature |
| `rpg-save.items/{uid}` | loot tables; the Twin pair granted when a Snarl is first settled | idempotent by run id |

Private documents: none. Realtime channel traffic: none.

### 5.2 Flags (complete list; the content suite checks each is both written and read)

Flags are chapter-local. That a chapter is tied is read as the derived `sys-tied-chN`, never written here.

| Chapter | Flag | Values | Written by | Read by |
|---|---|---|---|---|
| each | `arrived` | 1 | `chN-b1` | `requires` of the chapter's first three errands |
| 4 | `trust` | 1 by the form, 2 straight to Thrift | `ch4-c1` | the opening line of `ch4-q-due-back` and of `ch4-q-shelf-help`; one line in `ch4-b3` |
| 4 | `logbook` | 1 filed, 2 taken along | `ch4-c2` | whose footnote stands under logbook page 3 in `ch4-b4` (Clove or Thrift); `ch4-tend-2` |
| 4 | `short-glue`, `short-string` | 1 | mixed bands of `ch4-n-shelf-life`, `ch4-n-door-formerly` | Barnaby inserts (6.4) |
| 4 | `barnaby-glue`, `barnaby-string` | 1 | Barnaby inserts | the same inserts (`unset`, so each plays once) |
| 4 | `spoon` | 1 sailed, 2 stayed | `ch4-q-spoon` | `ch4-fest`; `ch4-tend-3` |
| 5 | `heard-sorrel` | 1 heard out, 2 declined | `ch5-c1` | two extra Sorrel lines in `ch5-b3`; the opening of `ch5-q-leaflet-drop` |
| 5 | `told` | 1 each told their own house, 2 brought both up | `ch5-c2` | the first line of `ch5-b4`; one line in `ch5-fest` |
| 5 | `short-towels`, `short-kindling`, `barnaby-towels`, `barnaby-kindling` | 1 | mixed bands of `ch5-n-towel-diplomacy`, `ch5-n-steam-room`; inserts | Barnaby inserts |
| 5 | `blanket` | 1 Saffron owned up, 2 Juniper did, 3 both at once | `ch5-q-warm-regards` | `ch5-tend-1` |
| 6 | `stayed` | 1 one more day, 2 follow the current | `ch6-c1` | the vignette `ch6-camp-day-off` on 1; one line in `ch6-b3` either way |
| 6 | `pace` | 1 a knot a day, 2 long weekends, 3 as the wind says | `ch6-c2` | Gale's closing line in `ch6-b4`; `ch6-tend-1` |
| 6 | `short-oar`, `short-jar`, `barnaby-oar`, `barnaby-jar` | 1 | mixed bands of `ch6-n-rowing-club`, `ch6-n-kite`; inserts | Barnaby inserts |
| 6 | `fourth-song` | 1 | `ch6-q-second-verse` | `ch6-fest`; `ch6-tend-2` |

### 5.3 Size

At most 40 KB gzipped a chapter and 100 KB for the pack; no single scene over 3 KB raw.

---

## 6. Content needed

Voice, naming and banned words: overview section 8. Additional pack rules: lines at most 220 characters,
names at most 22, option labels at most 18; hero names only through `{a}` and `{b}`; no pronouns for heroes;
player-facing copy calls people who move into the Ropewalk **lodgers**, never the banned word; the word for
things losing their identity is "lose track of", "come unbound" or "forget", never the banned past tense.

### 6.1 Quantities

| Content | Per chapter | Pack total |
|---|---|---|
| Region, condition, trader | 1, 1, 1 | 3, 3, 3 |
| Loose Ends; Snarl; Snarl moves; pull | 2; 1; 3 (chapter 6: 2) | 6; 3; 8; 3 |
| Encounters | 8 untangling, 3 knotty, 1 Snarl | 36 |
| Beat scenes; trailhead vignette; festival | 4; 1; 1 | 12; 3; 3 |
| Crossroads | 2 | 6 |
| Node scenes | 8 | 24 |
| Errands; errand scenes | 5; 5 to 7 | 15; about 18 |
| Tending scenes | 3 | 9 |
| Camp; vignettes; lodger vignettes | 1; 6 (+1 in chapter 6); 3 | 3; 19; 9 |
| Banter exchanges, in one set per chapter | 8 | 24 |
| Item bases, of which Twin halves; `TwinDef`s | 8, 2; 1 | 24, 6; 3 |
| Loot tables | 3 | 9 |
| Local cast | 4 or 5 | 13 |
| Logbook pages | 3 in chapter 4, then 2 | 7 |
| Regroup lines; hints for the Snarl | 4; 3 | 12; 9 |
| Kettle prompts (Sparks and Embers only) | 3 | 9 |

About 69 scenes and 5,000 to 6,000 words a chapter. Regroup is lines, not scenes: `chapter.regroup = { lines, hints:
{ 'chN-enc-snarl': [three hints, in order of attempts] } }`. The `yarn` line sits on each scene.

### 6.2 Cast

Core cast used (ids from `CORE_IDS.npcs`): Marigold Bilge, Dabble, Fray, Barnaby Crank, Oona Tack, Captain
Sorrel Quay, plus `narrator`. Local cast (new `NpcDef`s; first name a plant or weather, surname a boat or
rope word):

| Chapter | id | Who | One exaggerated trait | Secret |
|---|---|---|---|---|
| 4 | `ch4-clove` | **Clove Fathom.** Hermit crab; Head of Accessions for the Tidy | Reads labels aloud, the one on the shell included: "Clove Fathom, archivist, one." | Drawer 1 holds a chipped mug that has never been used |
| 4 | `ch4-thrift` | **Thrift Halyard.** Gull; boss of the Pickings | Is already using whatever you just put down | Has kept one catalog card under a wing for thirty years |
| 4 | `ch4-bracken` | **Bracken Rowlock.** Junior hermit crab archivist | Filed under Miscellaneous and thrilled about it | Has read everything; quotes none of it right |
| 4 | `ch4-teasel` | **Teasel Luff.** Junior gull salvager | Prices everything in "goes" ("that has two more goes in it") | Collects, secretly. Bottle tops |
| 4 | `ch4-spoon` | **The Spoon.** A spoon that believes it is a boat | Nautical vocabulary, all slightly off | Is a very good spoon |
| 5 | `ch5-saffron` | **Saffron Thwart.** Newt; keeper of the Simmer bathhouse | Scores everything out of ten, aloud | Still makes tea for two every morning |
| 5 | `ch5-juniper` | **Juniper Keel.** Newt; keeper of the Steep bathhouse | Never names the rival: "the establishment opposite" | Knitted the blanket |
| 5 | `ch5-basil` | **Basil Thimble.** Elderly newt; has bathed at both houses on alternate days for forty years | Refuses, cheerfully, to pick a side | Knows exactly who dammed what |
| 5 | `ch5-ash` | **Ash Ratline.** Apprentice glassblower | Everything made comes out as a bottle | The bottles are lovely |
| 6 | `ch6-gale` | **Gale Painter.** Sea turtle; harbormaster of the Standstill | Announces arrivals and departures daily: "None. None." | Keeps a blank page headed Departures, just in case |
| 6 | `ch6-barley` | **Barley Sheet.** Cormorant; baker | Has baked the same loaf every day for years. It is excellent | Has a second recipe, never tried |
| 6 | `ch6-breeze` | **Breeze Lanyard.** Young tern, born here | Believes wind is a tall tale told by visitors | Has a kite |
| 6 | `ch6-figurehead` | **The Figurehead.** A ship's carved heron figurehead | Has faced the same horizon for forty years and narrates it | Would like, once, to see the other one |

Recurring-cast duties in this pack:

- **Marigold thaws**, one step per chapter, always in Beat 1, always denied. Chapter 4: four mugs on the
  Ropewalk shelf where there were two ("Stocktake. We had spares. Do not read anything into crockery.").
  Chapter 5: the new mugs have the heroes' initials chalked underneath ("For the inventory."). Chapter 6: she
  has baked for the road, the Ropewalk is for once not out of biscuits, they are dreadful, and she says: "Come
  back in one piece. Two pieces. You know what I mean. Off you go."
- **Barnaby turns up** wherever the heroes are short of something (6.4). His shop is a different shell each
  region: a card-index drawer at Ledger Shoals, a glass fishing float at Emberglass, a ship's bell at the Becalm.
- **Sorrel**: a leaflet and one line in chapter 4; the history scene in chapter 5 (6.5); one unguarded line at
  the Becalm festival. Sorrel is never fought and never wrong about how heavy a line is.
- **Fray** is wordless. Fray's lines are stage directions in brackets.
- **Hale and Hartley** appear only as handwriting. Both sign "H." and nobody can tell which wrote which.

### 6.3 Chapter outlines

Each row is a scene the builder writes in full. Ids are final.

**Chapter 4 — A Place for Everything (Ledger Shoals).** Expedition titles: Accessions, The Wet Stacks,
Cross-References, The Card Room.

| id | Title | What happens |
|---|---|---|
| `ch4-b1` | Filed Under: Help | Four mugs. Oona docks sideways on purpose. A signpost thinks it is a hat stand. Clove catalogs the heroes ("Tenders, two, matching") and explains: without a card, a thing loses track of what it is. Teaches Unbound in one line. Fray gets a label and is delighted. |
| `ch4-b2` | Finders, Users | The Pickings are rafting on an archive door. Each side blames the other for the unbinding: hoarders, says Thrift; looters, says Clove. **Crossroads 1** `ch4-c1`: take the Tidy's request to the Pickings by the proper form, or go straight to Thrift with a favor. Sets `trust`. |
| `ch4-v3` | (trailhead) | The tunnels between archive and salvage yard. Every third shelf has a gap the shape of something useful. |
| `ch4-b3` | See Also | Every catalog card ends "See also:" and points at something the Pickings took and used. The catalog was never a list of things; it was a list of what things are for. Nothing in the archive has been used in years, so it came unbound; nothing in the yard has a card, so it is losing track too. The heroes find the old Tender pair's logbook holding a door open, catalogued as "Doorstop, one". The codex opens (pages `ch4-hh-1..3`). **Crossroads 2** `ch4-c2`: file the logbook with the Tidy, or take it along. Sets `logbook`. |
| `ch4-b4` | Filed Under: Friend | After the Misfile: the pull, the Mooring re-tied, the line lights. Clove drinks from the mug. Thrift's card goes back in the drawer it came from. |
| `ch4-fest` | The Filing Party | The Tidy lend things out for the first time; there is a form; the form is one line long. Toast, star, lodger (`ch4-bunk`: Bracken Rowlock, Teasel Luff, the Spoon). |

Node scenes, in pool order (Trait, difficulty; the first number is only the expedition it suits best): `ch4-n-shelf-life` (1, Wits, 1) jars that have lost track of
their contents, relabel by sniffing; `ch4-n-high-shelf` (1, Brawn, 1) one of you is the ladder;
`ch4-n-quiet-room` (2, Finesse, 2) settle an alarm before it goes off in the reading room; `ch4-n-door-formerly`
(2, Finesse, 1) steer a homesick door; `ch4-n-misc` (3, Wits, 0) the Miscellaneous drawer has got out, herd it;
`ch4-n-salvage-rights` (3, Heart, 2) one crate, two claims, arbitrate; `ch4-n-nap-bridge` (4, Brawn, 2) a
footbridge believes it is a nap, hold it steady and cross; `ch4-n-the-fine` (4, Heart, 1) talk Bracken down from
a fine calculated to eleven decimal places.

Camps: `ch4-camp-1` a reading alcove, bedrolls shelved under B; `ch4-camp-2` the returns desk, nothing has been
returned; `ch4-camp-3` a dry landing above the Wet Stacks, fish reading over your shoulder; `ch4-camp-4` the
salvage yard, everything around the fire is doing a second job; `ch4-camp-5` a card drawer big enough to sleep
in, labelled Tenders, two; `ch4-camp-6` the roof, the whole archive below with its lights on.

Side errands: `ch4-q-spoon` The Spoon Who Would Be Boat (help it reach the sea or talk it round; both are fine;
sets `spoon`); `ch4-q-due-back` Due Back (return a book sixty-one years late and negotiate); `ch4-q-see-also`
See Also (pair job: one partner finds the thing, the other finds its card); `ch4-q-shelf-help` Shelf Help
(the Pickings need a shelf, the Tidy need a thing mended; trade the favors); `ch4-q-lost-property` Lost
Property, Self (Bracken's own label has come off, and Bracken is no longer certain about Bracken).

Tending: `ch4-tend-1` Reading Room Hours (the reading room has opening hours and a tea urn); `ch4-tend-2` On
Loan (the logbook's desk, or its absence, depending on `logbook`); `ch4-tend-3` Small Craft Warning (the Spoon,
wherever it ended up).

**Chapter 5 — Lukewarm (Emberglass Springs).** Expedition titles: The Lower Pools, Glassblowers Row,
The Vents, Between the Houses.

| id | Title | What happens |
|---|---|---|
| `ch5-b1` | Tepid Welcome | The mugs have initials. The famous springs are the temperature of a polite handshake. Two bathhouses face each other across the main pool and both owners greet the heroes at once with rival towels. Sorrel is already here with a leaflet: one vent each, no sharing, no upkeep. |
| `ch5-b2` | Two Towels | Each house claims one Tender: hero `a` lodges at the Simmer with Saffron, hero `b` at the Steep with Juniper, and each hears one side. The two accounts are word for word the same with the names swapped. **Crossroads 1** `ch5-c1`: hear Sorrel's offer to separate the plumbing, or decline with thanks. Sets `heard-sorrel`. |
| `ch5-v3` | (trailhead) | The path up to the vents. Two sets of small wet footprints, one from each house, both trying not to be seen. |
| `ch5-b3` | The Dam and the Other Dam | Each owner quietly dammed a vent to get ahead. Between them the two dams stop the water mixing, so both pools went lukewarm. Both dams are built of the same blue glass: halves of things the two made together. Sorrel, passing, ties off a loose valve with a perfect Tender's hitch without thinking, and says a little about holding one end of a line for a year (6.5). **Crossroads 2** `ch5-c2`: each tell your own house, or bring both owners up to the vents. Sets `told`. |
| `ch5-b4` | Warm Regards | After the Cold Shoulder: the pull, the Mooring, the line. The owners discover they gave the same instructions. Neither apologizes. Saffron scores the water nine out of ten and Juniper says "the establishment opposite has a point". |
| `ch5-fest` | Opening Night, Again | Both bathhouses hold the festival, in the pool between them, so nobody has to pick. Toast, star, lodger (`ch5-bunk`: Basil Thimble, Ash Ratline, a settled warm front). |

Node scenes: `ch5-n-towel-diplomacy` (1, Heart, 1); `ch5-n-blown-glass` (1, Finesse, 2) two breaths at the same
pace on one pipe; `ch5-n-cold-feet` (2, Heart, 0) a Dawdle is sitting in the path and cannot be hurried, so sit
with it; `ch5-n-thermometer` (2, Wits, 1) two thermometers disagree and one rounds up; `ch5-n-steam-room` (3,
Brawn, 1) an unattended boiler; `ch5-n-the-queue` (3, Wits, 2) Basil's alternate days have got out of step;
`ch5-n-pumice` (4, Brawn, 2) a boulder across the vent path; `ch5-n-glass-eye` (4, Finesse, 1) fetch a
half-finished bowl off a cooling rack without anyone from the other house seeing who made it.

Camps: `ch5-camp-1` both heroes up to their chins in water that is nearly warm; `ch5-camp-2` the glass kilns,
banked for the night; `ch5-camp-3` a black-sand beach, the kettle sulking; `ch5-camp-4` the Simmer's back room
(lines for `a`); `ch5-camp-5` the Steep's back room (lines for `b`); `ch5-camp-6` the vents, where it is
actually hot.

Side errands: `ch5-q-warm-regards` Warm Regards (a blanket goes back and forth between the houses until someone
admits to knitting it; sets `blanket`); `ch5-q-leaflet-drop` Leaflet Drop (Sorrel's leaflets have typos and the
heroes are asked, stiffly, to proofread); `ch5-q-half-a-recipe` Half a Recipe (pair job: each owner holds half
of the bath-salt recipe; one partner collects each half); `ch5-q-lost-steam` Lost Steam (a small Squall wants
somewhere to sulk in peace); `ch5-q-second-opinion` Second Opinion (Ash wants an honest word about the bottles).

Tending: `ch5-tend-1` A Proper Soak (the rest stop the chapter earns; text varies with `blanket`);
`ch5-tend-2` Joint Venture (one sign over both doors, argued about); `ch5-tend-3` Bottle Garden (Ash's bottles,
now sold as bottles).

**Chapter 6 — Going in Circles (The Becalm).** Expedition titles: The Outer Ring, Standstill Proper,
The Long Way Round, The Middle of It.

| id | Title | What happens |
|---|---|---|
| `ch6-b1` | Flat Calm | Marigold's biscuits. No wind, so Oona cannot bring the ferry in and the heroes row. A town made of ships moored hull to hull. Gale logs them: "Arrivals: two. First this decade. Departures: none." Everyone is kind. Nothing is wrong. |
| `ch6-b2` | Same Again | The heroes settle in and it is lovely: Barley's loaf, the evening concert of the same three songs, a berth with a view. Lines from Beat 1 come round again, word for word, and nobody remarks on it. **Crossroads 1** `ch6-c1`: Gale offers the berth "for as long as you like". One more day, or go and look at the current. Sets `stayed`. Choosing one more day plays `ch6-camp-day-off` and costs nothing. |
| `ch6-v3` | (trailhead) | Following the current. It is an easy walk. Fray keeps getting ahead and arriving from the other direction. |
| `ch6-b3` | The Long Way Round | The current has not stopped. It goes round in a perfect, comfortable circle, and after a day and a half of following it the heroes arrive at a berth with two bedrolls in it, and the bedrolls are theirs. The tangle at the middle of the Becalm is made of their own good days. Nobody here is wrong to like it. The only trouble is that a line which never leaves the loop goes slack at the far end. |
| `ch6-b4` | Round and On | After the Rut: the pull, the Mooring, the line. The circle becomes a spiral; the town stays exactly where it is and things can come and go. Gale writes on the blank page: "Departures: two. Arrivals: expected." Then, for the log, **Crossroads 2** `ch6-c2`: "And you two. What is your pace?" Sets `pace`. |
| `ch6-fest` | Tuesday, With Additions | The usual concert, with a fourth song if `fourth-song` is set and an attempt at one if not. Barley bakes the same loaf. It is still excellent. Toast, star, lodger (`ch6-bunk`: Breeze Lanyard, Barley Sheet, the Figurehead). |

Node scenes: `ch6-n-tuesday` (1, Heart, 1) it is Tuesday again and you are asked to judge the concert;
`ch6-n-the-usual` (1, Wits, 0) order something else at the bakery without anyone minding;
`ch6-n-rowing-club` (2, Brawn, 1) they row in a circle on purpose, join in;
`ch6-n-weather-report` (2, Wits, 2) show Breeze what wind is with what you have in your kitbag;
`ch6-n-one-way-wheel` (3, Finesse, 2) a ship's wheel that only turns one way;
`ch6-n-figurehead` (3, Brawn, 2) turn the Figurehead round, gently, to see the other horizon;
`ch6-n-sitting-out` (4, Heart, 1) a check where the scene first offers a `choice` to simply wait, and waiting
leads straight to the clean branch; `ch6-n-kite` (4, Finesse, 1) Breeze's kite, a jar, and one small breeze.

Camps: `ch6-camp-1` no wind, the fire burns straight up; `ch6-camp-2` the same berth as last time, by choice;
`ch6-camp-3` a deck with forty years of other people's deck chairs; `ch6-camp-4` the bakery roof, warm from
below; `ch6-camp-5` the outer ring, where you can see the water not moving; `ch6-camp-6` the middle of it;
bonus `ch6-camp-day-off` a whole day in which nothing happens and it is the best day of the trip.

Side errands: `ch6-q-a-good-story` A Good Story (pair job: Barnaby has an oar and wants a story for it; each
partner's hero tells half); `ch6-q-long-way-round` The Long Way Round (take the slow way; nothing happens;
choice-only, no check, full reward); `ch6-q-second-verse` Second Verse (teach the band a fourth song; sets
`fourth-song`); `ch6-q-wind-small-one` Wind, Small, One (catch a breeze in a jar for Breeze);
`ch6-q-departures-one` Departures: One (a nervous dinghy would like to leave and come back).

Tending: `ch6-tend-1` Arrivals (a visiting boat; Gale is thrilled, calmly); `ch6-tend-2` Fourth Song
(the band's repertoire, as it now stands); `ch6-tend-3` The Other Loaf (Barley has tried the second recipe).

### 6.4 Barnaby inserts

A Barnaby insert is two lines and a `give`, all three with `if: [{ flag: 'short-x', op: 'set' }, { flag: 'barnaby-x', op: 'unset' }]`; the
`give` sets `barnaby-x` and hands over 2 of the region's first material. Six in the pack, two per chapter. Each is placed at the
top of three scenes that open a later run: `chN-v3`, `chN-b3` and `chN-tend-1`. So it is met once, at the first of them after the
scene that ran short, and a couple whose `mixed` never came up simply does not meet it.

The trader node is always Barnaby: one `TraderDef` `chN-trader` per chapter with its shell (6.2), four greetings and **three rows**:
one regional item (`large`, limit 1) and a bundle of 3 of each of the region's two materials (`small`, limit 2). With fewer than
four rows `rpg-expedition` adds the fourth itself, a bundle of the material the party is shortest of, and Barnaby has a
line for it: "You are short of this. I could tell from the way you walked in."

### 6.5 Two scenes with special duties

**Sorrel's history (inside `ch5-b3`).** Plain register, no jokes inside it, eight beats at most, no lesson
drawn. Sorrel reveals only this: once half of a Tender pair; the partner retired; Sorrel held the line alone
for a year. Not revealed: the partner's name, any link to Hale and Hartley, any change of heart. If
`heard-sorrel` is 1, two extra lines make it slightly warmer.

**The pace (inside `ch6-b4`, Crossroads `ch6-c2`, after the pull).** Options: "A knot a day" (`pace` 1), "Long weekends"
(`pace` 2), "As the wind says" (`pace` 3). Gale writes the answer in the log either way and reads it back
with approval; no option is better, worse, or commented on. In Sync line: "Gale writes it once. 'Same
answer. Saves ink.'" Split line: "Gale writes both down and draws a small ferry between them." A split is
settled by the ordinary Crossroads rule. It is a question in a story and **changes no setting**: the closing line always says
that the real one can be changed whenever they like ("The log has an eraser. It is the most used thing on this desk."), and
the Adventure's settings hold the pace switch.

### 6.6 Original examples

**A. Beat scene, complete** (`ch4-b1`):

```ts
scene('ch4-b1', 'Filed Under: Help', { regionId: 'ledger-shoals', kind: 'beat', est: 110,
  alt: 'A half-sunk archive with its lights on.',
  yarn: 'We have come to Ledger Shoals, where everything has a label except, lately, everything.' }, {
  start: [
    line('narrator', 'The Ropewalk, early. There are four mugs on the shelf. There have always been two.'),
    line('marigold-bilge', 'Stocktake. We had spares. Do not read anything into crockery.'),
    line('marigold-bilge', 'Ledger Shoals. The Tidy keep one of everything there, labelled. Lately the labels are coming off.'),
    line('dabble', 'I have written that down as "the tables are coming off". Is that worse?'),
    banter('ch4-banter'),
    line('narrator', 'Captain Oona Tack brings the ferry in sideways, on purpose, and nobody can prove otherwise.'),
    line('narrator', 'The archive stands half in the sea. On the jetty, a signpost is fairly sure it is a hat stand.'),
    line('ch4-clove', 'Tenders, two, matching. Condition: travel-worn. I am Clove Fathom, archivist, one.'),
    line('ch4-clove', 'The catalog has come unbound. Without a card, a thing loses track of what it is. That spoon believes it is a boat.'),
    spotlight('wits', 3, '{hero} notices the spoon has a small, hopeful sail.'),
    choice('ask', 'alternate', [opt('cards', 'Ask about the cards', 'cards'), opt('spoon', 'Ask about the spoon', 'spoon')]),
  ],
  cards: [line('ch4-clove', 'Forty thousand cards. Each one says what a thing is and, underneath, something else. I have never read the underneath.'), goto('join')],
  spoon: [line('ch4-spoon', 'Permission to come alongside. I am told I draw very little water.'), goto('join')],
  join: [
    line('ch4-clove', 'Labels do not stick here, at present. Whatever you put on a thing, put it on quickly, and have the other one of you use it.'),
    line('fray', '(Fray has been labelled. The label reads "String, enthusiastic". Fray is delighted.)'),
    give({ flags: { arrived: 1 } }),
  ],
});
```

**B. Node scene with a check, complete** (`ch4-n-high-shelf`):

```ts
scene('ch4-n-high-shelf', 'High Shelf', { regionId: 'ledger-shoals', kind: 'node', est: 60, alt: 'A very tall shelf and a very short ladder.',
  yarn: 'One of the heroes was a ladder today. I am not to say which.' }, {
  start: [
    line('narrator', 'Top shelf, far end: a box marked "Open in case of two Tenders". The ladder is catalogued as Ladder, decorative.'),
    line('ch4-bracken', 'It is load-bearing in the sense that it bears looking at.'),
    line('narrator', 'One of you could be the ladder.'),
    check('reach', 'brawn', 1, { setback: 'over', mixed: 'dust', clean: 'down', flourish: 'note' }),
  ],
  over: [line('narrator', 'You both go over, slowly, like a decision being reversed. The box lands on top of you. It is open now.'),
    give({ mats: { 'weathered-plank': 1 } }), goto('end')],
  dust: [line('narrator', 'The box comes down. So does a decade of dust, and a label that sticks to {a}. It says Shelf.'),
    give({ mats: { 'tumbled-glass': 1 } }), goto('end')],
  down: [line('narrator', 'Up, reach, down. {a} and {b} do not discuss who was the ladder. It was a good ladder.'),
    give({ mats: { 'tumbled-glass': 2 } }), goto('end')],
  note: [line('narrator', 'Inside, under the glass: a note in two hands. "Well reached. H. and H."'),
    give({ mats: { 'tumbled-glass': 2 }, loot: [{ tableId: 'ch4-loot-cache', level: 14 }] }), goto('end')],
  end: [line('ch4-bracken', 'I will update the card. Ladder, decorative; Tenders, structural.')],
});
```

**C. Crossroads** (`ch4-c2`, inside `ch4-b3`):

```ts
line('narrator', 'The last page is not written on. It could go in a drawer, where it would be safe, or in a bag, where it would be read.'),
crossroads('ch4-c2', [
  opt('a', 'File it with Clove', 'kept', { way: 'a', set: [['logbook', 1]] }),
  opt('b', 'Take it along', 'used', { way: 'b', set: [['logbook', 2]] }),
  opt('finesse', 'Mend the spine', 'mend', { way: 'a', needs: { trait: 'finesse', atLeast: 2 }, set: [['logbook', 1]] }),
  opt('heart', 'Ask what it wants', 'asked', { way: 'b', needs: { trait: 'heart', atLeast: 2 }, set: [['logbook', 2]] }),
]),
// mend: 'Four stitches, very small. The book sits up straighter.' then goto kept
// asked: 'It falls open at the empty page, twice. You take the point.' then goto used
// kept: Clove, 'Logbook, one. Filed under: in use. That is a new drawer. I had to make it.'
// used: Thrift, 'Good. A book wants reading. I have already started the margins for you.'
```

`rpg-story` owns the In Sync and split lines. The pack may offer its own in `lines['ch4-c2-insync']` and `lines['ch4-c2-split']`, for example
"You each said it at the same moment, and then each pretended you had not." and "Two good answers. The current takes the
book gently one way; the next call goes the other."

**D. Camp vignette and banter** (`ch4-camp-5`, an exchange of `ch4-banter`):

- Vignette: "Camp is a card drawer big enough to sleep in. Somebody has labelled it. Tenders, two."
- Lodger vignette (`withGuest: 'ch4-bracken'`): "Bracken has catalogued the fire as Fire, ours, and looks ready to defend it."
- Banter: `a` "The kettle has a label now. It says Kettle, ours." / `b` "It is not wrong." / `a` "It also
  labelled the tea. And the steam." / `b` "What did it put on us?" / `a` "Tenders, two. See also: each other."
- With `a` wry, a second exchange with the last line swapped: "Tenders, two. Handle with tea."

**E. Side errand, pair job** (`ch4-q-see-also`):

```ts
{ id: 'ch4-q-see-also', chapterId: 'ch4', title: 'See Also', giver: 'ch4-clove', requires: [{ flag: 'arrived', op: 'set' }],
  steps: [
    { id: 'find', text: 'One of you finds the lamp that thinks it is a jar. One of you finds its card.', goal: { k: 'both', act: 'ch4-see-also' } },
    { id: 'match', text: 'Introduce them.', by: 'either', goal: { k: 'run', kind: 'scene', defId: 'ch4-q-see-also-match' } },
  ],
  give: { xp: 30, mats: { 'tumbled-glass': 3 } } }
```

The match scene ends: narrator, "The card is read aloud. The jar stands up straighter, clears its throat, and
is a lamp."

**F. More lines, one per content type**

1. Snarl phase line, the Misfile: "File under: {b}. No. File under: {a}, see {b}."
2. Snarl phase line, the Cold Shoulder, phase 3: "Both sides are dripping. Neither will admit to going first."
3. Snarl phase line, the Rut, phase 2: "Round again. The Encore hums along. It knows this one."
4. Regroup line, the Becalm: "You sit down by the Kettle. The Rut goes past. It waves." Hint: "The Encore has seen that move. Let the
   other one of you go next, with something different."
5. Hint, the Misfile: "Each of you has a pile. When the lines change, so do the piles."
6. Hint, the Cold Shoulder: "At the end, both sides want to thaw in the same round. Pin the Untying Signal."
7. Item text, Expired Library Card: "Expired during a previous administration. Still gets you in. Nobody
   has the heart."
8. Yarn, Dabble, chapter 4 tied: "The heroes argued with a drawer, and I am told the drawer started it."
9. Yarn, Dabble, chapter 6: "Day 3 at the Becalm. Or day 2 again. The bread was excellent both times."
10. Logbook page 3: "Every line we have walked is tied to another, and that one to another. We
    followed it back once, most of the way. There is a first one. We are not saying where. It likes its
    privacy. H. and H."
11. Sorrel, at the vents: "I held a line for a year, after. One end. You would be surprised how long a
    person can." Then: "And then you start to think the weight is the line's doing. So. Leaflets."
12. Gale, on arrival: "Arrivals: two. Departures: none. That is the news. It is good news. It is the
    same news."
13. Barley: "Same loaf as yesterday. I got it right one spring and saw no reason to stop."
14. Barnaby insert, `short-oar`: "You appear to be one oar short. I am one oar long. Funny old sea." Then:
    "No charge. I will put it on your tab. There is no tab."
15. Tending, `ch4-tend-1`: "The reading room has hours now. They are posted. Thrift is using the returns
    desk as a returns desk and looks faintly scandalized."
16. Kettle prompts: Sparks, Ledger Shoals: "If today were filed under one word, which word?" Embers,
    Emberglass: "Who warmed you up this week, and how?" Embers, the Becalm: "Which of our routines would
    you keep exactly as it is? And which would you swap, once, to see?"

### 6.7 Kettle prompts

Nine prompts through `definePrompts`, tagged with their region: two Sparks and one Embers per chapter, no Deep
Coals. Every prompt obeys the overview's inclusive rules and asks for nothing that could be scored.

### 6.8 Logbook

Loose Ends and Snarls bring their own codex lines from their definitions. The pack adds seven **logbook pages**, granted as `codex`
ids in a `give` with their text in `lines` under the same id:

- `ch4-hh-1`, `-2`, `-3` in `ch4-b3`; `ch5-hh-4`, `-5` and `ch6-hh-6`, `-7` by the `flourish` band of two node scenes each (`ch5-n-blown-glass`,
  `ch5-n-the-queue`; `ch6-n-one-way-wheel`, `ch6-n-figurehead`), and again in that chapter's `b4`, so nobody misses one. Codex ids are
  granted once however often they are given.
- Each page is 2 to 4 sentences in two alternating hands. The pages may hint that all lines lead to one, and that the old pair
  "stopped writing in this somewhere cold". They never name the First Mooring's location or say what became of either H.

### 6.9 Items

Eight bases per chapter: six ordinary and one Twin pair. One stat line each and a pool of two **core** traits (`tr-…`) that a Fine or
better copy can roll; the pack never adds a trait. Tag `chN`. `minIlvl` is the chapter's first encounter level (14, 15, 17).

| id | Name | Slot | Stat | Trait pool | Text |
|---|---|---|---|---|---|
| `ch4-it-date-stamp` | Fast Date Stamp | Tool | power | Quick Hands, Good Barbs | "Stamps today's date. It is very sure about today." |
| `ch4-it-letter-opener` | Borrowed Letter Opener | Tool | power | Early Riser, Clean Release | "Due back. The slip does not say when." |
| `ch4-it-tab-cardigan` | Cardigan with Tabs | Garb | ward | Well Padded, Level Head | "Alphabetized by pocket." |
| `ch4-it-dust-jacket` | Dust Jacket | Garb | poise | Slow to Dry, Second Wind | "Mostly jacket. Some dust." |
| `ch4-it-bookmark` | Travelled Bookmark | Charm | poise | Patient, Knot Sense | "Has been further into most books than you have." |
| `ch4-it-library-card` | Expired Library Card | Memento | ward | Has Their Ear, Warm Manner | "Expired during a previous administration. Still gets you in. Nobody has the heart." |
| `ch4-it-bookend-left`, `ch4-it-bookend-right` | Left Bookend, Right Bookend | Charm | ward, power | Twin | "Leans right." / "Leans left. It works out." |
| `ch5-it-tact-tongs` | Tongs of Tact | Tool | power | Holds the Heat, Light Touch | "For handling hot things and warm subjects." |
| `ch5-it-breath-pipe` | Second Breath Pipe | Tool | poise | Bright Idea, Second Wind | "Everything it makes is a bottle. It has made its peace." |
| `ch5-it-towel` | Formerly Fluffy Towel | Garb | ward | Wrung Out, Shared Umbrella | "Seven out of ten. It used to be a nine." |
| `ch5-it-bathrobe` | Deep Pocket Bathrobe | Garb | poise | Early Riser, Toasty | "Contents: one biscuit, one other bathrobe." |
| `ch5-it-pumice` | Pumice of Persistence | Charm | power | Strong Back, Patient | "Smaller than when it started. Prouder, too." |
| `ch5-it-warm-stone` | Slightly Warm Stone | Memento | ward | Holds the Heat, Lends a Paw | "Somebody was just sitting here." |
| `ch5-it-tap-hot`, `ch5-it-tap-cold` | Hot Tap, Cold Tap | Memento | power, ward | Twin | "Labelled C." / "Labelled H. Nobody has mentioned it." |
| `ch6-it-oar` | Oar, Sold as Seen | Tool | power | Strong Back, Steadying Hand | "It has been seen. It is an oar." |
| `ch6-it-slippers` | Slippers of Staying | Garb | ward | Sturdy Sitter, Well Padded | "Point them at the door and they turn round." |
| `ch6-it-hat` | Hat for No Weather | Garb | poise | Level Head, Slow to Dry | "Rated for conditions that have not occurred." |
| `ch6-it-windsock` | Pocket Windsock | Charm | power | Quick Hands, Still Spinning | "Hopeful. Limp, but hopeful." |
| `ch6-it-timetable` | Thumbed Timetable | Memento | ward | Knot Sense, Point Taken | "One departure listed. It is in pencil." |
| `ch6-it-metronome` | Unhurried Metronome | Charm | poise | Patient, Good Company | "Keeps time. Is in no hurry to give it back." |
| `ch6-it-lantern-port`, `ch6-it-lantern-starboard` | Port Lantern, Starboard Lantern | Charm | power, ward | Twin | "Red. Says you are going the right way." / "Green. Agrees." |

**Twins** go in the pack's `twins` list as `TwinDef`s, with ordinary `Mod`s that hold while each partner wears one half:

| id | Halves | `mods` | Line |
|---|---|---|---|
| `ch4-tw-bookends` | the two Bookends | `[{ k: 'startTether', n: 1 }]` | "Both ends held up. You start with 1 Tether." |
| `ch5-tw-taps` | Hot Tap, Cold Tap | `[{ k: 'spliceCost', minus: 1, uses: 1 }]` | "Mixed just right. Your first Splice costs 1 Tether less." |
| `ch6-tw-lanterns` | the two Lanterns | `[{ k: 'startFocus', n: 1 }]` | "Passing lights. You both start with 1 more Focus." |

Halves are `keep: true` and never in a loot table: the first time a Snarl is settled each hero gets one (`a` the first listed), linked by
`twinOf`, a hero held by Fray included, once, with the key `twin.<chapterId>`. Each half is an ordinary item alone.

**Loot tables.** Untanglings and knotty nodes use core's `loot-untangle` and `loot-knotty` through their Loose Ends. The pack adds
(A and B are the region's materials: Ledger Shoals `weathered-plank`, `tumbled-glass`; Emberglass `tumbled-glass`, `spare-line`; the Becalm
`spare-line`, `weathered-plank`):

| Table | Rolls | Entries (weight) |
|---|---|---|
| `chN-loot-cache` | 1 | A 1 to 2 (35), B 1 to 2 (25), item tag `chN` 30, table `loot-mats-fine` 10 |
| `chN-loot-knotty` (the `lootTableId` of K1 to K3) | 1 | item tag `chN` 40, A 2 (30), B 2 (30) |
| `chN-loot-snarl` | 2 | table `loot-snarl` 60, item tag `chN` 40 |

No table, `give` or errand mentions Shells or Pearls.

---

## 7. Rewards, notifications, feed moments, stats

The pack calls no platform service. It supplies amounts inside Bundles (XP, materials, items, flags, codex)
and text; `rpg-save` and the features turn those into rewards, notices and feed posts.

| Moment | What the pack declares | Who acts on it |
|---|---|---|
| Untangling, knotty, Snarl | Loot table id; XP comes from the engine table (10, 20, 60) | `rpg.finishRun` |
| Node scene | `give` per band (4.7); XP 8 from the engine | `rpg.finishRun` |
| Side errand | `give.xp`: 15 one step, 20 two steps, 30 a pair job; materials | `rpg-quests` |
| Tending scene | 2 materials | `rpg.finishRun` |
| First Snarl settle | the Twin pair (6.9) | granted with key `twin.<chapterId>` |
| Tie-up | the line lights, star name, lodger pick | `rpg-story`, `rpg-lodge` |
| Pearls, Shells, Bond XP | nothing: only platform keys grant these | `rpgMoments` |

Text the pack supplies for platform moments, in the chapter's own fields:

- `chapter.feed`: `tied` (weight 3), for example "The line to Ledger Shoals is lit. {a} and {b} sorted
  it out, literally."; `snarl` (weight 2), "The Misfile has been filed. Under: settled."
- `chapter.together`, the Together card's invitation for `crossroads`, `snarl` and `tieup`: always an invitation,
  never a debt, never a time. "The Misfile will keep. It is ready when you both are." "Two valves, two
  Tenders. One of them is yours." "The Rut is going nowhere. That is rather the point."
- `chapter.recap`: three lines in Dabble's voice for the top of the next chapter.

Stats and notifications: none of its own.

---

## 8. Juice and delight

Content-side hooks only; the features animate them, and each reads as finished if they do not.

- **Name cards** over the heroes in the Misfile fight, in catalog-card style, flipping with a paper snap when the piles
  change owners. The drawer's lines use the wrong hero's name on purpose (`{b}` when pointing at `a`).
- **Two rows of icicles** for the Cold Shoulder, one per side, that become drips as Knots slip.
- **The same intent, every round,** for the Rut's first phase. Its loop wobbles out of round a little more at each phase, until
  the third is nearly a spiral.
- **Crossed wires at the pulls.** Each end holds what the other needs, so at every tie-up the two of you are briefly shouting tide
  tables, water rates or dance steps at each other.
- **Fray**: one bracketed stage direction in every beat scene and every festival; Fray gets labelled in
  chapter 4, steams gently in chapter 5, and in chapter 6 keeps arriving from the opposite direction.
- **Mugs**: the Ropewalk shelf count rises in the chapter 4 opening and is never explained.
- **Callbacks**: `ch6-b2` deliberately repeats four lines from `ch6-b1`, unchanged. The repeat is the joke; nobody in the scene
  points at it. (Give each repeat a `lint-allow.json` entry if the suite flags duplicates.)

---

## 9. Accessibility and settings

- Every Snarl rule is readable without color or motion: Keep and Use piles have glyphs and words; East and
  West are named and placed left and right; every Knot names its owner.
- No timed input anywhere in the pack. Pull steps have no clock. The `fuse` countdown counts rounds, not seconds.
- Reading load: lines at most 220 characters; scenes advance beat by beat; every scene is stored for re-reading.
- Text never relies on a pun to hold information a player needs; hints are literal.
- Names are sayable at first sight and contain no apostrophes.
- Settings: none of its own. Campaign tuning (gentler, standard, knottier) works only through the engine.
- Content safety: PG; no alcohol, religion, money worries, family structure or body references; the bathhouse
  chapter describes water, steam and towels and nothing else.

---

## 10. Acceptance checklist

1. `src/kits/rpg-pack-midwaters/index.ts` default-exports a `ChapterPack[]` with chapter 4 first;
   `node scripts/check.mjs rpg-pack-midwaters` is clean.
2. `validateAll` over core plus these chapters returns no problem: shapes, unique ids, all references, flags both
   written and read, text lint, art ids. Every `lint-allow.json` entry has a reason and none is stale.
3. Every chapter loads **alone**: `buildIndex(core, [oneChapter])` resolves every reference.
4. Quantities match 6.1 for every chapter shipped (or the lean cut in 11.5, stated in the README). No core id is redefined.
5. `balanceGate` with 500 seeds is `ok` for all encounters at the authored level, and within 10 points of the band one level
   either side. Tangle weights equal the tables in 4.4; the composition and safety rules there hold.
6. Path parity: for each of chapter 4's eleven ordinary encounters, a party on Path 1 and on Path 2 of the same Callings differs
   by at most 8 points of settled rate and 1 median round, for at least six Calling pairs.
7. The Fray and Relay gates in 4.5 pass for all three Snarls. Across the seeds each Snarl shows at least one full untie
   and one landed wind-up in every phase, so the tests are not vacuous. Every wind-up can be untied by all 21 Calling pairs.
8. `mapGate` with 1,000 seeds per region and expedition uses no fallback; the three hand layouts pass `validateMap`.
9. Every pull puzzle has one right option, a `wrong` line for each other option, a clue shown only at the other end, and at most
   one puzzle is asked of each end in a step. In `ch6-pull` each end uses all three options once.
10. Every scene can be walked from `start` to its end through every option and every check band; no option set is ever empty.
11. The XP walk in 4.1 holds: main path only, always alone, reaches each Snarl at most 2 levels under it.
12. No copy contains a banned word from overview section 8 (including the lodger rule in 6); no hero pronouns; names within
    limits; no local shares a name with anyone in the other two packs.
13. Marigold's three thaw beats, six Barnaby inserts, Sorrel's history and the pace Crossroads are present and reachable.
14. Each chapter compiles to at most 40 KB gzipped.
15. **Two phones, Snarl** (run through `rpg-battle` and `rpg-story` once they exist; recorded in the README):
    A and B open `ch4-enc-snarl` together. In round 2 both phones show one Keep Knot under A's portrait and one Use Knot under
    B's. Each seals a move that leaves a mark; on reveal both Knots slip and the Stagger shows on both. After the phase turns,
    the cards have swapped.
16. **Two phones, apart:** B closes the app. A seals a Relay volley and sees "It is ready when you both are" with no time on it.
    B opens later, seals, and both phones show the same rounds. Then, with B marked Ashore, A continues at once with Fray, and
    Fray unties B's Knots.
17. **Two phones, pull:** A takes "The Pickings' heap", answers all three of that end's questions with the clues beside them, and
    leaves. B opens the tie-up later, picks one wrong answer (its line, no cost), finishes, and the line lights on both phones;
    each Kitbag holds one Bookend.

---

## 11. Build notes

### 11.1 Size and order

L: about 2,300 lines, almost all data, and 16,000 words. Build strictly in this order, shipping after each step:

1. `shared/` and **chapter 4 complete** (the must-have). Export `[ch4]`. Write `region`, `encounters` and `snarl` first and run the
   gates before any prose.
2. Chapter 5. Export `[ch4, ch5]`.
3. Chapter 6. Export `[ch4, ch5, ch6]`.

Never export a partial chapter.

### 11.2 Files

```
src/kits/rpg-pack-midwaters/
  index.ts              default export                                                (~10 lines)
  shared/art.ts         art(want) with fallbacks                                      (~40)
  shared/build.ts       the constructors in 3.3: pure functions returning plain data  (~140)
  ch4/index.ts          definePack call, plus the six lists of 3.2                    (~50)
  ch4/region.ts         RegionDef, condition, rules, fallbacks, expeditions, trader   (~100)
  ch4/encounters.ts     2 Loose Ends, 12 encounters                                   (~50)
  ch4/snarl.ts          SnarlDef, moves, pull                                         (~110)
  ch4/beats.ts          4 beat scenes, trailhead, festival                            (~200)
  ch4/nodes.ts          8 node scenes                                                 (~170)
  ch4/life.ts           camp, banter, 5 errands and their scenes, 3 Tending scenes    (~230)
  ch4/gear.ts           8 bases, Twin, 3 loot tables                                  (~60)
  ch4/text.ts           lines, regroup, feed, together, recap, logbook, prompts       (~80)
  ch5/…  ch6/…          the same nine files each
  content.test.ts       the shared suite and gates
  pack.test.ts          this pack's invariants (11.3)
  ids.lock.json  lint-allow.json  README.md
```

### 11.3 Pure-logic units and tests

| Test | Asserts |
|---|---|
| `art()` | returns `want` when listed, the fallback otherwise |
| builders | sections in order, `start` first; every deciding beat has an `id`; `crossroads` sets `together`; duplicate ids throw |
| encounters | weights, levels, shapes (two of each per chapter), composition and safety rules of 4.4 |
| pulls | checklist 9 |
| scenes | checklist 10; each hero slot speaks in every beat scene; the Trait and difficulty split of 4.7; labels at most 18 characters |
| flags | the table in 5.2 matches what the data writes and reads |
| text | pack-local deny list (overview list plus the lodger word), length limits, no `{hero}` outside spotlights |
| XP walk | checklist 11 |
| Snarls | checklist 7, with `startBattle`, `resolveRound`, `echoAction` |
| Path parity | checklist 6 |

### 11.4 What this pack leans on

| Need | State |
|---|---|
| `onPartnerCash`, `start`, `restUp`, `notInSnarl` (conditions); stock `adapts` ignores Fray; `KnotSlot.pile`, `sameRound`, `scale`; `PinDef.then`; pull `steps` | in `rpg-engine` 3.9, 3.12 and 3.16 |
| `SnarlDef.twist` for the three special rules | reserved, ignored in v1. The Knots in 4.5 are the shipped version |
| Six lists missing from `ChapterPackInput` | the spread in 3.2, until `rpg-content` adds them |
| Pick lists `ch4-bunk`, `ch5-bunk`, `ch6-bunk` | the same pattern as chapters 0 to 3 (`rpg-lodge` 4.6 also names older ids for these three; they no longer exist) |

### 11.5 v1 and later

**v1**: everything in sections 4 to 6 for chapter 4, then chapters 5 and 6 in order.

**Lean cut**, for chapters 5 and 6 only, if time runs out: 6 node scenes, 4 vignettes plus the lodger lines, 5 banter exchanges,
3 side errands, 2 Tending scenes, no Kettle prompts. Beats, Crossroads, Snarl, pull, festival, encounters and items are never cut.
List the ids left out in the README; they stay reserved.

**Later**: the three Snarl twists; Storied two-key recipes, one per region (a ribbon for the logbook, a mended two-spout pot, a
fourth song sheet); region errand destinations for the Ropewalk; a second Sorrel scene at the Becalm for couples who heard
Sorrel out; a knottier replay using `pools.knotty`; Deep Coals prompts behind the mutual switch.

### 11.6 Risks

- **Snarls running long.** Knots, Stagger and covers move the median; 4.5 says what to turn first. The Rut has a helper, which is why
  its Tangle starts at 80 percent.
- **Volume.** About 69 scenes a pack is the real cost. Ship chapter by chapter; use the lean cut.
- **Preachiness at the Becalm.** The town is not corrected, emptied or pitied. Review rule for chapter 6
  copy: no character says what the heroes learned; nobody describes the circle as a problem except as a fact
  about one slack line; the loaf stays excellent.

### 11.7 Changes

For anyone who built from an earlier version of this file:

1. Chapter ids are `ch4`, `ch5`, `ch6`, and every id starts with them (`ls-`, `es-`, `bc-` and the un-prefixed Snarl and Loose End ids are
   gone). Tending ids are `chN-tend-1` to `-3`; items, tables, encounters and Loose Ends have their kind in the id.
2. Section 3.3's assumed shapes are gone; everything uses `rpg-engine` 3.9 and 3.12. `MIDWATERS` is no longer exported.
3. Core's Tin Things, Dawdles and Reruns are used as they are. Six regional Loose Ends remain; Frosty Reception is now Lukewarm
   Front and Old Chestnut is dropped (the Deeps own both names).
4. 12 encounters a chapter instead of 25, with complete tables for all three chapters. Levels are 14 to 18 (they were 10 to 16, below
   where a couple really is after the Shallows).
5. The Snarls use ordinary Knots in v1; Keep and Use swap when the phase turns.
6. Pulls give each end the *other* end's clue. Three-by-three endings in "Out of Step" are gone.
7. Fillers, regroup scenes and per-node supply costs are gone; regroup is lines; Barnaby's inserts open later runs.
8. Items use core traits; Twins are `TwinDef`s. Crossroads have Trait options and `way`. `pace` value 0 is now 3.
9. Renamed people, because the Shallows and Deeps already have theirs: Bracken Rowlock (was Fennel Bowline), Thrift Halyard (was
   Bramble Halyard), Gale Painter (was Mallow Painter), Barley Sheet (was Clover Sheet).
