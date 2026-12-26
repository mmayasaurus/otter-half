# meta-recap — Tide Report: weekly recap, Raft Day and welcome-back

Kind: kit · Size: M · Priority: 3 · Folder: `src/kits/meta-recap/` · Shell routes: `/report/*`
Depends on: `meta-voice` (`@/core/copy`), `meta-economy` (`@/core/rewards`), `meta-rhythm` (`@/core/days`),
`meta-notify` (`@/core/notify`, `@/core/feed`), `meta-keepsakes` (`@/core/keepsakes`).

Read with `docs/BRIEF.md`, `docs/PLATFORM.md` and `docs/specs/meta/_overview.md` (sections 5, 6.12, 7.2, 7.7 and
the review gate in 13). Names fixed there (Tide Report, Raft Day, ashore, Together Days, the Wake, the Logbook)
are used as given. Anything this kit needs from a kit it does not depend on (`meta-hub`, `meta-seasons`,
`meta-onboarding`, `meta-settings`, the `us` domain) arrives through a facade where one exists (`@/core/almanac`,
`@/core/registry`, `@/core/consent`) or through this kit's own shell slot `meta-recap.sources` (3.5), never
through a direct kit import. The kit reaches the shell only through its `shell.ts` (PLATFORM section 16).

---

## 1. Summary and fantasy

Once a week a bottle washes up with three small cards in it: one moment the two of you made, one number that
only ever grows, and one idea for the week ahead. Once a month, on the date you paired, the Raft gets a Raft Day
card. And when either of you has been away for a few days, your otter hands you three cards and
a small thing it kept for you, with no mention of how long it was or what went by. Every card is built from
things the Raft already holds, reads the same on both phones, and can be kept in the Logbook with one tap, so
over the years the couple ends up with a shelf of small true stories about themselves.

---

## 2. Modes and two-player model

Model: **shared state**, fully asynchronous. No turns, no realtime channel, no presence. A recap is composed once
from shared data by whichever phone gets there first, frozen in one synced document, and from then on both
phones show that document.

| Product | Who composes | Who sees it | Needs the partner? |
|---|---|---|---|
| Weekly Tide Report | first phone opened on or after the report day | both, identical | No. Either partner opens, reacts and saves alone. |
| Raft Day card | first phone opened on or after the Raft Day | both, identical | No. (The question, both answers and the Pearls live in the Almanac, `meta-seasons` 4.5.) |
| First Season Together | first phone opened after the unlock opens | both, identical | No. |
| While you were ashore | the returning member's own phone | **only the returning member** | No. The partner is never told. |

### 2.1 What each partner sees

- **Report day, A opens first.** A's phone composes the report, writes it, and sends one class-C notice to both.
  A's home shows the card "This week's Tide Report is in". A reads three cards, may leave one reaction and may tap
  "Keep in the Logbook".
- **B opens later (hours or days).** B's home shows the same card until B has opened the report. B sees the same
  three cards word for word, A's reaction as a small glyph beside A's otter, and "In the Logbook" if A kept it.
  B can add a reaction; it appears on the report and on the kept card.
- **Both keep it.** The second tap finds it already kept and simply shows "In the Logbook". One keepsake exists.
- **Nobody is named for opening, keeping or not opening.** There is no "seen by", no "kept by", no "waiting on".
  The only member-attributed thing on a report is a reaction, which is a gift.

### 2.2 When the partner is away or offline

- Partner away for the whole week: the report is still composed from whatever the Raft holds. If nothing at all
  happened, the week is skipped silently (4.3).
- Partner offline with unsynced activity: the report may be composed without it. That is accepted; the cumulative
  number catches up next week, and a skipped week can still be replaced for 48 hours (4.3).
- Me offline on report day: I see a locally composed **provisional** report (same pure function, my cache). When
  signal returns my phone tries to write it; if the partner's phone wrote first, mine swaps to the stored one.
  Reactions wait for the stored document; "Keep in the Logbook" is remembered on the device and carried out on
  reconnect.
- Solo float (no partner yet): weekly reports work with one member. Raft Day needs a pairing date and does not
  exist yet. Ashore cards work.

### 2.3 Never blocked

No screen waits on the partner. No screen shows a spinner for sync: reports render from the offline cache.

---

## 3. Public API

Entry: `src/kits/meta-recap/index.ts`. Types assumed from core: `MemberId`, `DeepLink`, `IconSpec`, `DayKey`,
`DayMark`, `ReactionId`, `KeepsakeCard`, `HomeCard`, `SettingsSection`, `SeasonId`.

### 3.1 Types

```ts
// ---- cards ------------------------------------------------------------------
export type CardSlot = 'moment' | 'number' | 'suggestion' | 'waiting' | 'new';
export type SceneId =                                   // SVG scenes drawn by this kit (section 8)
  | 'ripple' | 'calm' | 'tally' | 'compass' | 'crate' | 'lantern' | 'calendar' | 'bottle' | 'sprout';

export interface ReportCard {                           // overview 6.12, with additions
  title: string;                                        // 1..40 chars
  line: string;                                         // 1..110 chars. May contain the token '{actors}' (4.4)
  art: IconSpec;                                        // emoji or icon id, used in lists and the keepsake
  link?: DeepLink;
  // added
  slot: CardSlot;
  scene: SceneId;
  key: string;                                          // string-bank key the line came from, e.g. 'number.together-days.past'
  ref?: string;                                         // what it is about: feed item id, number source id, suggestion ref
  actorIds?: MemberId[];                                // fills '{actors}'; empty or absent means "We"
  big?: number;                                         // number card only: the figure, drawn large
}

export interface TideReport {                           // overview 6.12, with additions
  week: string;                                         // 'YYYY-Www', the document id
  moment: ReportCard; number: ReportCard; suggestion: ReportCard;
  // added
  reportDay: DayKey; from: DayKey; to: DayKey;          // window = the 7 Raft days from..to, to = reportDay - 1
  kind: 'full' | 'quiet';                               // quiet: no eligible feed moment (4.5)
  marks: DayMark[];                                     // 7, aligned with the window
  snapshot: Record<string, number>;                     // every number source at compose time
  modules: string[];                                    // module ids seen in the window, sorted, at most 40
}

// ---- inputs to the pure composers --------------------------------------------
export interface RecapFeedItem {                        // a FeedItem normalised by sources.ts
  id: string; at: number; kind: string; moduleId: string;
  line: string; lineMany?: string; count: number; weight: 1 | 2 | 3;
  actorIds: MemberId[];                                 // sorted; empty when raft
  raft: boolean;
  reactions: Record<MemberId, ReactionId>;
  icon?: IconSpec; link?: DeepLink;
  gated: boolean;                                       // posted through a share gate (4.9)
}

export type SuggestionClass = 'crate' | 'day' | 'season-step' | 'feature' | 'date-idea' | 'evergreen';
export interface SuggestionCandidate {
  cls: SuggestionClass;
  ref: string;                                          // stable: 'crate:3', 'day:yours.k3f:2027-02-14', 'feature:word-dive'
  vars: Record<string, string | number>;                // title, weekday, label ... used by the line template
  link: DeepLink;
  art?: IconSpec;
}

export interface ReportHistory {                        // derived from earlier report documents, newest first
  numbers: string[];                                    // number source ids, last 3 ready reports
  suggestions: { cls: SuggestionClass; ref: string }[]; // last 4 ready reports
  moments: string[];                                    // feed item ids, last 4 ready reports
}

export interface ReportInput {
  raftId: string;
  week: string; reportDay: DayKey; days: DayKey[];      // days: exactly 7, ascending
  members: MemberId[];                                  // 1 or 2, sorted
  feed: readonly RecapFeedItem[];                       // items of the window only
  marks: readonly DayMark[];                            // 7
  numbers: Readonly<Record<string, number>>;            // current totals by number source id
  prevNumbers: Readonly<Record<string, number>> | null; // snapshot of the previous ready report
  history: ReportHistory;
  suggestions: readonly SuggestionCandidate[];          // gathered from wiring, excluding 'evergreen'
  features: readonly RecapFeature[];                    // wired features, for class 'feature' (4.6)
  hiddenModules: readonly string[];                     // spicy-tier and hidden module ids (4.9)
  season: SeasonId | null;                              // art tint only
}

export interface FirstSeasonInput {
  raftId: string; day: DayKey; members: MemberId[];
  names: Readonly<Record<MemberId, string>>;            // filled into lines at save time
  togetherDays: number; bondLevel: number;
  feed: readonly RecapFeedItem[];                       // weight-3 items since the start, plus the last 90 days
  games: Readonly<Record<string, string>>;              // play and adventure module id -> title
  hiddenModules: readonly string[];
}

export interface RaftDayInput {
  raftId: string; month: string;                        // 'YYYY-MM' of `day`
  day: DayKey; n: number;                               // both from the Almanac's useRaftDay() (4.8)
  question: { id: string; text: string };               // the Almanac's question for this Raft Day
  members: MemberId[];
  feed: readonly RecapFeedItem[];                       // items since the previous Raft Day (or pairing)
  togetherDays: number;
  games: Readonly<Record<string, string>>;              // play and adventure module id -> title
  hiddenModules: readonly string[];
  favourite: { text: string; link?: DeepLink } | null;  // from wiring; prompt text only
}
export interface RaftDayCardData {
  month: string; day: DayKey; n: number;
  title: string;                                        // "Raft Day 7" or "One year on the Raft"
  rows: { key: string; label: string; text: string; link?: DeepLink; actorIds?: MemberId[] }[];   // 2..4 rows
  question: { id: string; text: string };               // copied from the input, always present
}

export interface AshoreInput {
  memberId: MemberId; today: DayKey;
  feed: readonly RecapFeedItem[];                       // since max(last open, now - 14 days); my solo items removed
  waiting: { title: string; link: DeepLink } | null;    // my top waiting notice, already sealed-safe
  unopenedReport: { week: string } | null;
  fresh: readonly { ref: string; key: string; vars: Record<string, string | number>; link: DeepLink }[];
  suggestion: SuggestionCandidate | null;               // fallback for the "new" card
}

// ---- wiring: the kit's registry of outside data ---------------------------------
// Filled by defaults.ts from facades (features, hidden modules, season, fresh events), by blocks other kits
// contribute to the slot 'meta-recap.sources' (3.5), and by configureRecap in tests and on the demo page.
export interface RecapFeature { id: string; title: string; minutes?: [number, number]; game: boolean; link: DeepLink }   // no minutes: use a line without {minutes}
export interface RecapWiring {
  /** Hook. Listed, non-spicy features with a two-player model. Default: none (class 'feature' is skipped). */
  useFeatures?: () => readonly RecapFeature[];
  /** Hook. Module ids that must never appear in a recap: spicy tier, hidden, test fixtures. Default: none. */
  useHiddenModules?: () => readonly string[];
  /** Hook. Extra candidates: crates, coming days, season steps, date ideas. Each provider owns its class. */
  suggestionProviders?: readonly (() => readonly SuggestionCandidate[])[];
  /** Hook. Things that are new on the Raft right now (an event that began, a feature added). Ordered best first. */
  useFresh?: () => AshoreInput['fresh'];
  /** Hook. Season for card tint. Default: null (neutral paper). */
  useSeason?: () => SeasonId | null;
  /** A favourite kept question from a window, prompt text only, or null. Default: always null. */
  favouriteQuestion?: (fromMs: number, toMs: number, seed: string) => Promise<{ text: string; link?: DeepLink } | null>;
  links?: Partial<{ wake: DeepLink; logbook: DeepLink; home: DeepLink; play: DeepLink; together: DeepLink; almanac: DeepLink }>;
}
export function configureRecap(w: RecapWiring): void;   // merges over the defaults; later calls win per field

/** Props every block in the slot 'meta-recap.sources' receives. Blocks render nothing. */
export interface RecapSourceProps {
  offerSuggestions(providerId: string, c: readonly SuggestionCandidate[]): void;   // replaces that provider's last offer
  offerFresh(providerId: string, f: AshoreInput['fresh']): void;
  offerFavouriteQuestion(fn: RecapWiring['favouriteQuestion']): void;
}
```

### 3.2 Pure functions (`logic/*`, no React, no SDK, no clock, no randomness)

```ts
export function composeReport(input: ReportInput): TideReport;            // overview 6.12; total function, never throws
export function weekHasActivity(input: Pick<ReportInput, 'feed' | 'marks'>): boolean;   // false = skip the week
export function composeRaftDay(input: RaftDayInput): RaftDayCardData;
export function composeFirstSeason(input: FirstSeasonInput): KeepsakeCard;                // 4.8
export function composeAshore(input: AshoreInput): [ReportCard, ReportCard, ReportCard];  // moment, waiting, new

export function scoreMoment(item: RecapFeedItem, members: readonly MemberId[]): number | null;  // null = not eligible
export function isReportable(item: RecapFeedItem, hiddenModules?: readonly string[]): boolean;  // privacy filter, 4.9
export function pickNumber(numbers, prevNumbers, history, seed): { id: string; variant: 'one' | 'past' | 'plain'; r?: number };
export function pickSuggestion(cands: readonly SuggestionCandidate[], history: ReportHistory, seed: string): SuggestionCandidate;
export function nextDueReport(a: { today: DayKey; dow: number; weekly: boolean; createdDay: DayKey; lastReportDay: DayKey | null }):
  { reportDay: DayKey; week: string; days: DayKey[] } | null;
export function previousRaftDay(day: DayKey, pairedDay: DayKey): DayKey;  // start of the window; the pairing day for n = 1
export function fillCard(card: ReportCard, names: Readonly<Record<MemberId, string>>): ReportCard;  // fills '{actors}'
export function toKeepsake(report: TideReport, names: Readonly<Record<MemberId, string>>,
                           reactions: Readonly<Record<MemberId, ReactionId>>): KeepsakeCard;
export function hash32(s: string): number;                                // FNV-1a, 32 bit, over UTF-16 code units
export const RECAP_CONFIG: Readonly<RecapConfig>;                         // 4.11
```

### 3.3 Hooks

```ts
/** Overview 6.12. The stored (or provisional) report with names filled; null while loading, when skipped or absent. */
export function useTideReport(week?: string): TideReport | null;          // default: the most recent due week

export function useTideReportState(week?: string): {
  status: 'loading' | 'none' | 'skipped' | 'provisional' | 'ready';
  report: TideReport | null;
  reactions: Record<MemberId, ReactionId>;
  kept: boolean;                                   // already in the Logbook (by either of us; never says who)
  opened: boolean;                                 // I have opened it (my private state)
  react(r: ReactionId | null): Promise<void>;      // no-op while provisional
  keep(): Promise<void>;                           // idempotent; queued on the device while provisional or offline
  markOpened(): void;
};
export function useReportList(): { week: string; reportDay: DayKey; kept: boolean }[];   // ready reports, newest first
/** Not `useRaftDay`: that name is the Almanac's (`@/core/almanac`), which this hook builds on. */
export function useRaftDayCard(month?: string): { status: 'loading' | 'none' | 'ready'; card: RaftDayCardData | null;
  reactions: Record<MemberId, ReactionId>; opened: boolean; react(r: ReactionId | null): Promise<void>; markOpened(): void };
export function useReportSettings(): { dow: number; weekly: boolean; set(p: { dow?: number; weekly?: boolean }): Promise<void> };

/** Overview 6.12. Non-null while a welcome-back moment is active for me (4.7). */
export function useAshoreCards(): ReportCard[] | null;
export function useWelcomeBackSetting(): [boolean, (on: boolean) => void];   // private to me, default true

/** Home card hooks for meta-home's `systemCards` (stable identity; pass the array as is). */
export const recapSystemCards: readonly (() => HomeCard | null)[];
```

### 3.4 Components

All phone-first (360 to 430 px), built from `@/core/ui`, semantic tokens only, both themes.

**`RecapHost(): JSX.Element`** — rendered once through the shell slot `app.overlay` (3.5). Runs
`ensureCurrent()` (4.2) after hydration, on resume after more than 5 minutes hidden, at local day rollover and on
reconnect. It draws nothing visible; its only child is `<ShellBlocks slot="meta-recap.sources" props={...} />`,
through which other kits offer candidates.

**`TideReportScreen(): JSX.Element`** — routes `/report` (index) and `/report/:week`.

- `/report` (index). Title "Tide Reports". Top: the newest ready report as a large tile (date range, the three
  card titles, "Open"). Then "Raft Days" (newest Raft Day tile, if any), then "Earlier reports": rows of date
  range plus a small book glyph when kept, 12 rows and an "Earlier" button for 12 more. Last: the two settings
  rows from `ReportDaySetting`. Empty (no report yet): floating bottle, "The first Tide Report washes up after
  your first full week on the Raft.", and no button. Loading: two skeleton tiles for at most 400 ms.
- `/report/:week`, **first visit** (`opened === false`): a three-step reveal. Header: date range
  ("20 to 26 December"), the week's lit shells (section 8), no week number. One card fills the body; a primary
  "Next" button in the thumb zone and a ghost "Back"; a three-dot step marker. Horizontal swipe does the same.
  After the third card: the end panel with primary **"Keep in the Logbook"**, a five-glyph reaction row, and
  `LABEL.done`. Reaching the end panel calls `markOpened()` and resolves my `report:{week}` notice.
- `/report/:week`, **later visits**: the three cards stacked in one scroll, then the same end panel. When kept,
  the button is replaced by a quiet row "In the Logbook" that links to the Logbook card.
- Card anatomy: scene (144 px), title (display face), line (body, at most four lines), and for the number card
  the figure at 56 px in the display face above the title. Tapping a card with a `link` navigates.
- States: `skipped` or `none` → "No report for this week. Calm water." with a link to `/report`. `provisional` →
  a chip under the header "At sea · this report settles when signal's back"; reaction row hidden. Unknown or
  malformed `:week` → same as `none`. Error boundary text: "This report got tangled in kelp." with
  `LABEL.tryAgain`.

**`RaftDayCard(p?: { month?: string; variant?: 'home' | 'full' }): JSX.Element | null`** — the Raft Day card.
`full` is the screen body at `/report/raft-day/:month` (mounted by `TideReportScreen`'s router): title, the rows
of `RaftDayCardData`, the question on a parchment strip under the heading "One to talk about" with a button that opens
`/almanac/raft-days/<n>` ("Answer together", or "Read our answers" once `useRaftDay(n).state === 'revealed'`), a
reaction row, and a row "In the Logbook". No reward chips: the Almanac pays the Pearls when both answers are in.
`home` is a compact tile: title, first row, "Open". Returns `null` when there is no Raft Day for that month.

**`AshoreCards(): JSX.Element | null`** — fills meta-home's welcome-back slot. A header line, three compact cards
in a horizontal snap row (each 272 px wide, the first peeking the second), a gift row when a gift is on offer
("Your otter kept something for you" with an "Open" button), and `LABEL.gotIt` which closes the moment. Returns
`null` when `useAshoreCards()` is null.

**`ReportDaySetting(): JSX.Element`** and **`recapSettingsSection: SettingsSection`** (id `recap`, title "Tide
Report", order 65) — a switch "Weekly Tide Report" (Raft-wide), a seven-chip weekday picker "Washes up on", and
my private switch "Welcome-back cards". Under the picker: "Changing the day takes effect from the next full week."

### 3.5 Usage

**The kit's shell extension** (the only way it reaches the shell; nobody edits `src/core/shell`):

```ts
// src/kits/meta-recap/shell.ts — bundled eagerly: types and defineShell only
import { defineShell } from '@/core/registry';
export default defineShell({
  id: 'meta-recap',
  routes: [
    { path: '/report', load: () => import('./ui/TideReportScreen'), tab: 'home' },
    { path: '/report/*', load: () => import('./ui/TideReportScreen'), tab: 'home' },   // :week, raft-day/:month, first-season
  ],
  blocks: {
    'app.overlay':       [{ id: 'recap-host', load: () => import('./ui/RecapHost'), order: 60 }],
    'home.top':          [{ id: 'ashore', load: () => import('./ui/AshoreCards'), order: 10 }],
    'home.cards':        [{ id: 'raft-day', load: () => import('./ui/RaftDayHomeCard'), order: 5 },
                          { id: 'report', load: () => import('./ui/ReportHomeCard'), order: 10 },
                          { id: 'first-season', load: () => import('./ui/FirstSeasonHomeCard'), order: 6 }],
    'settings.sections': [{ id: 'recap', load: () => import('./ui/ReportDaySetting'), order: 65 }],
  },
});
```

Every block returns `null` when it has nothing to show. If the built `meta-home` takes its cards through
`configureHome({ systemCards, useWelcomeBack })` instead of the `home.*` slots, hand it `recapSystemCards` and
`useAshoreCards` and drop the three `home.*` entries above: one path, never both (see the home kit's README).

**Defaults from facades** (`defaults.ts`, inside this kit):

```ts
import { useFeatures } from '@/core/registry';
import { useAlmanac } from '@/core/almanac';
configureRecap({
  // `useFeatures()` takes no options and returns `{ features, loading }`. `models`, `minutes` and `contentTier` are optional.
  useFeatures: () => useFeatures().features
    .filter((f) => !hidden(f) && f.category !== 'system' && (!f.models || f.models.some((m) => m !== 'same-room')))
    .map((f) => ({ id: f.id, title: f.title, minutes: f.minutes, game: f.category === 'play' || f.category === 'adventure', link: `/f/${f.id}` })),
  useHiddenModules: () => useFeatures().features.filter(hidden).map((f) => f.id),   // hidden: spicy tier, status 'hidden' or not listed
  useSeason: () => useAlmanac().season,
  useFresh: () => headlineOf(useAlmanac()),   // the Almanac's headline event, unless it is only the season itself
});
```

If a facade is not built yet, that default is left out and the matching class is simply empty.

**How another kit offers candidates** (its own `shell.ts` adds a block to this kit's slot; no import of this kit):

```tsx
// src/kits/meta-onboarding/shell.ts:  blocks: { 'meta-recap.sources': [{ id: 'crates', load: () => import('./blocks/RecapSource') }] }
// src/kits/meta-onboarding/blocks/RecapSource.tsx
export default function RecapSource(p: { offerSuggestions(id: string, c: unknown[]): void }) {
  const j = useJourney();
  useEffect(() => {
    const next = j.crates.find((c) => c.openedBy.length < 2);
    p.offerSuggestions('crates', next ? [{ cls: 'crate', ref: 'crate:' + next.id, vars: { title: next.title }, link: next.link }] : []);
  }, [j]);
  return null;
}
```

The same pattern serves the `us` domain (class `date-idea` and the kept-question function) and anyone later. The
classes `day` and `season-step` come from this kit's own defaults, which read `@/core/almanac`; a day that honours
only one partner is never offered, because both read this card and it might spoil a plan. Duplicate offers from
`meta-seasons` are dropped by `ref`, and by link for `season-step`. The props type is structural, so contributors copy the shape
from this spec instead of importing it.

```ts
// Unit test: both phones compose the same thing.
const a = composeReport(input);
const b = composeReport({ ...input, feed: [...input.feed].reverse(), suggestions: [...input.suggestions].reverse() });
expect(b).toEqual(a);
```

---

## 4. Rules and mechanics

### 4.1 Days, weeks and seeds

- **Raft day.** All recap dates are `DayKey`s in the time zone of the **anchor member** (the member with the
  lexicographically smaller id, the same anchor `meta-notify` uses for feed buckets):
  `raftDay(ms) = localDay(anchorId, ms)`. Both phones get the same label wherever they are.
- **Report day** `R`: the most recent Raft day whose weekday equals the couple's chosen weekday `dow`
  (0 = Sunday ... 6 = Saturday, default **0**). `R = today − ((weekdayOf(today) − dow + 7) mod 7)`.
- **Window**: the seven Raft days `R−7 .. R−1`. A feed item belongs to the window when `raftDay(item.at)` is one
  of those days.
- **Document id** `week = isoWeekOf(R−1)`. Two report days are always at least 7 days apart (rule below), so ids
  never collide. The id is never shown; the UI shows the date range via `dateLabel`.
- **First report**: `nextDueReport` returns null until `dayDiff(R, createdDay) >= 7`, where `createdDay` is the
  Raft day of `Space.createdAt`. A report always covers a full window.
- **Changing the weekday**: `nextDueReport` returns null while `0 < dayDiff(R, lastReportDay) < 7`, where
  `lastReportDay` is the largest `reportDay` among existing report documents (ready or skipped). So after a
  change the next report arrives on the first chosen weekday at least 7 days after the last one; up to 6 days
  fall between two windows and belong to no report (the cumulative number still counts them).
- **Weekly switch off**: `nextDueReport` returns null. Existing reports stay readable.
- **No backfill.** Only the report for the most recent `R` is ever composed. Weeks that passed while nobody opened
  the app never get a report, and nothing mentions them.
- **Seed.** `seed = raftId + '|' + week` (Raft Day: `raftId + '|' + month`; ashore: `memberId + '|' + today`).
  Every choice is `argmin` or `argmax` over a score with ties broken by `hash32(seed + '|' + id)` ascending, or
  an index `hash32(seed + '#' + slot) mod n` into a string-bank array. `logic/` never calls `Date.now`,
  `Math.random`, `toLocale*`, `Intl`, or iterates an object without sorting its keys first. Weekday names come
  from a fixed English table.
- `hash32` vectors: `hash32('') = 2166136261`, `hash32('a') = 3826002220`.

### 4.2 `ensureCurrent()` (runs in `RecapHost`)

Preconditions: session ready, `meta-recap.*`, the feed and the rhythm collections loaded from cache, and, when
online, `useConnection().syncing === false`. Then, in order, each step guarded so a failure in one does not stop
the others:

1. **My private state** (4.7): evaluate the welcome-back gap, then write `lastOpenDay = today`.
2. **Weekly.** `due = nextDueReport(...)`. If null, stop. If `reports/{due.week}` exists: if it is `skipped`,
   `now < toMs + 48 h` and `weekHasActivity` is now true, compose and replace it with `ifRev: doc.rev`;
   otherwise nothing. If it does not exist: gather the input (4.10), then
   - `weekHasActivity === false` → write `{ status: 'skipped', ... }` with `ifRev: 0`. No notice, no card.
   - else `composeReport(input)` → `db.set('meta-recap.reports', week, doc, { ifRev: 0 })`.
   - success → send the notice (section 7), bump `meta-recap.reports`.
   - `ConflictError` → drop mine, use the stored document.
   - `OfflineError` → keep mine in memory as provisional; retry on reconnect.
3. **Raft Day.** `rd = useRaftDay()` of `@/core/almanac` (today's or the latest past one; null in solo float and before
   the first). If non-null and `raftdays/{month of rd.date}` is missing: compose, create with `ifRev: 0`; on success
   save the keepsake. No grant, notice or feed post: the Almanac owns those. Conflict and offline as above (offline: no provisional Raft Day; it simply appears
   later).
4. **First Season.** If `useUnlock('meta.first-season').open` and `specials/first-season` is missing: compose,
   create with `ifRev: 0`; on success grant, save the keepsake, post and notify.

`ensureCurrent` is re-entrant-safe: a module-level promise ensures one run at a time per page.

### 4.3 Activity, quiet weeks and skipped weeks

- `weekHasActivity = feed.length > 0 || marks.some(m => m === 'one' || m === 'both')`. Feed here means every
  reportable item (4.9) of the window, eligible as a moment or not.
- **Skipped**: no activity. A `skipped` document freezes the decision so one phone cannot show a report the other
  does not have. It may be replaced for 48 hours after the window ends (late sync from an offline phone); after
  that it is final. A skipped week has no notice, no home card, no row in the index, and no copy anywhere.
- **Quiet** (`kind: 'quiet'`): activity exists but no feed item is eligible as a moment. The report is still
  three cards: a quiet moment from the ladder in 4.4, a cumulative number, a suggestion.
- **Full**: an eligible moment exists.

### 4.4 Card one: the moment

Candidates: reportable window items (4.9) whose id is not in `history.moments`.

`scoreMoment(item, members)`:

```
together   = item.raft || members.length === 1 || members.every(m => item.actorIds.includes(m))
partnerHug = item.actorIds.length === 1 && Object.keys(item.reactions).some(m => m !== item.actorIds[0])
eligible   = !item.gated && (together || partnerHug || item.weight >= 2)
score      = item.weight * 100 + (together ? 150 : 0) + reactionCount * 40 + (item.count > 1 ? min(item.count, 6) * 3 : 0)
```

`reactionCount` is the number of members who reacted (0 to 2). Not eligible → `null`. The winner is the highest
score; ties by `hash32(seed + '|' + item.id)` ascending. So a reacted or milestone item wins, things done
together beat things done alone, and one partner's ordinary solo activity can never be "the moment of the week".

The card: `title` = moment title bank at index `hash32(seed + '#moment.title') mod n`; `line` = `lineMany` with
`{n}` replaced by `count` when `count > 1` and `lineMany` exists, otherwise `line`, with `{actors}` left in
place; `actorIds` = the item's (empty for raft items); `art` = the item's icon or the ripple default; `scene:
'ripple'`; `link` = `links.wake + '?at=' + id`; `ref` = item id; `key: 'moment.feed'`.

`fillCard` replaces `{actors}` exactly as the feed does: `joinList` of current display names in alphabetical
order, or "We" when `actorIds` is empty. Stored cards keep the token, so a rename never leaves stale text.

Quiet ladder, first that applies:

1. The latest `both` day in the window → key `moment.both-day`, line from a bank with `{weekday}`
   ("Both aboard on Thursday. Small days count."), scene `calm`, link `links.home`.
2. Otherwise → key `moment.calm`, a line from the calm bank with no variables ("Calm water this week. The Cove
   kept everything just where you left it."), scene `calm`, no link.

A quiet card never says who was or was not there and never counts days.

### 4.5 Card two: the number

Number sources (all Raft-scope, all only ever increase). `sources.ts` resolves each; an unresolvable source
reads 0 and is ineligible.

| id | Value | Min | Base |
|---|---|---|---|
| `together-days` | `useTideChart().togetherDays` | 1 | 20 |
| `questions` | reserved: stat `meta.pairs.question`. Nobody bumps it yet, so it reads 0 and is never chosen until the `us` domain does (section 11, request 7) | 1 | 16 |
| `rounds` | stat `meta.together` (games finished together; the Logbook derives it from play records) | 1 | 16 |
| `paw-holds` | `usePawHold().holds` | 1 | 14 |
| `bond-level` | `useBond().level` | 2 | 12 |
| `moments` | stat `meta.wake.moments` | 1 | 10 |
| `reactions` | stat `meta.wake.reactions` | 1 | 8 |
| `kept` | stat `meta-recap.kept` (keepsakes saved from recaps) | 1 | 6 |
| `reports` | count of ready report documents, including this one | 1 | 4 |

`reports` is always at least 1, so a number card always exists.

`pickNumber`: for each eligible source, `prev = prevNumbers?.[id]`;
`crossed` = `prev` is a number and some `r` in ROUNDS has `prev < r <= value` (take the largest such `r`);
`moved` = `prev` is a number and `value > prev`;
`score = (crossed ? 100 : 0) + (moved ? 40 : 0) + (history.numbers.includes(id) ? 0 : 30) + base`.
Highest score wins; ties by `hash32(seed + '|' + id)`.

ROUNDS = 5, 10, 25, 50, 75, 100, 150, 200, 250, 300, 365, 400, 500, then every multiple of 100 above 500 and
every multiple of 365.

Variant: `one` when `value === 1`; else `past` when `crossed` (line uses `{n}` and `{r}`); else `plain`.
The card shows the **total only**. It never shows a change since last week, a weekly count, an average, a best
week or a comparison with any other week, and never a per-partner split. In a week where nothing moved, the same
total is shown warmly with the `plain` line.

Card: `big = value`, `title` = the source's label ("Together Days"), `line` from
`number.{id}.{variant}`, `scene: 'tally'`, `link` = the source's home (`/logbook/numbers` for most,
`/purse` for `bond-level`, `/report` for `reports` and `kept`), `ref` = source id.

### 4.6 Card three: the suggestion

Candidates = wiring providers' candidates + `feature` candidates + the evergreen bank.

- `feature` candidates: every wired feature whose id is not in `seenModules`, where `seenModules` is the union of
  `modules` over all stored reports plus the current window's modules. `vars = { title, minutes: minutes[0] }`,
  `ref = 'feature:' + id`. "Seen" is a Raft-level fact from shared, ungated data only; the line always says
  "together", so it stays true even if one partner has played alone in private.
- Evergreen bank: six fixed entries (section 6) with refs `evergreen:1..6`, linking only to shell routes.
- Provider classes (offered by other kits through the `meta-recap.sources` slot, described here so the lines can
  be written; a class nobody offers is simply absent): `crate` (a moving-in
  crate not yet opened by both), `day` (one of the couple's days or a small tide in the next 7 days, with
  `{label}` and `{weekday}`; dates are shown as weekdays or dates, never as a countdown), `season-step` (a season
  path step ready to claim, `{path}`), `date-idea` (a link to the couple's date ideas, when that feature exists).

`pickSuggestion`:

1. Remove duplicates by `ref`; sort by `ref`.
2. `A` = candidates whose `ref` is not in `history.suggestions` (last 4); if empty, `A` = all.
3. `B` = `A` minus candidates whose class equals the class of `history.suggestions[0]`, except that `crate` and
   `day` are never removed by this step; if empty, `B` = `A`.
4. Highest class weight wins: `crate 90, day 80, season-step 70, feature 60, date-idea 50, evergreen 10`; ties by
   `hash32(seed + '|' + ref)`.

Card: `title` from the suggestion title bank, `line` from `suggest.{cls}` (a bank per class, index by seed) with
`vars` filled, `scene` by class (`crate`, `calendar`, `lantern`, `compass`, `sprout`, `compass`), `link`, `ref`.

A suggestion is only a suggestion. Nothing tracks whether it was followed, nothing is granted for following it,
and no later card refers back to it.

### 4.7 While you were ashore

- **Private clock.** `meta-recap.me/{memberId}` (private) holds `lastOpenDay` and `lastOpenMs`. They are never
  written to a shared document, never sent on a channel, never rendered on the partner's phone.
- **Trigger.** In step 1 of `ensureCurrent`: `gap = dayDiff(today, lastOpenDay)` using **my own** local days
  (`localDay()`), because this moment is mine. If `lastOpenDay` exists, `gap >= 3`, my welcome-back switch is on
  and no moment is stored for today → compose and store `ashore = { day: today, cards, closed: false, gift }`,
  then set `lastOpenDay = today`, `lastOpenMs = now`, `lastBondLevel = useBond().level` in the same merge.
  Otherwise only update those three fields when the day changed. (`lastBondLevel` is read before it is
  overwritten; when it was never stored, the Bond line in card 3 is not used.)
- **Active** while `ashore.day === today && !ashore.closed`. `LABEL.gotIt` sets `closed`. The local day rollover
  ends it. `useAshoreCards()` returns the three filled cards while active, else null.
- **Cards** (`composeAshore`, seed `memberId + '|' + today`):
  1. *A good one from the Wake*: the best item of `feed` by `score = weight * 100 + reactionCount * 40 +
     (raft or both actors ? 50 : 0)`, ties by hash. Items are reportable (4.9); my own solo items are removed
     before the call; there is no weight floor here, because the Wake is shared anyway. No item → key
     `ashore.spot`, "The Cove kept your spot. Everything is where you left it."
  2. *Something's here for you*: my top waiting notice (`useInbox().waiting[0]`; a sealed notice shows its sealed
     line, never its title). None → the unopened Tide Report ("This week's Tide Report is in") → none → key
     `ashore.pawhold`, "A Paw Hold is ready whenever you both are", link `links.home`.
  3. *Something new on the water*: the first entry of `fresh` (wiring) → else, when `useBond().level` is above my
     stored `lastBondLevel`, "The Raft is at Bond level {n} now" → else `suggestion` (the same class rules as 4.6,
     evergreen allowed) → else evergreen 1.
- **Never**: a count of anything that happened, the length of the absence, the words "missed", "while you were
  gone you", "catch up", a list of the partner's activity, or more than these three cards.
- **Gift.** One small gift, identical whatever the gap: reward key `milestone.welcome-back` to me (amount lives in
  economy config; proposed 15 Shells, no Pearls, no Bond XP). `gift = 'offered'` when
  `dayDiff(today, lastGiftDay) >= 14` or there was no earlier gift, else `'none'` (no row, nothing said). "Open"
  calls `rewards.grant({ key, moduleId: 'meta-recap', sourceId: 'welcome:' + memberId + ':' + today })`, shows
  `RewardChips`, sets `gift = 'opened'`, `lastGiftDay = today`. Closing the moment with the gift unopened opens
  it. If the day rolls over first, the next `ensureCurrent` grants it with `quiet: true`. The gift never grows,
  never repeats inside 14 days, and is not a daily or returning-streak ladder.
- **The partner** gets no notice, no feed line and no stat about my return.
- Two devices: the state is one private document, so closing on one phone closes on the other. An offline second
  device with a stale cache may show a welcome it did not need; the gift is idempotent by `sourceId` and the
  14-day check, so it cannot pay twice for one day.

### 4.8 Raft Day and First Season Together

**Raft Day.** One owner: the Almanac (`meta-seasons` 4.5) decides the date, *n* and the question, keeps both sealed
answers, pays the 3 Pearls when they are revealed, sends the notice and posts the feed line. This kit makes the
celebration card and the keepsake, and nothing else. `day`, `n` and `question` come from `useRaftDay()`, `pairedDay`
from `useAlmanacSettings()`; no date is computed here except the window start, `raftDayDate(n - 1, pairedDay)`, or
`pairedDay` when `n === 1`. Only the latest Raft Day is ever composed; earlier unmade ones are not backfilled.

`composeRaftDay` builds, in this order, omitting any row whose data is absent (describe what is there):

| Row key | Label | Text | Source |
|---|---|---|---|
| `together` | Together Days | "{n} so far" | `togetherDays >= 1` |
| `game` | Most played together | "{title}" | the game module with the largest sum of `count` over reportable window items that are raft or have both actors; at least 1; ties by hash |
| `kept-question` | A question we kept | the prompt text in quotation marks | `favourite` from wiring |

plus the Almanac's question (always). Title: "Raft Day {n}",
or when `n mod 12 === 0`, "{years} on the Raft" with `plural(years, 'One year', '{years} years')`.

On creation, the composing phone calls `keepsakes.saveCard(...)` (kind `recap.raft-day`, `id: month`) and merges
`effects: true` with the `cardId`. If it dies in between, any phone that finds a Raft Day document younger than 30
days without `effects: true` repeats the call (idempotent) and merges the flag. An answer never appears on the card or
in the keepsake; the card links to the Almanac's page for it.

**First Season Together.** One-off, when the unlock `meta.first-season` opens (Bond level 20 or day 90,
whichever first, overview 7.4). `composeFirstSeason` produces a `KeepsakeCard` of kind `recap.first-season`,
title "First Season Together", with these lines in order, omitting absent ones: "{n} Together Days" · "Bond level
{n}" · up to three milestone lines (the three reportable weight-3 feed items with the highest
`reactionCount * 40`, ties by hash, tokens filled with names at save time) · "Most played together: {title}"
(same rule as Raft Day, over the last 90 days) · one closing line from a bank of four. It is saved automatically,
posts a weight-3 feed moment, grants `milestone.first-season` (economy config; proposed 5 Pearls) and sends one
class-C notice. Its screen at `/report/first-season` renders the card with `KeepsakeCardView`.

### 4.9 Privacy and the no-comparison rules

These are rules of the composers, enforced in `logic/privacy.ts` and tested.

1. **Shared inputs only.** Composers receive feed items, Raft-scope stats, day marks, Bond level, Together Days
   and wiring data documented as Raft-safe. `sources.ts` never reads a private document of either member (other
   than my own `me` document for the ashore moment), a per-member stat, a head-to-head record, a wallet, a pace,
   notification prefs, the partner's inbox, or presence.
2. **`isReportable(item, hiddenModules)`** is false when the kind starts with any of `purchase.`, `shop.`,
   `gift.`, `surprise.`, `capsule.`, `wake.`, `recap.`, `report.`, `repair.`, `conflict.`, `journal.`,
   `raft-check.`, `mood.`, `checkin.`, or the module is in `excludeModules` (default `['us-raft-check']`), or
   the module is in `hiddenModules` (spicy-tier and hidden modules from wiring; recaps are always PG-13, whether
   or not the couple's mutual switch is on). Every composer applies it to its own `feed` input first, so a
   caller that forgets to filter cannot leak.
3. **Gated items are never a moment and never counted for "most played".** `gated` is true when the feed post
   went through a share gate (`FeedPost.share` was set), meaning it concerns one partner's personal topic (mood,
   goals, journal, solo play, purchases). Until `meta-notify` persists that flag (section 11, request 1),
   `sources.ts` derives `gated = actorIds.length === 1 && kind` starts with one of `care.`, `goal.`, `habit.`,
   `play.solo`, `solo.`. A share level lowered after posting therefore cannot leak into a recap.
4. **No user-written text.** Cards carry app-written lines only. Feed lines name the act, never the content
   (`meta-notify` 4.11). The kept question row carries the prompt, never an answer.
5. **No per-partner contribution.** No card, row, stat or label contains a count, share or ranking attributed to
   one member, or any sentence about what a member did not do. Unit test: with `{actors}` tokens removed, the
   JSON of any composer's output contains no member id and no member name for every fixture.
6. **No week-against-week comparison**, no "best week", no "down from", no weekly totals other than the lit
   shells.
7. **Attribution allowed**: the `{actors}` of the chosen moment (it is already a Wake line both can read) and
   reactions.
8. **Ashore marks** are drawn as nothing at all in the lit-shell cluster; the report does not show that someone
   was ashore.

### 4.10 Gathering inputs (`sources.ts`)

- Feed: `feed.range(utcMidnight(days[0]) − 36 h, utcMidnight(reportDay) + 36 h)`, keep items with
  `raftDay(item.at)` in `days`, normalise (sort `actorIds`; `raft` from the Raft flag), filter `isReportable`,
  sort by id, keep the newest 400.
- Marks: `fetchDayRecords(days[0], days[6])` from `@/core/days`; each record has `day` and `mark`. A day without a
  record is `'none'`.
- Numbers: the table in 4.5. `prevNumbers` and `history` from the stored reports (the whole
  `meta-recap.reports` collection is loaded; it grows by at most 53 small documents a year).
- Suggestions: `RecapHost` keeps the latest offer of each provider id from the `meta-recap.sources` slot, plus
  the results of any `suggestionProviders` hooks, in a ref that `ensureCurrent` reads. `ensureCurrent` waits up
  to 1,500 ms after hydration for the slot's lazy blocks to mount, then composes with whatever has been offered.
- `modules`: the distinct `moduleId`s of non-gated window items, sorted, first 40.

### 4.11 Config (`config.ts`)

```ts
export const RECAP_CONFIG = {
  weekly: { defaultDow: 0, minRaftAgeDays: 7, softSkipMs: 48 * 3_600_000, homeCardDays: 6, maxFeedItems: 400, maxModules: 40 },
  moment: { weight: 100, together: 150, reaction: 40, repeat: 3, repeatCap: 6, soloMinWeight: 2, historyDepth: 4,
            excludeKindPrefixes: ['purchase.', 'shop.', 'gift.', 'surprise.', 'capsule.', 'wake.', 'recap.', 'report.',
                                  'repair.', 'conflict.', 'journal.', 'raft-check.', 'mood.', 'checkin.'],
            excludeModules: ['us-raft-check'],
            gatedKindPrefixes: ['care.', 'goal.', 'habit.', 'play.solo', 'solo.'] },
  number: { crossed: 100, moved: 40, fresh: 30, historyDepth: 3,
            rounds: [5, 10, 25, 50, 75, 100, 150, 200, 250, 300, 365, 400, 500], roundStepAbove: 100, yearStep: 365 },
  suggestion: { historyDepth: 4, weights: { crate: 90, day: 80, 'season-step': 70, feature: 60, 'date-idea': 50, evergreen: 10 },
                classRepeatExempt: ['crate', 'day'] },
  raftDay: { homeCardDays: 3, repairDays: 30, repairAfterMs: 120_000 },
  ashore: { minGapDays: 3, lookbackDays: 14, rewardKey: 'milestone.welcome-back', giftCooldownDays: 14 },
  firstSeason: { unlockId: 'meta.first-season', rewardKey: 'milestone.first-season', homeCardDays: 3, lookbackDays: 90 },
  home: { priority: { report: 90, raftDay: 95, firstSeason: 95 } },
  resumeAfterMs: 300_000,
} as const;
```

### 4.12 Keeping, reactions, opening

- **Keep.** `keep()` merges `kept: { at: now }` into the report (plain merge, offline-safe; the field never names
  a member), then calls `keepsakes.saveCard(toKeepsake(report, names, reactions))`. The card: `kind:
  'recap.week'`, `day: reportDay`, `title: 'Tide Report · ' + range`, `lines` = the three filled card lines (the
  number line prefixed by its figure), `art` = the moment card's art, `data = { v: 1, week, link:
  '/report/' + week, reactions, cards }`. It passes `id: week`. `saveCard` is keyed by `(kind, id)`, so
  two phones keeping at once produce one keepsake; a later call changes only `data`. Then merge `kept.cardId`. If the report is provisional, the
  week is stored in the device pref `recap.pendingKeep` and carried out by `ensureCurrent` once the stored
  document exists, with a toast "Kept in the Logbook".
- **Un-keeping** is done in the Logbook (it owns keepsakes). The report keeps `kept`; tapping "In the Logbook"
  on a card that was removed there re-saves it. v1 offers no un-keep button on the report.
- **Reactions.** One per member per report or Raft Day card, the five feed `ReactionId`s.
  `react(r)` merges `reactions.{me} = r` (`null` removes). When the report is already kept, the reacting phone
  calls `saveCard` again with the updated `data.reactions` so the kept card carries both. No notice is sent for a
  reaction; the partner meets it on the card.
- **Opened.** `markOpened()` merges `opened.{key} = 1` into my private document and calls
  `notify.resolve('report:' + week)` (mine only). Opening is private: the partner cannot tell.
- **Home cards** (the `home.cards` blocks of 3.5, or `recapSystemCards` when home is wired that way; same rules):
  - report: `{ id: 'report:' + week, priority: 90 }` while the newest report is `ready`, I have not opened it and
    `dayDiff(today, reportDay) <= 6`. Tile: bottle scene, "This week's Tide Report is in", the partner's reaction
    glyph if one exists, button "Open".
  - Raft Day: `{ id: 'raft-day:' + month, priority: 95 }` while I have not opened it and
    `dayDiff(today, day) <= 3`. Renders `<RaftDayCard variant="home" />`.
  - First Season: `{ id: 'first-season', priority: 95 }` for 3 days or until opened.
  All are dismissible; dismissal is home's and private.

### 4.13 Edge cases

- **Both phones compose at the same instant with different caches.** One `ifRev: 0` write wins; the other phone
  shows the winner. Identical inputs give identical documents (test), so usually nothing visibly changes.
- **A feed item used as the moment is later pruned or its line changes.** The card stores its own copy of the
  line. The Wake link may no longer scroll to anything; the Wake opens at the top.
- **A member renames.** `{actors}` re-fills on reports; kept cards keep the names they were saved with.
- **A member leaves or a Raft is re-paired.** Unknown member ids in `actorIds` or `reactions` are ignored when
  rendering; a card with no resolvable actor reads "We".
- **Time zone travel by the anchor.** Raft days may shift by one. `nextDueReport`'s 7-day rule prevents a second
  report in the same week; the document id prevents a duplicate.
- **Clock skew.** All times come from `now()` (server-synchronised).
- **Report day falls in the Raft's first 7 days**, or the weekly switch is off, or the Raft is brand new: `/report`
  shows its empty state; no card, no notice.
- **Raft Day on the 29th to 31st.** The Almanac clamps to the last day of a short month; this kit takes its date as given.
- **Raft Day and report day coincide.** Both exist; home orders Raft Day first; the digest headline uses the
  newer notice (section 7).
- **Malformed or unknown `v`.** Hooks ignore the document; `ensureCurrent` treats it as existing and does not
  overwrite it.
- **A wired provider throws.** Caught per provider; that provider contributes nothing.
- **Zero wired features.** Class `feature` is empty and the Raft Day `game` row is omitted; everything else works.

---

## 5. Data model

```ts
// meta-recap.reports/{week}                 shared. Created once with ifRev: 0.
interface ReportDoc {
  v: 1; week: string; reportDay: DayKey; from: DayKey; to: DayKey;
  status: 'ready' | 'skipped';
  kind?: 'full' | 'quiet';
  marks?: DayMark[];                         // 7
  cards?: { moment: ReportCard; number: ReportCard; suggestion: ReportCard };   // '{actors}' unfilled
  snapshot?: Record<string, number>;
  modules?: string[];
  composedAt: number;                        // server ms; never rendered
  reactions?: Record<MemberId, ReactionId>;
  kept?: { at: number; cardId?: string };    // deliberately no member id
}

// meta-recap.raftdays/{YYYY-MM}             shared. Created once with ifRev: 0.
interface RaftDayDoc {
  v: 1; month: string; day: DayKey; n: number;
  card: RaftDayCardData;                     // '{actors}' unfilled where present
  questionId: string;
  effects?: true;                            // the keepsake has been saved
  cardId?: string;
  reactions?: Record<MemberId, ReactionId>;
  composedAt: number;
}

// meta-recap.specials/first-season          shared. Created once with ifRev: 0.
interface FirstSeasonDoc { v: 1; day: DayKey; card: KeepsakeCard; effects?: true; cardId?: string; composedAt: number }

// meta-recap.settings/raft                  shared. Either partner edits; last write wins.
interface RecapSettingsDoc { v: 1; dow: 0 | 1 | 2 | 3 | 4 | 5 | 6; weekly: boolean }

// meta-recap.me/{memberId}                  PRIVATE to that member (created with { private: true }).
interface RecapMeDoc {
  v: 1;
  lastOpenDay?: DayKey; lastOpenMs?: number;
  opened: Record<string, 1>;                 // 'report:2026-W52', 'raft-day:2026-12', 'first-season'
  chips: Record<string, 1>;                  // reward chips already shown to me
  welcomeBack: boolean;                      // default true
  ashore?: { day: DayKey; cards: [ReportCard, ReportCard, ReportCard]; closed: boolean; gift: 'none' | 'offered' | 'opened' };
  lastGiftDay?: DayKey;
  lastBondLevel?: number;                    // Bond level at my last first-open of a day (4.7)
}
```

| Operation | Write |
|---|---|
| create report, skipped marker, Raft Day, First Season | `db.set(..., { ifRev: 0 })` — **compare-and-set**, needs the server |
| replace a soft-skipped week | `db.set(..., { ifRev: doc.rev })` — compare-and-set |
| react, keep, `kept.cardId`, `effects`, settings | plain `db.merge` (optimistic, offline-safe) |
| opened, chips, ashore state, last open | `db.merge` on my private document |
| prune | none. Reports are never deleted (about 53 small documents a year, each under 3 KB). `opened` and `chips` keys older than 400 days are dropped on the next write. |

Private documents: `meta-recap.me/*` only. Ephemeral channel traffic: none. Presence: not used.
Device-local (`@/core/prefs`): `recap.pendingKeep` (week or null).

Read from other kits, through their facades only: feed (`feed.range`), day marks, Together Days, Bond level,
stats, unlocks, inbox (`useInbox().waiting`, mine only). Written to other kits through their APIs only: one
notice per product, feed posts, grants, keepsake cards, stat bumps.

**Platform adapter.** `platform.ts` is the only file importing `@/core/sdk`, and `sources.ts` the only file
importing the kit facades. If a facade named in the overview is not present when this is built, map it in those
two files to the services in `docs/PLATFORM.md` section 11 (`rewards.grant({ feature, reason, pearls, key })`,
`notify.partner`, `activity.post`, `stats`, `day`) and note the mapping in the kit README. `platform.ts` also
exports `createFakePlatform()` (two members, shared and private stores, manual clock) for tests.

---

## 6. Content needed

All strings live in `strings.ts` as a flat record and pass `lintCopy`; the notice titles also pass
`lintCopy(..., { nudge: true })`. Tone: warm, short, a little salty-sweet; describes what is there; system voice
is "we" and "the Raft". No exclamation marks in calm lines. The builder writes the full set; quantities and
examples follow.

**Moment titles** (8): "A moment worth keeping" · "This one made a splash" · "The ripple of the week" ·
"Worth a second look" · "One for the shelf" · "Caught in the Wake".

**Quiet moment lines.** `moment.both-day` (6, with `{weekday}`): "Both aboard on {weekday}. Small days count." ·
"{weekday} had the two of you on the Raft. That's the good stuff." `moment.calm` (6, no variables): "Calm water
this week. The Cove kept everything just where you left it." · "A quiet tide. The otters floated and nothing
needed fixing." · "Still water this week, and still yours."

**Number lines**: three variants (`one`, `past`, `plain`) for each of the nine sources, two wordings per variant
(54 lines). Examples:

| Key | Line |
|---|---|
| `number.together-days.one` | "Our very first Together Day is in the book." |
| `number.together-days.past` | "{n} Together Days. We sailed past {r} since the last report." |
| `number.together-days.plain` | "{n} Together Days so far, and they all still count." |
| `number.questions.plain` | "{n} questions opened together so far." |
| `number.rounds.past` | "{n} rounds side by side. Somewhere back there was number {r}." |
| `number.paw-holds.plain` | "{n} Paw Holds, two seconds at a time." |
| `number.bond-level.plain` | "The Raft sits at Bond level {n}." |
| `number.moments.plain` | "{n} ripples in the Wake since day one." |
| `number.reports.one` | "This is Tide Report number one. The shelf starts here." |
| `number.reports.plain` | "Tide Report number {n}. The shelf is filling up." |

Labels (card titles): "Together Days", "Questions opened together", "Rounds side by side", "Paw Holds", "Bond
level", "Ripples in the Wake", "Reactions left", "Kept in the Logbook", "Tide Reports".

**Suggestion titles** (6): "An idea for the week" · "Something to try" · "For the days ahead" · "If you fancy".

**Suggestion lines**, four per class (24). Examples:

| Class | Line |
|---|---|
| `feature` | "{title} is still in its wrapping. A first go together this week?" |
| `feature` | "{title} takes about {minutes} minutes and neither otter has seen it yet." |
| `crate` | "A moving-in crate is ready to open together." |
| `day` | "{label} is on {weekday}. Worth a small plan?" |
| `season-step` | "The {path} path has a step ready to claim." |
| `date-idea` | "Pick one small date for the week. The idea jar is full." |

**Evergreen suggestions** (exactly 6, each with a shell link):

1. "Try the Paw Hold at a new time of day." → `links.home`
2. "Let the Compass pick tonight's game." → `links.play`
3. "Leaf back through the Logbook together." → `links.logbook`
4. "See what the Almanac has coming." → `links.almanac`
5. "Find one thing in Together you have both been meaning to open." → `links.together`
6. "Read the Wake from the top, like a tiny newspaper." → `links.wake`

**Raft Day questions**: none here. The one bank is in `meta-seasons` (its section 6).

**Ashore copy.** Header lines (6): "Good to see you. The Cove kept your spot." · "There you are. The water's just
right." · "Welcome aboard again. Nothing moved without you." Card titles (fixed): "A good one from the Wake",
"Something's here for you", "Something new on the water". Fallback lines as in 4.7. Gift lines (8): "Your otter
found this at low tide and saved it for you." · "This was tucked under your side of the kelp." · "Kept dry in a
clamshell, just for you." Section label, used only by screen readers: "While you were ashore".

**Notices and feed lines** (section 7), **screen copy**: "Tide Reports", "Keep in the Logbook", "In the
Logbook", "Kept in the Logbook", "One to talk about", "Raft Days", "Earlier reports", "Washes up on", "Weekly Tide
Report", "Welcome-back cards", the empty and error lines from 3.4.

**Fixtures that must fail lint or the privacy test** (kept in tests): "You missed 4 days" · "Sam hasn't opened
the report" · "Down from 5 last week" · "Ana played 9 rounds, Sam played 2" · "It's been 12 days" · "Your best
week yet".

---

## 7. Rewards, notifications, activity-feed moments, stats

**Rewards** (keys only; amounts live in economy config):

| Moment | Call | Proposed amount |
|---|---|---|
| Welcome-back gift opened | `grant({ key: 'milestone.welcome-back', sourceId: 'welcome:' + me + ':' + today })` | 15 Shells into the shared purse, once per member per return |
| First Season composed | `grant({ key: 'milestone.first-season', sourceId: 'first-season' })` | 5 Pearls to the Raft |

`milestone.raft-day` is not on this list: it belongs to `meta-seasons`, and a request from this kit pays nothing.

Opening, reading, reacting to or keeping a weekly report pays nothing and stamps no day. A weekly report is never
a reward and never a requirement for one.

**Notices** (all class `app`, `to: 'both'`, not actionable, sent only by the phone whose create succeeded; the
deterministic tag makes a repeat harmless):

| Kind | Title | Link | Tag |
|---|---|---|---|
| `report.ready` | "This week's Tide Report is in" | `/report/{week}` | `report:{week}` |
| `recap.first-season` | "A keepsake of your first season is ready" | `/report/first-season` | `first-season` |

While either partner is ashore, `report.ready` is not sent to anyone and not queued; the report itself waits on home.

**Notification budget.** These ride in the daily bottle like any class-C news and add no push of their own. On a
day whose bottle holds one of these kinds, the digest push uses that notice's title as its headline instead of
the generic bottle line, and still counts as that day's single class-C push (1 a day, 5 a week): the Tide Report
replaces that day's digest rather than adding to it (section 11, request 4). If the report is composed after
that day's digest went out, it is inbox and home card only. Ashore cards send nothing to anyone. A skipped week
sends nothing.

**Feed moments**:

| When | Post |
|---|---|
| A weekly report is kept (first time) | `{ kind: 'recap.kept', actors: 'raft', line: 'We kept a Tide Report in the Logbook', weight: 1, dedupeKey: 'recap.kept', sourceId: week, link: '/report/' + week }` |
| First Season composed | `{ kind: 'recap.first-season', actors: 'raft', line: 'We finished our first season together', weight: 3, sourceId: 'first-season', link }` |

Kinds starting `recap.` are excluded from moments (4.9), so a report never features itself.

**Stats** (`bumpStat(name, 1, { for: 'raft' })` of `@/core/keepsakes`; bumped once, by the phone whose create won):
`meta-recap.reports` (ready reports), `meta-recap.kept` (keepsakes saved from recaps), `meta-recap.raftdays`.
No per-member recap stat exists.

**Keystones** in a data-only `keepsakes.ts` (the Logbook finds it by itself): `meta-recap.shelf` "A Shelf of Tides"
(stat `meta-recap.kept`, raft, tiers 4 / 12 / 52, pace 1) and `meta-recap.months` "Month by Month" (stat
`meta-recap.raftdays`, raft, tiers 1 / 3 / 12, pace 0.25).

---

## 8. Juice and delight

- **Arrival on home.** The report tile bobs once like a bottle settling (600 ms). If the partner already left a
  reaction, its glyph peeks from the cork.
- **Reveal.** The bottle uncorks (`sfx.play('pop')`), a strip of paper unrolls into the first card (320 ms,
  slight overshoot). Each "Next" slides the card off like a page into the water with `sfx.play('flip')` and
  `haptics.light()`.
- **Scenes** (SVG drawn in code, tinted by season when wired): `ripple` (two otter silhouettes and a spreading
  ring), `calm` (both otters on their backs, paws linked), `tally` (shells stacked in fives), `compass`, `crate`,
  `lantern`, `calendar`, `bottle`, `sprout`. Otters use `OtterAvatar` from the UI kit with each member's look.
- **Lit shells.** Under the header, one small shell per window day that was `one` (plain shell) or `both` (shell
  with a pearl rim), in order, with no empty slots and no number. A week with none shows no cluster.
- **Number card.** The figure counts up from `max(0, n − 12)` to `n` in 800 ms with `sfx.play('tick')` on the
  last step; on the `past` variant a small ring of shells bursts once (`celebrate('shells')`, low intensity).
- **Keep.** The three cards fold into a little book that hops to the top-right Logbook glyph;
  `sfx.play('success')`, `haptics.success()`. The button becomes "In the Logbook".
- **Raft Day.** Both otters hold a small pennant with the number; `celebrate('stars')` the first time I open it,
  with `sfx.play('success')`. The Pearl moment is the Almanac's, at the reveal.
- **Ashore.** My otter waves (home owns the wave); the cards slide in from the side one after another (90 ms
  apart). The gift is a clamshell that opens on tap with `sfx.play('coin')` and `floatText`.
- Reduced motion: no unrolling, no count-up, no bursts; cards cross-fade in 120 ms and figures appear whole.
  All sound and haptics go through `@/core/fx` and follow device preferences.

---

## 9. Accessibility and settings

- Each card is an `article` with a heading; the reveal uses real buttons "Next", "Back", `LABEL.done`; the step
  marker has the label "Card 2 of 3". Swipe is an addition, never the only way.
- The number figure is read once as "{n} {label}"; the count-up is hidden from assistive tech.
- Lit shells have one label: "{b} together days and {o} other days on the Raft this week" (the words for zero
  parts are dropped; an empty cluster has no label because it is not rendered).
- Reaction buttons are labelled with the feed's labels ("Heart", "Laugh", "Wow", "Proud of you", "Hug") and state
  ("selected"). The partner's reaction reads "{name} left a heart".
- Text scales to 200%: cards grow in height, the reveal body scrolls, the ashore row becomes a vertical stack
  above 150%. Touch targets are at least 44 px. Colour is never the only signal (kept state has a glyph and
  words; the pearl rim is also a shape).
- Both themes through semantic tokens; season tint is an overlay at 12% so contrast stays above 4.5:1.
- Settings (`ReportDaySetting`): Raft-wide "Weekly Tide Report" (default on) and "Washes up on" (default Sunday);
  private "Welcome-back cards" (default on; off means no cards and no gift offer, with nothing lost because the
  gift is not owed). Notification timing, quiet hours and the class-C switch belong to `meta-notify`.
- Changing a Raft-wide setting shows the partner nothing but the new value in settings.

---

## 10. Acceptance checklist

1. `composeReport` returns deep-equal output for the same input with `feed`, `suggestions`, `members` and object
   keys in any order, and across 1,000 runs; `logic/` contains no `Date.now`, `Math.random`, `Intl` or
   `toLocale` (a test greps the source).
2. `hash32('')` and `hash32('a')` match the vectors in 4.1.
3. A week with no feed items and no lit marks gives `weekHasActivity === false`; `ensureCurrent` writes a
   `skipped` document, sends no notice, shows no home card, and `/report/:week` shows the calm empty state.
4. A week with lit marks but no eligible moment gives `kind: 'quiet'` with all three cards present, a
   `moment.both-day` or `moment.calm` line, and a `plain` number line.
5. Moment selection: a raft weight-1 item beats a solo weight-2 item; a solo weight-1 item with no partner
   reaction is never chosen; a solo item the partner reacted to is eligible; a gated item is never chosen; an id
   in `history.moments` is never chosen.
6. Number selection: a source that crossed a round number wins with variant `past` and the right `{r}`; the
   number shown is always the total; with nothing moved the pick rotates away from the last three sources; the
   first report (no `prevNumbers`) never uses `past`.
7. Suggestion selection: never repeats a `ref` from the last four reports while another exists; never repeats the
   previous class except `crate` and `day`; with no wired providers it returns an evergreen entry.
8. Privacy: for every fixture, composer output with `{actors}` removed contains no member id or name; items with
   excluded kind prefixes, excluded modules or hidden modules never appear in any card or in `modules`, even when
   the caller passes them unfiltered; the six forbidden fixtures of section 6 fail.
9. `nextDueReport`: null in the Raft's first 7 days; a stable `reportDay` for all 7 days after it; after changing
   the weekday, null until 7 days have passed since the last report; `week` ids are unique over a simulated
   three years with weekday changes.
10. The Raft Day card shows the same `n`, date and question as `/almanac/raft-days/<n>`; with `n = 12` the title reads
    "One year on the Raft"; before the first Raft Day and in solo float there is no card.
11. Raft Day side effects are idempotent: running `ensureCurrent` on both fake phones in any interleaving yields
    one document and one keepsake, and this kit makes no grant, feed item or notice for a Raft Day.
12. Welcome-back: a gap of 2 local days shows nothing; a gap of 3 and a gap of 40 show the same three card slots
    and the same gift; no string contains a count or the gap; a second return within 14 days shows cards with no
    gift row; the partner's stores contain no new document after my return except the grant's own records.
13. Keeping from both phones gives one keepsake card whose `data.reactions` holds both reactions after each
    partner reacts; "In the Logbook" replaces the button on both phones.
14. Offline on report day: a provisional report renders with the "At sea" chip; tapping "Keep in the Logbook"
    stores `recap.pendingKeep`; on reconnect the stored report wins and the keep is carried out.
15. The `report.ready` notice appears in both members' bottles, is resolved for me only when I reach the end
    panel, and no second notice is written when both phones compose.
16. Home: the report card has id `report:{week}` and priority 90, disappears for me after I open the report and
    stays for the partner; the Raft Day card has priority 95.
17. All strings pass `lintCopy`; notice titles pass in nudge mode; no screen shows a countdown, a week number, or
    a spinner while syncing.
18. Works at 360 px in both themes, with reduced motion, and at 200% text.
19. **Two-phone scenario** (`e2e.play.mjs`, using the dev clock in section 11): new Raft, A and B each stamp a day
    and react to one Wake item; both clocks move 8 days. Both homes show three welcome-back cards and a gift row
    (the gap is 8 days for each); A opens the gift, sees the reward chips, taps "Got it". A's home shows "This
    week's Tide Report is in"; A steps through three cards and leaves a heart; B opens `/report`, sees the same
    three titles and lines as A (compared as text) and A's heart; B taps "Keep in the Logbook"; A's screen shows
    "In the Logbook" within 2 seconds; the Logbook holds exactly one Tide Report card. Then B's clock alone moves
    4 more days: B's home shows three welcome-back cards with no gift row (inside 14 days) and no number
    anywhere in them; A's home shows no welcome-back slot and nothing about B's return.

---

## 11. Build notes

**Size**: M, about 1,350 lines including tests, plus about 220 lines of strings.

| File | Contents | Lines |
|---|---|---|
| `index.ts` | public exports only | 30 |
| `config.ts`, `types.ts` | section 4.11, section 3.1 | 150 |
| `strings.ts`, `keepsakes.ts` | section 6 banks; the two Keystones | 200 |
| `logic/hash.ts`, `logic/dates.ts` | `hash32`, ranking, `addDays`, `dayDiff`, `weekdayOf`, `nextDueReport`, `previousRaftDay` | 130 |
| `logic/privacy.ts` | `isReportable`, gated derivation, the output scan used by tests | 60 |
| `logic/compose.ts` | `scoreMoment`, `pickNumber`, `pickSuggestion`, `composeReport`, `weekHasActivity`, `fillCard`, `toKeepsake` | 260 |
| `logic/raftday.ts`, `logic/ashore.ts`, `logic/firstSeason.ts` | the other three composers | 190 |
| `platform.ts`, `sources.ts` | SDK adapter and fake; facade adapter and input gathering | 200 |
| `store.ts` | `ensureCurrent`, keep, react, opened, settings, ashore state, wiring registry | 230 |
| `shell.ts`, `defaults.ts` | shell extension (routes, blocks); facade defaults | 60 |
| `dev/demo.html`, `dev/demo.tsx` | standalone demo page on the fake platform (PLATFORM 16.5) | 60 |
| `hooks.ts` | section 3.3, `recapSystemCards` | 120 |
| `ui/TideReportScreen.tsx`, `ui/ReportCardView.tsx`, `ui/Scenes.tsx` | index, reveal, stack, scenes, lit shells | 330 |
| `ui/RaftDayCard.tsx`, `ui/AshoreCards.tsx`, `ui/ReportDaySetting.tsx`, `ui/RecapHost.tsx`, `ui/*HomeCard.tsx` | the rest (each block file default-exports its component) | 250 |
| `*.test.ts`, `copy.lint.test.ts`, `e2e.play.mjs`, `README.md` | below | 420 |

**Pure units that need unit tests**: `hash32`; `dates` (weekday, month ends, leap February, year boundaries,
ISO week ids at the turn of the year); `nextDueReport`; `isReportable`; `scoreMoment`;
`pickNumber`; `pickSuggestion`; `composeReport` (determinism under permutation, quiet, full, single-member Raft,
400-item cap); `weekHasActivity`; `composeRaftDay` (row omission, year title);
`composeAshore` (every fallback); `composeFirstSeason`; `fillCard`; `toKeepsake`; the privacy scan over every
fixture. Store tests on `createFakePlatform()`: two-phone create race, offline provisional then conflict, soft
skip replaced inside 48 hours and frozen after, Raft Day effect repair, gift cooldown, keep idempotency.

**Dev clock for the two-phone run.** In dev builds only (`import.meta.env.DEV`), `platform.ts` exposes
`window.__recapDev = { shiftClock(ms), run() }`: `shiftClock` adds an offset to this kit's view of `now()` and
`localDay`, `run` calls `ensureCurrent`. Nothing of it exists in a production build. The e2e creates real
activity through the real facades (`stampDay`, `feed.post`, `feed.react`).

**Requests to other owners** (file each as `docs/requests/meta-recap--<topic>.md`; work around as noted until
answered):

1. `meta-notify`: persist `gated: true` on a feed document when the post carried `share`, and expose it on
   `FeedItem`. Workaround: the prefix rule in 4.9.
2. Answered: `fetchDayRecords(from, to)` of `@/core/days` carries the marks.
3. Answered: `saveCard` is keyed by `(kind, id)` and merges a changed `data`; `KeepsakeCardView` shows
   `data.reactions`. Cards keep to the Logbook's limits: title 48, at most 6 lines of 96 characters.
4. `meta-notify` and `meta-push`: `digestHeadlineKinds = ['report.ready', 'raftday.today', 'recap.first-season']`
   (`raftday.today` is sent by `meta-seasons`);
   when the bottle holds one, the day's digest push takes that notice's title (newest wins).
5. Answered: `meta-economy` has `milestone.welcome-back` (15 Shells), `milestone.first-season` (5 Pearls) and the
   unlock id `meta.first-season` (L20 / day 90; `meta.first-season-keepsake` resolves to it).
6. `meta-home`: confirm whether cards and the welcome-back slot come from the `home.cards` and `home.top` shell
   slots or from `configureHome`; this kit supports both and must use exactly one. `meta-onboarding`: contribute a
   headless block to `meta-recap.sources` (3.5). Workaround: without it the `crate` class is empty.
7. `us` domain (optional): `bumpStat('meta.pairs.question', 1, { for: 'raft' })` when a question has both answers (it
   feeds the `questions` number); and a function returning the prompt text of one kept question from a time window, at
   depth levels that may be quoted. Without it the Raft Day row is omitted.

**Risks**

- *Two phones, two caches.* Handled by create-once documents; the visible cost is a rare swap from a provisional
  report to the stored one. Keep the provisional path small and well tested.
- *Dependence on kits built in the same wave.* Everything external sits behind `sources.ts` and wiring, with
  defaults that degrade to fewer candidates, never to an error.
- *Tone drift.* The number and ashore cards are one careless string away from a guilt screen. The forbidden
  fixtures and the privacy scan are the guard; do not weaken them.
- *The welcome-back gift as a faucet.* Fixed size, 14-day cooldown, far below a day's ordinary earnings; economy
  can set it to zero in config without code changes.
- *Feed retention.* Weight-1 items are pruned after 90 days; cards store their own lines, and First Season looks
  back at most 90 days for games.

**v1** (must ship): weekly Tide Report with the three cards, skip and quiet handling, report day and weekly
switch, keep as keepsake with both reactions, Raft Day card with automatic keepsake, ashore cards with
the gift, First Season Together, home cards, notices, feed moments, stats, keystones, all tests above.

**Later**: yearly "our year on the Raft"; sharing a card as an image through the share sheet (canvas render and
`blobs`); couple-written captions on kept cards; answering the Raft Day question in place; a live "reading together" touch when both partners have the same report open; an un-keep button on the
report; a sweep that rewrites kept cards after a rename; choosing the hour a report washes up.

---

## 12. Changes (after review against PLATFORM.md section 16 and the code so far)

For an engineer who has already started. "(code)" marks what the current code still does differently.

1. (code) **Raft Day has one owner, the Almanac.** Two kits had specified the same date, question bank, 3-Pearl grant,
   notice and feed line, so a couple would have met two different questions and two notices on the same day. Remove
   from this kit: the `milestone.raft-day` grant (it now pays only for `meta-seasons`), the `recap.raft-day` notice and
   feed post, the Pearl chips, `questions.ts`, `latestRaftDay`, `usePairedAt` and `offerPairedAt`. Date, *n* and
   question come from `useRaftDay()` of `@/core/almanac`. The document, card, home tile, keepsake and the
   `meta-recap.raftdays` counter stay.
2. (code) The hook `useRaftDay` is now `useRaftDayCard`, so nobody imports the wrong one.
3. (code) `RaftDayInput` takes `question` and loses `usedQuestionIds`.
4. **Sources as coded**: `rounds` from `meta.together`, Paw Holds from `usePawHold().holds`, marks from
   `fetchDayRecords`. `questions` stays reserved until something bumps it.
5. **Keystone ids** start with the module id, tiers of Month by Month are 1 / 3 / 12, as coded (rules K1 and K4).
6. **Digest headline kinds**: `raftday.today` replaces `recap.raft-day`.
7. (code) `RECAP_CONFIG.raftDay.rewardKey` is gone.
