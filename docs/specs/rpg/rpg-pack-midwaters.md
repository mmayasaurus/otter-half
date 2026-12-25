# `rpg-pack-midwaters` — Pack: The Midwaters (chapters 4 to 6)

Kind: kit (content only) · Size: L · Priority: 2 · Depends on: `rpg-engine`, `rpg-content`
Path: `src/kits/rpg-pack-midwaters/` · Public entry: `index.ts` · No React, no SDK, no collections of its own.

Read with: `docs/specs/rpg/_overview.md` (vocabulary in 2.2, numbers in 2.4, pack contract in 5.2, tone in 8).
Where this spec and the overview disagree, the overview wins. Where this spec and the finished `rpg-engine` or
`rpg-content` specs disagree about a **type shape**, those specs win and the content here is mapped onto them
(section 3.3 says how). Where they disagree about **content**, this spec wins.

---

## 1. Summary and fantasy

The middle third of *The Gentle Latitudes*: three islands where nothing is anybody's fault and everything is
slightly stuck. At **Ledger Shoals** a half-sunk archive has come unbound and things are losing track of what
they are. At **Emberglass Springs** two rival bathhouses have gone lukewarm. At **The Becalm** a town of
becalmed ships goes round in a pleasant circle and nobody minds, including, for a while, the two Tenders.

For two people this is where the Adventure stops teaching and starts asking. Each chapter's Snarl is built on
one thing a pair does: **trade jobs** (The Misfile), **keep pace with each other** (The Cold Shoulder), and
**surprise each other** (The Rut). The Path choice at party level 10 lands here, the old Tender pair's logbook
opens the codex, the rival Sorrel turns out to have a history, and Marigold starts leaving out extra mugs.

The pack is pure typed data: about 75 encounters, 15 Loose Ends, 3 Snarls, about 100 short scenes, 24 items.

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
| Snarl (Together moment) | Their own half of the Snarl's two-hero rule (section 4.5): a Keep or Use pile, the East side, their own run of moves | The other half | As above; the run carries `together: true` and `waitUntil` | Waits up to 24 h (R9), then, or at once if the partner is Ashore or has "don't wait for me" on, continues with Fray. Each Snarl rule states what Fray does |
| Crossroads (Together moment) | Their own sealed vote; partner's pick only after both lock | The same | Courtesy seal per beat; In Sync or Sway resolved by `rpg-story` | Waits as above, then the present vote stands |
| Check in a node scene | Either hero may attempt; the other may lend a paw | The same scene from the shared run; history shows who rolled | Scene position and history are compare-and-set on the run | The present hero attempts; no paw from Fray; every band moves the story on |
| Pull at the tie-up (Together moment) | The steps at **their own end**, completed in one visit (section 4.6) | The steps at the other end | One courtesy seal per end; the reveal plays when the second end is in | Waits as above, then Fray takes the other end and always picks a holding option |
| Mooring Festival | Writes a one-line toast to the partner's hero; names the star with the partner; votes on the lodger | The same | Sealed pair for toasts and the lodger pick; star name is first-write with partner confirm (`rpg-story`) | Toast and pick wait with no deadline and block nothing: the line is already tied |
| Side errand, pair job | Does one step | Does the other step, any order, any day | Quest steps in `rpg-save.quests/{questId}` | Solo errands play at once. A pair job's second step is offered to the other partner first; `rpg-quests` decides when Fray may take it |
| Kettle stop vignette and banter | Reads the vignette; their hero speaks the `a` lines | Reads the same; their hero speaks the `b` lines | Read-only content | Plays alone; banter uses the absent hero's temperaments unchanged |

### 2.2 Authoring rules that keep it two-player and async-safe

1. **No blind coordination.** No step, vote or Snarl rule may require a partner to guess a sealed choice of the
   other. Where two choices are compared, each partner can read everything they need at their own end, or the
   comparison only adds flavour.
2. **Each end finishes in one visit.** A pull end, a pair-job step and a festival toast are each completable in
   a single sitting of under two minutes, so an async couple needs one round trip, not several.
3. **Both heroes speak.** Every scene of 8 or more beats gives at least one line or `spotlight` to each hero
   slot (`a` and `b`). Hero slots follow the engine's stable hero order, never "the one who opened the run".
4. **Fray is written in.** Every Together moment has a `frayLine` for the case where Fray holds an end, and no
   line anywhere mentions the absent partner, how long they have been away, or what they did not do.
5. **Nothing here uses realtime channels or private documents.** The pack ships no Deep Coals prompts and no
   `unsaid` beat. Live garnish (sealed pulses, emotes) belongs to the features.

---

## 3. Public API

### 3.1 Exports

```ts
// src/kits/rpg-pack-midwaters/index.ts
import type { ChapterPack, Id } from '@/kits/rpg-engine';

/** Chapters 4, 5 and 6, in order. Only chapters that are fully built and pass the content suite are included. */
declare const packs: ChapterPack[];
export default packs;

/** Tiny constants for tests and sibling specs. No content text. */
export const MIDWATERS: {
  packId: 'rpg-pack-midwaters';
  chapters: readonly { id: Id; index: 4 | 5 | 6; regionId: Id; prefix: 'ls' | 'es' | 'bc' }[];
  /** Every art id this pack refers to, with the generic id it falls back to (section 3.4). */
  artRefs: readonly { want: Id; fallback: Id; usedBy: 'npc' | 'item' | 'snarl' | 'region' | 'center' }[];
};
```

Nothing else is exported. The pack imports **types only** from `@/kits/rpg-engine` and `definePack`,
`definePrompts` and `CORE_IDS` from `@/kits/rpg-content`. It never imports `@/core/*`, React, another pack, or
any feature.

### 3.2 Usage

```ts
// How rpg-content finds it (already specified in the overview; nothing to do here)
const found = import.meta.glob('../rpg-pack-*/index.ts');          // lazy chunk per pack kit

// How a feature reads it
const { index, status } = useContent(['a-place-for-everything']);
if (status === 'ready') {
  const snarl = index.snarl('the-misfile');
  const start = startBattle(index.encounter('ls-snarl'), party, index, run.seedKey);
}

// How the pack is written (one definePack call per chapter)
import { definePack, CORE_IDS } from '@/kits/rpg-content';
import { region, conditions } from './region';
export default definePack({
  chapter, region, conditions, looseEnds, snarls, encounters, lootTables, items, itemTraits,
  scenes, camps, banter, quests, npcs, prompts, text,
});
```

### 3.3 Ids, and how content maps onto engine types

Ids proposed here (the `rpg-content` manifest is authoritative for chapter ids; if it differs, use the
manifest's and change nothing else, because no other id embeds a chapter id):

| Chapter | Index | Chapter id | Region id | Id prefix |
|---|---|---|---|---|
| A Place for Everything | 4 | `a-place-for-everything` | `ledger-shoals` | `ls-` |
| Lukewarm | 5 | `lukewarm` | `emberglass-springs` | `es-` |
| Going in Circles | 6 | `going-in-circles` | `the-becalm` | `bc-` |

Id rules for this pack:

- Every id is kebab-case and starts with its chapter prefix, **except** Loose Ends and Snarls, which use their
  plain names (`wind-up-worry`, `the-rut`) because they are world-wide names.
- **Each chapter is self-contained.** Everything a chapter's encounters, scenes and quests refer to is defined
  in the core pack or in that same `ChapterPack`. No chapter here refers to a definition in another chapter or
  another pack, so any single chapter can be loaded alone.
- This pack owns exactly the 15 Loose End ids and 3 Snarl ids in section 4.3 and 4.5. It deliberately does
  **not** define the research note's listed members of the five earlier families (for example Tangle or Cold
  Snap) nor the tier-4 members of the three new families (Kettle Left On, Someday, Told You): those belong to
  `rpg-pack-shallows` and `rpg-pack-deeps`. The research note's Rerun "Echo" is renamed **Old Chestnut**
  because `echo` is an engine term.
- Before writing, read `rpg-content/ids.lock.json`. An id that already exists is a collision: rename ours by
  adding the chapter prefix, never theirs.

The overview sketches several content types without their fields. This pack needs the fields below. They are
written as the **minimum the content requires**; map them onto the real types field by field. Each has a
fallback in section 11.4 for the case where the engine cannot express it.

```ts
// ASSUMED SHAPES (rpg-engine is authoritative). Listed so the content tables below are unambiguous.
interface ChapterDefNeeds {
  id: Id; index: number; title: string; regionId: Id; levelBand: [number, number];
  expeditions: { id: Id; name: string; level: number; trailheadSceneId: Id;
                 pool: { untangle: Id[]; knotty: Id[]; scenes: Id[]; fillers: Id[] };
                 finale: Id /* encounter id; the 4th expedition's is the Snarl encounter */ }[];   // exactly 4
  tieupSceneId: Id; festivalSceneId: Id; tendingSceneIds: Id[]; lodgerListId: Id;
}
interface RegionDefNeeds { id: Id; name: string; blurb: string; conditionId: Id; rules: RegionRules;
  handLayout: string[] /* 9 rows of 3 kind letters, the generator's fallback */; trader: TraderNeeds;
  cacheTableId: Id; campIds: Id[]; regroupLineIds: Id[] }
interface ConditionNeeds { id: Id; name: string; desc: string; icon: Id; levers: ConditionLever[] }   // section 4.2
interface KnotSlot { pile?: Id /* a label for art and text */; need: MarkId | 'any';
  by: 'a' | 'b' | 'either' | 'keep' | 'use';        // 'keep' and 'use' resolve through the Misfile's filing
  how?: 'mark' | 'use' }                             // default 'mark'; 'use' is request E1
interface KnotPatternNeeds { firstRound: number; every: number; lands: number; slots: KnotSlot[];
  rule?: 'even';                                     // request E2
  refileEachWindUp?: boolean;                        // request E1
  landsEffectId: Id; name: string }
interface SnarlNeeds { adaptMemory?: number; surpriseUnties?: boolean; frayUnread?: boolean }   // request E3
interface PullNeeds { id: Id; title: string; intro: Beat[]; outro: Beat[]; frayLine: string;
  steps: { id: Id; prompt: { a: string; b: string };
           options: { a: PullOption[]; b: PullOption[] };
           rule: 'ok' | 'no-repeat';                 // per END, never across ends (rule 2.2.1)
           slip: string /* line when an end picks an option that does not hold */ }[] }
interface PullOption { id: Id; label: string /* at most 18 characters */; ok?: boolean; key?: string }
interface SceneNeeds { id: Id; title: string; kind: 'beat' | 'node' | 'filler' | 'errand' | 'tending' | 'festival' | 'regroup';
  beats: (Beat & { id?: Id })[]; expedition?: 1 | 2 | 3 | 4; together?: boolean; yarn?: { kind: Id; text: string } }
interface OptionNeeds { id: Id; label: string; tag?: string; to: Id; set?: Record<string, number>;
  needs?: { trait: TraitId; atLeast: number } }
interface CampNeeds { id: Id; regionId: Id; settle: string; lodgerLines: Record<Id /* npc id */, string>; banterSetId: Id }
interface BanterSetNeeds { id: Id; lines: { slot: 'a' | 'b'; text: string;
  variants?: { temperament: Id; text: string }[] }[] }                      // 4 to 6 lines
interface QuestNeeds { id: Id; chapterId: Id; title: string; giver: Id; requires: FlagCond[];
  steps: { id: Id; text: string; sceneId: Id; by: 'either' | 'each' }[];   // 'each' = a pair job step
  rewards: { xp: number; bundle?: Bundle; flag?: string } }
```

### 3.4 Art references

The pack refers to art by id only. All references live in one file (`shared/art.ts`) as
`{ want, fallback }` pairs, and every definition reads its art id through `art(want)`, which returns `want`
when it is in the art kits' id lists at build time and `fallback` otherwise. The content suite checks the
resolved id. This keeps the pack green whether or not the art kits have drawn a specific portrait yet.

| Used by | Wanted id | Fallback |
|---|---|---|
| Regions | `ledger-shoals`, `emberglass-springs`, `the-becalm` | none: these are in the art kit's region list by contract |
| Snarls | `the-misfile`, `the-cold-shoulder`, `the-rut` | none: by contract |
| Snarl centers | `ls-first-gifts`, `es-two-spout-pot`, `bc-two-mugs` | `center-generic` |
| Local cast (13) | the npc ids in section 6.2 | the species portrait: `npc-crab`, `npc-gull`, `npc-newt`, `npc-turtle`, `npc-tern`, `npc-cormorant`, `npc-object` |
| Items (24) | the item ids in section 6.9 | the slot icon: `item-tool`, `item-garb`, `item-charm`, `item-memento` |
| Loose Ends | drawn from `family` and `tier` | none needed |

`MIDWATERS.artRefs` exports the table so the art kits can read their wishlist from code.

---

## 4. Rules and mechanics

### 4.1 Pacing and levels

Party XP needed (overview 2.4): level 10 starts at 676 total; 10 to 13 needs 510; 13 to 15 needs 441;
15 to 17 needs 529.

Expected XP from one chapter's main path, one node per row: three ordinary expeditions at about 90 each
(trailhead scene 8, six nodes averaging 57, Kettle stop 5, knotty finale 20) and the fourth at about 138
(Snarl 60, tie-up scene 8) gives **about 408 alone and 510 together** (+25 percent). Side errands add about 110.

| Chapter | Expedition 1 | Expedition 2 | Expedition 3 | Expedition 4 | Snarl | Party level on arrival | On leaving |
|---|---|---|---|---|---|---|---|
| 4 Ledger Shoals | 10 | 11 | 11 | 12 | 12 | 10 | 12 to 13 |
| 5 Emberglass Springs | 13 | 13 | 14 | 14 | 14 | 12 to 13 | 14 to 15 |
| 6 The Becalm | 15 | 15 | 16 | 16 | 16 | 14 to 15 | 16 to 18 |

Numbers in the table are `EncounterDef.level` for every encounter of that expedition. A couple who plays only
the main path, always alone, arrives at each Snarl at most 2 levels under it; the pack test in 11.3 asserts
this. Nothing in the pack gates on level.

Where the story sits on the map (the same in all three chapters):

| Place | Content |
|---|---|
| Expedition 1, row 0 | Beat 1, **Arrive** (opens at the Ropewalk with Marigold, ends on the island) |
| Expedition 2, row 0 | Beat 2, **Settle in**, containing Crossroads 1 |
| Expedition 3, row 0 | A short trailhead vignette (4 to 6 beats) |
| Expedition 4, row 0 | Beat 3, **The Turn** |
| Every expedition, row 4 | Kettle stop: one of the region's 6 vignettes, never repeated until all 6 are seen |
| Expeditions 1 to 3, row 8 | That expedition's knotty finale encounter |
| Expedition 4, row 8 | The Snarl, then the tie-up node: Beat 4, **Tie up** (pull, Mooring, Crossroads 2 where noted), then the Mooring Festival scene |
| Any `scene` node | The next unplayed node scene tagged for this expedition, then any unplayed earlier one, then a filler |

Chapter 4 keeps Crossroads 2 inside Beat 3; chapter 5 keeps it inside Beat 3; chapter 6 moves it to Beat 4
(the pace question, section 6.5).

### 4.2 Regions and regional conditions

| Region | Palette and motif (art kit) | Blurb (shown on the map) | Condition |
|---|---|---|---|
| Ledger Shoals | sepia, ink blue, coral; shelves | "A half-sunk archive. One of everything, labelled. The labels are coming off." | **Unbound** |
| Emberglass Springs | black sand, ember orange, turquoise; steam | "Volcanic baths and glassblowers. Famous for being hot. Currently famous for other reasons." | **Lukewarm** |
| The Becalm | shell pink, white, mirror grey; ripples | "Ships that stopped so long ago they are a town now. Lovely this time of year. Every time of year." | **No Wind** |

Conditions apply to every untangling and knotty untangling in the region, in every tempo, to Fray exactly as
to a present hero. They do **not** apply inside the Snarl, which has its own rule.

| Condition id | Rule (exact) | One-line text shown in battle | Why it is here |
|---|---|---|---|
| `ls-unbound` | Marks on Loose Ends last 1 round less than the skill says, never less than 1. When a hero cashes a mark the **partner** applied, the casher regains 1 Focus, at most once per hero per round. | "Labels do not stick. Put one on, and have the other one of you use it." | Rewards set-up and pay-off Paths equally, in the chapter where the Path is chosen |
| `es-lukewarm` | Each hero starts the untangling with 1 Focus less than usual, never below 0. The first time in the untangling that either hero cashes the partner's mark, both heroes gain 1 Focus. | "Nothing gets going on its own. Warm each other up." | A slow start that the pair ends together |
| `bc-no-wind` | A hero who used Guard last round acts as Swift this round, and that action's hits and steadies are 25 percent stronger. Does not stack and does not carry past one round. | "Nothing hurries. Sit one out, then go first." | The research note's "stillness that rewards not acting" |

`ConditionLever` is whatever the engine offers for region-wide modifiers. If it offers less than a rule needs,
use the reduced lever in section 11.4 and keep the name and text.

Map generation weights for rows 1 to 3 and 5 to 7 (rows 0, 4 and 8 are fixed), as `RegionRules` weights:

| Region | untangle | knotty | scene | trader | cache |
|---|---|---|---|---|---|
| Ledger Shoals | 44 | 10 | 22 | 8 | 16 |
| Emberglass Springs | 46 | 12 | 22 | 10 | 10 |
| The Becalm | 38 | 10 | 30 | 10 | 12 |

Constraints requested of the generator through `RegionRules` (all standard): no knotty in rows 1 and 2; never
two `scene` nodes in a row on one path; at most one trader on any path; every path has at least 3 untangle or
knotty nodes. Hand layouts, used when 20 attempts do not validate (letters: U untangle, K knotty, S scene,
T trader, C cache, M camp, F finale; three lanes per row, row 0 first):

```
ledger-shoals        emberglass-springs    the-becalm
S S S                S S S                 S S S
U U C                U U U                 U S U
S U U                U S T                 U U S
U C U                U U U                 S U U
M M M                M M M                 M M M
U K S                K U S                 U U C
C U U                U C U                 S K U
U S T                S U K                 U S T
F F F                F F F                 F F F
```

### 4.3 Loose Ends

Fifteen definitions, five per chapter: the three lower tiers of that chapter's new family and two regional
tier-3 members of earlier families. Family ids come from `CORE_IDS.families`.

| Chapter | id | Name | Family | Tier | Archetype | Behavior | AI intent | Settles into (`becomes`) |
|---|---|---|---|---|---|---|---|---|
| 4 | `wind-up-worry` | Wind-Up Worry | Tin Things | 1 | plain | `fuse` | plod | `ls-spare-spring`: "A spare spring. Works. Has stopped worrying." |
| 4 | `alarm-cluck` | Alarm Cluck | Tin Things | 2 | slippery | `fuse` | pester | `ls-quiet-bell`: "A bell that only rings when asked." |
| 4 | `overthinker` | Overthinker | Tin Things | 3 | knotty | `fuse` | brace | `ls-working-gauge`: "A gauge. Reads true. Has opinions, keeps them." |
| 4 | `red-tape` | Red Tape | Frays | 3 | bruiser | `repeat-lock` | plod | `ls-ribbon-length`: "A length of ribbon, for tying up things that are finished." |
| 4 | `loose-leaf` | Loose Leaf | Left-Behinds | 3 | slippery | `flees-unless-cornered` | skitter | `ls-page-returned`: "Page 112. Somebody will be glad of it." |
| 5 | `later` | Later | Dawdles | 1 | plain | `dawdle` | plod | `es-now-stamp`: "A stamp that says NOW. Single use. Worth it." |
| 5 | `not-now` | Not Now | Dawdles | 2 | bruiser | `dawdle` | plod | `es-now-stamp` |
| 5 | `snooze` | Snooze | Dawdles | 3 | knotty | `dawdle` | brace | `es-now-stamp` |
| 5 | `frosty-reception` | Frosty Reception | Squalls | 3 | plain | `weather` | pester | `es-warm-front`: "A small warm front. Follows you about." |
| 5 | `old-score` | Old Score | Clingers | 3 | bruiser | `cling` | cling | `es-settled-score`: "Settled. Nobody remembers the number." |
| 6 | `old-chestnut` | Old Chestnut | Reruns | 1 | plain | `adapts` | plod | `bc-new-idea`: "An idea neither of you has had before." |
| 6 | `same-old` | Same Old | Reruns | 2 | bruiser | `adapts` | plod | `bc-new-idea` |
| 6 | `broken-record` | Broken Record | Reruns | 3 | knotty | `adapts` | brace | `bc-new-idea` |
| 6 | `small-talk` | Small Talk | Murmurs | 3 | slippery | `mimic` | pester | `bc-real-question`: "One real question, to be asked when ready." |
| 6 | `comfort-zone` | Comfort Zone | Clingers | 3 | knotty | `cling` | cling | `bc-good-cushion`: "A very good cushion. Portable." |

AI intents are a five-word vocabulary; encode each as `Order[]` with the engine's evaluator read from the Loose
End's side. Loose Ends in this pack use only `basic` and `guard`; their character comes from the behavior.

| Intent | Meaning |
|---|---|
| plod | `basic` every round at the hero with the most Poise |
| pester | `basic` every round at the hero whose action last touched it; before anyone has, the hero with the most Poise |
| brace | `guard` on any round its Tangle is below 40 percent and it did not guard last round; otherwise plod |
| skitter | `basic` at the hero with the least Poise; the family behavior handles fleeing |
| cling | `basic` at the hero it is attached to; the family behavior handles attaching |

Behaviors are implemented by `rpg-engine`. The pack was balanced against the semantics below. **They are
assumptions, not rules**: if the engine's differ, change only the hint lines in `text.ts` marked
`semantics: true` and re-run the balance gate.

| Behavior | Assumed semantics | What it asks of both heroes |
|---|---|---|
| `fuse` | A visible countdown starts at 3 and drops by 1 at the end of each round. At 0 the commotion goes off: each hero takes one hit at half the Loose End's basic and loses 1 Focus, and the countdown resets. Settling it first prevents this. | In a round where **both** heroes act on it, the countdown goes back up by 1 instead of down |
| `dawdle` | Every second round it picks one hero; that hero's action resolves at the start of the next round instead of this one. | If the **other** hero lands a Swift action on the Dawdle that round, the delay is called off |
| `adapts` | It remembers the last hero move that lowered its Tangle. That same move, from either hero, does half next time. | Taking turns: two heroes with different moves alternate without ever repeating |

Budget points for building encounters: plain 1.0, slippery 0.8, bruiser 1.3, knotty 2.2.

### 4.4 Encounters

Each expedition has a pool of **4 untangling** and **2 knotty** encounters (the second knotty is the row-8
finale for expeditions 1 to 3). Per chapter: 24 encounters plus the Snarl encounter. Total 75.

Bands asserted by the balance gate:

| Kind | Budget points | `band.settledPct` | `band.rounds` |
|---|---|---|---|
| untangling | 2.0 to 3.0 | [90, 100] | [3, 5] |
| knotty | 3.4 to 4.4 | [80, 98] | [6, 8] |
| Snarl | n/a | [65, 92] | [9, 12] |

Every expedition's four untanglings are one of each **shape**, so that neither Path of any Calling is the
right answer for a whole expedition (the Path choice at level 10 lands in chapter 4):

| Shape | Composition | Who it flatters |
|---|---|---|
| Swarm | three small things | wide moves, marks that spread |
| Duel | one sturdy thing and a helper | focused pay-off, cashing |
| Clock | things on a countdown or a delay | speed, Swift tools, tempo |
| Chase | things that slip, cling or copy | set-up, cornering, cover |

Chapter 4, complete (`W` wind-up-worry, `A` alarm-cluck, `O` overthinker, `R` red-tape, `L` loose-leaf):

| Expedition (level) | u1 Swarm | u2 Duel | u3 Clock | u4 Chase | k1 | k2 (finale) |
|---|---|---|---|---|---|---|
| `ls-e1` Accessions (10) | W W W | R W | A A W | L L W | O W W | O R |
| `ls-e2` The Wet Stacks (11) | W W L | R R | A A A | L L L | O A A | O L L |
| `ls-e3` Cross-References (11) | W A L | R A | A A W W (2.6 with two W at 0.5: use A A W) | L L A | O R | O W A |
| `ls-e4` The Card Room (12) | W W A | R L | A W W | L A A | O O | O R W |

Encounter ids are `ls-e{n}-u{1..4}`, `ls-e{n}-k1`, `ls-e{n}-k2`. The cell for `ls-e3-u3` is `A A W`; the note
in the cell records why a fourth foe was rejected (over budget). `ls-e4-k2` is in the pool only; that
expedition's finale is `ls-snarl` (`{ level: 12, foes: [], snarl: 'the-misfile' }`).

Chapters 5 and 6 use the **same 24-cell grid** with these substitutions, then each cell is checked against the
budget and adjusted by removing or swapping one foe. The builder writes both tables into
`ch5/encounters.ts` and `ch6/encounters.ts` and records final compositions in the README.

| Chapter 4 letter | Chapter 5 | Chapter 6 |
|---|---|---|
| W (tier 1, plain) | `later` | `old-chestnut` |
| A (tier 2) | `not-now` (bruiser: use one fewer where a cell has three) | `same-old` (bruiser: likewise) |
| O (tier 3, knotty) | `snooze` | `broken-record` |
| R (regional, sturdy) | `old-score` | `comfort-zone` (knotty: it replaces O in k1 cells and R cells drop their helper) |
| L (regional, light) | `frosty-reception` | `small-talk` |

Hard rules for every encounter in the pack: at most 4 Loose Ends; at most one knotty unless the cell is
`ls-e4-k1` or its chapter 5 and 6 twins; never two Clingers (each needs the other hero to coax it off, and two
would pin both heroes); a `fuse` family never appears more than three times in one encounter.

### 4.5 The three Snarls

Shared numbers (overview 2.4): Tangle is 8 times the Loose End baseline at the Snarl's level, hits are 1.3
times baseline, the fight is 9 to 12 rounds, and phases change at 66 and 33 percent Tangle. A wind-up shows
Knots; untying every Knot before it lands Staggers the Snarl for a round and earns 1 Tether (engine rules).
In every pattern below, `need` is `'any'`: a Knot unties when the named hero lands **any** mark on the Snarl,
so all 21 Calling pairs can do it. Each Snarl adds exactly one rule of its own, stated as:
design rule, encoding, what Fray does, and fallback.

Landing effects (what happens to both heroes when a wind-up lands with a Knot still tied):

| Effect id | Effects on each hero |
|---|---|
| `ls-fx-misfiled` | hit at power 80, Focus -1 |
| `ls-fx-misfiled-hard` | hit at power 100, Focus -1 |
| `es-fx-cold-front` | hit at power 100, Focus -1 |
| `es-fx-crack` | hit at power 50 (used by the even rule, not by a landing) |
| `bc-fx-same-again` | hit at power 90; the Rut steadies itself for 5 percent of its maximum Tangle |

#### The Misfile (chapter 4, level 12) — trade jobs

*A catalog drawer the size of a room that keeps mislabelling the heroes. At its center: a chipped mug and a
dog-eared catalog card, the first gifts an archivist and a salvager gave each other and each quietly kept.*

**Design rule: Keep and Use.**

1. When the fight starts the drawer **files** one hero under Keep and the other under Use (keyed roll, purpose
   `pick`). Two name cards hang over the heroes showing their filing. The drawer addresses each hero by the
   other's name in its lines.
2. Every wind-up ("Refile") shows two piles of Knots. A **Keep Knot** (shelf glyph) unties when the
   Keep-filed hero lands any mark on the Misfile: something has been put on the shelf. A **Use Knot** (open
   paw glyph) unties when the Use-filed hero acts on the Misfile **while it bears a mark the partner applied**:
   something on the shelf has been put to use. A hit, a cash or a mark all count as acting.
3. The piles only come out even if both jobs get done, and from phase 2 the drawer **re-files the heroes at
   the start of every wind-up**, so each hero does both jobs across the fight. That is the swap.
4. Speed matters as usual: for a Keep and a Use Knot to untie in the same round, the Keep hero's mark must
   resolve no later than the Use hero's action. A mark applied last round also counts while it lasts.

| Phase | Tangle | Wind-up pattern | Ordinary rounds |
|---|---|---|---|
| 1 "Refile" | above 66% | first shown round 2, then every 4 rounds; 1 Keep + 1 Use; lands 2 rounds after showing; `ls-fx-misfiled` | plod |
| 2 "Cross-file" | 66% to 34% | every 4 rounds; 2 Keep + 2 Use; lands after 3; re-files each wind-up; `ls-fx-misfiled-hard` | `basic` at the Use-filed hero |
| 3 "Everything Drawer" | 33% and below | every 3 rounds; 2 Keep + 2 Use; lands after 3; re-files each wind-up; `ls-fx-misfiled-hard` | plod, at 80 percent hit ("it is running out of drawers") |

Encoding: `slots: [{ pile: 'keep', by: 'keep' }, { pile: 'use', by: 'use', how: 'use' }, ...]`,
`refileEachWindUp: true` in phases 2 and 3.
Fray: Fray's hero does whichever job it is filed under. The Use job is satisfied by any action on a marked
Misfile, so default Standing Orders already do it; for the Keep job the engine's Echo picks a mark-applying
skill when a Knot is showing.
Live: both see the piles and the cards and can talk. Relay: each sealed 3-round plan shows the whole wind-up
script and both name cards for all three rounds, including any re-filing, so each partner knows their job for
each round without seeing the other's plan; the Signal "untying" tells the partner you are doing your pile.

#### The Cold Shoulder (chapter 5, level 14) — keep pace

*Two shoulders of ice, back to back, one facing each bathhouse. At its center: a two-spouted glass teapot,
cracked down the middle. Each owner has half on a shelf.*

**Design rule: Same Rate.**

1. The Snarl has an **East** side (the Simmer) and a **West** side (the Steep). Hero slot `a` warms East and
   slot `b` warms West; Beat 2 of the chapter has already lodged each hero at that bathhouse.
2. Every wind-up ("Cold Front") shows the same number of Knots on each side. East Knots are `by: 'a'`, West
   Knots `by: 'b'`.
3. **Even rule.** At the end of each round, if one side has **2 or more** untied Knots than the other, it
   **cracks**: the side that is ahead re-ties 1 Knot and both heroes take `es-fx-crack`. A lead of 1 is fine.
4. So a hero who is one ahead does something else for a round: Guard, steady the partner, set up a mark for
   later, or hit the Snarl with a move that applies no mark. Waiting well is the skill.

| Phase | Tangle | Wind-up pattern | Ordinary rounds |
|---|---|---|---|
| 1 "Cool" | above 66% | first shown round 2, then every 5 rounds; 2 East + 2 West; lands after 3; `es-fx-cold-front` | plod |
| 2 "Colder" | 66% to 34% | every 5 rounds; 3 East + 3 West; lands after 4 | `basic` at whichever hero's side is **ahead** |
| 3 "Thaw" | 33% and below | every 4 rounds; 3 East + 3 West; lands after 4 | plod at 80 percent hit |

Encoding: `rule: 'even'`, slots `{ pile: 'east', by: 'a' }` and `{ pile: 'west', by: 'b' }`.
Fray: under the even rule the engine's Echo never takes an action that would cause a crack; it falls through
to its next Standing Order (part of request E2). A solo player therefore sets the pace and Fray keeps to it.
Live: the two tallies sit side by side over the Snarl. Relay: the plan screen shows both tallies projected
round by round for your own plan; because a lead of 1 is always safe, the plan "untie on rounds 1 and 2, then
help" never cracks if the partner does the same, and the Signal "untying" or "saving up" says which you chose.

#### The Rut (chapter 6, level 16) — surprise each other

*A perfectly circular current with two bedrolls and two mugs turning slowly in the middle of it, exactly where
they were yesterday. They are the heroes' own.*

**Design rule: Seen It.**

1. Three chips float over the Rut showing **the pair's last three moves** against it: the `use` ids of the
   three most recent hero actions that targeted the Rut, both heroes pooled, oldest dropped first. Guard,
   Rally and moves aimed at the partner are never recorded.
2. While planning, any move matching a chip is marked "seen it". A seen move is **resisted** this round: its
   hits and steadies are halved, a mark it would put on the Rut does not stick, and it unties nothing. Chips
   are read at the start of the round and updated at the end, so what the plan screen shows is exactly what
   happens.
3. **Out of step.** In a round where both heroes acted on the Rut, neither was resisted, and the two moves
   were different, one showing Knot unties by itself; if no Knot is showing the party gains 1 Tether instead.
   At most once a round.
4. `basic` is one id shared by both heroes, so one partner's basic move this round makes it "seen" for both
   next round. With sealed plans, that is where the pair surprises each other.
5. The Rut itself does the same three things in the same order forever (`basic` at `a`, `basic` at `b`,
   `guard`). Its intents are a visible loop. The puzzle is never reading it; it is varying yourselves.

| Phase | Tangle | Wind-up "Another Lap" | Chips |
|---|---|---|---|
| 1 "Round" | above 66% | first shown round 3, then every 5 rounds; 2 Knots, `by: 'either'`; lands after 3; `bc-fx-same-again` | 3 |
| 2 "And Round" | 66% to 34% | every 4 rounds; 3 Knots; lands after 3 | 3 |
| 3 "And On" | 33% and below | every 4 rounds; 3 Knots; lands after 3; after any Out of step round the Rut skips its next action | 3 |

Encoding: `adaptMemory: 3`, `surpriseUnties: true`, `frayUnread: true`.
Fray: **the Rut cannot read Fray.** Moves chosen by Fray, and Banked Assists, are never recorded and never
resisted. Standing Orders repeat by nature; without this, playing alone would be punished for the partner's
absence, which the fairness rules forbid.
Live: both see the chips change. Relay: your own three rounds are fully predictable from your own plan; the
only unknown is whether the partner used `basic`, and the plan screen marks `basic` in rounds 2 and 3 as
"may be seen". The "open table" setting removes even that for couples who prefer it.

### 4.6 The three pulls

A pull is the two-ended moment in the tie-up scene (`{ k: 'pull', pullId }`) that re-ties the Mooring. Each
Snarl's `pull` has the themed steps below and then hands over to the engine's ordinary both-ends pull.

Rules common to all three:

- Each hero completes every step **at their own end in one visit**, then seals the end.
- A step's rule is checked **per end**, never against the partner's pick. An option that does not hold shows
  the step's `slip` line and lets that hero pick again at once. There is no cost and no count of tries; from
  the third try the holding option is outlined.
- When the second end is sealed, both phones play the reveal (`outro`). The first partner is told through the
  feature's usual resolved notice.
- If Fray holds an end it picks holding options at once and the `frayLine` plays.
- Completing a pull is a joint act when both ends were sealed by real partners (`rpgMoments.jointAct`, called
  by `rpg-story`, not by this pack).

**`ls-pull-keep-and-use` "Keep and Use"** (3 steps, rule `ok`). Clove cannot put anything in Use and Bramble
cannot keep anything, so the Tenders swap ends: hero `a` sorts the Pickings' heap and hero `b` sorts the
Tidy's. Options at every step are **Keep** and **Use**.

| Step | Hero `a` is handed | Holds | Hero `b` is handed | Holds |
|---|---|---|---|---|
| 1 | "A rope with three more uses in it." | Use | "Forty years of tide tables, alphabetized by tide." | Keep |
| 2 | "The only map of the Wet Stacks. Currently a lunch wrapper." | Keep | "A perfectly good ladder, catalogued as Ladder, decorative." | Use |
| 3 | "A catalog card, kept under one wing for thirty years. It reads: Friend, one." | Keep | "A chipped mug in a labelled box. The label reads: Do not use." | Use |

Slip: "The scale dips. Somebody coughs. Have another look at that one." Reveal: three and three, the scale
levels; Clove pours tea into the mug with the air of someone defusing it; Bramble hands over the card "to be
filed. Under where it was." Fray line: "Fray sorts the other heap by sitting on things until one feels right."

**`es-pull-same-rate` "Same Rate"** (4 steps, rule `ok`). Each hero stands at their own bathhouse's valve.
Options at every step: **A little**, **A lot**, **Leave it**. Each owner mutters an instruction; the two
owners, who have not spoken in years, give the same instruction every time, in different words.

| Step | Saffron, to hero `a` | Juniper, to hero `b` | Holds (both ends) |
|---|---|---|---|
| 1 | "Gently. It was always gently to start." | "A little. We never rushed the first part." | A little |
| 2 | "Same again. Do not get clever." | "Again. Exactly that much." | A little |
| 3 | "Now hands off. Let it think." | "Stop there. Count ten. We used to count ten." | Leave it |
| 4 | "Now. All of it." | "Open it right up. Go on." | A lot |

Slip: "A hairline crack, there and gone. That one wanted a lighter paw." Reveal: both valves at the same rate,
the ice goes clear and then is only water. Narrator: "They gave you the same instructions. Neither of them
knows that yet." Fray line: "Fray turns the other valve by hanging off it. The rate is, somehow, correct."

**`bc-pull-out-of-step` "Out of Step"** (3 steps, rule `no-repeat`). Options at every step: **Heave**,
**Ease**, **Sidestep**. An end holds a step when its pick is one that hero has **not picked at an earlier
step**, so each hero ends up using all three, in an order of their own. The two orders are compared only for
flavour: the reveal plays one line per step from a 3 by 3 table (9 lines).

| `a` \ `b` | Heave | Ease | Sidestep |
|---|---|---|---|
| Heave | "You both heaved. The Rut expected one of you to. It had not planned for both." | "One hauls, one gives. The circle goes egg-shaped." | "A heave and a dodge. The current trips over itself." |
| Ease | "One gives, one hauls. The circle leans." | "You both let go a little. The Rut, with nothing to lean on, sits down." | "Slack, and a step aside. The loop loses its place." |
| Sidestep | "A dodge and a heave. Something that was round is now merely roundish." | "A step aside, and slack. The loop loses count." | "You both stepped aside. The Rut goes straight through where you were, surprised." |

Slip: "You did that one already. So did the Rut." Reveal: the circle opens into a spiral. Narrator: "It still
goes round. It just ends up somewhere slightly else each time." Fray line: "Fray takes the other end and does
three things. Nobody, including Fray, could tell you which."

### 4.7 Scenes: structure rules

| Kind | Beats | Reading time | Must contain |
|---|---|---|---|
| Beat scene | 14 to 22 | 90 to 120 s | a line or spotlight for each hero slot; one `banter`; at most one `choice`; the Crossroads where section 4.1 puts one; a `give` that sets the beat's flag |
| Trailhead vignette | 4 to 6 | 20 s | one `banter` or one Fray stage direction |
| Node scene | 6 to 10 plus four outcome branches of 1 or 2 lines | 60 s | exactly one `check`; fail-forward outcomes (below) |
| Filler | 2 or 3 | 10 s | a `give` of 1 material |
| Errand scene | 6 to 10 | 60 s | a `choice` or a `check`, not both |
| Tending scene | 5 to 8 | 40 s | something visibly better than before; a `give` of 2 materials |
| Festival scene | 12 to 16 | 120 s | `toast`, `name` (star), `pick` (lodger), in that order |
| Regroup scene | 3 or 4 | 15 s | one joke, one usable hint; never the word for losing |

Fail-forward rules for every `check`:

- All four bands (`setback`, `mixed`, `clean`, `flourish`) point at a branch that ends by rejoining the scene's
  last beat. No band ends the run early, repeats the check, or withholds the scene's flag.
- `setback` is the funniest branch, gives 1 material anyway, and (engine rule) +1 Grit.
- `mixed` succeeds with one written cost from this list only: 1 supply; a `short-*` flag (which summons
  Barnaby, section 6.4); a cosmetic flag (a label that stays on a hero until the next node).
- `clean` gives 2 materials. `flourish` gives 2 materials plus one of: a roll on the region's cache table, or a
  logbook page (section 6.8).
- Difficulty: 12 of the 24 node scenes are difficulty 1, 8 are difficulty 2, 4 are difficulty 0, none are 3.
  Across each chapter's 8 node scenes each Trait is checked exactly twice.
- No `check` is `sealed` in this pack: nothing here can be attempted only once.

Crossroads rules: 2 or 3 options; `together: true`; every option continues the story and no option removes
content; each option sets exactly one flag; an In Sync line and a split line are written for each (the split
line never names who chose what). Each Crossroads is preceded by one `spotlight` so a high Trait gets a line.

---

## 5. Data model

The pack creates **no collections and writes no documents**. Everything below is written by `rpg-save` on
behalf of the feature playing the content. The pack's obligation is that the ids and flags it declares are
stable forever (save safety rule 3).

### 5.1 What the content causes to be stored

| Document (owner `rpg-save`) | Caused by | Write mode |
|---|---|---|
| `rpg-save.flags/{chapterId}` | every `give` with flags, every Crossroads and choice option | merge |
| `rpg-save.quests/{questId}` | the 15 side errands (ids in 6.6) | per `rpg.questStep` |
| `rpg-save.codex/looseEnd.{id}` | settling any of the 15 Loose Ends or 3 Snarls | atomic increment of `count` |
| `rpg-save.codex/legend.{pageId}` | logbook pages `ls-hh-1..3`, `es-hh-4..5`, `bc-hh-6..7` | first write wins |
| `rpg-save.yarn/{id}` | each scene's `yarn` template; chapter events | append only |
| `rpg-save.seals/{contextId}.{memberId}` | Crossroads beats, pull ends, toasts, lodger picks | courtesy seal (not private) |
| `rpg-save.runs/{runId}` | every encounter and scene | compare-and-set by the playing feature |
| `rpg-save.items/{uid}` | loot tables; the Twin pair grant on first settling a Snarl | idempotent by run id |

Private documents: none. Realtime channel traffic: none.

Seal context ids are built by `rpg-story` from `runId` and the beat's `id`. Therefore **every `crossroads`,
`pull`, `toast`, `pick` and `name` beat in this pack carries an explicit `id`**, unique within its scene and
never changed after release.

### 5.2 Flags (complete list; the content suite checks each is both written and read)

| Chapter | Flag | Values | Written by | Read by |
|---|---|---|---|---|
| 4 | `arrived` | 1 | Beat 1 | Beat 2 opening line; Tending gating |
| 4 | `mugs` | 4 | Beat 1 | chapter 5 Beat 1 does **not** read it (other chapter); read by `ls-camp-3` lodger line |
| 4 | `trust` | 1 Tidy first, 2 Pickings first | Crossroads 1 | which of `ls-q-due-back` or `ls-q-door-formerly` opens first; one line in Beat 3 |
| 4 | `logbook` | 1 kept at the Tidy, 2 taken along | Crossroads 2 | voice of logbook page footnotes (Clove or Bramble); `ls-tend-2` |
| 4 | `short-glue`, `short-string` | 1 | mixed bands of `ls-n-shelf-life`, `ls-n-door-formerly` | Barnaby inserts (6.4) |
| 4 | `barnaby-glue`, `barnaby-string` | 1 | Barnaby inserts | the same inserts (`unset` condition, so each plays once) |
| 4 | `spoon` | 1 sailed, 2 stayed | `ls-q-spoon` | lodger list (the Spoon is offered only on 2); `ls-tend-3` |
| 4 | `tied` | 1 | Beat 4 | Tending scenes; festival |
| 5 | `arrived`, `tied` | 1 | Beats 1 and 4 | as chapter 4 |
| 5 | `heard-sorrel` | 1 heard out, 2 declined | Crossroads 1 | two extra Sorrel lines in Beat 3; `es-q-leaflet-drop` opening |
| 5 | `told` | 1 each told their own house, 2 brought both to the vents | Crossroads 2 | the Snarl's opening `sayLineId`; one festival line |
| 5 | `short-towels`, `short-kindling`, `barnaby-towels`, `barnaby-kindling` | 1 | as chapter 4 | Barnaby inserts |
| 5 | `blanket` | 1 Saffron owned up, 2 Juniper did, 3 both at once | `es-q-warm-regards` | `es-tend-1` |
| 6 | `arrived`, `tied` | 1 | Beats 1 and 4 | as chapter 4 |
| 6 | `stayed` | 1 one more day, 2 look at the current | Crossroads 1 | plays bonus vignette `bc-camp-day-off` on 1; one line in Beat 3 either way |
| 6 | `pace` | 0 as the wind says, 1 a knot a day, 2 long weekends | Crossroads 2 | Mallow's closing line; the hub's pace hookup (request E6) |
| 6 | `short-oar`, `short-jar`, `barnaby-oar`, `barnaby-jar` | 1 | as chapter 4 | Barnaby inserts |
| 6 | `fourth-song` | 1 | `bc-q-second-verse` | festival line; `bc-tend-2` |

`mugs` is read only inside chapter 4 because chapters are self-contained; chapters 5 and 6 write their own
mug lines unconditionally.

### 5.3 Size

Targets, gzipped: the whole pack chunk at most 60 KB (about 20 KB a chapter); no single scene over 2.5 KB raw.
The pack test asserts raw source size of each chapter folder is under 110 KB as a proxy.

---

## 6. Content needed

Voice, naming and banned words: overview section 8. Additional pack rules: lines at most 220 characters,
names at most 22, option labels at most 18; hero names only through `{a}` and `{b}`; no pronouns for heroes;
player-facing copy calls people who move into the Ropewalk **lodgers**, never the banned word; the word for
things losing their identity is "lose track of", "come unbound" or "forget", never the banned past tense.

### 6.1 Quantities

| Content | Per chapter | Pack total |
|---|---|---|
| Region, condition | 1, 1 | 3, 3 |
| Loose Ends; Snarl; pull | 5; 1; 1 | 15; 3; 3 |
| Encounters | 24 + Snarl | 75 |
| Beat scenes; trailhead vignette | 4; 1 | 12; 3 |
| Crossroads | 2 | 6 |
| Node scenes; fillers | 8; 3 | 24; 9 |
| Festival; regroup scenes | 1; 2 (one for the Snarl, one for the region) | 3; 6 |
| Camp vignettes; banter sets | 6; 6 (+1 bonus vignette in chapter 6) | 19; 18 |
| Side errands | 5 | 15 |
| Tending scenes | 3 | 9 |
| Item bases; of which Twin halves; item traits | 8; 2; 5 | 24; 6; 15 |
| Loot tables | 4 | 12 |
| Local cast | 4 or 5 | 13 |
| Codex entries (Loose Ends and Snarls); logbook pages | 6; 2 or 3 | 18; 7 |
| Yarn templates (Dabble) | 10 | 30 |
| Kettle prompts (Sparks and Embers only) | 3 | 9 |
| Snarl lines (`sayLineId`); semantics-dependent hint lines | 8; 6 | 24; 18 |

### 6.2 Cast

Core cast used (ids from `CORE_IDS.npcs`): Marigold Bilge, Dabble, Fray, Barnaby Crank, Oona Tack, Captain
Sorrel Quay, plus `narrator`. Local cast (new `NpcDef`s; first name a plant or weather, surname a boat or
rope word):

| Chapter | id | Who | One exaggerated trait | Secret |
|---|---|---|---|---|
| 4 | `clove-fathom` | Hermit crab; Head of Accessions for the Tidy | Reads labels aloud, her own included: "Clove Fathom, archivist, one." | Drawer 1 holds a chipped mug she has never used |
| 4 | `bramble-halyard` | Gull; boss of the Pickings | Is already using whatever you just put down | Has kept one catalog card under a wing for thirty years |
| 4 | `fennel-bowline` | Junior hermit crab archivist | Filed under Miscellaneous and thrilled about it | Has read everything; quotes none of it right |
| 4 | `teasel-luff` | Junior gull salvager | Prices everything in "goes" ("that has two more goes in it") | Collects, secretly. Bottle tops |
| 4 | `a-spoon` | A spoon that believes it is a boat | Nautical vocabulary, all slightly off | Is a very good spoon |
| 5 | `saffron-thwart` | Newt; keeper of the Simmer bathhouse | Scores everything out of ten, aloud | Still makes tea for two every morning |
| 5 | `juniper-keel` | Newt; keeper of the Steep bathhouse | Never names the rival: "the establishment opposite" | Knitted the blanket |
| 5 | `basil-thimble` | Elderly newt; has bathed at both houses on alternate days for forty years | Refuses, cheerfully, to pick a side | Knows exactly who dammed what |
| 5 | `ash-ratline` | Apprentice glassblower | Everything made comes out as a bottle | The bottles are lovely |
| 6 | `mallow-painter` | Sea turtle; harbormaster of the Standstill | Announces arrivals and departures daily: "None. None." | Keeps a blank page headed Departures, just in case |
| 6 | `clover-sheet` | Cormorant; baker | Has baked the same loaf every day for years. It is excellent | Has a second recipe, never tried |
| 6 | `breeze-lanyard` | Young tern, born here | Believes wind is a tall tale told by visitors | Has a kite |
| 6 | `a-figurehead` | A ship's carved heron figurehead | Has faced the same horizon for forty years and narrates it | Would like, once, to see the other one |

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

**Chapter 4 — A Place for Everything (Ledger Shoals).** Expeditions: `ls-e1` Accessions, `ls-e2` The Wet
Stacks, `ls-e3` Cross-References, `ls-e4` The Card Room.

| id | Title | What happens |
|---|---|---|
| `ls-b1` | Filed Under: Help | Four mugs. Oona docks sideways on purpose. A signpost thinks it is a hat stand. Clove catalogs the heroes ("Tenders, two, matching") and explains: without a card, a thing loses track of what it is. Teaches Unbound in one line. Fray gets a label and is delighted. |
| `ls-b2` | Finders, Users | The Pickings are rafting on an archive door. Each side blames the other for the unbinding: hoarders, says Bramble; looters, says Clove. **Crossroads 1** `ls-c1`: take the Tidy's request to the Pickings by the proper form, or go straight to Bramble with a favor. Sets `trust`. |
| `ls-v3` | (trailhead) | The tunnels between archive and salvage yard. Every third shelf has a gap the shape of something useful. |
| `ls-b3` | See Also | Every catalog card ends "See also:" and points at something the Pickings took and used. The catalog was never a list of things; it was a list of what things are for. Nothing in the archive has been used in years, so it came unbound; nothing in the yard has a card, so it is losing track too. The heroes find the old Tender pair's logbook holding a door open, catalogued as "Doorstop, one". The codex opens (pages `ls-hh-1..3`). **Crossroads 2** `ls-c2`: file the logbook with the Tidy, or take it along. Sets `logbook`. |
| `ls-b4` | Filed Under: Friend | After the Misfile: the pull, the Mooring re-tied, the line lights. Clove drinks from the mug. Bramble's card goes back in the drawer it came from. |
| `ls-fest` | The Filing Party | The Tidy lend things out for the first time; there is a form; the form is one line long. Toast, star, lodger (list `ls-lodgers`: Fennel Bowline, Teasel Luff, the Spoon if `spoon` is 2). |

Node scenes (expedition tag, Trait, difficulty): `ls-n-shelf-life` (1, Wits, 1) jars that have lost track of
their contents, relabel by sniffing; `ls-n-high-shelf` (1, Brawn, 1) one of you is the ladder;
`ls-n-quiet-room` (2, Finesse, 2) settle an alarm before it goes off in the reading room; `ls-n-door-formerly`
(2, Finesse, 1) steer a homesick door; `ls-n-misc` (3, Wits, 0) the Miscellaneous drawer has got out, herd it;
`ls-n-salvage-rights` (3, Heart, 2) one crate, two claims, arbitrate; `ls-n-nap-bridge` (4, Brawn, 2) a
footbridge believes it is a nap, hold it steady and cross; `ls-n-the-fine` (4, Heart, 1) talk Fennel down from
a fine he has calculated to eleven decimal places.

Camps: `ls-camp-1` a reading alcove, bedrolls shelved under B; `ls-camp-2` the returns desk, nothing has been
returned; `ls-camp-3` a dry landing above the Wet Stacks, fish reading over your shoulder; `ls-camp-4` the
salvage yard, everything around the fire is doing a second job; `ls-camp-5` a card drawer big enough to sleep
in, labelled Tenders, two; `ls-camp-6` the roof, the whole archive below with its lights on.

Side errands: `ls-q-spoon` The Spoon Who Would Be Boat (help it reach the sea or talk it round; both are fine;
sets `spoon`); `ls-q-due-back` Due Back (return a book sixty-one years late and negotiate); `ls-q-see-also`
See Also (pair job: one partner finds the thing, the other finds its card); `ls-q-door-formerly` Shelf Help
(the Pickings need a shelf, the Tidy need a thing mended; trade the favors); `ls-q-lost-property` Lost
Property, Self (Fennel has mislaid his own label and is not certain he is still Fennel).

Tending: `ls-tend-1` Reading Room Hours (the reading room has opening hours and a tea urn); `ls-tend-2` On
Loan (the logbook's desk, or its absence, depending on `logbook`); `ls-tend-3` Small Craft Warning (the Spoon,
wherever it ended up).

**Chapter 5 — Lukewarm (Emberglass Springs).** Expeditions: `es-e1` The Lower Pools, `es-e2` Glassblowers
Row, `es-e3` The Vents, `es-e4` Between the Houses.

| id | Title | What happens |
|---|---|---|
| `es-b1` | Tepid Welcome | The mugs have initials. The famous springs are the temperature of a polite handshake. Two bathhouses face each other across the main pool and both owners greet the heroes at once with rival towels. Sorrel is already here with a leaflet: one vent each, no sharing, no upkeep. |
| `es-b2` | Two Towels | Each house claims one Tender: hero `a` lodges at the Simmer with Saffron, hero `b` at the Steep with Juniper, and each hears one side. The two accounts are word for word the same with the names swapped. **Crossroads 1** `es-c1`: hear Sorrel's offer to separate the plumbing, or decline with thanks. Sets `heard-sorrel`. |
| `es-v3` | (trailhead) | The path up to the vents. Two sets of small wet footprints, one from each house, both trying not to be seen. |
| `es-b3` | The Dam and the Other Dam | Each owner quietly dammed a vent to get ahead. Between them the two dams stop the water mixing, so both pools went lukewarm. Both dams are built of the same blue glass: halves of things the two made together. Sorrel, passing, ties off a loose valve with a perfect Tender's hitch without thinking, and says a little about holding one end of a line for a year (6.5). **Crossroads 2** `es-c2`: each tell your own house, or bring both owners up to the vents. Sets `told`. |
| `es-b4` | Warm Regards | After the Cold Shoulder: the pull, the Mooring, the line. The owners discover they gave the same instructions. Neither apologizes. Saffron scores the water nine out of ten and Juniper says "the establishment opposite has a point". |
| `es-fest` | Opening Night, Again | Both bathhouses hold the festival, in the pool between them, so nobody has to pick. Toast, star, lodger (`es-lodgers`: Basil Thimble, Ash Ratline, a settled warm front). |

Node scenes: `es-n-towel-diplomacy` (1, Heart, 1); `es-n-blown-glass` (1, Finesse, 2) two breaths at the same
pace on one pipe; `es-n-cold-feet` (2, Heart, 0) a Dawdle is sitting in the path and cannot be hurried, so sit
with it; `es-n-thermometer` (2, Wits, 1) two thermometers disagree and one rounds up; `es-n-steam-room` (3,
Brawn, 1) an unattended boiler; `es-n-the-queue` (3, Wits, 2) Basil's alternate days have got out of step;
`es-n-pumice` (4, Brawn, 2) a boulder across the vent path; `es-n-glass-eye` (4, Finesse, 1) fetch a
half-finished bowl off a cooling rack without anyone from the other house seeing who made it.

Camps: `es-camp-1` both heroes up to their chins in water that is nearly warm; `es-camp-2` the glass kilns,
banked for the night; `es-camp-3` a black-sand beach, the kettle sulking; `es-camp-4` the Simmer's back room
(lines for `a`); `es-camp-5` the Steep's back room (lines for `b`); `es-camp-6` the vents, where it is
actually hot.

Side errands: `es-q-warm-regards` Warm Regards (a blanket goes back and forth between the houses until someone
admits to knitting it; sets `blanket`); `es-q-leaflet-drop` Leaflet Drop (Sorrel's leaflets have typos and the
heroes are asked, stiffly, to proofread); `es-q-half-a-recipe` Half a Recipe (pair job: each owner holds half
of the bath-salt recipe; one partner collects each half); `es-q-lost-steam` Lost Steam (a small Squall wants
somewhere to sulk in peace); `es-q-second-opinion` Second Opinion (Ash wants an honest word about the bottles).

Tending: `es-tend-1` A Proper Soak (the rest stop the chapter earns; text varies with `blanket`);
`es-tend-2` Joint Venture (one sign over both doors, argued about); `es-tend-3` Bottle Garden (Ash's bottles,
now sold as bottles).

**Chapter 6 — Going in Circles (The Becalm).** Expeditions: `bc-e1` The Outer Ring, `bc-e2` Standstill
Proper, `bc-e3` The Long Way Round, `bc-e4` The Middle of It.

| id | Title | What happens |
|---|---|---|
| `bc-b1` | Flat Calm | Marigold's biscuits. No wind, so Oona cannot bring the ferry in and the heroes row. A town made of ships moored hull to hull. Mallow logs them: "Arrivals: two. First this decade. Departures: none." Everyone is kind. Nothing is wrong. |
| `bc-b2` | Same Again | The heroes settle in and it is lovely: Clover's loaf, the evening concert of the same three songs, a berth with a view. Lines from Beat 1 come round again, word for word, and nobody remarks on it. **Crossroads 1** `bc-c1`: Mallow offers the berth "for as long as you like". One more day, or go and look at the current. Sets `stayed`. Choosing one more day plays `bc-camp-day-off` and costs nothing. |
| `bc-v3` | (trailhead) | Following the current. It is an easy walk. Fray keeps getting ahead and arriving from the other direction. |
| `bc-b3` | The Long Way Round | The current has not stopped. It goes round in a perfect, comfortable circle, and after a day and a half of following it the heroes arrive at a berth with two bedrolls in it, and the bedrolls are theirs. The tangle at the middle of the Becalm is made of their own good days. Nobody here is wrong to like it. The only trouble is that a line which never leaves the loop goes slack at the far end. |
| `bc-b4` | Round and On | After the Rut: the pull, the Mooring, the line. The circle becomes a spiral; the town stays exactly where it is and things can come and go. Mallow writes on the blank page: "Departures: two. Arrivals: expected." Then, for the log, **Crossroads 2** `bc-c2`: "And you two. What is your pace?" Sets `pace`. |
| `bc-fest` | Tuesday, With Additions | The usual concert, with a fourth song if `fourth-song` is set and an attempt at one if not. Clover bakes the same loaf. It is still excellent. Toast, star, lodger (`bc-lodgers`: Breeze Lanyard, Clover Sheet, the Figurehead). |

Node scenes: `bc-n-tuesday` (1, Heart, 1) it is Tuesday again and you are asked to judge the concert;
`bc-n-the-usual` (1, Wits, 0) order something else at the bakery without anyone minding;
`bc-n-rowing-club` (2, Brawn, 1) they row in a circle on purpose, join in;
`bc-n-weather-report` (2, Wits, 2) show Breeze what wind is with what you have in your kitbag;
`bc-n-one-way-wheel` (3, Finesse, 2) a ship's wheel that only turns one way;
`bc-n-figurehead` (3, Brawn, 2) turn the Figurehead round, gently, to see the other horizon;
`bc-n-sitting-out` (4, Heart, 1) a check where the scene first offers a `choice` to simply wait, and waiting
leads straight to the clean branch; `bc-n-kite` (4, Finesse, 1) Breeze's kite, a jar, and one small breeze.

Camps: `bc-camp-1` no wind, the fire burns straight up; `bc-camp-2` the same berth as last time, by choice;
`bc-camp-3` a deck with forty years of other people's deck chairs; `bc-camp-4` the bakery roof, warm from
below; `bc-camp-5` the outer ring, where you can see the water not moving; `bc-camp-6` the middle of it;
bonus `bc-camp-day-off` a whole day in which nothing happens and it is the best day of the trip.

Side errands: `bc-q-a-good-story` A Good Story (pair job: Barnaby has an oar and wants a story for it; each
partner's hero tells half); `bc-q-long-way-round` The Long Way Round (take the slow way; nothing happens;
choice-only, no check, full reward); `bc-q-second-verse` Second Verse (teach the band a fourth song; sets
`fourth-song`); `bc-q-wind-small-one` Wind, Small, One (catch a breeze in a jar for Breeze);
`bc-q-departures-one` Departures: One (a nervous dinghy would like to leave and come back).

Tending: `bc-tend-1` Arrivals (a visiting boat; Mallow is beside himself, calmly); `bc-tend-2` Fourth Song
(the band's repertoire, as it now stands); `bc-tend-3` The Other Loaf (Clover has tried the second recipe).

### 6.4 Barnaby inserts

A Barnaby insert is three beats placed at the top of the **next Kettle stop vignette** after a `short-*` flag
is set: two lines and a `give`. Each plays once (`if: [{flag:'short-x', op:'set'}, {flag:'barnaby-x', op:'unset'}]`,
and its `give` sets `barnaby-x`). Six in the pack. The gift restores the supply the mixed band cost, plus 1
of the region's first material.

The trader node is always Barnaby. Trader stock per region (4 slots): one regional item at Fine rarity; two
material bundles (3 of each of the region's two materials); one **"short of" slot** holding 4 of whichever of
the four materials the party currently holds least of (if `rpg-expedition` cannot compute that, the region's
second material). Six greeting lines per region.

### 6.5 Two scenes with special duties

**Sorrel's history (inside `es-b3`).** Plain register, no jokes inside it, eight beats at most, no lesson
drawn. Sorrel reveals only this: once half of a Tender pair; the partner retired; Sorrel held the line alone
for a year. Not revealed: the partner's name, any link to Hale and Hartley, any change of heart. If
`heard-sorrel` is 1, two extra lines make it slightly warmer.

**The pace (inside `bc-b4`, Crossroads `bc-c2`).** Options: "A knot a day" (`pace` 1), "Long weekends"
(`pace` 2), "As the wind says" (`pace` 0). Mallow writes the answer in the log either way and reads it back
with approval; no option is better, worse, or commented on. In Sync line: "Mallow writes it once. 'Same
answer. Saves ink.'" Split line: "Mallow writes both down and draws a small ferry between them." A split is
settled by the ordinary Crossroads rule. The closing line always says the choice can be changed whenever they
like ("The log has an eraser. It is the most used thing on this desk.").

### 6.6 Original examples

**A. Beat scene, complete** (`ls-b1`; builder helpers `line`, `banter`, `spotlight`, `choice`, `give` are in
`shared/build.ts`):

```ts
scene('ls-b1', 'Filed Under: Help', 'beat', [
  line('narrator', 'The Ropewalk, early. There are four mugs on the shelf. There have always been two.'),
  line('marigold-bilge', 'Stocktake. We had spares. Do not read anything into crockery.'),
  line('marigold-bilge', 'Ledger Shoals. The Tidy keep one of everything there, labelled. Lately the labels are coming off.'),
  line('dabble', 'I have written that down as "the tables are coming off". Is that worse?'),
  banter('ls-banter-setting-out'),
  line('narrator', 'Captain Oona Tack brings the ferry in sideways, on purpose, and nobody can prove otherwise.'),
  line('narrator', 'The archive stands half in the sea. On the jetty, a signpost is fairly sure it is a hat stand.'),
  line('clove-fathom', 'Tenders, two, matching. Condition: travel-worn. I am Clove Fathom, archivist, one.'),
  line('clove-fathom', 'The catalog has come unbound. Without a card, a thing loses track of what it is. That spoon believes it is a boat.'),
  spotlight('wits', 2, '{hero} notices the spoon has a small, hopeful sail.'),
  choice('either', [
    opt('cards', 'Ask about the cards', 'ls-b1-cards'),
    opt('spoon', 'Ask about the spoon', 'ls-b1-spoon'),
  ]),
  at('ls-b1-cards', line('clove-fathom', 'Forty thousand cards. Each one says what a thing is and, underneath, something else. I have never read the underneath.'), goto('ls-b1-join')),
  at('ls-b1-spoon', line('a-spoon', 'Permission to come alongside. I am told I draw very little water.'), goto('ls-b1-join')),
  at('ls-b1-join', line('clove-fathom', 'Labels do not stick here, at present. Whatever you put on a thing, put it on quickly, and have the other one of you use it.')),
  line('fray', '(Fray has been labelled. The label reads "String, enthusiastic". Fray is delighted.)'),
  give({ flags: { arrived: 1, mugs: 4 } }),
], { expedition: 1, yarn: { kind: 'arrive', text: 'We have come to Ledger Shoals, where everything has a label except, lately, everything.' } });
```

**B. Node scene with a check, complete** (`ls-n-high-shelf`):

```ts
scene('ls-n-high-shelf', 'High Shelf', 'node', [
  line('narrator', 'Top shelf, far end: a box marked "Open in case of two Tenders". The ladder is catalogued as Ladder, decorative.'),
  line('fennel-bowline', 'It is load-bearing in the sense that it bears looking at.'),
  line('narrator', 'One of you could be the ladder.'),
  check('brawn', 1, { setback: 'hs-set', mixed: 'hs-mix', clean: 'hs-clean', flourish: 'hs-fl' }),
  at('hs-set', line('narrator', 'You both go over, slowly, like a decision being reversed. The box lands on top of you. It is open now.'),
     give({ mats: { 'weathered-plank': 1 } }), goto('hs-end')),
  at('hs-mix', line('narrator', 'The box comes down. So does a decade of dust, which files itself under your fur.'),
     give({ mats: { 'tumbled-glass': 1 }, supplies: -1 }), goto('hs-end')),
  at('hs-clean', line('narrator', 'Up, reach, down. {a} and {b} do not discuss who was the ladder. It was a good ladder.'),
     give({ mats: { 'tumbled-glass': 2 } }), goto('hs-end')),
  at('hs-fl', line('narrator', 'Inside, under the glass: a note in two hands. "Well reached. H. and H."'),
     give({ mats: { 'tumbled-glass': 2 }, loot: 'ls-loot-cache' }), goto('hs-end')),
  at('hs-end', line('fennel-bowline', 'I will update the card. Ladder, decorative; Tenders, structural.')),
], { expedition: 1 });
```

**C. Crossroads** (`ls-c2`, inside `ls-b3`):

```ts
spotlight('heart', 2, '{hero} notices the last page is not written on. It has been left open.'),
crossroads('ls-c2', [
  opt('keep', 'File it with the Tidy', 'ls-b3-kept', { set: { logbook: 1 } }),
  opt('use',  'Take it along',         'ls-b3-used', { set: { logbook: 2 } }),
], { together: true,
     inSync: 'You each said it at the same moment, and then each pretended you had not.',
     split:  'Two good answers. The current takes the book gently one way; the next call goes the other.' }),
at('ls-b3-kept', line('clove-fathom', 'Logbook, one. Filed under: in use. That is a new drawer. I had to make it.')),
at('ls-b3-used', line('bramble-halyard', 'Good. A book wants reading. I have already started the margins for you.')),
```

**D. Camp vignette and banter set** (`ls-camp-5`, `ls-banter-drawer`):

- Settle: "Camp is a card drawer big enough to sleep in. Somebody has labelled it. Tenders, two."
- Lodger line (Fennel Bowline): "Fennel has catalogued the fire as Fire, ours, and looks ready to defend it."
- Banter: `a` "The kettle has a label now. It says Kettle, ours." / `b` "It is not wrong." / `a` "It also
  labelled the tea. And the steam." / `b` "What did it put on us?" / `a` "Tenders, two. See also: each other."
- Variant for a wry temperament on the last line: "Tenders, two. Handle with tea."

**E. Side errand, pair job** (`ls-q-see-also`):

```ts
quest({ id: 'ls-q-see-also', title: 'See Also', giver: 'clove-fathom', requires: [{ flag: 'arrived', op: 'set' }],
  steps: [
    { id: 'thing', by: 'each', sceneId: 'ls-q-see-also-thing', text: 'Find the lamp that thinks it is a jar.' },
    { id: 'card',  by: 'each', sceneId: 'ls-q-see-also-card',  text: 'Find the card that says what it is.' },
    { id: 'match', by: 'either', sceneId: 'ls-q-see-also-match', text: 'Introduce them.' },
  ],
  rewards: { xp: 30, bundle: { mats: { 'tumbled-glass': 3 }, loot: 'ls-loot-cache' } } });
```

The match scene ends: narrator, "The card is read aloud. The jar stands up straighter, clears its throat, and
is a lamp."

**F. More lines, one per content type**

1. Snarl line, the Misfile, pointing at hero `a`: "File under: {b}. No. File under: {a}, see {b}."
2. Snarl line, the Cold Shoulder, on a crack: "One side thawed. The other was not asked."
3. Snarl line, the Rut, on a resisted move: "The Rut has seen that one. It hums along."
4. Regroup scene, the Rut: "You sit down by the Kettle. The Rut sits down too; it has seen you do this.
   Try the thing neither of you has tried."
5. Codex, Wind-Up Worry: "Counts down to something. It will be loud, and then it will be fine. It has not
   been told the second part." (semantics-dependent hint follows: "Two pairs of paws on it at once and it
   loses its place.")
6. Codex, Comfort Zone: "Very comfortable. That is the whole difficulty."
7. Item text, Expired Library Card: "Expired during a previous administration. Still gets you in. Nobody
   has the heart."
8. Yarn, Dabble, chapter 4 tied: "The heroes argued with a drawer, and I am told the drawer started it."
9. Yarn, Dabble, chapter 6: "Day 3 at the Becalm. Or day 2 again. The bread was excellent both times."
10. Logbook page `ls-hh-3`: "Every line we have walked is tied to another, and that one to another. We
    followed it back once, most of the way. There is a first one. We are not saying where. It likes its
    privacy. H. and H."
11. Sorrel, at the vents: "I held a line for a year, after. One end. You would be surprised how long a
    person can." Then: "And then you start to think the weight is the line's doing. So. Leaflets."
12. Mallow, on arrival: "Arrivals: two. Departures: none. That is the news. It is good news. It is the
    same news."
13. Clover: "Same loaf as yesterday. I got it right one spring and saw no reason to stop."
14. Barnaby insert, `short-oar`: "You appear to be one oar short. I am one oar long. Funny old sea." Then:
    "No charge. I will put it on your tab. There is no tab."
15. Tending, `ls-tend-1`: "The reading room has hours now. They are posted. Bramble is using the returns
    desk as a returns desk and looks faintly scandalized."
16. Kettle prompts: Sparks, Ledger Shoals: "If today were filed under one word, which word?" Embers,
    Emberglass: "Who warmed you up this week, and how?" Embers, the Becalm: "Which of our routines would
    you keep exactly as it is? And which would you swap, once, to see?"

### 6.7 Kettle prompts

Nine prompts through `definePrompts`, tagged with their region: two Sparks and one Embers per chapter, no Deep
Coals. Every prompt obeys the overview's inclusive rules and asks for nothing that could be scored. If the
finished `ChapterPackInput` has no place for prompts, ship them as an unused data file and note it in the
README; nothing else depends on them.

### 6.8 Codex and logbook

- One entry per Loose End and per Snarl: two dry lines, then one hint line marked `semantics: true`.
- Logbook pages (codex kind `legend`): `ls-hh-1`, `ls-hh-2`, `ls-hh-3` granted by `ls-b3`; `es-hh-4`,
  `es-hh-5` and `bc-hh-6`, `bc-hh-7` granted by `flourish` bands in those chapters (two node scenes each are
  designated) and, for any page not yet found, by that chapter's Beat 4. Each page is 2 to 4 sentences in two
  alternating hands, with a footnote whose voice depends on `logbook` in chapter 4 only.
- The pages may hint that all lines lead to one, and that the old pair "stopped writing in this somewhere
  cold". They never name the First Mooring's location or say what became of either H.

### 6.9 Items

Eight bases per chapter: six ordinary and one Twin pair. One stat line each; a trait at Rare or better only.
Loot tags: `region:<regionId>`. Minimum item level is the chapter's first expedition level.

| id | Name | Slot | Stat | Trait (Rare and Storied) |
|---|---|---|---|---|
| `ls-date-stamp` | Fast Date Stamp | Tool | power | **Stamped**: marks you apply last 1 round longer |
| `ls-letter-opener` | Borrowed Letter Opener | Tool | power | none |
| `ls-tab-cardigan` | Cardigan with Tabs | Garb | ward | **Cross-Referenced**: when you cash a mark your partner applied, gain cover (power 15, 1 round) |
| `ls-dust-jacket` | Dust Jacket | Garb | poise | none |
| `ls-bookmark` | Travelled Bookmark | Charm | poise | **Keeps Your Place**: once per untangling, a hit that would leave you Frazzled leaves you at 1 Poise |
| `ls-library-card` | Expired Library Card | Memento | ward | **Relabel**: once per untangling, your first basic move on an unmarked Loose End also applies your Calling's first mark for 1 round |
| `ls-bookend-left`, `ls-bookend-right` | Left Bookend, Right Bookend | Charm | ward, power | Twin trait **Held Up**: with both halves worn, the party starts each untangling with 1 Tether |
| `es-tact-tongs` | Tongs of Tact | Tool | power | **Even Heat**: while your Poise percent is within 20 of your partner's, your steadies and covers are 20 percent stronger |
| `es-breath-pipe` | Second Breath Pipe | Tool | poise | **Second Breath**: your Rally restores 40 percent |
| `es-towel` | Formerly Fluffy Towel | Garb | ward | none |
| `es-bathrobe` | Deep Pocket Bathrobe | Garb | poise | **Deep Pockets**: start each untangling with 1 extra Focus |
| `es-pumice` | Pumice of Persistence | Charm | power | **Wear Down**: +10 percent to hits on a Loose End you also hit last round, to +30 |
| `es-warm-stone` | Slightly Warm Stone | Memento | ward | none |
| `es-tap-hot`, `es-tap-cold` | Hot Tap, Cold Tap | Memento | power, ward | Twin trait **Mixed Just Right**: with both worn, the first Splice of each untangling costs 2 Tether |
| `bc-oar` | Oar, Sold as Seen | Tool | power | **Long Stroke**: your Slow actions are 15 percent stronger |
| `bc-slippers` | Slippers of Staying | Garb | ward | **Stay Put**: Guard also gives you cover (power 10, 1 round) |
| `bc-hat` | Hat for No Weather | Garb | poise | none |
| `bc-windsock` | Pocket Windsock | Charm | power | **First Puff**: the action after your Guard is Swift |
| `bc-timetable` | Thumbed Timetable | Memento | ward | **Off Schedule**: a move different from your last one is 5 percent stronger |
| `bc-metronome` | Unhurried Metronome | Charm | poise | none |
| `bc-lantern-port`, `bc-lantern-starboard` | Port Lantern, Starboard Lantern | Charm | power, ward | Twin trait **Passing Lights**: with both worn, the first round of each untangling in which the heroes use different moves gives 1 Tether |

Twin pairs are **granted, not rolled**: the first time a Snarl is settled, each hero receives their half
(`a` the first listed, `b` the second), linked by `twinOf`, including a hero held by Fray. Key:
`twin.<chapterId>`, so it can never be granted twice. Each half is an ordinary item alone.

Loot tables per chapter (prefix `xx`; A and B are the region's materials: Ledger Shoals weathered plank and
tumbled glass; Emberglass ember salt and tumbled glass; the Becalm spare line and weathered plank). No table
contains Shells or Pearls.

| Table | Rolls | Entries (weight) |
|---|---|---|
| `xx-loot-common` | 1 | A 1 to 2 (40); B 1 to 2 (30); nothing (20); item with the region tag (10) |
| `xx-loot-knotty` | 2 | item with the region tag (30); A 2 to 3 (30); B 2 to 3 (30); the off-region material 1 (10) |
| `xx-loot-snarl` | 3 | item with the region tag (50); A 3 to 4 (25); B 3 to 4 (25) |
| `xx-loot-cache` | 1 | A 2 (35); B 2 (35); item with the region tag (30) |

---

## 7. Rewards, notifications, feed moments, stats

The pack calls no platform service. It supplies amounts inside Bundles (XP, materials, items, flags, codex)
and text; `rpg-save` and the features turn those into rewards, notices and feed posts.

| Moment | What the pack declares | Who acts on it |
|---|---|---|
| Untangling, knotty, Snarl | Loot table id; XP comes from the engine table (10, 20, 60) | `rpg.finishRun` |
| Node scene | `give` per band (4.7); XP 8 from the engine | `rpg.finishRun` |
| Side errand | `rewards.xp`: 15 one step, 20 two steps, 25 three steps, 30 pair job; a material Bundle | `rpg-quests` |
| Tending scene, filler | 2 materials, 1 material | `rpg.finishRun` |
| First Snarl settle | the Twin pair grant | `rpg.grant` with key `twin.<chapterId>` |
| Tie-up | the line lights (`rpg.tieLine`), star name, lodger pick | `rpg-story` |
| Pearls, Shells, Bond XP | nothing: only platform keys grant these (`quest.scene`, `pair.play`, `milestone.rpg.chapter`) | `rpgMoments` |

Text the pack supplies for platform moments (one set per chapter, in `text.ts`):

- **Feed lines**: chapter tied (weight 3), for example "The line to Ledger Shoals is lit. {a} and {b} sorted
  it out, literally."; Snarl settled, "The Misfile has been filed. Under: settled."; Twin gear completed,
  "A pair of bookends, reunited. They are holding up nicely."
- **Together invitations** (for `TogetherCard` and the one `turn` notice per run): always an invitation,
  never a debt, never a time. "The Misfile will keep. It is ready when you both are." "Two valves, two
  Tenders. Yours is the one on the left." "The Rut is going nowhere. That is rather the point."
- **Keepsake card** title and subtitle per chapter: "A Place for Everything, tied", "Ledger Shoals, with tea".

Stats: none of its own. Yarn kinds used: `arrive`, `crossroads`, `turn`, `snarl`, `tieup`, `festival`,
`errand`, `tending`.

---

## 8. Juice and delight

Content-side hooks only; the features animate them.

- **Name cards** over the heroes in the Misfile fight, in catalog-card style, flipping with a paper snap each
  re-file. The drawer's lines use the wrong hero's name on purpose (`{b}` when pointing at `a`).
- **Two tallies** for the Cold Shoulder, drawn as two rows of icicles that become drips. A crack is a short
  sharp line across the Snarl that heals in the same beat.
- **Three chips** for the Rut that slide along like beads on a loop. On an Out of step round the loop
  visibly wobbles out of round, a little more each time, until phase 3 it is a spiral.
- **Settle forms**: every Loose End's `becomes` text is shown as it relaxes ("A stamp that says NOW.").
- **Fray**: one bracketed stage direction in every beat scene and every festival; Fray gets labelled in
  chapter 4, steams gently in chapter 5, and in chapter 6 keeps arriving from the opposite direction.
- **Mugs**: the Ropewalk shelf count rises in the chapter 4 Beat 1 text; the camp scene's kettle state for
  each vignette is declared (`cold`, `warming`, `whistling`) so `CampScene` matches the line.
- **Sound cues** are named, not made: scenes may tag a beat `sfx: 'kettle' | 'reveal' | 'lineLit' | 'knot'`
  from the `rpgSfx` list; no other ids.
- **Callbacks**: chapter 6 deliberately repeats four lines from its own Beat 1 inside Beat 2, unchanged. The
  repeat is the joke; nobody in the scene points at it.

---

## 9. Accessibility and settings

- Every Snarl rule is readable without colour or motion: Keep and Use piles have glyphs and words; East and
  West are named and placed left and right; the Rut's chips carry the move's icon and its name.
- Each Snarl phase, pile, side and chip has a plain-text description string for the battle log and screen
  readers (for example "Keep pile: 1 of 2 untied. You are filed under Keep.").
- No timed input anywhere in the pack. Pull steps have no clock. The `fuse` countdown counts rounds, not
  seconds.
- Reading load: lines at most 220 characters; scenes can be advanced beat by beat; every scene is stored for
  re-reading by `rpg-chronicle`.
- Text never relies on a pun to carry information a player needs; hints are literal.
- Names are sayable at first sight and contain no apostrophes.
- Settings: none of its own. The pack honours campaign tuning (gentler, standard, knottier) only through the
  engine; it defines no per-chapter difficulty.
- Content safety: PG; no alcohol, religion, money worries, family structure or body references; the bathhouse
  chapter describes water, steam and towels and nothing else.

---

## 10. Acceptance checklist

1. `src/kits/rpg-pack-midwaters/index.ts` default-exports a `ChapterPack[]` built only with `definePack`,
   with chapter 4 first; `node scripts/check.mjs rpg-pack-midwaters` is clean.
2. The `rpg-content` suite (`validateAll`) reports zero problems for this pack: shapes, unique ids, all
   references, flags both written and read, text lint, art ids resolved through `art()`.
3. Every chapter loads **alone**: `buildIndex(core, [oneChapter])` resolves every reference for each of the
   three chapters.
4. Quantities match section 6.1 exactly for every chapter that is shipped (or the lean cut in 11.5, stated in
   the README).
5. The balance gate passes: every encounter's settled rate and median rounds sit inside its band on at least
   200 seeds.
6. Path parity (chapter 4): for each of the 24 chapter 4 encounters, the gate's result with a party on Path 1
   and on Path 2 of the same Calling differs by at most 8 points of settled rate and 1 median round, for at
   least six Calling pairs.
7. Each Snarl is settled within its band in all three tempos in simulation: Live (two policies), Relay
   (3-round volleys), Echo (one hero run by `echoAction` with default Standing Orders). Echo's median is at
   most 2 rounds longer than Live.
8. Non-vacuous: across the seeds, each Snarl test observes at least one full untie, one landed wind-up, and its
   own rule firing (a re-file, a crack, an Out of step round).
9. No pull step can dead-end: for every step and each end, at least one option holds, and with rule
   `no-repeat` the number of options is at least the number of steps.
10. Every `check` has four bands that each reach the scene's final beat; no scene has an unreachable beat; no
    choice set can be fully gated off.
11. 1,000 seeds per region generate valid expedition maps with zero fallbacks, and the three hand layouts
    validate.
12. The XP walk in 4.1 holds: main path only, never together, arrives at each Snarl at most 2 levels under it.
13. No copy contains a banned word from overview section 8 (including the lodger rule in 6); no hero pronouns;
    names within length limits.
14. Marigold's three mug beats, six Barnaby inserts, Sorrel's history scene and the pace Crossroads are
    present and reachable.
15. Raw size of each chapter folder is under 110 KB; the built pack chunk is under 60 KB gzipped.
16. **Two-phone scenario** (run through `rpg-battle` and `rpg-story` once they exist; recorded in the README):
    on two phones in one Raft at party level 12, open `ls-snarl` together. Both phones show the two name
    cards with opposite filings. A seals a mark-applying skill, B seals a basic move; on reveal both phones
    show one Keep and one Use Knot untie in the same round and the Stagger. At the next wind-up both phones
    show the cards swapped.
17. **Two-phone, async**: B closes the app. A seals a 3-round Relay plan and sees the "ready when you both
    are" card with no time on it. B opens later, seals, and both phones show the same three rounds and the
    same state hash. Then, with B marked Ashore, A continues at once with Fray, and Fray's hero unties its
    own pile.
18. **Two-phone, pull**: A completes all three steps of "Keep and Use" at their end and leaves. B opens the
    tie-up later, completes their end including one wrong pick (slip line, immediate re-pick, no cost), and
    both phones play the reveal and light the line; each hero's Kitbag holds their Bookend.

---

## 11. Build notes

### 11.1 Size and order

L: about 2,900 lines, almost all data. Build strictly in this order, shipping after each step:

1. `shared/` and **chapter 4 complete** (the must-have). Export `[ch4]`.
2. Chapter 5. Export `[ch4, ch5]`.
3. Chapter 6. Export `[ch4, ch5, ch6]`.

A chapter that is not complete is left out of the default export entirely; `hasChapter` then reports it
missing and the hub shows the next island as not yet reachable. Never export a partial chapter.

### 11.2 Files

```
src/kits/rpg-pack-midwaters/
  index.ts              default export; MIDWATERS constants
  README.md             what shipped, final encounter tables, mapping decisions (11.4), lean cuts
  shared/ids.ts         chapter, region and npc ids; prefixes                       (~40 lines)
  shared/art.ts         art(want) with fallbacks; artRefs                           (~60)
  shared/build.ts       line, banter, spotlight, choice, crossroads, check, at, goto, give, scene, quest,
                        encounter, pool: pure functions returning plain data        (~120)
  shared/bands.ts       bands and budget points                                     (~30)
  ch4/index.ts          definePack call                                             (~40)
  ch4/region.ts         RegionDef, condition, rules, hand layout, trader            (~70)
  ch4/foes.ts           5 Loose Ends, codex entries                                 (~80)
  ch4/encounters.ts     24 + Snarl encounter                                        (~60)
  ch4/snarl.ts          SnarlDef, landing effects, pull                             (~130)
  ch4/beats.ts          4 beat scenes, trailhead, festival, regroup                 (~220)
  ch4/nodes.ts          8 node scenes, 3 fillers                                    (~200)
  ch4/camps.ts          6 vignettes, 6 banter sets, Barnaby inserts                 (~110)
  ch4/quests.ts         5 errands and their scenes, 3 Tending scenes                (~190)
  ch4/items.ts          8 bases, 5 traits, 4 loot tables                            (~90)
  ch4/text.ts           Snarl lines, hints (semantics flag), Yarn, feed, invitations, logbook, prompts (~90)
  ch5/…  ch6/…          the same eleven files each
  pack.test.ts          structure, quantities, self-containment, flags, pulls, text, sizes
  sim.test.ts           Snarl tempo simulations, Path parity, XP walk
```

### 11.3 Pure-logic units and tests

The pack has almost no logic; what it has must be tested, and the data must be tested as data.

| Test | Asserts |
|---|---|
| `art()` | returns `want` when listed, `fallback` otherwise; never an unlisted id |
| builders | `check` produces four bands; `crossroads` always sets `together` and an `id`; `scene` rejects duplicate beat ids |
| quantities | section 6.1 counts per shipped chapter |
| self-containment | checklist item 3 |
| encounters | budget points within the kind's range; at most 4 foes; composition rules of 4.4; levels equal the table in 4.1 |
| shapes | each expedition's four untanglings carry four different shape tags |
| pulls | checklist item 9; every option label at most 18 characters |
| scenes | reachability; each hero slot speaks in every scene of 8 or more beats; trait and difficulty distribution of 4.7 |
| flags | the table in 5.2 matches what the data writes and reads |
| text | pack-local deny list (overview list plus the lodger word), length limits, no `{hero}` outside spotlights |
| XP walk | checklist item 12, computed with `xpToNext` |
| Snarl simulations | checklist items 7 and 8, using `startBattle`, `resolveRound`, `resolveVolley`, `echoAction` and two small scripted policies (a "splitter" that does its own pile or side, a "varier" that never repeats a move) |
| Path parity | checklist item 6, with party fixtures built from the engine's `fixtures` |

### 11.4 Reliance on `rpg-engine`, with fallbacks

Each Snarl rule needs one thing from the engine. If the finished engine has it under another name, use that.
If it does not have it, ship the fallback, keep all names and story text, rewrite only the hint lines, and
record the decision in the README. A fallback never blocks shipping a chapter.

| # | Needed | Used by | Fallback with the overview's plain `Knot` (`need`, `by`) |
|---|---|---|---|
| E1 | A Knot that unties when its hero **acts on a Snarl bearing the partner's mark** (`how: 'use'`), and Knot ownership that follows a per-fight filing which can swap each wind-up | The Misfile | Both piles are ordinary mark Knots: Keep `by` the Keep-filed hero, Use `by` the other. Re-filing becomes alternating `a` and `b` ownership in the authored pattern. The piles and name cards remain as labels |
| E2 | A pattern rule `even` (lead of 2 re-ties 1 and applies an effect), and Echo declining an action that would crack | The Cold Shoulder | Wind-ups of one East and one West Knot that land after 2 rounds, repeated; "cracking" is simply that wind-up landing when only one side is done |
| E3 | Per-Snarl `adapts` with a memory of 3 pooled hero moves, the Out of step bonus, and Fray's moves unread | The Rut | The engine's stock `adapts` on the Snarl. If Fray cannot be exempted, widen the Echo band for `bc-snarl` by 2 rounds and say so in the README |
| E4 | `PullDef` steps with per-end options and the rules `ok` and `no-repeat` | all three pulls | The steps become `choice` beats (`lead: 'alternate'`) ahead of a plain `pull` beat, with the same text; wrong picks lead to the slip line and back |
| E5 | Region-wide condition levers for the three rules in 4.2 | conditions | Unbound: mark duration -1 only. Lukewarm: starting Focus -1 only. No Wind: text only, plus the Pocket Windsock sold by the trader at Fine |
| E6 | Something that applies the `pace` flag to `campaign.settings.pace` (`rpg.setSettings`) | `bc-c2` | None needed for the scene. Mallow's last line points at the pace setting on the Adventure home, and the hub or story feature may read `flags['going-in-circles'].pace` later |
| E7 | A `supplies` field and a `loot` table reference inside `Bundle` | node scene bands | Drop the supply cost (use a `short-*` flag instead) and replace the table roll with 1 extra material |
| E8 | Item traits expressed as data for the 15 traits in 6.9 | items | Keep the item, its name and text; use the nearest trait from the core pack and note the swap |

### 11.5 v1 and later

**v1**: everything in sections 4 to 6 for chapter 4, then chapters 5 and 6 in order.

**Lean cut**, allowed for chapters 5 and 6 only if time runs out, and only if the content suite permits the
smaller counts: 6 node scenes, 4 camp vignettes with 4 banter sets, 4 side errands, 2 Tending scenes, no
Kettle prompts. Beats, Crossroads, Snarl, pull, festival, encounters and items are never cut. Record any cut
in the README with the ids left out; those ids stay reserved.

**Later**:

- Storied two-key recipes, one per region (a ribbon for the logbook, a mended two-spout pot, a fourth song
  sheet), and regional brews.
- Region errand destinations for the Ropewalk's timed errands.
- Temperament variants on more than one line per banter set.
- A second Sorrel scene at the Becalm for couples who heard Sorrel out in chapter 5.
- Tier-4 Loose Ends for a "knottier" replay of each region's expeditions.
- Deep Coals prompts for these regions, behind the mutual switch.
- A festival stall borrowed from the Play domain (deferred in the overview).

### 11.6 Risks

- **Type drift.** The engine and content kits are specified in parallel with this pack. Mitigation: section
  3.3 states needs, not shapes; every risky dependency has a fallback; all construction goes through
  `shared/build.ts`, so a field rename is a one-file change.
- **Art drift.** Local cast and item art may not exist. Mitigation: `art()` with fallbacks; the wishlist is
  exported.
- **Volume.** About 100 scenes is the real cost. Mitigation: chapter-by-chapter shipping, a stated lean cut,
  and scene budgets small enough that a scene is 60 to 120 seconds of reading.
- **The Rut and solo play.** If Fray's moves cannot be exempted, the Rut punishes absence. This is the one
  fallback that changes fairness; it is called out in E3 and must be reported, not hidden.
- **Preachiness at the Becalm.** The town is not corrected, emptied or pitied. Review rule for chapter 6
  copy: no character says what the heroes learned; nobody describes the circle as a problem except as a fact
  about one slack line; the loaf stays excellent.
- **Cross-pack name collisions.** Handled by the ownership rule in 3.3 and the lock file check.
