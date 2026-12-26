# Writing a chapter pack

A pack is a folder `src/kits/rpg-pack-*/` whose `index.ts` has a default export: an array of `ChapterPack`. The loader finds it by its
folder name; nothing here has to be edited. Write each chapter through `definePack`, which fills defaults and checks nothing. The check
is your own test.

## The test every pack has

```ts
import { expect, it } from 'vitest';
import { buildIndex } from '@/kits/rpg-engine';
import { loadCore } from '@/kits/rpg-content';
import { balanceGate, mapGate, mergeLocks, validateAll } from '@/kits/rpg-content/testing';
import type { IdLock, LintAllow } from '@/kits/rpg-content/testing';
import coreLock from '../rpg-content/ids.lock.json';   // the one sibling file you may read
import packs from './index';
import allow from './lint-allow.json';
import lock from './ids.lock.json';

const core = await loadCore();
const index = buildIndex(core, packs);
const seeds = process.env.RPG_GATE_FULL === '1' ? 504 : 105;

it('is valid', () => {
  expect(validateAll({ core, chapters: packs, lock: mergeLocks(coreLock as IdLock, lock as IdLock), allow: allow as LintAllow })).toEqual([]);
});
it('lands in its bands', () => {
  const encounterIds = packs.flatMap((p) => p.encounters.map((e) => e.id));
  expect(balanceGate({ index, seeds, encounterIds }).filter((r) => !r.ok)).toEqual([]);
}, 600_000);
it('draws its maps', () => expect(mapGate({ index, seeds: 1000 }).filter((r) => !r.ok)).toEqual([]), 600_000);
```

Pass `artIds: [...ART_IDS, ...WORLD_ART_IDS]` and `plannedArtIds: WORLD_ART_PLANNED` from the two art kits to check the pictures too.

`@/kits/rpg-content/testing` is for `*.test.ts` files only. A test in this kit scans `src/` and fails when anything else imports it.

## How `validateAll` reports

Each issue has a `path` (`ch1.encounters.ch1-first-fronds.foes.0`), a `rule` and a message. If a **shape** rule fails, the later rules do
not run, so fix those first. Rules marked *review* are judgement calls: they pass once `lint-allow.json` has an entry with the same
`path` and `rule` and a `why` a person can agree with. An entry that matches nothing, or has no reason, is reported as `allow.stale`.

## What the rules want

**Ids.** Kebab-case, unique per kind, never reused. At most 40 characters. Everything a pack defines starts with its
chapter id (`ch1-…`), regions aside. A `replacedBy` id must exist, and nothing current may point at something deprecated. Flags are bare names inside their chapter;
another chapter's flag is read as `ch1:flag-name`. `sys-…` flags belong to the app: read them, never write them.

**Loose Ends.** One to four rules, the last one `{ k: 'always' }`, and one rule card per rule when you write cards. Every `use` is a move.
A tier 4 is `knotty`. Using a tier below its level (1, 3, 6, 9) is a review matter.

**Encounters.** One to four Loose Ends. Leave `band` out unless you mean it: plain 90 to 100 percent in 3 to 5 rounds, with a tier 4 80 to 100
in 5 to 8, a Snarl 65 to 100 in 9 to 12.

**Snarls.** Phases in falling `belowPct`. Every Knot pattern must be one that some pair can untie.

**Scenes.** Start with a section that has beats; reach every section; put nothing after an unconditional `goto`, `choice`, `crossroads` or
`check`. A choice needs one option without `if` or `needs`. A Crossroads has two to four options. A scene marked `together` needs a beat that takes two,
unless it is a tie-up; a `pull` belongs only in a tie-up. A check names its `setback`, `mixed` and `clean` sections. `est` is in seconds, 10 to 600.

**Quests.** No circles, and the main quest must be finishable from an empty flag set. A flag that is read but never written, or written but
never read, is a review matter.

**Loot.** Never Shells, Pearls or Bond XP. Weights of 1 or more, no circles, something for every Calling, and a family's keep in its tables.

**Banter.** Every set has at least one exchange without `a` and `b`: it is what a pair hears when nothing else suits them.

**Pictures.** Give every Loose End and Snarl of yours a line in `extras.looks`. It is the alt text.

**Rule cards.** "Every other round" is only true of a rule that needs 2 Focus when nothing else in the list spends or stalls. Play it out first.

**Camp vignettes.** `withGuest` is an option id of any chapter's `pickLists`, or an NPC id.

**Your own fields.** `extras` on a pack, scene, camp or option, plus `beats`, `questIds`, `festival`, `tending` and `tendingSceneIds` on a chapter
and `endCards` on a pull, may hold any plain JSON. Words in there are checked like any line. A new key anywhere else is an error: ask for it.

## Words

| Kind | Longest | For |
|---|---|---|
| `button` | 18 | choices, Crossroads |
| `name` | 22 | everything with a name |
| `item`, `title` | 28 | items; chapters, scenes, quests |
| `card`, `toast` | 60 | rule cards, puzzle answers; notices |
| `desc` | 90 | descriptions, alt text, settle lines |
| `prompt` | 140 | Kettle prompts |
| `line` | 220 | dialogue and narration |

A hero placeholder counts as 12 characters. `{a}` and `{b}` are the two heroes, for text both phones show. `{me}` and `{partner}` only in
buttons, toasts and cards. `{hero}` in spotlight text, `{star}` in feed lines. `{n}`, `{item}`, `{place}` anywhere.

- Nobody is harmed. No kill, attack, damage, enemy, boss, fight and their relatives. Tug, soothe, coax, hitch, loosen, settle.
- No pressure. No streak, missed, forgot, overdue, should, must, "waiting on you".
- No pronouns for the heroes, ever. For the cast they are a review matter. Never husband, wife, boyfriend, girlfriend and the like.
- "Host", "guest", "carry", "behind" and "catch up" are review matters: fine about a position, not about a person.
- Prompts assume nothing: no shared home, marriage, children, alcohol, religion, money or ability, and no fishing for complaints.
- US spelling, no apostrophe or emoji in a name, no double spaces, no asterisks: nothing here is markup.
- Retired words and real product names are on a list in `testing/words.ts`. Check one string with `lintText('…', 'button')`.

How everybody talks is in `cast.md`.

## The gates

`balanceGate` plays every encounter with all 21 pairs, using a decent, not perfect, player. A row is `ok` when enough battles settle, the
median length is in the band (a Snarl may run two rounds over) and no pair is more than 15 points under the floor. `frazzlePct` is only
reported; aim for 20 to 70 at a Snarl and under 25 elsewhere. `worstPair` is usually the one to look at.

When a row fails:

- **Too long:** fewer Loose Ends, a lower tier, or on a Snarl `scale: { tanglePct: 85, hitPct: 100 }` (both keys are needed).
- **Too easy, too quick:** the same the other way round. Raise `hitPct` in small steps; ten points can move the worst pair by twenty.
- **One pair far down:** it usually cannot reach a mark your Knots ask for. Use `any` for one of them.

Give the gate tests a long timeout. Use 105 seeds while writing and 504 (`RPG_GATE_FULL=1`) before you call the pack done; always a multiple of 21.
`mapGate` runs 1,000 maps for each kind a region has rules for; one invalid map or one fallback fails it.

## Lock and fingerprint

- **`ids.lock.json`** in your folder lists every id you ever shipped. Build it from `collectIds(core, packs)`, leave out what
  `coreLock` has, and only ever add. An id you no longer want gets `deprecated: true` and a `replacedBy`; it is not deleted, because it is in
  somebody's save.
- **Core only:** `RPG_LOCK_WRITE=1 ./node_modules/.bin/vitest run src/kits/rpg-content/ids.lock.test.ts src/kits/rpg-content/fingerprint.test.ts`
  adds new ids and rewrites the fingerprint. The fingerprint covers mechanics, not words. When it changes, raise `CONTENT_V` in `version.ts`
  by one in the same change; without that the write is refused. Until the first release, delete `fingerprint.json` and write it again.
