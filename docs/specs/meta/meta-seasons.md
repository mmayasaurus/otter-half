# meta-seasons — The Almanac: seasons, paths and special days

Kind: kit · Size: L · Priority: 2 · Depends on: `meta-voice`, `meta-economy`, `meta-rhythm`
Code: `src/kits/meta-seasons/` (client only; no Worker code)
Facade: `@/core/almanac` · Shell extension: `src/kits/meta-seasons/shell.ts` (3.8), route `/almanac/*`

Read with `docs/BRIEF.md` and `docs/specs/meta/_overview.md`. Names used here (the Almanac, small tides, Raft Day,
Together Days, Paw Hold, Tide Chart) are fixed by the overview. Names introduced here are listed in 6.9.

Soft dependencies, all reached through facades and all injectable as fakes (11.2): `@/core/notify` and
`@/core/feed` (`meta-notify`), `@/core/consent` (`meta-settings`, for the holiday switch and the settings section),
`@/core/keepsakes` (`bumpStat` and `saveCard`). The kit builds, runs and passes its tests with none of them present.

---

## 1. Summary and fantasy

The Almanac is the Raft's year. It knows what season it is where the couple lives, when the moon pulls the tide
far out, which eight weekends bring a small themed tide, when the Raft has its monthly Raft Day, and which days
of the year belong to these two people in particular. Every other part of the app asks it one question ("what is
in the air today?") and gets back a handful of tags, so a winter question, a snowy puzzle skin, a lantern for the
Cove and a storm side-quest can all surface in the same week without those features knowing about each other.

For the couple it is also a slow shared walk: four season paths of 28 steps each, moved forward by ordinary days
on the Raft, with gifts along the way that belong to both of them. Nothing on the calendar can be missed for
good. Every tide comes back next year, every path waits on the shelf, and every date is shown as a date.

---

## 2. Modes and two-player model

Model: **shared state** (one calendar, one path, one set of days for the Raft), with one sealed exchange (the
Raft Day question) and two kinds of private document (preparation notes, "seen" markers). Nothing is turn-based.
Nothing needs both phones online at once.

| Thing | Who owns it | Who sees it | Who can change it |
|---|---|---|---|
| Hemisphere and season names | the Raft | both | either (last write wins) |
| Season, small tides, moon tides | computed on each phone from the date | both, each on their own local day | nobody |
| Active path, steps, claims | the Raft | both, live | either partner walks, switches and claims |
| Path rewards | the Raft: items, Pearls, and Shells into the shared wallet (one share for each of you) | both | granted once per step, whoever opens it |
| Small-tide gift | the Raft | both | either opens it; it lands for both |
| Raft Day question | the Raft | both see the question; each answer is sealed until both exist | each writes only their own answer |
| Your Days (up to six) | the Raft | both | either adds, edits or removes |
| Preparation prompt and plan note | the preparing partner (private document) | only that partner | that partner |
| "Opened while you were away" marker | the member (private document) | only that member | that member |
| Moon chips on or off | the member (private document) | only that member | that member |

What each partner sees and does:

- **Same calendar, own clock.** Each phone computes today from its member's local day (04:00 rollover, overview
  D4). Two partners in different time zones can be on different calendar days for a few hours; each sees the
  season, tide and special day that belong to their own date. Shared state (steps, claims, answers) is keyed by
  day labels and deterministic ids, so both phones converge on the same documents.
- **One path, two walkers.** Steps are a property of the Raft. A day stamp from either partner moves the path, a
  second stamp moves it again, and a completed Paw Hold adds one more (4.10). The path screen never shows who
  contributed which step. Either partner may open a reached gift; the reward lands for both, and the partner who
  was not there gets a quiet "opened while you were away" strip with a replay (3.11 P2).
- **Raft Day is a sealed pair.** Each partner answers the month's question in their own time. A lone answer waits
  sealed; the other partner sees only that an answer is there. When both exist, both are revealed at once and the
  Raft receives 3 Pearls. There is no deadline: an old Raft Day stays answerable for good.
- **Your Days are shared, preparation is private.** Both partners see the list of dates. In the week before a
  day, the partner who should prepare sees a private card with gentle ideas and a private plan note. The honoured
  partner's phone shows nothing until the day itself.

When the partner is away, offline or not yet aboard:

- Everything computed (season, tides, moon, tags, `seasonalPick`, the year view) works offline and alone.
- A solo partner still advances the path: one step per day stamped. Steps are plain idempotent writes, so they
  are recorded offline and sync later (4.10).
- Opening a gift needs the server because it is a compare-and-set claim. Offline, the gift stays on the trail
  with the line "This one needs a connection." Nothing is lost by waiting; claims never expire.
- A solo Raft Day answer is saved (sealed writes are plain writes) and waits. The partner gets one class `turn`
  notice worded as a gift ("{name} left a Raft Day answer for you").
- During solo float (no second member yet) there is no Raft Day, the "whose day" choice in Your Days offers only
  "mine" and "ours", and paths work as soon as the unlock opens.
- No screen in this kit ever blocks on the partner, and no line names which partner has not done something.

---

## 3. Public API and screens

Everything in 3.1 to 3.9 is exported from `src/kits/meta-seasons/index.ts` and re-exported by the platform as
`@/core/almanac`. This section extends the sketch in the overview (6.11); every signature there is kept,
additions are marked **new**. Types `MemberId`, `DeepLink`, `IconSpec` come from the platform core, `DayKey` from
`@/core/days`, `RewardKey` from `@/core/rewards`, `HomeCard`, `TodayItem` and `SettingsSection` from
`@/core/registry`.

### 3.1 Calendar types

```ts
export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';
export type Hemisphere = 'north' | 'south';                         // new
export type SeasonNames = 'nature' | 'cove';                        // new: 'cove' = in-world names (4.2)

/** 'tide.glimmer-nights', 'moon.new', 'moon.full', 'moon.low-low' (alias), 'raft-day', 'yours.<id>',
 *  'season.winter', 'pack.<packId>.<eventId>'. Full grammar in 4.8. */
export type EventId = string;

export interface YourDay {
  id: string; label: string; month: number; day: number; year?: number;   // month 1-12, day 1-31
  kind: 'anniversary' | 'birthday' | 'custom';
  honours?: MemberId | 'both';                                      // new: whose day it is; default 'both'
}

export interface AlmanacNow {
  season: SeasonId; events: EventId[]; tags: string[];
  moon: 'new' | 'full' | null; raftDay: boolean; yourDays: YourDay[];    // yourDays = the ones that fall today
  // new below
  day: DayKey;                       // the local day this snapshot describes
  seasonName: string;                // display name under the Raft's naming choice: 'Winter' or 'Stormlight'
  seasonKey: string;                 // 'winter-2026': season plus the year its first month falls in
  hemisphere: Hemisphere; names: SeasonNames;
  moonAge: number;                   // 0..1 through the synodic month (0 = new, 0.5 = full), for art
  raftDayNumber: number | null;      // which monthly Raft Day today is (1, 2, 3 ...) or null
  strongTags: string[];              // subset of tags contributed by events (4.8); used by seasonalPick
  headline: AlmanacEntry | null;     // the one entry worth a ribbon today, by precedence (4.8)
}

export type EntryKind = 'season' | 'tide' | 'moon' | 'raft-day' | 'your-day' | 'pack';   // new
export interface AlmanacEntry {                                     // new: one dated thing on the calendar
  id: EventId; kind: EntryKind; title: string; icon: IconSpec;
  start: DayKey; end: DayKey;        // inclusive; single-day entries have start === end
  tags: string[]; line?: string;     // one sentence of colour, already chosen for that date
}

export interface AlmanacSettings {                                  // new
  hemisphere: Hemisphere; names: SeasonNames;
  confirmed: boolean;                // false until either partner has answered the season question (4.2)
  pairedDay: DayKey | null;          // the pairing date; null during solo float
}
```

### 3.2 Calendar functions and hooks

```ts
/** Live snapshot for my local day. Re-renders at the 04:00 rollover and when settings or Your Days change. */
export function useAlmanac(): AlmanacNow;

/** Same snapshot without React, for code outside components. Uses the module store (4.14); before the store has
 *  loaded it answers from the device guess with no Your Days and no Raft Day. */
export function getAlmanac(day?: DayKey): AlmanacNow;               // new

/** Is this event active on `day` (default: my local today)? Unknown ids answer false. */
export function isActive(event: EventId, day?: DayKey): boolean;

/** Every dated entry that overlaps [from, to], sorted by start, then by kind precedence (4.8). */
export function almanacBetween(from: DayKey, to: DayKey): AlmanacEntry[];      // new
export function useAlmanacYear(fromMonth?: string): AlmanacEntry[];            // new: 12 months from 'YYYY-MM'

export function useAlmanacSettings(): [AlmanacSettings, (patch: Partial<Pick<AlmanacSettings, 'hemisphere' | 'names'>>) => Promise<void>];   // new

// Pure functions (new). No store, no clock: everything is passed in. Other domains may call these directly
// (pet-world-kit should build its Cove clock on them, 11.5).
export function seasonOn(day: DayKey, hemisphere: Hemisphere): SeasonId;
export function seasonKeyOn(day: DayKey, hemisphere: Hemisphere): string;
export function seasonLabel(season: SeasonId, names: SeasonNames): string;     // 'Winter' | 'Stormlight' ...
export function guessHemisphere(timeZone: string): Hemisphere;
export function moonAt(ms: number): { age: number; phase: 'new' | 'waxing' | 'full' | 'waning' };
export function moonTideOn(day: DayKey): 'new' | 'full' | null;
export function moonPeaksBetween(from: DayKey, to: DayKey): { day: DayKey; phase: 'new' | 'full' }[];
export function tideWindow(tideId: string, year: number, hemisphere: Hemisphere): { start: DayKey; end: DayKey };
export function raftDayNumberOn(day: DayKey, pairedDay: DayKey): number | null;
export function raftDayDate(n: number, pairedDay: DayKey): DayKey;
export function yourDayOn(day: DayKey, d: Pick<YourDay, 'month' | 'day'>): boolean;
export function nextOccurrence(d: Pick<YourDay, 'month' | 'day'>, from: DayKey): DayKey;
```

### 3.3 Seasonal picking

```ts
export interface SeasonalOpts {                                     // new
  share?: number;        // 0..1, default 0.5: how much of a short pick soft (season) matches may take (4.9)
  keepOrder?: boolean;   // default false: true keeps the pool's own order inside each group (shelves, level lists)
  day?: DayKey;          // default: my local today
}

/** Floats items whose tags match today's almanac to the front. Never hides anything: with `n` omitted the
 *  result is a permutation of the whole pool. Deterministic for (pool order, seed, day, Raft settings). */
export function seasonalPick<T extends { tags?: string[] }>(
  pool: readonly T[], seed: string, n?: number, opts?: SeasonalOpts,
): T[];

/** new: the pure core, for tests and for callers that bring their own tag sets. */
export function rankSeasonal<T extends { tags?: string[] }>(
  pool: readonly T[], ctx: { strong: ReadonlySet<string>; soft: ReadonlySet<string> },
  seed: string, n?: number, opts?: Pick<SeasonalOpts, 'share' | 'keepOrder'>,
): T[];

export const ALMANAC_TAGS: readonly string[];                        // new: the whole vocabulary (6.1)
export function isAlmanacTag(tag: string): boolean;                  // new: for content lint tests in any domain
```

### 3.4 Season paths

```ts
export interface PathStep {
  n: number;                                                        // 1..28
  reward: { shells?: number; pearls?: number; itemRef?: string };   // shells = one member's share; both shares land in the shared wallet
  headline?: boolean;                                               // true on step 24 only
  // new below
  key?: RewardKey;                   // the economy key that pays this step (7.1); absent when the step pays only an item
  name?: string; icon?: IconSpec; blurb?: string;                   // present on item steps
}
export interface PathDef {
  id: string; season: SeasonId; title: string; steps: PathStep[];   // exactly 28 steps
  blurb: string; icon: IconSpec; edition: number;                   // new: edition 1 at launch
  finishLine: string;                                               // new: one sentence shown at step 28
}
export type PathState = 'unwalked' | 'walking' | 'finished';        // new: finished = 28 steps reached

export interface PathProgress { pathId: string; steps: number; claimed: number[]; claimable: number[]; state: PathState }   // new

export function useSeasonPath(): {
  active: PathDef;                   // resolved active path (4.11). While `open` is false: the current season's path
  steps: number;                     // steps on the active path, 0..28
  claimable: number[];               // reached and unopened steps on the active path, ascending
  claim(step: number, pathId?: string): Promise<ClaimResult>;       // pathId (new) defaults to the active path
  shelf: PathDef[];                  // every path except the active one, in season order from the current season
  switchTo(pathId: string): Promise<void>;
  // new below
  open: boolean;                     // unlock 'meta.season-path' (L9 / day 18)
  opensOn: DayKey | null;            // the date the day rule opens it, for the locked state; null once open
  progress: Record<string, PathProgress>;
  stepsToday: 0 | 1 | 2 | 3;         // steps credited for my local today
  explicit: boolean;                 // true when the couple picked this path; false when it is the default
  allWalked: boolean;                // every path has 28 steps
  claimAll(pathId?: string): Promise<ClaimResult[]>;
};

export type ClaimResult =                                            // new
  | { ok: true; step: number; reward: PathStep['reward']; by: 'me' }
  | { ok: true; step: number; reward: PathStep['reward']; by: 'partner' }   // they opened it a moment earlier
  | { ok: false; step: number; reason: 'not-reached' | 'offline' | 'locked' };

export const PATHS: readonly PathDef[];                              // new: the four launch paths (6.3)
export const PATH_STEPS: 28; export const PATH_HEADLINE_STEP: 24;    // new
```

### 3.5 Your Days

```ts
export const YOUR_DAYS_MAX: 6;                                       // new
export function useYourDays(): {                                     // new
  days: YourDay[];                   // sorted by next occurrence from today
  canAdd: boolean;
  add(d: Omit<YourDay, 'id'>): Promise<YourDay | { error: 'full' | 'invalid' }>;
  update(id: string, patch: Partial<Omit<YourDay, 'id'>>): Promise<void>;
  remove(id: string): Promise<void>;
  next(id: string): { date: DayKey; years: number | null };          // years = count on that date if `year` is set
};

export interface PrepPrompt {                                        // new: exists only on the preparing phone
  yourDay: YourDay; date: DayKey; idea: string;
  note: string;                      // my private plan note, '' if none
  setNote(text: string): Promise<void>; dismiss(): Promise<void>;
}
export function usePrepPrompts(): PrepPrompt[];                      // new: [] for the honoured partner
```

### 3.6 Raft Day

```ts
export interface RaftDayInfo {                                       // new
  n: number; date: DayKey; isToday: boolean; isYear: boolean;        // isYear: n is a multiple of 12
  question: { id: string; text: string };
  mine: string | null;               // my answer text, null if not written
  theirs: 'none' | 'sealed' | { text: string };                     // 'sealed' = written, hidden until I answer
  state: 'open' | 'mine-in' | 'theirs-in' | 'revealed';
  pearlsPaid: boolean;
  answer(text: string): Promise<void>;                               // 1..280 chars; editable until revealed
}
export function useRaftDay(n?: number): RaftDayInfo | null;          // default: today's, else the latest past one; null in solo float or before the first
export function useRaftDays(): RaftDayInfo[];                        // newest first, every Raft Day so far
```

`meta-recap` builds its `RaftDayCard` and keepsake on `useRaftDay()`; this kit owns the date, the question, the
answers and the Pearls.

### 3.7 Earned items (contract for the pet domain)

```ts
export interface EarnedItem { itemRef: string; claimId: string; via: 'path' | 'tide'; at: number; by: MemberId }   // new
export function useEarnedItems(): EarnedItem[];                      // new: every item the Raft has earned here
export function hasEarned(itemRef: string): boolean;                 // new
/** new: when a small-tide item is buyable in the regular catalog (4.13). Path items are never sold. */
export function catalogStatus(itemRef: string, day?: DayKey): 'gift-only' | 'catalog' | 'not-almanac';
export const ALMANAC_ITEMS: readonly { itemRef: string; name: string; blurb: string; icon: IconSpec; source: string }[];  // new
```

The Almanac never imports the pet domain. A claim document is the record that the Raft owns an item; the goods
kit reads `useEarnedItems()` and materialises each one into its inventory under the deterministic owned id
`almanac:<claimId>` (11.5). Until that exists the items are still listed on the Almanac's own screens.

### 3.8 Components and shell pieces

```ts
export function AlmanacScreen(): JSX.Element;       // routes /almanac/* (3.11)
export function SeasonPathCard(): JSX.Element;      // home card body (3.11 H1)
export function SeasonBadge(p?: { size?: 'sm' | 'md'; showMoon?: boolean; onPress?: () => void }): JSX.Element;
export function YourDaysEditor(): JSX.Element;      // the list plus add / edit sheet; also embedded by the Locker

// new below
export function PathTrail(p: { pathId: string; window?: number; onStep?(n: number): void }): JSX.Element;
export function MoonGlyph(p: { age: number; size?: number }): JSX.Element;          // drawn in SVG, both themes
export function DayGarland(p: { kind: YourDay['kind']; label?: string; width?: number }): JSX.Element;  // bunting
export function PrepCard(p: { prompt: PrepPrompt }): JSX.Element;
export function TodayRibbon(): JSX.Element | null;                                  // the headline entry, one line
export function SeasonQuestionSheet(p: { open: boolean; onClose(): void }): JSX.Element;   // hemisphere (4.2)

/** Mounted once through the shell slot `app.overlay` (below). Renders nothing. Does all once-only work (4.14). */
export function AlmanacRuntime(): null;

/** Hooks for a host that takes hooks instead of blocks (`configureHome({ systemCards })`, the Locker). */
export const almanacSlots: {
  id: 'meta-seasons';
  homeCard: () => HomeCard | null;                  // a hook: the path card, or the prep card, or null (3.11 H1)
  settingsSection: () => SettingsSection | null;    // a hook: 'The Almanac', order 70
};
```

**The kit's shell extension** is the only way it reaches the shell (PLATFORM.md section 16). Nobody edits
`src/core/shell`, and there is no `registerSystemSlots`:

```ts
// src/kits/meta-seasons/shell.ts, bundled eagerly: types and defineShell only
import { defineShell } from '@/core/registry';
export default defineShell({
  id: 'meta-seasons',
  routes: [{ path: '/almanac/*', load: () => import('./screens/AlmanacScreen'), tab: 'home' }],   // also matches '/almanac'
  blocks: {
    'app.overlay':        [{ id: 'almanac-runtime', load: () => import('./Runtime'), order: 40 }],
    'home.cards':         [{ id: 'almanac', load: () => import('./blocks/HomeBlock'), order: 30 }],
    'settings.sections':  [{ id: 'almanac', load: () => import('./blocks/SettingsBlock'), order: 70 }],
    'meta-recap.sources': [{ id: 'almanac', load: () => import('./blocks/RecapSource') }],
  },
});
```

- Every loaded file has a default export. A block returns `null` when it has nothing to show.
- `HomeBlock` renders `almanacSlots.homeCard()`. When the built `meta-home` takes its cards through
  `configureHome({ systemCards })`, hand it `almanacSlots.homeCard` and drop the `home.cards` entry: one path,
  never both. The same rule holds for `settings.sections` and `almanacSlots.settingsSection`.
- `RecapSource` receives `{ offerSuggestions(providerId, candidates) }` (shape in the recap spec, copied, not
  imported) and offers, in an effect: class `day` for each Your Day or small tide that starts in the next seven
  days (`ref: 'day:' + entryId + ':' + start`, `vars: { label, weekday }`, link to the entry), and class
  `season-step` when a path step is claimable (`ref: 'season-step:' + pathId + '.' + n`, `vars: { path }`, link
  `/almanac/paths`). A Your Day that honours one partner is left out, because its preparation is private (4.6).
- `dev/demo.html` mounts every screen with fake ports, so the kit can be seen before the shell loads it.

### 3.9 Usage examples

A question bank that feels seasonal with one call (daily question, `us-` domain):

```ts
import { seasonalPick } from '@/core/almanac';
import { localDay } from '@/core/days';

const unseen = QUESTIONS.filter(q => !answeredIds.has(q.id));        // { id, text, tags?: string[] }[]
const day = localDay();                                             // for a SHARED question: the day stored in the shared document
const [today] = seasonalPick(unseen, `us-daily:${raftId}:${day}`, 1, { day });
// On most winter days this is a coin flip between a winter question and any question; during Glimmer Nights a
// question tagged 'night-water' is certain to come first; in every case nothing is ever removed from the bank.
```

A decor shelf that keeps its catalog order but lifts what suits the week (`pet-` domain):

```ts
const shelf = seasonalPick(SHELF_ITEMS, 'pet-market:shelf-2', undefined, { keepOrder: true });
```

A game skin that only appears while an event is on, and an adventure side-quest offered at spring tides:

```ts
import { isActive, useAlmanac } from '@/core/almanac';
const snowBoard = isActive('tide.first-slides');
const { tags } = useAlmanac();
const offerBeachcombing = tags.includes('low-low');
```

The home card, when home is configured with hooks (otherwise the `home.cards` block in 3.8 does it):

```ts
import { almanacSlots } from '@/core/almanac';
configureHome({ systemCards: [almanacSlots.homeCard /* , ... */] });
```

A feature that wants its own themed content during a path the couple is walking:

```ts
const { active, steps } = useSeasonPath();
const flavour = active.season;                        // 'winter': independent of the calendar season on purpose
```

### 3.10 Content lint helper

Every domain's content test may assert that tags used on items exist:

```ts
import { isAlmanacTag } from '@/core/almanac';
for (const q of QUESTIONS) for (const t of q.tags ?? []) expect(isAlmanacTag(t) || OWN_TAGS.has(t)).toBe(true);
```

### 3.11 Screens and flows

All screens use `Screen` from the UI kit, semantic tokens only, and work at 360 px. Loading states show cached
data at once (the calendar is computed, so there is never a spinner for it).

**A1 Year view** (`/almanac`)

- Purpose: the whole year at a glance, starting from this month.
- Header: title "The Almanac"; actions: a gear (`/settings` section "The Almanac").
- Today card: `SeasonBadge` (size md) with the season name, `MoonGlyph`, the day as "Friday 25 December", the
  line of the day (6.5), and one chip per active event today. Tapping an event chip opens A6.
- Two large rows: "Season paths" (shows the active path title and "step 11 of 28", or the locked line) to A2;
  "Your Days" (shows the next one as "Sam's birthday · Saturday 14 June", or "Add the days that are yours") to A4.
  If the Raft is paired: a third row "Raft Days" (shows "Month 7 · Thursday 8 January") to A5.
- Month list: twelve month sections from the current month. Each section header shows the month name, the season
  name where the season changes in that month, and moon chips ("new 7 · full 22", with `MoonGlyph`s; hidden when
  my moon setting is off). Under it, one row per entry that starts in that month: small tides (title, date range
  "Fri 8 to Sun 10 January", gift icon, a tick if the gift is already in the Cove), Raft Day, Your Days with their
  garland colour. Past entries of the current month are dimmed, not removed.
- Footer buttons: "Earlier" (prepends the previous twelve months, read-only) and "Later" (appends twelve more).
- Empty state: none needed; a new Raft always has seasons, tides and moons.
- First visit while `settings.confirmed` is false: `SeasonQuestionSheet` opens once (4.2).
- Offline: identical; a small "at sea" chip from the shell is the only difference.

**A2 Season paths** (`/almanac/paths`)

- Purpose: see the active path, open gifts, visit the shelf.
- Locked state (`open === false`): the current season's path is shown as a soft preview (first four steps
  visible, the rest misted) with the line "Season paths open at Bond 9, or on Monday 12 January, whichever comes
  first." No button. Nothing else in the Almanac is locked.
- Open state, top: the active path as a hero card: title, blurb, "step 11 of 28", the headline reward art with
  its name, and "Today: 2 steps" as two filled pips out of three (never a split by partner).
- `PathTrail` for the active path: a winding vertical trail of 28 nodes. Node states: ahead (outline), reached
  and unopened (wobbling gift), opened (reward icon, flat). Step 24 is larger. Tapping an unopened reached node
  opens it (P1). Tapping any other node shows a small sheet with the reward name and blurb.
- If `claimable.length >= 2`: a sticky footer button "Open all (3)".
- "Opened while you were away" strip (P2) when the partner has opened steps since my last visit.
- Shelf: "Other paths", one card per path in `shelf`: title, season name, `PathState` as words ("Not walked
  yet", "Step 9 of 28", "Walked"), a gift count if it has unopened reached steps, and "Walk this one" unless the
  path is finished. Tapping a card opens A3.
- When the active path is not the current season's path and that one is unfinished: one calm card, "{Sunwake} is
  the path for this season. It will wait as long as you like." with "Switch to it" and "Stay here".
- `allWalked`: hero becomes "All four paths walked. New editions arrive with new years." and the shelf remains.
- Errors: a failed claim shows the reason inline on the node (see P1); the trail never disappears.

**A3 One path** (`/almanac/paths/:pathId`)

- The same hero and full trail for any path, with "Walk this one" (or "You're on this path") in the footer.
  Unopened reached gifts on a shelved path can be opened here without switching. Unknown `pathId`: `EmptyState`
  "That path isn't in this Almanac" with a link back to A2.

**P1 Opening a gift** (overlay on A2 or A3)

1. Tap a wobbling gift. The button shows a small spinner inside the node while the claim is sent.
2. Success by me: the node pops open, the reward flies to a centre card ("Icicle String Lights", blurb, "It's in
   the Cove for you both", or `RewardChips` for Shells and Pearls with "for each of you" under Shells; the shared wallet gets both shares). Button:
   "Lovely". Step 24 uses the larger headline ceremony (8).
3. Success by partner (they tapped first): same card, with the line "{name} opened this one a moment ago."
4. Offline: the node stays wrapped; a line under the trail says "This one needs a connection."
5. Not reached (stale screen): the node returns to outline; no message.

**P2 Opened while you were away**

A strip at the top of A2: "{name} opened 2 gifts: Frost Fern Pane, 20 Shells each." Tapping replays the open
animation for each without granting anything. The strip clears when seen (private marker).

**A4 Your Days** (`/almanac/days`, `/almanac/days/new`, `/almanac/days/:id`)

- List: `YourDaysEditor`. Each row: garland swatch, label, the next date as "Saturday 14 June", and when `year`
  is set, "5 years" on that date. Rows sort by next occurrence. Header line: "Up to six days that are yours."
- Add (`/new`, a sheet): starter chips "Our anniversary", "First date", "{partner}'s birthday", "My birthday",
  "Something else". Fields: Label (`TextField`, 1 to 24 characters), Month and Day (`Select`s; day list follows
  the month, February offers 29), Year (optional `Stepper`, 1900 to this year), Kind (`SegmentedControl`), Whose
  day ("Ours", "Mine", "{partner}'s"; hidden for anniversaries, which are always "Ours"). Save button.
- At six days, the add button is replaced by the line "Six days is the lot. Swap one out any time."
- Edit (`/:id`): same form plus "Remove this day" (`confirmDialog`, neutral wording, no rewards involved).
- For the preparing partner, inside the edit screen during the preparation week: the `PrepCard` with the idea
  and the private note field, labelled "Only you can see this."
- Empty state: `EmptyState` with `DayGarland`, title "No days yet", body "Add an anniversary, a birthday, or the
  day you met. The Cove hangs a garland when it comes round.", action "Add a day".
- Unknown id: `EmptyState` "That day isn't on the list" with a link back.

**A5 Raft Days** (`/almanac/raft-days`, `/almanac/raft-days/:n`)

- List: newest first, each row "Month 7 · Thursday 8 January" with a state chip ("Answers revealed", "Your answer
  is in", "An answer is waiting for you", "Open"). The newest 24 are shown, then "Earlier".
- Detail: the question in display type; my answer (`TextArea`, 280 characters, counter appears from 240); the
  partner's side as a sealed envelope ("{name}'s answer is sealed until yours is in") or empty ("No answer here
  yet. Yours will keep."), or both answers side by side once revealed with `RewardChips` for the 3 Pearls on
  first reveal. Footer: "Seal my answer" / "Update my answer" (until revealed).
- Solo float: the row and route are hidden; a direct link shows `EmptyState` "Raft Days begin once you're both
  aboard."

**A6 Entry sheet** (bottom sheet from any event chip or calendar row)

Title, date or date range written out, the entry's line, its tags as small chips (so couples learn what the
theme touches), and for a small tide the gift state: "Do any one thing on the Raft this weekend and it washes
up", "Washed up: open it" (button), or "In the Cove since Saturday 9 January 2027".

**A7 Season question** (`SeasonQuestionSheet`, once per Raft)

"Which season is it where you are?" with three choices built from the device guess: "{Winter}" (the guessed
season, preselected), "{Summer}" (the opposite), and "We're in different seasons". The third reveals a second
step: "The Cove can keep its own seasons: Welling, Longlight, Gathering, Stormlight." with "Follow my seasons" /
"Follow {partner}'s seasons". Buttons: "That's right" (confirm) and "Not now". Confirm writes the settings and
closes the sheet on both phones. Offline it still works: the write is a plain merge that syncs later.

**H1 Home card** (`almanacSlots.homeCard`)

Returns, in this order of precedence, at most one card:

1. `PrepCard` for the nearest prompt (priority 68, dismissible; private to this phone).
2. `SeasonPathCard` when paths are open: path title, a seven-node window of the trail centred on the next step,
   "step 11 of 28", `TodayRibbon`, and "Open gift" when any path or washed-up tide has something to open (the
   button links to where it is). Priority 92 when one of the Your Days is today, 65 when there is a gift to open,
   55 when another headline entry is on, otherwise 45. When `allWalked` and there is nothing to open and no headline, the slot returns `null`.
3. A calendar-only card when paths are locked but there is a headline entry today (tide, moon, Your Day):
   `SeasonBadge`, `TodayRibbon`, link to A6. Priority 92 for a Your Day, else 55.
4. Otherwise `null`.

Priorities are the home kit's bands (0 to 100, higher sits nearer the top). Raft Day has its own card from
`meta-recap` at 95, so a Raft Day alone never makes the calendar-only card; the ribbon still names it.

---

## 4. Rules and mechanics

### 4.1 Days

- "Today" is always `localDay()` from `@/core/days`: the member's own date with the 04:00 rollover. All calendar
  rules below work on `DayKey` labels with pure calendar arithmetic (no time zone inside the kit).
- Timestamps use the platform's server-synchronised `now()`; `Date.now()` is never called.
- The day of week of a `DayKey` is computed from its calendar date (`Date.UTC`), not from an instant.

### 4.2 Seasons, hemisphere and names

- Meteorological seasons, whole months:

| Season | North | South |
|---|---|---|
| spring | March, April, May | September, October, November |
| summer | June, July, August | December, January, February |
| autumn | September, October, November | March, April, May |
| winter | December, January, February | June, July, August |

- `seasonKeyOn` = season plus the calendar year of the season's first month. North, 14 January 2027:
  `winter-2026`. South, 14 January 2027: `summer-2026`.
- **Guess.** `guessHemisphere(tz)` returns `'south'` when the IANA zone starts with `Australia/` or `Antarctica/`
  or is one of: `Pacific/Auckland`, `Pacific/Chatham`, `Pacific/Fiji`, `Pacific/Tongatapu`, `Pacific/Apia`,
  `Pacific/Noumea`, `Pacific/Port_Moresby`, `Pacific/Tahiti`, `Pacific/Rarotonga`, `America/Sao_Paulo`,
  `America/Buenos_Aires`, `America/Montevideo`, `America/Santiago`, `America/Asuncion`, `America/La_Paz`,
  `America/Lima`, `Africa/Johannesburg`, `Africa/Maputo`, `Africa/Harare`, `Africa/Windhoek`, `Africa/Gaborone`,
  `Africa/Lusaka`, `Africa/Maseru`, `Africa/Mbabane`, `Indian/Mauritius`, `Indian/Reunion`,
  `Indian/Antananarivo`, or starts with `America/Argentina/`. Everything else is `'north'`. It is a guess and is
  labelled as one in the sheet.
- **Before anyone answers.** Each phone merges its own guess into `settings.guess[myId]`. Until `confirmed`, the
  Raft's hemisphere is the guess of the member who created the Raft (the first member), so both phones agree.
- **The one question.** `SeasonQuestionSheet` opens the first time a partner visits `/almanac` while
  `confirmed` is false and they have not tapped "Not now" before (`MineDoc.seasonSheetSeen`). It appears only on
  `/almanac`; it never interrupts home or onboarding. "Not now" keeps the guess and the question stays available
  in settings. If the two stored guesses differ, "We're in different seasons" is preselected. Confirming writes `hemisphere`,
  `names` and `confirmedAt` with one merge (last write wins; two confirmations within the same second are
  harmless). The other phone then never shows the sheet; if it is open there, it closes with a toast: "Seasons
  are set: {Winter} now."
- **Names.** `names: 'nature'` shows Spring, Summer, Autumn, Winter. `names: 'cove'` shows the in-world names
  Welling (spring), Longlight (summer), Gathering (autumn), Stormlight (winter) everywhere a season is named,
  including path season labels and notices. Ids and tags stay `spring | summer | autumn | winter` in both modes.
  Choosing "different seasons" sets `names: 'cove'` and the hemisphere of the partner chosen in step two.
- **Changing later.** Both values can be changed any time in settings. A change takes effect on both phones on
  sync, flips season, tides and tags from that moment, and never touches path progress, claims or gifts.

### 4.3 Small tides

Eight per year, each a three-day window: the Friday, Saturday and Sunday around the *n*th Saturday of a month.
The month is defined relative to the season, so both hemispheres get each tide in the same kind of weather.

```
month(tide, hemisphere) = (firstMonthOfSeason(tide.season, hemisphere) + tide.monthInSeason) mod 12
saturday(tide, year, hemisphere) = the tide.weekend-th Saturday of that month in that calendar year
window = [saturday - 1 day, saturday + 1 day]
```

| Id | Title | Theme | Season, month in season, weekend | North month | South month | Tags | Gift |
|---|---|---|---|---|---|---|---|
| `tide.first-slides` | First Slides | the first belly-slides in fresh snow | winter, 2nd, 2nd | January | July | `snow`, `slides` | Snow-Slide Ramp |
| `tide.petal-drift` | Petal Drift | blossom petals floating past the Raft | spring, 1st, 4th | March | September | `petals`, `bloom` | Petal Bowl |
| `tide.treasure-tide` | Treasure Tide | the year's lowest tides and what they uncover | spring, 2nd, 3rd | April | October | `low-tide`, `beach-treasure`, `tide-pool` | Tide-Pool Tray |
| `tide.falling-stars` | Falling-Star Float | lying back on the water to count shooting stars | summer, 2nd, 3rd | July | January | `stars`, `night-sky` | Wishing Net |
| `tide.glimmer-nights` | Glimmer Nights | sparkling night water that lights up with every paddle | summer, 3rd, 2nd | August | February | `night-water`, `glow` | Glimmer Jar |
| `tide.golden-kelp` | Golden Kelp Days | the kelp forest turning gold, and gathering in | autumn, 2nd, 2nd | October | April | `harvest`, `gold-leaves` | Gold-Leaf Garland |
| `tide.storm-watch` | Storm Watch | a big storm watched from somewhere warm | autumn, 3rd, 3rd | November | May | `storm`, `cozy` | Driftwood Wind Chime |
| `tide.lantern-nights` | Lantern Nights | lanterns set afloat on the longest nights | winter, 1st, 3rd | December | June | `lanterns`, `long-nights` | Kelp-Paper Lantern |

Reference dates (the unit tests assert every row):

| Tide | North 2027 | South 2027 |
|---|---|---|
| First Slides | 8 to 10 January | 9 to 11 July |
| Petal Drift | 26 to 28 March | 24 to 26 September |
| Treasure Tide | 16 to 18 April | 15 to 17 October |
| Falling-Star Float | 16 to 18 July | 15 to 17 January |
| Glimmer Nights | 13 to 15 August | 12 to 14 February |
| Golden Kelp Days | 8 to 10 October | 9 to 11 April |
| Storm Watch | 19 to 21 November | 14 to 16 May |
| Lantern Nights | 17 to 19 December | 18 to 20 June |

Also asserted: North 2026 Lantern Nights 18 to 20 December; North 2026 Glimmer Nights 7 to 9 August; South 2026
Petal Drift 25 to 27 September.

Rules:

- A tide is active on a member's phone when their local day is inside the window. Every tide returns every year.
- Every tide adds the shared tags `small-tide` and its own tags (table) to the strong tag set.
- The gift is earned, not handed out for opening the app: it **washes up** the first time the Raft has at least
  one day stamp (from either partner) on a day inside the window (4.13). Once washed up it waits for good.
- Each gift later joins the regular catalog (4.13), so a couple who were ashore that weekend can still have it.
- No tide carries a timer, a "last chance" line, or anything exclusive to one year.

### 4.4 Moon tides

Mean synodic arithmetic, no external data:

```
SYNODIC_DAYS = 29.530588853
REF_NEW_MS   = Date.UTC(2000, 0, 6, 18, 14)          // 947182440000, a mean new moon
age(ms)      = (((ms - REF_NEW_MS) / 86400000) mod SYNODIC_DAYS + SYNODIC_DAYS) mod SYNODIC_DAYS / SYNODIC_DAYS   // 0..1
newMoon(k)   = REF_NEW_MS + k * SYNODIC_DAYS * 86400000
fullMoon(k)  = newMoon(k) + SYNODIC_DAYS * 86400000 / 2
peakDay(instant) = the UTC calendar date of the instant, as a DayKey label
```

- `moonAt(ms).phase`: `new` when age < 0.034 or >= 0.966; `full` when 0.466 <= age < 0.534; `waxing` between new
  and full; `waning` after full. (0.034 of a cycle is one day.)
- A **moon tide** is the three-day window `peakDay - 1 .. peakDay + 1`. `moonTideOn(day)` returns `'new'` or
  `'full'` when the label is inside a window, else `null`. Windows never overlap (they are 14.77 days apart). The
  window absorbs the error of the mean formula (up to about 14 hours against the true phase) and the spread of
  time zones, so "tonight's full moon" is right for everyone.
- Titles: **Dark-Water Nights** (new moon) and **Bright-Water Nights** (full moon). Event ids `moon.new` and
  `moon.full`. `isActive('moon.low-low')` is true during either, because the lowest tides follow both.
- Tags, all strong: new moon `new-moon`, `dark-sky`, `low-low`; full moon `full-moon`, `moonlight`, `low-low`.
- Moon tides carry no gift, no reward and no notice. They exist as tags for other domains, a glyph, a calendar
  chip and one line of colour on the Today card. A member can hide moon chips for themselves (9).
- Reference values (unit tests, mean instants in UTC): new 9 December 2026 10:41, full 24 December 2026 05:03,
  new 7 January 2027 23:26, full 22 January 2027 17:48, new 6 February 2027 12:10. So `moonTideOn` is `'full'`
  on 2026-12-23, 2026-12-24 and 2026-12-25 and `null` on 2026-12-26; `'new'` on 2027-01-06 to 2027-01-08.

### 4.5 Raft Day

- `pairedDay` is the local day on which the second member joined. `AlmanacRuntime` writes it once (5.1) from
  `localDay(firstMemberId, secondMember.joinedAt)`, so both phones derive the same label.
- Raft Day *n* (n >= 1) falls on `raftDayDate(n, pairedDay)`: add *n* calendar months to the pairing month and
  keep the day of month, clamped to the last day of a shorter month. Paired 31 January 2026: Raft Day 1 is 28
  February 2026, Raft Day 2 is 31 March 2026, Raft Day 3 is 30 April 2026. Paired 29 February 2028: Raft Day 12
  is 28 February 2029, Raft Day 48 is 29 February 2032.
- `raftDayNumberOn(day, pairedDay)` returns *n* when `day` equals that date, else `null`. The pairing day itself
  is not a Raft Day.
- Event id `raft-day`. Strong tags `raft-day`, `us`; when *n* is a multiple of 12 also `raft-year`.
- **Question.** For *n* not a multiple of 12: `RAFT_DAY_QUESTIONS[(n - 1) mod 24]`. For multiples of 12:
  `RAFT_YEAR_QUESTIONS[(n / 12 - 1) mod 4]`. Both phones compute the same question; nothing is stored.
- **Question helper.** `raftDayQuestion(n, monthly, yearly)` in `calendar/raftday.ts` is that rule as a pure
  function over any two banks; `useRaftDay()` calls it with the kit's own.
- **Answers.** Each partner writes one sealed document for the Raft Day (5.1). Text is trimmed, 1 to 280
  characters. An answer can be rewritten until both exist. The moment both exist the server reveals both and
  they are final.
- **Pearls.** When a phone first sees both answers revealed for Raft Day *n* it requests
  `rewards.grant({ key: 'milestone.raft-day', moduleId: 'meta-seasons', sourceId })` (3 Pearls, one-off), where
  `sourceId` is the month of the Raft Day's date, `raftDayDate(n, pairedDay).slice(0, 7)`, such as `'2027-01'`
  (economy's convention, 4.4 there; two Raft Days never share a month). The grant is idempotent, so both phones
  may ask. Pearls land on the day the second answer lands
  (overview D3), whatever the date.
- **No closing.** Raft Day questions never close. A couple who answer month 3 in month 9 still get the reveal and
  the Pearls. There is no list of "missed" months: unanswered rows read "Open".
- **Ownership split.** This kit alone: date, tags, question, answers, Pearls, the A5 screens, the
  `raftday.today` notice and the `raftday.done` feed moment. `meta-recap`: the celebration card on home and the
  keepsake card. It reads the date and the question from here, and grants, notifies and posts nothing.

### 4.6 Your Days and preparation

- At most `YOUR_DAYS_MAX = 6` documents. `add` re-reads the collection and refuses with `'full'` at six. (Two
  phones adding the sixth and seventh at the same instant can produce seven; the list then shows all seven and
  `canAdd` stays false until one is removed. No data is dropped.)
- Validation: label 1 to 24 characters after trimming; month 1 to 12; day valid for the month with February
  allowing 29; year, if present, 1900 to the current year.
- A day falls on a `DayKey` when month and day match. **29 February** is observed on 28 February in years
  without one (`yourDayOn`).
- `honours`: anniversaries are always `'both'`. Birthdays ask. Custom days default to `'both'`.
- On the day: event `yours.<id>`, strong tags `your-day` plus `anniversary`, `birthday` or `celebration` (for
  custom). The Cove decoration is the `DayGarland` in the day's colour (anniversary coral, birthday shell-gold,
  custom kelp-teal, all through semantic tokens), shown on the home card and the Today card, and available to the
  Cove scene through the event (11.5). Several Your Days on one date all count; the headline is the first by
  kind order anniversary, birthday, custom, then label.
- When `year` is set, the count on a date is `date.year - year`; it is shown as "5 years" when at least 1.
- **Preparing partner.** For `honours: X` the preparing partner is the other member. For `'both'` each partner
  prepares, each with their own private prompt and note. During solo float only `'both'` and my own id exist,
  and a day that honours me has no preparing partner.
- **Preparation window.** My local days from `date - 7` to `date - 1` inclusive, for the next occurrence. A day
  created inside its own window prompts at once. On the day itself the prompt is gone and the shared celebration
  shows.
- **The prompt.** `usePrepPrompts()` is computed on the phone from the shared Your Day and my own id; nothing
  about it is written anywhere the partner's phone can read. The idea line is `pick(PREP_IDEAS[kind], seed)`
  with seed `yourDayId + ':' + date`, so it is stable through the week. The card shows the date as a date
  ("Sam's birthday is on Saturday 14 June"), the idea, three chips ("Write a note" to `/hub?q=note`, "Plan
  something" to `/hub?q=date`, "Find a gift" to `/hub?q=gift`), the private note field, and "Got it" (dismiss).
- Dismissal and the note live in one private document per member, day and year (5.1). Dismissing hides the home
  card only; the card stays inside the day's edit screen until the day arrives.
- The honoured partner gets no card, no notice, no feed line and no tag during the window.

### 4.7 Holiday packs

No religious or national holidays exist in the calendar by default. The kit ships the slot only:

```ts
interface PackDef { id: string; title: string; events: { id: string; title: string; icon: IconSpec; tags: string[];
  on(year: number, hemisphere: Hemisphere): { start: DayKey; end: DayKey } }[] }
const PACKS: readonly PackDef[] = [];              // v1: empty
```

Pack events are included in `almanacBetween`, `useAlmanac` and tags only while
`useMutualSwitch('packs.holidays').active` is true and the pack id is in `settings.packs`. With no packs
bundled, the Almanac shows no row about them; the switch itself lives in the Locker.

### 4.8 Events, tags and precedence

Event id grammar: `season.<seasonId>`, `tide.<slug>`, `moon.new`, `moon.full`, `moon.low-low` (alias),
`raft-day`, `yours.<yourDayId>`, `pack.<packId>.<eventId>`.

`AlmanacNow.events` for a day, in this order: `season.<id>`, active tides, the moon tide, `raft-day`, each
`yours.<id>`, pack events.

Tags for a day are the union of:

| Source | Tags | Strength |
|---|---|---|
| Season | the season id (`spring`, `summer`, `autumn`, `winter`) | soft |
| Season moods | spring: `bloom`, `rain`, `new-shoots` · summer: `sun`, `warm-water`, `long-days` · autumn: `harvest`, `wind`, `gold-leaves` · winter: `snow`, `cozy`, `long-nights`, `storm` | soft |
| Day shape | `weekend` on Saturday and Sunday | soft |
| Small tide | `small-tide` plus the tide's tags | strong |
| Moon tide | `new-moon`, `dark-sky`, `low-low` or `full-moon`, `moonlight`, `low-low` | strong |
| Raft Day | `raft-day`, `us`, and `raft-year` on multiples of 12 | strong |
| Your Day | `your-day` plus `anniversary`, `birthday` or `celebration` | strong |
| Pack event | the event's tags | strong |

A tag contributed by both a soft and a strong source (for example `snow` in winter during First Slides) is
strong. `tags` is de-duplicated and sorted alphabetically; `strongTags` is the strong subset.

`headline` precedence when several entries are active: Your Day, Raft Day, pack event, small tide, moon tide.
A season is the headline only on its first day.

### 4.9 `seasonalPick`

`seasonalPick(pool, seed, n, opts)` builds `ctx` from `getAlmanac(opts.day)` (`strong = strongTags`,
`soft = tags - strongTags`) and calls `rankSeasonal`:

1. Classify each item by its `tags` (missing or empty means none): `s` = number of its tags in `strong`, `w` =
   number in `soft`. Group **strong** if `s > 0`, else **soft** if `w > 0`, else **rest**.
2. Order inside each group. With `keepOrder`: pool order. Otherwise: a seeded Fisher-Yates shuffle
   (`rng(seed).fork('strong' | 'soft' | 'rest')` from `@/core/gamekit`), then a stable sort by `s` descending
   (strong group) or `w` descending (soft group).
3. If `n` is undefined or `n >= pool.length`: return `[...strong, ...soft, ...rest]`. Every item is present
   exactly once.
4. Otherwise (a short pick):
   - Take strong items first, up to `n`.
   - `left = n - taken`. `x = left * share`. Soft slots = `min(soft.length, floor(x) + (coin < x - floor(x) ? 1 : 0))`
     where `coin = rng(seed).fork('coin').next()`. Take that many from the front of the soft group.
   - Fill what remains from the untaken soft items and the rest group together: pool order with `keepOrder`,
     else one seeded shuffle (`fork('fill')`) of that combined list.
   - Return in the order strong, soft, fill. Length is `min(n, pool.length)`.

Consequences, each a unit test: the output never contains an item twice and never an item outside the pool;
with `n` omitted nothing is hidden; the same inputs give the same output on both phones; with no matching tags
the result is the plain seeded order (or the untouched pool with `keepOrder`); with `n = 1`, `share = 0.5` and
only soft matches the first item is a match for about half of all seeds; any strong match always comes first.
`share` outside 0..1 is clamped. A negative or zero `n` returns `[]`.

Callers own everything else: filtering out what was already used, choosing a seed that changes as often as
they want variety (include the day for daily picks), and tagging their content from the vocabulary in 6.1.

**Picks both phones must agree on.** Two partners can be on different local days (time zones, the hour before
04:00) and one phone may not have synced a new Your Day yet. For anything shared, one phone picks and stores the
result in a document, or both pass the same explicit `opts.day` taken from shared data and accept a rare
difference until sync. Never let two phones pick with their own default day and assume the same answer.

### 4.10 Path engine: how steps are earned

- A path has exactly 28 steps. `steps(path)` is `min(28, number of step documents in that path's collection)`.
- Step documents have deterministic ids `<dayKey>.<slot>` with slot `s1`, `s2` or `hold`:
  - `s1`: at least one partner stamped that day.
  - `s2`: both partners stamped that day.
  - `hold`: the Paw Hold was completed that day.
  So a day gives at most **3** steps, and the cap needs no counter.
- Step documents are plain `db.set` writes: optimistic, offline-safe, and idempotent because both phones write
  the same id with the same content.
- **Crediting** runs in `AlmanacRuntime` whenever the day records, the path documents, the
  unlock or the local day change, and on reconnect:

```
for each day D in ports.chart(), oldest first, with D >= openDay:
  want = {}
  if stamps(D) >= 1: want += s1
  if stamps(D) == 2: want += s2
  if held(D):        want += hold
  have = slots already recorded for D in ANY path's step collection
  for slot in (want - have), in the order s1, s2, hold:
    target = resolveActive(...)            // 4.11, recomputed after every write
    if target is null: stop                // every path is walked
    db.set('meta-seasons.steps.' + target, D + '.' + slot, { day: D, slot, at: now() })
```

- `stamps(D)` and `held(D)` come from `useDayRecords(addDays(today, -13), today)` of `@/core/days`: each
  `DayRecord` has `stamps: 0 | 1 | 2` and `pawHold: boolean` for every day, past ones included. The adapter maps
  `{ day, stamps, pawHold }` to the port's `{ day, stamps, held }`. (`useTideChart().days` carries neither field.)
- `openDay` is the local day the unlock `meta.season-path` opened (`useUnlock(...).openedAt`). Days before it
  earn nothing; the day it opens counts.
- A day counts for the day label it carries, whenever the phone hears about it. Fourteen days of catch-up
  cover a fortnight offline.
- When a path reaches 28 documents no more are written to it; the next credit goes to the new resolved path, so
  no step is wasted while any path is unfinished.
- Known and accepted: if the two phones credit the same slot within the same second while a path switch is in
  flight, the slot can be recorded on both paths (one extra step). There is no case in which a step is lost.
- Pace check (unit test on the pure crediting function): both partners in with a Paw Hold every day reaches step
  24 on day 8; both in without the hold reaches it on day 12; one partner alone reaches it on day 24.

### 4.11 Active path, defaults and switching

```
resolveActive(explicitId, progress, currentSeason):
  if explicitId and progress[explicitId].steps < 28: return explicitId
  inSeason = unfinished paths of currentSeason, lowest edition first
  if inSeason is not empty: return inSeason[0]
  unfinished = all unfinished paths
  if unfinished is empty: return null
  return the one with the most steps; ties go to the season that comes soonest after currentSeason
         (spring, summer, autumn, winter, wrapping), then lowest edition
```

- When the unlock opens, nothing needs choosing: the current season's path is the default and starts earning at
  once. The path screen says "The Raft is on the {Frostglass} path."
- `switchTo(pathId)` merges `{ activePathId, pickedBy, pickedAt }` into the state document (plain write, last
  write wins, works offline). It rejects a finished path and an unknown id. Either partner can switch at any
  time, any number of times. Steps already earned stay on the path that earned them.
- After a switch the acting phone shows a toast with "Undo" for six seconds (it switches back). The other phone,
  if open, shows "Now walking: {Greenwater} Path" when a state change by the partner arrives with `pickedAt`
  less than ten seconds old. No notice, no feed line.
- A season change never switches the path. The new season's path is offered by the calm card in A2.
- When the explicit path is finished, `explicit` becomes false and the default rule takes over at once.
  `useSeasonPath().active` is always the resolved path. A finished path with gifts still wrapped shows its gift
  count on its shelf card, and A2 shows one strip: "{Frostglass} is walked. 2 gifts are still wrapped there."
  with a link to A3. While `allWalked` is true, `active` is the path that reached 28 last (latest step document)
  and no steps are earned.
- One path is active at a time. Unfinished and finished paths stay on the shelf for good and can be viewed,
  resumed and claimed from at any time.

### 4.12 Claims

- Step *n* of a path is **claimable** when `n <= steps(path)` and no claim document `path.<pathId>.<n>` exists.
  This holds for shelved paths too.
- `claim(n, pathId)`:
  1. If `!open`: `{ ok: false, reason: 'locked' }`. If `n > steps`: `'not-reached'`.
  2. `db.set('meta-seasons.claims', 'path.' + pathId + '.' + n, { kind: 'path', pathId, n, key?, itemRef?,
     by: me, at: now(), settled: false }, { ifRev: 0 })`. This is the compare-and-set: it succeeds for exactly one phone.
  3. `OfflineError`: `{ ok: false, reason: 'offline' }`.
  4. `ConflictError`: the partner created it first. Return `{ ok: true, by: 'partner' }`. Do not grant.
  5. Success: **settle** (below), then return `{ ok: true, by: 'me' }`.
- **Settle** a claim: if it has a `key`, call `rewards.grant({ key, moduleId: 'meta-seasons', sourceId: claimId })`
  **once**, with no `memberId`. `milestone.both.shells-N` is an `each` key: that one grant pays one share for every
  member aboard into the shared wallet. Never call it once per member. An item needs no grant: the claim document
  is the record that the Raft owns it (3.7). When the receipt is not `pending` (or there is no key), merge
  `{ settled: true }`. Grants are idempotent by key, scope and `sourceId`, so settling twice pays once.
- **Repair.** `AlmanacRuntime` settles any claim that is unsettled and either was made by me, or is more than 60
  seconds old. This covers a phone that closed between the claim and the grants.
- `claimAll` claims ascending, one at a time, stopping at the first `offline`.
- Claims never expire and are never undone.

### 4.13 Small-tide gifts and the catalog window

- **Washing up.** While a tide is active on my local day D and `stamps(D) >= 1`, the runtime merges
  `meta-seasons.washed/<tideId>.<year>` with `{ tideId, year, day: D }` (plain write, idempotent). `year` is the
  calendar year of the window's Saturday.
- **Claimable gifts**, derived:
  - First time: any washed marker for the tide exists and claim `tide.<tideId>` does not. Opening it creates
    that claim with compare-and-set, exactly as in 4.12, with the tide's `itemRef` and the marker's year.
  - A later year: claim `tide.<tideId>` exists with an earlier year, a marker exists for a later year, and claim
    `tide.<tideId>.<year>` does not. Opening pays `milestone.both.shells-30` (30 Shells for each of you) with the
    line "The tide brought shells this year."
- Gifts are opened from the tide's entry sheet (A6), the Today card chip, or the home card ribbon.
- **Catalog window.** `catalogStatus(itemRef, day)` for a tide item is `'catalog'` once `day >= end + 30` where
  `end` is the last day of the first window of that tide that ended on or after `raftCreatedDay`; before that it
  is `'gift-only'`. It never returns to `'gift-only'`. The goods kit sells `'catalog'` items for 60 Shells and
  hides `'gift-only'` ones from the shop (11.5). Path items always answer `'gift-only'`; anything else
  `'not-almanac'`.

### 4.14 The runtime and the store

`AlmanacRuntime` is mounted once, renders nothing, and owns every write that is not a direct user action. On
mount, on local-day change, on reconnect and when its inputs change it runs, in order:

1. **Settings.** Merge my hemisphere guess if missing. If a partner exists and `pairedDay` is missing, write it
   with `{ ifRev }` of the current document (retry once on conflict; offline: try again later).
2. **Store.** Keep the module store (`settings`, `yourDays`, `raftCreatedDay`, pack switch) in step with the
   documents through `db.subscribe`, so `getAlmanac`, `isActive` and `seasonalPick` work outside React.
3. **Steps** (4.10), only when the unlock is open.
4. **Washed-up markers** (4.13).
5. **Claim repair** (4.12), and the finished-path keepsake: when a path reaches 28 steps,
   `saveCard({ kind: 'season-path', id: pathId, ... })` through the optional port (11.2). It is keyed by the path,
   so both phones may ask and one card exists.
6. **Raft Day Pearls** (4.5) for every Raft Day whose two answers are revealed and whose grant has not been
   seen.
7. **Once-only moments** (7.2, 7.3). Each has a deterministic mark id; the runtime checks the mark in the local
   cache, writes it with a plain `set`, then sends. Notices also carry the mark as `tag` and feed posts as
   `dedupeKey`, so a race between the two phones still produces one item.

All steps are safe to run twice and on both phones at once. A failure in one step is caught, logged once and
does not stop the others.

### 4.15 Unlocks, solo float and edge cases

- Only the season paths wait for an unlock (`meta.season-path`, Bond 9 or day 18, whichever comes first). The
  calendar, tags, small tides and their gifts, Raft Day and Your Days work from the first day.
- Solo float: no `pairedDay`, so no Raft Day; everything else works for one.
- A member who joins later (second phone, recovery) gets everything from the documents; nothing is stored only
  on a device except the store cache.
- Changing the device time zone moves that member's local day; the Almanac follows `@/core/days` and does not
  store days of its own except as labels.
- A Raft Day and a Your Day on the same date both count. The headline is the Your Day; both chips show.
- If `PATHS` gains paths in a later version, old progress is untouched; unknown path ids in the state document
  are ignored (the default rule applies).
- Removing a Your Day deletes its document; private prep documents for it are simply never read again.

---

## 5. Data model

### 5.1 Collections

All collections are namespaced `meta-seasons.*`. Only this kit writes them. `meta-seasons.claims` is a declared
shared read contract for the pet domain through `useEarnedItems()`.

```ts
// meta-seasons.settings / 'raft'                       shared, merge writes
interface SettingsDoc {
  hemisphere?: Hemisphere; names?: SeasonNames;
  confirmedAt?: number; confirmedBy?: MemberId;
  guess?: Record<MemberId, Hemisphere>;                 // each phone merges only its own key
  pairedDay?: DayKey;                                   // written once (compare-and-set on the doc revision)
  packs?: string[];                                     // enabled holiday pack ids; v1: always absent
}

// meta-seasons.state / 'raft'                          shared, merge writes
interface PathStateDoc { activePathId?: string | null; pickedBy?: MemberId; pickedAt?: number }

// meta-seasons.steps.<pathId> / '<dayKey>.<slot>'      shared, plain set, never updated or deleted
interface StepDoc { day: DayKey; slot: 's1' | 's2' | 'hold'; at: number }

// meta-seasons.claims / 'path.<pathId>.<n>' | 'tide.<tideId>' | 'tide.<tideId>.<year>'
//                                                      shared; CREATED WITH COMPARE-AND-SET ({ ifRev: 0 })
interface ClaimDoc {
  kind: 'path' | 'tide' | 'tide-return';
  pathId?: string; n?: number; tideId?: string; year?: number;
  key?: RewardKey;                                      // the economy key to settle with; absent for item-only claims
  itemRef?: string;                                     // present when the reward is an item
  by: MemberId; at: number;
  settled: boolean;                                     // merged to true after the grants were requested
}

// meta-seasons.washed / '<tideId>.<year>'              shared, merge, idempotent
interface WashedDoc { tideId: string; year: number; day: DayKey }

// meta-seasons.yourdays / newId()                      shared, set on create, merge on edit, delete on remove
type YourDayDoc = Omit<YourDay, 'id'>;

// meta-seasons.raftday / '<n>.<memberId>'              SEALED with seal key 'rd-<n>'
interface RaftDayAnswerDoc { n: number; text: string; at: number }

// meta-seasons.marks / '<markId>'                      shared, plain set; once-only bookkeeping
interface MarkDoc { at: number; by: MemberId }
// markIds: 'season.<seasonKey>', 'tide.<tideId>.<year>', 'raftday.<n>', 'yours.<id>.<year>',
//          'path.gift.<pathId>.<n>', 'path.headline.<pathId>', 'path.finished.<pathId>', 'raftday.revealed.<n>'

// meta-seasons.prep / '<memberId>.<yourDayId>.<year>'  PRIVATE to its author
interface PrepDoc { note?: string; dismissed?: boolean; at: number }

// meta-seasons.mine / '<memberId>'                     PRIVATE to its author
interface MineDoc { claimsSeenAt?: number; showMoon?: boolean; seasonSheetSeen?: boolean }
```

### 5.2 Which writes are which

| Write | Kind | Works offline |
|---|---|---|
| Step documents, washed markers, marks | plain set or merge with deterministic ids | yes |
| Settings (hemisphere, names, guess), active path | merge, last write wins | yes |
| `pairedDay` | compare-and-set on the settings document | no (retried) |
| Claims (path steps, tide gifts) | compare-and-set create (`ifRev: 0`) | no ("needs a connection") |
| Your Days | set, merge, delete | yes |
| Raft Day answers | sealed set (revealed by the server when both exist) | yes; reveal on sync |
| Prep notes, seen marker, moon toggle | private documents | yes |

There is **no realtime channel traffic** and no presence use in this kit. Live updates come from synced
documents (under a second while both are online).

### 5.3 Sizes

Step documents: 28 per path, so 112 in total for the four launch paths, ever. Claims: at most 112 for paths
plus one per tide per year. Per year: 8 washed markers, about 40 marks, 12 Raft Days with two answers each. Up
to 6 Your Days. The kit loads
`settings`, `state`, `claims`, `washed`, `yourdays`, `marks`, `mine` and the step collections of all defined
paths at start (a few hundred tiny documents after years of use); `raftday` and `prep` load on first use.

### 5.4 Derived, never stored

Season, season key, tides, moon, tags, the headline entry, the Raft Day number and question, path steps and
states, claimable steps, the resolved active path, preparation prompts, catalog status.

---

## 6. Content needed

All text is freshly written. Tone: a field notebook kept by someone fond of the sea. Short, concrete, sensory,
lightly funny, never urgent. No holiday references, no alcohol, no assumptions about home, money, family or
ability. All of it passes `lintCopy`.

### 6.1 Tag vocabulary (`ALMANAC_TAGS`, 44 tags)

| Group | Tags |
|---|---|
| Seasons | `spring`, `summer`, `autumn`, `winter` |
| Season moods | `bloom`, `rain`, `new-shoots`, `sun`, `warm-water`, `long-days`, `harvest`, `wind`, `gold-leaves`, `snow`, `cozy`, `long-nights`, `storm` |
| Day shape | `weekend` |
| Small tides | `small-tide`, `slides`, `petals`, `low-tide`, `beach-treasure`, `tide-pool`, `stars`, `night-sky`, `night-water`, `glow`, `lanterns` |
| Moon | `new-moon`, `full-moon`, `dark-sky`, `moonlight`, `low-low` |
| Raft | `raft-day`, `raft-year`, `us` |
| Your Days | `your-day`, `anniversary`, `birthday`, `celebration` |
| Reserved for later | `apart`, `reunion`, `pack` |

Guidance for other domains (goes in the kit README): tag an item with one to three tags; prefer a mood tag
(`cozy`, `rain`) over a season when the content is about a feeling; tag with a season only when the content
would feel wrong in the opposite one; use event tags (`lanterns`, `low-low`, `raft-day`) for content written for
that moment. Untagged content is always fine.

### 6.2 Small tides (8)

Per tide: id, title, theme sentence, rule, tags, gift item (name, blurb, icon, `itemRef`), three "line of the
day" sentences (one per day of the window), and one feed line. The eight tides are fixed in 4.3. Gift examples:

| `itemRef` | Name | Blurb |
|---|---|---|
| `tide.first-slides.ramp` | Snow-Slide Ramp | Packed smooth by two bellies. Fast on the way down, slow on the way back up. |
| `tide.petal-drift.bowl` | Petal Bowl | A shallow bowl that always seems to have a few petals turning in it. |
| `tide.treasure-tide.tray` | Tide-Pool Tray | Somewhere to keep the good pebbles. They are all the good pebbles. |
| `tide.falling-stars.net` | Wishing Net | For catching wishes. Results so far: mostly moths. |
| `tide.glimmer-nights.jar` | Glimmer Jar | Give it a shake and the water sparks blue for a breath or two. |
| `tide.golden-kelp.garland` | Gold-Leaf Garland | Kelp fronds dried to the colour of late sun. |
| `tide.storm-watch.chime` | Driftwood Wind Chime | Clonks politely in a breeze. Has opinions in a gale. |
| `tide.lantern-nights.lantern` | Kelp-Paper Lantern | Glows the green-gold of shallow water at noon. |

Line examples: "Fresh snow on the bank. Somebody has already been down it twice." · "Every paddle stroke leaves
a trail of sparks tonight." · "The tide has gone out further than it has all year. Wellies advised."

### 6.3 Launch paths (4 paths, 28 steps each)

Every path uses the same reward template, built from economy's denomination keys (its 4.4), so no new config rows
are needed:

| Steps | Reward | Key |
|---|---|---|
| 1, 2, 3, 5, 6, 8 | 10 Shells each | `milestone.both.shells-10` |
| 10, 11, 12, 13, 15, 16, 18 | 20 Shells each | `milestone.both.shells-20` |
| 20, 22, 23, 25, 26 | 50 Shells each | `milestone.both.shells-50` |
| 7, 17 | 1 Pearl | `milestone.purse.pearls-1` |
| 21, 27 | 2 Pearls | `milestone.purse.pearls-2` |
| 4, 9, 14, 19 | an item | none |
| 24 | the headline item | none |
| 28 | a keepsake item and 3 Pearls | `milestone.purse.pearls-3` |

Totals per path: 450 Shells for each of you (900 into the shared wallet), 9 Pearls for the Raft, 6 items. Per item step the builder writes a
name, a one-line blurb and an emoji icon. Item kinds by step: 4 small decor, 9 a matching pair of wearables (one
for each otter), 14 decor, 19 decor, 24 a large animated Cove piece, 28 a keepsake.

| Path (id) | Season | Step 4 | Step 9 (pair) | Step 14 | Step 19 | Step 24 headline | Step 28 keepsake |
|---|---|---|---|---|---|---|---|
| Greenwater Path (`greenwater`) | spring | Seedling Pot | Puddle Boots | Rain-Bell Chime | Nest-Basket Shelf | Blossom Arbour | Pressed First Petal |
| Sunwake Path (`sunwake`) | summer | Striped Float Ring | Sun Visors | Driftwood Deck Chair | Shell Wind-Spinner | Hammock for Two | Jar of Warm Sand |
| Emberleaf Path (`emberleaf`) | autumn | Kelp-Leaf Wreath | Knitted Scarves | Toadstool Stool | Amber Window Lamp | Storm-Glass Stove | Gold Leaf in Wax |
| Frostglass Path (`frostglass`) | winter | Frost Fern Pane | Bobble Hats | Little Snow Otter | Icicle String Lights | Aurora Skylight | Ice-Clear Pebble |

`itemRef` format: `season.<pathId>.<slug>`, for example `season.frostglass.aurora-skylight`.

Blurb examples (the builder writes all 24 items plus 4 path blurbs and 4 finish lines):

- Path blurb, Frostglass: "A slow walk through the cold months, from the first frost on the window to a sky full
  of slow green light."
- Aurora Skylight: "A window in the roof for lying under. On clear nights the sky does its slow ribbon trick."
- Hammock for Two: "Strung between two posts over the shallows. Sways whether or not anyone is in it."
- Bobble Hats: "One each. The bobbles are, by long tradition, slightly too big."
- Rain-Bell Chime: "Only rings when it rains, which makes rain rather more welcome."
- Storm-Glass Stove: "A driftwood-fed stove with a round glass door. The glow keeps time with the wind."
- Finish line, Greenwater: "Walked, start to finish. The first green of the year is yours to keep."

### 6.4 Raft Day questions (24 monthly + 4 yearly)

Structure: `{ id: 'rd-01'..'rd-24', text }` and `{ id: 'ry-1'..'ry-4', text }`. Each is about the month (or
year) just gone, answerable in a sentence, kind to answer honestly, and safe for a hard month (no question
presumes the month was good). Examples:

1. "Which day this month felt most like us?"
2. "What is one small thing from this month you would like us to keep?"
3. "What made you laugh hardest this month?"
4. "What did I do this month that you noticed and never mentioned?"
5. "If this month were a snack, which snack, and why?"
6. "Which moment from this month would you put in a bottle?"
7. "What was heavier than it looked this month, and what helped?"
8. "What would you like a little more of next month: quiet, silly, or new?"
9. Yearly: "What surprised you most about our year on the Raft?"
10. Yearly: "What do we do now, without thinking, that we did not do a year ago?"

### 6.5 Lines of the day (36)

`{ when: SeasonId | 'moon.new' | 'moon.full', text }`: six per season, six per moon phase. The Today card shows
the active tide's line if any, else the moon line on a moon tide, else a season line, chosen with
`pick(lines, day)`. Examples:

- winter: "Frost on the kelp this morning. Both otters voted for blankets."
- spring: "Something green is poking up by the dock. Nobody planted it."
- summer: "The water is warm enough to float in until the stars come out."
- autumn: "The wind is practising for later. A good day for something warm in a mug."
- new moon: "Dark water tonight. The stars get the whole sky to themselves."
- full moon: "The moon has laid a path across the water, roughly Raft-wide."

### 6.6 Preparation ideas (30)

`PREP_IDEAS: Record<'anniversary' | 'birthday' | 'custom', string[]>`, ten each. Small, free or nearly free,
doable in a week, never prescriptive about money, food, drink or mobility. Examples:

- "A note tucked somewhere they will find it at breakfast."
- "One photo from this year, sent with a line about why that one."
- "An hour planned around something only they like."
- "Five songs that sound like this year, in an order that makes sense to you."
- "Ask someone who loves them for one kind sentence to pass on."
- "Go back to a place from early on, even if only on a map."
- "Their favourite thing to eat, with no occasion announced."
- "Something small from the Shell shop, wrapped."

### 6.7 Season turn lines (8) and notice titles

Two lines per season for the first day of a season, name-aware through `seasonLabel`: "First frost reached the
Cove." · "{Winter} has arrived, quietly, overnight." · "The first warm morning. {Spring} is here."

### 6.8 Strings

All user-facing strings live in `strings.ts` as a flat record and run through the shared `copy.lint.test.ts`.
Notice titles are linted with `{ nudge: true }`. No string contains a countdown, a number of days remaining, or
a partner's name next to something not done.

### 6.9 Names introduced here

Dark-Water Nights, Bright-Water Nights (moon tides); the eight small-tide titles; Greenwater, Sunwake, Emberleaf
and Frostglass Paths; "washed up" (a tide gift that is ready); "walked" (a finished path); the Cove season names
Welling, Longlight, Gathering, Stormlight (shared with the pet domain's in-world calendar, 11.5).

---

## 7. Rewards, notifications, activity-feed moments, stats

### 7.1 Rewards

The kit requests keys only (overview D9), and only keys that `meta-economy` already has in `config.ONE_OFFS`. An
unknown `milestone.*` key throws in development and pays nothing in production, so never invent one. All are
one-off, uncapped, outside the daily ceilings and idempotent by (scope, key, `sourceId`) with no day in the id:

| Moment | Key | Paid | `sourceId` |
|---|---|---|---|
| Shell step | `milestone.both.shells-10`, `-20`, `-50` | that many Shells per member aboard, into the shared wallet | `path.<pathId>.<n>` |
| Pearl step, and step 28 | `milestone.purse.pearls-1`, `-2`, `-3` | Pearls for the Raft | same |
| Item step (4, 9, 14, 19, 24) | none | the item (the claim document) | |
| First small-tide gift | none | the item (the claim document) | |
| Small-tide gift in a later year | `milestone.both.shells-30` | 30 Shells per member aboard | `tide.<tideId>.<year>` |
| Raft Day answers revealed | `milestone.raft-day` | 3 Pearls | `'YYYY-MM'` of the Raft Day's date |

None of these carries Bond XP. The days that earn the steps already do.

A unit test compares `rewards.preview(step.key)` with the amounts declared on each `PathStep` and fails on any
mismatch. Faucet and sink balance: a full path adds 450 Shells for each partner and 9 Pearls over three weeks or more
of together days, under 10 percent of ordinary income; the tide catalog (8 items at 60 Shells) and the Cove
places these items occupy are the matching sinks.

No reward is paid for opening the Almanac, for Your Days, for moon tides, or for preparing.

### 7.2 Notifications

All through `@/core/notify`. There is no notice that says a partner has not done something.

| Class | Kind | When | To | Title | Notes |
|---|---|---|---|---|---|
| app | `season.beat` | first local day of a season | both | "{Winter} reached the Cove" | tag `season.<seasonKey>`; link `/almanac` |
| app | `tide.open` | first day of a small tide | both | "Glimmer Nights are here this weekend" | tag `tide.<id>.<year>`; link `/almanac` |
| app | `tide.washed` | a tide gift washed up | both | "Something washed up with the tide" | tag as above; link to the entry sheet |
| app | `raftday.today` | Raft Day | both | "It's Raft Day: month 7" | tag `raftday.<n>`; link `/almanac/raft-days/<n>` |
| app | `yours.today` | a Your Day | both | "Today is {label}" | tag `yours.<id>.<year>`; link `/almanac/days/<id>` |
| app | `path.gift` | an item step (4, 9, 14, 19, 24, 28) was reached | both | "A gift is waiting on the {Frostglass} path" | tag `path.<pathId>`; resolved when opened |
| turn | `raftday.answer` | I sealed my answer and theirs is not in | partner | "{me} left a Raft Day answer for you" | actionable; tag `raftday.<n>`; resolved when they answer |
| turn | `raftday.reveal` | both answers are in | the partner who answered first | "Your Raft Day answers are ready to read" | tag `raftday.<n>` (collapses the item above) |

Class `app` items ride the daily bottle and follow the member's notification prefs. Shell and Pearl steps send
no notice. Preparation prompts send no notice to anyone. While either partner is ashore, a class `app` notice of a kind
`hold` answers for (`season.beat`) is dropped for both, not queued; its feed moment is still posted.

### 7.3 Feed moments

All through `@/core/feed`, `actors: 'raft'`, one sentence, past tense, `dedupeKey` = the mark id.

| Kind | Line | Weight |
|---|---|---|
| `season.turn` | "{Winter} arrived at the Cove." | 1 |
| `tide.gift` | "A Glimmer Jar washed up during Glimmer Nights." | 2 |
| `path.headline` | "We reached the Aurora Skylight on the Frostglass Path." | 3 |
| `path.finished` | "We walked the whole Frostglass Path." | 3 |
| `raftday.done` | "We marked Raft Day, month 7." | 2 |
| `yours.today` | "It was {label}." (read on other days too, so never "today") | 2 |

Ordinary steps, switches, Your Day edits and moon tides post nothing.

### 7.4 Stats

Through `bumpStat` of `@/core/keepsakes` (the optional `bump` port), all Raft-scoped, all only ever going up:
`meta-seasons.steps`, `meta-seasons.gifts`, `meta-seasons.paths-walked`, `meta-seasons.tides-caught`,
`meta-seasons.raft-days`. Each is bumped only by the phone that wins the write behind it (the step document that
did not exist in its cache, the claim it created, the mark it wrote), so a rare double count of one is possible for
steps and harmless. No per-partner split is stored or shown. Keystones on these counters come later (11.4).

---

## 8. Juice and delight

- **Trail.** The path winds like a shoreline; reached nodes fill with the path's colour in a soft wave when new
  steps arrive (staggered 80 ms). Unopened gifts wobble every few seconds. The two otters (via `OtterAvatar`)
  stand side by side on the latest reached node, always together, whoever earned the step.
- **Opening a gift.** Squash, pop, a short `sfx.play('pop')` then `'coin'` or `'pearl'`, `haptics.light()`.
  Items rise onto a card with a slow turn.
- **Headline (step 24).** The screen dims to the path's palette, the item assembles from pieces, `celebrate('stars')`,
  `sfx.play('levelup')`, `haptics.success()`, both otters cheer. One ceremony per path, replayable from the node.
- **Finishing a path.** The trail draws itself once more from step 1 to 28 as a single line, then settles into a
  small emblem that stays on the shelf card.
- **Season turn.** On the first open of a new season the `SeasonBadge` flips like a page and the Today card
  shows the turn line. Once, no modal.
- **Small tides.** The Today card gains a themed header strip drawn in SVG: drifting petals, blue sparks that
  follow a finger for Glimmer Nights, slow lanterns, a few shooting stars. Strips are under 30 elements each.
- **Moon.** `MoonGlyph` is the real phase from `moonAge`. On Bright-Water Nights the home badge has a faint
  halo; on Dark-Water Nights a few extra stars.
- **Raft Day.** Sealing an answer folds the text into a small bottle. The reveal uncorks both at once and plays
  `celebrate('pearls')` with `sfx.play('pearl')`.
- **Your Days.** `DayGarland` sways gently and carries the first letter of the label on its middle flag. On the
  day it appears on the home card and the Today card for both partners.
- **Otter cameos.** In the locked preview an otter peers down the misted trail. In the empty Your Days state an
  otter holds one end of a garland with nobody on the other end yet.
- Everything goes through `@/core/fx`, so sound, haptics and reduced motion prefs are honoured.

---

## 9. Accessibility and settings

Accessibility:

- The trail is an ordered list for assistive tech: each node is a `<button>` labelled "Step 14 of 28, Little
  Snow Otter, reached, not opened". The otters' position is announced as "The Raft is on step 11".
- State is never colour alone: ahead is an outline, reached is filled with a dot, unopened is a gift shape,
  opened shows the reward icon and a tick.
- Reduced motion: no wobble, no wave, no drifting strips; ceremonies become a fade and a still card.
- Every date is written out in words ("Saturday 14 June"); no countdowns, no relative timers, no clocks.
- Text scales to 200 percent: month rows wrap, the trail switches to a single straight column above 150 percent.
- Touch targets are at least 44 px; trail nodes are 48 px with 56 px for step 24.
- `MoonGlyph`, `DayGarland` and tide strips have text alternatives ("Full moon", "Birthday garland") and are
  decorative-hidden where a label already says it.
- The Raft Day text area and Your Days form work with the on-screen keyboard (`useKeyboardInset`), with visible
  focus and real labels.
- Both themes: all art uses semantic tokens; each path has a token pair (`cove`, `together`, `accent`, `primary`
  families) rather than raw colours.

Settings (section "The Almanac", order 70, registered through `almanacSlots.settingsSection`; rows also link
from the Locker's Raft page to `/almanac/days`):

| Setting | Scope | Default | Notes |
|---|---|---|---|
| Our seasons: North / South | Raft | device guess | changes take effect at once for both |
| Season names: Nature / Cove | Raft | Nature | Cove = Welling, Longlight, Gathering, Stormlight |
| Show moon tides | member (private) | on | hides moon chips and lines on my phone; tags stay active for features |
| Your Days | Raft | none | link to the editor |

Notices from the Almanac follow the member's class `app` preference and digest time in `meta-notify`; there is
no separate Almanac notification switch.

---

## 10. Acceptance checklist

1. `seasonOn` returns the right season for every month in both hemispheres, including 1 December (north winter,
   south summer) and the last day of February in a leap year; `seasonKeyOn('2027-01-14', 'north')` is
   `winter-2026`.
2. `tideWindow` matches all sixteen reference rows for 2027 and the three 2026 rows in 4.3.
3. `moonTideOn` is `'full'` on 2026-12-23, 24 and 25, `null` on 2026-12-26, `'new'` on 2027-01-06 to 01-08, and
   no day in 2027 belongs to two moon tides; `moonAt(REF_NEW_MS).age` is 0.
4. Raft Day dates clamp correctly: paired 2026-01-31 gives 2026-02-28, 2026-03-31, 2026-04-30; a Your Day on
   29 February is observed on 28 February 2027 and on 29 February 2028.
5. `useAlmanac().tags` contains exactly the tags in 4.8 for a winter Saturday inside First Slides on a full
   moon, with `snow` strong, and `headline` follows the stated precedence.
6. `seasonalPick` with `n` omitted returns a permutation of the pool; with the same seed it returns the same
   order on both phones; a strong match is always first; with only soft matches and `n = 1` roughly half of
   1,000 seeds pick a match.
7. Crediting gives at most 3 steps for one day however many times it runs and on however many phones; a solo
   partner gets exactly 1; running it again after a reload adds nothing.
8. The pace test passes: step 24 on together-day 8 with Paw Holds, day 12 without, day 24 solo.
9. Steps earned offline appear on the other phone after reconnect and are not doubled.
10. Switching paths moves only future steps; steps earned earlier the same day stay where they were; switching
    back and forth never credits a slot twice from one phone; a finished path cannot be selected.
11. When the active path reaches 28, the next step goes to the path chosen by `resolveActive`, and when all four
    are walked no more step documents are written.
12. A claim made on both phones at once pays once: one claim document exists, the shared wallet went up by
    exactly twice the step's per-person amount, and the second phone shows "{name} opened this one a moment ago."
13. Offline, a reached gift cannot be opened and shows "This one needs a connection."; after reconnect it opens.
14. Killing the app between the claim write and the grants still results in the reward being paid on the next
    launch of either phone, once.
15. A tide gift washes up only after a day stamp inside the window, stays claimable months later, and its item
    reports `'catalog'` from the thirtieth day after the window and never reverts.
16. Your Days: a seventh cannot be added from one phone; edits appear live on the other phone; the preparation
    card appears from seven days before until the day before, only on the preparing phone, and its note is not
    readable from the partner's session.
17. Hemisphere: the sheet appears once per Raft, closes on the second phone when the first confirms, and
    switching North to South flips the season, the tide dates and the tags on both phones without changing
    path progress.
18. No screen, notice or feed line shows a countdown, a per-partner split of steps, or a partner's name beside
    something not done; `lintCopy` passes on every string.
19. Before the unlock opens, `/almanac/paths` shows the dated locked state and no steps are recorded; the year
    view, tides, Raft Day and Your Days are fully usable.
20. **Two-phone scenario** (`e2e.play.mjs`, using the dev handle in 11.2 to set the day, stamp days and open the
    unlock). Day is set to 2027-01-04 (north winter) on both phones.
    1. A and B open `/almanac`. A confirms "Winter". B's sheet does not appear and B's badge reads Winter.
    2. Both open Season paths: "step 0 of 28" on the Frostglass Path.
    3. A's day is stamped: both phones show step 1 and one filled pip. B's day is stamped and the Paw Hold
       completes: both show step 3 and three filled pips. Running the stamps again changes nothing.
    4. The day moves to 2027-01-05 and both are stamped with a hold: both show step 6 with six wrapped nodes.
    5. A taps "Open all (6)". Within a second B's nodes 1 to 6 show as opened, the shared wallet has risen by
       exactly 100 on both phones (steps 1, 2, 3, 5 and 6 at 10 for each of you), and B sees the strip "{A} opened 6 gifts". The Frost
       Fern Pane (step 4) is in `useEarnedItems()` on both phones.
    6. B switches to the Greenwater Path. A sees "Now walking: Greenwater Path". The day moves to 2027-01-06
       and A is stamped: Greenwater shows step 1 on both phones, Frostglass still shows 6.
    7. A adds "Our anniversary" on 13 January. Both phones list it as "Wednesday 13 January". Each phone shows
       its own `PrepCard`; A types a plan note; nothing of it is visible on B.
    8. With the pairing day set to 2026-12-06, both open `/almanac/raft-days/1`. A seals an answer: B sees the
       sealed envelope. B answers: both phones show both answers, and the Pearl purse has risen by exactly 3.
    9. The day moves to 2027-01-08 (First Slides) and A is stamped: both phones show "Washed up: open it" on
       the tide's sheet; B opens it and A sees the Snow-Slide Ramp as in the Cove.

---

## 11. Build notes

### 11.1 Size and files

Size L, about 2,700 lines including content and tests.

| File | Contents | Lines |
|---|---|---|
| `index.ts` | public exports only | 60 |
| `types.ts` | all exported types | 150 |
| `calendar/seasons.ts` | `seasonOn`, `seasonKeyOn`, `seasonLabel`, `guessHemisphere` | 110 |
| `calendar/tides.ts` | tide definitions, `tideWindow`, nth-Saturday maths | 120 |
| `calendar/moon.ts` | `moonAt`, `moonTideOn`, `moonPeaksBetween` | 80 |
| `calendar/raftday.ts` | `raftDayDate`, `raftDayNumberOn`, month clamp, question pick | 80 |
| `calendar/yourdays.ts` | `yourDayOn`, `nextOccurrence`, validation, prep window | 110 |
| `calendar/compose.ts` | `computeAlmanac(day, inputs)`, `entriesBetween`, tags, precedence | 200 |
| `pick.ts` | `rankSeasonal`, `seasonalPick`, tag vocabulary | 120 |
| `paths/engine.ts` | `wantSlots`, `creditPlan`, `resolveActive`, `progressOf`, `claimableOf` (all pure) | 220 |
| `paths/claims.ts` | claim, settle, repair, tide gifts, `catalogStatus` | 180 |
| `store.ts` | module store, document subscriptions, `getAlmanac`, `isActive` | 140 |
| `ports.ts` | `AlmanacPorts` and the default wiring to `@/core/*` | 90 |
| `hooks.ts` | `useAlmanac`, `useAlmanacYear`, `useSeasonPath`, `useYourDays`, `usePrepPrompts`, `useRaftDay(s)`, `useEarnedItems` | 260 |
| `Runtime.tsx` | `AlmanacRuntime` (4.14) | 150 |
| `screens/*.tsx` | A1 to A7, P1, P2 | 520 |
| `components/*.tsx` | `PathTrail`, `SeasonBadge`, `MoonGlyph`, `DayGarland`, `PrepCard`, `TodayRibbon`, `SeasonPathCard`, tide strips | 380 |
| `content/*.ts` | paths, tides, questions, lines, prep ideas | 330 |
| `strings.ts`, `slots.tsx` | strings; `almanacSlots` | 120 |
| `shell.ts`, `blocks/{HomeBlock,SettingsBlock,RecapSource}.tsx`, `dev/demo.html` | shell extension (3.8), demo page | 120 |
| `*.test.ts`, `e2e.play.mjs`, `README.md` | tests and docs | 500 |

### 11.2 Ports

Every outside call goes through one object so the kit can be built before its neighbours and tested with fakes:

```ts
interface AlmanacPorts {
  now(): number; localDay(memberId?: MemberId, atMs?: number): DayKey;
  chart(): { day: DayKey; stamps: 0 | 1 | 2; held: boolean }[];     // adapter over useDayRecords (4.10)
  unlock(): { open: boolean; openedAt?: number; rule: { level: number; day: number } };
  grant(req: { key: RewardKey; sourceId: string; memberId?: MemberId }): Promise<unknown>;
  preview(key: RewardKey): { shells: number; pearls: number; bondXp: number };
  notify?(n: NoticeInput): Promise<unknown>;
  hold?(kind: string): boolean;                                     // shouldHoldAppNotice of @/core/days
  resolve?(tag: string): Promise<void>;
  post?(p: FeedPost): Promise<void>; bump?(stat: string, by?: number): void;
  holidaysActive?(): boolean;
  saveCard?(c: { kind: 'season-path'; id: string; title: string; line: string; data: Record<string, unknown> }): Promise<unknown>;
  // wiring.ts turns it into a full KeepsakeCard (day, lines, art, moduleId, by: 'raft', link) for @/core/keepsakes
}
export function setAlmanacPorts(p: Partial<AlmanacPorts>): void;    // tests and the e2e dev build only
```

Dev handle for `e2e.play.mjs`, present only when `import.meta.env.DEV` is true and never in a production
bundle: `window.__almanacDev = { setDay(day: DayKey), stamp(who: 'me' | 'both', hold?: boolean), openPaths(),
setPairedDay(day: DayKey) }`. It swaps the `localDay`, `chart` and `unlock` ports for in-memory ones on that
page and writes `pairedDay` directly. Each phone in the scenario sets the same values.

If a `@/core/*` facade named in the overview is not in the tree yet, `ports.ts` maps to what PLATFORM.md section
11 provides (`rewards.grant({ feature, reason, shells?, pearls?, key, uncapped: true })`, with the per-person
Shells doubled for a paired Raft, `notify.partner`, `activity.post`, `day.today()`,
`useMutualOptIn`) and the README records which mapping is in use. Optional ports that are missing are skipped.

### 11.3 Pure logic that needs unit tests

`seasonOn`, `seasonKeyOn`, `guessHemisphere` (a dozen zones) · nth-Saturday and `tideWindow` (both hemispheres,
two years, a month whose first day is a Saturday, a window whose Friday falls in the previous month) · `moonAt`,
`moonTideOn`, `moonPeaksBetween` (reference values, no overlaps over ten years, 24 or 25 peaks in any year) ·
`raftDayDate`, `raftDayNumberOn` (clamps, leap years, 100 months) · `yourDayOn`, `nextOccurrence`, prep window
(29 February, year boundary, created inside the window) · `computeAlmanac` (tags, strong set, precedence,
de-duplication) · `rankSeasonal` (every consequence in 4.9) · `wantSlots`, `creditPlan` (caps, idempotence,
catch-up, `openDay`, overflow at 28) · `resolveActive` (explicit, default, ties, all walked) · `claimableOf`,
tide gift derivation, `catalogStatus` · path content shape (28 steps, one headline at 24, template keys, unique
`itemRef`s, previews match) · `isAlmanacTag` over all bundled content · `lintCopy` over `strings.ts`.

### 11.4 v1 and later

**v1 (must have):** the almanac hook, `isActive`, `seasonalPick` and the tag vocabulary; hemisphere guess,
question and names; moon and small-tide dates with gifts and the catalog window; one path engine with the four
launch paths, claims and the shelf; Your Days with private preparation; Raft Day dates, question, sealed answers
and Pearls; the year view and all A screens; the home card slot; the settings section; the runtime.

**If time runs short, cut in this order** (and say so in the README): tide header strips (8), the "opened while
you were away" replay (keep the strip), "Earlier / Later" paging in the year view, the finish-line drawing
animation.

**Later:** second-year path editions (`edition: 2`, same engine); holiday pack content behind
`packs.holidays`; apart-mode themes (`apart`, `reunion` tags and a long-distance tide); keystones and a
collection set for path keepsakes through `@/core/keepsakes`; a yearly Almanac page in the recap; real
astronomical phase tables; per-tide mini activities; a shared "what we did" line on each Your Day.

### 11.5 Requests to other owners

| To | Request |
|---|---|
| `meta-economy` | Nothing to add: the keys in 7.1 and the unlock id `meta.season-path` exist, and `milestone.raft-day` pays only for this kit. Its `milestone.path.*` and `milestone.tide.*` rows are not requested by this kit; whoever tunes path rewards changes the denominations in 7.1. |
| `meta-rhythm` | Nothing to add: `useDayRecords` / `fetchDayRecords` carry `stamps` and `pawHold` for past days. |
| `meta-home` | If `configureHome({ systemCards })` is used, pass `almanacSlots.homeCard` and drop this kit's `home.cards` block (3.8). |
| `meta-onboarding` | Raft Day is counted from this kit's own `pairedDay` (the second member's `joinedAt`, 4.5), not from `meta-onboarding.journey/raft.pairedAt`; that request in its spec can be dropped. |
| `meta-recap` | Build `RaftDayCard` and the keepsake on `useRaftDay()`; do not grant Raft Day Pearls, keep a question bank, send a notice, post to the feed or store answers. |
| `meta-notify` | Accept the kinds in 7.2 (`season.beat` is already listed). |
| `meta-settings` | Keep the "Your Days" row linking to `/almanac/days`; keep `packs.holidays` unsealed. |
| pet (`pet-world-kit`, `pet-cove-kit`, `pet-almanac`) | **One calendar, one set of tracks.** Derive `coveSeason`, `moonPhase` and the hemisphere from `@/core/almanac` (`seasonOn`, `moonAt`, `useAlmanacSettings`) instead of a second `CoveSettings.hemisphere`; the in-world names map as Welling = spring, Longlight = summer, Gathering = autumn, Stormlight = winter. Treat the four paths here as the season tracks (render `useSeasonPath()` or link to `/almanac/paths`) rather than defining a second set in `SEASONS`. |
| pet (`pet-goods-kit`) | Add catalog rows and art for the 32 item ids in `ALMANAC_ITEMS` (24 path items with source `season`, 8 tide items). Materialise `useEarnedItems()` into the inventory as Raft-owned items with owned id `almanac:<claimId>`. Sell tide items for 60 Shells only when `catalogStatus(itemRef) === 'catalog'`. Draw the `DayGarland` in the Cove while a `yours.*` event is active. |
| all domains | Tag seasonal content with the vocabulary in 6.1 and call `seasonalPick`; never hide untagged or off-season content. |

### 11.6 Risks

- **Two calendars.** The pet overview sketches its own season clock, hemisphere setting and season tracks. If
  both ship, the couple sees two "seasons" that can disagree. The request above settles it in favour of one
  source; until it is acknowledged the Almanac still works on its own.
- **Facade drift.** The overview's `@/core/*` facades and PLATFORM.md's `@/core/services` differ in shape. All
  outside calls are isolated in `ports.ts` for that reason.
- **Chart-driven crediting.** Steps depend on `useDayRecords`. A day that reaches this phone more than fourteen
  days late earns no step; the partner's phone will normally have credited it already.
- **Mean moon.** The formula can differ from the true phase by up to about 14 hours; the three-day window hides
  it. Do not show a time of day for a moon phase anywhere.
- **Item delivery.** Items are records until the goods kit materialises them. The Almanac's own screens must
  stay satisfying without the pet domain: every earned item shows its name, blurb and icon here.
- **Scope.** The engine and calendar are small; the screens and content are the bulk. Build the pure modules
  and their tests first, then the runtime, then A2 and H1, then the rest.

---

## Changes

Corrections made in review. Anything marked (code) may already be written against the earlier text.

- (code) Rewards use economy's existing keys only. Shell steps pay 10 / 20 / 50 per person (were 15 / 25 / 40) through
  `milestone.both.shells-N`; Pearl steps through `milestone.purse.pearls-N`. The `milestone.path.*` and
  `milestone.tide.gift|return` keys are not used by this kit. Totals: 450 Shells each, 9 Pearls.
- (code) `PathStep.key` and `ClaimDoc.key` are optional: item-only steps and first tide gifts have no key.
- (code) A claim is settled with one `grant` call, not one per member, and `settled` waits for a non-`pending` receipt.
- (code) `milestone.raft-day` uses `sourceId` `'YYYY-MM'` of the Raft Day's date, not `raftday.<n>`.
- (code) The chart port is fed by `useDayRecords` (fourteen days) instead of `useTideChart` / `usePawHold`.
- (code) New optional port `saveCard`; a finished path leaves a `season-path` keepsake card.
- The kit reaches the shell through `shell.ts` and a demo page; `registerSystemSlots` is gone. It also offers `day` and
  `season-step` suggestions to `meta-recap.sources`.
- Stats are named `meta-seasons.*` and go through `bumpStat` of `@/core/keepsakes`; `@/core/stats` does not exist.
- H1 priorities follow the home kit's bands (92 / 68 / 65 / 55 / 45).
- 4.9 says how two phones agree on a seasonal pick. Shells are described as the one shared wallet they go into.
