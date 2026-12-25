# meta-hub — The Compass: hub and arcade browser over the feature registry

Kind: kit · Size: M (top of the band) · Priority: 1 · Depends on: `meta-voice`, `meta-economy`, `meta-notify`,
`meta-rhythm`, `meta-settings` (through their facades only)
Code: `src/kits/meta-hub/` · Entry: `index.ts` · Shell: `src/kits/meta-hub/shell.ts`

Read with `docs/BRIEF.md`, `docs/PLATFORM.md` (sections 5 and 16 win over this file) and
`docs/specs/meta/_overview.md`. A list of what changed since the first version is in section 12.

---

## 0. Platform binding (read first)

**The registry is not this kit's.** `src/core/registry` belongs to the lead: `defineFeature`, `loadFeatures`,
`getFeature`, `useFeatures`, `useFeature`, `ShellBlocks` and the manifest type come from `@/core/registry`, the
manifest file is `src/features/<id>/feature.ts`, and `/f/<id>/*` (loading, error and crash screens) is the shell's.
The Compass reads that registry and builds the browsing layer on top. It has **no facade**: other meta kits cannot
import it, so `meta-home` and `meta-settings` read manifests straight from `@/core/registry`.

| This spec needs | Use |
|---|---|
| Manifests | `useFeatures()` / `loadFeatures()`, turned into `HubFeature` by `deriveFeature(f)` (table below) |
| Icons (`IconSpec`) | One emoji string, everywhere |
| Raft id, me, partner, member order | `useSpace()`, `useMe()`, `usePartner()`; order = `space.members` |
| Server time | `now()` from `@/core/sdk` |
| `partnerHere` | `usePresence().online` |
| Online or at sea | `useConnection().online` (not `navigator.onLine`) |
| Documents | `db.*`, `useCollection`, `useDoc`; private = `{ private: true }` on create; compare-and-set = `db.update` |
| Head-to-head, co-op counts | `useStats(id)` from `@/core/services` |
| Invites and waiting turns | `notify`, `useInbox` from `@/core/notify`; until that facade exists, `notify.partner({ kind: 'nudge' ... })` is **not** a fallback (it throttles): use `notify.partner({ kind: 'info', key: tag, ... })` and `notify.clear(tag)` from `@/core/services` |
| Local day | `localDay()` from `@/core/days` |
| Spicy switch | `useMutualSwitch('tier.spicy').active` from `@/core/consent` |
| First-go hint | `rewards.preview('first.try')` from `@/core/rewards`; no facade yet, no hint |
| Navigation | `go`, `link`, `useNav` from `@/core/nav`. `useNav()` has no query string, so `url.ts` in this kit is the one file that reads `window.location.search` (subscribe to `popstate`, `pushState`, `replaceState`); writes go through `go(path, { replace: true })` |

`shell.ts` contributes:

| What | Path or slot | Notes |
|---|---|---|
| Route | `/hub` | `HubScreen`, `tab: 'home'` |
| Routes | `/cove`, `/together`, `/play`, `/adventure` | `PillarPage`, matching `tab`. **These are the tab bar's paths**: claiming them is what makes the Compass the hub |
| Route | `/hub/:pillar` | Same `PillarPage` (alias, keeps old links and notices working). An unknown pillar shows `HubScreen` |
| `app.overlay` | `HubRuntime` | Renders nothing. Records opens (4.7), first-seen ids (4.8), retries offline invite answers (4.14), shows the two local toasts |
| `settings.sections` | `HubSettings` | 4.17, `order: 60` |

A claimed page replaces the built-in one, so `PillarPage` must itself render
`<ShellBlocks slot={`hub.${pillar}`} />` directly under its header.

**Derived fields.** Only `id`, `title`, `tagline`, `icon` and `load` are certain to be in a `feature.ts`. Everything
else falls back, and `HubFeature.derived` lists which fields did:

| `HubFeature` field | From the manifest | When absent |
|---|---|---|
| `pillar` | `category` | `'system'` features (`meta-*`) never enter the hub |
| `shelf` | `shelf`, if 4.3 allows it for the pillar | By prefix: word → `word`, arcade → `arcade`, table → `board`, party → `party`, us → `plan`, pet → `care`, rpg → `adventure` |
| `models` | `models` | word, table → `async-turns`; arcade → `versus`; party → `same-room`; rpg → `coop`; us, pet → `shared-state` |
| `minutes` | `minutes` | The shelf's typical range in `SHELVES` |
| `soloPlay` | `soloPlay` | `needsPartner` ? `'prepare'` : `'full'` |
| `offlineSolo` | `offlineSolo` | `false` (never promise what nobody checked) |
| `searchTerms` | `keywords` | `[]` |
| `description`, `contentTier`, `featurable` | same names | the tagline, `'pg13'`, `true` |
| `openLabel`, `inviteLink`, `invitable`, `soloNote` | not in the manifest | pillar default (4.3), `/f/<id>`, `true`, the default line (6.3) |
| `record` | not in the manifest | `'versus'` when `models` has it; else `{ coopStat: 'done' }` when it has `coop`; else `'none'` |
| `hidden`, `beta` | `status` | `false` |

---

## 1. Summary and fantasy

Every module on the Raft describes itself once, in a tiny manifest (`feature.ts`): what it is, how two people use it, how long it
takes and how it stays fun alone. The Compass turns those manifests into the places a couple browses: pillar pages
with shelves, a search box, five "what suits us right now" chips, a shelf of favourites they both pinned, a
weekly featured pair that both phones agree on, and a "Surprise us" needle for evenings when nobody can choose.

For two people the pay-off is that "what shall we do?" has a one-thumb answer that already knows whether the other
person is aboard, how many minutes there are, and what the pair has not touched in a while. Nothing is ever
locked, nothing waits on the partner, and an invite is a gift ("Sam saved you a seat"), never a summons.

For engineers the pay-off is that a new module appears in the hub, on home, in settings and in search by adding one
file, and that its code is not downloaded until someone opens it.

---

## 2. Modes and two-player model

The hub is a **shared-state** tool with a few **live** touches. It has no turns and no matches of its own.

| Thing | Model | Phone A sees and does | Phone B sees and does | Partner offline or away |
|---|---|---|---|---|
| Browsing, filters, search | Per phone | Own filters, own query, own scroll position | Independent | Fully works. Registry is bundled; no network needed. |
| "Right now" suggestions | Per phone, shared inputs | Ranked for A, using whether B is aboard | Ranked for B | Ranks solo-friendly and take-turns things first. Never says the partner is away. |
| Favourites ("Your shelf") | Shared documents, one writer each | Pins up to 6. Sees which pins B also has as "Our shelf". On a feature's sheet, sees "On Sam's shelf" if B pinned it. | Same, mirrored | Pins write locally and sync later. Our shelf updates when both sets meet. |
| Recents ("Jump back in") | Private documents | Only A's own recents | Only B's own recents | Unaffected. Never visible to the partner, in any form. |
| "New" dots | Private state | Based on when A's phone first saw the feature and what A has opened | Same for B | Unaffected. |
| Featured this week | Derived, no documents | Both phones compute the same pair from the Raft id and the UTC ISO week | Same pair | Works offline. |
| "Surprise us" | Per phone, seeded | A spins; result offers "Invite Sam" | Sees nothing until invited | Works offline; pool narrows to things that work at sea. |
| Invite partner | One shared document per (sender, feature) plus one class-A notice | Taps "Invite Sam", picks now / tonight / whenever. Carries on alone at once. | Aboard: a live toast. Away: an inbox item (and push if the router allows). Tap opens the sheet with "Play" and "Not now". | Invite waits in the inbox. It never blocks A, never expires with a message, and "Not now" is silent to A. |
| "Your turn" strip | Read-only view of the Waiting tray | A's own waiting turns, grouped by game | B's own | Shows whatever is already synced. |
| Head-to-head on the sheet | Read-only, from `useStats` | The same symmetric line on both phones | Same line | Shows the last synced numbers. |

Solo float (no partner yet): everything works. "Invite partner", "Our shelf" and "On Sam's shelf" are not rendered.
The "Both here now" chip stays (it answers "what could we play live later?") and each sheet says how the thing
works alone.

Live traffic: none of the hub's own. Presence is read as one boolean (`partnerHere`); the shell already publishes
the current screen, so the hub publishes nothing. It never shows where the partner is, when they were last here, or what they opened.

---

## 3. Public API

Everything below is exported from `src/kits/meta-hub/index.ts`. Hooks named like registry hooks return resolved
`HubFeature`s, not raw manifests.

### 3.1 Types

`src/kits/meta-hub/types.ts` is the reference. `Pillar`, `ShelfId`, `HubFeature` (alias `FeatureManifest` in the
signatures below), `FeatureFilter`, `Featured`, `RankSignals`, `SuggestCtx`, `HubInvite` and the document types live
there. `QuickAction` (`{ id, label, icon, link }`), `TodayItem` (`{ id, label, icon, state, link, order }`),
`Shelf`, `TwoPlayerModel`, `SoloPlay` and `ContentTier` are re-exported from `@/core/registry`.

```ts
export function deriveFeature(f: Feature): HubFeature | null;   // pure; null for category 'system'
export interface ManifestIssue { id: string; field: string; rule: string; message: string }
export function validateManifest(m: unknown, ctx?: { folder?: string }): ManifestIssue[];   // pure
```

### 3.2 Feature functions

```ts
export function getHubFeature(id: string): HubFeature | undefined;   // visible features only
export function isAvailable(id: string): boolean;                    // in the registry AND visible now
export function listFeatures(): readonly HubFeature[];               // visible, sorted by title
export function preloadFeature(id: string): void;                    // calls the manifest's load() once; swallows errors
export function sheetLink(id: string, invite?: string): DeepLink;    // `/<pillar>?sheet=<id>[&invite=..]`
```

For links into a feature use `link(id, sub)` from `@/core/nav`. "Visible" means: not `hidden`, and either
`contentTier !== 'spicy'` or the spicy mutual switch is active (4.2). A feature that only wants to know whether a
neighbour is installed calls `getFeature(id)` from `@/core/registry`; it does not import this kit.

### 3.3 Pure logic (all unit-tested, no React, no I/O)

```ts
export type FilterChip = 'live' | 'turns' | 'solo' | 'room' | 'quick' | 'sea';        // (added)
export interface FeatureFilter {
  pillar?: Pillar; shelf?: ShelfId; model?: TwoPlayerModel; maxMinutes?: number; query?: string;
  chips?: FilterChip[];                                                               // (added)
}
export function filterFeatures(all: readonly FeatureManifest[], f: FeatureFilter): FeatureManifest[];
export function searchFeatures(all: readonly FeatureManifest[], query: string): { m: FeatureManifest; score: number }[];

export function hash32(s: string): number;                    // FNV-1a, unsigned 32-bit
export function raftWeek(serverMs: number): string;           // UTC ISO week, 'YYYY-Www'

export interface Featured { week: string; game: string | null; together: string | null }
export function featuredFor(serverMs: number, raftId: string, all: readonly FeatureManifest[]): Featured;

export interface RankSignals {
  opened: Record<string, { last: number }>;   // my private opens
  myPins: string[]; ourPins: string[];
  featured: string[]; online: boolean; nowMs: number;
}
export interface SuggestCtx { partnerHere: boolean; minutes?: number; seed: string; pillar?: Pillar; limit?: number }
export function rankFeatures(all: readonly FeatureManifest[], s: RankSignals, ctx: SuggestCtx): FeatureManifest[];
export function surprisePick(pool: readonly FeatureManifest[], seed: string, roll: number, rejected: readonly string[]): FeatureManifest | null;
export function isNew(id: string, me: HubMe, openedIds: ReadonlySet<string>, nowMs: number): boolean;
```

### 3.4 Hooks and the imperative `suggest`

```ts
export function useFeatures(f?: FeatureFilter): FeatureManifest[];        // visible, filtered, sorted (4.4, 4.5)
export function useFeature(id: string): FeatureManifest | undefined;      // (added)
export function useFavorites(): {
  ids: string[];                    // my pins, newest first, max 6
  ours: string[];                   // pinned by both
  partner: string[];                // (added) the partner's pins; used only for "On Sam's shelf" on a sheet
  full: boolean;                    // (added) ids.length === 6
  toggle(id: string): void;         // pin or unpin; when full, pinning is a no-op and returns (UI offers swap)
  swap(outId: string, inId: string): void;   // (added)
};
export function useRecents(): string[];                                   // my private recents, newest first, max 8
export function suggest(ctx: SuggestCtx): FeatureManifest[];              // reads current stores; not a hook
export function useSuggestions(ctx?: Partial<SuggestCtx>): FeatureManifest[];  // (added) reactive wrapper
export function useFeatured(): Featured;                                  // (added)
export interface TileBadges { turn: number; invited: boolean; isNew: boolean; fresh: boolean; pin: 'ours' | 'mine' | null; atSea: 'ok' | 'needs-signal' | null }
export function useTileBadges(id: string): TileBadges;                    // (added)
export function useInvite(featureId: string): {                           // (added)
  incoming: HubInvite | null;       // an open invite to me that is still shown (4.14)
  outgoing: HubInvite | null;
  canSend: boolean; restingToday: boolean;
  send(when: InviteWhen): Promise<void>;
  answer(how: 'joined' | 'later'): Promise<void>;
};
```

There are no today-item, home-card or settings hooks here: home probes `todayItem`, `widget` and `quickActions`
itself, and settings renders each manifest's `settings` loader itself (4.17).

### 3.5 Components

```ts
export function HubScreen(): JSX.Element;                                 // route /hub
export function PillarPage(p: { pillar: Pillar }): JSX.Element;           // routes /cove, /together, /play, /adventure
export function HubRuntime(): JSX.Element | null;                         // app.overlay block, renders nothing
export function FeatureTile(p: {
  id: string; size?: 'sm' | 'md' | 'lg';          // default 'md'
  onPress?: (id: string) => void;                 // (added) overrides the default tap rule (4.13)
  badges?: 'auto' | 'none';                       // (added) default 'auto'
}): JSX.Element;
export function FeatureSheet(p: { id: string; inviteId?: string; onClose?: () => void }): JSX.Element;
export function FilterChips(p: { value: FilterChip[]; onChange(v: FilterChip[]): void; within?: Pillar }): JSX.Element; // (added)
export function YourTurnStrip(p: { pillar?: Pillar; max?: number }): JSX.Element | null;   // (added)
export function RightNowCard(p: { pillar?: Pillar }): JSX.Element | null;                  // (added)
export function SurpriseButton(p: { pool?: FeatureFilter }): JSX.Element;                  // (added)
```

### 3.6 Usage examples

A feature describes itself in `src/features/us-lists/feature.ts` (the registry's format, PLATFORM section 5):

```ts
import { defineFeature } from '@/core/registry';
import { link } from '@/core/nav';

export default defineFeature({
  id: 'us-lists',
  title: 'Lists',
  tagline: 'Groceries, to-dos and packing, in step',
  icon: '📝',
  load: () => import('./App'),
  shelf: 'plan', models: ['shared-state', 'realtime'], minutes: [1, 10],
  soloPlay: 'full', offlineSolo: true, featurable: false,
  keywords: ['shopping', 'groceries', 'todo', 'checklist', 'packing'],
  quickActions: [{ id: 'add', label: 'Add to a list', icon: '➕', link: link('us-lists', '/?add=1') }],
});
```

The kit reaches the shell (`src/kits/meta-hub/shell.ts`, types and `defineShell` only):

```ts
import { defineShell } from '@/core/registry';
const pillar = () => import('./screens/PillarRoute');   // reads the pillar from the path or params.pillar
export default defineShell({
  id: 'meta-hub',
  routes: [
    { path: '/hub', load: () => import('./screens/HubScreen'), tab: 'home' },
    { path: '/hub/:pillar', load: pillar, tab: 'home' },
    { path: '/cove', load: pillar, tab: 'cove' },
    { path: '/together', load: pillar, tab: 'together' },
    { path: '/play', load: pillar, tab: 'play' },
    { path: '/adventure', load: pillar, tab: 'adventure' },
  ],
  blocks: {
    'app.overlay': [{ id: 'hub-runtime', load: () => import('./blocks/HubRuntime') }],
    'settings.sections': [{ id: 'hub-settings', load: () => import('./blocks/HubSettings'), order: 60 }],
  },
});
```

Asking for two or three ideas:

```ts
const ideas = suggest({ partnerHere, minutes: 5, seed: `${space.id}|${me.id}|${localDay()}`, limit: 3 });
```

---

## 4. Rules and mechanics

### 4.1 Manifest validation

`validateManifest` returns every issue, not just the first. Rule ids are stable strings used in test output. It
only **advises**: an imperfect manifest still shows, with derived fields (section 0).

| Rule id | Check |
|---|---|
| `id.format` | Matches `^(pet|us|word|arcade|table|party|rpg|meta)-[a-z0-9]+(-[a-z0-9]+)*$` |
| `id.folder` | Equals `ctx.folder` when given |
| `title.length` | 2 to 28 characters after trim |
| `tagline.length` | 8 to 60 characters; does not end with `.`; first letter upper case |
| `shelf.pillar` | `shelf`, when given, is known and allowed for the pillar (4.3) |
| `icon.present` | A non-empty string of at most 8 UTF-16 units (one emoji) |
| `models.set` | When given: 1 to 4 entries, all known, no duplicates |
| `minutes.range` | When given: two integers, `1 <= min <= max <= 120` |
| `solo.stated`, `offline.stated` | `soloPlay` and `offlineSolo` are given (otherwise the hub is guessing) |
| `tags.shape` | At most 8; each `^[a-z0-9]+(-[a-z0-9]+)*$`, 2 to 20 chars |
| `terms.shape` | `keywords`: at most 12; each 2 to 24 chars |
| `terms.generic` | No keyword appears in the trademark deny-list in `validate.ts`. Describe the genre instead: "falling blocks", "five letter guess" |
| `spicy.quiet` | A spicy manifest has no `todayItem`, no `widget`, no `quickActions`, and `featurable` is not `true` |
| `description.length` | At most 280 characters |
| `quick.shape` | At most 3 quick actions, unique ids, labels 2 to 24 chars, links start with `/` |

`manifests.repo.test.ts` runs this and `lintCopy` over every `src/features/*/feature.ts` (skip `meta-*-demo*` and
`meta-demo-*`) and **prints** the issues. It fails only for `id.folder`, `spicy.quiet` and `terms.generic`: dozens of
modules are being written in parallel, and one half-done manifest must not turn this kit's check red. The list is
also shown on the kit's demo page.

### 4.2 Visibility

- All read APIs of this kit return **visible** features only.
- A manifest with `contentTier: 'spicy'` is visible only while `useMutualSwitch('tier.spicy').active` is true (outside
  React the kit keeps the last value `HubRuntime` saw; it starts as `false`). When the
  switch goes off (either partner), spicy tiles, search hits, pins, recents, featured picks and suggestions vanish
  from both phones on the next render. Documents that reference the id are kept and ignored.
- A `?sheet=` link to a spicy feature while the switch is off behaves like an unknown id: no sheet, and the hub never
  reveals that the feature exists. `/f/<id>` itself is the shell's route, which does not check tiers, so a spicy
  module gates its own root with `MutualGate` from `@/core/consent`.
- `listed: false` manifests are resolvable by `getHubFeature` and appear in search only when the query
  equals the title (case-insensitive). `status: 'hidden'` ones are not found at all. Neither ever appears on shelves, in Featured, Surprise or suggestions.
- Nothing is ever locked. There is no "locked" tile state, no level requirement, no "play 3 more to open".

### 4.3 Shelves and pillars

`SHELVES` in `shelves.ts` is the whole catalog. Shelves render in this order; an empty shelf is not rendered.

| Order | id | Label | Blurb | Allowed pillars |
|---|---|---|---|---|
| 1 | `word` | Word Shallows | Letters, guesses and wordplay | play |
| 2 | `puzzle` | Puzzle Pool | Slow thinking, tidy endings | play |
| 3 | `arcade` | Quick Paws | Fast fingers, short rounds | play |
| 4 | `board` | Board Rock | Classic boards for two | play |
| 5 | `cards` | Card Raft | Hands, tricks and matches | play |
| 6 | `dice` | Dice Cup | Roll, hold and hope | play |
| 7 | `party` | Party Tide | Loud, silly, best in one room | play |
| 8 | `quiz` | Quiz Lantern | Trivia and how well you know each other | play |
| 9 | `creative` | Making Corner | Draw, write and build | play, together |
| 10 | `talk` | Talk | Chat, questions and notes | together, play |
| 11 | `plan` | Plan | Lists, dates and decisions | together |
| 12 | `remember` | Remember | Memories, thanks and keepsakes | together |
| 13 | `care` | Care | Goals, check-ins and looking after yourself | cove, together |
| 14 | `calm` | Calm | Breathing, quiet and winding down | cove |
| 15 | `adventure` | The Long Voyage | One campaign, told together | adventure |

Pillars:

| Pillar | Title | Blurb | Count noun | Default `openLabel` |
|---|---|---|---|---|
| `cove` | Cove | Your otters, and your own care | things | Open |
| `together` | Together | Everyday life for two | things | Open |
| `play` | Play | Games for two, or one for now | games | Play |
| `adventure` | Adventure | One long story for two | chapters | Set out |

Within a shelf, tiles sort by: pinned by both, then pinned by me, then title A to Z. The sort never uses the
partner's activity.

### 4.4 Filter chips

Chips combine with AND. Each is a pure predicate over the manifest:

| Chip id | Label | Predicate |
|---|---|---|
| `live` | Both here now | `models` includes `'realtime'` or `'same-room'` |
| `turns` | Take turns | `models` includes `'async-turns'` |
| `solo` | Just me | `soloPlay` is `'full'` or `'stand-in'` |
| `room` | Same room | `models` includes `'same-room'` |
| `quick` | Under 5 minutes | `minutes[0] <= 5` |
| `sea` | Works at sea | `offlineSolo === true` |

- The five named chips are always offered on `/hub`. On a pillar page a chip is rendered only if at least one
  visible feature in that pillar passes it on its own. Pillars with fewer than 6 visible features show no chips.
- `sea` is rendered only while `useConnection().online` is false, or when it is already in the URL.
- `maxMinutes` in `FeatureFilter` means `minutes[0] <= maxMinutes`. `quick` equals `maxMinutes: 5`.
- Filter state lives in the URL: `?f=turns,quick&q=word`. Order in the URL is canonical (`live,turns,solo,room,
  quick,sea`). Unknown chip ids are dropped. Back navigation therefore restores the view, and a deep link can
  carry a filter.
- With chips or a query active, the page switches from carousels to a flat two-column grid grouped under shelf
  headings, with a count line above it ("12 fit") announced politely to screen readers.
- Zero results: copy in 6.6 item 3; the page offers "Clear filters" and three suggestions from `rankFeatures` on
  the unfiltered pillar.

### 4.5 Search

Normalise both sides: lower-case, Unicode NFKD with combining marks removed, every run of characters outside
`[a-z0-9]` becomes one space, trim. Split the query on spaces into at most 6 tokens (extra tokens ignored). A query
shorter than 2 characters after normalising is treated as empty.

For each token, the feature's token score is the highest matching line below. A feature matches only if every
token scores above 0. Feature score = sum of token scores.

| Where the token matches | Score |
|---|---|
| A word of the title starts with it | 100 |
| The whole normalised title contains it | 70 |
| A word of a search term or tag starts with it | 60 |
| A word of the tagline starts with it | 40 |
| The shelf label, shelf id, pillar title or a two-player model label starts with it | 30 |
| Token has 4 or more characters and is within one edit (insert, delete, substitute or swap of neighbours) of a title word or a search-term word | 15 |
| The description contains it | 10 |

Sort by score descending, then pinned-by-both, then title A to Z. On `/hub`, results are grouped by pillar in the
order play, together, cove, adventure. On a pillar page, that pillar's results come first and other pillars follow
under "Elsewhere on the Raft". Search input is debounced by 120 ms; the query is mirrored to `?q=`.

### 4.6 Favourites and Our shelf

- Each member pins at most **6** features. A pin is one shared document written only by its owner.
- `ids` = my pins whose feature is visible, newest first. If more than 6 exist (two devices raced), the 6 newest
  count and the client deletes the rest the next time it writes a pin.
- `ours` = the intersection of my `ids` and the partner's visible pins, ordered by the later of the two pin times,
  newest first.
- Pinning when full: `toggle` does nothing; the sheet opens the swap chooser ("Your shelf holds six. Swap one
  out?") listing the six with the new one on top; tapping one calls `swap`. "Not now" closes it.
- The first time a member ever pins, the sheet shows one line under the pin button: "Pinned. {partner} can see
  your shelf, and anything you both pin lands on Our shelf." Stored per device (`hub.pinHintSeen`). In solo float
  the line is "Pinned to your shelf."
- When a pin creates a new intersection and its owner is the other member, and that pin is less than 60 seconds
  old, the phone that is in the app shows a toast: "{title} is on our shelf now." No notice, no feed post, no
  reward.
- Unpinning is instant and silent on both phones.

### 4.7 Recents

- `HubRuntime` watches `useNav().featureId` and records an open when the same non-`meta-` feature has been current,
  with the page visible, for 5 seconds (so a mis-tap leaves no trace): it sets `last = now`, sets `first` if missing, and increments `n`, in the member's **private** document for that
  feature.
- `useRecents()` returns up to 8 visible ids ordered by `last` descending, ignoring entries with
  `last <= me.hiddenBefore`.
- "Forget my recents" (hub settings section) sets `me.hiddenBefore = now`. It does not delete open records, so
  first-tap sheets and "new" dots do not come back.

### 4.8 The "new" dot

Private per member. Manifests carry no version, so newness is "when did this member first see it". On app start,
after both `loadFeatures()` and my `me` document have loaded, `HubRuntime` compares the registry with `me.seen`:

- No `me` document yet (first run): create it with `seen[id] = 0` for every feature present. On day 0 nothing is new.
- Otherwise merge `seen[id] = now()` for each id that is missing. Skip the write when nothing is missing. Until the
  server copy of `me` has been fetched once on this device (`db.fetch`), do nothing: a second phone must not
  mistake an empty cache for a first run.

A feature is new for me when `seen[id] > 0`, I have no open record for it, and `now - seen[id] < 21 days`.

The dot disappears when I open the feature or when the 21 days pass. No date or remaining time is ever shown.
"New on the Raft" on `/hub` lists new features, latest `seen` first, then title.

### 4.9 Featured this week

Goal: both phones show the same pair all week with no document and no network.

- `week = raftWeek(serverMs)`: the ISO-8601 week of server time in **UTC**. Using UTC (not member-local days)
  guarantees agreement across time zones; the pair simply changes at Monday 00:00 UTC.
- Eligible: visible, `listed !== false`, `featurable !== false`, `contentTier !== 'spicy'`.
- Two slots. `game`: eligible features with `pillar === 'play'`. `together`: eligible features with pillar
  `'together'` or `'cove'`. Adventure is never featured (it is always one tap away).
- Score for a slot: `hash32(`${raftId}|${week}|${id}`)`. `rawTop(week)` = highest score, ties by id ascending.
- Pick: the highest-scoring eligible id for this week, skipping `rawTop(previous week)` when the slot's pool has 3
  or more features. Previous week = `raftWeek(serverMs - 7 days)`. An empty pool gives `null` and the card for
  that slot is not rendered.
- This is rendezvous hashing: adding a module changes the pick only if the new module wins. If the two phones run
  different app versions for a few days they can disagree only in that case; accepted.
- Featured is decoration: a ribbon on two cards on `/hub`, the top of each pillar page's first screen, and +5 in
  `rankFeatures`. The hub grants nothing. `featured.ts` imports nothing from other kits, so `meta-economy` may
  copy or request `featuredFor` if it ever adopts a featured bonus.

### 4.10 Surprise us

- Pool: the features currently listed on the page (pillar scope, chips and query applied), minus
  `featurable === false`, minus `listed === false`; when offline, minus `offlineSolo === false`. If the pool has
  fewer than 2 features, widen to the pillar with no chips; on `/hub`, to all visible features.
- If the pool has 4 or more, remove my 2 most recent recents first (variety).
- `surprisePick(pool, seed, roll, rejected)` returns the pool member with the highest
  `hash32(`${seed}|${roll}|${id}`)` among ids not in `rejected`; ties by id ascending; `null` when none remain.
- `seed = `${raftId}|${memberId}|${dayKey}``. `roll` is a per-device counter stored with its `dayKey`
  (`hub.surprise`); it starts at 0 each local day and increments on every reveal, so reopening the sheet never
  shows the same first pick twice in a day.
- The sheet shows the pick as a large tile with three actions: the feature's open label, "Invite {partner}"
  (same rules as 4.14) and "Not that one". "Not that one" adds the id to `rejected`, increments `roll`, and
  reveals again. `rejected` lives only while the sheet is open.
- When nothing remains: "That's the whole tide pool. Spin again?" resets `rejected`.

### 4.11 `suggest` and `rankFeatures`

Hard filters first: visible, `listed !== false`, `ctx.pillar` if given, `minutes[0] <= ctx.minutes` if given,
`offlineSolo` if `signals.online` is false.

Base score = A + B + C + D + E + F − V:

| Part | Rule | Points |
|---|---|---|
| A. Presence, partner aboard | `models` has `'realtime'` | 40 |
| | else has `'same-room'` | 24 |
| | else has `'async-turns'` | 22 |
| | else | 16 |
| A. Presence, partner not aboard | `soloPlay` `'full'` | 34 |
| | `'stand-in'` | 30 |
| | `'prepare'` | 18 |
| | plus, if `models` has `'async-turns'` | +6 |
| | but if `soloPlay` is `'prepare'` and every model is `'realtime'` or `'same-room'` | 4 (replaces the above) |
| B. Time | `ctx.minutes` not given | 10 |
| | `minutes[1] <= ctx.minutes` (finishes inside the time) | 20 |
| | else (`minutes[0] <= ctx.minutes < minutes[1]`) | 12 |
| C. Recency, by age of my last open | under 6 hours | −30 |
| | under 24 hours | −18 |
| | under 72 hours | −8 |
| | 3 to 14 days | +6 |
| | over 14 days | +2 |
| | never opened | +10 |
| D. Affinity | on our shelf | +14 |
| | else pinned by me | +8 |
| E. Featured | id is in `signals.featured` | +5 |
| F. Jitter | `hash32(`${ctx.seed}|${id}`) % 8` | 0 to 7 |
| V. Recent-shelf fatigue | shelf equals the shelf of either of my 2 most recent opens | 6 |

Then a greedy variety pass builds the output: repeatedly take the remaining feature with the highest
`base − 12 × (already-taken features on the same shelf) − 6 × (already-taken features in the same pillar, only
when ctx.pillar is not given)`; ties by id ascending. The full ordering is returned, cut to `ctx.limit` if given.

`suggest(ctx)` builds `RankSignals` from the current store snapshots (opens, pins, featured, connection,
server time) and calls `rankFeatures`. It is safe to call before stores have loaded: missing signals count as
empty. The hub's own seed is `${raftId}|${memberId}|${dayKey}`, so the row is stable through a day unless the
context changes.

`RightNowCard` shows the top 3 with a heading chosen by context and a three-way time switch stored per device
(`hub.minutes`): "A few minutes" (`minutes: 5`), "A while" (`minutes: 20`), "No rush" (no limit, default).

### 4.12 Tile decorations

One top-right badge at most, first match wins:

1. `turn`: I have waiting class-`turn` notices for this module. A dot with the count when above 1.
2. `invited`: an open incoming invite that is still shown (4.14). A small bottle glyph in the partner's colour.
3. `isNew`: 4.8. A dot that pulses once when first scrolled into view.
4. `fresh`: reserved, always `false` in v1 (no manifest field links a feature to an unlock).

Bottom-left, independent of the badge: a pin mark (`ours`: two overlapping shells; `mine`: one shell). While the
device is offline, tiles with `offlineSolo === false` render at 55% opacity with a small "needs signal" glyph;
they still open.

`FeatureTile` sizes (portrait, 16 px page gutters, 12 px gaps):

| Size | Box | Content |
|---|---|---|
| `sm` | 76 × 92 px | 48 px icon, title on one line (ellipsis) |
| `md` | grid cell: `(viewport − 44) / 2` wide × 116 px | 40 px icon, title, tagline clamped to 2 lines, info button |
| `lg` | full width × 136 px | 56 px icon, title, tagline, time label, up to 2 model labels, open button, info button |

Time label: `min === max` gives "5 min"; otherwise "2–5 min".

### 4.13 Tap behaviour

- Tap on a tile whose feature I have **never opened**: open the `FeatureSheet` (first tap introduces).
- Tap on a tile I have opened before: navigate straight to `/f/<id>`.
- The info button on `md` and `lg` tiles, and a long-press (450 ms) on any tile, always open the sheet.
- The hub setting "Open things straight away" (default off) removes the first-tap sheet.
- `pointerdown` on a tile and opening a sheet both call `preloadFeature(id)`.
- `?sheet=<id>` on any hub route opens that sheet on arrival; closing it removes the parameter with
  `history.replaceState` so Back leaves the hub rather than reopening the sheet.

### 4.14 Invite partner

`InviteWhen = 'now' | 'tonight' | 'whenever'`. One document per (sender, feature); re-inviting overwrites it.

Sending (A):

1. A taps "Invite {partner}" on a sheet or the Surprise result. Three chips appear in place: "Now", "Tonight",
   "Whenever". One tap sends.
2. Client writes `meta-hub.invites/{A}.{featureId}` with `state: 'open'`, `when`, `at = now()`, `n = previous n + 1`
   and no `answeredAt` (a plain `set`: only A sends it, and a re-send replaces any earlier answer).
3. Client calls `notify.send({ to: 'partner', cls: 'partner', kind: 'hub.invite', moduleId: 'meta-hub', title,
   body, link: sheetLink(featureId, inviteId), tag: `hub.invite:${featureId}`, actionable: false })`. The title and
   body come from the invite line bank (6.4) chosen with `pick(variants, `${inviteId}|${n}`)`. Notices refuse titles
   over 60 characters: when the filled title is longer, use the title "{me} saved you a seat" (name cut to 24
   characters) and put the feature's title at the start of the body.
4. The button becomes a quiet "Invite sent" label. A can press the open button and carry on alone immediately.
   Nothing on A's screen waits.

Limits (so an invite cannot become a nag): the same feature can be re-invited after **10 minutes**; a member sends
at most **5 invites per local day** (`dayKey` from `@/core/days`). Past that the button is replaced by the line
"That's plenty of invites for today. They'll keep." Counted from the member's own outgoing documents.

Receiving (B):

- B aboard: the notify router shows a live toast. Tap opens the sheet with an invite banner.
- B away: the notice sits in Bottle Post; push follows the class-A budget in `meta-notify`. Not in the Waiting
  tray (`actionable: false`): an invite is not a debt.
- The sheet's banner reads "{A} saved you a seat" with the when-line, and two buttons: the feature's open label
  and "Not now".
- An incoming invite is **shown** (banner, tile badge) while `state === 'open'` and its `at` falls on B's current
  or previous local day. After that it simply stops being shown. There is no "expired" state and no copy about it.

Answering (B), with **compare-and-set** on the invite document so an answer never lands on a newer re-sent invite:

- Navigation never waits for the write. Compare-and-set needs the server, so on `OfflineError` the answer is kept in
  the device pref `hub.answers` (`{ [inviteId]: { at, how } }`), the banner hides at once, and `HubRuntime` retries on
  reconnect. An entry whose `at` no longer matches the document is dropped.
- Open label → `state: 'joined'`, `answeredAt`; `notify.resolve(`hub.invite:${featureId}`)`; navigate to
  `inviteLink ?? /f/<id>`. On a compare-and-set conflict, re-read and retry once (joining the fresher invite is the
  same intent).
- "Not now" → `state: 'later'`, `answeredAt`; resolve the notice; close the banner. On conflict, drop the write.
  **A is shown nothing** for "Not now": no toast, no label change, no read receipt.
- If B has an open outgoing invite for the same feature, B's client sets it to `'joined'` too.

Back on A: while A is in the app and A's outgoing invite flips to `'joined'` with `answeredAt` under 60 seconds
old, A gets a local toast "{B} is heading to {title}" linking to `inviteLink`. If A is away, nothing is sent; the
game's own lobby and turn notices take it from there.

The hub's invite means "come to this". Creating a match, a lobby or a live session stays inside the feature
(match kit, live kit); an accepted invite lands on the feature's root, which shows its lobby.

Hidden when: no partner yet, or the feature is spicy and the switch is off (it is not
visible at all then).

### 4.15 Lazy loading

The registry bundles manifests and code-splits each module; the shell's feature host shows the loading, "needs a
connection" and crash screens at `/f/<id>`. This kit does not repeat any of that. `preloadFeature(id)` calls the
manifest's `load()` once per id, swallows a rejection and forgets it, so a later tap really tries again.

### 4.16 Offline

- All lists, filters, search, Featured, Surprise and suggestions work with no network.
- While `useConnection().online` has been false for 2 seconds: an "At sea" banner with the count of things that work without signal and a
  "Show only those" toggle (adds the `sea` chip); other tiles dim (4.12) and their sheets add one line: "Needs
  signal to start. It will be here when you're back."
- Pins, open records and sent invites are optimistic local writes that sync on reconnect; invite answers are queued
  as in 4.14. An
  invite sent offline shows "Invite sent" at once; the notice goes out when the phone is back.
- The partner being offline changes nothing in the hub except the ranking in 4.11.

### 4.17 Manifest slots and the hub's settings

- `todayItem`, `widget`, `quickActions` and `settings` in a manifest are read by their consumers: `meta-home` probes
  the first three, `meta-settings` renders the last. This kit shows none of them except `quickActions` on the
  feature sheet (up to 3, as buttons under the open button).
- The hub's settings block (title "The Compass"): "Open things straight away" (switch, default off), "Suggestions on
  the Compass" (switch, default on; off hides `RightNowCard`), "Forget my recents" (button with a plain confirm).

---

## 5. Data model

All collections are namespaced `meta-hub.*`. Lists are many small documents. Id parts are joined with `.` (the SDK
allows only `[A-Za-z0-9._-]`, so never `:`); read `memberId` and `featureId` from the data, never by splitting the id.

```ts
// meta-hub.pins/{memberId}.{featureId}          shared; written (set, delete) only by its owner
interface HubPin { memberId: MemberId; featureId: string; at: number }   // server ms

// meta-hub.invites/{fromMemberId}.{featureId}   shared; sender sets, recipient answers with compare-and-set
type InviteWhen = 'now' | 'tonight' | 'whenever';
interface HubInvite {
  id: string;                  // `${from}.${featureId}`
  from: MemberId; to: MemberId; featureId: string;
  when: InviteWhen;
  at: number;                  // server ms of the latest send
  n: number;                   // send count for this pair; picks the copy variant
  state: 'open' | 'joined' | 'later';
  answeredAt?: number;
}

// meta-hub.opened/{memberId}.{featureId}        PRIVATE to its author
interface HubOpened { featureId: string; first: number; last: number; n: number }   // n via atomic increment

// meta-hub.me/{memberId}                        PRIVATE to its author
interface HubMe {
  seen: Record<string, number>;            // feature id -> server ms first seen; 0 = there on day 0 (4.8)
  hiddenBefore?: number;                   // "forget my recents" cut-off
  straightIn?: boolean;                    // settings: skip the first-tap sheet
  suggestions?: boolean;                   // settings: show RightNowCard (default true)
}

// meta-hub.tally/raft                           shared; quiet Raft-wide counters, nothing per member (section 7)
interface HubTally { invitesJoined?: number; surprisesTaken?: number; ourShelf?: number }
```

| Write | Operation | Notes |
|---|---|---|
| Pin, unpin, swap | `set` / `delete` on my own pin documents | Swap = delete then set; a half-applied swap just leaves 5 pins |
| Send invite | `set` on my outgoing invite | Overwrites the previous one for that feature |
| Answer invite | **compare-and-set** on the partner's invite document | Only `state` and `answeredAt` change |
| Record open | One `db.batch`: `merge` `{ featureId, last, first? }` with `{ private: true }`, then `inc` of `n` | Private. The merge comes first so the document is created private |
| Tally | `db.inc`; `ourShelf` = `merge` when the new size is larger | |
| `me` | `merge` | Private; `seen[id]` written only if absent |

Device-local (`@/core/prefs`, not synced): `hub.minutes` (`5 | 20 | null`), `hub.surprise` (`{ day, roll }`),
`hub.pinHintSeen` (boolean), `hub.answers` (4.14).

Ephemeral channel traffic: **none**. The hub reads presence (`partnerHere`) and publishes nothing. The live invite toast is the notify router's job.

Reading rules:

- Ids in pins, opens and invites that do not resolve to a visible feature are ignored, never deleted (the feature
  may return with an update or when the spicy switch comes back on).
- No hub document records what the partner browsed, searched, filtered or opened.
- Volume: at most 12 pins, about 2 × N invites and 2 × N private open records for N features. With 120 features
  that is under 500 tiny documents.

---

## 6. Content needed

The hub's content is copy and configuration. The complete structured sets are small and given in full where
marked; the builder writes the rest in the same voice (warm, a little witty, describes what is there).

### 6.1 Shelf and pillar catalog (complete, in 4.3)

15 shelves and 4 pillars with label and blurb, as tabled. Labels are original; do not rename shelves after
other products' categories.

### 6.2 Chip and model labels (complete)

Chips: as 4.4. Two-player model labels for tiles, sheets and search:

| Model | Label | Sheet phrase |
|---|---|---|
| `coop` | Team up | On the same side |
| `versus` | Head to head | Friendly rivalry |
| `async-turns` | Take turns | A move now, a move whenever |
| `realtime` | Live | Both aboard at once |
| `shared-state` | Shared | One thing you both keep |
| `same-room` | One room | Best side by side |

### 6.3 "How it works alone" defaults (complete; manifests have no field for it)

| `soloPlay` | Line (paired) | Line (solo float) |
|---|---|---|
| `full` | Just as good on your own. | Just as good on your own. |
| `stand-in` | A stand-in plays {partner}'s side until they're back. | A stand-in plays the other side for now. |
| `prepare` | Set something up now; {partner} picks it up later. | Set something up now for whoever joins your Raft. |

### 6.4 Invite lines

Structure: `Record<InviteWhen, { title: string; body: string }[]>`, 4 variants per `when` (12 total), variables
`{me}` and `{title}`. Every line must pass `lintCopy({ nudge: true })`: an offer, never a wait. Examples:

| When | Title | Body |
|---|---|---|
| now | {me} fancies {title} | Right about now, if you're free. |
| now | {me} saved you a seat at {title} | The water's warm. |
| tonight | {me} has {title} in mind for tonight | No rush before then. |
| tonight | Tonight, maybe: {title} | {me} thought of you. |
| whenever | {me} left {title} out for you | Whenever suits. |
| whenever | A little idea from {me}: {title} | It'll keep. |

### 6.5 Surprise reveal lines

8 variants, variable `{title}`, picked with `pick(variants, `${seed}|${roll}`)`. Examples: "The needle says:
{title}." · "The tide's pulling toward {title}." · "How about {title}?" · "The compass has a hunch: {title}." ·
"{title}. The otters voted." · "Today smells like {title}."

### 6.6 Screen copy

About 70 strings in `strings.ts`. Examples of each kind:

1. "Right now" headings by context: partner aboard "Both aboard"; partner not aboard "For a quiet paddle"; solo
   float "Good on your own"; offline "Works at sea". (Never "{partner} is away".)
2. Search: placeholder "Find a game, a list, anything"; no results "Nothing by that name on the Raft. Try a
   plainer word, or let the compass choose."
3. Filters, zero results: "Nothing fits all of those at once. Loosen one?" with the button "Clear filters".
4. Shelves: "Our shelf", "Your shelf", "Jump back in", "Featured this week", "New on the Raft", "Elsewhere on the
   Raft"; first-pin hint "Pin up to six favourites from any page."
5. Sheet: "On your own", "Between you", "On {partner}'s shelf", "A first go earns a little extra", "Works at sea".
6. Errors: a `?sheet=` id that is not on the Raft: a toast "That corner of the Raft isn't on this map." and the page
   stays as it is.
7. Offline banner: "At sea. {n} things work without signal."
8. Count line: "{n} fit" / "1 fits".

### 6.7 Example manifests (fixtures for tests and a reference for builders)

Eight fixture manifests in `__fixtures__/manifests.ts` (registry manifests, passed through `normalizeFeature` and `deriveFeature`) covering every pillar, at least 8 shelves, all six models,
all three `soloPlay` values, one spicy, one `listed: false`, one `featurable: false`. Titles for modules that
already have specs use those specs' names; the rest are invented here and are placeholders, not commitments.

| id | Title | Tagline | Pillar / shelf | Models | Minutes | Solo | Offline |
|---|---|---|---|---|---|---|---|
| `us-lists` | Lists | Groceries, to-dos and packing, in step | together / plan | shared-state, realtime | 1–10 | full | yes |
| `us-tide-question` | Tide Question | One sealed question a day, opened together | together / talk | async-turns | 1–3 | prepare | yes |
| `pet-calm` | Still Water | Breathing, grounding and quiet sounds | cove / calm | shared-state | 1–10 | full | yes |
| `arcade-daily-dip` | The Daily Dip | One small challenge a day, same for both | play / arcade | async-turns, versus | 2–5 | full | yes |
| `word-fixture-ladder` | Kelp Ladder | Climb from one word to another, a letter at a time | play / word | coop, async-turns, realtime | 3–8 | full | yes |
| `table-fixture-four` | Four in a Row | Drop, block and line up four | play / board | versus, async-turns, realtime, same-room | 3–10 | stand-in | yes |
| `party-fixture-sketch` | Squiggle Relay | Draw it badly, guess it gladly | play / party | realtime, same-room | 5–15 | prepare | no |
| `rpg-fixture-voyage` | The Long Voyage | Two heroes, one slow-burning story | adventure / adventure | coop, async-turns | 5–30 | prepare | no |

Plus `party-fixture-spicy` (`contentTier: 'spicy'`, play / party) and `us-fixture-hidden` (`listed: false`) for
visibility tests.

---

## 7. Rewards, notifications, feed moments, stats

**Rewards: none.** Browsing, searching, pinning, spinning and inviting never pay Shells, Pearls or Bond, and never
stamp a day. (Review gate: no reward for merely opening things.) The sheet may show "A first go earns a little
extra" with the number from `rewards.preview('first.try').shells` when the member has no open record for the
feature; the grant itself belongs to the feature at its first finished round, not to the hub.

**Economy touchpoint:** `rewards.preview` for the first-go hint, nothing else.

**Notifications:**

| Kind | Class | When | Actionable | Tag |
|---|---|---|---|---|
| `hub.invite` | `partner` (A) | A member invites the other (4.14) | no | `hub.invite:<featureId>` |

Resolved when answered either way. Local toasts only (not notices): "{title} is on our shelf now" and "{partner}
is heading to {title}".

**Activity feed:** none in v1. The hub never posts on its own.

**Counters** (fields of `meta-hub.tally/raft`, because the `stats` service counts plays per member; no hub screen
shows them):

| Counter | Scope | Bumped when |
|---|---|---|
| `meta-hub.invitesJoined` | raft | An invite is answered with `'joined'` |
| `meta-hub.surprisesTaken` | raft | The open button is pressed on a Surprise result |
| `meta-hub.ourShelf` | raft (max) | Set to the largest size Our shelf has reached |

No per-member hub counters exist, so nothing can show which partner browses, pins or invites more.

**Read from stats** for the sheet's "Between you" block:

- `record === 'versus'`: `useStats(id).h2h` → `{ me, partner, draws, plays }`. Rendered
  as "{nameA} {a} · {b} {nameB}" plus " · {d} drawn" when `d > 0`. Member order is fixed (the Raft's member order),
  so both phones show the identical line. Each name is in that member's colour; no crown, no "ahead", no bold
  for the larger number.
- `record: { coopStat: 'done' }`: `n = max(me.vs.partner.done, partner.vs.partner.done)` from `useStats(id)` →
  "Finished together {n} times" ("once" for 1).
- When `h2h.plays` (or the co-op count) is 0, the block is not rendered.
- The partner's solo bests, play counts and last-played times are never shown in the hub.

---

## 8. Juice and delight

- **Compass needle.** The `/hub` header has a small compass whose needle leans toward the pillar card nearest the
  screen centre as you scroll (transform only, spring 180 ms).
- **Surprise spin.** The needle spins 1.25 turns over 600 ms with a soft tick per eighth-turn (WebAudio, short
  filtered noise, falling pitch), then the picked tile rises with a 220 ms spring and a single "plip". "Not that
  one" plays a quicker 300 ms half-spin.
- **Tiles.** Press scales to 0.96 over 80 ms; release springs back. Shelves fade their tiles in with a 20 ms
  stagger, at most 8 tiles animated.
- **Pinning.** The shell icon drops onto the tile corner with a small bounce and a 10 ms haptic. When a pin
  completes Our shelf membership, the two shells overlap with a brighter chime and a 10–30–10 ms haptic pattern.
- **Our shelf plank.** Rendered as a driftwood plank. When both partners are aboard, both otters (avatar
  component from the pet domain) sit at its ends; otherwise only mine, dozing or reading. The otters never look
  lonely or wait at the edge.
- **Right now.** My otter peeks over the card's top edge; when the partner comes aboard, the second otter pops up
  beside it and the row re-ranks with a 250 ms cross-slide.
- **Invite.** Sending folds the feature icon into a little bottle that bobs off the right edge (400 ms). A joined
  invite's toast shows both otters paddling the same way.
- **New dot.** Pulses once when first scrolled into view, then sits still.
- **Featured.** A thin kelp ribbon across the card corner with "This week".
- All sound respects the `sound` pref and all haptics the `haptics` pref from `@/core/prefs`.

---

## 9. Accessibility and settings

- Tiles are `<button>`s. Accessible name: "{title}. {tagline}. {time label}. {state}" where state lists the
  visible badge in words ("Your turn", "Invited by {partner}", "New", "Something new inside", "On our shelf",
  "Needs signal"). The info button is a separate button named "About {title}"; long-press is never the only way to
  the sheet.
- Chips are toggle buttons with `aria-pressed`. The count line is `aria-live="polite"`.
- Search is a labelled `type="search"` input with a clear button; results keep focus in the field.
- Sheets trap focus, close on Escape and on the handle button, and return focus to the tile that opened them.
- Every tappable target is at least 44 × 44 px. `sm` tiles meet this by box size.
- No information by colour alone: badges have shapes and spoken labels; the head-to-head line carries names.
- With the reduced-motion setting: no needle spin (cross-fade in 150 ms), no stagger, no pulse, no bounce.
- Text scaling: at 130% and above the two-column grid becomes one column of `lg` tiles; carousels stay.
- Horizontal carousels are reachable by keyboard and expose "All {n}" to expand to a grid, so nothing is
  carousel-only.
- Safe areas: the sticky search header pads for the top inset; the last section pads for the tab bar and bottom
  inset.
- Settings: the hub's section (4.17). Spicy visibility is controlled only by the mutual switch in the Locker.

---

## 10. Acceptance checklist

1. `validateManifest` reports every rule in 4.1 with its rule id; each rule has a failing fixture and the eight
   example manifests pass. A manifest with only the five required fields still gets a tile, a shelf and a sheet.
2. The repository test lists every manifest issue and fails only for the three rules named in 4.1.
3. Adding a new feature folder with a `feature.ts` makes it appear on its shelf, in search and in `listFeatures()`
   with no other file touched.
4. A feature's chunk is requested only after its tile is pressed or its sheet opened. The four tab-bar pages show the
   Compass, light the right tab, and render the matching `hub.*` slot.
5. `/play` shows non-empty shelves in the order of 4.3; empty shelves are absent.
6. Each chip filters by the predicate in 4.4, chips combine with AND, the state is in `?f=`, and Back restores it.
7. Search finds a feature by title prefix, by search term, by tagline word and by a one-letter typo of a title
   word; multi-word queries need every word; ordering follows the score table.
8. Pinning a seventh favourite opens the swap chooser and never produces seven pins; pins survive reload and
   offline use.
9. Recents and "new" dots are stored in private documents; inspecting phone B's local cache shows no trace of
   phone A's opens.
10. `featuredFor` returns the same pair for the same Raft id on any timestamp inside one UTC ISO week, differs
    across most weeks, never returns a spicy or `featurable: false` feature, and never repeats the raw winner of
    the previous week when the pool has 3 or more.
11. `rankFeatures` unit tests: partner aboard puts a realtime game above a shared-state tool, all else equal;
    partner not aboard puts a `soloPlay: 'full'` feature above a realtime-only `'prepare'` one; `minutes: 5`
    excludes features with `minutes[0] > 5`; something opened an hour ago drops below an equal feature never
    opened; among features with equal base scores the top 4 never contain 3 from one shelf when another shelf
    is available; the same inputs and seed always give the same order.
12. "Surprise us" never shows the same feature twice while the sheet is open, respects the page's filters, and
    after "Not that one" on every candidate offers to spin again.
13. With the spicy switch off, a spicy feature is absent from shelves, search, suggestions and Featured, and its
    `?sheet=` link behaves like an unknown id. Turning the switch on shows it on both phones.
14. With the phone in airplane mode the hub renders, search and filters work, the "At sea" banner appears,
    non-offline tiles dim but still open their sheets.
15. Answering an invite offline opens the feature at once; after reconnecting, the invite document shows the answer,
    unless a newer invite replaced it.
16. First run on a second device of the same member marks nothing as "new" and does not overwrite `seen`.
17. Two-phone scenario, both aboard: A opens a game's sheet and taps "Invite" then "Now". B gets a toast within
    2 seconds; tapping it opens the sheet with the banner; B taps the open label and lands on `/f/<id>`; A gets "{B} is heading to {title}". The inbox item on B is resolved.
18. Two-phone scenario, B away: A invites and starts playing alone immediately. Later B opens the app, finds the
    bottle in Bottle Post (not in the Waiting tray), opens the sheet, taps "Not now". Nothing at all changes on
    A's phone. A can re-invite the same feature only after 10 minutes and sends at most 5 invites that day.
19. Two-phone scenario, shelf: A pins a game; B opens its sheet and sees "On {A}'s shelf"; B pins it; both phones
    show it on "Our shelf", and A (aboard) gets the "on our shelf now" toast.
20. Screen reader pass: every tile, chip, sheet action and badge has a spoken name; the sheet traps and returns
    focus; reduced motion removes the spin and pulses. No hub screen shows last-seen, a countdown, a lock or a
    per-partner tally other than the game record on the sheet.

---

## 11. Build notes

### 11.1 Size and file breakdown

About 1,500 to 1,700 lines plus tests: the top of M. If time runs short, cut in this order: needle animation,
typo tolerance in search, `RightNowCard` time switch, "New on the Raft" row.

| File (`src/kits/meta-hub/`) | Holds | ~Lines |
|---|---|---|
| `shell.ts` | Routes and blocks (section 0) | 25 |
| `url.ts` | Query-string reader and canonical writer | 40 |
| `derive.ts` | `deriveFeature` and its default tables | 90 |
| `types.ts` | All exported types | 100 |
| `shelves.ts` | `SHELVES`, `PILLARS`, model labels | 60 |
| `validate.ts` | `validateManifest`, deny-list | 120 |
| `features.ts` | Resolved feature list, visibility, `preloadFeature`, links | 80 |
| `seed.ts` | `hash32`, `raftWeek` (no imports) | 50 |
| `featured.ts` | `featuredFor` (imports `seed.ts` and types only) | 45 |
| `filter.ts`, `search.ts` | `filterFeatures`, `searchFeatures`, normaliser, edit distance | 140 |
| `suggest.ts` | `rankFeatures`, `suggest`, `surprisePick`, `isNew` | 150 |
| `stores.ts` | pins, opens, `me`, invites over synced documents; hooks | 230 |
| `blocks/HubRuntime.tsx`, `blocks/HubSettings.tsx` | Overlay watcher, settings block | 120 |
| `FeatureTile.tsx` | Tile, badges | 110 |
| `FeatureSheet.tsx` | Sheet, record block, pin, invite, swap chooser | 200 |
| `HubScreen.tsx`, `PillarPage.tsx` | Screens, URL state | 230 |
| `parts.tsx` | `FilterChips`, `YourTurnStrip`, `RightNowCard`, `SurpriseButton` and sheet, offline banner | 190 |
| `strings.ts` | All copy, invite and surprise banks | 120 |
| `index.ts` | Public exports | 30 |
| `__fixtures__/manifests.ts` | The fixtures of 6.7 | 110 |

### 11.2 Unit tests (pure logic)

| Test file | Covers |
|---|---|
| `validate.test.ts` | One failing case per rule id; fixtures pass; `derive.test.ts` covers every fallback in section 0 |
| `manifests.repo.test.ts` | As described in 4.1 |
| `filter.test.ts` | Each chip predicate, AND combination, `maxMinutes`, pillar and shelf scoping, canonical URL encoding and decoding |
| `search.test.ts` | Normaliser (diacritics, punctuation), score table, multi-token AND, typo tolerance bounds, ordering ties |
| `featured.test.ts` | `raftWeek` at year boundaries (2026-12-28 to 2027-01-03 UTC is all `2026-W53`; 2027-01-04 is `2027-W01`), same-week stability, previous-week exclusion, eligibility, empty pools |
| `suggest.test.ts` | The scenarios in checklist item 11, hard filters, variety pass, determinism for a fixed seed, `surprisePick` exhaustion, `isNew` for day-0, opened and 21-day cases |
| `stores.test.ts` | Pin limit and overflow trimming, `ours` ordering, invite rate limits, shown-window by local day, compare-and-set conflict paths (with an in-memory document fake) |
| `copy.lint.test.ts` | `lintCopy` over `strings.ts`, with `{ nudge: true }` for the invite bank |

### 11.3 v1 versus later

**v1:** derived features and manifest advice; shell routes for the four tabs; `isAvailable`; pillar
pages with shelves; five chips plus the offline chip; search; pins, Our shelf, swap; private recents and "new"
dots; Featured; Surprise; `rankFeatures` / `suggest` and `RightNowCard`; `FeatureSheet` with record, first-go
hint, pin and invite; "Your turn" strip; the hub's settings block.

**Later:**

- "Pick together": a two-phone chooser where both swipe a short deck and the first match wins (live kit).
- Play history insights on the Play page (most played together, a quiet "haven't tried yet" shelf).
- Collections by mood built from `tags` ("cozy", "brainy", "silly", "ten minutes on the sofa").
- A featured bonus, if `meta-economy` adopts one (hub already exposes `featuredFor`).
- A feed moment and a Keystone for Our shelf milestones and joined invites (through `@/core/keepsakes`).
- Storing the week's Featured pair in a synced document so phones on different app versions always agree.
- Hold-to-reorder for Your shelf; per-pillar favourites limits.
- Synonym packs for search, and search across in-feature content (lists, notes).

### 11.4 Risks

| Risk | Mitigation |
|---|---|
| Sparse manifests make shelves wrong | Derived defaults, the issue list on the demo page, and `derived` on each feature |
| Featured disagreement across app versions | Rendezvous hashing limits it to "new module wins"; document-backed pick listed under later |
| Head-to-head line read as a scoreboard of effort | Shown only on the sheet, only for versus games, fixed order, no leader styling; hidden at 0 played |
| Presence leaking as surveillance | Hub uses one boolean, shows no partner location or last-seen, and its copy never states absence |
| Invite spam | 10-minute re-send gap, 5 a day, collapse by tag, silent "Not now" |
| Size creep past M | Cut order in 11.1; pure logic is small and separable from the screens |

### 11.5 Notes for other owners

1. **Shell.** This kit claims the four tab paths. `src/core/shell` keeps its built-in hubs as the fallback.
2. **Feature authors.** Fill in `shelf`, `models`, `minutes`, `soloPlay` and `offlineSolo` in `feature.ts`; without
   them the hub guesses.
3. **Spicy modules** gate their own root with `MutualGate`; the shell's `/f/` route does not check tiers.
4. **Is module X installed?** `getFeature(id)` from `@/core/registry`.

---

## 12. Changes

Second version, after `docs/PLATFORM.md`, the registry and the shell were written. If you coded against the first:

- **Removed:** the `@/core/registry` facade, `manifest.ts`, `createRegistry`, `defineFeature`, `ManifestError`,
  `loadFeature`, `featureLink`, `RegistryProvider`, `RegistryProbes`, `FeatureHost`, `useTodayItems`, `useHomeCards`,
  `useQuickActions`, `useSettingsSections`, `compareVersions`, `unlockIds`.
- **Added:** section 0 (binding, shell contributions, derived fields), `deriveFeature`, `getHubFeature`,
  `HubRuntime`, `meta-hub.tally/raft`, `HubMe.seen` (replaces `baseline` and `versions`), `hub.answers`.
- **Changed:** document ids use `.` instead of `:`; the Compass also claims `/cove`, `/together`, `/play` and
  `/adventure`; manifest checks advise instead of failing; invites answered offline are queued; long invite titles
  have a fallback; records come from `useStats`.
