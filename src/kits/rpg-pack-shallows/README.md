# rpg-pack-shallows: The Shallows, chapters 0 to 3

Pure data: scenes, encounters, Snarls, pulls, camps, errands, festivals and gear for the first four islands. No logic, no React, no
storage. Features never import this kit: `rpg-content`'s registry finds it by its folder name and loads all four chapters as one lazy chunk.

## Public API

```ts
import type { ChapterPack } from '@/kits/rpg-engine';
declare const packs: ChapterPack[];   // [ch0, ch1, ch2, ch3], in index order
export default packs;                 // the only runtime export
```

Read it through `rpg-content`:

```tsx
import { useContent } from '@/kits/rpg-content';

const { index, status } = useContent(['ch0']);
if (status === 'ready' && index) {
  index.scene('ch0-sworn-in');               // SceneDef
  index.encounter('ch0-enc-loose-threads');  // EncounterDef
  index.snarl('ch0-harbor-knot');            // SnarlDef
}
```

In a test, or anywhere without React:

```ts
import { loadCore } from '@/kits/rpg-content';
import { buildIndex } from '@/kits/rpg-engine';
import packs from '@/kits/rpg-pack-shallows';   // tests only

const index = buildIndex(await loadCore(), packs);          // all four
const alone = buildIndex(await loadCore(), [packs[1]!]);    // or any one: each chapter stands alone
```

## What is in it

| | Ch. 0 Two Ends | Ch. 1 Too Much of a Good Thing | Ch. 2 What I Thought You Said | Ch. 3 Postage Due |
|---|---|---|---|---|
| Beat scenes / node scenes | 6 / 0 | 5 / 8 | 5 / 8 | 5 / 8 |
| Crossroads | 1 | 2 | 2 | 2 |
| Untanglings / knotty finales / Snarl with pull | 2 / 0 / 1 | 8 / 3 / 1 | 8 / 3 / 1 | 8 / 3 / 1 |
| Side errands / Tending scenes | 2 / 3 | 5 / 3 | 5 / 3 | 5 / 3 |
| Regional items | 6 | 8 | 8 | 8 |

About 6,100 to 6,500 words in each full chapter, and under 20 KB gzipped each.

## Fields the engine's types do not have

Typed in `_kit.ts` and attached to the same objects. A reader must have its own default for each.

```ts
interface ChapterExtras {                       // on ChapterDef
  beats: { arrive: Id; settle: Id[]; turn: Id; plan?: Id; tieup: Id };        // rpg-expedition
  questIds: Id[];                                                             // rpg-quests
  festival: { oona: string; toast: string; star: string; pickListId: Id };    // rpg-story, rpg-lodge
}
interface PullExtras { endCards: [string, string] }                           // on PullDef, one line under each end label: rpg-story
interface CacheDef { id: Id; lootTableId: Id; finds: string[] }               // on the pack, as `caches`: rpg-expedition
```

## Contracts for the features that play it

- `SceneDef.est` is in **seconds**.
- Every flag is local to its chapter's flag document. The pick-list option id is the lodger id (`bramble-cleat`, `odd-sock`), and
  `CampDef.vignettes[].withGuest` uses the same bare ids. Several lodgers are not people. The choice is saved as a position, so the order is frozen.
- Beat ids, option ids and every other id are frozen once shipped: `rpg-story` keys its marks and seals by them. `ids.lock.json` guards the rest.
- Lessons are looked up by encounter: `chapter.lessons[encounterId]` lists lesson ids.
- `{a}` and `{b}` are the two hero names in stable member order. Heroes are never given a pronoun, and no line says a partner is away.

## Do and do not

- Do add content through the constructors in `_kit.ts`. They refuse bad labels, lost targets, lopsided Crossroads and unfair puzzles.
- Do run `RPG_LOCK_WRITE=1 ./node_modules/.bin/vitest run src/kits/rpg-pack-shallows/content.test.ts -t "keeps every id"` after adding an id.
- Do run the long gate, `RPG_GATE_FULL=1 ./node_modules/.bin/vitest run src/kits/rpg-pack-shallows/content.test.ts`, after touching a battle or
  after `rpg-engine` or `rpg-content` changes a number. The normal run uses fewer seeds. `PACK_REPORT=1` prints the table.
  On a busy machine run it in slices with `-t` (`-t "land in band"`, `-t "either side: ch1"`, `-t "ch1-enc-overgrowth"`).
- Do expect one import warning from `scripts/check.mjs`: `content.test.ts` reads `../rpg-content/ids.lock.json`, which `rpg-content` allows packs to do.
- Do not rename or reuse an id, reorder a pick list, or refer from one chapter to another's ids.
- Do not define Loose Ends here; they are core's.

## Final encounters

Weight is plain 1, bruiser 1.6, slippery 0.6, knotty 2.5, summed over the foes. A test checks this table against the code.

| Encounter | Level | Foes | Weight |
|---|---|---|---|
| `ch0-enc-loose-threads` | 1 | Stray Thread x2 | 2 |
| `ch0-enc-sock-drawer` | 1 | Odd Sock x2 | 2 |
| `ch0-enc-harbor-knot` | 2 | the Snarl alone | 0 |
| `ch1-enc-stray-shoots` | 4 | Stray Thread, Limpet | 2 |
| `ch1-enc-lost-and-leafy` | 4 | Odd Sock x2, Kink | 2.6 |
| `ch1-enc-stuck-fast` | 5 | Limpet, Odd Sock | 2 |
| `ch1-enc-splice-school` | 5 | Stray Thread x2, Kink | 2.6 |
| `ch1-enc-mitten-weather` | 6 | Lone Mitten x2, Plot Twist | 2.8 |
| `ch1-enc-undergrowth` | 6 | Old Habit, Stray Thread | 2.6 |
| `ch1-enc-deep-shade` | 7 | Plot Twist, Odd Sock | 2.6 |
| `ch1-enc-thicket` | 7 | Plot Twist, Limpet | 2.6 |
| `ch1-enc-granny-knot` | 5 | Granny Knot, Limpet | 3.5 |
| `ch1-enc-grudge` | 6 | Grudge, Stray Thread | 3.5 |
| `ch1-enc-shed-door` | 7 | Granny Knot, Old Habit | 4.1 |
| `ch1-enc-overgrowth` | 8 | Limpet | 1 |
| `ch2-enc-heard-it-here` | 9 | Hearsay x2, Half-Truth | 2.6 |
| `ch2-enc-reed-rustle` | 9 | Hearsay x2, Kink | 2.6 |
| `ch2-enc-market-quarrel` | 9 | Tall Tale, Half-Truth x2 | 2.8 |
| `ch2-enc-lost-in-fog` | 10 | Lone Mitten x2, Limpet | 2.2 |
| `ch2-enc-second-hand` | 10 | Old Habit, Hearsay | 2.6 |
| `ch2-enc-stall-and-stall` | 10 | Plot Twist, Tall Tale | 3.2 |
| `ch2-enc-whisper-row` | 11 | Hearsay x3 | 3 |
| `ch2-enc-thick-of-it` | 11 | Tall Tale, Hearsay, Half-Truth | 3.2 |
| `ch2-enc-fish-story` | 10 | Fish Story, Hanger-On | 4.1 |
| `ch2-enc-grudge-in-fog` | 10 | Grudge, Hearsay, Half-Truth | 4.1 |
| `ch2-enc-whole-story` | 11 | Fish Story, Tall Tale, Half-Truth | 4.7 |
| `ch2-enc-rumor` | 11 | Hearsay | 1 |
| `ch3-enc-light-airs` | 12 | Sulk x2, Huff | 2.6 |
| `ch3-enc-returned-mail` | 12 | Lone Mitten x2, Sulk | 2.2 |
| `ch3-enc-cross-winds` | 12 | Cold Snap, Sulk | 2.6 |
| `ch3-enc-gossip-column` | 13 | Hearsay x2, Huff | 2.6 |
| `ch3-enc-held-post` | 13 | Old Habit, Sulk | 2.6 |
| `ch3-enc-ledge-traffic` | 13 | Key to Nothing x2, Lone Mitten, Sulk | 2.8 |
| `ch3-enc-two-huffs` | 14 | Huff x2, Cold Snap | 2.8 |
| `ch3-enc-undeliverable` | 14 | Key to Nothing, Huff, Sulk | 2.2 |
| `ch3-enc-tantrum` | 13 | Tantrum, Sulk | 3.5 |
| `ch3-enc-umbrella-stand` | 13 | Umbrella in June, Key to Nothing x2 | 3.7 |
| `ch3-enc-back-room` | 14 | Tantrum, Cold Snap, Sulk | 5.1 |
| `ch3-enc-return-to-sender` | 14 | Sulk | 1 |

### Tuning against the spec's lists

The first run of the gate put these outside their round band, or over a safety limit. Only line-ups, Snarl scale and Snarl move powers changed.

| Encounter | Spec | Shipped | Why |
|---|---|---|---|
| `ch1-enc-stray-shoots` | Stray Thread x2, Limpet | one Stray Thread fewer | 6 rounds, band ends at 5 |
| `ch1-enc-stuck-fast` | Limpet, Odd Sock, Kink | no Kink | 6 rounds |
| `ch1-enc-splice-school` | Stray Thread x3 | a Kink for the third | 6 rounds |
| `ch1-enc-undergrowth` | Old Habit, Kink x2 | Old Habit, Stray Thread | 6 rounds |
| `ch1-enc-deep-shade` | Limpet, Lone Mitten x2 | Plot Twist, Odd Sock | 6 rounds |
| `ch1-enc-thicket` | Plot Twist, Kink, Limpet | no Kink | 6 rounds |
| `ch1-enc-grudge` | Grudge, Stray Thread x2 | one Stray Thread | 9 rounds, band ends at 8 |
| `ch1-enc-shed-door` | Granny Knot, Old Habit, Stray Thread | no Stray Thread | 10 rounds |
| `ch2-enc-second-hand` | Hanger-On, Hearsay | Old Habit, Hearsay | 6 rounds with any helper |
| `ch2-enc-whisper-row` | Hearsay x2, Half-Truth x2 | Hearsay x3 | 72 percent of Poise in one round, limit 60 |
| `ch2-enc-thick-of-it` | Tall Tale, Hanger-On | Tall Tale, Hearsay, Half-Truth | 7 rounds |
| `ch2-enc-fish-story` | Fish Story, Hearsay | Fish Story, Hanger-On | keeps the Hanger-On in chapter 2, where a finale has room for it |
| `ch3-enc-held-post` | Hanger-On, Sulk | Old Habit, Sulk | 6 rounds |
| `ch3-enc-undeliverable` | Hanger-On, Key to Nothing, Sulk | Key to Nothing, Huff, Sulk | 7 rounds |

`ch1-enc-stray-shoots` and `ch1-enc-stuck-fast` weigh 2.0, just under the spec's 2.2 floor. A Clinger costs a pair more rounds than its weight says.

| Snarl | Spec's start | Shipped | Why |
|---|---|---|---|
| The Harbor Knot | 60 / 85 | 60 / 85 | in band as written |
| The Overgrowth | 80 / 100 | 60 / 80 | 15 rounds, and one pair settled it only 40 percent of the time |
| The Rumor | 80 / 100 | 80 / 100 | in band as written |
| Return to Sender | 80 / 100 | 70 / 70; Flurry 45 x2 (was 55), Gust 70 (was 80) | 14 rounds, and one pair never settled it |

Numbers are `scale.tanglePct / hitPct`. Two planned heroes with default loadouts settle all four nearly every time: inside the
content kit's 65 to 100 percent, above the 92 this pack's spec names. At least one hero is Frazzled in only 0 to 14 percent of those battles,
under the content kit's aim of 20 to 70 for a Snarl. Harder settings of the Overgrowth and Return to Sender drop single Calling pairs, mostly
ones with a Rigger or a Whipcord, under the gate's floor for the worst pair, so the average stays high to keep every pair in.

## Deviations from the spec

- **Lesson ids** carry the chapter prefix (`ch0-basic`, not `basic`), as the content rules require. Lesson bodies say "your partner", because
  the hero-name placeholders are not allowed there.
- **Beat scenes may run past 14 beats.** The spec's own swear-in does. Node scenes keep the limit.
- **Bunk blurbs do not change with a flag;** a pick list has no conditions. `burdock` is read in the plan and the festival, `tuesday` in an errand
  gate and the festival.
- **Extra flags** remember which half of a "both" errand is done (for example `opinion`, `lamps-left`, `gull-half`, `asked-quay`). `ch0-q-sole-mates` leads
  the second visitor to the half that is left instead of hiding a choice.
- **Sealed check flourishes** give an ember salt and a line, not a codex entry: the codex has no kind for lore.
- **Both heroes** get a Borrowed Boathook. Chapter 0's Tending scenes also have a line for each way.
- **Earlier lodgers** have a line at every later Kettle stop, beyond the spec's count of vignettes.
- **Lodger lines cross chapters:** a camp may name a lodger from an earlier chapter's bunk list. It only shows once that lodger lives there.
- **Snarl looks** travel in the pack's `extras.looks`; the engine's `SnarlDef` has no such field.
- **Word counts** count a string once, even when both ways of a Crossroads share it.
- **Three finales of chapter 1** are above the usual level for their tier, and two lines call Samphire "she". Both are allowed on purpose, with
  reasons, in `lint-allow.json`.
- **A wind-up overtaken** by the next phase, or by the end of the battle, counts as neither untied nor landed in the untying test. "At least one lands"
  is shown by a pair that only guards, because planned pairs untie every one of the Harbor Knot's.

**Art fallbacks used:** `ch0-fennel-bowline` and `ch1-the-wrasse` have no portrait and pass their own NPC id, which draws the neutral islander.
`folk-seal-1` (Tansy) is planned in `rpg-art-world`, and draws its fallback until then. Every other wanted id is drawn.

**Ids left out:** none. The lean cut was not used. Everything under "Later" in spec 11.5 is not built.

## Not verified yet

Checklist items 17 to 19 (two phones) need `rpg-hub`, `rpg-story`, `rpg-battle` and `rpg-expedition`, which did not exist when this was written.
Item 20, a person reading each chapter aloud, has not been done either.
