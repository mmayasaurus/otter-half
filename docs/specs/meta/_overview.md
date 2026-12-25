# Meta domain overview — cross-cutting systems

Domain prefix: `meta-`. Scope: economy and progression, together-rhythm, home dashboard, feature hub, onboarding
and pairing, notifications and web push, settings and privacy, achievements and collections, tone of voice, the
seasonal calendar, and recaps.

Read with `docs/BRIEF.md` (binding) and the two research notes `docs/research/meta--engagement-loops.md` and
`docs/research/meta--pwa-capabilities.md`. Where this file and a research note disagree, this file wins; where this
file and the brief disagree, the brief wins.

All twelve modules here are **kits**: they are specs for the platform team, not routed feature modules. Several of
them carry screens, but those screens are mounted by the app shell at shell routes (`/`, `/hub`, `/inbox`, ...),
never at `/f/<module-id>`.

---

## 1. Vision

The meta domain is the water every other domain floats on. A couple should feel four things without ever reading
a rule:

1. **One place that knows what is waiting for me.** Open the app, see both otters, see what my partner left, see
   the two or three things worth doing today, and see a clear end to the day.
2. **Everything we do counts, and nothing we skip costs.** Lists ticked, games finished, goals met and notes sent
   all feed one small economy. Absence is neutral: nothing decays, expires, resets or names a culprit.
3. **Together glows.** Solo play always pays. Doing a thing as a pair adds Pearls, and Pearls only ever mean
   "we did that together".
4. **It is ours, and it stays ours.** No accounts, no ads, no surveillance of one partner by the other, a way back
   in if a phone is lost, and a file with everything in it whenever the couple wants one.

The design horizon is years, not weeks. So every counter only goes up, every seasonal thing comes back, the level
curve never caps, and the sinks never run dry.

---

## 2. Decisions this overview settles

These were open in research. They are now fixed for every spec in every domain.

| # | Decision | Why |
|---|---|---|
| D1 | **Shells are per partner; Pearls and Bond belong to the Raft.** No conversion in either direction. | Autonomy for each partner, gifting means something, and Pearls keep their meaning. |
| D2 | **v1 ships no breakable counter.** The rhythm is lifetime **Together Days** plus the rolling 7-day **Tide Chart**. The "current run" display, kelp anchors and rest days are deferred. | In a two-person app a broken streak has a culprit. |
| D3 | **Pearls pay on completed pairs, not on same-day coincidence.** A pair is two halves (one per partner) with the same `pairId`; it pays when the second half lands, on the day it lands. Only the both-in day itself is date-bound. | Async couples and long-distance couples must never wait on midnight. |
| D4 | **A member's day is their own local date with a 04:00 rollover.** A both-in day for date label D needs a stamp labelled D from each partner, each in their own time zone. | Late nights count for the day they feel like; time zones never penalise. |
| D5 | **Caps and idempotency are enforced inside the economy engine on the client**, with deterministic grant ids and atomic increments. No anti-cheat beyond server time. | Private two-person app; there is no per-feature backend. |
| D6 | **Other domains reach these kits only through `@/core/*` facades** (section 4). A feature never imports `src/kits/meta-*` directly. | The module boundary in the brief: features import the platform and their own domain's kits. |
| D7 | **Pairing is a typed 6-character tide code entered inside the installed app.** Link and QR are conveniences that carry the same code. | The installed iOS app has storage separate from Safari. |
| D8 | **The inbox and the home "Waiting for you" tray are complete without push.** Push is an optional layer (`meta-push`). | iOS push needs a Home Screen install and a tap; many people will say no. |
| D9 | **Features request reward keys, never amounts.** All numbers live in one config file in `meta-economy`. | Tuning without touching features. |
| D10 | **Utilities and games are never locked.** The unlock ladder paces decor, story and cosmetics only, with "level OR day, whichever comes first". | Never gate usefulness; never starve a light couple. |
| D11 | **Reward silence.** Conflict and repair tools, private journals and anything a member marks private emit no Shells, no feed post, no stats visible to the partner. | Never pay people for arguing well; never leak private effort. |
| D12 | **No class-D notifications exist in the type system.** There is no API to send "your partner is waiting", "your otter is sad" or "you are about to lose". | The safest guilt notification is the one that cannot be written. |

---

## 3. Lineup

| id | Title | Kind | One-line pitch | Size | Pri | Deps |
|---|---|---|---|---|---|---|
| `meta-voice` | Otter Voice — tone guide and copy kit | kit | The way the app talks: warm, witty, no-fault; plus tiny string helpers and a copy lint every module runs. | S | 1 | — |
| `meta-economy` | Tideworks — Shells, Pearls and Bond | kit | One config, one engine: reward keys in, capped and idempotent grants out, a level curve that never ends, and sinks that never run dry. | L | 1 | `meta-voice` |
| `meta-rhythm` | Tide Chart — Together Days and gentle rituals | kit | Local days, both-in days, the seven-shell Tide Chart, the daily Paw Hold, the weekly Tide Goal, away mode and "all tucked in". | L | 1 | `meta-voice`, `meta-economy` |
| `meta-notify` | Bottle Post and the Wake — inbox, feed and routing | kit | One call tells the partner; the router picks toast, inbox or push. Also owns the shared activity feed. | L | 1 | `meta-voice` |
| `meta-hub` | The Compass — feature registry, hub and arcade browser | kit | Every module describes itself once; the hub turns that into shelves, search, "what can we play right now" and pillar pages. | M | 1 | `meta-voice`, `meta-economy` |
| `meta-home` | The Float — home dashboard | kit | Both otters, quick touches, what is waiting, today's small set, the Tide Chart, cards from every domain, and a visible end of day. | L | 1 | `meta-voice`, `meta-economy`, `meta-rhythm`, `meta-notify`, `meta-hub` |
| `meta-onboarding` | Launch Day — install, pairing and the first week | kit | Ninety seconds to an invite, sixty to a first shared moment, then seven moving-in crates instead of a tutorial. | L | 1 | `meta-voice`, `meta-economy`, `meta-rhythm`, `meta-notify`, `meta-hub` |
| `meta-settings` | The Locker — settings, privacy, recovery and export | kit | Everything adjustable in one place, a plain map of what the partner can see, two-key switches, a way back aboard, and "export our Raft". | L | 2 | `meta-voice`, `meta-rhythm`, `meta-notify` |
| `meta-keepsakes` | The Logbook — Keystones, collections and keepsakes | kit | A framework for achievements and collection sets that any domain can fill, with a journal the couple reads for years. | L | 2 | `meta-voice`, `meta-economy` |
| `meta-seasons` | The Almanac — seasons, paths and special days | kit | A hemisphere-aware year: four evergreen season paths, small tides, moon tides, Raft Day and the couple's own days, exposed as tags every domain can theme on. | L | 2 | `meta-voice`, `meta-economy`, `meta-rhythm` |
| `meta-push` | Tide Signal — web push transport and permission | kit | Worker-side VAPID and encryption, presence-aware delivery, budgets and quiet hours, the permission moment and the icon badge. | M | 2 | `meta-voice`, `meta-notify` |
| `meta-recap` | Tide Report — weekly recap, Raft Day and welcome-back | kit | Three warm cards a week, a keepsake each month, and a gentle "while you were ashore" after any absence. | M | 3 | `meta-voice`, `meta-economy`, `meta-rhythm`, `meta-notify`, `meta-keepsakes` |

---

## 4. How other domains reach these kits

Each kit lives in `src/kits/<module-id>/`. The platform team re-exports the public face of each kit as a stable
`@/core/*` facade. Feature modules in every domain import the facade.

| Facade | Implemented by | Used by features for |
|---|---|---|
| `@/core/copy` | `meta-voice` | shared labels, plural and name helpers, stable line variety, copy lint in tests |
| `@/core/rewards` | `meta-economy` | `grant`, `pairHalf`, `spend`, wallet and Bond hooks, reward chips |
| `@/core/days` | `meta-rhythm` | `localDay`, `stampDay`, gentle tallies, Tide Chart and Paw Hold components |
| `@/core/notify` | `meta-notify` | `send`, `resolve`, toasts, delivery stamp |
| `@/core/feed` | `meta-notify` | `post`, reactions, feed hook |
| `@/core/registry` | `meta-hub` | `defineFeature` (the manifest each module exports) |
| `@/core/keepsakes` | `meta-keepsakes` | `defineKeystones`, `defineSet`, `collect`, `saveCard` |
| `@/core/almanac` | `meta-seasons` | `useAlmanac`, `isActive`, `seasonalPick` |
| `@/core/consent` | `meta-settings` | `useMutualSwitch`, share levels, `registerSettingsSection` |

Shell routes proposed for the shell owner:

| Route | Screen | Kit |
|---|---|---|
| `/` | Home ("the Float") | `meta-home` |
| `/hub`, `/hub/:pillar` | Hub and pillar pages; `/hub/play` is the arcade browser | `meta-hub` |
| `/inbox` | Bottle Post | `meta-notify` |
| `/wake` | Full activity feed | `meta-notify` |
| `/purse` | Wallet, ledger, Lantern Coast | `meta-economy` |
| `/logbook/*` | Keystones, collections, keepsakes, numbers | `meta-keepsakes` |
| `/almanac/*` | Year view, season paths, your days | `meta-seasons` |
| `/report/*` | Tide Report, Raft Day card | `meta-recap` |
| `/settings/*` | The Locker | `meta-settings` |
| `/install`, `/welcome/*`, `/join` | Install coach, first run, code entry | `meta-onboarding` |

Bottom tab bar proposal: **Float** (home) · **Cove** (pet main screen) · **Together** (`/hub/together`) ·
**Play** (`/hub/play`) · **Adventure** (rpg main screen).

---

## 5. Shared concepts, state and owners

| Concept | What it is | Owner | Stored in |
|---|---|---|---|
| Reward key | A named kind of rewardable moment (`play.finish`, `care.goal`, ...). | `meta-economy` | config file |
| Grant | One idempotent payout. Id = hash of scope, key, local day, source id. | `meta-economy` | `meta-economy.grants/{grantId}` |
| Shell wallet | Per-member balance. | `meta-economy` | `meta-economy.wallets/{memberId}` |
| Pearl purse | Raft balance. | `meta-economy` | `meta-economy.purse/raft` |
| Bond | Raft XP and level. Never decreases, never capped. | `meta-economy` | `meta-economy.bond/raft` |
| Day tally | Per-scope, per-day counters used for caps. | `meta-economy` | `meta-economy.tally/{scope}:{dayKey}` |
| Ledger entry | A spend, gift or undo. | `meta-economy` | `meta-economy.ledger/{id}` |
| Unlock | A paced content gate with a "level OR day" rule. | `meta-economy` | config + `meta-economy.unlocks/raft` |
| Pair | Two halves with one `pairId`; pays Pearls when complete. | `meta-economy` | `meta-economy.pairs/{pairId}` |
| DayKey | Member-local date label, 04:00 rollover. | `meta-rhythm` | derived from server time + member time zone |
| Day stamp | "This member did one meaningful thing on this day." | `meta-rhythm` | `meta-rhythm.days/{dayKey}` |
| Both-in day | A day with a stamp from each partner. | `meta-rhythm` | same doc, flag set once |
| Together Days | Lifetime count of both-in days. | `meta-rhythm` | `meta-rhythm.state/raft` |
| Paw Hold | The daily two-second together ritual. | `meta-rhythm` | `meta-rhythm.days/{dayKey}.pawHold` |
| Tide Goal | Weekly pooled goal with three tiers. | `meta-rhythm` | `meta-rhythm.weeks/{isoWeek}` |
| Ashore | Away mode, one tap, no reason asked. | `meta-rhythm` | `meta-rhythm.away/{memberId}` |
| Pace | Light / Regular / Lots, private to the member. | `meta-rhythm` | `meta-rhythm.pace/{memberId}` (private) |
| Tucked in | The explicit end of a member's day. | `meta-rhythm` | derived + `meta-rhythm.days/{dayKey}.tucked` |
| Notice | A directed item for one member, with a class and a deep link. | `meta-notify` | `meta-notify.inbox/{id}` |
| Waiting item | A notice that needs an action (turn, reveal, gift to open). | `meta-notify` | notice with `actionable: true` |
| Feed moment | A shared, passive line in the Wake. | `meta-notify` | `meta-notify.feed/{id}` |
| Notification prefs | Classes, digest time, quiet hours, quiet tide. | `meta-notify` | `meta-notify.prefs/{memberId}` (private) |
| Push subscription | Per device, per member. | `meta-push` | D1 `push_subscriptions` |
| Feature manifest | A module's self-description. | `meta-hub` | code (`manifest.ts` in each module) |
| Today item | A manifest-provided daily ritual chip. | `meta-hub` (type), `meta-home` (render) | derived |
| Home card | A manifest-provided card for the home carousel. | `meta-hub` (type), `meta-home` (render) | derived |
| Quick touch | A one-tap hello to the partner (chirp, coo, chuckle, whistle). | `meta-home` | channel message or notice |
| Keystone | An achievement with visible progress and up to three tiers. | `meta-keepsakes` | `meta-keepsakes.keystones/{id}` |
| Collection set | 6 to 8 items with duplicate protection. | `meta-keepsakes` | `meta-keepsakes.items/{itemId}` |
| Keepsake card | A saved recap, Raft Day or milestone card. | `meta-keepsakes` | `meta-keepsakes.cards/{id}` |
| Season, event, path | The calendar and its evergreen 28-step paths. | `meta-seasons` | config + `meta-seasons.paths/{pathId}` |
| Your days | Up to six couple-chosen dates. | `meta-seasons` | `meta-seasons.yourdays/{id}` |
| Mutual switch | A two-key opt-in (spicy tier, holiday packs). | `meta-settings` | `meta-settings.consent/{switchId}` |
| Share level | Private / summary / full, per topic, per member. | `meta-settings` | `meta-settings.privacy/{memberId}` |
| Journey | First-week crates and the build-the-Raft planks. | `meta-onboarding` | `meta-onboarding.journey/raft` |
| Welcome basket | Things A prepares for B during the invite gap. | `meta-onboarding` | `meta-onboarding.basket/{id}` (private until opened) |
| Tide Report | A composed weekly recap. | `meta-recap` | `meta-recap.reports/{isoWeek}` |

Types assumed from the platform core: `MemberId`, `RaftId`, `DeepLink` (an in-app path string), `IconSpec`,
server time, synced documents with set / merge / increment / delete / compare-and-set, private documents,
realtime channel, presence, per-feature stats.

---

## 6. Public API sketches

Signatures are the contract between kits. Spec writers may add to them; changing one needs a note in this file.

### 6.1 `meta-voice` → `@/core/copy`

```ts
export type Tone = 'warm' | 'playful' | 'plain' | 'calm'; // calm: repair and hard-day screens, no puns, no confetti

export interface Names { me: string; partner: string | null; raft: string }
export function useNames(): Names;                       // partner is null during solo float

export function plural(n: number, one: string, many: string): string;
export function joinList(items: readonly string[]): string;            // "a, b and c"
export function pick<T>(variants: readonly T[], seed: string): T;      // stable variety, never Math.random
export function say(key: LineKey, vars?: Record<string, string | number>): string; // shared line bank
export function dateLabel(d: DayKey | Date, style?: 'short' | 'long' | 'soft'): string; // "Friday", never "in 03:12:44"

export const LABEL: Readonly<{
  notNow: string; done: string; undo: string; save: string; skip: string;
  tryAgain: string; gotIt: string; maybe: string; close: string;
}>;

export type CopyRule =
  | 'guilt' | 'blame-partner' | 'streak-shame' | 'gendered' | 'clinical'
  | 'countdown' | 'shouting' | 'confirmshame' | 'surveillance';
export interface CopyIssue { key: string; rule: CopyRule; excerpt: string }
export function lintCopy(strings: Record<string, string>, opts?: { nudge?: boolean }): CopyIssue[];
```

Convention for every module in every domain: user-facing strings live in `strings.ts` as a flat record, and the
shared test `copy.lint.test.ts` runs `lintCopy` over all of them.

### 6.2 `meta-economy` → `@/core/rewards`

```ts
export type RewardKey =
  | 'care.checkin' | 'care.goal' | 'care.energised'
  | 'ritual.question' | 'ritual.note' | 'ritual.memory'
  | 'play.finish' | 'play.win' | 'play.best'
  | 'tool.use' | 'quest.scene' | 'first.try'
  | `milestone.${string}`;                       // one-off, uncapped, defined in config
export type PairKey = 'pair.day' | 'pair.pawhold' | 'pair.question' | 'pair.play' | 'pair.crate';

export interface GrantRequest {
  key: RewardKey;
  moduleId: string;
  sourceId: string;            // match id, goal id + day, list item id ... makes the grant idempotent
  memberId?: MemberId;         // default: me
  quiet?: boolean;             // no chips, no ceremony (still granted)
}
export interface RewardReceipt {
  grantId: string;
  shells: number; pearls: number; bondXp: number;   // what was actually paid after caps
  duplicate: boolean;          // this exact grant already existed
  resting: boolean;            // a cap was reached: UI says "resting until morning"
  levelUp?: { from: number; to: number };
}
export interface SpendRequest {
  currency: 'shells' | 'pearls'; amount: number;
  itemRef: string; moduleId: string; giftTo?: MemberId; note?: string;
}
export type SpendResult =
  | { ok: true; ledgerId: string; undoUntil: number }
  | { ok: false; reason: 'insufficient' | 'ask-first-pending' | 'offline' };

export const rewards: {
  grant(req: GrantRequest): Promise<RewardReceipt>;
  pairHalf(req: { key: PairKey; pairId: string; moduleId: string }): Promise<RewardReceipt>;
  spend(req: SpendRequest): Promise<SpendResult>;
  undoSpend(ledgerId: string): Promise<boolean>;                // within 10 minutes
  preview(key: RewardKey | PairKey): { shells: number; pearls: number; bondXp: number; leftToday: number };
};

export function useWallet(): { shells: number; pearls: number; resting: boolean };
export function useBond(): { level: number; xp: number; intoLevel: number; forNext: number };
export function xpForNext(level: number): number;               // 50 + 25n + n^2
export function levelForXp(xp: number): number;

export type UnlockId = string;                                  // e.g. 'pet.shop.pearl', 'meta.lantern-coast'
export function useUnlock(id: UnlockId): { open: boolean; rule: { level: number; day: number }; openedAt?: number };

// components
export function WalletChip(p: { currency: 'shells' | 'pearls'; onPress?: () => void }): JSX.Element;
export function RewardChips(p: { receipt: RewardReceipt; anchor?: 'top' | 'inline' }): JSX.Element;
export function BondRing(p: { size?: number; showLevel?: boolean }): JSX.Element;
export function PriceTag(p: { currency: 'shells' | 'pearls'; amount: number }): JSX.Element; // dims if unaffordable
export function LevelUpCeremony(): JSX.Element;                 // mounted once by the shell
export function PurseScreen(): JSX.Element;                     // route /purse
```

### 6.3 `meta-rhythm` → `@/core/days`

```ts
export type DayKey = string;                                    // 'YYYY-MM-DD', member-local, 04:00 rollover
export function localDay(memberId?: MemberId, atMs?: number): DayKey;
export function useLocalDay(): DayKey;                          // re-renders at rollover
export function isoWeekOf(day: DayKey): string;                 // 'YYYY-Www'

export type StampKind = 'care' | 'ritual' | 'play' | 'tool' | 'quest';
export function stampDay(kind: StampKind, moduleId: string): Promise<void>;  // idempotent per member per day

export type DayMark = 'both' | 'one' | 'none' | 'ashore';
export function useTideChart(): { days: { day: DayKey; mark: DayMark }[]; togetherDays: number };

export function usePawHold(): {
  mine: boolean; theirs: boolean; complete: boolean;
  live: boolean;                                                // both pressing right now
  press(): Promise<void>;
};
export function useTideGoal(): { week: string; points: number; tiers: readonly [number, number, number]; reached: 0 | 1 | 2 | 3 };
export function useAshore(memberId?: MemberId): { ashore: boolean; until?: DayKey; set(days: number | null): Promise<void> };
export type Pace = 'light' | 'regular' | 'lots';
export function usePace(): [Pace, (p: Pace) => void];
export function useTuckedIn(): { tuckedIn: boolean; tuckIn(): Promise<void> };

// For any feature that wants "how often have we done this" without a breakable streak.
export interface GentleTally { total: number; daysTakenPart: number; last7: DayMark[]; bump(n?: number): Promise<void> }
export function useTally(scope: string, who?: 'me' | 'raft'): GentleTally;

// components
export function TideChart(p: { compact?: boolean }): JSX.Element;
export function TogetherDays(p: { size?: 'sm' | 'lg' }): JSX.Element;
export function PawHoldPad(p: { size?: number }): JSX.Element;
export function TideGoalCard(): JSX.Element;
export function AshoreBadge(p: { memberId: MemberId }): JSX.Element;
```

### 6.4 `meta-notify` → `@/core/notify` and `@/core/feed`

```ts
export type NoticeClass = 'partner' | 'turn' | 'app';           // A, B, C. There is no class D.
export interface NoticeInput {
  to: MemberId | 'partner';
  cls: NoticeClass;
  kind: string;                 // 'match.turn', 'note.new', 'gift.arrived', 'question.reveal' ...
  moduleId: string;
  title: string; body?: string; // already-written copy; must pass lintCopy({ nudge: true })
  link: DeepLink;
  tag?: string;                 // collapses repeats: five moves in one match are one item
  actionable?: boolean;         // shows in the Waiting tray until resolved
  sealed?: boolean;             // lock screen and toast say only "a bottle washed up"
}
export interface Notice extends NoticeInput { id: string; at: number; readAt?: number; resolvedAt?: number }

export const notify: {
  send(n: NoticeInput): Promise<string>;
  resolve(tagOrId: string): Promise<void>;      // turn taken, answer revealed, gift opened
  toast(t: { title: string; body?: string; link?: DeepLink; icon?: IconSpec }): void;  // local only
};
export function useInbox(): { items: Notice[]; waiting: Notice[]; unread: number; markRead(id: string): void };
export function useQuietTide(): { until: number | null; set(hours: 1 | 4 | 24 | null): void };

export interface FeedPost {
  kind: string; moduleId: string;
  line: string;                 // one sentence, past tense, "we" or a name; passes lintCopy
  actors: MemberId[] | 'raft';
  icon?: IconSpec; link?: DeepLink;
  weight?: 1 | 2 | 3;           // 3 = milestone, pinned for the day
  dedupeKey?: string;           // same key within a day merges ("played 4 rounds of ...")
}
export interface FeedItem extends FeedPost { id: string; at: number; reactions: Record<MemberId, ReactionId> }
export type ReactionId = 'heart' | 'laugh' | 'wow' | 'proud' | 'hug';
export const feed: { post(p: FeedPost): Promise<void>; react(id: string, r: ReactionId | null): Promise<void> };
export function useFeed(opts?: { days?: number; limit?: number }): FeedItem[];

// components
export function InboxScreen(): JSX.Element;                     // route /inbox
export function WaitingTray(p: { max?: number }): JSX.Element;
export function WakeFeed(p: { days?: number; limit?: number }): JSX.Element;
export function BottleCard(): JSX.Element;                      // today's bundled class-C news
export function ToastHost(): JSX.Element;                       // mounted once by the shell
export function DeliveryStamp(p: { state: 'sending' | 'on-raft' | 'on-their-device' }): JSX.Element;
```

### 6.5 `meta-push` (internal; used by `meta-notify`, `meta-settings`, `meta-onboarding`)

```ts
export type PushState =
  | 'unsupported' | 'needs-install' | 'not-asked' | 'denied' | 'subscribed' | 'lapsed';
export function usePush(): {
  state: PushState;
  ask(): Promise<PushState>;                    // must be called inside a tap handler
  disable(): Promise<void>;
  healthCheck(): Promise<void>;                 // on every app open: re-subscribe if lapsed
};
export function setBadge(count: number): void;  // waiting-from-partner count only; no-op where unsupported
export function PushExplainerSheet(p: { moment: 'first-turn' | 'paired' | 'settings'; onDone(s: PushState): void }): JSX.Element;

// Worker side (worker/src/push/*)
export interface PushPayload {
  web_push: 8030;
  notification: { title: string; body?: string; navigate: string; tag?: string };
  app_badge?: number;
}
export type Delivery = 'toast' | 'push-now' | 'hold-until' | 'inbox-only';
export function decide(n: Notice, r: RecipientState, nowMs: number): { how: Delivery; at?: number };
export function sendPush(sub: PushSubRow, payload: PushPayload, o: { ttl: number; topic?: string; urgency?: 'low' | 'normal' | 'high' }): Promise<200 | 201 | 404 | 410 | 413 | 429 | number>;
```

### 6.6 `meta-hub` → `@/core/registry`

```ts
export type Pillar = 'cove' | 'together' | 'play' | 'adventure';
export type TwoPlayerModel = 'coop' | 'versus' | 'async-turns' | 'realtime' | 'shared-state' | 'same-room';
export type ShelfId =
  | 'word' | 'puzzle' | 'arcade' | 'board' | 'cards' | 'dice' | 'party' | 'quiz' | 'creative'
  | 'talk' | 'plan' | 'remember' | 'care' | 'calm' | 'adventure';

export interface FeatureManifest {
  id: string;                       // module id
  title: string; tagline: string;   // tagline <= 60 chars
  pillar: Pillar; shelf: ShelfId; icon: IconSpec;
  models: TwoPlayerModel[];
  minutes: [min: number, max: number];
  soloPlay: 'full' | 'stand-in' | 'prepare';   // how it stays fun alone; every module must pick one
  offlineSolo: boolean;
  addedIn: string;                  // app version, drives the "new" dot
  tags?: string[]; searchTerms?: string[];
  contentTier?: 'pg13' | 'spicy';   // spicy shows only when the mutual switch is on
  todayItem?: () => TodayItem | null;          // a hook
  homeCard?: () => HomeCard | null;            // a hook
  quickActions?: QuickAction[];
  settingsSection?: () => SettingsSection | null;
}
export function defineFeature(m: FeatureManifest): FeatureManifest;

export interface TodayItem { id: string; label: string; icon: IconSpec; state: 'open' | 'done' | 'saved-for-partner'; link: DeepLink; order: number }
export interface HomeCard { id: string; priority: number; dismissible?: boolean; render(): JSX.Element }
export interface QuickAction { id: string; label: string; icon: IconSpec; link: DeepLink }

export function useFeatures(f?: { pillar?: Pillar; shelf?: ShelfId; model?: TwoPlayerModel; maxMinutes?: number; query?: string }): FeatureManifest[];
export function useFavorites(): { ids: string[]; toggle(id: string): void; ours: string[] };  // ours = pinned by both
export function useRecents(): string[];                           // private to the member
export function suggest(ctx: { partnerHere: boolean; minutes?: number; seed: string }): FeatureManifest[];

export function HubScreen(): JSX.Element;                         // route /hub
export function PillarPage(p: { pillar: Pillar }): JSX.Element;   // /hub/:pillar ('play' = arcade browser)
export function FeatureTile(p: { id: string; size?: 'sm' | 'md' | 'lg' }): JSX.Element;
export function FeatureSheet(p: { id: string }): JSX.Element;     // details, invite partner, records
```

### 6.7 `meta-home` (shell-mounted)

```ts
export function HomeScreen(): JSX.Element;                        // route /
export type TouchId = 'chirp' | 'coo' | 'chuckle' | 'whistle';
export function sendTouch(id: TouchId): Promise<void>;            // live over the channel if partner is here, else a notice
export function OtterPair(p: { onTapMine(): void; onTapTheirs(): void }): JSX.Element;
export function TodayRow(): JSX.Element;
export function QuickDock(): JSX.Element;
export function TouchWheel(p: { open: boolean; onClose(): void }): JSX.Element;
```

### 6.8 `meta-onboarding` (shell-mounted)

```ts
export type PairState = 'no-raft' | 'solo-float' | 'awaiting-confirm' | 'paired';
export function usePairing(): {
  state: PairState;
  code?: string;                                 // 6 chars, shown as 3 + 3
  regenerate(): Promise<string>;                 // old code dies
  join(code: string): Promise<{ ok: true } | { ok: false; reason: 'unknown' | 'expired' | 'full' | 'offline' }>;
  confirmPartner(isMyPerson: boolean): Promise<void>;
};
export interface Crate { day: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7; id: string; title: string; link: DeepLink; openedBy: MemberId[] }
export function useJourney(): { crates: Crate[]; open(id: string): Promise<void>; openAll(): Promise<void>; planks: Plank[] };
export interface Plank { id: 'installed' | 'otter' | 'nudges' | 'first-touch' | 'raft-key'; mine: boolean; theirs: boolean }

export function WelcomeFlow(): JSX.Element;      // /welcome/*
export function InstallCoach(): JSX.Element;     // /install
export function JoinScreen(): JSX.Element;       // /join
export function InviteChip(): JSX.Element;       // calm home chip while solo floating
export function CratesCard(): JSX.Element;       // home card, first week
export function PlanksCard(): JSX.Element;       // home card until complete
```

### 6.9 `meta-settings` → `@/core/consent`

```ts
export type MutualSwitchId = 'tier.spicy' | 'packs.holidays' | `custom.${string}`;
export function useMutualSwitch(id: MutualSwitchId): {
  mine: boolean; active: boolean;               // active only when both keys are on; never exposes the partner's key
  setMine(on: boolean): Promise<void>;          // turning off takes effect at once for both
};
export type ShareLevel = 'private' | 'summary' | 'full';
export type PrivacyTopic = 'mood' | 'goals' | 'journal' | 'play' | 'presence' | 'purchases';
export function useShareLevel(topic: PrivacyTopic): [ShareLevel, (l: ShareLevel) => void];
export function partnerMaySee(topic: PrivacyTopic, owner: MemberId): ShareLevel;

export interface SettingsSection { id: string; title: string; icon: IconSpec; order: number; render(): JSX.Element }
export function registerSettingsSection(s: SettingsSection): void;

export function exportRaft(o: { photos: boolean }): Promise<{ file: Blob; name: string }>;
export function SettingsScreen(): JSX.Element;   // /settings/*
export function MutualSwitchRow(p: { id: MutualSwitchId; title: string; blurb: string }): JSX.Element;
export function WhatTheySeeMap(): JSX.Element;
export function RecoveryPanel(): JSX.Element;    // Raft key, boarding pass
export function StorageHealth(): JSX.Element;    // "tide pool"
```

### 6.10 `meta-keepsakes` → `@/core/keepsakes`

```ts
export interface KeystoneDef {
  id: string; moduleId: string; title: string; blurb: string; icon: IconSpec;
  scope: 'raft' | 'member';
  source: { stat: string } | { mirror: [roleA: string, roleB: string] };   // stat = a @/core/stats counter name
  tiers: readonly [number] | readonly [number, number] | readonly [number, number, number];
  hidden?: boolean;                               // at most 10% of all keystones
}
export function defineKeystones(defs: KeystoneDef[]): void;

export interface SetItem { id: string; name: string; icon: IconSpec; half?: 'left' | 'right' }
export interface SetDef { id: string; moduleId: string; title: string; items: SetItem[]; rewardRef?: string }
export function defineSet(def: SetDef): void;

export const keepsakes: {
  collect(setId: string, o?: { seed?: string }): Promise<{ item: SetItem; isNew: boolean; setComplete: boolean; shellsInstead?: number }>;
  trade(itemId: string, forItemId: string): Promise<boolean>;
  saveCard(card: KeepsakeCard): Promise<string>;
};
export interface KeepsakeCard { kind: string; title: string; day: DayKey; lines: string[]; art: IconSpec; data?: unknown }
export function useKeystone(id: string): { tier: 0 | 1 | 2 | 3; progress: number; next?: number };
export function useSet(id: string): { have: string[]; total: number; complete: boolean };

export function LogbookScreen(): JSX.Element;    // /logbook/*
export function KeystoneToastHost(): JSX.Element;
export function SetProgress(p: { setId: string }): JSX.Element;
export function KeepsakeCardView(p: { card: KeepsakeCard; shareable?: boolean }): JSX.Element;
```

### 6.11 `meta-seasons` → `@/core/almanac`

```ts
export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';
export type EventId = string;                     // 'tide.glimmer-nights', 'moon.low-low', 'raft-day', 'yours.<id>'
export interface AlmanacNow {
  season: SeasonId; events: EventId[]; tags: string[];           // tags: 'winter', 'night-water', 'storm', ...
  moon: 'new' | 'full' | null; raftDay: boolean; yourDays: YourDay[];
}
export interface YourDay { id: string; label: string; month: number; day: number; year?: number; kind: 'anniversary' | 'birthday' | 'custom' }
export function useAlmanac(): AlmanacNow;
export function isActive(event: EventId, day?: DayKey): boolean;
export function seasonalPick<T extends { tags?: string[] }>(pool: readonly T[], seed: string, n?: number): T[];  // floats matches up, hides nothing
export function useSeasonPath(): {
  active: PathDef; steps: number;
  claimable: number[]; claim(step: number): Promise<void>;
  shelf: PathDef[]; switchTo(pathId: string): Promise<void>;
};
export interface PathDef { id: string; season: SeasonId; title: string; steps: PathStep[] }      // 28 steps
export interface PathStep { n: number; reward: { shells?: number; pearls?: number; itemRef?: string }; headline?: boolean }

export function AlmanacScreen(): JSX.Element;     // /almanac/*
export function SeasonPathCard(): JSX.Element;    // home card
export function SeasonBadge(): JSX.Element;
export function YourDaysEditor(): JSX.Element;
```

### 6.12 `meta-recap` (shell-mounted)

```ts
export interface TideReport { week: string; moment: ReportCard; number: ReportCard; suggestion: ReportCard }
export interface ReportCard { title: string; line: string; art: IconSpec; link?: DeepLink }
export function composeReport(input: ReportInput): TideReport;    // pure, unit-tested
export function useTideReport(week?: string): TideReport | null;
export function useAshoreCards(): ReportCard[] | null;            // non-null after an absence of 3+ days
export function TideReportScreen(): JSX.Element;                  // /report/:week
export function RaftDayCard(): JSX.Element;
export function AshoreCards(): JSX.Element;
```

---

## 7. Canonical numbers

All values live in `src/kits/meta-economy/config.ts` and `src/kits/meta-notify/config.ts`. They are starting
points; tuning changes config only.

### 7.1 Shells (per partner, per local day)

| Key | Shells | Limit |
|---|---|---|
| `care.checkin` | 10 | 2 a day |
| `care.goal` | 5 | first 8 a day |
| `care.energised` | 15 | 1 a day |
| `ritual.question` | 10 | 1 a day |
| `play.finish` | 5 | games bucket: 40 a day |
| `play.win`, `play.best` | +5 | inside the games bucket |
| `tool.use`, `ritual.note`, `ritual.memory` | 2 | utility bucket: 10 a day |
| `quest.scene` | 10 | 2 a day |
| **Repeatable ceiling** | | **150 per partner per day** |
| `first.try` | 20 | once per feature per member, uncapped |
| `milestone.*` | 25 / 50 / 100 keystone tiers; 50 each per Bond level; 60 each per completed set; 40 / 60 / 100 each per Tide Goal tier | one-off, uncapped |

Starter grant: 150 Shells each at creation. Losing a versus game pays the same finish reward as winning; the win
bonus is deliberately tiny.

### 7.2 Pearls (per Raft)

| Key | Pearls | Limit |
|---|---|---|
| `pair.day` (both-in day) | 1 | 1 a day |
| `pair.pawhold` | 1 | 1 a day |
| `pair.question` | 1 | 1 a day |
| `pair.play` (co-op clear, or a versus or async match both finished) | 1 | 2 a day |
| **Repeatable ceiling** | | **4 per Raft per day** |
| `pair.crate` (same crate opened by both) | 1 | once per crate |
| Tide Goal tiers | 2 / +2 / +3 | weekly |
| Bond level-up | 5 | per level |
| Together Days milestones (10, 25, 50, 100, 200, 365, then each further 365) | 3 to 15 | one-off |
| Raft Day | 3 | monthly |
| Pairing | 5 | once |

Pearls never buy power, convenience or protection. Only shared-world things.

### 7.3 Bond

XP to go from level n to n+1 = **50 + 25n + n²**. Repeatable ceiling **200 XP per Raft per day**. Each reward key
carries its Bond XP in config (check-in 10, goal 3, both-in day 20, question 5 each + 10 when both, game together
10, game solo 4, note or memory 5, quest scene 10, Tide Goal tiers 30 / 30 / 40). Typical couple: level 5 in week
one, 10 near day 16, 20 near day 80, 30 near month seven, 50 near year two. No cap; past 50 each level is a
keepsake line plus 5 Pearls.

### 7.4 Unlock ladder (level OR day since the Raft was created)

| Rule | Opens |
|---|---|
| L3 / day 2 | Shell shop first shelf, wardrobe |
| L5 / day 7 | Pearl shelf, Weekly Tide Goal, Cove dock |
| L7 / day 10 | Expedition region 2, collection journal |
| L9 / day 18 | First season path, furniture shelf 2 |
| L10 / day 24 | Cove area 3, Keystones page revealed (tracked silently from day 0) |
| L12 / day 36 | Companion critter 1, matching-pair outfits |
| L14 / day 50 | Expedition region 3, game-table skins |
| L16 / day 65 | Cove area 4, growth-stage cosmetics |
| L18 / day 80 | Lantern Coast, companion critter 2 |
| L20 / day 90 | Lighthouse landmark, "First Season Together" keepsake |

Other domains own what sits behind each id; this domain owns the rule and the "new thing opened" moment.

### 7.5 Sinks

Price bands: small decor and stickers 30 to 80 Shells; clothing 100 to 250; furniture 200 to 600; themes and
skins 800 to 1,500; gift wrapping +10; one lantern on the Lantern Coast 500. Pearl items: pair sets 5 to 15,
Cove features 25 to 40, landmarks 60 to 100. Launch catalogs across all domains should total at least 45,000
Shells and 600 Pearls. No random-box purchases; everything is shown before buying; 10-minute undo on any spend.
Rule for every future update: one new sink for every new faucet.

### 7.6 Rhythm

Tide Goal tiers **4 / 9 / 16** points per ISO week. Points per day: each partner's day stamp = 1, both-in bonus
+1, one finished co-op or shared game +1, so at most 4 a day. Tier 1 is reachable by one partner alone (four solo
days) or by two both-in days; tier 2 by three both-in days; tier 3 by four both-in days with a game each, or six
without. The pooled total is shown; the split never is. Unfinished weeks simply end. (Research proposed 8 / 14 /
20, which one partner alone could not reach; these tiers replace it.)

Season path steps: 1 per partner stamp, +1 for a completed Paw Hold, at most 3 a day; headline reward at step 24
of 28, so about eight to twelve together days. Paths never expire.

### 7.7 Notification budget

| Class | Examples | Delivery | Budget |
|---|---|---|---|
| A `partner` | chat, love note, quick touch, gift | at once; honours quiet hours | chat unlimited; touches push at most 2 a day per sender |
| B `turn` | your move, reveal ready, scene ready | bundled, at most one push per 3 hours | 3 a day |
| C `app` | daily bottle, expedition back, Tide Report, season beat | one digest at the member's chosen time | 1 a day, 5 a week |

System pushes (B + C) are capped at 4 per person per day. Quiet hours default 21:30 to 08:00 local. Class C is
off until the member picks a time. Back-off: three unopened digests in a row halves the frequency; seven quiet
days sends one "the cove is here whenever you like", then silence.

---

## 8. How the pieces connect

### 8.1 Dependency graph (within the domain)

```
meta-voice            (no deps; everything depends on it)
meta-economy          <- voice
meta-notify           <- voice
meta-hub              <- voice, economy
meta-rhythm           <- voice, economy
meta-keepsakes        <- voice, economy
meta-push             <- voice, notify
meta-settings         <- voice, rhythm, notify
meta-seasons          <- voice, economy, rhythm
meta-home             <- voice, economy, rhythm, notify, hub
meta-onboarding       <- voice, economy, rhythm, notify, hub
meta-recap            <- voice, economy, rhythm, notify, keepsakes
```

No cycles. Home and onboarding never get imported by another kit: content reaches home through the manifest
(`todayItem`, `homeCard`), so seasons, recap, onboarding and every other domain can add to home without home
depending on them.

### 8.2 What a feature does at a natural milestone

A match ends in a word game:

1. `rewards.grant({ key: 'play.finish', moduleId, sourceId: matchId })` for each player's own client, then
   `rewards.pairHalf({ key: 'pair.play', pairId: matchId, moduleId })`. The feature renders
   `<RewardChips receipt />`.
2. `stampDay('play', moduleId)`. Rhythm marks the day; if this made it a both-in day, rhythm calls
   `pairHalf('pair.day')` itself and bumps Together Days.
3. `stats.bump(...)` on `@/core/stats`. Keepsakes watches the counters named in keystone definitions and raises a
   keystone when a tier is crossed.
4. `feed.post({ kind: 'match.done', line, actors: 'raft', dedupeKey })` if it is a notable moment.
5. If it is now the partner's turn: `notify.send({ to: 'partner', cls: 'turn', actionable: true, tag: matchId, ... })`.
   When the partner moves, `notify.resolve(matchId)`.

The feature never touches amounts, caps, quiet hours, push or badges.

### 8.3 What happens to a notice

`notify.send` writes one inbox document. From there:

- Partner is in the app (presence): `ToastHost` shows an otter toast. No push.
- Partner is away and has push: the Raft's Durable Object hands the notice to `meta-push`, whose `decide()` applies
  class budget, quiet hours, quiet tide and bundling, then sends, holds for the morning, or leaves it inbox-only.
- No push: the item waits in the inbox, the Waiting tray and the in-app dot.
- On every launch and resume the app asks "is there an unconsumed notice newer than a minute?" and routes there,
  so a notification tap only has to open the app.

### 8.4 A day on the Raft

Open home → otters greet → Waiting tray → today's set (3 to 5 chips from manifests, count set by Pace) → Paw Hold
→ play or tools → "all tucked in" when the set is done, the Shell ceiling is reached, or the member taps "that's
me for today". After tuck-in everything still works; chips read "resting until morning".

### 8.5 Platform services used

| Service | Used by | For |
|---|---|---|
| Synced documents | all | state above; grants use deterministic ids; counters use atomic increment |
| Private documents | rhythm (pace), notify (prefs), onboarding (basket), settings (privacy), hub (recents) | things the partner must not see |
| Compare-and-set | economy (spend, purse), onboarding (join, confirm), seasons (claim) | no double spend, no third member |
| Realtime channel + presence | home (touches, otters), rhythm (live Paw Hold), notify (toast vs push) | live moments |
| Server time | rhythm, economy, seasons | day keys, undo windows, calendar |
| Stats | keepsakes, recap, hub (records on the feature sheet) | counters and head-to-head |
| Identity | onboarding, settings | members, pairing tokens, recovery |
| Blobs | recap and keepsakes (shared card images, later) | optional |

---

## 9. Recommended build order

Every kit can start on day one against the signatures in section 6, using in-memory fakes for kits not yet built.
Merge order:

| Wave | Kits | Notes |
|---|---|---|
| 0 | `meta-voice` | Small; unblocks every string in every domain. Ship the guide and the lint first. |
| 1 | `meta-economy`, `meta-notify`, `meta-hub` | The three facades every feature calls. Hub needs only the manifest type on day one. |
| 2 | `meta-rhythm`, `meta-home`, `meta-onboarding` | The first-run and daily experience. |
| 3 | `meta-settings`, `meta-keepsakes`, `meta-push` | Recovery and privacy; long-term goals; push. |
| 4 | `meta-seasons`, `meta-recap` | The calendar and the storytelling layer. |

Minimum demo path: voice → economy → notify → hub → rhythm → home → onboarding.

---

## 10. Naming and tone for this domain

Fixed by the brief: Raft, partners, otter, Cove, Shells, Pearls, Bond level.

Names introduced here (all original, use them consistently):

| Name | Meaning |
|---|---|
| the Float | the home screen |
| the Compass | the hub |
| the Wake | the shared activity feed (the trail a raft leaves) |
| Bottle Post / a bottle | the inbox / one item of app news |
| the daily bottle | the one bundled digest |
| Waiting for you | the tray of things that need a tap |
| Together Days | lifetime count of both-in days |
| Tide Chart | the last seven days as seven shells |
| Paw Hold | the daily two-second together ritual |
| Tide Goal | the weekly pooled goal |
| ashore | away mode ("gone ashore") |
| quiet tide | a private mute |
| all tucked in | the end of a member's day |
| tide code | the 6-character pairing code |
| boarding pass | a one-time re-entry code issued by the partner |
| Raft key | a member's private recovery phrase |
| moving-in crates | the seven first-week spotlights |
| welcome basket | what one partner prepares for the other's arrival |
| the Locker | settings |
| the Logbook | achievements, collections, keepsakes |
| Keystones | achievements |
| the Almanac | the calendar of seasons and days |
| small tides | light weekend themes that return every year |
| Raft Day | the monthly mini-anniversary of pairing |
| Tide Report | the weekly recap |
| Lantern Coast | the endless Shell sink |
| chirp, coo, chuckle, whistle | the four quick touches |

Tone rules that every meta surface enforces (the full guide is `meta-voice`):

- Describe what is there, never what is missing. "A new question washed up", never "you haven't answered".
- System copy says "we", "the Raft", "today". It never says "{partner} hasn't".
- Anything about the partner is a gift, never a debt: "Sam left you something", never "Sam is waiting".
- Decline buttons are neutral: "Not now". No confirmshaming.
- Dates are shown as dates. No countdown timers anywhere.
- The otters nap; they never sulk, starve, cry or miss anyone.
- Explain the economy in one breath: "Shells come from anything either of you does. Pearls come from things you
  both do. Bond grows from all of it." Pearls are introduced at pairing, Bond at the first level-up.
- Calm screens (repair, hard days, deleting data) use plain words, no puns, no confetti, no rewards.

---

## 11. Requests to the platform core and other domains

| To | Request |
|---|---|
| Platform core | Re-export each kit as the facade in section 4. Mount `ToastHost`, `LevelUpCeremony`, `KeystoneToastHost` once in the shell. |
| Platform core | Identity primitives: create Raft, mint and revoke a tide code, join by code with a hard limit of two members, remove an unconfirmed member, mint a one-time boarding pass, derive and verify a Raft key. |
| Platform core | Sync state per document (`sending`, `on-raft`, `on-their-device`) for `DeliveryStamp`, and a visible outbox count for the home "at sea" chip. |
| Platform core | `@/core/stats` with named counters (`bump`, `max`, `useStat`) and symmetric head-to-head records. |
| Platform core | Each member's time zone stored with the session and readable by both clients. |
| Platform core | A way for the Raft Durable Object to hand a new inbox document to the push sender, and Durable Object alarms for held and scheduled pushes. |
| pet | An otter avatar component (`memberId`, pose, size) for home, toasts and onboarding; an otter creator step that onboarding can embed. Catalog, shop, wishlist, wrapped gifts and dream board stay in pet and call `rewards.spend`. |
| pet | Do not ship a second daily hand-hold ritual; render the Paw Hold glow in the Cove from `usePawHold()`. |
| us | The daily question provides a `todayItem` and calls `pairHalf('pair.question')`. A richer touches feature may add `quickActions`; the four built-in touches stay on home. |
| all domains | Export a `manifest.ts` with `defineFeature`. Keep strings in `strings.ts`. Request reward keys, never amounts. Tag seasonal content with almanac tags. Register keystones and sets through `@/core/keepsakes`. |

---

## 12. Explicitly deferred

- A "current run" counter, kelp anchors, standing rest days, and "lantern for you" (one partner making a day count
  for both). Data model leaves room; nothing ships in v1.
- An "ask first above N Pearls" switch for the shared purse. v1 relies on the 10-minute undo and a feed moment.
- Holiday packs content. The two-key switch and the pack slot ship; packs come later.
- Yearly recap ("our year on the Raft") and an HTML keepsake book export.
- Android share target and manifest shortcuts; per-device iOS splash images; home-screen widgets.
- Composed partner chimes, heartbeat taps, voice notes, a live camera viewfinder.
- Languages other than English. Strings are centralised so this is possible later.
- More than two members, and more than three devices per member.
- A minimum-version handshake between the two phones ("fresh paint, together"): owned by the shell; noted here
  because settings shows the version and the update chip.
- Any analytics leaving the device. The three health signals (share of days tucked in, share of both-in days, days
  at the Shell ceiling) are computed locally and shown only in a hidden diagnostics screen.

---

## 13. Review gate for every meta spec

Reject a spec that contains any of these:

- Decay, hunger, sadness or loss of any kind; a counter that can go down; a loss screen.
- A screen, feed line, stat or notification that shows which partner did less.
- One partner's inactivity reducing the other's rewards or blocking a screen.
- Read receipts on content, last-seen times, location, or a log of the partner's activity.
- A reward for merely opening the app; an escalating login ladder.
- Anything that expires: currency, season rewards, shop stock, event items.
- A headline reward that needs more than about three days a week.
- A daily task that dictates which feature to use.
- A paid random box; a near-miss animation.
- A blocking screen while waiting for the partner.
- More than one new concept explained per screen during the first day.
