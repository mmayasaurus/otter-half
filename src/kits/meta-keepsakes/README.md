# meta-keepsakes: the Logbook

Keystones, collections, keepsake cards, named counters and the Numbers page. Import everything from
`@/core/keepsakes`; nothing here is imported by path from outside the kit.

- Demo without a session: `http://127.0.0.1:5173/src/kits/meta-keepsakes/dev/demo.html`
  (`?scene=full|young|empty|solo`, `?go=/logbook/sets`, `?theme=dark`, `?toast=raft|mine|many|top`, `?panel=1`)
- Check: `node scripts/check.mjs meta-keepsakes` · two phones: `node scripts/play.mjs meta-keepsakes`
- Dev fixtures in the real app: `/logbook?fixtures=1&reveal=1` adds one easy Keystone, opens both chapters and
  exposes `window.__otterKeepsakes`. None of it exists in a production build.

## For feature authors

**1. Ship a data-only `keepsakes.ts`** in your module folder. It is found by itself. Use a type-only import.

```ts
// src/features/word-dive/keepsakes.ts
import type { KeepsakesManifest } from '@/core/keepsakes';

export default {
  keystones: [{
    id: 'word-dive.deep-divers', moduleId: 'word-dive', title: 'Deep Divers', icon: '🤿',
    blurb: 'Dives the two of you have finished, in any order.', scope: 'raft',
    source: { stat: 'word-dive.plays' }, tiers: [5, 30, 100], pace: 3, unit: ['dive', 'dives'],
  }],
  numbers: [
    { id: 'word-dive.n-words', moduleId: 'word-dive', label: 'Words found', icon: '🔤', source: { stat: 'word-dive.words' } },
    { id: 'word-dive.n-h2h', moduleId: 'word-dive', label: 'Word Dive duels', icon: '🤿', source: { h2h: 'word-dive' } },
  ],
} satisfies KeepsakesManifest;
```

**2. Test it** (a broken definition is skipped in the app and fails `catalog.rules.test.ts` here):

```ts
import { expect, it } from 'vitest';
import { checkKeepsakes } from '@/core/keepsakes';
import manifest from './keepsakes';

it('has sound Keystones', () => expect(checkKeepsakes(manifest).filter((i) => i.level === 'error')).toEqual([]));
```

**3. Count.** A game that reports to `stats.record` needs no bumps for plays, wins and co-op clears: use
`'<id>.core.plays'`, `'<id>.core.wins'`, `'<id>.core.best'`, `'<id>.core.vs.played'`, `'<id>.core.vs.eachWon'` or
`'<id>.core.vs.draws'` as a source. Anything else is a named counter:

```ts
bumpStat('word-dive.words', 12);                      // for me, shared
bumpStat('word-dive.together', 1, { for: 'raft' });   // one phone only, once per game
maxStat('word-dive.depth', 40);                       // keeps the larger one
markOnce('word-dive.reefs', 'kelp-forest');           // counts different things
bumpStat('us-calm.breaths', 1, { private: true });    // nobody else ever sees it
```

**4. Hand out finds** from a set of 6 to 8 items (whole, or in halves):

```ts
if (keepsakes.canFind('pet-voyage.kelp-forest')) {
  const r = await keepsakes.collect('pet-voyage.kelp-forest', { seed: voyageId }); // same seed, same find
  // r.item, r.isNew, r.inPool, r.joinable, r.shellsInstead (a spare)
}
```

**5. Press a card**, the same one from both phones if you like:

```ts
await keepsakes.saveCard({
  kind: 'rpg.chapter', id: 'c1', day: localDay(), title: 'The Lighthouse', art: '🏮',
  lines: ['Chapter one, survived with both hats on.'], link: '/f/rpg-coast', moduleId: 'rpg-coast',
});
```

### Do
- Choose `pace` honestly: units per week for a typical couple. Rule K4 checks it against the tiers.
- Say in `blurb` what counts, in plain words. Every text passes `lintCopy`.
- Give `collect` a `seed` whenever a retry or a second device could ask again.
- Call `useQuietScreen()` on calm screens and during play: toasts wait until it is gone.
- Deliver a set's `rewardRef` yourself, then call `keepsakes.ackSetReward(setId)`.

### Don't
- Don't reward streaks, dates or seasons, and don't compare the partners (rules K6 to K8).
- Don't bump a `meta.*` total or `meta-economy.giftSent` / `.giftOpened`: they are derived. It throws in development.
- Don't pay Shells for a Keystone or a set yourself. The Logbook pays, once, with no Bond XP.
- Don't read `meta-keepsakes.*` collections. Use the hooks.

## API

### Definitions
| Export | Signature |
|---|---|
| `defineKeystones` / `defineNumbers` | `(defs: KeystoneDef[] \| NumberDef[]) => void`. Run-time registration; prefer `keepsakes.ts` |
| `defineSet` | `(def: SetDef) => void` |
| `validateKeystone` / `validateSet` | `(def) => RuleIssue[]` |
| `checkKeepsakes` | `(m: KeepsakesManifest) => RuleIssue[]`. All rules for one module |
| `validateCatalog` | `(all: KeepsakesManifest[]) => RuleIssue[]` |

### Counters
| Export | Signature |
|---|---|
| `bumpStat` | `(name, by = 1, o?: { for?: MemberId \| 'raft'; private?: boolean }) => void` |
| `maxStat` | `(name, value, o?: { for?: MemberId; private?: boolean }) => void` |
| `markOnce` | `(name, key, o?: { for?: MemberId }) => void` |
| `readStat` | `(name) => StatValue`. From the cache, zeros when unknown |
| `useStat` | `(name, view?: 'raft' \| 'mine' \| 'each' \| 'best') => number` |

| `useTriedModules` | `() => readonly string[]`. Ids of the modules either partner has tried, without who or when; empty while loading |

Names are `'<module-id>.<counter>'`. All writers work offline and return nothing. A bad name throws in development and
is only reported in production.

### `keepsakes`
`collect(setId, { seed? })`, `trade(itemId, otherHalfId)`, `buyHalf(itemId)`, `canFind(setId, memberId?)`,
`ackSetReward(setId)`, `saveCard(card)`, `pinCard(docId, on)`, `tuckCard(docId, away)`, `tried(moduleId)`,
`showPartner(keystoneId)`. Types are in `types.ts`. `collect`, `trade`, `buyHalf` and `ackSetReward` reject with
`UnknownSetError` / `UnknownItemError`; `saveCard` rejects with `CardTooBigError` (title 48 characters, 1 to 6 lines of
96, `data` 4 KB). `trade` and `pinCard` answer `false` instead of failing.

### Hooks
`useKeystone(id)`, `useKeystones({ scope?: 'raft' | 'mine', moduleId? })`, `useSet(id)`, `useSets({ moduleId? })`,
`useCards({ kind?, includeTucked? })`, `useLogbookSummary()`, `useQuietScreen()`.

### Components
| Component | Props |
|---|---|
| `SetProgress` | `{ setId, compact?, onPress? }`. Opens the set's page by default |
| `KeepsakeCardView` | `{ card, size?: 'thumb' \| 'full', shareable? }`. Shows `data.reactions` when present |
| `KeystoneBadge` | `{ id, size?, showTitle? }`. Draws nothing for an unknown id or a surprise not raised yet |
| `ItemTile` | `{ itemId, size? }` |
| `LogbookScreen`, `KeystoneToastHost` | mounted by `shell.ts`; nobody else needs them |

Routes: `/logbook`, `/logbook/keystones[/<id>]`, `/logbook/sets[/<id>]`, `/logbook/cards[/<docId>]`, `/logbook/numbers`.

## Data

Written only by this kit. `types.ts` holds the exact shapes.

| Collection | Doc id | Content |
|---|---|---|
| `.keystones` | `<keystoneId>`, private: `<keystoneId>__<memberId>` | title snapshot, `at` per tier, per-member `paid`, `drawn`, `seen` flags, `pearl` |
| `.counters` | stat name | `r` Raft, `m` per member, `b` bests |
| `.private` | `<stat>__<memberId>` | private: `v`, `b`, `last` (last counted day) |
| `.marks` | `<name>__<key>` | who did it, and when |
| `.items` | item id | draws, `placed` when joined, `comp` for spares paid |
| `.sets` | set id | completion, who was paid, reward delivered |
| `.cards` | `<kind>.<id or day>` | the card, `pinned`, `pinnedAt`, `tucked` |
| `.seen` | `<memberId>` | private: banner, reveal, largest numbers shown, bests |

Everything merges key by key, so two phones never undo each other. Payments use one keyed grant per share, with `xp: 0`.

## Deviations from the spec

- **Tide Chart counters.** `meta-rhythm` offers its Raft counters over a port that is off by default and does
  not send `daysStamped`. `runtime.tsx` connects the port, and counts my own stamped days privately from its `stamp`
  event. A day is counted only on a phone that has the app open; days before this kit existed are not counted.
- **One probe for play records.** The spec sketches a `<CoreProbe>` per module. `ambient.ts` reads all of them with
  `useRecentlyPlayed` and `stats.get`.
- **`meta.bests`** also rises when my best score in the platform's record changes, for modules with no `maxStat` of
  their own (`.seen/bests` remembers the last one). A module whose best score is a "lowest wins" number counts too.
- **Undo of a market purchase** gives the price back with `rewards.refund` (each purchase is a keyed `rewards.spend`)
  and removes the draw. It needs a signal; without one the half stays. A bought half that both partners got at once is
  repaid in full through the same receipt, so a price can never come back twice.
- **Days turn at 04:00**, as in the Tide Chart (`localDay`), not at midnight.
- **The Logbook tells its own payments.** Every grant is `quiet`, so the app adds no toast of its own. A stone's toast
  shows its Shells and, for the top stone of something that takes both, the Raft's 2 Pearls. A finished shelf gets a small
  toast (off with "Keystone toasts") and says it on its page. Everything waits for `useQuietScreen()`, and the small
  toasts come after the stones of the same moment.
- **Tiers are raised once levels and unlocks are known**, a moment after the start. Until then a stone could be raised
  without its line in the feed.
- **Two pins at once.** Each pin carries its time and only the newest three count, on both phones alike. Pins that
  slipped off are let go at the next change of the cover.
- **The banner of the chapter** counts the shared stones for "you two" and names my own apart; the Shells are my total.
- **A page is at least 4:5.** Long text makes it longer instead of cutting it. A thumbnail is a small picture of the
  page: its text follows its width, and the button around it carries title and date.
- **Rule C1** (60 to 80 Keystones in the app) is a warning until the tree has 60.
- **`src/kits/us-common-kit/keepsakes.ts`** is left out of discovery. It is that kit's stream of shared moments.
- **Toasts gather for 0.35 seconds** (`TOAST_GATHER_MS`), so that stones raised in one breath become one summary.
- **Rarity** is shown as a word on the item's sheet.

## Counters fed by other kits

| Keystone | Counter | State |
|---|---|---|
| Hold Fast, Same Wave, High Tide | `meta-rhythm.pawHolds`, `.pawHoldLive`, `.tideGoalTiers` | fed, through the port above |
| Steady Paddler | `meta-rhythm.daysStamped` | fed, counted here |
| Little Hellos | `meta-home.touchSent`, `.touchAnswered` | fed by `meta-home` |
| Tied with Kelp, Thoughtful Paws | `meta-economy.giftSent`, `.giftOpened` | derived from the shared ledger |
| All Unpacked | `meta-onboarding.cratesBoth` | fed by `meta-onboarding` |

## Open

- Later, by the spec: saving a card as a picture, a yearly book, search.
