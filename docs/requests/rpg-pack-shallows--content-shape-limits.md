# rpg-content: three rules in `testing/schema.ts` refuse what the pack specs ask for

From: `rpg-pack-shallows`. To: the owner of `rpg-content`. Found by running `validateAll({ core, chapters: packs })` on the real packs.

**Status: all three granted** (`rpg-content` changed the schema; this pack's suite passes against it). Nothing is open.

## 1. `SceneDef.est` is held to 1..60

`scene` in `testing/schema.ts` has `est: opt(int(1, 60))`. In both pack specs `est` is **seconds**: `rpg-pack-shallows` 4.10 and 6
(node scenes 60 to 120, beat scenes 90 to 150, tie-ups about 240) and `rpg-pack-midwaters` 6 (`est: 110` in its own sample). Every beat
scene of every chapter is refused with `shape.type`, and a `shape.type` also stops all later rules from running.

Needed: `est: opt(int(1, 600))`.

## 2. A pull puzzle's option label is linted as a `title` (28 characters)

`pull.steps[].puzzles[].options[].label` is `text('title')`. The puzzle answers in `rpg-pack-shallows` 6.4 and 6.5 are whole sentences,
because telling two near-identical sentences apart is the puzzle ("I would cross the whole marsh for your soup." is 44).
Pull options are stacked full-width choices, not 18-character choice buttons.

Needed: `label: text('card')` (60 characters).

## 3. `camps[].vignettes[].withGuest` is held to an NPC id

`withGuest: opt(id('npc'))` reports `ref.missing` for every lodger line. A lodger is an **option of a chapter's bunk pick list**, saved and
looked up by its bare option id (`rpg-pack-shallows` 5.1: `bramble-cleat`, `odd-sock`, `a-gull`, `unclaimed-parcel`; `rpg-lodge` keys its
chatter by the same ids; `rpg-campfire` 4 turns `withGuest` into its `lodger`). Several lodgers are not people at all.

Needed: `withGuest` resolves when the id is an option of any `pickLists` entry of any chapter, or an NPC id (which keeps
`withGuest: 'ch4-bracken'` in the Midwaters valid). For example a `RefKind` `'lodger'` beside `'speaker'`.

Nothing else in the validator is in the way.
