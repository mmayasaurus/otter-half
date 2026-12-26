# meta-keepsakes — The Logbook: Keystones, collections and keepsakes

Kind: kit · Size: L · Priority: 2 · Depends on: `meta-voice`, `meta-economy`
Code: `src/kits/meta-keepsakes/` · Facade: `@/core/keepsakes` · Shell route: `/logbook/*`
Shell: `shell.ts` (3.8) mounts the route, `<KeystoneToastHost />` and the Logbook settings section

Read with `docs/BRIEF.md`, `docs/specs/meta/_overview.md` (sections 5, 6.10, 7.1, 7.2, 7.4, 8.2, 13) and
`docs/PLATFORM.md` (sections 3, 7, 9, 10, 11, 14, 15 and above all 16). `@/core/services` is the one store of record
for the purse, inbox, feed and play records, so money, feed and notices go through it. The level, the day chart and
pouches are read through `@/core/services`, `@/core/days` and `@/core/rewards`. There is no `@/core/stats`: the named
counters live here (3.2). Every outside call sits in `ports.ts` and `ambient.ts` (11.5). No runtime feature detection.

---

## 1. Summary and fantasy

The Logbook is the book a couple keeps without trying. Every game finished, day shared and little ritual adds a
line somewhere, and now and then a stone settles onto the cairn: a **Keystone**. Finds wash up into small
**collections**, some of them as two halves that only become a whole when the partners bring their sides
together. Recaps and milestones are pressed between the pages as **keepsake cards**, and one quiet page holds
**our numbers**, which only ever go up.

For two people the pay-off is a record that says "we", never "you versus me". About seven in ten Keystones belong
to the Raft, either partner's play moves them, and the special ones need the two of you in swapped roles. Nothing
can be missed, nothing runs out, nothing is taken back, and a partner who has been ashore for a month comes home
to their full share.

For engineers the pay-off is a framework: a module declares Keystones, sets and number lines in one small data
file, calls `bumpStat` at natural moments and `collect` when something is found, and the kit does the watching,
the toasts, the payouts, the two-phone bookkeeping and the screens.

---

## 2. Modes and two-player model

Everything here is **shared state**. There are no turns, no matches and no live session. All writes are designed
to commute (maps that only gain keys, atomic increments), so both phones can act at once, online or at sea, and
converge without a referee.

| Thing | Model | Phone A sees and does | Phone B sees and does | Partner offline, ashore or not aboard yet |
|---|---|---|---|---|
| Raft Keystone progress | Shared counters, either partner feeds them | A's play moves the bar at once | Same bar moves within about a second | Solo play keeps moving every "sum" Keystone. "Each of you" and mirror Keystones wait, with a plain line saying they take two. |
| A Raft tier is crossed | Shared state doc, key-per-tier map | Toast on the phone that caused it; A's share of Shells goes into the shared purse | Toast on B's phone too (it is "we"); B's share goes into the same purse | B's toast and share wait for B's next open. If more than three are waiting they arrive as one summary. Nothing expires. |
| Personal Keystone | Private state doc per member | Only A sees A's personal Keystones | Only B sees B's | Unaffected. A may tap "Show Sam" to post one to the feed. |
| Mirror Keystone | Two role counters per member | One does role A, the other role B; the top tier asks for both directions | Mirrored | Waits. Never says who has not done their part; shows "each way: 1 of 3". |
| A find (`collect`) | One doc per item, draws kept in a map | The finder gets a new item (or Shells once the set is complete) | Sees the item appear in the album or the tide pool | Works at sea. Two paws on the same last item is settled on reconnect: one keeps it, the other gets Shells. |
| Halves | Each partner finds one side; halves wait in the shared **tide pool** | Either partner taps **Join** when both halves of a pair are there | Sees the halves click together live | A side whose finder has been quiet for 7 days opens up: either partner can find it or get it at the market for Shells. Before a partner is aboard, one member finds both sides. |
| Set completion | Shared set doc | A's 60 Shells go into the shared purse, feed moment | B's 60 Shells too | B's share is added on B's next open. |
| Keepsake cards | One shared doc per card, deterministic id | A taps "Keep this page"; card appears | Same card on B's phone; if both tap, still one card | Works at sea. |
| Pin, tuck away | Shared flags | Either pins up to 3 to the cover or tucks one away | Sees the same cover | Works at sea; last change wins. |
| Numbers | Read-only | The same lines, in the same order, on both phones | Same | Shows the last synced values. |

**Never blocked.** No screen waits on the partner. There is no "waiting for Sam" state anywhere in the Logbook.

**Ephemeral channel traffic:** none. **Presence:** not read. **Private documents:** personal Keystone state,
private counters, each member's "seen" record. **Compare-and-set:** none in this kit. Payouts are once-only because
each has a deterministic grant `key` (4.5); spending for a half goes through the economy, which does its own guard.
**Shells:** there is one purse for the couple. "Each partner is paid" always means "each partner's share goes into it".

---

## 3. Public API

Everything below is exported from `src/kits/meta-keepsakes/index.ts` and re-exported as `@/core/keepsakes`. Items
marked **(added)** extend the sketch in overview 6.10; nothing in that sketch is removed or changes meaning.
`index.ts` keeps the screens behind `React.lazy`, so importing a type or a function never pulls the Logbook UI in.

### 3.1 Definitions

```ts
export type Combine = 'sum' | 'each' | 'best';   // (added) how a Raft Keystone reads a counter, see 4.2
export type TierName = 'sandstone' | 'seaglass' | 'moonstone';   // tiers 1, 2, 3 (Moonstone is "the gold tier")

export interface KeystoneDef {
  id: string;                    // '<moduleId>.<slug>', at most 48 chars
  moduleId: string;
  title: string;                 // 3 to 28 chars
  blurb: string;                 // 10 to 90 chars, says in plain words what counts
  icon: IconSpec;
  scope: 'raft' | 'member';
  source:
    | { stat: string; combine?: Combine }                 // combine (added): raft scope only, default 'sum'
    | { mirror: [roleA: string, roleB: string] };         // two per-member counters, see 4.3
  tiers: readonly [number] | readonly [number, number] | readonly [number, number, number];
  hidden?: boolean;              // a surprise: one tier, threshold at most 3
  pace: number;                  // (added, required by rule K4) typical units per week for a typical couple
  needsBoth?: boolean;           // (added) raft only; always true for mirror and for combine 'each'
  unit?: [one: string, many: string];   // (added) for progress text: ['day', 'days']
  roles?: [string, string];      // (added) mirror only: ['sends a hello', 'answers it']
  link?: DeepLink;               // (added) "Take me there"; default '/f/<moduleId>'
}
export function defineKeystones(defs: KeystoneDef[]): void;

export interface SetItem {
  id: string;                    // '<setId>.<slug>', at most 60 chars
  name: string; icon: IconSpec;
  half?: 'left' | 'right';
  pair?: string;                 // (added) required with half: the two halves of one whole share it
  rarity?: 'common' | 'uncommon' | 'rare';   // (added) default 'common'; sets value, see 4.9
  note?: string;                 // (added) one line shown once found, at most 90 chars
}
export interface SetDef {
  id: string;                    // '<moduleId>.<slug>'
  moduleId: string; title: string;
  items: SetItem[];              // 6 to 8
  rewardRef?: string;            // opaque item reference owned by the defining domain
  rewardLabel?: string;          // (added) required with rewardRef: "a lantern for the dock"
  blurb?: string;                // (added) at most 90 chars
  hint?: string;                 // (added) where finds come from: "Found on trips to the Kelp Forest"
  link?: DeepLink;               // (added) where to go to find more
  order?: number;                // (added) within its module group, default 100
}
export function defineSet(def: SetDef): void;

export interface NumberDef {     // (added) one line on the Numbers page; always a Raft-level value
  id: string; moduleId: string; label: string; icon: IconSpec;
  source: { stat: string; combine?: Combine } | { h2h: string /* moduleId of a versus game */ };
  format?: 'count' | 'minutes' | 'days';
  order?: number;
}
export function defineNumbers(defs: NumberDef[]): void;          // (added)

export interface KeepsakesManifest {                             // (added) see 4.1
  keystones?: KeystoneDef[]; sets?: SetDef[]; numbers?: NumberDef[];
}
```

### 3.2 Stats (**added**; this is the "named counters" service the overview asks the platform for)

```ts
export interface StatValue {
  r: number;                             // Raft-level bumps
  m: Record<MemberId, number>;           // per-member bumps
  b: Record<MemberId, number>;           // per-member bests (maxStat)
  u?: number; both?: number;             // mark-backed stats only: distinct keys, keys both partners have
}
export function bumpStat(name: string, by?: number,
  o?: { for?: MemberId | 'raft'; private?: boolean }): void;     // default: +1 for me, shared
export function maxStat(name: string, value: number,
  o?: { for?: MemberId; private?: boolean }): void;              // keeps the larger; bumps 'meta.bests' on a rise
export function markOnce(name: string, key: string, o?: { for?: MemberId }): void;   // distinct things
export function readStat(name: string): StatValue;               // sync, from cache; zeros when unknown
export function useStat(name: string, view?: 'raft' | 'mine' | 'each' | 'best'): number;   // default 'raft'
```

All three writers are optimistic, work at sea and return nothing. They never throw in production; in dev they
throw on a bad name, a negative or zero `by`, or mixing a counter and marks under one name.

### 3.3 The `keepsakes` object

```ts
export interface CollectResult {
  item: SetItem; isNew: boolean; setComplete: boolean; shellsInstead?: number;
  drawId: string;                // (added)
  repeat: boolean;               // (added) this seeded draw had already happened; nothing new was written
  inPool: boolean;               // (added) a half waiting in the tide pool
  joinable?: string;             // (added) id of its matching half if that is already in the pool
}
export type BuyHalfResult =
  | { ok: true; ledgerId?: string; undoUntil?: number }
  | { ok: false; reason: 'not-open' | 'already-found' | 'insufficient' | 'offline' };

export interface KeepsakeCard {
  kind: string; title: string; day: DayKey; lines: string[]; art: IconSpec; data?: unknown;
  id?: string;                   // (added) stable key within the kind; default: day
  moduleId?: string;             // (added) default 'meta-keepsakes'
  palette?: 'sand' | 'kelp' | 'coral' | 'night' | 'pearl' | 'gold';   // (added) default by kind
  link?: DeepLink;               // (added) "Open the original"
  by?: MemberId | 'raft';        // (added) who kept it; default me. Auto-saved milestones pass 'raft'.
}
export interface StoredCard extends KeepsakeCard {               // (added)
  docId: string; at: number; pinned: boolean; tucked: boolean;
}

export const keepsakes: {
  collect(setId: string, o?: { seed?: string }): Promise<CollectResult>;
  trade(itemId: string, forItemId: string): Promise<boolean>;    // join two matching halves from the tide pool
  saveCard(card: KeepsakeCard): Promise<string>;                 // returns docId; idempotent per (kind, id)
  buyHalf(itemId: string): Promise<BuyHalfResult>;               // (added) an open half, for Shells
  canFind(setId: string, memberId?: MemberId): boolean;          // (added) would a draw give this member something new
  ackSetReward(setId: string): Promise<void>;                    // (added) the owning domain delivered rewardRef
  tried(moduleId: string): void;                                 // (added) "we did something in this module"
  pinCard(docId: string, on: boolean): Promise<boolean>;         // (added) false when 3 are already pinned
  tuckCard(docId: string, away: boolean): Promise<void>;         // (added)
  showPartner(keystoneId: string): Promise<void>;                // (added) post my personal Keystone to the feed
};
```

Errors: `collect`, `trade`, `buyHalf` and `ackSetReward` reject with `UnknownSetError` / `UnknownItemError` for an
id that was never defined. `saveCard` rejects with `CardTooBigError` when limits in 4.13 are broken. Nothing else
rejects; `trade` and `pinCard` answer `false` instead.

### 3.4 Hooks

```ts
export function useKeystone(id: string): {
  tier: 0 | 1 | 2 | 3; progress: number; next?: number;
  def?: KeystoneDef;                              // (added)
  raisedAt: (number | undefined)[];               // (added) ms per tier, index 0 = tier 1
  eachWay?: boolean;                              // (added) mirror: progress and next count "each way" rounds
};
export interface KeystoneView {                   // (added)
  def: KeystoneDef; tier: 0 | 1 | 2 | 3; progress: number; next?: number;
  fraction: number;                               // progress / next, 1 when finished
  raisedAt: (number | undefined)[]; eachWay: boolean; secret: boolean;   // secret = hidden and not raised
}
export function useKeystones(f?: { scope?: 'raft' | 'mine'; moduleId?: string }): KeystoneView[];   // (added)

export function useSet(id: string): {
  have: string[]; total: number; complete: boolean;
  pool: string[];                                 // (added) halves found, not joined yet
  open: string[];                                 // (added) halves I may find or buy from the other side
  def?: SetDef; completedAt?: number;             // (added)
};
export function useSets(f?: { moduleId?: string }): ReturnType<typeof useSet>[];                    // (added)
export function useCards(f?: { kind?: string; includeTucked?: boolean }): StoredCard[];            // (added)
export function useLogbookSummary(): {            // (added) for a home card or a hub tile
  raised: number; setsComplete: number; cards: number; joinable: number; nearest?: KeystoneView;
  revealed: { keystones: boolean; sets: boolean };
};
export function useQuietScreen(): void;           // (added) holds Keystone toasts while the caller is mounted
```

`useKeystone(id).progress` is the current value in the unit of the next tier, clamped at that threshold; when the
Keystone is finished it is the top threshold and `next` is undefined. For an unknown id it returns tier 0,
progress 0 and no `def`.

### 3.5 Components

```ts
export function LogbookScreen(): JSX.Element;                    // route /logbook/*  (lazy)
export function KeystoneToastHost(): JSX.Element;                // mounted once, in `app.overlay` (3.8); also runs the engine
export function SetProgress(p: { setId: string; compact?: boolean; onPress?: () => void }): JSX.Element;
export function KeepsakeCardView(p: { card: KeepsakeCard; shareable?: boolean; size?: 'thumb' | 'full' }): JSX.Element;
export function KeystoneBadge(p: { id: string; size?: number; showTitle?: boolean }): JSX.Element;   // (added)
export function ItemTile(p: { itemId: string; size?: number }): JSX.Element;                         // (added)
```

`SetProgress`: title, one pip per item (filled, pooled or outline), "5 of 8", a "Complete" stamp when done.
Default press opens `/logbook/sets/<setId>`. `KeystoneBadge` is the medallion with tier pips, for a game's own
results screen. In v1 `shareable` adds nothing (the picture export is in "later", 11.3); the prop is accepted so
callers do not change later.

### 3.6 Test helpers (exported from `@/core/keepsakes`, pure)

```ts
export function validateKeystone(def: KeystoneDef): RuleIssue[];
export function validateSet(def: SetDef): RuleIssue[];
export function validateCatalog(all: KeepsakesManifest[]): RuleIssue[];
export function checkKeepsakes(m: KeepsakesManifest): RuleIssue[];   // per-module rules, for a module's own test
export interface RuleIssue { rule: string; id: string; message: string; level: 'error' | 'warn' }
```

### 3.7 Usage examples

A word game declares its Keystones in a data-only file. The import is type-only, so the file costs nothing.

```ts
// src/features/word-dive/keepsakes.ts
import type { KeepsakesManifest } from '@/core/keepsakes';
export default {
  keystones: [
    { id: 'word-dive.deep-divers', moduleId: 'word-dive', title: 'Deep Divers', icon: '🤿',
      blurb: 'Dives the two of you have finished, in any order.',
      scope: 'raft', source: { stat: 'word-dive.plays' }, tiers: [5, 30, 100], pace: 3, unit: ['dive', 'dives'] },
    { id: 'word-dive.fair-winds', moduleId: 'word-dive', title: 'Fair Winds', icon: '⛵',
      blurb: 'Each of you has come out on top in a duel.',
      scope: 'raft', source: { stat: 'word-dive.wins', combine: 'each' }, tiers: [1, 5, 15], pace: 1 },
  ],
  numbers: [
    { id: 'word-dive.words', moduleId: 'word-dive', label: 'Words found together', icon: '🔤',
      source: { stat: 'word-dive.words' } },
    { id: 'word-dive.h2h', moduleId: 'word-dive', label: 'Word Dive duels', icon: '🤿', source: { h2h: 'word-dive' } },
  ],
} satisfies KeepsakesManifest;
```

```ts
// when I finish a dive (my own client, once per dive). A game that records its result through a play kit or
// `stats.record` may skip the .plays/.wins/.together/.coop bumps and use 'word-dive.core.plays' as its source instead
bumpStat('word-dive.plays');                         // counts toward 'meta.plays' and marks the module as tried
bumpStat('word-dive.words', wordsFound);
// when a duel ends (one client, once per match)
bumpStat('word-dive.wins', 1, { for: winnerId });    // counts toward 'meta.wins'
bumpStat('word-dive.together', 1, { for: 'raft' });  // counts toward 'meta.together'
```

An expedition module defines a halves set and collects into it:

```ts
// src/features/pet-voyage/keepsakes.ts (excerpt)
sets: [{
  id: 'pet-voyage.kelp-forest', moduleId: 'pet-voyage', title: 'Kelp Forest Twins',
  hint: 'Found on trips to the Kelp Forest', rewardRef: 'pet-goods:decor.kelp-lamp', rewardLabel: 'a kelp lamp',
  items: [
    { id: 'pet-voyage.kelp-forest.amber-l', name: 'Amber Clam', icon: '🐚', half: 'left',  pair: 'amber' },
    { id: 'pet-voyage.kelp-forest.amber-r', name: 'Amber Clam', icon: '🐚', half: 'right', pair: 'amber' },
    // two more pairs
  ],
}]

// when my otter comes home (seed makes a retry or a second device return the same find)
if (keepsakes.canFind('pet-voyage.kelp-forest')) {
  const r = await keepsakes.collect('pet-voyage.kelp-forest', { seed: voyageId });
  // r.isNew, r.inPool, r.joinable → "Its other half is already in the tide pool" + a link to the set page
}
// the owning domain delivers its own reward
const set = useSet('pet-voyage.kelp-forest');
useEffect(() => { if (set.complete) grantKelpLampOnce().then(() => keepsakes.ackSetReward(set.def!.id)); }, [set.complete]);
```

The recap kit keeps a card:

```ts
await keepsakes.saveCard({
  kind: 'recap.week', id: '2027-W03', day: localDay(), title: 'Tide Report, week 3',
  lines: ['Four Together Days', 'A new best in Pebble Stack', 'First note in a bottle'], art: '🌊',
  link: '/report/2027-W03', moduleId: 'meta-recap',
});
```

A calm screen holds toasts: `useQuietScreen();` at the top of the component.

### 3.8 Shell wiring (`shell.ts`, PLATFORM.md section 16)

`defineShell({ id: 'meta-keepsakes', routes, blocks })`, types and lazy imports only:

| Part | Value |
|---|---|
| route | `/logbook` and `/logbook/*` → `LogbookScreen`, `tab: 'home'`. Outside a feature `useNav()` takes **full** paths (`/logbook/sets/<id>`). |
| `app.overlay` | `KeystoneToastHost` |
| `settings.sections` | the "Logbook" section (section 9) |

The kit also ships `dev/demo.html`, a stand-alone page that shows every screen with fake data.

---

## 4. Rules and mechanics

All numbers live in `src/kits/meta-keepsakes/config.ts`:

| Constant | Value | Meaning |
|---|---|---|
| `CAP_WEEKS` | `[4, 16, 52]` | Rule K4: weeks of typical play allowed for tiers 1, 2, 3 |
| `RAFT_SHARE` | `[0.60, 0.80]` | Rule C1 |
| `HIDDEN_SHARE` | `0.10` | Rule C2 |
| `OWN_COUNT` | `[25, 30]` | Rule C3 |
| `ITEM_VALUE` | common 20, uncommon 40, rare 80 | Market price of an open half, in Shells |
| `SPARE_VALUE` | common 10, uncommon 20, rare 40 | A spare converts at half value |
| `HALF_OPEN_DAYS` | 7 | Quiet days before the other side opens |
| `EVAL_DEBOUNCE_MS` | 300 | Engine re-evaluation debounce |
| `TOAST_MS` / `TOAST_GAP_MS` | 4500 / 600 | One toast on screen, gap between two |
| `TOAST_SINGLE_MAX` | 3 | More than this waiting: one summary toast |
| `TOAST_FRESH_MS` | 48 h | Older unseen tiers always go into the summary |
| `MARK_MAX_KEYS` | 200 | Dev warning above this many keys under one mark name |
| `PIN_MAX` | 3 | Cards on the cover |
| `CARD_LIMITS` | title 48, 6 lines of 96, data 4 KB | 4.13 |
| `TOGETHER_MILESTONES` | 10, 25, 50, 100, 200, 365, then every 365 | Auto cards, 4.13 |
| `BOND_CARD_ABOVE` | 50 | Every Bond level past this is a card |
| `UNLOCK_SETS` / `UNLOCK_KEYSTONES` / `UNLOCK_FIRST_SEASON` | `meta.collections` (L7 or day 10) / `meta.keystones` (L10 or day 24) / `meta.first-season` (L20 or day 90) | Unlock ids of `meta-economy` 4.8. Read them with `useUnlock(id).open` from `@/core/rewards` rather than copying the level and day numbers, so the two configs cannot drift apart. |

### 4.1 Registration and validation

**Convention.** A module (feature or kit) that has Keystones, sets or number lines ships `keepsakes.ts` in its
folder: data only, a default export that `satisfies KeepsakesManifest`, type-only imports. The kit's
`discover.ts` loads them all at start with
`import.meta.glob('/src/{features,kits}/*/keepsakes.ts', { eager: true })` (the same pattern the registry uses for
`feature.ts`) and passes them to `defineKeystones`, `defineSet` and `defineNumbers`. Definitions must exist at app
start because tracking runs whether or not the module's screen has ever been opened. A module may instead call
the three `define*` functions itself from eagerly loaded code; both paths end in the same registry.

`define*` runs the per-definition rules. A definition with an `error` issue is skipped (and logged) in production
and throws in dev and tests. Registering the same id twice with identical content is a no-op; with different
content it is an error.

**Keystone rules** (`validateKeystone`; each has a unit test):

| Rule | Requirement |
|---|---|
| K1 | `id` matches `^[a-z0-9-]+\.[a-z0-9-]+$`, starts with `moduleId + '.'`, at most 48 chars, unique. |
| K2 | `title` 3 to 28 chars; `blurb` 10 to 90 chars; both pass `lintCopy`. |
| K3 | 1 to 3 tiers, positive integers, strictly ascending (mirror: see K9). |
| K4 | **Normal-play bound.** `pace > 0` and `tiers[i] <= ceil(pace * CAP_WEEKS[i])`. For a mirror Keystone tier 3 is checked as `2 * t3`. If the stat is in `REFERENCE_PACE` (6.5) the declared pace may not exceed the reference (half the reference for member scope). The design windows are 2, 8 and 26 weeks of typical play; the caps allow twice that. |
| K5 | `hidden` means exactly one tier with a threshold of at most 3. |
| K6 | **Nothing missable or time-limited.** Stat and role names contain no four-digit year, month name, season id (`spring`, `summer`, `autumn`, `winter`), or `daily`, `weekly`, `today`, `week`. Title and blurb do not match `/\b(before|until|by the end|this week|this month|limited|only today|expires?|last chance|deadline)\b/i`. |
| K7 | **No long runs.** If a stat or role name or the blurb matches `/streak|in a row|consecutive|back.to.back|every day|daily/i`, the largest threshold is at most 7. |
| K8 | **Versus is symmetric.** If a stat or role name matches `/(^|\.)(wins?|won|victor|beat|defeat)/i`, then scope is `raft` and combine is `each` (or the stat ends in `.core.vs.eachWon`). Title and blurb do not match `/\b(beat|defeat|outscore|out-?play|crush|more than)\b.{0,24}\b(partner|them|each other)\b/i`. |
| K9 | **Mirror.** Scope `raft`; exactly three tiers; `t1 < t2`; `t3 >= 1`; `2 * t3 >= t2`; two different role stats; `roles` labels present. |
| K10 | `needsBoth` only with scope `raft`. It is forced true for mirror and for combine `each`. |
| K11 | `combine` only with scope `raft`. |
| K12 | A `.core.` stat (4.2) uses only `plays`, `wins`, `best`, `vs.played`, `vs.eachWon`, `vs.draws`; the `vs.*` ones need scope `raft`. |
| K13 | `link`, if present, starts with `/`. Stat and role names match `^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$`, at most 50 chars. |

**Catalog rules** (`validateCatalog`, run by the kit's `catalog.rules.test.ts` over every discovered manifest):

| Rule | Requirement |
|---|---|
| C1 | Raft-scoped share of all Keystones is between 60% and 80% inclusive ("about 70%"). |
| C2 | Hidden Keystones number at most `floor(0.10 * total)`. |
| C3 | The kit's own catalog holds 25 to 30. The whole catalog holding 60 to 80 at launch is a `warn`, so a partly built tree does not fail. |
| C4 | Ids unique across modules; no two Keystones share scope, source and tiers. |
| C5 | **Attainable.** For the kit's own count-of-things Keystones the top threshold is at most what exists: items found ≤ registered items, sets complete ≤ registered sets, pairs joined ≤ registered pairs, Raft tiers raised ≤ half of all Raft tiers. |
| C6 | Every `NumberDef` label passes `lintCopy`; none has a member view (the type has none; the test asserts no label contains a member name token). |

**Module helper** `checkKeepsakes(m)`: K and S rules for that module, plus two `warn`s: Raft share under 50%, and
more hidden than `floor(n / 10)` (one is allowed from eight Keystones up). Each module adds a five-line test.

**Set rules** (`validateSet`):

| Rule | Requirement |
|---|---|
| S1 | Set id `'<moduleId>.<slug>'`; 6 to 8 items; item ids start with `setId + '.'`, unique everywhere. |
| S2 | All whole, or all halves. A halves set has 6 or 8 items; each `pair` key appears exactly twice, once `left` and once `right`, with the same `name` and `icon`. |
| S3 | Names 3 to 28 chars; `note`, `blurb`, `hint` at most 90; all pass `lintCopy`; `hint` passes the K6 pattern. |
| S4 | At most two `rare` items per set. |
| S5 | `rewardRef` at most 80 chars and comes with `rewardLabel`. |

### 4.2 Stats: names, views, roll-ups, marks, private counters, probes

**Names.** `'<moduleId>.<counter>'`, for example `word-dive.plays`. The prefix `meta.` is reserved for the
cross-app counters below. A name is either a **counter** (`bumpStat`, `maxStat`) or **mark-backed** (`markOnce`),
never both.

**Views.** For a stat value `v` and the Raft's members (one or two):

| View | Counter | Mark-backed |
|---|---|---|
| `raft` / combine `sum` | `v.r + Σ v.m` | `v.u` (distinct keys anyone has) |
| `each` | the smaller of the two members' `v.m`; 0 with one member | `v.both` (keys both have) |
| `best` | the largest `v.b` | not allowed |
| `mine` (member scope) | `v.m[me]` plus my private counter of the same name | keys I have |

**Writers.**

- `bumpStat(name, by = 1, { for, private })`: `by` must be a positive integer. Adds to `m[for ?? me]`, or to `r`
  when `for: 'raft'`. With `private: true` it adds to my private counter instead (never visible to the partner,
  never part of a Raft view, no roll-up, no "tried" mark). Use `private` for anything overview rule D11 covers.
- `maxStat(name, value, { for })`: if `value` is larger than the cached `b[member]`, writes it and bumps
  `meta.bests` for that member by 1. Each client writes only its own member key (or the key passed in `for`), so a
  best never moves down.
- `markOnce(name, key, { for })`: records that a member has done the thing called `key`. Idempotent. Keys are
  slugged to `[A-Za-z0-9.-]`, at most 38 chars; mark names at most 40 chars.
- Every shared `bumpStat`, `maxStat` and `markOnce` also calls `keepsakes.tried(modulePrefix)` for the member it
  credits. `tried` is `markOnce('meta.tried', moduleId)` behind a local-cache check, so repeats cost nothing.
- Together and Cove tools bump no counter. The runtime reads the newest page of the Wake (`useActivity`) and marks as
  tried, for me only, every feature behind a moment of mine or one marked `together`. Kits and `meta-*` do not count.

**Once per event.** Writers are not idempotent by themselves. The caller bumps once per real event: the acting
member's client for "I did" counters; one designated client (whoever's action ended the round) for Raft facts.
The Match kit and Play kit already do their end-of-game work once; that is where bumps belong.

**Standard suffixes and cross-app totals.** The `meta.*` totals are **derived**, never written (`meta.bests` is the one
exception). Per module `F` the kit takes the **larger** of (a) F's own counters ending in the suffix and (b) the
platform's play record of F (`useStats(F)`: `plays`, wins against the partner, partner games, co-op clears), then adds
the modules up. So a game that records through a play kit needs no bump at all, and one that does both is not counted
twice. `bumpStat` on a derived name is an error in dev.

| Suffix | Meaning | Who bumps | Counts toward |
|---|---|---|---|
| `.plays` | I finished a round, run, puzzle or session | my client | `meta.plays` (me) |
| `.together` | We finished a versus or take-turns thing we both took part in | one client, `for: 'raft'` | `meta.together` |
| `.coop` | We cleared something co-op | one client, `for: 'raft'` | `meta.coop` and `meta.together` |
| `.wins` | A member won against their partner | one client, `for: winnerId` | `meta.wins` (that member) |
| `.best` (via `maxStat`) | A best was beaten | my client | `meta.bests` (me), +1 per rise |

**Probes** (derived every evaluation; never stored; they can only rise because their sources only rise):

| Stat | Derived from |
|---|---|
| `meta.together-days` | `useTideChart().togetherDays` from `@/core/days` |
| `meta.bond-level` | the Bond level (`useWallet().level`); readable as a sum and as a best |
| `meta-economy.giftSent` / `meta-economy.giftOpened` | per member, from the shared ledger (`useLedger()` of `@/core/rewards`): entries with `kind: 'pouch'`, `state: 'done'` and no `undoneAt`; **sent** counts for `by`, **opened** for `giftTo` when `pouch` is `'opened'`. Nobody bumps these |
| `meta.days-afloat` | whole local days since the Raft was created (Numbers page only; never a Keystone source) |
| `meta.tried` | mark-backed, fed as above |
| `meta.pillars` | distinct pillars among tried module prefixes (`pet`→cove, `us`→together, `word`/`arcade`/`table`/`party`→play, `rpg`→adventure; `meta` counts for none) |
| `meta.shelves` | distinct play prefixes among tried modules (`word`, `arcade`, `table`, `party`) |
| `meta.items-found` | items with a winning draw; per member by winning draw |
| `meta.pairs-joined` | pairs whose two halves are both placed |
| `meta.sets-complete` | set docs with `completedAt` |
| `meta.raft-tiers` | tier keys across Raft Keystone state docs, not counting `meta-keepsakes.cairn-builders` itself |
| `meta.cards-kept` | card docs (tucked ones included); per member by `by` |
| `meta.same-day-finds` | 1 if any set has two winning draws by different members with the same local day, else 0 |

**Platform bridge.** For any module `F`, the names `F.core.plays`, `F.core.wins`, `F.core.best`,
`F.core.vs.played`, `F.core.vs.eachWon` and `F.core.vs.draws` read the platform's per-feature record (the h2h
port, 11.5) with no bump needed. `KeystoneToastHost` mounts one tiny `<CoreProbe moduleId>` per module named this
way in a Keystone or number line. `vs.played = wins of both + draws`; `vs.eachWon = the smaller of the two win
counts`.

### 4.3 Progress and tiers (`evaluate`, pure)

Stat source: `value = view(stat)`, using the combine for Raft scope and `mine` for member scope.
`tier = number of thresholds <= value`.

Mirror source, roles A and B, members X and Y, `aX` = X's count of role A and so on:

```
d1 = min(aX, bY)        // X did the first part, Y the second
d2 = min(aY, bX)        // the other way round
rounds  = d1 + d2
eachWay = min(d1, d2)
tier 1 when rounds >= t1 · tier 2 when rounds >= t2 · tier 3 when eachWay >= t3
```

Rule K9 guarantees tier 3 implies tier 2. Progress shown toward tier 1 or 2 is `rounds`; toward tier 3 it is
`eachWay`, labelled "each way". The two directions are never shown separately. With one member aboard every
mirror value is 0.

`next` is the first threshold not yet reached. `fraction = min(1, progress / next)`; a finished Keystone has
fraction 1.

### 4.4 Raising a tier on two phones

State lives in `meta-keepsakes.keystones`. A Raft Keystone has one shared doc with id = Keystone id. A personal
Keystone has one **private** doc per member with id `<keystoneId>__<memberId>`.

The highest tier is never stored as a number. The doc holds a map `at: { '1'?: ms, '2'?: ms, '3'?: ms }` and
**tier = the largest key present**. A merge can only add keys, so a stale phone coming back from a week at sea
cannot lower anything, and no compare-and-set is needed.

The engine (one per page, started by `KeystoneToastHost` and also by `LogbookScreen`):

1. Loads `keystones`, `counters`, `marks`, `items`, `sets`, `cards` and my private docs; subscribes to all of
   them and to the probes.
2. On any change, after `EVAL_DEBOUNCE_MS`, evaluates every definition.
3. For each definition whose evaluated tier exceeds the stored one, merges
   `{ at: { [k]: now() }, title: def.title }` for every missing key up to the evaluated tier (a jump from 0 to 2
   writes both). A key already in the local cache is never rewritten.
4. The client whose merge created the key posts the feed moment (Raft scope only, 7.3). If both phones create it
   in the same second, the feed's `dedupeKey` folds them.
5. Runs settle (4.5) and plans toasts (4.6).

Stored tiers are final: if a counter ever reads lower than a raised tier (a bug, a retired stat), the tier stays.
A state doc whose definition no longer exists is kept and shown under "Earlier pages" with its stored `title`;
its tiers still count on the cairn.

Tracking starts the moment the Raft exists. Nothing in steps 1 to 3 looks at the unlock ladder.

### 4.5 Settling: finds, Shells, Pearls

Each client settles **for its own member only**. For every tier `k` in `at`, three independent once-only steps,
each recorded by a merge into the state doc:

| Step | Gate | Action | Recorded as |
|---|---|---|---|
| Find | `UNLOCK_SETS` open | One draw from the kit's own sets (below) | `drawn.<me>.<k>: true` |
| Shells | `UNLOCK_KEYSTONES` open | Pay my share, 25 / 50 / 100 Shells (7.1) | `paid.<me>.<k>: true` |
| Toast | `UNLOCK_KEYSTONES` open | 4.6 | `seen.<me>.<k>: ms` |

- Every payment is a keyed `rewards.grant` of `@/core/services` with the key from 7.1, `uncapped: true` and
  **`xp: 0`**. Without an explicit `xp` the service adds 1 Bond XP per Shell and 10 per Pearl, and Keystones pay none
  (`meta-economy` 4.4). The toast carries the chip. The `paid` flag is written after the receipt returns, whether or
  not the receipt says `duplicate`.
- A Raft tier pays **each** partner 25 / 50 / 100. A personal tier pays its owner.
- A partner who was offline, ashore, or not aboard yet settles on their next open. Tiers raised during a solo
  float are paid to the second partner after they join. Nothing is forfeited by time.
- **Find.** A Raft tier draws from the kit's halves sets, a personal tier from the kit's whole sets: the first set
  in `order` that is not complete and for which `canFind(setId, me)` is true, with
  `seed = '<keystoneId>:t<k>:<me>'`. If there is none, the step is recorded and nothing is drawn (never a spare,
  so this faucet never pays Shells twice). This is why every Keystone the two of you raise washes up one half for
  each of you.
- **Pearls.** When tier 3 of a `needsBoth` Keystone is in `at` and `pearl` is absent, a client pays 2 Pearls into the
  purse with a key that names only the Keystone, so exactly one phone's grant counts, then merges
  `pearl: { by: me, at: now() }`, which only stops the asking. Pay first, mark second: a phone that dies in between
  repeats a harmless duplicate. Pearls wait for `UNLOCK_KEYSTONES` like Shells. Tiers 1 and 2, and Keystones with fewer than three tiers, never pay Pearls.

### 4.6 Toasts (`toastPlan`, pure)

Input: my unseen tiers (in `at`, not in `seen.<me>`), the clock, the toast setting, whether a quiet screen is
mounted, whether the page is visible.

- Setting off: mark everything seen, show nothing. Shells are still paid.
- Quiet screen mounted or page hidden: hold; plan again when that changes.
- Split unseen into **old** (raised more than `TOAST_FRESH_MS` ago) and **fresh**.
- If there are old ones, or more than `TOAST_SINGLE_MAX` fresh ones: one **summary toast** for all of them:
  "{n} Keystones settled into place" with the total Shells, linking to `/logbook/keystones`.
- Otherwise one toast per fresh tier, oldest first, `TOAST_MS` each with `TOAST_GAP_MS` between.
- A tier is marked seen when its toast (or the summary) has been on screen for one second.
- A hidden Keystone toasts like any other, with a "surprise" tag.

A toast shows: the medallion with its tier, "Keystone · Sea-glass", the title, a Shell chip, and "a find for the
tide pool" when the find step drew something. Tap opens `/logbook/keystones/<id>`. Swipe up dismisses. It is
small, non-modal, sits under the top safe area, and never takes focus.

### 4.7 Reveal

| Page | Visible when | Before that |
|---|---|---|
| Keepsakes, Numbers | always | n/a |
| Collections | `UNLOCK_SETS` is open (level 7 or day 10) | Chapter absent from the cover. `collect` works regardless; finds are stored. |
| Keystones | `UNLOCK_KEYSTONES` is open (level 10 or day 24) | Chapter absent. Tiers are tracked and stored; nothing is paid, toasted or posted. |

No locked tiles, no padlocks, no teasers. The cover's last line reads "More pages get written as you go."

When `UNLOCK_KEYSTONES` first reads open on a member's phone, settle runs for every stored tier at once, the
toast is the summary form ("The Keystones chapter is open: {n} already raised"), and the first visit to the
Keystones page shows a one-time banner: "You two had already raised {n} of these before this page turned up.
{shells} Shells are in your purse." The banner is dismissed by a private flag in `meta-keepsakes.seen/<me>`.
Feed moments for tiers raised before the reveal are not posted retroactively; one line is posted instead (7.3).
The kit shows no modal for the unlock itself; the economy owns that moment.

`/logbook/keystones` or `/logbook/sets` opened by URL before its reveal shows the cover.

### 4.8 Hidden Keystones

While unraised: no row, no title, no progress. The Keystones page ends with one line, "{n} surprises are still
out on the water", when n > 0. Once raised: a normal row with a "surprise" tag and its date. Rule K5 keeps them to
single moments, so there is never a bar worth hiding.

### 4.9 Sets: drawing with duplicate protection (`collect`)

A set belongs to the Raft. An item is **found** when its doc has at least one draw. It is **kept** when found
(whole sets) or found and placed (halves sets). A set is **complete** when every item is kept.

`collect(setId, { seed })`, for the calling member `me`:

1. `drawId = seed ? 'd' + fnv1a(setId + '|' + seed) : newId()`.
2. **Repeat.** If `seed` was given and any item of the set already has `draws[drawId]`, return that item with
   `repeat: true`, `isNew` = whether that draw is the item's winning draw. Write nothing.
3. `findable` = items not yet found that `me` may find (4.10), in this order: my own side or whole items first,
   then open halves from the other side.
4. **Something new.** If `findable` is not empty, pick with `pickMissing` (below), merge
   `{ setId, draws: { [drawId]: { by: me, at: now(), via: 'find' } } }` into the item doc, set
   `sets/<setId>.startedAt` if absent, bump nothing by hand (probes count it). Return `isNew: true`.
5. **A spare.** Otherwise pick `rng(fnv1a(drawId)).pick(def.items)`, pay `SPARE_VALUE[rarity]` with the spare key
   (7.1), and return `isNew: false`, `shellsInstead = receipt.shells`. No document is written; the
   grant's own id makes a seeded retry pay once.

The promise in one sentence: **a draw always gives something new while there is anything new you are able to
find; only after that does it turn into Shells, at half value.** For a whole set that means no spares until the
set is complete.

`pickMissing(def, findable, me, members, spaceId)`: `perm = rng(fnv1a(spaceId + def.id)).shuffle(def.items)`.
Members sorted by id are `m0`, `m1`. `m0` (or a lone member) takes the first findable item in `perm` order; `m1`
takes the last. The two partners therefore work from opposite ends and can only reach for the same item when it
is the last one missing.

`setComplete` in the result is true when this draw completed the set (whole sets only; a halves set completes at
a join). `inPool` is true for a half. `joinable` is the matching half's id when that half is already in the pool.

`canFind(setId, member)` is `findable.length > 0` for that member. Domains with several sets use it to pick one
where a find is still new.

### 4.10 Halves: sides, the tide pool, joining, open halves, the market

- **Sides.** With two members, sorted by id as `m0`, `m1`: `flip = fnv1a(setId) % 2`. `m0` finds `left` halves
  when `flip` is 0 and `right` halves when it is 1; `m1` finds the other side. Sides differ from set to set, so
  nobody is always "left". With one member aboard, that member finds both sides.
- **The tide pool.** A found half waits in the pool. It is on both phones.
- **Joining** (`trade(itemId, forItemId)`). Either partner, at any time, with no confirmation from the other.
  Conditions: both items exist, share a `pair`, are found, and neither is placed. Effect: one batch that merges
  `placed: { by: me, at: now() }` into both item docs (no compare-and-set; if both phones join at once the result
  is the same). Returns `true`, or `false` when a condition fails (including "already joined"). The whole then
  sits in the album. A join that leaves every item kept completes the set (4.12).
- **Open halves.** A half is open to `me` when it is not found, it belongs to my partner's side, and either there
  is no partner aboard, or `now − anchor >= HALF_OPEN_DAYS` days, where `anchor` is the later of the set's
  `startedAt` and my partner's most recent draw in this set. A set with no draws at all has nothing open. One find
  by the partner closes their remaining halves again for 7 days. Open halves can be found by my own draws (step 3
  of 4.9) and bought.
- **The market** (`buyHalf(itemId)`). `not-open` unless the half is open to me; `already-found` if it has a draw.
  Spends `ITEM_VALUE[rarity]` Shells through the economy (`itemRef: 'meta-keepsakes:item:<itemId>'`). On success,
  merges a draw with `via: 'bought'`; the half lands in the pool like any other. `insufficient` and `offline`
  pass straight through from the economy. The confirm sheet is the kit's own (3-second read, two buttons). An
  "Undo" on the confirmation toast calls `undoSpend` and deletes the draw, and is offered only while the half is
  still unplaced.
- Copy never explains why a half became available. The tile says "Also at the market now". It never says how
  long anything has been, and never mentions the partner.

### 4.11 Two paws, one shell (reconciliation)

Draws are plain optimistic writes so they work at sea; a collision is possible when both phones (or two devices
of one member) draw the same last item before syncing.

- `winnerOf(item)` = the draw with the smallest `(at, drawId)`.
- On every items change, for each item where I own a draw that is not the winner and is not in `comp`: grant
  `SPARE_VALUE[rarity]` with the spare key (7.1), merge `comp: { [drawId]: true }`, and toast "Two paws
  reached for the same shell. Yours turned into {n} Shells."
- "Found by" everywhere means the winner's `by`.

### 4.12 Set completion

Any client that sees every item kept and no `completedAt` merges `sets/<setId>: { completedAt: now() }`, posts
the feed moment (7.3) and, for the kit's own sets, saves the set's card (4.13). Each client then pays **its own
member's share**, 60 Shells (7.1), once `UNLOCK_SETS` is open, and records
`paid.<me>: true`. `rewardRef` is delivered by the defining domain, which watches `useSet(id).complete` and calls
`ackSetReward(setId)` (sets `rewardDelivered: true`); the set page shows "Reward: {rewardLabel}" with "on its way"
until then. A set never un-completes; adding items to a completed set in a later version is not allowed (add a new
set instead; `validateSet` cannot see history, so this is a written rule).

### 4.13 Keepsake cards

- **Doc id** = `slug(kind + '.' + (id ?? day))`, at most 80 chars. Saving a card whose doc exists returns the id
  and leaves the page as it was (no second feed line, no counter bump), with one exception: a changed `data` is
  merged in, so a recap can carry reactions that came later. Both partners tapping "Keep this page" make one
  card; `by` is whoever's write landed first locally.
- `KeepsakeCardView` shows `data.reactions` (`Record<MemberId, ReactionId>`), when present, as the two small reaction
  marks at the foot. It ignores everything else in `data`.
- **Limits.** `title` at most 48 chars; 1 to 6 `lines`, each at most 96 chars; `data` at most 4 KB of JSON; `kind`
  matches `^[a-z0-9-]+(\.[a-z0-9-]+)?$`. Outside these: `CardTooBigError`.
- Text is a snapshot: names and numbers are frozen as they were when the card was kept.
- **Cards the kit keeps by itself** (any client that notices; deterministic ids; `by: 'raft'`):

| Kind | When | Doc id | Content |
|---|---|---|---|
| `together-days` | the probe is at or past a `TOGETHER_MILESTONES` value with no card yet | `together-days.<n>` | title "{n} Together Days", both names, one line from the bank (6.4) |
| `bond-level` | Bond level n > `BOND_CARD_ABOVE` with no card yet | `bond-level.<n>` | title "Bond level {n}", one line |
| `first-season` | `UNLOCK_FIRST_SEASON` is open | `first-season` | title "First Season Together"; lines: Together Days, Keystones raised, sets completed, things tried. A stand-in: as soon as a `recap.first-season` card exists (the recap kit's richer page) lists, counts and the cover leave this one out |
| `set-complete` | one of the kit's own sets completes | `set-complete.<setId>` | title = set title; lines: the names of its wholes |

  A probe that jumps past several milestones at once (first sync on a new phone) keeps a card for each.
- **Cards others keep:** `recap.week`, `recap.raft-day` and `recap.first-season` (`meta-recap`), `season-path`
  (`meta-seasons`), and any domain kind such as `rpg.chapter`.
- **Pinning.** Up to `PIN_MAX` cards show on the cover. `pinCard` returns `false` at the limit (the screen offers
  to swap one out). **Tucking away** hides a card from the grid; it stays under "Tucked away" at the bottom of the
  chapter and can be brought back. There is no delete; export and "delete everything" live in the Locker.
- Groups on the Keepsakes page: **Recaps** (`recap.week`, `recap.raft-day`), **Milestones** (`together-days`,
  `bond-level`, `first-season`, `recap.first-season`, `set-complete`, `season-path`), **Adventures and more** (every other kind, labelled
  with the module's title).

### 4.14 Numbers

Three blocks, identical on both phones:

1. **Our numbers**: the kit's own lines (6.6).
2. **By pillar**: every registered `NumberDef` with a stat source, grouped Cove, Together, Play, Adventure by
   module prefix, then by `order`. A line whose value is 0 is not shown.
3. **Head to head**: every `NumberDef` with an `h2h` source that has at least one finished match:
   "{label} · {played} played · {nameA} {winsA} · {nameB} {winsB} · {draws} drawn". Names are in join order (the
   same order on both phones, never "me first"), equal weight, no crown, no leader highlight, no percentages.

There is no per-member breakdown of any count anywhere on this page. Values only rise; if a synced value reads
lower than the largest value this phone has shown (a retired counter), the page keeps showing the larger one for
the session and logs a dev warning.

### 4.15 Offline, solo float, a partner who joins later

- **At sea.** Everything reads from the cache. `bumpStat`, `markOnce`, `collect`, `trade`, `saveCard`, pin and tuck
  all work and sync later. `buyHalf` needs a signal; the buy button answers "That needs a signal. It will still be
  here." Payments made at sea are held by the platform and paid once on reconnect.
- **Solo float.** Raft Keystones on `sum` and `best` progress; `each` and mirror ones show "This one takes two. It
  starts counting when your partner comes aboard." Halves sets behave as whole-item finding for one member (both
  sides), but joining is still a tap. No "Show partner" button.
- **Partner joins later.** Sides apply from then on. Their client settles every stored Raft tier and completed
  set for them on first open: one summary toast, their Shells, their finds.
- **A second device.** Settle steps are flagged per member, so a second phone finds them done.

### 4.16 Screens (inside `LogbookScreen`)

Every screen uses `<Screen>` from the UI kit, reads cached data first, and shows a `Skeleton` only until the first
cache read. Unknown ids show `EmptyState` "That page isn't in the Logbook" with a button back to the cover.

| Route | Screen | Key elements | Empty state |
|---|---|---|---|
| `/logbook` | **Cover** | Title "The Logbook", subtitle "{raft} · day {n} afloat". Pinned cards (up to 3). "Latest pages": the three most recent of tier raised, set completed, card kept. Chapter cards: Keystones (cairn, "{n} stones raised", the nearest next one), Collections ("{c} shelves complete", a chip "{j} ready to join" when j > 0), Keepsakes (count, latest thumb), Numbers. | Day 0: Keepsakes and Numbers chapters with "The first pages write themselves. Go and do something together." |
| `/logbook/keystones` | **Keystones** | `SegmentedControl` "Ours" / "Mine". Chips: All, Cove, Together, Play, Adventure, Raft (meta). Cairn header with the count raised. "Nearly there" card for the highest fraction below 1. Rows sorted: unfinished by fraction descending, then finished by date descending. Row: medallion, title, blurb, bar with "12 of 25 days", next reward chip. Finished rows show the date. "Earlier pages" group if any. Surprise line (4.8). | "Mine" with none defined yet: "Personal stones appear as you go." |
| `/logbook/keystones/:id` | **Keystone** | Large medallion, title, blurb. Three tier rows: stone name, threshold with unit, reward, date raised or bar. Mirror: the two role labels and "Top stone: {t3} each way. Swap roles to finish this one." `needsBoth`: a Pearl chip on tier 3. "Take me there" (`def.link`). Personal and raised: "Show {partner}". | n/a |
| `/logbook/sets` | **Collections** | Tide pool strip when any pair is joinable: halves side by side with **Join**. Sets grouped by module title, each a `SetProgress` card. Unstarted sets show title and `hint` with outline pips. | "Nothing has washed up yet. Finds turn up as you play." |
| `/logbook/sets/:setId` | **Set** | Title, blurb, hint. Halves sets: tide pool section (found halves; matching pairs get **Join**), then album of wholes. Whole sets: 2-column grid. Found: art, name; tap opens a sheet with `note`, "Found by {name} on {date}". Not found: outline, "?" for the name. Open halves: outline plus "Also at the market now" and a `PriceTag` button. Footer: "Completing this shelf: 60 Shells each, plus {rewardLabel}". Complete: stamp with the date. "Find more" button (`def.link`). | n/a |
| `/logbook/cards` | **Keepsakes** | Group chips: All, Recaps, Milestones, Adventures and more. Month headers, newest first, 2-column grid of `KeepsakeCardView size="thumb"`. "Tucked away" collapsed at the bottom. | "Recaps and milestones get pressed in here. The first Tide Report will be along soon." |
| `/logbook/cards/:docId` | **Card** | `KeepsakeCardView size="full"`, "Open the original" (`link`), "Pin to the cover" toggle, "Tuck away". | n/a |
| `/logbook/numbers` | **Numbers** | 4.14 | Day 0: Together Days 0 and days afloat only, with "These only ever go up." |

`KeepsakeCardView` draws a 4:5 card: palette background, `art` large, title in the display face, the date written
out, the lines, and "{nameA} & {nameB}" at the foot. No timestamps to the minute.

---

## 5. Data model

All collections are `meta-keepsakes.*`. Only this kit writes them. Other modules read through the hooks.

```ts
// meta-keepsakes.keystones/<keystoneId>                  shared   (Raft scope)
// meta-keepsakes.keystones/<keystoneId>__<memberId>      PRIVATE  (member scope)
interface KeystoneState {
  title: string;                                   // snapshot, for retired definitions
  at: Partial<Record<'1' | '2' | '3', number>>;    // tier = largest key present; keys are only ever added
  drawn?: Record<MemberId, Partial<Record<'1' | '2' | '3', true>>>;
  paid?:  Record<MemberId, Partial<Record<'1' | '2' | '3', true>>>;
  seen?:  Record<MemberId, Partial<Record<'1' | '2' | '3', number>>>;
  pearl?: { by: MemberId; at: number };            // Pearls asked for; the grant key is the once-only guard
  shown?: Partial<Record<'1' | '2' | '3', true>>;  // member scope: "Show partner" already posted for this tier
}

// meta-keepsakes.counters/<statName>                     shared
interface CounterDoc { n: string; r?: number; m?: Record<MemberId, number>; b?: Record<MemberId, number> }

// meta-keepsakes.private/<statName>__<memberId>          PRIVATE
interface PrivateCounterDoc { n: string; v?: number; b?: number }

// meta-keepsakes.marks/<markName>__<key>                 shared
interface MarkDoc { n: string; k: string; by: Record<MemberId, number /* ms */> }

// meta-keepsakes.items/<itemId>                          shared
interface ItemState {
  setId: string;
  draws: Record<string /* drawId */, { by: MemberId; at: number; via: 'find' | 'bought'; ledgerId?: string }>;
  placed?: { by: MemberId; at: number };           // halves only: joined into the album
  comp?: Record<string /* drawId */, true>;        // losing draws already turned into Shells
}

// meta-keepsakes.sets/<setId>                            shared
interface SetState {
  startedAt?: number; completedAt?: number;
  paid?: Record<MemberId, true>;
  rewardDelivered?: true;
}

// meta-keepsakes.cards/<docId>                           shared
interface CardDoc extends KeepsakeCard { at: number; pinned?: boolean; tucked?: boolean }

// meta-keepsakes.seen/<memberId>                         PRIVATE
interface SeenDoc { keystonesBannerAt?: number; maxShown?: Record<string /* number id */, number> }
```

| Write | Operation | Why it is safe on two phones |
|---|---|---|
| Counter bump | `db.inc(counters, name, 'm.<memberId>' or 'r', by)`, after a `merge({ n })` if the doc is not cached | atomic; both partners' increments both count |
| Best | `db.merge(counters, name, { b: { [member]: value } })` only when larger than cached | each member key has one writer |
| Mark | `db.merge(marks, id, { n, k, by: { [member]: now() } })` only when not cached | idempotent; counting docs cannot double count |
| Tier raised | `db.merge(keystones, id, { title, at: { [k]: now() } })` | keys only added |
| Settle flags | `db.merge(keystones, id, { paid: { [me]: { [k]: true } } })` and the same for `drawn`, `seen` | one writer per member key |
| Pearl mark | keyed grant first, then `db.merge(keystones, id, { pearl })` | the grant key names the Keystone only, so it pays once however many phones ask |
| Draw | `db.merge(items, itemId, { setId, draws: { [drawId]: … } })` | collisions resolved by `winnerOf` |
| Join | `db.batch([merge placed, merge placed])`, no `ifRev` | same end state from either phone |
| Completion | `db.merge(sets, setId, { completedAt })` | idempotent |
| Card | `db.set(cards, docId, card)` when not cached; `merge` for `pinned`, `tucked` | deterministic id |

Private docs are created with `{ private: true }`. Member ids are assumed to contain no dot (they are used as map
keys and in dotted increment paths); `ports.ts` asserts this once at start.

Size: about 80 shared and 25 private Keystone docs, a few hundred counters, at most a few hundred marks, items
and sets, and roughly 70 cards a year. All six collections load at start; none is sharded.

Ephemeral channel traffic: none.

---

## 6. Content needed

All strings live in `strings.ts` (flat record) and pass `lintCopy`. Tone: warm, plain, a little salty; "we" and
"the two of you"; describes what is there. No exclamation storms, no countdowns, no comparisons.

### 6.1 Tier names (complete)

Tier 1 **Sandstone** · tier 2 **Sea-glass** · tier 3 **Moonstone**. Shown as a word plus one, two or three stacked
stones, never by colour alone.

### 6.2 The kit's own Keystones (complete; 29)

Group A needs nothing from other modules beyond the standard bumps. Group B needs the named counter from another
meta kit (requests in 11.5).

| # | id (`meta-keepsakes.` +) | Title | Blurb | Scope | Source | Tiers | Pace |
|---|---|---|---|---|---|---|---|
| A1 | `paw-in-paw` | Paw in Paw | Together Days, counted for good. | raft | `meta.together-days` | 5 / 40 / 150 | 3.5 |
| A2 | `rising-tide` | Rising Tide | The Bond level the two of you have reached. | raft | `meta.bond-level`, best | 4 / 12 / 25 | 1 |
| A3 | `four-winds` | Four Winds | Corners of the app you have both wandered into: Cove, Together, Play, Adventure. | raft | `meta.pillars` | 2 / 3 / 4 | 1 |
| A4 | `wide-water` | Wide Water | Different things on the Raft that either of you has tried. | raft | `meta.tried` | 5 / 15 / 30 | 2 |
| A5 | `same-shore` | Same Shore | Things you have each tried, even on different days. | raft | `meta.tried`, each | 3 / 10 / 20 | 1 |
| A6 | `shelf-hoppers` | Shelf Hoppers | Game shelves you have played from: words, arcade, table, party. | raft | `meta.shelves` | 2 / 3 / 4 | 1 |
| A7 | `game-night` | Game Night | Games and rounds the two of you have finished with each other. | raft | `meta.together` | 5 / 40 / 150 | 4 |
| A8 | `two-paddles` | Two Paddles | Things cleared side by side, same team. | raft | `meta.coop` | 3 / 25 / 100 | 2 |
| A9 | `good-sports` | Good Sports | Each of you has come out on top this many times. | raft | `meta.wins`, each | 3 / 20 / 60 | 1.5 |
| A10 | `play-on` | Play On | Rounds, runs and puzzles finished by either of you. | raft | `meta.plays` | 20 / 150 / 500 | 10 |
| A11 | `beachcombers` | Beachcombers | Finds the tide has brought the Raft. | raft | `meta.items-found` | 6 / 16 / 30 | 4 |
| A12 | `full-shelf` | Full Shelf | Collections completed, every last piece. | raft | `meta.sets-complete` | 1 / 2 / 4 | 0.6 |
| A13 | `otter-halves` | Otter Halves | Two halves joined into a whole. | raft | `meta.pairs-joined` | 1 / 4 / 10 | 0.5 |
| A14 | `cairn-builders` | Cairn Builders | Stones the two of you have set on the cairn. | raft | `meta.raft-tiers` | 6 / 15 / 30 | 2 |
| A15 | `pressed-pages` | Pressed Pages | Keepsake cards kept in the Logbook. | raft | `meta.cards-kept` | 1 / 8 / 24 | 0.5 |
| A16 | `lucky-tide` | Lucky Tide | You each found a piece of one collection on the very same day. | raft, hidden | `meta.same-day-finds` | 1 | 1 |
| A17 | `sea-legs` | Sea Legs | Rounds, runs and puzzles you have finished. | member | `meta.plays` | 10 / 75 / 250 | 5 |
| A18 | `curious-otter` | Curious Otter | Different things on the Raft you have tried. | member | `meta.tried` | 4 / 12 / 25 | 1 |
| A19 | `keen-eye` | Keen Eye | Finds your own paws turned up. | member | `meta.items-found` | 3 / 8 / 16 | 2 |
| A20 | `high-water-mark` | High-Water Mark | Times you topped a best of your own. | member | `meta.bests` | 3 / 15 / 40 | 1 |
| A21 | `page-turner` | Page Turner | Keepsake cards you chose to keep. | member | `meta.cards-kept` | 1 / 5 / 15 | 0.4 |
| B1 | `hold-fast` | Hold Fast | Paw Holds the two of you have finished. | raft, needsBoth | `meta-rhythm.pawHolds` | 5 / 30 / 100 | 3 |
| B2 | `high-tide` | High Tide | Tide Goal marks reached, week after week or now and then. | raft | `meta-rhythm.tideGoalTiers` | 3 / 20 / 60 | 2 |
| B3 | `little-hellos` | Little Hellos | One of you sends a chirp, the other sends one back. | raft, mirror | `meta-home.touchSent` / `meta-home.touchAnswered` | 3 / 15 / 8 each way | 3 |
| B4 | `tied-with-kelp` | Tied with Kelp | One of you leaves a treat pouch, the other opens it. | raft, mirror | `meta-economy.giftSent` / `meta-economy.giftOpened` | 1 / 4 / 2 each way | 0.3 |
| B5 | `all-unpacked` | All Unpacked | Moving-in crates you have both opened. | raft, needsBoth | `meta-onboarding.cratesBoth` | 1 / 4 / 7 | 4 |
| B6 | `same-wave` | Same Wave | You held paws at the very same moment. | raft, hidden | `meta-rhythm.pawHoldLive` | 1 | 1 |
| B7 | `steady-paddler` | Steady Paddler | Days you dipped a paw in. Any days, in any order. | member | `meta-rhythm.daysStamped` | 7 / 40 / 150 | 4 |
| B8 | `thoughtful-paws` | Thoughtful Paws | Treat pouches you have left for your partner. | member | `meta-economy.giftSent` | 1 / 5 / 15 | 0.3 |

Mirror role labels: B3 `['sends a hello', 'answers it']`; B4 `['leaves a pouch', 'opens it']`. Units for B4 and B8:
`['pouch', 'pouches']`. Item gifts bought from a shop are private to the buyer and never counted.
Totals: 29 Keystones, 22 Raft (76%), 7 personal, 2 hidden (6.9%). `needsBoth` (Pearls on Moonstone): A5, A9, B1,
B3, B4, B5. A7 and A8 are not marked because a `.together` or `.coop` bump is one fact, not proof of two roles.

Alternates, if a Group B feeder is missing at build time (11.4): **Lamplighters** (raft,
`useLanterns().total`, derived like the pouches, 1 / 5 / 15, pace 0.3, "Lanterns lit along the Lantern Coast."), **Season Walkers** (raft,
`meta-seasons.steps`, 10 / 56 / 112, pace 8, "Steps taken along a season path."), **Cheer Squad** (raft,
5 / 40 / 150, pace 4, "Reactions left on moments in the Wake."; it needs a probe over `useWakeTotals().reactions` of
`@/core/feed`, because no stat of that name is bumped). All Group B feeders exist, so none of the three is shipped.

### 6.3 The kit's own sets (structure complete; the builder writes the remaining names and notes)

Fed only by Keystone tiers (4.5). Four sets, 32 items, about 20 names to write.

| Set id (`meta-keepsakes.` +) | Title | Kind | Items | Hint |
|---|---|---|---|---|
| `tideline-twins` | Tideline Twins | halves, 4 pairs | 8 | "A half washes up for each of you whenever a Keystone settles." |
| `deep-shelf-twins` | Deep Shelf Twins | halves, 4 pairs | 8 | same |
| `far-reef-twins` | Far Reef Twins | halves, 4 pairs | 8 | same |
| `pocket-treasures` | Pocket Treasures | whole | 8 | "One turns up whenever a personal Keystone settles." |

All `common` except one `uncommon` pair per halves set and two `uncommon` items in Pocket Treasures. Reward for
each: a `set-complete` card (`rewardRef: 'meta-keepsakes:card:<setId>'`, `rewardLabel: 'a page for the Logbook'`).

Example wholes (halves share the name; the UI adds "left half of" and "right half of"):

| Whole | Note |
|---|---|
| Moon Scallop | Pale as a porch light. The halves hum a little when they meet. |
| Kelp Cockle | Smells faintly of low tide, in the nice way. |
| Lantern Clam | Hold it to the sun and the edges glow. |
| Freckled Mussel | Every speckle in a different place on each side. Almost. |
| Storm Oyster | Rough outside, pearly inside, like most good things. |
| Ribbon Tellin | Striped like a deckchair somebody loved. |
| Midnight Ark | So dark it looks wet even when it is dry. |
| Sugar Wedge | Small enough to lose. Do not lose it. |

Example Pocket Treasures: Sea-glass Marble ("Was a bottle once. Has moved on."), Knotted Kelp Ring, Driftwood
Whistle ("One note. A good one."), Speckled Pebble, Gull Feather, Tiny Brass Bell, Cork Boat ("Seaworthy in a
teacup."), Lucky Button.

Art: one parametric SVG component, `ShellArt({ shape, hue, ridges, half? })`, with six shapes (scallop, cockle,
clam, mussel, oyster, wedge). A half is the whole clipped at the centre line with a slightly notched edge, so two
halves visibly fit. Items from other domains that use an emoji `IconSpec` and `half` are clipped the same way.

### 6.4 Lines (give each bank 6 to 10 variants; chosen with `pick(variants, seed)`, never at random)

| Bank | Examples |
|---|---|
| Tier toast, Raft | "A stone settled onto the cairn: {title}." · "That makes {title}, in {tier}." · "The two of you just raised {title}." |
| Tier toast, personal | "One for your own pocket: {title}." · "{title}, {tier}. Nicely paddled." |
| Summary toast | "{n} Keystones settled into place." · "The cairn grew by {n} while the tide was out." |
| Reveal toast | "The Keystones chapter is open: {n} already raised." |
| Find chip | "A half for the tide pool." · "Something small for Pocket Treasures." |
| Join | "Click. One whole {name}." · "The {name} is back in one piece." |
| Collision | "Two paws reached for the same shell. Yours turned into {n} Shells." |
| Spare | "You already have every piece of this shelf, so this one became {n} Shells." |
| Together Days card | "Days that were shared from both ends." · "{n} times the two of you both showed up. Look at that." |
| Bond card | "Past fifty, every level is just for the pleasure of it." |
| Takes two | "This one takes two. It starts counting when your partner comes aboard." |
| Market tile | "Also at the market now." |
| Offline buy | "That needs a signal. It will still be here." |

### 6.5 `REFERENCE_PACE` (complete; units per week for a typical couple, Raft view)

`meta.together-days` 3.5 · `meta.bond-level` 1 · `meta.pillars` 1 · `meta.shelves` 1 · `meta.tried` 2 ·
`meta.together` 4 · `meta.coop` 2 · `meta.wins` 3 · `meta.plays` 10 · `meta.bests` 2 · `meta.items-found` 4 ·
`meta.sets-complete` 0.6 · `meta.pairs-joined` 0.5 · `meta.raft-tiers` 2 · `meta.cards-kept` 0.8 ·
`meta.same-day-finds` 1. A `each` view or a member scope is checked against half the Raft figure.

Guidance for other domains choosing a pace (not enforced): one specific game, 3 finishes a week; a daily ritual,
4; a weekly ritual, 1; an adventure scene, 3.

### 6.6 The kit's own number lines (complete)

Together Days (`meta.together-days`, days) · Days afloat (`meta.days-afloat`, days) · Bond level
(`meta.bond-level`, best) · Stones on the cairn (`meta.raft-tiers`) · Finds washed up (`meta.items-found`) · Halves
joined into wholes (`meta.pairs-joined`) · Shelves completed (`meta.sets-complete`) · Pages kept
(`meta.cards-kept`) · Things tried (`meta.tried`) · Finished together (`meta.together`) · Rounds played
(`meta.plays`).

### 6.7 Feed lines (6 to 8 variants per kind)

"We raised a Keystone: {title}, in {tier}." · "We joined both halves of the {name}." · "We completed the {setTitle}
shelf." · "{n} Together Days went into the Logbook." · "The Keystones chapter opened with {n} stones already on the
cairn." · "{name} wanted to show you a stone of their own: {title}."

---

## 7. Rewards, notifications, feed moments, stats

### 7.1 Rewards

Paid with keyed service grants: `rewards.grant({ feature: 'meta-keepsakes', reason, key, shells or pearls, xp: 0,
uncapped: true })`. Everything lands in the one shared purse. The amounts equal the `milestone.keystone.*`,
`milestone.spare.*` and `milestone.set` rows of `meta-economy` 4.4; a test compares the two configs. **One path only:**
never also ask for those `milestone.*` keys, because the two paths have different ids and would pay twice.

| Grant key (after `meta-keepsakes:`) | Whose share | Amount | When |
|---|---|---|---|
| `<keystoneId>:t<k>:<me>` (Raft scope), `<keystoneId>__<me>:t<k>` (personal) | each partner, or the owner | 25 / 50 / 100 Shells | tier settled |
| `pair:<keystoneId>` | the Raft, once | 2 Pearls | Moonstone of a `needsBoth` Keystone |
| `set:<setId>:<me>` | each partner | 60 Shells | set complete |
| `spare:<drawId>:<me>` | the member who drew | 10 / 20 / 40 Shells | a spare, or a lost collision |

Sink: an open half at the market costs 20 / 40 / 80 Shells (`rewards.spend`).

The kit grants nothing for opening the Logbook, viewing a page, pinning, tucking or sharing. Keystones, sets and
cards that come from private counters pay their owner quietly and never reach the feed.

### 7.2 Notifications

| Kind | Class | To | When | Text | Resolved |
|---|---|---|---|---|---|
| `logbook.joinable` | C (`app`), not actionable, `tag: 'join:<setId>:<pair>'` | partner | my find or purchase makes a pair joinable | "Two halves of the {name} are side by side in the tide pool." | on join |

That is the only notice. Tiers, sets and cards reach the partner through their own toast on next open and through
the feed. There is no "your partner raised", no "waiting for you to join", no reminder of any kind.

### 7.3 Feed moments

| Moment | Weight | Actors | `dedupeKey` |
|---|---|---|---|
| Raft tier raised | 1 / 2 / 3 by tier | raft | `ks:<id>:<k>` |
| Chapter reveal with tiers already raised | 2 | raft | `ks:reveal` |
| Pair joined | 1 | raft | `join:<day>` (several in a day merge: "joined 3 pairs") |
| Set complete | 3 | raft | `set:<setId>` |
| A card the kit kept by itself | 2 | raft | `card:<docId>` |
| "Show partner" on a personal Keystone | 1 | the member | `show:<id>:<k>` |

Never posted: personal tiers (unless shown by choice), finds (the finding domain decides), spares, purchases,
anything before the reveal.

### 7.4 Stats

Owned counters: the `meta.*` roll-ups and marks in 4.2. The kit bumps nothing else; everything else on the
Numbers page is derived.

---

## 8. Juice and delight

- **Toast.** The medallion drops in from above with a small squash and one soft "clack" (`sfx.play('place')`,
  `haptics.light()`). Moonstone adds `celebrate('stars')` at low intensity and `sfx.play('success')`. The member's
  own otter (UI kit `OtterAvatar`) peeks over the toast's edge holding the stone.
- **Cairn.** An SVG stack that grows one stone per tier up to twelve visible stones, then widens its base. A new
  stone wobbles the stack once. Stone outlines are seeded by Keystone id, so every stone has its own lumps.
- **Bars.** Fill with a spring; the count ticks up.
- **Join.** The two halves slide together, overshoot by 2 px, click (`sfx.play('match')`, `haptics.success()`), and
  a ring of eight sparkles opens once. On the partner's phone the same animation plays when the docs arrive, if
  that set page is open.
- **Set complete.** `celebrate('shells')`, the shelf's stamp thumps down at a slight angle (`sfx.play('win')`).
- **Finds.** A new item in the pool rocks twice as if left by a wave.
- **Cards.** Open with a page-turn (`sfx.play('flip')`); pinned cards sit slightly rotated on the cover, like
  things tucked into a real book.
- **Numbers.** Count up from the last value this phone showed, once per visit.
- Everything goes through `@/core/fx`, so device sound, haptics and reduced-motion preferences apply. With reduced
  motion: fades only, no confetti, no wobble.

---

## 9. Accessibility and settings

- Every bar has text ("12 of 25 days"). Tier is a word plus a count of stones. Found, pooled and missing items
  differ by shape and label, not only colour. Halves are labelled "left half of {name}" and "right half of {name}".
- Toasts are `role="status"`, `aria-live="polite"`, never steal focus, and nothing lives only in a toast: every
  toast's content is on a Logbook page.
- All actions are real buttons with labels at least 44 px tall. Joining is a button, never a drag.
- Text scales to 200% without horizontal scroll at 360 px; long titles wrap to two lines; grids fall back to one
  column at large text sizes.
- Both themes, semantic tokens only. Stone and shell art take their colours from tokens (`shell`, `pearl`,
  `primary-soft`, `accent-soft`, `surface-2`).
- Card text is selectable.
- **Settings** (one section, "Logbook", in the shell slot `settings.sections`): **Keystone toasts** on / off (per member,
  synced across my devices; default on). Off means stones settle silently and are found in the Logbook. Nothing
  else is configurable.
- Privacy: personal Keystone state and private counters are private documents. The "What they see" map in the
  Locker gets one line from this kit: "Your personal Keystones: only you, unless you tap Show."

---

## 10. Acceptance checklist

1. `node scripts/check.mjs meta-keepsakes` is clean; every pure unit in 11.2 has tests.
2. `validateKeystone` rejects one fixture per rule K1 to K13, and `validateSet` one per S1 to S5; the kit's own 29
   Keystones and 4 sets pass every rule.
3. `catalog.rules.test.ts` passes over every `keepsakes.ts` in the tree: Raft share 60 to 80%, hidden at most 10%,
   own count 25 to 30, attainability (C5).
4. Tier crossing: a counter moving 0 → 4 → 5 → 40 against tiers 5 / 40 / 150 raises nothing, then tier 1, then
   tier 2, each exactly once; a jump from 0 to 45 writes tiers 1 and 2 together.
5. A stale state merge never lowers a tier (test: apply `{ at: { '1': t } }` after `{ at: { '1': t, '2': t } }`).
6. Mirror math: with `aX = 3, bY = 2, aY = 1, bX = 1` and tiers 1 / 3 / 2, rounds is 3, each way is 1, tier is 2.
7. Each partner's share for a Raft tier enters the shared purse exactly once, including for a partner who was
   offline when it was raised and with a second device of the same member. 2 Pearls are paid once for a `needsBoth`
   Moonstone, also when both phones ask at once, and never for tiers 1 or 2. No payment of this kit moves Bond XP.
8. Before `UNLOCK_KEYSTONES`, tiers are stored but nothing is paid, toasted or posted; at the reveal everything
   stored is settled with one summary toast and the banner shows once.
9. Duplicate protection: eight draws on an eight-item whole set by any mix of the two members give eight
   different items; the ninth returns `isNew: false` with half-value Shells.
10. A seeded `collect` called twice returns the same item with `repeat: true` and writes once.
11. Halves: each member's draws give only their own side until the other side has been quiet for 7 days; after
    that the other side's halves are findable and buyable; one find by the quiet partner closes them again.
12. `trade` joins only two found, unplaced halves of the same pair; from either phone; twice in a row the second
    call returns `false`; the last join completes the set and pays 60 Shells for each partner once (120 in all).
13. Two offline draws of the same last item end with one owner and the other draw converted to Shells once.
14. `saveCard` with the same kind and id from both phones leaves one card; pin stops at three; a tucked card is
    out of the grid and back after "Bring back".
15. The Numbers page shows the same lines in the same order on both phones, no per-member counts outside the
    head-to-head block, and no value ever displayed lower than before.
16. Personal Keystone state never appears in the partner's cache (private docs); "Show {partner}" posts one feed
    line per tier.
17. A screen using `useQuietScreen()` shows no Keystone toast while mounted; the toast appears after leaving.
18. Every string passes `lintCopy`; no screen, toast, notice or feed line names which partner did less, shows a
    countdown, or says the partner is awaited.
19. Solo float: the Logbook works end to end with one member; "takes two" Keystones show the plain line; halves
    are findable on both sides.
20. **Two-phone scenario** (`e2e.play.mjs`, with the dev fixtures of 11.1): both phones open `/logbook?reveal=1`.
    A bumps the fixture counter once: both phones show the toast, the shared purse rises by 50 in all (25 as each
    phone settles; both phones show the same balance), and the shared tide pool gains two halves, one from each. A bumps again: a second half each; B taps **Join** on a matching pair and A sees the halves
    click together and the feed line. B goes offline; A bumps twice more; B returns and gets the waiting toasts
    and Shells exactly once. Both tap "Keep this page" on the same fixture card: one card on both phones.
    Screenshots: cover, Keystones list, a Keystone with a toast, set page with the tide pool, card, Numbers.

---

## 11. Build notes

### 11.1 Size and file breakdown

L, about 2,700 lines of code plus tests. Suggested layout under `src/kits/meta-keepsakes/`:

| File | Lines | Holds |
|---|---|---|
| `index.ts` | 60 | public exports; `LogbookScreen` behind `React.lazy` |
| `types.ts`, `config.ts` | 200 | section 3 types, section 4 constants |
| `shell.ts`, `dev/demo.html` | 40 | 3.8 |
| `ports.ts`, `ambient.ts` | 180 | the only files that touch services, days, rewards (level, unlocks, pouches) and play records (11.5) |
| `registry.ts`, `discover.ts` | 140 | `define*`, the glob, lookups |
| `rules.ts` | 260 | `validateKeystone`, `validateSet`, `validateCatalog`, `checkKeepsakes` |
| `statStore.ts` | 240 | counters, marks, private counters, views, roll-ups, `tried` |
| `probes.tsx` | 120 | derived `meta.*` stats, `<CoreProbe>` |
| `evaluate.ts` | 140 | `evaluate`, `tierFor`, `mirrorProgress`, `newTiers` |
| `engine.ts` | 260 | load, subscribe, raise, settle, auto cards, reconcile, completion |
| `sets.ts` | 280 | `sideOf`, `findable`, `pickMissing`, `winnerOf`, `isOpenHalf`, `setStatus`, `collect`, `trade`, `buyHalf` |
| `cards.ts` | 120 | ids, limits, `saveCard`, pin, tuck, milestone detection |
| `toasts.tsx` | 200 | `toastPlan`, `KeystoneToastHost`, `useQuietScreen` |
| `hooks.ts` | 160 | section 3.4 |
| `art.tsx` | 220 | `Medallion`, `Cairn`, `ShellArt`, half clipping |
| `screens/*.tsx` | 700 | Cover, Keystones, Keystone, Collections, Set, Cards, Card, Numbers |
| `components.tsx` | 180 | `SetProgress`, `KeepsakeCardView`, `KeystoneBadge`, `ItemTile` |
| `keepsakes.ts` | 220 | the kit's own manifest (6.2, 6.3, 6.6) |
| `strings.ts` | 160 | all copy |
| `fixtures.dev.ts` | 60 | dev only, see below |
| `README.md`, `e2e.play.mjs` | n/a | API with examples; the two-phone run |

**Dev fixtures.** Only when `import.meta.env.DEV` and the URL carries `?fixtures=1` (the e2e adds it):
registers Keystone `meta-keepsakes.dev-skipping-stones` (raft, stat `meta-keepsakes.dev-skips`, tiers 1 / 2 / 3,
pace 1), exposes `window.__otterKeepsakes = { bumpStat, collect, saveCard }`, and honours `?reveal=1` (treat both
unlocks as open). None of this exists in a production build, and the catalog test does not see the fixture.

### 11.2 Unit tests (pure logic)

`rules.test.ts` (one failing fixture per rule, plus the own catalog passing) · `catalog.rules.test.ts` (the glob) ·
`evaluate.test.ts` (tier crossing, jumps, mirror, `each` with one member, finished state) ·
`statStore.test.ts` (views for counters and marks, roll-ups by suffix, private counters stay out of Raft views,
bests never fall) · `sets.test.ts` (duplicate protection across two members, opposite-ends picking, sides flip by
set, open-half clock, spares only when nothing is findable, seeded repeat, `winnerOf`, join conditions,
completion) · `engine.test.ts` with an in-memory `db` and fake ports (raise once from two engines, settle once
per member, reveal gating, two phones asking for the same Pearls, every payment passes `xp: 0`, find skipped when nothing is findable, retired definition kept) ·
`cards.test.ts` (ids, limits, idempotent save, milestone detection incl. a jump past several, pin limit) ·
`toasts.test.ts` (`toastPlan`: off, quiet, summary thresholds, old versus fresh) · `copy.lint.test.ts`.

### 11.3 v1 versus later

**v1 (must ship):** definitions and discovery; all rules and their tests; stat store with roll-ups, marks and
private counters; probes; engine with raise, settle, reveal gating and Pearls; toasts and `useQuietScreen`;
sets with duplicate protection, sides, tide pool, join, open halves, market purchase and collision repair; set
completion; cards with the four automatic kinds, pin and tuck; all eight screens with plain, finished UI; the
29 Keystones, 4 sets and 11 number lines; the one notice; feed moments; settings toggle; e2e.

**Build order if time runs short** (cut from the bottom, and say so in the README): 1 rules, stat store,
evaluate, engine, toasts · 2 sets and the Set screen · 3 Keystones screens · 4 cards · 5 Numbers · 6 market
purchase and its undo · 7 `<CoreProbe>` bridge · 8 animation polish.

**Later:**

- Halves trading polish: drag a half onto its partner, a shared tide-pool scene in the Cove, a "left a half for
  you" gift note, opening the other side at once while the partner is marked ashore.
- Card sharing as a picture: `renderCardPng(card)` draws 1080 × 1350 on a canvas (palette, art, title, date, lines,
  names) and hands it to the share sheet, or to a download where sharing files is unsupported. Then `shareable`
  shows "Save as a picture". Optional upload through `blobs` so the partner gets the same image.
- A yearly book: "Our year on the Raft" composed from cards, Keystones and numbers, exportable as one HTML file.
- Moonstone cards, a search box across the Logbook, per-pillar cairns, a home card driven by `useLogbookSummary`.
- More of the kit's own sets as the Keystone catalog grows (rule of thumb: one new set per ten new Keystones).

### 11.4 Risks

| Risk | Mitigation |
|---|---|
| Feeder counters from other kits never get bumped, leaving dead Keystones | At build time grep the tree for each Group B stat name. Any Keystone whose feeder is not bumped anywhere moves to `keepsakes.parked.ts` (not registered) and is listed in the README; fill from the alternates in 6.2 so the own count stays within 25 to 30. Group A alone is 21. |
| Double payout across phones, devices and days | Deterministic grant keys, plus per-member settle flags that stop repeat asking; one payment path only (7.1); tests run two engines against one store. |
| A flood of toasts and finds at the reveal or after a long absence | Summary toast above three or older than 48 hours; finds settle before the Keystones reveal so they arrive gradually. |
| The open-half clock hints that a partner has been quiet | The tile only ever says "Also at the market now"; no dates, no reason, no notice. |
| Counter documents grow | One doc per stat name, not per event; marks are capped by a dev warning at 200 keys per name. |
| Three different things called "keepsake" across domains (this kit's cards, Together's memory stream, Party's shelf) | Flagged in 11.5 for the main loop. This kit's UI says "Keepsakes" for the chapter and "page" or "card" for one item. |

### 11.5 Ports, assumptions and requests

**Ports** (one function per row in `ports.ts` or `ambient.ts`). The right-hand column is what the kit uses, except where
a row says otherwise; the middle column is the overview's name for the same thing:

| Port | Overview facade | PLATFORM.md section 11 shape |
|---|---|---|
| `pay(key, sourceId, memberId or 'raft')` | `rewards.grant({ key, moduleId: 'meta-keepsakes', sourceId, memberId, quiet: true })` | `rewards.grant({ feature: 'meta-keepsakes', reason, shells or pearls, xp: 0, key: from 7.1, uncapped: true })` |
| `spend(amount, itemRef)` | `rewards.spend({ currency: 'shells', amount, itemRef, moduleId })`, `undoSpend` | `rewards.spend({ feature, reason: itemRef, shells: amount })` → boolean; no undo offered |
| `useUnlockOpen(id)` | `useUnlock(id).open` from `@/core/rewards` (**use this one**) | |
| `useBondLevel()` | `useBond().level` | `useWallet().level` |
| `useTogetherDays()` | `useTideChart().togetherDays` from `@/core/days` (**use this one**) | |
| pouch counters | `useLedger()` from `@/core/rewards` (**use this one**, 4.2) | |
| `postFeed(...)` | `feed.post({ kind, moduleId, line, actors, icon, link, weight, dedupeKey })` | `activity.post({ feature, text, icon, link, together: actors === 'raft', key: dedupeKey })` |
| `notice(...)`, `resolveNotice(tag)` | `notify.send({ to: 'partner', cls: 'app', ... })`, `notify.resolve(tag)` | `notify.partner({ kind: 'info', key: tag, ... })`, `notify.clear(tag)` |
| `today()` | `localDay()` | `day.today()` |
| `useH2H(moduleId)` | `useHeadToHead(moduleId)` | `useStats(moduleId)`: `h2h` and each side's `plays`, `wins`, `bestScore` |
| copy helpers | `plural`, `pick`, `dateLabel`, `useNames`, `lintCopy` | local `plural`, a seeded `pick` on `rng`, `formatDay`, `useMe`/`usePartner`/`useSpace`; the K6 to K8 patterns still run as the copy test |
| toast setting | `useMySetting('meta-keepsakes.toasts', true)` | same |

**Assumptions.**

1. `IconSpec` is whatever the UI kit accepts for an icon; if no such type exists it is a single emoji string.
2. `shell.ts` mounts the screen and the host (3.8). If the host is not mounted, tracking still runs whenever the
   Logbook is open, and catches up from counters, which lose nothing.
3. `db.merge` and `db.inc` accept nested and dotted paths as PLATFORM.md section 7 describes; `db.batch` without
   `ifRev` is optimistic.
4. Service grants are idempotent by `key`.
5. Moving-in crates do not expire (B5 would otherwise break rule K6; park it if they do).

**Requests.**

| To | Request |
|---|---|
| Main loop | Bless the `keepsakes.ts` convention and the glob in `discover.ts`. Note the added fields on `KeystoneDef`, `SetItem`, `SetDef`, `KeepsakeCard` and the new exports (`bumpStat`, `maxStat`, `markOnce`, `useStat`, `defineNumbers`, `useQuietScreen`) in overview 6.10. The four stat functions are public from `@/core/keepsakes` only; there is no `@/core/stats`. Three domains use the word "keepsake" for different things; pick one meaning per word if that matters. Pet uses "Keystone" for a growth stage and plans its own Keystones page; this kit's `useKeystones({ moduleId })` and `KeystoneBadge` let `pet-almanac` render its domain's stones without a second store. |
| `meta-economy` | Keep the amounts of the `milestone.keystone.*`, `.spare.*` and `.set` rows equal to 7.1 (nobody requests those keys). Keep pouch entries in the shared ledger for good: B4 and B8 are counted from them. Hide the Purse's own undo for ledger entries whose `itemRef` starts with `meta-keepsakes:` or call nothing: the kit's toast is the undo. |
| `meta-rhythm` (in place already) | `bumpStat('meta-rhythm.pawHolds', 1, { for: 'raft' })` when a Paw Hold completes; `bumpStat('meta-rhythm.pawHoldLive', 1, { for: 'raft' })` when it completed live; `bumpStat('meta-rhythm.tideGoalTiers', 1, { for: 'raft' })` per tier reached; `bumpStat('meta-rhythm.daysStamped')` when a member's day stamp is first written. |
| `meta-home` (in place already) | `bumpStat('meta-home.touchSent')` on a quick touch; `bumpStat('meta-home.touchAnswered')` when a member sends one back on the same local day as one they received. |
| `meta-onboarding` | `bumpStat('meta-onboarding.cratesBoth', 1, { for: 'raft' })` when a crate has been opened by both, 7 in all. Its spec calls this counter `meta-onboarding.crates.paired`; whichever name its code bumps is the source of B5. |
| `meta-recap`, `meta-seasons` | Keep cards with `saveCard` (`recap.week`, `recap.raft-day`, `recap.first-season`; `season-path` on a completed path). |
| `meta-settings` | Add the "What they see" line in section 9. |
| Match kit, `party-play-kit`, every game | Nothing, as long as the result goes through `stats.record` (4.2). A module that records nothing there bumps `.plays` on each player's own phone and one of `.together` / `.coop` (`for: 'raft'`), plus `.wins` with `for: winnerId` for versus. |
| Calm screens (repair tools, hard-day screens, data deletion) | Call `useQuietScreen()`. |
| All domains | Ship `keepsakes.ts`; add the five-line `checkKeepsakes` test; pick `pace` honestly; use `private: true` on bumps for anything covered by reward silence; call `canFind` before `collect` when you have more than one set. |

---

## 12. Changes (after review against PLATFORM.md section 16 and the code so far)

For an engineer who has already started. Exported names and shapes are unchanged. "(code)" marks what the current
code still does differently.

1. (code) **`xp: 0` on every payment.** `ports.pay` leaves `xp` out, so the service would add 1 Bond XP per Shell and 10
   per Pearl. A full cairn would push the Bond level far ahead of the economy's curve.
2. **One payment path**: keyed service grants (7.1), as coded. The spec no longer asks for `milestone.*` keys, and the
   Pearl compare-and-set is gone.
3. (code) **Unlocks** are read with `useUnlock('meta.collections' | 'meta.keystones' | 'meta.first-season').open`, not from
   copied level and day numbers. The old ids `meta.logbook.*` still resolve.
4. (code) **Pouches**: `meta-economy.giftSent` and `.giftOpened` are derived from `useLedger()`; no kit bumps them. The
   texts of B4 and B8 speak of pouches, not gifts.
5. **Cross-app totals** are derived as coded (4.2): per module, the larger of its own counters and its play record.
6. **Card kinds** from recap are `recap.week`, `recap.raft-day`, `recap.first-season`, as coded on both sides. A repeated
   `saveCard` merges changed `data` only. `KeepsakeCardView` shows `data.reactions`.
7. (code) **`shell.ts` and `dev/demo.html`** (3.8) are part of the kit; nav paths are full paths.
8. **One shared purse**: a "share" is each partner's part paid into it. The scenario now expects +50 per Raft tier 1.
